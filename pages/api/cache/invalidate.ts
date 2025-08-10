import { NextApiRequest, NextApiResponse } from 'next'
import { CacheManager } from '../../../lib/cache'
import { z } from 'zod'

const InvalidateRequestSchema = z.object({
  path: z.string().optional(),
  pattern: z.string().optional(),
  all: z.boolean().optional(),
}).refine(
  (data) => data.path || data.pattern || data.all,
  { message: "Must specify either 'path', 'pattern', or 'all'" }
)

interface InvalidateResponse {
  success: boolean
  message: string
  deletedCount?: number
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<InvalidateResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      message: 'Only POST requests are allowed'
    })
  }

  try {
    const body = InvalidateRequestSchema.parse(req.body)
    const cacheManager = new CacheManager()

    let deletedCount = 0

    if (body.all) {
      deletedCount = await cacheManager.invalidatePattern('*')
      return res.status(200).json({
        success: true,
        message: 'All cache entries invalidated',
        deletedCount
      })
    }

    if (body.pattern) {
      deletedCount = await cacheManager.invalidatePattern(body.pattern)
      return res.status(200).json({
        success: true,
        message: `Cache entries matching pattern "${body.pattern}" invalidated`,
        deletedCount
      })
    }

    if (body.path) {
      await cacheManager.delete(body.path)
      deletedCount = 1
      return res.status(200).json({
        success: true,
        message: `Cache entry for path "${body.path}" invalidated`,
        deletedCount
      })
    }

    return res.status(400).json({
      success: false,
      message: 'Invalid request body'
    })

  } catch (error) {
    console.error('Cache invalidation error:', error)
    
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: `Validation error: ${error.errors.map(e => e.message).join(', ')}`
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Internal server error during cache invalidation'
    })
  }
}
