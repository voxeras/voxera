import { isSafeUrl, normalizeUrl, isPrivateIPv4, isPrivateIPv6 } from '../src/ssrf';

describe('SSRF Protection & URL Normalization (Phase 5 Suite)', () => {
  describe('normalizeUrl', () => {
    it('should strip fragments and trailing slashes', () => {
      expect(normalizeUrl('https://example.com/blog/#section1')).toBe('https://example.com/blog');
      expect(normalizeUrl('https://example.com/news/')).toBe('https://example.com/news');
    });
  });

  describe('isPrivateIPv4', () => {
    it('should identify loopback and private networks', () => {
      expect(isPrivateIPv4('127.0.0.1')).toBe(true);
      expect(isPrivateIPv4('10.0.1.5')).toBe(true);
      expect(isPrivateIPv4('192.168.1.1')).toBe(true);
      expect(isPrivateIPv4('172.20.0.1')).toBe(true);
      expect(isPrivateIPv4('169.254.169.254')).toBe(true); // AWS metadata
    });

    it('should allow public IP addresses', () => {
      expect(isPrivateIPv4('8.8.8.8')).toBe(false);
      expect(isPrivateIPv4('93.184.216.34')).toBe(false);
    });
  });

  describe('isPrivateIPv6', () => {
    it('should identify loopback and unique local IPv6', () => {
      expect(isPrivateIPv6('::1')).toBe(true);
      expect(isPrivateIPv6('fc00::1')).toBe(true);
      expect(isPrivateIPv6('fe80::1')).toBe(true);
    });
  });

  describe('isSafeUrl', () => {
    it('should block localhost and internal domains', () => {
      expect(isSafeUrl('http://localhost:3000/api').isSafe).toBe(false);
      expect(isSafeUrl('http://app.local/secret').isSafe).toBe(false);
      expect(isSafeUrl('http://internal.service/health').isSafe).toBe(false);
    });

    it('should block AWS instance metadata IP 169.254.169.254', () => {
      expect(isSafeUrl('http://169.254.169.254/latest/meta-data/').isSafe).toBe(false);
    });

    it('should block private subnet IPs', () => {
      expect(isSafeUrl('http://10.0.0.1/admin').isSafe).toBe(false);
      expect(isSafeUrl('http://192.168.1.100').isSafe).toBe(false);
      expect(isSafeUrl('http://127.0.0.1:8080').isSafe).toBe(false);
    });

    it('should allow public URLs', () => {
      expect(isSafeUrl('https://example.com/article').isSafe).toBe(true);
      expect(isSafeUrl('https://voxera.io/updates').isSafe).toBe(true);
    });
  });
});
