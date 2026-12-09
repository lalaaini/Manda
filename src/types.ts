export type PinyinMode = "all" | "new_only" | "hidden";

export type HSKLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type HSKBand = "iniciante" | "intermediario" | "avancado";

export type AppRoute =
  | "home"
  | "exam"
  | "hanzi"
  | "radicals"
  | "tutor"
  | "stats"
  | "settings";

export interface WordSegment {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface RadicalItem {
  id: string;
  number: number; // Official Kangxi radical index (1..214)
  strokes: number; // Official stroke count (1..17)
  symbol: string;
  variant?: string;
  pinyin: string;
  namePt: string;
  meaningPt: string;
  evolutionPt: string;
  deductionPt: string;
  category: "natureza" | "humano" | "acao" | "objeto" | "conceito";
  mnemonicPt: string;
  examples: Array<{
    hanzi: string;
    pinyin: string;
    meaning: string;
  }>;
}

export interface RadicalCombination {
  id: string;
  radicals: string[]; // radical symbols or component symbols
  resultHanzi: string;
  pinyin: string;
  meaningPt: string;
  hskLevel: HSKLevel;
  etymologyPt: string;
  mnemonicPt: string;
  family: Array<{ hanzi: string; pinyin: string; meaning: string }>;
}

export interface HanziItem {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  hskLevel: HSKLevel;
  radical: string;
  components: string[];
  mnemonic: string;
  strokes: number;
  exampleHanzi: string;
  examplePinyin: string;
  exampleTranslation: string;
  exampleSegments: WordSegment[];
}

export type WordStatus = "new" | "learning" | "mastered";

export type SRSRating = "again" | "hard" | "good" | "easy";

export interface SRSRecord {
  hanzi: string;
  status: WordStatus;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number; // timestamp ms
  lastReviewedAt: number;
}

export type ExamSection = "listening" | "reading" | "writing";
export type ExamQuestionType =
  | "true_false"
  | "mcq"
  | "dialogue_match"
  | "fill_blank"
  | "hanzi_pinyin_match"
  | "word_order"
  | "guided_writing";

export interface ExamQuestion {
  id: string;
  section: ExamSection;
  questionType: ExamQuestionType;
  instructionPt: string;
  promptHanzi: string;
  promptPinyin?: string;
  promptTranslation?: string;
  segments: WordSegment[];
  audioScript?: string;
  audioPinyin?: string;
  audioTranslation?: string;
  options?: string[];
  scrambledTokens?: string[];
  targetWords?: string[];
  correctAnswer: string;
  explanation: string;
  grammarTag: string;
  keyVocabulary: WordSegment[];
}

export interface GeneratedExam {
  id: string;
  title: string;
  hskLevel: HSKLevel;
  examMode: "quick" | "full" | "adaptive";
  estimatedMinutes: number;
  adaptiveNote?: string;
  isOfflineCurated?: boolean;
  questions: ExamQuestion[];
}

export interface WritingEvaluation {
  score: number;
  isCorrect: boolean;
  correctedHanzi: string;
  correctedPinyin: string;
  translationPt: string;
  feedbackPt: string;
  weakPointTag: string;
}

export interface ExamQuestionResult {
  questionId: string;
  section: ExamSection;
  userAnswer: string;
  isCorrect: boolean;
  score: number; // 0-100
  writingEval?: WritingEvaluation;
}

export interface ExamResult {
  id: string;
  examTitle: string;
  hskLevel: HSKLevel;
  completedAt: number;
  overallScore: number;
  passed: boolean; // >= 60
  sectionScores: {
    listening: number | null;
    reading: number | null;
    writing: number | null;
  };
  questionResults: ExamQuestionResult[];
  detectedWeakPoints: string[];
}

export interface SkillScores {
  listening: number;
  reading: number;
  writing: number;
  characters: number;
  vocabulary: number;
}

export interface SessionRecord {
  id: string;
  dateLabel: string;
  timestamp: number;
  type: "exam" | "hanzi" | "radical" | "tutor" | "diagnostic";
  accuracy: number;
  hskLevel: number;
  label: string;
}

export interface LastActivity {
  title: string;
  subtitle: string;
  route: AppRoute;
  updatedAt: number;
  hanziId?: string;
  examLevel?: HSKLevel;
}

export interface ErrorLogEntry {
  id: string;
  category: "stroke" | "exam" | "pinyin" | "grammar";
  hanzi: string;
  detail: string;
  grammarTag: string;
  createdAt: number;
}

export interface AppBlockerSettings {
  enabled: boolean;
  dailyGoalType: "exam" | "lessons";
  dailyGoalTarget: number;
  dailyGoalCompleted: number;
  dailyGoalDate: string; // YYYY-MM-DD
  blockedPackages: string[];
  usagePermissionGranted: boolean;
  accessibilityPermissionGranted: boolean;
}

export interface AdaptiveProfile {
  estimatedHSK: number; // starts at 1.0 (0% progress)
  targetHSK: HSKLevel;
  onboardingCompleted: boolean;
  hasCompletedOnboarding: boolean;
  tutorialSeen: boolean;
  streakDays: number;
  lastStudyDate: string; // YYYY-MM-DD or "" before first completed lesson
  skills: SkillScores;
  weakPoints: string[];
  sessions: SessionRecord[];
  examHistory: ExamResult[];
  toneColorsEnabled: boolean;
  speechRate: 0.75 | 1.0 | 1.15;
  lastActivity: LastActivity;
  appBlocker: AppBlockerSettings;
}

export interface TutorSuggestion {
  hanzi: string;
  pinyin: string;
  translation: string;
}

export interface TutorFeedback {
  hasFeedback: boolean;
  praisePt: string;
  explanationPt: string;
  naturalAlternativeHanzi: string;
  naturalAlternativePinyin: string;
  grammarNote: string;
}

export interface TutorMessage {
  id: string;
  role: "ai" | "user";
  personaName?: string;
  chinese: string;
  pinyin?: string;
  translation?: string;
  segments?: WordSegment[];
  suggestions?: TutorSuggestion[];
  feedback?: TutorFeedback;
  timestamp: number;
}

export interface TopicVocabItem {
  hanzi: string;
  pinyin: string;
  meaning: string;
  hskLevel: HSKLevel;
  radicalBreakdown: string;
  mnemonic: string;
  exampleHanzi: string;
  examplePinyin: string;
  exampleTranslation: string;
  exampleSegments: WordSegment[];
}

export interface TopicChallengeQuestion {
  id: string;
  instructionPt: string;
  promptHanzi: string;
  segments: WordSegment[];
  options: string[];
  correctAnswer: string;
  explanationPt: string;
}

export interface TopicPack {
  topicTitle: string;
  summaryPt: string;
  vocab: TopicVocabItem[];
  miniChallenge: TopicChallengeQuestion[];
}

export interface DiagnosticQuestion {
  id: string;
  level: HSKLevel;
  skill: "vocabulary" | "reading" | "grammar";
  instructionPt: string;
  promptHanzi: string;
  segments: WordSegment[];
  options: string[];
  correctAnswer: string;
  explanationPt: string;
  grammarTag: string;
}
