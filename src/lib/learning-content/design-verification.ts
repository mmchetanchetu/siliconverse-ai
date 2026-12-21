import type { LearningTopic } from './types';
import { dvFoundationsTopics } from './dv/systemverilog-oop';
import { dvConnectivityTopics } from './dv/connectivity-assertions';
import { dvUvmComponentsTopics } from './dv/uvm-components';
import { dvUvmCheckingTopics } from './dv/uvm-checking';
import { dvUvmSequencesTopics } from './dv/uvm-sequences';
import { dvUvmFactoryEnvTopics } from './dv/uvm-factory-env';
import { dvUvmRalTopics } from './dv/uvm-ral';
import { dvFormalTopics } from './dv/formal';
import { dvEmulationTopics } from './dv/emulation';
import { dvPlanningTopics } from './dv/verification-planning';

function pick(topics: LearningTopic[], slugs: string[]): LearningTopic[] {
  return slugs.map((slug) => {
    const topic = topics.find((t) => t.slug === slug);
    if (!topic) throw new Error(`Missing Design Verification topic: ${slug}`);
    return topic;
  });
}

/**
 * Design Verification curriculum (18 lessons), ordered from beginner to advanced.
 * Lesson bodies live in ./dv/* and are composed here so the catalog order stays explicit.
 */
export const designVerificationTopics: LearningTopic[] = [
  // ---- Beginner ----
  ...pick(dvFoundationsTopics, ['systemverilog-basics', 'oop-concepts']),
  ...pick(dvConnectivityTopics, ['interfaces-clocking-blocks']),

  // ---- Intermediate ----
  ...pick(dvFoundationsTopics, ['constraints']),
  ...pick(dvConnectivityTopics, ['assertions-sva', 'coverage']),
  ...dvUvmComponentsTopics, // uvm-phases, uvm-sequencer, uvm-driver
  ...dvUvmCheckingTopics, // uvm-monitor, uvm-scoreboard
  ...pick(dvUvmFactoryEnvTopics, ['factory-configuration', 'uvm-agents-environment']),
  ...dvPlanningTopics, // verification-planning-signoff

  // ---- Advanced ----
  ...pick(dvUvmSequencesTopics, ['sequences-virtual-sequences']),
  ...pick(dvUvmRalTopics, ['register-models-ral']),
  ...pick(dvFormalTopics, ['formal-verification']),
  ...pick(dvEmulationTopics, ['emulation']),
];
