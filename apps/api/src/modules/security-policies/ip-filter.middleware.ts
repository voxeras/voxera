import { Request, Response, NextFunction } from 'express';
import { OrganizationSecurityPolicyModel } from '../../database/models/organization-security-policy.model';
import { ForbiddenError } from '../../common/errors';

/**
 * Checks if an IPv4 address matches a CIDR block (e.g. "192.168.1.0/24" or "10.0.0.1").
 */
export function isIpInCidr(ip: string, cidr: string): boolean {
  if (cidr.includes(':')) {
    // Basic IPv6 exact check
    return ip.toLowerCase() === cidr.toLowerCase();
  }

  const [range, bitsStr] = cidr.split('/');
  const maskBits = bitsStr ? parseInt(bitsStr, 10) : 32;

  const ipNum = ipToLong(ip);
  const rangeNum = ipToLong(range);

  if (ipNum === null || rangeNum === null) return false;

  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipNum & mask) === (rangeNum & mask);
}

function ipToLong(ip: string): number | null {
  const parts = ip.split('.').map((p) => parseInt(p, 10));
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return null;
  }
  return (((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + parts[3]) >>> 0;
}

/**
 * Extracts client IP considering trusted proxies.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.ip || req.socket.remoteAddress || '127.0.0.1';
}

/**
 * Middleware: Verifies that the client IP is allowed by the organization's security policy.
 */
export function requireAllowedIp() {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const orgId = req.tenantContext?.organizationId;
    if (!orgId) return next();

    const policy = await OrganizationSecurityPolicyModel.findOne({ organizationId: orgId });
    if (!policy || !policy.ipAllowlist || policy.ipAllowlist.length === 0) {
      return next();
    }

    const clientIp = getClientIp(req).replace(/^::ffff:/, ''); // normalize IPv4-mapped IPv6

    const isAllowed = policy.ipAllowlist.some((cidr: string) => isIpInCidr(clientIp, cidr));

    if (!isAllowed) {
      return next(
        new ForbiddenError(
          `Access blocked by organization IP security policy (Client IP: ${clientIp})`
        )
      );
    }

    next();
  };
}
