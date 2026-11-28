import { z } from 'zod';

const isTest = process.env.NODE_ENV === 'test';

const configSchema = z.object({
  PORT: z.string().default('4000').transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  MONGODB_URI: z
    .string()
    .min(1)
    .default(isTest ? 'mongodb://localhost:27017/voxera_test' : ''),
  REDIS_URL: z
    .string()
    .min(1)
    .default(isTest ? 'redis://localhost:6379' : ''),
  JWT_SECRET: z
    .string()
    .min(32)
    .default(isTest ? 'test-secret-key-at-least-32-chars-long-1234' : ''),
  JWT_ACCESS_TOKEN_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_TOKEN_EXPIRY: z.string().default('7d'),
  ENCRYPTION_KEYS: z
    .string()
    .default(isTest ? JSON.stringify({ '1': '0'.repeat(64) }) : ''),
  ENCRYPTION_ACTIVE_KEY_VERSION: z.string().default('1'),
  CORS_ORIGIN: z.string().default(isTest ? 'http://localhost:3000' : 'http://localhost:3000'),
  INTERNAL_WORKER_SECRET: z.string().default(isTest ? 'test-internal-worker-secret' : ''),
  APP_URL: z.string().optional(),
  WEB_URL: z.string().optional(),
  FRONTEND_URL: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.string().default('60000').transform((val) => parseInt(val, 10)),
  // Anonymous (per-IP) budget. RATE_LIMIT_MAX_REQUESTS is the name documented in .env.example;
  // RATE_LIMIT_MAX is kept for older deployments.
  RATE_LIMIT_MAX_REQUESTS: z.string().optional(),
  RATE_LIMIT_MAX: z.string().optional(),
  // Signed-in (per-user) budget. A single dashboard page makes ~10 calls.
  RATE_LIMIT_MAX_AUTHENTICATED: z.string().default('600').transform((val) => parseInt(val, 10)),
  S3_ENDPOINT: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional().default('ap-south-1'),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_CDN_URL: z.string().optional(),
  CDN_URL: z.string().optional(),
  SENDGRID_API_KEY: z.string().optional(),
  SENDGRID_FROM_EMAIL: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  // Phase 8 — AI Providers
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GOOGLE_AI_API_KEY: z.string().optional(),
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().optional(),
  AI_DEFAULT_PROVIDER: z.enum(['openai', 'anthropic', 'google', 'mock']).default('mock'),
  AI_DEFAULT_MODEL: z.string().optional(),
  // Phase 8 — Stripe Billing
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  // Phase 11 — Razorpay Multi-Gateway Billing
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  FCM_SERVER_KEY: z.string().optional(),
  FCM_PROJECT_ID: z.string().optional(),
  FCM_CLIENT_EMAIL: z.string().optional(),
  FCM_PRIVATE_KEY: z.string().optional(),
  DATA_PARTNER_URL: z.string().optional(),
  DATA_PARTNER_KEY: z.string().optional(),
  CANVA_CLIENT_ID: z.string().optional(),
  CANVA_CLIENT_SECRET: z.string().optional(),
  SNAPCHAT_CLIENT_ID: z.string().optional(),
  SNAPCHAT_CLIENT_SECRET: z.string().optional(),
  SHOPIFY_STORE_DOMAIN: z.string().optional(),
  SHOPIFY_ADMIN_TOKEN: z.string().optional(),
  DROPBOX_APP_KEY: z.string().optional(),
  DROPBOX_APP_SECRET: z.string().optional(),
});

const parsed = configSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid configuration:', parsed.error.format());
  throw new Error('Invalid configuration');
}

export const config = {
  port: parsed.data.PORT,
  nodeEnv: parsed.data.NODE_ENV,
  logLevel: parsed.data.LOG_LEVEL,
  mongodbUri: parsed.data.MONGODB_URI,
  redisUrl: parsed.data.REDIS_URL,
  jwtSecret: parsed.data.JWT_SECRET,
  jwtAccessTokenExpiry: parsed.data.JWT_ACCESS_TOKEN_EXPIRY,
  jwtRefreshTokenExpiry: parsed.data.JWT_REFRESH_TOKEN_EXPIRY,
  encryptionKeys: parsed.data.ENCRYPTION_KEYS,
  encryptionActiveKeyVersion: parsed.data.ENCRYPTION_ACTIVE_KEY_VERSION,
  encryption: {
    keys: parsed.data.ENCRYPTION_KEYS,
    activeKeyVersion: parsed.data.ENCRYPTION_ACTIVE_KEY_VERSION,
  },
  corsOrigin: parsed.data.CORS_ORIGIN,
  internalWorkerSecret: parsed.data.INTERNAL_WORKER_SECRET,
  appUrl: (() => {
    let url = '';
    if (parsed.data.APP_URL) url = parsed.data.APP_URL.replace(/\/+$/, '');
    else if (parsed.data.WEB_URL) url = parsed.data.WEB_URL.replace(/\/+$/, '');
    else if (parsed.data.FRONTEND_URL) url = parsed.data.FRONTEND_URL.replace(/\/+$/, '');
    else {
      const cors = parsed.data.CORS_ORIGIN || '';
      if (cors && cors !== '*') {
        const firstOrigin = cors.split(',')[0].trim();
        if (firstOrigin.startsWith('http')) {
          url = firstOrigin.replace(/\/+$/, '');
        }
      }
    }
    if (!url) {
      url =
        parsed.data.NODE_ENV === 'production'
          ? 'https://voxera-web-nine.vercel.app'
          : 'http://localhost:3000';
    }
    if (url.includes('voxera-web.vercel.app') && !url.includes('voxera-web-nine.vercel.app')) {
      url = url.replace('voxera-web.vercel.app', 'voxera-web-nine.vercel.app');
    }
    return url;
  })(),
  rateLimiting: {
    windowMs: parsed.data.RATE_LIMIT_WINDOW_MS,
    max: parseInt(parsed.data.RATE_LIMIT_MAX_REQUESTS || parsed.data.RATE_LIMIT_MAX || '100', 10),
    maxAuthenticated: parsed.data.RATE_LIMIT_MAX_AUTHENTICATED,
  },
  s3: {
    endpoint: parsed.data.S3_ENDPOINT,
    bucket: parsed.data.S3_BUCKET,
    region: parsed.data.S3_REGION || 'ap-south-1',
    // S3_ACCESS_KEY / S3_SECRET_KEY are older names some .env files still use.
    accessKeyId: parsed.data.S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY,
    secretAccessKey: parsed.data.S3_SECRET_ACCESS_KEY || process.env.S3_SECRET_KEY,
    cdnUrl: parsed.data.S3_CDN_URL || parsed.data.CDN_URL,
  },
  sendgrid: {
    apiKey: parsed.data.SENDGRID_API_KEY,
    fromEmail: parsed.data.SENDGRID_FROM_EMAIL || parsed.data.EMAIL_FROM || 'noreply@voxera.io',
  },
  email: {
    sendgridApiKey: parsed.data.SENDGRID_API_KEY,
    resendApiKey: parsed.data.RESEND_API_KEY,
    fromEmail:
      parsed.data.RESEND_FROM_EMAIL ||
      parsed.data.SENDGRID_FROM_EMAIL ||
      parsed.data.EMAIL_FROM ||
      'noreply@voxera.io',
  },
  // Phase 8 — AI Providers
  ai: {
    defaultProvider: parsed.data.AI_DEFAULT_PROVIDER,
    defaultModel: parsed.data.AI_DEFAULT_MODEL,
    openaiApiKey: parsed.data.OPENAI_API_KEY,
    anthropicApiKey: parsed.data.ANTHROPIC_API_KEY,
    googleAiApiKey: parsed.data.GOOGLE_AI_API_KEY,
    googleAdsDeveloperToken: parsed.data.GOOGLE_ADS_DEVELOPER_TOKEN,
  },
  // Phase 8 — Stripe
  stripe: {
    secretKey: parsed.data.STRIPE_SECRET_KEY,
    webhookSecret: parsed.data.STRIPE_WEBHOOK_SECRET,
    publishableKey: parsed.data.STRIPE_PUBLISHABLE_KEY,
  },
  // Phase 11 — Razorpay
  razorpay: {
    keyId: parsed.data.RAZORPAY_KEY_ID,
    keySecret: parsed.data.RAZORPAY_KEY_SECRET,
    webhookSecret: parsed.data.RAZORPAY_WEBHOOK_SECRET,
  },
  fcm: {
    serverKey: parsed.data.FCM_SERVER_KEY,
    projectId: parsed.data.FCM_PROJECT_ID,
    clientEmail: parsed.data.FCM_CLIENT_EMAIL,
    privateKey: parsed.data.FCM_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  },
  dataPartner: {
    url: parsed.data.DATA_PARTNER_URL,
    key: parsed.data.DATA_PARTNER_KEY,
  },
  canva: {
    clientId: parsed.data.CANVA_CLIENT_ID,
    clientSecret: parsed.data.CANVA_CLIENT_SECRET,
  },
  snapchat: {
    clientId: parsed.data.SNAPCHAT_CLIENT_ID,
    clientSecret: parsed.data.SNAPCHAT_CLIENT_SECRET,
  },
  shopify: {
    storeDomain: parsed.data.SHOPIFY_STORE_DOMAIN,
    adminToken: parsed.data.SHOPIFY_ADMIN_TOKEN,
  },
  dropbox: {
    appKey: parsed.data.DROPBOX_APP_KEY,
    appSecret: parsed.data.DROPBOX_APP_SECRET,
  },
};

export function dataPartnerReady() {
  return Boolean(config.dataPartner.url && config.dataPartner.key);
}

export function canvaReady() {
  return Boolean(config.canva.clientId && config.canva.clientSecret);
}

export function snapchatReady() {
  return Boolean(config.snapchat.clientId && config.snapchat.clientSecret);
}

export function shopifyReady() {
  return Boolean(config.shopify.storeDomain && config.shopify.adminToken);
}
