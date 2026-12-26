import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import type { Correction } from '../../core/models';
import { Explanation } from './explanation';

const CORRECTION: Correction = {
  isCorrect: false,
  correctIndex: 0,
  explanation: 'Lo fija la ley.',
  source: 'tema.pdf, página 3',
  reference: '«dentro del plazo de diez días»',
  isGenerated: true,
};

function render(correction: Correction): string {
  TestBed.configureTestingModule({ providers: [provideHttpClient()] });
  const fixture = TestBed.createComponent(Explanation);
  fixture.componentRef.setInput('correction', correction);
  fixture.componentRef.setInput('questionId', null);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).textContent;
}

describe('Explanation', () => {
  it('shows where a generated answer comes from and warns about the AI', () => {
    const text = render(CORRECTION);
    expect(text).toContain('«dentro del plazo de diez días»');
    expect(text).toContain('tema.pdf, página 3');
    expect(text).toContain('generada con IA');
  });

  it('does not attribute the other questions to an AI', () => {
    const text = render({ ...CORRECTION, isGenerated: false });
    expect(text).toContain('Fuente:');
    expect(text).not.toContain('IA');
  });
});
