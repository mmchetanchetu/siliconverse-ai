import type { LearningTopic } from '../types';

export const dvCoverageClosureTopics: LearningTopic[] = [
  {
    slug: 'coverage-closure-methodology',
    name: 'Coverage Closure Methodology',
    difficulty: 'advanced',
    estimatedMinutes: 75,
    summary: 'Coverage closure methodology: plan-derived coverage models, hole triage and classification, code and assertion coverage, evidence-backed waivers, stimulus and merge strategy, plus closure reviews and sign-off.',
    keyConcepts: [
      'Coverage closure as an evidence loop, not a percentage target',
      'Functional, code, assertion and derived coverage: what each proves and misses',
      'Plan-to-coverage traceability and pairing every coverage item with a check',
      'Coverpoint, cross, ignore bin and covergroup option design for closable models',
      'Monitor-sampled coverage and race-free sampling timing',
      'Reading coverage reports and classifying holes with evidence',
      'Code coverage gaps: unreachable code, tied-off signals, error paths and toggle traps',
      'SVA cover properties, vacuity and assertion coverage',
      'Evidence-backed exclusions and waivers with owner, scope and review trigger',
      'Constraint tuning, directed tests and probability-based regression sizing',
      'Coverage merge hygiene, manifests and checker enablement',
      'Closure reviews, exit criteria, sign-off packages and anti-gaming metrics',
    ],
    body: `## Overview

Coverage closure is the disciplined work of turning coverage numbers into evidence that verification is complete for an agreed set of goals. It is not the act of making a percentage reach one hundred. It is a loop: define goals from the verification plan, build coverage that measures those goals, collect it from checked tests, analyze every hole, classify why the hole exists, fix the cause (stimulus, coverage model, checker, environment, or design), and repeat until the remaining gaps are either covered or explicitly waived with evidence and sign-off.

Most teams say they "do coverage-driven verification", yet many closure efforts degenerate into a late-stage hunt for percentage points. A covergroup is written after the tests exist, a few seeds are added to make a bin hit, an exclusion file is edited until the report looks green, and a slide shows 98% functional coverage. Meanwhile, a bus protocol mode was exercised without any scoreboard checking the data, a defensive FSM state was excluded by a wildcard pattern that also hid a newly added recovery state, and a coverage hole caused by a genuinely missing test was closed by sampling the driver's configuration field instead of the monitor's observed transaction. The percentage went up; confidence did not.

This lesson teaches coverage closure as a verification methodology. It covers what each kind of coverage actually proves, how to design functional coverage that can close, how to read coverage reports and classify holes, how code and assertion coverage complement functional coverage, how to write and review exclusions and waivers without hiding risk, how stimulus and regression strategy close holes efficiently, and how to run closure reviews and sign-off. The examples use SystemVerilog covergroups, UVM analysis-based sampling and SVA cover properties, but the reasoning applies to any coverage tool and any verification environment.

> **Quick check:** A block reaches 100% functional coverage and 100% line coverage, and all tests pass. Is verification complete? **Answer:** Not necessarily. Coverage only shows that items were exercised; it does not show that the checks were enabled, that the expected values were right, that the bin definitions match the specification, or that the test plan's objectives are fully modeled. Closure requires traceability from plan objectives to coverage, proof that checking was active, and review of every waiver and known gap.

## What you'll learn

By the end of this lesson you will be able to:

- Explain what coverage closure means, why a single coverage percentage is not evidence of verification quality, and how closure differs from hitting a target number.
- Choose the right combination of functional, code, assertion and derived coverage for a verification objective, and state what each type can and cannot prove.
- Design functional coverage models from a verification plan: sampling points, meaningful bins, transitions, crosses, ignore bins, illegal bins and covergroup options that survive merging and multi-instance environments.
- Read a coverage report, list holes, and classify each hole as a stimulus gap, constraint gap, coverage model bug, checker or scoreboard gap, unreachable or dead code, configuration gap or valid exclusion candidate.
- Build an exclusion and waiver process with evidence, ownership, review and expiry, and audit exclusions so they do not hide bugs or new features.
- Close holes efficiently with constraint tuning, directed tests, cross-feature virtual sequences and regression/seed strategy, and estimate how much stimulus a hole actually needs.
- Run coverage closure tracking, reviews and sign-off: entry and exit criteria, traceability to the plan, coverage trend, waiver board and final closure package.
- Recognize and avoid the common ways teams game coverage or mistake coverage activity for verification progress.

## Getting the most out of this lesson

Read the lesson with a real or imagined block in mind: a FIFO, a bus bridge, a DMA engine or a controller with a register interface. For every technique, ask two questions: *Which verification-plan objective does this coverage item measure?* and *What check proves that behavior was correct when the bin was hit?* A coverage item without an answer to the second question is a measurement of activity, not verification.

The code examples are written in SystemVerilog and UVM conventions. They are designed to compile in a standard IEEE 1800-compliant simulator with a UVM library, but the exact coverage database format and report commands differ between tools. Where the lesson discusses report analysis, it describes what to look for in a coverage report rather than a specific menu path. Tool-specific details (such as the command-line option to merge databases) are left to the tool documentation so that nothing here goes stale or invents an option that does not exist.

Work through the exercises before reading their solutions. Several exercises give you a coverage report excerpt and ask you to classify holes; that classification skill is the core of closure work. Pay special attention to the sections on sampling from observed behavior and on waiver discipline: those two topics account for most of the difference between real closure and a green dashboard.

## The closure mindset: coverage is evidence, not a score

### Three different questions

Verification coverage answers several distinct questions, and conflating them causes bad decisions.

| Question | Coverage that answers it | What it does not answer |
|---|---|---|
| Did the stimulus exercise this feature, mode or combination? | Functional coverage (covergroups, coverpoints, crosses, transition bins), assertion covers | Whether the result was correct, whether the checkers were enabled, whether the feature behaves as specified |
| Did the RTL code execute during simulation? | Statement/line, branch, condition/expression, toggle and FSM coverage | Whether the executed code was checked, whether the right data flowed, whether untested features exist outside the modeled design |
| Did a specific temporal behavior occur? | \`cover property\`, \`cover sequence\`, assertion success coverage | Whether the property's consequent was checked in all cases; whether the property itself is complete against the specification |
| Are the checkers strong enough to detect real bugs? | Mutation coverage, fault-injection results, escape analysis | Whether stimulus reached all states where the checker applies |

A closure claim combines these answers for each objective. For example, "DMA burst crossing a 4 KB boundary with an error response" is closed only if a test (or set of tests) created that condition, the functional coverage bin recorded it, the scoreboard checked the resulting data and error status, the relevant assertion was active and not vacuous, and code coverage shows the boundary-split logic executed. Hitting the functional bin alone is one quarter of the evidence.

### Why single percentages mislead

A headline number such as "97% coverage" hides the structure of what was measured. Common ways the number is distorted:

- **Bin weighting.** A covergroup with twenty easy bins and one hard, important bin can report 95% while the critical scenario was never exercised. Conversely, one coverpoint with two bins for reset values can dominate or vanish depending on how coverage averages are computed.
- **Cross explosion.** An automatic cross of two eight-bit fields creates 65,536 bins, most of them meaningless. Coverage stays low forever, or the team adds a wildcard \`ignore_bins\` that removes far more than intended.
- **Exclusions.** Excluded bins disappear from the denominator. A coverage number that rises because bins were excluded is not a coverage improvement; it is a change in what is being measured and must be reviewed separately.
- **Merge confusion.** Per-instance coverage, covergroup type coverage and merged database coverage are different numbers. Averaging across instances can hide one instance that was never exercised, especially in multi-instance or multi-DUT configurations.
- **Code coverage without stimulus diversity.** A long random regression can reach high line coverage by repeatedly executing the same happy path and the same few error paths. The uncovered combinations are exactly where protocol and corner-case bugs live.
- **Sampling the wrong thing.** Sampling configuration or driver intent instead of observed pin or monitor behavior can produce coverage for operations that never actually happened on the interface.

For these reasons, closure targets should be defined by verification-plan objective and coverage item, not by a single aggregate percentage. Management may still want a dashboard number, but the engineering decision must be based on traceability and hole classification.

> **Quick check:** A covergroup cross reports 100% after the team adds \`ignore_bins\` for all cases where response is not OKAY. What was actually verified? **Answer:** Only the OKAY response combinations were measured; error responses were removed from the denominator. Without a separate reviewed waiver explaining why error responses cannot occur in this configuration (or a separate coverage item for them), error-response coverage is unknown, not closed.

### Coverage closure is iterative

Closure is a feedback loop that runs throughout the project, not a phase at the end. In the first week of an environment, you collect coverage to see whether the basic environment works. Early regressions expose large holes because whole features have no tests yet. As tests mature, the holes get narrower and more specific: a cross that needs two features active at once, a transition that requires a reset in the middle of a transaction, or a defensive branch that may be unreachable. Each iteration of the loop refines both the tests and the coverage model.

A useful workflow is:

| Step | Owner | Artifact | Exit condition for the step |
|---|---|---|---|
| Define goals from the verification plan | Verification lead + test plan owner | Traceability matrix with objective IDs | Every objective has a measurable coverage item or a documented rationale for no coverage |
| Implement and review coverage | Testbench engineer | Covergroups, SVA covers, sampling connections | Coverage code reviewed against the plan; sampling side and timing verified |
| Collect from checked regression | Regression owner | Coverage databases, test manifest, pass/fail results | Only passing tests with active checkers contribute to closure data |
| Analyze holes | Feature owner | Hole list with counts and context | Every uncovered or under-covered item is listed, not summarized as a percentage |
| Classify and assign | Feature owner + verification lead | Hole triage table with classification and owner | Each hole has a hypothesis, required evidence and action |
| Act and verify | Test writer or model owner | New test, constraint change, coverage fix, or waiver proposal | The action is verified to exercise and check the intended behavior |
| Re-run, merge, review | Regression owner + leads | Updated merged report and trend | Hole count and waiver ratio trends are reviewed; exit criteria evaluated |

The loop should have a cadence. Weekly or twice-weekly closure reviews during the peak verification phase keep holes from aging. A review that checks only the total percentage is not a closure review; a closure review walks the hole list and the waiver list.

> **Quick check:** Why should coverage from a failing test be investigated before being merged into the closure database? **Answer:** A failing test may have reached a bin only because the DUT or testbench behaved incorrectly, or the failure may indicate the testbench state is corrupt. Using its coverage as evidence could claim verification of a scenario that did not actually pass. At minimum, the failure must be understood and the contribution to coverage explained; normally closure data comes from passing tests.

## Coverage taxonomy: what each type proves

### Functional coverage

Functional coverage is a model of the verification plan expressed as covergroups. Each covergroup samples a set of variables or expressions at a defined event or explicit sample call and counts hits in named bins. A coverpoint divides one variable into bins; transition bins count ordered sequences; crosses combine two or more coverpoints into combinations.

Well-designed functional coverage is the primary closure evidence for *features and scenarios*, because it is derived from what the verification plan says must be tested, not from whatever RTL happens to exist. Its weakness is equally important: a covergroup only measures the bins a human modeled. If the plan says "verify all error responses" and the model only has bins for two of the five error types, the report will show 100% while three error types are untested.

### Code coverage

Code coverage is collected automatically from RTL simulation by instrumenting the design or using simulator coverage options. It measures which statements, branches, conditions, state transitions and signal toggles were exercised. It requires no manual model, which makes it excellent at finding *unexpected* holes: dead code, forgotten modes, defensive branches, tied-off configuration and error paths nobody wrote a test for.

Its weakness is what it proves: code executed, not that the behavior was meaningful or checked. A line can execute because a reset cleared it, because a tied-off default took a branch, or because a test ran but ignored the result. Code coverage on the DUT alone also says nothing about untested features that are gated off by parameters or missing from the RTL entirely; only the specification can tell you those exist.

### Assertion coverage

Assertion coverage has two related roles. First, an assertion's success and failure counts show whether a temporal rule was actively evaluated in simulation, including whether an implication was non-vacuous. Second, explicit \`cover property\` and \`cover sequence\` statements measure whether a temporal pattern occurred: a request followed by a grant within the allowed window, a full buffer followed by a stalled producer, a reset asserted mid-transfer.

Assertions prove the checker exists and the scenario was attempted; they do not replace transaction-level scoreboards that verify data integrity. A protocol handshake cover property can be hit while the data payload is corrupted if no scoreboard compares payloads.

### Derived coverage and diagnostics

Some teams add coverage categories on top of the three primary types:

- **Cross-domain coverage**: crosses between protocol transactions and DUT state, power state, interrupt state or configuration. These belong in the environment or subsystem coverage model, not inside a reusable protocol VIP, because they depend on the DUT.
- **State and configuration coverage**: ensuring every supported configuration (bus width, cache mode, clock ratio, address map) has been exercised, often modeled as covergroups sampled from configuration and monitor events.
- **Mutation coverage**: seeded bugs are inserted into RTL or checkers and the regression must fail. Mutation coverage measures checking strength, not stimulus reach, and complements functional coverage.
- **Formal coverage**: formal tools can prove unreachability or report cover traces for assertions and cover points, which is valuable evidence when classifying holes as unreachable.

| Coverage type | Built by | Primary use in closure | Typical blind spot |
|---|---|---|---|
| Functional (covergroups) | Engineer, from verification plan | Proves planned scenarios and combinations were exercised | Only shows what was modeled; can be sampled at the wrong time or from wrong data |
| Code (line/branch/condition/toggle/FSM) | Simulator instrumentation of RTL | Finds unexercised RTL, dead code, missing error tests and tied-off signals | Execution does not imply checking or meaningful data |
| Assertion (\`assert\`/\`cover\`) | Engineer, temporal properties | Proves temporal behavior occurred and checkers were active | Covering an event does not check payload correctness; vacuous pass can hide nothing happening |
| Derived (cross-config, state) | Environment/subsystem team | Ties protocol or functional behavior to system state | Easy to explode and hard to merge across configurations |
| Mutation / fault injection | Scripts on RTL or checkers | Measures whether checks detect injected faults | Expensive; complements rather than replaces coverage items |

> **Quick check:** Which coverage type is most likely to reveal that a reset-during-transfer recovery branch in the RTL was never executed? **Answer:** Code coverage (branch or FSM transition coverage), because the branch exists in the RTL regardless of whether anyone remembered to model it in the functional coverage plan. Functional coverage might also reveal it if the plan included reset-during-transfer, but code coverage catches what the plan forgot.

## Traceability: from plan objectives to coverage and tests

A closure report becomes defensible when every verification-plan objective can be traced to the coverage that measures it, the tests that exercise it, and the checks that verify it. A practical traceability row might look like this:

| Objective ID | Plan requirement | Coverage item(s) | Check(s) | Tests / seeds | Initial status | Closure action |
|---|---|---|---|---|---|---|
| PLAN-BUS-012 | Write burst must split at 4 KB boundary | \`cg_bus.cx_size_burst_boundary\` bin \`split_4k\`; SVA \`p_split_request\` cover | Scoreboard compares all beats and responses; assertion checks split timing | \`bus_boundary_test\`, random \`bus_rand_test\` seeds | Bin uncovered after first regression | Add directed crossing test; confirm scoreboard checks split response; add constraint knob for boundary addresses |
| PLAN-ERR-004 | Error response on decode miss | \`cg_resp.cp_resp.err_decode\`; \`cg_bus.cx_burst_resp\` bin | Error scoreboard expects \`SLVERR\` and no side effects | \`bus_error_test\` | Bin covered, scoreboard active | Keep; add assertion cover for error followed by idle |
| PLAN-PERF-001 | Back-to-back transactions maintain throughput | \`cg_bus.cp_b2b\`; cover property \`p_b2b_two\` | Performance monitor counts stalls | \`bus_perf_test\` | Cover property not written | Add cover property and sampled counter check; re-run |

Maintaining this table is mostly bookkeeping, and it is the bookkeeping that prevents the two classic failures: a plan objective that nobody measures, and a high coverage number that nobody can connect back to a requirement. The traceability matrix does not need a heavyweight tool; a version-controlled table reviewed at closure meetings is enough for most blocks.

Two practical rules keep traceability honest:

1. **Every plan objective needs a coverage item or an explicit reason why coverage cannot measure it.** Some objectives, such as documentation quality or formal-only properties, may be tracked by review or proof instead. Mark them as such rather than leaving them untracked.
2. **Every coverage item needs a check.** If a covergroup samples a transaction feature that the scoreboard does not verify, either add the check or record the limitation. A bin hit on an unverified feature is activity data, not closure evidence.

> **Quick check:** The verification plan has an objective "all supported clock ratios must be tested". Where should the corresponding coverage live? **Answer:** In a configuration/state coverage group sampled when a test starts or when the clock-ratio setting is applied, cross-referenced with a smoke transaction so it proves traffic ran under each ratio. Sampling only the configuration register write does not prove the functional traffic worked at that ratio.

## Designing functional coverage that can actually close

### Start from the plan, not from the RTL

The worst time to design coverage is after the tests are written, by looking at which RTL signals happen to be accessible. That produces coverage that mirrors the implementation rather than the specification and leaves gaps where the plan and the RTL disagree.

Start with each verification-plan objective and translate it into measurable items. A useful translation table forces the author to answer four questions: what varies, what combinations matter, what temporal sequence matters, and when during simulation the values are valid.

| Kind of objective | What to measure | Preferred coverage construct | Sampling source |
|---|---|---|---|
| Supported transfer sizes | Each legal size and boundary | Coverpoint with explicit bins for each size or range | Monitor transaction item when a transfer completes |
| Burst type crossed with size | Legal and risky combinations | Cross with explicit ignore bins for impossible pairs | Monitor transaction item |
| Error responses by type and region | Each error kind in each address region | Cross of response and decoded region | Monitor item including response status |
| Back-to-back transfers | Same-direction transfer immediately following another | Transition bins on sampled sequence, or SVA \`cover property\` | Monitor events or interface SVA |
| Reset or abort during transfer | Recovery behavior | \`cover property\` for the temporal pattern plus functional bins on resulting status | Interface assertions and monitor status field |
| Configuration support | Every supported configuration exercised with real traffic | Covergroup sampled on traffic completion, referencing active config | Environment configuration plus monitor transaction |
| Timing corners | Minimum and maximum delays and ratios | Bins on measured latency or ratio, or assertion covers | Monitor timestamps or timing checker |

Two design principles follow from the table. First, protocol and transaction coverage should be sampled from observed transactions published by the monitor, not from the sequence item the test sent or from driver configuration. The observed item is the one that proves what reached the bus. Second, state-dependent objectives (configurations, power modes, DUT state) should be crossed with at least a minimal traffic item or completion indicator; sampling only a configuration register write proves the software was written, not that traffic worked in that configuration.

> **Quick check:** The verification plan says "verify all error responses on the bus". The engineer writes a coverpoint on the monitor item's response field with bins for each response code. What important dimension is still missing? **Answer:** Which operation or region produced the error. An error response can occur on a read, a write, a burst, a specific address region or a boundary access. Without crossing response with operation, size or region as required by the plan, only the response code is measured.

### Writing meaningful bins

A coverpoint is a partition of a sampled value into bins. The bins are the contract for what "covered" means, so they deserve the same care as a test plan. Guidelines that prevent common closure pain:

- **Use specification boundaries.** If the protocol defines legal sizes 1, 2, 4, 8 and 16 bytes, make a bin per size rather than one bin called \`small\` and one called \`large\`. A boundary bug at 16 bytes will not be visible if sizes 9 through 16 share a single bin with 8.
- **Name bins after the plan or protocol.** \`binsof(cp_size.b16)\` and a report line \`cp_size.b16\` are far easier to trace to the plan than auto-generated bin names such as \`auto[3]\`.
- **Do not create bins for values that cannot occur.** A range bin for the full 32-bit address space creates billions of bins and never closes. Cover the meaningful address regions and alignment cases.
- **Use \`ignore_bins\` for combinations that are irrelevant or impossible in this design**, with a comment explaining why. Use \`illegal_bins\` only for conditions the protocol explicitly forbids, because hitting an illegal bin is intended to flag a protocol violation, not to model the plan.
- **Prefer transition bins for sequences the plan cares about**, for example \`req -> req\` when the second request arrives with no idle cycle, or \`busy -> idle -> busy\`. A single-value coverpoint cannot tell whether the sequence occurred.
- **Do not over-specify with \`at_least\`.** The covergroup option \`option.at_least\` sets the number of hits required before a bin counts as covered. Raising it can be useful for random confidence on important bins, but applying it globally makes rare-but-critical directed corners harder to reason about. Set it deliberately and document it.

Here is a bus transaction coverage model that follows these rules. It samples a monitor item at transaction completion and combines a small set of explicit bins with a constrained cross.

~~~systemverilog
typedef enum { SINGLE, INCR, INCR4, WRAP4 } burst_e;
typedef enum { OKAY, EXOKAY, SLVERR, DECERR } resp_e;

class bus_item extends uvm_sequence_item;
  rand bit [31:0]   addr;
  rand int unsigned size_bytes;   // legal values 1, 2, 4, 8, 16
  rand burst_e      burst;
  resp_e            resp;         // observed response, from monitor
  time              start_time;
  time              end_time;
  \`uvm_object_utils(bus_item)
  function new(string name = "bus_item");
    super.new(name);
  endfunction
endclass

covergroup cg_bus with function sample(bus_item t);
  option.per_instance = 1;
  option.comment = "Observed bus transaction coverage";

  cp_size: coverpoint t.size_bytes {
    bins b1  = {1};
    bins b2  = {2};
    bins b4  = {4};
    bins b8  = {8};
    bins b16 = {16};
    illegal_bins bad_size = default;
  }

  cp_burst: coverpoint t.burst {
    bins single = {SINGLE};
    bins incr   = {INCR};
    bins incr4  = {INCR4};
    bins wrap4  = {WRAP4};
  }

  cp_resp: coverpoint t.resp {
    bins okay   = {OKAY};
    bins excl   = {EXOKAY};
    bins slverr = {SLVERR};
    bins decerr = {DECERR};
  }

  cp_addr_region: coverpoint t.addr[31:16] {
    bins low  = {16'h0000};
    bins mid  = {[16'h0001:16'h00FF]};
    bins high = {[16'h0100:16'hFFFF]};
  }

  // Automatic cross bins are useful for most size/burst pairs, but several
  // combinations are not legal for this design and are removed explicitly.
  cx_size_burst: cross cp_size, cp_burst {
    ignore_bins single_wide = binsof(cp_burst.single) && binsof(cp_size) intersect {8, 16};
    ignore_bins wrap_narrow = binsof(cp_burst.wrap4)  && binsof(cp_size) intersect {1, 2};
  }

  // A cross with states and responses catches error handling in each region.
  cx_region_resp: cross cp_addr_region, cp_resp;

  // Named cross bin for a boundary case that closure reviews track by name.
  cx_resp_size: cross cp_resp, cp_size {
    bins err_on_max = binsof(cp_size.b16) &&
                      (binsof(cp_resp.slverr) || binsof(cp_resp.decerr));
  }
endgroup
~~~

A monitor or subscriber that receives \`bus_item\` objects owns an instance of this covergroup and calls \`cg.sample(item)\` after the transaction's response status is known:

~~~systemverilog
class bus_cov extends uvm_subscriber #(bus_item);
  \`uvm_component_utils(bus_cov)

  cg_bus cg;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    cg = new();
    cg.set_inst_name({get_full_name(), ".cg_bus"});
  endfunction

  function void write(bus_item t);
    cg.sample(t);
  endfunction
endclass
~~~

Three details in this example matter for closure. First, the covergroup is sampled in \`write\`, so its data comes from the monitor's observed transaction. Second, the covergroup instance name includes the UVM hierarchy, which makes reports readable when there are several ports or VIP instances. Third, the cross ignores impossible pairs explicitly with comments, rather than leaving unclosable bins in the model and relying on a late exclusion file.

### Sampling discipline and the covergroup options that control closure

Sampling errors create holes that look like stimulus gaps and waste days of test writing. The two common sampling approaches are:

- **Transaction-level sampling with \`sample()\`:** the monitor publishes a completed transaction and the subscriber calls \`cg.sample(item)\` with explicit values. This is race-free with respect to RTL because the item is a snapshot of completed behavior. It is the preferred approach for protocol feature coverage.
- **Signal-level sampling on a clocking block or event:** for RTL state, internal signals or cycle-accurate timing, sample through a clocking block with an explicit input skew so that the values are taken at a well-defined point relative to the clock edge. Sampling bare signals in an \`@(posedge clk)\` process races with nonblocking assignments from RTL: the value seen may be the pre-edge value, and mixing pre-edge and post-edge values in one covergroup produces transition bins that do not correspond to the design's actual state transitions.

If you need to cover a state change, sample the registered state as seen at the clock edge using a clocking block, and make sure every coverpoint in the same covergroup is sampled at the same synchronization point. Document which edge or phase the model represents. When the design updates state with nonblocking assignments and the covergroup is sampled in the same time step with a procedural \`sample()\`, decide explicitly whether the model represents state before or after the update; do not let simulator scheduling decide.

The covergroup options that affect closure reporting are worth knowing by heart:

| Option / method | Scope | Effect | Closure implication |
|---|---|---|---|
| \`option.per_instance\` | Instance | Enables per-instance coverage collection and reporting for this covergroup | Required when multiple instances must each be closed, or when you want an instance-named report; without it, instances share type-level accounting |
| \`option.name\` / \`set_inst_name()\` | Instance | Sets the name shown in the coverage report | Use hierarchy-based names so holes identify the port, channel or VIP instance |
| \`option.goal\` | Instance | Sets the target percentage shown by tools for this group | Informational; it does not enforce anything |
| \`option.at_least\` | Instance or coverpoint | Minimum number of hits for a bin to count as covered | Useful for confidence on random bins; apply deliberately, not by habit |
| \`option.weight\` | Instance | Relative weight of this covergroup or coverpoint in a parent average | Can silently change a dashboard number; keep weights intentional |
| \`option.cross_auto_bin_max\` | Cross | Caps the number of automatic cross bins generated | Avoid relying on the cap to hide a bad cross; design the cross instead |
| \`option.comment\` | Instance | Human-readable annotation in reports | Explain non-obvious ignore bins and sampling intent |
| \`type_option.merge_instances\` | Type | Controls whether instances of the same covergroup type are merged for type coverage reporting | Decide policy explicitly for multi-instance designs |
| \`get_coverage()\` | Type | Returns coverage for the covergroup type | Compare with \`get_inst_coverage()\` in reports; they answer different questions |
| \`get_inst_coverage()\` | Instance | Returns coverage for one instance | Use in end-of-test checks only when you understand per-instance sampling |

For multi-instance designs, choose a policy and write it into the closure plan. One common policy is to require per-instance coverage for protocol checkpoints on every port while also tracking type coverage for the block-level target. The reason is that merged type coverage can hide an untested port: if three of four ports hit every bin, merged type coverage can approach 100% even though the fourth port was never connected or never ran traffic.

> **Quick check:** A monitor covergroup is declared with \`option.per_instance = 0\` and instantiated once per DMA channel. The coverage report shows one merged number of 100%, but channel three had its driver disabled in this week's tests. What went wrong and what would you change? **Answer:** With per-instance coverage disabled and instances merged into the type, the report does not distinguish channels, so the three active channels can close the model while channel three is silently absent. Enable \`option.per_instance\` (with readable instance names) so channel three's bins appear as holes, or keep a separate per-channel closure check, and include channel three traffic in the regression.

### Hole analysis: reading the report before writing tests

Coverage reports are hierarchical. A typical report lists covergroups and covergroup instances, then coverpoints and crosses, then each bin with its hit count and whether it met the required minimum. Some tools also report average, covered bins, uncovered bins and excluded bins per level, and let you filter by test, seed or instance.

Before trusting any number, perform a sanity pass:

1. **Confirm what is merged.** Which tests, which seeds, which configurations, which RTL revision? Is an exclusion file applied, and which version of it?
2. **Confirm the model is being sampled.** Look at sample counts or total hits. A covergroup with zero samples usually means a connection or instantiation bug, not missing tests. A covergroup with one sample per test may mean \`sample()\` is called once at start instead of per transaction.
3. **Confirm the values are plausible.** If an address coverpoint's \`high\` bin has zero hits and the test log shows accesses to high addresses, the field or byte order used for sampling is wrong. If a response bin such as \`decerr\` is hit, check the test actually expects decode errors; a monitor field that is never assigned a default may look like a real observation.
4. **Separate per-instance holes from type holes.** A type-level hole might be covered in one instance but not another. A per-instance hole with type coverage at 100% is a strong signal of an untested port or configuration.

Then list holes one by one. For each hole, capture the coverage item, the observed count, the requirement it serves and enough context to investigate: which tests touched the covergroup, what values the monitor saw, and whether the scenario can occur by design.

A hole triage table is the central artifact of closure. A minimal version has these columns:

| Hole ID | Coverage item | Requirement link | Observed | Hypothesis | Evidence to collect | Classification | Action | Owner | Status |
|---|---|---|---|---|---|---|---|---|---|
| H-001 | \`cg_bus.cx_size_burst.b16,single\` | PLAN-BUS-004 | 0 hits | Random constraints tie size to burst; 16-byte transfers are generated only as INCR4 | Read item constraints and observed distribution; check test log | Constraint gap | Relax constraint or add a knob; add directed test for 16-byte SINGLE | Test writer | Open |
| H-002 | \`cg_bus.cx_region_resp.high,decerr\` | PLAN-ERR-006 | 0 hits | No decode error test targets high region | Check error test address map; is high region unmapped? | Stimulus or spec gap | Confirm decode map; add test or justify ignore bin | Feature owner | Open |
| H-003 | \`cg_bus.cp_burst.wrap4\` | PLAN-BUS-007 | 0 hits | Monitor decodes wrap as INCR4 due to decode bug | Compare monitor item with waveform of a wrap transfer | Model bug | Fix monitor decode; re-run | Monitor owner | Open |
| H-004 | \`cg_bus.cx_size_burst.single,16\` | PLAN-BUS-004 | 0 hits after new test | Protocol forbids 16-byte single transfers on this bus | Spec section reference | Unreachable | Add documented ignore bin (reviewed) or waiver | Verification lead | Proposed |
| H-005 | \`cg_bus.cp_resp.excl\` | PLAN-BUS-009 | 0 hits | EXOKAY only exists on exclusive accesses; no exclusive transaction model | Plan check; RTL supports exclusive monitor? | Stimulus gap | Add exclusive sequence and scoreboard support | Test writer | Open |

The hypothesis column is not a guess that gets recorded once and forgotten. It is the investigation plan. Each classification has characteristic evidence:

- **Stimulus gap:** The coverage item is legal and reachable, the tests simply never create the scenario. Evidence: the monitor or waveform can show related scenarios occurring, but never this one, and the constraints or sequence code exclude or avoid it.
- **Constraint gap:** Randomization technically allows the scenario but the distribution makes it practically unreachable, or a dependent constraint (such as \`solve burst before size\`) forces a correlation. Evidence: observed distributions from item logs, constraint source, or randomization failure statistics.
- **Model bug:** The scenario happened on the bus, but the coverage item or value is wrong. Evidence: a waveform or monitor log showing the event plus the report showing no hit. This category includes wrong sampling event, stale variables, wrong field widths, off-by-one ranges and sampling from the driver instead of the monitor.
- **Checker/scoreboard gap:** The coverage item was hit, but the feature is not verified because no assertion or scoreboard checks it. Evidence: the sequence ran and the bin is covered, while the expected-data logic ignores that field or the assertion list has no rule for it.
- **Unreachable or dead code:** The RTL branch or coverage combination cannot occur in any legal configuration. Evidence: a formal unreachability result, or a structural argument from the specification and constraints reviewed by the design owner. The right fix may be removing dead RTL or recording a reviewed exclusion.
- **Configuration or environment gap:** The feature was disabled by a DUT parameter, the test is missing from the regression list, the coverage hookup was not built for that interface, or the test ran with a different configuration than assumed. Evidence: build configuration dump, test manifest and coverage instance list.
- **Specification gap:** Nobody can say whether the combination is legal or what the expected behavior is. Evidence: the relevant spec text is missing or ambiguous. Resolve with the architect; the resolution may add a test, add an ignore bin, or change the design.

> **Quick check:** A waveform shows an AXI wrap burst occurred 50 times, but the monitor-based coverage bin for wrap bursts has zero hits. Which classification is most likely and what is the first thing you check? **Answer:** Coverage model or monitor bug. The event occurred, so the stimulus is not missing. First compare the monitor item's decoded burst field for one of those transfers with the waveform; likely the monitor mis-decodes wrap bursts, or the covergroup samples a stale or different field.

### Closing the loop between holes and tests

Each action that comes out of triage must be verified against three things: the stimulus ran, the bin hit, and the check passed. A common mistake is to verify only the second. When a new test closes a hole, ask:

1. Did the coverage count for the specific bin increase, and by the expected amount or at least the expected minimum?
2. Did the relevant assertion or scoreboard check the scenario? If a feature previously had no check, the new test must come with a checker, and the checker must be shown to fail when the behavior is wrong (fault injection or mutation).
3. Did the test pass for the right reason? Did the scenario occur once by accident in a random seed, or is there a directed test and a random constraint that will keep exercising it? If it occurred once in one random seed, reproduce it deterministically and consider whether a directed test or tighter constraint is needed.
4. Did adding the action change other coverage or masks? For example, adding a new constraint can shift the distribution and make previously hit bins rare; checking only the new bin can miss regressions in coverage.

A disciplined closure team records the action, the regression run or seed that verified it, and the new count. That record is what makes the final sign-off package auditable.

## Code coverage and what it does not prove

### The code coverage dimensions

Code coverage is collected from the RTL (and optionally from testbench code) by the simulator's instrumentation. It tells you which parts of the code were executed by the tests that ran. The standard dimensions reported by most simulators are:

| Dimension | What it measures | What it can miss | Typical hole causes |
|---|---|---|---|
| Statement or line | Each executable statement ran at least once | Whether both outcomes of decisions occurred; data values; checking | Error handling, default branches, debug or assertion-only code, statements reachable only from rare modes |
| Branch | Each arm of \`if\`, \`case\`, ternary and similar decisions was taken | Whether individual subexpressions of a compound condition were exercised | Missing \`else\`, defensive \`default\`, branches gated by configuration or parameters |
| Condition or expression | Whether each subexpression of a condition influenced or sensitized the result, depending on the tool's definition | Data value combinations; whether the outcome was checked | Constants or tied signals masking a term; short-circuit evaluation; impossible condition combinations |
| Toggle | Each bit of a signal transitioned 0-to-1 and 1-to-0 | Whether the transition was meaningful or checked; simultaneous multi-bit values | Wide addresses or data where upper bits are unused, tied configuration straps, counters that do not reach every bit, constants by specification |
| FSM state and transition | Each state was visited and each state-to-state arc was taken | Whether illegal or alternative encodings are reachable; tools may require FSM extraction options | Recovery arcs, error transitions, power-down arcs, transitions only possible with specific configuration |

Two cautions apply to every dimension. First, tools define and compute these metrics differently; condition coverage and FSM extraction in particular vary in how they infer state registers and whether a condition term is counted when it masks other terms. Use the same tool and configuration throughout a project so that numbers are comparable across regressions, and document the tool version with the closure report. Second, code coverage of the DUT answers "which RTL executed", not "which testbench checks passed". A high code-coverage number produced by tests with disabled scoreboards is not verification evidence.

The strongest use of code coverage is finding what the plan and functional coverage forgot. Functional coverage is built from what people thought to measure. Code coverage automatically ranges over the implementation and shines a light on error paths, state transitions, parameter combinations and dead logic that nobody wrote a functional item for.

> **Quick check:** Functional coverage reports 100% for a block, while branch coverage shows one uncovered \`else\` in an error handler. Which coverage should drive the next test, and why? **Answer:** The code coverage hole. It points to an error-handling branch that the functional coverage model did not represent, so the plan may have missed a real scenario. Investigate whether the branch is reachable; if it is, add a test and a functional coverage item; if it is not, prove that and either remove the dead code or document an exclusion.

### Auditing code-coverage holes

Review code coverage at the module level, with an annotated report that shows which lines or branches are uncovered and hit counts. For each uncovered item or module, work through a consistent set of questions:

1. **Is it reachable in this configuration?** Parameterized blocks, generate branches, parameter-driven widths and tied-off signals can make a branch permanently inactive in this build. Confirm from the build configuration and the instantiation.
2. **Is it reachable only in a mode that has no test?** For example, a low-power state, an error-recovery state, a test mode handled by DFT flows, or a clock-ratio configuration not in the regression. Decide whether the project's verification scope includes that mode.
3. **Is it defensive code for an impossible condition?** A \`default\` branch in a \`case\` whose selector is a two-state enum, a parity-error handler on an internal bus that cannot inject errors, or a bound-check on a value that can never exceed the bound. Confirm with the specification and design owner; do not simply assume.
4. **Is it dead code that should be removed?** Unused logic increases area, power and confusion. Coverage analysis is an excellent opportunity to report dead RTL.
5. **Is the coverage tool's model including testbench or assertion code?** Code coverage scopes should normally be the DUT hierarchy. Accidentally including testbench or library code distorts the report and invites meaningless waivers.

Avoid the temptation to "toggle-engineer" the holes. Writing a sequence that pokes an unused address bit only to make a toggle bin count; using backdoor deposits to toggle a configuration register; or forcing internal signals to enter a state, produces coverage without verification. If a signal is constant by specification, document it with a waiver; if it should vary, test the behavior that makes it vary and check the result.

Consider a bus bridge module with these uncovered items after the first regression:

| Item | Report says | Investigation | Decision |
|---|---|---|---|
| \`bridge_decode_default\` branch | Not covered | \`case\` has a \`default\` that raises an internal error only if the address decoder returns an illegal region; decoder output is one-hot by construction for all validated addresses | Ask design owner to confirm mutual exclusion; either add an assertion proving the condition and waive with evidence, or remove the defensive branch |
| \`err_counter[7]\` toggle | Not covered | Error counter reached only 42 in the entire regression; bit 7 requires 128 errors | Real stimulus gap: add an error-stress test and check saturation or wrap behavior in the scoreboard |
| Address bit 31 toggle | Not covered | Bridge is instantiated with 16-bit address decode; upper address bits are tied low at integration | Configuration-tied signal: document integration tie-off and add a reviewed exclusion |
| \`low_power_gate\` branch | Not covered | Power-down mode is disabled by a top-level parameter in this build | Out of scope for this configuration; record as untested configuration, not as covered, and carry it to the project verification report if the mode is planned for another product |
| \`fifo_pointer_wrap\` condition term | Not covered | Condition \`ptr == DEPTH-1 || flush\` always true on flush in the tests; the pointer comparison term was never the deciding term | Stimulus gap: add a test that fills the FIFO until the pointer wraps without flush; verify full/empty flags and data order |

The table shows why code coverage analysis is a design-review activity as much as a test-writing one. Some holes are fixed by tests, some by waivers with evidence, some by removing dead code, and some by escalating a feature that is in the product but outside the verification scope.

> **Quick check:** Toggle coverage on a 64-bit data bus is low because bits 63:32 never change. What are the two legitimate conclusions, and what evidence would you collect before choosing? **Answer:** Either the upper half of the bus is never used in this configuration (for example, a 32-bit product configuration ties the upper data bits), which is a configuration explanation supported by the integration netlist and parameter values, or tests never exercise 64-bit transfers, which is a stimulus gap demonstrated by inspecting the configuration and test cases. Collecting the actual DUT parameter and observing a few 64-bit transfer logs distinguishes them.

## Assertion and temporal coverage

### What \`assert\`, \`assume\` and \`cover\` each contribute

SystemVerilog assertions are temporal checks. Their role in closure is to prove that certain temporal rules were checked during simulation and that specific sequences occurred. The three forms have distinct purposes:

- \`assert property\` states a rule the design or environment must satisfy and reports a failure if it does not. In simulation, its success count tells you the property was evaluated and did not fail.
- \`assume property\` constrains the environment. In formal verification it restricts behavior to legal inputs; in simulation, tools typically check that the environment obeys the assumption and report a failure if it does not. It is not a substitute for a test stimulus.
- \`cover property\` records whether a temporal sequence occurred. It is the assertion-side equivalent of a functional coverage bin for a temporal pattern.

Assertions are only as good as their completeness and their enablement. An assertion whose antecedent never occurs passes vacuously forever. An assertion inside a generate block gated by a parameter may not exist in the configuration you tested. An assertion whose \`disable iff\` is constantly true never evaluates. Coverage reports and assertion summary reports reveal these situations if someone looks at them.

### Avoiding vacuity: cover properties and the antecedent

An implication property of the form \`antecedent |-> consequent\` is true when the antecedent does not match. That is correct logical behavior, and it is also why an assertion pass count alone does not prove the scenario happened. For every important temporal rule, add at least one of the following:

- a \`cover property\` for the full property, which succeeds only when the antecedent matched and the consequent completed successfully;
- a \`cover property\` for the antecedent alone, which proves the trigger can occur;
- a covergroup sampled from monitor events that records the sequence through transitions or explicit sampling.

Here is a small handshake checker with both assertion and covers:

~~~systemverilog
module bus_handshake_checker (
  input logic clk,
  input logic rst_n,
  input logic req,
  input logic ack,
  input logic [7:0] payload
);
  property p_req_ack;
    @(posedge clk) disable iff (!rst_n)
      req |-> ##[1:4] ack;
  endproperty

  property p_ack_has_req;
    @(posedge clk) disable iff (!rst_n)
      ack |-> $past(req) || req;
  endproperty

  property p_payload_stable;
    @(posedge clk) disable iff (!rst_n)
      req && !ack |=> $stable(payload);
  endproperty

  a_req_ack:       assert property (p_req_ack)       else $error("request not acknowledged within window");
  a_ack_has_req:   assert property (p_ack_has_req)   else $error("ack without request");
  a_payload_stable: assert property (p_payload_stable) else $error("payload changed while waiting for ack");

  c_req_ack:       cover property (p_req_ack);
  c_req_then_stall: cover property (@(posedge clk) disable iff (!rst_n)
                                    (req && !ack) ##1 (req && !ack) ##[1:2] ack);
endmodule
~~~

In a closure report, check both layers: \`a_req_ack\` failing is a bug, while \`c_req_ack\` never succeeding means the handshake was never actually exercised (or never completed within the window). A report showing assertion success counts but no cover hits should be treated as suspicious until the sampling and enable conditions are reviewed.

### Assertion coverage in the closure plan

Decide which assertions are part of the closure criteria, and list them with the plan objectives they support. A practical rule is to pair every high-level verification objective with at least one of:

- a functional coverage item from monitor transactions;
- an \`assert property\` that checks the critical timing or ordering rule; and
- a \`cover property\` proving the temporal scenario occurred.

For example, an objective about backpressure during a burst might have a covergroup on burst length and stall cycles, an assertion that data remains stable while stalled, and a cover property for "stall for at least three cycles followed by completion". The three items together close the objective; none alone is sufficient.

Assertion-related holes are easy to misclassify. A \`cover property\` with zero hits can mean the test never created the sequence (stimulus gap), the property's timing window is wrong (model bug), the property is unreachable in this configuration (unreachable), or the checker module was not connected for that interface (environment gap). Treat them with the same triage process as covergroup holes.

> **Quick check:** An assertion \`req |-> ##[1:3] ack\` reports thousands of successful vacuously true evaluations but the cover property for the same implication has zero hits. What does that tell you? **Answer:** The antecedent \`req\` never matched during the simulation, so the assertion never checked anything. The stimulus never issued a request on this interface (or the assertion is connected to the wrong signal). This is not evidence that the handshake works; it is a stimulus or connection hole.

## Exclusions and waivers done properly

### Why exclusions exist and when they are legitimate

Not every coverage hole can or should be closed by a test. Some code is unreachable by construction; some logic belongs to another verification scope; some signals are tied by integration; some protocol modes are not supported by the product. Exclusions and waivers are the formal mechanism for recording these decisions so that remaining coverage numbers mean what they say.

However, an exclusion is a statement about verification scope and design behavior, and it must be provable. A legitimate exclusion has a category, evidence and an accountable approver. The common categories are:

| Category | Example | Required evidence | Typical approver |
|---|---|---|---|
| Unreachable by construction | Defensive branch for an illegal encoding that the state register cannot enter; condition proven false for all legal inputs | Formal unreachability proof or manual analysis signed by the design owner | Design owner and verification lead |
| Configuration-disabled in this build | Parameter-controlled feature, tied-off strap, optional lane not present | Integration parameters, top-level tie-offs, build configuration | Verification lead with configuration record |
| Other verification scope | DFT/test-mode logic verified by scan or ATPG flows; analog or PHY blocks verified separately | Verification plan scope statement and test-architecture document | Project verification manager |
| Protocol-defined impossible combination | Cross combination forbidden by the specification (for example, a single transfer with a maximum multi-beat size when the protocol forbids it) | Specification clause; the coverage model should ideally use \`ignore_bins\` for this from the start | Feature owner |
| Known gap accepted with risk | A lower-priority corner that the project explicitly chooses not to verify before tape-out | Risk assessment, workaround or mitigation, decision recorded by project leads | Project manager, design lead, verification lead |
| Simulation-only artifact | Testbench or library code accidentally included in code-coverage scope; simulation-only speedups | Coverage scope or compile configuration correction (fix the scope rather than waive) | Coverage owner |

Some categories look similar to legitimate exclusions but are not. A hole that is hard to hit is a stimulus gap, not an unreachable one. A feature that is in the product specification is not out of scope merely because the schedule is short; if it is waived, that is a risk acceptance with the last category, not an unreachability claim. An assertion that is not connected to your block is an environment bug, not a waiver.

### The waiver record

A waiver is documentation, not the act of removing a line from a report. Each waiver should be a version-controlled record that can be audited independently of the coverage database. A practical record contains:

- **Waiver ID** and the exact coverage item, file and line, or covergroup bin it applies to. Prefer exact paths and item names; patterns only when the item is generated and the pattern is narrow and reviewed.
- **Category** from the table above.
- **Technical justification** explaining why the item cannot or need not be covered, written so a new engineer can understand it without the author present.
- **Evidence** such as a formal proof log, a specification clause, a configuration dump showing a tied-off parameter, or a review decision by the design owner.
- **Scope**: RTL revision or release, build configuration, simulation scope, and whether the waiver applies to a block only or to the full chip.
- **Owner and approver** with dates.
- **Expiry or review trigger**: a date, a milestone, or a set of events (any change to the module, a new product configuration, a new protocol mode) that invalidates the waiver.
- **Status**: proposed, approved, rejected, expired.

Because exclusion-file syntax differs between tools, keep the approved waiver records as the source of truth in the repository and generate or review the tool exclusion file from them. An illustrative record in a tool-neutral text format looks like this:

~~~text
waiver_id:   W-BUS-014
scope:       block bus_bridge, rtl rev 2.3, configuration axi_lite_32
item:        code toggle: bus_bridge.u_dec.addr[31:16]
category:    configuration-disabled in this build
justification: The block is integrated as a 16-bit address decoder in this
             product. Upper address bits are tied to zero at the bridge port
             (see top integration netlist, u_subsys.u_bridge). The full 32-bit
             address path is verified in the 32-bit product configuration.
evidence:    integration config dump cfg_axi_lite_32.txt; design review 2026-11-14
owner:       M. Rao (DV)
approver:    S. Iyer (RTL lead)
approved:    2026-12-02
review_by:   2027-06-30 or any change to u_dec address width
status:      approved
~~~

The exact field names are your team's choice; what matters is that each field is filled and that the record is linked from the coverage closure package.

### Running the exclusion process without hiding bugs

The process around exclusions matters as much as the records. A workable workflow is:

1. **Propose during hole triage.** An engineer classifies a hole as an exclusion candidate, fills the record and attaches evidence.
2. **Review with design and verification.** The design owner confirms unreachability or the configuration tie-off; the verification lead confirms the item is not needed for a plan objective. No single engineer approves their own exclusion silently.
3. **Apply narrowly.** Map the record to the tool exclusion entry, regenerate the report, and confirm that the excluded item count and report diff match exactly the approved records. Inspect the diff; do not accept a large jump in excluded items without matching records.
4. **Track excluded items separately.** Coverage reports should always show excluded and waived counts alongside effective coverage. A target such as "98% effective functional coverage" means something only if the exclusion list is visible and reviewed.
5. **Re-review on change.** Any RTL change to the module, new protocol mode, new integration configuration or bug found in previously excluded logic invalidates the waiver and triggers re-review. Expired waivers must be re-approved or closed.
6. **Audit patterns.** Wildcard exclusions and exclusions that cover an entire coverpoint or module deserve extra scrutiny. Review the full set periodically and ask whether each reason is still true.

Watch for these anti-patterns:

- **Excluding whole coverpoints or crosses.** If an entire feature is unreachable, that is a scope discussion; if part of it is unreachable, exclude only the impossible bins with comments in the covergroup or narrow records.
- **Wildcard hierarchy exclusions.** A pattern that is convenient today silently excludes new logic added tomorrow. Prefer explicit item names and a review trigger.
- **Copying an old project's exclusion file.** Waivers are choices tied to a specific block configuration and RTL revision; an inherited exclusion may be false or harmful.
- **Waiving a checker gap.** Coverage holes caused by missing assertions or scoreboards are never waiver material; the check itself is what the plan required.
- **Changing the denominator to meet a target.** If an exclusion is approved after a target miss, record the date and reason transparently; if exclusions appear only in the last week before sign-off and all correspond to hard holes, review them with extra skepticism.

> **Quick check:** A team has 20 uncovered functional bins one week before sign-off. They add an exclusion file that ignores all 20 bins with the reason "not supported in this configuration", but the verification plan lists those modes as supported. What is wrong and what should happen next? **Answer:** The exclusion contradicts the verification plan and the support claim. These are stimulus gaps or a genuine scope conflict that must be escalated, not silently excluded. Either tests must close the bins, or the plan and product support statement must be revised with project sign-off and the risk recorded as an accepted gap.

## Closing holes with better stimulus

### Choosing the right fix for a hole

Once a hole has been classified, the fix follows from the classification. Adding seeds to the regression is almost never the right first response, because it scales cost without changing the distribution that failed to hit the hole.

| Hole classification | First-choice fix | When a directed test helps | Risk if handled lazily |
|---|---|---|---|
| Stimulus gap, reachable by random | Add or repair constraints so the scenario is generated; tune weights | Use a directed test to prove the scenario is reachable, then fold the constraint back into random | Writing only a directed test that is not part of the regular random distribution, or only increasing seed count |
| Constraint gap or correlation | Inspect constraints and item dependencies; remove accidental correlation; add weights for the target combination | Directed test for the exact corner while the constraint fix is reviewed | Changing a constraint and shifting all other coverage distributions unpredictably |
| Cross-feature scenario | Coordinate features with a virtual sequence or reactive stimulus; not a single-item constraint tweak | Directed cross-feature test as a baseline | Trying to hit the cross by randomizing one item without controlling the other feature |
| Coverage model bug | Fix monitoring, decoding, sampling event or bin definition; review the model | Not applicable | Thousands of seeds chasing a bin that can never be sampled correctly |
| Checker gap | Add the missing assertion or scoreboard comparison and prove it detects an injected fault | Add a negative test that triggers the checker | Declaring closure with a bin that no check validates |
| Unreachable or dead code | Remove dead RTL or record a reviewed waiver with evidence | Not applicable | Excluding reachable logic along with the unreachable item |
| Configuration gap | Build and run the needed configuration; fix test registration or environment wiring | Smoke test per configuration | Reporting coverage from one configuration as if it covered all products |

Two heuristics help choose between improving random constraints and writing a directed test. Use a constraint change when the scenario is one of many legal behaviors that should be exercised across many random runs, and the difficulty is distribution rather than reachability. Use a directed test when the scenario requires a precise sequence of events, a rare combination of independent blocks, or a reset or error injection at an exact boundary that random stimulus will not reliably construct. In practice the best outcome is often both: a directed test that proves the scenario and a constraint knob that makes random traffic more likely to hit it in future regressions.

> **Quick check:** A bin for "read followed by write to the same address within two cycles" is uncovered. The random item class generates reads and writes with equal probability and the test runs one transfer at a time. What kind of fix is needed? **Answer:** A cross-feature or sequence-level stimulus gap. No single item constraint can create the two-transfer timing; the test must issue consecutive transfers, for example through a sequence or virtual sequence that schedules a back-to-back read and write and controls the idle gap. A directed test can prove it quickly, and a random sequence pattern can keep it exercised.

### Tuning constraints and distributions

SystemVerilog constraint blocks control both legality and distribution. Legality constraints define what values are allowed; distribution constraints shape how often allowed values occur. Closure usually needs distribution changes, not legality changes.

The \`dist\` operator assigns weights to values or ranges. The \`:=\` form gives each value in the range the specified weight, while the \`:/\` form divides the specified weight across the values in the range. With \`dist { [1:4] := 10 }\`, values 1, 2, 3 and 4 each receive weight 10; with \`dist { [1:4] :/ 10 }\`, the four values share a total weight of 10. Keep that difference in mind when writing distribution constraints so the relative weight of a range is what you intend.

A practical pattern is a normal distribution for regression plus an explicit closure knob that raises the probability of rare combinations. The knob is part of the testbench API, is recorded in the test configuration, and defaults to the normal distribution.

~~~systemverilog
class bus_item extends uvm_sequence_item;
  rand bit [31:0]   addr;
  rand int unsigned size_bytes;
  rand burst_e      burst;
  rand bit          closure_knob;

  constraint c_legal {
    size_bytes inside {1, 2, 4, 8, 16};
    addr[1:0] == 2'b00;          // word-aligned addresses on this bus
  }

  constraint c_default_burst {
    burst dist { SINGLE := 25, INCR := 30, INCR4 := 30, WRAP4 := 15 };
  }

  constraint c_size_distribution {
    if (closure_knob)
      size_bytes dist { 1 := 10, 2 := 10, 4 := 10, 8 := 10, 16 := 60 };
    else
      size_bytes dist { 1 := 15, 2 := 15, 4 := 20, 8 := 25, 16 := 25 };
  }

  constraint c_knob_frequency {
    closure_knob dist { 1 := 20, 0 := 80 };
  }
endclass
~~~

To force the uncovered corner for a directed test, use an inline constraint with \`randomize() with\` or build a sequence that sets the fields explicitly:

~~~systemverilog
bus_item tr;
tr = bus_item::type_id::create("tr");
if (!tr.randomize() with { size_bytes == 16; burst == SINGLE; addr[31:16] == 16'h0100; })
  \`uvm_fatal("RAND", "failed to randomize boundary transaction")
// Drive the item with the sequence and verify the scoreboard checks the result.
~~~

Several practices prevent constraint tuning from creating new problems:

- **Keep legality and distribution in separate constraint blocks.** A closure experiment can then toggle a distribution block with \`constraint_mode(0)\` without accidentally allowing illegal values.
- **Use small, documented knobs.** A knob that changes only the targeted distribution is easier to reason about than editing the base constraints that every test depends on.
- **Check side effects on other bins.** Raising the weight of one value lowers the relative frequency of others. Re-run the coverage report and look for bins that went from hit to near-zero; if a test uses the knob, include the regression with and without it as appropriate.
- **Constrain dependent fields explicitly.** If size and burst are correlated by the protocol, encode the legal pairs in a constraint or generate only legal pairs at a higher level. Otherwise the solver may spend time on illegal combinations or produce correlated values that accidentally close the wrong bins.
- **Make directed tests part of the regression.** A directed test that exists only on one engineer's machine proves nothing later. Add it to the test list, keep it deterministic and make sure it checks its result.

### Estimating how much stimulus a hole needs

Randomization is probability, so closure can be planned rather than hoped for. If each transaction has probability \`p\` of hitting a specific bin, and the transactions are independent, the chance of never hitting the bin in \`T\` transactions is \`(1 - p)^T\`. For small \`p\`, the number of transactions needed for a given confidence is approximately \`-ln(1 - confidence) / p\`:

| Target chance of at least one hit | Approximate transactions needed | Rule of thumb |
|---|---|---|
| 90% | 2.3 / p | About 2.3 divided by the per-transaction probability |
| 95% | 3.0 / p | About three divided by the per-transaction probability |
| 99% | 4.6 / p | Almost five divided by the per-transaction probability |

For example, if the uncovered cross bin has probability 1 in 1,000 per transaction, 95% confidence needs about 3,000 transactions that can produce that cross. If a test generates 200 transactions, one test gives roughly 1 - (0.999)^200 = 18% chance of a hit; ten such tests give about 86%, and fifteen give about 95%. This math explains why seed sweeps on an under-weighted constraint waste time: the number of tests needed grows as 1/p, and \`p\` itself may be far smaller than assumed because of field correlations.

Two caveats keep the estimate honest. First, transactions within a test are usually not independent: constraints correlate fields, state machines avoid some sequences, and reactive behavior depends on earlier transfers. The effective \`p\` may be much lower than the product of field probabilities. Second, the probability of a cross bin is not the product of the coverpoint probabilities if the solver correlates the fields. Measure empirical hit rates from the coverage report and item logs after a regression; if the observed count is far below the estimate, fix the constraint or add a directed test instead of multiplying seeds.

> **Quick check:** A cross bin has an empirical hit rate of one hit per 50,000 transactions. The regression runs 1,000 transactions per test. Approximately how many tests are needed for a 95% chance of at least one hit, and is that a good plan? **Answer:** With p = 0.00002, 95% confidence needs about 3 / 0.00002 = 150,000 transactions, or about 150 tests of 1,000 transactions, assuming independence. That is expensive for one bin; a better plan is to raise the bin's probability with a constraint knob or add a directed test, while keeping a modest random weight so the scenario stays exercised.

## Regression mechanics, merging and data quality

### Coverage data must be reproducible and traceable

A merged coverage number is a claim about a specific RTL revision, testbench revision, configuration and set of passing tests. If any of those are unknown, the claim cannot be audited. Treat coverage databases as build artifacts with metadata, not as loose files in a shared directory.

A practical regression and coverage manifest records, for every run:

- the test name and seed;
- the simulator and version, plus coverage options;
- the RTL revision and testbench revision (for example, version-control commit identifiers);
- the DUT configuration, plusargs and closure knob settings;
- the pass/fail result and the count of assertion or scoreboard errors;
- the path to the per-run coverage database;
- the coverage exclusion file version or hash used when reporting.

Keep the per-run databases or a reproducible command to regenerate them. When a hole later needs investigation, you can rerun the exact test and seed and compare it with the waveform. The merged report is a derived view, not the primary evidence.

### Merging rules that prevent false closure

Coverage merging combines per-test or per-seed databases into a report. Most tools support merging databases, and many support filtering by test, type or hierarchy. A few rules keep merges meaningful:

1. **Merge only passing tests.** A failing test may have exercised a bin only because something went wrong. Investigate failures before including their coverage; normally closure data comes from tests that pass with checks active.
2. **Never merge coverage from different RTL revisions.** Code coverage is tied to instrumented line and branch numbering; merging databases from different revisions can produce misleading or invalid results, and functional coverage can mix behavior of two designs. Rebuild and re-collect after an RTL change.
3. **Be explicit about configurations.** If two product configurations differ in DUT parameters or tied-off features, decide whether they should be merged, reported separately, or merged only for selected covergroups. Report per-configuration code coverage separately when the RTL configuration differs.
4. **Apply the same approved exclusions at report time.** If one test was reported with an old exclusion file and another with a new one, the merged numbers are inconsistent. Keep the exclusion source versioned and regenerate the report from the same baseline.
5. **Verify that the merge is not silently dropping databases.** The merged report should show the expected test and seed count. A typo in a file list or a failed run that never wrote a database can reduce the number of merged runs while the report still looks fine.
6. **Separate functional coverage from code coverage scope.** A merge for functional coverage can include tests that ran in different configurations; a code coverage merge should be per RTL build. Document the merge script and output.

### Checker enablement is part of the data

Coverage closure evidence includes the claim that checks were active. Record in the manifest that scoreboards and assertions were enabled, and fail the run if a test disables checkers to "get it passing". Assertion summary reports should show which assertions were enabled and their attempt and success counts. If a test compiles with a plusarg that disables assertions or turns off the scoreboard, either remove that option from regression runs or clearly exclude the run from closure evidence.

A common failure in coverage data is not a missing bin but a silent mode in which the scoreboard was never connected. The bin hits, the test passes, and no verification occurred. Make a habit of checking the end-of-test summary for the expected scoreboard transactions and assertion evaluations, especially after environment changes.

> **Quick check:** A nightly merge includes 50 tests, but the manifest lists 52 seeds. The report looks slightly better than yesterday. What should you check first? **Answer:** Whether two runs failed to produce coverage databases, crashed before writing them, or were left out of the merge list. A reduced run set can change the report for reasons unrelated to verification progress; verify the manifest against the merge inputs and inspect failures before trusting the trend.

## Closure tracking, reviews and sign-off

### Metrics that support closure without gaming

A closure plan needs metrics that show progress and expose risk. The goal is to choose metrics that drive the right engineering behavior and to know how each can be gamed so that reviews can detect it.

| Metric | Definition | Good use | Gaming or misinterpretation risk |
|---|---|---|---|
| Plan objective coverage | Objectives with at least one closed coverage item plus active check, divided by total objectives | Shows whether verification is tracking the plan | An objective counted closed because a covergroup exists but no test hit it, or because it was silently removed from the plan |
| Functional coverage (per instance and type) | Covered bins divided by required bins after approved exclusions | Tracks feature and scenario closure against the model | Excluding hard bins, creating trivial bins, merging instances to hide an untested port |
| Code coverage per module and dimension | Covered statements, branches, conditions, toggles and FSM arcs after reviewed exclusions | Finds untested RTL and dead code | Forcing internal signals, toggling constants, excluding modules wholesale |
| Assertion coverage | Required assertions evaluated without failure; required cover properties hit | Shows temporal rules were active and scenarios occurred | Counting vacuous assertion passes, leaving verify-on covers disabled, forgetting properties in some configurations |
| Hole burn-down | Open holes over time, by age and classification | Makes progress and stale holes visible; drives triage | Closing holes by reclassifying them as exclusions without evidence |
| Waiver and exclusion ratio | Excluded or waived items divided by total items; number of expired waivers | Shows how much closure depends on exclusions | Approving a late batch of unjustified waivers to hit a target |
| Reopened or late-found holes | Holes found after a closure review or after sign-off, and bugs found by escapes | Measures the quality of the model and the closure process | Ignoring escapes that reveal missing coverage items |
| Checking effectiveness | Results of mutation or fault-injection campaigns on key checkers | Confirms the checks would catch bugs in covered features | Running too few mutations or only easy ones and calling it complete |

Avoid vanity metrics such as the number of tests written, the number of seeds run or the raw testbench line count. They can rise quickly while the plan objectives sit uncovered.

### Entry and exit criteria

Entry and exit criteria make closure a gate with an agreed definition instead of a feeling. A closure plan for a block might define:

**Entry criteria for active closure:**

- Verification plan objectives are baselined and mapped to coverage items in a traceability matrix.
- The coverage model has been reviewed by the design and verification owners, including sampling points and ignore bins.
- The regression runs cleanly enough to collect meaningful coverage, and the merge and manifest flow is reproducible.
- Functional coverage, code coverage and assertion coverage are collected in every closure run with checkers enabled.
- An initial exclusion baseline is reviewed so the starting numbers are trustworthy.

**Exit criteria for sign-off:**

| Criterion | Target or condition | Evidence | Owner |
|---|---|---|---|
| Mandatory plan objectives | Every mandatory objective has its coverage item(s) closed and its checker(s) active | Traceability matrix with final status and run references | Feature owners |
| Mandatory functional coverage | Agreed coverage on mandatory covergroups after approved exclusions; remaining holes individually justified | Merged functional report, per instance and type, with hole list and waivers | Verification lead |
| Code coverage | Agreed target per RTL module and dimension, with every remaining hole reviewed and either fixed, waived with evidence, or documented as untested configuration | Annotated code coverage report and waiver register | Coverage owner and design owner |
| Assertion and temporal coverage | Every required assertion enabled and evaluated; every required cover property hit or waived with rationale | Assertion summary and cover report | Assertion owner |
| Hole status | No open hole with an unapproved status; every hole is closed, waived or accepted with named approver | Hole triage and closure log | Verification lead |
| Checker integrity | No test in the closure merge disables scoreboards or assertions; no known high-severity checker gap remains | Regression manifest, assertion/scoreboard summaries | Regression owner |
| Final report reproducibility | Final coverage report produced from a clean regression on the frozen RTL and testbench revisions with a recorded manifest | Closure package and reproduction instructions | Coverage owner |
| Known gaps and risks | Remaining untested features, waivers and risks are listed and accepted by project leadership | Sign-off record | Project manager and leads |

Targets such as "100% of mandatory functional bins" should be set with the coverage model review. It is acceptable for some informational or exploratory covergroups to have lower targets if the plan says so; what is not acceptable is to discover the target after the regression and exclude bins until the number matches.

### Running the closure review

A closure review is a short, regular meeting with a fixed agenda and recorded decisions. Recommended attendees are the verification lead (chair), feature and test owners, a design representative for reachability and specification questions, and the engineer who owns coverage merge and reporting.

Agenda that works:

1. **Data health:** is the report from the expected regression, manifest count matching, exclusions current, checkers enabled? Any merge or tool problems?
2. **Objective coverage:** which plan objectives moved to closed since last review, with the verifying test and run? Any objectives without an owner or without coverage items?
3. **Open holes by owner and age:** review new holes, holes older than one review cycle, and any hole that changed classification. Assign an action and a date.
4. **Proposed waivers and exclusions:** review the evidence, approve, reject or send back for more proof. Check expiry and review triggers.
5. **Coverage model changes:** new bins, changed sampling, removed covergroups; confirm changes are reviewed and recorded in the traceability matrix.
6. **Risks and schedule:** known gaps, late design changes that will invalidate coverage, regression health.

Decisions are written down: owner, action, due date, and approval records for waivers. The closure review is also where scope questions get escalated to the project manager rather than being decided by editing an exclusion file.

### The sign-off package

The final closure package is what an auditor, a new team member or a future product program will read. It should stand alone without the live coverage database. A complete package contains:

- **Scope and baseline:** block or chip name, RTL and testbench revisions, configurations covered, simulator and coverage tool versions, date.
- **Verification plan summary and traceability matrix:** objectives, coverage items, checks, final status, test and run references.
- **Final coverage report:** merged functional coverage with per-instance and type views, code coverage per module and dimension, assertion and cover property summaries. Effective coverage and excluded item counts are shown side by side.
- **Hole closure log:** every hole that was ever open, its classification, action, verifying run or seed, and final status.
- **Waiver and exclusion register:** every waiver with evidence, approver, scope and expiry or review trigger; a statement that exclusions were regenerated and audited against the register.
- **Regression evidence:** test list, seed and run count, pass/fail summary, manifest, and reproduction commands.
- **Known gaps and risks:** untested configurations, accepted risks, open limitations, and their approvals.
- **Review record:** closure review dates, attendees and key decisions.

Sign-off does not claim that no bug remains; that claim cannot be proven by simulation. It claims that the agreed verification objectives were exercised and checked, that the coverage evidence supports that claim, and that everything not covered is explicitly known and accepted.

> **Quick check:** The exit criteria require 95% functional coverage and 90% code coverage. The team reaches 96% functional coverage after adding an exclusion file on the final day, and 91% code coverage by waiving a module as "not important". What is missing from the sign-off decision? **Answer:** The waivers need evidence, approvers and a consistency check against the verification plan. "Not important" is not a category; if the module is out of scope, the plan and scope statement must say so and the risk must be accepted by the right owners. Late exclusions that flip coverage targets should be reviewed with extra scrutiny, and the effective coverage before exclusions should still be reported.

## Common beginner mistakes

1. **Treating the coverage percentage as the goal instead of a tool for finding gaps.**
   What people do: manage the project by a single number, ask for "98% coverage" without defining what is measured, and celebrate when the number rises.
   Why it breaks: percentages hide structure. A team can reach a high total while a critical mode is untested, a cross is dominated by easy bins, or a whole category was excluded. When the number becomes the target, it stops measuring verification and starts rewarding gaming.
   The fix: define closure by plan objective and coverage item, review the hole list and waiver list rather than the total, and report effective coverage with excluded item counts visible. Use the percentage as a trend indicator, not as proof.

2. **Excluding or ignoring bins to hit the target.**
   What people do: add \`ignore_bins\`, delete a coverpoint, or edit an exclusion file at the end of the project when a few bins remain open.
   Why it breaks: excluding a reachable bin removes the evidence that a required behavior was tested. Wildcard exclusions can silently remove future bins or whole features. Late exclusions that appear just before sign-off are a classic sign of schedule pressure turning into hidden risk.
   The fix: require a waiver record with category, technical evidence, approver, scope and review trigger for every exclusion. Prefer fixing the coverage model (\`ignore_bins\` with a comment for truly impossible protocol combinations) at design time. Regenerate the report and audit the excluded count against the register.

3. **Sampling driver intent or configuration instead of observed behavior.**
   What people do: put the covergroup in the driver, sample the sequence item before it is driven, or sample \`cfg.mode\` fields.
   Why it breaks: intent is not behavior. A driver bug can leave the bus in a different state from the intended transaction, and passive monitors or DUT-driven traffic never pass through the driver. Coverage sampled from intent can show hits for operations that never occurred on the pins and can never work in passive or system-level use.
   The fix: sample protocol coverage from monitor transactions reconstructed from pins and from observed response status. Sample environment configuration coverage from the actual applied configuration crossed with a completed traffic event. Keep driver-side coverage only as a diagnostic of stimulus generation, not as closure evidence.

4. **Counting coverage as verification without checking.**
   What people do: write a test that generates an operation, see the coverage bin hit and the test pass, and mark the feature closed while the scoreboard ignores the result or the assertion is missing.
   Why it breaks: a test that drives stimulus and checks nothing passes even when the DUT returns wrong data. Coverage proves the stimulus occurred; checking proves the result was right. Most escaped bugs on "covered" features are checking holes.
   The fix: pair every closure item with a check (scoreboard comparison, assertion, or explicit end-of-test verification). Review the check as part of closing the hole. Where possible, inject a fault into the DUT or expected model and confirm the test fails when the feature is wrong.

5. **Writing coverage from the RTL instead of from the verification plan.**
   What people do: open the RTL, look at the state machine and signals, and cover whatever the implementation happens to expose, usually after the tests are already written.
   Why it breaks: the coverage mirrors the implementation. Features described by the specification but absent or conditionally present in the RTL may be missed, and there is no traceability from plan objective to coverage item. It also tends to over-cover easy internal signals and under-cover protocol-level combinations.
   The fix: derive coverage items from the verification plan first, map each objective to covergroups and assertions, and use the RTL review to add implementation-specific code coverage checks rather than to replace functional coverage.

6. **Sampling at the wrong time or on the wrong event.**
   What people do: sample a covergroup on \`posedge clk\` in a process that reads signals updated with nonblocking assignments, mix pre-edge and post-edge values in the same covergroup, or call \`sample()\` once when the test starts.
   Why it breaks: race conditions and stale values create holes (or false hits) that look like stimulus problems. A transition bin can report a sequence that never happened in the design or miss a sequence that did occur, and debugging wastes days on phantom gaps.
   The fix: sample transactions from the monitor when the transaction completes, or use a clocking block with an explicit skew for cycle-level sampling. Keep all coverpoints in a covergroup synchronized to the same sampling point, document what edge or phase the model represents, and sanity-check sample counts and values in the report before chasing holes.

7. **Building unclosable bins and exploding crosses.**
   What people do: let the tool auto-generate a cross of wide address, data and length coverpoints, create a bin for every possible value, or add \`ignore_bins\` for only a few combinations.
   Why it breaks: the cross creates thousands or millions of bins that cannot all be hit, so the report stays red and the team eventually ignores it or writes a giant wildcard exclusion. Auto-generated bin names in reports make triage hard, and ranges that lump unrelated values hide boundary bugs.
   The fix: design crosses from the plan's meaningful combinations; use explicit bins with \`binsof\` and \`intersect\` to select legal interesting pairs; ignore only truly impossible combinations with comments; name important bins so reports are readable; split large crosses into focused covergroups.

8. **Mixing up type coverage, instance coverage and merge hygiene.**
   What people do: rely on \`option.per_instance = 0\`, merge all instances into one number, or merge databases from failed tests and different RTL revisions.
   Why it breaks: with instances merged, a never-tested port can disappear into coverage produced by other ports. Merging different RTL revisions can invalidate code coverage line mapping and mix behavior of two designs. Merging failing tests can credit coverage produced during incorrect behavior.
   The fix: enable \`option.per_instance\` with readable instance names, define when per-instance vs type coverage is the target, merge only passing tests from the same RTL and testbench revision and configuration baseline, and verify the merged manifest count against the expected run list.

9. **Running more seeds instead of improving stimulus.**
   What people do: when a bin stays uncovered, add a hundred more seeds with the same constraints or rerun the regression at the same settings and hope the bin hits.
   Why it breaks: if the per-transaction probability is 1 in 1,000,000 because of constraints or correlations, more seeds cost time without changing the odds meaningfully. The underlying gap is a constraint or model problem, and seed sweeps hide it.
   The fix: measure empirical hit rates, check item logs and constraints for correlations, then fix the distribution or write a directed test. Add a documented closure knob or constraint change so random traffic remains a source of coverage after the hole is closed.

10. **Toggle engineering: forcing coverage where behavior was not verified.**
    What people do: write sequences that toggle otherwise unused address bits, use backdoor writes to flip configuration registers for toggle coverage, or force internal signals high and low to make code coverage go green.
    Why it breaks: the coverage was produced by artificial manipulation rather than by functional behavior through the DUT interface, so the logic was never verified under real conditions. Forced states can also hide bugs by violating assumptions of the design or causing false passes.
    The fix: decide whether the item is reachable by legal behavior. If yes, write a test that drives the behavior through the interface and check the result. If the signal is constant by specification or tied by configuration, record a waiver with integration evidence. Never count force or backdoor manipulation as functional closure.

11. **Treating assertions as complete coverage and ignoring vacuity.**
    What people do: list the assertions in a report, see that none failed, and mark the temporal rules covered without checking whether they were ever evaluated or whether any cover properties exist.
    Why it breaks: an implication whose antecedent never fires passes vacuously; an assertion disabled by a parameter, generate condition or plusarg never checks anything. Without \`cover property\` or monitor-level covers, there is no evidence the scenario occurred. An assertion could also be connected to the wrong signal and still remain silent.
    The fix: pair each important assertion with a cover property for the full property or the antecedent, review assertion summary reports for attempt and success counts, confirm assertions are enabled in every closure configuration, and verify the covers were hit. Include vacuity checks in assertion review.

12. **Waiver rot and closing late without ownership.**
    What people do: write exclusions with no expiry or owner, copy an old exclusion file into a new project, never revisit waivers after RTL changes, and treat coverage as a last-month task assigned to one engineer with no traceability or regular review.
    Why it breaks: an exclusion that was once valid can hide a new feature or reappear as reachable logic after a bug fix. Without owners and regular hole triage, holes age, the regression grows without focus, and the final sign-off becomes a rush in which the only lever left is excluding bins.
    The fix: give every waiver an owner, approver, scope and review trigger; audit exclusions whenever the RTL or configurations change; start coverage closure with the first environment bring-up; hold regular closure reviews with owners and ages visible; and maintain a traceability matrix from plan objectives to coverage items and checks throughout the project.

## Practice exercises

### Exercise 1: Map verification-plan objectives to coverage items

A verification plan for a 64-bit memory-mapped bus bridge contains the following objectives:

1. Support transfer sizes 1, 2, 4 and 8 bytes for both reads and writes.
2. Support burst types SINGLE, INCR and WRAP4. A SINGLE transfer is at most 8 bytes; WRAP4 uses a 4-beat wrapping address sequence.
3. Return SLVERR for protection violations and DECERR for accesses to unmapped address regions, for reads and writes.
4. Maintain ordering for back-to-back writes to the same address and for a read immediately following a write to the same address.
5. Recover cleanly if the downstream slave asserts \`ready = 0\` for more than 16 cycles during a transfer, and complete the transfer after \`ready\` returns.
6. Support all three clock-ratio configurations (1:1, 1:2 and 2:1) with at least one completed transfer per configuration.

For each objective, specify:
(a) the functional coverage construct and its sampling source;
(b) whether an assertion cover property or assertion is also needed;
(c) one check that must exist for that objective's coverage to count as closure evidence.

**Hint:** For each objective decide whether the measured thing is a transaction field, a combination, a temporal sequence, or a configuration-plus-traffic pair. Check which objectives need both a functional item and an assertion.

**Solution:**

| Objective | Functional coverage item and sampling source | Assertion or cover property | Required check |
|---|---|---|---|
| 1. Sizes and directions | \`cg_bus.cp_size\` with named bins for 1, 2, 4, 8 and \`cp_dir\` with read/write, sampled from the monitor item on completion; cross \`cx_size_dir\` | Assertions on bus byte-lane enables and read/write handshake stability | Scoreboard compares read data and write byte-enables per lane; a wrong lane-enable bug must fail |
| 2. Burst types and legal pairs | \`cp_burst\` with named bins SINGLE, INCR, WRAP4; cross \`cx_size_burst\` with explicit \`ignore_bins\` for SINGLE with sizes above 8 (if legal limit is 8) and for ambiguous combinations; sampled from monitor item | Assertion that WRAP4 address wrap stays within the natural boundary; cover property for a WRAP4 transfer completing | Scoreboard checks beat addresses in the wrap sequence and every beat's data |
| 3. Error responses by region and direction | \`cp_resp\` with SLVERR and DECERR bins, \`cp_region\` decoded from address, cross \`cx_region_resp\` and \`cx_dir_resp\`; sampled from monitor item including response | Assertion or checker that error response is not followed by corrupted write side effects; cover property for error followed by an idle or retry cycle | Error scoreboard expects error response and verifies no register or memory state changed illegally; negative test confirms the checker fires on wrong response |
| 4. Ordering of back-to-back and read-after-write | Covergroup sampled from monitor item sequence with explicit previous-address/previous-direction history, or SVA cover property for \`write ##1 read same address\`; transition bins on sampled direction pairs | \`cover property\` for back-to-back write and for write-then-read to the same address; assertion that read data reflects the immediately preceding write | Scoreboard performs in-order reference model update and compares read data against the expected value from the earlier write |
| 5. Ready backpressure recovery | Functional bin on measured stall count and completion status, sampled from monitor item that records wait cycles; cover property for \`ready\` low for more than 16 cycles followed by completion | Assertion that request and write data remain stable while ready is low; \`cover property\` for long stall then completion | Scoreboard checks final data integrity and response after the stall; monitor checks transfer did not complete early or duplicate a beat |
| 6. Clock-ratio configurations | Configuration coverage group sampled at traffic completion with the active clock-ratio setting and a bin per ratio; or a per-configuration coverage report merged separately | Optional SVA check that handshake timing is consistent in each ratio; cover property for one completed transfer per ratio if the environment can express it | A smoke scoreboard comparison for each configuration; configuration dump and manifest proving the ratio was active for that run |

Additional points for credit:

- Objective 4 cannot be closed with single-transaction sampling alone; it needs either sequence-aware sampling in the monitor or an SVA cover property. This is a common gap in coverage plans.
- Objective 5 needs a measured stall duration, not just the \`ready\` signal level. A bin on "ready was low at least once" does not prove the 16-cycle recovery path ran.
- Objective 6 is a configuration-plus-traffic pair. Sampling only the clock-configuration register write would prove configuration software ran, not that the bridge worked at that ratio.
- Code coverage provides a cross-check: if the WRAP4 address-generation logic or the error-response branches show no hits despite functional closure, the functional model is probably sampling the wrong place.

> **Quick check:** Which objective in the table is most likely to be closed only by a functional bin and miss the fact that no check exists? **Answer:** Objective 1 (size and direction) or any objective where the covergroup is easy to add. A coverpoint on size and direction records stimulus only; closure requires the scoreboard check that byte lanes and data are correct. Each row must include a check column, not just a coverage item.

### Exercise 2: Triaging coverage holes from a report excerpt

The following holes are extracted from a block's merged coverage report after a passing regression. Classify each as one of: stimulus gap, constraint gap, coverage model bug, monitor bug, checker gap, unreachable or dead code, configuration gap, exclusion candidate (with required evidence), or specification gap. State the evidence you would collect and the next action.

| # | Coverage item | Report observation | Context |
|---|---|---|---|
| H1 | \`cg_bus.cx_size_burst\` bin \`b16,single\` | 0 hits | Protocol specification says a SINGLE transfer is at most 8 bytes on this 64-bit bus |
| H2 | \`cover property c_wrap4_then_idle\` | 0 hits | \`cp_burst.wrap4\` has 220 hits; tests include wrap transfers |
| H3 | \`cp_resp.decerr\` | 0 hits | \`cx_region_resp\` for unmapped region has only \`slverr\` hits; the plan requires DECERR for unmapped accesses |
| H4 | \`u_bridge.addr[31:28]\` toggle | 0 hits | Block instantiated in a 28-bit address subsystem; upper address bits tied low in the top-level integration |
| H5 | \`cp_burst.incr4\` | 0 hits | Waveform of a known INCR4 test shows four-beat consecutive burst on the bus; monitor log shows the transfer as \`INCR\` |
| H6 | \`cg_bus.cx_dir_len\` bin \`read,len0\` | 0 hits | Specification explicitly allows zero-length reads for probing; random item constraint is \`data.size() inside {[1:8]}\` |
| H7 | \`cg_bus.cp_b2b\` (back-to-back) | 40 hits | Scoreboard has no ordering check for two consecutive writes to the same address; it compares data values only |
| H8 | \`cg_err.cp_err_kind.parity\` | 0 hits | Error injection API is in the testbench and a negative test exists, but the driver's parity-injection branch is never taken because it checks the wrong enum value |

**Hint:** Look for evidence that the event did or did not occur on the bus before deciding it is a stimulus gap. Some rows are traps: a coverage item can be covered and still not be closure evidence.

**Solution:**

| # | Classification | Evidence to collect | Action |
|---|---|---|---|
| H1 | Unreachable by protocol; coverage model issue | Specification section limiting SINGLE to at most 8 bytes; check whether the driver/sequence can even generate 16-byte SINGLE | Remove the impossible cross combination at model design time with a commented \`ignore_bins\`, or add a reviewed waiver record if the tool's coverage model cannot be changed; verify the driver forbids it |
| H2 | Coverage model bug or stimulus gap (cover property) | Inspect the cover property's timing window and the waveform of a wrap transfer. Does the property require an idle cycle, a specific number of cycles, or a wrong signal? | If the property is wrong (for example wrong cycle bound or wrong signal), fix the property and re-run. If wrap transfers never end in an idle cycle in the current tests, decide whether the property reflects a real requirement and add the idle sequence if so |
| H3 | Stimulus gap or monitor/configuration bug | Check the error test's address map and monitor decode. Are unmapped accesses truly generated? Does the monitor distinguish DECERR from SLVERR? Does the error responder map unmapped to DECERR? | If unmapped accesses are generated, fix the monitor or responder mapping bug. If no test generates unmapped accesses with proper decode, add a directed test for unmapped reads and writes; confirm the scoreboard checks DECERR and no side effects |
| H4 | Exclusion candidate (configuration-disabled) | Integration parameter and top-level netlist showing upper address bits tied low; block spec supports wider addresses in other configurations | Write a waiver record with configuration scope, evidence and review trigger; decide whether this configuration's closure report should exclude the bits or whether a 32-bit configuration test is required by the plan |
| H5 | Monitor or model bug | Compare monitor item fields with waveform for the INCR4 test; inspect monitor decode logic | Fix the monitor decode so observed INCR4 produces \`INCR4\`; add or check a monitor self-test with known INCR4 waveform; re-run coverage. This hole was not a stimulus problem |
| H6 | Constraint gap | Inspect \`bus_item\` constraints and spec section on zero-length reads; confirm driver and monitor handle zero-length read | Fix the constraint to allow size 0 with an appropriate distribution; verify monitor decodes zero-length read and scoreboard checks the protocol response; add a directed test while the constraint is being reviewed |
| H7 | Checker gap | Read scoreboard implementation for back-to-back writes; confirm no ordering or expected-state check for two writes to the same address | Add the missing ordering check to the scoreboard or a dedicated protocol assertion; verify it detects a deliberately reordered/wrong-value scenario; covered bin alone was not closure evidence |
| H8 | Stimulus or testbench bug (driver injection) | Inspect driver error-injection branch and enum comparison; confirm parity error is never driven despite the negative test | Fix the driver branch and test that the injection produces the intended error; verify the error status appears on the monitor item and the checker reports it; re-run the negative test and confirm it fails when the DUT mishandles parity |

Key lesson from the exercise: three of the eight holes were not missing tests at all (H2, H5, H8) and one was covered but still not closure (H7). Always verify that the event is absent on the bus before writing another test.

### Exercise 3: Fix a covergroup that will never close

A testbench has the following coverage code:

~~~systemverilog
// In a module-level testbench scope:
logic [31:0] addr;
logic [7:0]  data;
burst_e      burst;
logic [3:0]  size;

covergroup cg_bad @(posedge clk);
  cp_addr:  coverpoint addr;
  cp_data:  coverpoint data;
  cp_burst: coverpoint burst;
  cp_size:  coverpoint size;
  cx_all:   cross cp_addr, cp_data, cp_burst, cp_size;
endgroup

cg_bad cg_bad_inst = new();

// In the driver, before driving the pins:
task drive_item(bus_item tr);
  addr  = tr.addr;
  data  = tr.data[7:0];
  burst = tr.burst;
  size  = tr.size_bytes[3:0];
  @(posedge clk);
  // ... drive the bus
endtask
~~~

Explain six distinct reasons this coverage model will not close or will not provide meaningful evidence, and rewrite it as a transaction-level covergroup sampled from the monitor with a closable cross.

**Hint:** Think about bin counts, auto crosses, sampling source and time, sampling correctness relative to the protocol, and reporting structure for multiple interfaces.

**Solution:**

Six distinct problems:

1. **Auto bins on 32-bit and 8-bit values explode.** \`coverpoint addr\` generates automatic bins for the full value range (up to billions of values or a capped auto-bin count depending on the tool), and \`coverpoint data\` creates up to 256 bins. Most values are irrelevant to the plan and can never all be hit. Bins must be explicitly defined around specification boundaries and meaningful regions.
2. **The cross is enormous.** Crossing four coverpoints with auto bins produces an astronomical number of cross bins. Even if the tool caps automatic cross bins with \`option.cross_auto_bin_max\`, the result is arbitrary and does not reflect the verification plan. Crosses must be selected from the plan with explicit bins and \`ignore_bins\` for impossible pairs.
3. **Sampling occurs before the transaction is driven.** The driver assigns \`addr\`, \`data\`, \`burst\`, \`size\` and then samples at the next clock edge before or while driving. Coverage measures what the driver intended or partially started, not what completed on the bus, and it can hit bins for transactions that failed or never reached the slave.
4. **Sampling from the driver rather than the monitor.** This fails in passive configurations and when the DUT initiates traffic, and it cannot detect monitor-visible corruption. Coverage must come from observed monitor items after completion with response status known.
5. **Sampling uses module signals updated by the driver with blocking assignments at the same clock edge.** Even if moved to a monitor, sampling raw signals on \`posedge clk\` races with RTL nonblocking updates and with the driver's blocking assignments. The sampled value can be from before or after the update depending on process order. Use a transaction-level covergroup with explicit \`sample(item)\` or a clocking block with defined skew.
6. **No per-instance coverage and no reporting name.** \`option.per_instance\` is not set, so multiple interfaces of the same covergroup type merge into one number and an untested interface can hide behind covered ones. There is also no \`option.comment\` or instance naming to tie the model to the plan and the interface.

Additional issues worth noting: \`size\` is stored as raw 4 bits with auto bins so legal sizes 1, 2, 4, 8 and illegal values share no semantic distinction; \`data\` is truncated to 8 bits without documenting that the plan tracks low-byte coverage separately; \`cp_addr\` has no illegal bins for alignment; and there is no covergroup for response or error status.

Corrected transaction-level model (sampled from the monitor when the item completes):

~~~systemverilog
covergroup cg_bus_obs with function sample(bus_item t);
  option.per_instance = 1;
  option.comment = "Observed bus transaction coverage for the bridge";

  cp_size: coverpoint t.size_bytes {
    bins b1 = {1};
    bins b2 = {2};
    bins b4 = {4};
    bins b8 = {8};
    illegal_bins bad = default;
  }

  cp_burst: coverpoint t.burst {
    bins single = {SINGLE};
    bins incr   = {INCR};
    bins wrap4  = {WRAP4};
  }

  cp_region: coverpoint t.addr[27:16] {
    bins low  = {12'h000};
    bins mid  = {[12'h001:12'h0FF]};
    bins high = {[12'h100:12'hFFF]};
  }

  cp_resp: coverpoint t.resp {
    bins okay   = {OKAY};
    bins slverr = {SLVERR};
    bins decerr = {DECERR};
  }

  // Only plan-relevant combinations; impossible pairs removed explicitly.
  cx_size_burst: cross cp_size, cp_burst {
    ignore_bins single_wide = binsof(cp_burst.single) && binsof(cp_size) intersect {8};
    ignore_bins wrap_narrow = binsof(cp_burst.wrap4) && binsof(cp_size) intersect {1, 2};
  }

  cx_region_resp: cross cp_region, cp_resp;
endgroup

class bus_cov extends uvm_subscriber #(bus_item);
  \`uvm_component_utils(bus_cov)
  cg_bus_obs cg;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    cg = new();
    cg.set_inst_name({get_full_name(), ".cg_bus_obs"});
  endfunction

  function void write(bus_item t);
    cg.sample(t);
  endfunction
endclass
~~~

The corrected model has named bins at specification boundaries, only relevant crosses, explicit ignores for protocol-impossible pairs with a comment, \`option.per_instance\` with a hierarchy-based instance name, and sampling from the observed monitor item at completion when the response is known. The remaining \`ignore_bins\` should be reviewed during the coverage model review and tied to the protocol or plan.

### Exercise 4: Waiver or action? Build the evidence and audit the exclusion file

For each uncovered item below, decide whether a waiver is appropriate. If yes, write the waiver record fields (ID, item, category, justification, evidence, owner, approver, scope, review trigger). If no, state the classification and the action.

| # | Hole | Context |
|---|---|---|
| W1 | Toggle of \`u_fsm.state[2]\` unused encoding recovery arc | FSM has three legal states encoded in 3 bits; the \`default\` branch recovers to IDLE from any of the five unused encodings |
| W2 | Toggle of \`u_dma.addr[31:28]\` | DMA block has a 28-bit address port; upper bits do not exist in the block, but the coverage report shows a 32-bit bus signal at integration |
| W3 | Cross bin \`16-byte write, DECERR\` | Plan requires DECERR for unmapped writes of any legal size; no test writes 16 bytes to an unmapped region |
| W4 | Branch inside \`u_pwr.iso_en\` isolation logic | Block RTL includes UPF isolation control, but this product configuration ties \`HAS_ISO = 0\`; the plan says power isolation is verified at SoC level |
| W5 | \`cg_err.cp_err_kind.parity\` | Protocol supports parity error injection; negative test exists but driver injection branch has a wrong enum comparison so parity is never driven |
| W6 | Cover property \`c_b2b_same_addr\` never hit | The scoreboard checks back-to-back writes to the same address functionally, and the property requires an exact cycle pattern that this protocol cannot produce for same-address writes (padding cycle is inserted) |

**Hint:** A waiver needs a technical reason why the item cannot or need not be covered, plus evidence and an approver. "Hard to hit" and "schedule pressure" are not waiver reasons; they are stimulus or risk-acceptance decisions.

**Solution:**

**W1: Waiver candidate after design review.** Category: unreachable by construction or defensive logic. Evidence: FSM encoding table from RTL plus a design-owner statement (ideally a formal unreachability proof for the unused encodings from reset under all legal inputs). Justification: the recovery branch exists only for illegal-state recovery, which cannot be entered from the legal state machine; synthesis may optimize it, but it is retained for safety. Record: ID \`W-FSM-001\`; item exact branch/arc; owner DV engineer; approver design owner and verification lead; scope block and RTL revision; review trigger any change to the FSM. If the design owner prefers, remove the unreachable branch in RTL instead of waiving.

**W2: Not a block-level waiver; fix the coverage scope or integration evidence.** The block port is 28 bits; the 32-bit signal likely belongs to the integration wrapper and is tied off at the top level. First fix the coverage scope to the block ports or document the integration tie-off with the top-level netlist. If the integration wrapper is in scope for this report, write a configuration-disabled waiver: category configuration-disabled in this build; evidence integration parameter and tie-off; owner DV; approver verification lead; scope this product configuration; review trigger any change to address width or top-level integration. If the plan requires 32-bit addressing for the product, this becomes a configuration gap instead and must be tested.

**W3: Not a waiver.** Classification: stimulus gap. The protocol allows 16-byte writes and unmapped addresses exist; the plan requires DECERR coverage. Action: add a directed test that writes 16 bytes to an unmapped region and an environment constraint that allows large unmapped writes in random traffic; verify the scoreboard expects DECERR and checks that no side effects occur. A waiver here would be hiding untested error behavior.

**W4: Waiver candidate with scope statement.** Category: configuration-disabled or other verification scope. Evidence: top-level parameter \`HAS_ISO = 0\` for this product, configuration dump, verification plan scope statement assigning UPF isolation verification to the SoC low-power testbench. Justification: the isolation control is not instantiated or is tied inactive in this configuration; its verification is explicitly owned by another testbench and scope. Record: ID \`W-PWR-002B\` (or similar); owner DV; approver verification lead plus low-power verification owner to confirm coverage elsewhere; scope this block configuration; review trigger enabling \`HAS_ISO\` or any change to low-power plan. Do not use this waiver for a product where isolation is active.

**W5: Not a waiver.** Classification: testbench/driver bug; the feature is required by the protocol and the plan. Action: fix the driver enum comparison, verify parity error injection actually appears on the bus and monitor item, and confirm the negative test fails if the DUT mishandles parity. A parity error bin that never hits because the driver cannot inject it means an untested protocol requirement, not an unreachable bin.

**W6: Not a waiver; fix the coverage model and/or scoreboard evidence.** Classification: coverage model bug. Evidence: protocol timing analysis showing same-address back-to-back writes require a padding cycle (or whatever the real timing is), so the property with the exact cycle pattern can never match. Action: correct the property to the real protocol timing, or replace it with a sequence-aware covergroup sampled from monitor items with the actual cycle gap; confirm the scoreboard still checks ordering and data for the same-address case. The fact that the scoreboard checks it functionally does not excuse a broken cover property; fix the measurement.

**Exclusion audit question:** Before sign-off, the exclusion file diff shows 37 new exclusions added over the weekend and functional coverage rose from 88% to 97%. List at least five questions the verification lead should ask before accepting the report.

Model answer:

1. Do all 37 exclusions correspond to approved waiver records, each with category, evidence, owner and approver?
2. Which items were excluded, exactly? Are any whole coverpoints, whole crosses, modules or wildcard patterns among them?
3. Are any of the excluded items linked to verification-plan objectives that are listed as mandatory?
4. Is the effective coverage reported both with and without exclusions, and what was the coverage before exclusions?
5. Why were the exclusions created in a batch after the target was missed? Is there evidence of technical unreachability, or are these schedule-driven?
6. Were any exclusions applied to code coverage of signals or branches that changed in a recent RTL revision?
7. Did anyone other than the engineer adding the exclusions review the report diff and the excluded-bin list?

Accepting the report without answers to these questions would turn closure into an accounting exercise rather than verification evidence.

### Exercise 5: Closure plan, probability and sign-off review

A DMA channel block has a monitor-based functional coverage model with a cross of transfer size (5 legal values) and burst type (4 legal values). Two combinations are forbidden by the protocol, leaving 18 legal cross bins. In the current regression, the observed hit rate for the corner bin (16-byte, INCR4) is about 1 hit per 50,000 transactions because of constraint correlations. The nightly regression runs five tests of 200 transactions each, all passing. A 16-byte INCR4 transfer is identified in the verification plan as a mandatory boundary case.

(a) Calculate the approximate probability of hitting the bin on one night, and the number of transactions needed for 95% confidence.
(b) Propose two complementary changes to close the hole efficiently, and calculate the nightly hit probability if the changes raise the per-transaction probability to 1 in 100 for that bin.
(c) After adding the changes, what four checks confirm the hole is genuinely closed?
(d) Draft five exit-criteria rows for this block's closure plan, including owners and evidence.
(e) During the closure review, a manager reports "99.2% coverage" but the merged report includes 23 exclusions with no records, one failed test that was merged for its coverage, and an average that combines the covergroup type across three instances. List the review findings you would raise and the decisions needed.

**Hint:** Use the approximation that 95% confidence needs about 3 divided by the per-transaction probability. Separate the engineering closure of the bin from the reporting quality of the overall number.

**Solution:**

**(a)** With p = 1/50,000 = 0.00002 per transaction and 1,000 transactions per night, the chance of at least one hit is 1 - (1 - 0.00002)^1000, which is approximately 1 - e^(-0.02) = about 2.0%. For 95% confidence, transactions needed are about 3 / p = 3 / 0.00002 = 150,000 transactions. At 1,000 transactions per night that is about 150 nights, which is not a practical closure plan.

**(b)** Complementary changes:

- **Constraint change:** add a documented closure knob or conditional distribution so that 16-byte INCR4 has a meaningful weight, while keeping normal regression distribution intact when the knob is off. For example, raise the weight of size 16 and INCR4 in the closure distribution and ensure other constraints (such as address alignment or maximum burst length) do not forbid or strongly correlate against the combination. If the current correlation comes from \`solve ... before\` or a dependency like burst determined by size, remove or adjust the correlation and measure the empirical rate.
- **Directed test:** add a deterministic test that explicitly randomizes or constructs a 16-byte INCR4 transfer at a boundary address, verifies the scoreboard data and response and checks the beat addresses and byte enables. Keep it in the regression list.

If the per-transaction probability for this bin becomes 1 in 100 with the constraint knob, the nightly regression of 1,000 transactions has at least one hit with probability 1 - (0.99)^1000 = approximately 1 - 4.3 x 10^-5, or 99.996%. Even 300 transactions give about 95% confidence (3 / 0.01), so one night of regression with the knob is comfortably above the target.

**(c)** Four checks after adding the changes:

1. **Coverage increase:** the specific bin count increases in the merged report from the new regression, and the per-instance coverage shows the expected instance(s) hit. Save the run manifest and seed(s).
2. **Checking evidence:** the scoreboard or assertions check the 16-byte INCR4 transfer completely: data values, beat addresses, byte-lane enables, response status and no boundary violations. If a check was missing, add it and show it fails on an injected wrong beat.
3. **Fault or mutation check:** inject a fault (wrong last-beat data, wrong address wrap, wrong byte enable, wrong response) or run a mutation and confirm the test fails. This proves the new closure is not another coverage-without-checking case.
4. **Regression persistence:** both the directed test and the closure knob settings (when used) are in the versioned regression manifest, and the normal nightly regression still hits the bin at its default distribution or includes the directed test permanently. Re-run the nightly regression and confirm the bin is not only hit once by chance during the debug run.

**(d)** Example exit criteria rows:

| Criterion | Target or condition | Evidence | Owner |
|---|---|---|---|
| Mandatory plan objectives including 16-byte INCR4 boundary | All mandatory objectives closed with coverage item and active check | Traceability matrix with final run/seed references | Feature owner / verification lead |
| Functional coverage | All mandatory cross bins closed; any remaining open bins individually justified and approved | Merged functional report per instance and type, hole log, waiver register | Coverage owner |
| Code coverage | Agreed module-level targets; every uncovered branch or toggle reviewed and fixed, waived with evidence, or recorded as untested configuration | Annotated code coverage report, waiver register | Coverage owner / design lead |
| Assertion and cover property status | Required assertions enabled and non-vacuous; required temporal covers hit | Assertion summary and cover report | Assertion owner |
| Regression and checker integrity | Final report produced from a clean passing regression on frozen RTL/testbench revisions; no scoreboard or assertion disabled | Run manifest, check summary, exclusion file version, reproduction instructions | Regression owner |
| Waivers and known gaps | Every exclusion has an approved record with evidence; remaining risks accepted | Waiver register and sign-off record | Verification lead / project manager |

**(e)** Review findings and decisions:

- **The 99.2% number cannot be accepted as closure evidence yet.** The 23 exclusions without records must be withdrawn or documented and reviewed. The report should show coverage before and after exclusions; the lead should compare the 99.2% against the pre-exclusion number and inspect the excluded items for whole coverpoints, wildcards or mandatory objectives.
- **The failed test's coverage must be removed from the closure merge.** Investigate why the test failed and whether its failure affected the covered behavior. Merge only passing runs from the same RTL revision. If removing it drops coverage, re-run the passing version or fix the failure.
- **The averaged type coverage across three instances can hide an untested instance.** Request the per-instance report for all three instances and check whether each has been exercised with traffic. With \`option.per_instance\` enabled and instance names, the report should show each instance's holes; type coverage can be tracked separately for the block target, not used to mask a missing instance.
- **Decision needed on ownership and process:** appoint a coverage owner accountable for merge hygiene, require waiver records before exclusions are applied, and review the hole list by plan objective at the next closure review. The closure date should not be forecast from the current number until the report is regenerated from a clean merge with reviewed exclusions and per-instance data.
- **Escalation:** if the pre-exclusion number is well below target and the excluded items correspond to mandatory plan objectives, the project must choose between writing the missing tests, reducing scope with documented risk acceptance, or moving the closure date. Excluding untested mandatory features silently is not an option.

## Summary

- Coverage closure is the iterative process of proving that agreed verification objectives were exercised and checked, and that everything not covered is known, justified and approved. It is not the pursuit of a percentage.
- Functional coverage measures planned features and scenarios, code coverage finds untested or dead RTL, and assertion coverage proves temporal rules were active and specific sequences occurred. Each has blind spots; closure uses them together.
- Coverage must be sampled from observed behavior, usually monitor transactions at completion or defined clocking events, not from driver intent or configuration. Sampling timing and race-free values are part of the model quality.
- Good functional coverage has meaningful named bins at specification boundaries, plan-relevant crosses with explicit ignores for impossible pairs, and options such as \`option.per_instance\` and instance naming chosen for the multi-instance closure policy.
- Hole triage classifies every uncovered item with evidence: stimulus gap, constraint gap, coverage model or monitor bug, checker gap, unreachable or dead code, configuration gap, specification gap or exclusion candidate.
- Exclusions and waivers are formal records with category, technical justification, evidence, owner, approver, scope and expiry or review trigger. Wildcard, unreviewed or late batch exclusions are red flags.
- Stimulus closure comes from fixing distributions, constraints and cross-feature sequences, with directed tests where needed. Estimate the probability and number of transactions needed instead of assuming more seeds will find a hole.
- Regression hygiene makes coverage data trustworthy: merge only passing tests from the same RTL and testbench baseline, apply the same reviewed exclusions, keep checkers enabled and preserve the run manifest.
- Closure reviews check data health, objective progress, open holes by owner and age, proposed waivers and coverage model changes. Exit criteria and a sign-off package record what was verified and what was explicitly not.
- Metrics such as objective coverage, hole burn-down, waiver ratio and reopened holes are useful; they can all be gamed, so process discipline, traceability and checking evidence are what keep closure honest.

## Interview questions & answers

**Q1. What is coverage closure?**
A: Coverage closure is the disciplined loop that turns coverage data into evidence that verification goals are met. It starts from plan-derived coverage goals, collects coverage from checked passing tests, analyzes every hole, classifies its cause and either fixes the stimulus, coverage model, checker or environment, or records a reviewed waiver with evidence, and finishes with closure reviews and sign-off. It is not just reaching a percentage target.

**Q2. What is the difference between functional coverage and code coverage, and what does each tell you?**
A: Functional coverage is a model of the verification plan: covergroups and assertions measure whether planned features, modes, combinations and temporal sequences were exercised. Its blind spot is that it only measures what was modeled. Code coverage is automatic instrumentation of the RTL: it measures which statements, branches, conditions, toggles and FSM transitions were exercised, which finds untested or dead RTL that the plan forgot, but it says nothing about whether behavior was checked or meaningful.

**Q3. Why can 100% coverage still miss bugs?**
A: Because coverage proves stimulation, not correctness. The bins may be hit while the scoreboard or assertions are missing, disabled or wrong; the coverage model may omit a requirement or use the wrong sampling point; code may execute without its output being checked; exclusions may hide reachable logic; and the specification may contain behavior that neither the RTL nor the model represents. Closure must pair coverage with checking evidence, traceability to the plan and reviewed waivers.

**Q4. How do you triage an uncovered functional coverage bin?**
A: First verify the report and sampling are trustworthy. Then gather evidence on whether the scenario occurred on the bus or in the DUT. If it occurred but the bin missed it, it is a monitor or coverage model bug. If it never occurred, inspect the constraints, test list and configuration to distinguish a stimulus gap, constraint or correlation gap, cross-feature sequencing gap, configuration gap or unreachable combination. Check whether the relevant check exists; a hit bin without a check is a checker gap. Record the classification, evidence, action and owner.

**Q5. What is the difference between \`ignore_bins\` and \`illegal_bins\` in SystemVerilog?**
A: \`ignore_bins\` removes values or cross products from coverage accounting because they are irrelevant or impossible in the design, so they do not count as uncovered holes. \`illegal_bins\` marks values or combinations that the protocol or design forbids; hitting an illegal bin is intended to flag erroneous behavior at runtime. Use \`ignore_bins\` for combinations that the plan or protocol excludes, with a comment explaining why, and reserve \`illegal_bins\` for truly forbidden conditions.

**Q6. Why should protocol coverage be sampled from the monitor rather than the driver?**
A: The monitor observes the bus independently, so the coverage reflects what actually happened rather than what the driver intended. Sampling from the driver can record hits for transactions that never reached the pins or completed incorrectly, cannot work when the DUT or another device drives the bus, and fails in passive mode. The driver may keep diagnostic coverage of stimulus generation, but it is not closure evidence.

**Q7. What does \`option.per_instance\` do, and why does it matter in multi-instance designs?**
A: It enables per-instance coverage collection and reporting for a covergroup, with \`get_inst_coverage()\` returning the instance's coverage and \`get_coverage()\` returning type-level coverage. Without per-instance reporting and proper instance names, coverage from several instances is merged into one number and a never-tested instance or port can hide behind coverage from the others. In multi-instance designs, choose an explicit policy for per-instance versus type coverage, often using \`type_option.merge_instances\` intentionally.

**Q8. What is a vacuous assertion pass, and how do you detect it?**
A: An implication property \`antecedent |-> consequent\` succeeds when the antecedent does not match, so an assertion can pass thousands of times without ever checking anything. Detect it with assertion attempt and success reports plus \`cover property\` statements: cover the full property to prove the antecedent and consequent completed, and cover the antecedent to prove the trigger can occur. Also check that assertions are enabled in the tested configuration and not permanently disabled by parameters or \`disable iff\`.

**Q9. How should a team handle an uncovered branch that appears unreachable?**
A: Investigate first: confirm the RTL revision and configuration, check whether a parameter or tie-off makes it inactive, and consider whether the branch is defensive logic for an illegal state. Get design-owner confirmation, and use formal unreachability proof where practical. Then either remove dead code or record a waiver with category, evidence, owner, approver, scope and a review trigger for RTL changes. Do not simply exclude a whole module or coverpoint, and do not assume a branch is unreachable just because it is hard to hit.

**Q10. How do you close a hard functional coverage hole efficiently?**
A: Measure the current empirical hit rate and inspect the constraints and item distributions for correlations. Decide whether the fix is a distribution change, removing a correlation, adding a cross-feature sequence, or a directed test for a precise timing corner. Estimate transactions needed from the probability, for example about 3 divided by the per-transaction probability for 95% confidence. After the action, verify the bin count increased, the scoreboard or assertion checks the behavior, a fault or mutation makes the test fail, and the test or knob is part of the versioned regression.

**Q11. What belongs in a coverage closure sign-off package?**
A: Baseline and scope (RTL and testbench revisions, configurations, tools and versions); the verification plan traceability matrix with final status; merged coverage reports showing functional per-instance and type coverage, code coverage by module and dimension, assertion summaries and cover hits, with effective coverage and excluded counts; the hole closure log; the waiver and exclusion register with evidence and approvals; regression manifest and reproduction instructions; known gaps and accepted risks; and closure review records. It should stand alone so a reviewer can audit the claims.

**Q12. How can coverage metrics be gamed, and what process prevents it?**
A: Common ways include excluding hard bins late, creating trivial bins, sampling driver intent or configuration, averaging type coverage to hide an untested instance, counting vacuous assertion passes, merging failed tests or wrong RTL revisions, toggle engineering with force or backdoor accesses, and reporting test or seed counts as progress. Prevention comes from plan traceability, coverage model review, sampling from observations, checker-enablement records, waiver records with evidence and expiry, merge manifests, reporting effective and pre-exclusion coverage, and regular reviews that examine the hole and waiver lists rather than the headline percentage.

**Q13. What is the role of mutation or fault injection in coverage closure?**
A: Mutation and fault injection test the strength of the checkers rather than the reach of stimulus. After coverage is closed, injecting a bug into the DUT or reference model in a covered feature should make at least one test fail. If it does not, the feature was exercised but not verified, and the missing check must be added. It is a complementary confidence measure, often used on high-risk checkers and scoreboards, and does not replace functional or code coverage.

## References

- IEEE, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE 1800-2017. Coverage constructs including covergroups, coverpoints, crosses and bin selection, plus SystemVerilog assertions and cover properties. URL: https://ieeexplore.ieee.org/document/8299595.
- IEEE, *IEEE Standard for Universal Verification Methodology Language Reference Manual*, IEEE 1800.2-2020. Standard reference for the UVM environment in which analysis-based coverage sampling is used.
- Accellera Systems Initiative, *UVM Standard and User Guide Resources*. Official download and documentation page for the Universal Verification Methodology: https://www.accellera.org/downloads/standards/uvm (accessed 2027-01-01).
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd edition, Springer, 2012. Functional coverage design, covergroup sampling, bin construction, crosses and assertion-based verification.
- Janick Bergeron, Eduard Cerny, Alan Hunter and Andrew Nightingale, *Verification Methodology Manual for SystemVerilog*, Springer, 2006. Foundational methodology for layered verification, coverage-driven verification, assertions and test plans.
- Andrew Piziali, *Functional Verification Coverage Measurement and Analysis*, Springer, 2004. Coverage modeling, measurement and closure methodology beyond raw percentage targets.
- Janick Bergeron, *Writing Testbenches: Functional Verification of HDL Models*, 2nd edition, Kluwer Academic Publishers, 2003. Verification planning, stimulus, checking and coverage-driven verification practice.
`,
    academic: {
      "prerequisites": [
        "coverage",
        "randomization-advanced",
        "uvm-scoreboard",
        "verification-planning-signoff"
      ],
      "outcomes": [
        "Explain coverage closure as an evidence-driven verification loop and distinguish closure from hitting a coverage percentage",
        "Select and combine functional, code, assertion and derived coverage for each verification-plan objective, stating what each proves and misses",
        "Design closable functional coverage with meaningful named bins, plan-relevant crosses, ignore bins and correct sampling from observed behavior",
        "Triage coverage-report holes into stimulus gaps, constraint gaps, model or monitor bugs, checker gaps, unreachable code, configuration gaps and waiver candidates",
        "Write, review and audit exclusions and waivers with evidence, ownership, scope and expiry so they do not hide risk",
        "Close holes with constraint tuning, directed tests, cross-feature sequences and probability-based regression sizing",
        "Run coverage closure tracking, reviews and sign-off with traceability, merge hygiene, exit criteria and a complete closure package"
      ],
      "glossary": [
        {
          "term": "Coverage closure",
          "definition": "The iterative process of reaching agreed verification coverage goals with evidence: every coverage item is exercised and checked, or its hole is analyzed and explicitly waived with review and sign-off."
        },
        {
          "term": "Functional coverage",
          "definition": "Coverage modeled from the verification plan using covergroups, coverpoints, bins and crosses to measure whether planned features, values, combinations and sequences were observed."
        },
        {
          "term": "Code coverage",
          "definition": "Simulator-instrumented measurement of which RTL statements, branches, conditions, toggles and FSM states or transitions executed during simulation; it finds untested code but does not prove checking."
        },
        {
          "term": "Statement or line coverage",
          "definition": "The fraction of executable RTL statements executed at least once; it cannot distinguish branch outcomes or data values."
        },
        {
          "term": "Branch coverage",
          "definition": "Coverage of each arm of decisions such as if/else, case items and ternaries, showing whether alternate control paths executed."
        },
        {
          "term": "Condition or expression coverage",
          "definition": "Tool-dependent coverage of whether subexpressions of compound conditions were sensitized or individually responsible for the result."
        },
        {
          "term": "Toggle coverage",
          "definition": "Coverage of 0-to-1 and 1-to-0 transitions on every bit of signals; common holes include tied-off configuration straps and unused address or data bits."
        },
        {
          "term": "FSM coverage",
          "definition": "Coverage of state-machine states and state-to-state transitions, often inferred by tools from state registers; closure reviews recovery arcs and unreachable encodings."
        },
        {
          "term": "Covergroup",
          "definition": "SystemVerilog construct that samples variables or expressions at an event or explicit sample() call and collects coverage into coverpoints and crosses."
        },
        {
          "term": "Coverpoint",
          "definition": "A coverage item within a covergroup that partitions one sampled value or expression into named bins, including value, range, transition and wildcard bins."
        },
        {
          "term": "Cross coverage",
          "definition": "Coverage of combinations of two or more coverpoints; automatic cross bins can explode, so plan-relevant explicit bins and ignore bins are used instead."
        },
        {
          "term": "ignore_bins",
          "definition": "A SystemVerilog bin declaration that removes irrelevant or impossible values or cross combinations from coverage accounting, with a comment explaining why."
        },
        {
          "term": "illegal_bins",
          "definition": "A SystemVerilog bin declaration for values or combinations the protocol or design forbids; hitting one is intended to flag an error rather than represent planned coverage."
        },
        {
          "term": "Sampling event",
          "definition": "The point at which a covergroup measures its inputs, such as a monitor transaction completion, an explicit sample() call, a clocking block event or an assertion cover."
        },
        {
          "term": "option.per_instance",
          "definition": "Covergroup option that enables per-instance coverage collection and reporting so multiple instances can be closed and debugged separately."
        },
        {
          "term": "Coverage hole",
          "definition": "A bin, coverpoint, cross, branch, toggle or FSM arc that did not reach its required coverage; each hole must be classified and resolved or waived."
        },
        {
          "term": "Hole triage",
          "definition": "The systematic review of uncovered coverage items that assigns each a classification, evidence, action and owner."
        },
        {
          "term": "Stimulus gap",
          "definition": "A legal, reachable coverage hole that occurs because tests and constraints never generate the scenario; fixed by tests or distribution changes."
        },
        {
          "term": "Constraint gap",
          "definition": "A hole where random stimulus cannot reach the scenario because legality constraints exclude it, dependencies correlate fields, or distribution weights make it too rare."
        },
        {
          "term": "Coverage model bug",
          "definition": "A hole caused by incorrect sampling timing, wrong signals or fields, bad bin ranges or sampling driver intent instead of observed behavior."
        },
        {
          "term": "Checker or scoreboard gap",
          "definition": "A feature that was exercised or covered but has no active assertion or scoreboard check, so coverage is not verification evidence."
        },
        {
          "term": "Vacuity",
          "definition": "The condition in which an implication assertion passes because its antecedent never matched; detected with assertion attempt reports and cover properties."
        },
        {
          "term": "Cover property",
          "definition": "An SVA statement that records whether a temporal sequence occurred; used to prove that a scenario actually happened rather than merely not failing."
        },
        {
          "term": "Exclusion",
          "definition": "A tool-level removal of coverage items from the reported denominator; in a disciplined flow every exclusion maps to an approved waiver record."
        },
        {
          "term": "Waiver",
          "definition": "A documented, reviewed decision not to cover an item, with category, technical justification, evidence, owner, approver, scope and review trigger."
        },
        {
          "term": "Traceability matrix",
          "definition": "A table mapping verification-plan objectives to coverage items, checks, tests and final closure status."
        },
        {
          "term": "Coverage merge",
          "definition": "Combining per-test or per-seed coverage databases into a report; only passing tests from the same RTL and testbench baseline and reviewed exclusion set should contribute to closure."
        },
        {
          "term": "Closure review",
          "definition": "A regular meeting that reviews coverage data health, objective progress, open holes by owner and age, proposed waivers and coverage model changes."
        },
        {
          "term": "Sign-off package",
          "definition": "The self-contained closure record containing baseline scope, traceability, coverage reports, hole log, waiver register, regression manifest, known gaps and review records."
        },
        {
          "term": "Mutation coverage",
          "definition": "A checking-strength measure that injects faults into covered features and requires the regression to fail; it confirms checks detect bugs that stimulus reaches."
        }
      ],
      "quiz": [
        {
          "id": "coverage-closure-methodology-q1",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "A block reports 100% functional coverage and all tests pass. Which additional evidence best supports closure?",
          "options": [
            "A larger number of regression seeds with the same tests",
            "A traceability check showing each covered bin maps to a plan objective with an active scoreboard or assertion check",
            "A coverage report exported to PDF for the sign-off meeting",
            "Excluding any remaining code coverage holes from the report"
          ],
          "answer": 1,
          "explanation": "Coverage only proves the stimulus occurred. Closure requires that the covered items trace to plan objectives and that checks were active; seeds, reports and exclusions do not by themselves show correctness."
        },
        {
          "id": "coverage-closure-methodology-q2",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "A waveform shows wrap bursts occurred 200 times, but the monitor-based wrap burst bin has zero hits. What is the most likely classification?",
          "options": [
            "Unreachable code waiver",
            "Stimulus gap requiring more seeds",
            "Coverage model or monitor bug",
            "Constraint gap making wrap bursts rare"
          ],
          "answer": 2,
          "explanation": "The scenario happened on the bus, so stimulus is present. The zero count points to a decoding, sampling or bin-definition bug in the monitor or coverage model; compare the monitor item with the waveform to locate it."
        },
        {
          "id": "coverage-closure-methodology-q3",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "Why is option.per_instance important for a covergroup instantiated once per DMA channel?",
          "options": [
            "It increases the total number of bins automatically",
            "It makes the simulator sample on every clock edge",
            "It enables per-instance reporting so an untested channel cannot be hidden by merged type coverage",
            "It removes illegal bins from the report"
          ],
          "answer": 2,
          "explanation": "Per-instance collection and readable instance names show coverage for each channel separately. Without it, type-level merging can hide a channel that never ran traffic."
        },
        {
          "id": "coverage-closure-methodology-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "An implication assertion that reports thousands of successful evaluations has proved that its antecedent scenario was exercised.",
          "answer": "False",
          "explanation": "Implication assertions pass vacuously when the antecedent never matches. Attempt and success reports plus cover properties for the full property or antecedent are needed to show the scenario occurred."
        },
        {
          "id": "coverage-closure-methodology-q5",
          "type": "short",
          "difficulty": "beginner",
          "question": "Name the coverage classification for a hole where the covered feature was exercised and its bin hit, but no assertion or scoreboard checks its result.",
          "answer": "Checker gap",
          "explanation": "A checker or scoreboard gap means the stimulus reached the feature but no check validates the outcome, so the covered bin is activity data rather than verification evidence."
        }
      ],
      "labs": [
        {
          "id": "coverage-closure-methodology-lab1",
          "title": "Build a coverage model, run a regression and close holes for a bus block",
          "prompt": "Choose a small bus-facing block (for example a FIFO-backed memory-mapped register block, a bus bridge or an AXI-Lite to FIFO adapter) with a specification you can read. Write a mini verification plan of at least eight objectives covering transfer sizes, burst or access types, error responses, boundary conditions, back-pressure and configuration modes. Build a UVM environment with a monitor that publishes observed transactions, a scoreboard that checks data and responses, and protocol assertions. Implement transaction-level functional coverage sampled only from monitor items, with named bins at specification boundaries, at least two crosses that include explicit ignore_bins for protocol-impossible pairs, and at least two SVA cover properties for temporal objectives. Include option.per_instance and readable instance names. Run a regression of at least three tests and several seeds per test with checkers enabled, merge only passing runs, and produce a coverage report. List every uncovered item in a triage table with classification, evidence, action and owner. Close at least three holes: fix one coverage model or monitor bug, fix one constraint gap or add a directed test for a boundary, and resolve one unreachable or configuration hole with a reviewed waiver record or RTL cleanup recommendation. Re-run and show the updated report, including effective coverage with excluded items visible.",
          "starter": "// Verification plan table: objective ID, requirement, coverage item, check, test\n// UVM env: bus agent/monitor, scoreboard, SVA checker\n// Covergroup sampled from monitor items with named bins and crosses\n// Regression manifest: test, seed, RTL rev, pass/fail, coverage DB\n// Hole triage table and waiver record template",
          "expectedOutcome": "A compiling, passing regression with a merged coverage report produced from checked passing tests. The functional coverage model has plan-relevant bins and crosses, uses ignore_bins only for documented impossible combinations, and samples from observed transactions. The triage table classifies every hole. At least one model or monitor bug was found and fixed (or, if none exists in your block, an injected modeling defect was diagnosed), one constraint or directed-test gap was closed with verification that the bin increased and the scoreboard checked the result, and one waiver or dead-code decision includes category, evidence, approver, scope and review trigger. The final package shows per-instance and type coverage, effective coverage, and the exclusion register.",
          "solutionOutline": "Write the plan objectives first and map each to a coverage item and a check before coding. Implement the monitor to reconstruct transactions from pins and publish them on an analysis port; connect a subscriber that owns the covergroup and samples with sample(item) at transaction completion. Define named bins for protocol boundaries (sizes, responses, regions), crosses with explicit ignore_bins and comments for forbidden pairs, and SVA cover properties alongside assertions. Run the regression and save per-run coverage with manifest metadata (test, seed, RTL revision, check enablement). Merge only passing runs from the same baseline. Build a triage table and investigate each hole with waveform or log evidence before writing stimulus: separate model or monitor bugs from stimulus gaps and unreachable items. For the stimulus gap, inspect constraints and distributions, add a knob or directed test, and record the run that verified the new hit. For the model bug, fix decoding or sampling and confirm with a known waveform. For the unreachable or configuration item, collect integration or formal evidence and either clean up RTL or write the waiver record. Re-run the regression, regenerate the report with excluded items visible, and update the traceability matrix.",
          "rubric": [
            {
              "criterion": "Plan-to-coverage traceability exists for all objectives and every coverage item has an associated check",
              "weight": 15
            },
            {
              "criterion": "Functional coverage is sampled from observed monitor items with meaningful named bins, closable crosses and documented ignore_bins",
              "weight": 20
            },
            {
              "criterion": "Assertions and cover properties cover required temporal objectives and are shown to be active and non-vacuous",
              "weight": 15
            },
            {
              "criterion": "Hole triage table classifies every uncovered item with evidence and action; at least three distinct hole types are resolved correctly",
              "weight": 25
            },
            {
              "criterion": "Regression manifest, merge hygiene, waiver records and final closure report with effective coverage are complete and reproducible",
              "weight": 15
            },
            {
              "criterion": "Waiver or dead-code decision for an unreachable/configuration item includes category, technical evidence, owner, approver, scope and review trigger",
              "weight": 10
            }
          ],
          "tool": "Any SystemVerilog/UVM-capable simulator with coverage reporting and merge support"
        },
        {
          "id": "coverage-closure-methodology-lab2",
          "title": "Audit a coverage package and run a closure review",
          "prompt": "Prepare or use a coverage package from a realistic block (the package may be from Lab 1, a public testbench or a constructed case). The package should include a merged functional and code coverage report, an exclusion file, a regression manifest, a scoreboard and assertion summary, a verification plan excerpt and a proposed closure claim. Construct the package so it contains at least six realistic issues across the categories in this lesson, for example: late batch exclusions without records, an exclusion pattern covering a whole coverpoint or wildcard hierarchy, type coverage hiding an untested instance, a merged failed test, coverage from a stale RTL revision, vacuous assertion success, missing checker for a covered feature, sampling driver intent, auto-cross explosion, or a code coverage hole due to a reachable error branch. Create a review worksheet that identifies each issue with evidence, classifies it and recommends a decision (accept, withdraw exclusion, add test, fix model, re-merge, escalate). Write the corrected closure package summary: traceability status, hole and waiver register, review decisions, residual risks and a go/no-go recommendation. Also compute a probability and test-count estimate for one remaining open bin using an assumed per-transaction hit rate, and recommend whether to fix stimulus or run more seeds.",
          "starter": "// Coverage package files: merged report, exclusion file, manifest, assertion summary\n// Verification plan excerpt and closure claim\n// Review worksheet template: issue ID, evidence, category, decision, owner, due date\n// Waiver record template: ID, item, category, justification, evidence, owner, approver, scope, review trigger\n// Probability estimate worksheet: p, transactions per test, tests, confidence target",
          "expectedOutcome": "A review worksheet that catches all embedded issues with concrete evidence from the package, classifies them correctly and distinguishes issues that require new tests or model fixes from those needing waivers or scope escalation. A corrected go/no-go recommendation that refuses sign-off until blocking issues (unreviewed exclusions, hidden untested instance, merged failure or stale RTL) are fixed, with a clear list of residual risks and owners. The probability estimate correctly computes the chance of hitting the bin with the current regression and the transactions or stimulus change needed for 95% confidence, with a justified recommendation.",
          "solutionOutline": "Inspect the manifest first: test and seed list, RTL and testbench revisions, tool versions, check enablement, exclusion file version. Reconcile the merged test count against the manifest and identify missing or failed runs. List every exclusion and map it to a waiver record; flag patterns, whole-coverpoint or module exclusions, missing evidence or expired approvals. Check per-instance coverage for every instance and compare with the type-level number; confirm assertions were enabled and cover properties hit for required temporal rules. Map plan objectives to coverage items and checks; look for covered features with no checker or objectives without coverage. Compare sampled values and report holes with scenario evidence to find sampling or decode bugs. Write each finding in the worksheet with the evidence, category and required decision. For the open bin, compute the current nightly hit probability as 1 minus (1 minus p) raised to the number of qualifying transactions, compare with the 95% target of about 3 divided by p transactions, and recommend a constraint or directed-test fix if the required run count is impractical. Finish with a go/no-go: block sign-off on integrity issues, list the required fixes with owners, and record residual risks only with named approvers.",
          "rubric": [
            {
              "criterion": "All embedded package issues are identified with concrete evidence and correct classification",
              "weight": 25
            },
            {
              "criterion": "Review decisions correctly separate test/model fixes from legitimate waivers and scope escalations",
              "weight": 20
            },
            {
              "criterion": "Per-instance versus type coverage, merge hygiene and checker enablement are audited correctly",
              "weight": 15
            },
            {
              "criterion": "Probability calculation and stimulus or seed recommendation are numerically correct and justified",
              "weight": 15
            },
            {
              "criterion": "Corrected closure summary includes traceability, waiver register, residual risks, owners and a clear go/no-go recommendation",
              "weight": 25
            }
          ],
          "tool": "Any spreadsheet, markdown or scripting environment plus a simulator coverage report if available"
        }
      ],
      "examples": [
        {
          "id": "coverage-closure-methodology-ex1",
          "title": "Monitor-sampled bus transaction covergroup with constrained cross",
          "language": "systemverilog",
          "compileWith": [
            "Questa",
            "Xcelium",
            "VCS"
          ],
          "runWith": "Build a UVM environment with a monitor that publishes bus_item transactions, instantiate a subscriber owning cg_bus, connect it to the monitor analysis port and run a regression with several transfer sizes, bursts and responses.",
          "expectedOutput": "The coverage report shows per-instance coverage for cg_bus with named bins for size, burst, response and address region, cross bins for the legal size/burst combinations and response combinations, and documented ignore bins for forbidden SINGLE wide transfers. Sampling occurs on transaction completion with the monitor's observed response.",
          "notes": "The bus_item type and enums are simplified for teaching. In a real environment, keep response status sampling tied to the monitor item after completion, set option.per_instance and readable instance names, and review every ignore bin against the protocol specification."
        },
        {
          "id": "coverage-closure-methodology-ex2",
          "title": "Hole triage worksheet and waiver record template",
          "language": "text",
          "runWith": "Fill one row per uncovered coverage item from a merged report, attach evidence and assign an owner during a closure review.",
          "expectedOutput": "A complete triage table where every hole has a classification, evidence pointer and action, and a waiver register where each approved exclusion has an ID, technical justification, evidence, owner, approver, scope and review trigger.",
          "notes": "The worksheet is tool-neutral. Keep it in version control next to the verification plan and the coverage configuration so the closure package can be audited without access to a live coverage database."
        }
      ],
      "references": [
        {
          "title": "IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2017,
          "clause": "Covergroups, coverpoints, crosses, bin selection, assertions and cover properties",
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8299595"
        },
        {
          "title": "IEEE Standard for Universal Verification Methodology Language Reference Manual",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2020,
          "kind": "standard"
        },
        {
          "title": "UVM Standard and User Guide Resources",
          "authors": [
            "Accellera Systems Initiative"
          ],
          "publisher": "Accellera Systems Initiative",
          "kind": "standard",
          "url": "https://www.accellera.org/downloads/standards/uvm",
          "accessed": "2027-01-01"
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
        },
        {
          "title": "Functional Verification Coverage Measurement and Analysis",
          "authors": [
            "Andrew Piziali"
          ],
          "publisher": "Springer",
          "year": 2004,
          "kind": "book"
        },
        {
          "title": "Writing Testbenches: Functional Verification of HDL Models",
          "authors": [
            "Janick Bergeron"
          ],
          "publisher": "Kluwer Academic Publishers",
          "year": 2003,
          "edition": "2nd",
          "kind": "book"
        }
      ],
      "sources": [
        {
          "url": "https://ieeexplore.ieee.org/document/8299595",
          "licence": "IEEE 1800-2017 SystemVerilog standard (paraphrased; cited, not reproduced)",
          "accessed": "2027-01-01",
          "usage": "paraphrase"
        },
        {
          "url": "https://www.accellera.org/downloads/standards/uvm",
          "licence": "Accellera UVM standard resources page (linked, not quoted)",
          "accessed": "2027-01-01",
          "usage": "link"
        }
      ],
      "version": "1.0",
      "reviewStatus": "in-review",
      "lastReviewed": "2027-01-01",
      "reviewers": [
        "SiliconVerse DV Curriculum"
      ],
      "tags": [
        "coverage-closure",
        "functional-coverage",
        "code-coverage",
        "covergroup",
        "assertion-coverage",
        "waivers",
        "exclusions",
        "coverage-merge",
        "verification-methodology",
        "signoff",
        "advanced"
      ]
    }
  },
];
