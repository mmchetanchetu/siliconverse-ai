# Phase 1 — Enrich 18 DV lessons + metadata + Quiz + Linter CI

**Goal:** Enrich the existing 18 lessons to the canonical academic skeleton, add metadata/UI, expand DV Question Bank from 2→40-60 questions, promote content linter into the repo, add example manifest + CI compile workflow.

**Scope of work (Phase 1):**

### 1. Schema additions to `src/lib/learning-content/types.ts`
Add optional fields first (backward compatible); make them required for DV once populated:

```ts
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
  prerequisites: string[];       // slugs
  outcomes: string[];            // Bloom verbs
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

// LearningTopic gains: track?: string; academic?: TopicAcademicMeta; tags?: string[];
```

### 2. Lesson Markdown language registration
**File:** `src/components/learning-hub/LessonMarkdown.tsx`
- Add `systemverilog` and `uvm` to imports and `LANGUAGE_LABELS`
- Register them with `rehype-highlight` in `REHYPE_PLUGINS` (languages: `{bash, c, makefile, perl, python, tcl, verilog, systemverilog, uvm}`)
- Add `systemverilog` label: `'SystemVerilog'` (the existing `verilog` label maps to `"SystemVerilog / Verilog"`)
- Add `uvm` label: `'UVM'`
- Change the default from `text` to `systemverilog` where the existing `verilog` fence label should appear

### 3. UI enhancements — LessonDrawer + LessonMarkdown
**LessonDrawer.tsx additions:**
- After `## Key concepts` rendered section, add optional `## Learning outcomes` and `## Glossary` sections (rendered from metadata)
- Add `## Quiz` component (conditional, only renders when `academic.quiz` present)
- Add `## Labs` component (conditional, only renders when `academic.labs` present)
- Add prerequisite chips under the topic name (disabled until completed if we add prereq-aware progress)
- Show `reviewStatus` badge + `last reviewed` date in header

**LessonMarkdown.tsx additions:**
- Render structured references as clickable links in the body (after References section or inline)
- Render quiz interactive component with instant feedback + answer explanations
- Render lab cards with starter file download + expected outcome + rubric table
- Render code example metadata block (copy button, tool command block, expected output block)
- Glossary term tooltips when hovering/clicking glossary terms

### 4. Canonical lesson skeleton template
All 18 lessons follow this exact structure (11 H2 sections; `###` required for subsections):

```
## Overview
- Why this matters, where it fits in a project
- ASCII / Mermaid / SVG diagram when a flow/protocol exists

## Prerequisites & Learning Outcomes
- Chips: prerequisite slugs (deep links; disabled until completed)
- 4–6 measurable outcomes (Bloom verbs): explain, write, debug, verify, etc.

## Key Terms
- 6–12 glossary entries (also stored in `academic.glossary` metadata)
- Tooltips in the drawer or a collapsible "Key terms" section

## <Concept sections> (3–6 subsections)
- Each with at least one: table, diagram, or mini-example
- Every symbol defined
- Source citations at point of use (clause number or URL)

## Worked Examples (2–4 complete)
- Problem statement, full code, compile/run command, expected output/log
- Line-by-line explanation
- Common variations

## Common Pitfalls (5–8 real failure modes)
- Symptom → Root cause → Fix

## Lab (1–3 hands-on tasks)
- Deliverables, tool instructions, self-check, weighted rubric

## Interview Questions & Answers (8–12 items)
- Fixed format: **Q1. …** / A: … 
- Tagged difficulty in metadata
- 2+ coding/debugging questions

## Quiz (5–8 auto-gradable MCQ/true-false/short)
- Answers and explanations rendered interactively

## References & Further Reading (5–8 structured)
- ≥ 3 with stable URL or standard clause
- Consistent citation style

## Related Lessons (3+ deep links with reasons)
```

### 5. Example manifest + CI compile workflow
**New file:** `scripts/check-examples.ts` (promoted into repo)
- Scans `examples/dv/**` and generates a manifest
- Runs `slang --lint-only` + `verilator --lint-only` on each runnable example
- Captures expected output and compares to `expectedOutput` in manifest
- Fails PR if any runnable example doesn't pass; `text`-only examples explicitly labelled

**New folder:** `examples/dv/` — each lesson may have subfolder with its examples
- `systemverilog-basics/example1/` with `testbench.sv`, `tb_top.mk`, etc.
- Manifest generated by `scripts/check-examples.ts`
- CI runs: `npm run check-examples` (or `tsx scripts/check-examples.ts`)

### 6. DV Question Bank expansion
**Target:** 40–60 DV questions linked to lesson slugs
- 40% MCQ, 25% descriptive, 20% coding/debugging, 15% scenario
- Difficulty: 30% beginner, 45% intermediate, 25% advanced
- Each question linked to a lesson slug via `topicSlug` field
- Filterable by topic/difficulty on `/question-bank`
- "Practice this lesson" deep links from drawer

**Current state:** 2 DV questions (both MCQ) → Target: 40–60

### 7. Content linter (promoted into repo)
**New file:** `scripts/validate-content.ts` (same script that was in %TEMP%)
- Runs on every PR + build
- Checks:
  - All 11 canonical H2 sections present in order
  - Min H2/H3 counts per lesson (≥ 1 H2, H3 count per lesson tracked)
  - Only supported fence languages (verilog/systemverilog/uvm/text/bash/c/perl/python/makefile)
  - No stray backticks or `` ` `` in rendered bodies
  - Required metadata fields present
  - Reference sections have ≥ 3 structured entries (URL/clause/edition)
  - Code example manifest entries match actual files in `examples/dv/`
  - No `text`-only fences for core coding topics (optional flag allowed)

### 8. Acceptance criteria for "reviewed" lesson (DoD)
All 11 canonical sections present in order; ≥ 1 diagram or equivalent visual table; ≥ 6 glossary terms; ≥ 8 Q&A (structured as **Q1. …** / A: …); ≥ 5 quiz items with explanations; ≥ 1 lab with rubric; ≥ 5 structured references (≥ 3 with URL or standard clause); ≥ 2 complete examples with manifest entries and passing CI compile/lint; citations resolve; reviewer sign-off recorded; deep links + search work; E2E passes; production build passes.

**Phasing:** Start with 3 lessons (systemverilog-basics, uvm-scoreboard, verification-planning-signoff) to validate the pipeline, then expand to all 18.
