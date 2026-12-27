import { type Copy, CopyError, parseCopy } from './copy-format.js';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function valid(): Copy {
  return {
    format: 'oposita-copia',
    version: 1,
    exportedAt: '2026-12-27T10:00:00.000Z',
    bank: [
      {
        id: id(1),
        slug: 'x',
        name: 'X',
        organization: 'Y',
        year: 2026,
        group: null,
        description: null,
        officialReference: null,
        officialUrl: null,
        optionsPerQuestion: 3,
        isPublished: true,
        topics: [
          {
            id: id(2),
            number: 1,
            title: 'T',
            description: null,
            summary: null,
          },
        ],
        exams: [],
        questions: [
          {
            id: id(3),
            topicId: id(2),
            externalId: 'Q-1',
            type: 'THEORETICAL',
            difficulty: 'EASY',
            statement: '¿?',
            options: ['a', 'b', 'c'],
            correctOptionIndex: 2,
            explanation: null,
            source: null,
            reference: null,
            tags: [],
            caseName: null,
            casePosition: null,
            shuffleOptions: true,
            isActive: true,
            isGenerated: false,
            sourcePage: null,
            version: 1,
          },
        ],
      },
    ],
    progress: [
      {
        oppositionId: id(1),
        examDate: null,
        bookmarks: [],
        reviews: [],
        sessions: [],
        examDateRemovedAt: null,
        reset: null,
        removedBookmarks: [],
        reports: [],
      },
    ],
  };
}

function rejection(change: (copy: Copy) => void) {
  const copy = valid();
  change(copy);
  try {
    parseCopy(copy);
  } catch (error) {
    if (error instanceof CopyError) return [error.reason, error.path];
    throw error;
  }
  return null;
}

describe('parseCopy', () => {
  it('accepts a valid file and drops what it does not know', () => {
    expect(parseCopy({ ...valid(), later: 1 })).toEqual(valid());
  });

  it('tells apart other files, newer copies and damaged ones', () => {
    for (const other of [null, [], 'text', {}, { format: 'other' }]) {
      expect(() => parseCopy(other)).toThrow(/NOT_A_COPY/);
    }
    expect(rejection((copy) => (copy.version = 2))).toEqual([
      'NEWER_VERSION',
      'version',
    ]);
    expect(rejection((copy) => (copy.version = 0))).toEqual([
      'INVALID',
      'version',
    ]);
  });

  it('says where the file is wrong', () => {
    expect(rejection((copy) => (copy.bank[0].topics[0].number = 1.5))).toEqual([
      'INVALID',
      'bank[0].topics[0].number',
    ]);
    expect(
      rejection((copy) => (copy.bank[0].questions[0].statement = 'a\0')),
    ).toEqual(['INVALID', 'bank[0].questions[0].statement']);
    expect(rejection((copy) => (copy.exportedAt = 'ayer'))).toEqual([
      'INVALID',
      'exportedAt',
    ]);
  });

  it('rejects references to nothing and repeated things', () => {
    const wrong: ((copy: Copy) => void)[] = [
      (copy) => (copy.bank[0].questions[0].correctOptionIndex = 3),
      (copy) => (copy.bank[0].questions[0].topicId = id(9)),
      (copy) => copy.bank[0].questions.push(copy.bank[0].questions[0]),
      (copy) => copy.bank.push(copy.bank[0]),
      (copy) => (copy.progress[0].oppositionId = id(9)),
    ];
    for (const change of wrong) expect(rejection(change)).not.toBeNull();
  });
});
