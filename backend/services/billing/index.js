import { internalOnly } from "../../shared/middleware/internalOnly.js"
import express from "express"
import dotenv from "dotenv"
import { connectDB } from "./configs/db.js"
import billingRouter from "./routes/billing.route.js"
import { producer } from "../../shared/kafka/kafka.js"

dotenv.config()

const app = express()
app.use(express.json())
app.use(internalOnly)

const PORT = process.env.PORT || 6005

app.get("/",(req,res)=>{
    res.send("Hello from Billing-service")
})

app.use("/",billingRouter)

app.listen(PORT , ()=>{
    console.log(`Billing-service Started on ${PORT}`)
    connectDB()
    producer.connect().catch(console.log)

})