export default () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3301,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3300',

  database: {
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT, 10) || 5432,
    username: process.env.DATABASE_USERNAME || 'mcpgateway',
    password: process.env.DATABASE_PASSWORD || 'mcpgateway_secret',
    name: process.env.DATABASE_NAME || 'mcpgateway',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'change-me-in-production',
    expiration: process.env.JWT_EXPIRATION || '24h',
  },

  encryption: {
    key: process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  },

  rateLimit: {
    ttl: parseInt(process.env.RATE_LIMIT_TTL, 10) || 60,
    max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,
  },

  retention: {
    toolCallDays: parseInt(process.env.TOOL_CALL_RETENTION_DAYS, 10) || 30,
  },

  approval: {
    expiryHours: parseInt(process.env.APPROVAL_EXPIRY_HOURS, 10) || 24,
  },
});
