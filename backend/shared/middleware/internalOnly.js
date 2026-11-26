// services only accept requests that came through the gateway
export const internalOnly = (req, res, next) => {
    if (!process.env.INTERNAL_SECRET || req.headers["x-internal-secret"] !== process.env.INTERNAL_SECRET) {
        return res.status(403).json({ message: "Forbidden" })
    }
    next()
}
