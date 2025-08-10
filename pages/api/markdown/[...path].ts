import { NextApiRequest, NextApiResponse } from 'next'
import { CacheManager } from '../../../lib/cache'
import { DocumentFetcher } from '../../../lib/fetcher'
import { MarkdownConverter } from '../../../lib/markdown-converter'

interface ErrorResponse {
  error: string
  message: string
  path: string
  timestamp: string
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<string | ErrorResponse>
) {
  // Only allow GET requests
  if (req.method !== 'GET') {
    return res.status(405).json({
      error: 'Method Not Allowed',
      message: 'Only GET requests are allowed',
      path: req.url || '',
      timestamp: new Date().toISOString(),
    })
  }

  try {
    const { path } = req.query
    const pathArray = Array.isArray(path) ? path : [path].filter(Boolean)
    const fullPath = `/${pathArray.join('/')}`
    
    // Extract query parameters (excluding the path parameter)
    const { path: _, ...queryParams } = req.query
    const queryString = new URLSearchParams(
      Object.entries(queryParams).reduce((acc, [key, value]) => {
        if (typeof value === 'string') {
          acc[key] = value
        } else if (Array.isArray(value)) {
          acc[key] = value.join(',')
        }
        return acc
      }, {} as Record<string, string>)
    ).toString()

    console.log(`Processing request for path: ${fullPath}${queryString ? '?' + queryString : ''}`)

    const cacheManager = new CacheManager()
    const fetcher = new DocumentFetcher()
    const converter = new MarkdownConverter()

    // Check cache first
    const cached = await cacheManager.get(fullPath, queryString)
    if (cached) {
      console.log('Serving from cache')
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.setHeader('X-Cache-Status', 'HIT')
      res.setHeader('X-Source-URL', cached.url)
      res.setHeader('X-Cache-Timestamp', new Date(cached.timestamp).toISOString())
      
      // Optional CORS headers for browser requests
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Access-Control-Allow-Methods', 'GET')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
      
      return res.status(200).send(cached.content)
    }

    // Fetch and convert
    console.log('Cache miss, fetching from source')
    const fetchResult = await fetcher.fetchDocument(fullPath, queryString)
    const markdown = await converter.convertHtmlToMarkdown(fetchResult.content)

    // Cache the result
    await cacheManager.set(fullPath, markdown, fetchResult.url, queryString)

    // Return markdown with CORS headers (optional)
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('X-Cache-Status', 'MISS')
    res.setHeader('X-Source-URL', fetchResult.url)
    res.setHeader('X-Generation-Time', new Date().toISOString())
    
    // Optional CORS headers for browser requests
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    
    return res.status(200).send(markdown)

  } catch (error) {
    console.error('Error processing markdown request:', error)
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
    
    return res.status(500).json({
      error: 'Internal Server Error',
      message: errorMessage,
      path: req.url || '',
      timestamp: new Date().toISOString(),
    })
  }
}
