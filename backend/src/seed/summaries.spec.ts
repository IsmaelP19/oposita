import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSummaries } from './seed.service.js';

const DATA = join(import.meta.dirname, '../../seed-data');

describe('parseSummaries', () => {
  it('splits the file by topic', () => {
    const file = '# Tema 1\n\n## A\n\nUno\n\n# Tema 12\n\nDoce\n';
    expect([...parseSummaries(file)]).toEqual([
      [1, '## A\n\nUno'],
      [12, 'Doce'],
    ]);
  });

  it('has something to read for every topic of the syllabus', () => {
    const topics = JSON.parse(
      readFileSync(join(DATA, 'mairena-2026.topics.json'), 'utf8'),
    ) as { number: number }[];
    const summaries = parseSummaries(
      readFileSync(join(DATA, 'mairena-2026.summaries.md'), 'utf8'),
    );
    expect([...summaries.keys()]).toEqual(topics.map(({ number }) => number));
    for (const text of summaries.values()) {
      expect(text.length).toBeGreaterThan(500);
      expect(text).toContain('## Para ampliar');
    }
  });
});
