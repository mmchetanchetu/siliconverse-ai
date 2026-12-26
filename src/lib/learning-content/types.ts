export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface LessonReference {
  title: string;
  authors?: string[];
  publisher?: string;
  year?: number;
  edition?: string;
  url?: string;          // canonical stable URL
  clause?: string;       // e.g., "IEEE 1800-2023 §13.3.1"
  kind: 'standard' | 'book' | 'course' | 'article' | 'tool-docs' | 'repo';
  accessed?: string;     // ISO date, for web sources
}

export interface GlossaryTerm { term: string; definition: string; }

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'true-false' | 'short';
  difficulty: Difficulty;
  question: string;
  options?: string[];
  answer: string | number;       // index or canonical text
  explanation: string;
  topicSlug?: string;
}

export interface LabExercise {
  id: string;
  title: string;
  prompt: string;
  starter?: string;
  expectedOutcome: string;
  solutionOutline: string;
  rubric: { criterion: string; weight: number }[];
  tool?: string;
}

export interface CodeExampleMeta {
  id: string;
  title: string;
  language: 'systemverilog' | 'uvm' | 'text' | 'bash' | 'python';
  sourceFile?: string;
  compileWith?: string[];
  runWith?: string;
  expectedOutput?: string;
  notes?: string;
}

export interface TopicAcademicMeta {
  prerequisites: string[];       // slugs, may include other domains as 'design-verification:oop-concepts'
  outcomes: string[];            // Bloom verbs: explain, write, debug, verify...
  glossary: GlossaryTerm[];
  quiz: QuizQuestion[];
  labs: LabExercise[];
  examples: CodeExampleMeta[];
  references: LessonReference[];
  sources: { url: string; licence: string; accessed: string; usage: 'paraphrase' | 'link' | 'short-quote' }[];
  version: string;
  reviewStatus: 'draft' | 'in-review' | 'reviewed';
  lastReviewed?: string;
  reviewers?: string[];
  tags?: string[];
}

/** Lesson body in GitHub-flavoured Markdown */
export interface LearningTopic {
  /** URL-safe id, unique within its domain */
  slug: string;
  name: string;
  difficulty: Difficulty;
  /** Estimated study time in minutes */
  estimatedMinutes: number;
  /** One or two sentence summary shown on cards and used for search */
  summary: string;
  keyConcepts: string[];
  /** Lesson body in GitHub-flavoured Markdown */
  body: string;
  /** Academic metadata for DV curriculum; optional for now */
  academic?: TopicAcademicMeta;
  /** Track within the DV curriculum; optional for now */
  track?: 'DV-100' | 'DV-200' | 'DV-300' | 'DV-400';
  /** Tag list for search/filtering */
  tags?: string[];
}

export interface LearningDomainMeta {
  slug: string;
  name: string;
  icon: string;
  color: string;
  description: string;
}

export interface LearningDomain extends LearningDomainMeta {
  topics: LearningTopic[];
}

export function topicKey(domainSlug: string, topicSlug: string): string {
  return `${domainSlug}:${topicSlug}`;
}

export interface FlatTopic extends LearningTopic {
  domainSlug: string;
  domainName: string;
  domainIcon: string;
}
