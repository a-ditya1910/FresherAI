import dotenv from "dotenv"
dotenv.config()

const URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent"

export const embed = async (text) => {
    const res = await fetch(URL, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
            content: { parts: [{ text }] },
            taskType: "SEMANTIC_SIMILARITY",
            outputDimensionality: 768,
        }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error?.message || "embedding failed")
    return data.embedding.values
}
