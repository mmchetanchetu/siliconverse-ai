# Phase 2 Status — DV Curriculum Expansion & Depth Upgrade

Last updated: 2026-12-26

## Current state

| Item | Status |
|---|---|
| DV curriculum topics | **26** (was 18): 10 original lessons + 8 new Phase 2 lessons across DV-100 → DV-300 |
| Learning Hub total lessons | **92** across 17 domains |
| New Phase 2 lessons | `systemverilog-processes-scheduling`, `randomization-advanced`, `sequence-arbitration-libraries`, `tlm-analysis-communication`, `uvm-reporting-callbacks`, `amba-apb-ahb-verification`, `amba-axi-verification`, `riscv-core-verification` |
| `systemverilog-processes-scheduling` | Rewritten from scratch with accurate IEEE 1800 scheduling semantics (Preponed / Active / Inactive / NBA / Observed / Reactive / Postponed, delta cycles, race-free guidelines, `fork...join` variants, 3 labs, 8 interview Q&As). The earlier draft's invented "17 regions" content was discarded. |
| Build | `npm run build` exits 0 (compiled successfully) |
| Static content checks | `node scripts/check-syntax.js` → 0 diagnostics; `node scripts/check-fences.js` → all fences balanced |
| Production E2E | 103-step suite updated to expect **26 topics / 92 lessons**; verified after deploy |
| Question Bank UI | 12 DV questions (q1–q12) on `/question-bank` |
| Question pool (not wired) | 67 JSON-array data files under `src/lib/question-bank-questions/design-verification/` (191 items) — **not imported anywhere and not audited**; contains factual errors (e.g. a non-existent "PENCODE" APB field) and must be rewritten/validated before being surfaced in the UI |

## Phase 1 schema + UI (done)

- `src/lib/learning-content/types.ts`: `LearningTopic` gained optional `academic?: TopicAcademicMeta`, `track?`, `tags?`; new `LessonReference`, `QuizQuestion`, `LabExercise`, `CodeExampleMeta`, `GlossaryTerm`.
- `LessonMarkdown.tsx` renders interactive quiz, lab cards with rubric, glossary terms, code-example metadata blocks.
- `LessonDrawer.tsx` shows prerequisite chips, review-status badge (draft / in-review / reviewed) and passes `academic` through.
- **Note:** no lesson file currently populates `academic` metadata, so the interactive quiz / lab / glossary UI is not yet exercised by real content.

## Depth upgrade (in progress)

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
- `systemverilog-processes-scheduling`: rewritten in this style.
- All other DV lessons: content is substantial (1,000–4,800 words) with Overview / Learning objectives / concept sections / Common pitfalls / Interview Q&A / Practice tasks / References, but still lacks the ChipVerify sections (What you'll learn, Quick checks, Common beginner mistakes, Practice exercises with solutions, Summary, Quiz) and `academic` metadata.

## Remaining backlog (not started)

- 12 more DV-300/DV-400 lessons to reach 38 (serial protocols, high-speed protocols, VIP architecture, coverage closure, static verification/lint/CDC/RDC, gate-level SDF, low-power UPF, debug triage, regression analytics, verification metrics/economics, Python automation, capstone).
- Question bank: rewrite/validate pool, wire into UI, grow toward the 1,000-question goal.
- Add `academic` metadata (quiz, labs, glossary) to DV lessons.
