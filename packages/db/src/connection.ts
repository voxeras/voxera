import mongoose from 'mongoose';

type Log = { info: (obj: unknown, msg?: string) => void; warn: (obj: unknown, msg?: string) => void; error: (obj: unknown, msg?: string) => void };

export interface ConnectMongoOptions {
  uri: string;
  /** Build indexes on boot. Keep off in production; run migrations instead. */
  autoIndex?: boolean;
  /**
   * Internal consoles (admin, ops) pass 'secondaryPreferred' so list and report
   * screens read from a replica and never slow down customer traffic.
   */
  readPreference?: 'primary' | 'primaryPreferred' | 'secondary' | 'secondaryPreferred' | 'nearest';
  maxPoolSize?: number;
  logger?: Log;
}

/** Connect the shared mongoose instance that every @voxera/db model is registered on. */
export async function connectMongo(options: ConnectMongoOptions): Promise<typeof mongoose> {
  const log = options.logger;
  mongoose.connection.on('connected', () => log?.info({}, 'Connected to MongoDB'));
  mongoose.connection.on('error', (err) => log?.error({ err }, 'MongoDB connection error'));
  mongoose.connection.on('disconnected', () => log?.warn({}, 'MongoDB disconnected'));
  return mongoose.connect(options.uri, {
    autoIndex: options.autoIndex ?? false,
    readPreference: options.readPreference ?? 'primary',
    maxPoolSize: options.maxPoolSize ?? 20,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });
}

export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
}
