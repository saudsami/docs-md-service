# Dynamic Markdown Documentation Service

A high-performance service that mirrors documentation from `docs.agora.io` and serves them as markdown from `docs-md.agora.io`.

## 🚀 Quick Start

### Local Development

1. Clone the repository:
```bash
git clone <your-repo-url>
cd docs-md-service
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env.local
# Edit .env.local with your Redis URL and other settings
```

4. Start development server:
```bash
npm run dev
```

### Deployment to Vercel

1. Install Vercel CLI:
```bash
npm i -g vercel
```

2. Deploy:
```bash
vercel
```

3. Set environment variables in Vercel dashboard:
   - `REDIS_URL`: Your Redis connection string
   - `CACHE_TTL`: Cache expiration time in seconds (optional)
   - `SOURCE_DOMAIN`: Source domain to mirror (optional)

## 🔧 API Endpoints

- `GET /{...path}` - Get markdown for any path
- `POST /api/cache/invalidate` - Invalidate cache entries
- `GET /api/health` - Service health check

## 📊 Features

- ✅ Perfect URL mirroring
- ✅ Query parameter support
- ✅ Smart Redis caching
- ✅ Server-side HTML conversion
- ✅ Sub-100ms cached responses
- ✅ Production-ready error handling

## 🛠️ Tech Stack

- **Framework**: Next.js 14
- **Cache**: Redis
- **Conversion**: Turndown + Cheerio
- **Deployment**: Vercel
- **Language**: TypeScript

## 📝 License

MIT