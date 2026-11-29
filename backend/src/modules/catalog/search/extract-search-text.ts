import type {} from 'mdast-util-directive'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'

const markdownParser = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkDirective)

/**
 * Преобразует Markdown в обычный поисковый текст.
 *
 * Оставляет:
 * - текст абзацев и заголовков;
 * - содержимое ссылок;
 * - inline-код и блоки кода;
 * - подписи изображений;
 * - заголовки :::note, :::warning, :::smart.
 *
 * Не индексирует Markdown-маркеры, HTML-теги,
 * CSS и URL-адреса изображений.
 */

export function extractSearchText(
  markdown: string,
): string {
  const tree = markdownParser.parse(markdown)
  const fragments: string[] = []

  visit(tree, (node) => {
    switch (node.type) {
      case 'text':
      case 'inlineCode':
      case 'code': {
        fragments.push(node.value)
        break
      }

      case 'image': {
        if (node.alt) {
          fragments.push(node.alt)
        }
        break
      }

      case 'containerDirective': {
        const header = node.attributes?.header

        if (typeof header === 'string') {
          fragments.push(header)
        }

        break
      }

      default:
        break
    }
  })

  return fragments
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}
