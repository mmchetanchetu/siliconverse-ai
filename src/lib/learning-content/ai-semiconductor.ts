import type { LearningTopic } from './types';

export const aiSemiconductorTopics: LearningTopic[] = [
  {
    slug: 'ml-for-eda',
    name: 'ML for EDA',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Where machine learning helps chip design: surrogate models, congestion and timing prediction, DRC hotspot detection, parameter tuning and LLM assistants.',
    keyConcepts: ['supervised learning basics', 'feature engineering from design data', 'surrogate models for PPA', 'congestion/timing prediction', 'data quality and evaluation'],
    body: `## Overview

EDA problems are combinatorial, expensive to evaluate and rich in structured data — good ground for machine learning. ML is used as a **guide or surrogate**, not a replacement for signoff: it ranks options, predicts expensive metrics early and accelerates search inside existing tools.

## Common application areas

| Task | ML formulation | Typical benefit |
|---|---|---|
| Congestion prediction after placement/floorplan | Image or graph regression on layout density | Faster design-space exploration |
| Timing/PPA estimation | Regression on netlist/graph features | Early feedback before full P&R |
| DRC hotspot detection | Classification / segmentation on layout patches | Faster hotspot triage |
| Synthesis/P&R parameter tuning | Bayesian optimisation / RL | Better QoR with fewer runs |
| Test/pattern and log triage | Clustering, anomaly detection | Faster debug |
| Code & flow assistants | LLMs with domain context | Faster scripting and Q&A (careful with correctness) |

## What makes EDA ML hard

- **Data**: design data is proprietary/scarce; labels come from expensive tool runs and are noisy across versions. Version and feature drift break models.
- **Representation**: netlists are graphs, layouts are multi-layer images — CNNs for layout, GNNs/transformers for netlists.
- **Generalisation**: a model trained on one block/process may not transfer; must evaluate on held-out designs (not random splits of the same design!).
- **Constraints**: predictions must be fast (< tool call cost) and calibrated with uncertainty; signoff still uses exact tools.

## Practical starting point

1. Define the decision the model supports and the baseline (heuristic/tool default).
2. Instrument data collection from existing runs (features + labels + version metadata).
3. Split by design/block, not by random rows.
4. Evaluate with task-relevant metrics (rank correlation, recall at fixed false-positive rate, QoR gain per unit compute).
5. Integrate as a tool advisor with human-checkable outputs and fallbacks.

## Common pitfalls

- Leakage between training and test (same design in both splits) → optimistic results that collapse in production.
- Ignoring class imbalance for rare violations (hotspots, failures) and optimising raw accuracy.
- Using LLM-generated constraints or RTL without verification — hallucinated APIs are common.

## Interview check

- Give an EDA task where a surrogate model is useful and explain the features and label.
- Why must dataset splits be done at the design level?
- How would you measure whether ML-based tuning actually improved PPA over the tool default?
`,
  },
  {
    slug: 'ai-driven-verification',
    name: 'AI-Driven Verification',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Applying ML and LLMs in verification: coverage closure, smart stimulus, log triage, testbench generation and verification copilots with guardrails.',
    keyConcepts: ['coverage prediction and closure guidance', 'stimulus/seed selection with ML', 'failure clustering and triage', 'LLM-assisted testbench and properties', 'guardrails and human review'],
    body: `## Overview

Verification generates huge volumes of logs, coverage data and random stimulus. AI/ML helps engineers focus where it matters: predicting coverage holes, selecting seeds likely to hit targets, clustering failures and drafting code — with strong human review and reproducibility requirements.

## High-value use cases

- **Coverage closure** — predict which tests/seeds will hit uncovered bins (classification/ranking) or suggest constraint relaxations/tightenings; learned models guide random seed selection toward holes.
- **Stimulus optimisation** — bandit/BO-style selection over seeds, plusargs and constraint modes to maximise coverage per simulation hour.
- **Log triage** — embed/parse failures, cluster duplicates, classify root-cause categories (RTL, TB, infra), surface new failures against baseline.
- **LLM-assisted authoring** — draft SVA properties, UVM sequences, scoreboards, register tests and documentation from specs; translate waveforms/log fragments into explanations.
- **Formal/assertion mining** — mine invariants from simulation traces or generate candidate properties for formal proof.

## Guardrails that matter

- **Never auto-commit generated RTL/TB/properties without review and simulation**: LLMs hallucinate system functions/APIs and subtle timing.
- Feed the model accurate tool/version-specific context (constraint syntax, UVM version, project conventions) and validate generated SVA by compiling and running.
- Keep provenance: which model/prompt/version produced a test; store generated tests in version control like any code.
- Evaluate assistance quality objectively: acceptance rate of suggestions, bugs introduced, false-property rate, time saved.

## Example — SVA draft for review

~~~verilog
// Prompt: "Write an SVA property that a FIFO full flag implies no further pushes are accepted"
// LLM draft — must be reviewed against the spec and compiled:
property p_no_push_when_full;
  @(posedge clk) disable iff (!rst_n)
  full |-> !(push && !pop);   // adjust to actual FIFO protocol: may be push ignored instead
endproperty
a_no_push_when_full: assert property (p_no_push_when_full);
~~~

The draft guesses semantics (does the FIFO drop the push or flag error?); the engineer confirms the intended protocol before trusting it.

## Common pitfalls

- Trusting LLM explanations of failures without reproducing the bug in simulation.
- Training triage models on unlabelled noise; labels must come from confirmed triage outcomes.
- Over-fitting seed selectors to known tests and starving exploration of new stimulus.

## Interview check

- How would you use ML to close coverage faster in a block-level UVM environment?
- What guardrails would you put on LLM-generated assertions?
- How do you measure whether an AI triage assistant saves engineering time?
`,
  },
  {
    slug: 'llm-for-chip-design',
    name: 'LLM for Chip Design',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Using large language models in chip design workflows: scripting assistance, RTL/SVA drafting, tool Q&A, retrieval over docs and the limits/hallucination risks.',
    keyConcepts: ['LLM capabilities and limits', 'prompt patterns for EDA tasks', 'retrieval-augmented generation (RAG)', 'verification of generated code', 'confidentiality and data handling'],
    body: `## Overview

Large language models are productive assistants for the text-heavy parts of chip design: writing Tcl/Python scripts, explaining tool errors, drafting boilerplate RTL/SVA/UVM and answering questions over documentation. They do not replace EDA tools, simulation or signoff, and they can state wrong facts confidently.

## Where LLMs help today

- **Scripting and automation** — bash/Tcl/Python/Makefile drafts, regexes for log parsing, SDC snippets (always validated by the tool).
- **RTL and verification drafts** — module templates, FSMs, testbench skeletons, SVA properties, UVM sequences; LLMs are decent at textbook patterns, weak on project-specific protocols.
- **Tool Q&A and log explanation** — explain error messages, suggest debug steps; with RAG over docs/manuals, answers become grounded.
- **Documentation** — summarise specs, generate READMEs, convert timing/coverage reports into explanations for stakeholders.

## Making them reliable

1. **Ground the model** — provide the relevant spec sections, interfaces, design conventions and tool versions; RAG over internal docs beats closed-book answers.
2. **Constrain output** — ask for structured formats (JSON/YAML/patch), small focused changes, and explicit assumptions.
3. **Verify mechanically** — compile/elaborate RTL, lint SVA, run unit tests, run Tcl in the tool; treat every output as a draft PR.
4. **Protect confidentiality** — use approved enterprise endpoints; don't paste proprietary RTL or PDK data into public chatbots.

## Known failure modes

- **API hallucination** — invented UVM/simulator commands or wrong keyword arguments; always compile.
- **Outdated knowledge** — tool syntax and language rules change across versions; provide version context.
- **Plausible but wrong hardware reasoning** — e.g., missing reset, latches, wrong clock edges, off-by-one timing properties.
- **Subtle spec violations** — the model doesn't know your microarchitecture; review every line.

## Example prompt pattern

~~~text
Role: senior DV engineer. Context: SystemVerilog/UVM 1.2, Synopsys VCS.
Interfaces: give the exact signal list. Task: write a UVM monitor for
a single-cycle valid/ready interface that emits valid&&ready transactions
on the posedge of clk, using a clocking block. Output: one code block.
Do not invent signals beyond the list. List assumptions separately.
~~~

## Interview check

- Which chip-design tasks are LLMs well-suited for and which are risky?
- How would you build a documentation Q&A assistant for a verification team?
- What verification steps would you require before accepting LLM-generated RTL or SVA?
`,
  },
  {
    slug: 'ml-hardware-accelerators',
    name: 'ML Hardware Accelerators',
    difficulty: 'advanced',
    estimatedMinutes: 20,
    summary: 'Architecture of ML accelerators: systolic arrays and matrix engines, dataflow, quantisation, memory hierarchy, and hardware/software co-design for AI workloads.',
    keyConcepts: ['matrix multiply as dominant workload', 'systolic arrays and MACs', 'dataflow (weight/output/row stationary)', 'quantisation and numeric formats', 'memory bandwidth and roofline'],
    body: `## Overview

Modern AI workloads are dominated by dense matrix multiplication and convolutions, which map naturally onto regular parallelism. ML accelerators (TPUs, tensor cores in GPUs, NPUs, DSPs) trade general-purpose flexibility for high-throughput multiply-accumulate (MAC) arrays and efficient data movement.

## Core building blocks

- **PE / MAC array** — grid of processing elements each computing \`acc += a × b\`; a **systolic array** passes operands between neighbours rhythmically so data is reused locally and routed without long global wires.
  - Weight-stationary (each PE holds a weight, activations stream through) — classic TPU v1 style.
  - Output-stationary (accumulate in place; inputs and weights stream) — good for large GEMMs and convolutions.
  - Row-stationary (Eyeriss) — optimised for CNN data reuse across filters and channels.
- **On-chip buffers** — multi-level scratchpads (weight buffer, activation buffer, accumulate buffer) sized to keep the array fed; double-buffering overlaps DMA with compute.
- **DMA and interconnects** — move tiles from DRAM/HBM through NoC/mesh into local memories; bandwidth is often the bottleneck.
- **Special function units** — activation (ReLU/GELU/sigmoid), normalisation, pooling, and (increasingly) softmax/attention support.

## Dataflow and performance

\`Performance ≈ min(Compute peak, Memory bandwidth × Operational intensity)\` (roofline model).

- **Quantisation** — 8-bit integer (INT8) and FP16/BF16 are standard for inference/training; FP8 and 4-bit formats are emerging. Lower precision reduces memory traffic, area and power — with accuracy trade-offs handled by calibration/quantisation-aware training.
- **Sparsity** — zero skipping / structured sparsity can multiply effective throughput.
- **Arithmetic intensity** must match the chosen dataflow: tiling parameters (tile sizes for M/N/K) are chosen to fit buffers and maximise reuse.

## Hardware/software co-design

- Compilers (e.g., XLA, TVM, vendor toolchains) lower ML graphs to tiled operations, schedule DMA/compute overlap and map tiles onto the PE array.
- Accuracy requirements (training vs inference) drive numeric formats and architecture.
- Model architecture changes (attention, mixture-of-experts, large context) feed back into hardware design: dedicated matrix engines, bigger on-chip SRAM, high-bandwidth memory, scale-up/scale-out interconnects.

## Common pitfalls

- Designing a huge MAC array that starves on memory bandwidth (poor arithmetic intensity, no reuse).
- Ignoring data layout/transpose overhead in the memory system.
- Underestimating control and DMA complexity compared to the MAC array itself.
- Quantisation-aware design: calibrating on unrealistic data distributions.

## Interview check

- How does a weight-stationary systolic array reuse weights and activations?
- What is the roofline model and what limits performance for large language model inference?
- Why are INT8/FP16 used instead of FP32 for inference accelerators?
`,
  },
];
