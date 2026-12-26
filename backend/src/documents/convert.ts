import mammoth from 'mammoth';
import { AppError } from '../common/app-error.js';
import { htmlToMarkdown } from './html.js';
import {
  pdfToMarkdown,
  type ConvertedDocument,
  type PageRange,
} from './pdf.js';

/** A topic of 300 pages has about 1 million characters. */
export const MAX_MARKDOWN_CHARS = 2_000_000;

const startsWith = (data: Uint8Array, text: string) =>
  Buffer.from(data.subarray(0, text.length)).toString('latin1') === text;

/** The content decides the format. The name only tells plain text from the rest. */
export async function convert(
  data: Uint8Array,
  fileName: string,
  range: PageRange,
): Promise<ConvertedDocument> {
  let result: ConvertedDocument;
  if (startsWith(data, '%PDF-')) {
    result = await pdfToMarkdown(data, range);
  } else if (range.from !== undefined || range.to !== undefined) {
    throw AppError.badRequest(
      'PAGES_ONLY_IN_PDF',
      'Solo se pueden elegir páginas en un PDF.',
    );
  } else if (startsWith(data, 'PK') && /\.docx$/i.test(fileName)) {
    result = plain(await docxToMarkdown(data));
  } else if (/\.(md|markdown|txt)$/i.test(fileName)) {
    result = plain(decodeText(data));
  } else {
    throw AppError.badRequest(
      'UNSUPPORTED_FORMAT',
      'Formato no compatible. Sube un PDF, un Word (.docx), un Markdown o un texto.',
    );
  }
  // PostgreSQL does not store null characters.
  result.markdown = result.markdown.replaceAll('\0', '');
  if (!/[\p{L}\p{N}]/u.test(result.markdown)) {
    throw AppError.badRequest('EMPTY_DOCUMENT', 'El archivo no tiene texto.');
  }
  if (result.markdown.length > MAX_MARKDOWN_CHARS) {
    throw AppError.badRequest(
      'DOCUMENT_TOO_LONG',
      'El archivo tiene demasiado texto para un tema. Divídelo.',
    );
  }
  return result;
}

const plain = (markdown: string): ConvertedDocument => ({
  markdown,
  pageCount: null,
  emptyPages: [],
});

async function docxToMarkdown(data: Uint8Array): Promise<string> {
  try {
    const { value } = await mammoth.convertToHtml({
      buffer: Buffer.from(data),
    });
    return htmlToMarkdown(value);
  } catch {
    throw AppError.badRequest(
      'INVALID_DOCX',
      'El documento de Word está dañado o no se puede leer.',
    );
  }
}

function decodeText(data: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    text = new TextDecoder('windows-1252').decode(data);
  }
  return text.replace(/\r\n?/g, '\n').trim();
}
