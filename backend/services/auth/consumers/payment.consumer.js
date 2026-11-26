import kafka from "../../../shared/kafka/kafka.js"
import redis from "../../../shared/redis/redis.js"
import User from "../model/user.model.js"

const consumer = kafka.consumer({ groupId: "auth-service" })

export const startPaymentConsumer = async () => {
    // topic must exist before subscribing, createTopics does nothing if it already exists
    const admin = kafka.admin()
    await admin.connect()
    await admin.createTopics({ topics: [{ topic: "payment.verified" }] })
    await admin.disconnect()

    await consumer.connect()
    // fromBeginning only matters on the group's first start, so payments sent before that are not skipped
    await consumer.subscribe({ topic: "payment.verified", fromBeginning: true })

    await consumer.run({
        eachMessage: async ({ message }) => {
            const { orderId, userId, coins } = JSON.parse(message.value.toString())

            // skip if this order was already credited
            const user = await User.findOneAndUpdate(
                { _id: userId, paidOrders: { $ne: orderId } },
                { $inc: { interviewCoin: coins }, $push: { paidOrders: orderId } },
                { new: true }
            )
            if (!user) return

            const sid = await redis.get(`userSession:${userId}`)
            if (sid) {
                await redis.set(`session:${sid}`, JSON.stringify({
                    userId: user._id,
                    name: user.name,
                    email: user.email,
                    interviewCoin: user.interviewCoin
                }), "KEEPTTL")
            }
            console.log(`credited ${coins} coins to ${userId} for ${orderId}`)
        }
    })
}
