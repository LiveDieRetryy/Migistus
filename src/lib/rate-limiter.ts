import { NextApiRequest, NextApiResponse } from 'next';

function getClientIp(req: NextApiRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || '127.0.0.1';
}

interface RateLimitStore {
  [key: string]: { count: number; resetTime: number };
}

const store: RateLimitStore = {};

/**
 * Rate limiting middleware
 * @param limit - Number of requests allowed
 * @param windowMs - Time window in milliseconds
 * @param keyGenerator - Function to generate rate limit key
 */
export function createRateLimiter(limit: number = 100, windowMs: number = 60 * 1000) {
  return (req: NextApiRequest, res: NextApiResponse, next?: () => void) => {
    const key = `${req.method}:${getClientIp(req)}:${req.url}`;
    const now = Date.now();

    // Initialize or reset if window expired
    if (!store[key] || store[key].resetTime < now) {
      store[key] = { count: 0, resetTime: now + windowMs };
    }

    store[key].count++;

    // Set headers
    res.setHeader('X-RateLimit-Limit', limit.toString());
    res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - store[key].count).toString());
    res.setHeader('X-RateLimit-Reset', store[key].resetTime.toString());

    // Check if limit exceeded
    if (store[key].count > limit) {
      res.status(429).json({
        error: 'Too many requests',
        retryAfter: Math.ceil((store[key].resetTime - now) / 1000),
      });
      return false;
    }

    return true;
  };
}

/**
 * Pre-configured rate limiters for different endpoints
 */
export const rateLimiters = {
  // Auth endpoints: 5 attempts per 15 minutes
  auth: createRateLimiter(5, 15 * 60 * 1000),

  // API endpoints: 100 requests per minute
  api: createRateLimiter(100, 60 * 1000),

  // Message endpoints: 50 messages per minute
  messages: createRateLimiter(50, 60 * 1000),

  // Voting: 20 votes per hour
  voting: createRateLimiter(20, 60 * 60 * 1000),

  // Search: 30 queries per minute
  search: createRateLimiter(30, 60 * 1000),
};

/**
 * HOC to apply rate limiting to API routes
 */
export function withRateLimit(limiter: ReturnType<typeof createRateLimiter>, handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void> | void) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    if (!limiter(req, res)) {
      return; // Rate limit exceeded, response already sent
    }
    return handler(req, res);
  };
}

/**
 * Clean up expired entries (run periodically)
 */
export function cleanupRateLimitStore() {
  const now = Date.now();
  for (const key in store) {
    if (store[key].resetTime < now) {
      delete store[key];
    }
  }
}

// Cleanup every 5 minutes
setInterval(cleanupRateLimitStore, 5 * 60 * 1000);
