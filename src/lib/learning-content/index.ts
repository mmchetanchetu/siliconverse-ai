import type { FlatTopic, LearningDomain, LearningTopic } from './types';
import { DEFAULT_DOMAIN, DOMAIN_METAS } from './domains';
import { designVerificationTopics } from './design-verification';
import { rtlDesignTopics } from './rtl-design';
import { physicalDesignTopics } from './physical-design';
import { analogLayoutTopics } from './analog-layout';
import { analogDesignTopics } from './analog-design';
import { digitalDesignTopics } from './digital-design';
import { staTopics } from './sta';
import { dftTopics } from './dft';
import { fpgaTopics } from './fpga';
import { embeddedTopics } from './embedded';
import { architectureTopics } from './architecture';
import { socTopics } from './soc';
import { lowpowerTopics } from './lowpower';
import { emulationTopics } from './emulation';
import { linuxTopics } from './linux';
import { pythonTopics } from './python';
import { aiSemiconductorTopics } from './ai-semiconductor';

export * from './types';
export * from './domains';

const TOPICS_BY_DOMAIN: Record<string, LearningTopic[]> = {
  'design-verification': designVerificationTopics,
  'rtl-design': rtlDesignTopics,
  'physical-design': physicalDesignTopics,
  'analog-layout': analogLayoutTopics,
  'analog-design': analogDesignTopics,
  'digital-design': digitalDesignTopics,
  sta: staTopics,
  dft: dftTopics,
  fpga: fpgaTopics,
  embedded: embeddedTopics,
  architecture: architectureTopics,
  soc: socTopics,
  lowpower: lowpowerTopics,
  emulation: emulationTopics,
  linux: linuxTopics,
  python: pythonTopics,
  'ai-semiconductor': aiSemiconductorTopics,
};

export const LEARNING_DOMAINS: LearningDomain[] = DOMAIN_METAS.map((meta) => ({
  ...meta,
  topics: TOPICS_BY_DOMAIN[meta.slug] ?? [],
}));

const DOMAIN_MAP = new Map(LEARNING_DOMAINS.map((d) => [d.slug, d]));

export function getLearningDomain(slug: string | null | undefined): LearningDomain | undefined {
  return slug ? DOMAIN_MAP.get(slug) : undefined;
}

export const ALL_TOPICS: FlatTopic[] = LEARNING_DOMAINS.flatMap((domain) =>
  domain.topics.map((topic) => ({
    ...topic,
    domainSlug: domain.slug,
    domainName: domain.name,
    domainIcon: domain.icon,
  }))
);

const TOPIC_MAP = new Map(ALL_TOPICS.map((t) => [`${t.domainSlug}:${t.slug}`, t]));

export function getFlatTopic(domainSlug: string, topicSlug: string): FlatTopic | undefined {
  return TOPIC_MAP.get(`${domainSlug}:${topicSlug}`);
}

export function getTopicsForDomain(domainSlug: string): FlatTopic[] {
  return ALL_TOPICS.filter((t) => t.domainSlug === domainSlug);
}

export function countTopicsByDifficulty(topics: Pick<LearningTopic, 'difficulty'>[]) {
  return {
    all: topics.length,
    beginner: topics.filter((t) => t.difficulty === 'beginner').length,
    intermediate: topics.filter((t) => t.difficulty === 'intermediate').length,
    advanced: topics.filter((t) => t.difficulty === 'advanced').length,
  };
}

/**
 * Full-text search across topic name, summary, key concepts, domain name and lesson body.
 * When a query is provided, results are ranked: name/domain/key-concept matches first,
 * followed by summary/body matches.
 */
export function searchTopics(query: string, difficulty: string = 'all'): FlatTopic[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const pool = difficulty === 'all'
    ? ALL_TOPICS
    : ALL_TOPICS.filter((t) => t.difficulty === difficulty);

  const scored: Array<{ topic: FlatTopic; score: number }> = [];
  for (const topic of pool) {
    let score = 0;
    const name = topic.name.toLowerCase();
    if (name === q) score += 100;
    else if (name.startsWith(q)) score += 60;
    else if (name.includes(q)) score += 40;

    if (topic.domainName.toLowerCase().includes(q)) score += 15;
    if (topic.keyConcepts.some((c) => c.toLowerCase().includes(q))) score += 25;
    if (topic.summary.toLowerCase().includes(q)) score += 12;
    if (topic.body.toLowerCase().includes(q)) score += 5;

    if (score > 0) scored.push({ topic, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.topic.name.localeCompare(b.topic.name))
    .map((s) => s.topic);
}

export { DEFAULT_DOMAIN };
