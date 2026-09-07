import { Response, CookieOptions } from 'express';
import { config } from '../../config/index';

export const REFRESH_TOKEN_COOKIE_NAME = 'voxera_refresh_token';

export function getRefreshTokenCookieOptions(): CookieOptions {
  const isLocalHttp = config.nodeEnv === 'development' && !process.env.RENDER;

  return {
    httpOnly: true,
    secure: !isLocalHttp,
    sameSite: isLocalHttp ? 'lax' : 'none',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  };
}

export function setRefreshTokenCookie(res: Response, refreshToken: string): void {
  res.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, getRefreshTokenCookieOptions());
}

export function clearRefreshTokenCookie(res: Response): void {
  const isLocalHttp = config.nodeEnv === 'development' && !process.env.RENDER;
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: !isLocalHttp,
    sameSite: isLocalHttp ? 'lax' : 'none',
    path: '/',
  };

  res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, cookieOptions);
  res.cookie(REFRESH_TOKEN_COOKIE_NAME, '', {
    ...cookieOptions,
    expires: new Date(0),
    maxAge: 0,
  });
}
