import { describe, expect, it } from 'vitest';
import { outlinePoints, topicCoverage } from './outline.js';

describe('outlinePoints', () => {
  it('splits the description of a topic into its points', () => {
    expect(outlinePoints('DAS, NAS, SAN, RAID y capacidad.')).toEqual([
      'DAS',
      'NAS',
      'SAN',
      'RAID',
      'Capacidad',
    ]);
    expect(outlinePoints('Phishing y nociones de SPF, DKIM y DMARC.')).toEqual([
      'Phishing',
      'SPF',
      'DKIM',
      'DMARC',
    ]);
  });

  it('drops the heading before a colon', () => {
    expect(
      outlinePoints('Real Decreto 311/2022: principios y medidas.'),
    ).toEqual(['Principios', 'Medidas']);
  });

  it('gives no points without a description', () => {
    expect(outlinePoints(null)).toEqual([]);
    expect(outlinePoints('')).toEqual([]);
  });
});

describe('topicCoverage', () => {
  it('counts questions by type and by point, ignoring case and accents', () => {
    const coverage = topicCoverage('Categorización, medidas y auditoría.', [
      { type: 'THEORETICAL', tags: ['CATEGORIZACION', 'medidas'] },
      { type: 'PRACTICAL', tags: ['medidas'] },
      { type: 'THEORETICAL', tags: ['examen oficial'] },
    ]);
    expect(coverage).toEqual({
      theoretical: 2,
      practical: 1,
      points: [
        { name: 'Categorización', questionCount: 1 },
        { name: 'Medidas', questionCount: 2 },
        { name: 'Auditoría', questionCount: 0 },
      ],
      unclassified: 1,
    });
  });
});
