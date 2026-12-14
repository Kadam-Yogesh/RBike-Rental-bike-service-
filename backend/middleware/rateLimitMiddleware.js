// Lightweight in-memory rate limiter for authentication endpoints
const createRateLimiter = ({ windowMs = 15 * 60 * 1000, max = 20, message = 'Too many attempts. Please try again later.' } = {}) => {
    const hits = new Map();

    // Periodically clean up expired entries
    setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits.entries()) {
            if (now > entry.resetAt) hits.delete(key);
        }
    }, windowMs).unref?.();

    return (req, res, next) => {
        const key = req.ip || req.headers['x-forwarded-for'] || req.connection?.remoteAddress || 'unknown';
        const now = Date.now();
        let entry = hits.get(key);

        if (!entry || now > entry.resetAt) {
            entry = { count: 1, resetAt: now + windowMs };
            hits.set(key, entry);
            return next();
        }

        entry.count += 1;
        if (entry.count > max) {
            const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
            res.set('Retry-After', String(retryAfter));
            return res.status(429).json({ message });
        }

        next();
    };
};

module.exports = { createRateLimiter };
