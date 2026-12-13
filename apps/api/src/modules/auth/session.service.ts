import { SessionModel, ISessionDocument } from '@voxera/db/models/session.model';
import { tokenService, ITokenService } from './token.service';
import { randomUUID } from 'crypto';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import type { SessionInfo, DeviceInfo } from '@voxera/types';

export interface CreateSessionParams {
  userId: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface RotateSessionParams {
  sessionId: string;
  presentedRefreshToken: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface ISessionService {
  createSession(params: CreateSessionParams): Promise<{ session: ISessionDocument; refreshToken: string }>;
  rotateSession(params: RotateSessionParams): Promise<{ session: ISessionDocument; newRefreshToken: string }>;
  revokeSession(sessionId: string, userId: string): Promise<boolean>;
  revokeAllUserSessions(userId: string, exceptSessionId?: string): Promise<number>;
  getUserActiveSessions(userId: string, currentSessionId?: string): Promise<SessionInfo[]>;
  parseDeviceInfo(userAgent?: string): DeviceInfo;
}

export class SessionService implements ISessionService {
  private readonly REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

  constructor(private readonly tokens: ITokenService = tokenService) {}

  /**
   * Parses simple device info from User-Agent string.
   */
  parseDeviceInfo(userAgent: string = ''): DeviceInfo {
    const ua = userAgent.toLowerCase();
    let browser = 'Unknown';
    let os = 'Unknown';
    let device = 'Desktop';

    // Browser detection
    if (ua.includes('firefox')) browser = 'Firefox';
    else if (ua.includes('chrome') || ua.includes('chromium')) browser = 'Chrome';
    else if (ua.includes('safari')) browser = 'Safari';
    else if (ua.includes('edge')) browser = 'Edge';

    // OS detection
    if (ua.includes('windows')) os = 'Windows';
    else if (ua.includes('macintosh') || ua.includes('mac os')) os = 'macOS';
    else if (ua.includes('linux')) os = 'Linux';
    else if (ua.includes('android')) {
      os = 'Android';
      device = 'Mobile';
    } else if (ua.includes('iphone') || ua.includes('ipad')) {
      os = 'iOS';
      device = ua.includes('ipad') ? 'Tablet' : 'Mobile';
    }

    return { browser, os, device };
  }

  /**
   * Creates a new session with a fresh token family and hashed refresh token.
   */
  async createSession(
    params: CreateSessionParams
  ): Promise<{ session: ISessionDocument; refreshToken: string }> {
    const refreshToken = this.tokens.generateOpaqueRefreshToken();
    const refreshTokenHash = this.tokens.hashToken(refreshToken);
    const tokenFamily = randomUUID();
    const deviceInfo = this.parseDeviceInfo(params.userAgent);
    const expiresAt = new Date(Date.now() + this.REFRESH_TOKEN_TTL_MS);

    const session = await SessionModel.create({
      userId: params.userId,
      refreshTokenHash,
      tokenFamily,
      userAgent: params.userAgent || '',
      ipAddress: params.ipAddress || '',
      deviceInfo,
      isValid: true,
      expiresAt,
      lastActiveAt: new Date(),
    });

    return { session, refreshToken };
  }

  /**
   * Rotates a session's refresh token with reuse detection.
   * If a previously rotated or invalid token is presented, all sessions in the token family are revoked.
   */
  async rotateSession(
    params: RotateSessionParams
  ): Promise<{ session: ISessionDocument; newRefreshToken: string }> {
    const presentedHash = this.tokens.hashToken(params.presentedRefreshToken);
    const session = await SessionModel.findById(params.sessionId);

    if (!session) {
      throw new UnauthorizedError('Session not found or expired');
    }

    // Check if session was already revoked or expired
    if (!session.isValid || session.expiresAt < new Date()) {
      // Revoke any other session in this token family to be safe
      await SessionModel.updateMany({ tokenFamily: session.tokenFamily }, { isValid: false });
      throw new UnauthorizedError('Session has been revoked or expired');
    }

    // Reuse Detection: Check if presented token matches current active hash
    if (session.refreshTokenHash !== presentedHash) {
      // Token reuse detected! Revoke the whole token family
      session.isValid = false;
      await session.save();
      await SessionModel.updateMany({ tokenFamily: session.tokenFamily }, { isValid: false });

      throw new UnauthorizedError(
        'Refresh token reuse detected. All sessions in this chain have been revoked for security.'
      );
    }

    // Valid rotation: generate new refresh token, update session hash
    const newRefreshToken = this.tokens.generateOpaqueRefreshToken();
    const newRefreshTokenHash = this.tokens.hashToken(newRefreshToken);

    session.refreshTokenHash = newRefreshTokenHash;
    session.lastActiveAt = new Date();
    session.expiresAt = new Date(Date.now() + this.REFRESH_TOKEN_TTL_MS);

    if (params.userAgent) session.userAgent = params.userAgent;
    if (params.ipAddress) session.ipAddress = params.ipAddress;
    session.deviceInfo = this.parseDeviceInfo(params.userAgent || session.userAgent);

    await session.save();

    return { session, newRefreshToken };
  }

  /**
   * Revokes a single session.
   */
  async revokeSession(sessionId: string, userId: string): Promise<boolean> {
    const result = await SessionModel.findOneAndUpdate(
      { _id: sessionId, userId, isValid: true },
      { isValid: false },
      { returnDocument: 'after' }
    );
    return result !== null;
  }

  /**
   * Revokes all active sessions for a user, optionally exempting the current session.
   */
  async revokeAllUserSessions(userId: string, exceptSessionId?: string): Promise<number> {
    const query: Record<string, unknown> = { userId, isValid: true };
    if (exceptSessionId) {
      query._id = { $ne: exceptSessionId };
    }

    const result = await SessionModel.updateMany(query, { isValid: false });
    return result.modifiedCount;
  }

  /**
   * Retrieves all active sessions for a user.
   */
  async getUserActiveSessions(userId: string, currentSessionId?: string): Promise<SessionInfo[]> {
    const sessions = await SessionModel.find({
      userId,
      isValid: true,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastActiveAt: -1 })
      .exec();

    return sessions.map((s) => ({
      id: s._id.toString(),
      userId: s.userId,
      userAgent: s.userAgent,
      ipAddress: s.ipAddress,
      deviceInfo: s.deviceInfo,
      isActive: s.isValid,
      lastUsedAt: s.lastActiveAt,
      createdAt: (s as any).createdAt,
      isCurrent: s._id.toString() === currentSessionId,
    }));
  }
}

export const sessionService = new SessionService();
