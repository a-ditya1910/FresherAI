import { Kafka, Partitioners } from "kafkajs"

// hosted kafka (aiven, confluent) needs ssl + login, local docker kafka does not
const user = process.env.KAFKA_USERNAME

const kafka = new Kafka({
    clientId: "fresherai",
    brokers: (process.env.KAFKA_BROKER || "localhost:9092").split(","),
    ssl: !!user,
    sasl: user ? {
        mechanism: process.env.KAFKA_MECHANISM || "plain",
        username: user,
        password: process.env.KAFKA_PASSWORD
    } : undefined,
    retry: { retries: 10 }
})

export const producer = kafka.producer({ createPartitioner: Partitioners.DefaultPartitioner })
export default kafka
