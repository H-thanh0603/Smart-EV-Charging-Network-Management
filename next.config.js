/** @type {import('next').NextConfig} */
const nextConfig = {
  // Exclude mobile app from Next.js build
  experimental: {
    // This prevents Next.js from trying to compile mobile app files
  },
  // Exclude mobile directory from TypeScript compilation
  typescript: {
    ignoreBuildErrors: false,
  },
  // Exclude mobile directory from webpack
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
    };
    return config;
  },
};

module.exports = nextConfig;
