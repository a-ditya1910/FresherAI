import kafka, { producer } from "../kafka/kafka.js"
import redis from "../redis/redis.js"

const topic = "payment.verified"

// free hosting has no kafka, there EVENT_BUS=redis uses a redis list as the queue
const useRedis = process.env.EVENT_BUS === "redis"

export const connectPublisher = () => useRedis ? Promise.resolve() : producer.connect()

export const publishPayment = async (event) => {
    const value = JSON.stringify(event)
    if (useRedis) return redis.lpush(topic, value)
    await producer.send({ topic, messages: [{ key: String(event.userId), value }] })
}

export const consumePayments = async (handle) => {
    if (useRedis) {
        // blocking pop needs its own connection
        const sub = redis.duplicate()
        // ponytail: a crash between brpop and handle drops that event, kafka mode has no such gap
        while (true) {
            const [, value] = await sub.brpop(topic, 0)
            try {
                await handle(JSON.parse(value))
            } catch (err) {
                console.log(err)
                await redis.rpush(topic, value)
                await new Promise(r => setTimeout(r, 5000))
            }
        }
    }

    // topic must exist before subscribing, createTopics does nothing if it already exists
    const admin = kafka.admin()
    await admin.connect()
    await admin.createTopics({ topics: [{ topic }] })
    await admin.disconnect()

    const consumer = kafka.consumer({ groupId: "auth-service" })
    await consumer.connect()
    // fromBeginning only matters on the group's first start, so payments sent before that are not skipped
    await consumer.subscribe({ topic, fromBeginning: true })
    await consumer.run({
        eachMessage: async ({ message }) => handle(JSON.parse(message.value.toString()))
    })
}
