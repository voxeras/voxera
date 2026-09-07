/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@voxera/ui', '@voxera/types', '@voxera/constants', '@voxera/utils'],
};

module.exports = nextConfig;
