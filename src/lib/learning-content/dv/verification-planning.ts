import type { LearningTopic } from '../types';

export const dvPlanningTopics: LearningTopic[] = [
  {
    slug: 'verification-planning-signoff',
    name: 'Verification Planning & Signoff',
    difficulty: 'intermediate',
    estimatedMinutes: 32,
    summary: 'Turn a specification into a risk-based verification plan: extract testable features, map tests and coverage goals, track regression and bug metrics, run coverage closure with justified exclusions, and assemble the evidence needed for tape-out signoff.',
    keyConcepts: [
      'verification plan & feature extraction',
      'test intents, coverage items and mapping',
      'traceability: spec ↔ plan ↔ tests ↔ results',
      'code, functional and assertion coverage',
      'exclusions & waivers with justification',
      'risk-based prioritisation',
      'regression, bug triage & metrics',
      'signoff criteria & verification report',
    ],
    body: `## Overview

A verification plan is the **contract** that answers two questions before and after verification: *what must be verified?* and *how will we know it is done?* Without one, teams drift into random test writing, coverage holes are discovered late, and signoff becomes a debate of opinions instead of evidence.

The plan is built directly from the **specification**, refined into measurable items, linked to tests and coverage, and tracked continuously through the project:

~~~text
  Specification / requirements
        │  feature extraction (what can be configured, what must happen, what is forbidden)
        ▼
  Verification Plan  ──►  test intents & coverage items
        │                       │
        │                tests / sequences / assertions / checkers / formal properties
        │                       │
        │                       ▼
        │                regression runs ──► results, coverage, bug tracking
        │                       │
        └──── traceability ◀────┘
                  │
                  ▼
       Coverage closure + triage + signoff review ──► verification report
~~~

Verification planning is not a one-time document written before simulation starts. A live plan is updated as the design evolves, as new features are discovered, and as coverage closure reveals what has not yet been tested. Most verification managers track plan completeness, coverage closure, bug closure and regression health in the same dashboard.

## Learning objectives

- Extract testable features from a specification and structure them into a verification plan.
- Write measurable **test intents** and **coverage items** for each feature, and link them to tests and assertions.
- Explain the coverage metrics (code, functional, assertion, toggle, FSM) and what each one does and does not prove.
- Run a risk-based verification approach: prioritise high-risk features, corners and interfaces first.
- Manage regressions and triage failures efficiently; interpret bug curves and closure metrics.
- Apply a disciplined coverage-closure flow including justified exclusions and waivers.
- List concrete signoff criteria and assemble the verification report for tape-out readiness review.

## From specification to features

### Feature extraction

Read the specification with three questions in mind for every paragraph, table and diagram:

1. **What can be configured or programmed?** (registers, modes, parameters, thresholds, addresses, widths)
2. **What must happen?** (functional behaviour, protocols, ordering, latency bounds, error responses, interrupts)
3. **What is forbidden or must never happen?** (one-hot guarantees, no overflow, no deadlock, no access by unprivileged masters, no X propagation)

Each answer becomes one or more **features** with an identifier. Good features are:

- **Atomic and testable** — small enough that a test intent and coverage model can be written for it.
- **Traceable to the spec** — cite the section/table/figure/requirement ID.
- **Prioritised** — risk-ranked (severity × likelihood × complexity × novelty).

Example feature list for a simple DMA engine:

| ID | Feature | Spec ref | Risk | Verification approach |
|---|---|---|---|---|
| F-DMA-001 | Single transfer: 1–N bytes from source to destination | §3.2 | High | Directed + constrained random, scoreboard |
| F-DMA-002 | Burst transfer with configurable length 1–256 | §3.3 | High | Constrained random, scoreboard, coverage |
| F-DMA-003 | Source/destination address alignment rules | §3.4 | Medium | Directed corner tests + assertions |
| F-DMA-004 | Transfer complete interrupt and status flags | §3.5 | High | Directed + interrupt assertions |
| F-DMA-005 | Error handling: bus error response aborts transfer | §3.6 | High | Error injection, scoreboard, assertions |
| F-DMA-006 | Linked-list (scatter-gather) mode | §3.7 | Medium | Directed + random linked lists |
| F-DMA-007 | Register programming/reset values | §4 | Medium | RAL built-in register sequences |
| F-DMA-008 | Arbitration: priority/handshake with bus | §3.8 | Medium | Assertions + formal (arbiter proof) |
| F-DMA-009 | Disable/abort mid-transfer | §3.9 | Low | Directed + assertions |

### Risk-based prioritisation

Verification effort is finite. Rank features to focus on what can hurt the project most:

- **High risk**: high severity if wrong, complex or new logic, many corner cases, frequent changes, cross-clock-domain or cross-interface behaviour, interactions with security or safety. These get early tests, constrained-random coverage and often formal proofs.
- **Medium risk**: standard datapath/config features, well-understood protocol blocks. Covered by constrained random + scoreboards + coverage closure.
- **Low risk**: simple status/W1C registers, trivial passes, replicated features where one instance is representative. Covered by register sequences or smoke tests.

Review the feature list with the **architect, designer, verification lead and (for system features) firmware/software** early — missing features are the most expensive defects in verification. A design review that adds 10 missing features before simulation starts is far cheaper than discovering them in silicon.

## Building the verification plan

A verification plan is a matrix or database with these columns/fields:

| Field | Purpose | Example |
|---|---|---|
| **Feature ID / name** | Stable identifier | F-DMA-002 Burst transfer |
| **Spec reference** | Where the requirement lives | §3.3 Table 4 |
| **Description** | What must be verified | Burst lengths 1–256 on aligned addresses |
| **Test intent** | The scenario/intent that tests it (often multiple per feature) | Random bursts of every length; max length; back-to-back |
| **Tests** | Concrete tests/sequences implementing the intent | dma_burst_rand_test, dma_max_burst_test |
| **Coverage items** | Functional coverpoints/crosses; code-coverage regions; assertions/formal properties | burst_len bins, cross(burst_len, align); assertions on AXI burst |
| **Priority / risk** | High/Medium/Low | High |
| **Owner / status** | Who owns it and current state | Verified / In progress / Open |
| **Results / evidence** | Test pass, coverage %, bug IDs, formal proof status | Regression pass, 100% coverpoint, bugs #214 #259 closed |

### Test intents and coverage items

- A **test intent** describes *what* is being tested in behavioural terms (\"configure burst length 256 and back-to-back requests\", \"inject a bus error on the last beat of a burst\"). One intent may be implemented by several tests; one test may satisfy several intents. Keep the link explicit so coverage-closure tools and reviewers can trace results back to features.
- A **coverage item** is the measurable evidence for the intent. For each feature, ask: *what coverpoints/crosses prove I have exercised the interesting configurations, data and sequences?* Also map code-coverage regions (RTL block/expression/FSM/toggle) and assertions/formal properties to the feature where relevant.
- Aim for **duality**: a feature is covered when (a) its tests pass or formal proof succeeds, (b) its functional coverage items are hit with meaningful checks enabled (scoreboards/assertions), and (c) any remaining uncovered code is explained by a justified exclusion.

### Coverage matrix example

| Feature | Coverpoints / crosses | Assertions / formal | Tests |
|---|---|---|---|
| F-DMA-002 Burst length | \`cp_len\`: 1, 2, 3–15, 16–255, 256; \`cross(cp_len, cp_align)\`; back-to-back transitions | \`burst_len_stable\`, \`axi_len_matches_cfg\` | dma_burst_rand_test, dma_max_burst_test |
| F-DMA-004 Interrupt | \`cp_irq_type\` (done, error, abort); \`cp_irq_masked\`; \`cross\` | \`irq_only_when_enabled\`, \`irq_w1c_clears\` | dma_irq_test, random with interrupt stress |
| F-DMA-005 Error handling | \`cp_err_resp\` (SLVERR, DECERR); \`cp_err_beat\` (first, middle, last) | \`abort_on_error\`, \`state_returns_idle_after_err\` | dma_err_inject_test |
| F-DMA-008 Arbitration | \`cp_arb_busy\`; \`cp_grant_owner\` | formal: one-hot grant, no starvation (bounded), work-conserving | formal + dma_arb_rand_test |

## Coverage metrics and what they mean

| Metric | What it measures | Strengths | Limits / cautions |
|---|---|---|---|
| **Code coverage — block/line** | Which RTL statements executed | Finds dead or untested code quickly | High code coverage does **not** mean functionality is tested (you can execute a line with wrong data/order) |
| **Code coverage — branch** | Both outcomes of if/case/branch taken | Catches missing else paths | Same: no functional checking guarantee |
| **Code coverage — condition/expression** | Sub-expressions of complex conditions evaluated true/false | Exposes unexercised condition terms (MC/DC-like) | Combinatorial explosion; use with focused tests |
| **Code coverage — FSM state/transition** | States visited and transitions taken | Reveals unreachable or untested states/transitions | Transitions need illegal-transition checks; not every arc must be legal |
| **Code coverage — toggle** | Nets/registers toggled 0→1 and 1→0 | Catches stuck/unexercised bits (address/data wide buses) | Low-value toggles (redundant bits, status) need exclusions |
| **Functional coverage** | User-defined covergroups: values, cross products, transitions, sequences | Verification intent made measurable — the **primary** evidence of feature coverage | Only covers what the covergroup models; poorly written covergroups miss bugs and can be gamed |
| **Assertion coverage** | Assertions attempted/failed; vacuity; cover properties hit | Shows protocol/temporal checks are active and exercised | Unattempted assertions mean untested protocol scenarios |
| **Formal coverage / results** | Proven properties, bounded depth, cover reachability | Exhaustive for stated properties | Limited by assumptions, abstractions and property quality |
| **Bug / defect metrics** | Bugs found vs closed, bug rate over time, bugs by severity/area | Project health; shows whether bug discovery is saturating | Bugs not yet found are invisible |

Key truths for interviews and reviews:

- **Code coverage is necessary but not sufficient.** Use it to find untested RTL (especially error paths and state machine arcs), then close it with functional tests that actually check behaviour.
- **Functional coverage is the primary verification metric** because it captures the verification intent from the spec. Code coverage complements it by checking implementation-level holes.
- **Coverage without checking is worthless.** A test can hit every coverpoint while the scoreboard is disabled or the DUT output is ignored. Coverage MUST be collected in regressions with checking enabled (scoreboards, assertions, reference model comparisons).

## Coverage closure process

~~~text
  regression (all tests, checking enabled)
        │  merge coverage across tests/seeds
        ▼
  coverage report ──► holes
        │              ├─ untested feature/corner ──► add tests / constrained-random / assertions
        │              ├─ unreachable RTL (dead code, defensive logic) ──► exclusion with justification (review + proof/formal)
        │              ├─ illegal/ignored case (spec-defined) ──► exclusion + waiver
        │              └─ coverage model bug (missing bin/ignore) ──► fix covergroup and re-run
        ▼
  coverage meets goals (or waived) + signoff criteria met ──► signoff review
~~~

### Exclusions and waivers

Not every bit of RTL or every coverpoint bin must be hit — but every hole must be **explained**. A rigorous exclusion includes:

- **What** is excluded (exact coverpoint/bin, line/branch/toggle/FSM arc; ideally with exclusion file checked in).
- **Why** it is unreachable or irrelevant (spec reference; formal proof of unreachability; architectural reason e.g., \"tied off in this configuration\", \"not supported by spec\", \"redundant bit of wide address bus\", \"test-only debug logic not enabled\").
- **Who** reviewed/approved it (verification lead, designer, sometimes architect).
- **When** and **where** (exclusion file version, commit, tool report).

Types of justified exclusions:

- **Structurally unreachable** — e.g., FSM default branch for illegal states that are provably unreachable (ideal proof: formal unreachability or X-prop check).
- **Configuration-tied** — bits tied off in this product variant.
- **Defensive/error logic** that cannot be triggered by legal input (but consider whether illegal inputs should be tested anyway — robustness).
- **Redundant coverage** — a bin already covered by a broader bin or a different metric.
- **Unused interface signals** in this integration.

Bad exclusions to reject in review: \"hard to hit\", \"not enough time\", \"random never reaches it\" (instead constrain stimulus or write directed tests), or blanket exclusions without line-level justification.

## Regression management and bug triage

### Regression strategy

- **Smoke/sanity regression** — fast (< minutes), run on every RTL change. Must cover basic bring-up, key datapaths, reset and register sanity. Broken smoke stops everything else.
- **Nightly/weekly full regression** — all tests × seeds, all configurations, long constrained-random runs, plus formal runs. Track pass rate and compare against the previous baseline.
- **Signoff regression** — complete test list × multiple seeds (enough to satisfy random-stability confidence), all configurations, with code + functional coverage merged and assertions enabled.
- **Seed sweep** — the same test with different seeds; a test is only as strong as its seed diversity. Track unique coverage and bug discovery per seed count to know when seeds saturate.
- **Configurations** — parameter sweeps (widths, depths, priorities), active/passive agents, with/without coverage, gate-level vs RTL. Signoff must state which configurations are in scope.

### Triage workflow

~~~text
  regression failure
       │
       ├─ reproduce locally (same seed/test/config) ──► deterministic vs flaky?
       │
       ├─ known bug / already triaged? ──► link to existing bug/waiver
       │
       ├─ testbench issue (sequence bug, scoreboard bug, missing config)? ──► fix TB, re-run
       │
       ├─ DUT bug? ──► file bug (severity, feature, reproducible command, waveform, seed)
       │                ──► designer fixes ──► test re-run ──► bug closed
       │
       └─ infrastructure (license, compile, emulator timeout)? ──► fix infra
~~~

A failing test is never \"just a testbench issue\" until proven. Track:

- **Bug count by severity and status** (open, fixed awaiting retest, closed, deferred/waived).
- **Bug discovery rate over time** — a healthy project shows the curve flattening after a sustained plateau; a rising curve just before tape-out signals unverified area (or new features/changes).
- **Bug escape ratio / reopened bugs** — reopened bugs indicate incomplete fixes or weak tests; add regression tests for every fixed bug (\"bug regression test\").
- **Regression pass rate & runtime** — a drop in pass rate after a change triggers triage; runtime growth needs test parallelisation/trimming.

### Every bug gets a test

When a bug is fixed, add a test (or constraint/assertion/covergroup) that would have caught it and would catch a regression. Close the bug only after the test passes on the fix and fails (or is clearly relevant) on the buggy version/trace. This builds a regression suite that protects against repeat escapes.

## Signoff criteria

Signoff (tape-out readiness / verification closure review) is a gate with explicit, agreed-upon criteria. Common criteria (adapt per project and risk level):

### Verification plan closure

- 100% of high-priority features verified; remaining medium/low features either verified or explicitly waived with documented rationale.
- Every feature has tests, coverage items and evidence links in the verification plan tool.
- Requirement traceability complete: every requirement mapped to verification items; unimplemented requirements flagged.

### Coverage criteria

- **Functional coverage**: 100% of defined coverpoints/crosses hit (or documented exclusions approved by verification lead + architect). Code coverage target per project (e.g., 95–100% block/expression/branch, 90%+ toggle after justified exclusions, FSM state/transition closure) with every remaining hole justified.
- **Assertion coverage**: all assertions active and attempted, no vacuous/unattempted checks on critical interfaces; cover properties reached; assertion pass rate 100% with zero unexplained failures.
- **Coverage merged across the signoff regression** (all tests, all seeds, all in-scope configurations), and coverage collection verified (e.g., tool sanity checks, non-zero coverage on known tests).

### Test and regression criteria

- Signoff regression 100% passing (or all failures triaged with waivers).
- Test list reviewed for completeness and seed stability; multiple seeds run; no open high-severity bugs.
- Bug closure: all critical/high bugs closed; medium bugs closed or formally deferred/waived with owner and justification; reopened bug rate low/zero.
- Gate-level simulation (GLS) passed on key tests (reset, boot, basic traffic) if in scope, including any timing/SDF simulation where applicable.
- Formal signoff: all properties proven or bounded with documented depth; all assumptions reviewed; cover reachability checked.
- Emulation/prototype validation results (if in scope): software boot, key stress tests passed.

### Specialized verification items (as applicable)

- Register verification (RAL built-in sequences: reset, bit-bash, access; register spec vs RTL match).
- Low-power/power-aware simulation results (power domains, retention, isolation cells) where applicable.
- Clock-domain crossing (CDC/RDC) and lint/static checks signed off.
- Security/access-control proofs and X-propagation checks.
- Configuration/parameter coverage: all supported product configurations built and smoke-tested or waived with release-note justification.
- Known errata list and datasheet/limitation alignment (what is documented as unsupported or workaround).

### The verification report

The final report packages the evidence so reviewers can audit without rerunning everything:

1. **Scope and configurations** — features verified, configurations run, what is out of scope / waived.
2. **Verification plan status** — feature table with status, tests, coverage and evidence links.
3. **Coverage summary** — merged functional, code, assertion coverage; exclusions with justification; trend over time.
4. **Regression summary** — test counts, seeds, pass rates, runtime, configurations.
5. **Bug summary** — counts by severity/status, bug curve, open/deferred bugs with impact and mitigation, notable bugs found (especially formal/emulation findings).
6. **Formal/emulation/GLS results** — properties proven/bounded, assumption summary, key results.
7. **Known limitations and waivers** — explicitly acknowledged gaps, workarounds, errata candidates.
8. **Signoff checklist and approvals** — verification lead, design lead, architect, project manager sign-offs.

## Worked example: signoff review for the DMA block

Example status snapshot at signoff review:

- **Plan**: 9 features; 9/9 complete; all high-risk features verified (F-DMA-001/002/004/005), formal proof for F-DMA-008 arbiter (unbounded) with covers reached.
- **Functional coverage**: 100% of coverpoints/crosses hit after merging 14 tests × 5 seeds. Two bins excluded with proof: \`burst_len == 0\` is illegal per spec §3.3 (directed test confirms DUT flags configuration error), and \`addr[1:0] != 0\` excluded for alignment mode when \`MODE.BYTE=0\` (fixed at 4-byte alignment).
- **Code coverage**: block 100%, branch 98.7% (two exclusions: default branch of one-hot FSM state proven unreachable by formal; reserved register lock bit tied to 1 in this variant), toggle 94% after exclusions (upper unused address bits tied off), FSM states 100%, transitions 100% (including illegal-state error path tested).
- **Assertions**: 47 assertions, all attempted, zero vacuous; covers for all antecedent scenarios reached; 2 formal covers unreachable and justified.
- **Regressions**: nightly regression 100% pass over 5 nights; signoff regression 14 tests × 10 seeds passed; GLS smoke passed on 3 key tests.
- **Bugs**: 38 total, 38 closed, 0 open/waived critical/high; 2 low deferred as errata candidates (documented). Regression tests added for each bug.
- **Report and approvals**: report assembled in vManager/plan tool; reviewed and signed by verification lead, design lead and architect.

## Common pitfalls

- **No plan or a stale plan** — tests written without traceability leave features unverified and coverage holes unexplained. Keep the plan live and reviewed; treat missing feature IDs as a bug.
- **Writing the plan as a one-time document for a checklist** — if it is not linked to tests, coverage and results, it is decoration.
- **Chasing code coverage without functional checks** — 100% code coverage with disabled scoreboards proves nothing. Always check coverage runs are with checking enabled.
- **Coverage collected on smoke tests only or a single seed** — merge across the full regression and multiple seeds; track coverage growth per seed to know when more seeds stop helping.
- **Rubber-stamp exclusions** — blanket waivers (\"hard to hit\") hide real holes. Require line/bin-level justification, proof/formal unreachability where possible, and a reviewer's name.
- **Testing only what is easy** — random tests tend to cover common cases; explicitly cover corners (max lengths, back-to-back, error responses, reset mid-transaction, all priorities, both alignments) in the plan.
- **Forgetting error/injection paths and reset/abort scenarios** — these are high-risk features and often least covered by random stimulus.
- **No seed reproducibility** — record seed, test name, configuration and command line for every regression failure; without reproducibility triage stalls.
- **Ignoring formal/emulation findings in the plan** — link proofs, bounded results and emulation/software-boot evidence back to features; signoff reviewers want the whole picture.
- **Late gate-level/CDC/low-power checks** — schedule them in the plan early; failures there can force RTL changes and restart closure.
- **Tape-out driven by the calendar, not criteria** — if criteria are not met, document a formal risk waiver with impact analysis and mitigation rather than silently lowering thresholds.
- **One-person signoff** — require independent review: verification lead, designer, architect. Fresh eyes catch wrong assumptions and over-optimistic closure claims.

## Interview questions & answers

**Q1. What is a verification plan and why is it important?** 
A: A living document derived from the specification that lists the features to verify, test intents, tests, coverage items, priority/risk and status, with traceability to spec sections and results. It ensures verification is complete and measurable, guides regression and coverage closure, and provides evidence for signoff.

**Q2. How do you extract verification features from a specification?** 
A: For each spec section/table/diagram, identify what is configurable/programmable, what functional behaviour must occur (including protocols, timing/latency bounds, errors, interrupts and corner cases), and what is forbidden (invariants/safety). Record each as an atomic, testable, spec-referenced feature with a risk rating, and review the list with designers/architects/software to catch omissions.

**Q3. What is the difference between code coverage and functional coverage?** 
A: Code coverage is automatically measured on the RTL (lines, branches, conditions, FSM states/transitions, toggles) and shows what implementation code was exercised. Functional coverage is user-defined (covergroups, coverpoints, crosses, SVA covers/sequences) and measures whether the intended scenarios from the spec occurred. Functional coverage is the primary metric for verification intent; code coverage finds untested implementation details. Neither proves correctness without checking (scoreboards/assertions).

**Q4. Is 100% code coverage sufficient for signoff?** 
A: No. Code coverage only shows code executed; it does not check outputs, data, ordering or protocol behaviour, and it cannot tell whether untested functional scenarios exist. Use code coverage to find holes, but signoff requires functional coverage/plan closure, assertions, regression passing, bug closure and other checks.

**Q5. What is coverage closure and how do you handle holes?** 
A: Iteratively running regressions with checking enabled, merging coverage, and explaining every hole: add tests/constraints/assertions for untested scenarios; fix covergroup bugs/missing bins; exclude genuinely unreachable or irrelevant code/bins with documented justification and review; and prove unreachability where possible. Closure continues until goals are met and all remaining holes are justified exclusions.

**Q6. What makes an exclusion or waiver acceptable?** 
A: It is specific (exact bin/line/arc), justified (spec reference, formal unreachability proof, tied-off configuration, defensive logic that cannot be triggered by legal inputs), documented in an exclusion file checked into the repo, reviewed and approved by verification lead and designer/architect. Blanket or \"hard to hit\" exclusions without proof are not acceptable.

**Q7. How do you prioritise verification effort?** 
A: By risk: high severity if wrong × high complexity/novelty/change frequency × interaction across interfaces/clock domains. High-risk features get early directed tests, constrained-random with coverage and scoreboards, and often formal proofs. Medium risk features get constrained-random + coverage; low-risk/simple features get register sequences or smoke tests. Reassess as the design changes.

**Q8. What metrics do you track during a project and how do you interpret them?** 
A: Verification plan completion, functional/code/assertion coverage over time, regression pass rate and runtime, bug counts by severity/status, bug discovery curve, reopened bug rate, escape analysis. A flattening bug discovery curve plus stable high pass rate and closing coverage indicates maturity; a rising bug curve near tape-out is a red flag.

**Q9. What are typical signoff criteria?** 
A: 100% high-priority features verified with traceability; functional coverage closure; agreed code-coverage targets with all holes excluded with justification; assertions attempted/non-vacuous and passing; signoff regression 100% pass over enough seeds/configurations; no open critical/high bugs and deferred bugs documented; formal proofs/bounded results reviewed; GLS/GLS/emulation/CDC/low-power checks complete as applicable; verification report reviewed and signed by verification lead, design lead and architect.

**Q10. What is a verification report and what does it contain?** 
A: The signoff evidence package: scope/configurations, plan status and traceability, merged coverage summary with exclusions, regression summary (tests/seeds/pass rates), bug summary (counts, curve, deferred bugs with mitigation), formal/emulation/GLS results, known limitations/waivers, checklist and approvals.

**Q11. Why is seed diversity important and how do you know when more seeds are not helping?** 
A: Constrained-random tests need many seeds to explore different random stimuli and sequences; a passing single seed means little. Track coverage and bug discovery as seed count increases — when additional seeds add negligible new coverage and no new failures/bugs over many seeds, the random stability is likely saturated (then add new tests/constraints for remaining holes).

**Q12. How does formal verification fit into the plan and signoff?** 
A: Formal properties/features are listed in the plan alongside simulation items. Signoff evidence includes which properties were proven (unbounded) or bounded to a depth, all assumptions reviewed for legality, cover reachability checked for vacuity, and any inconclusive items justified. Formal can also justify exclusions by proving unreachable states/transitions.

## Practice tasks

1. Take a simple IP specification (e.g., a UART or an AXI-to-APB bridge) and extract 10–15 testable features with IDs, spec references, risk levels and verification approach into a verification plan table.
2. For three features, write 2–3 test intents each, define the covergroups/coverpoints/crosses (with bins and transitions), and map the assertions/formal properties that would check them.
3. Write a coverage-closure review for a hypothetical block with block coverage 96%, branch 92%, functional 88%: list ten plausible holes and classify each as needing a new test, a constraint change, a covergroup fix, or an exclusion (with justification and reviewer).
4. Draft signoff criteria for a project with RTL, GLS, formal, CDC and emulation in scope; then write the outline and key numbers of a verification report for the DMA worked example.
5. Build a bug-tracking dashboard sketch showing plan completion, coverage trend, pass rate, open bugs by severity and bug discovery rate. Annotate what a healthy curve looks like two weeks before tape-out.
6. For five previous bugs (real or invented), write the \"bug regression test\" you would add and the feature/coverpoint you would update so the bug class is caught in future.

## References & further reading

- *Writing Testbenches: Functional Verification of HDL Models* (Janick Bergeron) — verification planning, coverage and signoff chapters.
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.) — functional coverage, verification planning and testbench architecture chapters.
- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 19 (Functional Coverage) and Chapter 16 (Assertions).
- Accellera UVM 1.2 User Guide — verification planning, coverage and register verification integration.
- Verification Academy — \"Verification Planning\", \"Coverage Closure\" and \"Signoff\" courses and sessions (Mentor/Siemens EDA).
- Synopsys VC Formal / Cadence JasperGold documentation — formal signoff metrics and assumption review.
- *The UVM Primer* (Ray Salemi) — building verification components that plug into a planned environment.
`,
  },
];
