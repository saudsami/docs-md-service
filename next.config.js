/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: '/((?!api|_next|_static|favicon.ico).*)',
        destination: '/api/markdown/$1',
      },
    ]
  },
  env: {
    REDIS_URL: process.env.REDIS_URL,
    CACHE_TTL: process.env.CACHE_TTL || '86400', // 24 hours default
    SOURCE_DOMAIN: process.env.SOURCE_DOMAIN || 'https://docs.agora.io',
  },
}

module.exports = nextConfig
