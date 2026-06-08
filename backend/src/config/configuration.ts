export default () => ({
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://admin:backtest2024@localhost:27017/backtest_analyzer?authSource=admin',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'backtest-analyzer-jwt-secret',
    expiration: process.env.JWT_EXPIRATION || '7d',
  },
  ai: {
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    claudeApiKey: process.env.CLAUDE_API_KEY || '',
  },
  app: {
    port: parseInt(process.env.BACKEND_PORT || '3001', 10),
  },
});
