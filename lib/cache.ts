import { getRedisClient } from './redis'

export interface CacheEntry {
  content: string
  timestamp: number
  url: string
}

export class CacheManager {
  private redis: any
  private ttl: number

  constructor() {
    this.ttl = parseInt(process.env.CACHE_TTL || '86400', 10) // 24 hours default
  }

  private async getRedis() {
    if (!this.redis) {
      this.redis = await getRedisClient()
    }
    return this.redis
  }

  private getCacheKey(path: string, queryParams: string = ''): string {
    const fullPath = queryParams ? `${path}?${queryParams}` : path
    return `markdown:${fullPath}`
  }

  async get(path: string, queryParams: string = ''): Promise<CacheEntry | null> {
    try {
      const redis = await this.getRedis()
      const key = this.getCacheKey(path, queryParams)
      const cached = await redis.get(key)
      
      if (!cached) return null
      
      const entry: CacheEntry = JSON.parse(cached)
      
      // Check if entry is still valid
      const now = Date.now()
      if (now - entry.timestamp > this.ttl * 1000) {
        await this.delete(path, queryParams)
        return null
      }
      
      return entry
    } catch (error) {
      console.error('Cache get error:', error)
      return null
    }
  }

  async set(path: string, content: string, url: string, queryParams: string = ''): Promise<void> {
    try {
      const redis = await this.getRedis()
      const key = this.getCacheKey(path, queryParams)
      
      const entry: CacheEntry = {
        content,
        timestamp: Date.now(),
        url
      }
      
      await redis.setex(key, this.ttl, JSON.stringify(entry))
    } catch (error) {
      console.error('Cache set error:', error)
    }
  }

  async delete(path: string, queryParams: string = ''): Promise<void> {
    try {
      const redis = await this.getRedis()
      const key = this.getCacheKey(path, queryParams)
      await redis.del(key)
    } catch (error) {
      console.error('Cache delete error:', error)
    }
  }

  async invalidatePattern(pattern: string): Promise<number> {
    try {
      const redis = await this.getRedis()
      const keys = await redis.keys(`markdown:${pattern}`)
      
      if (keys.length === 0) return 0
      
      const deleted = await redis.del(...keys)
      return deleted
    } catch (error) {
      console.error('Cache invalidate pattern error:', error)
      return 0
    }
  }

  async getStats(): Promise<{ totalKeys: number; memoryUsage?: string }> {
    try {
      const redis = await this.getRedis()
      const keys = await redis.keys('markdown:*')
      const info = await redis.info('memory')
      const memoryMatch = info.match(/used_memory_human:([^\r\n]+)/)
      
      return {
        totalKeys: keys.length,
        memoryUsage: memoryMatch?.[1]?.trim()
      }
    } catch (error) {
      console.error('Cache stats error:', error)
      return { totalKeys: 0 }
    }
  }
}
