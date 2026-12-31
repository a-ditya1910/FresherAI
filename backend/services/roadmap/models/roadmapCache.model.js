import mongoose from "mongoose";
import { embed } from "../configs/embed.js";

const INDEX = "roadmap_vector"
const THRESHOLD = 0.96 // cosine, picked from measured role pairs
const POOL = 5 // roadmaps kept per role, served at random once full
const TTL_HOURS = 6 // plus up to 3h random so entries don't all expire together

const roadmapCacheSchema = new mongoose.Schema({
    role: { type: String, required: true },
    targetPackage: { type: String, required: true },
    roleNums: { type: String, default: "" },
    embedding: { type: [Number], required: true },
    roadmap: { type: Object, required: true },
    expireAt: { type: Date, required: true },
}, { timestamps: true })

// mongo deletes each entry once its expireAt passes
roadmapCacheSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 })

const RoadmapCache = mongoose.model("RoadmapCache", roadmapCacheSchema)

// embeddings barely notice numbers ("SDE 1" vs "SDE 2" scored 0.966), so they must match exactly
const nums = (role) => (role.match(/\d+/g) || []).join(",")

export const ensureVectorIndex = async () => {
    await mongoose.connection.db.createCollection(RoadmapCache.collection.name).catch(() => {})
    const indexes = await RoadmapCache.collection.listSearchIndexes().toArray()
    if (indexes.some(i => i.name === INDEX)) return
    await RoadmapCache.collection.createSearchIndex({
        name: INDEX,
        type: "vectorSearch",
        definition: {
            fields: [
                { type: "vector", path: "embedding", numDimensions: 768, similarity: "cosine" },
                { type: "filter", path: "targetPackage" },
                { type: "filter", path: "roleNums" },
            ],
        },
    })
    console.log("created vector index")
}

export const findSimilarRoadmap = async (role, targetPackage) => {
    const embedding = await embed(role)
    const results = await RoadmapCache.aggregate([
        {
            $vectorSearch: {
                index: INDEX,
                path: "embedding",
                queryVector: embedding,
                numCandidates: 100,
                limit: POOL,
                filter: { targetPackage, roleNums: nums(role) },
            },
        },
        { $project: { roadmap: 1, score: { $meta: "vectorSearchScore" } } },
    ])
    // atlas gives (1 + cosine) / 2 for cosine indexes
    const pool = results.filter(r => r.score * 2 - 1 >= THRESHOLD)
    // keep generating until the pool is full, then serve a random one
    const roadmap = pool.length >= POOL ? pool[Math.floor(Math.random() * pool.length)].roadmap : null
    return { embedding, roadmap }
}

export const saveRoadmapToCache = (role, targetPackage, embedding, roadmap) => {
    const hours = TTL_HOURS + Math.random() * 3
    return RoadmapCache.create({
        role, targetPackage, roleNums: nums(role), embedding, roadmap,
        expireAt: new Date(Date.now() + hours * 60 * 60 * 1000),
    })
}
