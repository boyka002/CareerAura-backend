export default () => ({
  port: parseInt(process.env.PORT || '3000', 10),
  database: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/careeraura',
  },
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  },
  aws: {
    s3Bucket: process.env.AWS_S3_BUCKET,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION || 'us-east-1',
  },
  ai: {
    geminiApiKey: process.env.GEMINI_API_KEY,
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  },
  admin: {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'change-me',
    jwtSecret: process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET || 'admin-secret',
    tokenExpiresIn: process.env.ADMIN_TOKEN_EXPIRES_IN || '2h',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'default-secret',
  },
  throttle: {
    limit: parseInt(process.env.THROTTLE_LIMIT || '10', 10),
  },
  cashfree: {
    clientId: process.env.CASHFREE_CLIENT_ID,
    clientSecret: process.env.CASHFREE_CLIENT_SECRET,
    environment: process.env.CASHFREE_ENVIRONMENT || 'sandbox',
    returnUrl: process.env.CASHFREE_RETURN_URL,
    webhookUrl: process.env.CASHFREE_WEBHOOK_URL,
  },
});
