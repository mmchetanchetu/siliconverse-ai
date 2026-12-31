import type { LearningTopic } from '../types';

export const dvPowerAssertionTopics: LearningTopic[] = [
  {
    slug: 'power-assertion-verification',
    name: 'Power Assertion Verification',
    difficulty: 'advanced',
    estimatedMinutes: 70,
    summary: 'Power-aware verification of low-power designs using UPF: isolation, sequencing, reset and retention assertions sampled on an always-on clock, formal proofs of power controllers with vacuity checks, power-state coverage closure and systematic X-propagation debug.',
    keyConcepts: [
      'UPF power intent and what power-aware simulation and formal models do and do not represent',
      'Static UPF checks vs power-aware simulation assertions vs formal proofs vs power-state coverage',
      'Isolation clamp, sequencing, reset-release and X checks sampled on an always-on clock',
      'Retention save/restore checking across an off period, with protocol and data comparison',
      'Formal safety, bounded-response and liveness properties for power controllers; assumptions and vacuity',
      'Power test plan: in-flight traffic, wake races, illegal accesses, back-to-back cycling and reset during transitions',
      'Power-state covergroups with state, transition, cross and illegal bins; multi-mode merging and exclusions',
      'Systematic debugging of X propagation, clamp, retention and sequencing failures',
    ],
    body: `## Overview

Ordinary functional verification quietly assumes that power is always present. Every flip-flop is clocked, every supply rail is at nominal voltage, and a register written last cycle still holds its value this cycle. Low-power design removes that assumption. Domains are switched off to save leakage, outputs float when their driver loses power, non-retained state is lost, clocks stop, and resets fire as a domain comes back up. Bugs that never appear in an always-on regression appear immediately once a supply is removed: stale values leak out of an off domain, an isolation clamp engages a cycle too late, a retained configuration register loses its contents, or a domain wakes straight into an un-reset state.

Power intent is captured separately from the RTL in **UPF** (Unified Power Format, standardized as IEEE 1801). A power-aware simulator, lint tool or formal engine reads that intent, builds a model of power domains and supplies, and changes how the design behaves when a supply switches off or a retention or isolation strategy applies. Verification has to prove that the implementation and its power controller honour that intent under every sequence the system can produce.

This lesson is about the assertion and formal side of that effort: how to write power-aware checkers in SystemVerilog, how to prove the controller's sequencing properties formally, how to cover power states and transitions, and how to debug the failures that follow. One clarification frames everything else: there is no separate "power assertion" keyword in SystemVerilog. Power-aware assertions are ordinary SVA properties, checkers and cover properties attached to power-control and boundary signals, made meaningful by a power-aware simulation or formal model derived from UPF. Some checks, such as whether a level shifter exists on every voltage-crossing net, are structural and belong to UPF lint, not to SVA.

## What you'll learn

By the end of this lesson you'll be able to:

- Explain what UPF contributes to simulation and formal verification, and what power-aware tools do and do not model.
- Choose correctly between static UPF checks, dynamic power-aware assertions, formal proofs and coverage for a given low-power risk.
- Write SVA checkers for isolation clamps, power-down and power-up sequencing, reset release and retention save/restore using an always-on clock.
- Prove safety and bounded-response properties of a power controller in formal, state explicit environment assumptions, and check that proofs are not vacuous.
- Build a power-state coverage model with state, transition and cross bins, and close holes across multi-mode regressions without inflating coverage.
- Assemble a low-power test plan covering idle and in-flight power transitions, wake races, illegal accesses and repeated cycling.
- Debug X-propagation, clamp, retention and sequencing failures methodically instead of guessing.

## Getting the most out of this lesson

This is an advanced lesson. It assumes you can read and write concurrent SVA properties, have seen how a formal harness separates assumptions from assertions (check the \`formal-verification\` lesson in this track), know how covergroups and transition bins work (\`coverage\`), and have read the UPF basics in the Low Power track (\`lowpower:upf-basics\`, \`lowpower:isolation-retention\`). If SVA or formal is new to you, study those lessons first: here the syntax is not the hard part, the power semantics and the verification strategy are.

The lesson uses one small running example, \`gpu_subsys\`: an always-on power controller that switches a GPU power domain on and off, isolates the GPU outputs, saves and restores a retained configuration register, and holds the GPU in reset while power is not good. It is deliberately small so that you can type it into a simulator with UPF support and into a formal tool and watch every property behave. Every assertion in the lesson targets a concrete obligation from that design's power contract.

Two practical warnings before you start. First, UPF syntax evolves across IEEE 1801 editions and tool support differs; the UPF fragments here are simplified fragments to show intent, not a portable testbench, and you should always confirm command syntax in your simulator's UPF documentation. Second, the exact power sequencing contract in your project comes from its power specification and power state table. The order used in this lesson is realistic but it is an example; assertions must encode your design's contract, not a copied sequence.

As in the constraints lesson, predict before you run. Before writing an assertion, say out loud on which clock it samples, what happens in the cycle the control signal changes, and which event must already have happened before it. Most bad power assertions fail one of those three questions.

## The power-aware verification problem

### What UPF adds to a design

UPF is a Tcl-based annotation of a design hierarchy. It does not change the RTL function; it tells tools how the design is powered and what protection exists at the boundaries. The concepts that matter most for assertion writing are summarised here.

| UPF concept | What it describes | What it changes in a power-aware run | Typical verification check |
|---|---|---|---|
| Supply port / net / set | The power and ground rails that feed the design and its domains | A rail can be on or off; logic fed by an off rail loses state | Legal rail combinations from the power state table; switch control polarity |
| Power domain | A group of instances that share a primary supply and are switched together | Instances follow the supply state of their domain | Correct instance membership; domain state in coverage |
| Power switch | Logic-controlled gate between an input and an output supply net | The switch model drives the output supply according to its enable expression | Switch enable asserted and deasserted in the right order; settle time |
| Isolation strategy | Cells or behavioral clamps that hold domain outputs at a fixed value while the domain is off or being powered | Off-domain outputs show the clamp value (0, 1 or latched) instead of corrupt X | Clamp value and polarity; isolation enable timing relative to power |
| Retention strategy | Registers with an always-on shadow element and save/restore controls | Retained registers keep their saved value; everything else is corrupted when the domain goes off | Save captured before power loss; restore before use; data equality |
| Level shifter | Translation between domains running at different voltages | Only modelled in voltage-aware simulation; otherwise structural | Static UPF/structural check; voltage-aware simulation where supported |
| Power state | A named combination of supply states for a domain or supply set | Simulator or formal tool tracks abstract supply state | Legal state combinations; state and transition coverage |

Two consequences follow for verification. First, a **power domain is not a module boundary by default**: every instance is in some domain, and a signal leaving a switchable domain is a potential isolation problem regardless of which module it sits in. Second, **isolation and retention are properties of the boundary and of individual registers**, so they cannot be verified by checking only the RTL's functional outputs. They must be checked against the UPF intent.

### What a power-aware tool models, and what it does not

When a simulator loads RTL together with UPF, it elaborates a power-aware model of the design. Supply nets follow the states of the power switches and supply ports. When a domain's primary supply is off, the simulator marks unretained state as corrupt rather than keeping the previous value, and it models isolation clamps and retention save/restore behavior according to the strategies in the UPF. In gate-level power-aware simulation the isolation, retention and switch cells come from the technology library, with their own power pins and timing models.

What is still abstracted is just as important. Power-aware RTL simulation does not model IR drop, inrush current, supply ramp slope, metastability or analog switch resistance. It treats a rail as on or off and a domain as corrupt or retained. "Supply good" in a controller is a digital abstraction of an analog event, usually delivered as a synchronized status input from the power management wrapper. Voltage translation is invisible unless the tool and library explicitly support voltage-aware modelling. Timing-dependent behaviours such as isolation cell propagation delay only appear with gate-level timing models; at RTL the clamp usually takes effect immediately.

The most dangerous failure mode is not a tool limitation but an engineer's assumption: if a testbench runs without UPF or without a power-aware model, an off domain keeps stale, perfectly valid 0 and 1 values. A missing isolation cell then shows no X at all, a broken retention save is masked because the flops never lost state, and the entire low-power regression passes for the wrong reason. Every assertion in this lesson assumes the simulation or formal environment is actually modelling power states; without that, the assertions can be vacuous or optimistic.

### A simplified UPF fragment

The following fragment describes the example design's power intent. It is written in a simplified UPF style for readability; exact arguments vary slightly across UPF editions and tools.

~~~tcl
create_supply_port VDD
create_supply_port VSS

create_supply_net VDD
create_supply_net VSS
create_supply_net VDD_GPU

create_power_domain PD_TOP
set_domain_supply_net PD_TOP -primary_power_net VDD -primary_ground_net VSS

create_power_domain PD_GPU -elements {u_gpu}
set_domain_supply_net PD_GPU -primary_power_net VDD_GPU -primary_ground_net VSS

create_power_switch sw_gpu -domain PD_GPU -input_supply_port {pwr_in VDD} -output_supply_port {pwr_out VDD_GPU} -control_port {sw_en gpu_sw_en} -on_state {on_state pwr_in {sw_en}} -off_state {off_state {!sw_en}}

set_isolation iso_gpu -domain PD_GPU -applies_to outputs -clamp_value 0 -isolation_power_net VDD -isolation_ground_net VSS
set_isolation_control iso_gpu -domain PD_GPU -isolation_signal gpu_iso_en -isolation_sense high -location parent

set_retention ret_gpu -domain PD_GPU -retention_power_net VDD -retention_ground_net VSS
set_retention_control ret_gpu -domain PD_GPU -save_signal {gpu_ret_save posedge} -restore_signal {gpu_ret_restore posedge}
~~~

Read the fragment as a set of obligations. \`create_power_switch\` says the GPU supply is controlled by \`gpu_sw_en\`: when that signal is high the input supply drives \`VDD_GPU\`, and when it is low \`VDD_GPU\` collapses. \`set_isolation\` says every output of \`PD_GPU\` is clamped to 0 when isolation is active, and \`set_isolation_control\` says \`gpu_iso_en\` (active high) turns isolation on. \`set_retention\` gives the GPU domain an always-on retention supply and names \`gpu_ret_save\` and \`gpu_ret_restore\` as the save and restore events. A simulator with UPF support uses these definitions to corrupt the domain, clamp the outputs and preserve retained registers. The assertions in this lesson check the control signals and boundary behaviour that make those definitions do the right thing at the right time.

### Three complementary verification layers

No single technique covers low-power verification. The table below shows the division of labour used in mature flows.

| Layer | What it catches well | What it misses | Typical vehicle |
|---|---|---|---|
| Static UPF and structural checks | Missing or contradictory isolation/retention strategy, retention without an always-on supply, missing level-shifter rules, domain membership errors, illegal supply-state combinations | Anything that depends on time or stimulus: ordering bugs in the controller, late clamps, wake races | UPF-aware lint and structural low-power checks |
| Dynamic power-aware simulation with SVA/checkers | Sequencing of controller signals, clamp values and clamp timing, retention save/restore, reset release, illegal accesses to off domains, X leaks through live logic | Scenarios the stimulus never produces; analog effects; bugs masked by incomplete power models | Power-aware RTL or gate-level simulation, directed and constrained-random power sequences, bound checkers |
| Formal on a control-plane abstraction | Exhaustive proof of sequencing invariants and bounded response for the power controller, unreachable illegal states, deadlock checks under stated assumptions | Analog ramp behaviour, deep data-path retention equivalence without tailored abstraction, physical structure | Formal tool reading RTL with a power-state abstraction or UPF-derived supply model |
| Power-state coverage | Which states, transitions and cross combinations were actually exercised, and whether assertions had non-vacuous antecedents | Correctness by itself; fake coverage when sampled from testbench intent rather than design state | Covergroups and \`cover property\` merged across regression modes |

The layers correct each other's blind spots. Static checks prove the intent is structurally realizable, dynamic simulation exercises the controller against the model, formal removes stimulus dependence from the controller's contract, and coverage tells you which of those obligations were actually exercised in regression.

> **Quick check:** A full functional regression runs without loading UPF and passes with no X on any GPU output after a power-down test. Can you conclude that the GPU isolation clamps are correctly implemented? **Answer:** No. Without a power-aware model the domain never becomes corrupt, so missing or wrong isolation stays invisible. You need power-aware simulation (or gate-level power-aware models) with assertions on the clamp and control timing before the result means anything.

> **Quick check:** Should the requirement "every signal crossing from a 0.8 V domain to a 1.2 V domain has a level shifter" be coded as an SVA assertion? **Answer:** No. It is a structural property of cells and voltage domains, checked by UPF lint or structural checks. SVA checks sampled simulation values and cannot prove cell placement or voltage compatibility (except in specialized voltage-aware simulation, and even then only the modelled nets).

## The reference design and its power contract

Every assertion needs a contract. The contract for \`gpu_subsys\` is small enough to keep in mind and realistic enough to expose the usual bugs.

The always-on domain \`PD_TOP\` contains the power management controller, bus interface and interrupt logic, all clocked by an always-on clock \`aon_clk\` and reset by \`aon_rst_n\`. The GPU domain \`PD_GPU\`, instance \`u_gpu\`, has its own gated clock \`gpu_clk\`, a reset \`gpu_rst_n\` driven by the always-on controller, and two groups of registers:

- \`gpu_cfg_q\` is on the retention list. Its shadow element is powered by the always-on retention supply, so it survives a power-down when the retention contract is followed.
- \`gpu_state_q\` and the rest of the GPU pipeline are not retained. They become corrupt while the domain is off and must be initialised by reset after power returns.

The GPU drives three outputs back into the always-on domain: \`gpu_valid\`, \`gpu_irq\` and \`gpu_rdata[31:0]\`. UPF says all \`PD_GPU\` outputs are clamped to 0 when isolation is active. The controller drives \`sw_en\` (power switch enable), \`iso_en\` (isolation active high), \`ret_save\`, \`ret_restore\`, \`gpu_rst_n\` and \`gpu_clk_en\`, and it receives \`supply_good\`, the digital status from the power switch monitor saying the GPU rail is stable. All of these signals are in the always-on domain; \`supply_good\` is synchronized to \`aon_clk\` before the controller uses it.

### Power-down contract

1. Software or the PMU requests sleep. The controller stops accepting new GPU requests and waits until the GPU reports idle and all outstanding responses have been returned.
2. The controller asserts \`iso_en\`, clamping the GPU outputs to 0.
3. While the supply is still good and the domain is still alive, the controller pulses \`ret_save\` for one cycle so the retention shadow captures \`gpu_cfg_q\`.
4. The controller deasserts \`sw_en\`. The power switch model drops the GPU supply; \`supply_good\` falls and the unretained GPU state becomes corrupt. Isolation stays asserted.
5. \`gpu_rst_n\` is held low while the domain is off.

### Power-up contract

1. The controller asserts \`sw_en\`. The power switch model waits its settle time; while \`supply_good\` is low the controller keeps \`iso_en\` and reset asserted.
2. Once \`supply_good\` is high, the controller pulses \`ret_restore\` for one cycle so the retained shadow is copied back into \`gpu_cfg_q\`.
3. After restore, the controller releases \`iso_en\` while keeping \`gpu_rst_n\` low.
4. The controller holds \`gpu_rst_n\` low for at least \`SETTLE_CYCLES\` cycles after \`supply_good\` rises, then releases it. Non-retained state starts from reset; retained state is available.
5. The controller enables \`gpu_clk\` and completes the wake handshake.

The controller has a small state machine with states \`PWR_OFF\` (domain off, no valid retained state), \`PWR_RET\` (domain off, retained state valid), and \`PWR_ON\` (domain on and usable), plus transient states for the transitions. The details of that FSM are not the point; the ordering rules above are what the checkers enforce.

> **Quick check:** Why must \`ret_restore\` be pulsed while the GPU supply is good, rather than before the switch is enabled? **Answer:** Restore copies the shadow value into the main retention register, which is powered by the domain's primary supply. Before \`supply_good\` is high the main register is not reliably powered, so the restore would be lost or corrupted. The always-on shadow holds the value during the off period; the restore event happens once the main rail is good.

> **Quick check:** During the power-down sequence, \`iso_en\` is asserted before \`ret_save\`. Does isolation prevent the retention save from working? **Answer:** No. Isolation clamps the domain outputs that leave \`PD_GPU\`; it does not cut the internal retention supply or stop the save control. The retention shadow uses its always-on supply, and the save event captures the internal register value. The controller only has to ensure save happens while the domain is still powered.

## Building the assertion layer

### Where do the power-state signals come from?

An assertion language only sees the signals you connect to it. Before writing properties, decide which signals represent the power contract and where they come from.

- **Power controller outputs** such as \`sw_en\`, \`iso_en\`, \`ret_save\`, \`ret_restore\`, \`gpu_rst_n\` and \`gpu_clk_en\` are ordinary RTL signals in the always-on domain. They are the natural inputs to sequencing assertions.
- **Supply status** such as \`supply_good\` usually comes from a power management wrapper or a power switch model. In RTL simulation it is driven by the UPF-aware switch model or by a behavioural supply model in the testbench; in formal it is produced by an abstract switch model or constrained as an input. In real silicon it is the synchronized output of an analog supply monitor.
- **Domain corruption and clamp behavior** are produced by the power-aware simulator. You do not need a separate "domain is off" signal to see corrupt X on the outputs; you observe the boundary signals and the UPF model produces the X or clamp value.
- **Tool-provided UPF state** is sometimes accessible through simulator callbacks or system tasks. Using the simulator's actual supply state is more trustworthy than a testbench variable that repeats what the testbench intended to do. If no portable signal exists, derive a monitor from the actual switch control and supply status rather than from the test sequencer's mode variable.

A subtle trap is asserting against a testbench mirror. Suppose the testbench has a variable \`tbmode\` set to \`MODE_OFF\` when it calls a power-down task, and the coverage or assertion checks \`tbmode == MODE_OFF |-> gpu_rdata == 0\`. If the controller ignores the request or the switch never turns off, the assertion still passes because \`tbmode\` says the domain is off. Always sample either the DUT's actual control pins or the power-aware model's supply state.

### Choose the always-on clock

Power-state assertions must keep sampling while the switchable domain is dead. The GPU clock \`gpu_clk\` is gated and powered by \`PD_GPU\`; tying assertions to \`@(posedge gpu_clk)\` makes them stop exactly when the domain is off or switch to X when power is corrupt. Use the always-on clock \`aon_clk\`, which continues running as long as \`PD_TOP\` has power.

There are two consequences. First, power-control events are observed with the resolution of \`aon_clk\`; a pulse on \`iso_en\` shorter than one \`aon_clk\` period can be missed or aliased, so the controller's power signals are assumed to be synchronous to \`aon_clk\` (or synchronized before they reach the always-on logic). Second, if the design deliberately allows asynchronous power events between clock edges, a clocked SVA property is not the complete check; you also need event-based monitors or gate-level timing checks. State the assumption explicitly in the checker header.

The reset that disables the checker is the always-on reset \`aon_rst_n\`, not the GPU reset \`gpu_rst_n\`. \`gpu_rst_n\` is one of the signals being checked; using it in \`disable iff\` would turn the checker off during the exact reset-sequencing window you want to verify.

### A bound checker for isolation and sequencing

The following module collects the core safety properties for \`gpu_subsys\`. It uses \`default clocking\` and \`default disable iff\`, both of which apply to every concurrent assertion in the module.

~~~systemverilog
module gpu_power_checker (
  input logic        aon_clk,
  input logic        aon_rst_n,
  input logic        sw_en,
  input logic        supply_good,
  input logic        iso_en,
  input logic        ret_save,
  input logic        ret_restore,
  input logic        gpu_rst_n,
  input logic        gpu_valid,
  input logic        gpu_irq,
  input logic [31:0] gpu_rdata
);
  localparam int SETTLE_CYCLES = 4;

  default clocking cb @(posedge aon_clk); endclocking
  default disable iff (!aon_rst_n);

  // Control signals must be known once always-on reset is released.
  a_ctrl_known: assert property (
    !$isunknown({sw_en, supply_good, iso_en, ret_save, ret_restore, gpu_rst_n})
  );

  // Isolation clamps every GPU output to 0 whenever it is active.
  a_iso_clamp_zero: assert property (
    iso_en |-> (!gpu_valid && !gpu_irq && gpu_rdata == 32'h0)
  );

  // Isolation must already be active when the switch is commanded off,
  // and must stay active as long as the switch is off or the rail is not good.
  a_iso_on_switch_off: assert property ($fell(sw_en) |-> iso_en);
  a_iso_while_sw_off:  assert property (!sw_en |-> iso_en);
  a_iso_while_bad:     assert property (!supply_good |-> iso_en);

  // Isolation is released only after the supply is good, and never while
  // a restore pulse is in progress.
  a_iso_release_when_good: assert property ($fell(iso_en) |-> supply_good && !ret_restore);

  // Reset is held while isolated and released only with supply good and
  // isolation already removed.
  a_reset_while_iso:        assert property (iso_en |-> !gpu_rst_n);
  a_reset_release_after:    assert property ($rose(gpu_rst_n) |-> supply_good && !iso_en);
  a_reset_hold_after_good:  assert property ($rose(supply_good) |-> !gpu_rst_n[*SETTLE_CYCLES]);

  // Live outputs must not be unknown while the domain is powered, out of
  // isolation and out of reset.
  a_outputs_known_when_on: assert property (
    (supply_good && !iso_en && gpu_rst_n) |->
      !$isunknown({gpu_valid, gpu_irq, gpu_rdata})
  );
endmodule

bind gpu_subsys gpu_power_checker u_gpu_power_chk (
  .aon_clk     (aon_clk),
  .aon_rst_n   (aon_rst_n),
  .sw_en       (gpu_sw_en),
  .supply_good (gpu_supply_good),
  .iso_en      (gpu_iso_en),
  .ret_save    (gpu_ret_save),
  .ret_restore (gpu_ret_restore),
  .gpu_rst_n   (gpu_rst_n),
  .gpu_valid   (gpu_valid),
  .gpu_irq     (gpu_irq),
  .gpu_rdata   (gpu_rdata)
);
~~~

The \`bind\` statement attaches the checker to the \`gpu_subsys\` module without editing the RTL. The port list may reference signals in the target module's scope, including internal control pins such as \`gpu_sw_en\`. This is the standard way to add power checkers to IP that you are not allowed to modify.

Each property has a reason and a failure mode worth understanding.

**\`a_iso_clamp_zero\`.** While \`iso_en\` is high, every GPU output must equal the UPF clamp value, which is 0 here. This is the only property in the group that directly checks the isolation cell behavior. It assumes the clamp is combinational or takes effect within the same always-on clock cycle. If isolation is implemented with a clocked or delayed cell, or if you run gate-level simulation with cell delays, the clamp appears one or more cycles after \`iso_en\`; the property must then use the library's documented latency or a "clamp active" indicator. The check fires in the same cycle \`iso_en\` is sampled high, so if isolation enables at the same clock edge the destination is about to sample, and the cell is delayed, the destination could see an unclamped value for one cycle even though \`a_iso_clamp_zero\` passes later. For boundary safety against a receiving flop, either add a registered isolation contract (\`iso_en\` asserted at least one cycle before traffic matters) or a cycle-accurate clamp check.

**\`a_iso_on_switch_off\`, \`a_iso_while_sw_off\`, \`a_iso_while_bad\`.** These enforce the ordering rule that isolation is already asserted before power is removed and remains asserted while the rail is not good. The sampled-value semantics matter: when \`$fell(sw_en)\` is true at a clock edge, \`sw_en\` is sampled 0 and the previous sample was 1. The property requires \`iso_en\` to be sampled 1 at that same edge, which means isolation was asserted before or at the edge at which the switch command changes. In a synchronous controller, the standard implementation asserts \`iso_en\` in one cycle, waits, and only later drops \`sw_en\`. If both signals change on the same clock edge and the power switch responds fast, the rail could begin collapsing before the isolation cell is enabled. For that reason many teams require at least one full cycle between \`iso_en\` rising and \`sw_en\` falling, which is a separate property: \`$rose(iso_en) |-> iso_en[*GUARD_CYCLES]\` before switch-off, or more simply a controller FSM check.

**\`a_iso_release_when_good\`.** Releasing isolation while the power rail is still low exposes corrupt values or floating signals to the always-on logic. The property checks the sampled value at the clock edge where \`iso_en\` falls. It does not prove the restore sequence completed; that requires tracking \`ret_restore\`, which the retention checker and the controller state invariants handle.

**\`a_reset_while_iso\`, \`a_reset_release_after\`, \`a_reset_hold_after_good\`.** These enforce a safe power-up. \`a_reset_hold_after_good\` uses \`[*SETTLE_CYCLES]\` to require \`!gpu_rst_n\` for \`SETTLE_CYCLES\` consecutive samples starting at the cycle \`supply_good\` is first sampled high. If your specification says "reset stays asserted for at least \`SETTLE_CYCLES\` cycles after \`supply_good\` rises", check the fencepost: with \`SETTLE_CYCLES = 4\`, the samples at the rising edge and the next three edges must have reset low; reset may rise on the fifth sample. If your circuit actually waits four full cycles after the rising edge, the reset deasserts on the fifth or later sample and the property still passes. \`$rose(supply_good)\` together with \`$past\` is another way to express delay, but repetition is clearer here.

**\`a_outputs_known_when_on\`.** This is a contract-specific X check. It says that once the domain is powered, unisolated and out of reset, its outputs are two-state. It is valuable for catching a domain that was powered up without a proper reset, or an uninitialized pipeline that leaks X into the always-on domain. It is wrong if the GPU legitimately drives X before its first transaction or if the output is intentionally uninitialized until written; in that case qualify the antecedent with a "first transaction completed" condition. Also remember that \`$isunknown\` treats Z as unknown, so tri-state buses need separate handling.

> **Quick check:** A colleague writes \`@(posedge gpu_clk) disable iff (!aon_rst_n || !gpu_rst_n) iso_en |-> gpu_rdata == 0;\`. List two independent problems with this assertion. **Answer:** First, it samples on \`gpu_clk\`, which is gated and powered by the very domain that is being switched off, so the assertion stops or corrupts when it is needed. Second, disabling the assertion when \`!gpu_rst_n\` removes the check during power-down and reset windows, which is when isolation behavior matters most. It should sample on \`aon_clk\` with \`disable iff (!aon_rst_n)\`.

> **Quick check:** Why should \`a_iso_clamp_zero\` not simply check \`iso_en |=> gpu_rdata == 0\` (non-overlapped implication)? **Answer:** \`|=>\` checks the next clock sample, so the clamp would be allowed to remain wrong for a full cycle after isolation is asserted. In an RTL zero-delay isolation model the clamp is effective in the same sampled cycle, and the overlapped form \`|->\` catches a failure immediately. In gate-level timing simulation, where the cell has a propagation delay, a fixed one-cycle shift may be either too strict or too loose depending on the clock period and cell delay, so use a delay-aware or completion-indicator-based check instead.

### Retention checking is easier procedurally

SVA is excellent for ordering between two events in adjacent cycles. Retention spans an arbitrarily long power-down interval: the value must be captured at \`ret_save\`, survive while the domain is off, and be compared after \`ret_restore\`. You can write this with sequence local variables, but a small procedural checker is clearer, easier to debug and directly reusable in simulation and formal.

~~~systemverilog
module gpu_retention_checker (
  input  logic        aon_clk,
  input  logic        aon_rst_n,
  input  logic        sw_en,
  input  logic        supply_good,
  input  logic        ret_save,
  input  logic        ret_restore,
  input  logic [31:0] gpu_cfg_q,
  output logic        ret_restored_ok
);
  logic [31:0] saved_cfg;
  logic        saved_valid;
  logic        check_due;

  always_ff @(posedge aon_clk or negedge aon_rst_n) begin
    if (!aon_rst_n) begin
      saved_cfg  <= 32'h0;
      saved_valid <= 1'b0;
      check_due  <= 1'b0;
      ret_restored_ok <= 1'b0;
    end else begin
      check_due <= ret_restore;           // compare in the cycle after the pulse
      if (ret_save) begin
        if (!sw_en || !supply_good)
          $error("ret_save asserted while GPU supply is not good");
        saved_cfg       <= gpu_cfg_q;
        saved_valid     <= 1'b1;
        ret_restored_ok <= 1'b0;
      end
      if (ret_restore) begin
        if (!sw_en || !supply_good)
          $error("ret_restore asserted while GPU supply is not good");
      end
      if (check_due) begin
        if (!saved_valid)
          $error("ret_restore without a prior ret_save");
        else if (gpu_cfg_q !== saved_cfg)
          $error("retention mismatch: saved %08h, restored %08h",
                 saved_cfg, gpu_cfg_q);
        else
          ret_restored_ok <= 1'b1;
        saved_valid <= 1'b0;
      end
    end
  end
endmodule
~~~

Three details make this checker reliable.

1. **Capture happens on \`ret_save\`, before power drops.** \`gpu_cfg_q\` is sampled at the clock edge where \`ret_save\` is high. In the contract, save is pulsed while the supply is good, so the main register value is valid. If the retention cell requires the save signal to be held for multiple cycles while the clock is stopped, the checker's capture point must match the retention cell's documented capture edge; for such a cell, connect the checker to the cell's completion output or drive the checker clock from the same clock that samples save.
2. **Comparison happens one cycle after \`ret_restore\`.** The checker registers \`check_due <= ret_restore\`, so it compares in the following cycle, after the DUT has updated \`gpu_cfg_q\`. If the retention model is multi-cycle or has gate-level delay, replace the single-cycle \`check_due\` shift with the model's documented completion latency or a completion signal. Comparing in the same cycle as \`ret_restore\` would read the old value and pass falsely.
3. **Save/restore protocol errors are caught explicitly.** Saving while the rail is bad, restoring while the rail is bad, and restoring without a matching save are all reported with clear messages. \`ret_restored_ok\` gives the rest of the environment a signal to qualify checks such as "the first transaction after wake observes the retained configuration".

A subtle point: this checker proves the **modelled** retention behavior. If a register was left off the UPF retention list, the power-aware model corrupts it during the off period and the comparison fails. If the UPF retention list is wrong in a way the model also gets wrong (for example, a functional bug in a custom retention cell), the checker only sees what the model does. That is why static checks on retention lists and cell library models matter alongside the assertion.

### Other assertion patterns worth having

| Property to check | Example shape | Notes |
|---|---|---|
| Isolation enable stays high through the whole off interval | \`!sw_en |-> iso_en\` | Sampled on always-on clock; covers the steady-state off window |
| One-cycle control pulses are actually pulses | \`ret_save |=> !ret_save\` and \`ret_restore |=> !ret_restore\` | Prevents double-save or double-restore bugs in the controller |
| Save and restore are mutually exclusive | \`!(ret_save && ret_restore)\` | A controller that asserts both corrupts its own retention protocol |
| No save or restore while isolation is being released | \`$fell(iso_en) |-> !ret_save && !ret_restore\` | Prevents ordering races between retention and isolation |
| Switch control and domain reset are mutually exclusive in the unsafe direction | \`!sw_en |-> !gpu_rst_n\` | Reset held while rail is removed |
| Requests are not accepted while the domain is off | \`!supply_good |-> !gpu_req_ready\` | Bus interface contract; check against the actual ready signal |
| No illegal direct access to an off domain completes without error | \`!supply_good && req_valid |-> ##[1:MAX_LAT] (resp_valid && resp_error)\` | Response contract depends on the bus protocol; use the protocol's legal error response |
| Reset is not released while a retention restore is pending | \`ret_restore |-> !gpu_rst_n\` | Matches the example contract where restore precedes reset release |

Two anti-patterns are common in this table. First, **do not write liveness with a bounded window unless the specification actually bounds it**. \`req_valid |-> ##[1:MAX_LAT] resp\` is a safety property only if the spec promises \`MAX_LAT\`; if the response may take indefinitely long (a slow peripheral), a bounded property will fail on legal behavior. Express progress as a liveness property in formal, or constrain the environment to bound response time. Second, **do not use \`$past\` on the first cycles after reset**. \`$past(sig)\` in the first cycle after reset returns the default value of the signal's type (or X for 4-state), which can produce false failures or false passes. Guard with a "checker warmed up" condition (\`##1\` after reset release, or an auxiliary valid flag).

### Multi-clock and asynchronous realities

Power controllers usually straddle clock domains: the PMU runs on \`aon_clk\`, the GPU runs on \`gpu_clk\`, and a bus interface may run on a third clock. A few rules keep assertions meaningful:

- **Check the controller on its own clock.** Sequencing of \`sw_en\`, \`iso_en\`, \`ret_save\`, \`ret_restore\` and \`gpu_rst_n\` is synchronous to \`aon_clk\`; check it there.
- **Check boundary signals on the receiving side.** A response or interrupt crossing from the GPU into the always-on domain is consumed on the always-on clock or through a synchronizer; check that the clamped value is what the receiver samples, and use the receiver's clock.
- **Do not sample a gated clock with an SVA whose clock is the gated clock itself.** If you must verify clock-gating behavior, check the gating enable and gated clock against the ungated source clock with explicit timing rules, or rely on the library ICG model and gate-level checks for the glitch-free latching behavior.
- **Sampling hides sub-cycle glitches.** A one-delta glitch on \`iso_en\` or \`gpu_rst_n\` between two \`aon_clk\` edges is invisible to clocked SVA. If the controller logic is purely synchronous, glitches on flop outputs are not expected, so this is acceptable. If combinational logic can drive these signals, add event-based checks or register the controls before they leave the always-on domain.

> **Quick check:** The checker samples \`sw_en\` and \`iso_en\` on \`aon_clk\`. In simulation, the power switch model updates \`supply_good\` asynchronously in the middle of a clock period. The assertion \`!supply_good |-> iso_en\` passes. Does that prove isolation was active at the instant \`supply_good\` fell? **Answer:** No. Clocked SVA observes \`supply_good\` only at \`posedge aon_clk\`. If \`supply_good\` fell and recovered or was already low between two edges, the assertion sees only the sampled values. For asynchronous supply events, use a synchronized status signal and an event-based monitor or gate-level timing checks if the exact instant matters.

## Power-aware simulation in practice

### The flow

A power-aware simulation run differs from an ordinary RTL run in four places.

1. **Power intent is loaded with the design.** The UPF file (and any simulation-only UPF overlay that defines top-level supply ports or removes analog-only content) is read at elaboration alongside the RTL. Getting the load order right matters: supply ports and nets must exist before the power domains that reference them, and the top-level design must be set before relative instance paths in UPF scopes are resolved.
2. **The simulator builds a power-aware model.** For RTL simulation it uses generic behavioural models derived from the UPF strategies or library-provided power-aware models; for gate-level simulation it binds the technology library's isolation, retention, level-shifter and power-switch cells with their power pins and timing models. If the UPF names a library cell that is not available, or the model does not have power pins for that cell, the simulation may fall back to functional-only behavior without telling you loudly enough.
3. **The testbench drives power transitions through the design's power controller, or through the simulator's UPF supply commands.** In a system-level testbench the PMU registers are programmed and the controller's \`sw_en\`, \`iso_en\`, \`ret_*\` and reset outputs change in response. In block-level or early bring-up tests that have no PMU yet, the simulator's UPF supply control commands (for example \`supply_on\` and \`supply_off\` where the tool supports the IEEE 1801 simulation commands) can switch a named supply port directly. Do not mix both styles on the same rail in one test without a clear ownership rule.
4. **Checks run throughout.** Bound SVA checkers, procedural retention checkers, scoreboards that know which state is retained, and covergroups are active for every transition, not only for the final functional result.

Always inspect the elaboration log for UPF warnings. A surprisingly large fraction of "power-aware simulation passed but silicon failed" stories end with a warning saying that a domain had no isolation strategy, a scope did not match any instance, or a retention element was not found. Warnings are verification findings.

### What corruption means for the scoreboard

In a power-aware simulation, an unretained register in an off domain loses its value. The simulator represents this as X (or another corrupt value, depending on the model). For a scoreboard this has three consequences.

- **Predicted values must be invalidated on power-off.** If the scoreboard remembers expected data for a transaction that was in flight when the domain went off, it must know whether the transaction was completed, aborted with an error, or replayed after wake. A scoreboard that blindly expects a pre-off response after wake will produce noise; a scoreboard that ignores post-wake responses will miss real corruption.
- **Retained state must be tracked separately.** Configuration written before a retention cycle is expected after wake; pipeline data is not. The retention checker from the previous section handles the register-level proof; a register model or configuration predictor should mirror which registers are in the retained set.
- **X is not automatically a bug during transitions.** Outputs of a domain that is powering down can legitimately be X while isolation is being asserted, and internal state is X during off. The assertions must distinguish "X is expected here" from "X has escaped into always-on logic". Blanket \`$isunknown\` checks on all signals generate false failures; qualified checks on boundary signals at the right time generate useful ones.

For a robust environment, pair the assertion layer with a **black-box boundary monitor** in the always-on domain. It samples the signals actually seen by the always-on consumer (after clamp cells, as modelled in the netlist or RTL boundary) and checks that they are known whenever the consumer is active. This catches a missing clamp even if the internal RTL hierarchy is messy, and it matches what the silicon consumer would experience.

### The low-power test plan

Power bugs hide in transitions and in the interaction with functional traffic. A test plan that only powers a domain down while it is idle covers almost nothing. The matrix below is a practical starting point for an advanced block like \`gpu_subsys\`.

| Scenario | Stimulus | Checks that catch real bugs | Typical bug exposed |
|---|---|---|---|
| Idle power cycle | Quiesce GPU, request sleep, wait for off, wake, wait for on | Sequencing, clamp, reset, restore if retained; coverage of ON to OFF to ON | Isolation released too early; reset released before supply good |
| Power-down with traffic in flight | Start a burst, request sleep mid-burst | Controller waits for quiesce; remaining transaction either completes cleanly or gets a defined abort; no response lost | Outputs clamped while consumer still expects data; transaction dropped without error |
| Wake with pending request | Keep a request pending while the domain is off, then wake | Request is either held off or answered with the specified error until the domain is on-ready | Ready asserted while supply is bad or reset is low |
| Access to a powered-off peripheral | Issue a bus read/write to GPU while off | Specified bus error response or graceful wait; no hang, no X on bus | Slave returns X or never responds; clock/reset domain crossing broken |
| Retention save/restore | Write \`gpu_cfg_q\`, sleep, wake | Retention checker compares saved and restored value; non-retained registers start from reset values | Save happens after clock stops; register missing from retention list; restore before supply good |
| Wake from retention while clock is stopped | Stop \`gpu_clk\`, enter retention, wake | Restore completes before reset release and before clock is needed; no state lost | Save/restore control crossing into stopped clock domain; restore edge missed |
| Back-to-back cycling | Repeated off/on cycles with minimal dwell, random dwell times | Minimum off time, switch settle, reset hold, no stale state across cycles; no protocol deadlock | Handshake state not cleared between cycles; counter overflow or missed acknowledge |
| Reset during transition | Assert always-on reset or functional reset in the middle of power-down or power-up | Controller returns to a defined state; isolation and reset safe values; no half-enabled switch | FSM stuck in transient state; switch enabled but isolation released |
| Illegal sequence injection | Force or sequence a release of isolation while supply is bad, or switch off without save | Assertions fire; error is reported rather than silently ignored | Missing hardware interlock; controller bug |
| Multi-domain sharing | CPU, GPU and peripheral domains power-cycling around shared bus or clocks | Shared resource ownership rules; one domain off does not corrupt another on domain | Cross-domain signals unisolated; shared clock or reset gating conflict |
| Voltage-aware variant (where supported) | Cross-domain traffic with modelled supply voltages and level-shifter rules | Voltage-aware simulation checks; otherwise rely on UPF structural lint | Missing level shifter, wrong enable polarity, isolation clamp at wrong voltage |

Two policies make the matrix effective. First, **every test checks the assertions, not just its own functional goal**. A random traffic test that happens to power-cycle the GPU should fail if a sequencing assertion fires. Second, **coverage closes the matrix**. A transition that no test can produce because of a configuration setting must be documented as an exclusion, not silently ignored by the coverage report.

### Driving the sequences

A small testbench driver for the controller interface keeps the scenarios readable. The important design decision is that the driver talks to the PMU request/acknowledge interface and observes the power pins; it never pokes \`gpu_sw_en\` or \`gpu_iso_en\` directly in normal tests. Directed illegal-sequence tests are the exception, and they clearly separate \`force\`-based fault injection from legal traffic.

~~~systemverilog
module tb_gpu_power_sequences;
  logic aon_clk = 1'b0;
  logic aon_rst_n = 1'b0;
  logic sleep_req = 1'b0;
  logic wake_req  = 1'b0;
  logic sleep_ack, wake_ack;
  logic gpu_sw_en, gpu_iso_en, gpu_ret_save, gpu_ret_restore;
  logic gpu_rst_n, gpu_supply_good;
  logic gpu_req_valid, gpu_req_ready;
  int   errors = 0;

  always #5 aon_clk = ~aon_clk;

  // In a UPF-aware run, gpu_supply_good is driven by the switch/supply
  // monitor model; in a wrapped RTL run, a behavioural supply model drives it.
  gpu_subsys dut (
    .aon_clk(aon_clk), .aon_rst_n(aon_rst_n),
    .sleep_req(sleep_req), .wake_req(wake_req),
    .sleep_ack(sleep_ack), .wake_ack(wake_ack),
    .gpu_sw_en(gpu_sw_en), .gpu_supply_good(gpu_supply_good),
    .gpu_iso_en(gpu_iso_en), .gpu_ret_save(gpu_ret_save),
    .gpu_ret_restore(gpu_ret_restore), .gpu_rst_n(gpu_rst_n),
    .gpu_req_valid(gpu_req_valid), .gpu_req_ready(gpu_req_ready)
  );

  task automatic wait_cycles(int n);
    repeat (n) @(posedge aon_clk);
  endtask

  task automatic request_sleep(output bit ok);
    ok = 0;
    @(posedge aon_clk);
    sleep_req <= 1'b1;
    fork
      begin : wait_ack
        wait (sleep_ack === 1'b1);
        ok = 1;
      end
      begin : timeout
        wait_cycles(200);
      end
    join_any
    disable fork;
    @(posedge aon_clk);
    sleep_req <= 1'b0;
    if (!ok) begin
      errors++;
      $error("sleep request timed out");
    end
  endtask

  task automatic request_wake(output bit ok);
    ok = 0;
    @(posedge aon_clk);
    wake_req <= 1'b1;
    fork
      begin : wait_ack
        wait (wake_ack === 1'b1);
        ok = 1;
      end
      begin : timeout
        wait_cycles(200);
      end
    join_any
    disable fork;
    @(posedge aon_clk);
    wake_req <= 1'b0;
    if (!ok) begin
      errors++;
      $error("wake request timed out");
    end
  endtask

  initial begin
    bit ok;
    // Always-on reset; the UPF-aware switch model starts with gpu_supply_good low.
    aon_rst_n = 1'b0;
    wait_cycles(5);
    aon_rst_n = 1'b1;
    wait_cycles(2);

    // Scenario 1: idle power cycle with retention.
    write_gpu_cfg(32'hDEAD_BEEF);
    request_sleep(ok);
    if (ok) begin
      // The power-down sequence must have ended with switch off, isolation on,
      // reset asserted, and the supply uncorrupted (low in the UPF model).
      wait_cycles(2);
      if (gpu_sw_en !== 1'b0 || gpu_iso_en !== 1'b1 || gpu_rst_n !== 1'b0) begin
        errors++;
        $error("unexpected pin state after sleep");
      end
    end
    request_wake(ok);
    if (ok) begin
      read_gpu_cfg_check(32'hDEAD_BEEF);
    end

    // Scenario 2: sleep request while a transaction is outstanding.
    start_long_gpu_burst();
    sleep_req <= 1'b1;
    wait_cycles(3);
    if (gpu_iso_en === 1'b1 && gpu_req_valid === 1'b1 && gpu_req_ready === 1'b1) begin
      errors++;
      $error("GPU isolated while still accepting requests");
    end
    wait (sleep_ack === 1'b1);
    @(posedge aon_clk);
    sleep_req <= 1'b0;

    // Remaining scenarios (access while off, back-to-back cycles, reset during
    // transition) follow the same request/observe pattern.
    if (errors == 0)
      $display("TB_GPU_POWER: PASS");
    else
      $display("TB_GPU_POWER: FAIL errors=%0d", errors);
    $finish;
  end
endmodule
~~~

The driver code is intentionally incomplete in its GPU functional helpers (\`write_gpu_cfg\`, \`read_gpu_cfg_check\`, \`start_long_gpu_burst\`) so the power protocol stays visible. Two details in the driver are worth copying. First, requests are driven with nonblocking assignments on the clock edge and held until the acknowledge is observed, which matches typical synchronous handshake rules and avoids races with the DUT. Second, the timeout wrapper converts a hung controller into a test failure with a clear message instead of letting the regression stall until the global watchdog kills it with no context.

For the illegal-access scenario, drive the bus request directly while the GPU is off and check the bus protocol's specified response. Do not assume every design returns an error: some interconnects terminate the transaction at the always-on fabric with a decode error, some return a bus error from the GPU wrapper, and some stall until wake. The correct check is the behavior in the specification, which is why a power-aware test plan must include the system-level bus contract and not only the UPF.

### Covering power states and transitions

Functional coverage for power verification should be sampled from the **design's actual state**, not from the testbench's intended mode. The covergroup below observes the controller's reported state and the real control pins.

~~~systemverilog
typedef enum logic [1:0] {
  PWR_OFF = 2'd0,   // domain off, no valid state
  PWR_RET = 2'd1,   // domain off, retained state valid
  PWR_ON  = 2'd2    // domain powered and usable
} pwr_state_e;

module gpu_power_coverage (
  input logic       aon_clk,
  input logic       aon_rst_n,
  input pwr_state_e gpu_pwr_state,
  input logic       wake_req,
  input logic       sleep_req,
  input logic       gpu_busy,
  input logic       gpu_req_valid,
  input logic       gpu_supply_good,
  input logic       gpu_ret_save,
  input logic       gpu_ret_restore,
  input logic       gpu_iso_en
);
  wire busy_during_sleep  = gpu_busy & sleep_req;
  wire access_while_off   = gpu_req_valid & ~gpu_supply_good;

  covergroup cg_gpu_power @(posedge aon_clk);
    option.per_instance = 1;

    cp_state: coverpoint gpu_pwr_state {
      bins off = {PWR_OFF};
      bins ret = {PWR_RET};
      bins on  = {PWR_ON};
      illegal_bins bad_state = {2'd3};
    }

    cp_trans: coverpoint gpu_pwr_state {
      bins off_to_ret = (PWR_OFF => PWR_RET);
      bins ret_to_off = (PWR_RET => PWR_OFF);
      bins ret_to_on  = (PWR_RET => PWR_ON);
      bins on_to_ret  = (PWR_ON  => PWR_RET);
      bins on_to_off  = (PWR_ON  => PWR_OFF);
      bins off_to_on  = (PWR_OFF => PWR_ON);
    }

    cp_wake: coverpoint wake_req {
      bins wake    = {1'b1};
      bins no_wake = {1'b0};
    }

    cp_busy_sleep: coverpoint busy_during_sleep {
      bins idle_request = {1'b0};
      bins busy_request = {1'b1};
    }

    cx_state_wake: cross cp_state, cp_wake;

    cp_illegal_access: coverpoint access_while_off {
      illegal_bins off_access = {1'b1};
    }
  endgroup

  cg_gpu_power cg_inst = new();

  // Assertion-level covers show that the antecedents of key properties
  // were actually exercised, and that a retention cycle occurred.
  c_save_then_off: cover property (
    @(posedge aon_clk) disable iff (!aon_rst_n)
      gpu_ret_save ##[1:10] !gpu_supply_good
  );
  c_off_then_restore: cover property (
    @(posedge aon_clk) disable iff (!aon_rst_n)
      !gpu_supply_good ##[1:50] gpu_ret_restore
  );
  c_iso_released: cover property (
    @(posedge aon_clk) disable iff (!aon_rst_n)
      $fell(gpu_iso_en)
  );
endmodule
~~~

A few corrections and caveats for this model.

- The transition list above contains all six ordered pairs of the three states, which is pedagogically complete but usually too optimistic. A real design may forbid some direct transitions (for example, \`PWR_OFF\` to \`PWR_ON\` only through reset and no retention path). Encode the power state table: bins for transitions that must occur, \`illegal_bins\` or no bins for transitions the specification forbids, and document each exclusion.
- The covergroup samples on \`aon_clk\`. \`gpu_pwr_state\` and the request signals are synchronous to \`aon_clk\`, so that is the correct sampling clock. If the state is encoded across a clock-domain boundary, synchronize it before sampling or your coverage will show phantom transitions caused by metastability or bit skew.
- \`illegal_bins\` inside a coverpoint causes a runtime error when hit. That is useful as a coverage-level assertion, but do not rely on it as your only checker: an assertion fires with a clear property name and can be disabled or graded per test, whereas an illegal bin hit is entangled with coverage collection. Keep both when the check is important.
- \`option.per_instance = 1\` keeps each covergroup instance's coverage separate, which is necessary when the same IP appears in several instances with different power configurations. When you merge regression data, understand whether the tool merges covergroup instances of the same type (\`type_option.merge_instances\`) or keeps them separate, and write your closure report accordingly. \`get_inst_coverage()\` reports the per-instance number and \`get_coverage()\` reports the type-level number.
- The \`cover property\` statements are sampled concurrently and cover a sequence rather than a single value. \`c_save_then_off\` shows that the save-then-power-down window is reachable, and \`c_off_then_restore\` shows that the restore path after a real off period was exercised. Note the bounded ranges \`##[1:10]\` and \`##[1:50]\`: in simulation, keep temporal ranges finite; if the latency is not bounded, use a procedural counter or a formal cover.

### Multi-mode coverage and closure

Power-aware regressions usually run the same tests across several power configurations: full-on, retention-enabled, retention-bypassed, and sometimes voltage-scaled configurations. Coverage merging raises three practical issues.

- **Unreachable bins per mode.** If one test configuration ties a domain permanently on, the off-state and transition bins are unreachable in that configuration. Excluding them globally would hide holes in the configurations that can switch; excluding them per configuration keeps the merged model meaningful. Record the reason for every exclusion next to the configuration name.
- **Mode-dependent cross holes.** A cross such as "state while wake request is high" may have bins that only make sense in retention mode. Use cross-level exclusions or split the cross by mode rather than deleting the whole cross. Otherwise a real hole in retention coverage disappears because one unrelated bin of the cross was excluded.
- **Coverage cannot replace the checks.** A covergroup reports that \`PWR_ON\` to \`PWR_RET\` happened; it does not say the clamps were correct or the retained value matched. Closure is a statement about stimulus diversity, while the assertions and checkers are the statement about correctness. A signoff report needs both: every required bin hit and every assertion exercised with zero failures, plus a non-vacuity check confirming that the assertions' antecedents actually occurred.

From the coverage report to closure, a practical loop is: sort uncovered bins by whether they are legal-but-unstimulated or unreachable; for legal holes write a directed or constrained-random scenario that reaches them (often a wake-during-traffic or back-to-back cycling variant); for unreachable bins tighten or relax the power state table only after a specification review, then re-run and re-merge. If a bin cannot be hit because the design forbids the transition, verify that an assertion or illegal bin flags any attempt, and confirm that the forbidden transition indeed cannot be reached in formal.

> **Quick check:** A covergroup samples \`gpu_pwr_state\` from the testbench's \`test_mode\` variable instead of the DUT state. The regression hits 100% power-state coverage on the first day. What is the flaw? **Answer:** Coverage measures what the testbench intended, not what the DUT actually did. If the controller ignored a sleep request or got stuck, \`test_mode\` still toggled and the bins were counted. Sample coverage from real control signals or the UPF model's supply state, and pair the covergroup with assertions that detect stuck or illegal behavior.

> **Quick check:** What is the difference between \`cover property\` and a coverpoint bin, and why include both? **Answer:** A covergroup coverpoint samples data values at each clock event and can build state, transition and cross bins; \`cover property\` tracks whether an SVA sequence ever completes, which is well suited to multi-cycle temporal windows. Coverpoints are better for cross coverage and exclusion management; \`cover property\` is better for proving that a temporal antecedent of an assertion is reachable. Both measure stimulus, not correctness.

## Formal verification of power sequencing

### What formal adds to power verification

Simulation exercises power transitions one trace at a time. A formal engine explores every legal input sequence within its proof depth or, for unbounded engines, every reachable state. For a power controller this is a strong fit: the controller is a small finite-state machine surrounded by handshakes, and the bugs that hurt most are ordering bugs that appear only for specific interleavings of sleep, wake, reset and supply-good events. Exhaustive exploration finds those interleavings that a directed test plan forgets.

Formal is not a replacement for power-aware simulation. It is built on an abstraction boundary: the DUT RTL is exact, while the power switch, isolation cell and retention cell are replaced by abstract contracts. Analog ramp behavior, inrush current, metastability and gate-level timing checks stay outside the model. The formal result is therefore a statement about the control protocol under stated assumptions, not about silicon electrical behaviour.

A productive formal setup for \`gpu_subsys\` checks four things:

1. **Safety invariants** of the power pins: isolation on whenever the switch is off or the rail is not good; reset held in the safe windows; save and restore only while the supply is good; isolation released only after supply good.
2. **State validity**: only the legal power states are reachable, handshake acknowledge signals are mutually exclusive, and an acknowledge only occurs in a state that permits it.
3. **Bounded response**: a sleep or wake request is acknowledged within the number of cycles promised by the specification.
4. **Liveness** (where the specification gives no bound): a persistent request is eventually served, under explicit fairness and persistence assumptions.

### A formal harness

The harness below wraps \`gpu_power_ctrl\` (the DUT) with an abstract power-switch model, states the environment assumptions explicitly, and states the properties. It is written to be portable across formal tools; reset initialization and exact command-line flags are tool-specific.

~~~systemverilog
module gpu_power_formal (
  input logic aon_clk,
  input logic aon_rst_n,
  input logic sleep_req,
  input logic wake_req
);
  localparam int SETTLE_CYCLES    = 4;
  localparam int MAX_SLEEP_CYCLES = 32;
  localparam int MAX_WAKE_CYCLES  = 40;

  localparam logic [1:0] PWR_OFF = 2'd0;
  localparam logic [1:0] PWR_RET = 2'd1;
  localparam logic [1:0] PWR_ON  = 2'd2;

  logic       sw_en, iso_en, ret_save, ret_restore, gpu_rst_n;
  logic       sleep_ack, wake_ack;
  logic       supply_good;
  logic [1:0] state;

  // ---- Abstract power-switch / supply model ----
  // The rail becomes good only after sw_en has been high for SETTLE_CYCLES,
  // and collapses as soon as sw_en is deasserted. The exact cycle count of
  // this model is part of the contract the controller is proven against.
  int unsigned settle_cnt;
  always_ff @(posedge aon_clk or negedge aon_rst_n) begin
    if (!aon_rst_n) begin
      settle_cnt  <= 0;
      supply_good <= 1'b0;
    end else if (!sw_en) begin
      settle_cnt  <= 0;
      supply_good <= 1'b0;
    end else if (settle_cnt < SETTLE_CYCLES) begin
      settle_cnt  <= settle_cnt + 1;
      supply_good <= 1'b0;
    end else begin
      supply_good <= 1'b1;
    end
  end

  // ---- Design under verification ----
  gpu_power_ctrl dut (
    .aon_clk    (aon_clk),
    .aon_rst_n  (aon_rst_n),
    .sleep_req  (sleep_req),
    .wake_req   (wake_req),
    .supply_good(supply_good),
    .sw_en      (sw_en),
    .iso_en     (iso_en),
    .ret_save   (ret_save),
    .ret_restore(ret_restore),
    .gpu_rst_n  (gpu_rst_n),
    .sleep_ack  (sleep_ack),
    .wake_ack   (wake_ack),
    .state      (state)
  );

  default clocking cb @(posedge aon_clk); endclocking
  default disable iff (!aon_rst_n);

  // ---- Environment assumptions ----
  // Requests are mutually exclusive and held until acknowledged.
  assume property (sleep_req |-> !wake_req);
  assume property (sleep_req && !sleep_ack |=> sleep_req);
  assume property (wake_req  && !wake_ack  |=> wake_req);

  // ---- Safety assertions: isolation ----
  a_iso_while_off:          assert property (!sw_en |-> iso_en);
  a_iso_on_switch_off:      assert property ($fell(sw_en) |-> iso_en);
  a_iso_release_when_good:  assert property ($fell(iso_en) |-> supply_good && !ret_restore);

  // ---- Safety assertions: reset ----
  a_reset_while_iso:        assert property (iso_en |-> !gpu_rst_n);
  a_reset_release_when_good: assert property ($rose(gpu_rst_n) |-> supply_good && !iso_en);
  a_reset_hold_after_good:  assert property ($rose(supply_good) |-> !gpu_rst_n[*SETTLE_CYCLES]);

  // ---- Safety assertions: retention controls ----
  a_save_only_when_good:    assert property (ret_save |-> sw_en && supply_good);
  a_restore_only_when_good: assert property (ret_restore |-> sw_en && supply_good);
  a_save_restore_mutex:     assert property (!(ret_save && ret_restore));

  logic save_seen;
  always_ff @(posedge aon_clk or negedge aon_rst_n) begin
    if (!aon_rst_n)
      save_seen <= 1'b0;
    else if (ret_save)
      save_seen <= 1'b1;
    else if (!supply_good)
      save_seen <= 1'b0;
  end

  a_save_before_switch_off: assert property ($fell(sw_en) |-> save_seen);

  // ---- State and handshake invariants ----
  a_state_legal:   assert property (state inside {PWR_OFF, PWR_RET, PWR_ON});
  a_acks_mutex:    assert property (!(sleep_ack && wake_ack));
  a_sleep_ack_safe: assert property (sleep_ack |-> iso_en && !gpu_rst_n && state != PWR_ON);
  a_wake_ack_safe:  assert property (wake_ack |-> !iso_en && gpu_rst_n && state == PWR_ON);

  // ---- Bounded response ----
  a_sleep_bounded: assert property (sleep_req |-> ##[1:MAX_SLEEP_CYCLES] sleep_ack);
  a_wake_bounded:  assert property (wake_req  |-> ##[1:MAX_WAKE_CYCLES] wake_ack);

  // ---- Unbounded liveness (needs fairness / pending request) ----
  a_wake_live: assert property (wake_req |-> s_eventually (wake_ack && state == PWR_ON));

  // ---- Covers: prove the properties are not vacuous ----
  c_state_off:   cover property (state == PWR_OFF);
  c_state_ret:   cover property (state == PWR_RET);
  c_state_on:    cover property (state == PWR_ON);
  c_sleep_ack:   cover property (sleep_ack);
  c_wake_ack:    cover property (wake_ack);
  c_save_to_off: cover property (ret_save ##[1:MAX_SLEEP_CYCLES] !sw_en);
  c_ret_cycle:   cover property (state == PWR_ON ##[1:100] state == PWR_RET ##[1:100] state == PWR_ON);
endmodule
~~~

### Reading the harness critically

**The abstract supply model is part of the proof.** The property \`a_iso_release_when_good\` is only as meaningful as the \`supply_good\` signal the controller sees. The harness models \`supply_good\` rising after \`SETTLE_CYCLES\` and falling immediately when \`sw_en\` drops. Real hardware has ramp and monitor delays. If the controller must tolerate a supply status that rises late or falls late by an arbitrary amount, make the abstraction weaker: constrain \`supply_good\` to rise only after \`sw_en\` has been high for at least \`SETTLE_CYCLES\`, but allow it to rise at any later time, and require the controller not to release isolation until it actually sees \`supply_good\`. A weaker, more general environment proves more; a narrower environment proves less and must be justified by the power spec.

**The assumptions are the environment contract.** \`sleep_req |-> !wake_req\` forbids the environment from requesting sleep and wake simultaneously. Is that a real system guarantee (the PMU serializes requests), or a convenient simplification that hides a controller bug? If the real PMU can assert both, remove the assumption and assert that the controller handles it. The persistence assumptions (\`sleep_req && !sleep_ack |=> sleep_req\`) model a requestor that holds its request until acknowledged, which is standard for valid/ready-like handshakes. Every assumption must be traced to a specification sentence or to a proven property of the surrounding block.

**Safety versus bounded response versus liveness.** \`a_iso_release_when_good\` is a safety property: it is violated in a finite trace. \`a_sleep_bounded\` is also safety, because it bounds a response with a fixed cycle window; formal can prove it for all time with an unbounded engine, or falsify it with a finite trace. \`a_wake_live\` uses \`s_eventually\`, which is a liveness property: no finite trace can falsify it, and the tool must reason about infinite behaviours and fairness. Many teams start with bounded response because it is simpler to prove, easy to understand and gives a concrete latency guarantee to the specification. Add liveness where the specification says "eventually" without a bound, and expect to invest in fairness assumptions and engine tuning.

**Vacuous proofs are the main formal hazard.** If an assumption is too strong, the antecedent of a property may never become true, and the property is "proven" without saying anything. The covers at the bottom are the antidote. If \`c_state_ret\` is unreachable, for example, then the retention path proofs are vacuous; if \`c_save_to_off\` is unreachable, the save-before-off assertion never had a non-vacuous check. Formal reports typically mark assertions as proven, bounded-proven, inconclusive or falsified, and report covers as covered or unreachable; read both tables together.

**What the \`save_seen\` helper adds.** Sequential properties often need auxiliary state. \`save_seen\` tracks whether a save has occurred since the supply was last known good. \`a_save_before_switch_off\` then checks that dropping \`sw_en\` is only legal after such a save. Note that \`save_seen\` clears when \`supply_good\` is low, so it must be set while the rail is still good for the property to pass. This is a design contract: if a design allows power-down without retention for a domain that does not need it, you would gate this assertion with the "retention required" state rather than asserting it unconditionally.

> **Quick check:** A formal run reports \`a_iso_release_when_good\` as proven, but \`c_state_ret\` is unreachable. What does this tell you? **Answer:** The general isolation release proof holds, but the retention path was never exercised by the formal model. Any property that only matters when the controller enters the retention state is vacuous. Fix the environment assumptions or the harness setup so the state is reachable, then re-run before claiming the retention path is covered.

> **Quick check:** Why can \`a_wake_live\` fail even though every finite power-up sequence works? **Answer:** \`s_eventually\` forbids infinite paths where the request stays pending forever. A controller that can get stuck in a loop that never acknowledges wake (for example, an FSM that retries forever under a certain input sequence) may satisfy every bounded look-ahead yet fail liveness. That is exactly the class of deadlock bug liveness checking is designed to find.

### A typical counterexample and its fix

Suppose the first formal run falsifies \`a_iso_release_when_good\` after eight cycles. The trace shows the controller receiving \`wake_req\` while the domain is in \`PWR_RET\`, asserting \`sw_en\`, and then dropping \`iso_en\` in the next cycle while \`supply_good\` is still low. The bug is a controller that waited for \`supply_good\` during initial cold power-up but took a shortcut on the retention wake path, assuming the rail was still up.

The fix is in the controller, not in the property: both wake paths wait for the synchronized \`supply_good\` and a settle count before the state machine advances to release isolation, then pulses \`ret_restore\`, then releases reset. After the fix, \`a_iso_release_when_good\` and \`a_reset_hold_after_good\` prove, and the cover \`c_save_to_off\` remains covered so the proof is non-vacuous.

This example shows the usual shape of a power-controller formal bug: a condition that holds on one path is forgotten on a rarer path (retention wake, error recovery, reset during transition). Directed simulation often misses the rare path; exhaustive formal does not.

### Retention equivalence and beyond

Can formal prove that the retained register keeps its value across the off period? For a control-plane proof, no: \`gpu_cfg_q\` is a data register, and the formal harness above abstracts it away. Proving data retention is a separate exercise:

- Model the retention register pair explicitly (main register, shadow register, save and restore controls) and the supply collapse as an event that corrupts non-retention state.
- Assert that, if \`ret_save\` occurred while the supply was good and no reset or overwrite intervened, then after \`ret_restore\` and supply good the main register equals the saved value.
- Abstract the datapath around it and keep the proof k-inductive with a helper invariant relating the shadow register to the saved value.
- For combinational datapaths, sequential equivalence checking between a power-down/up transform and a reference no-power model is another route, but it needs a power-aware model of the transformation and is outside basic SVA formal.

Structural and UPF-level checks still belong to a low-power lint tool: retention supply connections, every retained register present in the retention strategy, isolation cells on every boundary output, level-shifter rules across voltage domains, and legal power-state-table combinations. Formal signing off the controller's sequencing does not sign off those structural requirements.

> **Quick check:** A team proves all controller assertions with an abstract supply model in which \`supply_good\` always rises exactly \`SETTLE_CYCLES\` after \`sw_en\`. What additional proof obligation remains for the release of isolation? **Answer:** They must show the controller waits for the actual \`supply_good\` status rather than counting cycles locally, or prove that every real supply satisfies the fixed latency. If real \`supply_good\` can rise later than \`SETTLE_CYCLES\`, widen the abstraction so \`supply_good\` may rise at any later cycle and re-prove the properties.

## Debugging power-aware failures

Power-aware failures are noisy. A single missing clamp fills a waveform with X, and every downstream checker starts complaining, often burying the first cause under secondary violations. A disciplined triage order finds the root cause quickly.

### A repeatable triage flow

1. **Confirm the power-aware model is actually active and the domain really went off.** Check the elaboration log for UPF warnings and errors. Confirm the supply net for \`PD_GPU\` actually collapsed and \`gpu_supply_good\` went low. If the domain never turns off, no isolation or retention claim is being tested. A quick probe of the domain's internal state while it is supposed to be off should show corrupt/X values in the power-aware model; if it shows valid old values, the UPF is not doing what you think.
2. **Find the first X or assertion failure in time.** Do not start from the downstream bus checker that fails a hundred cycles later. Find the earliest X on a boundary signal or the earliest assertion failure. That is usually the cause; the rest is propagation.
3. **Check the isolation control and clamp at that instant.** Was \`iso_en\` high before the domain went off? What value did the outputs have? Was the clamp 0 as configured in UPF, or did UPF say 1 or latch while the assertion expected 0? Check the polarity of the isolation sense (\`isolation_sense high\` versus \`low\`): an inverted isolation enable makes the clamp release exactly when it should engage. Check \`-applies_to outputs\` versus inputs and whether the boundary signal is actually covered by the isolation strategy's domain or fanout scope.
4. **Check for X escaping during transition windows, not just steady-state off.** If X appears on \`gpu_rdata\` for one cycle around \`ret_save\` or \`sw_en\`, the question is whether the consumer sampled it in that window. Isolation should be asserted before the supply collapses and held until after the domain is restored. Compare the sampled waveform against the properties \`a_iso_on_switch_off\`, \`a_iso_while_bad\` and \`a_iso_release_when_good\`; if those assertions do not exist, write them before debugging further.
5. **For retention failures, verify save and restore timing and register membership.** Did \`ret_save\` occur while the supply was good and the clock was running as required by the retention cell? Was the failing register on the retention list in UPF? Was reset asserted during restore or after power-up in a way that clears the retained register? Does the comparison happen before the restore completes? Remember that the checker must compare after the retention model has updated the register, not at the same edge the restore pulse is sampled.
6. **For reset-related failures, check power-on reset behavior.** Non-retained flops lose state during off; if \`gpu_rst_n\` releases before the supply is good, before restore completes, or without being asserted at all after power-up, the domain starts from corrupt X. Distinguish warm reset (functional reset while power stays on) from cold reset after power-off; retention flops usually keep state across power-off but a functional reset may clear them depending on whether reset is part of the retained logic.
7. **For control failures, check the always-on assumption on controls.** \`sw_en\`, \`iso_en\`, \`ret_save\`, \`ret_restore\` and \`gpu_rst_n\` must be driven from logic that remains powered during the off period. If the isolation enable is generated inside the very domain it isolates, it can float or deassert when that domain loses power. In simulation this may look like a clamp released during off or an isolation enable that goes X. The assertion \`a_ctrl_known\` catches it; the fix is in the architecture (always-on controller or retention of the control).
8. **For tool and model mismatches, prove the semantics are the same.** RTL simulation with auto-generated isolation models, gate-level simulation with library power-aware cells and formal with an abstract power model can disagree on propagation delay, what "off" means, or when a supply state updates. When an assertion fails in one flow and passes in another, check the clock on which the assertion samples, the isolation model latency, and whether the tool applies UPF before or after elaboration.

### Symptom table

| Symptom | Likely causes | First checks |
|---|---|---|
| X on flop outputs in an always-on consumer after power-down | Missing isolation strategy on that boundary output; wrong clamp; clamp released too early; isolation enable inverted | First X time; \`iso_en\` at that time; UPF \`-applies_to\`/clamp/sense; boundary monitor after clamp |
| X appears only in gate-level simulation | Isolation cell power pins or library model missing; cell not connected to isolation control; timing delay exposes sampling window | UPF-to-netlist mapping; library power-aware model binding; gate-level waveform around \`iso_en\` edge |
| Validation passes in RTL sim but fails in power-aware sim | Testbench mask or model never corrupted domain; stale values hid missing isolation/retention | Confirm domain corrupts when off; compare UPF loaded vs not loaded; probe internal state during off |
| Retention checker reports mismatch | Register missing from retention list; save after power removed; restore before supply good; reset clears retained flop; comparator samples too early | \`ret_save\`/\`ret_restore\` timing; retention list; reset on retained register; checker latency |
| Controller hangs on sleep or wake | Handshake request held until ack but controller aborts or loses request; supply_good never returns; FSM stuck in transient state | Counterexample trace from formal; request/ack handshake; abstract switch model vs real model; reset recovery |
| Assertions all pass but coverage cannot hit retention bins | Environment never enables retention mode; test only idle cycles; covergroup samples testbench mode variable | Covergroup sampling source; power spec transitions; stimulus for wake during traffic; check \`c_state_ret\` |
| Formal proof collapses to vacuity | Over-strong assumptions; reset never released; initial state unreachable; cover statements unreachable | Unreachability report; remove assumptions one at a time; assert environment assumptions as checks in simulation |
| Assertion fails in gate-level sim only at a clock edge | Sampling race between always-on clock and cell propagation delay; zero-delay assertion assumption vs real delay | Sample time of first failure; cell delay vs \`aon_clk\`; use completion signals or gate-level SVA with proper clocking |

### Debugging formal results

A falsification is a gift: the tool provides a trace. Read it in three stages. First, check whether the trace is legal under the intended environment. If the trace shows the environment doing something the real system cannot do (for example, asserting sleep and wake simultaneously), the fix is to strengthen a documented assumption, not to weaken the property. Second, locate the exact cycle where the property fails and trace the controller state transitions backwards to the root cause. Third, ask why simulation did not catch it: usually the sequence required a rare interleaving, a reset in the middle of a transition, or an unconstrained input combination that the testbench never generated. Add a directed or constrained-random test for that trace so the bug is also covered in simulation.

When a proof is inconclusive rather than falsified, do not report it as passing. Check whether the property is actually bounded: increase or reduce the bound, simplify the harness, or split the property. If an unbounded proof fails to converge, look for an auxiliary invariant that relates the FSM state to the outputs and helper signals; many power-controller proofs become inductive once such invariants are added. If liveness is inconclusive, check fairness assumptions and whether the tool needs an explicit liveness-to-safety transformation. Report the exact status in the verification plan: "proven", "bounded to N cycles", "inconclusive" and "falsified" are different results.

## Design vs verification responsibilities

Low-power correctness is a shared contract across several roles. The table below clarifies who owns which piece, which is useful both when planning work and when a bug slips through.

| Role | Owns | Does not own |
|---|---|---|
| RTL designer | Power controller FSM, handshake and reset sequencing, synchronizers for \`supply_good\` and wake events, generation of \`sw_en\`/\`iso_en\`/\`ret_save\`/\`ret_restore\` from always-on logic, glitch-free clock-gate enable generation | UPF strategy definitions and cell insertion; signoff of the power architecture |
| Power architect | Power domains, supply network, switches, power state table, isolation/retention/level-shifter intent in UPF, retention register list, voltage domains | RTL implementation of the sequencing; testbench stimulus and coverage strategy |
| Verification engineer | Power-aware test plan derived from the power state table, assertion and checker suite, formal harness and proofs, coverage model and closure, low-power regression results, bug triage | Choosing the power intent or changing the RTL; signing off UPF structural correctness alone |
| Implementation / signoff | Isolation, retention, level-shifter and switch cell insertion, UPF consistency and equivalence between golden and implemented UPF, gate-level power-aware simulation with timing, low-power structural checks | Functional verification of the controller against the power contract |

In practice the verification engineer must understand UPF well enough to challenge it. If the UPF says isolation is applied only to outputs and the system has an off-domain driver entering another domain, the assertion suite will never catch the missing clamp because the intent itself is incomplete. The dynamic assertions, formal proofs, static UPF checks and coverage together are the evidence; no single role or tool owns all of it.

## Common beginner mistakes

1. **Running a "low-power test" without a power-aware model.** Without UPF loaded or without corruption and clamp modeling, an off domain keeps stale valid values and missing isolation or retention bugs are invisible. **Fix:** prove the domain actually corrupts when off; inspect the elaboration log for UPF warnings; run the same tests in a power-aware mode as part of regression.
2. **Sampling assertions on the switchable domain's clock.** \`@(posedge gpu_clk)\` stops when the gated clock stops or turns to X when the domain powers off, so assertions go quiet exactly when they are needed. **Fix:** sample power-control and boundary assertions on an always-on clock such as \`aon_clk\`.
3. **Using the domain reset or the condition under test inside \`disable iff\`.** Writing \`disable iff (!aon_rst_n || !supply_good || !gpu_rst_n)\` masks the assertion during power-down and reset windows. **Fix:** disable only on the always-on reset, and encode reset/power state as property antecedents instead.
4. **Checking a testbench mirror instead of the design.** A testbench variable that records the intended mode passes even when the controller ignores the request. **Fix:** sample the actual control pins or the UPF model's supply state; never base coverage or assertions on the sequencer's intent.
5. **Ignoring clamp polarity and scope.** UPF says clamp 0, the assertion checks 0, but the isolation sense is inverted or isolation applies only to one direction or to the wrong instance scope. **Fix:** check \`isolation_sense\`, \`-applies_to\` and scope against the design; run a directed test that forces isolation active and asserts the clamp on every boundary signal.
6. **Treating isolation as instantaneous at gate level.** At RTL the clamp takes effect immediately; in gate-level simulation the isolation cell has delay and may be gated by power pins. A property that passes in RTL can fire falsely or miss a real race in gate-level simulation. **Fix:** know the model's latency; for gate-level use cell timing or a "clamp complete" indicator; for RTL specify a one-cycle guard between isolation assertion and switch-off where the hazard warrants it.
7. **Testing only idle power-down.** Real bugs occur with outstanding traffic, wake races and accesses to an off domain. An idle-only regression exercises very little of the power state table. **Fix:** implement the scenario matrix: in-flight sleep, pending request during wake, illegal access, back-to-back cycling, reset during transition, multi-domain interactions.
8. **Missing the save or restore timing window.** Saving after the clock has stopped, restoring before the supply is good, or comparing the retained value before the restore completes all produce false passes or false failures. **Fix:** tie the retention checker to the retention cell's documented capture and restore semantics; assert supply good and clock validity during save/restore.
9. **Forgetting that only listed registers are retained.** Assuming the whole domain keeps state across power-down hides a missing retention entry for a configuration register. **Fix:** compare the retention list against the architectural state that must survive; assert each retained register's value after wake; prove or check that non-retained state starts from reset, not stale values.
10. **Over-constraining formal assumptions or trusting vacuous proofs.** Assumptions that forbid both requests, freeze \`supply_good\`, or never allow reset release make properties trivially true. **Fix:** justify every assumption against the spec, review the assumption list, and add \`cover\` properties for every state and key transition so unreachable paths are visible.
11. **Calling bounded proof "proven", or ignoring inconclusive results.** A bounded proof only covers traces up to the bound; liveness or deep bugs can hide beyond it. **Fix:** report proof status precisely, strengthen invariants for an unbounded proof, or explicitly accept and document the bound.
12. **Watching a functional covergroup and calling it power coverage.** Functional coverage does not show that OFF, RET, transitions or illegal sequences occurred; power coverage built from testbench mode variables is even worse. **Fix:** build state, transition and cross coverage from real design state, add assertion covers for temporal sequences, and close the holes with real stimulus.

> **Quick check:** A testbench sees X on \`gpu_rdata\` in the always-on domain at the same time its assertion \`a_iso_clamp_zero\` fails, showing \`iso_en\` high but \`gpu_rdata\` not zero. What are the two most likely root causes? **Answer:** Either the isolation strategy does not cover that output (wrong scope, \`-applies_to\`, or no strategy at all), or the clamp value/polarity in the implemented isolation model differs from the 0 the assertion expects. Check the UPF strategy and the actual clamp cell/model.

## Practice exercises

### Exercise 1: Evaluate properties against a sampled waveform

The table gives sampled values on \`aon_clk\` for \`gpu_subsys\` after reset release. \`ret_restore\` is 0 everywhere in this window unless noted. \`SETTLE_CYCLES\` is 4.

| Cycle | \`sw_en\` | \`supply_good\` | \`iso_en\` | \`gpu_rst_n\` | Note |
|---|---|---|---|---|---|
| 1 | 0 | 0 | 1 | 0 | idle after reset |
| 2 | 0 | 0 | 1 | 0 | idle after reset |
| 3 | 1 | 0 | 1 | 0 | wake starts |
| 4 | 1 | 0 | 1 | 0 | rail settling |
| 5 | 1 | 1 | 1 | 0 | \`ret_restore = 1\` |
| 6 | 1 | 1 | 1 | 0 | restore completes |
| 7 | 1 | 1 | 1 | 0 | iso still held |
| 8 | 1 | 1 | 1 | 0 | iso still held |
| 9 | 1 | 1 | 1 | 1 | reset released |
| 10 | 1 | 1 | 0 | 1 | iso released late |

Using the property definitions from the lesson, answer:

1. At which cycle, if any, does \`a_iso_while_bad\` (\`!supply_good |-> iso_en\`) fail?
2. Does \`a_reset_release_after\` (\`$rose(gpu_rst_n) |-> supply_good && !iso_en\`) fail at cycle 9? Why?
3. Does \`a_reset_while_iso\` (\`iso_en |-> !gpu_rst_n\`) fail at cycle 9?
4. Does \`a_reset_hold_after_good\` (\`$rose(supply_good) |-> !gpu_rst_n[*SETTLE_CYCLES]\`) pass or fail at cycle 5?
5. Is the late release of isolation at cycle 10 a functional bug for the customer, or a missed check for the verification engineer? Which additional property would you add to catch reset being released before isolation is removed?

**Hint:** Evaluate each property at the cycle where its antecedent is true. For a \`$rose\` antecedent, only the cycle where the signal changes from 0 to 1 matters. For a \`$fell\` antecedent, only the cycle where it changes from 1 to 0 matters.

**Solution:**

1. Never. Whenever \`supply_good\` is 0 at cycles 1 through 4, \`iso_en\` is 1, so \`a_iso_while_bad\` passes at every sampled cycle.
2. Yes. At cycle 9, \`$rose(gpu_rst_n)\` is true and \`supply_good\` is 1, but \`iso_en\` is still 1, so the consequent \`!iso_en\` is false. Reset was released while the domain outputs were still clamped, violating the contract that isolation is released before reset.
3. Yes. At cycle 9, \`iso_en\` is 1 and \`gpu_rst_n\` is also 1, so \`iso_en |-> !gpu_rst_n\` fails. Properties 2 and 3 both flag the same ordering violation from two directions; that redundancy is intentional because one is written from the reset event and the other from the steady-state invariant.
4. Passes. \`$rose(supply_good)\` is true at cycle 5. \`SETTLE_CYCLES = 4\` requires \`!gpu_rst_n\` at cycles 5, 6, 7 and 8. Reset is 0 at those four samples, so the repetition matches. (Reset also stays 0 at cycle 9, which is allowed; the property sets a minimum hold, not an exact duration.)
5. The late isolation release at cycle 10 is safe rather than a bug: isolation was held longer than necessary. However, the waveform shows a real bug at cycle 9: reset release before isolation removal. The existing properties do catch that (questions 2 and 3), and adding an explicit ordering property such as \`$rose(gpu_rst_n) |-> !iso_en\` makes the intent clear. If the contract also required isolation release within a bounded time after supply good, you would add a bounded-response property such as \`$rose(supply_good) |-> ##[1:MAX_ISO_HOLD] !iso_en\` under the stated assumption that no restore is pending.

### Exercise 2: Fix a retention checker for a multi-cycle restore

A retention cell in a new library takes two clock cycles to copy the shadow value into the main register after \`ret_restore\` is sampled high. The checker from the lesson compares \`gpu_cfg_q\` one cycle after the \`ret_restore\` pulse. In regression, the checker reports a mismatch on every retention cycle, but a waveform shows the retained register reaches the correct value one cycle after the comparison.

(a) Why does the checker report a false mismatch? (b) Rewrite the comparison timing in the procedural checker so it compares at the correct time without hard-coding a single magic cycle. (c) Name two additional checks you should add around the restore event to catch real retention bugs.

**Hint:** \`check_due\` currently shifts \`ret_restore\` by one register stage. What latency signal or counter would match a multi-cycle restore model? Consider also what should happen if a second \`ret_restore\` arrives while a comparison is pending.

**Solution:**

(a) At cycle \`t\` the checker samples \`ret_restore = 1\` and sets \`check_due <= 1\`. At cycle \`t + 1\` it samples \`gpu_cfg_q\`. In the new cell, the main register is still holding its old value at \`t + 1\` and only updates at \`t + 2\` (or later), so the comparison sees the old value and reports a mismatch. The checker's timing assumption (one-cycle restore) no longer matches the cell's documented latency.

(b) Prefer an explicit completion signal from the retention model or wrapper. If the cell exposes \`ret_restore_done\` (pulsed when the copy has completed), drive the comparison from that signal instead of a fixed shift. The core change is:

~~~systemverilog
      // One-cycle pipeline replaced by completion-qualified comparison
      if (ret_restore)
        restore_pending <= 1'b1;
      if (ret_restore_done && restore_pending) begin
        if (!saved_valid)
          $error("ret_restore_done without a prior ret_save");
        else if (gpu_cfg_q !== saved_cfg)
          $error("retention mismatch: saved %08h, restored %08h",
                 saved_cfg, gpu_cfg_q);
        else
          ret_restored_ok <= 1'b1;
        restore_pending <= 1'b0;
        saved_valid     <= 1'b0;
      end
~~~

The snippet assumes \`restore_pending\` is declared as a \`logic\` in the checker and that the retention wrapper or cell model provides an input \`ret_restore_done\`; also keep the existing protocol checks on \`ret_save\` and \`ret_restore\` while supply is bad. If no completion signal exists, parameterize the latency instead: maintain a small countdown loaded with \`RESTORE_LATENCY\` when \`ret_restore\` is sampled and assert when it expires, and make \`RESTORE_LATENCY\` a parameter documented next to the cell model. A fixed magic number in the checker is fragile; a signal or parameter traced to the cell's documentation is maintainable. Note also that if the restore can complete in any cycle within a window, compare when the register's update is known to be complete rather than guessing.

(c) Add (1) an assertion that \`ret_restore\` is never asserted while \`supply_good\` is low or \`sw_en\` is low, and that \`ret_save\` and \`ret_restore\` never assert together; (2) an assertion that isolation is not released and reset is not released while a restore is pending (\`restore_pending |-> iso_en && !gpu_rst_n\` for the example contract); and (3) a check that \`gpu_cfg_q\` was actually written before save (or that a save was preceded by a write), because comparing an uninitialised value against a captured X can pass using \`!==\` semantics. Also consider checking that non-retained state such as \`gpu_state_q\` starts at its reset value after wake rather than matching stale pre-power-down data.

### Exercise 3: Build a power-state coverage model with exclusions

A design has power states \`ST_OFF\`, \`ST_RET\` and \`ST_ON\`. Its power state table allows these transitions: \`ST_OFF -> ST_ON\`, \`ST_ON -> ST_RET\`, \`ST_RET -> ST_ON\`, \`ST_RET -> ST_OFF\`, and \`ST_ON -> ST_OFF\`. The transition \`ST_OFF -> ST_RET\` is forbidden. Wake sources are \`WAKE_HOST\` and \`WAKE_IRQ\` (two-bit enum \`wake_src_e\` with values \`WAKE_NONE\`, \`WAKE_HOST\`, \`WAKE_IRQ\`). The design is verified in two configurations: a retention-enabled configuration where all states and legal transitions should be reachable, and a "retention-bypass" configuration where \`ST_RET\` is never entered and every wake goes directly from \`ST_OFF\` to \`ST_ON\`.

(a) Write a covergroup with state bins, legal transition bins, an \`illegal_bins\` entry for the forbidden transition, and a cross of state with wake source. (b) Explain, for each configuration, which bins are unreachable and how you would handle them in coverage closure without hiding holes in the retention-enabled run. (c) Why must the covergroup sample the DUT's state and not the testbench's \`test_mode\` variable?

**Hint:** For the forbidden transition, declare a transition bin with \`illegal_bins\`. For the bypass configuration, think about per-instance exclusions or a separate coverage model rather than deleting the cross globally.

**Solution:**

(a) A suitable model:

~~~systemverilog
typedef enum logic [1:0] {
  ST_OFF = 2'd0,
  ST_RET = 2'd1,
  ST_ON  = 2'd2
} gpu_state_e;

typedef enum logic [1:0] {
  WAKE_NONE = 2'd0,
  WAKE_HOST = 2'd1,
  WAKE_IRQ  = 2'd2
} wake_src_e;

covergroup cg_power @(posedge aon_clk);
  option.per_instance = 1;

  cp_state: coverpoint gpu_state {
    bins off = {ST_OFF};
    bins ret = {ST_RET};
    bins on  = {ST_ON};
    illegal_bins encoding_error = {2'd3};
  }

  cp_trans: coverpoint gpu_state {
    bins off_to_on  = (ST_OFF => ST_ON);
    bins on_to_ret  = (ST_ON  => ST_RET);
    bins ret_to_on  = (ST_RET => ST_ON);
    bins ret_to_off = (ST_RET => ST_OFF);
    bins on_to_off  = (ST_ON  => ST_OFF);
    illegal_bins forbidden_off_to_ret = (ST_OFF => ST_RET);
  }

  cp_wake: coverpoint wake_src {
    bins host = {WAKE_HOST};
    bins irq  = {WAKE_IRQ};
  }

  cx_state_wake: cross cp_state, cp_wake;
endgroup
~~~

(\`WAKE_NONE\` is intentionally not given a coverage bin; it is the idle value sampled on most cycles and has no standalone coverage goal.)

(b) In the retention-bypass configuration, \`ret\` in \`cp_state\`, \`on_to_ret\`, \`ret_to_on\`, \`ret_to_off\` in \`cp_trans\`, and all cross bins whose state is \`ST_RET\` are unreachable. Do not delete them from the shared model; instead either create a separate covergroup/type instance with only the applicable bins for that configuration, or apply documented per-instance exclusions to those bins in the bypass configuration and keep the full model active in the retention-enabled configuration. For the cross, exclude only the \`ST_RET\` rows in the bypass run rather than deleting the whole cross. The retention-enabled run must still be required to hit every state, legal transition, and cross bin; accepting a merged report where the bypass run's exclusions accidentally mask a hole in the retention run is the failure mode to avoid. Also confirm that the illegal \`ST_OFF -> ST_RET\` bin is enabled in both configurations and that no trace ever hits it.

(c) A testbench variable records intent, not hardware behavior. If the controller ignores a sleep request, rejects a wake, or gets stuck in \`ST_RET\`, the testbench mode variable can still toggle according to the script and count bins that never occurred in the design. Sampling the DUT's actual state (or the UPF model's supply state if the DUT state encoding is not trustworthy during bring-up) ensures coverage reflects the exercised design behavior. Pair the covergroup with assertions so a stuck state is caught as a failure, not just as low coverage.

### Exercise 4: Write formal properties and assumptions

For the formal harness in the lesson, write SVA for the following requirements and state which environment assumptions each needs:

1. Once \`sleep_req\` is asserted, it stays high until \`sleep_ack\` is seen (environment requirement).
2. \`sleep_ack\` is never asserted while the GPU is in \`PWR_ON\` or while \`iso_en\` is low.
3. If \`wake_req\` is high and the state is \`PWR_OFF\` or \`PWR_RET\`, the controller reaches \`PWR_ON\` and asserts \`wake_ack\` within \`MAX_WAKE_CYCLES\`.
4. Retention controls are never asserted while the supply is not good.

Then explain what happens to the proof of property 3 if the environment assumption from requirement 1 is changed to \`assume property (wake_req |-> ##1 !wake_req)\` (a one-cycle request pulse).

**Hint:** Property 3 is a bounded-response safety property; use \`##[1:MAX_WAKE_CYCLES]\`. For the last question, think about whether the controller can be expected to remember a request that disappears before any handshake.

**Solution:**

~~~systemverilog
// 1. Environment: requester holds sleep_req until acknowledged.
assume property (sleep_req && !sleep_ack |=> sleep_req);

// 2. Sleep acknowledge is only legal in a safe, non-on state.
a_sleep_ack_safe: assert property (sleep_ack |-> (state != PWR_ON) && iso_en && !gpu_rst_n);

// 3. Bounded wake response.
a_wake_bounded_on: assert property (
  (wake_req && (state == PWR_OFF || state == PWR_RET))
    |-> ##[1:MAX_WAKE_CYCLES] (wake_ack && state == PWR_ON)
);

// 4. Retention controls require a good supply and enabled switch.
a_ret_good_supply: assert property ((ret_save || ret_restore) |-> sw_en && supply_good);
~~~

Each property needs the DUT ports and the clocking/disable setup from the harness (\`default clocking @(posedge aon_clk)\` and \`default disable iff (!aon_rst_n)\`). Property 3 also needs the environment to keep \`wake_req\` alive; if the request can be withdrawn before acknowledgment, the antecedent may be true for only one cycle, and the controller must either have captured it or fail the property. That is why the harness includes the persistence assumption \`wake_req && !wake_ack |=> wake_req\`, and why adding a cover such as \`c_wake_ack\` is important to prove the response path is exercised.

If requirement 1 is replaced by a one-cycle pulse assumption (\`wake_req |-> ##1 !wake_req\`), the environment no longer guarantees that a request waits for an acknowledge. A well-designed controller may latch a one-cycle request and still complete the wake, in which case property 3 can pass; many controllers rely on the request being held until acknowledged, in which case property 3 will fail with a counterexample where the pulse is dropped before capture. The lesson is that the assumption must match the actual handshake protocol specification. Do not weaken the assumption just to make the proof pass, and do not accept a proof whose covers show that no wake actually completed.

### Exercise 5: Debug a sideband X leak and a coverage hole

A team reports two issues in the same regression.

**Issue A:** Two cycles after \`sleep_req\`, \`gpu_irq\` in the always-on interrupt controller turns X and stays X. Waveforms show \`gpu_iso_en\` is 1 at that time, the GPU domain does go corrupt, and the UPF elaboration log is clean. The boundary outputs \`gpu_valid\` and \`gpu_rdata\` are clamped to 0 correctly. Only \`gpu_irq\` is X.

**Issue B:** The retention-enabled coverage report shows 100% state coverage and 100% transition coverage, but the cross of state with wake source has only \`ST_OFF\` and \`ST_ON\` rows covered, and \`ST_RET\` never appears in any simulation. Formal reports \`c_state_ret\` unreachable as well.

For each issue, list the first three triage steps, the most likely root cause, and the fix in verification or design.

**Hint:** For Issue A, ask how a single output can escape a clamp that clearly works for other outputs. For Issue B, ask whether the coverage result is a coverage problem, a stimulus problem, or an unreachable-design problem, and how the formal result helps distinguish them.

**Solution:**

**Issue A.** Triage: (1) confirm the first X time and the actual post-clamp value of \`gpu_irq\` at the boundary, not just the pre-clamp internal signal; (2) trace the \`gpu_irq\` driver path in the hierarchy and check whether it passes through the isolated boundary that \`set_isolation -applies_to outputs\` covers; (3) check whether a mux or sideband path driven by off-domain logic reaches \`gpu_irq\` without passing through the isolated wrapper, and whether the UPF isolation scope misses that hierarchy. Most likely root cause: \`gpu_irq\` leaves \`PD_GPU\` through a sideband path outside the isolated module or is combined in an always-on mux with an unisolated off-domain select; the clamp works on the main boundary but not on this output. Fix: route \`gpu_irq\` through the isolated boundary (or extend the isolation strategy/scope so that the actual boundary net is clamped), and add a checker assertion on the final post-clamp \`gpu_irq\` viewed from the always-on domain: \`iso_en |-> gpu_irq == 1'b0\`. Also consider an assertion that every GPU-originated interrupt is clamped while off, and verify the UPF structural check flags outputs not covered by any isolation strategy.

**Issue B.** Triage: (1) check whether \`ST_RET\` is ever entered by inspecting the controller FSM and the formal reachability result; (2) check whether the retention-enabled configuration actually applies the UPF retention strategy and has a valid wake-from-retention sequence in the testbench; (3) check whether an assumption in formal or a testbench constraint forbids the transition into \`ST_RET\` (for example, \`supply_good\` or a mode input tied off, or a request sequence that always goes directly from off to on). Most likely root cause: the retention path is unreachable because of configuration or environment setup, not because the coverage model is wrong. Formal's unreachable \`c_state_ret\` supports that conclusion: if the formal environment with minimal constraints still cannot reach \`ST_RET\`, the design or its interface may be preventing it (or an over-strong assumption is hiding it). Fix: if the design is supposed to support retention, fix the enabling logic or configuration so the state is reachable, then add a directed retention scenario and confirm \`c_state_ret\`, \`c_ret_cycle\` and the \`ST_RET\` cross rows are covered. If retention is intentionally disabled in this product configuration, document that as an exclusion for the retention-bypass configuration and do not claim retention coverage for it; keep the full coverage model for the configuration where retention is enabled.

## Summary

- Power-aware verification is a separate mode of verification: UPF adds domains, supplies, switches, isolation, retention and power states, and a power-aware simulator corrupts off-domain state instead of keeping stale values.
- UPF is not RTL; assertions cannot observe many UPF rules directly. Use static UPF lint for structure (isolation presence, retention membership, level-shifter rules, legal supply combinations) and assertions/formal for temporal control behavior.
- Sample power-control assertions on an always-on clock with the always-on reset in \`disable iff\`. Using the switchable domain's gated clock or putting the tested power condition in \`disable iff\` silences the checker when it is needed.
- Isolation must be asserted before the switch opens and stay asserted while the supply is bad; release only when the supply is good and any required restore has completed. Check clamp values and polarity against the UPF strategy, and account for cell delay in gate-level simulation.
- Reset must be asserted during power-off and held after \`supply_good\` rises for the specified settle time; release after isolation is removed and restore has completed. Check the fenceposts of repetition properties carefully.
- Retention verification tracks a value across an unbounded off period: capture at \`ret_save\` while the supply is good, compare after \`ret_restore\` completes, and check that only retained registers keep state while everything else starts from reset. Match checker latency to the retention model.
- Power-aware test plans must cover in-flight traffic, wake races, illegal accesses to off domains, back-to-back cycling, reset during transitions and multi-domain interactions, not only idle power-down.
- Formal proves controller sequencing exhaustively under explicit assumptions: safety invariants, state and handshake validity, bounded response and liveness with fairness. Check vacuity with covers, justify every assumption, and distinguish proven, bounded-proven, inconclusive and falsified results.
- Power-state coverage should sample actual DUT state, include legal transitions and forbidden transitions as illegal bins, cross state with wake sources and traffic conditions, and manage mode-dependent exclusions without hiding holes. \`cover property\` proves temporal antecedents are reachable.
- Debug power failures in time order: confirm the UPF model is active and the domain really corrupted, find the first X or assertion failure, check control signals and clamp timing, check retention save/restore semantics, and check always-on sourcing of control signals.
- No single layer is sufficient: static checks, power-aware simulation assertions, formal proofs and coverage closure together provide the evidence for low-power signoff.

## Interview questions & answers

**Q1. What is UPF, and why is power intent kept outside the RTL?**

**A:** UPF is the Tcl-based power intent format standardized as IEEE 1801. It describes supply nets and ports, power domains, power switches, isolation, retention and level-shifter strategies, and power states. Keeping it separate lets one RTL design be implemented and verified with different power strategies, libraries and voltage domains without editing functional RTL, and lets implementation tools insert and optimize low-power cells according to the same intent used by verification.

**Q2. What does a power-aware simulator do when a domain's supply turns off?**

**A:** It follows the UPF switch and supply state and corrupts the state of unretained elements in that domain (typically to X) instead of preserving stale values. It models isolation clamps on domain outputs, retention save/restore for listed registers, and power states for coverage and control. It does not model analog effects such as IR drop, ramp slope, inrush current or metastability; those are abstractions or gate-level timing concerns.

**Q3. Why should power-control assertions use an always-on clock, and what limitation does that introduce?**

**A:** The switchable domain's gated clock stops or becomes corrupt when the domain is off, so assertions clocked by it stop evaluating exactly when power sequencing matters. Sampling on the always-on clock keeps the checker alive. The limitation is temporal resolution: events between two always-on clock edges are not observed by clocked SVA, so sub-cycle glitches or asynchronous supply events need event-based monitors, synchronized status signals or gate-level timing checks.

**Q4. Compare isolation, retention and level shifting.**

**A:** Isolation clamps the outputs of a domain to known values (0, 1 or latched) while the domain is off, preventing floating or corrupt values from affecting powered logic. Retention uses always-on shadow elements to preserve selected register values across power-down via save and restore events; unlisted registers lose state. Level shifters translate signal levels between domains operating at different voltages; they are needed for correct voltage compatibility and are verified structurally or in voltage-aware simulation rather than by ordinary RTL SVA.

**Q5. Why is writing \`disable iff (!aon_rst_n || !supply_good)\` dangerous in a power checker?**

**A:** \`disable iff\` disables the property asynchronously when its expression is true. Including \`!supply_good\` turns the assertion off exactly while the domain is off or powering up, which is the window where isolation and sequencing checks must hold. Only the always-on reset that invalidates all checks should be in \`disable iff\`; encode power state, reset state and other conditions in the property's antecedent instead.

**Q6. What properties would you prove formally for a power controller?**

**A:** Safety invariants such as isolation active whenever the switch is open or the supply is not good, isolation released only when the supply is good and restore is complete, reset held while isolated and for the settle duration after supply good, save and restore only while the supply is good, and save before switch-off when retention is required. Also state legality, mutual exclusion of handshake acknowledges, bounded response for sleep and wake requests, and liveness (under fairness and request-persistence assumptions) that a pending request is eventually served.

**Q7. What is vacuity in formal verification, and how do you detect it?**

**A:** A property is vacuous when its antecedent can never occur in the reachable state space, so the assertion passes without constraining the design. Detect it with \`cover\` properties for each state, transition and key antecedent combination: if a cover is unreachable, the corresponding assertions are vacuous. Review assumptions to see whether they over-constrain the environment, and check simulation witnesses as well.

**Q8. What is the difference between a bounded proof and an unbounded proof?**

**A:** A bounded proof shows no violation exists in any trace up to a depth N; a bug requiring a longer sequence may still exist. An unbounded proof shows the property holds for all reachable states and all time, often using induction with auxiliary invariants. Liveness properties cannot be proven by finite-depth search alone; they need liveness-aware engines or fairness-aware reductions. Always report which one you have.

**Q9. How do you verify retention in simulation?**

**A:** Use a power-aware simulation where the retention model preserves only the listed registers. Capture the retained register value at the save event while the supply and clock conditions are valid, and compare it after the restore event has completed and the supply is good, using a procedural checker or a completion-qualified SVA property. Also assert the save/restore control preconditions, check that non-retained state starts from reset rather than stale values, and statically verify that the retention list matches the architectural state that must survive.

**Q10. What power-state coverage would you collect?**

**A:** Cover the domain's actual power states, the legal state transitions from the power state table, forbidden transitions as illegal bins, and cross state with meaningful conditions such as wake source, busy-traffic-during-sleep, and access-while-off. Add assertion-level covers for temporal sequences like save-then-off and off-then-restore. Sample real DUT state, not testbench intent, and manage mode-specific unreachable bins with documented exclusions rather than deleting bins globally.

**Q11. An always-on block sees X on an output crossing from a switchable domain during power-down. How do you debug it?**

**A:** Confirm the UPF model is active and the domain actually went corrupt, find the first X in time, and check whether isolation was enabled before the supply dropped. If \`iso_en\` is high but the output is X, check whether that output is covered by the isolation strategy's scope and direction, the clamp value and polarity, and whether a sideband path bypasses the isolated boundary. At gate level, also check cell power connections, model binding and isolation cell delay relative to the sampling clock.

**Q12. When do you rely on static UPF checks rather than assertions or formal?**

**A:** For structural and intent properties: missing or conflicting isolation strategies, retention lists and retention supply connections, level-shifter rules across voltage domains, domain membership and scope errors, and legal supply-state combinations. Assertions and formal verify temporal behavior of the controller and boundary signals under stimulus; they cannot prove cell existence, voltage compatibility or structural completeness on their own.

## References

- IEEE Std 1801-2018, *IEEE Standard for Design and Verification of Low-Power, Energy-Aware Electronic Systems*, IEEE, 2019. The normative UPF definitions for power domains, supply networks, switches, isolation, retention, level shifters and power states. Available via IEEE Xplore at https://ieeexplore.ieee.org/document/8686430.
- IEEE Std 1801-2015, *IEEE Standard for Design and Verification of Low-Power, Energy-Aware Electronic Systems*, IEEE, 2016. Earlier revision of UPF with the UPF 2.x supply-state and power-intent framework.
- IEEE Std 1800-2017, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE, 2017. Clauses 16–17 cover assertions and checkers; Clause 19 covers functional coverage. Available via IEEE Xplore at https://ieeexplore.ieee.org/document/8299595.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd edition, Springer, 2012. Practical guidance on SVA, checkers and testbench architecture.
- Michael Keating, David Flynn, Robert Aitken, Alan Gibbons and Kaijian Shi, *Low Power Methodology Manual for System-on-Chip Design*, Springer, 2007. Background on power gating, isolation, retention, power switches and low-power design methodology.
`,
    academic: {
      "prerequisites": [
        "assertions-sva",
        "coverage",
        "formal-verification",
        "lowpower:upf-basics"
      ],
      "outcomes": [
        "Explain what UPF contributes to simulation and formal verification and what power-aware tools model and abstract",
        "Select correctly between static UPF checks, power-aware simulation assertions, formal proofs and coverage for a low-power risk",
        "Write SVA checkers for isolation clamps, power sequencing, reset release and retention save/restore using an always-on clock",
        "Prove safety, bounded-response and liveness properties of a power controller in formal and check proofs for vacuity",
        "Build a power-state coverage model with state, transition and cross bins and close coverage without masking holes",
        "Assemble a low-power test plan covering in-flight power transitions, wake races, illegal accesses and repeated cycling",
        "Debug X-propagation, clamp, retention and sequencing failures systematically"
      ],
      "glossary": [
        {
          "term": "UPF (IEEE 1801)",
          "definition": "The Tcl-based Unified Power Format standard used to specify power intent separately from RTL: supplies, domains, switches, isolation, retention, level shifters and power states."
        },
        {
          "term": "Power intent",
          "definition": "The description of how a design is powered and protected: supply networks, power domains, switches, isolation and retention strategies, level-shifter rules and power states."
        },
        {
          "term": "Power domain",
          "definition": "A group of design instances that share a primary supply and are switched together; its state follows the supply states of its domain."
        },
        {
          "term": "Supply net",
          "definition": "A UPF object representing a power or ground rail whose state can be on, off or transitioning and that supplies one or more power domains."
        },
        {
          "term": "Power switch",
          "definition": "A UPF-modelled gate between an input supply net and an output supply net, controlled by logic such as a switch enable, that determines when the output rail is powered."
        },
        {
          "term": "Power state",
          "definition": "A named state of a domain or supply set defined by supply-state conditions (for example on, off or retention), used by tools for simulation and power-state coverage."
        },
        {
          "term": "Isolation",
          "definition": "Clamping the outputs of a powered-off or transitioning domain to known values (0, 1 or latched) so corrupt or floating values do not propagate into powered logic."
        },
        {
          "term": "Isolation enable and sense",
          "definition": "The control signal that activates isolation and its active polarity (high or low); an inverted sense releases the clamp exactly when it should engage."
        },
        {
          "term": "Retention register",
          "definition": "A register with an always-on shadow element and save/restore controls so that its value survives a power-down of the main domain supply."
        },
        {
          "term": "ret_save and ret_restore",
          "definition": "The control events that capture a retained register's value into its shadow element before power loss and copy it back after the supply is good again."
        },
        {
          "term": "Level shifter",
          "definition": "A cell that translates signal voltages between domains running at different supply voltages; its placement and direction are verified structurally or in voltage-aware simulation."
        },
        {
          "term": "Power state table (PST)",
          "definition": "The specification of legal combinations of power supply states for domains or rails; it drives test scenarios and coverage of legal and forbidden combinations."
        },
        {
          "term": "Power-aware simulation",
          "definition": "Simulation that loads UPF with the design so that off domains become corrupt, isolation clamps act, retention is modelled and power states are tracked; analog ramp and voltage effects remain abstracted."
        },
        {
          "term": "Corruption",
          "definition": "The loss of state in an unretained element while its domain is unpowered, typically modelled as X in power-aware simulation and restored only by reset or by retention."
        },
        {
          "term": "Always-on domain",
          "definition": "A power domain that remains powered while other domains are switched off; it typically contains the power controller, isolation/retention controls and wake logic."
        },
        {
          "term": "supply_good",
          "definition": "A digital abstraction indicating that a domain's supply rail has reached a stable valid level; generated by a supply monitor or abstract power-switch model and synchronized to the always-on clock."
        },
        {
          "term": "disable iff",
          "definition": "An SVA clause that asynchronously disables an assertion while its expression is true; in power checkers it must contain only the always-on reset and not the conditions under test."
        },
        {
          "term": "Vacuous proof",
          "definition": "A formal proof of an assertion whose antecedent is unreachable in the model; the property is technically proven but constrains nothing. Detected with cover properties and reachability reports."
        },
        {
          "term": "Bounded proof",
          "definition": "A formal result showing no property violation exists in any trace up to a given depth; it does not prove the property for deeper traces or unbounded time."
        },
        {
          "term": "Bounded response",
          "definition": "A safety-style property that a request is acknowledged within a fixed number of cycles (for example using ##[1:N]); requires the bound to come from the specification."
        },
        {
          "term": "Liveness property",
          "definition": "A temporal property requiring that something eventually happens along every infinite behaviour, expressed in SVA with s_eventually and typically proven under fairness and request-persistence assumptions."
        },
        {
          "term": "cover property",
          "definition": "An SVA directive that records whether a temporal sequence ever completes; used to show that assertion antecedents and power sequences such as save-then-off are reachable."
        },
        {
          "term": "illegal_bins",
          "definition": "A covergroup bin declaration that reports a runtime error when a forbidden value or transition is sampled; used to flag forbidden power states or transitions."
        },
        {
          "term": "option.per_instance",
          "definition": "A covergroup option that keeps coverage per covergroup instance separate, important when the same IP appears in multiple power configurations; merging across instances is controlled separately."
        }
      ],
      "quiz": [
        {
          "id": "power-assertion-q1",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "In a power-aware RTL simulation, what typically happens to unretained state in a domain whose supply is switched off?",
          "options": [
            "It keeps its previous value silently",
            "It becomes corrupt (for example X) until reset or re-initialisation",
            "It is automatically saved to the retention shadow",
            "It is driven to zero by the power switch"
          ],
          "answer": 1,
          "explanation": "Power-aware simulation models an unpowered domain as corrupt, typically X, rather than preserving stale values. Only registers covered by a retention strategy keep their value across the off period."
        },
        {
          "id": "power-assertion-q2",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "Which concurrent assertion correctly requires that isolation is only released when the supply is good?",
          "options": [
            "$fell(iso_en) |-> supply_good",
            "iso_en |-> supply_good",
            "$rose(iso_en) |-> !supply_good",
            "supply_good |-> $fell(iso_en)"
          ],
          "answer": 0,
          "explanation": "$fell(iso_en) triggers on the cycle isolation is sampled as released and requires supply_good to be high at that same sample. The other options either check the wrong event or would forbid legal behavior."
        },
        {
          "id": "power-assertion-q3",
          "type": "mcq",
          "difficulty": "advanced",
          "question": "A formal run reports that a safety assertion is proven, but the cover property for the power state that triggers its antecedent is unreachable. What is the correct interpretation?",
          "options": [
            "The assertion is fully validated for all power states",
            "The cover's unreachability is unrelated to the assertion's value",
            "The proof is vacuous for that state; the model or assumptions never reach the scenario, so it must be fixed and re-run",
            "The assertion should be deleted because covers are only for coverage collection"
          ],
          "answer": 2,
          "explanation": "If the triggering state is unreachable, the assertion's antecedent never occurs and the proof says nothing about that case. Covers and reachability reports are how vacuity is detected; fix the environment model or assumptions so the state is reachable and re-prove."
        },
        {
          "id": "power-assertion-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "Power-control assertions should be clocked by the switchable domain's gated clock so that they sample at the same rate as the domain logic.",
          "answer": "False",
          "explanation": "The switchable domain's clock stops or becomes corrupt when the domain is off, so assertions clocked by it stop evaluating when they are needed most. Power-control assertions should sample on an always-on clock such as aon_clk."
        },
        {
          "id": "power-assertion-q5",
          "type": "short",
          "difficulty": "beginner",
          "question": "Give the one-word adjective for a formal proof whose antecedent is unreachable, so the assertion passes without constraining the design.",
          "answer": "vacuous",
          "explanation": "A vacuous proof occurs when the property's antecedent can never be true in the reachable state space. Cover properties and reachability reports are used to detect vacuity."
        }
      ],
      "labs": [
        {
          "id": "power-assertion-lab1",
          "title": "Build a power-aware checker and catch injected isolation and sequencing bugs",
          "prompt": "Starting from the lesson's simplified UPF fragment and a small gpu_subsys RTL model, write the gpu_power_checker and gpu_retention_checker modules, bind them to the design, and run a power-aware simulation that performs at least one clean idle power cycle and one retention cycle. Your testbench must print a summary showing all assertions passing in the clean run. Then inject three faults one at a time and record the first assertion or checker failure, the failing cycle relative to the sequence start, and the waveform evidence: (1) remove or disable the set_isolation strategy for PD_GPU while keeping the switch and supply model active; (2) invert the isolation sense or force iso_en low one cycle before supply_good is high during wake; (3) force ret_save or ret_restore high while supply_good is low. Restore each fix before applying the next fault. Deliver the checker source, the UPF variant files or fault-injection commands, a results table for clean and fault runs, and a short explanation of why each check did or did not detect the fault. If your simulator cannot consume UPF directly, implement a small behavioural wrapper that makes the GPU state corrupt when the rail is off and clamps the outputs when isolation is active, state that clearly, and keep the same checkers.",
          "starter": "module gpu_power_checker (...);\n  // add default clocking, default disable iff and the isolation/reset properties\nendmodule\n\nmodule gpu_retention_checker (...);\n  // add save capture, restore comparison and protocol checks\nendmodule\n\n// bind both checkers to gpu_subsys, then write a testbench with\n// a clean idle power cycle, a retention cycle and three fault injections",
          "expectedOutcome": "A compiling, running power-aware simulation with the following evidence: (a) clean run reports zero assertion errors and zero retention-checker errors across both cycles, and the retention value matches; (b) fault 1 produces a clamp failure or boundary X detected by a_iso_clamp_zero or an equivalent boundary monitor; (c) fault 2 produces a sequencing failure on a_iso_release_when_good and/or a_reset_release_after, and the failure is reported before the corrupt value reaches the consumer; (d) fault 3 triggers the retention checker protocol error (save/restore while supply_good is low); (e) a results table lists each fault, detected check, first failure time and root cause, with a short explanation of any fault not detected (for example if the simulator's model did not corrupt the domain, which must be reported honestly).",
          "solutionOutline": "Implement gpu_power_checker exactly as in the lesson: sample only on aon_clk with disable iff (!aon_rst_n), include a_iso_clamp_zero, the isolation sequencing properties, reset hold/release properties and the known-control check. Implement gpu_retention_checker with always_ff on aon_clk, save capture into saved_cfg and one-cycle-delayed comparison after ret_restore, plus protocol errors when supply_good is low. Bind both checkers with bind gpu_subsys ... (.*). In the testbench drive a clean reset then a power-up (sw_en rises, wait for supply_good, pulse ret_restore, release iso_en, wait the settle hold, release gpu_rst_n), write the retained register before sleep, run a save and power-down, wake and check retained value. Fault 1: remove the isolation strategy in the UPF variant (or disable the clamp in the behavioural wrapper) and run the same test; because the domain now corrupts while off, a_iso_clamp_zero or a post-clamp boundary monitor should fail during the off window while iso_en is still asserted. If nothing fails, verify the power-aware model actually corrupted the domain, then fix the model and repeat. Fault 2a: invert isolation sense in UPF so clamp is off when iso_en is high, which should trip a_iso_clamp_zero. Fault 2b: force iso_en low while supply_good is low; this violates a_iso_release_when_good and likely a_iso_while_bad. Fault 3: force ret_save high while supply_good is low (or force ret_restore high while off); the retention checker's protocol $error fires and/or the SVA a_save_only_when_good fails. Record times, property names and signal values. Explain that assertion checks are only meaningful when the power-aware model is active; a clean pass in a model that never corrupts state is a false pass.",
          "rubric": [
            {
              "criterion": "Checkers are syntactically and semantically correct, use the always-on clock/reset, and are bound to the design with correct signal connections",
              "weight": 30
            },
            {
              "criterion": "Clean power-aware run completes with zero checker errors and includes a verified retention save/restore cycle",
              "weight": 20
            },
            {
              "criterion": "All three fault injections produce the expected specific failure evidence and are restored cleanly before the next fault",
              "weight": 30
            },
            {
              "criterion": "Results table and explanations correctly connect each fault to its detected check, first failure time, and model-fidelity caveats",
              "weight": 20
            }
          ],
          "tool": "Any SystemVerilog simulator with UPF-aware simulation support, or a behavioural power-aware wrapper with a standard simulator"
        },
        {
          "id": "power-assertion-lab2",
          "title": "Prove a power controller formally and close power-state coverage",
          "prompt": "Build the formal harness from the lesson around a gpu_power_ctrl RTL implementation. Model the supply with an abstract switch/supply model, state environment assumptions for sleep and wake requests, and prove at least five safety assertions (isolation while off, isolation on switch-off, isolation release only when good, reset held while isolated, save before switch-off), the state and handshake invariants, one bounded-response property for wake, and one liveness property. Add covers for all three states, both acknowledges and a retention round trip, and verify none are unreachable. Produce a formal results table listing each property, its status (proven, bounded-proven with depth, inconclusive or falsified), and engine/notes. Then write a covergroup with state, transition, cross (state with wake source) and illegal transition bins, and run a power-aware or wrapped simulation that closes all legal bins in the retention-enabled configuration, with at least one documented exclusion for an unreachable bin in a different configuration. Finally, deliberately introduce a one-cycle early isolation release on the retention wake path, capture the counterexample trace length and the first violated property, then restore the fix and confirm all proofs and covers pass.",
          "starter": "module gpu_power_formal (...);\n  // instantiate gpu_power_ctrl, add abstract supply model,\n  // assumptions, assertions, covers\nendmodule\n\ncovergroup cg_gpu_power @(posedge aon_clk);\n  // state, transitions, cross, illegal bins\nendgroup",
          "expectedOutcome": "A formal report with all required properties proven (or with an explicitly documented bounded/inconclusive status and next steps), all covers reachable including the retention round-trip cover, and a counterexample log for the injected early-release bug showing the violated property and trace. A coverage report showing 100% of the legal state and transition bins and the reachable cross bins for the retention-enabled configuration, plus at least one documented exclusion with rationale for another configuration. A short verification report explaining why the formal assumptions are justified, how vacuity was checked, and how the coverage exclusions avoid hiding holes.",
          "solutionOutline": "Start from the lesson harness: instantiate the controller, model supply_good as a counter-based abstraction driven by sw_en, apply default clocking and disable iff (!aon_rst_n), and set reset low in the initial state per the tool's reset convention. Add assumptions for mutual exclusion of requests and request persistence until acknowledge; justify each one from the interface spec. Add safety assertions from the lesson, the handshake/state invariants, bounded wake response with MAX_WAKE_CYCLES from the spec, and liveness with s_eventually under fairness/persistence. Add covers for PWR_OFF, PWR_RET, PWR_ON, sleep_ack, wake_ack, ret_save-then-off and the retention round trip; any unreachable cover requires fixing assumptions or environment before trusting proofs. For liveness, use the tool's liveness engine; if a lasso counterexample shows an environment that drops wake_req, confirm the persistence assumption matches the protocol. For the injected early-release bug, the expected failure is a_iso_release_when_good (and possibly a_iso_on_switch_off) on the wake path; record trace length and failing cycle, restore the controller, and re-run to confirm proofs. For coverage, instantiate the lesson covergroup with bins for all legal transitions and illegal_bins for forbidden transitions, sample the DUT state on aon_clk, drive scenarios for each transition including retention wake, and merge results. For the bypass configuration, exclude only the ST_RET state/transition/cross bins with a written rationale while keeping the full model active for the retention-enabled configuration; verify the illegal transition bin remains enabled and is never hit. Summarize all evidence in the report, including proof status wording (do not call bounded proofs unbounded) and coverage exclusion rationale.",
          "rubric": [
            {
              "criterion": "Formal harness compiles with a correct abstract supply model, justified environment assumptions, and correct reset/clocking setup",
              "weight": 25
            },
            {
              "criterion": "Required safety, invariant, bounded-response and liveness properties are stated correctly with proof status and vacuity evidence (covers reachable)",
              "weight": 25
            },
            {
              "criterion": "Fault-injection experiment produces a specific counterexample trace and identifies the violated property, followed by a clean re-proof after restore",
              "weight": 15
            },
            {
              "criterion": "Coverage model includes state, legal transition, cross and illegal bins, samples real DUT state, and closes legal bins with documented exclusions",
              "weight": 25
            },
            {
              "criterion": "Verification report is clear, honest about proof bounds/status, justifies assumptions and exclusions, and summarizes evidence",
              "weight": 10
            }
          ],
          "tool": "Any formal property verification tool supporting SystemVerilog SVA, and any SystemVerilog simulator with covergroup support (power-aware simulation optional if a documented behavioural wrapper is used)"
        }
      ],
      "examples": [
        {
          "id": "power-assertion-ex1",
          "title": "Isolation, sequencing and retention checkers for a switchable GPU domain",
          "language": "systemverilog",
          "compileWith": [
            "VCS",
            "Questa",
            "Xcelium"
          ],
          "runWith": "Compile with UPF-aware simulation enabled (or use a behavioural power-aware wrapper that corrupts the GPU domain and clamps outputs), run the power-up, retention and power-down sequence, and print assertion and error reports.",
          "expectedOutput": "Clean sequence: zero assertion failures, retention checker prints no errors and reports restored value equal to saved value. Injected clamp or sequencing fault: the corresponding assertion fails in the same or following cycle and the procedural retention checker reports the specific protocol or data mismatch.",
          "notes": "The checker module assumes an always-on clock and reset, one-cycle control pulses for ret_save and ret_restore, and a retention model that completes restore on the sampling edge; adjust the comparison latency for multi-cycle or gate-level retention models. UPF fragments in the lesson are simplified and tool/version syntax should be confirmed in simulator documentation."
        }
      ],
      "references": [
        {
          "title": "IEEE Standard for Design and Verification of Low-Power, Energy-Aware Electronic Systems",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2019,
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8686430"
        },
        {
          "title": "IEEE Standard for Design and Verification of Low-Power, Energy-Aware Electronic Systems",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2016,
          "kind": "standard"
        },
        {
          "title": "IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2017,
          "clause": "Clauses 16–17 (assertions and checkers), Clause 19 (functional coverage)",
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8299595"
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
          "title": "Low Power Methodology Manual for System-on-Chip Design",
          "authors": [
            "Michael Keating",
            "David Flynn",
            "Robert Aitken",
            "Alan Gibbons",
            "Kaijian Shi"
          ],
          "publisher": "Springer",
          "year": 2007,
          "kind": "book"
        }
      ],
      "sources": [
        {
          "url": "https://ieeexplore.ieee.org/document/8686430",
          "licence": "IEEE 1801-2018 Low-Power / Energy-Aware Electronic Systems standard (paraphrased; cited, not reproduced)",
          "accessed": "2026-12-31",
          "usage": "paraphrase"
        },
        {
          "url": "https://ieeexplore.ieee.org/document/8299595",
          "licence": "IEEE 1800-2017 SystemVerilog standard (paraphrased; cited, not reproduced)",
          "accessed": "2026-12-31",
          "usage": "paraphrase"
        },
        {
          "url": "https://www.accellera.org/downloads/standards/upf",
          "licence": "Accellera UPF standards page (linked, not quoted)",
          "accessed": "2026-12-31",
          "usage": "link"
        }
      ],
      "version": "1.0",
      "reviewStatus": "in-review",
      "lastReviewed": "2026-12-31",
      "reviewers": [
        "SiliconVerse DV Curriculum"
      ],
      "tags": [
        "low-power",
        "upf",
        "power-aware",
        "isolation",
        "retention",
        "sva",
        "formal-verification",
        "coverage",
        "power-sequencing",
        "x-propagation",
        "advanced"
      ]
    }
  },
];
