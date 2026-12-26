import { convert } from './convert.js';
import { htmlToMarkdown } from './html.js';
import { pagesToMarkdown, type Line } from './pdf.js';

const line = (text: string, y: number, extra: Partial<Line> = {}): Line => ({
  text,
  y,
  size: 10,
  left: 50,
  right: 540,
  ...extra,
});

/** Smallest PDF that a reader accepts, with one line of text for each entry. */
function buildPdf(pages: string[][]): Buffer {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  pages.forEach((lines, i) => {
    const text = lines
      .map((item, n) => `BT /F1 11 Tf 50 ${780 - n * 14} Td (${item}) Tj ET`)
      .join('\n');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
      `<< /Length ${Buffer.byteLength(text, 'latin1')} >>\nstream\n${text}\nendstream`,
    );
  });
  let file = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    file += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return Buffer.from(file, 'latin1');
}

describe('PDF', () => {
  it('reads the chosen pages and marks where each one starts', async () => {
    const pdf = buildPdf([
      ['Primera página del tema con texto suficiente'],
      ['La segunda página habla de los plazos'],
      ['La tercera página habla de los recursos'],
    ]);
    const result = await convert(pdf, 'tema.pdf', { from: 2, to: 3 });
    expect(result.pageCount).toBe(2);
    expect(result.markdown).toContain('<!-- page 2 -->');
    expect(result.markdown).toContain('segunda página habla');
    expect(result.markdown).not.toContain('Primera');
  });

  it('explains what is wrong with a file it cannot use', async () => {
    const code = (data: Buffer, name: string, range = {}) =>
      convert(data, name, range).then(
        () => null,
        (error: { code: string }) => error.code,
      );
    const pdf = buildPdf([['Una sola página con texto suficiente']]);
    expect(await code(pdf, 'a.pdf', { from: 1, to: 9 })).toBe(
      'INVALID_PAGE_RANGE',
    );
    expect(await code(buildPdf([[], []]), 'escaneado.pdf')).toBe(
      'PDF_WITHOUT_TEXT',
    );
    expect(await code(Buffer.from('%PDF-1.4 roto'), 'a.pdf')).toBe(
      'INVALID_PDF',
    );
    expect(await code(Buffer.from('MZ\0\0'), 'programa.exe')).toBe(
      'UNSUPPORTED_FORMAT',
    );
    expect(await code(Buffer.from('PK roto'), 'a.docx')).toBe('INVALID_DOCX');
    expect(await code(Buffer.from('  \n '), 'a.txt')).toBe('EMPTY_DOCUMENT');
  });
});

describe('pagesToMarkdown', () => {
  it('drops repeated headers, footers and page numbers', () => {
    const pages = [1, 2, 3, 4].map((number) => ({
      number,
      lines: [
        line('Academia Ejemplo - Tema 12', 800),
        line(`Contenido propio de la página ${'abcd'[number - 1]}.`, 700),
        line('Más contenido en el centro de la hoja', 680),
        line('Otra línea con contenido', 660),
        line(`Página ${number} de 4`, 30),
      ],
    }));
    const { markdown } = pagesToMarkdown(pages);
    expect(markdown).not.toMatch(/Academia|de 4/);
    expect(markdown).toContain('Contenido propio de la página c.');
  });

  it('joins lines, split words and paragraphs that cross a page', () => {
    const { markdown, emptyPages } = pagesToMarkdown([
      {
        number: 1,
        lines: [
          line('PLAZOS', 780, { size: 16, right: 120 }),
          line('El plazo máximo para noti-', 760),
          line(
            'ficar la resolución será el fijado por la norma y no podrá',
            748,
          ),
        ],
      },
      {
        number: 2,
        lines: [
          line('exceder de seis meses.', 780, { right: 200 }),
          line('Otro párrafo distinto.', 768, { right: 200 }),
          line('• Primer punto', 756, { right: 150 }),
          line('Artículo 22. Suspensión', 740, { right: 200 }),
        ],
      },
      { number: 3, lines: [] },
    ]);
    expect(markdown.split('\n\n')).toEqual([
      '<!-- page 1 -->',
      '## PLAZOS',
      'El plazo máximo para notificar la resolución será el fijado por la norma y no podrá <!-- page 2 --> exceder de seis meses.',
      'Otro párrafo distinto.',
      '- Primer punto',
      '#### Artículo 22. Suspensión',
      '<!-- page 3 -->',
    ]);
    expect(emptyPages).toEqual([3]);
  });
});

it('converts the HTML of a Word document', () => {
  expect(
    htmlToMarkdown(
      '<h1>Tema <strong>1</strong></h1><p>Texto &amp; más</p><ul><li>Uno</li><li>Dos</li></ul><table><tr><td><p>RAID</p></td><td><p>Discos</p></td></tr><tr><td>5</td><td>3</td></tr></table><img src="data:x" />',
    ),
  ).toBe(
    '# Tema 1\n\nTexto & más\n\n- Uno\n- Dos\n\n| RAID | Discos |\n| --- | --- |\n| 5 | 3 |',
  );
});

it('reads old text files', async () => {
  const { markdown } = await convert(
    Buffer.from('Notificaci\xf3n\r\nadministrativa', 'latin1'),
    'tema.txt',
    {},
  );
  expect(markdown).toBe('Notificación\nadministrativa');
});
