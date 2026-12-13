import { Kafka, Partitioners } from "kafkajs"

// hosted kafka (aiven, confluent) needs ssl + login, local docker kafka does not
const user = process.env.KAFKA_USERNAME

const kafka = new Kafka({
    clientId: "fresherai",
    brokers: (process.env.KAFKA_BROKER || "localhost:9092").split(","),
    // aiven signs its certs with its own CA, so pass it in when given
    ssl: user ? (process.env.KAFKA_CA ? { ca: [process.env.KAFKA_CA] } : true) : false,
    sasl: user ? {
        mechanism: process.env.KAFKA_MECHANISM || "plain",
        username: user,
        password: process.env.KAFKA_PASSWORD
    } : undefined,
    retry: { retries: 10 }
})

export const producer = kafka.producer({ createPartitioner: Partitioners.DefaultPartitioner })
export default kafka
