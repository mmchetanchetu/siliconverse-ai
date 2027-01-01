import type { LearningTopic } from './types';
import { dvConstraintsTopics } from './dv/constraints';
import { dvFoundationsTopics } from './dv/systemverilog-oop';
import { dvConnectivityTopics } from './dv/connectivity-assertions';
import { dvUvmComponentsTopics } from './dv/uvm-components';
import { dvUvmCheckingTopics } from './dv/uvm-checking';
import { dvUvmSequencesTopics } from './dv/uvm-sequences';
import { dvUvmFactoryEnvTopics } from './dv/uvm-factory-env';
import { dvUvmRalTopics } from './dv/uvm-ral';
import { dvFormalTopics } from './dv/formal';
import { dvEmulationTopics } from './dv/emulation';
import { dvPowerAssertionTopics } from './dv/power-assertion';
import { dvSerialProtocolTopics } from './dv/serial-protocols';
import { dvVipTopics } from './dv/vip';
import { dvCoverageClosureTopics } from './dv/coverage-closure-methodology';
import { dvStaticVerificationTopics } from './dv/static-verification-lint-cdc-rdc';
import { dvGateLevelSdfTimingSimTopics } from './dv/gate-level-sdf-timing-sim';
import { dvPlanningTopics } from './dv/verification-planning';
import { dvRandomizationAdvancedTopics } from './dv/randomization-advanced';
import { dvTlMAnalysisCommunicationTopics } from './dv/tlm-analysis-communication';
import { dvUvmReportingCallbacksTopics } from './dv/uvm-reporting-callbacks';
import { dvSequenceArbitrationLibrariesTopics } from './dv/sequence-arbitration-libraries';
import { dvProcessesSchedulingTopics } from './dv/systemverilog-processes-scheduling';
import { dvApbAhvVerificationTopics } from './dv/amba-apb-ahb-verification';
import { dvAxiVerificationTopics } from './dv/amba-axi-verification';
import { dvRiscvCoreVerificationTopics } from './dv/riscv-core-verification';

function pick(topics: LearningTopic[], slugs: string[]): LearningTopic[] {
  return slugs.map((slug) => {
    const topic = topics.find((t) => t.slug === slug);
    if (!topic) throw new Error(`Missing Design Verification topic: ${slug}`);
    return topic;
  });
}

/**
 * Design Verification curriculum, ordered from beginner to advanced.
 * Lesson bodies live in ./dv/* and are composed here so the catalog order stays explicit.
 */
export const designVerificationTopics: LearningTopic[] = [
  // ---- Beginner ----
  ...pick(dvFoundationsTopics, ['systemverilog-basics', 'oop-concepts']),
  ...pick(dvConnectivityTopics, ['interfaces-clocking-blocks']),
  ...pick(dvProcessesSchedulingTopics, ['systemverilog-processes-scheduling']),

  // ---- Intermediate ----
  ...pick(dvRandomizationAdvancedTopics, ['randomization-advanced']),
  ...pick(dvSequenceArbitrationLibrariesTopics, ['sequence-arbitration-libraries']),
  ...pick(dvTlMAnalysisCommunicationTopics, ['tlm-analysis-communication']),
  ...pick(dvUvmReportingCallbacksTopics, ['uvm-reporting-callbacks']),
  ...pick(dvFoundationsTopics, ['constraints']),
  ...pick(dvConnectivityTopics, ['assertions-sva', 'coverage']),
  ...dvUvmComponentsTopics, // uvm-phases, uvm-sequencer, uvm-driver
  ...dvUvmCheckingTopics, // uvm-monitor, uvm-scoreboard
  ...pick(dvUvmFactoryEnvTopics, ['factory-configuration', 'uvm-agents-environment']),
  ...dvPlanningTopics, // verification-planning-signoff

  // ---- Advanced ----
  ...pick(dvUvmSequencesTopics, ['sequences-virtual-sequences']),
  ...dvConstraintsTopics,
  ...pick(dvUvmRalTopics, ['register-models-ral']),
  ...pick(dvFormalTopics, ['formal-verification']),
  ...pick(dvEmulationTopics, ['emulation']),
  ...dvPowerAssertionTopics,
  ...dvSerialProtocolTopics,
  ...dvVipTopics,
  ...dvCoverageClosureTopics,
  ...dvStaticVerificationTopics,
  ...dvGateLevelSdfTimingSimTopics,
  ...pick(dvApbAhvVerificationTopics, ['amba-apb-ahb-verification']),
  ...pick(dvAxiVerificationTopics, ['amba-axi-verification']),
  ...pick(dvRiscvCoreVerificationTopics, ['riscv-core-verification']),
];
