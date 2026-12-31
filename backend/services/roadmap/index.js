import { internalOnly } from "../../shared/middleware/internalOnly.js"
import express from "express"
import dotenv from "dotenv"
import { connectDB } from "./configs/db.js"
import roadmapRouter from "./routes/roadmap.route.js"
import { ensureVectorIndex } from "./models/roadmapCache.model.js"
dotenv.config()

const app = express()
app.use(express.json())
app.use(internalOnly)

const PORT = process.env.PORT || 6004

app.use("/",roadmapRouter)

app.listen(PORT , async ()=>{
    console.log(`Roadmap-service Started on ${PORT}`)
    await connectDB()
    ensureVectorIndex().catch(error => console.log("vector index:", error.message))

})