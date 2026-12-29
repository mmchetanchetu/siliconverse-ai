import type { LearningTopic } from '../types';

export const dvPlanningTopics: LearningTopic[] = [
  {
    slug: 'verification-planning-signoff',
    name: 'Verification Planning & Signoff',
    difficulty: 'intermediate',
    estimatedMinutes: 90,
    summary: 'Turn a specification into a risk-based, traceable verification plan: extract testable features, write intents and checkers, design plan-driven functional coverage, use code/assertion/formal/mutation coverage correctly, run tiered regressions, close holes with justified exclusions and waivers, and assemble an auditable signoff report.',
    keyConcepts: [
      'verification planning and signoff as risk management and evidence-based decisions',
      'feature extraction, spec traceability and ambiguity logs',
      'test intents, checkers and the verification plan structure',
      'traceability matrix: spec, features, intents, tests, checkers, coverage and evidence',
      'functional coverage: covergroups, explicit bins, transitions, crosses, ignore/illegal bins, options and sampling',
      'code, assertion, formal and mutation coverage: purpose and blind spots',
      'regression tiers, seed saturation, configuration matrix and failure triage',
      'coverage closure, hole classification, exclusions and waiver governance',
      'signoff criteria, verification report, residual risk and delta sign-off',
      'project health metrics, checker validation and coverage-gaming anti-patterns',
    ],
    body: `## Overview

Verification exists to reduce the risk that a design does not do what its specification requires before that design reaches silicon, software, customers or a safety-critical system. **Verification planning** turns that broad goal into a concrete, inspectable contract: which requirements will be verified, how each will be exercised and checked, what evidence counts as proof of completion, who owns each item, and what risks remain if something is left out. **Verification signoff** is the formal moment when the team reviews that evidence and decides whether the design is ready to move forward.

Without a plan, verification drifts. Tests are written because they are easy or because someone remembered a scenario. Coverage numbers rise without anyone asking which requirements they represent. Rare corner cases and error paths are discovered too late. Signoff becomes a debate between optimism and anxiety, argued from incomplete dashboards in the final week before tape-out. With a disciplined plan, every test, assertion, formal property, coverage bin and bug has a place, and every gap is visible while there is still time to act.

This lesson teaches the complete planning-and-signoff workflow: extracting testable features from a specification, ranking them by risk, choosing verification methods, building traceable test intents and coverage models, designing regressions and bug triage, closing coverage with honest exclusions and waivers, and assembling the evidence for a signoff review. It emphasises the judgement behind the metrics: coverage is evidence only when it measures the right thing and checking is enabled; a signoff is a risk decision supported by evidence, not a proof that no bugs exist.

## What you'll learn

- Explain why verification planning and signoff are risk-management activities and how they fit into an RTL, software and silicon schedule.
- Extract atomic, testable, traceable features from specifications, register maps, protocol standards and system requirements, and resolve ambiguities explicitly.
- Score risk by severity and likelihood, and choose verification methods — directed tests, constrained-random, assertions, formal, emulation, gate-level simulation and static checks — to match the risk.
- Construct a verification plan with features, test intents, tests, checkers, coverage items, configurations, ownership, status and evidence links.
- Design functional coverage models with covergroups, coverpoints, bins, crosses and transitions, and explain code, assertion, formal and mutation coverage with their strengths and blind spots.
- Build a risk-based regression strategy with smoke, nightly and signoff tiers, seed sweeps and multiple configurations, and run a disciplined bug triage and lifecycle.
- Perform coverage closure: classify every hole, add tests or constraints, fix coverage models, prove unreachability and govern exclusions and waivers with evidence.
- Define project-specific signoff criteria and assemble a verification report that lets an independent reviewer audit scope, coverage, regressions, bugs, waivers and residual risk.
- Recognise common failure modes such as coverage gaming, rubber-stamp waivers, unchecked scoreboards, calendar-driven signoff and stale plans, and apply practical countermeasures.

## Getting the most out of this lesson

The best way to study planning and signoff is to apply every section to a real or imagined block. Pick a small block you know well — a UART, an arbiter, a FIFO, a register block or a DMA engine — and build its plan as you read. The worked example in this lesson uses a DMA engine because it has a manageable feature set with rich interactions: bursts, alignment, errors, interrupts, aborts, descriptor lists, register access and system-level stress. By the end, you will have seen how the same feature list drives test intents, coverage models, regression tiers, triage and the final signoff review.

Pay close attention to the distinction between **doing an activity** and **producing evidence**. Running a thousand random seeds is an activity; showing that specific coverage bins, assertion non-vacuity results, scoreboard checks and bug fixes cover the planned requirements is evidence. Likewise, signing a form is not signoff; signoff is the review of evidence against agreed criteria for a specific design revision and configuration. Every metric in this lesson is presented with its limits so you can use it as evidence without pretending it proves more than it does.

The exercises at the end deliberately ask you to make judgement calls: which spec ambiguity must be clarified, which coverage hole is a missing test rather than an exclusion, which failure is a DUT bug versus a testbench race, and whether a project with impressive coverage numbers should be allowed to sign off. Work through the hints and solutions, but write your own answer first — signoff is a skill of reasoning under incomplete information.

## Verification planning as risk management

### Why verification plans exist

A hardware bug found during RTL development costs minutes or hours to diagnose and fix. The same bug found during integration costs days, during software bring-up costs weeks, and after tape-out can cost mask respins, delayed launches, recalled products or safety incidents. Verification cannot find every possible bug — the state space of a real SoC is astronomically large, and the specification itself may have ambiguities — but verification planning maximises the chance that the most consequential, most likely and most testable risks are addressed early and with the right method.

A verification plan answers four questions:

1. **Scope:** What is being verified, against which specification version, in which configurations and modes, and what is explicitly out of scope?
2. **Method:** How will each feature be exercised and checked? Which combination of directed tests, constrained-random stimulus, assertions, reference models, formal proofs, static checks, gate-level simulation, emulation, software tests and reviews provides the evidence?
3. **Completion:** What measurable results — passing tests, hits on coverage items, proven properties, closed bugs, reviewed exclusions — prove that each feature is verified?
4. **Ownership and timing:** Who is responsible for each feature, test, checker, coverage model and closure action, and when must it be ready relative to RTL freezes, integration milestones and tape-out?

These questions turn verification from an open-ended activity into an engineering programme with visible progress and visible risk.

### The cost-of-late-discovery curve

The economic argument for planning is often drawn as a curve: the cost to fix a defect rises by roughly an order of magnitude at each stage — unit/block RTL, subsystem integration, full-chip validation, software/firmware integration, silicon/volume. The exact multiplier is debated and varies by product, but the direction is not: defects found earlier are cheaper, and verification activities that run early on a representative model shift discovery left. Formal properties can prove control invariants before software exists; UVM constrained-random finds corner cases in block simulation; emulation finds integration and software issues before silicon; FPGA prototypes let software teams find driver assumptions early.

Planning contributes to shifting discovery left in three ways. First, feature extraction forces the team to think about error paths, resets, corner cases and configuration interactions before writing tests. Second, risk ranking allocates expensive formal or emulation effort to the areas where bugs are most likely or most damaging. Third, traceability makes missing test coverage visible early instead of during the final coverage review.

### What signoff actually means

**Signoff** (tape-out readiness review, verification closure review or release signoff) is a decision to accept the residual verification risk for a defined design scope. It is not proof that the design has zero bugs. Even a design that passes every planned test, achieves 100% functional coverage and proves every formal property can still contain a bug because:

- the specification may be incomplete, ambiguous or wrong;
- the verification plan may have missed a feature or an interaction;
- the coverage model may not represent some important scenario;
- checkers and reference models may share the same misunderstanding as the RTL;
- assumptions, abstractions and exclusions may hide illegal behaviour;
- integration, software or configuration behaviour may differ from the verified configuration.

A sound signoff therefore establishes a **defensible confidence argument**: for the in-scope features and configurations, the team has performed appropriate verification, checked behaviour with independent mechanisms, closed or explicitly accepted every gap, and documented remaining risks with owners and mitigations. The signoff board — verification lead, design lead, architect, project manager and, where relevant, software, safety, security or quality representatives — reviews that argument and evidence and records a decision.

Three properties of a real signoff are worth remembering:

- **It is scoped to a specific revision and configuration.** "The DMA passed signoff" means a particular RTL commit, testbench revision, set of parameter values, tool versions and memory model passed against a dated specification. Any RTL or specification change after signoff requires impact analysis and delta verification.
- **It is evidence-based and auditable.** An independent reviewer should be able to follow links from a requirement to features, tests, checkers, coverage results, bug records and waivers without rerunning every simulation.
- **It is honest about gaps.** Approved waivers and exclusions are recorded with rationale, approver, impact and compensating evidence. A signoff with a small number of well-understood, mitigated residual risks is stronger than one that hides gaps behind inflated coverage percentages.

### The verification lifecycle

Verification planning is not a document written once at the start. It has a lifecycle that mirrors the project:

~~~text
 Specification baseline
        │
        ▼
 Plan creation: features, risks, methods, test intents, coverage model
        │
        ▼
 Plan review: architect, designer, verification, software  ──► update plan/spec questions
        │
        ▼
 Environment & tests implementation (plan-linked)
        │
        ▼
 Execution: smoke → nightly → signoff regressions, formal/emulation/static runs
        │
        ▼
 Coverage analysis & closure: holes → new tests/constraints/exclusions/waivers
        │
        ▼
 Bug triage & closure; regression suite hardening
        │
        ▼
 Signoff review & verification report ──► approve / conditional / reject
        │
        └──► post-signoff changes: impact analysis, delta verification, re-signoff
~~~

Plan reviews happen at multiple points: the **feature and coverage model review** early (so missing features are caught before testbench architecture is frozen), the **test plan review** when intents and tests are defined, **closure reviews** as coverage holes and bug trends are examined, and the **final signoff review**. Each review has entry and exit criteria and records actions and decisions.

### Roles and responsibilities

Verification is a team activity, and planning clarifies who owns what.

| Role | Planning responsibilities | Signoff responsibilities |
|---|---|---|
| Verification lead / manager | Owns plan structure, coverage/regression strategy, schedule, resources, dashboards and risk tracking | Presents verification evidence, chairs closure reviews, certifies report completeness, may approve exclusions/waivers within policy |
| Verification engineers / feature owners | Extract features, write test intents and tests, build coverage/checkers, run triage, close holes and add regression tests | Demonstrate feature closure, explain coverage holes and exclusions, provide reproduction details for open bugs |
| Testbench / VIP architect | Designs reusable agents, scoreboards, reference models, coverage infrastructure and regressions | Confirms environment correctness, checker independence, coverage collection validity and regression stability |
| RTL designer | Reviews feature list for completeness, clarifies microarchitecture and timing, fixes DUT bugs, assesses fix risk | Reviews RTL change impact, supports exception/waiver justification from design side, co-signs verification report |
| System architect | Provides specification baseline, resolves ambiguities, defines configurations and system requirements | Reviews scope, requirement traceability, residual system risk and signoff decision |
| Software / firmware | Contributes software-driven features, boot and driver requirements, emulation/prototype test results | Confirms software bring-up and integration evidence where in scope |
| Safety / security / quality (where applicable) | Defines independence, traceability, tool qualification or security-assurance requirements | Reviews compliance evidence and may hold separate approval authority |
| Project manager | Tracks milestones, risk register, dependencies and signoff schedule | Ensures criteria and evidence are aligned with release/tape-out decision, records final disposition |

### Verification versus validation

Everyday usage often blurs **verification** and **validation**. A useful distinction: verification asks whether the design correctly implements the specified requirements and constraints ("are we building the product right?"), while validation asks whether the specified product meets the user's actual needs and intended use ("are we building the right product?"). RTL/UVM/formal verification primarily addresses the first question; system validation, firmware/OS workloads, emulation/prototype use cases and silicon lab testing address the second. Both matter at product signoff, and a feature list that ignores system use cases can pass RTL verification while failing product validation. In this lesson, "verification signoff" means the verification evidence gate; product release decisions may combine it with validation, manufacturing, software readiness and compliance gates.

> **Quick check:** A manager says: "We ran 10,000 random seeds with zero failures, so we can sign off." What is missing from this argument? **Answer:** Passing random tests shows only that those seeds did not expose a failure with the enabled checks. It says nothing about whether the checks were sensitive to bugs, whether the seeds reached the planned features and corner cases, whether functional/code/assertion coverage closed, whether formal/static/gate-level checks ran, whether open bugs or untested configurations remain, or whether the testbench itself has errors. Signoff needs plan-linked evidence and closure of gaps, not just a pass count.

## From specification to verification features

### Sources of truth

Feature extraction starts from the specification baseline, not from the existing testbench or RTL. Typical sources include:

- the architectural and functional specification, including all tables, timing diagrams, state machines, modes and configuration options;
- the microarchitecture specification or design document, used to understand implementation structure and verify that all spec-visible behaviour is covered (not to redefine the spec);
- register specifications (register descriptions such as IP-XACT, SystemRDL, CSV or tables) for reset values, field access policies, legal values, W1C/W1S semantics, address map and side effects;
- protocol standards and interface specifications (AXI, APB, AHB, Ethernet, PCIe, DDR, UART, SPI, I2C and similar) including version and optional features;
- clock, reset, power and debug specifications (clock ratios, reset domains and ordering, retention/isolation, power states, debug features);
- performance, latency and throughput requirements;
- software/firmware requirements, boot flows, drivers, error handling and recovery expectations;
- safety, security and compliance requirements, including any required independence, traceability or verification methods;
- errata, known limitations and configuration matrices for the product variants being verified.

Record the **specification baseline** (document versions, dates, requirement IDs or page/table references) in the plan. If the specification changes during the project, the plan must show which features and tests are affected and re-verify the changes.

### Ambiguity is a finding

Specifications often contain gaps, contradictions or vague phrases such as "high performance", "eventually", "handles errors gracefully", "software will configure it correctly" or "mutually exclusive" without defining corner cases. During feature extraction, treat ambiguity as a first-class finding. Keep an **ambiguity/decision log** with:

- the spec location and exact question;
- the proposed interpretation or options;
- the decision and rationale, owner and date;
- affected features, tests, assertions and coverage items;
- whether a design change or spec update is required.

Do not silently encode an assumed interpretation into a test or assertion. That is how a testbench ends up verifying the designer's bug or disagreeing with the architect for months. If the spec cannot be clarified in time, document the assumption as a risk in the plan and signoff report, and verify the chosen interpretation explicitly.

### Feature extraction method

Read the specification systematically with these questions for every section, table, figure and register:

1. **What can be configured or programmed?** Registers, fields, modes, thresholds, burst lengths, priorities, widths, addresses, clock ratios, interrupts enables, parameters and product configurations.
2. **What must happen in normal operation?** Data paths, protocols, handshakes, state transitions, ordering, latency bounds, throughput, status reporting, arbitration and fairness.
3. **What are the boundary and corner cases?** Minimum/maximum lengths and addresses, zero/one/maximum values, all-on/all-off, empty/full, back-to-back operations, wraps, simultaneous events, pointer crossings, unaligned addresses, concurrent masters and mode switches.
4. **What must happen when things go wrong?** Bus errors, parity/ECC, illegal configuration, protocol violations from external partners, unsupported requests, overflow/underflow, timeouts, aborts, disabled or masked events, error interrupts and recovery.
5. **What must never happen?** One-hot guarantees, no deadlock or livelock, no starvation, no data loss or duplication, no access-control bypass, no X on control outputs, no illegal bus state, no write when locked or disabled.
6. **How does the block interact with the rest of the system?** Resets, clocks, power domains, interrupts, DMA, debug, software sequences, multi-instance behaviour and interfaces.
7. **Which configurations are in scope?** Parameter combinations, synthesis options, product features/fuses, tied-off modes and software-programmable modes.

Turn each answer into one or more **features** with a stable identifier. A good feature is:

| Quality | Meaning | Anti-pattern to avoid |
|---|---|---|
| Atomic | Describes one distinguishable capability or rule that can have a pass/fail test intent | "DMA works correctly" or "protocol compliant" without decomposition |
| Testable | You can imagine a stimulus/observation or formal property that demonstrates it | "User-friendly", "robust", "high performance" with no measurable criterion |
| Unambiguous | Has one clear meaning tied to a spec reference or agreed interpretation | "Requests are eventually granted" without fairness or latency definition |
| Spec-traceable | References the exact spec section, table, requirement ID or register field | Features invented from code or tests with no requirement source |
| Risk-ranked | Has severity and likelihood ratings so effort can be prioritised | Flat priority where everything is "high" |
| Scoped | States which modes, configurations and parameter values it applies to | Implicitly assuming one configuration covers all product variants |
| Owned | Has an owner and verification approach | Orphan features nobody schedules or reviews |

### Example feature list for a DMA engine

The following feature list for a simple memory-to-memory DMA engine will be used throughout the lesson. It is deliberately moderate in size, but it covers functional, boundary, error, register, reset, concurrency and system interactions.

| ID | Feature | Category | Spec ref | Risk | Verification approach |
|---|---|---|---|---|---|
| F-DMA-001 | Single-beat transfer copies one word from source to destination and updates status | Datapath | §3.2 | High | Directed smoke, constrained random, scoreboard, data integrity |
| F-DMA-002 | INCR burst transfer with configurable length 1–256 beats; bursts split at 4 KB boundary | Datapath/protocol | §3.3 | High | Constrained-random lengths/alignments, AXI protocol checker, synthesizable 4 KB checker, end-to-end scoreboard |
| F-DMA-003 | Source/destination address alignment and boundary rules; unaligned and crossing requests handled per spec | Boundary | §3.4 | High | Directed alignments at page edges, constrained random, assertion on legal burst generation |
| F-DMA-004 | Transfer-complete and error interrupt generation, masking and W1C clear behaviour | Interrupt/status | §3.5 | High | Directed interrupt scenarios, register sequences, assertions on interrupt gating and clearing |
| F-DMA-005 | AXI error responses (SLVERR/DECERR) on read or write at first/middle/last beat abort transfer, set error status and interrupt | Error | §3.6 | High | Error injection on each beat, assertions on abort/status, scoreboard checks no false completion |
| F-DMA-006 | Scatter-gather descriptor-chain mode fetches descriptors, follows next pointers and stops correctly | Control/datapath | §3.7 | High | Directed chains, random descriptor chains, descriptor error tests, formal for descriptor FSM invariants |
| F-DMA-007 | Register reset values, access policies (RW/RO/W1C), address map and reserved bits | Registers | §4 | Medium | RAL built-in register sequences, access tests, register spec comparison |
| F-DMA-008 | Channel arbitration between internal request sources is work-conserving, one-hot and starvation-free within bound | Concurrency | §3.8 | High | Formal (one-hot, work-conserving, bounded fairness), random concurrent traffic |
| F-DMA-009 | Abort/disable request stops transfer cleanly, drains or discards per spec, updates state/status and allows restart | Control/error | §3.9 | Medium | Directed abort at each phase, random abort injection, assertions on clean idle and no new bus requests |
| F-DMA-010 | Reset during an active transfer returns the DMA to idle with reset register values and no stale bus transactions | Reset | §3.10 | Medium | Reset injection tests, protocol assertions, register reset checks, gate-level smoke |
| F-DMA-011 | Invalid descriptor or unsupported configuration raises the specified error and halts safely | Error | §3.11 | Medium | Directed invalid descriptors (alignment, chain loop, reserved encoding), scoreboard, assertions |
| F-DMA-012 | DMA sustains specified throughput and completes a long firmware-driven stress workload | System/performance | §5, §6 | Medium | Emulation/prototype stress, transaction monitoring, cycle-count analysis against agreed workload assumptions |

Notice how each feature is more than a test name. It states what capability or rule must be verified, points to the spec, carries risk, and suggests methods. The feature list is reviewed with the architect, designer and verification team before test planning proceeds in detail. Missing features found at this stage cost a conversation; missing features found in coverage closure cost schedule and credibility.

> **Quick check:** Turn the vague requirement "The FIFO must not lose data when pushed while full or popped while empty" into testable features and verification ideas. **Answer:** Split into: F1 occupancy bounds and flag correctness (\`count <= DEPTH\`, \`full\` iff full, \`empty\` iff empty, never both); F2 behaviour on push while full per spec (ignored and/or error flag; no overwrite, no count change); F3 behaviour on pop while empty per spec (no underflow, read data defined/sticky, count unchanged); F4 data integrity and ordering across simultaneous push/pop, wrap and full/empty transitions; F5 reset values and flag behaviour. Verify with SVA/synthesizable checkers on interface rules, a reference queue model scoreboard for data integrity, directed boundary tests for full/empty pushes and pops, and random traffic with coverage on occupancy and simultaneous push/pop. If the spec does not say what push-when-full returns or whether an error flag exists, log that as an ambiguity.

### Risk-based prioritisation

Verification resources are finite, so risks must be ranked. A simple practical score multiplies **severity** (how bad is the consequence if this feature is wrong?) by **likelihood** (how probable is a bug in this feature?). Each factor can use a 1–5 scale with team-agreed definitions.

**Severity (S):**

| Score | Guideline |
|---|---|
| 5 | Catastrophic: data loss/corruption on normal paths, security bypass, safety hazard, system deadlock, boot failure |
| 4 | Major: functional failure or protocol violation under realistic conditions; wrong interrupt/error handling; significant performance loss |
| 3 | Moderate: failure in a specific configuration or corner case with a workaround; degraded debug/status feature |
| 2 | Minor: cosmetic/status inaccuracy or edge case with low system impact |
| 1 | Negligible: debug-only or non-functional issue with no product impact |

**Likelihood (L)** combines indicators such as logic complexity, number of interacting states, novelty (new vs reused IP), frequency of specification/design changes, number of interfaces/clock domains, quality of existing verification and history of past bugs. Use a table:

| Score | Guideline |
|---|---|
| 5 | Very complex or novel control/state logic, many interactions, recent significant change, poor existing coverage |
| 4 | Complex feature with several modes/interfaces or high change rate |
| 3 | Moderate complexity, standard datapath or protocol with known patterns |
| 2 | Simple, well-understood logic, reused and previously verified |
| 1 | Trivial constant/tie-off with virtually no logic |

**Risk score = S × L.** A score of 12–25 is high risk, 6–11 medium, 1–5 low (thresholds can be tuned). High-risk features receive early directed tests, constrained-random with strong checkers, assertions and formal proofs where applicable, plus targeted coverage closure. Medium-risk features receive constrained-random, scoreboards, coverage and selective assertions/formal. Low-risk features receive register sequences, smoke tests or representative verification across configurations.

Risk ranking also drives **method selection**:

| Situation | Preferred methods | Why |
|---|---|---|
| Small control logic with many corner sequences (arbiter, FSM, handshake) | Formal property verification plus simulation/assertions | Formal exhaustively covers legal input sequences; simulation covers integration and reset scenarios |
| Wide datapath with arithmetic, ordering or data corruption risk | Constrained-random plus reference-model scoreboard, directed corners, end-to-end checks | Data-space enumeration is impractical formally; random with checking finds data-dependent bugs |
| Protocol compliance and illegal stimulus handling | Protocol assertions/checkers, formal for key rules, negative tests, protocol VIP | Assertions detect violations at the boundary; formal can prove rules for all traces |
| Configuration/register space | Register model sequences, register spec generator, access tests, reset value checks | Thousands of register/field checks are systematic and repeatable |
| Long software/firmware workloads and full-chip integration | Emulation or FPGA prototype, software tests, transaction-level checking | Simulation is too slow; software-driven tests expose integration bugs |
| Netlist, reset, timing or low-power issues | Gate-level simulation, static CDC/RDC/lint, low-power/UPF-aware simulation, formal apps | Different failure modes require netlist or structural/timing checks |
| Safety/security-critical invariants | Formal proofs, independent checkers, mutation/negative testing, review | Exhaustive evidence and independence increase confidence |

Risk scores are living values: if a feature causes repeated bugs, add coverage and likelihood adjustment may increase its risk; if formal proves it and RTL is frozen, residual risk decreases. Review the risk register at milestone and coverage-closure reviews.

### Verification feature categories checklist

Use a checklist to avoid blind spots when extracting features. Not every category applies to every block, but every absence should be deliberate.

| Category | Questions to ask | Typical evidence |
|---|---|---|
| Configuration and programming | All register fields, modes, parameters, product variants and illegal/unsupported settings | Register sequences, config coverage bins, parameter sweeps |
| Normal functional data path | All supported operations, data widths, orderings, alignments, back-to-back operations | Scoreboards, reference models, functional coverage |
| Corner cases and boundaries | Min/max values, empty/full, wrap, simultaneous events, 4 KB/row/page boundaries, all-on/all-off | Directed boundary tests, cross coverage, assertions |
| Protocol and interface | Handshake rules, stability, ordering, legal response codes, timeouts, reset of interface state | Protocol assertions/checkers, VIP, formal |
| Error handling and recovery | Bus errors, illegal requests, parity/ECC, overflow/underflow, timeouts, aborts, error interrupts | Negative/error-injection tests, assertion on error response, coverage of error types/positions |
| Interrupts and status | Mask, enable, status set/clear ordering, W1C/W1S races, interrupt aggregation | Interrupt checks, coverpoints on mask/status combinations |
| Reset, initialisation and clocks | Power-on reset values, reset during active operation, multiple reset domains, clock ratios, gated clocks | Reset tests, GLS smoke, clock-ratio checks, assertions |
| Concurrency and arbitration | Multiple masters/requests, fairness, starvation, lock contention, reordering, hazards | Formal fairness/one-hot proofs, random concurrent stress, coverage of contention scenarios |
| Software/system interaction | Boot flow, driver sequences, descriptors, DMA, firmware error recovery, power modes | Emulation/prototype software tests, system scenarios, performance counters |
| Security and access control | Privilege levels, lock bits, firewall/region checks, secure debug, information leaks | Security assertions/formal proofs, negative access tests, security review |
| Power and clock management | Power domains, retention, isolation, low-power states, wake events, clock gating | UPF/low-power simulation, static checks, power-state tests |
| Debug and observability | Trace, debug registers, counters, triggers, performance monitors | Directed debug tests, register checks, coverage of debug modes |

Missing categories are one of the most common causes of post-silicon surprises: teams verify the main datapath thoroughly but forget abort during a stalled burst, interrupt clear races, reset while busy, byte-enable corner cases, security lock interactions or a configuration tied off in the product.

> **Quick check:** A DMA plan has detailed burst-length, alignment and data-integrity coverage but no features for reset during active transfer, abort or bus error on the last beat. What category gaps are these, and why do they deserve attention despite not being "normal use"? **Answer:** They are error/control/reset category gaps: asynchronous reset or abort mid-transfer and protocol errors on boundary beats. These cases exercise interaction between FSM, bus handshake, status and interrupt logic, involve rare timing windows and are hard to hit by unconstrained random; they are common sources of lockups, stale bus transactions and false interrupt status. Add explicit features, directed/injected tests, assertions on idle/drain/no-new-requests and coverage of abort/error timing.

## Building the verification plan

### What a verification plan contains

A verification plan is more than a list of tests. It is a structured document (or database) that ties the specification baseline to everything the team will do, check, measure and sign. A practical structure for a block or subsystem plan has these sections:

| Section | Contents | Primary audience |
|---|---|---|
| Scope and baseline | Design/block name, specification versions, in-scope and out-of-scope items, configurations and parameter values, revision history | All reviewers |
| Verification strategy | Levels (block, subsystem, system), methods (directed, random, assertions, formal, emulation, GLS, static), environment architecture, reuse | Verification lead, architects |
| Feature list | Atomic, testable features with IDs, spec references, risk scores and chosen approaches | Design, verification, architecture |
| Test intents and tests | For each feature, the scenarios intended, the tests implementing them, seeds/configurations, pass criteria | Verification engineers |
| Checkers and assertions | Reference models, scoreboards, protocol assertions, formal properties, end-of-test checks, checker validation approach | Verification and design engineers |
| Coverage model | Functional covergroups and bins, crosses, transitions, code/assertion/formal coverage targets, mapping to features, coverage closure policy | Verification team |
| Regression plan | Test tiers (smoke, nightly, signoff), seed sweeps, configurations, runtime budget, triage rota, pass/fail criteria | Verification lead, managers |
| Waivers and exclusions | Policy, approval roles, templates, current register with rationale and expiry | Verification lead, architect |
| Signoff criteria and evidence | Exit criteria per milestone, report template, required approvals, risk acceptance | Signoff board, project management |
| Resources and schedule | People, compute, emulator/prototype time, dependencies, milestones aligned with RTL freezes | Managers |
| Risks and open issues | Ambiguities, missing VIP/models, schedule risks, mitigation owner and date | Whole team |

The plan should live where it can be versioned and reviewed: a version-controlled spreadsheet, a requirements/plan tool, a YAML/Markdown set of files compiled into a dashboard, or a dedicated verification planning system. What matters is that every item has a stable ID, an owner, a status, links to spec and evidence, and change history. A plan frozen in a document nobody updates becomes fiction within two sprints.

### The traceability chain: feature, intent, test, checker, coverage, result

Every requirement should be traceable through a chain of connected artefacts:

~~~text
Specification requirement / register field / protocol rule
        │
        ▼
Feature (atomic, testable, risk-ranked)                         ID: F-...
        │
        ├──► Test intent (scenario + expected behaviour)        ID: TI-...
        │          │
        │          ▼
        │     Test / sequence / formal property / check         ID: T-..., P-...
        │          │
        │          ▼
        │     Checker (scoreboard, assertion, reference model)  ID: CHK-...
        │          │
        │          ▼
        │     Result (pass/fail, seeds, coverage database, log) Run ID...
        │
        └──► Coverage items (covergroups, bins, crosses, cover properties)  ID: COV-...

Waiver / exclusion ──► references feature/coverage item + evidence + approver + expiry
Bug ──► references feature/test + reproduction seed + fix commit + regression test
~~~

Each link answers a question a reviewer will ask at signoff:

- **Feature to spec:** Why are we verifying this, and where is it specified?
- **Feature to intent:** How will we demonstrate it? What scenario and expected outcome?
- **Intent to test:** Which actual test(s) implement it, in which configurations, and how are seeds chosen?
- **Test to checker:** How does the testbench know whether the DUT behaved correctly? What checks data, protocol, timing or side effects?
- **Feature to coverage:** Which coverage item would show the scenario happened?
- **Coverage to result:** Which regression run(s) produced the coverage, and was checking enabled?
- **Everything to bug/waiver:** What defects were found, how were they fixed and regression-tested, and what remains open or accepted?

A feature without a test intent is unplanned. A test intent without a test is unfinished. A test without a checker proves only that the simulator did not crash. A coverage bin disconnected from a feature is coverage theatre. A passing test whose result cannot be traced to a plan item may still be useful, but it does not demonstrate plan closure.

### Writing good test intents

A test intent describes **what scenario will be created and what the testbench expects to observe**, independent of the specific test implementation. A useful format is:

> **TI-ID:** Given *preconditions/configuration*, when *stimulus sequence with relevant values*, then *expected DUT response*, checked by *checker/coverage mechanism*.

Compare weak and strong intents:

| Weak intent | Problem | Stronger intent |
|---|---|---|
| "Test DMA bursts" | No scenario, no values, no expected result, no check | "Issue INCR bursts of lengths 1, 2, 4, 17 and 256 from aligned and page-edge source addresses; verify each completes with OKAY response, byte-exact destination data via scoreboard, and no burst crosses a 4 KB boundary (AXI protocol assertion active)." |
| "Test interrupts" | Does not say which conditions, masks or clearing order | "With transfer-complete and error interrupts initially masked, run a successful transfer and an SLVERR transfer; unmask each source in turn, verify only the enabled source is asserted, then clear via W1C and confirm deassertion; repeat with both pending simultaneously." |
| "Test error handling" | Which errors, on which beat, with what recovery? | "Inject SLVERR/DECERR on the read channel and write channel at beat 1, a middle beat and the final beat of a multi-beat burst; verify the transfer aborts per spec, error interrupt/status bits set, no further address beats are issued, and a subsequent transfer succeeds after clearing." |
| "Test abort" | Missing phase and drain expectations | "Assert abort during descriptor fetch, while a read burst is in flight, while a write burst is in flight and during the final beat; verify clean drain or discard per spec, return to idle within the specified bound, no new requests after completion, and status reports the abort." |
| "Test random" | No constraints, no coverage goal, no checking detail | "Run constrained-random traffic across 4 channels, lengths 1–256, alignments, burst types and error responses; scoreboard checks all completed data, AXI assertions check protocol rules, and coverage closes the burst/response/channel crosses." |

A good plan also lists **pass criteria** for each test group: not just "no UVM_ERROR", but specific scoreboard completion checks, expected interrupt/status values, end-of-test checks (for example expected-pending queues empty, no outstanding bus transactions), assertion failures zero, and coverage collection enabled.

### Mapping features to tests and checkers: the DMA plan excerpt

Building on the DMA feature list from the previous section, here is how part of the plan looks once intents, tests and checkers are defined. Real plans have many more columns and rows; this excerpt shows the fields that matter most.

| Feature | Test intent | Tests / sequences | Checkers active | Coverage items |
|---|---|---|---|---|
| F-DMA-001 single-beat copy | Copy one word between all combinations of aligned source/destination regions; verify destination data, completion status and interrupt | \`dma_smoke_single_word_test\`, \`dma_random_single_beat_seq\` | End-to-end memory scoreboard, register status check, completion interrupt assertion | \`cp_len.single\`, \`cp_resp.ok\`, \`x_resp_len\`, end-of-test empty check |
| F-DMA-002 INCR bursts and 4 KB split | Launch bursts of lengths 1–256 at varied offsets, including straddling and exactly touching 4 KB boundaries; verify data integrity and legal AXI bursts | \`dma_burst_sweep_test\`, \`dma_page_edge_test\`, \`dma_random_burst_seq\` | AXI protocol assertions, synthesizable 4 KB checker, scoreboard, address-phase monitor | \`cp_len\`, \`cp_off\`, \`x_resp_len\`, \`x_offset_len\` |
| F-DMA-004 interrupt generation | Complete/error events with masks enabled/disabled, simultaneous pending, W1C clearing | \`dma_irq_directed_test\`, \`dma_irq_random_seq\` | Register model predict/mirror checks, interrupt line assertion, status field checks | \`cp_irq_event\`, \`x_event_mask\`, \`cp_w1c_order\` |
| F-DMA-005 AXI error abort | SLVERR/DECERR injected on read/write at first, middle and last beats; verify abort, status, interrupt, recovery | \`dma_error_inject_test\`, error API in agent, recovery sequence | Scoreboard exception handling, AXI assertions, abort/drain assertion, no-false-completion test | \`x_resp_len\` (errors), \`cp_error_beat\` (first/mid/last), \`cp_recovery\` |
| F-DMA-006 scatter-gather chain | Follow descriptor chains of 1, 2 and many descriptors, including zero-length? (per spec) and next-pointer termination; error in descriptor fetch | \`dma_sg_chain_test\`, \`dma_sg_random_seq\` | Descriptor scoreboard, formal invariants on fetch FSM, register status checks | \`cp_chain_len\`, \`cp_sg_error\`, formal covers for chain transitions |
| F-DMA-008 arbitration fairness | Concurrent requests from all channels; verify one-hot grants, work conservation and no starvation within bound | \`dma_arb_concurrent_test\`, \`dma_arb_random_seq\` | Formal properties (mutex, work-conserving, bounded fairness), grant assertions, scoreboard | \`x_contention_channel\`, formal covers for contention patterns |

The same feature may have multiple test intents covering different risk aspects — normal behaviour, boundaries, errors, concurrency, reset, configuration and system-level stress. Conversely, a single constrained-random test may contribute evidence to many features, as long as its stimulus, constraints and coverage make those scenarios reachable and its checkers verify the expected behaviour.

> **Quick check:** A team has a test named \`dma_stress_test\` marked "PASS" that maps to features F-DMA-001 through F-DMA-012. Coverage is 96%, and the test's only check is "no UVM_FATAL". What is wrong with this as plan evidence? **Answer:** One generic test cannot plausibly cover twelve distinct features with one pass result; there are no explicit test intents describing scenarios and expected observations; the only check is absence of fatal errors, so data corruption, protocol violations, wrong interrupts and silent hangs would not be detected; and the coverage number has no demonstrated connection to the features or to whether checks were sensitive. Split intents per feature, add directed and constrained-random tests with scoreboards and assertions, disable or fix broken checks, and map specific coverage items to each feature.

### Verification planning across levels and reuse

Planning must state **where** each feature is verified and how levels divide work. A feature verified at block level might still need a system-level check for integration, but repeating every detail at every level wastes effort.

| Level | Typical scope | Strengths | Blind spots |
|---|---|---|---|
| Block / IP | One block with its protocol agents and reference model | Fast, controlled stimulus, full coverage, formal-friendly, easy debug | Integration wiring, system QoS, shared-resource interactions, real software |
| Subsystem / cluster | Several blocks, interconnect, shared memory, arbitration | Interface integration, concurrency, address decoding, coherency at cluster level | Full SoC topology, other subsystems, real firmware |
| SoC / system simulation | Full chip or significant subsystem in UVM/software | Address map, firmware boot on small configs, interrupt routing | Speed limits long software and stress workloads; full bug depth |
| Emulation / prototype | Synthesizable full chip with software workloads | OS boot, drivers, firmware stress, long cycles | 2-state, reduced visibility, slower builds, abstractions; needs plan and transactors |
| Gate-level / netlist | Post-synthesis or post-route netlist with timing | Reset, X, scan/test modes, timing annotation, low-power structures | Very slow, limited debug, not for feature volume |
| Formal | Properties over all legal input sequences | Exhaustive corner coverage for control/invariants, unreachability proofs | State-space limits for wide datapaths; environment assumptions must be right |
| Static / structural | Lint, CDC, RDC, constraints, low-power checks | Systematic structural rule coverage across whole design | Not functional behaviour |

The plan should explicitly state verification reuse goals: which agents, VIP, reference models, sequences, coverage models, register models and checkers are shared from block to subsystem to system, and how they are configured per level. Reuse reduces effort but introduces risks: an agent constrained for block-level use may miss system traffic; a block scoreboard may not check end-to-end ordering; a reused coverage model may sample at the wrong point or double-count transactions. Note in the plan which checkers and coverage items need level-specific extensions.

### Testbench architecture alignment

The plan must be realisable in the environment architecture. Map planned checks and coverage to concrete components so that gaps are visible before coding starts:

| Plan artefact | Typical implementation vehicle | Planning questions |
|---|---|---|
| Stimulus for feature | UVM sequence / virtual sequence / test, or formal constraint | Which agent(s), which configuration, which knobs, which seeds? |
| Expected data/behaviour | Reference model, predictor, scoreboard, RAL mirror | What is the model's source of truth? How are exceptions/errors/ordering handled? |
| Interface protocol rules | SVA bind file, protocol checker/VIP, gate-level checks | Which rules must hold at every beat? Enabled in all regressions? |
| End-to-end data integrity | Scoreboard with analysis FIFOs/queues, end-of-test check | What ordering is allowed? How is timeout handled? How are aborted/Errored transfers modelled? |
| Internal control invariants | Bound SVA assertions or formal properties | Which internal signals are observed? Are assertions synthesizable if reused in emulation? |
| Scenario coverage | Covergroup sampled by monitor/subscriber or by sequence, \`cover property\` | Sampled at the right point? Deduplicated? Instance-aware? |
| Configuration coverage | Covergroups on CSR fields/modes, configuration matrix tests | Are all product variants and parameter overrides in scope? |
| Register correctness | RAL adapter/sequences, register model generated from the register spec | Reset values, access policies, reserved bits, side effects checked? |

Planning checkers early forces the team to ask how a test will know it passed. Labels in the plan like **CHK-DATA-001 (scoreboard)**, **CHK-AXI-004 (SVA protocol rule)**, **CHK-FORMAL-002 (one-hot proof)** let reviewers verify that every high-risk feature has independent checking rather than relying on a single shared model.

## Designing coverage models that mean something

### Coverage as a model of the plan

Functional coverage is only as good as the model behind it. A covergroup is a specification of **which scenarios the verification team considers important**; the tool merely counts hits. Three principles follow:

1. **Derive coverage from the feature list and specification, not from existing tests or RTL structure.** If you build covergroups by looking at what the testbench already drives, holes that reflect missing features are invisible.
2. **Every coverage item should map to at least one feature (or be explicitly informational).** Reviewers should be able to ask "why is this bin important?" and get a spec reference.
3. **A high coverage percentage is not the goal; justified confidence is.** Hidden bins, auto-binned data that never takes its legal values, or exclusions applied too broadly can make the number look complete while real scenarios remain untested.

Coverage models should capture several kinds of scenario:

| Coverage dimension | Question it answers | SystemVerilog features |
|---|---|---|
| Value coverage | Were all meaningful values/ranges of a field seen? | \`bins\`, value ranges, \`wildcard bins\`, \`default\`, \`ignore_bins\`, \`illegal_bins\`, \`option.auto_bin_max\` |
| Cross coverage | Were important combinations of values seen together? | \`cross\`, cross bins using \`binsof\`/\`intersect\`, cross \`ignore_bins\` |
| Transition coverage | Were important sequences of values or states seen? | transition bins \`(A => B)\`, \`(A => B => C)\`, \`[*]\` repetition, cover \`property\` |
| Temporal / protocol scenarios | Did a multi-cycle sequence or handshake happen? | SVA \`cover property\` / \`cover sequence\` |
| Configuration coverage | Were all modes/configurations exercised? | coverpoints on sampled configuration state, \`iff\` guards |
| Error / recovery coverage | Were each error type and recovery path exercised? | coverpoints on response/error type, error position, recovery result |
| Assertion / formal coverage | Were properties attempted, non-vacuous and covered? | assertion attempt/success metrics, formal \`cover\` directives, vacuity checks |

### Writing covergroups correctly

SystemVerilog covergroups are context-dependent. A standalone covergroup variable defines a covergroup **type** and an instance; a covergroup embedded in a class binds to the class instance's variables and is created when the class object is constructed. Sampling can be automatic on an event (\`@(posedge clk)\` or a transaction event) or explicit via \`sample(...)\` arguments using \`with function sample(...)\`. Explicit sampling from a monitor at transaction completion is often clearer and avoids sampling transient or invalid intermediate values.

Here is a coverage model for DMA bursts, sampled by a monitor when a transfer completes. It uses explicit sample arguments, per-instance reporting, named bins and a targeted cross.

~~~systemverilog
typedef enum logic [1:0] {
  DMA_OKAY   = 2'd0,
  DMA_SLVERR = 2'd1,
  DMA_DECERR = 2'd2
} dma_resp_e;

class dma_burst_coverage;   // plain class used as subscriber / coverage holder
  covergroup cg_burst with function sample(dma_resp_e resp,
                                           int unsigned len,
                                           bit [5:0]    start_off,
                                           bit [1:0]    channel);
    option.per_instance = 1;
    option.comment      = "DMA burst length, response, offset and channel (F-DMA-002, F-DMA-005)";

    cp_resp : coverpoint resp {
      bins okay   = {DMA_OKAY};
      bins slverr = {DMA_SLVERR};
      bins decerr = {DMA_DECERR};
    }

    cp_len : coverpoint len {
      bins single = {1};
      bins short  = {[2:4]};
      bins medium = {[5:16]};
      bins long   = {[17:255]};
      bins max    = {256};
      illegal_bins zero = {0};       // never legal for this DMA
      illegal_bins huge = {[257:$]}; // exceeds field width/spec
    }

    cp_off : coverpoint start_off {
      bins aligned   = {0};
      bins near_edge = {[60:63]};   // crossing a 4 KB boundary when len is large
      bins other     = default;
    }

    cp_chan : coverpoint channel {
      bins ch[] = {[0:3]};
    }

    // Errors must be seen across length classes and channels, not only on single beats
    x_resp_len_chan : cross cp_resp, cp_len, cp_chan {
      // Spec says a decode error is returned only for unsupported address regions,
      // which are never accessed with max-length bursts in legal traffic.
      ignore_bins decerr_max = binsof(cp_resp.decerr) && binsof(cp_len.max);
    }
  endgroup

  function new(string name = "dma_burst_coverage");
    cg_burst = new();
    cg_burst.set_inst_name(name);
  endfunction

  function void write_burst(dma_resp_e resp, int unsigned len,
                            bit [5:0] start_off, bit [1:0] channel);
    cg_burst.sample(resp, len, start_off, channel);
  endfunction
endclass
~~~

Points worth noticing:

- **Explicit bins reflect the plan.** The length classes (\`single\`, \`short\`, \`medium\`, \`long\`, \`max\`) come from boundary analysis of the burst-length field, not from default automatic binning. Automatic binning of a 9-bit length into 64 bins would hide whether the maximum length 256 was ever reached and could merge important boundaries.
- **\`illegal_bins\` vs \`ignore_bins\` differ.** A hit on \`illegal_bins\` triggers an error/warning from the simulator and indicates a bug in the stimulus, scoreboard or DUT protocol; an \`ignore_bins\` silently removes combinations from the cross denominator and must be justified in the plan. Here lengths 0 and above 256 are illegal for the configured DMA, while \`decerr_max\` is ignored with a stated spec-based rationale.
- **\`default\` bin** collects all values not matched by earlier bins. Use it to detect unexpected values (for example \`other\` offset values), but remember a default bin hides distinctions inside it; if the distribution matters, define explicit bins.
- **Per-instance reporting.** \`option.per_instance = 1\` keeps instance data in the database and makes \`get_inst_coverage()\` meaningful; the type-level coverage \`get_coverage()\` still aggregates across instances according to tool/type options. Name instances for readable reports.
- **Crosses can explode.** Crossing 3 × 5 × 3 × 4 values yields 180 bins; adding more coverpoints multiplies quickly. Cross only dimensions whose interaction matters. Where most combinations are irrelevant, use \`ignore_bins\` with a documented reason, or construct targeted crosses of two dimensions instead of one enormous cross.
- **Sampling point matters.** This model is sampled once per completed transfer from a monitor, so each transfer contributes once, even if it spans 256 beats. Sampling at a clock edge on raw wires might count idle cycles or double-count; sampling before DUT outputs settle causes off-by-one coverage errors.

### Transitions, crosses and cross bin selection

Transition bins capture ordering that value coverage misses. For an arbiter or bus handshake, seeing grant values 0 and 1 individually does not prove that a request followed by grant followed by idle actually happened.

~~~systemverilog
typedef enum logic [2:0] {
  DMA_IDLE  = 3'd0,
  DMA_FETCH = 3'd1,
  DMA_READ  = 3'd2,
  DMA_WRITE = 3'd3,
  DMA_DONE  = 3'd4,
  DMA_ERROR = 3'd5
} dma_state_e;

class dma_fsm_coverage;
  covergroup cg_fsm with function sample(dma_state_e state, bit abort_seen);
    option.per_instance = 1;

    cp_state : coverpoint state {
      bins idle_to_fetch = (DMA_IDLE  => DMA_FETCH);
      bins fetch_to_read = (DMA_FETCH => DMA_READ);
      bins read_to_write = (DMA_READ  => DMA_WRITE);
      bins write_to_done = (DMA_WRITE => DMA_DONE);
      bins write_to_read = (DMA_WRITE => DMA_READ);  // next burst in scatter-gather chain
      bins any_to_error  = (DMA_FETCH, DMA_READ, DMA_WRITE => DMA_ERROR);
      bins error_to_idle = (DMA_ERROR => DMA_IDLE);
    }

    cp_abort : coverpoint abort_seen {
      bins not_aborted = {0};
      bins aborted     = {1};
    }
  endgroup

  function new();
    cg_fsm = new();
  endfunction
endclass
~~~

Note that transition bins are built from the sampled sequence (\`=>\` means the next sampled value; \`->\` means occurrences at the same time step) and that \`cp_abort\` needs sampling at the right moment to distinguish abort paths. Transition coverage is sensitive to the sampling clock: sampling only on state changes differs from sampling every cycle, especially for self-transitions and sequences involving idle cycles. Document the sampling semantics in the plan.

Targeted cross bins let you encode legal and required combinations precisely:

~~~systemverilog
// AXI4 burst type and length: WRAP is only legal with length 2, 4, 8 or 16
typedef enum logic [1:0] {BURST_FIXED = 2'd0, BURST_INCR = 2'd1, BURST_WRAP = 2'd2} burst_e;

class axi_burst_cov;
  covergroup cg_axi_burst with function sample(burst_e burst, int unsigned len, bit [2:0] size);
    option.per_instance = 1;

    cp_burst : coverpoint burst {
      bins fixed = {BURST_FIXED};
      bins incr  = {BURST_INCR};
      bins wrap  = {BURST_WRAP};
    }
    cp_len : coverpoint len {
      bins b2   = {2};   bins b4  = {4};   bins b8  = {8};   bins b16 = {16};
      bins b1   = {1};   bins b3  = {3};   bins b5_7 = {[5:7]};
      bins b9_15 = {[9:15]};  bins b17_256 = {[17:256]};
      illegal_bins zero = {0};
    }
    cp_size : coverpoint size {
      bins bytes[] = {[0:7]};
    }

    x_burst_len : cross cp_burst, cp_len {
      // AXI4 FIXED bursts are limited to 16 beats, so no FIXED x long cross bins
      ignore_bins fixed_too_long = binsof(cp_burst.fixed) && binsof(cp_len) intersect {[17:256]};
      // WRAP is legal only with 2, 4, 8 or 16 beats
      ignore_bins wrap_illegal = binsof(cp_burst.wrap) &&
                                 ! binsof(cp_len) intersect {2, 4, 8, 16};
    }

    // Size x length coverage is only meaningful for INCR bursts in this model.
    // Some size/length combinations are reachable only at certain start alignments
    // because an INCR burst must not cross a 4 KB boundary.
    x_incr_size_len : cross cp_size, cp_len iff (burst == BURST_INCR);
  endgroup
endclass
~~~

Two cautions with \`ignore_bins\` in crosses:

- \`!binsof(...)\` and compound expressions are powerful but easy to get wrong; review the resulting cross bin list with coverage report dumps (including uncovered bins) to confirm the ignored set is exactly what you intended.
- An \`ignore_bins\` hides a combination from the score. If the specification actually requires that combination, you have just deleted a verification requirement. Every cross ignore bin belongs in the plan with a justification, and it should be reviewed like an exclusion.

> **Quick check:** A coverpoint on a 32-bit address is written as \`coverpoint addr;\` with no explicit bins. What bins does the LRM say are created, and why is this usually a poor coverage model for a DMA address map? **Answer:** With no explicit bins, the tool creates automatic bins (up to \`option.auto_bin_max\`, default 64) covering the value range. For a 32-bit address this collapses millions of addresses into 64 broad ranges, mixing meaningful boundaries (page boundaries, region boundaries, valid/invalid ranges) unpredictably and making hits hard to interpret. Define explicit bins for the address regions, offsets and boundary conditions that the plan cares about.

### Coverage options, sampling and instance behaviour

Covergroup behaviour is controlled by options that can be set at covergroup, coverpoint or cross level. The most important ones (defaults from IEEE 1800) are summarised here:

| Option | Default | Scope | Purpose and pitfalls |
|---|---|---|---|
| \`option.per_instance\` | 0 | Covergroup | When 1, each instance's coverage is stored and contributes to type coverage; when 0, the tool is not required to keep instance-specific detail and \`get_coverage()\` aggregates by type. Set 1 for debuggable reports. |
| \`option.at_least\` | 1 | Covergroup, coverpoint, cross | Minimum hits before a bin counts as covered. Raising it verifies repetition (for example error recovery repeated), but multiplies runtime and must match the scenario intent. |
| \`option.weight\` | 1 | Covergroup instance, coverpoint, cross | At covergroup level, weight of this instance in overall instance coverage; at coverpoint/cross level, weight in the enclosing instance average. \`option.weight = 0\` removes an item from the average while keeping its bins. |
| \`type_option.weight\` | 1 | Coverpoint, cross (type level) | Relative contribution when type coverage is computed; independent of instance weights. |
| \`option.goal\` / \`type_option.goal\` | 100 | Covergroup instance/type, coverpoint, cross | Target percentage used in reports; does not change computed coverage, but tools flag items below goal. Keep goals consistent with plan targets. |
| \`option.auto_bin_max\` | 64 | Covergroup, coverpoint | Maximum automatic bins when no explicit bins are defined. Reduce for readability or define explicit bins. |
| \`option.comment\` | empty | Covergroup instance, coverpoint, cross | Text saved in the coverage database; use it to record the feature ID and rationale. |
| \`option.name\` | unique auto name | Covergroup instance | Readable instance name in merged reports. |
| \`option.detect_overlap\` | 0 | Covergroup, coverpoint | When 1, warns if bins in a coverpoint overlap; useful to find holes/overlaps in range definitions. |

**Instance versus type coverage** confuses many engineers. A covergroup **type** is the definition (for example \`cg_burst\`); every \`new()\` creates an **instance**. By default (\`per_instance = 0\`), tools may merge instance data into type-level coverage without keeping per-instance detail, and the percentage reported for the type depends on instance merging semantics. With \`per_instance = 1\`, each instance has its own coverage, exposed by \`get_inst_coverage()\`, and the type coverage (\`get_coverage()\`) combines instances. Merging coverage from multiple runs and tests uses the same type structure; instances with matching names may merge, so naming matters for regression coverage databases. Check your tool's merge rules and keep covergroup definitions, option values and sampling points stable across the merge so that bins align.

**Sampling discipline** is part of the coverage model's correctness:

- Sample **when a meaningful event completes** (transaction end, state transition, end of test), not on every clock edge unless temporal occupancy is what you want to measure.
- Sample **after** values have settled. In a clocked testbench, use clocking blocks or sample from a monitor at the clocking event; sampling in a race with DUT updates can attribute values to the wrong transaction.
- Do not create a new covergroup object inside a per-transaction loop or constructor called every cycle; construct it once per component/agent and call \`sample(...)\`.
- Guard samples with \`iff\` or explicit conditions so that irrelevant cycles (reset, idle, invalid handshake) do not pollute bins. Bins collecting illegal or default hits are signals to investigate, not noise to filter away silently.
- Merge coverage across tests, seeds and configurations with a consistent coverage database hierarchy; record the tool version, options, code coverage settings and DUT revision alongside the database.
- Remember that coverage collection itself must be reviewed: a coverpoint whose expression is constant, wrong-width or sampled at the wrong phase can show 100% or 0% regardless of stimulus.

### Code coverage, assertion coverage, formal coverage and mutation coverage

Functional coverage answers "did the planned scenarios occur?" It is only one family of metrics. Each family has a distinct role and blind spots.

#### Code coverage

Code coverage is measured automatically on the RTL (or testbench code) and reports which implementation structures were exercised. Typical metrics:

| Metric | What it measures | Blind spot |
|---|---|---|
| Line / statement | Statements executed | A line can execute with one trivial value; missing branches not seen |
| Branch | Each control-flow branch taken | Branch may execute without meaningful downstream effect being checked |
| Condition / expression | Sub-expressions evaluated to both true and false (short-circuit sensitive) | Tool-dependent definitions of "sensitised" and masking; not a scenario guarantee |
| FSM state and transition | States visited, transitions taken | Transitions implied by illegal states or reset paths may be unreachable; transition coverage definitions vary |
| Toggle | Bits that changed 0→1 and 1→0 | Toggling is not functionality; data-dependent values may need sequences random rarely reaches |
| Assertion coverage (tool) | Assertion attempts, real successes, failures | Depends on which assertions are present; vacuous passes and disabled assertions distort meaning |

Code coverage's strength is finding untested **implementation**, including defensive logic, error branches and state transitions the plan forgot. Its weakness is that it says nothing about whether the specification was verified: dead or redundant code, default branches and defensive checks inflate or deflate the denominator, and executing every line with poor checking still passes broken data. Use code coverage as a **gap finder** for plan completeness, not as proof of functional coverage. Reviewing uncovered code line by line is how teams discover missing features, unreachable logic and dead code to remove or justify.

Code coverage exclusions are especially sensitive. Excluding a line or branch because it is only reachable in an unsupported configuration is legitimate if the configuration matrix is documented; excluding a branch because it is "hard to hit" is hiding a hole. Where possible, use formal unreachability proofs, synthesis/constant propagation evidence, or both, and record each exclusion with the exact object ID and reason.

#### Assertion coverage and vacuity

Assertions provide two kinds of evidence: they **check** behaviour, and their activity can be **covered**. A \`cover property\` checks that a scenario occurs at least once and records a hit for closure. In addition, simulators report per-assertion metrics such as attempts, real passes and failures; some tools separate vacuous successes (antecedent never true) from non-vacuous successes. These metrics help answer whether an assertion actually observed the traffic it was written for.

Three pitfalls:

- **Vacuous passes:** An implication \`req |-> ack\` succeeds vacuously whenever \`req\` is never asserted. Track non-vacuous successes and cover the antecedent or scenario; otherwise a suite of "passing" assertions can be verifying nothing.
- **Disabled assertions:** \`disable iff\` resets or mode guards can suppress checks for most of a run. Make sure reset release and mode transitions are covered and that assertions are re-enabled in the intended configurations.
- **Assertion coverage is not a goal in itself:** pushing every assertion's attempt count high does not replace scenario coverage or end-to-end data checking; it demonstrates that the check was exercised.

~~~systemverilog
// A cover property records that the scenario happened; a separate assert checks legality.
property p_dma_abort_completes;
  @(posedge clk) disable iff (!rst_n)
  dma_abort_req |-> ##[1:16] (dma_idle && !dma_axi_arvalid && !dma_axi_awvalid);
endproperty
a_dma_abort_completes : assert property (p_dma_abort_completes);
c_dma_abort_completes : cover property  (p_dma_abort_completes);

// Cover the antecedent alone so vacuity can be detected in assertion coverage reports
c_dma_abort_req : cover property (@(posedge clk) disable iff (!rst_n) dma_abort_req);
~~~

The bound \`##[1:16]\` encodes a specified maximum abort latency; changing it changes both the assertion and the covered scenario. Note that \`cover property\` reports a hit when the whole property matches within the observation window; unbounded liveness (\`s_eventually\`) may not yield useful finite-window coverage in simulation, so prefer bounded forms where the spec provides a bound.

#### Formal coverage, reachability and vacuity

Formal verification contributes different evidence than simulation. For each property, a formal engine reports status such as **proven** (unbounded proof), **falsified** (counterexample trace), **bounded** (no failure found up to a depth), or **inconclusive/unknown**. For each \`cover\` directive, it reports **reached** (with a trace) or **unreachable** (which can prove a state or scenario impossible), or remains inconclusive due to capacity.

Planning implications:

- **Cover reachability is mandatory** for formal features: a proven assertion whose antecedent is unreachable is vacuously true. Plan \`cover\` properties for important scenarios and transitions; a cover that is proved unreachable may itself be a bug or a sign of over-constrained assumptions.
- **Assumptions are constraints on the environment.** Every \`assume\` must be justified by the specification or protocol standard, reviewed, and tied to a plan feature. An inconsistent or over-constrained set of assumptions can make every assertion prove vacuously; use cover checks and assumption-consistency checks to detect this.
- **Unbounded proof is stronger than bounded proof.** Bounded results at depth N are useful evidence but must be reported with the bound and engine configuration; they are not full proofs.
- **Formal coverage of RTL structure or mutations** is tool-dependent (formal-based code coverage, unreachability analysis, mutation apps). Where used, record which tool, version, setup and results; do not equate tool-specific "formal coverage" numbers with proof of all features.

#### Mutation coverage

Mutation testing evaluates the **bug-detection sensitivity** of the verification environment. A mutation tool modifies the RTL in small, systematic ways (fault injection): replace an operator (\`+\` with \`-\`, \`&\` with \`|\`), negate a condition, force a signal to 0 or 1, change a constant or comparison, swap assignments, delete a branch or state transition, or perturb a handshake. Each mutated design is simulated against the testbench and coverage/checking infrastructure. A mutant is **killed** if the regression fails or a checker flags it; **survived** if all tests pass; it may be **equivalent** if its behaviour is functionally identical to the original (no test can distinguish it).

Mutation score = killed / (total mutants − equivalent mutants) is a measure of how well tests and checkers detect plausible bugs. It catches weaknesses that coverage numbers miss: for example, tests may hit a bin but a scoreboard may not compare that field, or an assertion may be missing for a protocol rule so a handshake mutant survives.

Practical notes:

- Mutation testing is expensive (many simulation runs) and is usually applied to high-risk blocks or sampled mutant sets / formal-assisted mutation with tools that support it.
- Surviving mutants require triage: missing test scenario, missing/weak checker, equivalent mutant (requires justification), or uninstrumented/unsupported construct.
- The result is only as good as the mutant operators and test set used; record tool/config and treat the score as a **relative confidence indicator**, especially for checkers rather than as a universal signoff percentage.
- Mutation can also be applied to checker/assertion validation: inject protocol violations into a model or force signals to confirm assertions fire as intended, which addresses the "who checks the checker?" problem.

> **Quick check:** A block reports 100% line coverage, 95% branch coverage, 100% functional coverage of its covergroups and all assertions passing. The block has a bug on a never-tested input combination that corrupts one upper address bit. Which metric families could have exposed it? **Answer:** Functional coverage could have exposed it if the plan's covergroups included a cross of address bits/regions and burst types that encoded the missing combination — 100% only means all *defined* bins were hit, not that the model was complete. Code coverage might reveal unhit conditions or branches related to that bit if the corruption depended on an untested control expression, but not necessarily. Mutation testing that flips the upper address bit and tests whether the scoreboard catches data delivered to the wrong address could have revealed both the missing scenario and/or the weak address checker. Formal properties on address stability/mapping could prove or refute legality. The right response is to review the coverage model against the address specification and the scoreboard for address checking, add the missing scenario and check, and not treat the existing percentages as proof of correctness.

## Traceability in practice

### The traceability matrix

A traceability matrix is the operational backbone of planning. Rows are features (or requirements); columns are the plan artefacts: test intents, tests, checkers, coverage items, formal properties, bug IDs, waiver IDs and result status. In practice, most teams keep it as a spreadsheet or import plan data from YAML/CSV into a dashboard, while larger organisations use requirements management or verification planning tools. Regardless of format, the matrix must be:

- **Identifier-based:** \`F-...\`, \`TI-...\`, \`T-...\`, \`CHK-...\`, \`COV-...\`, \`BUG-...\`, \`WAIV-...\`, so links are unambiguous in test names, coverage comments, logs and bug reports.
- **Bidirectional:** sorted by feature for gap analysis; also viewable by test to see which features a test supports; by coverage item to see why it exists; and by result to see evidence.
- **Versioned and dated:** each plan release corresponds to a specification baseline and RTL revision; changes are reviewed, not silently edited.
- **Status-aware:** planned, implemented, running, passing, failing, blocked, waived, closed, with owner and dates.

Example excerpt for the DMA block at a mid-project review:

| Feature | Risk | Intents (planned/impl) | Tests passing | Checkers | Coverage item | Status |
|---|---|---|---|---|---|---|
| F-DMA-001 single-beat copy | 15 | 2 / 2 | 2 / 2 | Scoreboard, status/interrupt checks | \`cp_len.single\`, \`x_resp_len\` | Verified |
| F-DMA-002 INCR bursts and 4 KB split | 20 | 4 / 4 | 3 / 4 | AXI assertions, 4 KB checker, scoreboard | \`cp_len\`, \`cp_off\`, \`x_resp_len\` | Open: page-edge test failing on split boundary |
| F-DMA-004 interrupts | 12 | 3 / 2 | 2 / 3 | RAL mirror, interrupt assertions | \`cp_irq_event\`, \`x_event_mask\` | Open: masked-error combination missing |
| F-DMA-005 AXI error abort | 20 | 4 / 3 | 3 / 4 | Error-aware scoreboard, abort assertion, no-false-completion | \`x_resp_len\` (errors), \`cp_error_beat\` | Open: DECERR mid-burst test not written |
| F-DMA-006 scatter-gather chain | 20 | 3 / 2 | 2 / 3 | Descriptor scoreboard, formal invariants | \`cp_chain_len\`, formal covers | Open: long-chain random sequence pending |
| F-DMA-008 arbitration fairness | 16 | 2 / 1 | 0 / 2 | Formal mutex/work-conserving/fairness, random contention | Formal covers, \`x_contention_channel\` | Open: fairness proof bounded only |

This view immediately exposes where effort is needed. It is far more actionable than a single overall coverage percentage because it shows *which feature* is open, *what kind* of evidence is missing, and *who* needs to act.

### Gap analysis and orphan checks

Run these checks at every plan review and before coverage closure:

| Check | Question | Typical action |
|---|---|---|
| Orphan features | Features with no test intent, no test, or no coverage mapping | Create intents/tests or mark out of scope with review |
| Orphan tests | Tests not mapped to any feature or intent | Map them if useful, or retire them to keep regression lean |
| Unchecked intents | Intents whose tests have no relevant checker or only generic pass criteria | Add scoreboard/assertion checks; define pass criteria |
| Unmapped coverage | Covergroups/bins with no feature reference | Remove, or document as informational and exclude from goals |
| Missing coverage | High-risk features with no functional/assertion/formal coverage item | Build coverage model from spec; add covers for formal |
| Spec ambiguities | Decisions not logged or not reflected in features/tests | Escalate to architect; update plan and affected items |
| Known bugs without tests | Fixed bugs lacking a regression test targeting the class of bug | Add bug regression test and extend coverage/checkers |
| Waivers without expiry | Waivers/ignore bins lacking approvee, rationale or review date | Re-review and remove or renew |
| Stale results | Plan items linked to results from older RTL/config or with checking disabled | Re-run on current RTL with standard regression settings |
| Unrun configurations | Configurations/parameters in scope but absent from regression | Add to regression configs or remove from scope explicitly |

A simple audit can be automated even with spreadsheets and scripts: count features with zero tests, intents with zero coverage IDs, bins with no feature tag, and tests whose pass criteria mention no checker. The DMA table above shows how to see these at a glance.

### Change control: when the spec or RTL changes

Plans must survive change. A specification change (new mode, changed burst rule, added error response) flows through the chain: update feature list and spec reference, add or adjust test intents, extend constraints and sequences, update/add checkers and assertions, add coverage bins, update the verification plan baseline and risk scores, then re-run impact analysis on exclusions and existing waivers. An RTL change (new microarchitecture, changed pipeline latency, changed internal state) triggers a review of which checks and assertions depend on the changed logic, and whether previously proven formal properties remain valid.

Keep changes visible with a **plan change log**: date, author, spec change reference, affected features/tests/coverage/checkers, review approval and status. At signoff, the report must state the exact RTL revision, specification baseline and plan revision it covers, so that any later delta is measurable. If a late spec change arrives, resist the temptation to silently add one test and keep the old baseline; either include the change in the current signoff scope with evidence or explicitly record it as deferred with owner and risk.

### Planning for formal, emulation and software evidence

A verification plan that lists only simulation tests misses major evidence sources. Give each method explicit plan items:

- **Formal features:** list the property group, assumptions, proof bounds/engines, cover directives, abstraction used (if any), owner and status (proven/falsified/bounded/inconclusive). Plan reviews of assumptions. A formal property is an intent whose "test" is the proof engine and whose coverage includes cover properties and vacuity checks.
- **Emulation/software features:** list software workloads, boot milestones, driver scenarios, emulator configurations, transactors and checkers, snapshots and pass criteria (console output, scoreboard, register checks). Plan the host/emulator split and the regression slots. Distinguish emulation evidence from simulation evidence in the traceability matrix.
- **Static and low-power checks:** list lint, CDC/RDC, constraints, power-intent checks and the review process for waivers; map structural rules to features where relevant (reset domain crossing, isolation cells).
- **Gate-level simulation:** state which features justify GLS (reset/X, scan/test modes, timing-critical paths, power-aware simulation) because GLS is slow and usually runs a small directed set with timing checks, not full random.

### Planning the regression and testbench infrastructure

Even a perfect feature plan fails if the regression infrastructure cannot run it. Planning must include:

- **Test tiers:** smoke (fast subset, run on every check-in), nightly (full constrained-random seeds and configurations), weekly/soak (long runs, GLS, emulation batches), and signoff (frozen RTL, full seeds, all configurations, all coverage merged).
- **Compute and runtime budgets:** estimate per-test runtime, regression wall time with parallelism, licence availability, emulator slots. If nightly needs 14 hours and only 8 are available, the plan is not schedulable, so reduce, optimise or add machines before the crunch.
- **Configuration matrix:** which parameter sets, register modes, clock ratios, bus widths, memory sizes and tool modes are in scope, and which tests run under each. A 10-configuration matrix multiplies coverage databases and runtime; plan merge scripts and smoke coverage per configuration.
- **Seed management:** seed ranges and counts, logging of failing seeds, replay instructions, statistical visibility (how many seeds before saturation), and whether seeds are fixed for signoff reruns.
- **Triage rota and SLA:** who analyses failures each day, how failures are classified (DUT bug, testbench bug, spec ambiguity, environment/infra, known issue), how fast high-severity failures are escalated, and how flaky tests are handled.
- **Regression gating:** which failures block check-in or signoff; how excluded tests are tracked; how the regression dashboard links failures to plan IDs and bugs.

These infrastructure items belong in the plan because they affect whether planned evidence can actually be produced.

## Working with the DMA example: from plan to coverage model

To make the planning workflow concrete, here is a compact end-to-end slice of the DMA block plan.

**Plan slice:** F-DMA-002 (INCR bursts and 4 KB splitting) has risk 20 (severity 5 × likelihood 4). It has four test intents:

1. **TI-DMA-002-A (boundary lengths):** Bursts of length 1, 2, 4, 8, 16, 17, 32, 64, 128, 255 and 256 from aligned and unaligned start addresses; destination data must match source byte-for-byte and AXI protocol assertions must pass.
2. **TI-DMA-002-B (4 KB edges):** Bursts whose start address plus size times length reaches, falls one beat short of, or crosses a 4 KB page boundary; AXI bursts must be split at the boundary or the request rejected per spec, never issued as a single illegal cross-boundary INCR.
3. **TI-DMA-002-C (random burst mix):** Constrained-random length, start offset, burst size and channel across thousands of transfers with scoreboard and 4 KB checker active.
4. **TI-DMA-002-D (error on boundary):** Error response injected on the first beat after a split or on the final beat before a boundary; abort/status behaviour per spec.

**Checkers:** AXI protocol assertions bound to the DMA master interface (handshake rules, stability, write strobes, response matching, burst legality); synthesizable AXI4 4 KB boundary checker; end-to-end reference scoreboard for data; status/interrupt/scoreboard checks that no transfer is reported complete after an error; end-of-test checks for outstanding transactions.

**Coverage items:**

- \`cp_len\`: single, short (2–4), medium (5–16), long (17–255), max (256).
- \`cp_off\`: aligned, near-edge, other.
- \`x_offset_len\`: cross of offset class and length class showing that boundary-sensitive combinations were sampled.
- \`cp_resp\` and \`x_resp_len_chan\` ensuring errors were seen across lengths/channels.
- A \`cover property\` for clean 4 KB-split bursts if the tool/plan defines a split event; alternatively a coverpoint sampled by the monitor's \`split_seen\` flag.
- Code coverage on the burst-splitting logic with review of any uncovered branches.
- Optional formal cover for the "address plus burst crosses boundary" condition in a formal harness, with an assertion that no single AXI burst crosses a page.

**Regression:** smoke tier has one single-beat and one short burst test; nightly tier runs directed boundary tests plus \`dma_random_burst_seq\` with 200 seeds across 3 configurations; signoff tier runs 2,000 seeds on frozen RTL and merges coverage.

**Closure:** page-edge failure at seed 4711 exposes a DUT bug where a burst ending exactly at a 4 KB boundary incorrectly splits or drops the final beat; fixed in RTL, regression test added, coverage confirms the exact-boundary bin hit; exclusions none for this feature.

**Signoff evidence:** traceability row F-DMA-002 links to all four intents, passing regression runs with seed lists, assertion summaries, coverage database IDs, the fixed bug ID and its regression test. The report can show a reviewer exactly why F-DMA-002 is considered verified, and what residual risk remains (for example, only burst sizes 0–3 were configured because wider data paths are out of scope for this product variant, documented in the scope section).

This slice illustrates the level of detail expected for each high-risk feature. Medium- and low-risk features can be lighter but should still have intents, checks, coverage mapping and evidence.

## Regression strategy, triage and bug management

### Regression tiers and seed strategy

A regression is not simply "all tests whenever possible". Different tiers answer different questions and run on different cadences. A typical structure:

| Tier | Trigger / cadence | Contents | Runtime target | Pass criterion |
|---|---|---|---|---|
| Smoke / sanity | Every RTL or testbench check-in, before merge | Fast directed tests for core features, reset/boot, register sanity, one seed per key random test | Minutes | 100% pass; failure blocks merge |
| Feature / nightly | Nightly on latest RTL and testbench | All directed tests, constrained-random with seed sweeps, all in-scope configurations, formal regression batch | Hours (fits overnight) | No unexplained failures; bug tickets filed and triaged |
| Weekly / soak | Weekly, or before milestones | Extended seed sweeps, long stress sequences, reset/error injection campaigns, GLS subset, emulation runs | Many hours / weekend | Stability evidence; failure trends reviewed |
| Signoff / closure | Frozen RTL, release candidate | Predefined seed list and full configuration matrix, all tests, formal proofs and covers, GLS, emulation/software tests, coverage merge | Scheduled campaign | All criteria in the signoff plan met |
| Bug-fix verification | Per bug fix | Targeted regression test reproducing the bug plus affected feature tests | Minutes to hours | Original failing scenario passes; no regressions in related tests |

**Seed strategy.** Constrained-random tests are only as valuable as the diversity of stimulus they generate. Define seed policy explicitly:

- Each random test has a deterministic seed, logged in every result so failures can be replayed exactly.
- Smoke uses a small fixed set of seeds to catch gross breakage predictably.
- Nightly rotates or sweeps new seeds plus keeps known "bug-hunting" seeds that historically found failures; do not discard seeds that found bugs.
- Signoff runs a large agreed seed range on frozen RTL and records the exact seeds and simulator versions.
- When new seeds stop producing new coverage hits or failures, the random test has saturated on its current constraints. Adding more seeds of the same test rarely helps; instead change constraints, add scenario-specific tests or extend the coverage model.
- Distinguish seeds for stimulus randomisation, testbench configuration randomisation (for example roulette weights, disabled sequences) and simulator random seed; all belong in the result record.

**Configuration matrix.** If the design has parameters, bus widths, register modes, clock ratios, security states or memory sizes, the plan must state which configurations are verified and how coverage from different configurations is merged. Testing every test in every configuration usually exceeds compute budget, so use a planned matrix: smoke on a representative configuration per mode, full regressions on the primary configurations, and targeted tests for configuration-specific features. Record the matrix in the plan; an untested configuration is out of scope only if explicitly declared and accepted.

**Parallel execution and compute.** Regression wall time is total test runtime divided by available parallel slots, plus overheads for merging coverage, copying databases and re-running failures. Plan capacity against the nightly window. Keep tests independent (no shared state files or fixed ports), make data paths per-run unique, and clean up coverage directories. Long tests should be able to checkpoint or be sharded by seeds. Make regression launching scripted and reproducible: version-controlled scripts, pinned simulator/tool versions, exact test lists, coverage options identical across runs, and logs stored per run with a manifest.

### Coverage collection and merging

Regression is also the evidence pipeline for coverage. Rules for trustworthy coverage data:

- **Collect with checking enabled.** Never run a coverage-only configuration with assertions disabled, scoreboards removed or checks downgraded unless the output is explicitly labelled "stimulus coverage only" and never used as signoff evidence. Coverage collected without checking can show that stimulus occurred but says nothing about whether behaviour was correct; worse, attribute it to verification completion.
- **Keep testbench coverage separate from RTL coverage.** Functional covergroups may live in the testbench and sample interface transactions; code coverage should be measured on the DUT unless testbench code coverage is a separate maintenance goal. Mixing them makes numbers meaningless.
- **Merging requires identical model definitions.** Covergroup type names, bins, crossing structure, \`option\` values that affect bin definition (such as \`at_least\`, \`auto_bin_max\`) and sampling semantics must match across tests and configurations. Changing covergroups mid-project invalidates merges unless all databases are regenerated.
- **Record run metadata.** For each coverage database, know the RTL revision, testbench revision, configuration, simulator/tool version, seed, coverage options, tests included, exclusions applied, and timestamp.
- **Review exclusions separately from raw coverage.** Store exclusions in a versioned file or tool database with reasons and approvals; report raw coverage and post-exclusion coverage separately so reviewers can see what was excluded.
- **Assertion and coverage status alongside code coverage.** Merge assertion attempt/success/failure data and \`cover property\` hits, and track vacuity and disabled coverage.

### Regression triage: classifying failures

Fast, disciplined triage is the core of night-to-night progress. Every failing test needs a classification, an owner and a tracked item; "investigate later" without a ticket is how regressions rot. A practical triage workflow:

1. **Reproduce in isolation** with the logged seed, configuration, tool version and test command. Check the log for infrastructure failures first (licence, missing file, compile error, disk full, timeout).
2. **Classify the failure** using consistent categories and route to the right owner.
3. **Preserve evidence:** failing seed and command, log snippet, wave or coverage database if relevant, reproducibility rate.
4. **File or update a bug** with severity, feature/test intent link, failing scenario, first failing RTL revision (regression point), and whether it is new or previously seen.
5. **Fix or stabilise:** DUT bugs go to design with a targeted test; testbench bugs are fixed and regression-tested against the testbench itself (ideally with known-good DUT snapshots or checker self-tests); spec ambiguities go to the architect and decision log.
6. **Verify and close:** rerun the original failing seed, related feature tests and smoke; add the seed or a directed variant to the permanent regression if it found a real bug; record root cause and fix revision.

| Category | Typical causes | Owner | Action |
|---|---|---|---|
| DUT functional bug | Wrong data, protocol violation, missing status/interrupt, FSM stuck | Design engineer plus verification owner | Fix RTL, add regression test, coverage and assertions, rerun affected features |
| Testbench bug | Wrong expected value, race, bad constraint, scoreboard ordering bug, test writing outside legal protocol | Verification owner | Fix testbench, validate checker, rerun whole regression; consider why checker/test was wrong |
| Spec ambiguity / spec bug | Actual and expected behaviour both arguable from spec | Architect plus verification lead | Decide and record; update spec/plan, tests, assertions, coverage; notify designers and software |
| Environment / infrastructure | Licence, disk, simulator crash, broken script, NFS timeout | Infrastructure / verification lead | Fix environment, rerun; distinguish from DUT failures |
| Known / waived failure | Previously analysed bug with accepted waiver or scheduled fix | Verification lead / signoff board | Track waiver id, expiry; ensure waiver is allowed in current tier |
| Flaky / non-deterministic test | Timing or ordering race in testbench, shared resources, uninitialised state, simulator seed sensitivity | Test owner | Treat as a real defect in test or model until proven otherwise; do not simply retry until pass |

**Handling flaky tests.** A test that passes on retry is not "fixed". Flakiness can hide a real DUT race, a testbench race (for example sampling before update, event ordering assumptions, mailbox races) or environment contention. Capture the failing run, check whether the DUT occasionally violates an assertion or produces different output, minimise and fix. If a flaky failure is truly a testbench issue, record it and fix the testbench; never allow automatic re-run-to-pass to cover an unexplained failure in signoff evidence.

**First-failure triage and prioritisation.** When a regression shows many failures, look for the earliest failing tests and common root causes (a single RTL or testbench change often breaks many tests). Group failures by signature to avoid duplicate tickets. Prioritise by severity and risk rating, and check whether the failure blocks other testing (for example environment bring-up or clock/reset tests).

### Bug lifecycle and metrics

A bug tracker is part of the verification system. Minimum fields: ID, title, description, reproduction steps/seed/command, RTL and testbench revision, severity, priority, feature ID(s), affected tests, status, owner, dates opened/closed, root cause, fix revision and regression test reference. Severity reflects impact (data loss, deadlock, security, wrong output under specific conditions, cosmetic); priority reflects scheduling. Document severity definitions once and apply them consistently.

Useful metrics and how to read them:

| Metric | Definition | Healthy use | Misuse / red flags |
|---|---|---|---|
| Plan completion | Weighted or counted verified features / intents / checks / coverage items | Tracks real closure against plan | Counting implemented tests as verified, or treating unimplemented features as excluded |
| Regression pass rate | Passing tests or runs / total executed | Should reach and hold 100% on useful tests | High pass rate with weak checkers or skipped tests; flaky failures ignored |
| Bug discovery rate | New bugs per week or per coverage trend | Rising early, tapering as design matures; a late spike signals risk | A flat-zero rate from day one suggests weak stimulus/checking; a spike near signoff is a schedule alarm |
| Bug fix / closure rate | Bugs closed per week, open vs resolved trend | Closure keeps pace with discovery; high-severity bugs close quickly | Large accumulation of open high-severity bugs near milestone |
| Reopened bug rate | Bugs reopened after being marked fixed | Low; causes analysed for process improvement | High reopen rate means weak fix verification or unclear expected behaviour |
| Time to diagnose/fix | Time per bug phase | Decreases as debug infrastructure improves | Growing backlog of stale bugs |
| Coverage trends | Functional, code, assertion, formal coverage over time | Rising toward targets with holes being explained | Flat plateau with higher seed counts; coverage rising by exclusion edits only |
| Escape analysis | Bugs found later than the phase where they should have been caught | Feeds new tests, checkers, coverage and plan updates | Ignoring escapes and repeating the same class of gap |

**Bug discovery curve:** Early in a project, finding many bugs is good news — it means verification is reaching real problems while fixes are cheap. As the design matures, discovery rate should fall while fix/closure catches up. A curve that has not started falling by late closure, or a sudden spike after RTL freeze, indicates either late integration, insufficient earlier coverage, or instability from late changes. Do not use bug counts as individual performance targets; use them to direct effort to risk.

### Checker validation: who checks the checker?

A regression that passes can still be blind. Plan for **checker validation** so that tests demonstrably fail when the DUT misbehaves:

- **Negative tests / fault injection:** deliberately inject protocol errors or wrong data (in a copy of the DUT or via error-injection agents) and confirm the assertion fires, the scoreboard reports a mismatch, or the test fails. For example, force \`awaddr\` to change while \`awvalid && !awready\` and confirm the AXI stability assertion fires.
- **Checker self-tests:** unit-test reference models against known vectors and corner cases; validate scoreboard comparison logic (field masks, expected queue ordering, error paths).
- **Vacuity and coverage checks:** ensure assertions are attempted, antecedents are covered, and scoreboards actually receive transactions (count checks, non-zero comparison counts). A scoreboard that never receives a transaction cannot fail.
- **Mutation tests:** selected RTL mutations check whether stimulus plus checkers kill injected bugs; surviving mutants point to missing scenarios or checks.
- **Testbench equivalence / known-good runs:** when changing the testbench (agents, scoreboard) rerun a known set with previously failing seeds to confirm the testbench still catches old bugs. Keep a small regression of historical bug reproductions.

These activities belong in the verification plan as items with owners and evidence, because "all tests pass" is only meaningful if failures would have been detected.

> **Quick check:** Overnight regression shows 100% pass (2,000 seeds) and coverage increased by 0.5%. The previous night had 5 failures, 3 of which were DUT bugs fixed yesterday. What checks should happen before celebrating? **Answer:** Verify the three bug fixes have targeted regression tests and that the original failing seeds now pass; check that none of the fixes weakened checks, disabled assertions, shrunk constraints or excluded tests; confirm the regression ran the same test list and configurations (no silently dropped tests); review what the 0.5% coverage increase actually hit and whether new bugs appeared elsewhere; and ensure failures from the previous night were all classified and closed, not suppressed. A pass after fixes is expected, but the evidence must come from a regression whose sensitivity has not been reduced.

## Coverage closure

### The closure loop

Coverage closure is the iterative process of comparing achieved coverage against the plan's goals, explaining every unmet item, and taking justified action until the gaps are either closed with new verification or explicitly and credibly excluded. It is a loop, not a single end-of-project crunch:

~~~text
 Define coverage goals from features/risk
              │
              ▼
 Run regressions with checks enabled ──► Merge coverage
              │                             │
              │                             ▼
              │                   Analyze holes and low coverage
              │                             │
              │            ┌────────────────┴─────────────────┐
              │            ▼                                  ▼
              │   Coverage hole is real                 Hole is not real/needed
              │   1. Missing stimulus/test              A. Coverage model bug/missing bin
              │   2. Constraint prevents hit                  ──► fix model, rerun
              │   3. Checker/antecedent coverage issue        B. Unreachable/infeasible
              │        ──► add/fix tests, constraints,            ──► prove or document,
              │            checkers; rerun                       exclusion with approval
              │                                                   C. Out-of-scope config/mode
              │                                                       ──► scope decision, waiver
              ▼
   Re-run, re-merge, review trend ──► goal met & all holes dispositioned?
              │
              ▼
          Closure review sign-off
~~~

Closure should be reviewed on a regular cadence (weekly or at milestones), not left until the end. Early review raises coverage-model issues early, exposes requirements gaps while there is time to add tests, and gives management an honest view of progress.

### Classifying coverage holes

When coverage is below target, every significant hole needs a disposition. "Hole" means an uncovered bin, cross bin, transition, uncovered RTL line/branch/condition/toggle/FSM item, unreached cover property, failing/unattempted assertion, or unproven/unstarted formal item. Use a consistent taxonomy:

| Hole class | How to recognise it | Required action | Evidence to record |
|---|---|---|---|
| Missing test / missing scenario | Legal, reachable scenario not driven; often found from spec review or uncovered RTL branch | Write directed test, extend sequence library, or add constrained-random scenario; map to feature | New test, passing result, new seed, coverage hit record |
| Constraint blockade / stimulus bias | Random test does not hit a legal combination because distribution, constraint ordering or configuration blocks it; e.g., cross of two rare values | Adjust constraint distributions, add inline constraints or knobs, create scenario-specific test, increase seeds only if the scenario is reachable | Constraint change, before/after distribution or hit count, runtime impact |
| Sampling / coverage-model bug | Bin impossible or incorrectly defined (wrong expression, width, guard, clock event, sample before update, dead covergroup never instantiated, wrong \`iff\`) | Fix covergroup, sampling point or testbench; rerun full regression to regenerate coverage | Model fix commit, review note, regenerated databases |
| Missing mapping | Coverage exists but is linked to wrong feature or has wrong bins after spec update | Update plan mapping and model; re-review | Updated traceability row and coverage comment |
| Unreachable / defensive / dead RTL | Line/branch/FSM arc cannot occur under legal inputs or is tied off for this configuration; or RTL contains genuinely dead code | Prove unreachability via formal/structural analysis or detailed justification; remove dead logic where safe; exclude unreachable items with evidence | Formal unreachability report/logic proof, synthesis/config tie-off reference, exclusion record |
| Out-of-scope configuration / mode | Feature belongs to a product variant, test mode or parameter not in scope for this signoff; e.g., optional debug feature disabled by build | Confirm scope in plan and configuration matrix; exclude with architect/lead approval; verify access control prevents accidental use | Scope reference, exclusion record, approver |
| Checker/antecedent not exercised | Assertion never attempted or only vacuous; cover property for key scenario never hit; scoreboard receives nothing | Check stimulus reaching the block/mode, reset/disable conditions, bind connections; fix testbench or add scenario; validate non-vacuity | Attempt count, cover hit, non-vacuous pass count |
| Formal inconclusive / uncover reachability | Property bounded/inconclusive; cover unreachable or bounded; assumption over-constrains | Increase engines/time, refine abstraction or constraints within spec, break property into lemmas, prove covers; document bounds or obtain unreachability proof | Tool reports, engine settings, proof bounds, assumption review |
| Tool / merge artifact | Coverage missing because database not merged, wrong hierarchy/testbench name, version mismatch, simulation aborted before write | Fix merge script/config, rerun affected test, verify database completeness | Merge log, run manifest, rerun coverage report |

The disposition order matters: **first assume the hole reflects a real unverified scenario until proven otherwise**. Reach first for new tests or constraints; use exclusion only when the evidence supports it. Teams that jump straight to exclusions accumulate risk invisibly.

### Practical techniques for hitting hard coverage holes

- **Reachability analysis first:** For an uncovered RTL branch or FSM arc, trace the enabling conditions. Sometimes a long counter or deep state sequence must be reached by a targeted preload/backdoor or a long test; sometimes the condition is genuinely impossible and the RTL is defensive. For unreachable-state proofs, run formal reachability from reset with realistic assumptions or check synthesis/tie-offs.
- **Backdoor seeding and state injection:** For deep states, testbenches sometimes use backdoor register/memory writes or force/release on internal state to start near the scenario (for example preloading a FIFO or configuration register). This is legitimate for *stimulus setup* if the subsequent scenario and checking are realistic and documented, but it must not replace verification of the normal path into that state. Plan such tests explicitly; they do not cover the skipped transition itself unless the state was reached legitimately in another test.
- **Constraints: solve versus randomise:** Use \`rand\` constraints, \`dist\` distributions, \`solve ... before\` ordering, \`foreach\` loops for arrays, and explicit scenario knobs. Remember a constraint that makes a combination impossible must be separated or disabled for the test intended to cover it; add named \`constraint_mode\` switches or per-test inline constraints rather than globally relaxing legal rules. Keep illegal configurations unreachable; use negative tests for error cases.
- **Directed helpers for random gaps:** When a legal cross combination is statistically rare, add a directed "corner seed" or a small scenario test, or bias the constraint for a dedicated coverage test. Do not distort the main random test so much that realistic traffic disappears; keep both.
- **Sampling at the right place:** If a bin never hits despite stimulus existing, check the covergroup instance lifecycle (is it constructed?), sampling event (is \`sample()\` called?), coverpoint expression width, \`iff\` guard, and whether the monitor publishes the transaction. Print or probe hits during debug; do not blindly add stimulus.
- **Cross dimensions and \`with\` filters:** Large crosses may contain many impossible combinations; use targeted crosses, \`ignore_bins\` for spec-illegal combinations (documented), and cross \`with\` expressions where tool support is verified. Review cross bin lists in reports, not just summary percentages.
- **Assertion antecedents:** A passing assertion may be vacuous; hit the antecedent via normal stimulus or covers. If an assertion's \`disable iff\` resets too broadly (for example disabling for an entire power-down mode that should still be checked), refine the guard and add scenarios.
- **Formal covers:** When simulation cannot reach a deep control sequence, formal may produce a trace for a cover property; real trace refinement can be turned into a directed simulation test. If formal proves a cover unreachable, that information feeds exclusion evidence and spec review.

### Exclusions, waivers and governance

Exclusions (also called waivers, holes exclusions, coverage waivers) are legitimate only when they are specific, justified, reviewed and temporary where appropriate. There is an important difference between:

- **Technical exclusion of an object that cannot be covered:** for example an unreachable defensive RTL branch proven unreachable under the verified configuration, or a bin for an illegal state excluded because the spec forbids it. This changes the coverage denominator (post-exclusion coverage) and must be recorded with proof.
- **Risk waiver for something verifiable but not verified (or not yet verified):** for example a low-severity feature deferred to a later revision, or a test gap accepted for this release with mitigation. This is not a coverage hole disposal that makes the coverage number 100%; it is a documented residual risk accepted by the signoff authority.

Both should be governed by a waiver/exclusion process:

| Governance element | Requirement |
|---|---|
| Specificity | Exact object: covergroup/bin/cross/transition, RTL file/line/branch/arc, assertion/property, formal cover. No wildcard blanket exclusions like "all unreachable in block" |
| Rationale | Why the item is unreachable or out of scope, with spec or proof references; not "hard to hit" or "no time" |
| Evidence | Formal unreachability proof, synthesis/tie-off report, scope/configuration reference, simulation experiment summary, or risk analysis for waivers |
| Approver | Named verification lead and designer/architect; independent reviewer for high-risk or safety/security items; signoff board for risk waivers |
| Review date / expiry | Waivers are revisited at milestones and before signoff; stale exclusions are re-reviewed |
| Traceability | Linked to feature, test, coverage item and bug where applicable; stored in version control or tool database with ID |
| Reporting | Raw coverage and post-exclusion coverage both reported; exclusion list included in verification report |

An example exclusion register entry:

~~~yaml
- id: EXC-DMA-0007
  type: coverage_exclusion        # coverage_exclusion or risk_waiver
  scope: code_coverage            # functional, code, assertion, formal, regression
  object: "src/dma/dma_arb.sv: branch 14 (default grant when no request)"
  feature: F-DMA-008
  reason: >
    Dynamic test with all channels idle never reaches the arbiter because the
    top-level DMA wrapper gates the arbiter clock enable when no channel is active.
    When the arbiter is enabled, at least one request is high, so the "no request"
    branch in arbitration logic is defensive and unreachable in this configuration.
  evidence:
    - "Formal unreachability run FRM-2026-11-03-04 (property p_arb_no_grant_unreachable, proven)"
    - "RTL review note: wrapper clock-enable condition dma_any_req"
  requested_by: "A. Verifier"
  approved_by: ["V. Lead", "M. Architect"]
  date: "2026-11-05"
  review_date: "2027-02-01"
  status: approved
~~~

Note what this entry does *not* do: it does not exclude the functional coverage bins for legal arbitration (those must still be hit), and it does not hide a missing test for the idle case; the idle state is covered in the wrapper/functional tests. An exclusion must always be checked against the feature list — coverage bins are only excluded for genuinely impossible objects, never because the test is inconvenient.

### Common coverage-closure anti-patterns

| Anti-pattern | What it looks like | Why it is harmful | Better practice |
|---|---|---|---|
| Coverage-driven testbench | Writing random constraints only to maximise hits, ignoring spec scenarios | Inflates numbers with unrealistic traffic; misses important interactions and error cases | Derive tests and coverage from features/spec; use coverage to find gaps |
| Fabricated samples | Calling \`covergroup.sample(...)\` with constants or simulated values from a testbench helper without real transactions; forcing coverage from scripts | Reports scenarios that never happened; fraudulent evidence | Sample only from monitors/real observed transactions and states |
| Disabling checks to pass | Commenting out assertions, excluding failing scoreboard checks, running with checking off to hit bins | Hides bugs and produces meaningless coverage | Keep checks enabled; fix RTL/testbench; document any debug-only exceptions |
| Scope creep by exclusion | Excluding every hard feature as "optional" or "out of scope" late in the project | Shrinks verified surface without signoff authority | Freeze scope early; any scope change requires approved change control |
| Unreachable without proof | Adding exclusions for RTL branches "assumed unreachable" with no analysis | May hide real bugs or dead code | Prove unreachability formally/structurally or keep as open hole |
| Bins for everything (auto-bin inflation) | Huge automatic bin counts or crosses with thousands of bins | Distorts percentages, hides important bins, wastes analysis and runtime | Explicit bins for meaningful values and targeted crosses |
| Weight/gaming options | Setting \`option.weight = 0\` or reducing \`at_least\` just to move the number | Removes accountability without changing verification | Set weights/goals from plan priorities and review changes |
| Stale coverage data | Merging old runs from older RTL/testbench or excluding tests that fail | Coverage no longer corresponds to what was verified | Regenerate from frozen revision; track manifests; rerun rather than reuse stale databases |
| Treating exclusion as verification | Marking a hole excluded and never revisiting | Residual risk forgotten | Distinguish exclusions from risk waivers; record and review waivers with expiry |

> **Quick check:** A team has 100% post-exclusion functional coverage. The exclusion file contains 120 entries, 80 of the form "bin not hit, feature not tested in this release". Is this coverage closure? **Answer:** No. The 80 "not tested" entries are risk waivers, not technical exclusions. They may hide real missing verification and must be reviewed and accepted by the signoff authority with residual risk recorded; they cannot simply be subtracted to claim 100% closure. Closure requires real tests or justified unreachability proofs for the holes; deferred features belong in scope/de-scope decisions, not blanket coverage exclusions.

### Coverage closure exit criteria

Coverage closure for a feature or block is complete when:

- All planned functional coverage items are hit (or each unhit item has an approved disposition with evidence), at the agreed \`at_least\`/goal levels.
- Code coverage meets agreed targets on the in-scope DUT configuration; every uncovered item is reviewed and either mapped to a real missing test, a model/merge fix, or an approved exclusion with proof.
- Assertions are attempted, non-vacuous where relevant, and passing; failing assertions are resolved; key scenario covers for assertions and formal are reached or explained.
- Formal properties are proven, or bounded with documented depth and justification; covers are reached or unreachable with review; assumptions reviewed for legality and consistency.
- Coverage was collected with all checks enabled from the frozen RTL, testbench and configuration set; the merged database and manifests are archived and reproducible.
- Exclusion and waiver registers are up to date, reviewed and signed; open coverage actions are closed or accepted in writing.
- No open high-risk feature lacks coverage or test evidence.

## Signoff criteria and the verification report

### Defining signoff criteria

Signoff criteria must be defined **before** the final crunch and tailored to the project's risk profile, technology, market and contract. A generic "100% coverage" is neither necessary nor sufficient. Write criteria as a checklist with measurable targets, evidence format and responsible owner:

| Area | Example criterion | Evidence |
|---|---|---|
| Scope and plan closure | All in-scope features (high risk 100%, medium/low per agreed target) have test intents implemented, tests passing, and traceable coverage; out-of-scope features explicitly listed and approved | Traceability matrix, plan revision, scope approval |
| Functional coverage | 100% of mandatory coverpoints/crosses/transitions hit at agreed \`at_least\`; all exceptions approved | Merged coverage report, exclusion register |
| Code coverage | Agreed block/branch/condition/FSM/toggle targets met on in-scope RTL; every uncovered item reviewed | Code coverage report with per-item dispositions |
| Assertion coverage | All planned assertions enabled in signoff regressions, passing with attempts and non-vacuous successes; covers hit; no unexplained vacuity | Assertion report, cover property results |
| Formal | All high-risk control properties proven or bounded with approved bounds; specs/assumptions reviewed; cover reachability achieved; inconclusive items accepted with rationale | Formal report, property table, assumption list |
| Regression | Signoff regression 100% pass on frozen RTL and agreed seed set/configurations; no unexplained failures; no skipped/unrun planned tests | Regression summary, test list, seeds, logs, manifest |
| Bug status | No open severity-1/critical bugs; high-severity bugs closed or explicitly waived by signoff board with mitigation; all bug fixes regression-tested; deferred bugs listed | Bug tracker snapshot, bug closure verification, deferred-bug register |
| Reset, X and GLS | Planned reset/initialisation checks, X-propagation tests and gate-level simulation subset pass on target netlist/config | GLS logs, X-check results, reset tests |
| Structural / static checks | Lint, CDC/RDC, constraints, low-power checks complete with waivers reviewed; no unexplained violations in changed logic | Static tool reports, waiver register |
| Emulation / prototype / software | Planned software bring-up milestones, driver/OS tests and emulation regressions pass with documented model limits | Emulation/software test report, configuration manifest |
| Regression quality | Checker validation/mutation results reviewed; no known check disabled without approval; flaky tests resolved or tracked | Checker validation report, disabled-check audit |
| Documentation and independence | Verification report complete, traceable, reviewed by someone other than author of key evidence where required; approvals recorded | Signed report, review minutes |

Criteria may differ by project (for example an automotive safety flow may demand independence, tool qualification and traceable requirements; a consumer SoC might focus on software readiness and coverage). They must also be **feasible and agreed** by all stakeholders before signoff; a criterion added in the final week after the data is known is unfair and usually impossible to meet honestly. Conversely, lowering a criterion to fit the data requires the same signoff authority's explicit decision, recorded with rationale.

### The verification report

The verification report (verification signoff package, tape-out verification report) is the auditable narrative and data package that lets reviewers reach a decision without re-running everything. Structure:

1. **Executive summary and recommendation:** scope verified, design/spec revisions, headline criteria and results, number of open bugs/waivers/risks, clear recommendation (approve, approve with conditions, defer) and key caveats.
2. **Scope and configuration baseline:** blocks/services and interfaces verified, specification and register-spec versions, parameter/configuration matrix, tools and versions, testbench versions, out-of-scope items with approval.
3. **Verification methodology:** levels and methods used (directed, constrained-random, assertions, formal, GLS, emulation, static), reuse from block to system, environment architecture summary, reference model and scoreboard coverage.
4. **Traceability and plan completion:** feature-level status, intents/tests mapping, plan changes since baseline, links to live tracker or matrix, gap dispositions. Include summary tables by risk and subsystem.
5. **Coverage results:** merged functional coverage by covergroup/feature, code coverage by metric and module, assertion/cover property results, formal coverage/reachability, exclusions applied (with references) and waivers accepted; clearly show raw versus post-exclusion.
6. **Regression results:** test counts, seed ranges, configurations run, pass/fail history, runtime, coverage collection settings, where logs and databases are stored, regression manifest hashes/revisions; flaky test status and skipped tests list.
7. **Bug summary and analysis:** counts by severity/status, discovery and closure curve, reopened bugs, deferred/known issues with workarounds or mitigations, root-cause trends and escape analysis, list of all waived critical/high bugs with rationale and signoff board decision.
8. **Signoff checks beyond simulation:** formal property status and assumptions; GLS results and any failures/waivers; reset/X verification; lint/CDC/RDC/low-power/constraints status; emulation and software bring-up status where in scope; security/safety evidence if applicable.
9. **Checker validation and quality assurance:** evidence that checkers/assertions are effective (negative tests, mutation results, checker self-tests), disabled asserts/exclusions audit, any known verification limitations.
10. **Residual risks, conditions and approvals:** open risks with severity/probability/owner/mitigation, conditions attached to approval (follow-up tests, silicon validation hooks), expiry for time-bounded waivers, and sign-off signatures/roles with dates.
11. **Appendices:** glossary, tool/script manifests, file locations, change log, reference documents (specs, standards, plans, exclusion registers, bug reports).

A report with raw, uninterpreted dashboards or a single coverage percentage is not sufficient. Every number needs its context: which RTL/config/tests, whether checks were enabled, what was excluded and why, and what remains open. If a reviewer cannot trace a claim in the executive summary down to specific evidence, the report is incomplete.

### The signoff review and decision

The signoff review is a meeting and a decision record, not a rubber stamp. A workable process:

- **Pre-review:** verification lead circulates the report and evidence index; reviewers sample traceability rows, check exclusion/waiver registers, verify coverage numbers against databases, check open bug list and criteria checklist. Reviewers may spot-check by re-running a small set of tests or querying the coverage database.
- **Review meeting:** walk through criteria one by one, focus on exceptions (failed criteria, open bugs, coverage holes, waivers, schedule/quality trade-offs), record questions and required actions. Design, architecture, software and management give inputs on risk and readiness.
- **Decision:** clear outcome with named approvers: **approve** (criteria met, residual risks accepted), **approve with conditions** (specific documented follow-ups with owners, dates and impact on other milestones), or **reject/defer** (criteria unmet, return to verification/design). Record dissenting opinions or concerns.
- **Post-decision actions:** file conditions and track to closure; archive the report, evidence and manifests; update the signoff register. If RTL, testbench, spec, constraints or configuration changes after signoff, perform **impact analysis** and **delta verification/re-signoff** for affected features, rerunning the relevant regression, coverage merge, assertions and formal checks. A bug fix is not automatically covered by old signoff evidence.

### Project health and early warning signs

Reviewers should look behind the headline numbers at these signals:

| Signal | What it may indicate | What to do |
|---|---|---|
| Zero or very few bugs found early in verification | Weak stimulus/checkers, tests not reaching interesting states, or too few random seeds | Review checker sensitivity, run fault injection/mutation, inspect assertion attempts and coverage, broaden constraints |
| Bug discovery rising steeply near signoff | Late RTL integration, unstable design, inadequate earlier closure, new features added late | Freeze RTL, triage severity, revisit schedule, add focused verification on changed logic |
| High functional coverage but low code coverage (or vice versa) | Coverage model too narrow or code paths untested by spec scenarios | Cross-check feature list vs coverage model and uncovered RTL; add missing tests/bins |
| Coverage flat while seeding increases | Random saturation or unreachable/ignored bins | Change constraints/create new scenarios; investigate plateaus at bin level |
| Many exclusions shortly before signoff | Holes being swept away under schedule pressure | Enforce exclusion governance; treat broad exclusions as risk waivers requiring signoff authority |
| Regression pass rate fluctuating, many retries | Flaky tests or unstable environment/RTL | Root-cause flakiness; never mask via rerun |
| Open high-severity bug backlog growing | Fix throughput or late discoveries | Escalate resourcing/prioritisation; do not sign off without board-approved waiver and mitigation |
| Tests passing with no assertions/checks in logs | Disabled checks, broken bind, vacuous properties | Audit enabled checks; require assertion summary in every regression |
| Verification report written only at the end | Planning/traceability decayed during project | Maintain live plan and evidence; review at milestones |

> **Quick check:** In the signoff review, the verification lead reports 100% functional coverage, 97% code coverage, zero open bugs, and a bug discovery curve that was flat for the last three months. Traceability shows three medium-risk features have no tests. What should the review board do? **Answer:** Do not approve on the headline metrics. The three medium-risk features are plan gaps and must be tested or explicitly de-scoped by the appropriate authority with risk acceptance. The flat bug curve plus missing tests should trigger a review of whether stimulus/checkers are weak on those features (possibly run checker validation/fault injection). The board can approve with conditions only if the gaps are closed or accepted with mitigation and owners; otherwise defer signoff until evidence exists.

### Tailoring signoff to project type

Signoff criteria are not one-size-fits-all. Examples of tailoring:

- **Small IP / FPGA block:** lighter documentation, focus on plan closure, functional/code coverage, regressions, lint; formal optional for control; signoff by verification and design lead. Still requires traceability and exclusions with rationale.
- **Large SoC:** multi-level evidence, formal for critical interconnect/coherency/security, emulation/prototype for software and stress, GLS subset, multi-team report with interface-level signoffs, board decision across hardware/software/validation.
- **Automotive / safety-related:** explicit requirements traceability, independence/confirmation measures, tool confidence/qualification records, detailed coverage and structural coverage (for example MC/DC-style analysis where required by the applicable standard), fault injection/error handling evidence, strict waiver governance and signed safety case inputs. Follow the applicable safety standard and organisational process; this lesson's generic checklist is only a starting point.
- **Security-sensitive IP:** formal properties on access control/secure debug, negative security tests, key/secret leakage and side-channel considerations, code review and security signoff in addition to functional verification.
- **Tape-out gate vs software release gate:** hardware signoff evidence may need to combine with software readiness, validation results, reliability qualification and manufacturing test readiness for product release; keep the verification signoff clearly scoped so it is not misrepresented as full product validation.

In all cases the principles are the same: define the evidence needed before the end, keep traceability alive, verify that checks can fail, explain every hole honestly, document residual risk, and let the signoff authority make an informed decision.

## Worked example: DMA block closure and signoff report

This section continues the DMA block example from earlier parts of the lesson. The block has twelve features (F-DMA-001 through F-DMA-012) with risk-based approaches, test intents, checkers, coverage items and a regression plan. We now follow it through closure and signoff.

### Planned targets and achieved results

The plan set these closure targets for DMA: 100% of high-risk features verified with passing tests; all mandatory coverpoints/crosses hit at \`at_least\` 1 (with \`at_least\` 3 for error responses across channels); 100% block and branch code coverage on the in-scope configuration (or approved exclusions for unreachable defensive logic); all AXI/abort assertions passing with non-vacuous successes; formal properties on arbitration and descriptor fetch proven or bounded with approved bounds; signoff regression passing on 3 configurations and 2,000 seeds; zero open high-severity bugs; all waivers approved.

At the closure review, the team presents:

| Area | Target | Achieved | Notes / dispositions |
|---|---|---|---|
| High-risk features (F-DMA-002, 004, 005, 006, 008 etc.) | All verified, all intents implemented | Verified after closure actions below | Specific closures listed in closure log |
| Medium-risk features | All verified; F-DMA-012 performance approach agreed | F-DMA-012 measured in emulation, results reviewed against agreed workload model | Performance criterion scoped: no absolute cycle guarantee, system-level calibration documented |
| Functional coverage | 100% mandatory coverpoints/crosses | 99.4% before closure actions; 100% after fixes/new tests and approved exclusions | Two covergroup model bugs fixed; one impossible cross bin excluded with spec justification; all error-response bins hit |
| Code coverage (in-scope config) | 100% block/branch, reviewed others | Block 100%, branch 98.7% raw, 100% with 3 approved exclusions, condition 96.2%, FSM 100% states/transitions, toggle 93.1% reviewed | Branch exclusions each backed by formal unreachability or tie-off proof; toggle gaps on address bits explained by memory map regions not populated in this configuration |
| Assertion coverage | All planned assertions attempted, non-vacuous, passing | 412 assertions enabled; 0 failures; 3 assertions had zero attempts and were fixed (bind/covers); all cover properties hit after adding abort/timeout tests | Vacuity and attempt counts reviewed |
| Formal | Arbitration mutex/work-conserving/fairness proven; descriptor FSM invariants proven; cover reachability achieved | 9/9 properties proven; 12/12 covers reached; 1 bounded property accepted (liveness under fairness assumption, bounded to depth 40 plus reduction argument documented) | Assumption list reviewed by architect; no over-constraint |
| Regression (signoff) | 100% pass, 3 configs, 2,000 seeds, frozen RTL | 1,998/2,000 initial; 2 failures triaged: 1 DUT bug fixed + regression test, 1 testbench race fixed; final rerun 2,000/2,000 pass plus 6 bug-regression tests | Seed 4711 DUT bug preserved in regression |
| Bugs | 0 open high/critical; deferred low listed | 0 open high/critical; 2 low deferred (debug counter saturation status, non-default DVT clock ratio display) with owners and workarounds | Deferred bugs accepted by signoff board |
| Waivers / exclusions | All approved, specific, evidence-backed | 3 code exclusions approved; 1 cross ignore bin documented in plan; 0 risk waivers for untested features | Registers attached to report |
| Checker validation | Fault injection / mutation sample demonstrates detection | 35 RTL mutants on DMA controller/arbiter/checker logic: 33 killed, 2 equivalent mutants justified; negative protocol tests fire assertions as expected | Surviving mutants triaged; one led to added scoreboard address check |
| Documentation | Report, traceability and manifests complete | Report v1.2, plan v2.1, coverage databases archived, regression manifests stored | Reviewed by architecture and software representative |

### Closure log: from holes to dispositions

The closure log captures the real work between initial closure review and final signoff:

| ID | Hole / finding | Class | Action taken | Result / evidence |
|---|---|---|---|---|
| CL-001 | \`cp_len.max\` (length 256) not hit | Missing test / constraint blockade | Root cause: random sequence capped length at 255 by constraint \`len <= 255\`; added directed max-length test and fixed constraint boundary in random sequence | Bins hit across 3 channels; directed test and updated random seed logged |
| CL-002 | Cross \`x_resp_len_chan\` error bins mostly empty | Missing test / error injection restricted | Error injection agent previously only injected SLVERR on single beats; extended error API and tests for DECERR and mid/max bursts; hit all legal error bins | Error tests added; \`illegal_bins\` zero hits; assertion no-false-completion validated |
| CL-003 | \`covergroup cg_burst\` reported 0% in regression despite tests passing | Sampling / testbench bug | Coverage subscriber was created with \`new\` but never connected to monitor analysis port; connected subscriber and sampled once per completed transfer | Coverage jumped to expected levels; duplicate-sampling check confirmed one update per transaction |
| CL-004 | Transition bin \`write_to_read\` in scatter-gather chain never hit | Missing scenario | Chain descriptor test never queued back-to-back write then read without idle; added scatter-gather multi-descriptor test and adjusted descriptor sequence | Bin hit; descriptor scoreboard verified ordering and data |
| CL-005 | Uncovered RTL branch in splitter for \`awlen == 0\` with split state active | Coverage-model / unreachable assumption | Traced RTL: splitter only activates for bursts crossing 4 KB, so \`awlen == 0\` cannot occur while splitting; formal unreachability property proven; defensive branch retained for safety, excluded | EXC-DMA-0003 with formal proof and design approval |
| CL-006 | Abort-while-idle assertion never attempted | Stimulus / checker antecedent | Test only asserted abort during active transfers; added abort-while-idle negative test and improved assertion disable condition | Assertion attempted and non-vacuous; attempt counts above target |
| CL-007 | Deadline test failing at seed 4711: burst ending exactly on 4 KB boundary dropped last beat | DUT bug | Root cause: splitter used \`>=\` instead of \`>\` on page-boundary comparison; fixed RTL; added directed exact-boundary test and kept seed 4711 in regression | Final regression 2,000/2,000 pass; coverage hit exact-edge case; bug DMA-218 closed |
| CL-008 | Formal fairness property inconclusive at 24h run | Formal capacity / bounds | Added fairness assumption justified by arbiter round-robin spec, decomposed into bounded fairness lemma; proved round-robin bounded wait, liveness bounded depth 40 plus reduction argument | Reviewed and approved by verification lead and architect; documented as approved bounded result |
| CL-009 | Toggle coverage low on upper address bits | Out-of-scope / configuration | Memory map only populates lower 1 MB in this product configuration; upper bits tied by address decoder for unsupported regions; review confirmed; reviewer asked for negative test accessing unmapped region, which was added | Unmapped-access negative test added; toggle gap explained in report; no exclusion of functional bins needed |
| CL-010 | Scoreboard received zero transactions during two tests that passed | Checker wiring bug | Analysis FIFO connection typo in a test subclass; tests passed vacuously. Fixed the connection and added an end-of-test \`checked_count\` non-zero guard in the test base class, then reran | Both tests passed with real scoreboard checking over hundreds of transactions; the new guard prevents future vacuous passes of this kind |

Note CL-010: a passing test with an unwired scoreboard is a common and dangerous blind spot. The fix included an infrastructure guard (non-zero checked transaction count) so the class of bug is caught automatically.

### Final report summary and residual risk

The signoff report's executive summary for DMA could read:

- **Scope:** DMA engine RTL revision \`abc1234\`, register spec v1.3, functional spec v2.4, verification plan v2.1; three configurations (default 32-bit AXI4, 64-bit data variant, memory-to-memory-only low-power configuration); simulation UVM, formal, emulation performance workload in scope; PCIe/general system integration out of block scope covered by SoC plan.
- **Results:** all in-scope high and medium risk features verified with traceable evidence; functional coverage 100% of mandatory items; code coverage meets targets with three formally justified exclusions; 412 assertions passing with attempts/non-vacuous coverage; formal properties proven except one documented bounded result with architect approval; signoff regression 2,000/2,000 seeds passing across configurations plus six bug regression tests; all high/critical bugs closed and regression-tested; checker validation via negative tests and mutation sampling completed with one added scoreboard check.
- **Residual risks and deferred items:** two low-severity debug/status issues deferred with workarounds; formal liveness bounded with assumption review; emulation performance evidence is workload-relative, not silicon timing; code exclusions EXC-DMA-0001..0003 attached; no coverage risk waivers for untested features. Checker mutation survivors were equivalent mutants, with rationale documented.
- **Recommendation:** approve DMA verification signoff for the stated scope and revision, with conditions to re-run affected regressions and delta signoff if RTL, register map, constraints or configuration changes before tape-out.

This is what a defensible signoff package looks like: numbers are present, but each number comes with scope, method, checking status, dispositions for holes, and a clear residual-risk statement.

## Strengths, limits and practical guidance

### Where verification planning and signoff deliver the most value

- **Visibility of risk before it becomes schedule pressure.** Features, ambiguities and missing methods appear at plan review when they are cheap to fix, not in the last week of coverage closure.
- **Coverage you can defend.** A plan-derived coverage model ties every bin to a requirement, so coverage reviews become discussions about scenarios and evidence rather than arguments about percentages.
- **Less wasted work.** Traceability exposes duplicated tests, orphan tests and untested high-risk features; risk ranking puts expensive formal, emulation or gate-level effort where it pays off.
- **Faster debugging and triage.** Test intents, checkers and expected results tell engineers what a failure means; bug reports link to features and reproductions; regression tiers keep feedback quick.
- **Continuity through team changes and late integration.** A living plan with traceability and reproducible manifests lets new engineers, software teams and reviewers understand what has been verified and what has not.
- **Honest signoff.** Criteria agreed in advance, exclusion governance, checker validation and residual-risk reporting turn tape-out readiness from a hopeful opinion into an auditable decision.

### Where planning and signoff go wrong

- **A plan is a map, not the territory.** It is only as good as the specification and the team's understanding. If the spec is wrong or ambiguous, the plan can encode the wrong expectation perfectly; verification still needs architects, software engineers and domain experts challenging assumptions.
- **Documentation can become theatre.** A beautiful plan that is not maintained, not linked to tests and not reviewed at milestones creates false comfort and extra overhead. Planning artefacts must earn their keep by driving actual work and decisions.
- **Over-planning can freeze learning.** Very detailed plans for early, exploratory phases (new architecture, unstable spec) become obsolete quickly. Use rolling-wave planning: firm detail for near-term, high-risk work; lighter items for far-future work, revisited at milestones.
- **Metrics create incentives.** Coverage percentages, bug counts and pass rates measure what is easy, not necessarily what matters. Gaming coverage, closing bugs prematurely or declaring features verified because a test exists are predictable if metrics are used punitively rather than to guide engineering.
- **Signoff cannot conjure confidence.** A signature on a report does not verify the design. If evidence is missing, checks are weak or bugs are open, a signoff board that approves anyway is making a management decision, not a technical one; the report should make the risk explicit so the decision is informed.
- **Planning is not a substitute for skill.** Good testbench engineers, domain knowledge, debugging skill, technical judgement about which checks matter and healthy communication between teams remain essential.

### Practical guidance for teams and individuals

1. **Start the plan with the spec, write it incrementally, and review it in pieces.** Get high-risk features and the environment architecture agreed early; add low-risk details as implementation nears. Keep it versioned alongside RTL, testbench and scripts.
2. **Use a small set of stable identifier prefixes and enforce them.** \`F-\`, \`TI-\`, \`T-\`, \`CHK-\`, \`COV-\`, \`EXC-\`, \`WAIV-\`, \`BUG-\` in plans, test names, coverage comments, assertion labels and bug titles make traceability greppable and automatable.
3. **Make traceability checks mechanical.** Scripts can flag features with zero intents, intents with zero tests, coverage tags with no feature, failed tests with no plan link, exclusions missing an approver or expiry, and pass criteria that name no checker. Do not rely on manual spreadsheet review for things a script can check.
4. **Review coverage models with as much rigour as RTL or testbench code.** Bins, crosses, sampling points, ignore and illegal bins, weights and options need code review by someone who knows the specification. A wrong covergroup can waste weeks.
5. **Keep raw and post-exclusion coverage visible, and report evidence with manifests.** Reviewers should be able to reproduce the number from a recorded RTL/testbench/tool revision and seed list.
6. **Budget for the unglamorous infrastructure.** Regression scripts, coverage merge automation, dashboards, waiver registers, failure triage rotas and checker validation are what make the plan executable. Time spent there pays back every milestone.
7. **Investigate surprises in both directions.** A test that passes when you expected failure, coverage that saturates at 60%, an assertion that never fires, a scoreboard that receives no transactions, or a bug curve that is suspiciously flat are all signals to check the stimulus and the checkers before moving on.
8. **Treat testbench bugs and flakiness as defects.** Track them, root-cause them and fix them; add infrastructure guards (non-zero checked transaction counts, assertion summaries, watchdog timeouts, end-of-test orphan checks) so silent non-verification cannot masquerade as success.
9. **Plan for change and delta verification.** When RTL, spec, constraints or configuration change after a checkpoint or signoff, record which features, tests, checkers, coverage items and formal properties are impacted and rerun what is required.
10. **Match ceremony to risk and project context.** A small block needs a lightweight plan, a clean coverage model, good regressions and honest evidence; a safety-critical SoC needs formalised traceability, independence, qualification records and strict governance. Do not copy one template blindly to every project.

> **Quick check:** A verification manager asks whether the team should drop the verification plan so engineers can spend all their time writing tests. How would you answer? **Answer:** No. Writing more tests without a plan is likely to produce duplicated effort on easy features, missed error/reset/integration cases and unfocused coverage. Keep the plan lightweight, risk-based and living enough that it guides work rather than becoming paperwork: a concise feature/test matrix, a coverage model owned by engineers, and a signoff checklist tied to evidence. The goal is less wasted effort and defensible decisions, not heavier documentation.

## Common beginner mistakes

1. **Treating the verification plan as a test list.**
   - *What beginners do:* Write rows like "Test FIFO full. Test FIFO empty. Test FIFO overflow. Test reset." and call it a verification plan.
   - *Why it breaks:* Test names do not capture what capability is being verified, expected behaviour, checking mechanism or coverage; gaps and duplicate tests are invisible; signoff has no traceable evidence.
   - *Fix:* Start from atomic, spec-referenced features; for each feature write test intents with scenario and expected observation, map intents to tests, checkers and coverage items, and link results and bugs.

2. **Writing vague or untestable features and intents.**
   - *What beginners do:* Use phrases such as "DMA is robust", "handles errors properly", "high throughput", "protocol compliant" or intents like "test interrupts" with no expected result.
   - *Why it breaks:* There is no pass/fail criterion, no way to know when verification is complete, and two engineers will assume different expectations.
   - *Fix:* Decompose vague statements into distinct, atomic, observable rules with values, conditions and spec references; log spec ambiguities as findings and record decisions. Require every intent to state stimulus, expected response and checking mechanism.

3. **Building coverage after tests exist, from what the tests already do.**
   - *What beginners do:* Look at the sequences and transaction fields that happen to be generated, write covergroups around them, hit 100%, and declare closure.
   - *Why it breaks:* Coverage only measures what is already driven; planned-but-unimplemented scenarios, error cases, boundaries and configurations are missing from both stimulus and model, so holes are invisible.
   - *Fix:* Derive the coverage model from features and the specification first (or at least review it feature by feature), then map it to test intents. Use code coverage and spec review to find missing features and update the model.

4. **Relying on automatic bins and giant crosses.**
   - *What beginners do:* Write \`coverpoint addr;\` on a 32-bit address, \`coverpoint data;\` on 32 bits, and cross five coverpoints together; rely on default \`auto_bin_max\` behaviour; ignore \`default\` bins.
   - *Why it breaks:* Automatic bins merge meaningful boundaries into arbitrary ranges (for example all addresses in a broad range), giant crosses explode into hundreds or thousands of bins many of which are illegal, percentages become dominated by easy bins, and important edge cases like exact 4 KB boundaries, zero/maximum lengths or reserved encodings have no dedicated bin.
   - *Fix:* Define explicit bins for meaningful values, ranges and boundary cases; add \`illegal_bins\` for impossible values; cross only dimensions whose interaction matters; use targeted crosses and documented \`ignore_bins\`; review cross bin lists, not just percentages.

5. **Sampling covergroups at the wrong time or in the wrong place.**
   - *What beginners do:* Sample on every clock edge including idle cycles; construct a covergroup object per transaction; sample from the driver before the DUT has responded; forget to connect the coverage subscriber; sample reset or invalid handshakes; rely on \`per_instance = 0\` and lose visibility into instances.
   - *Why it breaks:* Coverage hits are double-counted or attributed to wrong transactions, performance collapses, reports are misleading, and bugs in coverage wiring can make suites pass or fail coverage checks for the wrong reason. Classic symptom: a test "covers" a bin in a transaction that was later aborted.
   - *Fix:* Sample once per meaningful transaction or event in a monitor after values settle; construct covergroups once with \`option.per_instance = 1\` and readable instance names; guard irrelevant cycles; verify sampling with counts or logs during bring-up.

6. **Treating 100% code coverage or a high functional percentage as signoff by itself.**
   - *What beginners do:* Report a single combined coverage number, exclude "hard" uncovered items, and stop investigating once the dashboard turns green.
   - *Why it breaks:* Code coverage measures execution, not checked behaviour; functional coverage measures only the scenarios someone thought to model; uncovered branches and bins are often where bugs and missing features hide. Exclusions can make any number look complete.
   - *Fix:* Keep metric families separate, review every uncovered item individually, sample mutation/negative tests to validate checkers, and compare coverage against the spec feature list rather than against itself.

7. **Using exclusions and ignore bins as the first response to holes.**
   - *What beginners do:* Exclude every difficult bin or RTL branch with comments like "hard to hit", "unreachable", or "out of scope", often late in the project, sometimes by editing coverage options or weights.
   - *Why it breaks:* Real missing verification and real bugs are hidden; post-exclusion coverage becomes meaningless; reviewers cannot tell which exclusions had proof and which were convenience.
   - *Fix:* Treat every hole as a real missing scenario first: add tests, fix constraints, or fix the coverage model. Exclude only specific objects with proof (formal unreachability, tie-off/scope references) and named approvals. Govern risk waivers separately and report raw and post-exclusion coverage.

8. **Running regressions with weak or disabled checks and never validating that checkers can fail.**
   - *What beginners do:* Trust "no UVM_ERROR" as proof of correctness, comment out failing assertions or scoreboard checks to get a clean run, allow tests where the scoreboard never receives transactions, and never inject faults to test the testbench.
   - *Why it breaks:* A passing regression can hide data corruption, protocol bugs and hangs; checkers that are miswired, vacuous or sharing the RTL's misunderstanding will pass a broken design.
   - *Fix:* Require end-of-test checks and non-zero checked transaction counts; keep assertions enabled; validate checkers with negative tests, fault injection, mutation sampling and model self-tests; review disabled-check lists at signoff.

9. **Ignoring testbench bugs, flaky tests and triage hygiene.**
   - *What beginners do:* Rerun failing tests until they pass, blame "simulator noise" without evidence, let failures pile up in the dashboard, or close bugs without a regression test.
   - *Why it breaks:* Real DUT races and testbench races get buried; the same failures recur and erode trust in the regression; fixed bugs return silently.
   - *Fix:* Classify every failure (DUT, testbench, spec, infrastructure, flaky), root-cause flakiness as a defect, keep failing seeds, add targeted regression tests for every real bug, and verify fixes against the original failure before closing.

10. **Inventing signoff criteria at the end or moving the goalposts.**
    - *What beginners do:* Wait until tape-out week to ask what signoff requires, then set coverage targets to whatever the team achieved, or pile on new criteria because management is nervous.
    - *Why it breaks:* The team optimises for the wrong things early, late surprises cause schedule slips or corner-cutting, and any criterion becomes negotiable under pressure, undermining the integrity of signoff.
    - *Fix:* Agree and review criteria early with all stakeholders; track toward them through the project; change them only through explicit change control with recorded rationale and signoff authority approval.

11. **Misusing formal results.**
    - *What beginners do:* Report assertions as "proven" without checking assumptions or vacuity, accept bounded proofs as full proofs, ignore unreached covers, or let the formal engineer silently over-constrain the environment to shorten proofs.
    - *Why it breaks:* Over-constrained assumptions can make every property vacuously true; unreachable covers hide dead or miswired properties; bounded results may miss bugs beyond the bound; reviewers get a false sense of exhaustive verification.
    - *Fix:* Treat assumptions as plan items requiring spec justification and review; run cover properties for important scenarios and antecedents; track vacuity/non-vacuous successes; report proof status clearly (proven, bounded with depth, falsified, inconclusive) and have a second person review the formal setup for high-risk properties.

12. **Letting the plan, coverage databases or signoff evidence go stale.**
    - *What beginners do:* Change RTL, constraints or covergroups and keep merging old coverage; reuse a signoff report after late RTL fixes; forget to update feature/test mappings when the spec changes; merge coverage from runs with different definitions or disabled checks.
    - *Why it breaks:* Evidence no longer refers to the design being signed off; results are irreproducible; exclusions may no longer apply; bugs slip in through unverified deltas.
    - *Fix:* Version the plan with the spec baseline and RTL revision; record manifests (tool versions, test list, seeds, options); regenerate merged coverage from frozen revisions; apply change control; perform impact analysis and delta verification/re-signoff after any change.

## Practice exercises

Try each exercise before reading the hint or worked solution. The exercises reward careful reading of the specification and explicit reasoning about evidence, not memorising definitions.

### Exercise 1: Feature extraction, risk ranking and method selection

A packet filter block receives a stream of Ethernet-like frames over a simple byte-wide valid/ready interface: one byte per cycle with \`valid\`/\`ready\` and \`last\`, preceded by a start delimiter. It parses a 16-byte header (fields: version, packet type, source/destination identifiers, length, flags, checksum), then produces a verdict for the packet: forward, drop, or mirror to a configurable destination. The specification also describes:

- frames shorter than 16 bytes are malformed and must be dropped with an error status and error interrupt if enabled;
- a frame length field that does not match the number of payload bytes received is a length error (the block must consume the frame until \`last\` and report the error);
- checksum covers header plus payload and is verified at end of frame;
- a 16-entry forwarding table maps destination identifiers to output ports and can be updated by software through an AXI4-Lite register interface; updates take effect at packet boundaries;
- output backpressure may stall the input stream; the block must never drop a byte or corrupt a forwarded packet under backpressure;
- per-packet counters count forwarded, dropped, malformed, length-error, checksum-error and mirrored packets and saturate at 32 bits;
- an interrupt output reports error events and counter overflow with mask and W1C status;
- software can enable a debug mode that mirrors all frames; changing modes mid-frame takes effect only at the next start delimiter;
- a soft reset aborts any in-flight packet and returns to idle.

**Tasks:**

1. Extract at least 12 atomic features with IDs, category, risk score (severity × likelihood, with short justification) and recommended verification methods.
2. List at least three specification ambiguities or questions you would log before writing tests.
3. Explain how you would split verification between simulation, formal and (if applicable) emulation/prototype or software tests.

**Hint:** Walk through the specification systematically: normal data path, header parsing, length/checksum errors, forwarding table, register accesses, backpressure/concurrency, counters, interrupts, debug mode, soft reset, configuration and clocking. For ambiguities look for unstated corner behaviour: what happens to a packet whose length field is huge, whether length error still checks checksum, what \`mirror\` means under backpressure, whether a table update during an error frame applies at the next start delimiter.

**Worked solution:**

A reasonable feature list (IDs use the exercise prefix \`F-PF-...\`):

| ID | Feature | Category | Severity × Likelihood | Methods |
|---|---|---|---|---|
| F-PF-001 | Valid frames with matching length and checksum are forwarded or dropped according to the forwarding table | Datapath | 5 × 4 = 20 | Directed smoke, constrained-random, end-to-end scoreboard, coverage |
| F-PF-002 | Header parse handles all defined versions/types and rejects reserved encodings per spec | Header/error | 4 × 3 = 12 | Directed tests, assertions on parser state, random legal/illegal headers |
| F-PF-003 | Frames shorter than 16 bytes are dropped, consume until \`last\`, set malformed status and interrupt | Error/boundary | 4 × 4 = 16 | Directed short frames of length 0, 1, 15, 16; error injection; assertions on consume-to-last and status |
| F-PF-004 | Length-field mismatch consumes frame to \`last\`, reports length error, does not hang or emit partial forwarded frame | Error | 5 × 4 = 20 | Directed mismatches (too short/too long), random lengths, scoreboard exception handling, formal FSM liveness |
| F-PF-005 | Checksum verification for correct and corrupted headers/payloads, including single-bit flips and boundary cases | Datapath/error | 4 × 4 = 16 | Directed checksum vectors, random corruption, reference model scoreboard |
| F-PF-006 | Forwarding-table lookup correctness for all 16 entries, misses and default action; table updates apply only at packet boundaries | Configuration/datapath | 5 × 4 = 20 | RAL sequences, directed mid-packet update tests, random table updates, scoreboard, formal on update sampling |
| F-PF-007 | Output backpressure stalls input without data loss, duplication or corruption, including long stalls and mid-packet stalls | Handshake/concurrency | 5 × 5 = 25 | Ready-signal jitter in random tests, assertions on valid/ready/data stability, scoreboard, long stall stress, formal on handshake rules |
| F-PF-008 | Per-packet counters increment correctly per verdict/error class and saturate at 32 bits; atomic read values per spec | Registers/counters | 3 × 4 = 12 | RAL/CSR tests, directed near-saturation via testbench-accessible counters or many packets, coverage on counter events |
| F-PF-009 | Interrupt output reflects enabled pending events, W1C clearing, simultaneous events and masking | Interrupts | 4 × 4 = 16 | Directed mask/pending/clear races, assertion on interrupt gating, random coverage of event combinations |
| F-PF-010 | Debug mode mirrors all frames and mode changes mid-frame apply at next start delimiter | Mode/control | 3 × 3 = 9 | Directed mode-switch tests, random mode changes, coverage on mode-switch timing |
| F-PF-011 | Soft reset during idle and at every packet phase aborts in-flight packet, resets CSRs/counters/interrupts per spec, no stale outputs | Reset | 4 × 3 = 12 | Reset injection at phases, assertions on idle/known outputs, GLS smoke with reset/X checks if netlist in scope |
| F-PF-012 | AXI4-Lite register map: reset values, access policies, reserved bits, error response for invalid addresses per spec | Registers | 3 × 3 = 9 | RAL built-in sequences, register spec comparison, coverage on register accesses |
| F-PF-013 | Sustained line-rate-like traffic and long random stress with mixed frames, errors, backpressure and table updates complete without deadlock or data corruption | System/stress | 5 × 4 = 20 | Long simulation or emulation/FPGA-prototype software-driven stress, scoreboard, synthesizable checkers, lint/CDC if multi-clock |

Ambiguities to log (examples):

- What should happen when a frame's declared length is larger than the maximum supported frame or larger than remaining buffer memory? Drop immediately, truncate, or consume to \`last\` first?
- If a frame has both bad length and bad checksum, which error status/counter is set — one, the other, or both? Is checksum even evaluated when length fails?
- Are malformed/short frames counted in the drop counter as well as the malformed counter? Do they assert the interrupt when the counter is updated, and at what point (at \`last\` or when the error is detected)?
- For mirrored packets under backpressure, must mirroring backpressure the input even if the primary destination is ready (head-of-line blocking), and is mirroring dropped on congestion or guaranteed?
- Is a forwarding-table write accepted at any time (with shadow update at next start delimiter) and what happens if software writes multiple entries for the same identifier within a packet?
- What is the reset value of the forwarding table and counters, and does soft reset clear the forwarding table?
- Which clock domain do AXI4-Lite registers and packet processing use, and are there CDC requirements for table updates?

Method split: use block-level simulation (UVM agents for AXI4-Lite and byte stream, reference scoreboard, assertions, coverage) for the bulk of functional and error features; use formal for control invariants such as parser FSM reachability/liveness, backpressure handshake rules, table-update atomicity at packet boundaries, no partial forward on error, and interrupt status/clear semantics; use gate-level/X checks if netlist/reset behaviour is in scope; use system-level software or emulation tests if the block is expected to sustain real packet workloads that simulation cannot reach in reasonable time, and to exercise driver updates to the forwarding table. CDC/lint structural checks apply if multiple clock/reset domains exist. The risk table prioritises backpressure (25), forwarding-table update atomicity (20), length mismatch (20), valid forwarding (20), checksum and short-frame handling next; reserved/unknown header types and rare combinations get lower priority until clarified.

### Exercise 2: Fix a broken coverage model

A colleague submits the following SystemVerilog coverage model for the packet filter's header/forwarding interface. The testbench samples it from the driver every clock cycle as shown. Identify every coverage-modelling and sampling problem, then write a corrected model with explicit bins, crosses, transitions and defensible \`ignore_bins\`/\`illegal_bins\`.

~~~systemverilog
class pf_cov_bad;
  // addr is a 32-bit internal data buffer address; len is declared packet length field (0..65535)
  covergroup cg_pf with function sample(bit [31:0] addr, bit [15:0] len, bit [1:0] verdict);
    option.per_instance = 0;
    cp_addr : coverpoint addr;
    cp_len  : coverpoint len {
      bins small = {[0:255]};
      bins large = {[256:65535]};
    }
    cp_verdict : coverpoint verdict;
  endgroup

  function new();
    cg_pf = new();
  endfunction
endclass

// inside driver's forever loop:
task automatic drive_loop();
  pf_cov_bad cov;
  forever begin
    @(posedge clk);
    cov = new();                       // create model each cycle
    cov.cg_pf.sample(cur_addr, hdr_len, cur_verdict);
    drive_pins();
  end
endtask
~~~

Spec reminders for the packet filter: a valid packet is 16 to 1518 bytes including header; declared length is the 16-bit length field covering header plus payload; verdicts are FORWARD = 2'd0, DROP = 2'd1, MIRROR = 2'd2, and 2'd3 is reserved and must never be driven by the DUT but may appear if the DUT is buggy; errors include malformed short frame, length mismatch, checksum error and reserved header encodings. The internal buffer spans a 64 KB address space organised as 64 pages of 1 KB each; packets may start at any byte offset and payload areas are reused after a packet completes.

**Tasks:**

1. List at least eight problems with the model and sampling shown, covering bins, crosses, verdict/error coverage, sample timing, object lifetime and options.
2. Rewrite a corrected \`pf_cov_good\` class with \`with function sample(...)\` arguments that include \`bit [15:0] actual_bytes\` (bytes received from start delimiter to \`last\`), \`bit [1:0] err_kind\` (0 none, 1 malformed, 2 length, 3 checksum) and \`bit is_start\` (packet start marker), plus whatever else you need.
3. Explain the correct sampling point and how you would verify the covergroup is wired correctly.

**Hint:** In the original: \`cp_addr\` auto-bins 32 bits; \`cp_len\` merges 0 with valid lengths and hides 1–15, 16, 1518, 1519+; verdict 3 and error combinations are absent; no crosses; \`default\`/illegal bins absent; the object is recreated every cycle and sampling happens before \`drive_pins\` (likely before or during the same cycle's updates) including idle cycles. Correct model: sample once per completed packet from the monitor; explicit bins for length classes and boundaries; \`illegal_bins\` for reserved verdict; explicit error bins; crosses such as length class × verdict × error; a coverpoint for address page/offset only if relevant; transition coverage for packet-to-packet or backpressure states; per_instance = 1; named instance.

**Worked solution:**

Problems in the original model:

1. **Auto-binned 32-bit address.** \`coverpoint addr\` creates automatic bins (default \`auto_bin_max = 64\`) over the 32-bit range; since the buffer spans at most 64 KB, almost all automatic bins are impossible and the meaningful page/offset structure is lost. Use explicit region/page/offset bins or sample packet page/alignment classes derived from spec.
2. **Length bins mix illegal and legal values.** \`small = [0:255]\` includes 0 (invalid length) with legal frames 16..255; boundaries 15, 16, 1518 and 1519 are not distinguished; \`large = [256:65535]\` mixes valid long frames (up to 1518) with lengths above the maximum and values above supported range. No \`illegal_bins\` for declared length 0 or above max supported; no bins for boundary/oversize errors.
3. **Verdict coverage incomplete.** \`cp_verdict\` auto-bins all 4 values of a 2-bit type, but reserved value \`2'd3\` is not marked illegal and there is no separation between expected verdicts and error outcomes; you cannot see whether each verdict occurred under normal conditions vs error conditions.
4. **No error coverage at all.** Malformed, length mismatch, checksum error, reserved header encoding and combinations are not sampled.
5. **No cross coverage.** Interactions such as length class × verdict × error type, or verdict × backpressure, are invisible.
6. **No transition coverage.** Event ordering such as start delimiters, packet phases, or mode/table update taking effect at packet boundary is not covered.
7. **Sampling every clock cycle and before driving.** \`sample\` runs every posedge including idle, stalled and mid-packet cycles; counts are dominated by cycle occupancy and inputs may be stale relative to DUT/combinational updates. Coverage should sample at transaction/packet completion events (or both start and completion where intended).
8. **New object every cycle.** \`cov = new()\` inside \`forever\` constructs a fresh covergroup instance every cycle, leaking/allocating huge memory, destroying accumulated coverage on previous objects and making \`per_instance = 0\` type-level aggregation the only thing that might merge; it also kills runtime. Construct once (per agent/monitor) and sample repeatedly.
9. **\`option.per_instance = 0\`** loses per-instance detail and naming; keep \`per_instance = 1\` and a readable \`set_inst_name\`.
10. **No comments/feature mapping or \`option.at_least\`/weights/goals justification.** Reviewers cannot tell which features each bin covers, and weighting between easy and important bins is arbitrary (all default weights).
11. **Driver-side sampling.** Sampling from the driver's loop observes what the driver intends to send, not what was actually transferred and completed at the DUT interface, and can double-count or miss aborted packets; use a monitor/passive subscriber.

Corrected model (one reasonable implementation; exact bins should match the agreed plan):

~~~systemverilog
typedef enum logic [1:0] {
  PF_FORWARD  = 2'd0,
  PF_DROP     = 2'd1,
  PF_MIRROR   = 2'd2,
  PF_RESERVED = 2'd3
} pf_verdict_e;

typedef enum logic [1:0] {
  PF_ERR_NONE      = 2'd0,
  PF_ERR_MALFORMED = 2'd1,
  PF_ERR_LENGTH    = 2'd2,
  PF_ERR_CHECKSUM  = 2'd3
} pf_err_e;

class pf_cov_good;
  // Sampled once per completed packet from the monitor, after the packet ends
  // (including packets dropped with error); start-event coverage is separate.
  covergroup cg_packet with function sample(pf_verdict_e verdict,
                                            bit [15:0]  declared_len,
                                            bit [15:0]  actual_bytes,
                                            pf_err_e    err,
                                            bit [5:0]   page,
                                            bit [1:0]   backpressure_class);
    option.per_instance = 1;
    option.comment = "Packet filter per-packet coverage (F-PF-001..007, 010)";

    cp_verdict : coverpoint verdict {
      bins forward = {PF_FORWARD};
      bins drop    = {PF_DROP};
      bins mirror  = {PF_MIRROR};
      illegal_bins reserved = {PF_RESERVED};
    }

    cp_len : coverpoint declared_len {
      bins too_short = {[0:15]};
      bins min_frame = {16};
      bins short_pkt = {[17:63]};
      bins med_pkt   = {[64:255]};
      bins std_pkt   = {[256:1517]};
      bins max_frame = {1518};
      bins oversize  = {[1519:65535]};
    }

    cp_actual : coverpoint actual_bytes {
      bins zero     = {0};
      bins partial  = {[1:15]};
      bins min_pkt  = {16};
      bins mid_pkt  = {[17:1517]};
      bins max_pkt  = {1518};
      bins too_long = {[1519:65535]};
    }

    cp_err : coverpoint err {
      bins none      = {PF_ERR_NONE};
      bins malformed = {PF_ERR_MALFORMED};
      bins length    = {PF_ERR_LENGTH};
      bins checksum  = {PF_ERR_CHECKSUM};
    }

    cp_page : coverpoint page {
      bins page[] = {[0:63]};
    }

    cp_bp : coverpoint backpressure_class {
      bins none   = {0};
      bins some   = {1};
      bins heavy  = {2};
      illegal_bins reserved = {2'd3};
    }

    // Legal combination: malformed frames are shorter than 16 bytes;
    // length mismatch requires an otherwise long-enough frame, and checksum
    // errors are only meaningful for well-formed frames with matching length.
    x_err_actual : cross cp_err, cp_actual {
      ignore_bins malformed_long = binsof(cp_err.malformed) &&
                                   !binsof(cp_actual.partial) && !binsof(cp_actual.zero);
      ignore_bins len_short = binsof(cp_err.length) &&
                              (binsof(cp_actual.zero) || binsof(cp_actual.partial));
      ignore_bins cksum_short = binsof(cp_err.checksum) &&
                                (binsof(cp_actual.zero) || binsof(cp_actual.partial));
    }

    // Verdict/error combinations: errors always drop (per spec);
    // forward/mirror are only legal with no error.
    x_verdict_err : cross cp_verdict, cp_err {
      ignore_bins err_forward = (binsof(cp_verdict.forward) || binsof(cp_verdict.mirror)) &&
                                !binsof(cp_err.none);
      ignore_bins errless_drop = binsof(cp_verdict.drop) && binsof(cp_err.none);
    }

    // Forwarded/mirrored packets must survive all backpressure classes.
    x_verdict_bp : cross cp_verdict, cp_bp {
      ignore_bins drops_bp = binsof(cp_verdict.drop) && !binsof(cp_bp.none);
    }
  endgroup

  // Start-of-packet coverage for mode/table updates that take effect at boundary
  covergroup cg_start with function sample(bit debug_mode, bit tbl_update_pending);
    option.per_instance = 1;
    cp_mode  : coverpoint debug_mode { bins off = {0}; bins on = {1}; }
    cp_upd   : coverpoint tbl_update_pending { bins none = {0}; bins pending = {1}; }
    x_start  : cross cp_mode, cp_upd;
  endgroup

  function new(string name = "pf_cov_good");
    cg_packet = new();
    cg_start  = new();
    cg_packet.set_inst_name({name, ".cg_packet"});
    cg_start.set_inst_name({name, ".cg_start"});
  endfunction

  // Monitor calls these; cg_packet is sampled once per packet at completion
  function void write_packet(pf_verdict_e verdict, bit [15:0] declared_len,
                             bit [15:0] actual_bytes, pf_err_e err,
                             bit [5:0] page, bit [1:0] backpressure_class);
    cg_packet.sample(verdict, declared_len, actual_bytes, err, page, backpressure_class);
  endfunction

  function void write_start(bit debug_mode, bit tbl_update_pending);
    cg_start.sample(debug_mode, tbl_update_pending);
  endfunction
endclass
~~~

Notes on this solution (items reviewers should look for):

- The \`ignore_bins\` encode assumptions that must be checked against the actual spec: for example, does a checksum error ever occur together with a length mismatch or a malformed short frame? The exercise says length errors and checksum are separate checks, so the model treats checksum only for well-formed, matching-length frames. If the spec allows both length and checksum errors to be reported on one frame, the cross must include those combinations and the err field must become a bitmask or multi-flag coverage. Similarly, the \`x_verdict_err\` ignore assumes per spec that error packets always produce \`DROP\`; if \`mirror\` also applies to error packets or to debug mode, update the ignore accordingly. Never carry ignore bins into the plan without confirming the spec.
- \`illegal_bins reserved\` for verdict \`2'd3\` and backpressure class \`3\` catch DUT or model errors when an impossible encoding appears; this is appropriate for values that must never occur rather than expected error responses.
- Error kinds where a frame could have multiple simultaneous errors need either separate coverpoints/crosses or a bitmask coverpoint with explicit bins for each combination; a single 2-bit enum cannot represent combinations. The exercise's simple version uses one primary error kind per packet; the plan should document priority if multiple apply.
- Length bins distinguish \`too_short\`, minimum legal frame 16, max legal 1518 and \`oversize\`, using the declared length field and actual received bytes; this exposes boundary and error behavior rather than lumping 0..255 together.
- \`cp_page\` covers all 64 1 KB buffer pages if page allocation/address wrap is a risk; if page identity matters less than page offset/alignment, replace with offset or alignment bins derived from the spec. Do not add bins without a feature/rationale.
- Both covergroups are constructed once and sampled explicitly from monitor analysis subscribers: \`cg_packet\` once per completed packet (whether forwarded, dropped or errored), and \`cg_start\` when the start delimiter is accepted at the input (for mode/table-update boundary semantics). Add transition coverage for multi-packet sequences if scenarios like back-to-back packets, error followed by recovery, or a table update between packets matter; and add cover properties for protocol-level scenarios (for example \`valid && !ready\` stability, no loss on backpressure).
- Sampling after \`drive_pins\` vs before: sampling inside the driver loop is wrong because it samples intended values every cycle; the monitor observes actual pins/transactions, and explicit sampling at end-of-packet ensures values are settled. For clock-level coverage use monitors with clocking blocks and event guards.
- Wiring verification: add counters or logs (packets sampled vs packets observed by monitor), check covergroup \`get_inst_coverage()\` during bring-up, create a small directed test hitting one bin per class and confirm only those bins register, and use a negative/wired check to make sure the subscriber is connected. Also include \`option.at_least\` where repeated events are needed (for example checksum errors across multiple packets) and ensure \`cg_start\` is sampled for every start delimiter, including error packets.
- The original model's \`cov = new()\` per cycle and \`per_instance = 0\` would also make reports dominated by type-level aggregation and waste simulation time; corrected code constructs once and enables per-instance naming.

### Exercise 3: Coverage-hole triage and exclusion governance

A block's coverage review is shown below. For each finding, classify the hole, state the required action and the evidence you would record. Then review the proposed exclusion register and identify governance problems.

Findings:

1. Functional covergroup \`cg_axi\` cross \`x_burst_len\` missing bins for \`WRAP × length 32\`; random tests never generate WRAP bursts longer than 16 (constraint enforces AXI legal lengths).
2. RTL branch in \`fifo_ctrl\` for \`push && pop && full && empty\` uncovered; code review shows the FIFO cannot be both full and empty for legal depths.
3. Coverpoint \`cp_irq_mask\` never sees bit combination \`4'b1010\` because software tests only write masks 0x0, 0x1, 0x3, 0xF.
4. Assertion \`a_aw_stable\` has 500 attempts, 500 real (non-vacuous) successes, 0 failures.
5. Assertion \`a_abort_latency\` has 0 attempts in the merged regression.
6. Cover property \`c_back_to_back_err\` has 0 hits; error tests insert idle cycles after each error.
7. Code coverage shows 12 uncovered lines in \`dma_splitter\` corresponding to the 4 KB boundary logic; all burst tests use aligned addresses within one page.
8. Formal cover \`cov_deep_chain\` is unreachable per tool report; property \`p_chain_order\` is proven; assumption \`a_desc_aligned\` restricts descriptor addresses to 16-byte alignment per spec.
9. A covergroup \`cg_legacy\` for a removed feature is still in the coverage database and shows 0% coverage.
10. A test in the signoff list was removed because it failed after an RTL change; it was not added to the excluded/skipped list and has no bug or waiver.

Proposed exclusion register entries:

- \`EXC-1\`: scope = code coverage, object = entire \`dma_splitter.sv\`, reason = "uncovered lines are defensive", approver = verification engineer, status = approved.
- \`EXC-2\`: scope = functional, object = \`cg_axi.x_burst_len\` all WRAP bins, reason = "wrap bursts not used in this project", evidence = none, approver = none.
- \`EXC-3\`: scope = functional, object = \`cp_irq_mask\` bin for \`4'b1010\`, reason = "hard to hit", requested by = verification engineer.
- \`EXC-4\`: scope = assertion, object = \`a_abort_latency\`, reason = "failing assertion disabled", approver = testbench engineer.

**Hint:** Classify each finding into hole classes (missing test/constraint, coverage-model bug, unreachable with proof needed, out-of-scope config, sampling problem, missing checker/antecedent, formal/assumption issue, tool/merge issue, regression process issue). For the exclusion register, check specificity, rationale, evidence, approval authority, timing/staleness and whether the item is an exclusion versus a risk waiver or a disabled check.

**Worked solution:**

| # | Hole class | Required action | Evidence to record |
|---|---|---|---|
| 1 | Coverage-model / constraint mismatch | A WRAP burst of length 32 is illegal in AXI4; either the model has illegal/misdefined bins or the tool generated impossible cross bins. Mark WRAP × lengths outside {2,4,8,16} as \`ignore_bins\`/illegal with spec reference, or remove the unreachable bins from the cross model; verify report shows no phantom holes | Spec reference, updated covergroup, reviewed cross bin list, regenerated coverage |
| 2 | Potentially unreachable RTL defensive branch | Prove unreachability (full implies count == depth, empty implies count == 0, count cannot be both) with formal invariants or structural analysis and assertions; if the branch is genuinely dead, consider removing it in RTL review; exclude with proof | Invariants/formal unreachability run, RTL review note, specific branch exclusion with approver |
| 3 | Missing test / constraint blockade | Write mask-access tests or a random CSR test that writes all 16 mask patterns and verifies interrupt gating; bin was missing because stimulus never wrote those masks. Not an exclusion | New test/sequence, passing result, coverage hit, traceability to interrupt feature |
| 4 | OK (sanity check) | No action for this assertion; attempts and real successes show it is exercised and passing. Continue to monitor vacuity and failures | Assertion report snapshot in signoff evidence |
| 5 | Missing antecedent / disabled or unwired assertion | Check whether abort is triggered in tests at all, whether the bind/disable condition prevents attempts, whether the property is miswired. Add abort scenario covering latency boundary; confirm attempts and failures if violated | Fixed test/bind, assertion attempts > 0, directed negative validation that it can fail |
| 6 | Missing scenario / sequence gap | Modify error test to issue back-to-back error frames without idle (or add directed back-to-back sequence), verify error recovery and cover property hit; validate behavior is legal per spec | New sequence/test, cover property hit, scoreboard/assertion checks |
| 7 | Missing tests / boundary blind spot | Add bursts starting at page edges and crossing 4 KB boundaries; 4 KB splitting is high-risk, so this is a real hole likely hiding bugs (see DMA closure example). Also add synthesizable 4 KB checker | Directed boundary tests, crossing seeds, coverage hits on uncovered lines, checked bug tickets if bugs found |
| 8 | Formal review item | Verify cover unreachable is explained by spec (deep chain may be impossible with descriptor rules) or add feasible chain cover; review \`a_desc_aligned\` against spec and check it is not over-constraining; document bounded/proven status and assumptions | Reviewed assumptions list, cover status explanation/new feasible cover, formal report |
| 9 | Tool / merge / stale model | Remove \`cg_legacy\` from the coverage model or mark as out-of-scope removed feature in plan/coverage configuration; ensure merged database regenerated without stale covergroup; do not let it depress/confuse closure numbers | Plan change note (feature removed), updated coverage config, regenerated merged report |
| 10 | Regression process violation | Reinstate the test or formally record it as skipped/excluded with a bug/waiver; investigate why it failed (snapshot the failure/log) and classify it; never silently shrink the signoff test list. Require manifest diff between regressions | Bug/ticket if DUT failure, manifest comparison report, documented disposition and approval |

Exclusion register review:

- **EXC-1 is invalid as written.** It excludes an entire RTL file ("entire dma_splitter.sv") with a blanket "defensive" rationale and no evidence; verification engineer approval alone is insufficient for a high-risk control block. It must name specific lines/branches, cite formal or structural proof of unreachability for each, be approved by verification lead and designer/architect, and linked to relevant features. Uncovered splitter logic in a project exercising 4 KB boundaries is more likely a missing-test signal than a defensive-code signal.
- **EXC-2 is invalid.** A whole cross of WRAP bins cannot be excluded as "not used" if AXI4 WRAP bursts are part of the protocol/VIP or product scope; if truly out of scope, that must be an explicit, approved scope decision (and likely a risk waiver), not a silent exclusion. The exercise's finding 1 suggests most WRAP cross bins are impossible (lengths other than 2/4/8/16); those can be removed via model \`ignore_bins\` with spec reference and review, while legal WRAP bins should be covered by tests if WRAP modes are enabled in the design/VIP. No evidence or approver is unacceptable.
- **EXC-3 is not an exclusion; it is a risk waiver request.** A legal mask value \`4'b1010\` is reachable and meaningful. "Hard to hit" is not a technical justification. The right action is a new test; if the feature were truly deferred, a documented risk waiver with scope, impact, mitigation, expiry and signoff-board approval would be needed, not a coverage exclusion.
- **EXC-4 is invalid and dangerous.** A failing assertion was disabled and recorded as an "exclusion" without investigation or approval, by an engineer who may own the check that failed. Failing assertions indicate DUT, testbench or specification issues and must be triaged and fixed; disabling a check to pass requires an explicit process with root-cause analysis and signoff-board acceptance for the specific test/condition. It should never be quietly labelled as a coverage exclusion or assigned by a testbench engineer alone.

Governance improvements: maintain one register for both exclusions and risk waivers with a \`type\` field; require approver roles (verification lead + designer/architect, plus signoff board for risk waivers); require exact objects, evidence attachments/links, review dates, status and linked feature/bug IDs; review at each milestone and at signoff; report raw and post-exclusion coverage; audit changes to the register and to skipped/disabled tests in regression manifests.

### Exercise 4: Regression capacity, seed strategy and closure maths

A block has a regression suite with:

- 80 directed tests averaging 2 minutes each (wall time on one slot).
- 40 constrained-random tests averaging 6 minutes each per run (one seed per run).
- Four configurations in scope: C0 (primary), C1 (64-bit data variant), C2 (low-power mode), C3 (emulation config, not simulated nightly).
- 24 parallel simulation slots available overnight; effective slot utilisation is 85% after launch overhead, licence waits and coverage merging.
- The nightly window is 8 hours. Signoff wants 3 simulated configurations (C0, C1, C2) with 50 random seeds each for a frozen RTL signoff campaign, run over a weekend window of 60 hours using the same 24 slots and 85% utilisation.
- Seed-saturation data from the latest closure runs on C0: 10 seeds hit 91.5% functional coverage, 25 seeds 93.8%, 50 seeds 94.6%, 100 seeds 94.8%, 200 seeds 94.9%. Three planned features are still not covered by any test: a debug-mode mid-frame switch, a counter saturation scenario, and an error-recovery sequence with back-to-back errors.

**Tasks:**

1. Compute a baseline nightly plan that fits the 8-hour window and covers directed tests on all three simulated configurations plus random seed sweeps on C0. Show the arithmetic and propose a sensible allocation.
2. Compute the wall-clock time for the signoff campaign (3 configs × 50 seeds of all 40 random tests + directed tests on each config) and state whether it fits the 60-hour weekend window. What if coverage merging and regression reruns add 15% overhead on top of the effective slot utilisation?
3. Based on the saturation data, how many random seeds are justified for signoff, and what should the team do about the remaining coverage gap?
4. Propose regression tiers and a triage/exit plan for the weekend signoff campaign.

**Hint:** Convert everything to slot-minutes: total work = sum over configs of (directed minutes + seeds × random tests × random minutes). Effective slot capacity per window = slots × window hours × 60 × utilisation. For C0 nightly, include directed tests on the other configs in the budget. Think about whether all 50 seeds are equally valuable for all random tests or whether the least productive tests can run fewer seeds while targeted tests get more; justify any split from the data. For the gap, note saturation means more seeds of the same tests will not help; new tests/constraints are needed.

**Worked solution:**

1. **Nightly plan (8-hour window, 24 slots, 85% utilisation).**
   - Effective slot-minutes available = 24 × 8 × 60 × 0.85 = 9,792 slot-minutes.
   - Directed tests: 80 × 2 = 160 min per configuration. On three configurations (C0, C1, C2) = 480 slot-minutes.
   - Remaining budget for random tests on C0 = 9,792 − 480 = 9,312 slot-minutes. One seed of all 40 random tests costs 40 × 6 = 240 slot-minutes, so at most floor(9,312 / 240) = 38 complete seed sets fit. That is plenty for nightly; for example run 20 seeds nightly on C0 (20 × 240 = 4,800 slot-minutes), total = 480 + 4,800 = 5,280 slot-minutes (about 4.3 hours wall at 85% utilisation), leaving ample headroom for triage, coverage merge, a smoke pass on C1/C2 random tests, or more seeds. A reasonable plan: directed all 3 configs (480), 20 random seeds on C0 with full suite (4,800), 4 seeds on C1 and 4 on C2 for basic config random coverage (2 configs × 4 × 240 = 1,920), total 7,200 slot-minutes = 24 × 60 × ... wall = 7,200 / (24 × 0.85 × 60) = 5.88 hours, within 8 hours with buffer. Adjust upward to ~25 seeds total if runtime variance is low; monitor per-test runtimes.

2. **Signoff campaign.**
   - Per configuration: directed 160 min + random 50 seeds × 240 min/seed = 160 + 12,000 = 12,160 slot-minutes.
   - Three configurations: 36,480 slot-minutes.
   - With 24 slots × 85% utilisation: effective capacity per wall-minute = 24 × 0.85 = 20.4 slot-minutes per minute. Wall time = 36,480 / 20.4 = 1,788.2 minutes = 29.8 hours, which fits the 60-hour weekend window comfortably.
   - If merging/reruns add 15% overhead on top (multiply work by 1.15): 36,480 × 1.15 = 41,952 slot-minutes, wall = 41,952 / 20.4 = 2,056.5 minutes = 34.3 hours, still fits. Note also the parallel efficiency assumption: very long individual tests or coverage merge serialisation can reduce effective parallelism; verify the longest single test is far below the wall time (6 min vs 30+ hours here, fine).

3. **Seeds and the remaining gap.**
   - Coverage gains: 10 → 25 seeds adds 2.3 points; 25 → 50 adds 0.8; 50 → 100 adds 0.2; 100 → 200 adds 0.1. The curve is strongly flattening by 50 seeds; going from 50 to 200 seeds adds ~0.3 points at 4× the random compute. For this suite, 50 seeds per random test (2,000 random runs per config) is a defensible signoff target for existing tests, with 25 seeds during nightly and extra seeds targeted at known bug-hunting tests if triage shows value. Document the saturation evidence in the plan/report.
   - However, saturation at ~94.9% with three planned features not covered by any test proves that **more seeds are not the answer**. The missing features need new tests/constraints: a directed debug-mode mid-frame switch test, a counter saturation test (possibly using backdoor/accumulated packets or a tester-accessible preload/wrap mechanism, with care that the normal increment path is also covered), and a back-to-back error recovery sequence/test. After adding these, re-evaluate coverage and seed needs; the signoff seed count can remain 50 once new tests are validated, with a fresh saturation check on the new suite.

4. **Tiers and weekend triage.**
   - Pre-campaign smoke on the frozen RTL and testbench (minutes) to catch build/connection issues; confirm manifests and coverage options (checks enabled, same covergroup definitions).
   - Nightly running 20 C0 seeds plus directed configurations; weekend signoff campaign with 3 configs × 50 seeds × all 40 random tests plus directed tests on each config (the 36,480 slot-minute workload, 34.3 hours with overhead), launched in reproducible batches with coverage merge and unique logs.
   - Triage rota across the weekend: every failure classified (DUT, testbench, spec, infra, flaky, waiver) with reproduction seed/log captured; high severity escalated immediately; do not auto-retry to pass.
   - Exit criteria: 100% pass of signoff tests/seeds (after legitimate fixes and reruns), coverage merged and reviewed, no new unexplained failures, manifests archived. If a DUT bug is found and fixed over the weekend, the RTL freeze is broken: rerun affected feature tests and smoke on the new revision, update delta signoff and coverage manifests; do not mix pre-fix and post-fix results without recording them. Add a post-mortem note that the missing tests should have been planned earlier (plan gap), and update the plan and coverage model.

### Exercise 5: Signoff review decision and delta signoff

A signoff review is presented with this summary for an SoC peripheral subsystem (UART, SPI, I2C, timers and DMA; 4 product configurations):

- Functional coverage: 100% post-exclusion (covering all 14 mandatory covergroups). Exclusions: 120 functional bins excluded, 80 of them recorded as "bin not hit; feature deferred to next release", 40 as "constraint makes bin unreachable".
- Code coverage: 93.4% branch, 97.1% line. Uncovered items listed but not reviewed. No formal unreachability proofs attached.
- Assertions: 300 assertions planned; 288 present and passing. 8 disabled "temporarily" for known issues; 4 not implemented.
- Formal: 22 properties; 19 proven, 2 bounded to depth 20 (no rationale), 1 falsified with a bug marked "won't fix". 3 cover properties unreachable, not analysed. Assumption \`a_all_requests_legal\` not reviewed.
- Regression: Configuration C0 ran 1,500 seeds with 100% pass; C1 ran smoke only; C2 and C3 not run. Two failing tests in C0 were "temporarily removed from regression list" without tickets.
- Bugs: 3 open high-severity UART errors (no workarounds) marked "deferred to post-silicon software workaround"; 14 open medium; bug discovery rate rose in the last month after an RTL change to the DMA without corresponding verification update.
- GLS: not run. CDC: waived by the designer as "synchronous design" without CDC tool run; clocks section of spec lists three asynchronous clock domains.
- Software/emulation: boot tests passed on emulator for reduced configuration; full configuration not attempted.
- Report has no residual-risk section, no manifest/seed list and no approvals yet.

**Tasks:**

1. Decide whether to approve, approve with conditions, or reject. Justify using the evidence and criteria principles from the lesson.
2. List the concrete required actions (blocking versus conditions) and who should own each.
3. Describe the delta verification and re-signoff actions needed after a late RTL fix to the DMA arbiter that also changes an interrupt status bit timing.

**Hint:** A signoff decision is about whether the stated scope is verified with acceptable residual risk, not about being agreeable. Look for evidence gaps that prevent a defensible decision (unreviewed code coverage, unreviewed assertions/formal assumptions, missing configurations, disabled checks, untriaged removed tests, open high-severity bugs, CDC contradiction, no GLS where required, no manifest). Distinguish issues that can be conditions (clearly scoped follow-up) from those that must block approval because the evidence cannot be trusted or risk is unmitigated. For delta signoff, trace the changed logic to features, tests, checkers, coverage, assertions, formal properties and configurations.

**Worked solution:**

1. **Decision: reject/defer signoff** (or at minimum do not approve; if a board insists on a conditional path, only after the blocking actions are completed and re-reviewed). Rationale:
   - **Coverage is misleading:** 80 functional bins excluded as untested deferred features are risk waivers, not technical exclusions; post-exclusion 100% cannot be counted as verification closure for those features. Scope decisions must be explicit and approved by the right authority with residual risk documented. Unreachable bins lack justification/proofs. Code coverage holes are unreviewed, which is a direct violation of the closure criteria.
   - **Checks are incomplete or knowingly disabled:** 12 planned assertions absent/disabled without approved root-cause disposition, and an unreviewed global assumption \`a_all_requests_legal\` in formal can make proofs vacuous or hide illegal-traffic bugs; a falsified property marked "won't fix" without review is unacceptable. Bounded proofs lack bounds rationale. Formal covers unreachable not analysed.
   - **Regression scope is insufficient and compromised:** Only C0 ran at full seeds; C1 smoke only; C2/C3 untested, despite four configurations in scope. Removing failing tests without tickets destroys traceability and hides known failures. No manifests/seeds in the report makes results unauditable.
   - **Open high-severity bugs with no workaround** contradict the "zero open high/critical with workarounds/mitigation" criterion; "post-silicon software workaround" is a risk decision for the signoff board, not something a team can defer unilaterally, and UART errors may affect boot/console.
   - **Structural contradiction:** CDC waived without a tool run while the spec lists three asynchronous clock domains. Even if some crossings are synchronised, a documented CDC analysis is required; a designer waiver alone is not verification evidence.
   - **Late RTL change with rising bug rate:** The DMA RTL change without plan/test updates means evidence for affected features may be stale or incomplete, and the rising discovery curve signals instability.
   - Missing GLS may or may not be blocking depending on project criteria/scope, but if criteria required GLS or if the product needs reset/X/scan checks on the netlist, it must be completed or the scope/risk formally accepted by the signoff board.
   - Positive evidence (functional coverage on implemented tests, emulator reduced-config boot) is real but covers only part of the scope; it does not justify approval for the whole subsystem.

2. **Required actions:**
   - **Blocking (must be resolved before signoff can be recommended):**
     - Re-baseline scope: move all 80 deferred functional bins into either (a) real tests added and passing, or (b) explicit de-scope decisions approved by system architect/product owner with documented residual risk and signoff-board acceptance; do not count them as exclusions for coverage. Obtain technical evidence (proof/experiment) for the 40 "unreachable" bins or cover them.
     - Review every uncovered code item; fix tests/models or attach formal/structural unreachability evidence; have exclusions approved by verification lead + design lead/architect per policy.
     - Disposition the 8 disabled and 4 unimplemented assertions: root-cause each, fix or obtain approved check-disable waiver with scope, owner and expiry; never leave silently disabled. Investigate the falsified property/won't-fix bug and resolve with design/architecture.
     - Review and justify formal assumptions against the spec (including \`a_all_requests_legal\`), correct any over-constraint, add covers/vacuity analysis, document bounded proof depths and engine settings; have a second reviewer sign off high-risk formal results.
     - Reinstate or formally disposition the two removed failing tests, with tickets, failure logs and fixes/waivers; audit the regression manifest for other silent removals.
     - Resolve the 3 open high-severity UART bugs (fix and verify, or obtain signoff-board approved risk mitigation and software/hardware workaround accepted by all stakeholders); triage the 14 medium bugs and decide closure/waiver per criteria.
     - Run a proper CDC/RDC analysis across the three clock domains with waivers reviewed; re-verify or correct the "synchronous" claim.
     - Complete required regression coverage: full planned regressions on all in-scope configurations C0–C3 (or formally de-scope them with impact/risk acceptance); regenerate merged coverage and manifests from the frozen RTL/testbench with checks enabled.
     - Perform delta verification for the late DMA RTL change: map changed arbiter/interrupt logic to affected features, update tests/checkers/coverage/formal assertions, rerun affected regressions and formal proofs; check bug trend after fixes.
     - Complete GLS according to the project plan or obtain explicit documented criteria waiver/risk acceptance; include reset/X checks.
     - Rewrite/complete the verification report: scope, baseline, all evidence, exclusions and waivers (separate registers), open bugs/risks, formal status, manifests, residual risks, approvals.
   - **Conditions after approval (if board approves after blockers are cleared):** software workaround verification for any waived bug; post-silicon validation hooks; re-review waiver expiry dates; monitor deferred features; emulation full-config boot attempt as a planned follow-up where in scope; archive all manifests.
   - **Owners:** verification lead for plan/coverage/regression/report, feature verification engineers for tests/coverage/failed triage, testbench/VIP architect for assertion bind/checker review, formal engineer + independent reviewer for formal assumptions/bounds, design engineers/architect for RTL fixes/exclusions/CDC waivers, software lead for UART workaround and emulation/boot scope, signoff board for risk waivers and scope de-scope.

3. **Delta verification after the late DMA arbiter fix changing interrupt status timing:**
   - **Impact analysis:** Identify the affected features (DMA arbitration F-DMA-008, interrupt status/timing F-DMA-004, error abort/status F-DMA-005, scatter-gather if arbiter changes scheduling, performance F-DMA-012), downstream blocks/software that consume DMA interrupts, and the RTL hierarchy/assertions/formal properties touched.
   - **Test updates:** Re-run all DMA directed and random regressions (all configurations/seeds) plus interrupt and concurrency tests; add or update directed tests asserting the new status timing (setup/configurable latency if applicable) and clearing races; ensure removed/disabled tests scenario is covered; add regression test for any new bug found.
   - **Checker updates:** Update scoreboard expected interrupt timing/status, SVA assertions on interrupt set/clear ordering, synthesizable checkers/emulation probes used for software bring-up, and testbench predictors/RAL interrupt modelling; validate changed checkers with negative tests.
   - **Coverage updates:** Adjust coverage model for new timing/status behaviour (coverpoints/bins for new interrupt timing if the spec changed), re-run coverage merge from affected tests/configs; re-check code coverage of changed arbiter/interrupt RTL and review new uncovered items; re-check formal reachability.
   - **Formal:** Re-prove arbiter mutex/work-conservation/fairness and interrupt/status properties on the new RTL; verify assumptions still hold and any bounded proofs rerun; add property for new status timing if spec defines it.
   - **Regression and signoff:** Re-run smoke, affected feature regressions, full signoff regression on frozen new revision (or approved delta set) with manifests; re-run CDC/lint checks for changed RTL if clock/reset domains touched; obtain delta signoff approval and update verification report baseline/revision and residual risk; re-issue approvals because the signed design revision has changed. If the fix happens after tape-out, treat it as a new ECO flow with full impact analysis and signoff per organisation process.

## Summary

- **Verification planning** turns a specification into a risk-based, traceable contract: what will be verified, how, what evidence proves completion, who owns each item and when it must be ready. **Signoff** is the evidence-based decision to accept the residual verification risk for a defined revision, configuration and scope.
- A sound plan contains scope and spec baseline, risk-ranked atomic **features**, **test intents** (scenario + expected behaviour), tests, checkers, coverage items, configurations, regression tiers, exclusion policy, signoff criteria and change history. Every feature should trace through intents, tests, checkers, coverage items and results to bugs and waivers.
- **Risk ranking** uses severity × likelihood to allocate effort and choose methods: simulation for block-level functional/random closure, formal for control invariants, protocols, vacuity-sensitive and unreachability questions, emulation/prototype for software and long stress, GLS/static for netlist, timing, reset/X, CDC and power concerns.
- **Functional coverage** is a model of the plan and spec, not of the existing tests. Define explicit bins for meaningful values, boundaries and transitions; targeted crosses; \`illegal_bins\` for impossible values; documented \`ignore_bins\`; and per-instance covergroups sampled once at the right transaction boundary by monitors.
- Covergroup options matter: \`option.per_instance = 1\` preserves instance detail, \`option.at_least\` requires repeated hits, \`option.weight\`/\`goal\` control averaging and targets without changing bin definitions, and \`option.auto_bin_max\` bounds automatic binning. Avoid auto-binning wide signals and giant crosses; check sampling, lifecycle and wiring with coverage counts.
- **Code coverage, assertion coverage, formal coverage and mutation coverage** complement functional coverage. Code coverage finds untested implementation but not missing features or weak checking; assertion activity reveals vacuity and unexercised checks; formal proves or bounds properties and proves cover unreachability; mutation testing measures whether tests and checkers actually detect injected faults.
- **Regression** must be tiered (smoke, nightly, weekly/soak, signoff), seed- and configuration-aware, reproducible and run with checking enabled. Seed saturation means more seeds no longer add coverage or bugs; add new scenarios/constraints instead. Every failure is classified, reproduced and tracked; flaky tests and testbench bugs are defects, not noise.
- **Coverage closure** iteratively classifies each hole: missing test/scenario, constraint blockade, coverage-model/sampling bug, unreachable/dead RTL (with proof), out-of-scope configuration, checker/antecedent issue, formal inconclusive result, or tool/merge artifact. Fix real gaps first; exclusions must be specific, justified with evidence, approved and reviewed. Untested deferred features are risk waivers for the signoff authority, not coverage exclusions.
- **Signoff criteria** are agreed early, measured against evidence and include plan closure, functional/code/assertion/formal coverage, regression pass, bug status, GLS/reset/X, static checks, emulation/software evidence where applicable, checker validation, and documentation. The **verification report** tells the auditable story behind every number: scope, baseline, methods, traceability, coverage, exclusions, regressions, bugs, formal status, residual risk, conditions and approvals.
- **Change control and delta verification** are mandatory: any RTL, spec, constraint or configuration change after signoff requires impact analysis, updated tests/checkers/coverage/formal evidence, rerun regressions and re-signoff for the affected scope. Checker validation (negative tests, fault injection, scoreboard self-checks, mutation sampling) answers "who checks the checker".
- Healthy projects show rising plan completion, tapering bug discovery with timely closure, stable regression pass rates, coverage built from spec-based models, reviewed exclusions and non-vacuous assertions. Red flags include flat bug curves with weak checks, late bug spikes, silent test removals, disabled checks, exclusions without proof and coverage percentages rising faster than verification understanding.

## Interview questions & answers

**Q1. What is a verification plan and what makes a feature testable?**
**A:** A verification plan is the controlled contract connecting the specification baseline to verification features, test intents, tests, checkers, coverage items, configurations, regression tiers, exclusions, signoff criteria and evidence. A testable feature is atomic (one distinguishable capability or rule), unambiguous with a specification reference or agreed interpretation, observable/checkable (you can imagine a stimulus and an expected pass/fail observation), risk-ranked, scoped to specific modes/configurations, and owned. Vague phrases like "robust operation" are split into concrete behaviours such as specific error responses, boundary handling, ordering, interrupt behaviour and reset states before planning tests.

**Q2. How do you extract verification features from a specification, and what do you do with ambiguities?**
**A:** Read the spec systematically for every section, table, register field, state machine, timing diagram and interface: what can be configured, what must happen in normal operation, boundary/corner cases (min/max, empty/full, alignment, wrap, simultaneous events), error and recovery behaviour, what must never happen (invariants, deadlock, data loss, access bypass), interactions with clocks/resets/interrupts/software, and product configurations. Turn each into atomic features with spec references, risk and method. Ambiguities are findings, not assumptions to bury in tests: log the spec location, question, options, decision, owner/date and affected features/tests/assertions/coverage, and get an architect ruling before encoding it in checkers or coverage.

**Q3. How do you prioritise verification effort and choose between directed, random, formal, emulation and GLS?**
**A:** Rank features by risk = severity × likelihood, where likelihood reflects logic complexity, state/interactions, novelty/change rate, interface/clock-domain count and existing coverage history. Match method to the risk: directed tests for deterministic feature bring-up and error paths; constrained-random with reference-model scoreboards for wide data spaces and interactions; assertions and formal for protocol rules, FSMs, arbitration, ordering and invariants over all legal traces; emulation/prototype for software bring-up, full-chip integration and long stress; GLS, X-propagation and static checks for netlist/reset/timing/CDC/low-power issues. High-risk features receive multiple independent methods and early attention; low-risk items may need only register sequences or smoke tests, documented as such.

**Q4. Compare functional, code, assertion, formal and mutation coverage.**
**A:** Functional coverage is user-defined covergroups/bins/crosses/transitions (and cover properties) derived from the plan; it shows which planned scenarios were sampled. Code coverage is automatically measured RTL structure (line/statement, branch, condition, FSM state/transition, toggle); it shows untested implementation but not whether features are verified or outputs checked. Assertion coverage shows whether assertions were attempted, non-vacuously satisfied, or failed; cover properties show scenario occurrence and help detect vacuity. Formal coverage jointly refers to proof status (proven/bounded/falsified/inconclusive), cover reachability (reached or unreachable with proof), and vacuity/assumption review. Mutation coverage injects small RTL faults and measures how many the testbench and checkers detect (killed) versus miss (survived) or cannot distinguish (equivalent); it tests the sensitivity of verification itself. They are complementary: no single family proves correctness.

**Q5. Explain covergroup instance versus type coverage, and the roles of \`option.per_instance\`, \`option.weight\`, \`option.goal\` and \`option.at_least\`.**
**A:** A covergroup type is the definition (coverpoints, crosses, bins); each \`new()\` creates an instance. Type coverage aggregates coverage across instances (subject to tool/type options), while instance coverage looks at one instance. With \`option.per_instance = 1\`, tools store per-instance data, \`get_inst_coverage()\` returns that instance's percentage, and names set via \`set_inst_name\`/\`option.name\` make reports readable; default is 0. \`option.weight\` sets the weight of this instance in overall instance coverage (at covergroup level) or of a coverpoint/cross in the enclosing instance average; default 1. \`option.goal\`/\`type_option.goal\` set the target percentage for reports; default 100. \`option.at_least\` sets the minimum hit count for a bin to count as covered; default 1. These options affect scoring or targets, not whether the bins describe the right scenarios; changing weights/at_least to reach a number is gaming.

**Q6. Why can 100% code coverage be misleading, and how do you handle uncovered code?**
**A:** Code coverage proves only that implementation structures executed, not that the specification was satisfied or results were checked. Unreachable defensive branches, configuration-tied logic and dead code can depress coverage; conversely, high line coverage can coexist with untested feature interactions, wrong data values and vacuous assertions. Use code coverage as a gap finder: review every uncovered line/branch/condition/FSM item and determine whether it reveals a missing test scenario (add tests), a coverage-model/tool artifact (fix and regenerate), or genuinely unreachable/defensive/out-of-scope code. Exclude only specific items with evidence such as formal unreachability or synthesis tie-off references, approved by verification lead and designer/architect; never blanket-exclude files or exclude "hard" branches. Report raw and post-exclusion coverage separately.

**Q7. What is coverage closure, and what makes an exclusion or waiver acceptable?**
**A:** Coverage closure is the iterative loop of running checked regressions, merging coverage, analysing every hole, adding tests/constraints or fixing the coverage model, and re-running until goals are met with all remaining holes properly dispositioned. Classify holes as missing scenario/test, constraint blockade, coverage-model/sampling bug, unreachable/dead RTL, out-of-scope configuration, checker/antecedent issue, formal inconclusive/unreachable cover, or tool/merge artifact. Exclusions are technically justified, specific and approved removals of impossible or out-of-scope objects backed by evidence (formal unreachability proof, tie-off/scope reference). Risk waivers are decisions to accept untested or unresolved risk, requiring signoff authority approval, impact/mitigation and expiry; deferred features are risk waivers, not coverage exclusions. Both need exact object IDs, rationale, evidence, named approvers, review dates and traceability; report raw and post-exclusion coverage and never use exclusions as a substitute for verification.

**Q8. How do you structure regressions, seed sweeps and configurations, and what is seed saturation?**
**A:** Use tiers matched to cadence: smoke on each change (fast core feature/reset/boot tests), nightly full directed and constrained-random regressions across in-scope configurations with rotating/known-bug seeds, weekly/soak extended seeds and stress/GLS/emulation, and signoff on frozen RTL with a fixed seed list, full configuration matrix, coverage merge and archived manifests. Define the configuration matrix explicitly, keep tests independent and reproducible (logged seeds, tool versions, coverage options), and run with all checks enabled. Seed saturation is when additional seeds of the same tests stop producing new coverage hits or failures; at that point more seeds waste compute, so add new tests, constraints or coverage models. Compute wall time from total test-minutes divided by parallel slots and effective utilisation, and leave headroom for triage/merging.

**Q9. How do you triage failures and which metrics tell you whether verification is healthy?**
**A:** Reproduce each failure with logged seed, config, tool version and command; classify as DUT bug, testbench bug, spec ambiguity, infrastructure/environment, known/waived or flaky; file a ticket with severity, feature links, failing revision, evidence and owner; fix and verify with the original seed plus related tests; add a permanent regression test for real bugs. Treat flakiness and testbench bugs as defects (never retry-to-pass). Useful metrics: plan completion, regression pass rate, bug discovery and closure rates, reopened bugs, open bugs by severity, coverage trends (functional/code/assertion/formal), exclusion counts, and escape analysis. Healthy: early bug discovery, tapering discovery rate, timely closure, rising coverage from real tests, stable pass rate. Red flags: flat bug curve with weak checks, late bug spike, high reopen rate, silent test removal, disabled assertions, coverage rising mainly by exclusions or weight changes.

**Q10. What are typical signoff criteria and what belongs in a verification report?**
**A:** Criteria, agreed early, typically cover: all in-scope features verified with traceable passing evidence; mandatory functional coverage met (with approved exceptions); code coverage targets met with every uncovered item reviewed and exclusions approved with proof; assertions enabled, passing and non-vacuous; formal properties proven or bounded with documented/approved bounds, assumptions reviewed and covers reached; signoff regression 100% pass on frozen RTL and agreed configurations/seeds; no open critical/high bugs or explicit signoff-board waivers with mitigation; required GLS/reset/X, lint/CDC/RDC/low-power and emulation/software checks complete; checker validation done; documentation and independent approval complete. The verification report documents scope/baseline, methodology, traceability/plan completion, coverage (raw and post-exclusion), regression manifests/results, bug summary, formal/GLS/static/emulation evidence, exclusion and waiver registers, residual risks/conditions, and approvals, with a clear recommendation.

**Q11. How do formal results fit into the plan and signoff, and what pitfalls must you check?**
**A:** Formal features are plan items with properties, assumptions, environment constraints, cover directives and proof status. Engine results must be reported precisely: proven (unbounded), falsified (counterexample becomes a bug or trace for simulation), bounded (holds to depth N; useful but not proof), inconclusive (capacity/tool limits; may need decomposition, lemmas, abstractions or reconsidering bounds). Cover properties check reachability and guard against vacuity: an unreachable antecedent can make an implication vacuously true, so important scenarios/antecedents need covers hit, and proven-unreachable covers must be explained (dead logic, spec impossibility, or over-constraint). Assumptions must be justified by spec and independently reviewed; inconsistent or over-constraining assumptions can make every proof vacuous, so run assumption consistency/cover checks. Never call bounded a full proof or disable a falsified property without root-cause and governance.

**Q12. What is delta verification/re-signoff and why is it needed after a late RTL fix?**
**A:** Signoff applies to a specific RTL revision, testbench/tool versions, configuration set and specification baseline. Any change after signoff (RTL fix, spec update, constraint change, new configuration) invalidates part of the evidence. Delta verification is the impact analysis and verification of that change: map the changed logic/spec to affected features, tests, checkers/scoreboards, coverage items, assertions/formal properties, configurations and software/emulation workloads; update tests/checkers/coverage as needed; rerun the relevant directed/random regressions, formal proofs and static/GLS checks; regenerate merged coverage; review new holes; validate changed checkers with negative tests; then re-approve signoff for the new revision with updated report, residual risks and manifests. For example, changing DMA arbiter logic and interrupt status timing affects arbitration/fairness formal properties, concurrency tests, interrupt/status coverage, software timing expectations and emulation probes, so all of those must be re-verified even if the change looks small.

## References

- IEEE Std 1800-2017, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE, 2017, https://ieeexplore.ieee.org/document/8299595 — functional coverage, assertions, covergroups, sampling and verification language features.
- Accellera Systems Initiative, *Universal Verification Methodology (UVM) 1.2 User Guide*, 2014, https://www.accellera.org/downloads/standards/uvm — testbench architecture, sequences, checking, coverage integration and verification reuse.
- Janick Bergeron, *Writing Testbenches: Functional Verification of HDL Models*, 2nd ed., Springer, 2003 — verification planning, testbench architecture, coverage and signoff methodology.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd ed., Springer, 2012 — covergroups, functional coverage, assertions, constrained-random verification and checking.
- Harry Foster, Adam Krolnik and David Lacey, *Assertion-Based Design*, 2nd ed., Springer, 2004 — assertion planning, SVA, formal property verification and assertion coverage/vacuity.
- Janick Bergeron, Eduard Cerny, Alan Hunter and Andrew Nightingale, *Verification Methodology Manual for SystemVerilog*, Springer, 2006 — verification planning, coverage closure, assertion and testbench methodology.
`,
    academic: {
      "prerequisites": [
        "systemverilog-basics",
        "assertions-sva",
        "coverage",
        "uvm-agents-environment"
      ],
      "outcomes": [
        "Explain verification planning and signoff as risk-management and evidence-based decision processes tied to a specification baseline and revision",
        "Extract atomic, testable, spec-traceable features from specifications, register maps, protocol rules and system requirements, and log and resolve ambiguities explicitly",
        "Score features by severity and likelihood and choose verification methods across directed tests, constrained-random, assertions, formal, emulation and static checks",
        "Build a verification plan that links features, test intents, tests, checkers, coverage items, configurations, owners and evidence with bidirectional traceability",
        "Design functional coverage models with explicit bins, transitions, targeted crosses, ignore/illegal bins and appropriate covergroup options and sampling points",
        "Explain covergroup instance versus type coverage and the effects of per_instance, at_least, weight, goal, auto_bin_max and sampling discipline",
        "Distinguish functional, code, assertion, formal and mutation coverage and describe the blind spots of each metric family",
        "Construct tiered regression plans with seed strategies, configuration matrices, failure triage, bug lifecycle and health metrics",
        "Classify coverage holes, drive closure with tests or justified exclusions, and govern exclusions and risk waivers with evidence and approvals",
        "Define project-specific signoff criteria, assemble an auditable verification report, and plan delta verification and re-signoff after changes"
      ],
      "glossary": [
        {
          "term": "Verification plan",
          "definition": "A versioned, risk-based contract linking a specification baseline to verification features, test intents, tests, checkers, coverage items, regressions, exclusions, signoff criteria and evidence."
        },
        {
          "term": "Feature",
          "definition": "An atomic, testable, unambiguous and spec-traceable statement of a capability or rule that must be verified, with an owner and risk ranking."
        },
        {
          "term": "Test intent",
          "definition": "A description of a verification scenario stating preconditions, stimulus, expected DUT observation and the checking mechanism, independent of a specific test implementation."
        },
        {
          "term": "Traceability matrix",
          "definition": "A bidirectional mapping from features through test intents, tests, checkers and coverage items to results, bugs and waivers, used for gap analysis and signoff audits."
        },
        {
          "term": "Risk score",
          "definition": "A prioritisation value such as severity multiplied by likelihood, used to allocate verification effort and choose methods for each feature."
        },
        {
          "term": "Verification signoff",
          "definition": "The formal evidence-based decision to accept residual verification risk for a defined design revision, configuration set and scope; it is not proof that zero bugs exist."
        },
        {
          "term": "Functional coverage",
          "definition": "User-defined coverage (covergroups, bins, crosses, transitions and cover properties) that records whether planned scenarios were sampled."
        },
        {
          "term": "Covergroup instance and type",
          "definition": "A covergroup type is the definition of coverpoints and crosses; each construction creates an instance whose coverage can be tracked separately when option.per_instance is enabled, while type coverage aggregates instances."
        },
        {
          "term": "Cross coverage",
          "definition": "Coverage over combinations of bins from multiple coverpoints, optionally filtered by cross select expressions, ignore_bins and illegal_bins."
        },
        {
          "term": "Transition bin",
          "definition": "A coverage bin matching an ordered sequence of sampled values on a coverpoint, such as a state transition or handshake sequence."
        },
        {
          "term": "ignore_bins and illegal_bins",
          "definition": "Coverage bin specifiers that exclude values from a coverpoint or cross denominator with a documented reason (ignore_bins) or flag impossible values as errors when hit (illegal_bins)."
        },
        {
          "term": "Code coverage",
          "definition": "Automatically measured RTL structure coverage (line, branch, condition, FSM state/transition, toggle) showing which implementation structures executed; it does not show whether intended features were verified or outputs checked."
        },
        {
          "term": "Vacuity",
          "definition": "A property pass that occurs without genuinely exercising the intended scenario, typically because the antecedent never held or an assumption over-constrained the environment; tracked with non-vacuous success metrics and covers."
        },
        {
          "term": "Formal proof status",
          "definition": "The classification of a formal property as proven (unbounded), falsified with a counterexample, bounded to a depth, or inconclusive; bounded results are not full proofs."
        },
        {
          "term": "Unreachability proof",
          "definition": "Formal or structural evidence that an RTL state, branch, cover or scenario cannot occur under legal inputs and assumptions, used to justify a specific coverage exclusion."
        },
        {
          "term": "Mutation testing",
          "definition": "Injecting small systematic faults into RTL and measuring how many mutants the tests and checkers kill, how many survive, and which are equivalent, to assess verification sensitivity."
        },
        {
          "term": "Coverage closure",
          "definition": "The iterative process of analysing coverage holes, adding tests or constraints, fixing coverage models, and documenting justified exclusions or waivers until goals are met and every hole is dispositioned."
        },
        {
          "term": "Exclusion and risk waiver",
          "definition": "An exclusion removes a specific impossible or out-of-scope object from coverage with technical evidence and approval; a risk waiver documents acceptance of untested or unresolved risk by the signoff authority."
        },
        {
          "term": "Seed saturation",
          "definition": "The point where additional random seeds of the same tests no longer produce meaningful new coverage or bug discoveries, indicating that new tests or constraints are needed instead."
        },
        {
          "term": "Verification report",
          "definition": "The auditable signoff package describing scope, baseline, methods, traceability, coverage, regressions, bugs, formal/static/emulation results, exclusions, residual risks, conditions and approvals."
        },
        {
          "term": "Delta verification",
          "definition": "Impact analysis and re-verification of affected features, tests, checkers, coverage and formal properties after a change to RTL, specification, constraints or configuration, followed by re-signoff."
        },
        {
          "term": "Checker validation",
          "definition": "Evidence that checkers and assertions can detect failures, obtained through negative tests, fault injection, scoreboard self-tests, non-zero checked transaction counts and mutation sampling."
        }
      ],
      "quiz": [
        {
          "id": "planning-q1",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "Which statement best describes the role of a verification plan?",
          "options": [
            "A list of test names that the regression script will execute in nightly builds",
            "A risk-based contract linking specification features to test intents, tests, checkers, coverage, exclusions, signoff criteria and evidence",
            "A coverage dashboard that reports the percentage of bins hit after each regression",
            "A document written after tape-out to summarise how many bugs were fixed"
          ],
          "answer": 1,
          "explanation": "A verification plan is the controlled link between the specification baseline and all verification work and evidence: atomic features, risk-ranked intents, tests, checkers, coverage items, configurations, regressions, exclusion policy and signoff criteria. A test list, dashboard or post-hoc bug summary is only one small part."
        },
        {
          "id": "planning-q2",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "A block reports 100% line and branch coverage, every test passes, and later a bug escapes on a legal feature interaction that was never explicitly tested. Which conclusion is most accurate?",
          "options": [
            "The coverage report must be wrong, because 100% branch coverage proves all legal interactions were executed and checked",
            "Code coverage shows which implementation structures executed, but it does not ensure that the specification features, test intents, coverage model or checkers covered the missing interaction",
            "The bug must be in dead code because all reachable code was covered",
            "The team should exclude the interaction from the specification so coverage remains 100%"
          ],
          "answer": 1,
          "explanation": "Code coverage measures execution of implementation structure, not whether all specification scenarios were driven, checked or modelled. Escapes like this point to reviewing the feature list, test intents, checker sensitivity and functional coverage model against the spec, and adding missing tests/bins."
        },
        {
          "id": "planning-q3",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "A reachable, legal functional coverage bin belongs to a feature that the product team decides to drop from this release. What is the correct handling?",
          "options": [
            "Add it to the coverage exclusion file with reason 'feature deferred' so post-exclusion functional coverage reads 100%",
            "Set the coverpoint weight to zero so the bin no longer affects the coverage percentage and take no other action",
            "Record an approved scope de-scope and risk waiver with residual-risk documentation by the signoff authority, keep raw and post-exclusion coverage visible, and update plan scope and traceability",
            "Delete the covergroup from the testbench so the coverage report no longer contains the bin"
          ],
          "answer": 2,
          "explanation": "A legal, reachable feature being dropped is a scope and risk decision, not a technical coverage exclusion. It must be approved by the proper authority with residual risk recorded, the plan scope and traceability updated, and coverage reported honestly rather than manipulated through exclusions, weight changes or deleted covergroups."
        },
        {
          "id": "planning-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "Because SystemVerilog limits automatic bins by default (auto_bin_max = 64), writing a coverpoint on a 32-bit address with no explicit bins produces a useful, detailed coverage model for address regions and boundary conditions.",
          "answer": "False",
          "explanation": "Automatic bins collapse the 32-bit value range into at most 64 broad ranges that do not align with meaningful page, region or boundary conditions and may include many unreachable values. Explicit bins for the address regions, boundaries and offsets in the plan are needed."
        },
        {
          "id": "planning-q5",
          "type": "short",
          "difficulty": "beginner",
          "question": "Complete the one-word term: coverage ______ is the iterative process of analysing coverage holes, adding tests or justified exclusions, and re-running until the plan's coverage goals are met with all remaining gaps dispositioned.",
          "answer": "closure",
          "explanation": "Coverage closure is the iterative loop of running checked regressions, merging coverage, classifying every hole, taking justified action (new tests, constraint changes, coverage-model fixes, or evidence-backed exclusions/waivers) and re-running until closure criteria are met."
        }
      ],
      "labs": [
        {
          "id": "planning-lab1",
          "title": "Build a risk-based verification plan and traceability matrix for a block",
          "prompt": "Choose a block with at least eight interacting features (for example the byte-stream packet filter used in the practice exercises, a DMA engine, an AXI-to-APB bridge, or a UART with FIFO and interrupts), or use a block from your own project. Produce a complete verification plan slice containing: (1) scope, specification baseline and configuration matrix (include at least two configurations or modes); (2) a feature list of at least 12 atomic, spec-traceable features with IDs, categories, severity × likelihood risk scores with short justification, and recommended verification methods; (3) an ambiguity/decision log with at least three concrete questions and proposed interpretations; (4) test intents for all high-risk features with scenario, expected observations and checking mechanism; (5) a mapping table showing features to intents, tests, checkers and coverage items, with at least ten IDs populated across the chain; (6) functional coverage code (SystemVerilog covergroups or detailed pseudocode) with explicit bins, boundary bins, a transition bin, at least two targeted crosses, justified ignore_bins/illegal_bins and a sampling plan stating where and when each covergroup is sampled; (7) a regression plan with tiers, seed strategy, configuration matrix, runtime estimate and triage categories; (8) signoff criteria and an exclusion/waiver policy template with required fields; and (9) an evidence/manifest list needed for the verification report. Review the plan for orphan features or coverage items.",
          "expectedOutcome": "A coherent, reviewed plan package where every feature traces to intents, tests, checkers and coverage; risk scores drive methods; ambiguities are explicit; coverage code uses explicit meaningful bins, valid crosses and documented ignores/illegals with clear sampling; regression and signoff criteria are specific and measurable; and exclusions/waivers are governed.",
          "solutionOutline": "Start from the specification and list features by category (normal path, boundaries, errors/recovery, protocol, configuration/registers, interrupts, reset/init, concurrency, system/software, security/power if relevant, debug). Score risk and record method choices; log ambiguities. Write strong test intents with expected observations and checkers; build the mapping table and check bidirectional traceability. Write covergroups using explicit bins for boundaries and error types, one or more transition bins for state/handshake order, crosses only for meaningful interactions with justified ignore/illegal bins, option.per_instance = 1, sampling from monitors once per completed transaction, and instance names/comments linked to feature IDs. Estimate regression slot-minutes from test runtimes and configurations; define smoke/nightly/signoff tiers and seed policy. Define signoff criteria per area, exclusion/waiver templates with evidence, approvers and expiry, and report/manifest outline. Finish with a self-review or peer review finding gaps and fixing them.",
          "rubric": [
            {
              "criterion": "Scope, configuration matrix, atomic feature list, spec references, risk scores and method choices are complete and consistent",
              "weight": 20
            },
            {
              "criterion": "Ambiguity log, test intents, checkers and bidirectional feature-to-evidence mapping are specific and traceable",
              "weight": 20
            },
            {
              "criterion": "Functional coverage model uses meaningful explicit bins, transitions, targeted crosses, documented ignores/illegals and correct sampling/options",
              "weight": 20
            },
            {
              "criterion": "Regression tiers, seed/configuration strategy, runtime estimate and failure triage categories are practical and justified",
              "weight": 15
            },
            {
              "criterion": "Signoff criteria, exclusion/waiver governance and evidence/manifest plan are specific, measurable and auditable",
              "weight": 15
            },
            {
              "criterion": "Review quality: orphan/gap checks performed, inconsistencies resolved and nomenclature/ID scheme applied",
              "weight": 10
            }
          ],
          "tool": "Any text, spreadsheet or diagram tool; optional IEEE 1800 SystemVerilog simulator or linter to syntax-check the coverage model"
        },
        {
          "id": "planning-lab2",
          "title": "Coverage closure, signoff review and delta verification exercise",
          "prompt": "Part A (Coverage closure): Create or obtain a coverage report for a small design with functional covergroups, code coverage and assertions (you may implement the covergroup from Lab 1 or the lesson's DMA/packet-filter examples in simulation, or construct a realistic report). Produce a closure log with at least ten holes covering different classes (missing test, constraint blockade, coverage-model bug, unreachable RTL, out-of-scope configuration, checker/antecedent issue, formal inconclusive, tool/merge artifact). For each hole give the classification, required action, evidence and residual risk. Write at least two exclusion/waiver register entries with exact objects, rationale, evidence, approvers, review dates and status; identify any entries that should be rejected as invalid. Part B (Signoff review): Use the following package summary or one from your own project: functional coverage 100% post-exclusion with 60 untested bins excluded; code coverage 91% branch with unreviewed holes; 6 assertions disabled and 3 unimplemented; 2 formal properties bounded with no rationale and 1 falsified property marked won't fix; C0 fully regressed, C1 smoke only, C2 not run; 2 failing tests removed without tickets; 2 open high-severity bugs deferred with a software workaround; CDC waived without a tool run despite three clock domains. Decide approve, approve with conditions, or reject; list blocking actions versus conditions, owners and evidence needed; draft the verification report outline and an executive summary text including residual risk. Part C (Delta verification): An RTL fix changes a DMA arbiter and the timing of an interrupt status bit after signoff. List the affected features, tests, checkers, coverage items, assertions/formal properties, configurations and software/emulation artifacts, and describe the delta verification and re-signoff steps.",
          "expectedOutcome": "A complete closure log that classifies holes correctly and prioritises real tests over exclusions; a governance-compliant exclusion/waiver register with invalid entries identified; a defensible signoff decision with blocking actions, owners, report outline and residual risks; and a thorough delta verification plan showing traceability from the RTL change to all affected evidence.",
          "solutionOutline": "Part A: build a hole table with columns ID, artifact, class, analysis, action, evidence, status; ensure unreachable exclusions cite formal/structural proofs and that deferred features are treated as risk waivers requiring signoff authority. Part B: reject/withhold approval because unreviewed code coverage, untested configurations, disabled assertions, unresolved falsified formal property, stripped failing tests, open high-severity bugs and the CDC contradiction prevent a defensible signoff. List blocking actions with owners (plan/coverage re-baseline and scope decisions for 60 bins, per-item code coverage review, assertion disposition, formal assumption/bound review, test reinstatement/triage, bug fixes/mitigations, CDC analysis, full config regressions, complete report/manifests) and conditions after approval. Write an executive summary that states scope, what is and is not verified, key risks and recommended next steps. Part C: map arbiter/interrupt changes to features (arbitration, interrupt status/timing, abort/error, performance), tests (directed and random arbitration/interrupt, interrupt clear races), checkers/RAL/scoreboards, coverage bins for timing/status, SVA/formal properties (mutex, work conservation, fairness, interrupt assertions, reassumed proofs), configurations and software/emulation probes; rerun impacted regressions and proofs on new revision, regenerate coverage, review new holes, update report baseline/manifests and obtain delta signoff.",
          "rubric": [
            {
              "criterion": "Hole classification, closure actions and evidence are correct and prioritise real verification over exclusions",
              "weight": 25
            },
            {
              "criterion": "Exclusion and waiver register entries are specific, justified, evidence-backed, approved and governed; invalid entries identified",
              "weight": 20
            },
            {
              "criterion": "Signoff decision, blocking actions versus conditions, owners, residual risks and verification report outline are defensible and complete",
              "weight": 30
            },
            {
              "criterion": "Delta verification impact analysis covers features, tests, checkers, coverage, formal, configurations and software artifacts with re-signoff steps",
              "weight": 15
            },
            {
              "criterion": "Clarity, traceability and use of stable IDs across artefacts",
              "weight": 10
            }
          ],
          "tool": "Any IEEE 1800 SystemVerilog simulator or linter for the optional coverage experiment; text or spreadsheet tools for the review package"
        }
      ],
      "examples": [
        {
          "id": "planning-ex1",
          "title": "Plan-driven DMA burst coverage model and SVA cover properties",
          "language": "systemverilog",
          "compileWith": [
            "Xcelium",
            "Questa",
            "VCS"
          ],
          "runWith": "Compile the DMA coverage classes and SVA cover properties with a class-based testbench or UVM environment; instantiate the coverage collector once, call write_burst/write_fsm/write_cover functions from a monitor for each completed transaction or state change, and run directed and random DMA tests. Generate functional and assertion coverage reports with per-instance details enabled and merge across seeds/configurations.",
          "expectedOutput": "Per-instance covergroup reports showing hits in the explicit DMA burst length classes (single, short, medium, long, max), response bins (okay, slverr, decerr), offset classes, channel bins and targeted cross bins; illegal bins remain at zero hits for legal traffic; transition bins record FSM paths such as idle-to-fetch, fetch-to-read, write-to-read (scatter-gather) and abort/error paths; cover properties for clean abort completion and abort request antecedents are hit with non-zero attempts and no failures; assertion reports show non-vacuous success counts.",
          "notes": "The code snippets in the lesson illustrate explicit binning, illegal/ignore bins, crosses, transitions, per-instance options and SVA cover properties for vacuity checking. Adapt bins and ignore/illegal conditions to the project specification and review every ignore_bins against spec; merge coverage only with identical covergroup definitions and checking enabled. The SVA examples assume rst_n, dma_abort_req, dma_idle and AXI valid signals exist in the interface scope; bind or include them in the DMA agent monitor as appropriate. Exact report formats, option semantics and merge behaviour vary by simulator; confirm per-instance reporting options in your tool."
        }
      ],
      "references": [
        {
          "title": "IEEE Standard for SystemVerilog - Unified Hardware Design, Specification, and Verification Language",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2017,
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8299595"
        },
        {
          "title": "Universal Verification Methodology (UVM) 1.2 User Guide",
          "authors": [
            "Accellera Systems Initiative"
          ],
          "publisher": "Accellera Systems Initiative",
          "year": 2014,
          "kind": "standard",
          "url": "https://www.accellera.org/downloads/standards/uvm"
        },
        {
          "title": "Writing Testbenches: Functional Verification of HDL Models",
          "authors": [
            "Janick Bergeron"
          ],
          "publisher": "Springer",
          "year": 2003,
          "edition": "2nd",
          "kind": "book"
        },
        {
          "title": "SystemVerilog for Verification: A Guide to Learning the Testbench Language Features",
          "authors": [
            "Chris Spear",
            "Greg Tumbush"
          ],
          "publisher": "Springer",
          "year": 2012,
          "edition": "3rd",
          "kind": "book"
        },
        {
          "title": "Assertion-Based Design",
          "authors": [
            "Harry Foster",
            "Adam Krolnik",
            "David Lacey"
          ],
          "publisher": "Springer",
          "year": 2004,
          "edition": "2nd",
          "kind": "book"
        },
        {
          "title": "Verification Methodology Manual for SystemVerilog",
          "authors": [
            "Janick Bergeron",
            "Eduard Cerny",
            "Alan Hunter",
            "Andrew Nightingale"
          ],
          "publisher": "Springer",
          "year": 2006,
          "kind": "book"
        }
      ],
      "sources": [
        {
          "url": "https://ieeexplore.ieee.org/document/8299595",
          "licence": "IEEE 1800-2017 SystemVerilog standard (paraphrased, cited only)",
          "accessed": "2026-12-29",
          "usage": "paraphrase"
        },
        {
          "url": "https://www.accellera.org/downloads/standards/uvm",
          "licence": "Accellera UVM standard page (linked, cited only)",
          "accessed": "2026-12-29",
          "usage": "link"
        }
      ],
      "version": "1.0",
      "reviewStatus": "in-review",
      "lastReviewed": "2026-12-29",
      "reviewers": [
        "SiliconVerse DV Curriculum"
      ],
      "tags": [
        "verification-planning",
        "signoff",
        "traceability",
        "risk-based-verification",
        "functional-coverage",
        "covergroup",
        "code-coverage",
        "assertion-coverage",
        "formal-coverage",
        "mutation-testing",
        "coverage-closure",
        "exclusions",
        "waivers",
        "regression",
        "triage",
        "verification-report",
        "delta-verification"
      ]
    }
  },
];
