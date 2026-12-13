import { consumePayments } from "../../../shared/events/payment.events.js"
import redis from "../../../shared/redis/redis.js"
import User from "../model/user.model.js"

const creditCoins = async ({ orderId, userId, coins }) => {
    // skip if this order was already credited
    const user = await User.findOneAndUpdate(
        { _id: userId, paidOrders: { $ne: orderId } },
        { $inc: { interviewCoin: coins }, $push: { paidOrders: orderId } },
        { returnDocument: "after" }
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

export const startPaymentConsumer = () => consumePayments(creditCoins)
