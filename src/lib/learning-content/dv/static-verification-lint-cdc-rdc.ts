import type { LearningTopic } from '../types';

export const dvStaticVerificationTopics: LearningTopic[] = [
  {
    slug: 'static-verification-lint-cdc-rdc',
    name: 'Static Verification: Lint, CDC and RDC',
    difficulty: 'advanced',
    estimatedMinutes: 90,
    summary: 'Static verification methodology covering lint, CDC and RDC: clock/reset modeling, metastability and synchronizer structures, multi-bit crossing schemes, reset synchronization and sequencing, X-propagation and initialization hazards, triage and waivers, DFT and low-power interactions, plus sign-off evidence and metrics.',
    keyConcepts: [
      'Lint, CDC, RDC, X-propagation and structural static checks: what each proves and misses',
      'Shift-left flow from block RTL through integration and post-synthesis/post-DFT netlists',
      'SDC clock relationships, generated clocks, false paths and constraint model quality',
      'Lint rule families and fixes: widths, signedness, latches, case, blocking assignments, loops, multiple drivers and X',
      'Metastability, MTBF and two-flop synchronizer structure, placement and constraints',
      'Single-bit pulse and toggle synchronizers and their rate/acknowledgement limits',
      'Multi-bit crossings: Gray code, request/acknowledge handshakes, held data and asynchronous FIFOs',
      'CDC analysis: crossing inventory, reconvergence, logic before/between synchronizers and black boxes',
      'Reset-domain crossings, reset synchronizers with synchronous deassertion, reset sequencing and reset tree checks',
      'X optimism in RTL simulation, X pessimism at gate level, initialization and $isunknown assertions',
      'DFT, scan, clock/reset architecture and low-power isolation/retention interactions',
      'Triage buckets, waiver registers, sign-off packages, closure metrics and anti-gaming practices',
    ],
    body: `## Overview

Static verification is the family of checks that analyze a design without running stimulus through it. Lint examines the RTL source and elaborated structure for coding defects, synthesis hazards and suspicious constructs. Clock-domain crossing (CDC) analysis identifies every signal that passes from one clock domain to another and verifies that the crossing is synchronised safely. Reset-domain crossing (RDC) analysis does the same for signals and state that cross between independently reset domains. X-propagation and initialization analysis examine uninitialized state, unknown values and the places where four-state simulation is more optimistic or more pessimistic than real hardware. Structural checks for clock and reset trees, undriven nets, multiple drivers and port mismatches belong to the same family.

These checks matter because the bugs they find are largely invisible to ordinary RTL simulation. A bitwise synchroniser on a multi-bit binary bus can simulate perfectly for a billion cycles because RTL simulation does not model metastability or clock-to-clock skew on individual synchroniser bits. A reset deasserted asynchronously may pass RTL tests that assert reset between transactions and fail only when reset releases too close to a clock edge on the test chip. A latch inferred by an incomplete combinational block may happen to be transparent during simulation and create a timing failure in synthesis. A combinational loop may oscillate in one simulator version and settle to a value in another. A signal driven from two blocks may resolve to the intended value in simulation and conflict in the mapped netlist.

Static verification finds these problems by reasoning over the structure of the design and its constraints rather than over the particular values a test happens to produce. It is complementary to dynamic verification: simulation and formal property checks establish that behavior matches the specification, while lint, CDC and RDC establish that the implementation is structurally safe, synthesizable and free of avoidable domain-crossing hazards. A design that passes every functional test can still fail CDC sign-off, and a design that passes every lint rule can still be functionally wrong.

A typical wake-up call comes from a subsystem with a fast processor clock and a slow peripheral clock. RTL simulation connects the two domains with a simple two-flop synchroniser on a 32-bit status bus. Tests read plausible values, functional coverage closes, and the block is declared verified. On the first silicon, the peripheral occasionally reads a status word that never existed: half the bits come from the old count and half from the new count. The two-flop synchroniser did its job on each bit, but it could not keep the bits coherent with one another. The static CDC report had flagged the bus as a multi-bit crossing without a coherency scheme; the warning was waived as "already synchronised" because each bit had two flops.

> **Quick check:** A design passes all functional tests and has zero failed assertions. Can CDC and RDC sign-off be skipped? **Answer:** No. Functional simulation does not model metastability at clock crossings and normally uses a single timing view for resets, so it cannot establish that synchronisers exist, are correctly constructed, or keep multi-bit data coherent. CDC and RDC are structural safety checks that must be run in addition to functional verification.

## What you'll learn

By the end of this lesson you will be able to:

- Explain what lint, CDC, RDC, X-propagation and structural static checks each prove, what they cannot prove, and how they complement simulation and formal verification.
- Build a shift-left static verification flow that runs on RTL blocks, at SoC integration and on gate-level netlists, with the right constraints, parameters and severity policy at each stage.
- Recognize and fix common lint defects: width mismatches, signedness errors, inferred latches, incomplete and overlapping case statements, blocking assignments in sequential logic, combinational loops, multiple drivers, X assignments and clock or reset misuse.
- Explain metastability and how two-flop synchronisers improve MTBF, why synchroniser structure and placement matter, and why combinational logic before or between synchroniser stages creates hazards.
- Choose the right crossing scheme for single-bit levels, pulses, multi-bit counters, data buses and FIFOs: two-flop synchronisers, toggle or pulse synchronisers, Gray-coded pointers, request/acknowledge handshakes and asynchronous FIFOs.
- Identify and resolve reset-domain crossing hazards: asynchronous reset deassertion, reset sequencing, reset glitches, and data crossing between independently reset domains.
- Triage CDC, RDC and lint reports into real bugs, constraint errors, configuration-dependent items, tool limitations and legitimate waivers, and run a waiver process that does not hide risk.
- Find and discuss X-propagation and initialization hazards, including X optimism in RTL simulation, X pessimism in gate-level simulation, \`casex\` masks and uninitialized state.
- Define static verification sign-off criteria, metrics and audit checks, and explain how to avoid both false confidence from suppressed warnings and false alarm fatigue from unreviewed reports.

## Getting the most out of this lesson

Read the lesson with a concrete multi-clock block in mind: an asynchronous FIFO bridge, a peripheral with a slow register clock, a DMA engine clocked faster than the bus, or a power controller with a software-visible reset register. For each static check, ask three questions: *What structural property is being checked?*, *What input does the tool need to evaluate it correctly?*, and *What evidence would convince a reviewer that a reported item is either fixed or safely waived?*

The RTL examples are written in synthesizable SystemVerilog and compile in any IEEE 1800-compliant tool. CDC and RDC examples use standard RTL constructs rather than a specific tool's pragmas or attribute names, because vendor attributes differ and are easy to get wrong. Where a flow would normally use clock constraints, the lesson explains the concepts and gives small SDC-style illustrations; always confirm exact option names, attributes and waiver formats against the documentation of the tool your project uses.

Work through the exercises before reading the solutions. Exercises 2 and 3 give buggy RTL and ask you to find the lint and CDC defects; that diagnostic skill is more valuable than memorizing rule names. Exercise 5 asks you to assemble a sign-off decision from metrics and waiver data, which is where many real static verification programs succeed or fail.

## Static verification: what it is and where it fits

### Dynamic versus static analysis

Dynamic verification runs stimulus through a model and observes responses. Static verification analyzes the source, the elaborated hierarchy or the mapped netlist without needing a test vector. The two approaches have different failure modes, which is exactly why both are needed.

| Aspect | Dynamic verification | Static verification |
|---|---|---|
| Input | RTL or netlist, testbench, stimulus, checks | RTL or netlist, file lists, parameters, clock and reset constraints, rule configuration |
| Coverage of the design | Only the states, branches and values that stimulus reaches | Structural rules apply to every instance and every elaborated branch, whether or not it is exercised |
| Types of bugs found | Functional specification bugs, protocol errors, data corruption, state-machine errors | Coding hazards, synthesis mismatches, unsafe clock/reset crossings, undriven or multiply driven logic, X hazards |
| What it cannot establish | Structural properties the tests do not trigger, metastability, reset recovery timing | Whether the intended algorithm is correct, whether timing is met, whether protocol assumptions match the design intent |
| Typical runtime | Seconds per test, hours for a regression | Seconds to minutes per block; minutes to hours at full SoC and netlist |
| When it is useful | Throughout bring-up and regression | From the first RTL commit, at integration, and before tape-out |
| Human effort | Writing tests, models, checkers and coverage | Constraining clocks, reviewing rules and triaging reports |

A useful mental model is a triangle: lint checks the code is written in a hardware-safe way, CDC and RDC check the design is structurally safe across asynchronous boundaries, and functional verification (simulation, formal, emulation) checks the behavior is right. Removing a side of the triangle leaves a category of escapes uncovered.

### What each static check contributes

Different tools group the checks differently, but the underlying analyses are recognizable.

| Analysis | Question it answers | Example issues | Typical scope |
|---|---|---|---|
| Lint | Is the RTL written in a style that synthesizes and simulates predictably? | Width truncation, signed/unsigned mismatch, inferred latch, incomplete case, blocking assignment in sequential block, unused or undriven signal, combinational loop | RTL modules and testbench code; also netlist lint |
| CDC | Does every signal crossing between asynchronous clocks pass through a safe synchronizing structure? | Unsynchronised single-bit crossing, multi-bit bus crossing with bitwise synchronizers, combinational logic on a crossing, reconvergence of synchronized copies | Elaborated RTL and gate-level netlist with clock definitions |
| RDC | Does every signal crossing between reset domains avoid metastability, glitches or unsafe sequencing? | Asynchronous reset deassertion, reset of one side of a handshake only, reset signal generated in another domain, data crossing while a domain is being reset | Elaborated RTL and netlist with reset definitions |
| Structural / connectivity | Is the design fully and consistently connected? | Multiple drivers, floating nets, port width mismatch, unresolved references, black boxes, case item mismatch after parameterization | Elaborated RTL and netlist |
| Clock and reset integrity | Are clocks and resets generated, gated and distributed with valid structures? | Glitches from combinational clock logic, clock used as data, generated clock without definition, reset tree with glitchy combinational terms | Elaborated RTL, SDC and netlist |
| X-propagation and initialization | Do unknown values at startup or from uninitialized state propagate to observable outputs, and do conditional constructs hide them? | Uninitialized registers or memories read before write, \`casex\` or \`casez\` masking X, RTL X optimism, missing reset on control state | RTL simulation with X-propagation modes, lint rules, formal X-analysis, gate-level simulation |

Many production flows run all of these under one "static verification" or "RTL sign-off" program, even if several tools are involved. The important thing is not the tool boundary but coverage of the categories.

> **Quick check:** A module has a signal assigned in two separate \`always_ff\` blocks in different source files. Which analysis finds this most directly, and why might simulation still pass? **Answer:** Elaboration or structural lint (multiple-driver check) finds it immediately because both procedural drivers appear in the elaborated design. Simulation may pass because both blocks happen to write the same value or one block's value wins at reset; the conflict appears only when a test causes them to disagree or synthesis resolves multiple drivers differently.

### Static verification is structural, not a proof of function

Lint and CDC tools reason about structure and rules, not about whether the design implements the specification. A perfectly synchronized CDC crossing can still carry the wrong data. A lint-clean FIFO can still overflow. CDC analysis says the bridge is safe with respect to clock-domain crossings; it does not prove that the address and data crossing during a burst belong to the same transaction unless the crossing protocol enforces that property.

This matters in two directions:

1. **Do not treat lint or CDC sign-off as functional verification.** Closure of functional coverage, assertions, scoreboards and verification-plan objectives is still required.
2. **Do not expect functional tests to compensate for static defects.** A CDC violation may never fail in RTL simulation, and a lint hazard may be dormant until a specific parameter configuration is synthesized. Only the static analysis can give systematic confidence across all instances and configurations.

Formal verification and static analysis overlap at the edges. Formal property proofs establish behavioral properties for all input sequences within assumptions; formal CDC and X-propagation engines apply structural and symbolic reasoning to clock/reset domains or unknown-state behavior. RTL lint is mostly rule-based static analysis. In this lesson, "static verification" means the non-simulation family with emphasis on lint, CDC and RDC; formal property verification is covered in its own lesson.

> **Quick check:** A CDC report marks a crossing as properly synchronized with a two-flop synchronizer, yet the block fails a data-integrity test when the source domain changes the bus while the destination is reading it. What kind of bug is this? **Answer:** A functional or protocol/coherency bug. The synchronizer is structurally present, but a multi-bit bus needs a coherency scheme (Gray coding, handshake, snapshot or FIFO) so the destination reads a value that actually existed. CDC sign-off does not prove the transfer protocol is correct, and the RTL should have been designed and verified to hold the bus stable or use an appropriate crossing structure.

## Clocks, resets and domain crossings as structural facts

### Clock domains and clock relationships

A clock domain is a set of sequential elements clocked by the same clock or by clocks that are synchronous and balanced by the design's clock architecture. Two clocks may be synchronous because they come from the same source with a defined phase relationship and are constrained together, even if one is divided from the other. They are asynchronous when no fixed phase or frequency relationship is guaranteed: separate oscillators, spread-spectrum clocks, clocks from different PLLs whose phases can drift, or clocks that can be stopped or started independently.

Clock relationships are design intent, and static tools cannot always infer them from RTL. In a typical flow, clock definitions and relationships are given in Synopsys Design Constraints (SDC) or the tool's equivalent constraint format. Conceptually:

| Constraint idea | What it expresses | What it does not do |
|---|---|---|
| Clock definition | Frequency and source point of each clock; generated clocks for dividers, PLL outputs and multiplexed clocks | Prove that the clock tree is physically balanced or glitch-free |
| Generated clock definition | Relationship between a derived clock and its master, including divide and multiply factors | Automatically check CDC on the generated clock; the domain relationship still needs analysis |
| Asynchronous clock group | Tells timing and CDC tools that two clocks have no timing relationship and must not be timed as synchronous paths | Fix a crossing; it tells the tool not to apply a normal setup/hold check, which makes CDC checking more important |
| Synchronous clock group | Declares clocks as related and timed together | Guarantee that skew is small enough in silicon; STA and physical implementation still matter |
| Clock mux or clock gate definition | Identifies logic that produces or gates clocks and which path is active in each mode | Ensure glitch-free switching; the clock control structure itself needs checking |

A small SDC illustration for two unrelated clocks looks like this:

~~~tcl
create_clock -name clk_cpu -period 2.0 [get_ports clk_cpu]
create_clock -name clk_per -period 20.0 [get_ports clk_per]
set_clock_groups -asynchronous -group {clk_cpu} -group {clk_per}
~~~

This tells the timing engine not to expect a synchronous relationship between the two clocks. It does not tell the design that \`clk_cpu\` and \`clk_per\` are asynchronous in a way that magically makes crossings safe; it is the CDC tool's job to examine every path between the groups and verify the synchronizer structure. A common mistake is to add an asynchronous clock group or a false path and assume the crossing has been handled. Those constraints remove timing checks from synchronous timing analysis, but they do not add synchronizers, prevent metastability or keep multi-bit data coherent. If anything, they must be paired with CDC analysis so the untimed paths are proven safe.

Clock generation also matters. Divided clocks, clock multiplexers, clock gates and clocks produced by registers or combinational logic must be defined consistently. A clock that is gated off or switched in one mode may create a crossing that exists structurally but is inactive in a particular configuration; the CDC report should be reviewed with the mode in mind, and the constraints should describe all supported modes.

> **Quick check:** A crossing between two clocks is reported by timing analysis as unconstrained, so an engineer adds \`set_false_path\` between the domains. Does that make the crossing safe? **Answer:** No. A false path removes normal setup and hold timing checks on the path; it does not add a synchronizer or make multi-bit data coherent. The path still needs a verified CDC structure, and for synchronized data paths the implementation may need a \`datapath_only\` maximum-delay style constraint rather than a blanket false path so that routing skew is bounded.

### Reset domains and reset behavior

A reset domain is the set of sequential elements that can be reset by a particular reset source or combination of reset sources. Reset domains can differ even when all flops share the same clock: one block may be reset by a software register, another by a global power-on reset, and another by a watchdog. A reset-domain crossing exists when a signal launched by logic in one reset domain is captured by logic in another reset domain, where the two reset sources can assert or release independently.

Reset is also a clock-domain issue. The standard safe structure for an asynchronous-assert reset is to assert it asynchronously so the design enters a known state even without a running clock, and to deassert it synchronously to the receiving clock so that flops come out of reset on a clean clock edge without violating recovery or removal timing. A reset synchronizer does this by feeding an asynchronous reset into two or more flops whose outputs are released in stages. Without synchronous release, different flops can leave reset on different clock cycles or enter metastability, and logic that depends on reset state can see inconsistent values for a cycle.

There are several reset styles, each with different static verification needs:

- **Asynchronous reset with asynchronous deassertion:** simplest to describe and the most common RDC hazard. The deassertion can land near a clock edge of any flop in the domain.
- **Asynchronous assertion with synchronous deassertion:** usually implemented with a reset synchronizer per clock domain. The assertion is immediate and the release is clean, provided the synchronizer itself is placed and constrained properly and the reset tree is glitch-free.
- **Synchronous reset:** keeps reset in the data path if the clock is stopped and reset cannot assert without a clock; interactions with clock gating and low-power states need review.
- **Combined or generated reset:** reset from a register, watchdog, debug logic or power controller can glitch if produced by combinational logic, and its own domain must be understood.

> **Quick check:** Why is reset deassertion more dangerous than reset assertion for an asynchronous reset? **Answer:** Assertion forces flops to known values regardless of the clock and is normally intended to be asynchronous. Deassertion is a change from the active reset level back to the inactive level, and if it occurs near a clock edge each flop in the domain can interpret the release on a different cycle or become metastable because recovery and removal timing are violated. Synchronous deassertion ensures all flops in that domain leave reset cleanly on a clock edge.

### Why RTL simulation does not validate a crossing

RTL simulation operates on four-state logic and event scheduling, not analog voltages or setup/hold windows. A two-flop synchronizer in RTL behaves like an ordinary two-cycle delay line with no possibility of metastability. A bitwise synchronizer on a binary bus transfers each bit after two destination clocks, and because all bits are delayed by the same number of simulation cycles, the destination reads a coherent value in simulation even though the individual bits might resolve on different cycles in silicon. Clock-domain relationships are abstracted away: unless the testbench deliberately models phase drift or random metastability injection, the simulation sees both clocks in one event queue with no setup or hold violations.

Simulation can still find some crossing bugs. If a pulse is shorter than the destination clock period and is sampled directly, a simulation with realistic phase offsets may miss it. If a handshake drops a request or reads data too early, a scoreboard may catch it. If a test switches clock ratios or stops a clock, functional bugs may surface. But simulation cannot prove that a synchronizer is present, correctly placed, or structurally sufficient, because those are properties of the circuit and the clock constraints, not of the simulated event sequence.

| Property | RTL simulation | CDC/RDC static analysis |
|---|---|---|
| Metastability and resolution time | Not modeled | Checked structurally through recognized synchronizers and constraints |
| Presence and depth of synchronizer | Seen only as flops; normal simulation does not care | Checked against crossing and clock relationship rules |
| Multi-bit coherency | Invisible because all bits share the same simulation clock and event ordering | Flagged as an asynchronous multi-bit crossing requiring a coherency scheme or constraints |
| Reset deassertion timing | Depends on testbench reset style; often released away from active edges | Flagged when reset is not synchronously released to each destination clock |
| Combinational glitches before or between synchronizers | Mostly invisible or simulation-order dependent | Checked as reconvergence, logic on crossing or logic between synchronizer stages |
| Functional protocol correctness | Checked by scoreboards and assertions | Not proven; must be verified dynamically or formally |

> **Quick check:** A 12-bit binary counter in domain A is synchronized to domain B with two flops per bit. RTL simulation always shows clean transitions from one count to the next. Why might the CDC tool still reject this crossing? **Answer:** Because the individual bits can resolve on different destination cycles in hardware, producing a value that mixes old and new bits and never existed in domain A. Simulation has no per-bit metastability or skew, so it cannot show the hazard. The crossing needs Gray coding, an asynchronous FIFO, a handshake with a held snapshot, or another coherency mechanism.

## Shift-left and flow placement

Static verification gives the most value when it runs continuously from the first RTL commit, not as a gate-level panic two weeks before tape-out. The checks and their inputs change as the design moves through the flow.

| Stage | Primary static checks | Inputs needed | What usually goes wrong |
|---|---|---|---|
| Block RTL development | Lint with a project rule set; local CDC and RDC checks when the block has multiple clocks or resets | RTL file list, parameter settings, block-level clock and reset definitions, waiver file | Rules not configured, generated code not separated, warnings waived without review, clocks treated as data because definitions are missing |
| Subsystem integration | Lint on integration wrappers; CDC and RDC across blocks; clock and reset generation checks | All clock and reset sources, generated clocks, clock muxing, resets from controllers and registers, mode configuration | Clocks and resets created at top level are unknown to block reports; crossing through memory or black-box interfaces missed |
| Top-level SoC | Full-chip CDC and RDC; structural and connectivity checks; lint on top-level glue and reset/clock controllers | Complete SDC, reset architecture, power and test modes, IP integration settings, black-box models and abstract clocks | Black boxes hide crossings; test and DFT modes not modeled; constraints stale after clock changes |
| Gate-level netlist | Netlist lint, CDC/RDC on mapped netlist, clock/reset tree structural checks, DFT and scan interactions | Synthesized netlist with library cells, inserted clock gates and synchronizers, updated SDC, DFT mode definitions | Synchronizers replaced or merged by synthesis; clock gating changes crossing behavior; scan mode creates new clock/reset domains |
| Sign-off package | Audited lint, CDC, RDC and structural reports; waiver register; coverage of all configurations | Frozen RTL, SDC, parameters, waiver baseline and tool versions | Reports generated from stale constraints; waivers expired or unreviewed; only one configuration checked |

### Treating constraints as part of the checked design

CDC and RDC tools need to know which clocks exist, how they relate, where generated clocks come from, and which resets belong to which domain. If the constraints are incomplete or wrong, the report is not trustworthy. A tool might treat two asynchronous clocks as synchronous and miss crossings between them, or treat a generated clock as independent and flag thousands of false crossings. Similarly, if the reset architecture is not modeled, the RDC tool cannot distinguish a reset that is synchronized and sequenced from one that asserts asynchronously without coordination.

Practical rules for constraints:

- Generate constraints from one version-controlled source shared by synthesis, STA and static verification, with mode-specific layers for scan, test, power and bypass modes.
- Re-run static verification when clock or reset architecture changes. A new clock mux, a new divided clock or a new reset source can invalidate an old waiver or expose crossings that were not previously timed.
- Review clocks that the tool auto-creates from RTL or constraints. Auto-detected clocks are a convenience, not proof that the hardware clock architecture is correct.
- Keep black boxes and memory models honest. An interface crossing through a black box may be invisible unless abstracted properly; a memory read path crossing domains is still a crossing even if the memory itself is a macro.

> **Quick check:** A block-level CDC report is clean, yet top-level integration finds 600 new crossings. What is the most likely cause? **Answer:** The block report used only block-level clocks, or the block's clocks and resets were derived or selected at the subsystem/top level. Integration adds clock muxes, generated clocks, reset controllers, asynchronous interfaces and IP configurations. CDC sign-off must be repeated at the level where the real clock and reset architecture is visible.

### Limits and economics

Static verification is cheap per run and expensive if the team ignores it or drowns in unreviewed warnings. The economics favor shift-left: a lint bug found while the block is being written costs minutes; the same bug found in gate-level bring-up can cost days of debug and a netlist rebuild. CDC bugs that escape to silicon can be catastrophic because they are intermittent and hard to reproduce, and a fix may require a new clock/reset architecture.

The main limitations are:

- **Intent is unknown to the tool.** A tool can say "this crossing is unsynchronized" but not "this crossing was intended to be excluded because the destination is held in reset." Only an engineer with the specification can classify it.
- **Rules are approximate.** Commercial rule sets trade false positives for coverage. A rule that flags every counter crossing may also flag benign Gray-coded counters unless the tool recognizes the structure or the waiver explains it.
- **Structure is not function.** Passing CDC does not prove the synchronous design is bug-free, and lint-clean does not prove synthesis will meet timing or that the RTL matches the architecture.
- **Tool recognition can fail.** Synchronizers built from unusual cells, multi-stage structures, combinational gates or vendor libraries may not be recognized, creating false alarms or worse, false confidence if a tool misclassifies logic. Review synchronizer recognition reports.
- **Waiver debt hides risk.** A large, unaudited waiver log turns a static report green without fixing or understanding the issues. Treat waivers like code that must be reviewed and expire.

> **Quick check:** A team says "we ran lint on the block and got 4,000 warnings, so we turned off the noisy rules." What is the risk and the better approach? **Answer:** Turning off noisy rules can disable real bug detectors across the entire project, and the remaining clean report gives false confidence. Better to triage warnings by category and severity, fix real issues, scope exemptions to specific generated or third-party files or configurations, and waive individual false positives with justification and expiry while keeping the rules enabled for new code.

## Lint: finding hardware hazards before synthesis

### What lint is and is not

Lint analyzes source code, elaboration results and sometimes synthesized structure for constructs that are legal to a compiler but dangerous in hardware. It is the first line of static verification because it runs in seconds, needs no testbench and catches defects at the point they are introduced. A lint-clean file is not necessarily correct: lint cannot know whether a counter should saturate or wrap, whether a request should be acknowledged in one cycle or four, or whether the state encoding matches the architecture specification. It can, however, tell you that a combinational block has a path that retains its old value, that a comparison mixes signed and unsigned operands, that a bus is truncated without intent, or that a register is assigned from two processes.

Lint rule sets vary across tools and projects. Some rules are universal hardware hygiene (latches, multiple drivers, combinational loops), some are language semantics (\`casex\`, signedness, width), and some are style or methodology choices (naming, reset style, maximum line length, allowed constructs). The methodology point is to distinguish three kinds of rules:

- **Correctness or synthesis-safety rules**: violating them risks a simulation-synthesis mismatch, a hardware bug or an unbuildable design. These should normally be errors.
- **Structural or architectural rules**: violations may be legal in special cases, such as a deliberate asynchronous reset synchronizer or a hand-instantiated clock gate, and need review rather than blanket suppression.
- **Style and maintainability rules**: useful for consistency, but should not drown out the first two categories. Teams often keep a small, enforceable style set and avoid noisy preferences that train engineers to ignore lint.

> **Quick check:** A block has zero lint warnings after the team disables every rule that fired during the first run. Is the block lint-clean? **Answer:** It is lint-silent, not lint-clean. Suppressing whole rule categories across a project can hide real bugs, and the report no longer measures code safety. A trustworthy result comes from fixing real issues and narrowly waiving reviewed exceptions while keeping the safety rules active.

### Rule families and what they protect

The table below groups the lint checks that matter most in RTL and explains the failure each one prevents.

| Rule family | Typical finding | Why it matters in hardware |
|---|---|---|
| Width and sizing | Truncation, zero/sign extension, width mismatch in comparison, assignment or port connection, integer to vector conversion | A truncated address or counter changes function silently; comparator width mismatch can make conditions impossible or always true; port mismatch can drop upper bits |
| Signedness | Mixing signed and unsigned operands, signed shift or comparison, unsigned literal in signed expression | Verilog converts a mixed operand to unsigned, so a negative value can compare as a very large positive number |
| Combinational completeness | Inferred latch, incomplete \`if\` or \`case\`, missing \`default\`, assignment in only some branches | Simulation holds the previous value; synthesis builds a level-sensitive latch with different timing and glitch behavior |
| Case constructs | Duplicate case items, overlapping items, \`casex\`/\`casez\` masking X, \`unique\`/\`priority\` misuse, full/parallel assumptions | Overlapping items prioritize silently, \`casex\` treats X or Z as don't-care, and runtime violations may be ignored in synthesis |
| Sequential style | Blocking assignment in a clocked block, mixed blocking/nonblocking, variables written by multiple processes, wrong edge or reset polarity | Race conditions and simulation-synthesis mismatch; multiple drivers conflict after mapping |
| Combinational structure | Combinational feedback loop, multi-driven net, undriven net, floating input, unconnected output | Oscillation, unknown values, synthesis errors or optimistic elimination of logic |
| Clock and reset usage | Clock used as data, data used as clock, combinational gated clock, reset with nonconstant value, reset used as data, inconsistent reset style | Glitches on clocks, invalid timing paths, partially reset state, recovery/removal failures |
| Synthesis compatibility | Unsupported constructs in synthesizable scope, initial blocks for hardware state, delays or event controls in RTL, X assignments, don't-care assignments | Synthesis ignores or reinterprets the code, producing a netlist that differs from RTL simulation |
| X and initialization | Reading uninitialized state, variable read before assignment, missing reset on control registers, \`x\` assignment, out-of-range index returning X | Unknown values spread or are masked in RTL simulation; gate-level netlist behaves pessimistically or differently |
| Connectivity and hierarchy | Port width or direction mismatch, unconnected port with default, unresolved black box, parameter mismatch, unused input | Integration bug that block-level tests may not expose |
| Testbench and modeling rules | Race in clock or reset generation, missing timescale consistency, blocking assignment in clocked testbench logic, object handle misuse | False failures or false passes in simulation; comparison races that hide bugs |

### Width and signedness defects

Width and signedness rules are among the highest-value lint checks because the language quietly inserts extensions and truncations. Consider this module:

~~~systemverilog
module lint_width_bugs (
  input  logic [15:0] addr,
  input  logic [7:0]  size,
  output logic [11:0] end_addr,
  output logic        non_zero
);
  // Bug 1: a 16-bit sum is truncated into the 12-bit output.
  assign end_addr = addr + size;

  // Bug 2: expression width is 8 bits here, but a wider context would
  // require explicit intent; the comparison itself is 8 bits.
  assign non_zero = (size != 0);
endmodule
~~~

The first assignment silently discards the upper bits of \`addr + size\`. If \`addr\` is near the top of the 12-bit window, the computed end address wraps around instead of reporting an overflow. A width lint rule flags the truncation from the 16-bit addition to the 12-bit target. Whether wrapping is intended or not must be decided from the specification; if overflow must be detected, keep the full width and test the upper bits explicitly:

~~~systemverilog
module lint_width_fixed (
  input  logic [15:0] addr,
  input  logic [7:0]  size,
  output logic [11:0] end_addr,
  output logic        overflow
);
  logic [16:0] end_full;
  assign end_full = {1'b0, addr} + {9'b0, size};
  assign overflow = |end_full[16:12];
  assign end_addr = end_full[11:0];
endmodule
~~~

The concatenation makes the operand widths explicit and the full expression width obvious. The \`overflow\` flag is now a real signal that downstream logic or an assertion can check; previously, overflow vanished into the bit bucket. The \`non_zero\` comparison in the buggy module is not itself wrong, but a lint tool may warn about comparing to an unsized literal depending on configuration; many teams prefer explicit \`8'd0\` or allow unsized zero in comparisons after a documented policy decision.

Signedness bugs are just as subtle. In SystemVerilog, if either operand of a binary arithmetic or relational operator is unsigned, the operation is performed unsigned, even if the other operand is declared signed. A signed negative value then looks like a large unsigned value.

~~~systemverilog
module lint_signed_bug (
  input  logic signed [7:0] delta,
  input  logic [7:0]        threshold,
  output logic              exceeds
);
  // Mixed signed/unsigned comparison: delta is treated as unsigned.
  assign exceeds = (delta > threshold);
endmodule
~~~

If \`delta\` is -1 (\`8'hFF\`) and \`threshold\` is 10, \`exceeds\` becomes true, which is almost certainly the opposite of the intended arithmetic. Fix it by converting to a common signed type with enough width to represent both ranges, and make the conversion explicit:

~~~systemverilog
module lint_signed_fixed (
  input  logic signed [7:0] delta,
  input  logic [7:0]        threshold,
  output logic              exceeds
);
  logic signed [8:0] delta_ext;
  logic signed [8:0] threshold_ext;
  assign delta_ext     = delta;
  assign threshold_ext = $signed({1'b0, threshold});
  assign exceeds       = (delta_ext > threshold_ext);
endmodule
~~~

Width and signedness warnings should be fixed at the source. A cast that merely silences the warning without changing the value or making the width explicit is a missed opportunity. If a truncation is intentional, such as dropping checked upper bits after an explicit range check, document it and use an explicit part-select or cast so both simulator and reviewer see the intent.

> **Quick check:** Lint reports a width mismatch in a port connection where an 8-bit signal drives a 12-bit input. The signal's upper four bits are always zero in the current configuration. Is waiving the warning reasonable? **Answer:** Only if the design contract and connection are reviewed and the zero-extension is intentional and guaranteed. Normally connect with an explicit zero-extension or fix the port width, and add a parameter or assertion if the width depends on configuration. Relying on an implicit extension is fragile when widths or configurations change.

### Latches, incomplete assignments and case constructs

An inferred latch is a storage element created accidentally when a combinational process does not assign its output on every path. In simulation the output simply keeps its previous value, which can look like a sensible "hold" behavior in a directed test. In synthesis the tool creates a level-sensitive latch, which is sensitive to input glitches while transparent, is difficult to time, and often fails static timing or scan insertion. This module illustrates the classic mistake:

~~~systemverilog
// Buggy: latch inferred for grant when req is low.
module lint_latch_bug (
  input  logic       req,
  input  logic [1:0] client,
  output logic       grant,
  output logic [1:0] grant_id
);
  always_comb begin
    if (req) begin
      grant    = 1'b1;
      grant_id = client;
    end
  end
endmodule
~~~

The fix is to assign defaults at the top of the block and refine them under the condition. Defaults make the intended idle value explicit and guarantee every output is driven on every path:

~~~systemverilog
module lint_latch_fixed (
  input  logic       req,
  input  logic [1:0] client,
  output logic       grant,
  output logic [1:0] grant_id
);
  always_comb begin
    grant    = 1'b0;
    grant_id = 2'b00;
    if (req) begin
      grant    = 1'b1;
      grant_id = client;
    end
  end
endmodule
~~~

The same hazard appears in \`case\` statements without a \`default\` and in \`if\` chains without a final \`else\`. Some teams write a \`default\` that assigns the same safe values as the defaults at the top of the block, which is harmless and makes the intent obvious. For a \`case\` whose selector has a known two-state encoding, a default can also catch simulation X values or illegal states; lint rules may explicitly require it.

Two case constructs deserve special care:

- **\`casex\` and \`casez\`**: \`casez\` treats Z bits in either the case expression or item as don't-care; \`casex\` treats both X and Z as don't-care. In simulation, using \`casex\` on a vector that can contain X means the X may match a branch instead of reaching a default, hiding uninitialized state. In synthesis these constructs can produce priority logic whose mapping differs from what the author imagined. Prefer a plain \`case\` with explicit states. If don't-care matching is required for a small constant decode, use \`casez\` or \`case inside\` only where the inputs are guaranteed known, isolate it, and review it. Never use \`casex\` on state or control signals that can be X.
- **\`unique\` and \`priority\`**: these SystemVerilog keywords tell simulation to report a violation when no case item matches (\`unique\` and \`priority\`) or when multiple items match (\`unique\`), and they tell synthesis what overlap behavior is allowed. They do not replace a \`default\` branch or repair incomplete assignment. A \`unique case\` with no matching branch still takes no branch, so outputs can latch if defaults are missing. Use them as assertions on intent, keep explicit defaults, and ensure simulation warnings are not ignored.

Duplicate or overlapping case items are a related hazard. If two items cover the same value, the first one wins in a plain case, while synthesis and lint may treat the overlap as an error or as priority logic. This is usually a copy-paste bug or a stale encoding after a state was added. Lint should flag duplicate items, and code review should check that enum additions update every case that decodes them.

> **Quick check:** An \`always_comb\` block assigns a decode output only in the matching arms of a \`case\` and has no defaults. The lint tool reports a latch. Why doesn't \`always_comb\` prevent the latch? **Answer:** \`always_comb\` tells the tool the block models combinational logic and triggers it at time zero and on input changes; it does not automatically invent values for unassigned paths. If a path leaves a variable unassigned, the variable retains its value, which infers storage. Default assignments and a default case arm are still required.

### Sequential assignment style and multiple drivers

Hardware is inherently concurrent, while procedural code executes in order. SystemVerilog separates these with nonblocking assignments for sequential logic and blocking assignments for combinational logic. Using blocking assignments in a clocked block creates order-dependent behavior: the result can depend on process scheduling, and simulation can disagree with the netlist built from flops.

~~~systemverilog
// Buggy: blocking assignments in a clocked process.
module lint_seq_bug (
  input  logic clk,
  input  logic d,
  output logic q1,
  output logic q2
);
  logic pipe;
  always_ff @(posedge clk) begin
    pipe = d;
    q1   = pipe;
    q2   = pipe;
  end
endmodule
~~~

With blocking assignments, \`q1\` and \`q2\` see the new value of \`pipe\` in the same time step, and both become a one-cycle output rather than the intended pipeline. A second always block reading \`pipe\` could see the old or new value depending on simulator scheduling. The fix is to use nonblocking assignments and separate storage from combinational logic:

~~~systemverilog
module lint_seq_fixed (
  input  logic clk,
  input  logic d,
  output logic q1,
  output logic q2
);
  logic pipe;
  always_ff @(posedge clk) begin
    pipe <= d;
    q1   <= pipe;
    q2   <= d;
  end
endmodule
~~~

A variable assigned in two procedural blocks, or by a continuous assignment and a procedural block, is multiply driven. In simulation the drivers can race or resolve differently depending on strength and order; in synthesis it is an error or produces an unintended wired structure. Lint and elaboration catch this, and the fix is to give every signal a single driver. If the intent is to choose between sources, write an explicit multiplexer in one process rather than letting two processes write the same signal. This rule is especially important for \`always_ff\`: a variable written in an \`always_ff\` block must not be written by any other process.

Clock and reset style is another frequent source of sequential lint findings. A combinational gated clock such as \`assign gclk = clk & enable;\` can glitch when \`enable\` changes while \`clk\` is high, producing an extra clock edge. Use a library integrated clock gate or a flop with an enable (\`if (en) q <= d;\`) instead. Putting data or nonconstant logic in the reset branch of an asynchronous reset process also creates trouble: a reset branch must assign known constants so that reset establishes a deterministic state, and a reset should not depend on data values. If a register genuinely needs a loadable value on reset, model that explicitly as data loaded after reset rather than as a reset assignment.

### Combinational loops, X assignments and synthesis hazards

A combinational loop is a path from a signal back to itself through combinational gates with no intervening register. A simple example is:

~~~systemverilog
// Buggy: combinational feedback between a and b.
module lint_loop_bug (
  input  logic en,
  output logic a,
  output logic b
);
  assign a = b & en;
  assign b = a | en;
endmodule
~~~

In hardware this is a latch-like loop or an oscillator; in simulation it may converge, oscillate or settle depending on delay and event ordering. Lint flags the loop structurally. Fixing it means finding the intended state element: if the design means "hold the last value when \`en\` is low", create a register with a clock and enable; if it means a combinational priority relation, break the dependency with a temporary variable computed in one direction. Combinational loops that span modules are harder to see in code review but show up in elaborated lint.

X assignments in RTL cause one of the most misleading simulation-synthesis mismatches. A statement such as \`assign mask = 4'b10x0;\` tells simulation that bit 1 is unknown and tells synthesis that the bit is a don't-care that can be optimized to 0 or 1. The RTL simulates one way and the synthesized netlist behaves another, often only for some inputs. Lint rules flag X or Z assignments in synthesizable scope. If the intent is a mask with bit 1 cleared, write \`4'b1000\`. If the intent is a truth table where some inputs are impossible, encode the function cleanly or use a reviewed don't-care strategy with formal or simulation checks proving the impossible inputs never occur.

Other synthesis hazards include delays and event controls in synthesizable blocks, initial blocks used to set hardware state, incomplete sensitivity lists in combinational blocks, and constructs whose meaning changes under synthesis. In SystemVerilog, \`always_comb\` and \`always_ff\` remove many sensitivity-list mistakes, but they do not make X or initialization behavior safe by themselves. Lint on RTL should also be complemented by lint on the synthesized netlist, where undriven nets, multiply driven nets, unmatched ports and unintended latches or clock gates become visible after mapping.

> **Quick check:** An engineer fixes a lint warning about an X assignment by replacing \`2'b1x\` with \`2'b10\` to make the warning disappear. What should they check before accepting the change? **Answer:** Whether the X was intentional as a don't-care that synthesis was allowed to choose either value for. Replacing X with 0 changes the logic for every case where synthesis would have chosen 1, so simulation and silicon can now both be wrong relative to the original function. The correct resolution depends on the specification; either define the value explicitly and verify the function, or model the don't-care deliberately and prove the relevant input combinations are unreachable.

### Lint flow, severity, waivers and CI gating

A lint report is only useful if it is trustworthy, current and reviewed. The flow should make the clean baseline meaningful:

1. **Define the rule set once per project.** Start from a recognized lint policy, adjust severities deliberately, and document the rationale for disabled rules. Separate RTL rules from testbench rules and third-party or generated-code rules so that vendor code does not drown block results.
2. **Run on the elaborated design, not only individual files.** Widths, port connections, parameter values, generate branches and multiple drivers often appear only after elaboration. Run the main supported parameter configurations; a block with a \`generate\` for two widths needs both elaborated.
3. **Classify by severity.** Treat synthesis-safety, X, multiple-driver, latch, signedness and loop issues as blocking. Treat unused-signal or style findings according to a documented policy, and do not let hundreds of informational messages obscure a few serious errors.
4. **Triage every finding.** For each finding, decide: real bug (fix it), configuration issue (run with correct parameters), tool false positive (narrow waiver with evidence), or intentional deviation (reviewed waiver). "Will fix later" needs an owner and date, not a blanket disable.
5. **Gate new code in CI.** Compare against a reviewed baseline or a per-change report. New errors and new high-severity warnings should fail the check; existing debt is tracked separately so it cannot grow. Run lint on every merge request and full lint on integration branches.
6. **Review waivers periodically.** A waiver should name the exact rule, file and signal, give a technical reason, identify the owner and approver, and expire or be revalidated when the file changes. Avoid wildcards that grow with every new signal, and never put a global "disable this rule" waiver in a shared configuration.

Lint waivers are usually only a few lines in a tool configuration file, but the fields they must carry are the same as coverage waivers: rule or check ID, location, justification, evidence, owner, approver, scope (block, configuration, RTL revision) and expiry or review trigger. A waiver without a technical justification is just an instruction to ignore a possible bug. Where the tool supports inline waiver comments, keep them short and reference a ticket or waiver ID rather than writing a paragraph in the source. Keep a global waiver register so reviewers can audit all suppressions in one place.

> **Quick check:** A new block adds a file with six lint errors and 200 warnings. CI fails only on errors, and an engineer suppresses the warnings globally to make the merge request pass. What process failure does this reveal? **Answer:** The project has no meaningful warning policy or baseline gate. The right process distinguishes blocking safety warnings from style noise, fixes real issues before merge, and scopes any waiver to the specific reviewed finding. Global suppression turns off checks for everyone and erases the evidence needed for review.

## CDC fundamentals: why crossings need structure

### Metastability and the two-flop synchronizer

When a flip-flop's data input changes within its setup or hold window around the active clock edge, the output can enter a metastable state: a voltage between logical 0 and 1 that takes time to resolve to a valid level. In a single-clock synchronous design, timing analysis and synchronous timing paths prevent this by ensuring data arrives early enough. A signal from an unrelated clock has no fixed timing relationship to the receiving clock, so it can change near the receiving edge at any time. No amount of RTL coding can make a flop sample an asynchronous input with a guaranteed setup and hold margin.

The standard solution for a single-bit level is a two-flop synchronizer in the destination domain:

~~~systemverilog
module cdc_bit_sync (
  input  logic dst_clk,
  input  logic dst_rst_n,
  input  logic async_in,
  output logic sync_out
);
  // First stage may go metastable; it gets almost a full destination
  // cycle to resolve before the second stage samples it.
  logic meta_ff;
  logic sync_ff;

  always_ff @(posedge dst_clk or negedge dst_rst_n) begin
    if (!dst_rst_n) begin
      meta_ff <= 1'b0;
      sync_ff <= 1'b0;
    end else begin
      meta_ff <= async_in;
      sync_ff <= meta_ff;
    end
  end

  assign sync_out = sync_ff;
endmodule
~~~

The first flop can become metastable, but its output has approximately one destination clock period to resolve before the second flop samples it. The second flop's output is treated as synchronous to the destination clock and can be used by destination logic. The Mean Time Between Failures (MTBF) of a synchronizer improves exponentially with the resolution time available to the first stage, and degrades with higher destination clock frequency and higher input transition rate. That is why a two-flop synchronizer is not equally safe at every clock frequency; at very high clock rates or with fast toggling inputs, more synchronizer stages or a slower synchronizer clock may be needed. Synchronizer MTBF is a property of the target cell library and must be evaluated with characterized metastability parameters, not guessed.

Three structural details decide whether a two-flop synchronizer is real or cosmetic:

1. **No combinational logic on the crossing before the first synchronizer flop.** Combinational logic can produce glitches, and a glitch can be sampled as a valid pulse even when the intended signal is stable. The asynchronous input should go directly to the first synchronizer flop's data pin, with at most a mux if the tool and design explicitly constrain the selected path.
2. **No combinational logic or extra fanout between the synchronizer stages.** The metastable output of the first flop should drive only the second flop's data input. Fanning it out to logic or to several second-stage flops defeats the resolution stage, and tools may fail to recognize the synchronizer structure.
3. **Placement and skew control.** The synchronizer flops must be placed close together and constrained so that skew between stages does not reduce resolution time. On FPGAs, synthesis attributes can direct placement of synchronizer registers; in ASIC flows, library synchronizer cells or dedicated constraints are used. Follow the target technology and tool guidance rather than assuming ordinary RTL is automatically optimized.

Also note what the two-flop synchronizer does not do: it does not synchronize a multi-bit value as a unit, it does not eliminate the delay of two destination cycles, it does not guarantee that a narrow pulse is captured, and it does not solve reset deassertion. It is a building block, not a complete crossing solution.

> **Quick check:** Why is a combinational gate placed between the two flops of a synchronizer dangerous, even if the gate has no effect on the signal value? **Answer:** The gate adds delay and can introduce delays or glitches, and it breaks the assumption that the metastable first-stage output has nearly a full destination clock cycle to resolve before being sampled directly by the second stage. The second flop might sample a still-metastable or glitched value, and CDC tools may no longer recognize the pair as a valid synchronizer.

### Single-bit crossings: levels, pulses and toggle synchronizers

Two-flop synchronizers work naturally for level signals that stay stable long enough to be sampled by the destination clock: status bits, enables held until acknowledged, and interrupts held until serviced. They are not suitable for narrow pulses. A one-cycle pulse in a fast source domain can be shorter than a destination clock period and disappear between two destination edges. Even if the pulse happens to be sampled, stretching it with combinational logic is fragile across all clock ratios and process corners.

For event pulses, use a toggle synchronizer when events arrive slowly enough:

~~~systemverilog
module cdc_toggle_pulse (
  input  logic src_clk,
  input  logic src_rst_n,
  input  logic src_pulse,
  input  logic dst_clk,
  input  logic dst_rst_n,
  output logic dst_pulse
);
  logic src_toggle;
  logic dst_meta, dst_sync, dst_sync_d;
  logic dst_toggle_sync;

  // Source domain: one toggle per source event.
  always_ff @(posedge src_clk or negedge src_rst_n) begin
    if (!src_rst_n)
      src_toggle <= 1'b0;
    else if (src_pulse)
      src_toggle <= ~src_toggle;
  end

  // Destination domain: two-flop synchronizer on the toggle level.
  always_ff @(posedge dst_clk or negedge dst_rst_n) begin
    if (!dst_rst_n) begin
      dst_meta  <= 1'b0;
      dst_sync  <= 1'b0;
      dst_sync_d <= 1'b0;
    end else begin
      dst_meta  <= src_toggle;
      dst_sync  <= dst_meta;
      dst_sync_d <= dst_sync;
    end
  end

  // Edge detect on the synchronized toggle creates one destination pulse.
  assign dst_pulse = dst_sync ^ dst_sync_d;
endmodule
~~~

The toggle method encodes each event as a level change, so the signal is stable between events and the synchronizer transfers it safely. The destination detects the change with an XOR against a delayed copy and produces one pulse. It has an important limitation: if a second source event toggles the signal back before the destination has observed the first toggle, the two events cancel and the destination sees nothing. Events must be spaced far enough apart relative to the destination clock period and synchronizer latency, or the source must wait for an acknowledgement. A common mistake is to assume the toggle synchronizer can handle arbitrary event rates; it cannot. For high-rate events, use a handshake or an asynchronous FIFO, or a Gray-coded event counter if the destination only needs to know that events occurred.

If the destination needs the value of a data word associated with a pulse, the pulse alone is insufficient. The source must hold the data stable while the request is synchronized, and the destination must capture or acknowledge it under a defined protocol. That is the handshake crossing described next.

> **Quick check:** A designer uses a toggle synchronizer to send interrupt pulses from a 1 GHz block to a 20 MHz block. Events can occur every few nanoseconds. What is the problem and what should be used instead? **Answer:** Multiple source events can toggle the signal before the slow destination observes one, causing events to cancel or be missed. The destination needs an event counter, request/acknowledge handshake with pending status, or FIFO, so that events are queued or counted rather than represented by a single toggle that can be overwritten.

### Multi-bit crossings and coherency

A multi-bit value cannot be synchronized by placing an independent two-flop synchronizer on each bit. Each synchronizer introduces metastability resolution uncertainty and routing skew, so individual bits may resolve on different destination cycles. A counter changing from \`0011\` to \`0100\` can therefore be sampled as any of several combinations such as \`0000\`, \`0010\`, \`0101\` or \`0111\`, values that never existed in the source domain. Static CDC analysis flags such crossings, and it is right to do so.

There are four established patterns for multi-bit crossings, each with a different contract:

| Pattern | How it works | Constraints and limits | Typical use |
|---|---|---|---|
| Gray-coded counter or pointer | Only one bit changes between consecutive values, so any sampled combination is either the old or the new value even if bits resolve at different times | Source must change by at most one step per destination observation; routing skew must be bounded so transitions are seen within one destination cycle; usually pointer synchronization with level encoding | Asynchronous FIFO pointers, monotonic counters, event/sequence numbers |
| Request/acknowledge handshake with held data | Source places data in a holding register, asserts request; request is synchronized to destination; destination captures data while it is stable; acknowledge is synchronized back; source releases request and only then changes data | Data must remain stable from before request synchronization completes until acknowledge returns; CDC constraints bound the data path; handshake adds latency | Low-rate configuration words, status snapshots, command/response transfers |
| Pulse/toggle with held value | Source holds data and toggles a request; destination synchronizes the toggle and captures the held value after a defined delay; an acknowledge or a new request indicates when the source may change the data | Requires a closed-loop acknowledgement or guaranteed spacing between requests; raw toggle without ack can lose events or capture changing data | Interrupt-like data events, slow control words, simple sensor/status snapshots |
| Asynchronous FIFO | Uses dual-port memory and Gray-coded read/write pointers synchronized between domains; full/empty flags are computed in their respective domains | Memory write and read must follow the FIFO protocol; pointer synchronization and timing constraints are essential; occupancy reported may lag | Streaming data, bursts, decoupling producer and consumer rates |

A Gray-coded counter is safe only if at most one bit changes at each increment. Binary counters are unsuitable. Converting a binary count to Gray and synchronizing the Gray bits works for crossing a monotonic count; in the destination, the Gray value may be converted back to binary for display or arithmetic, but the converted binary value is only as coherent as the sampled Gray word. The Gray property also assumes the source never skips values while a transition is in flight; if the source can increment faster than the destination samples, the destination may see an old or new value but not an arbitrary mix, which is acceptable for monotonic status but not for reconstructing a data stream. For FIFO pointers, empty/full comparisons must account for pointer wrap, and full/empty flags are deliberately conservative.

A handshake solves ordinary multi-bit data transfer more generally. The destination must not sample the data bus directly on the raw synchronized request in the same cycle if the data path has multiple cycles of delay or unknown routing skew; the request synchronizer itself takes at least two destination cycles, giving the data time to settle, and a timing constraint limits data path skew relative to the destination clock. The source holds the data until it sees the synchronized acknowledge, which guarantees the destination has finished capturing. In RTL, the handshake looks like a small state machine in each domain:

~~~text
Source domain                    Destination domain
  IDLE                             IDLE
   | data <= value                  | req_sync && !ack
   | req  <= 1                      | capture data
   v                                | ack <= 1
  WAIT_ACK                          v
   | req_sync_ack                  WAIT_REQ_LOW
   | req <= 0, return IDLE          | !req_sync -> ack <= 0, IDLE
~~~

The data path itself is not synchronized with flops at the source output. Its stability is guaranteed by the protocol, and CDC constraints tell timing analysis and implementation to bound the path delay so that all data bits settle before the destination samples them. If the data path is treated as an unconstrained false path, the implementation can route bits with wildly different delays and violate the protocol's assumption; that is why CDC sign-off requires appropriate max-delay or datapath constraints on the bus, not merely a false-path waiver.

> **Quick check:** A 16-bit configuration bus crosses from \`clk_cfg\` to \`clk_core\` using a separate two-flop synchronizer on each bit. Why is this unsafe even if configuration only changes rarely? **Answer:** A rare change still has one transition during which different bits can resolve on different core clock cycles. The core can sample a mix of old and new configuration bits and act on a configuration that was never requested. Use a handshake with held data or ensure the value is captured only after it is stable and acknowledged, and use static CDC analysis to verify the chosen scheme.

### Asynchronous FIFO pointers and synchronization

The asynchronous FIFO is the canonical multi-bit crossing for data streams. It is worth understanding how its pointers cross because it shows why Gray coding is paired with structural and timing constraints.

An asynchronous FIFO with depth \`2^ADDR_W\` uses read and write binary pointers of width \`ADDR_W+1\`: the extra bit distinguishes full from empty when the wrapped address portions are equal. Each pointer is converted to Gray code in its own domain before crossing to the other domain. The write domain synchronizes the read Gray pointer and uses it to compute \`full\`; the read domain synchronizes the write Gray pointer and uses it to compute \`empty\`.

~~~systemverilog
localparam int ADDR_W = 4;   // depth = 16 entries

logic [ADDR_W:0] wr_bin, wr_bin_next;
logic [ADDR_W:0] wr_gray, wr_gray_next;
logic [ADDR_W:0] rd_gray_sync;
logic           full;

// Write pointer update in the write clock domain.
assign wr_bin_next  = wr_bin + (wr_en && !full);
assign wr_gray_next = (wr_bin_next >> 1) ^ wr_bin_next;

always_ff @(posedge wr_clk or negedge wr_rst_n) begin
  if (!wr_rst_n) begin
    wr_bin  <= '0;
    wr_gray <= '0;
  end else begin
    wr_bin  <= wr_bin_next;
    wr_gray <= wr_gray_next;
  end
end

// Full: next write Gray pointer equals synchronized read Gray pointer
// with the two most significant bits inverted.
assign full = (wr_gray_next == {~rd_gray_sync[ADDR_W:ADDR_W-1],
                                rd_gray_sync[ADDR_W-2:0]});
~~~

The read domain is symmetric: it synchronizes \`wr_gray\` with two flops and compares the next read Gray pointer to the synchronized write pointer to produce \`empty\`. Full and empty are conservative: because the synchronized pointer lags the true pointer in the other domain, \`full\` may remain asserted slightly after space has appeared and \`empty\` may remain asserted after data has arrived. That is acceptable; operating the FIFO from stale full/empty flags is safe, while assuming instantaneous occupancy is not.

The critical CDC details are:

- Each Gray bit crosses through a two-flop synchronizer in the receiving domain. Route all bits of the bus with bounded skew so the receiver samples a Gray word where at most one bit is in transition.
- The Gray pointer is registered in the source domain before crossing; combinational Gray logic must not feed the synchronizers directly.
- The Gray conversion and full/empty compare must use the correct pointer width, including the extra wrap bit. Off-by-one errors in Gray comparison cause false full or empty flags, which RTL lint and assertions should catch.
- The memory write and read paths are kept separate; data is written before the pointer advances, and read occurs only when \`empty\` is deasserted. Data stability at the memory output and memory technology mapping need their own timing and library characterization.
- Asynchronous FIFO depth and clock ratio affect throughput. A FIFO does not fix a reset-domain problem: both domains need properly synchronized resets, and resetting only one side while the other is active can corrupt pointers or flags, an RDC concern covered later.

> **Quick check:** Why does an asynchronous FIFO convert pointers to Gray code instead of synchronizing binary pointers? **Answer:** Binary pointers can change several bits at once, so independent bit synchronizers could produce an incoherent pointer value. Gray code changes only one bit per increment, so any sampled stable value is either the previous or next pointer count, which is safe for full/empty comparisons. The Gray bits still need bounded skew and two-flop synchronization.

## CDC analysis: what the tool checks

### The crossing inventory

A CDC tool builds a list of clock domains and traces every launch-capture path in the design. At minimum it identifies the launch clock, capture clock, source register, destination register and any logic between them. Good tools also summarize the number of crossings by domain pair, the crossing type (single-bit control, multi-bit data, reset, clock), the synchronizer structure, and whether the path is constrained.

The first review step is to confirm the domain model. Check that all real clocks are listed, that generated clocks have the expected relationships, that clock muxes and gates are modeled, and that test or scan clocks appear as separate modes rather than polluting functional sign-off. A CDC report built on a wrong clock list is either too optimistic (missing crossings to an unknown clock) or too pessimistic (flagging synchronous clocks as unrelated). If the report has thousands of crossings between blocks that are actually synchronous, fix the clock relationships or constraints before triaging individual items.

### Structural checks on each crossing

For each crossing, the tool applies a hierarchy of checks. Exact rule names vary, but the categories are stable:

| Check | What it looks for | False negatives and false positives to watch |
|---|---|---|
| Unsynchronized crossing | Source flop or port in one domain driving destination logic in another without a recognized synchronizer | Clocks not defined; black boxes hiding paths; tool failing to recognize custom synchronizer cells |
| Synchronizer depth and type | At least the required number of synchronizer stages matched to clock ratio and cell library; destination-only structure | Multi-stage chains through ordinary logic may be misclassified; some structures need explicit constraints or attributes |
| Logic before synchronizer | Combinational gates or muxes feeding the first synchronizer flop, where glitches can occur | A mux selecting between two signals can be a real hazard unless its select is static during operation or each path is separately synchronized |
| Logic between synchronizer stages | Gates, fanout or resets inside the two-flop chain | Tools may recognize only exact back-to-back flops; some flows deliberately insert isolation cells with care |
| Reconvergence | Two or more synchronized signals derived from the same source that recombine in destination logic | Can create one-cycle glitches or coherency errors even when each path has a valid synchronizer; often needs a handshake or Gray coding |
| Multi-bit crossing | Bus crossing with per-bit synchronizers; requires Gray coding, handshake or FIFO protocol | Tools may treat unrelated single-bit control crossings as a bus; constrain or annotate intent |
| Fanout of synchronized signal | A synchronized single-bit signal feeding logic that expects one-cycle latency or driving a high-fanout net directly | Fanout is legal for synchronous use, but the signal is not a rising-edge pulse unless edge-detected; timing and loading still matter |
| Synchronizer placement / shared synchronizer | Multiple unrelated source bits sharing one synchronizer or signals merged before synchronizing | Sharing a synchronizer can couple unrelated signals and lose events; merging before sync can create a value that never existed |
| Fast-to-slow and slow-to-fast pulse | Narrow pulses that may be missed or stretched pulses that may be sampled repeatedly | Toggle synchronizers and pulse catchers need protocol review beyond structural sync detection |
| Clock-domain crossing through memory | A FIFO or dual-port memory paths whose pointers or control cross domains | Tools may see memory outputs as separate paths; protocol assumptions need review |
| Clock gating and clock mux crossings | Clocks derived or gated by signals from another domain | Requires glitch-free clock control cells or synchronization to the controlled clock domain |

The tool's structural verdict is a starting point for review, not an oracle. A path marked "synchronized" can still be functionally wrong: a handshake without acknowledge can lose data, a Gray counter can increment by two, a toggle synchronizer can miss events, or a synchronized control signal can be used in the wrong cycle. Conversely, a path marked "unsynchronized" can be a false positive when the destination is held in reset or the source is quasi-static by protocol. Each exception needs evidence and a reviewed waiver.

### Reconvergence and timing hazards

Reconvergence deserves its own discussion because it can survive a per-bit synchronizer check. Suppose a source bit \`req\` drives two destination paths, each through its own two-flop synchronizer, and destination logic computes \`req_sync_a && !req_sync_b\`. Because the two synchronizers can resolve on different destination cycles, the expression can produce a one-cycle glitch even though \`req\` was stable. If the two copies were intentionally a single signal for redundancy or fanout, they should share one synchronizer and fan out the synchronized result in the destination domain. If they represent separate source events, destination logic must tolerate skew or use a protocol that encodes the relationship.

A second timing hazard is glitch generation before a synchronizer. Suppose the source domain drives \`async_in = a & b\`, where \`a\` and \`b\` are separate flops in the source domain and can change on the same source clock edge. In hardware, the AND gate can glitch due to unequal clock-to-output delays. If that glitch reaches the destination synchronizer, the destination may capture a pulse that never existed as a valid state after the source clock edge. CDC tools flag combinational logic before a synchronizer, and the correct fix is to register the signal in the source domain before crossing:

~~~systemverilog
// Hazardous: combinational logic before the synchronizer input.
// assign async_req = a & b;

// Safe: register the crossing signal in the source clock domain first.
logic req_src;
always_ff @(posedge src_clk or negedge src_rst_n) begin
  if (!src_rst_n)
    req_src <= 1'b0;
  else
    req_src <= a & b;
end
// Then synchronize req_src through two destination flops.
~~~

Registering the signal in the source domain does not remove metastability at the destination; the two-flop synchronizer handles that. It removes the combinational glitch hazard before the synchronizer. Similarly, never feed a combinational pulse stretcher or edge detector directly into a synchronizer from another domain.

> **Quick check:** Two destination flops synchronize the same source signal \`req\` separately, and destination logic asserts a grant when one synchronizer has captured \`req\` and the other has not. Is this a valid way to detect an edge? **Answer:** No. It creates a race between two independent synchronizers that can glitch or vary over process, voltage and temperature, and the two copies can resolve on different cycles. Synchronize \`req\` once, then detect edges or fan out the single synchronized signal in the destination domain.

### CDC constraints and verification sign-off

CDC analysis is only as good as the constraints around the crossings. Common constraint concepts include:

- **Clock relationships:** declare asynchronous groups and generated clocks so the tool knows which domains are unrelated.
- **Synchronizer recognition:** identify synchronizer cells or attributes so custom library cells and multi-stage chains are recognized; review the synchronizer report to confirm recognition.
- **Bounded skew on synchronized buses:** for Gray pointers and handshake data paths, apply maximum delay or datapath-only constraints so bits settle within the protocol's timing assumption. A blanket false path on a bus is not a substitute for the protocol; it removes timing control rather than proving safety.
- **Quasi-static configuration signals:** signals that are static after configuration may be exempted from normal CDC synchronization requirements only if the design guarantees no changes while the destination is active, and that guarantee is verified by reset/configuration sequencing and assertions.

Functional CDC verification runs alongside structural checks. In simulation, engineers sometimes inject random metastability or model synchronizer latency to exercise coherency and handshake logic. This is valuable for protocols such as FIFOs and handshakes because it can expose off-by-one errors and stale-data bugs. But it cannot replace structural CDC analysis, and structural CDC analysis cannot replace functional verification of the crossing protocol. Formal methods are useful in the middle: assertions can prove that a handshake request is held until acknowledged, that the source data is stable while request is pending, that Gray pointers change one bit at a time, or that FIFO full and empty never allow overflow or underflow. These assertions make the protocol assumptions explicit and checkable.

> **Quick check:** A handshake transfers a 32-bit word between asynchronous clocks. The CDC tool reports the request and acknowledge synchronizers as safe, but the data bus is marked "combinational path, unsynchronized." The designer proposes waiving the data bus because the handshake protects it. What must the sign-off evidence include? **Answer:** The waiver must show how the protocol guarantees data stability while the destination captures it, and the implementation must constrain the data path delay or skew so the destination's capture point is safe. The handshake protects coherency only if the source holds data until acknowledge and the data settles before destination capture; the CDC waiver should reference the protocol assertions, timing constraints and review approval rather than simply marking the bus as false-path.

## Reset-domain crossing (RDC) verification

### Why reset is a domain crossing

Reset is usually treated as a special broadcast signal, but in a design with multiple clocks and multiple reset sources it behaves like any other asynchronous control. Asserting a reset forces registers into known values regardless of clock activity, which is desirable. Releasing reset is a signal transition that must be seen cleanly by every register it controls. If release occurs near a clock edge for a register, that register can violate recovery or removal timing and become metastable, or different registers in the same domain can exit reset on different cycles. Even when all registers eventually leave reset, state machines, counters, handshakes and FIFOs can start from inconsistent assumptions if some state is released before other state.

RDC analysis extends the structural idea of CDC to resets. It identifies every reset source and reset domain, determines when each reset can assert and deassert relative to each clock, and traces signals that cross from one reset domain to another. A reset-domain crossing exists when logic in domain A (with reset A) launches a signal that is captured by logic in domain B (with reset B), where reset A and reset B can assert independently. Even if both domains share the same clock, resetting one side while the other is still operating can create invalid state, spurious handshakes or X-propagation into live logic.

Three properties make RDC easy to miss in functional verification:

- RTL testbenches frequently assert reset synchronously to a convenient clock or hold it for many cycles, hiding deassertion hazards. Real reset controllers, power management and debug logic may assert or release reset at arbitrary times.
- Simulation starts every domain at reset and often never resets one domain while another remains active. The bug appears only during partial reset, warm reset, block-level power cycling or error recovery.
- A reset synchronizer is itself a clocked structure. Its deassertion behavior and its own reset connections must be checked, and synthesis or DFT insertion can alter the reset path after RTL verification.

> **Quick check:** Two blocks share the same clock but have different software-controlled resets. Block A can be reset while block B continues running. Is there any reset-domain crossing risk? **Answer:** Yes. A signal from block A to block B crosses reset domains because block A can enter reset and change or invalidate its outputs while block B is still operating. Block B might capture a reset value, a partial word or a spurious request unless reset coordination, isolation or a protocol guarantees the interface is quiescent. Shared clocks do not eliminate RDC.

### The reset synchronizer

The standard reset synchronizer implements asynchronous assertion and synchronous deassertion for one clock domain:

~~~systemverilog
module reset_sync (
  input  logic clk,
  input  logic arst_n,     // asynchronous, active-low reset request
  output logic srst_n      // synchronously released, active-low reset
);
  logic [1:0] sync_ff;

  always_ff @(posedge clk or negedge arst_n) begin
    if (!arst_n)
      sync_ff <= 2'b00;
    else
      sync_ff <= {sync_ff[0], 1'b1};
  end

  assign srst_n = sync_ff[1];
endmodule
~~~

When \`arst_n\` goes low, both synchronizer flops clear asynchronously, so \`srst_n\` asserts immediately even if \`clk\` is stopped. When \`arst_n\` returns high, the two flops shift in a 1 on successive clock edges; \`srst_n\` stays low for roughly two clock edges and then rises synchronously to \`clk\`. Every register in that domain that uses \`srst_n\` sees a reset release aligned to its clock, giving timing analysis a defined recovery/removal relationship.

Several design details matter:

- **The reset synchronizer must be instantiated per clock domain that needs a clean reset release.** One synchronizer in the source domain does not produce a synchronously released reset for another clock domain. A reset controller with several destination domains needs a synchronizer (or a dedicated reset bridge) per destination clock.
- **The asynchronous reset tree driven by the synchronizer output must be balanced and glitch-free.** A reset generated with combinational logic or a mux controlled by a changing signal can produce short pulses or glitches on the reset net, resetting only part of the design. Use library reset cells or approved clock/reset generation structures and verify the reset tree structurally.
- **The synchronizer output should not feed back into its own asynchronous reset in a way that creates a loop.** Self-resetting or synchronizer-clearing schemes require careful analysis and tool-specific cells; keep the reset request source separate from the synchronized reset output.
- **Scan and test modes need explicit treatment.** DFT insertion may bypass or control resets in scan mode, and scan shifting can toggle reset nets. The reset architecture must define how functional reset, scan reset and test reset interact so that CDC/RDC sign-off covers every mode that will be used.
- **Assertion and deassertion behavior may differ by source.** A power-on reset, watchdog reset, software reset and debug reset may have different timing and different domain scope. Model each source and its sequencing rather than collapsing them into one abstract reset.

> **Quick check:** A reset synchronizer asserts \`srst_n\` asynchronously when \`arst_n\` goes low and releases it two clock edges after \`arst_n\` returns high. What property must still be verified about \`srst_n\` reaching the flops in its domain? **Answer:** The reset distribution tree must be glitch-free and balanced enough that all destination flops see a clean reset assertion and deassertion, and timing analysis must check recovery/removal of the deassertion against each flop's clock. In addition, the reset source's own behavior (for example, a minimum pulse width and whether it can glitch) and the reset sequence with other domains must be reviewed.

### Common RDC hazards and fixes

RDC problems fall into a few recurring patterns. Recognizing the pattern makes both design fixes and waiver decisions faster.

| Hazard | How it happens | Why simulation may miss it | Typical fix |
|---|---|---|---|
| Asynchronous reset deassertion | Reset from a pin, register or another clock domain releases near a destination clock edge | RTL tests release reset at a testbench-selected time, usually far from the active edge; RTL simulation does not model recovery/removal | Add a reset synchronizer per destination clock domain, with async assertion and sync deassertion |
| Combinational reset glitch | Reset is formed by AND/OR/mux logic whose inputs change, producing a narrow pulse | Event-driven simulation may not show the physical pulse if logic settles cleanly or inputs change in a test-only sequence | Generate resets from registered sources and approved reset cells; remove combinational logic from reset paths or constrain it structurally |
| Reset-domain data crossing | Logic in reset domain A drives data or control into domain B, and A can reset while B is active | Tests usually reset the whole chip or block together and never exercise partial reset | Coordinate resets, hold destination in reset while source resets, isolate or gate the crossing, or use a protocol that marks data invalid during reset |
| Reset sequencing | Domain A comes out of reset before domain B, and A sends a request or clock enable that B is not ready for | Simulation may start both domains together or use one global reset; sequence may be tested only on power-up | Add a reset controller that sequences releases, waits for ready/acknowledge, and keeps interfaces idle until both sides are ready |
| One side of a handshake or FIFO reset | Source resets while destination still expects data, or FIFO pointers reset in one domain only | Partial reset scenarios rarely appear in random tests; FIFO assertions may be disabled during reset | Reset both domains together through a sequenced reset, or add reset-tolerant FIFO logic and flags; verify partial reset explicitly |
| Reset synced to the wrong clock | A reset from domain A is synchronized to clock A but used by flops in domain B | RTL sim shows a reset; recovery/removal on clock B is not checked | Synchronize the reset separately into each destination domain and check reset domain membership |
| Reset used as data or data used as reset | Reset signal feeds combinational logic or a data input; a data signal drives an async reset pin | Lint may not flag if reset naming is unclear; a test can toggle the data signal in a way that happens to reset cleanly | Enforce reset pin connectivity rules, separate reset and data paths, lint for clock/reset used as data |
| DFT or scan bypass | Scan mode muxes a different reset source or bypasses the reset synchronizer | Functional regression does not run scan mode; DFT patterns are verified separately | Model each DFT mode in RDC constraints and verify reset behavior with scan enable active and clock patterns exercised |

A simple RDC bug looks like this:

~~~systemverilog
// Buggy: block A drives a request into block B, but each block has its own
// asynchronous reset and can be reset independently.
module rdc_block_a (
  input  logic clk_a,
  input  logic rst_a_n,
  input  logic start,
  output logic req_a
);
  always_ff @(posedge clk_a or negedge rst_a_n) begin
    if (!rst_a_n)
      req_a <= 1'b0;
    else if (start)
      req_a <= 1'b1;
    else if (ack_sync)
      req_a <= 1'b0;
  end
  logic ack_sync;  // placeholder for synchronized acknowledge from block B
endmodule
~~~

If block B is not reset when block A is reset, block A's \`req_a\` drops to zero asynchronously. If block B's handshake logic treats a falling request as an abort or sees an incomplete four-phase handshake, it can become stuck or capture stale data. Worse, if block A drives a multi-bit payload that resets to zero while block B is still allowed to sample, block B can capture an all-zero word that looks like valid data. The fix is architectural, not just a synchronizer: define a reset sequence or isolation contract. For example, a small reset controller can assert resets for both domains together, release the destination first, then the source; the interface logic can hold \`req\` low and \`data_valid\` low during reset; and assertions can check that neither side changes the interface while the other is in reset.

~~~systemverilog
// Sketch of a reset bridge/sequencer concept.
// Assert both resets together; release domain B first, wait for B ready,
// then release domain A. Each domain gets its own reset synchronizer.
module reset_sequencer (
  input  logic clk_ctrl,
  input  logic por_n,
  input  logic soft_reset_req,
  output logic rst_a_async_n,
  output logic rst_b_async_n,
  input  logic b_ready
);
  typedef enum logic [1:0] { IDLE, ASSERT, RELEASE_B, RELEASE_A } state_e;
  state_e state, next;
  logic [3:0] timer;

  always_ff @(posedge clk_ctrl or negedge por_n) begin
    if (!por_n) begin
      state          <= ASSERT;
      rst_a_async_n  <= 1'b0;
      rst_b_async_n  <= 1'b0;
      timer          <= '0;
    end else begin
      state <= next;
      // ... registered reset controls and timer-based sequencing ...
    end
  end
  // next-state and output logic omitted for brevity
endmodule
~~~

The sketch is intentionally incomplete on the output timing; the point is that reset release is a controlled sequence with state and readiness, not an independent asynchronous signal per block. In a real implementation, each \`rst_*_async_n\` would feed a per-domain reset synchronizer, the timer value would be chosen from reset pulse requirements, and assertions would verify the sequence and minimum pulse widths. RDC sign-off would then treat the reset controller as the reset source and check that every crossing between domain A and domain B respects the sequencing contract.

> **Quick check:** A FIFO has write logic in \`wr_clk\` and read logic in \`rd_clk\`. A software reset resets only the write pointer and leaves the read pointer unchanged. What could happen, and what is the RDC-safe fix? **Answer:** The read domain still holds old pointer state and may read stale entries or judge empty/full incorrectly; the next transaction can see corrupted occupancy or duplicate data. The safe fix is to reset both pointer domains through a sequenced reset (or reset both and hold them until the reset is released cleanly in each domain), or define and verify a flush protocol that coordinates both domains. Never reset only one side of an asynchronous FIFO without an explicit protocol for the other side.

### RDC analysis and sign-off

RDC analysis needs a reset model analogous to the clock model in CDC. Inputs include the reset sources, which domains each reset controls, whether assertion and deassertion are asynchronous or synchronous to each clock, reset synchronizer locations, reset sequencing logic, power isolation controls where relevant and DFT mode definitions. The tool then reports reset-domain crossings and reset-specific issues:

- **Reset source characterization:** where does each reset originate, is it a port, register, power controller or combinational logic, and can it glitch?
- **Reset domain membership:** which registers and clock domains are reset by each source; registers without reset are tracked as a separate initialization concern.
- **Cross-domain paths:** signals launched in one reset domain and captured in another, including data, valid/ready controls, clocks and resets themselves.
- **Synchronization and sequencing:** whether a crossing is protected by a reset synchronizer, isolation, protocol or reset sequencing, and whether the protection matches the mode where the reset is active.
- **Reset tree structure:** combinational logic in reset distribution, reset muxes, test bypasses, polarity inversions and reset gating that could glitch or create a mode not analyzed.
- **Waivers and mode coverage:** every reset-domain crossing that is not fixed by design needs a reviewed waiver tied to a specific reset sequence or isolation assumption.

As with CDC, structural clean-up does not replace functional verification. Assertions can check that reset release occurs only after a required sequence, that interfaces remain idle while a peer domain is in reset, that a reset pulse has a minimum width, and that reset synchronizers shift out one clean release per domain. Formal verification can prove reset sequencing properties and check that an interface cannot launch a valid request while the peer is held in reset. At SoC level, include reset from power management and debug logic; those sources often change late in the project and invalidate earlier assumptions.

## X-propagation and initialization verification

### Where unknown values come from

Four-state simulation uses \`0\`, \`1\`, \`X\` and \`Z\`. Hardware does not have an "X" voltage; X is a modeling abstraction meaning "unknown" or "could be 0 or 1". Unknowns enter a simulation from several sources:

| Source | Example | Hardware meaning |
|---|---|---|
| Uninitialized sequential state | Register or memory with no reset and no initialization before first read | Power-up state is undefined; the flop settles to some 0 or 1, possibly different across instances or cycles |
| Undriven net or floating input | Output of a block not connected, or input with no driver | Voltage floats or is determined by leakage/keep circuitry; not a reliable logic level |
| Contention | Two enabled drivers driving different values onto a shared net | Contested electrical node, possible high current and indeterminate logic value |
| Out-of-range selection | Indexing an array or bit-select beyond declared bounds | Result is undefined; in synthesis it may wrap, return X or be optimized based on assumptions |
| Unknown primary or analog input | Uncalibrated sensor, uninitialized memory macro output, unknown testbench value | Real unknown until initialized or qualified by a valid signal |
| Explicit X assignment | \`assign y = 1'bx;\` or \`x\` used as don't-care in RTL | Synthesis may optimize X to 0 or 1; simulation treats it as unknown, causing divergence |
| Wildcard case matching | \`casex\`/\`casez\` treating X or Z bits as matches | Unknown state selects an arbitrary branch instead of being flagged |
| Incomplete reset | Control register resets but data path or auxiliary state does not | First transaction may use stale power-up state even though the block appears reset |

Initialization is a design decision, not just a simulation artifact. Data-path flops that need not be reset may be left without reset to save area or reset-tree load, provided they are only consumed after being written and a \`valid\` bit or protocol condition guarantees that. Control state, valid flags, pointers, state machines and anything that drives an output or handshake must have a defined value after reset. Static and X-propagation checks help confirm that this rule is actually followed.

### X optimism in RTL simulation

RTL simulation is usually optimistic about X: it often resolves an unknown condition to a known value instead of propagating X, so the simulation appears healthy even though hardware could choose the other branch or capture an unknown. Two language constructs are the classic culprits.

First, \`if\` treats an unknown condition as false when selecting the then or else branch. In this block, if \`sel\` is X during reset or startup, the simulation takes the \`else\` branch and drives \`b\`:

~~~systemverilog
// Buggy: sel is not reset, but RTL simulation hides that when sel is X.
module xopt_mux (
  input  logic       clk,
  input  logic       rst_n,
  input  logic       sel,
  input  logic [7:0] a,
  input  logic [7:0] b,
  output logic [7:0] y
);
  always_comb begin
    if (sel)
      y = a;
    else
      y = b;
  end
endmodule
~~~

If \`sel\` is unknown in hardware, the mux output is unknown or at least not guaranteed to be \`b\`. If \`b\` happens to be a safe value in RTL simulation, tests pass and outputs look initialized. In the real chip, \`sel\` settles to whichever value the uninitialized flop or undriven net produces; if that is 1, the downstream logic sees \`a\`, which may be garbage. The fix is either to reset \`sel\` in the clocked process that produces it, or to prove that \`sel\` is always driven to a known value before \`y\` is consumed. If \`sel\` comes from an uninitialized source in another module, an X-propagation mode or lint rule that treats unknown conditions more pessimistically exposes the reliance on \`else\`.

Second, \`casex\` and \`casez\` mask unknown or high-impedance bits in the selector:

~~~systemverilog
// Buggy: casex treats X bits in opcode as don't-care and may match a valid arm.
always_comb begin
  casex (opcode)
    4'b1???: control = CTRL_A;
    4'b01??: control = CTRL_B;
    default: control = CTRL_IDLE;
  endcase
end
~~~

If \`opcode\` is uninitialized \`4'bxxxx\`, \`casex\` matches the first item, so the design enters \`CTRL_A\` instead of reporting an unknown opcode. In hardware, the opcode bits are some unknown mix of 0 and 1 and may match either the first, second or no item depending on the actual values. Use a plain \`case\` with explicit patterns or \`casez\` only where the selector is guaranteed known; if partial decoding is intended, compare an explicit masked field and check the unmasked bits separately. A default arm in \`casex\` does not save you because the X matches a wildcard arm before reaching the default.

A third optimism mechanism is short-circuit or controlling-value logic. In four-state logic, \`0 && X\` evaluates to \`0\` and \`1 || X\` evaluates to \`1\`. This is logically correct when the known value determines the result, but it can hide an unknown input that a lint rule or formal check should still flag. Similarly, a conditional operator with an unknown condition may merge branches bit-by-bit, and some tools have X-propagation modes that model conditional branches more pessimistically so that an unknown condition produces unknown output when the branches differ. X-propagation simulation modes change how conditionals, case statements and other constructs treat X, making RTL simulation behave less optimistically. They do not change silicon; they reveal where the RTL relied on X being resolved in a convenient direction.

Assertions and checkers are a practical complement. SVA's \`$isunknown\` returns true if any bit of an expression is X or Z, so a check can flag X on outputs, control signals or state after reset:

~~~systemverilog
property p_ctrl_known_after_reset;
  @(posedge clk) disable iff (!rst_n)
    !$isunknown({state, grant, busy});
endproperty

a_ctrl_known: assert property (p_ctrl_known_after_reset)
  else $error("X detected on control state after reset");
~~~

Be careful with such assertions in the testbench: if a signal is legitimately unknown before reset or during reset, gate the property with the appropriate reset or valid condition. The purpose is not to ban X everywhere; it is to prove that unknown values never reach logic where they can cause a wrong decision or output.

> **Quick check:** A data register has no reset, and its output feeds a mux selected by a control signal that is also not reset. The RTL simulation prints no X on the output after reset because the control signal is X and the \`if\` takes the else branch, selecting a constant zero. What has the simulation actually proven? **Answer:** Very little. It has proven that the simulator's \`if\` treats X as false. In hardware the unreset control flop settles to 0 or 1; if it settles to 1, the output selects the unreset data register, which may contain arbitrary power-up state. Reset the control path or qualify the output with a valid condition, and rerun with X-propagation checks or assertions to expose the X reliance.

### X pessimism in gate-level simulation

Gate-level simulation is often the opposite of RTL: it can be pessimistic about X. A gate-level mux implemented with Boolean gates may not implement the same X-optimism as an RTL \`if\`, so when the select is unknown, the gate-level output may become X even when both data inputs are the same or when RTL simulation would have picked one branch. This is called X pessimism. It causes false failures in gate-level simulation and can obscure real bugs in a cloud of X warnings.

Typical causes of gate-level X pessimism include:

- **Uninitialized non-reset flops or memories** that RTL simulation initialized via declaration values, initial blocks or a testbench backdoor that is not present at gate level.
- **Clocking and reset arrival differences** in the gate netlist, including reset released asynchronously at gate level but modeled cleanly in RTL.
- **Library cell modeling** where Boolean gates propagate X more pessimistically than the RTL conditional construct, especially around muxes, clock gates and tri-state or isolation cells.
- **One-hot or encoded state** where a state vector has not yet been reset, or a decoded signal has an X on unused encodings, causing a forest of Xs through combinational logic.
- **Simulation options** that pessimistically initialize memories or unknown registers; zero-delay gate simulation with timing checks not disabled can produce Xs from timing violations at startup.

The standard response is not simply to suppress Xs or force registers to zero. First, ensure every control and handshake flop is reset and that reset is released synchronously. Second, initialize testbench memories and external models explicitly where real hardware would have loaded them. Third, use library models and xprop settings appropriate for the flow, and distinguish startup X from functional X. Fourth, add initialization checks and X-propagation analysis at RTL so that control state is known before first use. If a gate-level X persists after those steps, trace its source with waveform values rather than forcing it away; a persistent X on control logic in gate-level simulation often reveals a real reset, initialization or clock/reset-gating bug.

> **Quick check:** A gate-level simulation fails with X on a status output right after reset, while the same test passes at RTL. The status register has a synchronous reset, but the reset in gate-level simulation is released asynchronously. What is the most likely explanation and what should you check first? **Answer:** The RTL model probably released reset cleanly at a clock edge, while the gate-level testbench releases the reset signal asynchronously or the reset synchronizer is missing or bypassed in the netlist. Check that the reset is asserted and deasserted according to the same reset architecture in both simulations, that reset synchronizers survived synthesis and DFT insertion, and that recovery/removal timing is not being violated at startup. Do not solve it by forcing the status register.

## Integrating static verification into the project flow

### Inputs, outputs and reproducibility

Static verification is only as trustworthy as the inputs used for a given report. Make each run reproducible by recording:

- **RTL, netlist or testbench revision** from version control, including generated files and IP versions.
- **File list and include paths**, including macro definitions, parameters and build configuration. A block verified with \`WIDTH=8\` does not prove \`WIDTH=16\` is clean.
- **Clock and reset constraints**, including generated clocks, clock muxes and reset sources, and the tool version that interpreted them.
- **Rule configuration and severity policy**, with the version of the waiver file and any inline pragmas.
- **Tool name and version**, plus any mode flags affecting recognition of synchronizers, X-propagation or DFT modes.
- **Outputs**: reports, summaries, waiver coverage, new-versus-existing findings and the review disposition for blocking items.

If any of these change, the report must be regenerated or the impact explicitly assessed. A common sign-off mistake is to run CDC/RDC once on a block, then change a reset source or add a clock mux at integration and ship the old report as evidence. Another is to generate lint reports with one configuration and synthesize with another.

### Triage: real bug, constraint problem, waiver or tool limitation

Every static finding should land in one of four buckets, with evidence recorded.

| Bucket | Examples | What to do | Evidence to keep |
|---|---|---|---|
| Real design bug | Unsynchronized crossing, missing synchronizer stage, reset release without synchronization, inferred latch, combinational loop, multiple driver | Fix the RTL and rerun; add assertion or regression test if appropriate | RTL change reference, clean rerun, reviewer |
| Constraint or configuration issue | Asynchronous clocks marked synchronous, generated clock missing, wrong parameters, reset source not modeled, black box not abstracted | Fix constraints or run the missing configuration; do not waive the finding until the model is right | Constraint diff, configuration list, report showing expected crossings |
| Intentional exception or scope boundary | Quasi-static configuration, genuinely unreachable branch, third-party block outside scope, protocol-protected crossing | Write a reviewed waiver with justification, owner, scope and expiry or change trigger | Waiver record, protocol or formal evidence, architecture/spec reference, approver |
| Tool limitation or false positive | Custom synchronizer library not recognized, tool misclassifies Gray-coded bus, overly broad rule on generated code | Prefer tool configuration or recognition attributes; if unavailable, narrow waiver with demonstration that the structure is safe | Minimal reproduction, structure proof, tool vendor reference or upgrade plan, waiver |

The triage rule that saves the most trouble is simple: **do not change the design or waive a finding until you have confirmed the tool's model of the design is correct.** If the clock constraint is missing, a "real bug" may be a constraint error. If the reset definition is wrong, thousands of apparent RDC crossings may be noise. Conversely, if the report is clean but a clock was never defined, the clean result is meaningless. Check the model first, then inspect individual findings.

> **Quick check:** A block-level lint run is clean, but at integration a lint warning appears for a parameterized generate block that was never elaborated in the block run. What is the triage bucket and action? **Answer:** Configuration or coverage gap. The block-level report did not analyze the configuration that integration uses. Run lint with the integrated parameter configuration, fix real issues, and add that configuration to the block's regression set so future changes are checked.

### Waivers and sign-off package

Static verification sign-off is an evidence package, not just a clean report. A practical package for a block, subsystem or chip includes:

- **Scope and baseline:** design level, RTL or netlist revision, configurations and modes covered (functional, scan, test, power, bypass), tool versions and constraints versions.
- **Run results:** lint summary by rule and severity, CDC crossing summary by domain pair and disposition, RDC summary by reset domain and disposition, X-propagation and initialization results.
- **Open and fixed issues:** list of real defects found and their resolution, with links to code changes or tickets, so reviewers can see the analysis had teeth.
- **Waiver register:** each waiver with rule or check, exact location, technical justification, evidence, owner, approver, scope and review trigger or expiry.
- **Model and constraint quality evidence:** clock and reset definitions reviewed, synchronizer recognition report reviewed, black-box assumptions listed, DFT and power modes included or explicitly excluded with rationale.
- **Exit criteria and residual risk:** what was required for sign-off, what was waived, what remains untested or out of scope, and who accepted the risk.

Effective static verification metrics measure the health of the process, not just the absence of messages. Useful metrics include the number of unsynchronized crossings (should trend to zero or to approved waivers), the number of waivers and expired waivers, new findings per change, triage turnaround time, constraint coverage across configurations and modes, and the count of real bugs found by static analysis before reaching simulation or silicon. Avoid optimizing for "zero warnings" by suppressing rules; optimize for a reviewed, complete model where every finding is resolved or justified.

> **Quick check:** A team reports "CDC clean" based on a report that covers only functional mode, has 12 wildcard waivers excluding entire modules and has not been rerun since scan insertion. What questions should a reviewer ask before accepting sign-off? **Answer:** Ask for the scan and test-mode CDC analysis, the list of crossings hidden by the wildcard waivers, proof that those modules are outside scope or statically safe, confirmation that the report was generated after scan insertion and any clock/reset changes, and the approval record for each waiver. A clean report is not sign-off evidence if its scope is incomplete or its waivers are unreviewed.

## Static verification across modes, power and integration

### Block-level, subsystem and full-chip scope

A block-level static run is fast and useful, but it sees a simplified world. Clocks and resets are often assumed rather than generated; interfaces are terminated with simple models; IP is wrapped or black-boxed; DFT and power logic are absent or stubbed. Integration adds the structures where the hardest crossings and reset interactions live: clock multiplexers, clock gates, reset controllers, power isolation and retention, scan chains and test controllers. Static sign-off must therefore be performed at each scope where the architecture is real, with a clear statement of what each run covers.

| Scope | What it sees well | What it can miss | Practical rule |
|---|---|---|---|
| Block RTL | Local state machines, FIFOs, counters, handshakes within the block's own clocks and resets, coding bugs | Clocks and resets generated outside the block; crossings through wrappers or memory; mode-dependent clock muxing | Run lint, block CDC/RDC and X checks on every change with all supported parameter configurations |
| Subsystem or cluster | Interactions between IP blocks, shared clocks and resets, wrapper logic, asynchronous bridges between blocks | Top-level clock sources and reset controllers if still abstracted; DFT and power modes if not modeled | Run subsystem CDC/RDC with real clock/reset architecture and list any remaining abstract boundaries |
| Full chip | All clock and reset sources, generated clocks, clock/reset controllers, DFT modes, top-level integration | Analog or PHY internals not modeled; behavior beyond digital scope; custom synchronizer cells if library abstracts are incomplete | Sign off full-chip CDC/RDC with every functional, test and power mode explicitly included or excluded |
| Gate-level netlist | Post-synthesis cells, clock gates, reset trees, scan muxes, synchronizer cells as implemented | Intent, because gate netlist cannot say whether a path should be isolated by protocol | Run netlist lint/CDC/RDC after synthesis and DFT insertion, and compare with RTL results to catch lost synchronizers or attributes |

Black boxes are a recurring source of false confidence. If a macro or hard IP has an asynchronous input or output and the tool treats it as an opaque box with no timing arcs or abstraction, crossings through it disappear from the report. Good practice is to give hard macros abstract models that describe their ports and clock domain relationships, document which interfaces are truly asynchronous and review any crossing that terminates at a black box. The same applies to memories: dual-port memories often sit across clock domains, and their read/write clocks and enables need to be included in the analysis even though the memory array itself is a macro.

### DFT, scan and test-mode crossings

Design-for-test logic deliberately changes clocks, resets and data paths. Scan flip-flops have a scan input mux and a scan enable that can switch the functional state element into a shift register; scan clocks may be separate, and on-chip clock controllers can generate, bypass or divide clocks during test. Static analysis run only in functional mode misses all of the crossings that exist only in scan or test mode, while a naive analysis of scan mode can generate thousands of irrelevant warnings if the tool treats test clocks as independent data domains.

A sound approach is to model each DFT mode explicitly and decide what sign-off means in that mode:

- **Scan shift mode:** scan chains shift data through a test clock. Functional CDC crossings are often bypassed or held, and the scan path itself has its own structural and timing rules. Decide whether CDC analysis in scan mode focuses on reset safety, clock glitches, and edges between test controller and functional domains rather than treating every shift path as a functional crossing.
- **Scan capture mode:** the design captures functional logic values on one or more capture clocks. Scan-enable control and clock-control signals must be safely synchronized to the relevant domains; capture clocks can be generated or gated by OCC logic. Crossings between the test controller and functional clock domains, and resets used during scan, need review.
- **Test and debug modes:** at-speed test, memory BIST, boundary scan and debug logic may add clocks and resets that do not exist functionally. Add them to the mode list, run static checks where they create new crossings, and document any clock/reset path that is active only in test.
- **Reset during test:** scan and BIST may assert reset in patterns or bypass a reset synchronizer. RDC sign-off should cover the reset path in each test mode, and DFT insertion must be checked so it does not create glitchy reset muxing in functional mode.

A common integration mistake is to treat the DFT-inserted scan mux on a synchronizer flop as breaking the synchronizer chain. In reality, the library scan flop includes scan muxing inside the cell, and the functional data path is still flop-to-flop through the synchronizer. If synthesis or DFT tools replace a hand-instantiated synchronizer with a different cell or duplicate a synchronizer chain, the netlist CDC report should confirm recognition. Conversely, if a test mode bypasses the synchronizer deliberately, that must be a reviewed, mode-specific decision with the consequences understood.

> **Quick check:** An SoC's functional-mode CDC report is clean, and scan insertion has just finished. Can the team sign off CDC on the pre-scan report? **Answer:** No. Scan insertion adds scan muxes, clock and reset modes, and test controllers that can create new clock or reset crossings or alter synchronizer cells. Re-run CDC/RDC on the post-DFT netlist or with accurate test-mode constraints, and explicitly document which modes are analyzed. A pre-scan functional report is not evidence for post-scan test modes.

### Low-power structures and static checks

Low-power design adds power domains, isolation cells, retention registers, level shifters and power switches. These structures interact with clock and reset crossings and create their own static verification requirements. The dedicated low-power lesson covers UPF and power-aware simulation in depth; here the focus is the static checks that belong in the same sign-off conversation as CDC and RDC.

A power domain crossing is a path from logic in one supply domain to logic in another. If the source domain is powered down while the destination remains powered, the crossing must be isolated: an isolation cell clamps the signal to a known value before the source loses power. Without isolation, the destination input can float to an intermediate voltage and cause crowbar current or unpredictable logic values. Isolation control itself comes from a power controller or always-on logic and must be asserted at the correct time; it can come from a different clock domain, so its assertion and release may need synchronization. Retention registers save state before power is removed and restore it on power-up; the save and restore sequencing must ensure clocks, resets and isolation controls are in valid states at each step.

Static checks for low-power design include:

- **Power intent consistency:** check that the power intent description (for example UPF) matches the RTL and netlist: every cross-domain signal that needs isolation has an isolation cell, every required level shifter is present, retention is applied to the intended registers, and supply nets and power switches are connected as specified.
- **Isolation enable safety:** isolation enables are static signals during a power transition and may need to be synchronized to the destination clock or driven from always-on logic. Check that isolation is asserted before power-down and deasserted only after the source domain is powered and stable, using static sequencing analysis and assertions.
- **Reset behavior across power domains:** a block coming out of power-down may need a reset sequence before it can participate in transfers. Reset synchronizers and retention restore must be ordered correctly, and resets in an always-on domain should not be released by logic in a powered-down domain.
- **Clock gating and power switches:** clocks feeding a power domain must be gated or stopped before power-down; clock gate controls that cross domains can glitch or violate enable/disable timing. Ensure clock gates and power switches follow approved sequencing and that scan/test modes remain safe.
- **Supply-aware CDC/RDC:** a crossing from an always-on controller to a switchable domain and a crossing from a switchable domain to an always-on domain have different risks. Static analysis should identify supply-domain boundaries along with clock/reset domain boundaries so that a path crossing both is reviewed for both synchronizer and isolation requirements.

> **Quick check:** A status signal crosses from a power-gated accelerator clock domain to an always-on control domain. It already passes through a two-flop synchronizer in the always-on domain. Is CDC clean enough? **Answer:** No. The synchronizer handles metastability, but when the accelerator is powered down its output may float unless isolated, and the always-on domain could sample an unknown or spurious value. Isolation and power sequencing must be verified as well, and the reset/valid semantics of the status signal must make sense across a power cycle.

### Clock and reset architecture checks

Many CDC and RDC defects are really clock or reset architecture defects. Static checks for clock and reset generation catch problems that per-crossing analysis may treat as valid structures.

Clock architecture checks include:

- **Glitch-free clock multiplexers:** a clock mux controlled by a raw enable can switch between clocks and produce a narrow pulse or runt clock. Use a glitch-free clock mux cell or approved structure that breaks before making and synchronizes selects to the respective clocks. Static checks should identify combinational logic in clock paths and mux structures that are not approved cells.
- **Clock gates:** combinational gating (\`clk & enable\`) can glitch; use integrated clock-gating cells that capture enable while the clock is in its inactive phase. Check that gate enables are synchronous to the gated clock domain or properly synchronized, and that test mode has a defined bypass.
- **Generated and divided clocks:** a flop-generated clock or ripple counter produces a clock with uncertain phase and potential glitches. If it is intentional, define it as a generated clock with correct edges and period, and analyze crossings to and from it. Lint tools may flag flop outputs used as clocks unless they are recognized clock-generation cells.
- **Clock used as data:** clocks feeding data inputs, enables or reset pins usually indicate a logic or specification error; they create timing and functional hazards and should be fixed or explicitly justified.
- **Clock-domain crossing through clock control:** a clock enable, mux select or gate control generated in another domain is a crossing and needs synchronization or static qualification appropriate to the clock-control structure.

Reset architecture checks include:

- **Combinational reset logic and reset muxes:** reset nets driven by combinational gates or muxes controlled by asynchronous or cross-domain signals can glitch. Use registered reset sources, approved reset cells and glitch-free test-mode muxes.
- **Reset polarity and naming:** active-low and active-high resets mixed without clear naming invite inverted connections. Lint rules and naming conventions reduce these errors.
- **Reset synchronizer presence and placement:** every domain that receives an asynchronous reset should have a reset synchronizer for synchronous release, and the synchronizer should be instantiated in the destination clock domain.
- **Reset tree and DFT bypass:** test mode often needs to control resets directly. Check the mux structure and ensure the functional path remains glitch-free and the test path is analyzed as a separate mode.
- **Reset recovery and removal timing:** static timing and CDC/RDC tools need correct reset constraints so that release timing is checked or synchronized. An unconstrained reset path can hide a recovery/removal violation.

> **Quick check:** A designer gates a clock with \`assign gclk = clk & enable;\` to save power when a block is idle. Why is this risky even if \`enable\` changes only when \`clk\` is low in simulation? **Answer:** In hardware, \`enable\` propagation delay and skew relative to \`clk\` can cause \`enable\` to change while \`clk\` is high, producing a truncated clock pulse or glitch. Simulation may show ideal zero-delay behavior. Use a proper integrated clock gate that latches enable while the clock is low, or a clock enable pin on the registers, and verify clock-gating cells and controls structurally.

### A worked integration case study

Consider a sensor hub subsystem with four clock domains: a 32 kHz always-on domain for housekeeping, a 50 MHz APB domain for register access, a 200 MHz core domain for packet processing, and a 12 MHz ADC interface clock from an external converter. Resets come from a power-on reset controller and a software-controlled block reset register; each clock domain has a reset synchronizer in RTL. The block-level lint and CDC runs are clean. At subsystem integration, the following findings appear:

| Finding | Report detail | Root cause | Classification | Resolution |
|---|---|---|---|---|
| F1 | ADC sample data 12 bits crosses to core through 12 two-flop synchronizers; flagged as multi-bit incoherent | ADC interface was integrated without a CDC bridge; block-level testbench assumed an internal bridge | Real design bug | Replace bitwise synchronizers with a request/acknowledge snapshot handshake or small asynchronous FIFO; add assertions that sample data is stable while request is pending and constrain the data path |
| F2 | 200 MHz core drives APB register write strobe through a single flop into 50 MHz domain | A single-stage synchronizer was inserted in a wrapper to save area | Real design bug | Use a two-stage synchronizer (or pulse/toggle scheme if the write is an event) and add a hold/ack protocol if more than one cycle of register write is needed |
| F3 | 80 crossings reported between 50 MHz APB and 200 MHz core domains, most with two-flop synchronizers labeled "quasi-static" | These are configuration signals written only before core is enabled, but the tool did not know that | Waiver candidate if protected; otherwise constraint/model issue | Add assertions or a configuration-ready handshake proving the core cannot sample changes while enabled. If software can change them at runtime, they need real synchronization, so review the register spec with the architect and only waive with a sequenced configuration protocol |
| F4 | Reset controller releases APB reset synchronously to \`clk_apb\`, but its input comes from a register in the 32 kHz domain and its deassertion is not modeled in the reset domain analysis | Reset source crosses from 32 kHz to 50 MHz; the APB synchronizer is present but reset-domain tool saw reset generation in the wrong domain | Constraint/model issue plus real bug for 200 MHz core, which had no reset synchronizer | Add per-domain reset synchronizers and model the reset controller as the source; re-run RDC. Verify reset sequencing so core is released only after APB is ready |
| F5 | Clock mux selects between 32 kHz and 50 MHz for a low-power debug block using \`assign clk_dbg = sel ? clk_fast : clk_slow;\` | Combinational clock mux can glitch and create an undefined clock | Real design bug | Replace with a glitch-free clock mux cell or approved structure with synchronized selects, constrain both clocks as generated clocks, and analyze crossings from the debug block in both clock modes |
| F6 | Inferred latch in an idle counter in the 200 MHz core | Missing default assignment in an \`always_comb\` block in a newly added debug feature | Real design bug | Fix the RTL and add a directed lint regression configuration; RTL simulation happened to pass because the counter retained its previous value |
| F7 | Scan-mode CDC report flags scan chain paths between test clock and functional domains as 4,000 crossings | DFT scan flops are modeled as data crossings in scan mode | Scope/model issue, not 4,000 bugs | Define a scan-mode analysis scope appropriate to the flow; review test controller/clock/reset crossings, reset behavior and clock glitch safety; track scan paths under DFT structural rules rather than waiving blindly |
| F8 | Third-party SPI controller IP module has 30 lint warnings | IP is delivered with a delivered configuration and has a vendor lint report | Scope boundary, subject to integration check | Run lint on the integration wrapper and only the IP configuration used; record the vendor report and exclude the IP source from project style rules, but do not suppress warnings on the wrapper or on crossings at the IP boundary |

After fixes and model corrections, the subsystem runs lint on all supported configurations, CDC and RDC with functional, test and low-power modes, and later a post-synthesis netlist run. The final sign-off table shows zero open high-severity lint issues, zero unsynchronized functional crossings, one reviewed waiver for quasi-static configuration protected by a handshake assertion, and a documented decision that scan-chain shift paths are handled by DFT structural checks. Every waiver names the protocol or constraint that makes it safe; none exclude an entire module without review.

> **Quick check:** In the case study, why is F3 treated as a waiver candidate rather than automatically a bug or automatically safe? **Answer:** The signals cross clock domains, so they are only safe if the protocol guarantees they cannot change while the destination samples them. If the register specification allows software to change them at runtime, they need synchronization. If they are written only while the core is disabled and held under reset, the protocol can justify a waiver, but the assumption needs assertions or sequencing evidence and an owner. The structural report alone cannot decide which protocol contract applies.

### Tool landscape and practical strategy

Tool choice is less important than model quality and process discipline. Commercial lint and CDC/RDC platforms provide deep rule libraries, clock/reset graph analysis, synchronization recognition, DFT/power awareness and sign-off reporting. FPGA vendor flows include lint and CDC analysis that understand their dedicated clock management and synchronizer resources. Open-source tools are valuable for fast feedback in CI and for small projects: Verilator's \`--lint-only\` mode catches width, latch, signedness and many synthesis-style issues; synthesis tools such as Yosys have structural checks for loops and multiple drivers; formal tools can prove protocol and X properties. Open-source lint is not a substitute for a production CDC/RDC sign-off flow, and its rule interpretations may differ from the ASIC sign-off tool, so do not treat one as proof of the other.

A practical strategy has three layers:

1. **Fast local feedback:** lint on edited RTL with the project rule set, using a baseline to fail only on new issues. Engineers fix findings while the code is fresh. Parameterized modules are linted with their common configurations.
2. **Block and subsystem CI:** full elaboration, all block parameters, CDC/RDC checks for blocks with multiple clocks or resets, and X-propagation checks where initialization hazards exist. Waivers are version-controlled and reviewed. Reports are archived with the source revision.
3. **Integration and sign-off runs:** full-chip CDC/RDC with every clock, reset, DFT and power mode, then post-synthesis and post-DFT netlist checks. Results are compared against RTL to catch synchronizers or attributes lost in mapping. Sign-off package includes waived crossings, metrics and residual risks.

Finally, keep the rule set and waiver process healthy. Retire stale rules, review wildcard waivers every release, track the number of real bugs static analysis finds so the team sees its value, and give engineers time to triage rather than treating static reports as someone else's queue. Static verification fails when it becomes a last-minute checkbox; it succeeds when it is part of everyday RTL review and integration.

> **Quick check:** A project wants to replace its commercial CDC flow with a single open-source lint tool that reports no warnings. What is the gap? **Answer:** General RTL lint does not perform full clock/reset graph construction, synchronizer recognition, reconvergence analysis, reset-domain analysis, DFT/power mode coverage or sign-off waiver management. The clean lint result says something useful about coding style and local semantics, but it is not CDC/RDC sign-off evidence. Use open-source lint for fast developer feedback and keep a dedicated CDC/RDC methodology for sign-off.

## Common beginner mistakes

1. **Treating RTL simulation as CDC verification.**
   What people do: the block passes thousands of random tests with two clocks running, so the team assumes the crossings are fine and skips static CDC analysis.
   Why it breaks: RTL simulation does not model metastability, per-bit skew or setup/hold violations. A bitwise synchronizer on a binary bus looks perfectly coherent in simulation because every bit is delayed by the same number of simulation cycles. Two asynchronous clocks run on one event queue, so narrow pulses may be sampled differently than in silicon and clock domains never really drift.
   The fix: run structural CDC analysis on every multi-clock design, starting at block level and repeating at integration and post-synthesis. Use simulation to verify crossing protocols (handshake stability, FIFO flags, pulse spacing), not to prove synchronizer safety.

2. **Synchronizing a multi-bit bus with one two-flop synchronizer per bit.**
   What people do: a 32-bit status or data bus crosses from clock A to clock B, and the engineer inserts two flops on each bit, believing every bit is now safe.
   Why it breaks: each bit can resolve on a different destination cycle because of metastability resolution differences and routing skew. The destination can read a value that never existed in the source domain, such as a mix of old and new counters or configuration fields, and different logic in the destination can see different snapshots.
   The fix: use a coherency-preserving scheme: Gray-coded pointers for monotonic counters and FIFO pointers, a request/acknowledge handshake with held data for occasional words, an asynchronous FIFO for streams, or a protocol that guarantees stability and sampling time. Add static checks and protocol assertions to confirm the scheme.

3. **Thinking a false path or asynchronous clock group fixes a crossing.**
   What people do: timing analysis or a warning complains about a path between clocks, so the engineer adds \`set_false_path\` or puts the clocks in asynchronous groups and considers the issue resolved.
   Why it breaks: SDC false-path and clock-group constraints remove timing checks; they do not insert synchronizers or prevent metastability. Worse, a false path on a synchronized multi-bit bus removes the skew control the protocol depends on, allowing implementation to route bits with large relative delay and causing incoherent captures.
   The fix: separately declare which clocks are asynchronous, verify that every crossing has a safe structural scheme, and apply appropriate skew or maximum-delay constraints on synchronized buses and handshake data paths. Use false paths only where the path is genuinely irrelevant and reviewed, not as a substitute for CDC design.

4. **Getting the synchronizer structure subtly wrong.**
   What people do: add combinational logic before the first synchronizer flop, insert a gate or extra fanout between the two synchronizer stages, add a third "cleanup" flop if one is suspected of metastability, or share one synchronizer between unrelated signals.
   Why it breaks: combinational logic before the first stage can glitch and create false events. Logic or fanout between stages reduces the metastability resolution time and can cause the second flop to sample a still-unstable value. Sharing a synchronizer merges independent events, loses information and creates coupling between unrelated controls.
   The fix: drive the first synchronizer flop's data pin directly from a registered source-domain signal or a clean port, keep the first stage driving only the second stage, and place the stages adjacent with skew controlled. Register combinational logic in the source domain before synchronizing. Use a separate synchronizer per independent bit or the proper multi-bit scheme.

5. **Assuming a toggle or two-flop synchronizer can carry arbitrary pulse rates.**
   What people do: use a toggle synchronizer for a fast event stream, feed a one-cycle pulse directly into a two-flop synchronizer, or stretch a pulse with combinational logic to make it "visible" to a slow clock.
   Why it breaks: a pulse shorter than the destination period can be missed entirely, and two source pulses can toggle a signal back before the destination observes the first, effectively canceling events. Combinational pulse stretching can glitch and depends on delays that vary with process, voltage and temperature.
   The fix: choose the crossing based on event rate and semantics. For infrequent events, use toggle or request/acknowledge with a busy signal that prevents another event until acknowledged. For frequent events, use a counter or asynchronous FIFO so events are queued or counted. Verify rate and spacing assumptions with assertions.

6. **Forgetting that reset deassertion is a crossing.**
   What people do: distribute an asynchronous reset directly to every flop in several clock domains, or synchronize the reset to one clock and use it everywhere, reasoning that reset is held long enough during simulation.
   Why it breaks: asynchronous reset deassertion near a clock edge violates recovery/removal timing, can make flops metastable and can cause different flops in the same domain to leave reset on different cycles. A reset synchronized to clock A is not synchronized to clock B. State machines, FIFOs and handshakes can start from inconsistent states when one side leaves reset before another.
   The fix: use a reset synchronizer per destination clock domain with asynchronous assertion and synchronous deassertion, check the reset distribution tree for glitches, and design a reset sequence that releases related domains in a safe order. Run RDC analysis with real reset sources, modes and sequencing.

7. **Resetting only one side of an interface or assuming shared clocks prevent RDC.**
   What people do: allow block A to reset independently while block B keeps running, reset only the write side of a FIFO, or conclude there is no RDC because both blocks use the same clock.
   Why it breaks: data, request/valid signals and pointer states from the reset domain can change or become invalid while the peer is still sampling them. The peer can capture reset values as valid data, hang in a handshake, read stale FIFO entries or misinterpret a reset pointer as an empty/full condition. Shared clocks do not help when reset domains differ.
   The fix: define which resets can assert independently and design coordination: reset both sides together through a sequencer, isolate or gate interfaces during reset, add reset-tolerant protocol logic, and place reset-domain crossings in the RDC analysis. Test partial reset scenarios explicitly in simulation with assertions.

8. **Silencing lint instead of fixing or triaging it.**
   What people do: disable noisy rules globally, add blanket waivers for a whole module or file, exclude generated and third-party files together with the integration wrapper, or pipe lint output through a filter that hides warnings.
   Why it breaks: global suppressions also hide real bugs in future code and erase the evidence needed for review. Wildcard waivers grow silently with new signals and become stale as the RTL changes. Turning off a rule because one finding was noisy often disables a detector for width, signedness, latches or X hazards across the whole project.
   The fix: keep safety rules enabled, fix real issues, scope exemptions narrowly to generated or vendor code with documented rationale, and waive individual reviewed exceptions with owner, approver, scope and expiry. Gate new code against a baseline so warning debt cannot grow.

9. **Relying on X optimism and wildcard case constructs.**
   What people do: leave control registers uninitialized, use \`casex\` or \`casez\` to simplify decoding, assign X as a don't-care in RTL, or assume that because RTL simulation shows a clean value after reset the hardware will too.
   Why it breaks: an \`if\` on an X condition takes the else branch in RTL simulation, hiding that hardware may take the other branch. \`casex\` treats X bits as wildcards, so an unknown opcode can match a valid arm instead of reaching the default. X assignments simulate as unknown but synthesize to convenient 0 or 1 values, producing a netlist that differs from RTL. Unreset control signals can point datapaths at arbitrary state after power-up.
   The fix: reset all control and handshake state, qualify unreset datapaths with valid signals, replace \`casex\` with explicit \`case\` matching, remove X assignments from synthesizable RTL, run lint X rules and X-propagation checks, and add \`$isunknown\` assertions for critical outputs. Review gate-level X sources instead of force-initializing them away.

10. **Running static checks only in one mode, at one scope or once.**
    What people do: run block-level CDC once before integration, check only functional mode, skip post-synthesis netlist checks, ignore low-power isolation crossings or forget DFT scan modes and new clocks and resets added late in the project.
    Why it breaks: integration adds clock muxes, generated clocks, reset controllers, DFT logic and power structures. Synthesis and DFT can replace, optimize or bypass synchronizer cells. Power-down can leave a synchronizer input floating if isolation is missing. A block-level report cannot prove top-level clock/reset behavior because the real sources and modes were not present.
    The fix: define the static verification scope for each stage and mode, rerun on integration and post-synthesis/post-DFT netlist, include clock muxes, generated clocks, reset sources, power isolation and test modes in constraints, and record which configurations and modes are covered by the sign-off package.

11. **Fixing width or signedness warnings with blind casts.**
    What people do: slap \`$unsigned\`, \`$signed\`, an integer cast or a narrower width on an expression until the warning disappears, without checking the value ranges and arithmetic behavior.
    Why it breaks: casts change how values are interpreted and can make a comparator or adder wrong even though the message is gone. Truncation may still discard meaningful bits; sign extension can turn a negative delta into a huge positive value; a cast can hide a parameter mismatch that appears only in another configuration.
    The fix: understand the intended numeric range and signedness, widen or explicitly slice at the natural boundary, and make conversions explicit. Add assertions that check the range and overflow behavior for critical arithmetic, and run lint on all parameter configurations that change widths or port connections.

12. **Treating zero warnings or a single number as sign-off.**
    What people do: report "lint clean, CDC clean" from a single aggregate number without showing waivers, modes, constraints, real bugs found or the scope that was analyzed, and pressure engineers to reduce warning counts by any means.
    Why it breaks: metrics without scope and waiver visibility reward suppression and hide whether the checks actually exercised the design. A clean report over a partial model, one mode or an old RTL revision creates false confidence; a team may be afraid to report real findings because the number is treated as a performance score.
    The fix: sign off on a package that states scope, configurations, modes, constraints, tool versions, resolved bugs, waiver register and residual risk. Track useful metrics such as open unsynchronized crossings, expired waivers, constraint coverage and real defects found, and make it safe to raise and fix findings rather than hide them.

## Practice exercises

### Exercise 1: Triage a lint and static verification finding list

For each finding below, classify it as one of: real design bug, constraint or configuration issue, intentional exception requiring a waiver, tool limitation or false positive, or scope boundary. State the evidence you would collect and the action you would take.

| # | Finding | Context |
|---|---|---|
| L1 | Width truncation: a 16-bit addition is assigned to a 12-bit address output | The module generates an end address for a transfer; the specification says requests crossing the 4 KB boundary must wrap within the window and assert a boundary flag |
| L2 | Mixed signed and unsigned comparison between \`delta\` (signed 12-bit) and \`limit\` (unsigned 12-bit) | \`delta\` is an offset that can be negative; \`limit\` is a positive window size |
| L3 | Latch inferred for \`ready\` in an \`always_comb\` block | The \`always_comb\` block sets \`ready = 1\` only when \`enable && !full\` and has no default assignment |
| L4 | Blocking assignment used for a register in an \`always_ff\` block | A three-stage pipeline shifts data through nonblocking assignments except one intermediate register written with \`=\` |
| L5 | \`casex\` used to decode a 4-bit opcode with masks such as \`4'b1???\` | \`opcode\` comes from an uninitialized register in the block and can contain X after reset |
| L6 | Unused input \`test_mode\` reported by lint | The block has a \`generate\` branch that uses \`test_mode\` only when \`DFT_EN = 1\`; the lint run used the default \`DFT_EN = 0\` configuration |
| L7 | 40 style and signedness-extension warnings in a vendor-supplied SPI controller source | The IP is delivered as-is with a vendor lint report; the integration wrapper around it is project RTL |
| L8 | Lint rule "combinational case missing default" fires on a 2-bit state \`case\` that lists all four encodings explicitly | The enum has exactly four values, all four are listed, and the state variable is reset to a legal value; the project rule requires a default on every case |
| L9 | CDC report lists 18 unsynchronized crossings from \`clk_cpu\` to \`clk_per\`; the timing constraint file puts both clocks in asynchronous groups and contains a false path between them | The block uses a two-flop synchronizer on only 2 of the 20 crossing signals; 18 crossings go directly from source flops to destination logic |

**Hint:** Distinguish a missing check or bad constraint from a waived exception. A false path is not a fix. A warning can be a real bug, a configuration artifact or a rule-policy disagreement.

**Solution:**

| # | Classification | Evidence and reasoning | Action |
|---|---|---|---|
| L1 | Real design bug (or specification conflict to resolve) | The 12-bit output discards the top bits of the addition. If wrap is required, it must be explicit and the boundary flag must detect the carry; currently the flag logic cannot see the dropped bit unless it recomputes the full sum | Keep the full 17-bit result, derive wrap and boundary flag from the carry, slice the low 12 bits explicitly, and add a directed test for addresses near the window top |
| L2 | Real design bug | Mixed signed/unsigned comparison converts the signed \`delta\` to unsigned, so negative offsets become large positive values and can compare as exceeding the limit | Extend both operands to a common signed width, convert \`limit\` with explicit signed zero-extension, compare, and add assertions or tests for negative offsets and limit boundaries |
| L3 | Real design bug | \`ready\` retains its previous value when the condition is false, inferring a latch in synthesis. RTL simulation may appear to work if \`ready\` happened to be set before | Assign \`ready = 1'b0\` by default before the condition, keep the complete assignment in one \`always_comb\`, and add a lint regression that fails on inferred latches |
| L4 | Real design bug | Blocking assignment in a clocked block makes the pipeline stage order-dependent and can simulate differently from the mapped flops; it is a race hazard if another process reads the register | Change the assignment to nonblocking, verify the pipeline latency, and check that the variable is not written by any other process |
| L5 | Real design bug | \`casex\` treats X and Z in \`opcode\` as don't-care, so an unknown opcode can match a valid decode arm and enable an operation instead of remaining inactive or flagging an error. The uninitialized source register makes this reachable | Reset or otherwise initialize the opcode source, replace \`casex\` with a plain \`case\` or explicit controls that do not wildcard X, add a default that produces a safe known value and flags invalid opcodes, and add an X-propagation check |
| L6 | Configuration issue | The lint run did not elaborate the \`DFT_EN = 1\` generate branch. Waiving the finding would leave that branch unchecked | Run lint with \`DFT_EN = 1\` as part of the configuration matrix, fix any real findings in that branch, and confirm no unused-input warning remains in the configuration where it is used |
| L7 | Scope boundary with conditions | Vendor IP is delivered and has its own lint report, but its integration wrapper and the crossings at its boundary are project responsibility | Exclude the vendor IP source from project style rules only if the IP revision and vendor report are recorded; run lint on the wrapper and integration, review the vendor report for safety issues, and document the boundary |
| L8 | Tool limitation or rule-policy false positive | The 2-bit \`case\` lists all four encodings, so it is functionally complete for a known 2-bit selector. The project rule sets a stricter style requirement than correctness needs | Add a reviewed waiver if the rule is intentionally strict for future enum growth, or add a defensive \`default\` that assigns safe values and flags an illegal-state condition; do not apply a file-wide suppression. Prefer adding the default if it does not introduce inaccessible dead code concerns |
| L9 | Real design bugs plus constraint misuse | The false path and asynchronous group removed timing checks but did not create synchronizers. The CDC report shows 18 unsynchronized crossings from source flops directly into destination logic, which is a real metastability hazard | Fix each crossing with an appropriate synchronizer or protocol scheme, correct constraints to declare clock relationships without treating paths as magically safe, add any bounded-skew constraints needed for multi-bit paths, and rerun CDC until only approved exceptions remain |

### Exercise 2: Find and fix the lint hazards in a priority arbiter

The following module is a four-request priority arbiter with a simple busy flag and an accumulator. It passes a basic smoke test in RTL simulation but has several lint and synthesis hazards. Identify every issue you can, classify why it matters, and rewrite the module so that it is free of those hazards. Assume \`req\` is intended to be a known 4-bit vector when sampled, and that the module has a synchronous active-low reset.

~~~systemverilog
module arbiter_lint_bug (
  input  logic       clk,
  input  logic       rst_n,
  input  logic [3:0] req,
  input  logic [7:0] weight,
  output logic [3:0] gnt,
  output logic [3:0] grant_idx,
  output logic       busy
);
  logic [2:0] state;
  logic [7:0] total;

  always_comb begin
    casex (req)
      4'b1???: grant_idx = 4'd0;
      4'b01??: grant_idx = 4'd1;
      4'b001?: grant_idx = 4'd2;
      4'b0001: grant_idx = 4'd3;
    endcase
    if (|req)
      gnt = (1 << grant_idx);
    busy = (state != 3'd0);
  end

  always_ff @(posedge clk) begin
    if (!rst_n)
      state = 3'd0;
    else if (|req) begin
      state = 3'd1;
      total = total + weight + 1'b1;
    end
  end

  assign busy = (state != 3'd0);
endmodule
~~~

**Hint:** Look for constructs that mask X, assignments missing on some paths, multiple drivers, blocking assignments in a sequential block, uninitialized state and width or sizing surprises in the grant logic.

**Solution:**

The module contains the following hazards:

1. **\`casex\` masks unknown request bits.** An X in \`req\` can match a priority arm, so an unknown request can grant a client. The partial patterns also make the priority behavior depend on wildcard matching. Replace with a plain priority structure that does not treat X as a match; if the inputs can be unknown, add an assertion or X-propagation check.
2. **Incomplete \`case\` assignment creates a latch for \`grant_idx\`.** When \`req == 4'b0000\`, none of the case items match and \`grant_idx\` retains its old value. The default at the top fixes it.
3. **\`gnt\` is assigned only when \`|req\` is true, creating a latch.** When there is no request, \`gnt\` must be driven to a known value, normally zero.
4. **Width mismatch in \`gnt = (1 << grant_idx)\`.** The unsized literal \`1\` is a 32-bit integer; the shift result is assigned to a 4-bit bus and lint flags the truncation or width mismatch. Use a 4-bit one-hot base such as \`4'b0001\` shifted by \`grant_idx\`, or a decoded assignment.
5. **\`busy\` is multiply driven.** It is assigned in the \`always_comb\` block and again by the continuous \`assign busy = ...\`. Give it a single driver, preferably the continuous assignment from \`state\`.
6. **Blocking assignments in \`always_ff\`.** \`state\` and \`total\` are written with \`=\` inside a clocked process. Use nonblocking assignments so pipeline and state behavior match flop semantics and avoid races with other readers.
7. **\`total\` is not reset and is read-modify-written.** It starts as X in simulation, so the first accumulation produces X, and after reset it may contain power-up garbage in hardware. Reset \`total\` to zero in the reset branch. Its addition can also overflow 8 bits; if overflow matters, widen the accumulator and handle saturation or a wrap flag explicitly. The original port list does not expose \`total\`, so the example can keep it internal but should still define its overflow behavior or expand it to 9 bits.
8. **Reset is synchronous but has no explicit reset style issue beyond that.** The design uses \`rst_n\` as a synchronous reset in \`always_ff\`; that is legal, but if this block is expected to receive an asynchronous reset from the top level, a reset synchronizer and a consistent synchronous or asynchronous-assert style should be reviewed. In the rewrite below the synchronous style is kept so the lint issues are the focus.

A corrected version is:

~~~systemverilog
module arbiter_lint_fixed (
  input  logic       clk,
  input  logic       rst_n,
  input  logic [3:0] req,
  input  logic [7:0] weight,
  output logic [3:0] gnt,
  output logic [3:0] grant_idx,
  output logic       busy
);
  logic [2:0] state;
  logic [8:0] total;   // one extra bit to observe overflow if needed

  always_comb begin
    gnt       = 4'b0000;
    grant_idx = 4'd0;

    if (req[0]) begin
      gnt       = 4'b0001;
      grant_idx = 4'd0;
    end else if (req[1]) begin
      gnt       = 4'b0010;
      grant_idx = 4'd1;
    end else if (req[2]) begin
      gnt       = 4'b0100;
      grant_idx = 4'd2;
    end else if (req[3]) begin
      gnt       = 4'b1000;
      grant_idx = 4'd3;
    end
  end

  always_ff @(posedge clk) begin
    if (!rst_n) begin
      state <= 3'd0;
      total <= 9'd0;
    end else if (|req) begin
      state <= 3'd1;
      total <= total + {1'b0, weight} + 9'd1;
    end
  end

  assign busy = (state != 3'd0);
endmodule
~~~

The corrected module drives \`gnt\` and \`grant_idx\` to defined values on every path, avoids wildcard X matching, has a single driver for \`busy\`, uses nonblocking assignments in the sequential process with a defined reset for both state variables, and makes the accumulator width explicit. If \`req\` can be unknown at runtime, add an assertion at the boundary such as \`assert property (@(posedge clk) disable iff (!rst_n) !$isunknown(req))\` in a checker module or bind file; the RTL should not rely on \`casex\` to define behavior for unknown inputs. Also note that \`total\` is not an output; if it is debug state, mark it appropriately or remove it if unused, because an unused accumulator may itself generate lint findings.

### Exercise 3: Deep CDC review of a counter and event crossing

Review the following two-clock module. Identify at least six CDC or reset-related issues, explain what can go wrong in silicon even though RTL simulation looks clean, and propose a corrected architecture with the constraints and assertions you would require for sign-off.

~~~systemverilog
module cdc_review (
  input  logic       clk_a,
  input  logic       rst_a_n,
  input  logic       clk_b,
  input  logic       rst_b_n,
  input  logic       start_a,
  input  logic [3:0] value_a,
  output logic [3:0] count_b,
  output logic       done_b,
  output logic [3:0] captured_b
);
  logic [3:0] count_a;
  logic [3:0] count_meta, count_sync;
  logic       start_toggle;
  logic       start_meta, start_sync, start_sync_d;

  always_ff @(posedge clk_a or negedge rst_a_n) begin
    if (!rst_a_n) begin
      count_a      <= '0;
      start_toggle <= 1'b0;
    end else begin
      count_a <= count_a + 4'd1;
      if (start_a)
        start_toggle <= ~start_toggle;
    end
  end

  always_ff @(posedge clk_b or negedge rst_b_n) begin
    if (!rst_b_n) begin
      count_meta   <= '0;
      count_sync   <= '0;
      start_meta   <= 1'b0;
      start_sync   <= 1'b0;
      start_sync_d <= 1'b0;
    end else begin
      count_meta   <= count_a;
      count_sync   <= count_meta;
      start_meta   <= start_toggle;
      start_sync   <= start_meta;
      start_sync_d <= start_sync;
    end
  end

  assign count_b = count_sync;
  assign done_b  = start_sync ^ start_sync_d;

  always_ff @(posedge clk_b or negedge rst_b_n) begin
    if (!rst_b_n)
      captured_b <= '0;
    else if (done_b)
      captured_b <= value_a;
  end
endmodule
~~~

**Hint:** Check each path from each source domain to each destination: single-bit level, pulse or toggle, multi-bit bus, reset. Look at the source protocol for \`start_a\` and \`value_a\`, the reset structure, and whether \`done_b\` is safe to use as an enable or output.

**Solution:**

Issues in the module:

1. **Binary counter crosses bitwise.** \`count_a\` increments as a 4-bit binary counter every \`clk_a\` cycle and crosses through separate two-flop synchronizers on each bit (\`count_meta\`, \`count_sync\`). Multiple bits change on the same source edge, so the destination can sample an incoherent mix of old and new bits, producing a count that never existed in domain A. RTL simulation delays all bits by the same number of cycles and hides the bug. Fix: if the count is only a monotonic status value, convert \`count_a\` to Gray code in domain A, register the Gray bits, synchronize each Gray bit through two flops with bounded skew, and convert Gray back to binary in domain B. If every count or event must be observed reliably, use an asynchronous FIFO or a handshake and accept that status can lag. Add assertions that the Gray bus changes at most one bit per increment.

2. **\`value_a\` is captured without a held-data protocol.** \`captured_b\` samples the input port \`value_a\` when \`done_b\` pulses, but nothing guarantees that \`value_a\` is stable in domain A or that it stays stable while the request crosses into domain B. \`value_a\` may change after \`start_a\` and before the destination captures it; the destination may capture a different value from the one associated with the event. Fix: sample \`value_a\` into a source-domain holding register \`data_a\` on the same \`clk_a\` event that launches the request, and keep \`data_a\` stable until the destination acknowledges capture. Constrain the data path with a maximum-delay or datapath-only constraint so all bits settle before the destination samples them, and assert stability while busy.

3. **\`start_a\` can toggle the event signal more than once per event or faster than the destination can observe.** \`start_toggle\` changes on every \`clk_a\` cycle where \`start_a\` is high, with no rising-edge detection, no busy flag and no acknowledgement. If \`start_a\` is high for two cycles, the toggle changes twice and can cancel; if events arrive faster than domain B can detect, toggles cancel or are missed entirely. Fix: detect a rising edge on \`start_a\` if it is a level, or require a one-cycle pulse and enforce a busy/acknowledge handshake. The source should not accept another event until the destination has acknowledged the previous one, or events should be counted/queued in a FIFO or event counter.

4. **Reset deassertion is asynchronous in both domains.** \`rst_a_n\` and \`rst_b_n\` are used directly as asynchronous resets on flops, so deassertion can violate recovery/removal timing in either clock domain. Different flops in the same domain can leave reset on different cycles, and the synchronizer chains, counter and capture logic can start from inconsistent state. Fix: instantiate a reset synchronizer per clock domain with asynchronous assertion and synchronous deassertion, driven by the top-level reset controller. Use the synchronized resets for all flops in each domain and add recovery/removal timing checks.

5. **Independent resets create reset-domain crossings and protocol hazards.** \`rst_a_n\` and \`rst_b_n\` can assert independently. If domain A resets while domain B is active, \`start_toggle\`, \`count_a\` and \`data_a\` can change or go invalid while domain B is still using them; domain B may see a spurious toggle event, capture invalid data or see a counter jump. If domain B resets while domain A is busy waiting for an acknowledge, the handshake can recover incorrectly. Fix: define a reset sequence at the system level (hold both domains in reset together or hold domain B reset until domain A is ready), or add reset-tolerant protocol logic. Add RDC analysis and assertions that events are not launched while the peer is in reset.

6. **There are no CDC timing constraints or synchronizer placement attributes.** The RTL does not show clock definitions or constraints. For the counter Gray bus and the held data bus, the implementation needs bounded skew/maximum delay; synchronizer stages need placement and don't-touch properties as required by the technology. Without constraints, even a structurally correct handshake can fail because data bits arrive after the destination samples them. Fix: declare \`clk_a\` and \`clk_b\` as asynchronous, mark registers that are part of synchronizers according to the target flow so synthesis does not retime or merge them, constrain crossing data paths to settle within the handshake window, and review the tool's synchronizer recognition report after synthesis and DFT.

7. **\`done_b\` is a combinational pulse and its use should be reviewed.** \`done_b = start_sync ^ start_sync_d\` is generated combinationally from two \`clk_b\` flops. It is safe as an internal synchronous enable if timing closes and it is consumed only in \`clk_b\`, but it is not a clean registered signal for output or for use in another clock domain. It is also one destination cycle wide and will be missed if the destination consumer is not always ready. Fix: register \`done_b\` if it leaves the module or drives asynchronous logic, and use a valid/ready protocol for the capture register if the consumer can stall.

A corrected architecture needs three pieces. First, a reset synchronizer per domain converts the asynchronous top-level reset into a synchronously released reset. Second, a source-domain holding register and toggle handshake carry each event and its 4-bit data coherently. Third, the free-running counter crosses in Gray code if it is needed in domain B. The core handshake, using the \`reset_sync\` module from earlier and assuming \`value_a\` is synchronous to \`clk_a\`, can look like this:

~~~systemverilog
module cdc_handshake_fixed (
  input  logic       clk_a,
  input  logic       clk_b,
  input  logic       rst_a_n,
  input  logic       rst_b_n,
  input  logic       start_a,
  input  logic [3:0] value_a,
  output logic [3:0] captured_b,
  output logic       done_b
);
  logic srst_a_n, srst_b_n;
  reset_sync u_rst_a (.clk(clk_a), .arst_n(rst_a_n), .srst_n(srst_a_n));
  reset_sync u_rst_b (.clk(clk_b), .arst_n(rst_b_n), .srst_n(srst_b_n));

  logic       req_tgl, busy_a, start_a_d;
  logic [3:0] data_a;
  logic       ack_meta, ack_sync;
  logic       ack_tgl_b;
  logic       req_meta, req_sync;
  logic       done_b_r;

  // Source domain: capture data, toggle request, hold until acknowledged.
  always_ff @(posedge clk_a or negedge srst_a_n) begin
    if (!srst_a_n) begin
      req_tgl   <= 1'b0;
      busy_a    <= 1'b0;
      data_a    <= 4'd0;
      start_a_d <= 1'b0;
      ack_meta  <= 1'b0;
      ack_sync  <= 1'b0;
    end else begin
      ack_meta  <= ack_tgl_b;
      ack_sync  <= ack_meta;
      start_a_d <= start_a;

      if (start_a && !start_a_d && !busy_a) begin
        data_a  <= value_a;
        req_tgl <= ~req_tgl;
        busy_a  <= 1'b1;
      end else if (busy_a && (ack_sync == req_tgl)) begin
        busy_a <= 1'b0;
      end
    end
  end

  // Destination domain: synchronize request, capture held data once per toggle.
  always_ff @(posedge clk_b or negedge srst_b_n) begin
    if (!srst_b_n) begin
      req_meta   <= 1'b0;
      req_sync   <= 1'b0;
      ack_tgl_b  <= 1'b0;
      captured_b <= 4'd0;
      done_b_r   <= 1'b0;
    end else begin
      req_meta <= req_tgl;
      req_sync <= req_meta;
      done_b_r <= 1'b0;

      if (req_sync != ack_tgl_b) begin
        captured_b <= data_a;
        ack_tgl_b  <= req_sync;
        done_b_r   <= 1'b1;
      end
    end
  end

  assign done_b = done_b_r;
endmodule
~~~

This module omits the Gray counter and the reset-sequencing logic that would hold both domains reset until safe, but it shows the handshake contract: \`data_a\` changes only when a new event is accepted, \`req_tgl\` changes at the same source edge, \`req_sync\` passes through two destination flops, and the destination captures only when \`req_sync\` differs from its previous acknowledge state. The acknowledge toggle returns through two source flops, and the source will not modify \`data_a\` or toggle \`req_tgl\` again until the synchronized acknowledge matches the request toggle. The data path from \`data_a\` to \`captured_b\` must be constrained so the data bits settle within the synchronizer latency; if the clock ratio or routing makes the two-flop latency too short for the data path, add source-side staging or an extra destination wait cycle before capture rather than weakening the constraint. The reset sequencer must also ensure both domains are out of reset and the destination is ready before \`start_a\` is accepted.

Useful assertions for sign-off include: \`data_a\` is stable while \`busy_a\` is high; \`req_tgl\` only changes when \`busy_a\` is low; \`captured_b\` changes only when the synchronized request differs from the acknowledge; the Gray-coded counter changes at most one bit per increment; and reset releases from each synchronizer are aligned to their clocks. Formal or simulation checks should run with clock ratios near the supported extremes and with partial reset sequences.

### Exercise 4: Diagnose an X-propagation and RDC failure seen only at gate level

A small wake controller and register-decode block pass RTL simulation cleanly but produce an unknown interrupt at gate level after reset release. The relevant code is below.

~~~systemverilog
module wake_reset_bridge (
  input  logic clk_32k,
  input  logic por_n,
  input  logic wake_req,
  output logic apb_rst_n
);
  logic wake_latched;

  always_ff @(posedge clk_32k or negedge por_n) begin
    if (!por_n)
      wake_latched <= 1'b0;
    else if (wake_req)
      wake_latched <= 1'b1;
  end

  assign apb_rst_n = por_n & ~wake_latched;
endmodule

module decode_x (
  input  logic [1:0] op,
  input  logic [7:0] data_in,
  input  logic       clk,
  input  logic       rst_n,
  output logic [7:0] data_out,
  output logic       valid,
  output logic       irq
);
  logic       mode;
  logic [7:0] pending;

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      valid <= 1'b0;
      irq   <= 1'b0;
    end else begin
      valid <= 1'b1;
      irq   <= |pending;
    end
  end

  always_comb begin
    casex (op)
      2'b1?: pending = data_in;
      default: pending = 8'h00;
    endcase
  end

  always_comb begin
    if (mode)
      data_out = data_in;
    else
      data_out = 8'h00;
  end
endmodule
~~~

The \`decode_x\` block is clocked by \`clk_apb\`, and its \`rst_n\` is driven by \`apb_rst_n\` from \`wake_reset_bridge\`. At gate level, \`irq\` goes X shortly after reset release even though RTL simulation shows \`valid\` and \`irq\` as 0 then 1. \`mode\` is set by a configuration write in some tests, but not in the failing test. Identify at least three distinct static verification problems across reset-domain crossing, X optimism, initialization and lint, explain why each is hidden in RTL simulation, and list the fixes and checks you would require.

**Hint:** Look at how \`apb_rst_n\` is generated, how \`mode\` is initialized, how \`casex\` treats unknown \`op\`, and how \`pending\` is computed in relation to \`valid\` and \`irq\`.

**Solution:**

The failure is a combination of reset-domain, X-handling and initialization weaknesses:

1. **Combinational, unsynchronized reset generation and deassertion (RDC and reset integrity).** \`apb_rst_n\` is formed by \`por_n & ~wake_latched\`, with \`wake_latched\` clocked by \`clk_32k\` and the destination flops clocked by \`clk_apb\`. When \`por_n\` rises, \`wake_latched\` may still be 0, so \`apb_rst_n\` goes high asynchronously to \`clk_apb\`; this can violate recovery/removal timing and cause some or all \`decode_x\` flops to leave reset inconsistently or become metastable. When \`wake_req\` later asserts, \`apb_rst_n\` can fall asynchronously to \`clk_apb\`, creating an asynchronous reset assertion in the middle of operation, and the AND gate can glitch if \`por_n\` and \`wake_latched\` change close together. RTL simulation releases \`rst_n\` at whatever time the testbench changes \`por_n\`, usually away from the clock edge, and RTL flops do not model recovery/removal, so the problem is invisible. Fix: generate resets from a reset controller with registered reset controls; give \`clk_apb\` a reset synchronizer for synchronous deassertion and a clean reset distribution; define the wake reset sequence so the APB block enters and leaves reset in a controlled order; and run RDC and reset-tree checks on the post-synthesis netlist.

2. **\`mode\` is uninitialized and read by an \`if\` that treats X optimistically.** \`mode\` has no reset and is not written in the failing test. In RTL simulation \`mode\` is X, so \`if (mode)\` takes the \`else\` branch and \`data_out\` becomes 8'h00; nothing looks wrong. In hardware \`mode\` powers up to 0 or 1; if it is 1, \`data_out\` selects \`data_in\`, and downstream logic may consume an arbitrary value. At gate level the mux implementation may propagate X pessimistically from \`mode\` or from an unknown state, contributing to the X observed. Fix: reset \`mode\` to the documented default in the register block, or gate the output with \`valid\` so uninitialized data is never observed. Run lint for unreset control state, X-propagation checks and assertions that control signals are known after reset.

3. **\`casex\` hides unknown \`op\` values.** \`casex (op)\` with pattern \`2'b1?\` treats X and Z bits in \`op\` as wildcards, so an unknown \`op\` can match the first arm and set \`pending = data_in\` instead of taking the safe \`default\`. If \`pending\` is X or driven from an unknown source during startup, \`irq <= |pending\` can capture X. In RTL simulation with a clean \`op\`, the case looks fine; if \`op\` is X, \`casex\` may match unpredictably compared with hardware. Fix: replace \`casex\` with a plain \`case\` that matches known encodings and sends unknown values to a safe default, and reset or otherwise initialize the source of \`op\`. Add an X-propagation simulation run and a lint rule against \`casex\` in synthesizable RTL.

4. **\`pending\` is computed combinationally from uninitialized data and not qualified before use.** \`pending\` depends on \`data_in\` and \`op\`; \`valid\` is asserted unconditionally after reset release, and \`irq\` is registered from \`|pending\` without checking whether the operation or data is known. Even after fixing \`mode\` and reset, if \`op\` or \`data_in\` can be unknown at startup or during a partial reset, \`irq\` can become X. Fix: qualify \`valid\` and \`irq\` with a known-good condition (for example, only after configuration has completed and a transaction has been accepted), initialize or validate \`data_in\` and \`op\` at their sources, and add \`$isunknown\` assertions on \`valid\`, \`irq\` and \`pending\` during active operation.

5. **The gate-level simulation issue may include X pessimism, but the correct response is not to force it away.** Gate-level mux and reset logic can propagate X more pessimistically than RTL. Before calling it a false failure, the team should check reset release, reset synchronizer presence, DFT insertion effects, cell models and startup initialization. In this case the RTL issues above are real and must be fixed; after fixing them, rerun both RTL with X-propagation checks and gate-level simulation with clean library models. If an X remains, trace it to its source and record whether it comes from legitimate startup state, a library pessimism issue, or a real reset/clock problem.

Fixes to require before sign-off:

- Register and sequence reset generation; add reset synchronizers per clock domain and model RDC modes. Do not drive an asynchronous reset pin from a combinational AND of a slow flop and a power-on reset.
- Reset \`mode\` and every control or handshake register; add lint checks for unreset state and X-propagation runs that model unknown conditionals pessimistically; replace \`casex\` with explicit \`case\` decoding.
- Qualify \`valid\` and \`irq\` with an initialized, known-valid condition, add \`$isunknown\` assertions, and test partial reset and wake-from-reset sequences explicitly.
- Rerun lint, CDC/RDC, X-propagation checks and gate-level simulation after synthesis and DFT insertion, documenting each mode and waiver.

### Exercise 5: Static verification sign-off review and metrics

A subsystem team submits the following static verification summary for a planned tape-out review. The subsystem has three RTL configurations, two functional clock domains, one debug clock added last week, and scan insertion completed after the last static run.

| Area | Summary data |
|---|---|
| Lint | 450 findings after dedup across the current three configurations (not including the debug clock configuration or two recent RTL commits). Disposition: 32 real bugs fixed and rechecked, 120 configuration findings resolved by running missing configurations, 280 style or low-severity findings deferred in a baseline, 6 waivers approved (4 of those expired last week), 12 findings untriaged. |
| CDC | 742 crossings in functional mode: 706 recognized synchronized, 14 waived as "protocol-protected" data buses, 9 open unsynchronized, 13 scan-mode paths not analyzed because scan mode was not enabled. Of the 14 waivers, 3 have no protocol assertions or timing constraint evidence, and 1 is a wildcard waiver that excludes an entire IP module. |
| RDC | 96 reset-domain crossings: 84 verified safe or sequenced, 8 waived, 4 open. Of the 8 waivers, 2 lack reset-sequence evidence and were copied from an earlier project. The report was not rerun after the reset controller change. |
| X-propagation | 3 control registers reported unreset by lint. One was waived with the justification "simulation initializes it to zero." A gate-level simulation failure with X on an interrupt output was dismissed as tool noise without a waiver record. |
| Constraints and model | \`clk_dbg\` was added last week and is not in the SDC. Power isolation pins are not modeled. Functional and scan modes were not both analyzed. |

Answer the following:

(a) Compute the adjudicated closure counts and percentages for lint, CDC and RDC using only valid, evidenced dispositions as closure. State your assumptions about the 280 deferred lint style findings and the 4 expired waivers.

(b) List every blocking issue that prevents sign-off and classify it.

(c) Recommend a go/no-go decision with the minimum set of actions required before sign-off can be reconsidered.

(d) Write five questions the review board should ask about the waiver register and tool scope.

(e) Draft five exit-criteria rows for the subsystem's static verification plan, including criterion, evidence and owner.

**Hint:** Raw totals are not sign-off closure. Expired waivers, unevidenced waivers, untriaged findings, unanalyzed modes and stale reports are open items. For lint, deferred style findings count only if the project's policy explicitly allows a reviewed baseline; state that assumption and keep them visible.

**Solution:**

**(a) Adjudicated closure calculations (with assumptions stated):**

*Lint:* Total findings after dedup = 450. Valid closure = 32 fixed bugs + 120 configuration issues resolved + 280 deferred style items (assumed allowed by the project's reviewed baseline policy; if style baseline items are not accepted, they remain open and closure is lower) + valid waivers. Of 6 approved waivers, 4 expired, leaving 2 valid. So closure = 32 + 120 + 280 + 2 = 434 out of 450 = 96.44%. Open or invalid = 12 untriaged + 4 expired waivers = 16 (450 - 434 = 16). Additionally, the report is stale: it does not cover the two recent RTL commits or the debug clock configuration, so even the 96.44% applies only to an outdated baseline. If the 280 baseline items are not accepted by policy, closure is 154 out of 450 = 34.22%, but for a blocking decision the stale scope and untriaged items already force a rerun.

*CDC:* Total crossings in the reported functional scope = 742. Valid closure = 706 synchronized + (14 waivers - 3 without evidence - 1 wildcard invalid) = 706 + 10 = 716 out of 742 = 96.50%. Invalid or open = 9 open unsynchronized + 3 unevidenced waivers + 1 wildcard waiver + 13 scan-mode crossings not analyzed = 26. The 13 scan paths are outside the reported functional total's denominator in one sense (the report says 742 includes 13 unanalyzed of the 742), so treating them as unresolved is consistent; if they are a separate count outside 742, the total scope is 755 and closure is 716 out of 755 = 94.83%. State the interpretation explicitly. In either case, scan mode has not been analyzed, so the crossing denominator is incomplete.

*RDC:* Total = 96. Valid closure = 84 safe/sequenced + (8 waivers - 2 without evidence) = 84 + 6 = 90 out of 96 = 93.75%. Open or invalid = 4 open + 2 unevidenced/copied waivers = 6. The report is also stale because the reset controller changed after the run.

**(b) Blocking issues and classification:**

- **Stale lint and RDC reports** after recent RTL commits and the reset controller change: model/report validity issue; all results must be regenerated before sign-off.
- **Unanalyzed debug clock (\`clk_dbg\`)** missing from SDC: constraint and scope gap; crossings involving \`clk_dbg\` are unknown.
- **Scan mode not analyzed** in CDC and not modeled in static scope: mode coverage gap; 13 known scan paths are unresolved and DFT insertion may have changed synchronizers or reset structures.
- **12 untriaged lint findings and 4 expired waivers:** open lint issues; each must be triaged or re-waived with current evidence.
- **9 open unsynchronized CDC crossings:** real design defects; must be fixed or have a valid, evidenced waiver.
- **3 CDC waivers without protocol/timing evidence and 1 wildcard IP waiver:** invalid waivers; withdraw and either fix or produce narrow reviewed waivers with evidence.
- **4 open RDC crossings and 2 copied unevidenced RDC waivers:** real reset-domain risk; fix or produce current evidence, and rerun RDC after the reset controller change.
- **Power isolation pins not modeled:** constraint/model gap; power-domain crossings and reset interactions are not covered.
- **Unreset control registers and waiver "simulation initializes it to zero":** invalid waiver and real initialization/X risk; "simulation initializes it" is not a justification because hardware power-up state is unknown and RTL simulation does not prove gate-level behavior.
- **Unexplained gate-level X on interrupt dismissed as tool noise:** uninvestigated failure; needs root-cause analysis and a proper disposition record.
- **Debug configuration lint not run:** configuration coverage gap; new debug logic was not analyzed.

**(c) Go/no-go recommendation:** No-go for sign-off. The current package cannot support a tape-out decision because the reports are stale, required modes and constraints are missing, untriaged issues remain, open design defects exist, and several waivers are invalid. Minimum actions before reconsideration:

1. Freeze or identify the exact RTL revision and update SDC to include \`clk_dbg\`, all clock muxes and generated clocks, and power isolation controls; define functional, debug, scan and low-power modes.
2. Fix the 9 open CDC crossings and 4 open RDC crossings or produce valid, narrow waivers with protocol assertions, timing constraints and evidence; replace or withdraw the wildcard and unevidenced waivers.
3. Triage the 12 lint findings, rerun lint on all configurations including debug and DFT settings, and revalidate or renew the 4 expired waivers.
4. Reset \`mode\` and the other unreset control registers, fix the \`casex\` and initialization issues, investigate and root-cause the gate-level X, and record the resolution.
5. Rerun lint, CDC, RDC and X-propagation checks on the current RTL and post-synthesis/post-DFT netlist, then recalculate closure and audit the waiver register. Sign-off only when every required item is closed or has valid approval and every mode is covered or explicitly out of scope with risk acceptance.

**(d) Waiver audit questions:**

1. For each waiver, what is the exact rule or check, location and crossing or register, and does it match the waiver record without wildcards or whole-module exclusions?
2. What technical evidence proves the item is safe: protocol assertions, formal proof, timing constraint, reset sequence analysis, configuration tie-off or design-owner confirmation?
3. Why is the waiver still valid, and when was it last reviewed? Has the RTL, clock, reset, DFT or power structure changed since approval, and does that invalidate it?
4. Who approved the waiver, and did the approver have the authority and context to assess the risk? Are the owner, approver, scope, RTL revision and expiry/review trigger recorded?
5. What risk remains if the waiver is wrong, and what test, assertion or post-silicon check would detect the failure? For copied waivers, what evidence applies to this project and configuration specifically?

**(e) Example exit-criteria rows:**

| Criterion | Target or condition | Evidence | Owner |
|---|---|---|---|
| Lint | Zero open blocking lint findings on the frozen RTL revision across all supported configurations and debug/DFT modes; all waivers valid and unexpired | Lint report set with configuration list, tool version, baseline and waiver register | Lint owner / RTL lead |
| CDC | Every crossing in every required clock, debug, scan and power mode is either verified synchronized with a recognized structure or covered by an approved, evidenced waiver | CDC reports by mode, clock/reset constraints, synchronizer recognition review, waiver evidence | CDC owner / verification lead |
| RDC | Every reset-domain crossing is verified safe/sequenced or has an approved waiver with reset-sequence evidence on the frozen reset architecture | RDC report, reset architecture and sequence specification, assertions or formal proof | RDC owner / design lead |
| X-propagation and initialization | No unreset control or handshake registers without an approved qualification; X-propagation checks and gate-level X root-cause analysis complete | X-propagation run, lint initialization report, assertions, GLS root-cause record | Design and verification owners |
| Constraints and modes | SDC and static mode definitions cover all clocks, generated clocks, resets, DFT and power modes used in the product; no missing mode on the scope list | Constraint review record, mode checklist, tool model logs | Static verification lead |
| Sign-off package and waivers | Package includes scope, baseline, reports per mode, fixed-bug list, complete waiver register with owners/approvers/expiry and residual risk accepted | Signed sign-off record | Verification manager / project lead |

## Summary

- Static verification analyzes structure and constraints without stimulus; lint finds coding and synthesis hazards, CDC checks clock-domain crossing structures, RDC checks reset-domain crossings, and X-propagation analysis addresses unknown and uninitialized state.
- Static checks are complementary to simulation and formal verification: they catch structural hazards that RTL simulation cannot model, while simulation and formal checks establish that crossing protocols and the overall function behave as specified.
- Clocks and resets are design intent that must be explicitly modeled. False paths and asynchronous clock groups remove timing checks but do not make a crossing safe; constraints, generated clocks, reset domains and modes must be reviewed and versioned with the design.
- Two-flop synchronizers handle single-bit levels, not multi-bit buses or arbitrary pulse streams. Use Gray coding, request/acknowledge handshakes with held data, toggle or pulse synchronizers with rate/ack guarantees, or asynchronous FIFOs according to the data and event semantics.
- Synchronizer structures require clean inputs, no logic between stages, controlled placement and skew, and awareness of metastability resolution and MTBF. Do not assume synthesis will preserve arbitrary synchronizer logic without recognition and constraints.
- Asynchronous reset assertion with synchronous deassertion via a reset synchronizer per destination clock prevents recovery/removal failures. RDC also covers data and control crossing between independently reset domains, reset sequencing, glitch-free reset generation and partial-reset scenarios.
- X optimism in RTL simulation (\`if\` with X, \`casex\`/\`casez\`, X as don't-care), uninitialized state and incomplete reset hide hardware behavior. Gate-level simulation can be X-pessimistic; root-cause X failures instead of forcing or ignoring them.
- DFT, low-power isolation/retention, clock muxing/gating and debug modes add crossings and reset domains. Static analysis must run at integration and on post-synthesis/post-DFT netlists with accurate modes, not only on block-level functional RTL.
- Triage every finding as a real bug, constraint/configuration issue, reviewed exception or tool limitation. Keep safety rules enabled, avoid wildcard waivers, and record exact scope, evidence, owner, approver and expiry for every exception.
- Sign off on an auditable package: frozen revisions, complete constraints and modes, reports, fixed defects, waiver register and residual risk. Zero warnings from an incomplete model is not evidence; a reviewed, complete model with no unresolved items is.

## Interview questions & answers

**Q1. What is the difference between lint, CDC and RDC, and why can't simulation replace them?**
A: Lint checks coding and synthesis hazards such as width mismatches, latches, multiple drivers and illegal constructs. CDC analyzes paths between asynchronous clock domains and verifies synchronizer structures and multi-bit protocols. RDC analyzes paths between independently reset domains and checks reset synchronization, sequencing and reset tree safety. Simulation uses ideal digital logic with no metastability, no per-bit skew and no recovery/removal modeling, so it cannot prove these structural properties; simulation is still needed to verify the functional protocol behavior.

**Q2. Why does a two-flop synchronizer work for a single bit, and why is it not enough for a multi-bit bus?**
A: The first flop may go metastable when sampling an asynchronous signal; the second flop gives it approximately a full destination clock period to resolve to a valid level, greatly improving MTBF. Each bit has its own synchronizer and its own resolution time and routing skew, so bits of a multi-bit value can update on different destination cycles. The destination can then read a mix of old and new bits. Multi-bit values need Gray coding, a handshake with held data, an asynchronous FIFO or another coherency scheme.

**Q3. What is wrong with putting combinational logic before a synchronizer or between its two flops?**
A: Combinational logic before the first flop can glitch when inputs change, and a glitch can be sampled as a valid event by the destination. Logic or fanout between the two synchronizer flops reduces the time available for metastability resolution and can cause the second flop to sample a still-unstable or glitched value. The first stage should be driven by a clean registered source signal, and the first stage should drive only the second stage, with placement and skew controlled.

**Q4. When would you use a Gray-coded crossing, and what assumptions make it safe?**
A: Gray coding is used for monotonic counters or pointers such as asynchronous FIFO pointers, where only one bit changes per increment. That ensures any sampled combination is the previous or next valid value rather than a mix. It requires the source to change by at most one Gray step per increment, source registration of the Gray value, two-flop synchronization of each bit, and constrained skew so all bits settle within the destination sampling window. The destination should treat values as potentially lagging.

**Q5. How does a request/acknowledge handshake transfer multi-bit data safely across clock domains?**
A: The source places data in a holding register, then asserts or toggles a request. The request is synchronized into the destination; after the synchronizer latency the destination captures the held data and returns an acknowledge through synchronizers back to the source. The source keeps the data stable until it receives the acknowledge. The data path itself is not bitwise synchronized; its coherency depends on the protocol and on timing constraints that bound its settling delay relative to the destination capture. Assertions check that data and request remain stable while busy.

**Q6. Why is asynchronous reset deassertion dangerous, and how do you fix it?**
A: Deassertion is a transition from active to inactive reset; if it happens near a clock edge, flops can violate recovery/removal timing, go metastable or leave reset on different cycles. The standard fix is a reset synchronizer per destination clock domain that asserts reset asynchronously (so it works even with the clock stopped) and deasserts synchronously through two or more flops in the destination domain. The reset tree must also be glitch-free, and reset sequencing must be designed for related domains.

**Q7. What is a reset-domain crossing when both blocks share the same clock?**
A: It is a path from logic in one reset domain to logic in another where the resets can assert or deassert independently. Even with a shared clock, resetting the source while the destination runs can change data or control signals asynchronously to the destination's assumptions, produce invalid handshakes, capture reset values as valid data or leave a FIFO pointer inconsistent. Shared clocks do not remove reset-domain risk; coordination, isolation, sequencing or reset-tolerant protocols are required.

**Q8. What is X optimism in RTL simulation, and how do \`if\` and \`casex\` contribute?**
A: X optimism is when RTL simulation resolves an unknown condition to a known value instead of propagating X. An \`if\` whose condition is X takes the else branch in Verilog simulation, hiding the possibility that hardware resolves the condition to true. \`casex\` treats X and Z bits in the selector as don't-care, so an unknown value can match a valid arm instead of the default. Both make RTL tests look clean while the real circuit may behave differently. X-propagation modes, lint rules, resetting control state and \`$isunknown\` assertions expose the reliance.

**Q9. Why can gate-level simulation show X when RTL simulation does not?**
A: Gate-level simulation includes actual mux and gate structures that may propagate X more pessimistically than behavioral \`if\` or case statements, uninitialized non-reset flops and memories, reset or clock network differences, and library cell modeling effects. It may also expose real issues such as missing reset, reset deassertion hazards, DFT changes or X-producing logic. Investigate the source of X and fix real reset/initialization problems rather than blindly forcing registers or initializing memories to hide it.

**Q10. How do DFT and low-power modes affect CDC/RDC sign-off?**
A: Scan and test modes add scan muxes, test clocks, clock controllers, reset bypasses and scan paths that can change synchronizer behavior and create or expose clock/reset crossings. Low-power design adds isolation cells, retention, level shifters and power switches; a signal crossing a power boundary may float when its source powers down unless isolated, and isolation or retention controls can come from another clock domain. Static sign-off must model functional, scan, debug and power modes and rerun after DFT insertion and on the netlist. Block-level functional-mode reports are not sufficient.

**Q11. How do you triage a CDC finding that the tool marks unsynchronized?**
A: First validate the model: are all clocks, generated clocks, clock relationships, resets and modes defined correctly, and are black boxes properly abstracted? If the model is wrong, fix constraints and rerun. If the model is right, inspect the crossing: it may be a real unsynchronized path needing a synchronizer or protocol fix, or an intentional exception such as a quasi-static signal protected by configuration sequencing. Real bugs are fixed; exceptions require a reviewed waiver with evidence, owner, approver, scope and expiry. Never waive the finding based only on the tool's number.

**Q12. What belongs in a static verification sign-off package, and what metrics matter?**
A: The package should state scope and baseline (revision, configurations, modes, tool and constraint versions), include lint/CDC/RDC/X-propagation reports, real bugs found and fixes, waiver register with evidence and approvals, synchronizer recognition and model quality evidence, and residual risks. Useful metrics include unsynchronized crossings, open and expired waivers, mode and configuration coverage, triage turnaround and real defects found. Zero warnings alone is not a metric of quality; a reviewed complete model with all items closed or validly waived is.

## References

- IEEE, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE 1800-2017. Defines \`always_comb\`, \`always_ff\`, \`unique\`/\`priority\`, four-state X/Z semantics, \`casex\`/\`casez\` and assertions used in lint and X-propagation checks. URL: https://ieeexplore.ieee.org/document/8299595.
- IEEE, *IEEE Standard for Design and Verification of Low-Power, Energy-Aware Electronic Systems*, IEEE 1801-2018. Unified Power Format concepts for power domains, isolation, retention and supply-aware verification referenced in integration and low-power static checks.
- Accellera Systems Initiative, *Unified Power Format (UPF) Standard Resources*. Official UPF standardization page: https://www.accellera.org/downloads/standards/upf (accessed 2027-01-01).
- Clifford E. Cummings, *Clock Domain Crossing (CDC) Design & Verification Techniques Using SystemVerilog*, SNUG Boston, 2008. Practical treatment of metastability, synchronizers, pulse crossing, handshakes and asynchronous FIFO pointers.
- Clifford E. Cummings, *Asynchronous & Synchronous Reset Design Techniques - Part Deux*, SNUG Boston, 2003. Reset synchronizers, asynchronous reset removal hazards and reset distribution guidelines.
- Don Mills and Clifford E. Cummings, *RTL Coding Styles That Yield Simulation and Synthesis Mismatches*, SNUG San Jose, 1999. Classic treatment of constructs such as \`casex\`, blocking assignments, X assignments and incomplete sensitivity that cause simulation-synthesis divergence.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd edition, Springer, 2012. SystemVerilog coding, assertions and verification practice supporting the testbench and assertion examples.
`,
    academic: {
      "prerequisites": [
        "systemverilog-basics",
        "interfaces-clocking-blocks",
        "assertions-sva",
        "verification-planning-signoff"
      ],
      "outcomes": [
        "Explain what lint, CDC, RDC, X-propagation and structural static checks prove, what they miss, and how they complement simulation and formal verification",
        "Configure and triage a lint flow with severity policy, configuration coverage, narrow waivers, baseline gating and reviewer evidence",
        "Identify and fix width, signedness, latch, case, blocking-assignment, combinational-loop, multiple-driver, X-assignment and clock/reset lint hazards",
        "Explain metastability and MTBF, design and review two-flop synchronizers, and choose appropriate crossing schemes for levels, pulses, multi-bit data, Gray counters and asynchronous FIFOs",
        "Analyze CDC reports with accurate clock constraints, synchronizer recognition, reconvergence, glitch hazards and bounded-skew requirements",
        "Design reset synchronizers and resolve reset-domain crossing hazards including asynchronous deassertion, reset sequencing, glitches and partial reset of handshakes and FIFOs",
        "Diagnose X optimism in RTL simulation, X pessimism in gate-level simulation and initialization hazards using lint, xprop runs, assertions and root-cause analysis",
        "Build a reproducible static verification sign-off package covering functional, scan, debug and low-power modes with audited waivers and meaningful closure metrics"
      ],
      "glossary": [
        {
          "term": "Static verification",
          "definition": "Analysis of RTL, netlist or constraints without stimulus; includes lint, CDC, RDC, structural connectivity and X-propagation checks."
        },
        {
          "term": "Lint",
          "definition": "Rule-based analysis of source or elaborated hardware for coding, synthesis and structural hazards such as width mismatches, latches, multiple drivers and combinational loops."
        },
        {
          "term": "Clock domain crossing (CDC)",
          "definition": "A signal path from logic clocked by one clock domain to logic clocked by another asynchronous or unrelated clock domain, requiring a safe synchronization or protocol structure."
        },
        {
          "term": "Reset domain crossing (RDC)",
          "definition": "A path between logic controlled by resets that can assert or deassert independently, requiring reset synchronization, sequencing, isolation or protocol protection."
        },
        {
          "term": "Metastability",
          "definition": "An unstable intermediate output state that can occur when a flop samples a changing input within its setup or hold window; it resolves over time but may cause wrong or inconsistent sampling."
        },
        {
          "term": "MTBF",
          "definition": "Mean Time Between Failures, used for synchronizers to express how often a metastable event could escape resolution; increases exponentially with available resolution time and decreases with clock frequency and data rate."
        },
        {
          "term": "Two-flop synchronizer",
          "definition": "A destination-domain structure where the first flop may go metastable and the second flop samples its output after approximately one destination clock period; suitable for single-bit levels, not multi-bit coherence."
        },
        {
          "term": "Reset synchronizer",
          "definition": "A circuit, usually two or more flops in the destination clock domain, that asserts reset asynchronously and deasserts it synchronously to that clock to avoid recovery/removal violations."
        },
        {
          "term": "Synchronous deassertion",
          "definition": "Releasing an active reset only on a clean edge of the destination clock through a synchronizer so all flops in that domain exit reset consistently and with valid timing."
        },
        {
          "term": "Multi-bit crossing",
          "definition": "A crossing of a bus or word where independent per-bit synchronization can mix old and new bits; requires Gray coding, a handshake with held data, an asynchronous FIFO or another coherency scheme."
        },
        {
          "term": "Gray code",
          "definition": "A binary encoding in which consecutive values differ by one bit, allowing a monotonic counter or FIFO pointer to cross clock domains safely when bits are synchronized with bounded skew."
        },
        {
          "term": "Asynchronous FIFO",
          "definition": "A dual-clock storage structure that decouples producer and consumer using independent read/write pointers, usually Gray-coded and synchronized across domains, with locally computed full and empty flags."
        },
        {
          "term": "Handshake crossing",
          "definition": "A multi-bit crossing protocol in which the source holds data stable, asserts a request, and waits for a synchronized acknowledge before changing the data; request and acknowledge are single-bit synchronized controls."
        },
        {
          "term": "Toggle synchronizer",
          "definition": "A pulse-crossing scheme where each source event toggles a level, the level is synchronized into the destination, and an edge detector creates a destination pulse; requires event spacing or acknowledgement to avoid lost or canceled events."
        },
        {
          "term": "Reconvergence",
          "definition": "A CDC hazard where synchronized copies of the same or related signals recombine in destination logic and can differ for a cycle because of independent synchronizer resolution times."
        },
        {
          "term": "SDC",
          "definition": "Synopsys Design Constraints, the standard constraint format used to declare clocks, generated clocks, clock relationships, timing exceptions and path requirements for timing and static verification."
        },
        {
          "term": "False path",
          "definition": "A timing exception that removes setup/hold checks on a path; it does not insert synchronizers or make a clock-domain crossing functionally safe."
        },
        {
          "term": "Asynchronous clock group",
          "definition": "A constraint declaring that clock groups have no timing relationship; used to stop synchronous timing between unrelated clocks while CDC analysis must still verify every crossing."
        },
        {
          "term": "Combinational glitch",
          "definition": "A transient output transition caused by unequal path delays when multiple inputs change; dangerous before synchronizer inputs, on clock nets and on reset nets."
        },
        {
          "term": "Integrated clock gate",
          "definition": "A library clock-gating cell that captures enables while the clock is in its inactive phase to avoid glitches and runt pulses; preferred over combinational gating of clocks."
        },
        {
          "term": "X optimism",
          "definition": "RTL simulation behavior that resolves an unknown condition to a known value, such as an if on X taking the else branch, hiding behavior that may differ in hardware."
        },
        {
          "term": "X pessimism",
          "definition": "Gate-level simulation behavior where unknown values propagate more extensively than in RTL, often through mux/gate X semantics, uninitialized state or library modeling, causing false failures if not root-caused."
        },
        {
          "term": "X-propagation",
          "definition": "Verification of how unknown values move through logic and affect decisions; checked with specially modeled simulation modes, lint rules, formal analysis and assertions such as $isunknown."
        },
        {
          "term": "Uninitialized state",
          "definition": "Registers, memories or nets that have no defined value after reset or power-up and may contain unknown values when first used."
        },
        {
          "term": "Initialization",
          "definition": "The reset or load behavior that establishes known values in control, handshake and state registers before they influence logic; unreset datapaths must be qualified by valid state."
        },
        {
          "term": "Waiver",
          "definition": "A reviewed, documented decision not to fix or cover a reported static check, with technical justification, evidence, owner, approver, scope and expiry or review trigger."
        },
        {
          "term": "Black box",
          "definition": "A macro, memory or IP block treated as opaque by analysis; improper black-boxing can hide crossings or structural issues and requires accurate abstract models."
        },
        {
          "term": "DFT and scan mode",
          "definition": "Test modes such as scan shift, capture and BIST that add test clocks, reset controls and muxes; they must be explicitly modeled in CDC and RDC analysis."
        },
        {
          "term": "Isolation cell",
          "definition": "A low-power cell that clamps a signal from a power-gated domain to a known value so the destination does not sample a floating input when the source powers down."
        },
        {
          "term": "Constraint model",
          "definition": "The complete set of clock, generated-clock, reset, mode, black-box and timing constraints used by static analysis; report validity depends on this model matching the design."
        }
      ],
      "quiz": [
        {
          "id": "static-verification-lint-cdc-rdc-q1",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "Why can a bitwise two-flop synchronizer on a multi-bit binary counter pass RTL simulation but be unsafe in silicon?",
          "options": [
            "RTL simulation does not check that two flops exist on each bit",
            "RTL simulation does not model per-bit metastability resolution differences and skew, so it delays all bits equally and shows coherent values",
            "Multi-bit buses can only be synchronized with three flops per bit",
            "The counter cannot increment in RTL simulation while the destination clock is running"
          ],
          "answer": 1,
          "explanation": "Each bit synchronizer can resolve on a different destination cycle and routing skew differs per bit. Simulation applies the same two-cycle delay to all bits, so it hides the incoherent sampling hazard and only static CDC catches it."
        },
        {
          "id": "static-verification-lint-cdc-rdc-q2",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "A 16-bit configuration word is occasionally updated in a slow clock domain and consumed in a fast clock domain. Which crossing scheme is the best fit?",
          "options": [
            "Two-flop synchronizers on each of the 16 bits",
            "A combinational pulse stretcher followed by one flop",
            "A request/acknowledge handshake with the data held stable in a source register until acknowledged",
            "A `casex` decoder in the destination domain"
          ],
          "answer": 2,
          "explanation": "An arbitrary configuration word is not monotonic Gray-coded data, and bitwise synchronizers can mix old and new bits. A held-data handshake with synchronized request and acknowledge preserves coherency, with timing constraints on the data path."
        },
        {
          "id": "static-verification-lint-cdc-rdc-q3",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "What is the purpose of a reset synchronizer in a destination clock domain?",
          "options": [
            "Assert reset asynchronously so it works without a clock, and deassert it synchronously to the destination clock",
            "Assert reset synchronously and deassert it asynchronously for faster recovery",
            "Synchronize all multi-bit data buses crossing the reset domain",
            "Replace the need for clock-domain crossing analysis on reset signals"
          ],
          "answer": 0,
          "explanation": "A reset synchronizer asserts reset asynchronously; flops clear even with the clock stopped. Release is shifted through destination-clock flops so recovery/removal timing is respected and flops leave reset on a clean edge."
        },
        {
          "id": "static-verification-lint-cdc-rdc-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "Adding a false path or asynchronous clock group between two clocks makes all signal crossings between them safe.",
          "answer": "False",
          "explanation": "A false path or clock group removes normal timing checks; it does not insert synchronizers, prevent metastability or keep multi-bit data coherent. Crossings still need structural CDC analysis and protocol/timing constraints."
        },
        {
          "id": "static-verification-lint-cdc-rdc-q5",
          "type": "short",
          "difficulty": "beginner",
          "question": "What term describes RTL simulation resolving an unknown condition to a known value, such as an if with an X condition taking the else branch?",
          "answer": "X optimism",
          "explanation": "X optimism hides unknown-state behavior in RTL simulation because the simulator selects a convenient branch; xprop simulation, lint rules and assertions help reveal the reliance."
        }
      ],
      "labs": [
        {
          "id": "static-verification-lint-cdc-rdc-lab1",
          "title": "Build a lint flow, fix real hazards and triage a multi-configuration block",
          "prompt": "Choose a small parameterized RTL block with at least two configurations (for example an arbiter, FIFO controller, register file or APB peripheral) and create or deliberately seed at least eight lint hazards spanning width truncation, signed/unsigned comparison, inferred latch, incomplete case, blocking assignment in a sequential block, multiple drivers, combinational loop or X/casex usage. Set up a lint flow using an available linter or simulator lint mode, define a project rule policy with blocking versus nonblocking rules, and run the block in at least two parameter configurations. Triage every finding into real bug, configuration issue, reviewed waiver or tool limitation. Fix all real bugs and add assertions or directed tests that would catch the hazards. Create a waiver register template and one valid waiver for an intentional exception (such as a guarded third-party or generated-code warning) with rule, exact location, justification, evidence, owner, approver, scope and expiry. Produce a final lint report and baseline policy showing zero open blocking findings across all configurations.",
          "starter": "// Parameterized RTL block or seeded hazards\n// Lint configuration and rule severity policy\n// Baseline and waiver register template\n// Triage table: finding, rule, location, config, disposition, evidence, owner\n// Tests and assertions proving the fixed logic behaves correctly",
          "expectedOutcome": "A reproducible lint flow that elaborates and checks at least two configurations. Every seeded hazard is identified, classified correctly and either fixed with an explanation or appropriately dispositioned; real bugs are not waived. The fixed RTL passes lint with zero open blocking findings, and the waiver register contains at least one properly scoped, reviewed waiver that does not suppress whole files or rule categories. Assertions or tests demonstrate the functional behavior of the repaired logic. The report records tool version, revision, configurations and rule config.",
          "solutionOutline": "Start with a policy that treats correctness and synthesis-safety rules as blocking and separates style findings. Elaborate each configuration separately; several hazards such as unused DFT ports or width-dependent generate branches appear only in one configuration. Reproduce and triage every finding before editing: classify width truncation, signedness, latch, case and multiple-driver findings as real bugs when they affect hardware behavior; fix them at the source using explicit widths/signed extensions, default assignments, plain case with default, nonblocking sequential assignments and single drivers. Replace casex with explicit case decoding. For each fix, add a directed or random test and an assertion where practical. Scope any waiver to the exact item with technical justification and expiry. Re-run lint across all configurations and compare to baseline; record the final clean report and triage table in the sign-off package.",
          "rubric": [
            {
              "criterion": "Lint flow and policy run reproducibly on at least two elaborated configurations with tool version and revision recorded",
              "weight": 20
            },
            {
              "criterion": "All seeded lint hazards are found and correctly classified with evidence; real bugs are fixed rather than waived",
              "weight": 25
            },
            {
              "criterion": "Fixes preserve or correct functional behavior and are supported by tests or assertions for the repaired logic",
              "weight": 20
            },
            {
              "criterion": "Waiver register records a narrowly scoped, reviewed waiver with justification, evidence, owner, approver, scope and expiry",
              "weight": 15
            },
            {
              "criterion": "Triage table shows complete dispositions, baseline policy prevents new findings, and final report has zero open blocking issues",
              "weight": 20
            }
          ],
          "tool": "Any SystemVerilog linter or simulator with lint mode, such as Verilator, a commercial simulator lint flow or an approved project linter"
        },
        {
          "id": "static-verification-lint-cdc-rdc-lab2",
          "title": "CDC and RDC review of an asynchronous FIFO and event bridge",
          "prompt": "Build or analyze a multi-clock design containing an asynchronous FIFO or a handshake event bridge between two unrelated clocks, with independent reset inputs and at least one multi-bit data crossing. The design may be written by you or supplied with deliberate issues. Define clocks, generated clocks if any, reset sources and modes in constraints. Run a static CDC/RDC analysis if available, or perform a rigorous manual structural review using the checks in the lesson. Produce a crossing inventory grouped by source and destination domains and crossing type (single-bit level, pulse/toggle, multi-bit bus, reset, clock). Classify each crossing as synchronized with recognized structure, protected by a documented protocol, an open bug requiring fix, or a reviewed waiver. Fix all real CDC/RDC bugs so that data is transferred coherently, reset deassertion is synchronized per domain and reset sequencing is defined. Add protocol assertions or formal properties: held data stability while busy, request/acknowledge ordering, Gray pointer one-bit change, FIFO no overflow/underflow, reset release only after the destination clock is active and ready. Include gate-level/post-DFT considerations and a sign-off summary listing scope, modes analyzed, waivers and residual risk.",
          "starter": "// Design: two clock domains, async resets, multi-bit data event bridge and/or async FIFO\n// Constraint file: clocks, clock groups, reset sources, modes, skew/delay constraints\n// Crossing inventory and domain matrix\n// Synchronizer/recognition report or manual review checklist\n// Protocol assertions: data stable while busy, req/ack ordering, Gray pointer one-bit change, FIFO flags\n// Sign-off package and waiver register templates",
          "expectedOutcome": "A complete crossing inventory covering every signal path and reset path, with domain definitions consistent with the constraints. Any unsynchronized single-bit crossing is fixed with a proper synchronizer; multi-bit crossings use Gray coding, a held-data handshake or an asynchronous FIFO with bounded-skew constraints; pulse crossings enforce event spacing or acknowledgement; per-domain reset synchronizers and reset sequencing resolve RDC hazards. Each required crossing has a disposition with evidence. Protocol assertions are present and address real failure modes, and the sign-off summary states functional and test modes covered, waivers, tool limitations and residual risks.",
          "solutionOutline": "Draw the clock and reset architecture first and define source/destination domains. List every crossing including clocks, resets, control and data; pay special attention to bus paths through wrappers and memories. Check each crossing against the taxonomy: single-bit levels use two flops with placement and no logic before or between stages; pulses use a toggle synchronizer with spacing/ack or an event counter; multi-bit data uses Gray pointers with skew constraints for monotonic values, a request/acknowledge handshake with held data and data-path settling constraints, or an async FIFO with Gray-coded pointers. Convert reset structure to asynchronous assertion with synchronous deassertion per domain, then add a sequencing rule and assertions that neither domain launches valid traffic while the peer is in reset. Write protocol assertions and run simulation or formal checks across clock ratios and partial reset sequences; run static analysis again on the post-synthesis netlist if possible. Record waivers only for reviewed, protocol-protected exceptions with evidence. Assemble the crossing inventory, report references, assertion results, waiver register and residual-risk statement into the sign-off summary.",
          "rubric": [
            {
              "criterion": "Clock, reset and mode constraints accurately model the design and every clock/domain relationship used in analysis",
              "weight": 20
            },
            {
              "criterion": "Complete crossing inventory classifies every single-bit, multi-bit, pulse, reset and clock crossing with a defensible disposition",
              "weight": 25
            },
            {
              "criterion": "Correct structural CDC fixes and coherency mechanisms for multi-bit and pulse crossings, with bounded-skew or max-delay constraints where needed",
              "weight": 20
            },
            {
              "criterion": "Reset synchronizers, reset sequencing and RDC fixes verified across partial reset and power/test mode considerations",
              "weight": 15
            },
            {
              "criterion": "Protocol assertions/formal properties target real failure modes and the sign-off summary includes scope, modes, waivers and residual risk",
              "weight": 20
            }
          ],
          "tool": "Any SystemVerilog simulator plus a static CDC/RDC analysis tool if available; formal or simulation assertions for protocol checks"
        }
      ],
      "examples": [
        {
          "id": "static-verification-lint-cdc-rdc-ex1",
          "title": "Two-flop synchronizer and reset synchronizer RTL blocks",
          "language": "systemverilog",
          "runWith": "Compile the blocks with any IEEE 1800-compliant SystemVerilog simulator or linter and review the elaborated structure with a CDC-aware tool that recognizes two-flop synchronizers.",
          "expectedOutput": "Two recognized synchronizer structures: a destination-domain two-flop level synchronizer and a destination-domain reset synchronizer with asynchronous assertion and synchronous deassertion. CDC analysis should show the source-to-destination path crossing through two stages and no logic between them.",
          "notes": "The reset synchronizer example is the functional structure only. Scan/test bypass and library-specific synchronizer cells or placement attributes must be added according to the target technology and DFT flow. Do not use these blocks as a substitute for protocol design on multi-bit data."
        },
        {
          "id": "static-verification-lint-cdc-rdc-ex2",
          "title": "Crossing scheme selection guide",
          "language": "text",
          "runWith": "Use the guide during architecture and RTL review to choose a crossing structure before writing code.",
          "expectedOutput": "A crossing decision matrix: single-bit level uses two flops; narrow infrequent pulse uses toggle synchronizer with spacing or ack; occasional multi-bit word uses held-data request/acknowledge handshake; monotonic count or FIFO pointer uses Gray code with bounded skew; streaming data uses asynchronous FIFO; reset uses asynchronous assert with synchronous deassert per destination clock.",
          "notes": "Every scheme still requires protocol-level verification, correct constraints and static CDC/RDC sign-off. The guide is a starting point for review, not a proof of safety."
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
          "clause": "always_comb, always_ff, four-state semantics, casex/casez, assertions",
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8299595"
        },
        {
          "title": "IEEE Standard for Design and Verification of Low-Power, Energy-Aware Electronic Systems",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2018,
          "kind": "standard"
        },
        {
          "title": "Unified Power Format (UPF) Standard Resources",
          "authors": [
            "Accellera Systems Initiative"
          ],
          "publisher": "Accellera Systems Initiative",
          "kind": "standard",
          "url": "https://www.accellera.org/downloads/standards/upf",
          "accessed": "2027-01-01"
        },
        {
          "title": "Clock Domain Crossing (CDC) Design & Verification Techniques Using SystemVerilog",
          "authors": [
            "Clifford E. Cummings"
          ],
          "publisher": "SNUG Boston",
          "year": 2008,
          "kind": "article"
        },
        {
          "title": "Asynchronous & Synchronous Reset Design Techniques - Part Deux",
          "authors": [
            "Clifford E. Cummings"
          ],
          "publisher": "SNUG Boston",
          "year": 2003,
          "kind": "article"
        },
        {
          "title": "RTL Coding Styles That Yield Simulation and Synthesis Mismatches",
          "authors": [
            "Don Mills",
            "Clifford E. Cummings"
          ],
          "publisher": "SNUG San Jose",
          "year": 1999,
          "kind": "article"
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
          "url": "https://www.accellera.org/downloads/standards/upf",
          "licence": "Accellera UPF standard resources page (linked, not quoted)",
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
        "static-verification",
        "lint",
        "cdc",
        "rdc",
        "clock-domain-crossing",
        "reset-domain-crossing",
        "metastability",
        "synchronizer",
        "async-fifo",
        "x-propagation",
        "dft",
        "low-power",
        "waivers",
        "signoff",
        "advanced"
      ]
    }
  },
];
