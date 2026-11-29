/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The app doesn't use next/image, so the Image Optimization API stays off (and middleware.ts
  // returns 404 for /_next/image). Next 15.5.29 fixes its known advisories; keeping it off
  // removes an attack surface we don't need.
  images: { unoptimized: true, remotePatterns: [] },
  transpilePackages: ['@voxera/ui', '@voxera/types', '@voxera/constants', '@voxera/utils'],
  eslint: {
    ignoreDuringBuilds: true,
  },
  async rewrites() {
    return [
      {
        source: '/app',
        destination: '/home',
      },
      {
        source: '/app/:path*',
        destination: '/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
