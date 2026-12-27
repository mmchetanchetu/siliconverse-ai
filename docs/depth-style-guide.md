# DV Lesson Depth Style Guide (ChipVerify-level)

This guide is the contract for every lesson in `src/lib/learning-content/dv/`. The goal is that a reader who only knows basic Verilog can learn each concept to interview/project depth from a single lesson — the same bar as a ChipVerify tutorial article, written as **original prose**.

## Golden rules

1. **Original writing only.** Never copy sentences from ChipVerify, the LRM, textbooks, or any website. Explain in your own words; short standard identifiers (signal names, method names, LRM terms) are fine.
2. **Accuracy over volume.** Do not invent signals, registers, methods, IEEE regions, classes, or options. If you are not sure a detail is real, leave it out or describe it qualitatively. Real examples of invented facts that slipped in earlier and must not reappear:
   - "PENCODE" (not an APB signal — APB has `PSEL`, `PENABLE`, `PWRITE`, `PADDR`, `PWDATA`, `PREADY`, `PRDATA`, `PSLVERR`, `PPROT`, `PSTRB`; `PSTRB`/`PPROT` are APB4).
   - "17 scheduling regions" (IEEE 1800 has the familiar region set: Preponed, Active, Inactive, NBA, Observed, Reactive, Re-Inactive, Postponed, with the pre-/post- sub-regions; do not invent region names).
   - Inventing UVM APIs that do not exist.
3. **Teach with structure.** Every lesson must walk the reader through: what it is → why it matters → how it works → worked code → traps → practice → summary.
4. **Keep both halves in view.** Where a construct has a design (synthesizable) side and a verification (testbench) side, show both and say which is which.

## Required body structure

The body is GitHub-flavoured Markdown inside a single TypeScript template literal. Use these level-2 headings, in roughly this order (you may add extra concept sections where useful):

```
## Overview                     (1–2 short paragraphs, hook + scope)
## What you'll learn             (6–10 bullets, each a concrete outcome)
## Getting the most out of this lesson   (how to study: e.g. ask "what hardware does this build?" for design constructs, "what can my testbench now do?" for verification constructs; how code examples are organised)
## <Concept sections>            (3–6 sections, one per major concept; H3 sub-sections allowed)
   ... explanations, comparison tables, code examples, "> **Quick check:** ..."
## Design vs verification        (only when relevant: which constructs synthesize vs testbench-only)
## Common beginner mistakes      (numbered mistakes, each: what people do → why it breaks → the fix)
## Practice exercises            (3–5 challenges; give hints; then a separate "Solutions" list or per-challenge solution)
## Summary                       (5–10 bullets that compress the whole lesson)
## Interview questions & answers (6–10 Q&As with crisp answers)
## References                    (IEEE clauses, authoritative books/docs; no invented URLs)
```

Notes:
- A `Quick check` callout is a one-line question with a short answer, e.g. `> **Quick check:** If two always blocks trigger on the same posedge and one reads a variable the other writes with `=`, what is printed? **Answer:** it depends on simulator process order — a race.`
- Practice exercises must include solutions (either inline "**Solution:**" under each exercise, or a `### Solutions` subsection). Hints are encouraged.
- Keep `## Common pitfalls` wording if you prefer, but include the word "Mistakes" or "Pitfalls" so the audit script recognises it. The audit script checks for regexes: `What you'll learn`, `Common ... (Mistake|Pitfall)`, `Practice (Exercise|Lab)`, `Summary`, and quiz either as `## Quiz` or `academic.quiz`.
- The final rendered lesson also displays interactive glossary, quiz, labs, code-example metadata and curated references from `academic` (see below) — so do not duplicate a full quiz inside the markdown if `academic.quiz` is present.

## Writing code examples in the template literal

The lesson body is a JS template literal, so:

- Inline code must be written with escaped backticks: `` \` `` — e.g. `` \`logic [7:0] data\` ``. In the file this is a single backslash followed by a backtick. Do **not** write two backslashes.
- Code blocks use `~~~` fences with a language tag: `~~~verilog`, `~~~systemverilog`, `~~~uvm`, `~~~text`, `~~~bash`. Never use triple backticks for fences.
- Never use `${` inside the body (it would be interpolated). If you ever need a literal dollar-brace, write `\${`.
- Keep fences balanced (audit via `node scripts/check-fences.js`).
- Prefer complete, compilable-looking snippets (declare signals used, include clocks/resets in testbench code). Mark intentionally wrong code as "buggy" before showing the fix.
- Use GFM tables for comparisons (blocking vs nonblocking, APB vs AHB vs AXI, solve-before, arbitration modes, etc.).
- Avoid raw HTML except simple `<br>` if needed.

## `academic` metadata (required for every lesson)

Each `LearningTopic` must include an `academic` object matching `TopicAcademicMeta` in `src/lib/learning-content/types.ts`:

```ts
academic: {
  prerequisites: ['slug-a', 'slug-b'],       // existing DV lesson slugs (see list below); [] if none
  outcomes: ['Explain ...', 'Write ...', 'Debug ...', 'Verify ...'], // >= 4, Bloom verbs
  glossary: [{ term: '...', definition: '...' }],   // >= 6 terms actually used in the lesson
  quiz: [{ id: '<slug>-q1', type: 'mcq' | 'true-false' | 'short', difficulty: 'beginner' | 'intermediate' | 'advanced', question: '...', options?: ['A','B','C','D'], answer: 0 /* mcq index */ | 'True' | 'canonical text', explanation: '...' }],  // >= 5 questions, mix 3 mcq + 1 true-false + 1 short; mcq options 4 and answer is the 0-based index; true-false answer is 'True' or 'False'
  labs: [{ id: '<slug>-lab1', title: '...', prompt: '...', starter?: '...', expectedOutcome: '...', solutionOutline: '...', rubric: [{ criterion: '...', weight: 50 }, { criterion: '...', weight: 50 }], tool?: 'Verilator' | 'Questa' | 'VCS' | 'Xcelium' | 'Any SV simulator' }],  // >= 2 labs, rubric weights sum to 100
  examples: [{ id: '<slug>-ex1', title: '...', language: 'systemverilog' | 'uvm' | 'text' | 'bash' | 'python', notes?: '...', runWith?: '...', expectedOutput?: '...' }],  // >= 1
  references: [{ title: '...', authors?: ['...'], publisher?: '...', year?: 2017, edition?: '...', clause?: 'IEEE 1800-2017 §...', kind: 'standard' | 'book' | 'course' | 'article' | 'tool-docs' | 'repo', url?: 'https://...' }],  // >= 2, real sources only; omit url if unsure
  sources: [{ url: 'https://...', licence: '...', accessed: '2026-12-26', usage: 'paraphrase' | 'link' | 'short-quote' }],  // >= 1; use the official standard page or docs page; usage 'paraphrase'
  version: '1.0',
  reviewStatus: 'in-review',
  lastReviewed: '2026-12-26',
  reviewers: ['SiliconVerse DV Curriculum'],
  tags: ['...'],
}
```

Existing DV lesson slugs you can list in `prerequisites`:

- `systemverilog-basics`
- `oop-concepts`
- `interfaces-clocking-blocks`
- `systemverilog-processes-scheduling`
- `randomization-advanced`
- `sequence-arbitration-libraries`
- `tlm-analysis-communication`
- `uvm-reporting-callbacks`
- `constraints`
- `assertions-sva`
- `coverage`
- `uvm-phases`
- `uvm-sequencer`
- `uvm-driver`
- `uvm-monitor`
- `uvm-scoreboard`
- `factory-configuration`
- `uvm-agents-environment`
- `verification-planning-signoff`
- `sequences-virtual-sequences`
- `register-models-ral`
- `formal-verification`
- `emulation`
- `amba-apb-ahb-verification`
- `amba-axi-verification`
- `riscv-core-verification`

## Exemplar

`src/lib/learning-content/dv/systemverilog-processes-scheduling.ts` shows the target depth for the markdown body (sections, tables, worked examples, quick-check-free but fine, practice labs, interview Q&A, summary, references). Follow its template-literal escaping style exactly.

## Verification you must run (from the repo root)

```
node scripts/check-syntax.js                 # must print TOTAL DIAGNOSTICS: 0
node scripts/check-fences.js                 # every file must show balanced fences and escapedFence: 0
node scripts/audit-depth.js <filename-part>  # your lesson(s) must show "gaps: none" and academic counts
```

Do **not** run the Next.js build, git commands, or the E2E suite from a content sub-task. Do not edit any file other than the lesson file(s) assigned to you (plus nothing else). If `check-syntax.js` reports other pre-existing files' errors not caused by you, report it; do not fix other files.
