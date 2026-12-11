/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: true,
  },
  images: { domains: ['api.dicebear.com'] },
  webpack: (config, { isServer }) => {
    return config;
  },
}

module.exports = nextConfig;
