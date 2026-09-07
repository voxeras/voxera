/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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
