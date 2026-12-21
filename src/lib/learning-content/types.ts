export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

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
