import {
  countWords,
  findQuote,
  isLegalHeading,
  shareOut,
  splitMarkdown,
  splitPages,
  stripPageMarkers,
} from './markdown.js';

const DOCUMENT = `<!-- page 4 -->

## Artículo 40. Notificación

Toda notificación deberá ser cursada <!-- page 5 --> dentro del plazo de **diez días** a partir de la fecha.

- La «sede electrónica» del organismo`;

describe('findQuote', () => {
  it('finds a quote across a page break and ignores marks and case', () => {
    expect(
      findQuote(DOCUMENT, 'toda notificación deberá ser cursada dentro'),
    ).toEqual({ page: 4 });
    expect(findQuote(DOCUMENT, '"plazo de diez días a partir"')).toEqual({
      page: 5,
    });
    expect(findQuote(DOCUMENT, 'La "sede electrónica" del…')).toEqual({
      page: 5,
    });
  });

  it('rejects changed, invented and very short quotes', () => {
    expect(findQuote(DOCUMENT, 'dentro del plazo de quince días')).toBeNull();
    expect(findQuote(DOCUMENT, 'diez días')).toBeNull();
    expect(findQuote(DOCUMENT, '')).toBeNull();
  });

  it('has no page when the document has none', () => {
    expect(findQuote('El plazo es de diez días.', 'plazo es de diez')).toEqual({
      page: null,
    });
  });
});

describe('splitMarkdown', () => {
  const words = (count: number, word: string) =>
    Array.from({ length: count }, () => word).join(' ');

  it('cuts at headings, keeps all the text and repeats the page', () => {
    const text = [
      '<!-- page 1 -->',
      '## Uno',
      words(70, 'uno'),
      '<!-- page 2 -->',
      '## Dos',
      words(70, 'dos'),
      '## Tres',
      words(70, 'tres'),
    ].join('\n\n');
    const parts = splitMarkdown(text, 100);
    expect(parts.map((part) => part.text.match(/## \w+/)?.[0])).toEqual([
      '## Uno',
      '## Dos',
      '## Tres',
    ]);
    expect(parts[2].text).toMatch(/^<!-- page 2 -->/);
    expect(parts.reduce((sum, part) => sum + part.words, 0)).toBe(
      countWords(text),
    );
  });

  it('cuts a paragraph longer than a part and joins a short tail', () => {
    const long = Array.from({ length: 30 }, () => `${words(9, 'a')} fin.`).join(
      ' ',
    );
    const parts = splitMarkdown(`${long}\n\nCola corta.`, 100);
    expect(parts).toHaveLength(3);
    expect(parts[2].text).toMatch(/Cola corta\.$/);
    for (const part of parts) expect(part.words).toBeLessThan(120);
  });
});

it('shares questions by length without losing any', () => {
  expect(shareOut(10, [300, 100, 100])).toEqual([6, 2, 2]);
  expect(shareOut(7, [1, 1, 1])).toEqual([3, 2, 2]);
  expect(shareOut(1, [5, 9])).toEqual([0, 1]);
});

it('recognises legal headings, not sentences that mention them', () => {
  expect(isLegalHeading('Artículo 21. Obligación de resolver.')).toBe(true);
  expect(isLegalHeading('TÍTULO IV')).toBe(true);
  expect(isLegalHeading('artículo que regula los plazos')).toBe(false);
  expect(isLegalHeading('Artículo 21 de la presente ley,')).toBe(false);
});

it('hides page marks', () => {
  expect(stripPageMarkers(DOCUMENT)).not.toContain('<!--');
});

describe('splitPages', () => {
  it('separates the pages without their marks or the empty ones', () => {
    expect(
      splitPages(
        '<!-- page 1 -->\n\nUno\n\n<!-- page 2 -->\n\n<!-- page 3 -->\nTres',
      ),
    ).toEqual([
      { page: 1, markdown: 'Uno' },
      { page: 3, markdown: 'Tres' },
    ]);
  });

  it('keeps a document without pages whole', () => {
    expect(splitPages('# Tema\n\nTexto')).toEqual([
      { page: null, markdown: '# Tema\n\nTexto' },
    ]);
  });
});
