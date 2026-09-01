import net from 'net';

/**
 * Checks if an IPv4 address is in a private, loopback, or cloud-metadata range.
 */
export function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => parseInt(p, 10));
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return true; // Treat invalid IPv4 as unsafe
  }

  const [a, b] = parts;

  // 0.0.0.0/8 (Current network)
  if (a === 0) return true;
  // 10.0.0.0/8 (Private network)
  if (a === 10) return true;
  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (Link-local & AWS/Cloud Instance Metadata: 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (Private network: 172.16.0.0 - 172.31.255.255)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16 (Private network)
  if (a === 192 && b === 168) return true;
  // 100.64.0.0/10 (Shared address space)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 (Test networks)
  if (a === 192 && b === 0 && parts[2] === 2) return true;
  if (a === 198 && b === 51 && parts[2] === 100) return true;
  if (a === 203 && b === 0 && parts[2] === 113) return true;
  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved)
  if (a >= 224) return true;

  return false;
}

/**
 * Checks if an IPv6 address is in a private, loopback, or documentation range.
 */
export function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // Unique local (fc00::/7)
  if (normalized.startsWith('fe80:')) return true; // Link-local (fe80::/10)
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.replace('::ffff:', '');
    if (net.isIPv4(v4)) return isPrivateIPv4(v4);
  }
  return false;
}

/**
 * Normalizes a URL for deduplication and consistent indexing.
 */
export function normalizeUrl(urlString: string): string {
  try {
    const url = new URL(urlString.trim());
    url.hash = ''; // Remove fragment
    if (url.pathname.endsWith('/') && url.pathname.length > 1) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch {
    return urlString.trim();
  }
}

/**
 * Validates whether a target URL is safe to fetch (SSRF Protection).
 */
export function isSafeUrl(urlString: string): { isSafe: boolean; reason?: string } {
  try {
    const url = new URL(urlString.trim());

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { isSafe: false, reason: 'Unsupported protocol. Only HTTP and HTTPS are allowed.' };
    }

    const hostname = url.hostname.toLowerCase();

    // Check loopback / localhost / private / single-word hostnames
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.startsWith('internal.') ||
      !hostname.includes('.')
    ) {
      return { isSafe: false, reason: 'Access to local/internal hostnames is blocked.' };
    }

    // Check if hostname is an IP address
    if (net.isIP(hostname)) {
      if (net.isIPv4(hostname) && isPrivateIPv4(hostname)) {
        return { isSafe: false, reason: 'Access to private or link-local IPv4 addresses is blocked.' };
      }
      if (net.isIPv6(hostname) && isPrivateIPv6(hostname)) {
        return { isSafe: false, reason: 'Access to private or loopback IPv6 addresses is blocked.' };
      }
    }

    return { isSafe: true };
  } catch {
    return { isSafe: false, reason: 'Malformed URL.' };
  }
}
