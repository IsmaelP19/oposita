/** Marks where each page starts. Kept in the Markdown and hidden from the reader. */
export const pageMarker = (page: number): string => `<!-- page ${page} -->`;
const PAGE_MARKER = /<!-- page (\d+) -->/g;

/** Short lines of legal and study texts that work as headings whatever their size. */
const HEADING =
  /^(art[íi]culo|cap[íi]tulo|t[íi]tulo|secci[óo]n|tema|anexo|disposici[óo]n (adicional|transitoria|derogatoria|final))\s+([\divxlc]+|primer|segund|tercer|cuart|quint|[úu]nic)/i;

export function isLegalHeading(line: string): boolean {
  return line.length <= 160 && HEADING.test(line) && !/[,;:]$/.test(line);
}

export function stripPageMarkers(markdown: string): string {
  return markdown
    .replace(PAGE_MARKER, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface PageText {
  /** Null when the document has no pages. */
  page: number | null;
  markdown: string;
}

/** The document page by page, without the marks and without the empty pages. */
export function splitPages(markdown: string): PageText[] {
  const [before, ...rest] = markdown.split(PAGE_MARKER);
  const pages: PageText[] = [{ page: null, markdown: before }];
  // The capture group leaves the numbers between the texts.
  for (let index = 0; index < rest.length; index += 2) {
    pages.push({ page: Number(rest[index]), markdown: rest[index + 1] });
  }
  return pages
    .map(({ page, markdown: text }) => ({ page, markdown: text.trim() }))
    .filter(({ markdown: text }) => text !== '');
}

export function countWords(markdown: string): number {
  return stripPageMarkers(markdown).match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
}

/** Leaves only what matters to compare a quote with its source. */
function comparable(text: string): string {
  return text
    .replace(PAGE_MARKER, ' ')
    .normalize('NFKC')
    .replace(/[«»“”„"'‘’`*_#|]/g, ' ')
    .replace(/[‐‑‒–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export interface QuoteLocation {
  /** Page where the quote starts. Null when the document has no pages. */
  page: number | null;
}

/** Finds a literal quote, ignoring case, spacing, quotation marks and page breaks. */
export function findQuote(
  markdown: string,
  quote: string,
): QuoteLocation | null {
  const needle = comparable(quote).replace(/^[\s.…]+|[\s.…]+$/g, '');
  if (needle.length < 15) return null;
  const position = comparable(markdown).indexOf(needle);
  if (position === -1) return null;
  let page: number | null = null;
  for (const marker of markdown.matchAll(PAGE_MARKER)) {
    if (comparable(markdown.slice(0, marker.index)).length > position) break;
    page = Number(marker[1]);
  }
  return { page };
}

export interface Part {
  text: string;
  words: number;
}

/**
 * Splits a document into parts of a similar size, preferably at headings. Each
 * part starts with the marker of the page it belongs to.
 */
export function splitMarkdown(markdown: string, maxWords: number): Part[] {
  const blocks = markdown
    .split(/\n{2,}/)
    .flatMap((block) => splitLongBlock(block, maxWords));
  const parts: Part[] = [];
  let current: string[] = [];
  let words = 0;
  let page: string | null = null;
  const flush = () => {
    if (words > 0) parts.push({ text: current.join('\n\n'), words });
    current = page ? [page] : [];
    words = 0;
  };
  for (const block of blocks) {
    const size = countWords(block);
    const startsSection = /^#{1,6} /.test(block);
    if (words + size > maxWords || (startsSection && words >= maxWords * 0.6)) {
      flush();
    }
    current.push(block);
    words += size;
    page = [...block.matchAll(PAGE_MARKER)].at(-1)?.[0] ?? page;
  }
  flush();
  // A short tail is not worth a request of its own.
  const last = parts.at(-1);
  if (parts.length > 1 && last && last.words < maxWords * 0.15) {
    parts.pop();
    const previous = parts.at(-1)!;
    previous.text += `\n\n${last.text}`;
    previous.words += last.words;
  }
  return parts;
}

function splitLongBlock(block: string, maxWords: number): string[] {
  if (countWords(block) <= maxWords) return [block];
  const pieces: string[] = [];
  let piece = '';
  for (const sentence of block.split(/(?<=[.;:!?\n])\s+/)) {
    if (piece && countWords(`${piece} ${sentence}`) > maxWords) {
      pieces.push(piece);
      piece = '';
    }
    piece = piece ? `${piece} ${sentence}` : sentence;
  }
  if (piece) pieces.push(piece);
  return pieces;
}

/** Shares questions among parts by their length. The result adds up to `total`. */
export function shareOut(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0) return weights.map(() => 0);
  const exact = weights.map((weight) => (total * weight) / sum);
  const shares = exact.map(Math.floor);
  const missing = total - shares.reduce((a, b) => a + b, 0);
  exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest)
    .slice(0, missing)
    .forEach(({ index }) => shares[index]++);
  return shares;
}
