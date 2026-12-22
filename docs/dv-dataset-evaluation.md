# Design Verification Dataset — Evaluation & Expansion Proposal

**Version:** 1.0 (22 Dec 2026)
**Scope:** Design Verification learning data in SiliconVerse AI — Learning Hub DV domain (18 lessons), DV Question Bank / interview banks, and DV support data on `/design-verification`. Also defines the academic content standard and the multi-source research/scraping plan for engineer-grade DV material.
**Audience:** Content engineers, DV subject-matter reviewers, and platform engineers.

---

## 1. Executive summary

The DV curriculum was expanded to 18 lessons (~48k words, 137 code blocks, 142 Q&A items) and is a solid **first-edition textbook draft**. It is coherent, readable, and covers SystemVerilog, UVM, RAL, formal, emulation, and planning. It is **not yet engineer-grade or academic-grade** because:

1. **Zero citations are verifiable** — 89 reference bullets contain no URL, DOI, or standard clause; 0 links exist anywhere in the DV lesson bodies.
2. **Examples are not proven correct** — code fences are all `verilog`/`text`, none are compiled in CI, only 5 "expected output" mentions exist across 18 lessons, and spot checks already found two factual defects plus one live UI crash (fixed in `a1f3f07`).
3. **Major industry topics are missing** — TLM/analysis communication, UVM reporting/callbacks, AMBA AHB, dedicated AXI/APB protocol verification, serial protocols, VIP architecture, SV scheduling/processes, advanced randomization, coverage closure, static/CDC/lint, gate-level/SDF, UPF-aware verification, debug methodology, regression/CI analytics, and Python/open-source DV flows have no dedicated lesson (keyword audit below).
4. **Assessment is thin and non-interactive** — 142 interview Q&As and 76 practice tasks exist, but there are no auto-gradable quizzes with answer keys, no solutions/rubrics, no per-lesson labs, and formatting varies (Q&As as bold paragraphs, practice tasks as numbered lists vs. headings).
5. **Metadata is too shallow** for academic use — no prerequisites, learning outcomes, glossary, structured citations, source/licence provenance, review status, or "last reviewed" dates. The `LearningTopic` type has only 7 fields.
6. **Related DV datasets are much smaller than the curriculum** — `/question-bank` ships 5 questions (2 DV, 0 advanced); the interview fallback bank has 6 DV questions; `dv-examples.ts` is unused; `dv-domain.ts` contains an unused malformed `DV_INTERVIEW_PREP` export.

### Scorecard (current state)

| Dimension | Grade | Evidence |
|---|---|---|
| Curriculum structure & sequencing | **B** | 3 beginner / 11 intermediate / 4 advanced lessons, logical order; no prereq metadata; 20 major topics absent |
| Conceptual depth | **B+** | ~47.8k words (avg ~2,655/lesson; range 1,495–4,801); 230 H2 sections |
| Worked examples | **C+** | 137 blocks (117 `verilog`, 20 `text`); 0 compile checks; 5 expected-output mentions; 2 correctness defects found in spot checks; 3 lessons have only 3–4 blocks |
| Academic rigor & citations | **D** | 89 refs, 0 URLs/DOIs/clauses; no per-section citations; no source dates/editions |
| Assessment & practice | **C** | 142 Q&A (6–12/lesson), 76 practice tasks (3–6/lesson); 0 quizzes, 0 solutions, 0 rubrics |
| Coverage vs. industry DV taxonomy | **C** | Strong SV/UVM/RAL/formal/emulation core; protocols, TLM depth, static, GLS, low power, infra missing or incidental |
| Consistency & formatting | **B−** | 5 lessons with 0 `###`; 3 UVM lessons with 0 tables; 0 diagrams (no Mermaid/SVG/images); mixed Q&A/practice formats |
| Engineering usability | **C+** | No tool/version/command lines, no CI-verified examples; search + filters + deep links + progress work well |
| Related DV data (Q-bank, role data) | **D** | Question Bank: 5 total / 2 DV / 0 advanced; `DV_INTERVIEW_PREP` malformed & unused; `dv-examples.ts` orphaned |

**Verdict:** Keep the 18 lessons as the core. Move from "LLM-written long-form notes" to an **academically structured, source-traceable, CI-verified, assessment-backed DV curriculum**: enrich the 18 lessons, add ~20 new lessons (target 38 across 4 tracks), extend the data model/UI, and run a compliant multi-source research pipeline.

### P0 defects found and fixed today (commit `a1f3f07`, production E2E 103/103)

| Defect | Impact | Fix |
|---|---|---|
| `/design-verification` lost its wrapper `</div>` early; `questions.questions.map()` threw `TypeError` in Interview Prep | Interview Prep crashed into error boundary; Projects tab unreachable | Corrected JSX nesting and `questions.map`; added E2E covering all 5 tabs |
| Question Bank q1: "logic is 4-state, reg is 2-state" | Factually wrong (both are synonymous 4-state variable types; `bit` is 2-state) | Replaced options, answer, explanation; updated E2E selectors |
| `formal-verification` FIFO harness used `logic [DATA_W-1:0] ref_q [$]` | Dynamic queues are unsupported by most formal engines — lesson example was not usable in formal | Replaced with fixed-size synthesizable shift-array reference model |
| Duplicate `key` prop on project prerequisites | React warning risk | Removed duplicate |

---

## 2. Method & scope

- **Audited:** all 18 topics in `src/lib/learning-content/dv/*.ts` (composed in `design-verification.ts`), plus `src/app/design-verification/page.tsx`, `src/lib/dv-domain.ts`, `src/lib/dv-examples.ts`, `src/app/question-bank/page.tsx`, `src/lib/interview-questions.ts`.
- **Measured automatically:** words, characters, code fences and languages, table rows, H2/H3 counts, Q&A/practice/reference counts, URLs, diagrams, keyword coverage.
- **Spot-checked manually:** lesson openings, references, practice/Q&A formats, examples in formal/scoreboard/RAL, UI tabs, Question Bank answers.
- **Limitations:** no SystemVerilog compiler/UVM simulator is installed locally (`verilator`, `iverilog`, `slang`, `svlint`, `yosys`, `sby` absent), so examples were not compiled during this audit; factual spot checks are not exhaustive. Browser verification used `playwright-core` + Edge against the production deployment.

---

## 3. Current dataset — detailed evaluation

### 3.1 Per-lesson metrics

Word counts are approximate regex tokens; intro/outro text excluded. `refs` = bullet count in `## References & further reading`. `exp` = occurrences of "expected output/result/log". `diag` = has any diagram marker (none have Mermaid/SVG/images).

| # | Lesson slug | Level | Min | ~Words | Code | Table rows | Q&A | Practice | Refs | URLs | H2 | H3 | Exp |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | systemverilog-basics | beg | 30 | 1,657 | 6 | 34 | 6 | 3 | 4 | 0 | 12 | 3 | 0 |
| 2 | oop-concepts | beg | 28 | 1,614 | 9 | 9 | 6 | 3 | 4 | 0 | 14 | 2 | 0 |
| 3 | interfaces-clocking-blocks | beg | 26 | 1,495 | 7 | 14 | 6 | 3 | 4 | 0 | 12 | **0** | 0 |
| 4 | constraints | int | 32 | 1,614 | 9 | 11 | 6 | 3 | 4 | 0 | 13 | 2 | 0 |
| 5 | assertions-sva | int | 34 | 1,777 | 8 | 31 | 7 | 4 | 4 | 0 | 15 | **0** | 0 |
| 6 | coverage | int | 32 | 1,695 | 4 | 14 | 7 | 4 | 4 | 0 | 13 | **0** | 0 |
| 7 | uvm-phases | int | 30 | 2,518 | 5 | 18 | 8 | 4 | 5 | 0 | 11 | 3 | 0 |
| 8 | uvm-sequencer | int | 28 | 2,280 | 9 | 20 | 8 | 4 | 5 | 0 | 12 | 1 | 0 |
| 9 | uvm-driver | int | 30 | 2,326 | 9 | **0** | 8 | 5 | 5 | 0 | 13 | **0** | 0 |
| 10 | uvm-monitor | int | 28 | 2,342 | 5 | **0** | 8 | 4 | 5 | 0 | 12 | **0** | 0 |
| 11 | uvm-scoreboard | int | 32 | 2,709 | 6 | **0** | 8 | 4 | 5 | 0 | 13 | 1 | 5 |
| 12 | factory-configuration | int | 30 | 3,140 | 14 | 14 | 8 | 5 | 5 | 0 | 11 | 12 | 0 |
| 13 | uvm-agents-environment | int | 30 | 2,873 | 9 | 6 | 8 | 4 | 5 | 0 | 12 | 3 | 0 |
| 14 | verification-planning-signoff | int | 32 | 3,992 | 3 | 39 | 12 | 6 | 7 | 0 | 13 | 13 | 0 |
| 15 | sequences-virtual-sequences | adv | 34 | 3,389 | 15 | 16 | 8 | 5 | 5 | 0 | 12 | 9 | 0 |
| 16 | register-models-ral | adv | 36 | 4,801 | 10 | 40 | 10 | 5 | 6 | 0 | 12 | 9 | 0 |
| 17 | formal-verification | adv | 36 | 4,021 | 6 | 31 | 10 | 5 | 6 | 0 | 17 | 3 | 0 |
| 18 | emulation | adv | 30 | 3,546 | 3 | 13 | 8 | 5 | 6 | 0 | 13 | 9 | 0 |
| | **Total / status** | 3/11/4 | 26–36 | **47,789** | **137** | **310** | **142** | **76** | **89** | **0** | **230** | **70** | **5** |

Note: Q&A are counted from `**Q1. …**` items in `## Interview questions & answers`; practice tasks are numbered top-level items in `## Practice tasks`; references are bullets in the final reference section. Q&A formatting is consistent as bold paragraphs while practice tasks are numbered lists, but section depth varies (see §3.3).

### 3.2 What is already strong

- **Complete beginner-to-advanced spine**: SV basics → OOP → interfaces/clocking → constraints → SVA → coverage → UVM phases/sequencer/driver/monitor/scoreboard/factory/agents → sequences → RAL → formal → emulation → planning/signoff.
- **Substantial original prose**: ~48k words, average ~2,655 words/lesson; 11 of 18 exceed 2,300 words. Tables are used well where present (e.g., RAL 40 rows, planning 39 rows, SV basics 34 rows).
- **Good pedagogical devices**: learning objectives, "Common pitfalls", "Interview questions & answers", "Practice tasks", and worked examples.
- **Production plumbing works**: Markdown rendering with `react-markdown`/GFM/highlight.js, URL deep links for all 18 topics, search, difficulty filters, progress persistence, guest mode; 103/103 production E2E passing.

### 3.3 Gaps and defects (prioritised)

**P0 — correctness/availability (fixed in `a1f3f07`):** see table in §1.

**P1 — academic & engineering gaps:**

1. **Citations are non-actionable.** 89 bullets name books/standards (IEEE 1800, UVM User Guide, Spear & Tumbush, Verification Academy, *The UVM Primer*) but there is not a single URL, DOI, edition/year, or LRM clause number. A reader cannot verify or continue reading; an academic reviewer cannot trace claims.
2. **Examples are unverified and inconsistently specified.**
   - 137 code blocks: 117 fenced `verilog`, 20 `text`, **0 `systemverilog` or `uvm`**; `LessonMarkdown.tsx` only registers `verilog` (renderer labels everything "SystemVerilog / Verilog").
   - No compile/run commands, simulator/UVM versions, or testbench harness; only `uvm-scoreboard` mentions expected output (5 mentions).
   - Spot checks already found a formal-incompatible dynamic queue and a wrong Question Bank fact; more latent issues are likely without CI.
   - Code density is uneven: `verification-planning-signoff` and `emulation` have only 3 blocks; `coverage` has 4, `formal-verification` 6 (though some are long).
3. **Missing major topic areas.** Keyword audit (occurrences in all 18 lesson bodies; case-insensitive; zero-match areas highlighted):

   | Area / keyword | Hits | Status |
   |---|---:|---|
   | AHB | 0 | Missing (AXI 26 hits, APB 19 hits — incidental mentions, no protocol lesson) |
   | `uvm_report_catcher` / `uvm_callback` | 0 / 0 | Missing (reporting/callbacks not taught) |
   | `uvm_mem` | 0 | Missing (RAL lesson covers registers only) |
   | `uvm_sequence_library` | 0 | Missing (sequence libraries absent) |
   | `randsequence` / program blocks / `restrict property` | 0 / 0 / 0 | Missing SV language features |
   | Verilator / cocotb | 0 / 0 | Missing open-source verification flows |
   | TLM | 15 | Incidental (no dedicated TLM/analysis-port lesson) |
   | mailbox / semaphore / event | 5 | Incidental (no processes/scheduling lesson) |
   | UPF / low-power | 8 | Incidental (mostly planning/emulation mentions) |
   | CDC / RDC / lint / static | 7 / 3 | Incidental (no static verification lesson) |
   | SDF / gate-level (GLS) | 12 | Mostly in planning; no GLS lesson |
   | Expected output / glossary / quiz / Mermaid / URL | 5 / 0 / 0 / 0 / 0 | Missing conventions |
   | `uvm_report_server` | 1 | Mentioned once only |

   No dedicated lessons exist for: SV processes & event scheduling, advanced randomization, TLM & analysis communication, UVM reporting/callbacks, sequence arbitration/libraries, AMBA AXI/APB/AHB protocol verification, serial protocols (UART/SPI/I2C), high-speed protocols survey (PCIe/USB/Ethernet/DDR), VIP architecture/reuse, RISC-V core verification, coverage-closure methodology, static verification (lint/CDC/RDC/X-prop), gate-level & SDF timing simulation, low-power/UPF-aware verification, debug & triage, regression/CI/coverage analytics, verification metrics/economics, Python/open-source DV automation, and a capstone project.
4. **Assessment is not auto-gradable and lacks solutions.** No quizzes; Q&A and practice formats vary between lessons; practice tasks have no expected solution/rubric, so a learner cannot self-check and an instructor cannot grade.
5. **Structural inconsistency.** 5 lessons have zero `###` subheadings (interfaces, assertions, coverage, uvm-driver, uvm-monitor); 3 UVM lessons have zero tables (uvm-driver, uvm-monitor, uvm-scoreboard); no diagrams anywhere (0 Mermaid, 0 SVG, 0 images) despite protocol handshakes, UVM topology, phase flow, and FIFO/formal traces being inherently visual.
6. **Learning metadata is missing.** No prerequisites, learning outcomes, key-term glossary, tags, related-lesson links, source provenance, reviewer, version, or last-reviewed date. `LearningTopic` = `{ slug, name, difficulty, estimatedMinutes, summary, keyConcepts, body }` only.
7. **Question Bank / interview data is far too thin.** `/question-bank` has 5 questions total (DV 2, RTL 1, STA 1, DFT 1); types: 2 MCQ, 2 descriptive, 1 coding; difficulty: 3 beginner, 2 intermediate, 0 advanced. `interview-questions.ts` has 6 DV prompts out of 39 total. There is no linkage between questions and lesson slugs, and no DV question for UVM RAL, SVA, formal, coverage, protocols, or static verification.
8. **Orphaned / malformed DV data.**
   - `src/lib/dv-examples.ts` holds 10 RTL/DV examples (including SV class, SVA, interface, UVM sequence/driver/monitor/scoreboard/environment) but is not imported anywhere.
   - `src/lib/dv-domain.ts` `DV_INTERVIEW_PREP` is malformed (`advanced` is an array, stray top-level `topics`) and unused; `DV_PROJECT_LIST` duplicates `DV_PROJECTS`; all hidden by `typescript.ignoreBuildErrors: true`.
   - `dv-domain.ts` exports 8 large constants; the page uses 4 (`COMPANY_DV_PROFILES`, `DV_ROADMAPS`, `DV_INTERVIEW_TOPICS`, `DV_PROJECTS`) plus `DV_TRICK_QUESTIONS`/`COMPANY_COMPARISON` imported but unused in the page.

**P2 — enhancement opportunities:**

- Reading-time estimates are uniform (26–36 min) and not derived from content length; either compute from word count + exercise time or recalibrate per lesson.
- `keyConcepts` is a short string list; use it as glossary seeds and link to full definitions.
- No printable/exportable syllabus, no track pages, no sequential "next lesson" guided path within DV (only prev/next in library order).
- Cross-domain links are absent (e.g., DV power-aware verification vs. `lowpower/upf-basics`, DV formal vs. `rtl-design`, DV AI flows vs. `ai-semiconductor/ai-driven-verification`).

---

## 4. Proposed additional data

### 4.1 Target curriculum: 18 → 38 lessons in 4 tracks (DV-100 → DV-400)

Existing lessons are kept and enriched; `NEW` lessons are added. Slugs follow existing kebab-case convention under `design-verification`.

**Track DV-100 — SystemVerilog & Verification Foundations** (existing 6, new 2)

| Lesson | Status | Core additions / content |
|---|---|---|
| systemverilog-basics | Enrich | Scheduling regions, 2-state vs 4-state pitfalls, `unique`/`priority`, lab with expected output, glossary |
| oop-concepts | Enrich | Deep-copy/shallow-copy gotchas, polymorphism/parameterised classes, review checklist |
| interfaces-clocking-blocks | Enrich | Program blocks, modport direction rules, `##` cycle delays, TB-DUT race-free patterns; add `###` subsections |
| constraints | Enrich | Constraint solver internals, performance, `randc` vs `dist`, `pre_randomize`, inline constraints, failure debugging |
| assertions-sva | Enrich | Sequence operators (`throughout`, `within`, `intersect`, `first_match`), local variables, multiclock, `expect`, `restrict property` |
| coverage | Enrich | Covergroup options, cross bins/ignore bins, transition bins, merging, exclusion methodology; add `###` + labs |
| **NEW** `systemverilog-processes-scheduling` | New | fork/join/join_any/join_none, `wait fork`, `disable fork`, events, semaphores, mailboxes, 17-region event scheduler (IEEE 1800 §4.4/4.7), race avoidance, `#0` anti-patterns |
| **NEW** `randomization-advanced` | New | `solve...before`, soft constraints, `dist`, `constraint_mode`, random stability & seeding, `std::randomize`, array constraints, solver debug |

**Track DV-200 — UVM Core** (existing 9, new 3)

| Lesson | Status | Core additions / content |
|---|---|---|
| uvm-phases | Enrich | Phase jumping/synchronisation, objection drain time, domain/phase debugging, reset handling |
| uvm-sequencer | Enrich | Arbitration modes, `grab`/`lock`, pipelining, response queues, driver-sequencer handshake diagrams |
| uvm-driver | Enrich | Clocking-block timing, reset handling, error injection, `get`/`put` handshake timing, tables + `###` |
| uvm-monitor | Enrich | Monitor-driver independence, analysis broadcasts, passive vs active agents, tables + `###` |
| uvm-scoreboard | Enrich | In-order/out-of-order comparison, triage, end-of-test checks, tables + `###`, expected logs |
| factory-configuration | Enrich | `uvm_config_db` scoping rules, type/instance overrides, factory registration gotchas, wildcard overrides |
| uvm-agents-environment | Enrich | VIP composition, active/passive, config propagation, env reuse, architecture diagrams |
| sequences-virtual-sequences | Enrich | Layered sequences, priorities, `do` macros, response routing |
| register-models-ral | Enrich | `uvm_mem`, adapters/predictors, RAL coverage, field access policies, frontdoor/backdoor lab |
| **NEW** `tlm-analysis-communication` | New | TLM interfaces, ports/exports/imps, `uvm_analysis_port`, `uvm_analysis_imp_decl`, analysis FIFOs, `uvm_subscriber`, `uvm_seq_item_pull_port`, blocking/non-blocking put/get/peek |
| **NEW** `uvm-reporting-callbacks` | New | Reporting macros, verbosity, `uvm_report_catcher`, `uvm_report_server`, severity/action overrides, `uvm_callback`/`uvm_callbacks`, hooks, `set_report_*_hierarchy` |
| **NEW** `sequence-arbitration-libraries` | New | `uvm_sequence_library`, layered/virtual sequence patterns, priority + `grab`/`lock` trade-offs, response handling, reusable test libraries |

**Track DV-300 — Protocols & Verification IP** (all new, 6)

| Lesson | Status | Core content |
|---|---|---|
| **NEW** `amba-apb-ahb-verification` | New | APB (setup/access, PSLVERR, waits) and AHB (address/data phases, bursts, HREADY/HRESP, arbitration); protocol assertions; agent/VIP labs; coverage models |
| **NEW** `amba-axi-verification` | New | AXI4/AXI4-Lite channels, valid/ready rules, outstanding/out-of-order, 4KB boundary, bursts, interconnects; assertions + VIP + scoreboard lab |
| **NEW** `serial-protocol-verification` | New | UART framing/baud/parity/errors, SPI modes + clocking, I2C start/stop/ACK/arbitration; assertions, VIP design, coverage |
| **NEW** `high-speed-protocols-overview` | New | PCIe/CXL, USB, Ethernet, DDR/LPDDR: stack layering, LTSSM/link training, controller vs PHY scope, compliance tests, what a DV engineer verifies |
| **NEW** `vip-architecture-reuse` | New | VIP anatomy (config, agent, sequences, protocol checker, coverage, RAL, docs), reuse across projects, versioning, interoperability, quality metrics |
| **NEW** `riscv-core-verification` | New | ISA golden model, co-simulation, constrained-random instruction generation (`riscv-dv`), privilege/interrupt verification, compliance suites |

**Track DV-400 — Advanced Verification, Signoff & Methodology** (existing planning/formal/emulation + cross-listed sequences/RAL, new 9)

| Lesson | Status | Core additions / content |
|---|---|---|
| verification-planning-signoff | Enrich | Traceability matrix, signoff criteria/checklists, risk-based prioritisation, regression/coverage signoff evidence |
| formal-verification | Enrich | SVA-for-formal subset rules, assumptions/constraints, vacuity, convergence recipes, counterexample workflow, CI formal runs |
| emulation | Enrich | Compile/partition trade-offs, transactors, hybrid flows, debugging (waveform/visibility), prototyping vs emulation, performance |
| sequences-virtual-sequences | (DV-200/400 bridge) | — |
| **NEW** `coverage-closure-methodology` | New | Coverage-driven verification loop, hole analysis, exclusion/waiver discipline, merging, closure reviews, stimulus feedback, code-coverage analysis |
| **NEW** `static-verification-lint-cdc-rdc` | New | Lint rules & waivers, CDC/RDC synchronisers & structural checks, X-propagation, SpyGlass/Questa Lint/Vivado-style flows, bug triage |
| **NEW** `gate-level-sdf-timing-sim` | New | GLS flows, SDF annotation, zero/unit/full timing, X-pessimism, reset/DFT in GLS, performance, signoff criteria |
| **NEW** `low-power-upf-verification` | New | UPF domains, isolation/retention/level-shifting, power state tables, PA simulation, low-power assertions; cross-link `lowpower/*` |
| **NEW** `debug-triage-methodology` | New | Waveform strategy, transaction recording, verbosity control, assertion counterexamples, minimal reproduction, bug reports, triage severities |
| **NEW** `regression-ci-coverage-analytics` | New | Regression farms, seed management, CI pipelines, test selection, coverage merge/reporting, flaky/failing test triage, dashboards |
| **NEW** `verification-metrics-economics` | New | Metrics taxonomy, escape analysis, coverage vs confidence, verification ROI, planning estimates, IP reuse, shift-left |
| **NEW** `python-automation-open-source-dv` | New | Python generators/parsers, cocotb, Verilator, DPI-C, SVUnit, open-source CI; honest scope limits |
| **NEW** `capstone-end-to-end-verification` | New | Capstone: verify a supplied block (FIFO/UART/AXI-Lite) from spec → plan → UVM env → coverage closure → signoff report; rubric and reference flow |

**Already covered elsewhere — cross-link, don't duplicate:** AI-driven verification (`ai-semiconductor/ai-driven-verification`), UPF fundamentals (`lowpower/upf-basics`), RTL design (`rtl-design/*`), STA (`sta/*`).

### 4.2 Schema additions (`src/lib/learning-content/types.ts`)

Add optional fields first (backward compatible), then make them required for DV once populated:

```ts
export interface LessonReference {
  title: string;
  authors?: string[];
  publisher?: string;
  year?: number;
  edition?: string;
  url?: string;          // canonical, stable URL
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
  answer: string | number;   // index or canonical text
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
  sourceFile?: string;       // canonical file under examples/dv/...
  compileWith?: string[];    // e.g., ["verilator --lint-only --timing ..."]
  runWith?: string;
  expectedOutput?: string;
  notes?: string;
}

export interface TopicAcademicMeta {
  prerequisites: string[];       // slugs, may include other domains as 'design-verification:oop-concepts'
  outcomes: string[];            // Bloom verbs: explain, write, debug, verify...
  glossary: GlossaryTerm[];
  references: LessonReference[];
  quiz: QuizQuestion[];
  labs: LabExercise[];
  examples: CodeExampleMeta[];
  sources: { url: string; licence: string; accessed: string; usage: 'paraphrase' | 'link' | 'short-quote' }[];
  version: string;
  reviewStatus: 'draft' | 'in-review' | 'reviewed';
  lastReviewed?: string;
  reviewers?: string[];
}
// LearningTopic gains: track?: 'DV-100' | ...; academic?: TopicAcademicMeta; tags?: string[];
```

**UI/feature work that consumes the data:**

- Lesson drawer/header: track badge, difficulty, computed reading time, "Last reviewed" + version, prerequisite chips (deep links; disabled until completed if we add prerequisites-aware progress), learning-outcome checklist.
- Lesson body: render citation links; glossary term tooltips or a collapsible "Key terms" section; quiz component with instant feedback/score and answer explanations; per-example header with copy button, language label, tool command block, and expected-output block; lab cards with rubric table.
- Progress: persist quiz score and completed labs alongside `completed` (extend `UserProgress` payload/localStorage key, keep backward compatibility with existing `sv-learning-progress`).
- Question Bank: load DV questions from a typed bank linked to lesson slugs (start with 120–160 DV questions: 40% MCQ, 25% descriptive, 20% coding, 15% debugging/scenario; difficulty 30/45/25), with filters by topic and "Practice this lesson" deeplinks.
- Practice/Interview pages: clean up `dv-domain.ts` (fix/remove malformed `DV_INTERVIEW_PREP`, dedupe `DV_PROJECT_LIST`), migrate useful `dv-examples.ts` content into lessons or delete the dead file.
- Renderer: register `systemverilog` and `uvm` as aliases in `LessonMarkdown.tsx` so fences can be labelled correctly (keep E2E label expectations aligned).

### 4.3 Academic content standard (per lesson)

**Canonical section skeleton** (exact H2 list; `###` required for sub-concepts; one concept per subsection):

1. `## Overview` — why an engineer needs this, where it fits in a project; ASCII/Mermaid/SVG diagram when a flow/protocol exists.
2. `## Prerequisites & learning outcomes` — met/rendered from metadata; 4–6 measurable outcomes (Bloom verbs).
3. `## Key terms` — 6–12 glossary entries (also stored in metadata).
4. `## <Concept sections>` — 3–6 theory subsections, each with at least one of: table, diagram, or worked mini-example; define every symbol; cite source (standard clause/book chapter) at the point of use.
5. `## Worked examples` — 2–4 complete examples (1+ for conceptual lessons), each with: problem statement, files, full code, compile/run command, expected output/log, line-by-line explanation, common variations.
6. `## Common pitfalls` — 5–8 real failure modes with symptom → root cause → fix.
7. `## Lab` — 1–3 hands-on tasks with deliverables, tool instructions, self-check, and rubric.
8. `## Interview questions & answers` — 8–12 items in one fixed format (`**Q1. …**` / `A: …`), tagged difficulty in metadata, including 2+ coding/debugging questions.
9. `## Quiz` — 5–8 MCQs/true-false/short with answers and explanations (rendered interactively).
10. `## References & further reading` — 5–8 structured entries (≥ 3 with stable URL or standard clause), consistent citation style.
11. `## Related lessons` — 3+ deep links with one-line reasons.

**"Examples in the correct manner" — mandatory engineering rules:**

- **Complete and faithful.** No elided code in the primary example (`// ...` allowed only in secondary snippets clearly marked as partial). Include imports/package/timeunit, DUT + testbench where needed, and the simulator/UVM version targeted.
- **Proven, not claimed.** Every compile/run example lives under `examples/dv/<lesson-slug>/<example-id>/`, is built in CI (see §6), and its captured output is embedded in `expectedOutput`. Examples that cannot be compiled (pseudo-code for a commercial flow) are explicitly labelled `text`/partial and exempted in the manifest with reason.
- **Modern idioms by default, legacy explicitly flagged.** IEEE 1800-2023 SV and IEEE 1800.2 (UVM 1.2/1800.2-2020) conventions: `logic`, `always_ff`/`always_comb`, `uvm_object_utils`/`uvm_component_utils`, `uvm_config_db`, `uvm_analysis_port`, `start_item`/`finish_item`; avoid `reg`/`always @*` in new code (mention only as legacy contrast).
- **Portability notes.** State whether the example runs on Verilator (+ UVM-verilator subset), commercial simulators (with exact flags e.g., `-sverilog -ntb_opts uvm-1.2`), or formal tools; avoid vendor-only features unless labelled.
- **Deterministic outputs.** Pin seeds for examples with expected logs; state that randomisation results may differ across simulators and explain what is and isn't deterministic.
- **Formal-safe subsets.** No dynamic queues/classes inside formal harnesses unless the tool is stated to support them; keep properties synthesizable-SVA.
- **Test the negative.** Where relevant, one example or lab should demonstrate a bug/violation and how the assertion/scoreboard catches it.
- **Accessibility.** Diagrams have alt text; tables have headers; code is syntax-highlighted via the correct fence label.

### 4.4 Related data to add beyond lessons

| Dataset | Current | Target |
|---|---|---|
| Question Bank (DV) | 2 questions, 0 advanced | 120–160 DV questions linked to lesson slugs; typed MCQs with explanations; coding/debugging with sample solutions; filter by lesson/topic and difficulty |
| Interview banks | 6 DV prompts (`interview-questions.ts`) | 60+ DV prompts (template bank + role-specific) with model answers, follow-ups, difficulty; keep AI generation as enhancement, not dependency |
| Quizzes | 0 | 5–8 auto-gradable items per lesson (≈150–200 total), stored in metadata and rendered interactively |
| Labs & rubrics | 76 practice tasks, no solutions | Convert/curate into 1–3 labs per lesson with starter files, expected outcome, solution outline, weighted rubric |
| Glossary | 0 | 6–12 terms per lesson rendered in-page + searchable global index |
| Citations | 89 plain bullets | 5–8 structured refs per lesson (≈120–150 unique sources), ≥ 60% with URL/DOI/clause; link checker in CI |
| Code examples | 137 inline blocks | `examples/dv/**` manifest with 60–80 standalone files, ≥ 90% compiled/linted in CI, expected outputs captured |
| Diagrams | 0 | 1–3 per lesson for protocols/topologies/phases/flows (prefer commit-friendly SVG or Mermaid rendered at build) |
| DV role/support data | 8 exported constants, 2 malformed/unused, orphan `dv-examples.ts` | Clean, type-checked `dv-domain.ts`; remove or wire orphans; add per-role links to lessons/projects |

---

## 5. Multi-source research & scraping plan

### 5.1 Source tiers (validated 22 Dec 2026; re-verify before crawling)

| Tier | Source | URL | Access result | Use / compliance |
|---|---|---|---|---|
| A — Normative | IEEE 1800 SystemVerilog LRM (1800-2023) | https://standards.ieee.org/ieee/1800/7757/ | 200 | Cite clause numbers; do **not** redistribute paywalled text |
| A — Normative | IEEE 1800.2 UVM | https://standards.ieee.org/ieee/1800.2/7386/ | 200 | Cite clauses; no redistribution |
| A — Normative | Accellera UVM 1.2 User Guide (PDF) | https://www.accellera.org/images/downloads/standards/uvm/uvm_users_guide_1.2.pdf | 200 (direct PDF) | Manual download/reference; site returns bot challenge on HTML — do not bypass; link + paraphrase |
| A — Normative | Accellera UVM / UPF standards | https://www.accellera.org/downloads/standards/uvm · https://www.accellera.org/downloads/standards/upf | 200 | Link + cite; respect licence/notice |
| A — Normative | ARM AMBA specifications | https://www.arm.com/architecture/system-architectures/amba/amba-specifications | 200 | ARM `robots.txt` restricts AI crawlers to `/llms.txt` — do **not** scrape; link/use public summaries + own diagrams |
| B — Educational (robots-permitted) | Verification Academy (UVM Cookbook, courses, articles) | https://verificationacademy.com/ · https://verificationacademy.com/cookbook/ | 200; robots disallows `/login/` and filtered search URLs | Allowed static pages; paraphrase, short attributed quotes; check site terms; no login scraping |
| B — Educational | Sutherland HDL papers | https://sutherland-hdl.com/papers | 200; robots allows all except `/admin`, `/api`, `/preview`, `/register` | Allowed; cite author/title/year; paraphrase |
| B — Educational | Doulos KnowHow | https://www.doulos.com/knowhow/ | 200 (robots timed out) | Use cautiously; check `robots.txt` + terms manually first; prefer link/citation |
| B — Educational | ChipVerify | https://chipverify.com/ | 200; robots present (Joomla default rules) | Read full `robots.txt`; public tutorial pages only; paraphrase; no image/code block copying without licence |
| B — Educational | VLSI Verify | https://vlsiverify.com/ | 200; robots allows except `/wp-admin`, author archives, templates | Public pages; cite + paraphrase; check terms |
| B — Educational | systemverilog.dev | https://systemverilog.dev/ | 200 | Public docs; cite; check repository licence for any code reuse |
| B — Educational | ASIC-World | https://www.asic-world.com/ | 200 (robots 404) | Legacy but useful examples; check terms; treat as secondary |
| B — Educational (blocked) | Verification Guide; testbench.in | https://verificationguide.com/ · https://www.testbench.in/ | 403 Cloudflare / unreachable | Do **not** bypass bot protection; skip or seek permission |
| C — Open source | `chipsalliance/uvm-verilator`, `svunit/svunit`, `chipsalliance/riscv-dv`, `cocotb`, Verilator docs | GitHub / https://docs.cocotb.org/en/stable/ · https://verilator.org/guide/latest/ | 200 | Check each repo's LICENSE; reuse only permissive code with attribution/NOTICE; otherwise reference only |
| C — Books | Spear & Tumbush, *SystemVerilog for Verification*; Salemi, *The UVM Primer*; Sutherland papers | Publisher pages | — | Cite chapter-level; never copy text |

**Rules observed today (store in the source registry and re-check per run):**

- Always fetch and honour `robots.txt`; identify with a custom User-Agent and contact; rate-limit (≥ 2 s between requests, exponential backoff on 429/5xx); never bypass Cloudflare/login/paywalls.
- Robots permission is necessary but not sufficient: check site Terms of Use and licences; when in doubt, link and paraphrase only.
- Do not copy substantial text, code, images, or tables. Original prose and original examples only; short attributed quotes are the exception, not the method.
- For standards (IEEE/ARM/Accellera), write original explanations referencing clause numbers; retain publisher copyright notices; never ship spec excerpts or proprietary figures.
- Prefer open repositories and official documentation for code-level facts; prefer primary standards for normative statements.

### 5.2 Source registry & extraction pipeline

Create `docs/dv-sources.json` (committed) as the single source of truth for provenance:

```json
{
  "id": "va-uvm-cookbook",
  "title": "UVM Cookbook",
  "publisher": "Verification Academy",
  "url": "https://verificationacademy.com/cookbook/",
  "tier": "B",
  "licence_or_terms": "site terms; paraphrase + cite",
  "robots_checked": "2026-12-22",
  "access": "public-pages",
  "usage": ["paraphrase", "link"],
  "notes": "No login-protected pages."
}
```

**Pipeline (scripts live in `scripts/dv-research/`, not shipped to the browser):**

1. **Acquire** — `fetch.mjs` reads the registry, checks robots, fetches allowed pages (or locally downloaded official PDFs), caches raw snapshots in an ignored folder (`research-cache/`, never committed if licence prohibits), records HTTP status, final URL, retrieval timestamp, content hash.
2. **Normalise** — HTML → Markdown (Readability/turndown or equivalent), PDF → text with page anchors; preserve headings and URLs; discard navigation/ads.
3. **Extract fact sheets** — For each planned/updated lesson, produce a research note: 5–8 sources, outline, key facts with `[source-id, section/page]`, definitions, candidate code patterns, misconceptions, and open questions. No prose is copied into lessons at this stage.
4. **Author** — Write original lesson content against the §4.3 template; every normative/technical claim carries a citation; examples written from scratch into `examples/dv/...`.
5. **Verify** — Automated checks (§6) + subject-matter expert (SME) review; compare facts against two independent sources for normative claims; check UB/compile errors and tool flags.
6. **Register & publish** — Populate `sources`, `references`, `accessed`; set `reviewStatus: 'reviewed'` and `lastReviewed`; commit; deploy. Keep rejected sources and notes out of production.

**Authoring cadence for one lesson (repeatable recipe):**

- Build/refresh the research note (sources + clause map) → 2) write outline + outcomes + glossary → 3) write concept sections with citations → 4) write + compile/lint examples, capture outputs → 5) write Q&A/quiz/lab with rubric → 6) run linter/compiler/link checks → 7) SME review → 8) mark reviewed and publish.

### 5.3 Avoiding the failure modes we just found

- Every code example is compiled or linted in CI; "not compiled" is a visible manifest flag requiring reviewer approval, never the default.
- Formal examples are restricted to synthesizable-SVA/fixed-size harnesses unless the tool profile says otherwise.
- Facts that are easy to get wrong (data type equivalence, scheduling semantics, phase order, UVM API names) must cite a standard clause or book section.
- No malformed, unused data files: enable type-checking CI for `src/lib/learning-content/**` and `src/lib/dv-*.ts`, and remove or wire orphaned exports.

---

## 6. Automated quality & verification pipeline

| Check | Tool / script | When | Failure condition |
|---|---|---|---|
| Content linter | Promote `validate-content.ts` into `scripts/validate-content.ts` (run via `tsx`) | Every PR + build | Missing required H2s, min counts, unsupported fence languages, escaping artifacts, broken metadata |
| Example manifest / artifact scan | `scripts/check-examples.ts` | Every PR | Code fence without manifest entry, missing file, missing expected output (for runnable ones) |
| Link checker | `lychee` (or Node script) over Markdown/TS URLs + registry | Weekly + PR | New broken link; ≥ 1% link rot alerts |
| SV syntax/lint | `slang` (full SV front-end) on `examples/dv/**` | PR CI (Ubuntu) | Any syntax/elaboration error (non-UVM subset first) |
| Simulatable SV examples | `verilator --lint-only` / `--binary --timing` for self-checking testbenches | PR CI | Lint error or failed self-check |
| UVM examples | `uvm-verilator` / slang with UVM package for syntax; commercial simulator fallback for full run | PR CI (nightly for full) | Compile error; outputs compared to `expectedOutput` |
| Python/cocotb examples | Python + cocotb via pip | PR CI | Test failure |
| Type-check | `tsc --noEmit` scoped to learning-content/dv files (until global errors are fixed) | PR CI | Error in touched files |
| E2E | Existing `scripts/e2e-test.js` (+ new drawer/quiz/citation assertions) | Pre-push + production | Regression |
| Content audit dashboard | Audit script writing `docs/dv-dataset-metrics.json` | On content change | Metrics drop below floor (e.g., URL refs, quiz coverage) |

**Acceptance criteria for a "reviewed" lesson (definition of done):**

- All 11 canonical sections present in order; ≥ 1 diagram or equivalent visual table; ≥ 6 glossary terms; ≥ 8 Q&A; ≥ 5 quiz items with explanations; ≥ 1 lab with rubric; ≥ 5 structured references (≥ 3 with URL or standard clause); ≥ 2 complete examples with manifest entries.
- 100% of runnable examples pass CI and expected output matches captured log; no `text`-only examples for core coding topics.
- Zero broken links, zero lint/artifact errors, citations resolve, reviewer sign-off recorded.
- Deep links + search work; E2E passes; production build passes.

---

## 7. Phased roadmap

**Phase 0 — Stabilise (done, `a1f3f07`)**
Fixed DV page crash + unreachable Projects tab; corrected logic-vs-reg; formal FIFO example made formal-safe; E2E now covers all five `/design-verification` tabs. Production: 103/103.

**Phase 1 — Academic enrichment of existing 18 lessons + foundation schema (next)**
- Extend `LearningTopic` with optional academic metadata and add UI rendering for prerequisites, outcomes, glossary, structured references (clickable), quiz (interactive), and "last reviewed".
- Register `systemverilog`/`uvm` highlight aliases; standardise fence labels.
- Enrich all 18 lessons to the canonical skeleton: URLs/clauses/editions in references, ≥ 1 complete compiled example with command + expected output, quiz bank (5–8 per lesson), normalized Q&A/practice with solutions/rubrics, missing tables/`###` fixed, diagrams added where they matter most (UVM phases/topology, TLM connections, SVA timing, AXI channels, formal trace, RAL structure).
- Promote content linter into repo; add `examples/dv/` manifest + CI compile workflow for the existing examples.
- Expand Question Bank DV data to 40–60 questions linked to lessons.
- **Exit:** 18/18 lessons "reviewed" per DoD; CI compiles ≥ 90% of runnable examples; production E2E green; citations/link checker clean.

**Phase 2 — High-priority new lessons (7)**
`systemverilog-processes-scheduling`, `randomization-advanced`, `tlm-analysis-communication`, `uvm-reporting-callbacks`, `sequence-arbitration-libraries`, `amba-axi-verification`, `coverage-closure-methodology`.
- Each with full metadata, compiled examples/UVMs, quiz, lab + rubric, 2+ diagrams, 6+ references.
- Add AMBA/AXI protocol assertion library examples to `examples/dv/`.
- **Exit:** 25 lessons total; DV question bank ≥ 90; all new lessons reviewed; curriculum search/track filter works.

**Phase 3 — Remaining advanced & protocol lessons (13)**
`amba-apb-ahb-verification`, `serial-protocol-verification`, `high-speed-protocols-overview`, `vip-architecture-reuse`, `riscv-core-verification`, `static-verification-lint-cdc-rdc`, `gate-level-sdf-timing-sim`, `low-power-upf-verification`, `debug-triage-methodology`, `regression-ci-coverage-analytics`, `verification-metrics-economics`, `python-automation-open-source-dv`, `capstone-end-to-end-verification`.
- Add track pages / DV syllabus view with prerequisite graph and recommended order; cross-link related domains.
- **Exit:** 38 lessons total; prerequisite graph acyclic and deep links validated; capstone rubric + reference solution in repo; Question Bank ≥ 140 DV items; content dashboard metrics at target.

**Phase 4 — Scale & maintain**
- Reuse the schema, linter, source-registry and authoring recipe for other domains (RTL, STA, DFT, PD, AI).
- Add user-facing analytics (quiz scores, weak areas), periodic link-rot/review cycle (quarterly), source registry updates, reviewer rotation.
- Optional: automated PR preview of content metrics; LLM-drafting guardrails (drafts never ship without DoD + review).

---

## 8. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Factual errors in LLM-authored technical content | Two-source rule for normative claims; compiled examples; SME review; standard clause citations |
| Licence/ToS violation from scraping | Tiered registry, robots/ToS check, rate limits, no bypass, paraphrase-only, provenance log; legal review before harvesting any new site |
| Example bit-rot with tool updates | Pin tool versions in CI; manifest compile commands; periodic CI refresh |
| Curriculum bloat / page performance | Learning Hub is a client bundle (~589 kB chunk at 18 lessons); for 38 lessons + metadata, split content per lesson/track and lazy-load lesson bodies (dynamic import per domain or API) |
| Scope creep across 4 phases | Phase gates with measurable exit criteria; deliver in reviewable PR batches; keep E2E/lint gates green |
| Hidden TypeScript errors (`ignoreBuildErrors`) | Add scoped `tsc --noEmit` CI for content modules; fix/remove malformed unused exports in `dv-domain.ts` |

---

## 9. Decisions requested

1. **Approve the target structure** (38 lessons, 4 tracks, schema/UI additions) or adjust scope/order.
2. **Approve the multi-source research policy** (source tiers, robots/ToS compliance, paraphrase-only, source registry) — particularly the choice to exclude bot-protected sources (ARM docs, Accellera HTML, Verification Guide) and use link-only access there.
3. **Choose the immediate next batch.** Recommended: **Phase 1** (enrich the 18 existing lessons + metadata/quiz/citation UI + linter/CI + `systemverilog`/`uvm` labels), then Phase 2 new lessons. Alternatively prioritise new lessons (TLM, reporting/callbacks, AXI, processes/scheduling) before enrichment, or split Phase 1 into 1a (schema/UI + CI) and 1b (lesson enrichment).

---

## Appendix A — Audit keyword evidence (counts across all 18 DV lesson bodies)

- **Zero hits:** AHB, `uvm_report_catcher`, `uvm_callback`, `uvm_mem`, `uvm_sequence_library`, `randsequence`, program block, `restrict property`, Verilator, cocotb, glossary, quiz, Mermaid, `https://`.
- **Incidental (≤ 10):** `uvm_report_server` 1, lint/static 3, random stability/srandom 4, mailbox/semaphore 5, SPI/I2C/UART 6, CDC 7, UPF/low-power 8, `tlm_analysis_fifo` 9, `uvm_reg_predictor` 9, DPI 9, `uvm_subscriber` 6, soft constraint 9, `constraint_mode` 6, `solve...before` 5.
- **Present but need dedicated treatment:** TLM 15, APB 19, AXI 26, SDF/GLS 12, `analysis_port`/imp 36, clocking block 34, `assert property` 24.

## Appendix B — Validated source URLs (HTTP status on 22 Dec 2026)

| Source | URL | Status |
|---|---|---|
| IEEE 1800 | https://standards.ieee.org/ieee/1800/7757/ | 200 |
| IEEE 1800.2 | https://standards.ieee.org/ieee/1800.2/7386/ | 200 |
| Accellera UVM | https://www.accellera.org/downloads/standards/uvm | 200 |
| Accellera UVM User Guide 1.2 (PDF) | https://www.accellera.org/images/downloads/standards/uvm/uvm_users_guide_1.2.pdf | 200 |
| Accellera UPF | https://www.accellera.org/downloads/standards/upf | 200 |
| Verification Academy | https://verificationacademy.com/ · https://verificationacademy.com/cookbook/ | 200 |
| Doulos KnowHow | https://www.doulos.com/knowhow/ | 200 |
| Sutherland HDL papers | https://sutherland-hdl.com/papers | 200 |
| ChipVerify | https://chipverify.com/ | 200 |
| ASIC-World | https://www.asic-world.com/ | 200 |
| systemverilog.dev | https://systemverilog.dev/ | 200 |
| VLSI Verify | https://vlsiverify.com/ | 200 |
| ARM AMBA specifications | https://www.arm.com/architecture/system-architectures/amba/amba-specifications | 200 (link only; robots restricts AI crawlers) |
| cocotb docs | https://docs.cocotb.org/en/stable/ | 200 |
| Verilator docs | https://verilator.org/guide/latest/ | 200 |
| chipsalliance/uvm-verilator | https://github.com/chipsalliance/uvm-verilator | 200 |
| svunit/svunit | https://github.com/svunit/svunit | 200 |
| chipsalliance/riscv-dv | https://github.com/chipsalliance/riscv-dv | 200 |
| Verification Guide | https://verificationguide.com/ | 403 (Cloudflare — excluded) |
| testbench.in | https://www.testbench.in/ | fetch failed (excluded) |

> Re-validate robots.txt and Terms of Use at the start of every research run; the observations above are a point-in-time snapshot.
