import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import type { Correction } from '../../core/models';
import { provideRouter } from '@angular/router';
import { Explanation, splitExplanation } from './explanation';

const CORRECTION: Correction = {
  isCorrect: false,
  correctIndex: 0,
  explanation: 'Lo fija la ley.',
  source: 'tema.pdf, página 3',
  reference: '«dentro del plazo de diez días»',
  isGenerated: true,
  documentId: 'd1',
  sourcePage: 3,
};

function open(correction: Correction): HTMLElement {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
  const fixture = TestBed.createComponent(Explanation);
  fixture.componentRef.setInput('correction', correction);
  fixture.componentRef.setInput('questionId', null);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}
const render = (correction: Correction) => open(correction).textContent;

describe('Explanation', () => {
  it('shows where a generated answer comes from and warns about the AI', () => {
    const text = render(CORRECTION);
    expect(text).toContain('«dentro del plazo de diez días»');
    expect(text).toContain('tema.pdf, página 3');
    expect(text).toContain('generada con IA');
  });

  it('links to the page of the document while it exists', () => {
    const link = open(CORRECTION).querySelector('a');
    expect(link?.getAttribute('href')).toBe('/documentos/d1?pagina=3');
  });

  it('has no link when the document was deleted', () => {
    expect(open({ ...CORRECTION, documentId: null }).querySelector('a')).toBeNull();
  });

  it('lists why each wrong option is wrong', () => {
    const explanation =
      'Reparte la paridad.\n\nPor qué no las otras:\n- «RAID 0: rápido»: no guarda paridad.\n- RAID 1: duplica los datos.';
    const items = open({ ...CORRECTION, explanation }).querySelectorAll('li');
    expect([...items].map((item) => item.textContent?.trim().replace(/\s+/g, ' '))).toEqual([
      'RAID 0: rápido no guarda paridad.',
      'RAID 1 duplica los datos.',
    ]);
  });

  it('keeps the text as it is when the reasons have another format', () => {
    const text = 'Sí.\n\nPor qué no las otras:\nPorque no.';
    expect(splitExplanation(text)).toEqual({ why: text, wrong: [] });
  });

  it('does not attribute the other questions to an AI', () => {
    const text = render({ ...CORRECTION, isGenerated: false });
    expect(text).toContain('Fuente:');
    expect(text).not.toContain('IA');
  });
});
