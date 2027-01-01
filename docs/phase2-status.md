# Phase 2 Status — DV Curriculum Expansion & Depth Upgrade

Last updated: 2027-01-01

## Current state

| Item | Status |
|---|---|
| DV curriculum topics | **33**: the original 18 plus 15 Phase 2 additions (new lessons and advanced rewrites) across DV-100 → DV-300 |
| Learning Hub total lessons | **99** across 17 domains |
| New Phase 2 lessons | `systemverilog-processes-scheduling`, `randomization-advanced`, `sequence-arbitration-libraries`, `tlm-analysis-communication`, `uvm-reporting-callbacks`, `amba-apb-ahb-verification`, `amba-axi-verification`, `riscv-core-verification`, `constraints-advanced`, `power-assertion-verification`, `serial-protocol-verification`, `vip-architecture`, `coverage-closure-methodology`, `static-verification-lint-cdc-rdc`, `gate-level-sdf-timing-sim` |
| `systemverilog-processes-scheduling` | Rewritten from scratch with accurate IEEE 1800 scheduling semantics (Preponed / Active / Inactive / NBA / Observed / Reactive / Postponed, delta cycles, race-free guidelines, `fork...join` variants, 3 labs, 8 interview Q&As). The earlier draft's invented "17 regions" content was discarded. |
| `formal-verification` | Rewritten with engines, harness, convergence and mutation content (18,315 words, 55 min, quiz=5 labs=2 glossary=15 refs=5) |
| `emulation` | Rewritten with build flow, co-emulation, debug and software bring-up (18,935 words, 55 min, quiz=5 labs=2 glossary=15 refs=5 prereqs=3) |
| `verification-planning-signoff` | Rewritten with full depth-style-guide compliance: overview, what you'll learn, getting the most out, concept sections with code/tables/quick checks, common beginner mistakes, practice exercises with hints/solutions, summary, interview Q&A, references, and complete academic metadata (quiz=5 labs=2 glossary=22 refs=6 examples=1 prereqs=4 status=in-review) |
| `constraints-advanced` | Written from scratch against IEEE 1800 constraint semantics: soft-constraint priorities and `disable soft`, `solve ... before`, `dist` with `:=`/`:/`, `unique`, `foreach`, array reductions, global constraints over `rand` object handles, constraint inheritance (`extern`, `pure`, `static`), functions in constraints and four-state guards, inline constraints with `local::`, `randomize(args)`/`randomize(null)`/`std::randomize()`, `rand_mode()`/`constraint_mode()`, debugging method, 5 exercises, 12 interview Q&As (11,288 words, 75 min, quiz=5 labs=2 glossary=22 refs=3 examples=1 prereqs=3 status=in-review) |
| `power-assertion-verification` | Written from scratch around IEEE 1801 UPF intent and IEEE 1800 SVA/coverage: power-aware simulation semantics, always-on-clock isolation/sequencing/reset/retention assertions, bound checkers and procedural retention checker, low-power test plan, formal proof harness with abstract supply model, assumptions, bounded response, liveness and vacuity covers, power-state covergroups with transition/cross/illegal bins, multi-mode closure and debugging triage (17,000 words, 70 min, quiz=5 labs=2 glossary=24 refs=5 examples=1 prereqs=4 status=in-review) |
| `serial-protocol-verification` | Written from scratch around UART, SPI, I2C and I3C: frame/timing rules, wire-level monitors, mode-aware SPI sampling, open-drain wired-AND bus modeling, ACK/NACK, clock stretching, arbitration, scoreboards, error injection, test plan and coverage closure, I3C interoperability overview, debug triage and 5 exercises with solutions (19,347 words, 75 min, quiz=5 labs=2 glossary=25 refs=5 examples=2 prereqs=4 status=in-review) |
| `vip-architecture` | Written from scratch around reusable VIP design: reference layering (interface, configuration, transaction, driver, monitor, checker, coverage, wrapper, self-tests), open-drain `tri1` I2C interface with drive-low controls, active/passive/monitor-only modes, per-instance configuration and factory overrides, observation-side coverage, layered packet-protocol mapping, scoreboard/RAL integration, qualification with mutation testing and release gates, debug/observability and 5 exercises with solutions (18,149 words, 90 min, quiz=5 labs=2 glossary=25 refs=6 examples=2 prereqs=4 status=in-review) |
| `coverage-closure-methodology` | Written from scratch around coverage closure as an evidence loop: coverage taxonomy and traceability, plan-derived covergroups with named bins/crosses and ignore bins, monitor-sampled coverage and sampling timing, covergroup options and per-instance policy, hole triage classification, code coverage dimensions and audit, SVA cover properties and vacuity, evidence-backed waivers with expiry, constraint tuning/directed tests and probability-based regression sizing, merge hygiene, closure reviews, exit criteria and sign-off package, plus 5 exercises with solutions and 13 interview Q&As (21,124 words, 75 min, quiz=5 labs=2 glossary=30 refs=7 examples=2 prereqs=4 status=in-review) |
| `static-verification-lint-cdc-rdc` | Written from scratch around lint, CDC and RDC: static check taxonomy and shift-left flow, SDC clock/reset modeling, lint rule families with buggy/fixed RTL examples, width/signedness/latch/case/sequential/loop/X hazards, lint severity and waiver policy, metastability and MTBF, two-flop/level/pulse/toggle synchronizers, multi-bit Gray/handshake/async FIFO crossings, CDC crossing inventory and reconvergence checks, reset synchronizers and reset-domain sequencing, X optimism vs gate-level X pessimism and initialization checks, DFT/scan/low-power interactions, worked integration case study, triage/waiver discipline and sign-off package, plus 5 exercises with solutions and 12 interview Q&As (30,058 words, 90 min, quiz=5 labs=2 glossary=30 refs=7 examples=2 prereqs=4 status=in-review) |
| Build | `npm run build` exits 0 (compiled successfully) |
| Static content checks | `node scripts/check-syntax.js` → 0 diagnostics; `node scripts/check-fences.js` → all fences balanced; `npx tsc --noEmit` on DV lesson files exits 0 |
| Production E2E | 103-step suite updated to expect **32 topics / 98 lessons** and the full-page lesson view; passed 103/0/103 in production on 2027-01-01 (previous 31 topics / 97 lessons run also passed 103/0 on 2027-01-01) |
| Question Bank UI | 12 DV questions (q1–q12) on `/question-bank` |
| Question pool (not wired) | 67 JSON-array data files under `src/lib/question-bank-questions/design-verification/` (191 items) — **not imported anywhere and not audited**; contains factual errors (e.g. a non-existent "PENCODE" APB field) and must be rewritten/validated before being surfaced in the UI |
| Academic metadata | **All 33 DV topics (25 lesson modules) have `TopicAcademicMeta`**: prerequisites, outcomes≥4, glossary≥9, quiz≥5 (3 MCQ + 1 true-false + 1 short), labs≥2 with rubric weights summing 100, examples≥1, references≥2, sources≥1, version, reviewStatus, lastReviewed, reviewers, tags. `node scripts/audit-depth.js` reports `TOTAL GAPS: 0`. |

## Phase 1 schema + UI (done)

- `src/lib/learning-content/types.ts`: `LearningTopic` gained optional `academic?: TopicAcademicMeta`, `track?`, `tags?`; new `LessonReference`, `QuizQuestion`, `LabExercise`, `CodeExampleMeta`, `GlossaryTerm`.
- `LessonMarkdown.tsx` renders interactive quiz, lab cards with rubric, glossary terms, code-example metadata blocks.
- `LessonDrawer.tsx` shows prerequisite chips, review-status badge (draft / in-review / reviewed) and passes `academic` through. Lessons open in a full-page view covering the whole viewport (header, scrollable reading column, footer), replacing the earlier right-side partial-width drawer; the `lesson-drawer` test id and Escape/Prev/Next/Close behaviour are retained for E2E.
- All DV lessons now populate `academic` metadata, so the interactive quiz / lab / glossary UI is exercised by real content.

## Depth upgrade (done for all DV topics)

Target structure for every DV lesson (ChipVerify-style depth, original prose):

1. Overview + **What you'll learn**
2. **Getting the most out of this lesson** (how to read code examples: what hardware it builds / what the testbench can do)
3. Concept sections with worked code examples (~~~verilog fences), tables, and **Quick check** callouts
4. Design vs verification comparison where relevant
5. **Common beginner mistakes** (numbered, with why + fix)
6. **Practice exercises** (challenges + hints + solutions)
7. **Summary**
8. Interview questions & answers, references

Status:
- All 32 DV topics pass `scripts/audit-depth.js` with `gaps: none`, including the required sections, minimum word depth and full `academic` metadata.
- Lessons rewritten from scratch or substantially hardened in this pass: `systemverilog-processes-scheduling`, `formal-verification`, `emulation`, `verification-planning-signoff`, `constraints-advanced`, `power-assertion-verification`, `serial-protocol-verification`, `vip-architecture`, `coverage-closure-methodology`, `static-verification-lint-cdc-rdc`.

## Remaining backlog (not started)

- Additional DV-300/DV-400 lessons to reach 38 (6 more needed; candidates: high-speed protocols, gate-level SDF, low-power UPF, debug triage, regression analytics, verification metrics/economics, Python automation, capstone).
- Question bank: rewrite/validate pool, wire into UI, grow toward the 1,000-question goal.
