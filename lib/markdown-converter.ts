import TurndownService from 'turndown'
import * as cheerio from 'cheerio'

interface ConversionOptions {
  preserveCodeBlocks?: boolean
  preserveTables?: boolean
  removeScripts?: boolean
  baseUrl?: string
}

export class MarkdownConverter {
  private turndown: TurndownService

  constructor(options: ConversionOptions = {}) {
    this.turndown = new TurndownService({
      headingStyle: 'atx',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
      fence: '```',
      emDelimiter: '*',
      strongDelimiter: '**',
      linkStyle: 'inlined',
    })

    // Configure turndown rules
    this.setupTurndownRules(options)
  }

  private setupTurndownRules(options: ConversionOptions): void {
    // Preserve code blocks with syntax highlighting
    this.turndown.addRule('codeBlocks', {
      filter: ['pre'],
      replacement: (content, node) => {
        const codeElement = node.querySelector('code')
        const className = codeElement?.getAttribute('class') || ''
        const language = className.match(/language-(\w+)/)?.[1] || ''
        
        return `\n\`\`\`${language}\n${content.trim()}\n\`\`\`\n\n`
      }
    })

    // Handle tables better
    this.turndown.addRule('tables', {
      filter: 'table',
      replacement: (content, node) => {
        // Extract table structure using cheerio for better parsing
        const $ = cheerio.load(`<table>${node.innerHTML}</table>`)
        const rows = $('tr').toArray()
        
        if (rows.length === 0) return content

        let markdown = '\n'
        
        rows.forEach((row, index) => {
          const cells = $(row).find('td, th').toArray()
          const cellContents = cells.map(cell => $(cell).text().trim())
          
          markdown += '| ' + cellContents.join(' | ') + ' |\n'
          
          // Add header separator after first row
          if (index === 0 && $(row).find('th').length > 0) {
            markdown += '|' + ' --- |'.repeat(cellContents.length) + '\n'
          }
        })
        
        return markdown + '\n'
      }
    })

    // Handle navigation elements
    this.turndown.addRule('navigation', {
      filter: ['nav', '.navigation', '.breadcrumb'],
      replacement: () => ''
    })

    // Handle alerts/callouts
    this.turndown.addRule('alerts', {
      filter: ['.alert', '.callout', '.note', '.warning', '.info'],
      replacement: (content, node) => {
        const className = node.getAttribute('class') || ''
        let alertType = 'note'
        
        if (className.includes('warning')) alertType = 'warning'
        else if (className.includes('info')) alertType = 'info'
        else if (className.includes('error')) alertType = 'error'
        
        return `\n> **${alertType.toUpperCase()}**: ${content.trim()}\n\n`
      }
    })
  }

  public async convertHtmlToMarkdown(html: string, options: ConversionOptions = {}): Promise<string> {
    try {
      // Load HTML with cheerio for preprocessing
      const $ = cheerio.load(html)

      // Remove unwanted elements
      if (options.removeScripts !== false) {
        $('script, style, noscript').remove()
      }
      
      // Remove navigation, headers, footers that aren't content
      $('.header, .footer, .sidebar, .navigation, #header, #footer').remove()
      
      // Focus on main content area
      const mainContent = $('main, .content, .documentation, article, .doc-content').first()
      const contentToConvert = mainContent.length > 0 ? mainContent.html() || '' : $.html()

      // Convert to markdown
      let markdown = this.turndown.turndown(contentToConvert)

      // Post-process markdown
      markdown = this.postProcessMarkdown(markdown)

      return markdown
    } catch (error) {
      console.error('Error converting HTML to markdown:', error)
      throw new Error('Failed to convert HTML to markdown')
    }
  }

  private postProcessMarkdown(markdown: string): string {
    // Clean up excessive newlines
    markdown = markdown.replace(/\n{3,}/g, '\n\n')
    
    // Fix spacing around headers
    markdown = markdown.replace(/^(#{1,6})\s*(.+)$/gm, '$1 $2')
    
    // Clean up list formatting
    markdown = markdown.replace(/^(\s*[-*+])\s*$/gm, '')
    
    // Fix link formatting
    markdown = markdown.replace(/\[([^\]]*)\]\(\s*([^)]*)\s*\)/g, '[$1]($2)')
    
    return markdown.trim()
  }
}
