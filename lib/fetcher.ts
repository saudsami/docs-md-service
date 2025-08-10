import { z } from 'zod'

const FetchOptionsSchema = z.object({
  timeout: z.number().optional().default(10000),
  retries: z.number().optional().default(3),
  userAgent: z.string().optional().default('docs-md-service/1.0.0'),
})

type FetchOptions = z.infer<typeof FetchOptionsSchema>

export interface FetchResult {
  content: string
  status: number
  url: string
  contentType: string
}

export class DocumentFetcher {
  private sourceDomain: string

  constructor() {
    this.sourceDomain = process.env.SOURCE_DOMAIN || 'https://docs.agora.io'
  }

  private buildSourceUrl(path: string, queryParams?: string): string {
    // Ensure path starts with /
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    const baseUrl = `${this.sourceDomain}${normalizedPath}`
    
    return queryParams ? `${baseUrl}?${queryParams}` : baseUrl
  }

  private async fetchWithRetry(
    url: string, 
    options: FetchOptions, 
    attempt: number = 1
  ): Promise<Response> {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), options.timeout)

      const response = await fetch(url, {
        headers: {
          'User-Agent': options.userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Cache-Control': 'no-cache',
        },
        signal: controller.signal,
      })

      clearTimeout(timeoutId)
      return response
    } catch (error) {
      if (attempt < options.retries) {
        const delay = Math.pow(2, attempt) * 1000 // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay))
        return this.fetchWithRetry(url, options, attempt + 1)
      }
      throw error
    }
  }

  async fetchDocument(path: string, queryParams?: string): Promise<FetchResult> {
    const options = FetchOptionsSchema.parse({})
    const url = this.buildSourceUrl(path, queryParams)

    try {
      console.log(`Fetching document from: ${url}`)
      
      const response = await this.fetchWithRetry(url, options)
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const contentType = response.headers.get('content-type') || ''
      
      if (!contentType.includes('text/html')) {
        throw new Error(`Expected HTML content, got: ${contentType}`)
      }

      const content = await response.text()
      
      if (!content.trim()) {
        throw new Error('Empty response received')
      }

      return {
        content,
        status: response.status,
        url: response.url,
        contentType,
      }
    } catch (error) {
      console.error(`Failed to fetch document from ${url}:`, error)
      throw new Error(`Failed to fetch document: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async validateUrl(path: string, queryParams?: string): Promise<boolean> {
    try {
      const url = this.buildSourceUrl(path, queryParams)
      const response = await fetch(url, { method: 'HEAD' })
      return response.ok
    } catch {
      return false
    }
  }
}
