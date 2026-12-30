/** Shapes returned by the API. Keep in step with the backend views. */

export type SessionMode =
  'TOPICS' | 'RANDOM' | 'EXAM' | 'REVIEW' | 'BOOKMARKS' | 'CASE' | 'INITIAL';
export type SessionStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
export type QuestionType = 'THEORETICAL' | 'PRACTICAL';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type ProgressStatus = 'NEW' | 'CORRECT' | 'FAILED' | 'CONSOLIDATED';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: 'USER' | 'ADMIN';
  activeOppositionId: string | null;
}

export interface OppositionSummary {
  id: string;
  slug: string;
  name: string;
  organization: string;
  year: number;
  group: string | null;
  isPublished: boolean;
}

export interface TopicProgress {
  id: string;
  number: number;
  title: string;
  description: string | null;
  questionCount: number;
  newCount: number;
  correctCount: number;
  failedCount: number;
  consolidatedCount: number;
  correctAnswers: number;
  wrongAnswers: number;
}

/** A practical case: its questions are answered together and in order. */
export interface CaseProgress {
  name: string;
  /** Exam it comes from, or null if it is not from one. */
  source: string | null;
  questionCount: number;
  newCount: number;
  failedCount: number;
}

export type ProgressTotals = Omit<TopicProgress, 'id' | 'number' | 'title' | 'description'>;

export interface ExamSummary {
  id: string;
  name: string;
  isDefault: boolean;
  durationMinutes: number | null;
  maxScore: number;
  passScore: number;
  penaltyNumerator: number;
  penaltyDenominator: number;
  sections: { name: string; questionType: QuestionType; questionCount: number }[];
}

export interface Study {
  opposition: {
    id: string;
    name: string;
    organization: string;
    year: number;
    officialReference: string | null;
    officialUrl: string | null;
  };
  topics: TopicProgress[];
  cases: CaseProgress[];
  bookmarkedCount: number;
  consolidationStreak: number;
  availableByType: Partial<Record<QuestionType, number>>;
  exams: ExamSummary[];
}

export interface SessionSummary {
  id: string;
  mode: SessionMode;
  status: SessionStatus;
  title: string;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  score: number | null;
  maxScore: number | null;
  passed: boolean | null;
  startedAt: string;
  deadlineAt: string | null;
  finishedAt: string | null;
}

export interface AccessConfig {
  registrationEnabled: boolean;
  /** Who the app opens as when there is no login. Null when there is. */
  fixedUser: 'owner' | 'test' | null;
}

export interface PlannedTopic {
  id: string;
  reason: 'NEW' | 'WEAK' | 'REFRESH';
  /** Of the latest answers in the topic. */
  correct: number;
  total: number;
}

/** What to do today. Worked out by the API every time it is asked. */
export interface DailyPlan {
  exam: { examOn: string; isEstimated: boolean; daysLeft: number } | null;
  reviews: { due: number; doneToday: number };
  /** `studied` has the topics whose test was finished today. */
  topics: { studied: string[]; pending: PlannedTopic[] };
  mockExam: { due: boolean; doneToday: boolean };
  cards: CardPlan;
}

export interface CardPlan {
  total: number;
  /** To review today. */
  due: number;
  /** Never seen, of the few that start each day. */
  fresh: number;
  doneToday: number;
}

export interface CardSummary extends CardPlan {
  topics: (TopicLink & {
    total: number;
    due: number;
    newCount: number;
    consolidatedCount: number;
  })[];
}

/** A fact to remember. The one who studies says whether they knew it. */
export interface StudyCard {
  id: string;
  topicNumber: number;
  topicTitle: string;
  front: string;
  back: string;
  source: string | null;
  reported: boolean;
  isNew: boolean;
}

type TopicLink = Pick<TopicProgress, 'id' | 'number' | 'title'>;

/** A topic, with what there is to read about it. */
export interface TopicReading extends TopicLink {
  points: string[];
  /** Markdown. */
  summary: string | null;
  documents: { id: string; fileName: string; pageCount: number | null; wordCount: number }[];
  progress: TopicProgress;
  previous: TopicLink | null;
  next: TopicLink | null;
}

export interface DocumentReading {
  id: string;
  fileName: string;
  topic: TopicLink;
  /** `page` is null when the document has no pages. */
  pages: { page: number | null; markdown: string }[];
}

export interface Dashboard {
  opposition: { id: string; name: string; organization: string; year: number };
  totals: ProgressTotals;
  plan: DailyPlan;
  /** Questions whose review is for today or earlier. */
  dueCount: number;
  initialTestDone: boolean;
  exams: { count: number; averageScore: number | null };
  topics: TopicProgress[];
  recentSessions: SessionSummary[];
  inProgress: (SessionSummary & { answeredCount: number }) | null;
}

export interface DailyResult {
  day: string;
  correct: number;
  wrong: number;
}

/** Result of the latest answers in a topic below the target. */
export interface WeakTopic {
  topicId: string;
  correct: number;
  total: number;
  /** Too few answers to be sure. */
  isProvisional: boolean;
}

export interface Statistics {
  totals: ProgressTotals & { blankAnswers: number };
  topics: TopicProgress[];
  weakTopics: WeakTopic[];
  daily: DailyResult[];
  /** Failed answers whose reason was given. */
  mistakes: Record<MistakeReason, number>;
  exams: (SessionSummary & { passScore?: number })[];
}

/** How sure the user was when answering. */
export type Confidence = 'SURE' | 'UNSURE' | 'GUESS';
export type MistakeReason = 'UNKNOWN' | 'MISREAD' | 'CONFUSED';

export interface Correction {
  isCorrect: boolean | null;
  correctIndex: number;
  explanation: string | null;
  source: string | null;
  /** The literal quote that supports the answer when `isGenerated`. */
  reference: string | null;
  /** Written by an AI model from the study material. */
  isGenerated: boolean;
  /** Document it was generated from, while it exists. */
  documentId: string | null;
  sourcePage: number | null;
}

export interface SessionQuestion {
  id: string;
  /** Null when the question has been deleted from the bank. */
  questionId: string | null;
  position: number;
  sectionPosition: number;
  topicNumber: number;
  topicTitle: string;
  type: QuestionType;
  difficulty: Difficulty;
  statement: string;
  options: string[];
  /** Asked to answer from memory, before seeing the options. */
  hideOptions: boolean;
  selectedIndex: number | null;
  /** Null for blanks, and for the answers from before it was asked. */
  confidence: Confidence | null;
  mistakeReason: MistakeReason | null;
  /** Skipped while practising, or without an answer in a submitted exam. */
  leftBlank: boolean;
  /** The user already knew the question when the test started. */
  seenBefore: boolean;
  bookmarked: boolean;
  /** The user said that it is wrong, and nobody has reviewed it yet. */
  reported: boolean;
  correction: Correction | null;
}

export interface Session extends SessionSummary {
  oppositionId: string;
  immediateFeedback: boolean;
  rules: {
    maxScore: number;
    passScore: number;
    penaltyNumerator: number;
    penaltyDenominator: number;
    durationMinutes: number | null;
    sections: { name: string; questionCount: number }[];
  } | null;
  /**
   * Points of an exam won or lost by answering with doubts and at random,
   * instead of leaving it blank. Null if there were none.
   */
  risk: Record<Exclude<Confidence, 'SURE'>, number | null> | null;
  serverTime: string;
  questions: SessionQuestion[];
}

export interface CreateSession {
  oppositionId: string;
  mode: SessionMode;
  topicIds?: string[];
  caseName?: string;
  questionCount?: number;
  randomOrder?: boolean;
  onlyNew?: boolean;
  fromMemory?: boolean;
  examConfigurationId?: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type MyQuestionsFilter = 'DUE' | 'FAILED' | 'CONSOLIDATED' | 'BOOKMARKED';

export interface MyQuestion {
  id: string;
  statement: string;
  topicNumber: number;
  topicTitle: string;
  status: ProgressStatus;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  /** Reviews passed on their day since the last mistake. */
  level: number;
  /** Calendar day of the next review, as YYYY-MM-DD. */
  dueOn: string | null;
  lastAnsweredAt: string | null;
  bookmarked: boolean;
}

// --- Administration ---------------------------------------------------------

export interface OppositionData {
  slug: string;
  name: string;
  organization: string;
  year: number;
  group: string | null;
  description: string | null;
  officialReference: string | null;
  officialUrl: string | null;
  optionsPerQuestion: number;
  isPublished: boolean;
}

export interface AdminOpposition extends OppositionData {
  id: string;
  topicCount: number;
  questionCount: number;
  reportedCount: number;
  /** The same, of cards. */
  reportedCards: number;
}

export interface TopicData {
  number: number;
  title: string;
  description: string | null;
  /** Study notes in Markdown. */
  summary: string;
}

export interface AdminTopic extends TopicData {
  id: string;
  questionCount: number;
  documentCount: number;
}

export interface TopicCoverage {
  id: string;
  number: number;
  title: string;
  theoretical: number;
  practical: number;
  points: { name: string; questionCount: number }[];
  unclassified: number;
}

export type DiscardReason = 'FORMAT' | 'QUOTE_NOT_FOUND' | 'SECOND_PASS' | 'LENGTH' | 'DUPLICATE';

/** Progress of the last request of questions from a document. */
export interface Generation {
  batchId: string;
  requested: number;
  created: number;
  discarded: Partial<Record<DiscardReason, number>>;
  jobs: number;
  finished: number;
  active: boolean;
  running: boolean;
  failed: number;
  canceled: number;
  error: string | null;
}

export interface TopicDocument {
  id: string;
  fileName: string;
  pageCount: number | null;
  /** Pages without text, probably scanned. */
  emptyPages: number[];
  wordCount: number;
  questionCount: number;
  createdAt: string;
  generation: Generation | null;
}

export interface TopicMaterial {
  topic: { id: string; number: number; title: string };
  generator: { online: boolean; notice: string | null };
  documents: TopicDocument[];
}

export interface DocumentText {
  id: string;
  fileName: string;
  pageCount: number | null;
  emptyPages: number[];
  markdown: string;
  topic: { id: string; number: number; title: string };
}

export interface ExamSectionData {
  name: string;
  questionType: QuestionType;
  questionCount: number;
  pointsPerQuestion: number;
}

export interface ExamData {
  name: string;
  isDefault: boolean;
  durationMinutes: number | null;
  maxScore: number;
  passScore: number;
  penaltyNumerator: number;
  penaltyDenominator: number;
  sections: ExamSectionData[];
}

export interface AdminOppositionDetail extends OppositionData {
  id: string;
  /** Questions with a report to review. */
  reportedCount: number;
  /** The same, of cards. */
  reportedCards: number;
  topics: AdminTopic[];
  exams: (ExamData & { id: string })[];
}

export interface QuestionData {
  topicId: string;
  externalId: string | null;
  type: QuestionType;
  difficulty: Difficulty;
  statement: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string | null;
  source: string | null;
  reference: string | null;
  tags: string[];
  shuffleOptions: boolean;
  isActive: boolean;
}

export interface AdminQuestion extends QuestionData {
  id: string;
  oppositionId: string;
  topic: { id: string; number: number; title: string };
  isGenerated: boolean;
  sourcePage: number | null;
  /** Those not reviewed yet. */
  reports: { note: string | null; reportedAt: string }[];
}

export interface ListedCard extends Omit<StudyCard, 'isNew'> {
  topicId: string;
  state: 'NEW' | 'DUE' | 'LEARNING' | 'CONSOLIDATED';
}

export interface CardData {
  topicId: string;
  externalId?: string | null;
  front: string;
  back: string;
  source: string | null;
}

export interface AdminCard extends CardData {
  id: string;
  externalId: string;
  topic: { id: string; number: number; title: string };
  /** Those not reviewed yet. */
  reports: { note: string | null; reportedAt: string }[];
}

/** What a file of cards does, or would do. */
export interface CardImport {
  errors: string[];
  created: number;
  updated: number;
  unchanged: number;
}

export type ImportAction = 'CREATE' | 'UPDATE' | 'UNCHANGED' | 'DUPLICATE' | 'INVALID';
export type ImportSummary = Record<ImportAction, number> & { total: number };

export interface ImportRow {
  index: number;
  externalId: string | null;
  action: ImportAction;
  errors: string[];
  warnings: string[];
  changes: string[];
  duplicateOf: string | null;
  question: {
    topicNumber: number;
    type: QuestionType;
    difficulty: Difficulty;
    statement: string;
    options: string[];
    correctOptionIndex: number;
    explanation: string | null;
    source: string | null;
    reference: string | null;
    tags: string[];
  } | null;
}

export interface ImportPreview {
  errors: string[];
  rows: ImportRow[];
  summary: ImportSummary;
}
