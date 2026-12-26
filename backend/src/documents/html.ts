const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

/**
 * Converts the small, regular set of tags that mammoth produces. The result is
 * shown as text, never as HTML.
 */
export function htmlToMarkdown(html: string): string {
  const text = html
    .replace(/<img[^>]*>/g, '')
    .replace(/<table[^>]*>([\s\S]*?)<\/table>/g, (_match, table: string) =>
      tableToMarkdown(table),
    )
    .replace(
      /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g,
      (_match, level: string, content: string) =>
        `\n\n${'#'.repeat(Number(level))} ${inline(content)}\n\n`,
    )
    .replace(/<li[^>]*>/g, '\n- ')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/(p|ul|ol)>/g, '\n\n')
    .replace(/<[^>]+>/g, '');
  return decode(text)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function tableToMarkdown(table: string): string {
  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((row) =>
    [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((cell) =>
      inline(cell[1]).replaceAll('|', '/'),
    ),
  );
  if (rows.length === 0) return '';
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`;
  const [head, ...rest] = rows;
  return `\n\n${[line(head), line(head.map(() => '---')), ...rest.map(line)].join('\n')}\n\n`;
}

const inline = (html: string) =>
  html
    .replace(/<\/p>|<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const decode = (text: string) =>
  text.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity]);
