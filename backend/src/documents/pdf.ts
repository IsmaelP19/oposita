import { getDocumentProxy } from 'unpdf';
import { AppError } from '../common/app-error.js';
import { isLegalHeading, pageMarker } from './markdown.js';

export const MAX_PDF_PAGES = 300;
/** Fewer characters than this means that the page is an image, or blank. */
const MIN_PAGE_CHARS = 20;

export interface Line {
  text: string;
  /** Font size. */
  size: number;
  left: number;
  right: number;
  /** Distance from the bottom of the page. */
  y: number;
}

export interface PageRange {
  from?: number;
  to?: number;
}

export interface ConvertedDocument {
  markdown: string;
  pageCount: number | null;
  emptyPages: number[];
}

interface TextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

export async function pdfToMarkdown(
  data: Uint8Array,
  range: PageRange,
): Promise<ConvertedDocument> {
  // pdf.js takes ownership of the buffer it receives.
  const pdf = await getDocumentProxy(new Uint8Array(data)).catch(
    (error: unknown) => {
      if ((error as Error).name === 'PasswordException') {
        throw AppError.badRequest(
          'PDF_WITH_PASSWORD',
          'El PDF tiene contraseña. Guarda una copia sin ella y súbela.',
        );
      }
      throw AppError.badRequest(
        'INVALID_PDF',
        'El PDF está dañado o no se puede leer.',
      );
    },
  );
  try {
    const from = range.from ?? 1;
    const to = range.to ?? pdf.numPages;
    if (from > to || to > pdf.numPages) {
      throw AppError.badRequest(
        'INVALID_PAGE_RANGE',
        `El PDF tiene ${pdf.numPages} páginas. Revisa las que has elegido.`,
      );
    }
    if (to - from + 1 > MAX_PDF_PAGES) {
      throw AppError.badRequest(
        'TOO_MANY_PAGES',
        `Se pueden subir hasta ${MAX_PDF_PAGES} páginas a la vez. Elige solo las del tema.`,
      );
    }
    const pages: { number: number; lines: Line[] }[] = [];
    for (let number = from; number <= to; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      pages.push({
        number,
        lines: toLines(items.flatMap((item) => ('str' in item ? [item] : []))),
      });
      page.cleanup();
    }
    return pagesToMarkdown(pages);
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** Joins the fragments of each line, in the order of the file. */
export function toLines(items: readonly TextItem[]): Line[] {
  const lines: Line[] = [];
  for (const item of items) {
    if (!item.str.trim()) {
      const line = lines.at(-1);
      if (line && item.str) line.text += ' ';
      continue;
    }
    const [, , , , left, y] = item.transform;
    const size = item.height || Math.abs(item.transform[3]);
    const line = lines.at(-1);
    const sameLine =
      line &&
      Math.abs(line.y - y) < Math.max(line.size, size) * 0.5 &&
      left >= line.right - size;
    if (sameLine) {
      const gap = left - line.right;
      line.text += (gap > size * 0.15 ? ' ' : '') + item.str;
      line.right = left + item.width;
      line.size = Math.max(line.size, size);
    } else {
      lines.push({ text: item.str, size, left, right: left + item.width, y });
    }
  }
  return lines
    .map((line) => ({
      ...line,
      text: line.text.normalize('NFC').replace(/\s+/g, ' ').trim(),
    }))
    .filter((line) => line.text);
}

const isPageNumber = (text: string) =>
  /^(p[áa]g(ina|\.)?\s*)?[-–—]?\s*\d{1,4}\s*[-–—]?(\s*(de|\/)\s*\d{1,4})?$/i.test(
    text,
  );
const template = (text: string) => text.replace(/\d+/g, '#').toLowerCase();

/** The first and last lines of a page, where headers and footers are. */
function edges(lines: readonly Line[]): Set<Line> {
  const sorted = [...lines].sort((a, b) => b.y - a.y);
  return new Set([...sorted.slice(0, 3), ...sorted.slice(-3)]);
}

export function pagesToMarkdown(
  pages: readonly { number: number; lines: Line[] }[],
): ConvertedDocument {
  const repeated = new Map<string, number>();
  for (const { lines } of pages) {
    const seen = new Set([...edges(lines)].map((line) => template(line.text)));
    for (const text of seen) repeated.set(text, (repeated.get(text) ?? 0) + 1);
  }
  const threshold = Math.max(3, pages.length * 0.5);
  const cleaned = pages.map(({ number, lines }) => {
    const edge = edges(lines);
    return {
      number,
      lines: lines.filter(
        (line) =>
          !edge.has(line) ||
          !(
            isPageNumber(line.text) ||
            repeated.get(template(line.text))! >= threshold
          ),
      ),
    };
  });

  const all = cleaned.flatMap((page) => page.lines);
  const body = mostCommon(all, (line) => Math.round(line.size * 2) / 2);
  const right = Math.max(0, ...all.map((line) => line.right));
  const larger = [
    ...new Set(
      all
        .filter((line) => line.size >= body * 1.15)
        .map((line) => Math.round(line.size)),
    ),
  ].sort((a, b) => b - a);

  const blocks: string[] = [];
  const emptyPages: number[] = [];
  /** The paragraph being built, which can continue on the next page. */
  const open: { paragraph: { text: string; last: Line } | null } = {
    paragraph: null,
  };
  const close = () => {
    if (open.paragraph) blocks.push(open.paragraph.text);
    open.paragraph = null;
  };
  for (const { number, lines } of cleaned) {
    const characters = lines.reduce((sum, line) => sum + line.text.length, 0);
    if (characters < MIN_PAGE_CHARS) emptyPages.push(number);
    let marker = pageMarker(number);
    let previous: Line | null = null;
    for (const line of lines) {
      const spaced = previous
        ? previous.y - line.y > Math.max(previous.size, line.size) * 1.9
        : false;
      const bySize = line.size >= body * 1.15 && line.text.length <= 160;
      if (bySize || isLegalHeading(line.text)) {
        const level = bySize
          ? Math.min(larger.indexOf(Math.round(line.size)) + 2, 4)
          : 4;
        const hashes = '#'.repeat(level);
        // A long heading takes several lines.
        const continues =
          bySize &&
          !spaced &&
          !marker &&
          !open.paragraph &&
          previous?.size === line.size &&
          blocks.at(-1)?.startsWith(`${hashes} `);
        close();
        if (marker) blocks.push(marker);
        marker = '';
        if (continues) blocks[blocks.length - 1] += ` ${line.text}`;
        else blocks.push(`${hashes} ${line.text}`);
      } else {
        const bullet = line.text.match(/^[•●▪◦‣·–-]\s+(.*)$/);
        const numbered = /^(\d{1,2}[.)ªº]|[a-zñ][.)])\s/i.test(line.text);
        const ended =
          open.paragraph !== null &&
          /[.:;!?]$/.test(open.paragraph.text) &&
          open.paragraph.last.right < right * 0.9;
        if (bullet || numbered || spaced || ended) close();
        if (marker) {
          // Inside a paragraph that continues, the marker goes in the middle.
          if (open.paragraph) open.paragraph.text += ` ${marker}`;
          else blocks.push(marker);
          marker = '';
        }
        const text = bullet ? `- ${bullet[1]}` : line.text;
        open.paragraph = {
          text: open.paragraph ? joinLines(open.paragraph.text, text) : text,
          last: line,
        };
      }
      previous = line;
    }
    if (marker) {
      close();
      blocks.push(marker);
    }
  }
  close();
  if (emptyPages.length === pages.length) {
    throw AppError.badRequest(
      'PDF_WITHOUT_TEXT',
      'El PDF no contiene texto: parece escaneado. Pásale antes un reconocimiento de texto (OCR) y vuelve a subirlo.',
    );
  }
  return {
    markdown: blocks.join('\n\n'),
    pageCount: pages.length,
    emptyPages,
  };
}

/** Undoes the hyphen that splits a word at the end of a line. */
function joinLines(text: string, next: string): string {
  const split = text.match(/^([\s\S]*\p{L})[-\u00ad]( <!-- page \d+ -->)?$/u);
  if (split && /^\p{Ll}/u.test(next)) {
    const [word, ...rest] = next.split(' ');
    return [split[1] + word + (split[2] ?? ''), ...rest].join(' ');
  }
  return `${text} ${next}`;
}

function mostCommon(
  lines: readonly Line[],
  key: (line: Line) => number,
): number {
  const weights = new Map<number, number>();
  for (const line of lines) {
    weights.set(key(line), (weights.get(key(line)) ?? 0) + line.text.length);
  }
  return [...weights].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}
