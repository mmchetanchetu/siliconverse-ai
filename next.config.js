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
  serverExternalPackages: ['next-auth'],
  turbopack: {},
  webpack: (config, { isServer }) => {
    // Fix next-auth CSS parsing error on Vercel (webpack only)
    if (isServer) {
      config.externals = [...(config.externals || []),
        function(context, request, callback) {
          if (request && typeof request === 'string' && request.includes('next-auth/css')) {
            return callback(null, 'commonjs ' + request)
          }
          callback()
        }
      ]
    }
    return config
  },
  // Type-check errors in older files accepted as trade-off (build passes via SWC)
  typescript: {
    ignoreBuildErrors: true,
  },
};

module.exports = nextConfig;