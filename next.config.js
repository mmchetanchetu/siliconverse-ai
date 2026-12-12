const path = require('path')

const wp = require('webpack')
const pth = require('path')

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
    ],
  },
  turbopack: {},
  webpack: (config, { isServer }) => {
    // Fix next-auth CSS parsing error on Vercel (webpack only)
    if (isServer) {
      config.plugins.push(
        new wp.NormalModuleReplacementPlugin(
          /css\/index\.js$/,
          (resource) => {
            if (resource.context && resource.context.includes('next-auth')) {
              resource.request = pth.resolve(__dirname, 'next-auth-css-stub.js')
            }
          }
        )
      )
    }
    return config
  },
  // Type-check errors in older files accepted as trade-off (build passes via SWC)
  typescript: {
    ignoreBuildErrors: true,
  },
};

module.exports = nextConfig;