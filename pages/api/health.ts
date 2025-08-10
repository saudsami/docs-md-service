import { NextApiRequest, NextApiResponse } from 'next'
import { CacheManager } from '../../lib/cache'
import { DocumentFetcher } from '../../lib/fetcher'

interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy'
  timestamp: string
  services: {
    cache: {
      status: 'ok' | 'error'
      stats?: {
        totalKeys: number
        memoryUsage?: string
      }
      error?: string
    }
    fetcher: {
      status: 'ok' | 'error'
      error?: string
    }
  }
  version: string
  uptime: number
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<HealthResponse>
) {
  const startTime = Date.now()
  
  const health: HealthResponse = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      cache: { status: 'ok' },
      fetcher: { status: 'ok' }
    },
    version: '1.0.0',
    uptime: process.uptime()
  }

  // Check cache health
  try {
    const cacheManager = new CacheManager()
    const stats = await cacheManager.getStats()
    health.services.cache.stats = stats
  } catch (error) {
    health.services.cache.status = 'error'
    health.services.cache.error = error instanceof Error ? error.message : 'Unknown cache error'
    health.status = 'degraded'
  }

  // Check fetcher health (test connection to source)
  try {
    const fetcher = new DocumentFetcher()
    const isValid = await fetcher.validateUrl('/en')
    if (!isValid) {
      throw new Error('Source domain is not accessible')
    }
  } catch (error) {
    health.services.fetcher.status = 'error'
    health.services.fetcher.error = error instanceof Error ? error.message : 'Unknown fetcher error'
    health.status = health.status === 'healthy' ? 'degraded' : 'unhealthy'
  }

  const responseTime = Date.now() - startTime
  console.log(`Health check completed in ${responseTime}ms - Status: ${health.status}`)

  const statusCode = health.status === 'healthy' ? 200 : health.status === 'degraded' ? 200 : 503
  return res.status(statusCode).json(health)
}
