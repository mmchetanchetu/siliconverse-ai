# Phase 2 — Expand DV Curriculum from 18 → 38 Lessons

## Overview
Expand the Design Verification curriculum from 18 to 38 lessons across 4 tracks (DV-100 → DV-400), adding 20 new lessons and enriching existing ones with the academic metadata, quizzes, labs, and CI-verified examples established in Phase 1.

## Track Structure

### DV-100 — SystemVerilog & Verification Foundations (8 lessons; +2 new)
**Existing (enriched):** systemverilog-basics, oop-concepts, interfaces-clocking-blocks, constraints, assertions-sva, coverage  
**New lessons:**
- `systemverilog-processes-scheduling` — fork/join/join_any/join_none, `wait fork`, `disable fork`, events, semaphores, mailboxes, 17-region event scheduler (IEEE 1800 §4.4/4.7), race avoidance, `#0` anti-patterns
- `randomization-advanced` — `solve ... before`, soft constraints, `dist`, `constraint_mode`, random stability & seeding, `std::randomize`, array constraints, solver debug

**DoD for each new lesson:**
- All 11 canonical sections present
- ≥ 1 diagram/visual table
- ≥ 6 glossary terms
- ≥ 8 Q&A (structured **Q1. …** / A: …)
- ≥ 5 quiz items with explanations
- ≥ 1 lab with weighted rubric
- ≥ 5 structured references (≥ 3 with URL or standard clause)
- ≥ 2 complete examples with manifest entries and passing CI compile/lint
- Citations resolve; reviewer sign-off recorded

### DV-200 — UVM Core (12 lessons; +3 new)
**Existing (enriched):** uvm-phases, uvm-sequencer, uvm-driver, uvm-monitor, uvm-scoreboard, factory-configuration, uvm-agents-environment, sequences-virtual-sequences, register-models-ral  
**New lessons:**
- `tlm-analysis-communication` — TLM interfaces, ports/exports/imps, `uvm_analysis_port`, `uvm_analysis_imp_decl`, analysis FIFOs, `uvm_subscriber`, `uvm_seq_item_pull_port`, blocking/non-blocking put/get/peek
- `uvm-reporting-callbacks` — reporting macros, verbosity, `uvm_report_catcher`, `uvm_report_server`, severity/action overrides, `uvm_callback`/`uvm_callbacks`, hooks, `set_report_*_hierarchy`
- `sequence-arbitration-libraries` — `uvm_sequence_library`, layered/virtual sequence patterns, priority + `grab`/`lock` trade-offs, response handling, reusable test libraries

### DV-300 — Protocols & Verification IP (6 lessons; all new)
- `amba-apb-ahb-verification` — APB (setup/access, PSLVERR, waits) and AHB (address/data phases, bursts, HREADY/HRESP, arbitration); protocol assertions; agent/VIP labs; coverage models
- `amba-axi-verification` — AXI4/AXI4-Lite channels, valid/ready rules, outstanding/out-of-order, 4KB boundary, bursts, interconnects; assertions + VIP + scoreboard lab
- `serial-protocol-verification` — UART framing/baud/parity/errors, SPI modes + clocking, I2C start/stop/ACK/arbitration; assertions, VIP design, coverage
- `high-speed-protocols-overview` — PCIe/CXL, USB, Ethernet, DDR/LPDDR: stack layering, LTSSM/link training, controller vs PHY scope, compliance tests, what a DV engineer verifies
- `vip-architecture-reuse` — VIP anatomy (config, agent, sequences, protocol checker, coverage, RAL, docs), reuse across projects, versioning, interoperability, quality metrics
- `riscv-core-verification` — ISA golden model, co-simulation, constrained-random instruction generation (`riscv-dv`), privilege/interrupt verification, compliance suites

### DV-400 — Advanced Verification, Signoff & Methodology (12 lessons; +9 new)
**Existing (enriched):** verification-planning-signoff, formal-verification, emulation  
**New lessons:**
- `coverage-closure-methodology` — Coverage-driven verification loop, hole analysis, exclusion/waiver discipline, merging, closure reviews, stimulus feedback, code-coverage analysis
- `static-verification-lint-cdc-rdc` — Lint rules & waivers, CDC/RDC synchronisers & structural checks, X-propagation, SpyGlass/Questa Lint/Vivado-style flows, bug triage
- `gate-level-sdf-timing-sim` — GLS flows, SDF annotation, zero/unit/full timing, X-pessimism, reset/DFT in GLS, performance, signoff criteria
- `low-power-upf-verification` — UPF domains, isolation/retention/level-shifting, power state tables, PA simulation, low-power assertions; cross-link `lowpower/*`
- `debug-triage-methodology` — Waveform strategy, transaction recording, verbosity control, assertion counterexamples, minimal reproduction, bug reports, triage severities
- `regression-ci-coverage-analytics` — Regression farms, seed management, CI pipelines, test selection, coverage merge/reporting, flaky/failing test triage, dashboards
- `verification-metrics-economics` — Metrics taxonomy, escape analysis, coverage vs confidence, verification ROI, planning estimates, IP reuse, shift-left
- `python-automation-open-source-dv` — Python generators/parsers, cocotb, Verilator, DPI-C, SVUnit, open-source CI; honest scope limits
- `capstone-end-to-end-verification` — Capstone: verify a supplied block (FIFO/UART/AXI-Lite) from spec → plan → UVM env → coverage closure → signoff report; rubric and reference flow

**Cross-linking:** Related data elsewhere — AI-driven verification (`ai-semiconductor/ai-driven-verification`), UPF fundamentals (`lowpower/upf-basics`), RTL design (`rtl-design/*`), STA (`sta/*`) — are deep-linked but not duplicated.

## Curriculum Growth Metrics

| Metric | Before Phase 2 | After Phase 2 |
|---|---|---|
| Total lessons | 18 | 38 |
| Beginner | 3 | 5 (DV-100: 3 enriched + 2 new) |
| Intermediate | 11 | 17 (DV-100: 3 enriched + 2 new; DV-200: 9 enriched + 3 new; DV-300: 0 new but protocols add intermediate content) |
| Advanced | 4 | 16 (DV-200: 2 new + 7 enriched; DV-300: 6 new; DV-400: 3 enriched + 9 new — wait, need to recount) |
| DV-100 lessons | 6 | 8 |
| DV-200 lessons | 9 | 12 |
| DV-300 lessons | 0 | 6 |
| DV-400 lessons | 3 | 12 |
| Question Bank items | 12 | 120–160 (target) |
| Quizzes per lesson | 0 | 5–8 auto-gradable |
| Labs per lesson | 0 (some) | 1–3 with rubric |
| Structured refs per lesson | 0 | 5–8 (≥ 3 with URL/clause) |
| Code examples/l lesson (runnable) | 0–2 (mixed) | ≥ 2 compile/lint verified |

## Acceptance Criteria per New Lesson (DoD)
- All 11 canonical sections present in order
- ≥ 1 diagram or equivalent visual table
- ≥ 6 glossary terms rendered in-page or via tooltips
- ≥ 8 Q&A (fixed format **Q1. …** / A: …), tagged difficulty in metadata
- ≥ 5 quiz items with explanations (MCQ/true-false/short), interactive rendering in drawer
- ≥ 1 lab with starter file, expected outcome, solution outline, weighted rubric
- ≥ 5 structured references (≥ 3 with stable URL or standard clause/edition)
- ≥ 2 complete examples with `examples/dv/` manifest entries, passing `slang --lint-only` + `verilator --lint-only` in CI, expected output captured
- Citations resolve; reviewer sign-off recorded (`reviewStatus: 'reviewed'`, `lastReviewed` date)
- Deep links + search work; E2E passes; production build passes

## Phasing Recommendation
- **Phase 2a** (immediate): DV-100 new lessons (2) + DV-200 new lessons (3) = 5 lessons. Validates the pipeline on foundational content.
- **Phase 2b** (next): DV-300 protocols (6 lessons) + DV-400 advanced (3 of 9) = 9 lessons. Adds protocol depth and signoff methodology.
- **Phase 2c** (final): Remaining DV-400 (6 lessons) + capstone + QB expansion to ~140 items.

## Implementation Notes
- Each new lesson follows the canonical skeleton (11 H2 sections, `###` subsections)
- `systemverilog` and `uvm` fence labels registered in `LessonMarkdown.tsx` (re-checked per CI)
- `examples/dv/` manifest + CI compile/lint workflow (promoted from Phase 1 `scripts/check-examples.ts`)
- Question Bank expands from 12 → 120–160 DV questions (40% MCQ, 25% descriptive, 20% coding/debugging, 15% scenario)
- All new lessons get `academic` metadata with prerequisites, outcomes, glossary, quiz, labs, examples, references, sources
- `LessonMarkdown` and `LessonDrawer` already support the new fields from Phase 1

## Files to Create/Modify
**Create** (new lesson `.ts` files under `src/lib/learning-content/dv/`):
- `systemverilog-processes-scheduling.ts`
- `randomization-advanced.ts`
- `tlm-analysis-communication.ts`
- `uvm-reporting-callbacks.ts`
- `sequence-arbitration-libraries.ts`
- `amba-apb-ahb-verification.ts`
- `amba-axi-verification.ts`
- `serial-protocol-verification.ts`
- `high-speed-protocols-overview.ts`
- `vip-architecture-reuse.ts`
- `riscv-core-verification.ts`
- `coverage-closure-methodology.ts`
- `static-verification-lint-cdc-rdc.ts`
- `gate-level-sdf-timing-sim.ts`
- `low-power-upf-verification.ts`
- `debug-triage-methodology.ts`
- `regression-ci-coverage-analytics.ts`
- `verification-metrics-economics.ts`
- `capstone-end-to-end-verification.ts`

**Modify** (composition + index):
- `src/lib/learning-content/design-verification.ts` — add `...pick(...)` for new lessons, re-order if needed
- `src/lib/learning-content/index.ts` — import new lessons, add to `TOPICS_BY_DOMAIN`, update `LEARNING_DOMAINS` count if needed
- `scripts/check-examples.ts` — promote into repo, add new example manifests
- `docs/dv-dataset-evaluation.md` — update metrics, add new lessons to target table

## Git & CI
- All changes committed to `master`; `npm run build` + `node scripts/e2e-test.js` must pass before push
- Promoted `scripts/check-examples.ts` runs on every PR; fails if any runnable example doesn't compile/lint or expected output mismatches
- Scoped `tsc --noEmit` CI for `src/lib/learning-content/` modules

---
**User choice**: Proceed with Phase 2 expansion (18 → 38 lessons).