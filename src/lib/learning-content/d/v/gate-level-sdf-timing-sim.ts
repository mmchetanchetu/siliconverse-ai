import type { LearningTopic } from '../types';

export const dvGateLevelSdfTimingSimTopics: LearningTopic[] = [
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

Gate-level simulation (GLS) verifies a synthesized or physically implemented netlist using cell library models instead of RTL. When timing delays and timing checks from a Standard Delay Format (SDF) file are annotated onto the netlist, the simulation becomes a timing simulation: gates and interconnects have real or estimated delays, flip-flop setup, hold, recovery, removal and pulse-width checks are active, and library models can drive outputs unknown when a timing check is violated.

GLS is slower and more awkward than RTL simulation. A netlist has thousands or millions of library cell instances, internal RTL names are changed or optimized away, X values are more prevalent, and a full regression that runs in minutes on RTL can take hours or days. Yet GLS remains important because it exercises things RTL simulation never sees: the actual mapped cells after synthesis, clock and reset distribution after buffering and gating, scan insertion and DFT muxing, initialization of real flops and memories, timing checks on exercised paths, and the interaction between unknown states and gate-level X semantics.

A typical GLS failure story starts with a clean RTL regression. After synthesis, the netlist passes zero-delay GLS. The team annotates the post-layout SDF and runs a timing test. A reset synchronizer flop reports a recovery violation and drives X into a state machine; or a memory model's output turns X because its clock and enable timing checks fail at a clock ratio that is legal in the specification; or a testbench that drove inputs with blocking assignments on the positive clock edge causes hold violations in the netlist that never appeared in RTL. The failure is not necessarily a silicon bug, but each one must be understood before sign-off: some are real reset or constraint bugs, some are testbench races, some are library model effects, and some are legitimate X states that the testbench must handle.

This lesson teaches gate-level simulation with SDF timing from first principles: what GLS and SDF actually model, how delay annotation works, how to build a netlist-safe testbench, how to handle X values, reset, DFT, clock-domain and low-power structure, how to select tests and debug failures, and how to define sign-off criteria. It focuses on digital ASIC and FPGA flows; memory and analog macro modeling are discussed where they affect GLS, but transistor-level and analog simulation are separate topics.

> **Quick check:** A design passes RTL simulation, equivalence checking and static timing analysis, and zero-delay gate-level simulation. Why would a team still run full timing GLS with SDF? **Answer:** None of those checks exercises the mapped library cells with actual delays and timing checks together with reset, clocking, DFT and testbench behavior on specific scenarios. STA checks timing paths analytically, equivalence checks logic, and zero-delay GLS ignores delays and timing checks. SDF-annotated GLS can reveal timing-check violations, X propagation from notifiers or uninitialized state, reset/clocking interactions, memory timing assumptions and testbench races, and it validates that the netlist boots and handles key scenarios in the presence of realistic timing.

## What you'll learn

By the end of this lesson you will be able to:

- Explain what gate-level simulation, zero-delay GLS, unit-delay GLS and SDF-annotated timing GLS each verify, and how they complement static timing analysis, formal equivalence checking and RTL verification.
- Read the main parts of an SDF file: cell and instance hierarchy, IOPATH delays, INTERCONNECT delays, TIMINGCHECK entries, min/typ/max values and timescale information, and understand how annotation maps them onto library cell models.
- Annotate SDF onto a netlist with \`$sdf_annotate\` or simulator flow options, choose the intended delay corner, verify annotation coverage and diagnose unmatched cells, port mismatches and missing timing checks.
- Describe how library cell models implement specify paths, setup/hold/recovery/removal and pulse-width checks, notifiers and output X behavior, and why negative timing checks and delayed signals occur in real libraries.
- Build or adapt a gate-level testbench with safe clocking, reset sequencing, port-only access, correct timescale, fast targeted tests and support for scan and power-aware modes.
- Identify and resolve X-pessimism and initialization failures at gate level without masking real reset, clock or timing bugs.
- Plan DFT/scan-mode GLS, post-layout min and max timing simulations, clock-domain crossing and synchronizer handling, and power-aware GLS scope.
- Triage GLS failures into real design bugs, constraint or library issues, testbench races, expected X behavior, annotation problems and tool or model limitations, and write defensible waivers where appropriate.
- Select a practical GLS test portfolio and define sign-off criteria, annotation coverage requirements, waiver policy and final evidence.

## Getting the most out of this lesson

Read the lesson with an actual RTL block and its synthesized netlist or a small tutorial design in mind. If you do not have a netlist, a small module with a couple of flops, a combinational path and a clock gate is enough to practice the concepts: synthesize it, generate an SDF (even a pre-layout estimate), inspect it, and annotate it in simulation. The exercises ask you to read SDF and gate-level failures and propose fixes, so keep the SDF structure and timing-check concepts in front of you as you go.

The examples use standard Verilog/SDF syntax and cell-model timing-check constructs such as \`$setup\`, \`$hold\`, \`$setuphold\`, \`$recovery\`, \`$removal\` and \`$width\`. Exact library models, simulator options for SDF annotation and scan modes differ across tools; where a command-line option is tool-specific, the lesson explains what the flow must accomplish rather than inventing a switch. Always check the simulator and library documentation for the exact option spelling and the supported SDF version.

Before starting, recall the distinction between simulation and timing analysis. Simulation applies delays and timing checks to the stimulus you run. Static timing analysis checks all timing paths against constraints without stimulus. Gate-level timing simulation does not replace STA and does not prove that every path meets timing; it catches scenarios where timing, X values, initialization and testbench behavior interact.

## Where gate-level simulation fits

### What changes between RTL and gates

Synthesis transforms RTL into a netlist of library cells and connects them. The logic should be equivalent, but the simulation model is very different:

| Aspect | RTL simulation | Gate-level simulation |
|---|---|---|
| Model elements | \`always_ff\`, \`always_comb\`, expressions, memories inferred from RTL | Library cells, flip-flops, muxes, clock gates, scan cells, memories and macro models; netlist assigns and instances |
| Hierarchy and names | Original module hierarchy and RTL signal names | Hierarchy may be flattened, optimized, ungrouped, retimed or renamed; internal signals can disappear or be duplicated |
| Delays | Usually zero-delay or testbench-injected timing; RTL does not carry gate delays | Cell IOPATH delays, interconnect delays and timing checks from SDF and library specify blocks |
| X behavior | Optimistic conditionals and behavioral case semantics | Library cell UDP or behavioral models can propagate X pessimistically through gates and muxes; timing violations can set outputs to X via notifiers |
| Clocks and resets | Ideal wires and behavioral resets | Buffered clock/reset trees, clock gates, clock muxes, scan muxes, synchronization cells and reset synchronizers implemented with real cells |
| Initialization | RTL often relies on declarations, initial blocks or reset; testbench may backdoor internal signals | Only library model initialization and reset/scan/initialization mechanisms exist; backdoor internal paths may not correspond to RTL names |
| Simulation speed | Fast; full regressions practical | Slow; selected targeted tests with performance-aware debug |
| Coverage | RTL code and functional coverage | Netlist coverage is possible but harder to map and less useful for closure; functional coverage can be sampled at ports or monitors |

Two consequences dominate practical GLS. First, testbench code that reached into RTL internals, such as \`dut.state\`, \`dut.cfg_valid\` or a memory array, may not compile or may refer to a different optimized net. Gate-level testbenches should interact through the design ports and approved bind points, and any white-box checks should be rewritten as port-level or assertion-based monitors. Second, RTL constructs that hide X or initialize state implicitly are gone. Real flops power up unknown unless reset or scanned; real gates propagate unknown values according to library model semantics.

> **Quick check:** A testbench has a line \`if (dut.u_core.state == IDLE) ...\` that works in RTL simulation but fails to elaborate on the synthesized netlist. What is the right fix? **Answer:** Do not rely on internal RTL hierarchy in the GLS testbench. Observe behavior through design ports or an approved monitor/bind interface that uses stable top-level ports or preserved signals, or add a synthesis directive to preserve a specific debug signal only when genuinely needed and documented. Backdooring internal names is fragile because synthesis can flatten, rename, retime or optimize them away.

### Timing modes of gate-level simulation

Gate-level simulation runs in several distinct modes. Mixing them up leads to either wasted runtime or false confidence.

| Mode | Delays annotated | Timing checks | What it is good for | Main limitation |
|---|---|---|---|---|
| Zero-delay functional GLS | None; all gates and nets ideal | Disabled | Confirming the netlist elaborates, boots, resets and behaves like RTL on key tests; checking testbench and reset interactions with real cells | No timing information; races in gate models and testbench can still differ from RTL even at zero delay; does not validate SDF annotation |
| Unit-delay GLS | Fixed unit delay per cell or gate | Usually disabled or limited | Early sanity check that combinational paths do not depend on zero-delay ordering; observing glitch-like behavior qualitatively | Delay values are fictional; not a timing sign-off; can create false failures or mask real timing behavior |
| Full timing GLS with SDF | Cell and interconnect delays from SDF, often per corner (minimum or maximum) | Enabled and annotated from SDF/library | Finding timing violations, X from notifiers, reset/clock timing problems, hold/setup interactions in exercised scenarios, scan and boot behavior with real delays | Only exercised paths are checked; simulation is slow; SDF must match netlist and corner; X pessimism and testbench races can create false failures |
| Mixed or partial timing GLS | Some blocks annotated with SDF, others zero-delay or black-boxed | Mixed | Faster bring-up or isolating a block with analog/hard macro models | Must document which blocks are timed; risk of hidden paths across the boundary |

For an ASIC flow, the core sign-off GLS runs are usually zero-delay functional GLS on key tests, plus SDF-annotated timing GLS at the slow/max corner (to exercise setup checks and long path delays) and the fast/min corner (to exercise hold checks and short path delays). Typical and additional process-voltage-temperature corners may be run depending on project risk and tool support. For FPGAs, back-annotated timing simulation with post-place-and-route SDF and vendor primitives serves a similar purpose, though timing sign-off relies primarily on static timing analysis and hardware bring-up.

### What GLS proves and what it cannot prove

Gate-level simulation is neither a replacement for static timing analysis nor a replacement for formal equivalence checking.

- **Static timing analysis (STA)** checks every constrained timing path for setup, hold, recovery, removal and other checks across specified corners. It is exhaustive over paths (given constraints) and does not need stimulus. STA cannot check whether the design functions, whether resets initialize all state correctly, or whether a testbench's stimulus is appropriate. SDF-based timing GLS, by contrast, checks only what the testbench exercises, but includes actual cell model behavior, notifier X injection and delta-cycle interactions. A path with a timing violation in GLS is a real violation for that annotated corner and stimulus, assuming the SDF and models are correct; a GLS with no violations does not prove all paths meet timing.
- **Logical equivalence checking (LEC)** and formal equivalence tools prove that the netlist implements the same Boolean function as the RTL under assumptions. GLS is not an equivalence proof; optimized or retimed logic can be functionally equivalent while internal signal names and cycle-level behavior differ. GLS can catch integration issues such as incorrect netlist binding, wrong library model, scan insertion mistakes, missing tie-offs, bad constraints or memory wrapper issues that equivalence checking may not cover.
- **RTL verification** establishes the architecture and protocol behavior. GLS reuses a small, high-value subset of tests because the logic is already verified; it focuses on implementation and timing interactions.

A useful mental model is a proof triangle: STA covers all timing paths; LEC covers logic equivalence; GLS covers realistic simulation of selected scenarios with cell models, X behavior, reset, clocks and timing checks. Removing GLS can let reset/clocking, DFT, library timing-check and testbench integration issues escape. Over-relying on GLS instead of STA or formal checks is equally risky and far too slow.

> **Quick check:** A team runs full timing GLS on ten tests with no timing violations and concludes that all timing paths meet timing. What is the flaw in that conclusion? **Answer:** GLS only checks timing checks that are triggered by the stimulus and paths that are sensitized and observed in those tests. Many paths may never be exercised with a transition that violates setup or hold. Static timing analysis across all constrained paths and corners is required for timing sign-off; GLS is a complementary check of realistic interactions and scenarios.

### The practical gate-level regression portfolio

Because full gate-level regression is expensive, teams usually define a portfolio based on risk. A representative portfolio includes:

- **Zero-delay smoke and sanity GLS:** reset, boot or configuration sequence, a representative data transfer and at least one error path. This confirms that the netlist elaborates, initializes and runs basic scenarios with library models and that the testbench is netlist-safe.
- **Reset and boot timing GLS:** reset assertion and release, clock startup, power-on or boot sequence, and any test that exercises clock switching or reset sequencing. These tests are especially valuable with SDF because reset recovery/removal and clock glitches are timing-dependent.
- **Representative functional timing GLS:** high-activity or critical-path scenarios, protocol transactions that exercise CDC crossings, FIFO full/empty, error injection and corner cases. Run at slow/max and fast/min corners as applicable.
- **DFT/scan GLS:** scan chain shift and capture tests or scan-mode smoke tests, plus at-speed scan if the project uses it. Scan mode uses different clocks, resets and muxes, so it is a distinct configuration from functional GLS.
- **Memory and macro GLS:** tests that trigger memory reads/writes near timing boundaries, memory initialization or BIST, with the actual memory models and SDF timing checks.
- **Power-aware or low-power GLS:** where isolation, retention or power-switch sequences are implemented with cells and UPF-aware simulation, a small number of tests check that isolation and retention behavior works with gate delays and X states; this is separate from RTL power-aware verification.
- **Post-layout timing GLS:** after place and route and clock tree synthesis, rerun the critical scenarios with extracted SDF to catch clock tree, hold, interconnect and negative timing-check effects.

> **Quick check:** Why is it useful to run the same boot test in both zero-delay GLS and SDF-annotated timing GLS? **Answer:** Zero-delay GLS isolates logical/elaboration and testbench issues from timing. If the test fails in both modes, the cause is likely connectivity, reset polarity, initialization, X handling, library model or testbench; if it passes at zero delay but fails with SDF, look for timing checks, delay-induced races, clock/reset deassertion timing, glitches or SDF annotation problems. Having a zero-delay baseline makes triage much faster.

## The synthesis and netlist context for GLS

### What synthesis changes and why it matters in simulation

Synthesis performs operations that affect how a netlist simulates even before SDF is added:

- **Technology mapping** maps Boolean logic to library cells with timing arcs and timing checks. A behavioral \`if\` becomes mux or gate cells with realistic X propagation and delays.
- **Register optimization and retiming** may duplicate, merge, invert or move registers across combinational logic. Internal state names change, and a signal that existed in RTL may be represented by a flop with inverted polarity or by a different encoding.
- **Clock gating** inserts clock-gating cells or enables. In GLS, gated clocks have gate delays and checks; a clock gate enable that violates its setup/hold check relative to the clock can produce an X or missing pulse.
- **High-level or datapath transformations** can restructure adders, multipliers, muxes and comparators, changing X propagation and internal visibility.
- **Scan and DFT insertion** replaces flops with scan flops, adds scan muxes, adds or modifies clocks and resets, inserts test controllers and may add lockup latches or OCC logic. GLS in scan mode exercises the post-DFT netlist, which can differ structurally from the pre-DFT netlist.
- **Tie cells, buffers and boundary optimization** add clock/reset tree buffers, tie-high/tie-low cells and port isolations. A reset or constant that was a simple assignment in RTL now travels through buffers and cells, with delays and possible glitches in poorly designed structures.
- **Hierarchy changes** flatten, ungroup or preserve hierarchy depending on constraints. Interface paths that crossed hierarchy in RTL may become flat nets; a testbench referencing intermediate ports may break.
- **Black boxes and macros** are instantiated as library macros, hard macros or memory models. Their simulation behavior and timing checks come from the macro models, which may be vendor encrypted or delivered separately.

Because of these transformations, GLS netlist checks should start with the feedback from synthesis and place-and-route: check that there are no unresolved references, that the expected scan and clock-gating cells exist, that the SDF was generated from the same netlist revision, and that the netlist top matches the testbench instance hierarchy. A surprising fraction of GLS failures are setup mistakes, such as annotating an SDF generated from a different synthesis run, instantiating the wrong netlist (pre-DFT vs post-DFT), or running a testbench that still drives RTL-internal signals.

### Testbench compatibility issues

RTL testbenches commonly use constructs that are fragile on a netlist:

- Hierarchical references to internal registers, memories or state machines.
- \`force\` or \`release\` on internal nodes to initialize state or bypass logic.
- Backdoor memory loads into RTL arrays that no longer exist as arrays in the netlist.
- Assumptions about zero-delay cycle behavior: driving inputs exactly at the active clock edge, sampling immediately after the edge, or expecting combinational outputs to settle in zero time.
- Reliance on initial blocks or RTL declaration initializers for hardware state.
- Assertions bound to RTL-internal signals that were optimized or renamed.
- Testbench code that disables timing checks globally to make tests pass, hiding real timing issues.

A GLS-ready testbench accesses the DUT through top-level ports, uses components and monitors that connect to ports or stable interface wrappers, and generates stimulus with clean timing relative to clocks. Where internal observability is essential, preserve selected signals intentionally during synthesis or use port-level status and assertion interfaces. Where backdoor memory initialization is essential (for example, preloading firmware into a memory model), use the memory vendor model's supported load task or a documented initialization mechanism, not a hierarchical write to an RTL array.

### Planning the GLS run before running it

Before launching a gate-level simulation, write down the scope and configuration:

| Item | Question to answer | Why it matters |
|---|---|---|
| Netlist and revision | Which synthesis/P&R run produced the netlist? Pre-layout or post-layout? Pre-DFT or post-DFT? | SDF and netlist must match; DFT changes structure and modes |
| Library and macro models | Which simulation models and versions for all cells, memories, clock gates, synchronizers and hard macros? | Model mismatches cause missing timing checks or wrong X behavior |
| SDF and corner | Which SDF file, min/typ/max selection, and which process/voltage/temperature corner? | Setup checks need slow/max, hold checks need fast/min; selecting the wrong column invalidates results |
| Timescale and units | What time unit and precision are used in the testbench, library and SDF? | Mismatched timescales can scale delays incorrectly or silently round timing checks |
| Timing mode | Zero-delay, unit-delay or full SDF timing? Timing checks enabled or disabled? | Determines what the run can prove and how failures should be interpreted |
| Configuration and modes | Which DFT, test, power or clock modes are active? What are the reset and clock frequencies? | Each mode changes clocks/resets and must be constrained and tested separately |
| Test list | Which tests and seeds are in scope, and why? | Full RTL regression is usually impractical; select tests by risk and timing relevance |
| Pass criteria | What check results, assertion status, timing violations and X checks define pass? | Avoid vague "test finished" criteria that ignore timing violations or X outputs |

> **Quick check:** A post-layout SDF is annotated onto a pre-DFT netlist. The design elaborates and most tests pass, but scan-mode tests fail unpredictably. What are the first setup issues to check? **Answer:** The SDF, netlist and library models are from different design stages. The pre-DFT netlist does not contain the scan cells and test structures assumed by scan tests, and instance names or cell types in the SDF may not match. Regenerate from a consistent post-DFT netlist and matching SDF/library set, and analyze scan mode separately from functional mode.

## SDF in depth: what is annotated and where

### The role of SDF

A netlist tells the simulator which cells are instantiated and how they are wired. Library models tell the simulator how each cell behaves and what timing checks it has. A Standard Delay Format (SDF) file provides the delay numbers and check limits that fill in those models for a particular implementation, voltage, temperature and process corner. In a typical flow, synthesis generates a pre-layout SDF estimate, placement and routing produce a more accurate post-layout SDF from extracted parasitics, and static timing analysis uses the same delays for exhaustive path checks. Timing GLS back-annotates the SDF onto the netlist so the simulator executes the same cells with those delays and checks.

SDF is an ASCII, parenthesized format standardized by IEEE 1497. It is deliberately tool-independent: it describes cell delays, module path delays, interconnect delays and timing-check values by hierarchical instance and port names, not by simulator-specific commands. A simulator or timing tool translates the SDF into annotations on the elaborated design cells. If the names, ports, or cell types in the SDF do not match the elaborated design, annotations silently fail or report warnings, leaving parts of the design at default delays. Annotation coverage is therefore a first-class GLS quality metric.

A minimal SDF file has a header and one or more CELL sections. The following example is abbreviated but shows the major constructs. Actual files contain thousands or millions of entries and are generated by tools, never typed by hand.

~~~sdf
(DELAYFILE
  (SDFVERSION "3.0")
  (DESIGN "spi_boot_ctrl")
  (DATE "2027-01-01")
  (VENDOR "example_eda")
  (PROGRAM "synthesis")
  (VERSION "1.0")
  (DIVIDER /)
  (VOLTAGE 0.80:0.80:0.80)
  (PROCESS 1.0:1.0:1.0)
  (TEMPERATURE -40:25:125)
  (TIMESCALE 1ns)

  (CELL
    (CELLTYPE "spi_boot_ctrl")
    (INSTANCE)
    (DELAY
      (ABSOLUTE
        (INTERCONNECT u_core/state_reg_0_/Q u_core/state_n[0] (0.081:0.081:0.081))
        (INTERCONNECT u_core/state_n[0] u_core/state_reg_0_/D (0.043:0.043:0.043))
        (IOPATH sck_i mosi_o (0.210:0.210:0.210) (0.190:0.190:0.190))
      )
    )
    (TIMINGCHECK
      (SETUP cs_n (posedge sck_i) (0.050:0.050:0.050))
      (HOLD  cs_n (posedge sck_i) (0.020:0.020:0.020))
      (WIDTH (posedge sck_i) (0.300:0.300:0.300))
    )
  )

  (CELL
    (CELLTYPE "DFFRX1")
    (INSTANCE u_core/state_reg_0_)
    (DELAY
      (ABSOLUTE
        (IOPATH (posedge CK) Q (0.120:0.120:0.120) (0.110:0.110:0.110))
        (IOPATH (negedge RN) Q (0.150:0.150:0.150) (0.140:0.140:0.140))
      )
    )
    (TIMINGCHECK
      (SETUPHOLD D (posedge CK) (0.050:0.050:0.050) (0.020:0.020:0.020))
      (RECREM RN (posedge CK) (0.060:0.060:0.060) (0.030:0.030:0.030))
      (WIDTH (posedge CK) (0.180:0.180:0.180))
      (WIDTH (negedge RN) (0.250:0.250:0.250))
    )
  )
)
~~~

The header fields identify the design, tool, SDF version, hierarchy divider and timescale, and record voltage, process and temperature conditions. The DELAYFILE structure contains CELL blocks. Each CELL block identifies a CELLTYPE (the library cell or module type) and an INSTANCE (the hierarchical path where it occurs; an empty instance or omitted instance means the current design or top-level module). DELAY and TIMINGCHECK blocks contain the actual annotations. Conditional cells and conditional timing checks may be wrapped in conditions, and bus entries may be expanded bit by bit or written as ranges.

### Header fields and units

Mismatched units or divider settings are a classic source of bogus GLS results:

| Field | Meaning | Practical checks |
|---|---|---|
| SDFVERSION | SDF standard version used by the writer | Simulator supports this version or a compatible subset; mixing SDF 2.1 and 3.0 constructs may be rejected or ignored |
| DESIGN | Design name the file was generated for | Should match the netlist top or the intended module; a mismatch often signals the wrong file |
| DIVIDER | Hierarchy delimiter between instance path components | Must match the instance paths in the SDF and the simulator's elaborated names; \`/\` is common, \`.\` or other characters appear in some tools |
| TIMESCALE | Time units of the delay numbers, such as 1ns, 100ps or 1ps | Library, testbench and simulator time precision must be consistent; an off-by-1000 timescale can make delays invisible or huge |
| VOLTAGE, PROCESS, TEMPERATURE | Operating conditions recorded for the delays | Useful for confirming which corner the SDF represents; min/typ/max columns still need explicit selection |
| VOLTAGE/PROCESS/TEMPERATURE values | Some files carry three values separated by colons corresponding to min:typ:max | Should be read with the min/typ/max selection policy; do not assume the middle value is always the one you need |

SDF supports min, typical and maximum delay values written as three colon-separated numbers, for example \`(0.080:0.120:0.165)\`. The first is the minimum-delay value, the second typical, the third maximum. A single number applies to all three. Timing simulation selects one column, often called the min, typ or max delay selection, and that selection applies to both cell delays and timing-check limits in the normal tool flow. For hold checks and fast-corner analysis, the min column is usually selected because short data paths and large clock-path differences threaten hold. For setup checks and slow-corner analysis, the max column is usually selected because long data paths threaten setup. Using the wrong column, or mixing columns across cells, invalidates the conclusion.

A best practice is to run timing GLS at least at the slow/max corner and the fast/min corner, and to record the SDF filename, corner, extraction version and library set with each run. If a project also runs typical-corner GLS for power or power-aware tests, treat it as a separate result rather than as evidence for setup or hold sign-off.

> **Quick check:** A simulator annotates an SDF with 1 ns timescale numbers of the form \`(0.120:0.120:0.120)\`, and the testbench declares \`timescale 1ps/1ps\`. What delay does a correct simulator apply if the SDF timescale is honored? **Answer:** 120 ps, because 0.120 ns equals 120 ps. If the simulator ignored the SDF TIMESCALE and treated 0.120 as testbench time units (ps) or as simulator time units, it could apply 0.120 ps or 120 ns, both wrong. Always confirm the tool's SDF timescale handling and print annotated delays or inspect the annotation report.

### Delay constructs

SDF separates different kinds of delay because they map to different places in a cell library and simulator:

| Construct | What it specifies | Typical location | Example use |
|---|---|---|---|
| IOPATH | Delay from a cell input or control pin to an output pin, optionally conditioned on a pin state or edge | Cell model specify path | CK to Q delay, A to Y combinational delay, clear to Q delay |
| INTERCONNECT | Delay along a net from one instance port to another instance port | Top or hierarchical netlist | Wire from a flop Q to the next flop D or gate input |
| PORT | Delay across a module boundary from an input port to an output port, typically for module path delays | Top or hierarchical module | Feedthrough or module path modeled at a higher level |
| DEVICE | Delay associated with a primitive or device path | Libraries with primitives or device-level models | Primitive path timing in some libraries |
| INCREMENT | Adds to existing specified delay values rather than replacing them | DELAY block | Incremental annotation for a block or back-annotation stage |
| ABSOLUTE | Replaces existing specified delay values | DELAY block | Standard full annotation from a timing tool |

IOPATH entries can be conditional. The SDF syntax places a condition expression before the IOPATH entry, such as \`(COND (EN == 1) (IOPATH A Y ...))\`, and can specify separate rise and fall delays and edge-sensitive paths. In the example above, \`(IOPATH sck_i mosi_o ...)\` gives the output delay from the clock input to the output pin, and the two parenthesized triplets represent transition delays (rise/fall or 0-to-1 and 1-to-0, depending on the path declaration). Real SDF generated by a tool is the authoritative reference for ordering; do not hand-edit large SDFs without regenerating from the tool because hand edits are easy to invalidate when the netlist changes.

INTERCONNECT entries are usually the most numerous lines in a post-layout SDF. They describe net delay between two instance pins, not to be confused with the net's logical connectivity. In a typical cell-based ASIC flow, the simulator annotates these values onto the module path or net delay between the two pins. If the netlist was synthesized with different port names or hierarchy, a large fraction of INTERCONNECT entries can fail to match. This is why the annotation report and the count of matched, unmatched, and partially matched entries matter more than the fact that the simulation ran to completion.

> **Quick check:** An SDF contains both IOPATH delays for library cells and INTERCONNECT delays for wires. Roughly 30 percent of the INTERCONNECT entries report unmatched in the annotation log, but the simulation completes with no errors. Should the run be treated as valid timing GLS? **Answer:** No. Unmatched interconnect annotations means a large portion of the netlist is still using default or zero delays, so timing interactions are not faithful. Investigate name mismatches, hierarchy flattening, divider settings and whether the SDF was generated from the same netlist revision before using the result.

### Timing-check constructs

TIMINGCHECK entries specify the limits that library models check during simulation. They correspond to \`$setup\`, \`$hold\`, \`$setuphold\`, \`$recovery\`, \`$removal\`, \`$recrem\`, \`$width\`, \`$period\`, \`$skew\`, \`$nochange\` and related timing-check system tasks in Verilog/SystemVerilog. The most common SDF timing checks are:

| SDF timing check | Meaning | Typical hazard |
|---|---|---|
| SETUP | Data must be stable for a minimum time before the reference event on the clock or control | Data arriving too late at a setup-limited path; slow corner reveals it |
| HOLD | Data must remain stable for a minimum time after the reference event | Data changing too soon; fast corner, clock skew or testbench race reveals it |
| SETUPHOLD | Combined setup and hold limits on the same data and reference pair | Single entry often used by library models for both limits |
| RECOVERY | An asynchronous control signal must be inactive for a minimum time before the next active clock event | Reset release too close to clock edge at a flop |
| REMOVAL | An asynchronous control signal must remain inactive for a minimum time after the active clock event | Reset assertion or release near clock edge |
| RECREM | Combined recovery and removal limits | Reset synchronizer and reset tree timing |
| WIDTH | Minimum high or low pulse width on a clock, reset or other signal | Glitches, runt pulses, gated or muxed clock distortion |
| PERIOD | Minimum clock period | Clock frequency above the annotated limit |
| SKEW | Maximum skew between two signals or clocks | Clock-tree or handshake timing assumptions |
| NOCHANGE | A signal must not change during a specified window around an event | Bus or control stability requirements across a memory or interface model |

When a timing check is violated, the library cell model executes a violation action. In typical models, a setup or hold violation sets the flop output to X through a notifier, a recovery or removal violation sets the output to X, and a width or period violation can do the same. Some models print a message and continue, some print and also create a violation flag, and some have severity controls. The key point is that a timing violation does not automatically stop simulation; it changes the state of the model, often to X, and the test may fail much later. A GLS is only as good as its visibility into these violations: the run must log timing violations, count them, and fail or flag tests when unexpected violations occur.

> **Quick check:** A flop model prints a hold-violation message, sets its output to X, and the test later compares the output to the expected value and fails. The test log shows the compare failure but not the timing-check message because the log was filtered to errors only. What process improvement does this suggest? **Answer:** Do not filter timing-check messages out of GLS logs. Capture, count and summarize all timing violations and notifier events, and fail or explicitly triage the run on unexpected violations even if functional checks eventually pass or fail for another reason.

### Annotation mechanisms and the annotation report

In simulation, SDF is typically applied in one of three ways: a system task invoked from the testbench or a configuration file, a command-line option that names the SDF and the target instance, or a simulator-specific flow file that applies multiple SDF files to different hierarchy levels. In Verilog and SystemVerilog, the standard system task is \`$sdf_annotate\`:

~~~systemverilog
module tb;
  logic clk;
  logic rst_n;
  logic [7:0] data_out;
  // DUT and testbench code omitted

  initial begin
    $sdf_annotate("spi_boot_ctrl_wc_max.sdf", dut, , "sdf_annotate.log", "MAXIMUM");
  end
endmodule
~~~

The arguments of \`$sdf_annotate\` are the SDF filename, an optional scope or target module instance, an optional configuration file, an optional log file and a minimum/typical/maximum selection (tool support and exact argument conventions vary by simulator). The important operational requirements are to log the annotation result, to select the intended delay corner, and to check the report for unmatched cells, unmatched ports, missing timing checks and skipped entries. Never bury \`$sdf_annotate\` in a testbench that also runs RTL simulation without guarding it by a configuration macro or plusarg, because RTL simulation has no library cells to annotate.

The annotation report typically lists summary counts and per-cell warnings:

| Report field | What it tells you | Typical response |
|---|---|---|
| Total entries annotated / matched | Fraction of SDF entries that found a target | Expect near-complete coverage for the matching netlist and library; investigate any large shortfall |
| Unmatched CELLTYPE or INSTANCE | SDF refers to a cell type or instance not present in the elaborated design | Netlist and SDF mismatch, wrong hierarchy, ungrouped/renamed instances, missing macro model |
| Unmatched IOPATH/PORT | Cell input/output port names differ from the library model or netlist | Library model version mismatch, conditional path not supported, port order problem |
| Unmatched INTERCONNECT | Source or destination instance port not found | Divider, hierarchy flattening, optimized-away net, different netlist revision |
| Unmatched TIMINGCHECK | Timing check not found in the model or condition not matched | Model lacks the check, negative timing check handling, condition mismatch |
| Ignored or skipped entries | Entries the simulator chose not to apply | Check simulator options, SDF version support, incremental/absolute behavior |
| Default or missing delay warnings | Parts of the design have no annotated delays | Could be intentional for black boxes or macros, but must be documented |

Define a project threshold before running GLS. For example, a flow may require that all cell instances in scope have annotated delays, that no flop has an unmatched timing check, and that any unmatched entries are accounted for by an allowlist of macro models or intentionally timed-off blocks. A GLS that completes with 60 percent unmatched interconnect entries is not a passing timing simulation even if the final test prints PASS.

> **Quick check:** The annotation report shows all cell instances matched but all TIMINGCHECK entries unmatched for one memory macro while all other cells matched fully. What are the likely causes and what should you check? **Answer:** The macro's simulation model may not implement specify timing checks, may need a different model variant (for example, a timing-aware or back-annotated model), may use different port names or condition expressions than the SDF, or may require a vendor-specific annotation flow. Check the macro model version and documentation, compare the SDF timing-check names and conditions with the model's specify block, and document any block that intentionally has no timing checks. Do not treat unmatched checks as a pass.

### SDF generation stages and matching the netlist

SDF comes from different stages, and each stage matches a different netlist model:

- **Pre-layout synthesis SDF:** estimated cell delays and statistical wire-load delays from synthesis, matched to the post-synthesis gate-level netlist. Useful for early timing GLS and reset/clock sanity checks, but interconnect delays are estimates.
- **Post-layout SDF:** cell and interconnect delays extracted from placed-and-routed design data, matched to the post-layout netlist that includes clock tree buffers and CTS cells. This is the SDF used for final timing GLS.
- **Post-DFT or post-ECO SDF:** delays after scan insertion, hold fixes, resizing or engineering change orders. Any structural change requires a regenerated SDF and netlist pair.
- **Multi-corner SDF sets:** separate files for minimum and maximum delay corners, possibly multiple process-voltage-temperature corners per project sign-off matrix.

The single most common GLS setup error is mixing artifacts from different runs: a post-layout SDF annotated onto a pre-layout or pre-DFT netlist, a library model set from a different release, or a testbench compiled against an outdated netlist wrapper. Before debugging any functional failure, confirm the consistency tuple: exact netlist file and hash, SDF file and hash, library and macro model versions, synthesis/P&R flow stage, corner, and testbench version. Many teams write these into the simulation log automatically at time zero.

> **Quick check:** Post-layout timing GLS uses a netlist from before clock tree synthesis but an SDF from after clock tree synthesis. What kinds of mismatches are likely? **Answer:** The SDF contains delays and instance references for clock tree buffers and cells that do not exist in the older netlist, while interconnect paths and clock arrival assumptions differ. Many SDF entries will fail to match, and the clock tree behavior, skew and reset path timing in simulation will not reflect the SDF's assumptions. Regenerate or use a matched netlist-SDF pair.

### Common SDF pitfalls

Even with a matched netlist and SDF, several details can mislead:

1. **Negative timing checks and delayed signals.** Some library models implement negative setup or hold limits using delayed internal signals or negative timing-check support. Simulators handle these differently depending on options and model style. If the library uses negative timing checks, confirm that the simulator's timing-check mode supports them and that the annotation report shows them matched. Do not disable timing checks on selected cells to silence warnings without understanding the cause.
2. **Conditional paths and state-dependent delays.** SDF entries can be conditioned on pin values, and a cell with enable or scan pins may have different delays depending on mode. If the SDF was generated for one mode but simulation runs another, some conditional annotations may not match or apply. Make sure mode and test conditions are consistent with the SDF corner and constraints.
3. **Interconnect annotation style.** Some flows annotate cell delays and interconnect delays separately, with different delay models (for example, transport vs inertial, or full vs reduced interconnect). Confirm how the simulator maps INTERCONNECT entries onto net delays and whether pulse filtering may swallow glitches that should be reported.
4. **Pulse filtering and path pulse limits.** SDF can carry pulse rejection or path pulse limits (PATHPULSE, PATHPULSEPERCENT) or these may live in library models. Pulse filtering affects whether a narrow glitch propagates, is rejected or produces X. If a test is sensitive to glitch behavior, verify the pulse-filtering configuration and document it.
5. **Incremental annotation and double annotation.** Applying \`$sdf_annotate\` twice, or applying an INCREMENT SDF on top of an already annotated design, can double delays or mix corners. Keep annotation flow single-sourced and log exactly what was applied.
6. **Timing checks disabled globally.** Many simulators allow timing checks to be disabled globally or per instance with flags or system tasks such as \`$disable_timing_checks\` or tool options. A GLS with timing checks disabled is functionally a delayed netlist simulation, not a timing-check simulation. Make the timing-check enable state visible in the log and part of the pass criteria.
7. **Default delay values and missing specifies.** If a library model lacks specify blocks or the simulator cannot annotate it, the cell may run with zero or unit delays. A no-delay cell in a timing simulation can hide race conditions or introduce artificial ones. Check the cell library's specify coverage or run a structural audit.

> **Quick check:** A testbench calls a simulator option that globally disables timing checks but still annotates SDF delays, and all tests pass with no violations. What has the run actually verified? **Answer:** It verified logic and delay propagation on exercised paths without setup, hold, recovery, removal or pulse-width checks. It cannot be used as timing GLS sign-off evidence because the very checks that detect timing violations were turned off. If timing checks must be disabled for a specific test or macro, document the exception narrowly and never apply it to the whole sign-off run.

### Reading an SDF for a small path: a worked trace

Consider a two-flop path in a small block: a launch flop \`u_launch\` in clock domain \`clk_a\` drives a destination flop \`u_capture\` through a short combinational cone \`u_and\` and an interconnect. The post-layout max SDF has these relevant entries:

~~~sdf
(CELL
  (CELLTYPE "DFFRX1")
  (INSTANCE u_launch)
  (DELAY (ABSOLUTE (IOPATH (posedge CK) Q (0.140:0.140:0.140) (0.120:0.120:0.120))))
)
(CELL
  (CELLTYPE "AND2X1")
  (INSTANCE u_and)
  (DELAY (ABSOLUTE (IOPATH A Y (0.070:0.070:0.070) (0.060:0.060:0.060))
                   (IOPATH B Y (0.065:0.065:0.065) (0.055:0.055:0.055))))
)
(CELL
  (CELLTYPE "DFFRX1")
  (INSTANCE u_capture)
  (DELAY (ABSOLUTE (IOPATH (posedge CK) Q (0.140:0.140:0.140) (0.120:0.120:0.120))))
  (TIMINGCHECK
    (SETUPHOLD D (posedge CK) (0.045:0.045:0.045) (0.015:0.015:0.015))
  )
)
~~~

The launch clock-to-Q delay at max is 0.140 ns (rising output), the AND gate A-to-Y delay is 0.070 ns, and the interconnect delays between them might add, say, 0.050 ns and 0.040 ns. The total data arrival after a launch edge is roughly 0.140 + 0.050 + 0.070 + 0.040 = 0.300 ns plus any clock-tree insertion difference, against a setup requirement at the capture flop of 0.045 ns before the capture clock edge. If the capture clock arrives at 0.280 ns after the launch clock (negative skew of 0.020 ns in this simplified picture), the data arrives 0.020 ns after the required setup window, and a setup violation can occur if this path is exercised and sensitized. STA would report this path and its slack; GLS would report it only if the test toggles the launch flop and the AND output transitions in a way that arrives inside the setup window at the capture flop.

This trace illustrates three lessons. First, timing violations in GLS are stimulus-dependent: a path must be sensitized by actual transitions. Second, SDF numbers become meaningful only in combination with clock arrival times and clock tree delays, which is why post-layout SDF and clock-tree-aware netlists must be paired. Third, a single path with negative slack in STA should already be fixed; GLS is not a substitute for closing timing. If GLS finds a setup violation on a path STA reported as meeting timing, the cause may be a difference between the SDF and SDC, a wrong corner, an unconstrained or differently propagated clock, or a model timing check that does not match the STA library view.

> **Quick check:** STA reports positive setup slack on a path at the slow corner, but GLS at the slow corner reports a setup violation on the same path. Name three plausible causes. **Answer:** The GLS SDF might be from a different netlist or corner than STA used; the clock arrival or propagated clock assumptions in GLS might differ from the SDC; the library simulation model's timing check or conditional delay might differ from the Liberty model used by STA; there could be an annotation or instance mismatch; or the simulation could be exercising a mode or clock relationship not constrained in STA. Resolve the discrepancy before signing off either result.

### A note on SDF coverage and partial annotation

Many projects use partial timing annotation for speed or because some blocks are hard macros with no timing model. Partial annotation is acceptable only if it is explicit. A flow might annotate the full netlist with SDF except for analog macros that are black-boxed with vendor models, or might run a block-level timing GLS with unit delays on a testbench shim and full SDF on the block. In both cases, the scope document should list:

- Which modules and instances have annotated SDF delays and timing checks.
- Which are zero-delay, black-boxed, or modeled only functionally.
- Which paths cross the boundary between timed and untimed regions.
- Why the omissions do not affect the conclusions drawn from the run.

Without that scope, a GLS pass can create false confidence about timing paths that were never delayed or checked. A complementary technique is to run a negative control: deliberately introduce or use an SDF at an extreme corner or with a known timing violation to prove that timing checks are enabled, annotation is effective and the test would actually fail. A negative control is especially valuable in new GLS environments because it validates the testbench, annotation flow and violation reporting together.

> **Quick check:** How would you prove that your timing GLS environment can actually detect a timing violation? **Answer:** Run a small negative-control test with a deliberately failing condition, such as a testbench that drives data across a flop's setup window, a clock period below the annotated limit, or a cell instance with a known violating path. Confirm that the library model prints a violation, drives X via its notifier and that the regression reports failure. If nothing happens, timing checks or annotation are not effective.

## Library cell models, specify blocks and notifiers

### Behavioral model plus specify block

A gate-level library model usually has two parts working together: a behavioral or UDP core that implements the logical function and state, and a \`specify\` block that declares module path delays and timing checks. In simulation, the specify block's path delays are annotated from SDF, and its timing-check tasks monitor signal events against the annotated limits. When a check fails, the check task toggles a notifier register or variable. The behavioral core responds to the notifier by driving the affected output or state to X, which then propagates through the netlist.

The following simplified flop model shows the structure. It is illustrative rather than a complete foundry model; real library models include conditional paths, scan pins, reset and set behavior, x-handling options and often UDP tables for accurate edge behavior.

~~~systemverilog
module dff_timing (
  input  logic clk,
  input  logic rst_n,
  input  logic d,
  output logic q
);
  logic notifier;

  always @(posedge clk or negedge rst_n) begin
    if (!rst_n)
      q <= 1'b0;
    else
      q <= d;
  end

  // A notifier event corrupts the state in simulation.
  always @(notifier)
    q <= 1'bx;

  specify
    specparam t_ckq     = 0.0;
    specparam t_setup   = 0.0;
    specparam t_hold    = 0.0;
    specparam t_recrem  = 0.0;

    (posedge clk => (q : 1'b0)) = (t_ckq, t_ckq);
    (negedge clk => (q : 1'b1)) = (t_ckq, t_ckq);

    $setuphold(posedge clk, d, t_setup, t_hold, notifier);
    $recrem(posedge clk, negedge rst_n, t_recrem, t_recrem, notifier);
  endspecify
endmodule
~~~

The \`specparam\` defaults are zero in this teaching model; SDF annotation replaces them. The path declaration \`(posedge clk => (q : 1'b0))\` describes a clock-to-q path with a resulting output value. The \`$setuphold\` task checks that \`d\` is stable for the setup time before and the hold time after \`posedge clk\`, and \`$recrem\` checks that the asynchronous reset \`rst_n\` is released cleanly relative to \`posedge clk\` and does not change in the removal window. When a violation occurs, \`notifier\` toggles, and the second process drives \`q\` to X.

Real models are more complex: they may use UDP truth tables for flops, delayed signals to support negative timing checks, separate notifiers for setup/hold and recovery/removal, conditional timing checks that apply only when reset is inactive or scan enable is in a particular state, and messages controlled by severity or tool options. You should not write production cell models manually; use the foundry or FPGA vendor simulation libraries matched to the SDF generation library. You should, however, understand the model's structure well enough to read timing violations and reason about X behavior.

> **Quick check:** In the model above, a setup violation occurs on \`d\` at a clock edge. What happens to \`q\` and why does the testbench perhaps not fail until much later? **Answer:** The \`$setuphold\` check toggles \`notifier\`, which triggers the notifier process and drives \`q\` to X. The X may propagate through many downstream gates and flops, and the testbench may only observe it when that state reaches an output or scoreboard comparison, possibly many cycles later. The timing-check message and the resulting X are the clues to trace back to the violation.

### Timing checks and their failure semantics

Timing-check tasks monitor transitions on reference and data events. Their exact argument conventions and negative-limit handling are defined by IEEE 1800 and the library model. At a practical level, you should know what each check protects against and how it behaves in GLS:

| Check | Protected condition | What a violation usually causes | Typical GLS clue |
|---|---|---|---|
| Setup | Data arrives and stabilizes before the active clock edge by the setup limit | Flop may capture unknown or wrong data; notifier drives Q to X | "setup violation" message on a D pin and a CK edge; X appears one clock later |
| Hold | Data stays stable after the active clock edge for the hold limit | Flop may capture new data too early or go metastable; notifier drives Q to X | "hold violation" message on D and CK; frequent at fast corner or with racey testbench stimulus |
| Recovery | Asynchronous reset or set releases at least the recovery time before the active clock edge | Flop may fail to exit reset cleanly; notifier drives Q to X | "recovery violation" on reset release; X spreads into state machines at reset exit |
| Removal | Asynchronous reset or set does not assert or deassert within the removal window after the active clock edge | Flop may enter or exit reset incorrectly; notifier drives Q to X | "removal violation" on reset assertion/deassertion near clock edge |
| Width | A pulse on clock, reset or other control is at least the minimum high or low width | Flop may miss or produce undefined output; notifier drives X | "width violation" on a runt pulse or glitch on clock/reset |
| Period | Clock period is at least the minimum period | Flop may not function correctly; notifier drives X | "period violation" when testbench runs clock faster than the library allows |
| Skew and nochange | Related signals change within a forbidden window or exceed allowed skew | Model-dependent; can corrupt interface or memory sampling | Violation on a macro interface or bus protocol |

A timing violation is not always a real silicon bug. It can come from:

- **A real timing failure:** the path, reset or clock network does not meet its constraint for the chosen corner and the device would fail or be unreliable.
- **A testbench stimulus race:** inputs change in the same simulation time step as the active clock edge, or the testbench drives with blocking assignments on the clock edge so the model sees a hold violation that a real synchronous interface would not produce.
- **A constraint mismatch:** the testbench runs a clock frequency or clock relationship outside the characterized mode, the SDF corner does not match the mode, or a generated clock is modeled with the wrong relationship.
- **SDF or model mismatch:** delays were annotated from a different netlist, wrong library model has different checks, or negative timing checks were not handled, producing spurious violations.
- **A missing timing exception or mode handling:** scan-mode, test-mode or power-mode paths are being checked against functional limits, or vice versa.
- **Expected behavior during reset or mode transitions:** for example, asynchronous reset deassertion in a reset synchronizer can legitimately violate recovery on the first stage even when the synchronizer is designed for it. The model's X notifier behavior then needs careful analysis rather than blind acceptance or suppression.

The triage sequence for a timing violation is therefore: record the exact check, cell instance, port, simulation time, clock edge and mode; inspect the waveform and testbench stimulus around that time; compare with STA or SDF constraints; determine whether the violation is real or an artifact; and document the disposition. Simply grepping for "Error" and rerunning with timing checks disabled is never acceptable for sign-off.

> **Quick check:** A fast-corner GLS shows hold violations on several input ports of the DUT on almost every clock edge. The testbench drives inputs using blocking assignments in an \`always @(posedge clk)\` block. What is the likely cause and the proper fix? **Answer:** This is a classic testbench race. Driving DUT inputs at the same active clock edge with blocking assignments can create zero or very small data changes relative to the DUT's clock, violating hold checks at the input flops. Drive inputs on the opposite clock phase or through a clocking block with a defined output skew so they change safely away from the active edge, then rerun. If violations remain with clean stimulus, they represent real hold issues or incorrect clock relationships.

### Negative timing checks and delayed signals

Modern libraries often need to check setup and hold for signals that arrive before or after the clock in ways that cannot be represented with simple positive limits, especially for negative-edge flops, latches, multi-phase macros and interfaces where the clock and data arrival windows overlap. A library model may contain negative timing check limits and delayed versions of data or reference signals to make the checks computable. IEEE 1800 defines optional delayed-signal arguments to timing-check tasks and specifies how simulators compute delays for negative checks.

From a user's perspective, the important points are:

- Simulators have options controlling how negative timing checks and delayed signals are handled. If these options are wrong or unsupported, timing checks may be skipped or mis-evaluated, or the annotation report may list unmatched timing checks.
- When SDF contains negative timing-check values or the model uses delayed signals, check the library documentation and simulator report to ensure these checks are active. Do not assume a run with no reported violations actually evaluated them.
- When debugging a violation on a cell with negative timing checks, look at both the actual port waveforms and the model's internal delayed net names. The reported violation time may be shifted relative to the pin edge by the model's delayed signals.
- If a library model has a known bug or unsupported construct, record the issue and upgrade the library or tool. Overriding timing checks on a class of cells is a broad waiver that must be justified and reviewed.

### State-dependent timing checks and conditional paths

Cell delays and checks often depend on operating state. A scan flop has functional D paths and scan SI paths with different timing checks selected by scan-enable; a clock gate has enable setup/hold checks relative to the clock and maybe test-enable checks; a mux has paths selected by select values; a memory model has setup, hold and output access checks that depend on controls. SDF and library models represent these with conditions and conditional entries. GLS must exercise the cell in the state that matches the mode and SDF generation assumptions:

- In functional mode, scan-enable is tied inactive and scan chains are not shifting. Functional-path delays and checks should apply.
- In scan shift mode, scan-enable selects scan data paths; scan clock timing and lockup latch behavior dominate, and functional data paths may be blocked or untested.
- In scan capture mode, the clock may be pulsed through an OCC or test clock controller, and capture timing can differ from shift timing.
- In low-power modes, isolation clamps outputs and retention saves state; timing checks on clamped or power-gated paths may not apply.
- In clock-gating cells, the enable must meet checks relative to the clock and must not glitch or change while the gate is transparent. A glitch on a gated clock can create false clock edges or width violations.

A timing GLS run that mixes modes, or omits mode setup, can produce violation messages that reflect an illegal mode combination rather than a design bug. Conversely, if scan mode is not exercised, scan timing checks and scan chain interactions are not verified. Mode coverage must be an explicit part of the GLS plan.

> **Quick check:** Functional GLS passes, but scan-shift GLS shows setup/hold violations on many scan flops' D pins. What should you check first? **Answer:** Check whether scan-enable and scan-chain configuration are actually in scan shift mode and whether the SDF was generated for the post-DFT netlist and scan mode. If scan-enable is not properly asserted, the simulator may be checking functional D paths while scan stimulus changes SI pins; if the wrong SDF or netlist is used, scan mux paths and delays are mismatched. Confirm mode, netlist, SDF and library model consistency before treating the violations as design bugs.

### How X behaves through gate-level logic

Gate-level X behavior is not intuitive if you learned RTL simulation first. Verilog and SystemVerilog gate primitives and UDPs have specific four-state truth tables, and cell models use those tables or equivalent logic. Some basic examples:

| Gate or expression | Inputs | Output | Note |
|---|---|---|---|
| AND | 0 and X | 0 | A controlling 0 dominates X |
| AND | 1 and X | X | X propagates |
| OR | 1 or X | 1 | A controlling 1 dominates X |
| OR | 0 or X | X | X propagates |
| XOR | X and 0 | X | X propagates |
| Mux \`sel ? a : b\` | sel X, a 0, b 0 | 0 | Both data inputs equal, so output is known in many gate/UDP models even though select is X |
| Mux \`sel ? a : b\` | sel X, a 1, b 0 | X | Different data values with unknown select produce X |
| Flop D input | X at active clock | X | Unless reset dominates or clock not active |
| Latch | enable X, D stable | Depends on model | Can be X or retain state depending on UDP/model behavior |

RTL simulation has additional optimism from procedural constructs. An \`if (cond)\` with \`cond\` equal to X takes the else branch because X is not true. A \`case\` with an X selector and no matching arm takes the default, and \`casex\` or \`casez\` may treat X bits as wildcards. These semantics can hide uninitialized signals in RTL. At gate level, the same intended logic becomes gates and muxes where an X select can produce X at the mux output, and a library flop with an X input captures X.

Consider a small example. RTL computes an output with a conditional assignment:

~~~systemverilog
always_comb begin
  if (mode)
    data_out = data_in;
  else
    data_out = 8'h00;
end
~~~

If \`mode\` is X in RTL simulation, \`if (mode)\` takes the else branch and \`data_out\` is 8'h00, hiding the uninitialized mode. In the netlist, the synthesis tool maps this to a mux with \`mode\` as select and \`data_in\` on the true input. If \`data_in\` is nonzero and \`mode\` is X, the gate-level mux output becomes X. The RTL design was relying on X optimism. The fix is not to force the netlist mux; it is to initialize or reset \`mode\` and qualify the output with valid state.

The inverse also occurs. A gate-level design can be X-pessimistic because reconvergent logic represents the same unknown signal through multiple paths that the gate-level model cannot correlate. For example, a select signal and its complement both derived from an unknown source can feed a mux or decoder such that the gate-level model produces X even though a real circuit would settle consistently to one valid value once the unknown source resolves. This X pessimism can cause GLS failures that do not correspond to a silicon failure. However, X pessimism is a diagnosis to be proven, not an excuse: first identify the unknown source and determine why it is unknown after reset release. If the source is a legitimately uninitialized datapath not qualified by valid, that is a real initialization or X-propagation bug. If the source is a reset synchronizer flop that legitimately may resolve on either side, the X may need special modeling or a simulation technique.

> **Quick check:** A testbench passes RTL simulation because \`if (start)\` takes the else path when \`start\` is X. It fails at gate level because an output becomes X. Is the gate-level failure a tool bug? **Answer:** Not necessarily. The gate-level mux correctly propagates the unknown select when the two data inputs differ. The RTL simulation was optimistic. The real fix is to reset or initialize \`start\` and qualify data with valid handshaking. If the X source is a legitimate power-on unknown that is guaranteed not to be consumed until initialized, add qualification logic or check that the testbench is not observing the output too early.

### Initialization and reset in gate-level simulation

RTL simulation often starts with initialized registers (declaration initializers, \`initial\` blocks, default values) or with X that gets cleared by reset before any observable output. A real gate-level netlist has no automatic initial state for standard flops and memories unless the library model or chip mechanism provides one. Common initialization mechanisms are:

- **Reset:** chip-level power-on reset, hardware reset and software-triggered resets distributed through reset synchronizers and reset trees. Reset must reach every state element that needs known state before use.
- **Scan or test initialization:** scanning in a pattern or running a memory initialization test to make state and memories known.
- **Memory preload:** testbench or boot code loads memory through a supported port or vendor model load task. Backdoor writes into RTL arrays do not translate to a gate netlist.
- **Boot firmware/ROM:** reads from a ROM or boot path initialize configuration registers before functional traffic.

A GLS test must follow the real initialization sequence. If the testbench relies on an RTL initializer, the gate netlist will start with X. If memories are loaded through a vendor load task, the load must happen before reads and the model must support the operation. If scan mode is used to initialize flops, the scan controller and clock/reset modes must be set up correctly.

A recommended rule is that after reset is released and before functional traffic begins, all control, handshake, valid, interrupt, clock-gate enable and state registers must be known, and all datapaths must be qualified by known valid signals. Datapath registers may remain unknown until loaded, which is acceptable if no output or control decision depends on them while invalid. This leads to two complementary checks:

1. **Requirement or lint checks:** every control and handshake register has a reset or is shown to be initialized before use; no uninitialized state can reach outputs or control.
2. **Simulation checks:** after reset release, assertions or monitors flag \`$isunknown\` on outputs, control signals, handshake signals, interrupts and state that must be known. X on datapaths while valid is low is allowed but checked when valid asserts.

> **Quick check:** A gate-level simulation testbench initializes a large configuration register array with a hierarchical assignment \`dut.u_cfg.regs = 0;\` at time zero. RTL simulation works, but GLS fails with X on configuration outputs. Why? **Answer:** The hierarchical reference and array may not exist in the synthesized netlist after optimization, flattening or register duplication, or the testbench may not elaborate or may not update the actual mapped flops. Use the real reset/configuration write sequence or vendor memory initialization mechanism. Backdooring RTL internals is not a GLS initialization strategy.

### Clocks, clock gates, reset trees and sequential structures

Gate-level simulation is especially valuable for checking structures that are invisible or idealized in RTL:

- **Clock buffers and clock tree insertion delay:** post-CTS netlists have clocks distributed through buffers with real delays. GLS at min and max corners exercises clock path delays and interactions, though STA is still the authority on clock skew closure.
- **Clock gates:** an integrated clock gate (ICG) cell latches the enable and gates the clock. GLS checks that the enable meets setup/hold relative to the clock, that the gate does not glitch when enabled changes, and that gated flops still receive clean clock edges. A functional test with gating active and disabled, plus transitions of the enable while the clock is running, is valuable.
- **Clock muxes and test clocks:** scan, debug and functional clocks may be muxed. A glitch-free clock mux has a controller that only switches when clocks are in safe states. GLS should exercise mux selection at least at the controller level and in scan/fast clock modes. A testbench that changes the mux select arbitrarily can create clock glitches and width violations that are testbench artifacts or real mux hazards depending on whether the mode is legal.
- **Reset synchronizers:** asynchronous assert, synchronous deassert reset synchronizers are built from flops with asynchronous reset and shift constants. In GLS, recovery/removal checks on the first synchronizer flop can fire when the top-level asynchronous reset is deasserted near a clock edge. Depending on the library model, the first flop's output may turn X through its notifier, and because reset is already deasserted, the X can pass to the second flop and hold the domain in X indefinitely. This is a known GLS issue for standard reset synchronizers. Understanding whether the library provides special synchronizer cells, whether the simulator has notifier controls, and how the reset controller sequences top-level reset release is essential. Do not simply force the reset nets or disable timing checks globally; analyze the reset architecture and use the supported library or flow mechanism.
- **Synchronizer chains for CDC:** two-flop synchronizers are structural metastability mitigations. Digital timing simulation does not model continuous-time metastability probabilities; if a clock edge arrives near a data transition, the model's setup/hold check produces X through the notifier rather than a probabilistic old-or-new decision. This is pessimistic compared with real hardware but useful as a red flag: if the crossing should be properly synchronized, the first flop may see a changing data input, and its output could be X in simulation. The second flop normally samples the first flop output a full cycle later when it has resolved to a valid value in hardware, but in a simple notifier model the X may persist. Specialized CDC simulation models or simulation options are sometimes used to model synchronizer behavior without X propagation; otherwise teams examine each occurrence carefully. GLS is not a substitute for static CDC analysis, and static CDC analysis is not replaced by a GLS pass.

The synchronizer example highlights a recurring theme: gate-level models are designed to be conservative and to flag timing-check violations, not to model the statistical resolution of metastability or the graceful recovery of a synchronizer. Every X or violation on a clock, reset or synchronizer structure needs an engineering explanation grounded in the actual circuit and library model.

> **Quick check:** Why should a team not simply disable timing checks on all reset synchronizer cells to make GLS pass? **Answer:** A blanket disable hides real reset recovery/removal failures on the synchronizer's first stage and may also mask reset tree glitches or incorrect reset sequencing. If the library has a synchronizer-specific model or recommended flow treatment, use that limited, documented mechanism. Otherwise analyze each reset path, ensure the top-level reset release is controlled, and record a narrow justified exception for the specific cell class and mode rather than disabling all checks globally.

### Memories, macros and black boxes

Memories and hard macros are often the most complex GLS models. A memory model may have:

- Separate functional and timing modes, or a vendor-supplied back-annotated model for SDF.
- Setup, hold, access-time and pulse-width checks on address, data, chip enable, write enable and clock pins.
- Built-in memory arrays that start X unless initialized through a load task or write sequence; bit-cell X behavior may be optimistic or pessimistic depending on the model.
- Output hold and access delays that change with read/write mode and corner.
- Vendor-specific options for timing checks, warning severity and X behavior.

When a macro is black-boxed or replaced with a behavioral model in GLS, the paths through it are not timing-annotated. The read data may return at zero delay or after a unit delay, which can cause false hold issues or hide setup issues at the macro interface. Conversely, using a full timing model with a testbench that drives controls on the clock edge can cause spurious violations. Document each macro's model type, version, timing mode and initialization mechanism.

For black-boxed modules with no simulation model, the flow should at least provide port timing or explicit zero-delay assumptions and record the gap. If an analog or PHY macro is excluded from timing GLS, tests involving it should be limited to digital-side interface checks, with a separate mixed-signal or vendor-specific verification plan.

### What digital GLS does not model

It helps to state the boundaries clearly so GLS is used for what it can prove:

- **No continuous-time metastability probability:** library timing checks flag violations and may inject X, but they do not compute MTBF or resolve metastability over time as a physical circuit would. Static CDC/RDC analysis and synchronizer design handle metastability.
- **No analog behavior:** PLLs, DLLs, oscillators, high-speed SerDes analog front ends, power switches and voltage regulators need behavioral or analog models. GLS with digital abstractions only verifies the digital interface around them.
- **No full-chip timing closure:** STA verifies setup/hold across all paths and corners. GLS checks exercised paths and interactions with library cells, reset, clocks and testbench behavior.
- **No proof of functional correctness:** RTL and formal verification establish the function; GLS reuses a small test portfolio to validate implementation, timing interactions and initialization.
- **Limited power-awareness unless modeled:** Gate-level power-aware simulation requires UPF-aware simulation, power-switch and isolation cell models, and retention strategy support. Without those, low-power behavior is not exercised.
- **No DFT coverage by itself:** Scan tests in GLS test interface, shift and control interactions under timing, but ATPG coverage and scan chain integrity are separate verification activities.

> **Quick check:** A team wants to use GLS with SDF to replace static CDC analysis because the netlist has real two-flop synchronizers and timing checks. What is wrong with this plan? **Answer:** GLS cannot prove that every crossing between asynchronous domains is properly synchronized, that synchronizer structures are preserved, that multi-bit buses are coherent, or that reset-domain crossings are safe. It exercises only the crossings and scenarios stimulated, and timing checks/X behavior on synchronizer models are pessimistic rather than a CDC proof. Keep static CDC/RDC analysis and use GLS for complementary integration and timing checks.

## Summary of SDF and cell-model mechanics

- SDF is a tool-independent ASCII annotation format holding CELL, DELAY and TIMINGCHECK data with min:typ:max tuples and a TIMESCALE header; the netlist, library models and SDF must come from matching revisions and stages.
- IOPATH entries annotate cell arcs, INTERCONNECT entries annotate hierarchy paths, and timing-check entries annotate setup, hold, recovery, removal, width, period and related limits.
- Annotation coverage matters as much as simulation pass/fail: matched cells, ports, interconnect and timing checks must be audited against a documented threshold, with black boxes and partial timing explicitly scoped.
- Library cell models use specify blocks and timing-check tasks; violations toggle notifier variables that typically force outputs or state to X.
- X behavior at gate level differs from RTL: gate primitives propagate X according to four-state tables, muxes with unknown select can produce X or a known value depending on data inputs, and library notifiers inject X on timing violations.
- Initialization must use real resets, scan or supported memory preload mechanisms; backdooring RTL internals is fragile and often impossible in the netlist.
- Clock gates, clock muxes, reset synchronizers, CDC synchronizers and macro interfaces are key GLS targets, and known model pessimism on synchronizers or reset synchronizers must be handled by explicit engineering analysis, not blanket suppression.

## Building a gate-level testbench

### Reuse with adaptation, not blind reuse

Most teams do not write a separate verification environment for GLS. They reuse the RTL environment's stimulus, sequences and scoreboard, but adapt the DUT binding, timing discipline, initialization and checking. Blindly rerunning an RTL test on a netlist usually fails for reasons unrelated to the design: hierarchical references do not resolve, the testbench drives signals on the active clock edge and creates races, backdoor memory loads disappear, and X checks are either missing or overly broad.

A practical GLS environment has these layers:

| Layer | RTL environment | GLS adaptation |
|---|---|---|
| DUT binding | RTL module with internal signals visible | Netlist top and library models; only ports guaranteed; optional preserved probe points |
| Clock and reset generation | Often behavioral, can change at arbitrary time | Realistic reset sequencing and clock startup; defined drive timing relative to clocks |
| Stimulus drivers | May drive on clock edge or use clocking blocks | Drive away from active edges with clocking blocks or defined skew; no zero-time races |
| Monitors and scoreboards | May sample internal RTL state and arrays | Port-level monitors, protocol checkers bound to ports or stable buses, approved assertions |
| Memory/VIP models | RTL behavioral memory or VIP | Same VIP where port-compatible, or vendor macro models with timing; supported preload |
| Checking | 4-state X checks, assertions, coverage | X-aware checking with reset masks, \`$isunknown\` on control and outputs, timing-violation watchdog, annotation audit |
| Test selection | Full regression or broad random suites | Targeted portfolio of high-value tests, seeds and modes, run across corners and configurations |

The DUT wrapper is the cleanest place to handle netlist differences. A thin wrapper around a functional interface can expose a stable set of signals to the testbench, map them to netlist ports, tie off DFT or test pins in functional mode and isolate the testbench from port changes. For scan and power tests, separate wrappers or mode-control sequences set the DFT and power pins appropriately. Any wrapper logic must be transparent and must not add timing paths that distort the DUT's actual input/output timing.

### Race-free clocking and stimulus

The most common reason a GLS test fails only with SDF is a testbench race. In RTL simulation with zero delays, driving a DUT input with a blocking assignment in the same time step as the active clock edge usually lets the DUT sample the old value or new value depending on event ordering. Because both RTL and testbench are in the same simulator event queue, the behavior can look deterministic, but it is not a clean synchronous interface. At gate level with SDF, the clock takes time to travel through clock buffers to the flops while the testbench input arrives at the port at time zero or with a different delay. A change that was harmless in RTL lands inside the flop's hold window, causing hold violations and X.

Race-free practices include:

- **Drive synchronous inputs away from the active clock edge.** Use a SystemVerilog clocking block with a defined output skew, drive on the falling edge or after a small delay greater than the input hold requirement, or use a synchronous driver process scheduled on a non-sampling phase.
- **Sample outputs after they have settled.** Use clocking blocks with an input skew after the active edge or wait for output valid/protocol handshake. Do not sample a combinational output in the same delta cycle as its input change.
- **Avoid blocking assignments driving DUT inputs at the active edge.** Use nonblocking assignments or clocking-block drives consistently, and avoid mixing \`always @(posedge clk)\` stimulus with clocking-block stimulus in the same interface.
- **Keep clock and reset generation clean.** Generate clocks from a single source with defined phase and period. Do not create clocks with zero-width glitches or combinational gates in the testbench. Model asynchronous resets with defined assertion and release timing and use the real reset controller or reset synchronizer where appropriate.
- **Account for clock tree delay and history.** For a post-layout clock tree, the clock token at a flop arrives later than the testbench clock reference. Save/restore and synchronizer behavior depend on clock tree latency; if the testbench drives inputs relative to the external clock port, the DUT's input timing is the specification being checked, so use the interface protocol's clock relationship and timing constraints.

A small GLS testbench skeleton illustrates the ideas, though real environments may use UVM or a custom testbench framework:

~~~systemverilog
\`timescale 1ns/1ps

module tb_gls;
  logic clk;
  logic rst_n;
  logic [7:0] din;
  logic       din_valid;
  logic       din_ready;
  logic [7:0] dout;
  logic       dout_valid;
  logic       dout_ready;

  // DUT is the synthesized netlist top. No internal probes.
  spi_boot_ctrl dut (
    .clk        (clk),
    .rst_n      (rst_n),
    .din        (din),
    .din_valid  (din_valid),
    .din_ready  (din_ready),
    .dout       (dout),
    .dout_valid (dout_valid),
    .dout_ready (dout_ready)
  );

  // Clocking block drives inputs with skew and samples outputs before the next edge.
  clocking cb @(posedge clk);
    default input #1step output #0.500;
    output din, din_valid, dout_ready;
    input  din_ready, dout, dout_valid;
  endclocking

  initial clk = 1'b0;
  always #5 clk = ~clk;  // 100 MHz example, 10 ns period

  initial begin
    $timeformat(-9, 3, " ns", 12);
    $sdf_annotate("spi_boot_ctrl_slow_max.sdf", dut, , "sdf_slow_max.log", "MAXIMUM");
    rst_n     = 1'b0;
    din       = 8'h00;
    din_valid = 1'b0;
    dout_ready = 1'b0;
    repeat (10) @(posedge clk);
    // Release reset away from the active edge through a clocking-block drive.
    cb.dout_ready <= 1'b1;
    // Drive rst_n using a negedge-aligned process or reset controller in a real bench.
    @(negedge clk);
    rst_n = 1'b1;
    // Wait for reset synchronizer and boot sequence, then send transactions.
    repeat (4) @(posedge clk);
  end
endmodule
~~~

The skeleton is incomplete as a test but shows several important habits: the DUT has only port connections, the SDF is annotated with a logged report and explicit corner, the timescale is declared, stimuli use a clocking block with output skew and sampling uses \`#1step\` input skew, and reset release is deliberate. In a real testbench the reset release should follow the device's reset sequence, and the clocking-block drive of \`rst_n\` would need careful handling because \`rst_n\` is asynchronous; a dedicated reset driver that controls assertion and release relative to the clock, or the DUT reset controller, is safer than ad hoc assignments.

> **Quick check:** Why can a testbench that passes zero-delay GLS produce hold violations only after SDF annotation? **Answer:** With SDF, the clock reaches the DUT's flops after the clock tree delay, while testbench-driven data may reach the DUT input flops at a different time. If data changes in the same simulation time step as the testbench clock edge, the arrival at the flop relative to its delayed clock can fall within the hold window. Zero-delay GLS hides this because clock tree and data path ordering differ. Race-free stimulus changes data away from the active edge and accounts for interface timing.

### Reset and initialization sequence in GLS

Reset deserves its own testbench design. A chip or block may have power-on reset, external reset, watchdog reset, software-triggered per-block resets and scan reset controls. The GLS testbench should reproduce the real reset sequence:

1. **Power-up with clocks running or stopped as specified.** Some designs require clocks toggling during reset for reset synchronizers to release, others assert reset with clocks stopped. Model the actual requirement.
2. **Apply reset for the specified duration and release at a legal point.** If an asynchronous reset input is released near a clock edge, flops can violate recovery/removal, especially in gate-level simulation. System reset controllers or reset synchronizers should make reset release synchronous to each domain, but the top-level reset pin may be asynchronous and board-level reset sequencing may matter.
3. **Wait for reset synchronizers and boot state.** Different clock domains release reset at different times depending on synchronizer depth and clock frequency. The testbench must wait for a defined ready or boot-done signal, not a fixed small number of external clock cycles.
4. **Initialize memories and configuration.** Use the real boot path or supported model preload. Then check that control registers, clock enables, interrupts and valid signals are known before enabling traffic.
5. **Exercise mid-operation reset.** A reset during an active transaction, during clock gating, while a scan or test mode is active, or during a power transition tests reset-domain crossing, glitch and recovery behavior. These tests are especially valuable in SDF timing GLS.

> **Quick check:** A testbench releases an active-low reset exactly at the rising edge of \`clk\` in zero time and many flops go X only in SDF GLS. What is the likely explanation and what should change? **Answer:** The reset release violates recovery/removal timing at flops because it occurs in the clock edge window; library timing checks trigger the notifier and drive X. Real hardware would also risk metastability and inconsistent reset exit. Use the design's reset synchronizer or a reset controller to release reset synchronously per domain, and make the testbench model a legal asynchronous release or a defined reset sequence.

### X-aware scoreboards and assertions

RTL scoreboards often use \`===\` or compare \`!==\` only in error branches. In GLS, X on DUT outputs during reset or before valid is normal, while X during valid data is a failure. The testbench must distinguish these situations without masking real bugs. Strategies include:

- **Protocol qualification:** only check data when \`valid && ready\` is true and known. If \`valid\` itself is X when it should be known, flag it immediately.
- **Reset masks with explicit windows:** disable scoreboard comparisons while reset is asserted and for a defined recovery period after release, but record any X on control outputs after the known-good point. Do not use a global wildcard mask on all X for the entire test.
- **Unknown checks on critical signals:** use \`$isunknown\` on outputs, interrupt lines, bus request/grant signals, clock enables, reset controls and handshake flags. A typical assertion is \`assert property (@(posedge clk) disable iff (!rst_n) !$isunknown(valid));\` once the design is out of reset.
- **X detection at interfaces and memories:** macros may output X when not enabled or before initialization. Check that X does not appear when the macro is read after a valid write or initialization.
- **No X injection in pass criteria:** a test that completes with X on an output but never samples it is not a pass if that output should have been checked. Coverage of outputs and key scenarios helps expose blind spots.

Assertions that were written against RTL internal signals may need to be bound to ports or preserved nets. If an assertion observes a signal that synthesis optimized differently, re-express the property at a stable interface or create a dedicated checker module connected to ports. Avoid overly internal assertions that make GLS brittle; use them selectively where a critical property is not visible at ports.

### Simulator performance and debug preparation

Gate-level timing simulation is slow for three main reasons: many more processes and events than RTL, SDF delays create huge event activity, and library models are complex. Practical speedups include:

- **Simulate only what you need:** a targeted test list and useful seeds instead of the full RTL regression.
- **Use fast compiled or optimized simulator modes:** compile netlist and libraries once, reuse snapshots or save/restore for deep boot sequences if supported, and avoid unnecessary waveform dumping in passing runs.
- **Dump waveforms selectively:** enable full waveform dumping only for failing tests or around the failure window. For X debugging, dumping the cone of influence of an unknown output is far cheaper than dumping the whole chip.
- **Use two-state or reduced-strength modes carefully:** some tools offer faster modes that reduce X handling or strength checking. These can be useful for throughput tests but must not replace four-state timing GLS for sign-off.
- **Parallelize across tests, seeds and corners:** each GLS run is independent; distribute runs across compute, but keep consistent library, netlist and SDF hashes.
- **Record mapping information:** preserve synthesis name mapping or hierarchy reports so a gate-level instance can be related to RTL. Without a mapping, debugging an optimized netlist is painful.
- **Compile with debug visibility where affordable:** retaining some hierarchy or signal names helps waveform reading; fully flattening optimizes performance but hurts debuggability. Make this trade-off explicit.

> **Quick check:** A GLS regression is taking days because every test dumps a full-chip waveform and runs the full chip boot sequence. Suggest three improvements that preserve sign-off value. **Answer:** Dump waveforms only on failure or from a checkpoint near the failing window; use targeted tests that skip unrelated boot steps or start from a verified save/restore state where supported and semantically valid; parallelize tests and corners; and use coverage/protocol monitors to confirm the shortened tests still exercise the intended paths and modes.

## DFT, scan and test-mode gate-level simulation

### Why scan-mode GLS is different

Scan insertion changes the netlist substantially. Flip-flops become scan cells with scan-in, scan-enable and scan-out; scan chains connect flops serially; clock and reset controllers may be added or modified for test; lockup latches manage clock skew between scan segments; on-chip clock controllers generate shift and capture clocks; and test-mode signals reconfigure clocks, resets and muxes. Functional tests usually run with scan enable inactive and test mode off, so they do not exercise these structures. Scan-mode GLS is required to check that the post-DFT netlist works in test modes and that DFT structures do not break functional behavior.

A typical scan flow has at least these modes:

| Mode | Purpose | What GLS should check |
|---|---|---|
| Functional mode | Normal mission operation with scan inactive | Core functional timing, reset, boot, clock gating and I/O behavior post-DFT |
| Scan shift mode | Load and unload scan chains slowly through scan-in/scan-out | Scan chain continuity, shift timing, lockup latches, scan enable path, reset held inactive, test clock controller shift clock behavior |
| Scan capture mode | Capture functional logic values into scan cells | Capture clock pulse generation, at-speed or slow-speed timing, reset state, clock muxing, interaction with functional clocks |
| At-speed test mode | Launch and capture with high-speed clocks for transition delay tests | OCC clock pulse alignment, clock tree paths, setup/hold margins, SDF corner selection, scan chain timing on capture |
| BIST or memory test mode | Built-in self-test controllers exercise logic or memories | Controller sequencing, compare logic, repair or status paths if relevant |
| Boundary scan or debug mode | JTAG or debug access to pins or internal registers | TAP controller reset, clocking, mux isolation, absence of interference with functional logic |

### Practical scan GLS flow

Scan GLS is usually driven by tester-oriented patterns, not random functional stimulus. The testbench or a pattern translator applies scan-in vectors, pulses shift and capture clocks, and observes scan-out values. A common approach is to convert a small set of ATPG or scan simulation patterns into a simulator testbench or use the simulator's testbench automation flow. The goal is not to reproduce the full production test program on a simulator; it is to exercise representative chains, capture clocks and test modes on the post-DFT netlist with SDF timing.

Typical scan GLS steps:

1. **Use the post-DFT netlist and matching SDF.** DFT insertion changes instance names and adds cells. SDF must be generated after DFT or after the final physical implementation that includes DFT cells.
2. **Set up test mode and clocks.** Configure test-mode pins, scan-enable, clock mux controls and reset controls exactly as the tester would for the chosen mode. Model the OCC and shift/capture clock sequences.
3. **Initialize and shift.** Apply reset if the test sequence requires it, then shift in a known pattern, checking scan chain continuity through scan-out. Lockup latches and clock domain crossings between scan segments must not corrupt shift data.
4. **Capture and unload.** Apply capture pulse or pulses, then shift out and compare response. If using ATPG patterns, compare against expected values from an RTL or gate-level zero-delay reference simulation.
5. **Check timing violations.** In shift mode at slow clock, timing violations should be absent if the tester clock and SDF corner match. In at-speed capture, setup/hold checks are the main point and corner selection matters: a fail in GLS may correspond to an ATPG timing marginality, an OCC issue, a clock-tree problem or an SDF/model mismatch.
6. **Record modes and constraints.** Save the test-mode configuration and verify static CDC/RDC analysis included the same modes. A functional-only CDC report does not cover scan paths.

> **Quick check:** Scan-shift GLS fails because scan data is shifted by one bit position on one chain, while RTL scan simulation passes. Name likely causes in the gate-level flow. **Answer:** The post-DFT netlist and testbench scan-chain ordering or polarity may disagree, a lockup latch or clock-domain crossing in the chain may be modeled differently with SDF timing, scan-enable timing may be wrong, or the testbench pattern conversion may have an off-by-one because of reset or clock-controller latency. Compare the elaborated scan chain to the testbench model, inspect scan clock and scan-enable edges, and rerun with zero-delay GLS to separate logic ordering from timing.

### DFT and functional interaction

DFT logic can affect functional behavior in subtle ways: scan muxes add delay to every flop's D or Q path in some flows, test-mode gating can change clock or reset paths, and resets may be controllable by test logic. GLS should confirm that functional tests pass on the post-DFT netlist, which is often called post-DFT functional GLS. It catches mistakes such as a scan-enable pin left floating or tied incorrectly, a clock gate inserted for test that changes functional clock behavior, or a reset override that keeps functional logic in reset. Because scan insertion affects nearly every flop, even a small number of functional tests is valuable.

## Low-power and power-aware gate-level simulation

### What changes when power domains are added

A low-power design adds power switches, isolation cells, retention registers, level shifters, always-on controllers and power-domain crossing signals. In RTL simulation, power intent may be modeled with UPF or a behavioral power controller, and the design may ignore analog power-down physics. In gate-level simulation, the library models and UPF-aware simulation must represent what happens when a domain powers down or up:

- **Power switches:** a switched domain's supply collapses and its flops and gates lose state unless they are retention cells. The power switch model reports the domain state to the power-aware simulation framework.
- **Isolation cells:** outputs from a powered-down domain are clamped to a known value (often 0 or 1) when isolation is enabled, so the powered-on destination does not see floating or X signals. The isolation enable itself must be asserted before power-down and kept until the source is powered and stable again.
- **Retention registers:** selected state is saved to retention storage before power-down and restored after power-up. Retention save/restore controls, clocks and timing must be respected; a retention register that loses its save because of a reset, clock gate or power sequence bug is a classic low-power failure.
- **Level shifters and power-domain crossings:** signals crossing voltage domains need level shifters and may need isolation or synchronization; gate-level simulation with the right models verifies connectivity and control sequencing on exercised paths.
- **Always-on logic:** power controllers, isolation controllers, retention controllers, wake logic and reset logic remain powered and must function while other domains are off.

### Power-aware GLS scope

Power-aware gate-level simulation requires UPF-aware simulation support and power-aware models for switches, isolation and retention cells. It is significantly slower and needs a power-state testbench that can sequence power switches and verify state. It complements static low-power checks (UPF lint and structural checks, isolation/power-domain crossing analysis) and RTL power-aware verification.

A practical power-aware GLS scope includes:

- Power-up and boot from all domains off, with proper isolation clamps and reset.
- Power-down and power-up of a switchable domain with isolation enabled, confirming destination logic sees clamped values and no X.
- Retention save before power-down and restore after power-up, checking that retained registers and control state survive and non-retained state is reinitialized before use.
- Wake-up and reset sequencing, including resets that span power domains and reset synchronizers whose clocks or power may be off.
- Low-power mode entry/exit with clock gating and isolation changes, checking for glitches or handshake violations.
- Error and abort sequences, such as power-down interrupted by reset or wake event.

> **Quick check:** In power-aware GLS, an output from a powered-down domain is X at an always-on destination even though the RTL power-aware test passed. What should be checked first? **Answer:** Check whether isolation is enabled for that path before power-down, whether the isolation cell is present and correctly connected in the netlist, whether the isolation clamp value and polarity match the destination's expectation, and whether the power-aware simulation loaded the isolation cell models and UPF correctly. If isolation is missing or enabled too late, X or floating values reach the destination, which is a real low-power bug.

## Post-layout corners, modes and the GLS campaign

### Building the GLS matrix

A single GLS run is never enough for sign-off. The campaign is defined by a matrix of implementation stage, corner, mode and test family. A useful template is:

| Dimension | Typical values | Why it matters |
|---|---|---|
| Implementation stage | Pre-layout netlist with estimated SDF; post-CTS netlist; post-route final netlist; post-DFT netlist; post-ECO netlist | Different cell delays, clock tree, scan cells and fixes |
| Delay corner | Slow/max for setup; fast/min for hold; typical or specific corners for power/mode | Setup and hold failures appear at opposite corners; clock and reset interactions can differ |
| Mode | Functional with scan off; scan shift; scan capture or at-speed; low-power; debug | DFT and power modes reconfigure clocks, resets and muxes |
| Reset/boot scenario | Cold reset; warm reset; mid-operation reset; wake from retention | Reset sequencing and X behavior dominate |
| Test family | Boot and reset smoke; representative functional; critical timing and CDC scenarios; scan chains; memory; low-power sequences; error and interrupt tests | Each covers different failure mechanisms |

Not every combination is required. The plan should justify the chosen cells in the matrix by risk, coverage and runtime. For example, a project might run functional smoke and boot at slow and fast corners on the final post-route netlist, full selected functional regression at slow/max and fast/min, scan shift at slow/max and at-speed capture at the relevant sign-off corners, and a small power-aware subset at the low-power modes. Each run records the exact hashes of netlist, SDF, libraries, testbench and tool.

### Corner selection and what each corner catches

- **Slow/max corner:** long cell and interconnect delays, large clock-to-Q and setup times. Best for setup violations, long combinational paths, reset synchronizer release timing, memory access time and slow clock-gating paths. Also useful for checking that slow resets release in the correct sequence.
- **Fast/min corner:** short delays, small setup times and often shorter hold times relative to clock skew. Best for hold violations, race conditions, glitches that are normally filtered by slow logic, and short-path timing interactions. Fast corner GLS often exposes testbench races and input hold issues.
- **Typical corner:** nominal delays. Useful for general functional/timing sanity, power or mixed-mode checks if required, and comparing against lab measurements. It does not replace min/max sign-off corners.
- **Low-voltage or high-temperature corners:** library timing checks and cell delays change with voltage and temperature. Use the corner files delivered with the library and the SDF from extraction for that corner; never mix library corner models with an SDF from a different corner.

> **Quick check:** Why can a hold violation appear at the fast/min corner when the slow/max corner passes? **Answer:** At the fast corner, data paths become shorter while clock skew and hold requirements do not shrink proportionally. Data can reach a destination flop too soon after the clock edge, violating hold. Setup, by contrast, is most threatened at the slow corner when data paths are long. Both corners are needed for timing GLS coverage.

### Coverage and evidence for a GLS campaign

Simulation "pass" alone is weak evidence unless the run shows what was actually exercised. Useful evidence includes:

- **Functional checks passed:** scoreboards, protocol checkers and assertions ran and passed; no unexpected X on checked outputs; no watchdog timeout.
- **Zero unexplained timing violations:** counts of setup, hold, recovery, removal, width, period and other violations, with every violation either absent or dispositioned against a waiver.
- **Annotation coverage:** percentage of cells, ports, delays and timing checks matched, with a list of intentional exclusions and verification that exclusions do not affect the scenarios exercised.
- **Test intent coverage:** which scenarios, modes, resets, clock gates and power transitions were exercised. Functional coverage from the RTL environment can be reused if monitors are port-level; code coverage on the netlist is less portable but can be used as a rough activity check.
- **Activity at critical structures:** toggling on key nets or monitors at synchronizers, reset synchronizers, clock gate enables, memory interfaces and scan chains. For scan, verify that scan chains shifted and captured expected values.
- **Model and setup audit:** negative control proving violations are detected, annotation log reviewed, library/macro versions recorded, timescale and timing-check options verified.

> **Quick check:** A GLS run reports zero timing violations, but the annotation log shows only 55 percent of interconnect entries matched and the test under 10 microseconds exercised only reset and one short transaction. What should the sign-off owner conclude? **Answer:** Not sign-off. The run covers a small portion of the design and the incomplete annotation means many paths had no realistic delays. The test plan needs broader high-value tests, the annotation mismatch must be diagnosed and fixed or narrowly scoped, and a negative control should confirm timing checks are active. Zero violations is meaningless when coverage and annotation are inadequate.

## Debugging gate-level timing failures

### First response: stabilize the evidence

A GLS failure can consume days if debugging starts from the symptom instead of the setup. The first response should preserve and verify the run's provenance before changing any RTL, testbench or tool option:

1. **Record the exact artifacts:** netlist file and hash, SDF file and hash, delay corner selection, library and macro model versions, simulator and tool versions, test name and seed, compile options, timing-check options, plusargs and testbench revision.
2. **Confirm the flow stage:** is the netlist pre-layout, post-CTS, post-route or post-DFT? Was the SDF generated from that same stage and netlist? Was clock tree synthesis included? Was scan insertion included?
3. **Inspect the annotation report:** check matched and unmatched counts for cells, IOPATHs, INTERCONNECTs and TIMINGCHECKs, plus any skipped or ignored entries. A failure with poor annotation coverage may be an artifact; a pass with poor coverage is not a pass.
4. **Confirm timing checks and corners:** were timing checks active, was the intended min/typ/max column selected, and were there negative timing checks that the simulator handled or skipped?
5. **Preserve logs and waveforms:** copy the failing log, assertion reports, timing violation counts and a waveform around the first failure. Do not overwrite the failing run by immediately rerunning with new options.
6. **Find the first anomaly, not the last symptom:** the first X, first timing violation, first mismatch or first assertion failure is usually closest to the cause. Later failures are often consequences.

> **Quick check:** A GLS test fails with a scoreboard mismatch at 45 microseconds. Logs show the first timing-violation message at 12 microseconds and an X on an internal state signal at 12.1 microseconds. Where should debugging focus? **Answer:** On the 12-microsecond timing violation and its cell instance, not the 45-microsecond mismatch. The mismatch is likely a downstream consequence. Inspect the violating cell, its pins and clock edge at 12 microseconds, then trace the resulting X through the logic to the output.

### Symptom-to-cause map

| Symptom | First hypotheses to test | Confirming evidence |
|---|---|---|
| Setup violations on a path | Slow/max SDF wrong corner or netlist mismatch; testbench clock frequency too high; clock relationship or generated-clock model wrong; real timing failure not fixed in STA | Compare with STA report on same netlist and constraints; check path delay and launch/capture clock times; confirm SDF corner and hash |
| Hold violations concentrated at input ports | Testbench drives inputs too close to active clock edge; missing input delay or clocking block skew; clock tree insertion delay | Inspect input transition times relative to DUT clock; rerun with inputs driven away from edge; violation count should drop or vanish if purely race |
| Hold violations on internal paths at fast/min corner | Real short-path hold issue; clock skew; corner or library model mismatch; negative timing check handling | Check STA hold timing for the same path and corner; verify instance mapping and SDF delay values; check clock tree model |
| Recovery/removal violations around reset release | Reset release asynchronous to clock; first stage of reset synchronizer modeled with notifier X; reset tree glitch; reset sequence violation | Inspect reset release edge and clock edge at violating flop; check reset synchronizer structure and top-level reset sequencing; confirm mode |
| X appears on outputs after reset or mode change | Uninitialized state; missing reset on control register; X from macro or memory; X propagation through mux/select; power-aware isolation missing | Find first X event, trace cone backwards to source flop or macro pin; check reset coverage and initialization sequence; inspect select signals |
| Width or period violations on clocks | Gated clock enable changing at wrong time; clock mux switching while clocks active; testbench clock stretched or gated; runt pulse from combinational clock logic | Inspect clock gate and mux control timing, clock pulse widths and corners; verify clock controller mode sequence |
| Scan shift data corrupt or chain mismatch | Wrong scan mode/clocking sequence; scan enable edge timing; lockup latch modeling; netlist/testbench chain order mismatch; reset not held | Compare zero-delay and SDF runs; inspect shift clock, lockup clocks and scan enable at shift edges; verify chain map and test pattern alignment |
| Macro or memory read data X or mismatch | Missing initialization; setup/hold/access violation on macro interface; vendor model timing mode wrong; black-box or partial timing | Inspect macro control/data pins at clock edge; check model version, timing mode and annotation; review memory init sequence |
| Unexpected X in a place where RTL was 0 | X optimism in RTL (\`if\` on X, \`casex\`, guards); gate-level mux propagating X; reconvergent X pessimism; notifier X from timing check | Identify the X source; determine whether RTL relied on optimistic semantics; check whether source should be reset/qualified; distinguish real bug from model pessimism |
| Test passes but nothing was checked | Scoreboard disabled by X mask; assertions not bound; test exited early; wrong DUT or test name; annotation empty | Review test log for checks run, assertions passed, transactions compared, coverage; run negative control; confirm annotation report |
| Simulation too slow or hangs | Full waveform dump; clock toggling while reset held; zero-delay combinational loop in netlist or model; infinite wait on X condition; testbench waiting for ready that is X | Check loop warnings, time-zero X on clock/reset, remove waveform dump, add watchdog, trace wait condition |

### Systematic X debugging at gate level

X debugging at the gate level has a repeatable method:

1. **Locate the first X in time.** Use waveform search or a monitor that records the first time a selected signal becomes X after reset release. Later Xs are usually downstream.
2. **Trace the cone of influence backward.** Starting from the first X, follow fan-in through gates and muxes until reaching a source. Sources are typically: an uninitialized flop or memory, a timing-violation notifier, an unconnected or black-box output, a power-aware isolated or powered-down domain, an unknown testbench input, or an unknown combinational loop.
3. **Map the gate-level instance to RTL.** Use the synthesis name mapping report or hierarchy report. If names were preserved for key modules, the mapping is easier; if not, map by fan-in structure and connectivity. Good debug preparation before the campaign saves hours here.
4. **Classify the source:**
   - **Missing or incomplete reset/initialization:** a real design or testbench initialization bug. Reset the register or ensure it is initialized before use; qualify datapaths with valid.
   - **Timing-violation notifier:** determine the exact violation and whether it is real, a race or a model artifact. Fix the cause rather than forcing the X away.
   - **Unqualified datapath:** X on data while invalid is acceptable; X when the consumer should be ignoring data is a gating/qualification bug. Check that valid/handshake signals are known and that mux selects use known values.
   - **Reconvergent X pessimism:** if the X comes from a legitimate unknown that would resolve coherently in silicon, document the exact reason and consider targeted simulation modeling if the flow supports it. This should be rare and carefully reviewed.
   - **Unknown testbench drive:** an uninitialized testbench signal driving a DUT input is a testbench bug. Initialize the testbench stimulus and drive only legal values.
5. **Fix at the earliest source.** Prefer fixing reset, initialization, qualification or clock/reset sequencing over adding a force or widening an X mask. For a timing violation, fix the actual timing or testbench race.
6. **Add a regression check.** After fixing, add an assertion or X monitor that would catch the same source earlier, and rerun the failing test plus nearby tests.

A useful technique for X debugging is **delta debugging by forcing** only as a diagnostic, never as a fix. For example, temporarily forcing an unknown select to 0 or 1 in a debug run can show whether the X disappears downstream and whether the design behaves correctly for each legal value. That tells you the source matters; it does not tell you what real hardware does. After diagnosis, remove the force and fix the initialization or qualification. Keep a record that no force remains in sign-off scripts.

> **Quick check:** An engineer finds an X on a configuration register output and adds \`force dut.u_cfg.mode = 0;\` in the GLS testbench so the test passes. What is wrong with this resolution and what should be done instead? **Answer:** The force hides an uninitialized register or reset problem and is not representative of silicon; it also depends on an internal hierarchical name that may disappear across netlist revisions. Instead, determine why the register is not reset or initialized, fix the reset/configuration sequence or RTL, and verify with assertions that the register is known after reset. Use forcing only temporarily for diagnosis.

### Timing violation triage

When a timing violation is reported, answer four questions before changing anything:

1. **Is the violation on a legal mode and stimulus?** Check clock frequency, clock relationships, reset sequence, testbench drive timing and whether the test is applying a legal input protocol. Input hold violations caused by the testbench driving at the active clock edge are testbench bugs.
2. **Does the delay pair match?** Confirm the cell instance, pins, SDF corner and library model. Map the instance to RTL and check whether the path is expected. A violation on a cell whose SDF annotation failed or whose pins are misconnected may be an annotation artifact.
3. **Does STA agree?** If STA reports positive slack for the same path, corner and mode, find out why GLS sees a violation: different SDF, different clock model, missing constraint, different mode or library check mismatch. If STA also reports negative slack, it is a real timing closure issue that must go back to implementation.
4. **What is the precise edge relationship?** Inspect the launch and capture clock edges, data arrival, setup/hold window and clock tree delays. For recovery/removal, inspect reset assertion and release relative to the clock at the flop, including clock tree delay to the reset synchronizer and reset tree delay to downstream flops.

Keep timing violation counts separated by check type and by first occurrence. A thousand hold violations may all stem from one testbench input driven on the clock edge; fixing that one driver can remove all of them. Conversely, a single recovery violation on a reset synchronizer may need careful architectural analysis rather than a quick waiver.

> **Quick check:** A GLS log reports 240 hold violations, all on the same five DUT input pins on the first 48 clock cycles, while internal paths report none. Where do you look first? **Answer:** At the testbench driver for those five input pins: it probably changes them on the active clock edge or with zero skew, causing input hold checks on every cycle. Fix the driver timing, then rerun to see whether any violations remain.

### Reset synchronizer GLS case

Reset synchronizers deserve special attention because they combine asynchronous reset with clocked release and sit at the boundary of RDC methodology and GLS modeling. Consider a two-flop reset synchronizer with asynchronous active-low reset and D inputs tied high, output taken from the second flop. If the top-level reset deasserts near a clock edge, the first flop's recovery check can be violated. In a typical library model, that violation toggles a notifier and sets the first flop output to X. Because the synchronizer's reset is already deasserted, the second flop can sample X on the next edge and its output can remain X, holding the whole domain in X.

There are several engineering responses, and they are not equivalent:

- **Fix the reset sequence.** If the design has a reset controller that can release the top-level reset synchronously to the clock, or if the specification guarantees reset deassertion timing, use that sequence. The testbench should model the real sequence, not a worst-case asynchronous edge unless asynchronous deassertion is truly expected.
- **Use the vendor's recommended synchronizer cell or simulation model.** Some libraries provide dedicated synchronizer cells or model attributes for sync flops that treat the first-stage recovery violation appropriately without permanently poisoning the reset net. Follow the vendor and tool documentation.
- **Analyze whether the first-stage violation is tolerable.** A reset synchronizer is specifically designed so that the first flop's uncertain resolution is contained and the second flop releases reset cleanly after an additional cycle. The notifier X model is more pessimistic than the physical synchronizer; disabling the recovery check only on the first-stage synchronizer instance, if supported by a documented library attribute or narrowly scoped tool setting, may be the project's approved treatment. This must be a reviewed, narrow exception tied to the synchronizer cell type and reset architecture, not a global timing-check disable.
- **Never force the reset net to zero and one in sign-off tests.** Forcing hides sequencing and reset-tree problems and makes the test meaningless for reset behavior.

Whichever treatment is chosen, the static RDC analysis must still confirm that all reset domains have proper reset synchronizers and sequencing. GLS and RDC are complementary: RDC proves the structure and reset-domain crossings; GLS verifies the modeled behavior with timing when the models and sequence are appropriate.

> **Quick check:** Why is "disable all timing checks on reset nets" a poor solution for a reset synchronizer GLS warning? **Answer:** It hides genuine recovery/removal violations on the reset tree, other reset flops and downstream registers, not just the known first-stage synchronizer pessimism. Instead apply the narrowest supported treatment to the specific synchronizer cell instance or fix the reset release sequence, and document the rationale with the static RDC evidence.

## Worked case study: SPI boot controller post-layout GLS

### Scenario and setup

A medium-sized SoC peripheral, an SPI boot controller, is being signed off at the post-DFT, post-route stage. The design has three clock domains: a 200 MHz system clock \`clk_sys\`, a 50 MHz peripheral clock \`clk_per\`, and a 32 kHz always-on clock \`clk_aon\`. It includes reset synchronizers for each domain, a clock gate for the peripheral register block, a two-flop synchronizer and a held-data handshake from \`clk_sys\` to \`clk_per\`, a small configuration memory implemented as a compiled macro, scan chains inserted after synthesis, and a power-switchable peripheral island with isolation cells and retention flops. The GLS campaign runs functional boot and data-transfer tests at slow/max and fast/min corners on the final netlist with extracted SDF, plus scan shift tests and a power-aware retention test.

The first campaign produces eight significant findings, numbered F1 through F8. The team triages each one and records root cause, category, fix and prevention. The following table summarizes the campaign; the detailed analysis follows.

| Finding | Symptom | Root cause | Category | Disposition |
|---|---|---|---|---|
| F1 | 240 hold violations on DUT inputs in fast/min functional boot | Legacy testbench drove inputs with blocking assignments at the active clock edge | Testbench race | Fix testbench with clocking blocks and defined output skew; rerun clean |
| F2 | Recovery violation on reset synchronizer first flop during reset release | Testbench released asynchronous top-level reset 20 ps before a clock edge; library notifier X propagation | Testbench/sequence plus model behavior | Fix reset sequence to release reset away from clock edge or use approved reset controller; narrow documented treatment for synchronizer model if asynchronous release is required by spec |
| F3 | X on SPI output enable after reset | Output-enable register had no reset and depended on configuration write; RTL had relied on X optimism | Real design bug | Reset output enable to inactive in RTL; add assertion that output enables are known after reset |
| F4 | 18 percent unmatched INTERCONNECT entries for config macro | Macro instance renamed during DFT insertion; SDF was generated from pre-DFT netlist | Annotation/setup issue | Regenerate SDF from the post-DFT netlist; rerun with matched artifacts |
| F5 | Scan chain data shifted one position on two chains in scan-shift GLS | Testbench changed scan-enable at the active shift clock edge, causing hold violations and scan mux capture on the wrong edge | Testbench/DFT mode issue | Drive scan-enable and scan-in on the proper phase, verify zero-delay and SDF scan shift, update mode sequence |
| F6 | Configuration memory read returns X at fast/min corner | Testbench drove memory chip-enable at active clock edge, violating setup/hold/access checks in the vendor memory model | Testbench race and macro timing model | Move memory interface drives to the interface clocking block; verify macro timing checks pass and memory content is initialized |
| F7 | Clock-gate enable setup/hold violation and runt pulse when entering low-power mode | Power controller changed clock-gate enable at the wrong clock phase in the gate-level sequence; RTL testbench had driven it asynchronously | Sequence/design interaction | Align clock-gate enable changes with the clock-gating protocol; verify glitch-free clock gate and clock controller timing |
| F8 | Retained configuration lost after power-down/up in power-aware GLS | Power controller deasserted retention save before the retention domain acknowledged, and one control flop was on a switchable non-retention supply | Real low-power design bug | Fix power controller handshake and move retained control to retention cells; add assertions for save/restore ordering |

### Detailed analysis and lessons

**F1: Input hold violations from the legacy testbench.** The first fast/min run produces hold violations at the five DUT input ports on essentially every clock edge. Internal paths show no hold violations. The waveform shows the testbench driving \`din\` and \`din_valid\` with blocking assignments in an \`always @(posedge clk)\` block. At RTL, the DUT sampled the old values before the testbench update because of event ordering; at gate level with SDF, the clock tree insertion delay means the flop clock arrives after the testbench clock reference, so the new data arrives inside the hold window. This is a classic GLS race, not an internal hold bug. The team rewrites the driver using a clocking block with output skew on the falling phase and reruns. All 240 violations disappear. The lesson: any GLS campaign will surface legacy testbench races, and the fix belongs in the testbench, not in the DUT constraints.

**F2: Reset synchronizer recovery check.** During reset release, a recovery violation appears on the first flop of the \`clk_per\` reset synchronizer. The reset controller testbench releases \`por_n\` 20 ps before a rising clock edge. In the library model, the recovery violation toggles the notifier and drives the first synchronizer flop output to X. Because the reset has been released, the second stage samples X and the domain reset net goes X at some flops, causing a cascade of X in the peripheral block. The team analyzes the spec: the external reset pin is asynchronous, and the reset synchronizer is intended to tolerate arbitrary release timing. They confirm the synchronizer structure with static RDC analysis and consult the library's recommended GLS treatment for reset synchronizer cells. The approved fix has two parts: the testbench models a legal board-level reset release as specified, and the flow uses the vendor-approved synchronizer model or narrow instance-level treatment for first-stage recovery-pessimism when arbitrary release must be tested. A note is added to the sign-off record explaining that the first stage's recovery check is intentionally relaxed for the synchronizer cell type, while all other reset flops remain checked. The lesson: reset synchronizer warnings require architectural understanding, not a blanket timing-check disable.

**F3: Missing reset on the output enable.** The SPI output enable is X after reset until a configuration write occurs. In RTL simulation the output enable is never sampled before configuration, and an \`if (oe)\` statement with X takes the else branch, so the pin appears inactive. At gate level, the output mux sees X on its select and propagates X to the pad model and the testbench pin monitor. The root cause is a register that should reset to the inactive state and a design assumption about test ordering. The team adds a reset to the output-enable register and an assertion that \`oe_n\` is high (inactive) after reset. The lesson: if an RTL test passes only because a test does not sample an output before configuration, gate-level X exposes the assumption. Every control output needs a defined reset value or a defined safe qualification.

**F4: SDF generated from the wrong netlist stage.** An annotation report shows that cell annotations match, but 18 percent of INTERCONNECT entries are unmatched and all relate to the configuration memory macro and its wrapper. DFT insertion renamed the macro instance and added scan logic in the wrapper. The SDF came from a pre-DFT synthesis run. The team regenerates SDF from the post-DFT post-route netlist and reruns. Annotation coverage rises to the required threshold. The lesson: annotation coverage is a gate. A GLS result is only meaningful for the exact netlist-SDF-library tuple; mismatched interconnect delays can make timing results look better or worse than reality.

**F5: Scan shift failure due to scan-enable timing.** Two scan chains shift data by one extra position only in SDF GLS, while zero-delay GLS and RTL scan simulation pass. Waveforms show the testbench toggling \`scan_enable\` at the same rising shift-clock edge on which scan data is captured. In the post-DFT netlist, the scan mux and scan flop have real clock insertion delay and scan-enable hold/setup checks, so the scan-enable transition races the clock and flips the mux on the capture edge. Driving \`scan_enable\` off the active edge and adding a defined setup/hold margin eliminates the failure. The team also reviews the DFT mode sequence and adds scan-enable timing to the testbench template. The lesson: DFT modes have their own clocking protocols, and reusing functional testbench driving habits in scan mode is a common source of false failures; conversely, a real scan-enable timing bug would look similar, so mode specification and timing assumptions must be explicit.

**F6: Memory read X at fast corner.** A read from the configuration memory returns X after a successful write in the fast/min run, while the slow/max run passes. The vendor memory model reports setup/hold or access violations around the chip-enable and address pins when the testbench drives them exactly at the active clock edge. Because the gate-level netlist's clock tree delays the clock to the memory macro relative to the testbench reference, the testbench edge is too close to the macro's clock. Moving memory interface drives into the clocking block and respecting the macro's interface timing resolves the issue; the memory read returns the written data. The lesson: macro timing checks are stricter and more complex than a simple DFF; testbench race conditions often show up first at fast corners and at macro interfaces.

**F7: Clock-gate enable phase.** When entering low-power mode, the power controller sequence changes the clock-gate enable while the clock is high. In the RTL testbench the enable was driven asynchronously and the RTL clock gate was a behavioral model that did not check enable timing, so nothing failed. In GLS, the integrated clock-gate cell has setup/hold checks on the enable and latches the enable while the clock is low; changing the enable during the high phase violates the check, and the gate output shows a runt pulse and X on the gated clock. The team reviews the clock-gating protocol: functional clock enables should be generated by synchronous flops on the falling edge or otherwise guaranteed stable before the rising edge. In this design the RTL enable was registered on the rising edge, which is normally safe for an ICG because the enable changes after the clock rises and the ICG latch is closed. However, the power controller changed the enable asynchronously in the low-power entry sequence. The fix is to synchronize the low-power mode request into the gated clock's domain and change the clock-gate enable synchronously through the approved clock controller sequence. The lesson: GLS checks clock-gate enable timing that behavioral RTL omits.

**F8: Retention save lost and non-retained control.** In power-aware GLS, a power-down/up sequence loses configuration data. The power controller deasserts isolation and switches the domain back on, but the retained registers do not restore the expected value. Investigation shows two issues: the power controller drops the retention save signal before the retention domain's save handshake completes, and one configuration control flop that should have been retained was left in a non-retention flop because the retention list was incomplete. Both are real low-power design bugs that RTL power-aware simulation with ideal power models did not expose. The team fixes the power controller handshake, adds the missing flop to the retention set in the UPF and RTL, and adds assertions that save completes before power-down and that isolation remains enabled until the domain is powered and stable. The lesson: power-aware GLS with real retention and isolation models catches power sequencing and retention-map mistakes, but only if the testbench exercises real power transitions and checks restored state.

### Case-study conclusions

After fixes, the campaign reruns all affected tests and then the full required GLS matrix. Results are packaged with:

- Netlist, SDF, library and macro hashes for each run; exact corner and mode.
- Annotation coverage reports meeting the project threshold, with the macro macro-model exclusions explicitly listed and reviewed.
- Zero unexplained timing violations; the single reset-synchronizer treatment documented with library guidance and RDC evidence.
- Functional, scan-shift and power-aware test results with scoreboards and assertions active.
- Fix list F1 through F8 with root cause, category, owner and regression test added.
- Negative-control evidence showing a known timing violation is detected and reported.

This case illustrates the central lesson of GLS: many failures are environment problems, some are real bugs, and a few are model limitations. The value of GLS comes from disciplined triage that separates these categories and fixes the correct layer.

## Triage, waivers and sign-off criteria

### Disposition categories

Every GLS failure and violation should receive one of a small set of dispositions:

| Category | Definition | Required action |
|---|---|---|
| Real design bug | RTL, netlist, DFT, low-power or clock/reset structure fails a requirement or timing check under legal stimulus | Fix design, rerun affected tests, add regression check |
| Implementation/timing bug | Real setup/hold/recovery/removal or pulse-width violation not fixed in implementation | Fix constraints/implementation in STA/P&R, regenerate netlist/SDF, rerun |
| Testbench issue | Race, wrong drive timing, illegal mode, missing initialization, bad checking | Fix testbench; verify zero-delay and timing GLS; add assertion or template update |
| Setup/artifact issue | Wrong netlist/SDF/library/macro version, wrong corner, annotation mismatch, wrong mode | Correct artifacts and rerun; no waiver for setup errors |
| Library/model/tool limitation | Model behavior or unsupported construct causes failure without a design defect | Document limitation, use vendor-approved workaround or narrow setting, provide evidence and review |
| Expected behavior | X or violation is expected and harmless for a defined window or mode, with evidence | Narrow waiver with exact scope, evidence, owner, approver and expiry; keep visible in reports |

A waiver should never be a substitute for a fix category. If the cause is wrong SDF or a testbench race, fix it and rerun; do not waive the violation. If it is a real design bug, fix the design. Only when the behavior is genuinely expected, or a documented model limitation cannot be eliminated, should a waiver be considered.

### Waiver quality

A defensible GLS waiver records:

- **Exact item:** rule, check type, cell class or instance, signal or path, test or mode. No wildcards over whole blocks unless the risk is genuinely uniform and approved by architecture and verification leads.
- **Technical justification:** why the violation or X is expected and harmless. For a reset-synchronizer model, explain the first-stage recovery pessimism and reference the RDC proof. For an X during a reset window, explain the window and how outputs are isolated.
- **Evidence:** waveform excerpt, library documentation, STA comparison, assertion result, negative control, or vendor recommendation.
- **Scope and conditions:** only the named cell type, mode, corner or simulation phase; no spillover into functional checks where the condition does not hold.
- **Owner and approver:** names and roles, with review date and expiry or trigger for re-review (for example, library update, DFT revision, netlist change or next milestone).
- **Residual risk:** what could still go wrong and how it would be detected (assertion, silicon test, lab validation).

An expired waiver is an open item. A copied waiver from another project is not evidence unless the same cell, library version, mode and sequence are demonstrated.

> **Quick check:** A waiver says "all X warnings in the first 10 microseconds are ignored." A functional test starts comparing outputs at 8 microseconds. What is wrong with the waiver? **Answer:** Its time window overlaps active checking and is too broad; it could hide real uninitialized or reset failures during 8 to 10 microseconds. X masking should be limited to the reset or uninitialized period where outputs are guaranteed inactive or unobserved, and active checking should begin only when valid outputs and known state are required.

### Exit criteria for timing GLS sign-off

A representative GLS sign-off checklist includes:

- **Artifact integrity:** final netlist, SDF, library/macro models and testbench versions recorded and hashed, with netlist/SDF/stage match verified.
- **Annotation coverage:** threshold met for cells, delays and timing checks, with a reviewed exception list for untimed macros or black boxes; unmatched entries explained.
- **Timing mode and corners:** required slow/max and fast/min runs complete on the final netlist; timing checks enabled; negative timing checks supported; min/typ/max selection verified.
- **Modes:** functional, scan/test and low-power modes required by the plan are run with correct mode setup; power-aware simulation uses UPF-aware models and real power switching where in scope.
- **Test portfolio:** defined boot/reset, functional critical, random seed, scan-shift/capture, memory and low-power tests executed; coverage or activity evidence shows the tests exercised the intended structures.
- **Violation status:** zero unexplained timing-check violations; every waiver is narrow, evidenced and unexpired; no unexpected X on checked outputs or control signals during valid operation.
- **Negative control:** at least one known timing violation or failing scenario is shown to be detected and reported, proving the flow is active.
- **Debug and fix closure:** real bugs fixed and rerun; testbench and annotation issues fixed; each fix has a regression check and owner.
- **Sign-off summary:** package reviewed and signed by verification, design and implementation owners, with residual risks listed.

### Metrics that mean something

Raw test counts and pass percentages without scope are weak GLS metrics. More informative metrics include:

| Metric | Why it helps | Caveat |
|---|---|---|
| Annotation match percentage (cells, delays, checks) | Detects mismatched netlist/SDF/library before debugging symptoms | Threshold must be high for in-scope blocks; macros may need explicit exclusion |
| Unexplained timing violations | Direct count of open timing-check issues | Must be separated by check type and root cause; zero can be meaningless without negative control |
| Open or expired waivers | Tracks residual risk and waiver hygiene | Must be paired with technical evidence review |
| Test-family coverage against plan | Shows whether boot/reset, functional, scan and power scenarios ran | Test names alone do not prove scenarios exercised; use monitors/coverage |
| Simulation activity at critical structures | Confirms synchronizers, reset synchronizers, clock gates, memories and scan chains toggled | Activity does not prove timing closure; STA handles all paths |
| X events per test after checks enabled | Tracks initialization and qualification quality | X on legitimately uninitialized datapaths while invalid is not a failure if correctly qualified |
| Time from failure to first-anomaly identification | Measures debuggability and mapping quality | Process metric, not design quality |

> **Quick check:** Why is "100 percent of GLS tests passed" not sufficient for sign-off? **Answer:** Tests can pass without checking outputs if X masks are too broad, scoreboards disabled or timing checks off; they can cover only a tiny fraction of paths and modes; annotation may be incomplete; and fixed tests may not include critical reset, scan or low-power scenarios. Sign-off needs evidence of scope, annotation, modes, violations, checks and waivers, not just a pass count.

## Tools and flow landscape

GLS workflows differ by vendor and project, but the categories are stable:

- **Event-driven digital simulators** are the primary GLS engines. They compile the netlist and library models, annotate SDF, apply timing checks and support SDF annotation reports, waveform dumping, checkpoint/restore, coverage and assertion evaluation. Commercial simulators differ in SDF dialect support, negative timing-check handling, performance optimizations and scan/testbench automation; project-specific scripts wrap these capabilities.
- **Library and macro simulation models** come from foundry/ASIC vendors, FPGA vendors, memory compilers, IP vendors and sometimes internal modeling teams. They include functional behavior, specify timing, timing checks, notifier behavior, power-aware models and sometimes encryption or vendor licensing. Using the model version that matches the SDF and library corner is mandatory.
- **SDF generation tools** come from synthesis, place-and-route, extraction and static timing analysis flows. They generate the SDF from the netlist and parasitics or estimates, with corner and mode settings. Some flows generate multiple SDF files per mode or voltage; the GLS environment must select the correct one.
- **DFT and ATPG flows** provide scan chain descriptions, patterns, test-mode definitions and OCC/clock controller configuration. Scan GLS bridges these with the simulator, often through generated testbenches or pattern files.
- **Low-power flows** use UPF/CPF power intent and power-aware simulation models. UPF-aware simulation may run on the same digital simulator with power-aware libraries and a power-state testbench.
- **Equivalence and static tools** complement GLS: STA for all-path timing, LEC/formal equivalence for netlist logic, CDC/RDC and lint for structural hazards, and power-aware static checks for isolation/retention structure. None replaces exercised timing GLS, and GLS does not replace them.
- **Open-source and educational simulators** can run gate-level netlists and some SDF timing, but support for full SDF timing checks, specify blocks, negative timing checks and library models varies. For learning, they are useful for examples; for product sign-off, confirm that the flow supports the exact SDF constructs, timing-check semantics and library models used by the project.

A healthy project treats the GLS flow as a product with versioned scripts, templates, documented options, annotation thresholds, waiver register and regression dashboard. The flow itself should be validated with a known-good and a known-bad design before it is trusted to sign off a real chip.

> **Quick check:** A team changes simulator versions shortly before tape-out and sees fewer timing violations with the same netlist and SDF. What should they check before concluding the design improved? **Answer:** Check that the new simulator still enables all timing checks, supports the library's negative timing checks and specify constructs, and annotates the same SDF entries with the same corners. A version change can introduce different defaults, skipped checks or annotation mismatches. Run the negative control and annotation report again, compare violation counts by category and review release notes before accepting any reduction in violations.

## Practice exercises

### Exercise 1: Read an SDF, compute path timing and audit annotation

A block has two synchronous flops and a 2-input AND gate on a path between them, plus a macro instance. The relevant excerpt from a generated SDF is shown below. The testbench compiles with \`timescale 1ns/1ps\`, the SDF header says \`(TIMESCALE 1ns)\`, and the simulator is launched with the maximum delay selection.

~~~sdf
(DELAYFILE
  (SDFVERSION "3.0")
  (DESIGN "pulse_filter")
  (DIVIDER /)
  (TIMESCALE 1ns)
  (CELL
    (CELLTYPE "DFFRX1")
    (INSTANCE u_launch)
    (DELAY
      (ABSOLUTE
        (IOPATH (posedge CK) Q (0.110:0.130:0.180) (0.100:0.120:0.170))
      )
    )
  )
  (CELL
    (CELLTYPE "AND2X1")
    (INSTANCE u_and)
    (DELAY
      (ABSOLUTE
        (IOPATH A Y (0.040:0.055:0.090) (0.035:0.050:0.085))
        (IOPATH B Y (0.045:0.060:0.095) (0.040:0.055:0.090))
      )
    )
  )
  (CELL
    (CELLTYPE "DFFRX1")
    (INSTANCE u_capture)
    (DELAY
      (ABSOLUTE
        (IOPATH (posedge CK) Q (0.110:0.130:0.180) (0.100:0.120:0.170))
      )
    )
    (TIMINGCHECK
      (SETUPHOLD D (posedge CK) (0.030:0.040:0.055) (0.010:0.015:0.025))
    )
  )
  (CELL
    (CELLTYPE "RAM_256X8")
    (INSTANCE u_cfg_mem)
    (DELAY
      (ABSOLUTE
        (IOPATH (posedge CLK) Q (0.250:0.300:0.400) (0.240:0.290:0.390))
      )
    )
  )
)
~~~

The netlist uses interconnect delays (all at the same corner) as follows:

| Interconnect | Max delay (ns) |
|---|---|
| u_launch/Q to u_and/A | 0.040 |
| u_launch/Q to u_and/B (second branch of reconvergent logic, not used in the simple path calculation) | 0.050 |
| u_and/Y to u_capture/D | 0.030 |
| clock root to u_launch/CK | 0.200 |
| clock root to u_capture/CK | 0.250 |

Use the maximum column values. Answer the following:

(a) Compute the data arrival time at \`u_capture/D\` from a rising edge at \`u_launch/CK\`, using the \`u_launch\` clock-to-Q, the \`u_and\` A-to-Y delay and the interconnects along that path.

(b) Compute the capture clock arrival time relative to the clock root and the setup limit at \`u_capture/D\`. Does the path meet setup? State any assumptions.

(c) The annotation report shows \`u_cfg_mem\` has zero matched TIMINGCHECK entries, although its cell delays matched, and the report says \`(IOPATH (posedge CLK) Q ...)\` entries annotated but no timing checks exist in the model. Is this acceptable for timing sign-off? What should you check?

(d) A colleague proposes rerunning with the minimum column at the same time as maximum to save simulation time. What is wrong with that idea?

**Hint:** For setup, compare data arrival against capture clock arrival minus setup. Clock tree delay cancels only if launch and capture clock delays are equal, which they are not here. The memory model issue depends on what the macro's timing specification requires; a model with no timing checks cannot exercise those checks even if cell arcs are annotated.

**Solution:**

(a) Using the maximum values (the third value in each triplet):

- \`u_launch\` CK-to-Q max = 0.180 ns.
- Launch Q to AND A max = 0.040 ns.
- AND A-to-Y max = 0.090 ns.
- AND Y to capture D max = 0.030 ns.
- Total data arrival from the launch clock at \`u_launch/CK\` = 0.180 + 0.040 + 0.090 + 0.030 = 0.340 ns.

(b) The launch clock reaches \`u_launch/CK\` at 0.200 ns after the clock root, and the capture clock reaches \`u_capture/CK\` at 0.250 ns after the clock root. Relative to the launch clock edge at 0.200 ns, the capture edge occurs 0.050 ns later. The setup limit at \`u_capture/D\` from the max column is 0.055 ns. The required data arrival must be no later than the capture clock edge minus setup: 0.050 - 0.055 = -0.005 ns. The data arrives at 0.340 ns after the launch edge, which is far later than -0.005 ns. There is a setup violation (negative slack of about 0.345 ns) for this single-cycle path. This large violation likely means the path is not a real single-cycle path, is false, or the SDF/chip frequencies are inconsistent; check constraints immediately. If the path were intended to be single-cycle, it would need fixing in design or timing. The key computational point is that the launch and capture clock delays are not equal, so clock skew must be included, and the setup limit is subtracted from the capture edge. Also state the assumption that rising-edge launch and capture are used and the capture edge is the next rising edge one clock period after launch; the clock period is not given, so only the skew-adjusted relationship is evaluated. If a clock period T is added, the capture edge is T + 0.250 relative to clock root and required arrival is T + 0.250 - 0.200 - 0.055 = T - 0.005; with T larger than 0.345 ns the path could meet setup, so the actual conclusion depends on T. The example is designed to show why period matters; with a realistic period such as 2.0 ns, data arrival 0.340 vs required 2.0 - 0.005 = 1.995 ns, so it passes. The important result is the setup slack formula: slack = (period + capture clock delay - launch clock delay - setup) - data arrival. Include period if known.

(c) No, not automatically acceptable. The macro cell delays are annotated, but if the macro's library model has no timing checks, then setup/hold/access checks at its pins are not exercised in GLS. Possible reasons: the vendor simulation model is a functional-only model without specify timing checks, the wrong model variant is in use, the SDF timing checks used names or conditions the model does not implement, or the macro is intentionally excluded. Check the vendor macro documentation, confirm whether a timing-aware model exists and matches the SDF, inspect the model's specify block for timing checks and any mode options, and check the annotation report for unmatched timing-check entries. If the macro has a timing-aware model available, use it and rerun. If the model genuinely lacks timing checks, record it as a verified limitation, constrain the macro interface with timing assertions or static checks, and ensure the sign-off scope documents that macro timing checks are not covered by GLS.

(d) Mixing min and max columns arbitrarily or trying to use both in one simulation breaks corner consistency. A timing run should use one consistent corner selection for delays and checks. If min and max values are needed, run separate fast/min and slow/max simulations, because setup and hold failures occur under opposite delay extremes and library check limits also vary. In addition, the SDF min/typ/max columns are defined with min:typ:max order; selecting the wrong index or mixing values can produce invalid timing relationships. Run separate corners and record the selection.

### Exercise 2: Repair a gate-level testbench

The following testbench drives a small DUT and was copied from an RTL environment. It passes RTL simulation but fails in timing GLS with input hold violations, memory read Xs and a race in the scoreboard. Identify at least six problems and write a corrected version for a port-only DUT with synchronous input and output interfaces. Assume the DUT has ports \`clk\`, \`rst_n\`, \`req\`, \`req_valid\`, \`req_ready\`, \`resp\`, \`resp_valid\`, \`resp_ready\`, and uses positive-edge clocking. The DUT has a reset synchronizer, so \`rst_n\` is released asynchronously at the chip boundary and synchronized internally.

~~~systemverilog
\`timescale 1ns/1ps

module tb_bad;
  reg clk, rst_n;
  reg [7:0] req;
  reg req_valid, resp_ready;
  wire req_ready, resp_valid;
  wire [7:0] resp;
  reg [7:0] expected;
  reg [7:0] mem [0:255];
  integer i;

  dut u_dut (
    .clk(clk), .rst_n(rst_n),
    .req(req), .req_valid(req_valid), .req_ready(req_ready),
    .resp(resp), .resp_valid(resp_valid), .resp_ready(resp_ready)
  );

  initial clk = 0;
  always #5 clk = ~clk;

  initial begin
    $sdf_annotate("dut.sdf", u_dut);
    rst_n = 0;
    req = 0;
    req_valid = 0;
    resp_ready = 0;
    for (i = 0; i < 256; i = i + 1)
      mem[i] = i;
    u_dut.u_mem.ram = mem;
    #20 rst_n = 1;
    @(posedge clk);
    req <= 8'h55;
    req_valid <= 1;
    @(posedge clk);
    while (!req_ready) @(posedge clk);
    req_valid <= 0;
    @(posedge clk);
    while (!resp_valid) @(posedge clk);
    expected = resp;
    if (resp !== expected) $display("mismatch");
    resp_ready <= 1;
    @(posedge clk);
    $finish;
  end
endmodule
~~~

**Hint:** Look at clock-to-drive timing, reset release timing, how memory is initialized, how the SDF is annotated, how the scoreboard is written (does it check anything meaningful?), how X is handled, how handshakes are driven and sampled, and whether the test waits for outputs to settle. There are issues at both the testbench and flow level.

**Solution:**

Problems in the original testbench:

1. **Inputs are driven at the active clock edge.** \`req\` and \`req_valid\` are assigned with nonblocking assignments immediately after \`@(posedge clk)\`. While nonblocking assignments update in the NBA region and may appear slightly safer than blocking in RTL, the stimulus still changes in the same simulation time step as the active clock edge, and with SDF the DUT's flops see a clock after clock-tree delay. This creates a zero-delay hold race at the input. Drive synchronous inputs through a clocking block with output skew away from the active edge, or update on the falling edge.
2. **Reset is released at an arbitrary time with \`#20 rst_n = 1\`.** The release occurs exactly 20 ns after time zero, potentially at or near a clock edge depending on clock phase, and the testbench does not wait for the internal reset sequence to finish. Even with a reset synchronizer at the boundary, the reset release should follow the specified reset sequence and the testbench should wait for a known ready/boot condition. If the top-level reset is asynchronous, the reset driver should avoid releasing it at the active edge when testing non-simultaneous behavior, or the test should explicitly model the specified reset release behavior and the reset synchronizer's approved treatment.
3. **The memory is initialized by backdooring an RTL array.** \`u_dut.u_mem.ram = mem;\` uses a hierarchical path and an RTL array that will not exist in the gate netlist. In GLS the assignment fails to compile or is ignored, and the memory reads X. Use the supported memory initialization mechanism: load through the DUT's configuration write port, a vendor memory model load task, or boot firmware. If the DUT has a configuration memory, the testbench should exercise the real writes before reads.
4. **The SDF annotation call has no log file and no explicit corner selection, and its return is not checked.** \`$sdf_annotate("dut.sdf", u_dut);\` gives no annotation report file and relies on defaults. Use the full form with a log filename and explicit corner, and inspect the log for unmatched cells, ports and timing checks. Also confirm SDF, netlist and library revisions match.
5. **The scoreboard checks nothing useful.** \`expected = resp; if (resp !== expected) ...\` assigns \`expected\` from \`resp\` on the previous line, so the comparison always passes for known values. It compares the sampled value against itself. A real scoreboard must compute the expected response from the request (for example, a transformed copy stored in a queue) and compare the observed response with that expected value using a proper 4-state comparison policy. \`!==\` will also flag X, which is good for data when valid, but only if the expected value is independent and the comparison is enabled at the correct time.
6. **Handshake sampling is racy and incomplete.** \`while (!req_ready) @(posedge clk);\` samples \`req_ready\` at the clock edge in the active region and may race with DUT updates; it also assumes the request is accepted in a specific cycle even though \`req_valid\` was just driven in the same cycle. Use a clocking block input sample with a defined input skew, wait for a proper valid/ready handshake sampled at the clock event, and deassert \`req_valid\` only after acceptance is observed. Similarly, \`resp_ready\` is asserted after sampling \`resp\`, but \`resp_valid\` may pulse or the response may be held; follow the protocol and keep \`resp_ready\` behavior consistent.
7. **A single \`resp_valid\` wait with no watchdog can hang.** \`while (!resp_valid) @(posedge clk);\` may loop forever if the DUT never responds, if \`resp_valid\` stays X, or if a timing failure breaks the protocol. Add a cycle timeout with an error and \`$finish\` or \`$fatal\`.
8. **No X checks and no timing-violation accounting.** The test does not check \`$isunknown\` on \`resp_valid\`, \`req_ready\` or other control signals after reset, and it does not summarize or fail on unexpected timing violations. It prints "mismatch" but still calls \`$finish\` without reporting pass or fail or nonzero exit status.
9. **Timescale and clock phase assumptions need review.** \`timescale 1ns/1ps\` matches the SDF example's 1ns header, which is good, but the SDF must honor the units and the testbench should print or verify time units. The clock period of 10 ns (100 MHz) must be within the characterized frequency; if not, period violations or timing checks are expected. Record the clock frequency in the test report.
10. **No reset or post-reset idle wait for the DUT's internal synchronization.** After \`rst_n\` goes high, a reset synchronizer requires several clock cycles before the DUT leaves reset. The testbench starts driving a request one clock after reset and does not check a ready signal. Wait until the DUT indicates it is out of reset or wait a defined verified number of cycles and then check state.

A corrected sketch is below. It uses an interface clocking block, a reset sequence, handshake sampling on clocking-block inputs, a real expected-value queue, timeout and X checks. Memory initialization is represented by a task that writes through the DUT's configuration port; the actual task depends on the DUT's register map.

~~~systemverilog
\`timescale 1ns/1ps

module tb_fixed;
  logic clk;
  logic rst_n;
  logic [7:0] req;
  logic       req_valid;
  logic       req_ready;
  logic [7:0] resp;
  logic       resp_valid;
  logic       resp_ready;

  dut u_dut (
    .clk(clk), .rst_n(rst_n),
    .req(req), .req_valid(req_valid), .req_ready(req_ready),
    .resp(resp), .resp_valid(resp_valid), .resp_ready(resp_ready)
  );

  clocking cb @(posedge clk);
    default input #1step output #1.000;
    output req, req_valid, resp_ready;
    input  req_ready, resp, resp_valid;
  endclocking

  logic [7:0] exp_q [$];
  int unsigned cycles;
  int errors;

  initial clk = 1'b0;
  always #5 clk = ~clk;

  // Watchdog
  initial begin
    cycles = 0;
    forever begin
      @(posedge clk);
      cycles <= cycles + 1;
      if (cycles > 20000) begin
        $display("FAIL: timeout");
        $fatal(1);
      end
    end
  end

  task automatic drive_reset();
    rst_n = 1'b0;
    cb.req       <= 8'h00;
    cb.req_valid <= 1'b0;
    cb.resp_ready <= 1'b0;
    repeat (8) @(posedge clk);
    // Release reset away from the active clock edge for this model.
    @(negedge clk);
    rst_n = 1'b1;
    repeat (8) @(posedge clk);
  endtask

  initial begin
    errors = 0;
    $timeformat(-9, 3, " ns", 12);
    $sdf_annotate("dut_postroute_max.sdf", u_dut, , "sdf_annotation.log", "MAXIMUM");
    drive_reset();

    if ($isunknown({req_ready, resp_valid})) begin
      $display("FAIL: X on control after reset at %0t", $time);
      $fatal(1);
    end

    // Real memory/configuration initialization must use DUT ports or vendor load task.
    // Example: write_cfg(8'h00, 8'hA5); called here before traffic.

    cb.resp_ready <= 1'b1;
    cb.req        <= 8'h55;
    cb.req_valid  <= 1'b1;

    // Wait for handshake using sampled clocking-block values.
    do @(cb); while (!(cb.req_valid && cb.req_ready));
    exp_q.push_back(8'h55); // replace with real expected response function
    cb.req_valid <= 1'b0;

    // Wait for response with a bounded loop and X checks.
    while (exp_q.size() > 0) begin
      @(cb);
      if ($isunknown({cb.resp_valid, cb.req_ready})) begin
        $display("FAIL: X on control at %0t", $time);
        $fatal(1);
      end
      if (cb.resp_valid && cb.resp_ready) begin
        logic [7:0] exp;
        exp = exp_q.pop_front();
        if ($isunknown(cb.resp)) begin
          $display("FAIL: X response at %0t", $time);
          errors++;
        end else if (cb.resp !== exp) begin
          $display("FAIL: expected %02h got %02h at %0t", exp, cb.resp, $time);
          errors++;
        end
      end
    end

    repeat (2) @(posedge clk);
    if (errors == 0)
      $display("PASS");
    else
      $display("FAIL: %0d errors", errors);
    $finish;
  end
endmodule
~~~

The corrected sketch is still incomplete in details that depend on the DUT's protocol: the expected response function, the configuration write sequence and the exact reset release requirement. Those details must be real, not placeholders, in a sign-off test. The important repairs are race-free clocking, real initialization, port-only stimulus, logged SDF annotation with an explicit corner, a scoreboard with an independent expected value, X checks on control and data, timeout protection and fail reporting.

### Exercise 3: Trace a first X in a gate-level netlist

A small block has a mode-controlled data path and a status output. After reset release in post-synthesis zero-delay GLS, \`status\` is X for all tests, while RTL simulation shows \`status = 0\`. The relevant RTL and netlist mapping are described below.

RTL:

~~~systemverilog
module mode_gate (
  input  logic       clk,
  input  logic       rst_n,
  input  logic       cfg_wr,
  input  logic [7:0] data_in,
  output logic [7:0] data_out,
  output logic       status
);
  logic mode;

  always_ff @(posedge clk)
    if (cfg_wr)
      mode <= 1'b1;

  always_comb begin
    if (mode)
      data_out = data_in;
    else
      data_out = 8'h00;
  end

  always_comb begin
    status = (data_out != 8'h00);
  end
endmodule
~~~

The synthesized netlist maps \`mode\` to a non-reset DFF (\`DFFQX1\`), \`data_out\` to a 2-to-1 MUX2 cell whose select is \`mode\`, whose true data input is \`data_in\` and whose false data input is \`8'h00\`, and \`status\` to a reduction OR of the mux output. The test applies reset, releases it, drives \`data_in = 8'hA5\`, never writes \`cfg_wr\` (configuration is skipped in this test), and checks \`status\` after reset and during idle cycles before configuration.

Answer the following:

(a) At gate level, why is \`mode\` unknown after reset, and why did RTL simulation show \`status = 0\`?

(b) Trace how the X reaches \`status\`: what are the two mux data inputs, what does the mux output when its select is X, and why does \`status\` become X?

(c) Is this a real design bug, an X-pessimism artifact or a testbench issue? What is the right fix and what assertions would catch it?

(d) Separately, the design also contains a \`seen\` flag written by two processes as shown below. Explain what happens in simulation and synthesis and why lint should catch this before GLS.

~~~systemverilog
// Process 1: set seen when mode is active
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n)
    seen <= 1'b0;
  else if (mode)
    seen <= 1'b1;
end

// Process 2: clear seen after a later event
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n)
    seen <= 1'b0;
  else if (clr_seen)
    seen <= 1'b0;
end
~~~

**Hint:** Look at which registers have reset. \`mode\` is not reset, so it is unknown at gate level. In RTL, \`if (mode)\` with X takes the else branch. Check what \`data_in\` is during the test, what a gate-level mux outputs when select is X and its data inputs differ, and how the reduction OR responds. For \`seen\`, two processes write the same variable, which is a multiple-driver problem.

**Solution:**

(a) The \`mode\` register is written in a clocked process without reset and only when \`cfg_wr\` is asserted. In the gate-level netlist it is a non-reset flop, so at power-up and after reset its state is unknown until a configuration write occurs. The test skips configuration, so \`mode\` remains X. RTL simulation showed \`status = 0\` because \`if (mode)\` in the combinational block treats X as not true and takes the \`else\` branch, setting \`data_out = 8'h00\` and \`status = 0\`. This is X optimism in RTL simulation; the test did not sample \`mode\` directly and did not expose it.

(b) In the netlist, the mux data inputs are \`data_in = 8'hA5\` (true input) and \`8'h00\` (false input). The mux select is \`mode\`, which is X. Because the two data inputs differ, a four-state mux outputs X when the select is unknown. The reduction OR of an X bus is X, so \`status\` becomes X. In RTL, the same unknown select was hidden by the procedural \`if\`, producing 0. The earliest X source is the unreset \`mode\` flop; the mux and reduction OR are only propagating it.

(c) This is a real design/initialization bug: \`mode\` is control state with no reset, and the design and test assumed it would be configured before use. Even if the test had written configuration before checking, any cycle or mode in which configuration is absent could produce unknown behavior in silicon depending on the power-up state of \`mode\`. The right fix is to reset \`mode\` to a defined default, usually disabled (\`1'b0\`), so the block is safe out of reset:

~~~systemverilog
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n)
    mode <= 1'b0;
  else if (cfg_wr)
    mode <= 1'b1;
end
~~~

After the fix, regenerate the netlist and SDF and rerun GLS. Add an assertion that the control state is known after reset, such as \`assert property (@(posedge clk) disable iff (!rst_n) !$isunknown(mode));\` and a port-level check that \`status\` and \`data_out\` are known after reset. The testbench should also distinguish the unconfigured phase from configured behavior and check that outputs take the documented reset/default values. Lint for unreset control registers and RTL X-propagation simulation would catch this before GLS.

(d) \`seen\` is driven by two separate \`always_ff\` processes. In simulation, two procedural drivers on the same variable cause multiple-driver ambiguity: the two blocks execute on every edge, and if both try to assign different values or both react to reset, the result can be X or dependent on event ordering. In synthesis, a variable with multiple drivers is generally illegal or produces a netlist whose behavior does not match either process, and many tools report an error or elaborate it into an unintended wired structure. It is a real RTL bug unrelated to timing or library models. Fix it by having a single clocked process own \`seen\` and define clear priority between set and clear:

~~~systemverilog
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n)
    seen <= 1'b0;
  else if (clr_seen)
    seen <= 1'b0;
  else if (mode)
    seen <= 1'b1;
end
~~~

Lint rules for multiple drivers and single-process ownership should block this before synthesis. In GLS debugging, if you find a multiple-driver or multiple-clock issue, stop debugging the netlist and return to RTL and lint, because the netlist is not a trustworthy implementation of ambiguous RTL.

### Exercise 4: Triage a multi-corner GLS failure list

A post-route post-DFT design has completed a GLS campaign with the findings below. The project expects functional boot and data tests at slow/max and fast/min corners, scan-shift and scan-capture smoke tests, and one power-aware retention test. Slow/max functional boot and data tests pass with zero violations. The annotation report meets threshold for all tests. The findings table contains all remaining issues:

| # | Test / corner | Symptom | Additional data |
|---|---|---|---|
| G1 | Fast/min functional boot | 240 hold violations on five DUT inputs in first 48 cycles | Inputs are driven by legacy \`always @(posedge clk)\` blocking assignments; internal paths have zero violations |
| G2 | Fast/min functional boot | One recovery violation on reset synchronizer first flop at reset release; X spreads into domain | Top-level reset released 20 ps before a clock edge; reset synchronizer is present and confirmed by RDC; spec says external reset may be asynchronous |
| G3 | Slow/max functional boot | \`spi_oe_n\` is X from reset until configuration write; test checks outputs right after reset | Output enable register has no reset; RTL had \`if (oe)\` optimized branch; test passes RTL because of X optimism |
| G4 | All tests | 18 percent of interconnect entries unmatched for configuration macro | SDF generated from pre-DFT netlist; macro instance renamed during DFT; SDF regeneration is available |
| G5 | Scan-shift smoke at slow/max | Two scan chains shift one extra position | Scan enable changed at active shift clock edge by testbench; zero-delay scan simulation passes with old testbench; testbench mode sequence lacks scan-enable setup/hold margin |
| G6 | Fast/min data test | Configuration memory read returns X | Testbench changes memory chip-enable at active clock edge; memory vendor model reports timing violations; slow corner passes |
| G7 | Low-power retention test | After wake, retained configuration lost; one control bit is X | Power controller drops retention save before domain acknowledges; one control flop is in switchable non-retention supply; isolation enabled correctly |
| G8 | Scan-capture smoke at fast/min | One capture chain captures X on a chain known good in scan shift | ATPG pattern expects scan-enable off in capture mode; testbench leaves scan-enable on for two cycles due to mode sequence bug |

For each finding, answer:

(a) Classify it as a real design bug, testbench/mode issue, setup/artifact issue, or model issue, and state the evidence.

(b) State the immediate fix and the rerun scope.

(c) State the prevention action or assertion/test that would stop recurrence.

(d) For G2, explain why simply turning off timing checks on all reset cells is not the right closure and what evidence is needed.

**Hint:** Look at whether the violation occurs only on input ports (race), whether the testbench sequence matches a legal mode, whether an SDF/netlist stage mismatch exists, and whether RTL X optimism hides an unreset register. For G2, combine reset architecture, RDC evidence and library model guidance.

**Solution:**

| # | Classification and evidence | Fix and rerun scope | Prevention |
|---|---|---|---|
| G1 | Testbench race: violations only on DUT input ports in first cycles, all from one legacy driver that uses blocking assignments at the active clock edge; internal paths clean. Fast/min corner exposes hold race. | Rewrite the five input drivers to use clocking blocks or drive on a safe clock phase with defined skew. Rerun fast/min boot and data tests; expect zero input hold violations and confirm with clocking-block sampling. | Replace legacy drivers in the shared testbench template; add a lint/review rule banning active-edge blocking drivers; run a negative control. |
| G2 | Testbench/sequence plus model behavior: reset synchronizer structure confirmed by RDC; top-level asynchronous reset released 20 ps before clock edge; library recovery notifier on first stage drives X that propagates. The synchronizer is functionally valid, but the test stimulus and model treatment need alignment. | Determine whether spec requires testing asynchronous release at arbitrary phase. Follow library/tool recommended treatment for synchronizer cells or model a legal reset sequence. If asynchronous release is in scope, apply only a narrow, documented synchronizer-cell treatment with RDC evidence, not a global disable. Rerun boot/reset at both corners and confirm second stage releases cleanly. | Document reset synchronizer GLS treatment in flow guide and waiver register; add reset release check assertions and negative control; re-review on library or reset architecture changes. |
| G3 | Real design bug: output enable has no reset and RTL X optimism hides it (\`if (oe)\` with X). GLS exposes X on an output that should be inactive after reset. | Reset output enable register to inactive in RTL, regenerate netlist/SDF, rerun slow/max and fast/min boot plus output status checks. Add assertion that output enables are known and inactive after reset. | Lint rule for unreset control outputs; xprop simulation in RTL; assertion bound at port. |
| G4 | Setup/artifact issue: pre-DFT SDF annotated on post-DFT netlist; macro renamed, interconnect entries unmatched. | Regenerate SDF from post-DFT post-route netlist and correct macro wrapper, rerun all GLS tests at both corners and update annotation coverage record. | Artifact hash and stage check in run script; annotation coverage gate that blocks regression if unmatched entries exceed threshold. |
| G5 | Testbench/mode issue: scan-enable changes at active shift clock edge; scan mux and flops see hold/setup violations, causing extra shift position. Zero-delay scan simulation passed with old testbench because race is hidden. | Fix scan testbench mode sequence to change scan-enable away from active edge with timing margin; confirm scan chain continuity and alignment; rerun scan-shift GLS at slow/max and scan-capture smoke. | DFT mode-sequence template with explicit timing; assertions on scan-enable stability around shift clock; negative control for scan mode. |
| G6 | Testbench race and macro interface timing: testbench changes chip-enable at active edge, macro model reports timing violations and returns X; slow corner passed because timing differences shifted the edge relationship. | Drive memory controls through clocking block / interface timing; ensure memory initialization is real; rerun fast/min and slow/max data tests and check no macro timing violations. | Interface timing checker or protocol assertions; shared memory BFM that obeys setup/hold; include macro in testbench lint review. |
| G7 | Real low-power design bug: retention save early and one control flop not retained; power-aware GLS exposes lost configuration. | Fix power controller handshake so save completes before power-down; add missing flop to retention list/UPF; rerun retention and low-power entry/exit tests with real power models. | Power sequence assertions (save/restore ordering, isolation hold); static retention coverage check that all required config flops are retained. |
| G8 | Testbench/mode sequence issue: scan-enable left on during capture, so capture flops take scan data instead of functional data; X on one chain. | Fix testbench mode sequence to turn scan-enable off before capture; rerun scan-capture test and verify capture data; compare with ATPG/reference zero-delay simulation. | DFT mode assertions that scan-enable is inactive during capture; testbench mode coverage check. |

For (d), disabling timing checks on all reset cells is too broad because it can hide genuine recovery/removal violations on downstream reset flops, reset tree glitches, or other reset-domain paths. The evidence needed for a narrow treatment is: static RDC proof that the reset synchronizer structure is correct and all reset domains are synchronized/sequenced; the library/vendor documented recommended simulation model or attribute for the specific synchronizer cell; a waveform showing the violation is limited to the first stage's expected asynchronous release; confirmation that second stage and all downstream flops release reset synchronously without violation; and a reviewed, narrow waiver with owner, expiry and re-review triggers. The testbench should also model a legal reset sequence if the product requires controlled release.

### Exercise 5: Build a timing GLS plan and audit a sign-off package

You are the verification lead for a block with these characteristics: three clock domains, synchronous scan insertion, one compiled memory macro, one power-switchable island with retention, final post-route post-DFT netlist available, extracted SDF available at slow/max and fast/min corners, and two weeks until sign-off. A team proposes the following GLS closure package:

- One functional smoke test at fast/min on the post-route post-DFT netlist with SDF, zero timing violations.
- One scan-shift pattern at slow/max, using the pre-DFT netlist with post-DFT SDF; the run reports "chain compare skipped due to time."
- Annotation report: 97 percent cell match, 71 percent interconnect match, 92 percent timing-check match; unmatched entries mostly in the memory macro and one clock-gating cell cluster.
- No X checks on outputs; the testbench uses a global X wildcard on all outputs until test end.
- No negative control.
- Reset synchronizer recovery warnings on the first stage are suppressed by disabling all timing checks on reset nets.
- Power-aware test was not run because the low-power RTL test passed.
- Timing-violation count is zero on the one run.
- Logs show the test ran 8 microseconds and exercised reset plus one short transfer; simulation ended at a watchdog timeout? Actually the run finished normally.

Answer:

(a) List every gap or invalid item in this package and why it blocks sign-off.

(b) Proposed minimum GLS campaign matrix for the two-week window, given the listed design features. Include corners, modes, test families and rationale.

(c) Write at least eight exit criteria for the GLS sign-off record, each with evidence required.

(d) Define a waiver register entry format and draft the narrow entry that would be appropriate for the reset synchronizer first-stage recovery warning, assuming the library provides no special model but the static RDC analysis is complete and the spec allows asynchronous external reset.

(e) What metrics would you report to management to show GLS progress and residual risk? Avoid metrics that can be gamed by running trivial tests.

**Hint:** For (a), scrutinize netlist/SDF stage match, annotation coverage per construct (especially interconnect and timing checks), what the scan test actually verified, whether X checks and a real scoreboard existed, mode/corner coverage, power-aware scope, negative control and waiver scope. For (b), match each design feature to at least one test family and corner. For (d), include scope, evidence, owner, approver, expiry and residual risk.

**Solution:**

**(a) Gaps and invalid items:**

1. **Only one functional test at one corner.** Slow/max functional setup and boot behavior is not tested; fast/min alone is not sufficient. There is no fast/min and slow/max pair for setup/hold, reset, clock gates or macros. Gap: corner coverage.
2. **Scan test uses pre-DFT netlist with post-DFT SDF.** This is a stage mismatch: the netlist lacks scan cells and test structures, SDF entries will mismatch, and results are invalid. Also chain compare was skipped, so the test verified nothing about scan chain data. Gap: artifact integrity and DFT verification.
3. **Annotation coverage is weak where it matters.** 97 percent cell match sounds good, but 71 percent interconnect match is low and 92 percent timing-check match leaves 8 percent of checks unannotated. Unmatched entries in the memory macro, clock-gating cluster and elsewhere must be explained, fixed, or explicitly scoped. Gap: annotation coverage.
4. **No X checks and a global X mask until test end.** Any X on outputs, valid, interrupts or clock enables is ignored for the whole test. This defeats the purpose of GLS X detection. Gap: checking and X policy.
5. **No negative control.** There is no evidence the flow detects timing violations, because zero violations with suppressed reset checks and possible disabled checks proves little. Gap: flow validation.
6. **Global disabling of timing checks on reset nets.** This suppresses recovery/removal checks on all reset flops and reset tree interactions, not just the first-stage synchronizer. It hides real bugs and lacks a narrow scope or evidence. Gap: invalid waiver and coverage hole.
7. **Power-aware GLS not run.** RTL low-power test passing with ideal power models does not verify isolation, retention, save/restore controls or power sequencing with real cell models. For a design with a power-switchable island and retention, this is a significant scope gap.
8. **No scan-capture or at-speed test.** Even aside from the invalid netlist, the package lacks scan capture verification, clock controller/OCC behavior and resets in scan modes. Gap: mode coverage.
9. **No memory macro timing verification.** A compiled memory with unmatched timing checks means the macro's setup/hold/access and X behavior are unverified; a functional transfer may not exercise boundary timing. Gap: macro interface coverage.
10. **No slow/max or fast/min reset/boot tests beyond the single fast/min smoke.** Reset sequencing, reset synchronizer release and clock startup are not verified at both corners. Gap: reset/boot coverage.
11. **Test coverage is too thin.** Reset plus one short transfer in 8 microseconds does not exercise clock gating, handshake crossings, error paths, memories, interrupts or bus corners. A single passing test cannot represent the design. Gap: test portfolio coverage.
12. **No evidence of scoreboard checks.** The summary states zero violations but does not state what functional checks ran, how many transactions were compared, whether assertions passed, or whether watchdog or timeout conditions occurred. Gap: evidence of functional checking.
13. **No recorded artifact hashes or tool/library versions in the summary.** The package references netlists and SDFs without version/hash consistency evidence, and the stage mismatch in item 2 suggests weak provenance control. Gap: reproducibility.

**(b) Minimum two-week GLS campaign:**

| Area | Netlist/SDF | Corners | Test families | Rationale |
|---|---|---|---|---|
| Functional boot and reset | Final post-route post-DFT netlist with matched extracted SDF | Slow/max and fast/min | Cold reset, warm reset, mid-operation reset, boot-to-ready, clock startup and reset release | Reset sequencing, reset synchronizer and setup/hold at both extremes |
| Functional data and critical scenarios | Same final netlist/SDF | Slow/max and fast/min | Representative traffic across all three clock domains; CDC handshake scenarios; FIFO/memory reads and writes; error and interrupt paths; clock-gate enable/disable; plus seeds | Core function at timing, setup at slow, hold at fast, macro timing, clock gating |
| Scan shift | Final post-DFT netlist with matching SDF | Slow/max (shift is typically slow; include fast/min if shift timing or lockup risk requires) | Representative scan chains, chain continuity compare, scan-enable and reset behavior | Validate post-DFT scan structures, scan-enable timing, lockup latches |
| Scan capture / at-speed | Final post-DFT netlist with matching SDF | Corners matching ATPG timing sign-off (typically slow/max for transition delay; fast/min if hold or pulse checks require) | Scan capture smoke and at-speed OCC capture for representative chains or patterns | Verify OCC, capture clock pulses, test-mode muxing and capture timing |
| Power-aware retention and isolation | Final post-DFT netlist with power-aware models and UPF | Slow/max and fast/min or the corner used for low-power sign-off | Power-down/up with isolation, retention save/restore, wake/reset, low-power entry/exit | Verify isolation clamps, retention handshake, power sequencing and wake behavior with real models |
| Negative control | Any small test or environment | Chosen corner | Deliberate setup/hold or reset violation to prove detection | Validate annotation, timing checks, notifier and failure reporting |

Each run records artifact hashes, tool/library versions, SDF corner, annotation report and pass/fail criteria. Zero-delay GLS smoke on the final netlist is useful before timing runs to separate logic/testbench issues from timing issues.

**(c) Exit criteria (at least eight):**

1. **Artifact and stage match:** final post-route post-DFT netlist, matching extracted SDF and matching library/macro models used for every sign-off run; hashes and versions recorded. Evidence: run manifest and hash report.
2. **Annotation coverage:** cell, interconnect and timing-check match percentages meet project thresholds for in-scope logic; every unmatched entry is resolved or individually documented with scope and approval. Evidence: annotation reports and exception list.
3. **Corner coverage:** required functional tests pass at both slow/max and fast/min on the final netlist; setup and hold violations are zero or narrowly dispositioned. Evidence: per-corner logs, violation summaries and STA cross-check for any violation.
4. **Mode coverage:** functional, scan-shift, scan-capture/at-speed and low-power modes required by the plan are run with correct mode setup and pass; no mode is silently omitted. Evidence: test matrix with results and mode configuration files.
5. **Reset and initialization:** reset/boot tests pass at both corners; all control and handshake signals are known after reset release; no unexplained X on outputs during valid operation. Evidence: X assertions, monitors and waveform/analysis records.
6. **Scan verification:** scan-shift chain compare passes on representative chains with post-DFT netlist; scan-capture/at-speed tests pass with ATPG reference comparison; scan-enable and capture mode sequences obey timing. Evidence: scan logs and compare reports.
7. **Power-aware verification:** retention save/restore, isolation clamp and wake/reset sequences pass with power-aware models; retention list covers required configuration state. Evidence: power-aware simulation logs and assertions.
8. **Functional checks and test coverage:** scoreboards, protocol checkers and assertions ran and passed with meaningful transaction counts; selected test portfolio covers all key scenarios and modes; coverage/activity reports show critical structures exercised. Evidence: scoreboard summaries, assertion reports, coverage/activity metrics.
9. **Timing violation closure:** all timing violations are either absent under legal stimulus or recorded with root cause and disposition; no unexplained or expired waivers. Evidence: violation summary by check type and cell, triage records.
10. **Waiver hygiene:** every waiver is narrow, specific, evidenced, approved, unexpired and scoped to exact cell/mode/corner/condition. Evidence: waiver register and review record.
11. **Flow validation:** negative control demonstrates timing violations are detected and reported; timing checks are enabled for sign-off runs. Evidence: negative-control log and flow configuration.
12. **Sign-off review:** package reviewed and signed by design, verification and implementation owners; residual risks documented. Evidence: signed GLS sign-off summary.

**(d) Waiver register format and draft entry:**

Fields: Waiver ID; check/rule and exact cell/instance; tool and simulator version; netlist/SDF/library revision; mode and corner; condition and time window; justification with root cause; evidence references; owner; approver; scope restrictions; expiry/review triggers; residual risk and detection method.

Draft entry:

- **ID:** GLS-WA-001.
- **Scope:** Recovery check on the first stage only of reset synchronizer cell type \`RSTSYNC2\` at instances in the three reset synchronizer modules, during top-level asynchronous reset release in functional and scan-reset tests.
- **Tool/model:** simulator version X, library version Y, standard \`RSTSYNC2\` model which reports recovery violation and injects notifier X on first stage when top-level reset deasserts within the recovery window.
- **Corner/mode:** slow/max and fast/min, functional and scan modes, cold/warm reset tests.
- **Justification:** static RDC analysis confirms all reset domains use this two-stage synchronizer with asynchronous assertion and synchronous deassertion; the first-stage recovery violation is the expected metastability window that the synchronizer is designed to contain, and second-stage/downstream flops release reset synchronously. Library vendor documentation states that the first stage may report recovery when reset release is asynchronous and does not require a special model beyond this documented behavior.
- **Evidence:** RDC report reference; reset architecture diagram; waveform showing only first-stage recovery check and clean second-stage release; negative control; RTL/RDC assertions.
- **Restrictions:** must not suppress recovery/removal checks on downstream flops, reset trees, clock gates or any other cell type. If the reset controller is changed to synchronous release, this waiver should be removed.
- **Owner/approver:** RDC/reset owner; verification lead and design lead approval.
- **Expiry/re-review:** next library update, reset architecture change, netlist revision affecting reset, or sign-off milestone.
- **Residual risk:** if a reset synchronizer instance is miswired or lacks the second stage, the first-stage waiver could hide a real recovery issue; detection is via RDC structural checks and reset-release assertions on second-stage/downstream flops.

**(e) Metrics for management:** report annotation coverage separated by cells, interconnect and timing checks; number of open real bugs and testbench issues by severity; timing-violation counts by check type and root-cause category; mode/corner/test-family matrix completion against plan; count of open, expired or unevidenced waivers; X-check and assertion pass status after checks are enabled; and negative-control status. Avoid raw "tests passed" counts without scope, total violation counts collapsed without root cause, or number of simulations run, because trivial tests and suppressed checks can inflate those numbers. A simple dashboard can show: required runs completed versus planned, open blocking issues, risks with owners, and the sign-off checklist status.

## Common beginner mistakes

This section describes common pitfalls that new verification engineers encounter when running gate-level simulation with SDF. These include:

- Driving DUT inputs at the active clock edge, causing input hold violations in timing GLS.
- Releasing asynchronous reset near a clock edge, triggering recovery/removal violations.
- Relying on RTL X optimism (\`if (mode)\` with X, \`casex\`) that hides unknown state in gate-level simulation.
- Forgetting to initialize memories or configuration registers before use in GLS.
- Using hierarchical RTL references in a GLS testbench that no longer exist after netlist optimization.
- Omitting mode setup (scan enable, power-domain controls) before running scan-mode or low-power GLS.
- Running GLS with mismatched netlist/SDF/library revision stages, producing unmatched annotations.
- Global disabling of timing checks to silence warnings instead of fixing root causes.
- Assuming zero-delay testbench habits transfer directly to SDF-annotated simulation without accounting for clock-tree delays and data-path timing.


- Gate-level simulation (GLS) simulates a synthesized or implemented netlist with library cell models. With SDF annotation, it becomes timing simulation with cell and interconnect delays and setup, hold, recovery, removal, width, period and other timing checks active.
- GLS complements RTL verification, STA, LEC and static CDC/RDC analysis. It does not replace STA for all-path timing closure or formal equivalence for logic; it catches netlist integration, initialization, reset/clocking, DFT, low-power and testbench interaction issues on exercised scenarios.
- SDF is a parenthesized ASCII annotation format with a header (timescale, divider, conditions), CELL sections and DELAY/TIMINGCHECK entries. Delay types include IOPATH, INTERCONNECT, PORT and DEVICE; timing checks include SETUP, HOLD, SETUPHOLD, RECOVERY, REMOVAL, RECREM, WIDTH, PERIOD and others.
- Min/typ/max delay columns must be selected consistently with the corner. Slow/max exposes setup issues; fast/min exposes hold, race and short-path issues. Never mix corners or annotate SDF from a different netlist stage or library version.
- Annotation coverage is a gate. Audit cell, port, interconnect and timing-check matching in the annotation report; explain every unmatched entry and set thresholds before running GLS.
- Library models use specify blocks and timing-check tasks that toggle notifiers and drive state or outputs to X on violations. Negative timing checks, conditional paths and state-dependent checks require matched models and simulator support.
- Gate-level X behavior follows four-state gate and mux semantics and library notifiers, unlike RTL's \`if\` and \`casex\` optimism. Distinguish real uninitialized/reset bugs, missing qualification, timing-violation X and genuine X pessimism; fix the earliest real source, and never use forces or global masks as sign-off solutions.
- A GLS testbench should be port-level and race-free: clocking blocks or safe drive phases, realistic reset and initialization sequences, supported memory preload, real scoreboards, \`$isunknown\` checks on control and outputs, timeout watchdogs and explicit pass/fail reporting.
- Scan GLS must use the post-DFT netlist with matching SDF and test the actual scan modes: shift, capture, at-speed OCC and reset/test-mode sequencing. Power-aware GLS must use UPF-aware models and test isolation, retention save/restore and power sequencing; RTL power tests with ideal models are not a substitute.
- Timing GLS campaigns use a matrix of stage, corner, mode and test family. Evidence includes artifact hashes, annotation coverage, zero unexplained timing violations, X and assertion results, functional checking, mode coverage and a negative control.
- Triage every failure into real design bug, implementation/timing bug, testbench issue, setup/artifact issue, library/model limitation or expected behavior with a narrow waiver. Sign-off requires complete scope, valid waivers with evidence and expiry, and a reviewed package; zero violations from an incomplete or suppressed run is not evidence.

## Interview questions & answers

**Q1. What is the difference between zero-delay GLS, unit-delay GLS and SDF-annotated timing GLS?**
A: Zero-delay GLS simulates the netlist and library cells with no delays and usually with timing checks disabled; it checks elaboration, connectivity, reset/boot and functional logic with real cells and helps separate testbench issues from timing. Unit-delay GLS applies a fixed delay per cell or gate, giving a rough qualitative sense of ordering and glitches but no real timing sign-off. SDF-annotated timing GLS applies cell and interconnect delays from SDF and enables timing checks from SDF and library models; it can detect setup, hold, recovery, removal, width and period violations and X from notifiers, but only on exercised paths.

**Q2. Why can't static timing analysis replace timing GLS, and vice versa?**
A: STA exhaustively checks constrained timing paths across corners and does not need stimulus, but it does not execute functional scenarios, test reset/initialization of real flops, model library notifier behavior, verify testbench races, or check that scan and power modes behave in simulation. GLS checks exercised scenarios with cell behavior, X propagation, reset/clock/DFT interactions and timing checks, but only for the stimulus and paths sensitized by the test; it cannot prove all paths meet timing. They are complementary.

**Q3. What is in an SDF file and what do IOPATH and INTERCONNECT mean?**
A: SDF is a parenthesized ASCII format with a header (SDF version, design, divider, timescale, voltage/process/temperature) and CELL blocks identified by cell type and instance. Each cell can have DELAY entries and TIMINGCHECK entries. IOPATH specifies delay arcs from a cell input or control pin to an output pin, optionally conditional and with rise/fall values. INTERCONNECT specifies delay along a net between instance ports. Timing checks specify setup, hold, recovery, removal, width, period and related limits, with min:typ:max values.

**Q4. What does the annotation report tell you, and why can a completed simulation still be invalid?**
A: The annotation report lists how many SDF entries matched and where cells, instances, ports, interconnect or timing checks were unmatched, skipped or ignored. A simulation can complete with no errors while large portions of the netlist run with default or zero delays and missing checks if SDF doesn't match the netlist, hierarchy or library model. Annotation coverage and a zero unexplained unmatched-entry policy are required for valid timing GLS.

**Q5. How do library timing checks produce X in GLS?**
A: Specify blocks and timing-check tasks monitor setup, hold, recovery, removal, width and other windows. When a check is violated, the task toggles a notifier variable. The behavioral or UDP core of the cell responds to the notifier by driving the affected output or state to X (or otherwise flagging the violation). That X propagates through downstream gates and can cause a test failure later. Timing violations are not automatically test failures unless the testbench checks outputs or counts violations, so logs and checks are essential.

**Q6. Explain X optimism and X pessimism with examples from GLS.**
A: X optimism is when a model resolves an unknown condition to a known value, hiding hardware uncertainty. In RTL, \`if (mode)\` with mode X takes the else branch, and \`casex\` treats X as don't-care, so tests look clean. At gate level, a mux with X select and differing data inputs outputs X. X pessimism is when a model propagates X more than real hardware would, for example reconvergent logic that represents the same unknown signal through multiple paths, or a notifier injecting X on a synchronizer flop where real hardware would resolve after a cycle. Diagnosis requires finding the first X source; real initialization/reset bugs must be fixed, and model pessimism needs evidence and narrow flow treatment, not forced values.

**Q7. Why does a testbench that passes RTL fail with hold violations on DUT inputs in fast/min GLS?**
A: Legacy RTL testbenches sometimes drive inputs at the active clock edge or sample immediately. With zero delays, simulator event ordering may make this appear deterministic. With SDF, the DUT clock travels through clock-tree buffers and reaches flops later than the testbench clock reference, while data may arrive at the port earlier. The data changes inside the flop's hold window, triggering hold checks. The fix is race-free stimulus: drive inputs away from the active edge with clocking blocks or a safe phase, sample after settling, and model the interface timing correctly.

**Q8. What is a reset synchronizer and what special GLS issue can it have?**
A: A reset synchronizer asserts reset asynchronously and deasserts it synchronously through a chain of flops, preventing recovery/removal issues for downstream logic. In GLS, if the top-level asynchronous reset deasserts near a clock edge, the first synchronizer flop can violate recovery. A library model with a notifier may drive its output to X; since reset is already released, the X can propagate to the second stage and hold a domain in X. This is often a model pessimism issue for the designed synchronizer behavior, but it requires architectural analysis, static RDC proof, matching reset sequence and possibly a narrow approved cell treatment, never a global timing-check disable.

**Q9. What is different about scan-mode GLS?**
A: Scan insertion changes the netlist with scan flops, scan chains, scan-enable muxes, lockup latches, test clock controllers/OCCs and reset controls. Scan GLS must use the post-DFT netlist and matching SDF, set the correct test mode, and verify shift, capture and at-speed clock sequences. It checks scan chain continuity, scan-enable and lockup timing, capture clock pulses and test-mode muxing. Functional-only GLS does not exercise these structures, and using a pre-DFT netlist with post-DFT SDF is invalid.

**Q10. What must power-aware GLS cover that functional GLS does not?**
A: Power-aware GLS uses UPF-aware simulation and power-aware models to exercise power-down/up sequencing, power switches, isolation clamps, retention save/restore and always-on controller behavior. It verifies that signals from powered-down domains are clamped to known values, that isolation enables before power-down and stays until the source is valid, that retention saves before power-off and restores correctly, and that resets and wake-up sequences work across power domains. RTL low-power tests with ideal models do not catch retention list omissions or isolation sequencing bugs with real models.

**Q11. How do you debug an X at gate level?**
A: Find the first X in time, trace its fan-in cone backward through gates/muxes to a source, and map the gate-level instance to RTL using synthesis mapping or hierarchy reports. Classify the source: missing reset/initialization, timing notifier, unqualified datapath, reconvergent pessimism or testbench drive. Fix the earliest real source, qualify datapaths with valid/known controls, and add assertions. Avoid forces and global X masks except as temporary diagnosis.

**Q12. What is a negative control and why is it important in GLS?**
A: A negative control is a deliberate known timing violation or failing condition, such as data changing inside a setup/hold window or a clock period below the library limit, run to prove the environment detects violations, annotates SDF, enables timing checks and reports failure. It validates the flow. Without it, zero violations could mean a clean design or a broken/suppressed check environment.

**Q13. What belongs in a GLS sign-off package and what are good metrics?**
A: The package includes artifact hashes and versions, netlist/SDF/library stage match, annotation coverage with exceptions explained, corner and mode coverage, test portfolio with functional checking evidence, timing-violation summaries by type and disposition, X/assertion status, power-aware and scan results, negative-control evidence, waiver register with owners/approvers/expiry and residual risk, and a signed review record. Good metrics include annotation match percentages per construct, open real bugs, mode/corner matrix completion, unexplained violations, X events after checks enable, waiver aging and negative-control pass. Raw test counts without scope are weak and gameable.

## References

- IEEE, *IEEE Standard for Standard Delay Format (SDF) for the Electronic Design Process*, IEEE 1497-2001. Defines the SDF header, CELL, DELAY, IOPATH, INTERCONNECT, timing-check entries and min:typ:max annotation constructs discussed in this lesson. DOI: https://doi.org/10.1109/IEEESTD.2001.93359.
- IEEE, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE 1800-2017. Defines specify blocks, path delays, timing-check system tasks, notifiers, four-state gate semantics and \`$sdf_annotate\` used by gate-level simulation. URL: https://ieeexplore.ieee.org/document/8299595.
- Wikipedia contributors, *Standard Delay Format*. Overview of SDF as an IEEE standard and its role between dynamic timing simulation and static timing analysis. URL: https://en.wikipedia.org/wiki/Standard_Delay_Format (accessed 2027-01-01).
- IEEE, *IEEE Standard for Design and Verification of Low-Power, Energy-Aware Electronic Systems*, IEEE 1801-2018. Unified Power Format concepts for power domains, isolation, retention and supply-aware verification referenced in power-aware GLS.
- Accellera Systems Initiative, *Unified Power Format (UPF) Standard Resources*. Official UPF standardization page: https://www.accellera.org/downloads/standards/upf (accessed 2027-01-01).
- Clifford E. Cummings, *Clock Domain Crossing (CDC) Design & Verification Techniques Using SystemVerilog*, SNUG Boston, 2008. Background on synchronizers, metastability and reset synchronization relevant to GLS X and timing interactions at crossings.
- Clifford E. Cummings, *Asynchronous & Synchronous Reset Design Techniques - Part Deux*, SNUG Boston, 2003. Reset synchronizers, asynchronous reset release hazards and reset distribution guidance relevant to GLS recovery/removal analysis.
- Don Mills and Clifford E. Cummings, *RTL Coding Styles That Yield Simulation and Synthesis Mismatches*, SNUG San Jose, 1999. Classic treatment of RTL constructs such as \`casex\`, blocking assignments and X behavior that cause RTL and gate-level simulation mismatches.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd edition, Springer, 2012. Testbench clocking, assertions and verification practice supporting the race-free GLS testbench examples.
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
