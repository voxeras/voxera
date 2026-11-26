/**
 * @voxera/db — the single home of Voxera's Mongoose models.
 *
 * Import models by path so each backend loads only what it uses and tests can
 * jest.mock one model at a time:
 *   import { UserModel } from '@voxera/db/models/user.model';
 */
export { connectMongo, disconnectMongo } from './connection';
export type { ConnectMongoOptions } from './connection';
