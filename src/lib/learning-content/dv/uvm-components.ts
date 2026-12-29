import type { LearningTopic } from '../types';

export const dvUvmComponentsTopics: LearningTopic[] = [
  {
    slug: 'uvm-phases',
    name: 'UVM Phases',
    difficulty: 'intermediate',
    estimatedMinutes: 40,
    summary: 'The UVM 1.2 phasing model in depth: function phases for building and checking (top-down and bottom-up traversal), task phases for runtime including the runtime sub-phases, objections and drain time, simulation end, phase debugging and the mistakes that cause empty or hanging tests.',
    keyConcepts: [
      'Function phases: build_phase, connect_phase, end_of_elaboration_phase, start_of_simulation_phase, extract_phase, check_phase, report_phase, final_phase',
      'Task phases: run_phase and the runtime sub-phases from pre_reset_phase to post_shutdown_phase',
      'Top-down traversal for build_phase and final_phase; bottom-up for connect, end_of_elaboration, start_of_simulation, extract, check, report',
      'Why build_phase creates children and connect_phase wires them',
      'Objections (phase.raise_objection / drop_objection), drain time and why a run_phase without an objection ends immediately',
      'uvm_root::run_test(), +UVM_TESTNAME and the UVM phase debug switches',
      'super.build_phase(phase) and its field-automation/apply-config behaviour',
      'Phase tracing and the most common phase-order mistakes'
    ],
    body: `## Overview

Every UVM testbench moves through a fixed sequence of **phases**. Phases give components a predictable time to do each kind of work: create children, connect ports, finish elaboration, start simulation, consume time, check results, report and shut down. The phasing model is what makes independent VIP components composable: a monitor written by one team knows that the environment containing it has already been built when \`connect_phase\` runs, and that the scoreboard will not check queues until \`run_phase\` has finished.

UVM 1.2 has two families of phases. **Function phases** are zero-time functions and are used for creating the hierarchy, wiring it and checking results. **Task phases** can consume simulation time and are used for running stimulus and monitoring. Every component inherits a default implementation of each phase, so a component overrides only the phases it needs.

This lesson walks through every phase in execution order, explains top-down versus bottom-up traversal, shows how to use objections correctly, explains what happens at the end of simulation, and lists the mistakes that make tests finish at time zero or hang forever.

## What you'll learn

- List all UVM 1.2 function phases and task phases in execution order and classify each as function or task.
- Explain top-down versus bottom-up traversal and why \`build_phase\` is top-down while \`connect_phase\` is bottom-up.
- Create children in \`build_phase\`, wire ports in \`connect_phase\` and explain what breaks if the order is reversed.
- Explain why \`super.build_phase(phase)\` matters and what it does in \`uvm_component\`.
- Use \`phase.raise_objection(this)\` and \`phase.drop_objection(this)\` correctly, including drain time.
- Explain why a \`run_phase\` that never raises an objection ends simulation at time zero.
- Describe the runtime sub-phases (pre_reset through post_shutdown) and when to use them instead of \`run_phase\`.
- Use \`+UVM_TESTNAME\`, \`run_test()\`, \`+UVM_PHASE_TRACE\`, \`+UVM_OBJECTION_TRACE\` and phase debug prints to diagnose phase problems.
- Identify the common phase-ordering bugs in a typical testbench.

## Getting the most out of this lesson

Think of the phases as the **lifecycle of a component**. A test is constructed first, then the whole component tree is built from the top down, connected from the bottom up, and finally allowed to run. Once you can draw that timeline from memory, most UVM setup problems become obvious.

Keep the UVM source handy. The phase classes live in \`uvm_phase.svh\` and the component callbacks in \`uvm_component.svh\`; the test runner is \`uvm_root.svh\`. Reading the phase schedule printed by \`+UVM_PHASE_TRACE\` on a small test is the fastest way to connect the documentation to reality.

## The full phase schedule

| # | Phase | Type | Traversal | Typical use |
|---|---|---|---|---|
| 1 | \`build_phase\` | function | top-down | Create child components and objects, get configuration from \`uvm_config_db\` |
| 2 | \`connect_phase\` | function | bottom-up | Connect TLM ports/exports/imps, assign virtual interfaces to BFMs |
| 3 | \`end_of_elaboration_phase\` | function | bottom-up | Final topology checks, print topology, last pre-simulation setup |
| 4 | \`start_of_simulation_phase\` | function | bottom-up | Print testbench configuration, reset models, display banners |
| 5 | \`run_phase\` | task | (parallel) | All consuming time work: stimulus, drivers, monitors, sequences |
| 5a-o | \`pre_reset_phase\`, \`reset_phase\`, \`post_reset_phase\`, \`pre_configure_phase\`, \`configure_phase\`, \`post_configure_phase\`, \`pre_main_phase\`, \`main_phase\`, \`post_main_phase\`, \`pre_shutdown_phase\`, \`shutdown_phase\`, \`post_shutdown_phase\` | task | (parallel, ordered sub-phases) | Optional runtime sub-phases that run concurrently with \`run_phase\` |
| 6 | \`extract_phase\` | function | bottom-up | Gather data from the run before checking |
| 7 | \`check_phase\` | function | bottom-up | Check end-of-test invariants: empty queues, counts, no outstanding transactions |
| 8 | \`report_phase\` | function | bottom-up | Print summary reports and statistics |
| 9 | \`final_phase\` | function | top-down | Final cleanup and simulation-wide reporting |

The function phases before \`run_phase\` all execute at simulation time zero. \`run_phase\` is where simulation time advances. The phases from \`extract_phase\` onward execute at the time \`run_phase\` (and all runtime sub-phases) complete.

### How traversal works

**Top-down** means the test's phase method runs before its children's, which run before their children's. \`build_phase\` must be top-down because a parent creates its children during its own \`build_phase\`: the parent's code must run first for the children to exist at all. \`final_phase\` is also top-down.

**Bottom-up** means children run first and the parent runs last. \`connect_phase\` is bottom-up so that by the time an environment's \`connect_phase\` runs, all of its agents have finished their own \`connect_phase\`, and every component's ports exist before the environment connects them. \`connect_phase\` does not create components, only connects existing ones. The same logic applies to \`end_of_elaboration_phase\`, \`start_of_simulation_phase\`, \`extract_phase\`, \`check_phase\` and \`report_phase\`: children finish first, parents aggregate results last.

> **Quick check:** An environment creates an agent in its \`build_phase\` and tries to connect the agent's monitor analysis port in \`build_phase\`. Why does this fail or misbehave? **Answer:** The environment's \`build_phase\` is the first thing to run; the agent and its monitor do not exist until their own \`build_phase\` callbacks run. Ports and exports are created in each component's \`build_phase\`. Connections must wait for \`connect_phase\`, which runs bottom-up after every component is built.

## Function phases before simulation

### build_phase

\`build_phase\` is the constructor of the testbench hierarchy. Typical work:

- Call \`super.build_phase(phase)\`.
- Get configuration objects or virtual interfaces with \`uvm_config_db#(T)::get(this, "", "name", handle)\`.
- Construct child components with \`type_id::create("name", this)\`.
- Construct objects that live for the whole test (analysis ports, scoreboards' internal queues, coverage objects) with \`type_id::create\` or \`new\`.

The UVM factory is active here: use \`type_id::create\` instead of \`new\` so type and instance overrides can replace the component or object being built.

~~~systemverilog
function void build_phase(uvm_phase phase);
  super.build_phase(phase);          // applies field automation config from config_db
  if (!uvm_config_db#(env_cfg)::get(this, "", "cfg", cfg))
    \`uvm_fatal("NOCFG", "env_cfg was not set for the environment")
  agent = my_agent::type_id::create("agent", this);
  sb    = my_scoreboard::type_id::create("sb", this);
  ap    = new("ap", this);
endfunction
~~~

Calling \`super.build_phase(phase)\` on a \`uvm_component\` runs \`apply_config_settings\`, which applies values previously stored for fields registered with UVM field automation macros. Most components do not rely on that legacy mechanism (they use \`uvm_config_db\` objects or scalars directly), but calling \`super.build_phase\` is still the recommended habit. For components extending a user base class, the base class's \`build_phase\` may do essential work, so always chain to \`super\`.

### connect_phase

\`connect_phase\` wires the topology that \`build_phase\` created:

- Connect TLM ports to exports and implementations: \`monitor.ap.connect(scoreboard.analysis_export)\`.
- Connect a driver's \`seq_item_port\` to the sequencer's \`seq_item_export\`.
- Connect e.g. \`uvm_analysis_port\` to coverage subscribers.
- Assign retrieved configuration handles if they were not set in \`build_phase\`.

Because traversal is bottom-up, an agent's internal monitor-to-sequencer or driver-to-sequencer connections are already in place when the environment's \`connect_phase\` connects the monitor's analysis port to the scoreboard.

### end_of_elaboration_phase and start_of_simulation_phase

\`end_of_elaboration_phase\` is the last chance to validate the constructed topology, print a topology summary, set up default configuration or check that required handles are non-null. \`start_of_simulation_phase\` runs immediately before \`run_phase\` begins; it is the usual place for banners, initial statistics setup, or preparing objects that the run will use.

## Task phases and objections

### run_phase

\`run_phase\` is a task that starts at time zero and runs until simulation ends. Drivers, monitors, bus functional models and sequences all consume time here. Every component's \`run_phase\` runs concurrently: a test, an environment, an agent, a driver and a monitor each have their own \`run_phase\` process.

The critical rule: **simulation cannot end while an objection is raised**, and **if no objection is ever raised during \`run_phase\`, simulation ends immediately after time zero**.

~~~systemverilog
class my_test extends uvm_test;
  \`uvm_component_utils(my_test)
  my_env env;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    env = my_env::type_id::create("env", this);
  endfunction

  task run_phase(uvm_phase phase);
    phase.raise_objection(this);
    // Start stimulus on the agent's sequencer
    my_seq seq = my_seq::type_id::create("seq");
    seq.start(env.agent.sqr);
    // Wait a few cycles for the DUT and monitor to settle
    #100ns;
    phase.drop_objection(this);
  endtask
endclass
~~~

This is the most common UVM test idiom: raise an objection, run sequences, wait a little, drop the objection. When the last objection is dropped, UVM ends \`run_phase\` and moves to \`extract_phase\`. A test that forgets \`phase.raise_objection(this)\` finishes at time zero, and drivers and monitors get no chance to operate. A test that raises an objection and never drops it hangs forever.

Not every component needs objections. Only the test or a sequence controlling the test duration needs them; drivers, monitors and agents just do their jobs whenever they are running, without objections. In fact, a monitor or driver must not hold objections, otherwise their infinite \`forever\` loops would prevent simulation from ending.

### Drain time

Raising an objection prevents the run phase from ending immediately, but what about in-flight activity when the last objection drops? A driver may still be finishing a transfer. \`set_drain_time\` delays the end of the phase after the objection count reaches zero:

~~~systemverilog
task run_phase(uvm_phase phase);
  phase.raise_objection(this);
  ...
  phase.phase_done.set_drain_time(this, 200ns); // let in-flight items drain
  phase.drop_objection(this);
endtask
~~~

Alternatively, simple tests often add an explicit delay (\`#100ns\` or waiting for a "all done" event) before dropping the objection.

### Runtime sub-phases

Between \`start_of_simulation_phase\` and \`run_phase\`, UVM 1.2 defines twelve runtime sub-phases that run in parallel with \`run_phase\` by default in the common domain:

- Reset sequence: \`pre_reset_phase\`, \`reset_phase\`, \`post_reset_phase\`
- Configuration sequence: \`pre_configure_phase\`, \`configure_phase\`, \`post_configure_phase\`
- Main operation: \`pre_main_phase\`, \`main_phase\`, \`post_main_phase\`
- Shutdown sequence: \`pre_shutdown_phase\`, \`shutdown_phase\`, \`post_shutdown_phase\`

These sub-phases run one after another in the order listed, and they consume simulation time just like \`run_phase\`. They are optional: a testbench that only uses \`run_phase\` works fine. They help when a SoC testbench must model a power-on/reset/configure/main/shutdown flow: drivers can use \`reset_phase\` to drive reset, \`configure_phase\` to set up registers, \`main_phase\` to run traffic, and \`shutdown_phase\` to quiesce, while sequences can wait on the corresponding phase state.

A subtlety: in UVM 1.2, simulation finishes when \`run_phase\` and all runtime sub-phases are done. If a testbench uses \`main_phase\` for stimulus, it must raise objections on the \`main_phase\` (the phase handle passed into \`main_phase\`), not only on \`run_phase\`. Objections are per-phase: an objection on \`main_phase\` does not automatically prevent \`run_phase\` from ending until the phase mechanism synchronisation resolves the common domain. Most teams either use \`run_phase\` only or use the runtime sub-phases consistently.

> **Quick check:** A colleague writes all stimulus in \`main_phase\` and raises objections only in \`run_phase\`. Simulation ends before the stimulus runs. Why? **Answer:** \`run_phase\` and the runtime sub-phases are parallel phases in the common domain; objections belong to the specific phase object that the stimulus runs in. Raising only on \`run_phase\` does not keep \`main_phase\` alive, and raising only on \`main_phase\` does not keep \`run_phase\` alive. Put the raise/drop on the phase in which the time-consuming work actually executes.

## End-of-simulation phases

Once all runtime phases with objections have ended:

- \`extract_phase\` (function, bottom-up): extract data from the run, e.g. pop remaining items from queues into local variables, compute statistics.
- \`check_phase\` (function, bottom-up): check invariants. Scoreboards check that expected and actual queues are empty, counters match, no pending transactions remain and error counts are within limits. This is where you use \`uvm_error\` to fail the test.
- \`report_phase\` (function, bottom-up): print the test summary, coverage, counts of transactions checked and errors.
- \`final_phase\` (function, top-down): final reporting and cleanup before the simulator exits.

These phases are functions: they cannot consume time. Do not try to wait for something in \`check_phase\`; anything that has not arrived by the time the last objection dropped is a test failure or requires drain time configured on the phase.

## Starting simulation and debugging phases

The top-level testbench module calls \`run_test()\` inside the initial block:

~~~systemverilog
module tb_top;
  import uvm_pkg::*;
  \`include "uvm_macros.svh"

  initial begin
    run_test();   // test selected with +UVM_TESTNAME=<test class name>
  end
endmodule
~~~

\`run_test()\` with no argument reads \`+UVM_TESTNAME=...\` from the command line, creates the named test class through the factory and starts the phase schedule. \`run_test("my_test")\` hardcodes the default test name, which command-line \`+UVM_TESTNAME\` can still override.

Useful command-line debug switches:

- \`+UVM_TESTNAME=my_test\` selects the test class to run.
- \`+UVM_PHASE_TRACE\` prints each phase transition and traversal.
- \`+UVM_OBJECTION_TRACE\` prints objections raised and dropped with object names and counts.
- \`+UVM_VERBOSITY=UVM_HIGH\` (or \`+UVM_VERBOSITY=UVM_FULL\`) increases message verbosity.
- \`+UVM_CONFIG_DB_TRACE\` prints \`uvm_config_db\` sets and gets.
- \`+UVM_TIMEOUT=10ms,NO\` overrides the global timeout (the default timeout is set in \`uvm_root\`; without an objection change, the simulator reports a phase timeout at 9200s in UVM 1.2, but a testbench should set a realistic timeout).

A quick sanity print in a test's \`build_phase\` and \`connect_phase\` with \`$display\` or \`uvm_info\` often shows a wrong phase order immediately.

## Common beginner mistakes

1. **Creating child components in \`connect_phase\` instead of \`build_phase\`.** A child created after the build phase never participates in the build traversal, so its own \`build_phase\` is not called by UVM (unless you call it manually), its ports are missing, and factory overrides applied before simulation may not reach it. Create everything in \`build_phase\`.
2. **Connecting ports in \`build_phase\`.** The target component's ports and exports do not exist until its \`build_phase\` has run. Connect in \`connect_phase\`.
3. **Forgetting \`phase.raise_objection(this)\` in the test's \`run_phase\`.** Simulation ends at time zero; waveforms contain no activity and sequences never complete. Raise the objection before starting stimulus and drop it after the stimulus and drain wait finish.
4. **Raising an objection and never dropping it.** The run phase never ends and the test hangs until the global timeout or forever. Every raise needs a matching drop on every path, including error paths; consider \`uvm_objection\` drain time or a watchdog.
5. **Holding objections in drivers or monitors.** Components with infinite \`forever\` loops must not raise objections, or simulation never ends. Only controlling tests or sequences should hold objections.
6. **Raising an objection in \`build_phase\` or as a persistent setting.** Objections are phase state with a lifetime tied to the run; raise in the task phase where the work happens. (UVM 1.2 allows raising from \`start_of_simulation_phase\` for "always-on" testbenches, but it must be paired with a drop somewhere; use with care.)
7. **Not calling \`super.build_phase(phase)\`.** For components extending a user base class, skipping \`super\` skips the parent's setup. For direct \`uvm_component\` children it skips automatic field configuration; habitually calling it avoids subtle failures when base classes gain setup code.
8. **Treating \`check_phase\` as a task or waiting in it.** \`check_phase\` is a function; any time-consuming check belongs in \`run_phase\` before objections drop. End-of-test checks that need "one more cycle" must use drain time or a deliberate wait earlier.
9. **Mixing \`run_phase\` and runtime sub-phases incorrectly.** If stimulus is in \`main_phase\`, objections must be on \`main_phase\`. Also, the sub-phases run concurrently with \`run_phase\`, so a driver using \`run_phase\` starts at time zero while a test using \`reset_phase\` may expect reset first.
10. **Relying on \`extract_phase\` to modify what the scoreboard checks.** \`extract_phase\` runs bottom-up; a scoreboard may already have checked things earlier or a parent may aggregate in \`report_phase\`. Do the checking in \`check_phase\` and only aggregate/print in \`report_phase\`.

## Practice exercises

### Exercise 1: Trace the phase order

Create a testbench with a test, an environment and one agent, each overriding \`build_phase\`, \`connect_phase\`, \`end_of_elaboration_phase\`, \`start_of_simulation_phase\`, \`run_phase\`, \`extract_phase\`, \`check_phase\`, \`report_phase\` and \`final_phase\`, printing their name and the phase name. Run with and without \`+UVM_PHASE_TRACE\`. Write down the observed order and explain why \`build_phase\` is top-down and \`connect_phase\` is bottom-up.

Hint: call \`$display("%s : %s", get_full_name(), phase.get_name());\` or \`uvm_info\` with the phase name. Expect test-build, env-build, agent-build, then agent-connect, env-connect, test-connect.

**Worked solution outline:** For each phase, implement the matching function/task signature (\`function void build_phase(uvm_phase phase)\`, \`task run_phase(uvm_phase phase)\`, etc.), call \`super\` in function phases, print with \`get_full_name()\` and \`phase.get_name()\`, and raise/drop an objection around a short delay in the test's \`run_phase\`. The output shows build top-down, connect/end_of_elaboration/start_of_simulation bottom-up, all run_phase processes starting concurrently, and extract/check/report bottom-up followed by final top-down.

### Exercise 2: Missing objection and hang

Take the running example and make two broken copies: (a) remove \`phase.raise_objection(this)\` but keep the delay and stimulus; (b) raise the objection and comment out the drop. Run both with a short simulator timeout (or \`+UVM_TIMEOUT=1ms,NO\`). Observe the output of (a) (ends at time zero, or UVM reports "no objections raised") and (b) (timeout or hang). Fix (b) by using a fork/join_any with a watchdog or by ensuring the drop always executes. Then add \`+UVM_OBJECTION_TRACE\` and interpret its output.

Hint: in (a), monitors and drivers may print their start-up messages at time zero but no transactions complete. In (b), \`+UVM_OBJECTION_TRACE\` shows the outstanding objection whose count never returns to zero.

**Worked solution outline:** Write the test's run_phase with an explicit objection and a bounded wait: \`phase.raise_objection(this); fork begin ... stimulus ... end join_any disable fork; phase.drop_objection(this);\`. Use \`+UVM_TIMEOUT=1ms,NO\` to make a hang visible quickly. Check the simulator's exit status and UVM report summary \`UVM_ERROR\` count for the timeout.

### Exercise 3: Runtime sub-phases

Convert a simple test that performs reset, configuration and data transfer in \`run_phase\` to use \`reset_phase\`, \`configure_phase\` and \`main_phase\` (keeping \`run_phase\` empty or minimal). Raise objections on the phase used and observe the phase order with \`+UVM_PHASE_TRACE\`. Then move the stimulus back to \`run_phase\` and compare.

Hint: implement \`task reset_phase(uvm_phase phase)\` with \`phase.raise_objection(this)\`, drive reset for a few cycles, drop; \`configure_phase\` writes configuration registers through a sequence; \`main_phase\` runs random traffic. Remember \`pre_*\` phases are rarely overridden.

**Worked solution outline:** In the test class, add the three task phases; each raises its own objection at the start and drops it at the end. A driver that runs a forever loop in \`run_phase\` is fine because it has no objection. Sequence \`reset_phase\` reset activity before \`configure_phase\` starts because the runtime sub-phases execute in sequence. Confirm the printed trace shows reset-phase before configure-phase before main-phase, and that monitor and scoreboard see all transactions regardless of which sub-phase produced them.

## Summary

- UVM 1.2 runs all function and task phases in a fixed order: build, connect, end_of_elaboration, start_of_simulation, run (with optional runtime sub-phases), extract, check, report, final.
- \`build_phase\`, \`connect_phase\`, \`end_of_elaboration_phase\`, \`start_of_simulation_phase\`, \`extract_phase\`, \`check_phase\`, \`report_phase\` and \`final_phase\` are zero-time functions; \`run_phase\` and the twelve runtime sub-phases are time-consuming tasks.
- Traversal is top-down for \`build_phase\` and \`final_phase\`, and bottom-up for connect, end_of_elaboration, start_of_simulation, extract, check and report.
- Create children and get configuration in \`build_phase\`; connect ports and exports in \`connect_phase\`; validate topology in \`end_of_elaboration_phase\`.
- Call \`super.build_phase(phase)\` so base classes and automatic field configuration run.
- Simulation time advances only while an objection is raised; a test's \`run_phase\` without \`phase.raise_objection(this)\` ends at time zero, and a never-dropped objection hangs the run.
- Drain time (\`phase.phase_done.set_drain_time\`) or an explicit final delay lets in-flight activity finish before the phase ends.
- Runtime sub-phases (pre_reset/reset/post_reset through shutdown) run in order and in parallel with \`run_phase\`; objections must be raised on the phase where the work runs.
- \`run_test()\` starts phasing and selects the test via \`+UVM_TESTNAME\`; \`+UVM_PHASE_TRACE\`, \`+UVM_OBJECTION_TRACE\`, \`+UVM_CONFIG_DB_TRACE\` and \`+UVM_TIMEOUT\` are the first debugging tools to reach for.

## Interview questions & answers

**Q1. List the UVM 1.2 function phases in order and say what each is for.**

**A:** \`build_phase\` creates the component hierarchy and configuration; \`connect_phase\` connects TLM ports and exports; \`end_of_elaboration_phase\` performs final topology checks and setup; \`start_of_simulation_phase\` prepares for the run (banners, initial settings); \`extract_phase\` gathers end-of-run data; \`check_phase\` performs end-of-test checks and reports errors; \`report_phase\` prints summaries; \`final_phase\` performs final cleanup and top-level reporting. All are functions and consume no simulation time.

**Q2. Why is \`build_phase\` top-down while \`connect_phase\` is bottom-up?**

**A:** A parent must create its children before the children's \`build_phase\` can run, so build is top-down. Connections need the ports and exports of children to exist; running children's \`connect_phase\` first (bottom-up) guarantees every lower-level component has finished its own internal connections before a parent connects across components. Also, an environment's \`connect_phase\` runs after its agents' internal connections are made.

**Q3. What happens if a test's \`run_phase\` never raises an objection?**

**A:** UVM ends \`run_phase\` at time zero because no component is holding it open. The test jumps to \`extract_phase\`/\`check_phase\`/\`report_phase\`, simulation terminates at time zero, and no time-consuming stimulus, driver activity or monitoring occurs. In UVM 1.2 the simulator may report that no objections were raised.

**Q4. What is the role of \`super.build_phase(phase)\`?**

**A:** In \`uvm_component\`, the base \`build_phase\` applies configuration settings stored for fields registered through field automation (via \`apply_config_settings\`). For components extending a user base class, \`super.build_phase\` runs the base class's setup. If a derived component overrides \`build_phase\` and does not call \`super.build_phase\`, the base behaviour is skipped.

**Q5. What are the UVM runtime sub-phases and when would you use them?**

**A:** \`pre_reset_phase\`, \`reset_phase\`, \`post_reset_phase\`, \`pre_configure_phase\`, \`configure_phase\`, \`post_configure_phase\`, \`pre_main_phase\`, \`main_phase\`, \`post_main_phase\`, \`pre_shutdown_phase\`, \`shutdown_phase\` and \`post_shutdown_phase\`. They execute in order alongside \`run_phase\` and are used by system-level testbenches to coordinate reset, configuration, main operation and shutdown phases across components. Simple block-level testbenches usually just use \`run_phase\`.

**Q6. Where do objections belong, and why must drivers and monitors not raise them?**

**A:** Only controlling tests or sequences should raise and drop objections, on the specific phase running the stimulus. A driver or monitor typically runs a \`forever\` loop for the whole simulation; an objection held there would never be dropped, so the run phase would never end. They just do work whenever active.

**Q7. What is drain time and how is it configured?**

**A:** When the last objection on a phase is dropped, UVM still waits for the phase's drain time before ending the phase. Drain time is set with \`phase.phase_done.set_drain_time(this, delay)\` (or the UVM command-line \`+UVM_DRAIN_TIME\` for the run phase). It lets in-flight items complete and avoids cutting off the tail of a test.

**Q8. In which phase does a scoreboard's end-of-test check run, and why not in \`report_phase\`?**

**A:** In \`check_phase\`, which is a function phase meant for end-of-test checks (empty queues, matching counts, no pending transactions) and which runs bottom-up so children verify before parents aggregate. \`report_phase\` is for reporting and printing summaries after checking; errors should be raised in \`check_phase\` (or earlier).

**Q9. What does \`run_test()\` do and how is the test selected?**

**A:** \`run_test()\` is called from the top-level testbench module and starts the UVM phasing. With no argument (or \`run_test("")\`), it creates the test named by the \`+UVM_TESTNAME=<name>\` command-line plusarg through the factory and runs the phases. \`run_test("my_test")\` sets a default test name that \`+UVM_TESTNAME\` can override. The test class must be registered with the factory (\`uvm_component_utils\`).

**Q10. How would you debug a test that hangs or ends too early?**

**A:** Run with \`+UVM_PHASE_TRACE\` to see which phase is active and whether a phase never transitions, and \`+UVM_OBJECTION_TRACE\` to see outstanding objections and who raised them. Check for a missing \`drop_objection\` or an objection on a different phase. Use \`+UVM_TIMEOUT=<time>,NO\` to convert hangs into a UVM timeout error. If the test ends at time zero, look for a missing \`raise_objection\` in the test's \`run_phase\`. \`+UVM_CONFIG_DB_TRACE\` helps find configuration problems causing early \`uvm_fatal\` exits.

**Q11. Which phases can consume simulation time?**

**A:** \`run_phase\` and the twelve runtime sub-phases (pre_reset_phase, reset_phase, post_reset_phase, pre_configure_phase, configure_phase, post_configure_phase, pre_main_phase, main_phase, post_main_phase, pre_shutdown_phase, shutdown_phase, post_shutdown_phase) are task phases. All other phases are functions and execute in zero time.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - phasing, objections, and the phase schedule.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference* - \`uvm_phase\`, \`uvm_component\`, \`uvm_root\`, \`uvm_objection\` and the runtime sub-phase classes.
- IEEE 1800-2017 SystemVerilog LRM - \`fork\`/\`join\`, tasks and functions used in phase implementations.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - UVM phasing chapter.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['oop-concepts', 'uvm-reporting-callbacks'],
      outcomes: [
        'Order all UVM 1.2 function and task phases and classify their traversal direction',
        'Create a component hierarchy in build_phase and connect ports and exports in connect_phase',
        'Use objections, drain time and delays so a test neither ends at time zero nor hangs',
        'Explain and apply the runtime sub-phases when a testbench needs reset/configure/main/shutdown structure',
        'Debug phase problems with UVM_TESTNAME, UVM_PHASE_TRACE, UVM_OBJECTION_TRACE and UVM_TIMEOUT'
      ],
      glossary: [
        { term: 'Function phase', definition: 'A zero-time phase implemented as a function, used for build, connect, elaboration, simulation start, extract, check, report and final.' },
        { term: 'Task phase', definition: 'A time-consuming phase implemented as a task: run_phase and the runtime sub-phases such as reset_phase, main_phase and shutdown_phase.' },
        { term: 'Top-down traversal', definition: 'Phase execution order where the parent component runs before its children, used by build_phase and final_phase.' },
        { term: 'Bottom-up traversal', definition: 'Phase execution order where children run before their parent, used by connect_phase, end_of_elaboration_phase, start_of_simulation_phase, extract_phase, check_phase and report_phase.' },
        { term: 'Objection', definition: 'A reference-counted claim raised on a phase with raise_objection and released with drop_objection; a phase with a non-zero objection count cannot end.' },
        { term: 'Drain time', definition: 'Extra time a phase waits after its last objection is dropped before ending, configured with phase.phase_done.set_drain_time.' },
        { term: 'Runtime sub-phases', definition: 'Twelve task sub-phases in UVM 1.2 running in order (pre_reset through post_shutdown) alongside run_phase.' },
        { term: 'run_test()', definition: 'Top-level call that starts the UVM phase schedule and creates the test selected by +UVM_TESTNAME or an argument.' }
      ],
      quiz: [
        {
          id: 'uvm-phases-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which phase runs first after the UVM test object is created?',
          options: ['connect_phase', 'build_phase', 'run_phase', 'end_of_elaboration_phase'],
          answer: 1,
          explanation: 'build_phase is the first phase. It runs top-down to create the component hierarchy; connect_phase follows bottom-up.'
        },
        {
          id: 'uvm-phases-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'In which phase should an environment call monitor.ap.connect(scoreboard.analysis_export)?',
          options: ['build_phase', 'connect_phase', 'start_of_simulation_phase', 'check_phase'],
          answer: 1,
          explanation: 'Ports and exports are created in build_phase and must be connected in connect_phase, which runs bottom-up after every component has been built.'
        },
        {
          id: 'uvm-phases-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A test writes all its stimulus in run_phase(starting with phase.raise_objection(this)) but simulation finishes before any stimulus executes. Which is the most likely cause?',
          options: [
            'The test forgot to call super.build_phase(phase)',
            'The stimulus is inside a sequence started with seq.start(sequencer) without calling set_starting_phase, or more likely the objection was raised on the wrong phase object or dropped before the sequence runs',
            'run_phase cannot raise objections in UVM 1.2',
            'The monitor holds an objection in its forever loop'
          ],
          answer: 1,
          explanation: 'Simulation ends early when no objection is held on the active phase. Common causes are raising on a different phase (for example main_phase while running in a sub-phase), dropping the objection before the sequence completes, or using a runtime sub-phase while keeping the raise on run_phase. (Explicitly passing the phase or raising the objection for the same phase object that runs the work fixes it.)'
        },
        {
          id: 'uvm-phases-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'connect_phase executes bottom-up: child components finish their connect_phase before their parent environment runs its connect_phase.',
          answer: 'True',
          explanation: 'connect_phase is bottom-up so that all children have finished their internal connections before a parent connects components together.'
        },
        {
          id: 'uvm-phases-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain why a driver or monitor should not raise objections, and how drain time solves the end-of-test problem without putting objections in drivers.',
          answer: 'A driver or monitor typically runs an infinite loop for the whole simulation, so an objection raised there would never be dropped and the run phase would never end. Only the controlling test or sequence raises objections for the duration of the stimulus. When the last objection drops, drain time (set with phase.phase_done.set_drain_time(this, delay)) keeps the phase alive for a bounded extra interval so in-flight items and final bus cycles can finish and be observed before simulation moves to extract/check/report phases.',
          explanation: 'Objections define the test duration; infinite-loop components must stay objection-free. Drain time gives deterministic tail time after the stimulus objection is released.'
        }
      ],
      labs: [
        {
          id: 'uvm-phases-lab1',
          title: 'Phase trace and order verification across test, env, agent and driver',
          prompt: 'Build a testbench with a uvm_test, uvm_env, uvm_agent, a driver-like component with a forever run loop and a monitor-like component, each overriding the relevant phases and printing their full name and phase name. Run it with +UVM_PHASE_TRACE and +UVM_OBJECTION_TRACE. Verify the printed order matches UVM 1.2 traversal rules and that the test ends only after the objection is dropped and the drain delay elapses.',
          expectedOutcome: 'Output shows build_phase top-down, connect_phase/end_of_elaboration/start_of_simulation bottom-up, all run_phase processes starting concurrently, extract/check/report bottom-up, final top-down, and the objection trace showing the test raise and drop.',
          solutionOutline: 'Create tb_top importing uvm_pkg and calling run_test(). Each component prints phase name in each overridden phase, calling super in function phases. Test run_phase raises an objection, starts a simple sequence or waits a fixed number of clocks, sets drain time, drops the objection. Driver and monitor run forever without objections. Compare the simulator log against the phase schedule table.',
          rubric: [
            { criterion: 'All components implement correct phase signatures and call super where required', weight: 20 },
            { criterion: 'Observed build top-down and connect bottom-up order is documented and correct', weight: 25 },
            { criterion: 'Objection lifecycle is correct and simulation ends cleanly without hanging or ending at time zero', weight: 25 },
            { criterion: 'Driver and monitor run forever without holding objections', weight: 15 },
            { criterion: 'Logs from UVM_PHASE_TRACE and UVM_OBJECTION_TRACE are captured and interpreted', weight: 15 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        },
        {
          id: 'uvm-phases-lab2',
          title: 'Debug a missing objection and an undropped objection; convert to runtime sub-phases',
          prompt: 'Create two broken variants of a test: one with no raise_objection in run_phase and one that raises but never drops. Run each with +UVM_TIMEOUT=1ms,NO and +UVM_OBJECTION_TRACE and diagnose the symptom. Fix both. Then refactor the test to perform reset driving in reset_phase, register configuration in configure_phase, and traffic in main_phase, raising objections on the appropriate phases, and show that all traffic still completes in order.',
          expectedOutcome: 'Broken variant A ends at time zero with no stimulus; variant B hits the UVM timeout; fixed variant runs to completion; refactored variant shows reset_phase then configure_phase then main_phase in +UVM_PHASE_TRACE with complete traffic and clean end-of-test report.',
          solutionOutline: 'Variant A: remove raise_objection and observe time-zero finish. Variant B: raise without drop and add +UVM_TIMEOUT=1ms,NO; the objection trace shows the outstanding objection. Fixed variant: raise before stimulus, fork/join_any with a watchdog, always drop in the main path. Refactor: implement task reset_phase, configure_phase, main_phase each with raise/drop; drive reset in reset_phase, write registers in configure_phase, run traffic in main_phase; verify order in phase trace.',
          rubric: [
            { criterion: 'Both broken variants reproduced and diagnosed correctly from UVM logs', weight: 25 },
            { criterion: 'Fixed test ends cleanly with all checks passing', weight: 20 },
            { criterion: 'Runtime sub-phase refactor uses correct task phase signatures and objections on the active phase', weight: 30 },
            { criterion: 'Order of reset, configure and main activity is verified from logs and scoreboard', weight: 25 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        }
      ],
      examples: [
        {
          id: 'uvm-phases-ex1',
          title: 'Test with build/connect phases, objections and a run_phase stimulus sequence',
          language: 'uvm',
          notes: 'The example assumes classes my_env, my_agent, my_seq and testbench module tb_top exist elsewhere in the project. It compiles against UVM 1.2.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Environment and agent print build and connect messages in traversal order; sequence runs to completion; simulation ends after the objection drops plus drain time; UVM report summary shows zero errors and time greater than zero.'
        }
      ],
      references: [
        { title: 'Universal Verification Methodology (UVM) 1.2 User\'s Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, kind: 'standard' }
      ],
      sources: [
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' },
        { url: 'https://www.accellera.org/images/downloads/standards/uvm/uvm_users_guide_1.2.pdf', licence: 'Accellera UVM 1.2 User Guide (paraphrased)', accessed: '2026-12-28', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['uvm', 'phases', 'objections', 'build_phase', 'connect_phase', 'run_phase', 'drain-time', 'runtime-sub-phases']
    }
  },
  {
    slug: 'uvm-sequencer',
    name: 'UVM Sequencer',
    difficulty: 'intermediate',
    estimatedMinutes: 40,
    summary: 'How a UVM sequencer arbitrates and routes sequence items to drivers: uvm_sequencer#(REQ,RSP), the seq_item_export pull path, get_next_item/item_done vs get/put/peek, arbitration modes (FIFO, weighted, random, strict, user), lock and grab, p_sequencer, sequence priority and response routing.',
    keyConcepts: [
      'uvm_sequencer#(REQ,RSP) extends uvm_sequencer_param_base and exposes seq_item_export',
      'Driver connects seq_item_port.connect(sequencer.seq_item_export)',
      'Pull-model API: get_next_item, item_done, try_next_item, get, peek, put',
      'Arbitration modes: UVM_SEQ_ARB_FIFO, UVM_SEQ_ARB_WEIGHTED, UVM_SEQ_ARB_RANDOM, UVM_SEQ_ARB_STRICT_FIFO, UVM_SEQ_ARB_STRICT_RANDOM, UVM_SEQ_ARB_USER',
      'set_arbitration, start_priority and per-sequence priority',
      'lock/grab and unlock/ungrab for exclusive sequencer access',
      'p_sequencer and uvm_declare_p_sequencer',
      'Response routing: put_response/get_response, response queues, item_done with RSP',
      'Common sequencer errors and how to debug them'
    ],
    body: `## Overview

A **sequencer** is the traffic controller between sequences (which decide *what* transactions to do) and a driver (which decides *how* to drive pins). It does not drive signals itself and it does not decide stimulus content; it accepts sequence items from one or more running sequences, arbitrates between them, hands the winning item to the driver through a TLM pull port, and routes responses back to the sequence that sent the item.

In UVM 1.2 the sequencer class is \`uvm_sequencer#(REQ,RSP)\`, derived from \`uvm_sequencer_param_base#(REQ,RSP)\` and ultimately from \`uvm_sequencer_base\`. The parameterised type must match the driver's \`uvm_driver#(REQ,RSP)\` item type, otherwise the port-to-export connection has incompatible types and does not compile. Understanding the sequencer's arbitration, locking and response behaviour lets you build agents that are deterministic under debug, fair under load, and free of hangs.

## What you'll learn

- Describe the sequencer's role and draw the sequence -> sequencer -> driver data path.
- Name the ports and exports involved in the sequence-driver connection and how they are connected.
- Use \`get_next_item\`/\`item_done\` versus \`get\`/\`put\` and explain the difference in driver code.
- List all six arbitration modes and explain when weighted, strict or custom arbitration is useful.
- Use \`set_arbitration\`, sequence priority and \`lock\`/\`grab\` to control which sequence owns the bus.
- Access a derived sequencer's fields from a sequence using \`p_sequencer\` and \`uvm_declare_p_sequencer\`.
- Explain how responses are routed back to sequences and the difference between \`item_done(rsp)\` and \`put_response\`.
- Recognise and fix the common sequencer bugs: two drivers on one export, double \`item_done\`, missing \`item_done\`, unmatched parameters and port connection mistakes.

## Getting the most out of this lesson

The sequencer is best understood as a **server with a queue of clients**. Each sequence that wants to send an item joins the client list, offers its item, and waits until the sequencer grants it. The driver repeatedly asks the sequencer for "the next item" and acknowledges each one when done. Every rule in the class exists to answer one question: which waiting sequence gets the driver next, and how does the driver know when it may ask again?

## The sequencer's position in an agent

In the standard agent the pieces connect like this:

~~~text
   sequence(s)                sequencer                     driver
  +-----------+  start_item +-----------+  get_next_item   +----------+
  | my_seq    |------------>| my_sequencer|---------------->| my_driver|
  | (body)    |  finish_item| seq_item_   |  item_done       | (run_    |
  |           |<------------| export      |<-----------------|  phase)  |
  +-----------+  responses  +-----------+                  +----------+
                                                                |
                                                                v
                                                          virtual interface
                                                                |
                                                                v
                                                              DUT
~~~

- The **sequence** creates an item (\`REQ\`), randomises it, calls \`start_item(item)\` and \`finish_item(item)\`. \`finish_item\` blocks until the driver calls \`item_done\`.
- The **sequencer** owns \`seq_item_export\`, an implementation of the sequence-item pull interface that the driver's \`seq_item_port\` connects to. The sequencer holds the arbitration state, the lock/grant state and the response routing state.
- The **driver** calls \`seq_item_port.get_next_item(req)\`, drives the item on the interface, then calls \`seq_item_port.item_done()\` (or \`item_done(rsp)\`).

### Declaration and connection

~~~systemverilog
class my_item extends uvm_sequence_item;
  rand bit [31:0] addr;
  rand bit [31:0] data;
  rand bit        write;
  bit [1:0]       resp;
  \`uvm_object_utils_begin(my_item)
    \`uvm_field_int(addr, UVM_ALL_ON)
    \`uvm_field_int(data, UVM_ALL_ON)
    \`uvm_field_int(write, UVM_ALL_ON)
    \`uvm_field_int(resp, UVM_ALL_ON)
  \`uvm_object_utils_end
  function new(string name = "my_item"); super.new(name); endfunction
endclass

typedef uvm_sequencer #(my_item) my_sequencer;

class my_driver extends uvm_driver #(my_item);
  \`uvm_component_utils(my_driver)
  function new(string name, uvm_component parent); super.new(name, parent); endfunction
  // ...
endclass

class my_agent extends uvm_agent;
  \`uvm_component_utils(my_agent)
  my_sequencer sqr;
  my_driver    drv;
  function build_phase(uvm_phase phase);
    super.build_phase(phase);
    sqr = my_sequencer::type_id::create("sqr", this);
    drv = my_driver::type_id::create("drv", this);
  endfunction
  function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    drv.seq_item_port.connect(sqr.seq_item_export);
  endfunction
endclass
~~~

The parameter \`REQ\` of the driver and the sequencer must be the same type (\`my_item\` above). If the driver declares \`uvm_driver#(other_item)\` the \`connect\` call fails at compile time because \`uvm_seq_item_pull_port#(other_item, other_item)\` and \`uvm_seq_item_pull_imp#(my_item, my_item)\` are different types.

Note that a sequencer is a parameterised component. It is registered with the factory using \`uvm_component_param_utils\` if you use a \`typedef\`; the classes in the UVM library provide \`uvm_sequencer\` with a default \`uvm_sequence_item\` parameter for untyped use, but typed sequencers are strongly recommended because they catch type mismatches early.

> **Quick check:** Which component owns \`seq_item_export\`, and which owns \`seq_item_port\`? **Answer:** The sequencer owns \`seq_item_export\` (the implementation that receives requests from sequences and talks to the driver), and the driver owns \`seq_item_port\` (the port through which it pulls items and reports completion). The agent's \`connect_phase\` connects \`drv.seq_item_port.connect(sqr.seq_item_export)\`.

## The pull API between driver and sequencer

UVM provides two flavours of the driver-side pull API. They are implemented through the same port and differ in how completion is signalled.

### get_next_item / item_done

This is the most common pattern:

~~~systemverilog
task run_phase(uvm_phase phase);
  my_item req;
  forever begin
    seq_item_port.get_next_item(req);   // blocks until an item is granted
    drive_item(req);                    // consume simulation time driving pins
    seq_item_port.item_done();          // release the sequencer for the next item
  end
endtask
~~~

- \`get_next_item(req)\` blocks until the sequencer grants an item to this driver. Only one item per sequencer is "active" at a time.
- \`item_done()\` tells the sequencer the current item is complete. That unblocks the sequence's \`finish_item\`, which may then return, randomise its next item and request again.
- \`item_done(rsp)\` also sends a response item back into the sequencer's response path for the sequence.

### get / put (or peek)

The \`get\`/\`put\` pair is another valid pattern:

- \`get(req)\` obtains the item (like \`get_next_item\`).
- \`put(rsp)\` signals completion and may supply a response item.
- \`peek(req)\` looks at the item without removing it.

Drivers should use either \`get_next_item\`/\`item_done\` or \`get\`/\`put\` consistently; mixing them confuses the sequencer's state. \`try_next_item(req)\` is a non-blocking variant of \`get_next_item\` that returns immediately with \`req == null\` if no sequence has an item ready; it is useful in drivers that must also service other events (for example a periodic keepalive or a reset check) in the same loop.

> **Quick check:** A driver calls \`get_next_item(req)\` and drives the item, but forgets to call \`item_done()\`. What happens? **Answer:** The sequence's \`finish_item\` never returns, the driver never asks for another item, and the sequencer keeps the item marked active. Traffic stalls after the first item (and the test's objection may never drop, so the simulation hangs until timeout).

## Arbitration: who goes next

A sequencer can serve many sequences concurrently. Each sequence that has reached \`finish_item\` (after \`start_item\`) is a *requesting sequence* waiting for the driver. The sequencer picks one request at a time. The arbitration mode controls how the pick is made:

| Mode | Selection rule |
|---|---|
| \`UVM_SEQ_ARB_FIFO\` | First come, first served, regardless of priority (default) |
| \`UVM_SEQ_ARB_WEIGHTED\` | Random weighted selection among requesting sequences |
| \`UVM_SEQ_ARB_RANDOM\` | Random selection with equal weight |
| \`UVM_SEQ_ARB_STRICT_FIFO\` | Highest priority first; among equal priorities, FIFO order |
| \`UVM_SEQ_ARB_STRICT_RANDOM\` | Highest priority first; among equal priorities, random |
| \`UVM_SEQ_ARB_USER\` | User-defined arbitration callback |

Set the mode on the sequencer with \`sqr.set_arbitration(UVM_SEQ_ARB_WEIGHTED)\`; read it back with \`get_arbitration()\`. Sequence priority is set when the sequence is started:

~~~systemverilog
seq.start(sqr, null, 100);   // priority 100 (higher value = higher priority in strict modes)
~~~

In FIFO mode the priority argument does not change the order; in strict modes the highest-priority waiting sequence wins. In weighted mode each sequence has a weight used by the random selection (the weight is derived from the sequence object's priority field; the UVM reference explains the exact weighting). In practice FIFO is used for normal tests, strict modes for latency-critical control traffic, and weighted/random modes for stress tests where fairness matters more than determinism.

### lock and grab

Some sequences need the bus to themselves for several items (for example a multi-beat atomic configuration or a back-to-back register update that must not be interleaved with other traffic). For that, the sequencer offers:

- \`seq.lock(sequencer)\` / \`seq.unlock(sequencer)\`: the sequence waits for its turn and then exclusively owns the sequencer until it unlocks. Items from other sequences wait.
- \`seq.grab(sequencer)\` / \`seq.ungrab(sequencer)\`: like \`lock\`, but takes priority immediately: the sequencer stops granting other sequences at the next opportunity (after the current item's \`item_done\`), even if other sequences are already waiting.

A lock or grab is acquired *inside* the sequence's body before the items that need exclusivity:

~~~systemverilog
task body();
  lock(m_sequencer);
  start_item(item1); item1.addr = 'h10; item1.write = 1; item1.data = 'h1; finish_item(item1);
  start_item(item2); item2.addr = 'h14; item2.write = 1; item2.data = 'h2; finish_item(item2);
  unlock(m_sequencer);
endtask
~~~

Misuse of \`lock\`/\`ungrab\` is a classic deadlock source: a sequence that grabs the sequencer and then waits for a response that can only be produced by a different sequence, or that forgets to unlock before an exception/disable, leaves the sequencer permanently locked. Use \`fork ... join_none\` carefully so the unlocking code always runs.

## p_sequencer: accessing the derived sequencer

Inside a sequence, \`m_sequencer\` is typed as the base \`uvm_sequencer_base\` and only offers generic operations. To reach the fields of your typed sequencer (configuration, virtual interfaces, sub-sequencer handles for a virtual sequencer), declare a typed handle:

~~~systemverilog
class my_sequencer extends uvm_sequencer #(my_item);
  \`uvm_component_utils(my_sequencer)
  int unsigned timeout_cycles = 100;
  function new(string name, uvm_component parent); super.new(name, parent); endfunction
endclass

class my_seq extends uvm_sequence #(my_item);
  \`uvm_object_utils(my_seq)
  \`uvm_declare_p_sequencer(my_sequencer)
  function new(string name = "my_seq"); super.new(name); endfunction
  task body();
    my_item req = my_item::type_id::create("req");
    start_item(req);
    if (!req.randomize()) \`uvm_error("SEQ", "Randomisation failed")
    finish_item(req);
    // Access the derived sequencer through p_sequencer
    \`uvm_info("SEQ", $sformatf("sent to sequencer with timeout %0d", p_sequencer.timeout_cycles), UVM_HIGH)
  endtask
endclass
~~~

The macro \`uvm_declare_p_sequencer(my_sequencer)\` declares a member \`p_sequencer\` of the given type and sets it in \`pre_start\` via a cast of \`m_sequencer\`. If the sequence is started on a sequencer that is not of that type, the cast fails with a UVM error. For virtual sequences, the sequence is started on a virtual sequencer and \`p_sequencer\` gives access to the real sequencers held inside it.

> **Quick check:** A sequence declares \`uvm_declare_p_sequencer(virtual_sequencer)\` but the test calls \`seq.start(env.agent.sqr)\`. What happens? **Answer:** \`pre_start\` tries to cast the actual sequencer (\`env.agent.sqr\`, the agent's typed sequencer) to \`virtual_sequencer\` and fails, producing a UVM error/fatal about the cast. Virtual sequences must be started on the virtual sequencer that contains handles to the real sequencers.

## Responses: returning data to sequences

Many drivers need to send information back to the sequence: read data, response codes, completion timestamps. There are two mechanisms.

### item_done(rsp) — simple direct response

If the driver calls \`seq_item_port.item_done(rsp)\` with a response item, UVM routes \`rsp\` back to the sequence that sent the request. The sequence collects it with \`get_response(rsp)\`:

~~~systemverilog
// In the driver after driving the request:
rsp = my_item::type_id::create("rsp");
rsp.set_id_info(req);       // copy sequence_id and transaction_id from request
rsp.data = read_value;
seq_item_port.item_done(rsp);

// In the sequence after finish_item(req):
my_item rsp;
get_response(rsp);          // blocks until the response arrives
\`uvm_info("SEQ", $sformatf("got response %0h", rsp.data), UVM_MEDIUM)
~~~

The response queue on the sequencer can be configured with \`set_response_queue_depth(n)\` on the sequence or sequencer; by default the depth is 8. \`set_response_queue_error_report_disabled(1)\` turns off the error when the queue overflows. \`use_response_handler(1)\` (set on the sequence) invokes the sequence's \`response_handler(rsp)\` callback for each response instead of buffering them, and \`get_response(rsp, match)\` can match responses by transaction ID.

### put_response / put(rsp)

A driver can also send a response asynchronously with \`seq_item_port.put(rsp)\` (or the sequencer's \`put_response(rsp)\` on the sequence's behalf in code that has the sequence handle). This is used when the driver completes a later and wants to respond without holding the item active, or when one request produces multiple responses. In that case the response's sequence and transaction IDs must be set (via \`set_id_info(req)\` or \`set_sequence_id()\`/\`set_transaction_id()\`) so UVM can route it to the right sequence.

The \`uvm_driver\` also has an analysis port \`rsp_port\` for broadcasting responses to any subscriber; this is separate from the sequencer's response routing. Most drivers should just use \`item_done(rsp)\` and let the sequence call \`get_response\`.

### set_id_info and response routing

\`set_id_info(req)\` copies the request's sequence identifier and transaction identifier into the response. Without it, a response sent through \`put_response\` cannot be matched to the sequence and UVM reports an orphan response. In the simple \`item_done(rsp)\` path, UVM routes the response to the currently active sequence automatically, but calling \`set_id_info(req)\` on the response is still good practice and is required when using \`put_response\` or multiple outstanding requests.

## Common beginner mistakes

1. **Mismatched REQ/RSP parameters between driver and sequencer.** \`uvm_driver#(item_a)\` cannot connect to \`uvm_sequencer#(item_b)\`. Use one shared item class (or compatible types) and a typedef for the sequencer.
2. **Forgetting to connect \`seq_item_port\` to \`seq_item_export\`.** The driver calls \`get_next_item\` and hangs at time zero with a null port connection error. Connect in the agent's \`connect_phase\`.
3. **Calling \`item_done()\` twice for one item.** The second call causes a UVM error ("item_done() called with no outstanding requests") or corrupts arbitration. Call it exactly once per \`get_next_item\`.
4. **Never calling \`item_done()\`.** The requesting sequence's \`finish_item\` blocks forever, the driver never gets the next item, and the test hangs. Ensure every path through the driver's item processing reaches \`item_done\`, including error and reset paths.
5. **Randomising the item after \`start_item\` in a way that conflicts with the sequencer, or randomising with null handle.** \`start_item(req)\` expects a constructed item; create it with \`type_id::create\` (or \`new\`) and randomise before \`finish_item\`. Also ensure \`req\` is not null.
6. **Using \`uvm_do\`-style macros without understanding them.** The legacy \`uvm_do\` macros hide randomisation, creation and start/finish. Modern code uses explicit \`create\`, \`start_item\`, \`randomize\`, \`finish_item\`, which is clearer and avoids double-randomisation or missing constraints.
7. **Starting a virtual sequence on a real sequencer, or forgetting \`uvm_declare_p_sequencer\`.** The \`p_sequencer\` cast fails, or the sequence cannot reach sub-sequencers. Start virtual sequences on the virtual sequencer.
8. **Using \`lock\` or \`grab\` and forgetting to unlock.** Other sequences block forever. Avoid early returns between lock and unlock, or ensure cleanup in all branches; don't hold locks while waiting for responses that depend on other sequences.
9. **Forgetting \`set_id_info(req)\` on responses sent asynchronously.** Orphan responses pile up in the sequencer's response queue or trigger UVM errors. Set the ID info on every response that is not returned via the implicit \`item_done(rsp)\` path, or simply use \`item_done(rsp)\`.
10. **Assuming FIFO mode orders by priority.** \`UVM_SEQ_ARB_FIFO\` ignores priority and serves requests in arrival order. To prioritise, set a strict arbitration mode and pass the priority to \`seq.start(sqr, parent, priority)\`.

## Practice exercises

### Exercise 1: Two sequences, one driver, three arbitration modes

Write a simple sequencer/driver pair for an item with \`addr\`, \`data\` and \`write\` fields. Create two sequences that each send three items with distinct addresses and priorities (sequence A priority 10, sequence B priority 200). Start both sequences in parallel with \`fork...join\`, using \`lock\`-free items. Run once with \`UVM_SEQ_ARB_FIFO\`, once with \`UVM_SEQ_ARB_STRICT_FIFO\` and once with \`UVM_SEQ_ARB_RANDOM\`, printing the order in which items are granted. Explain the observed order in each mode.

Hint: both sequences should wait on the same event before sending their first item so that both requests are pending simultaneously; otherwise FIFO order just reflects which sequence reached \`finish_item\` first. Use \`sqr.set_arbitration(...)\` in the test before starting the sequences.

**Worked solution outline:** Build the sequencer and driver as in the lesson, with the driver printing the item fields and calling \`item_done\` immediately (zero-time or one-clock drive). In the test, start the two sequences with priorities in a parallel fork, wait for both to finish, and drop the objection. In FIFO mode the grant order follows which sequence's request arrived first (A then B if A starts first, but both items interleave in arrival order). In STRICT_FIFO, B's priority 200 items win whenever both are waiting; after B finishes, A's items proceed. In RANDOM, the order varies per seed; record the seed and run multiple seeds to show different interleavings.

### Exercise 2: lock, grab and a stuck sequencer

Modify Exercise 1 so sequence A sends three items inside a single \`lock()\`/\`unlock()\` pair. Confirm that all three A items complete before B's next item. Then change \`lock\` to \`grab\` and observe the difference when B is already mid-item. Finally, add a deliberate bug: an early \`return\` between \`grab\` and \`ungrab\` when \`req.randomize()\` fails, and show that B stalls. Fix it using a \`try...finally\`-like structure (in SystemVerilog, ensure unlock is executed on all paths before returning).

Hint: \`grab\` takes effect at the next arbitration point, so the currently active item still finishes first; \`lock\` waits for your turn in FIFO order. Make B's item drive take several clock cycles so the difference is visible in the log.

**Worked solution outline:** In sequence A's \`body\`, call \`lock(m_sequencer)\` (or \`grab\`), then loop three items, then \`unlock(m_sequencer)\`. The driver logs each granted item with sequence name and simulation time. For the bug injection, force \`randomize()\` to fail (for example with an impossible constraint), return before \`ungrab\`, and observe via \`+UVM_OBJECTION_TRACE\` or the driver log that B's items never appear. Fix by moving the unlock before any return or by ensuring no early return can skip it.

### Exercise 3: Response path and p_sequencer

Extend the agent to return a read value in a response item. The driver gets the request, waits a few clocks, fills \`rsp.data\` and calls \`item_done(rsp)\`. The sequence sends a write followed by a read and checks the read response with \`get_response(rsp)\`. Then add a derived sequencer \`my_sequencer\` with a \`timeout_cycles\` field and a \`p_sequencer\` declaration in the sequence, and use it to set the driver's delay via the sequencer. Verify with a second sequence running concurrently that responses reach the correct sequence when each sets \`set_id_info\`.

Hint: in the driver create the response with \`my_item::type_id::create("rsp")\` and call \`rsp.set_id_info(req)\` before \`item_done(rsp)\`. In the sequence call \`get_response(rsp)\` after \`finish_item(req)\`. The response's \`data\` should equal the request's \`data\` in your loopback model.

**Worked solution outline:** Driver: after \`drive_item(req)\`, build \`rsp\`, copy id info, set \`rsp.data = req.data\`, call \`item_done(rsp)\`. Sequence: after \`finish_item(req)\`, declare \`my_item rsp;\` and call \`get_response(rsp)\`; compare \`rsp.data\` with the expected value and raise \`uvm_error\` on mismatch. For \`p_sequencer\`, declare \`uvm_declare_p_sequencer(my_sequencer)\` in the sequence and use \`p_sequencer.timeout_cycles\` when computing the driver delay or a sequence delay. Run two copies of the sequence concurrently with different transaction IDs and confirm each receives its own responses.

## Summary

- The sequencer arbitrates between sequences and delivers sequence items to the driver through \`seq_item_export\`, which connects to the driver's \`seq_item_port\`.
- Driver and sequencer must use the same item type parameters: \`uvm_driver#(REQ,RSP)\` connects to \`uvm_sequencer#(REQ,RSP)\`.
- The standard driver loop is \`get_next_item(req)\` -> drive -> \`item_done()\` (or \`item_done(rsp)\` with a response). \`get/put\` and \`peek\` form an alternative API; \`try_next_item\` is non-blocking.
- Six arbitration modes control which waiting sequence is granted next; FIFO is the default, strict modes respect sequence priority, weighted/random modes randomise, and user mode calls a custom callback.
- \`lock\`/\`unlock\` and \`grab\`/\`ungrab\` give a sequence exclusive access to the sequencer; they must always be released on every path to avoid deadlock.
- \`uvm_declare_p_sequencer(my_sequencer)\` gives a sequence typed access to its sequencer through \`p_sequencer\`.
- Responses return to sequences through \`item_done(rsp)\`/\`put_response\` and \`get_response\`; always set ID info with \`set_id_info(req)\` when responses are not sent via the implicit active-item path.
- Most sequencer hangs come from a missing \`item_done\`, a missing connection between port and export, a forgotten unlock, or starting a virtual sequence on the wrong sequencer.

## Interview questions & answers

**Q1. What is the role of the UVM sequencer, and what does it not do?**

**A:** The sequencer arbitrates among sequences that have items ready, delivers the selected item to the driver, and routes responses back to sequences. It does not generate stimulus itself (sequences do) and it does not drive DUT signals (the driver does). It also manages lock/grab ownership and sequence priority.

**Q2. How are the driver and sequencer connected, and what happens if the item types differ?**

**A:** In the agent's \`connect_phase\`, \`drv.seq_item_port.connect(sqr.seq_item_export)\`. If the driver is \`uvm_driver#(typeA)\` and the sequencer is \`uvm_sequencer#(typeB)\`, the port and export have incompatible parameterised types and the connection fails at compile time. Both must use the same \`REQ\` and \`RSP\` types.

**Q3. What is the difference between get_next_item/item_done and get/put?**

**A:** Both pull items from the sequencer. \`get_next_item(req)\` blocks until an item is available and requires a later \`item_done()\` (optionally with a response) before the next item can be granted. \`get(req)\` similarly fetches an item but completion is signalled with \`put(rsp)\`, which may also carry a response. Drivers should use one style consistently; mixing them can corrupt sequencer state.

**Q4. List the UVM sequence arbitration modes.**

**A:** \`UVM_SEQ_ARB_FIFO\` (default; arrival order, priority ignored), \`UVM_SEQ_ARB_WEIGHTED\` (random weighted), \`UVM_SEQ_ARB_RANDOM\` (uniform random), \`UVM_SEQ_ARB_STRICT_FIFO\` (highest priority first, FIFO among equals), \`UVM_SEQ_ARB_STRICT_RANDOM\` (highest priority first, random among equals) and \`UVM_SEQ_ARB_USER\` (user-defined arbitration method). Set with \`sequencer.set_arbitration(mode)\`.

**Q5. What is the difference between lock and grab?**

**A:** Both give a sequence exclusive use of the sequencer until unlock/ungrab. \`lock\` waits for the sequence's normal arbitration turn and then holds the sequencer. \`grab\` requests immediate ownership: the sequencer grants it at the next arbitration opportunity, jumping ahead of other waiting sequences, after the currently active item completes.

**Q6. Why would a sequence hang even though the driver is running? Give common causes.**

**A:** The driver forgot to call \`item_done\`, so \`finish_item\` never returns. Or the sequence holds a \`lock\`/\`grab\` that is never released (for example an early return on randomisation failure), blocking all other sequences. Or the sequence is started on the wrong sequencer (virtual sequence on a real sequencer) and its items go nowhere. Or the interface connection is missing and the driver blocks before \`get_next_item\` on an event that never happens; or the driver is waiting for \`try_next_item\` results while the sequence is waiting for a response from a transaction that was never driven.

**Q7. How does a sequence get a typed handle to its sequencer?**

**A:** Declare \`uvm_declare_p_sequencer(my_sequencer)\` in the sequence class. The macro declares \`p_sequencer\` of type \`my_sequencer\` and assigns it in \`pre_start\` by casting the sequence's \`m_sequencer\`. Access fields/methods of the derived sequencer through \`p_sequencer\`.

**Q8. How are responses returned from driver to sequence?**

**A:** The driver creates a response item, copies the request's IDs with \`rsp.set_id_info(req)\`, and calls \`seq_item_port.item_done(rsp)\` (or \`put(rsp)\`). The sequence calls \`get_response(rsp)\` after \`finish_item(req)\` to receive it, optionally with a transaction ID match. The sequence's response queue depth can be set, and responses can be handled asynchronously via \`response_handler\` when enabled with \`use_response_handler(1)\`.

**Q9. What does item_done(rsp) do about IDs?**

**A:** Since \`item_done(rsp)\` is called while the request is the currently active item, UVM can route the response to that request's sequence. Even so, calling \`rsp.set_id_info(req)\` is recommended because it copies the sequence and transaction IDs so that matching, logging and asynchronous paths stay consistent.

**Q10. What is a virtual sequencer and how does it relate to p_sequencer?**

**A:** A virtual sequencer is a user-defined component extending \`uvm_sequencer\` (typically \`uvm_virtual_sequencer\` or \`uvm_sequencer\`) that holds handles to the real agent sequencers and possibly configuration objects. A virtual sequence is started on the virtual sequencer and uses \`p_sequencer\` to reach those handles, then starts sub-sequences on the real sequencers. The virtual sequencer itself usually drives no items.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference* - \`uvm_sequencer\`, \`uvm_sequencer_param_base\`, \`uvm_sequencer_base\`, \`uvm_seq_item_pull_port\`, \`uvm_sequence_base\` and arbitration types.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - sequences, sequencers, responses and virtual sequences.
- IEEE 1800-2017 SystemVerilog LRM - parameterised classes, typedefs and TLM-style interfaces used in the sequencer implementation.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - sequencer/driver architecture and arbitration.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['uvm-phases', 'factory-configuration', 'tlm-analysis-communication', 'sequence-arbitration-libraries'],
      outcomes: [
        'Connect a typed driver to a typed sequencer and explain the sequence-to-driver item path',
        'Implement the get_next_item/item_done loop and choose between blocking and non-blocking pull methods',
        'Select and explain the six sequencer arbitration modes and use sequence priority and lock/grab',
        'Use p_sequencer to access derived sequencer state and route responses with set_id_info and get_response',
        'Diagnose and fix common sequencer hangs and misconnections'
      ],
      glossary: [
        { term: 'Sequencer', definition: 'A UVM component that arbitrates sequence items from sequences and delivers them to a driver through seq_item_export.' },
        { term: 'seq_item_export', definition: 'The sequencer-side TLM export implementing the sequence item pull interface, to which the driver seq_item_port connects.' },
        { term: 'seq_item_port', definition: 'The driver-side pull port used to call get_next_item, item_done, get, put and try_next_item.' },
        { term: 'item_done', definition: 'Driver call that completes the currently active item and unblocks the sequence finish_item; item_done(rsp) also returns a response.' },
        { term: 'UVM_SEQ_ARB_FIFO', definition: 'Default arbitration mode granting requests in arrival order regardless of sequence priority.' },
        { term: 'lock and grab', definition: 'Sequence operations granting exclusive sequencer access until unlock/ungrab; grab takes priority at the next arbitration point while lock waits its turn.' },
        { term: 'p_sequencer', definition: 'Typed handle to a derived sequencer declared in a sequence by uvm_declare_p_sequencer.' },
        { term: 'set_id_info', definition: 'Method that copies sequence and transaction IDs from a request item into a response item for routing and matching.' }
      ],
      quiz: [
        {
          id: 'uvm-sequencer-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which connection correctly links a driver and sequencer of type my_item?',
          options: [
            'drv.seq_item_export.connect(sqr.seq_item_port)',
            'drv.seq_item_port.connect(sqr.seq_item_export)',
            'drv.analysis_port.connect(sqr.seq_item_export)',
            'sqr.seq_item_port.connect(drv.seq_item_export)'
          ],
          answer: 1,
          explanation: 'The driver owns seq_item_port (initiator) and the sequencer owns seq_item_export (implementation). The connection is made from the port to the export in connect_phase.'
        },
        {
          id: 'uvm-sequencer-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A driver loops forever calling get_next_item(req) and driving req, but never calls item_done(). After one item, what happens?',
          options: [
            'The sequence continues and sends items; the driver just drops them',
            'The sequencer automatically completes the item after a timeout',
            'The sequence is stuck in finish_item and the driver never receives another item',
            'The sequencer raises UVM_ERROR and resets'
          ],
          answer: 2,
          explanation: 'finish_item blocks until the driver calls item_done() (or put()). Without it, the item remains active, the sequence cannot finish, and the driver is not granted another item.'
        },
        {
          id: 'uvm-sequencer-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Two sequences are both requesting items. Sequence A has priority 10, sequence B has priority 200. Which arbitration mode guarantees B is served before A whenever both are waiting?',
          options: ['UVM_SEQ_ARB_FIFO', 'UVM_SEQ_ARB_STRICT_FIFO', 'UVM_SEQ_ARB_RANDOM', 'UVM_SEQ_ARB_WEIGHTED'],
          answer: 1,
          explanation: 'STRICT_FIFO (and STRICT_RANDOM) grant the highest-priority waiting sequence first. Plain FIFO ignores priority, and RANDOM/WEIGHTED choose probabilistically.'
        },
        {
          id: 'uvm-sequencer-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A sequence can use p_sequencer to access fields of its derived sequencer type after declaring uvm_declare_p_sequencer.',
          answer: 'True',
          explanation: 'uvm_declare_p_sequencer(my_sequencer) declares a p_sequencer handle of that type and assigns it by casting the actual sequencer in pre_start.'
        },
        {
          id: 'uvm-sequencer-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain the difference between lock and grab, and how a driver returns a response to a sequence.',
          answer: 'lock waits until the sequence gets its normal arbitration turn and then presses exclusivity until unlock. grab requests exclusivity immediately: the sequencer grants it at the next arbitration opportunity after the currently active item completes, ahead of other waiting sequences, until ungrab. For responses, the driver creates a response item, calls rsp.set_id_info(req), and passes it to item_done(rsp) (or put(rsp)); the sequence retrieves it with get_response(rsp) after finish_item(req).',
          explanation: 'lock and grab differ in when exclusivity starts (normal turn vs next arbitration point). Responses carry sequence and transaction IDs copied by set_id_info so the sequencer can route them to the originating sequence.'
        }
      ],
      labs: [
        {
          id: 'uvm-sequencer-lab1',
          title: 'Compare FIFO, STRICT_FIFO and RANDOM arbitration with two concurrent sequences',
          prompt: 'Build a typed my_item, my_sequencer and my_driver with a zero/one-cycle driver loop. Create two sequences with priorities 10 and 200, each sending four items with distinct addresses. Start both concurrently in a test, and run the test with UVM_SEQ_ARB_FIFO, UVM_SEQ_ARB_STRICT_FIFO and UVM_SEQ_ARB_RANDOM (multiple seeds). Log grant order, verify expected ordering per mode and explain any differences.',
          expectedOutcome: 'FIFO grant order follows arrival order independent of priority; STRICT_FIFO serves all of B (priority 200) before A whenever both are waiting; RANDOM changes order between seeds; test self-checks completions and logs zero errors.',
          solutionOutline: 'Define the item, sequencer typedef and driver as in the lesson, with driver printing item fields and calling item_done immediately. Test creates two sequences with different start priorities inside fork/join, raises/drops objection around them. For each mode, call sqr.set_arbitration(mode) before starting, then parse the log or collect a grant-order queue in the driver and compare with the expected rule.',
          rubric: [
            { criterion: 'Typed sequencer, driver and item compile and connect correctly', weight: 20 },
            { criterion: 'Both sequences run concurrently and complete all items', weight: 20 },
            { criterion: 'Observed grant order correctly matches each arbitration mode', weight: 30 },
            { criterion: 'Test checks results automatically and logs seeds for random mode', weight: 15 },
            { criterion: 'Explanation of ordering observed in each mode is included', weight: 15 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        },
        {
          id: 'uvm-sequencer-lab2',
          title: 'lock/grab deadlock diagnosis, p_sequencer and response routing',
          prompt: 'Extend the agent with a response item returned via item_done(rsp) and checked by the sequence with get_response. Add a derived sequencer with a timeout_cycles field accessed via p_sequencer. Then create a sequence that grabs the sequencer and returns early on a forced randomisation failure without ungrab; show that the second sequence stalls, diagnose it, fix it, and verify that both sequences complete with correct responses routed to the right sequence.',
          expectedOutcome: 'Responses reach the originating sequence with matching transaction IDs; p_sequencer access works; the lock/grab bug reproduces as a second-sequence stall and the fixed version runs to completion with zero UVM errors.',
          solutionOutline: 'Driver: get_next_item(req), drive, create rsp, rsp.set_id_info(req), copy data, item_done(rsp). Sequence: finish_item then get_response and compare. Add my_sequencer with timeout_cycles and typedef alias; declare uvm_declare_p_sequencer(my_sequencer) in sequence and read p_sequencer.timeout_cycles. For the deadlock, add a grab/unlock pair with an early return on randomise failure; observe second sequence never granted; fix by ensuring ungrab before return; rerun and check both sequences complete.',
          rubric: [
            { criterion: 'Response path works with set_id_info and get_response, matched per sequence', weight: 25 },
            { criterion: 'p_sequencer typed access to derived sequencer field functions correctly', weight: 20 },
            { criterion: 'Deadlock bug reproduced and diagnosed with evidence from logs', weight: 25 },
            { criterion: 'Fix guarantees unlock/ungrab on all paths and both sequences complete cleanly', weight: 20 },
            { criterion: 'Testbench checks results automatically and reports zero UVM errors', weight: 10 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        }
      ],
      examples: [
        {
          id: 'uvm-sequencer-ex1',
          title: 'Typed sequencer, agent connection, driver pull loop, sequence with p_sequencer and response handling',
          language: 'uvm',
          notes: 'Requires UVM 1.2 and a user-defined interface/driver body for the actual pin driving. The item fields addr, data, write and resp are defined in my_item.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Sequences execute in the selected arbitration order, driver completes each item with item_done, responses return to the originating sequence, and the UVM report summary shows zero errors.'
        }
      ],
      references: [
        { title: 'Universal Verification Methodology (UVM) 1.2 Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 User\'s Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, kind: 'standard' }
      ],
      sources: [
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' },
        { url: 'https://www.accellera.org/images/downloads/standards/uvm/uvm_users_guide_1.2.pdf', licence: 'Accellera UVM 1.2 User Guide (paraphrased)', accessed: '2026-12-28', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['uvm', 'sequencer', 'arbitration', 'sequence', 'driver', 'p_sequencer', 'lock', 'grab', 'responses']
    }
  },
  {
    slug: 'uvm-driver',
    name: 'UVM Driver',
    difficulty: 'intermediate',
    estimatedMinutes: 40,
    summary: 'The active half of a UVM agent: how uvm_driver#(REQ,RSP) pulls items from a sequencer, drives DUT pins race-free through a virtual interface and clocking block, returns responses, handles resets and errors, and how a complete valid/ready driver works.',
    keyConcepts: [
      'uvm_driver#(REQ,RSP) extends uvm_component and owns seq_item_port and rsp_port',
      'Driver run_phase loop: get_next_item(req) -> drive -> item_done() / item_done(rsp)',
      'Virtual interface retrieved in build_phase through uvm_config_db with a fatal check',
      'Race-free driving through a clocking block output skew and sampling on clocking events',
      'Handshake driving: assert valid, hold payload stable until ready, then deassert',
      'Reset handling and safe idle values on interface signals',
      'Responses with item_done(rsp), set_id_info and put_response',
      'try_next_item for non-blocking polling and timeout/watchdog protection',
      'BFM task split versus driver-owned driving; common bugs and debugging with waveforms and verbosity'
    ],
    body: `## Overview

The **driver** is the component that turns abstract sequence items into pin-level activity. A sequence says "write 32 bits of data to address 0x20"; the driver decides which clock edges to assert \`valid\`, what to drive on \`data\` and \`addr\`, how long to wait for \`ready\`, and when to call \`item_done\`. Drivers are active components: an agent in \`UVM_ACTIVE\` mode creates one, while a passive agent creates only the monitor.

In UVM 1.2 the driver base class is \`uvm_driver#(REQ,RSP)\`, a component with two TLM ports: \`seq_item_port\` (a \`uvm_seq_item_pull_port#(REQ,RSP)\`) for pulling requests and completion, and \`rsp_port\` (a \`uvm_analysis_port#(RSP)\`) used less often for broadcasting responses. The driver's job is mechanical and repetitive, which is good news: a handful of patterns covers almost every interface, and the mistakes are equally predictable.

This lesson shows the driver anatomy, the pull loop variants, race-free pin driving with clocking blocks, reset and error handling, and a complete worked valid/ready bus driver with its item and interface.

## What you'll learn

- Declare a typed driver with \`uvm_driver#(REQ,RSP)\` and explain the roles of \`seq_item_port\` and \`rsp_port\`.
- Retrieve a virtual interface in \`build_phase\` with \`uvm_config_db\` and fail cleanly when it is missing.
- Implement the standard \`get_next_item\` -> drive -> \`item_done\` loop and the \`get\`/\`put\` variant.
- Drive synchronous interfaces race-free through a clocking block, holding payload stable until a \`ready\` handshake completes.
- Handle reset, idle values, timeouts and errors without hanging the sequencer.
- Return read data and status in a response item using \`set_id_info\` and \`item_done(rsp)\`.
- Use \`try_next_item\` for non-blocking polling and a watchdog for stuck handshakes.
- Build a complete valid/ready bus driver and identify the common driver bugs in waveforms and logs.

## Getting the most out of this lesson

A driver is a **state machine driven by items**. For most simple protocols its cycle of life is: wait for an item, put the item's fields on the interface, wait until the bus accepts them, collect any response, and report completion. Everything else (reset, idle, timeouts) is about making sure that cycle can always finish.

When debugging a driver, look at the waveform at the clocking-block sampling points, print the item in \`get_next_item\`, print the handshake cycles, and confirm that \`item_done\` executes on every path. If the sequence hangs, the driver has usually failed one of those three steps.

## Driver anatomy

~~~systemverilog
class my_driver extends uvm_driver #(my_item);
  \`uvm_component_utils(my_driver)

  virtual my_if vif;          // virtual interface to the pins

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(virtual my_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", $sformatf("Virtual interface not set for %s", get_full_name()))
  endfunction

  task run_phase(uvm_phase phase);
    my_item req;
    // Put the interface in a safe idle state while waiting for reset
    vif.mcb.valid <= 1'b0;
    wait (vif.aresetn === 1'b1);
    forever begin
      seq_item_port.get_next_item(req);  // block until a sequence sends an item
      drive_item(req);                   // consume time on the pins
      seq_item_port.item_done();         // tell the sequencer we are done
    end
  endtask

  task automatic drive_item(my_item req);
    // Protocol-specific code: drive req's fields on vif and wait for handshakes
  endtask
endclass
~~~

Points to notice:

- \`seq_item_port\` and \`rsp_port\` are created by \`uvm_driver\`'s constructor; you do not create them yourself.
- The virtual interface is a handle to the interface instance in the testbench top. It must be set from the test or environment via \`uvm_config_db#(virtual my_if)::set(null, "uvm_test_top.env.agent.drv", "vif", vif)\` (or with a wildcard path) before \`build_phase\` of the driver runs. Checking the return value of \`get\` and calling \`uvm_fatal\` on failure turns a cryptic null-handle crash into a clear message.
- The driver's \`run_phase\` is the only place that should drive DUT inputs; monitors only observe.
- Before \`get_next_item\` the driver sets idle values so the interface is never left with X or stale valid signals after reset.

> **Quick check:** Why does the driver check the return value of \`uvm_config_db#(virtual my_if)::get\` and call \`uvm_fatal\` if it returns 0? **Answer:** If the interface handle was never set (wrong path, wrong type, or set after the driver's \`build_phase\`), \`vif\` remains null and the first \`vif.mcb...\` access crashes with a null object access. The \`uvm_fatal\` reports the component's full name and the missing config key immediately, which points straight at the configuration bug.

## The driver pull loop

### get_next_item / item_done

This is the recommended default loop for drivers that process one item at a time:

1. \`seq_item_port.get_next_item(req)\` blocks until the sequencer grants an item from a waiting sequence.
2. Drive the item. This may take zero or many clock cycles and may wait for \`ready\`, insert delays, or poll other conditions.
3. Call \`seq_item_port.item_done()\` (or \`item_done(rsp)\`) exactly once. This unblocks the sequence's \`finish_item\` and lets the sequencer grant the next item.

Because \`req\` is the same object the sequence created, do not modify its fields in the driver unless that is your convention; and if you store the item for later processing (for example to put it in a queue), clone it first (\`$cast(stored, req.clone())\`), since the sequence may reuse or modify the handle after \`finish_item\` returns.

### get / put

The alternative pair is:

~~~systemverilog
forever begin
  seq_item_port.get(req);
  drive_item(req);
  seq_item_port.put(rsp);   // completes the item; rsp may be null
end
~~~

\`put(rsp)\` completes the item and optionally returns the response. Do not mix \`get\` with \`item_done\` or \`get_next_item\` with \`put\` in the same driver; pick one convention and stick to it.

### try_next_item

\`try_next_item(req)\` returns immediately: if no sequence has an item ready, \`req\` is null. It is useful when the driver must do other periodic work (drive a keepalive, check reset, update a timer):

~~~systemverilog
forever begin
  seq_item_port.try_next_item(req);
  if (req != null) begin
    drive_item(req);
    seq_item_port.item_done();
  end else begin
    // no item this cycle: service other interface duties
    drive_idle();
    @(vif.mcb);
  end
end
~~~

Important: call \`item_done()\` only when \`try_next_item\` actually returned a non-null item.

### Error handling and timeouts

If a handshake never completes (for example the DUT never asserts \`ready\`), the driver hangs holding the item and the sequencer blocks all sequences. Add a bounded wait to every handshake loop:

~~~systemverilog
int unsigned cycles = 0;
while (!vif.mcb.ready) begin
  @(vif.mcb);
  cycles++;
  if (cycles >= 1000) begin
    \`uvm_error("DRV_TIMEOUT", $sformatf("ready timeout after %0d cycles", cycles))
    break;
  end
end
~~~

Always call \`item_done\` after the timeout path too (or return a response with an error status), otherwise the sequence stays blocked. If the driver must support aborting an item from the test (for example a reset in the middle of a burst), handle the reset inside the drive loop: detect \`!vif.aresetn\`, stop driving, report completion, and return to idle.

## Driving pins race-free with clocking blocks

Driving DUT inputs with procedural assignments at \`@(posedge clk)\` races with the DUT's flip-flops: depending on simulator event ordering, the DUT may sample the old or the new value on the same edge. The standard fix is a **clocking block** in the interface:

~~~systemverilog
interface valid_ready_if (input logic clk, input logic rst_n);
  logic        valid;
  logic        ready;
  logic [31:0] data;
  logic [3:0]  tag;

  clocking mcb @(posedge clk);
    default input #1step output #0;
    output valid, data, tag;
    input  ready;
  endclocking
endinterface
~~~

With \`output #0\`, a value written as \`vif.mcb.valid <= 1'b1;\` is driven in the Re-NBA region of the current time step, after the DUT has sampled the old value on the rising edge. With \`input #1step\`, \`vif.mcb.ready\` reads the value just before the clock edge. A driver that uses the clocking block therefore always sees stable pre-edge values and changes outputs after the edge, with no race.

A handshake drive for a valid/ready bus:

~~~systemverilog
task automatic drive_item(my_item req);
  // Present the request
  vif.mcb.valid <= 1'b1;
  vif.mcb.data  <= req.data;
  vif.mcb.tag   <= req.tag;

  // Wait for the accepting edge: valid must remain high and payload stable
  do @(vif.mcb); while (vif.mcb.ready !== 1'b1);

  // The transfer happened at this edge. Deassert valid after the edge.
  vif.mcb.valid <= 1'b0;
  // Optionally wait one cycle before the next item or allow back-to-back here
endtask
~~~

Trace the timing: the driver writes \`valid/data/tag\` with output skew \`#0\` after a clock edge (for example after reset release or after the previous \`@(vif.mcb)\`). At the next rising edge the DUT samples \`valid=1\` and the payload; the driver's \`@(vif.mcb)\` wakes on that same clocking event and reads the pre-edge \`ready\`. If \`ready\` was 0, the \`do...while\` loops and \`@(vif.mcb)\` waits for the next edge, with \`valid\` and payload still held (the driver changed nothing). If \`ready\` was 1, the loop exits and the driver schedules \`valid <= 0\` after the edge so the next edge sees \`valid=0\`.

If you want back-to-back transfers without an idle cycle, do not deassert \`valid\` between items: instead, after the accepting edge, immediately drive the next item's payload with \`valid\` still 1. This requires the driver to know the next item is coming, which means calling \`get_next_item\` before dropping \`valid\`. Many simple drivers accept the extra idle cycle because it is easier to verify.

## Reset handling

Correct reset behaviour prevents the most common waveform embarrassments:

- On reset (\`rst_n === 0\`), drive \`valid\` and other control outputs to their inactive values. A driver whose \`run_phase\` starts with X on \`valid\` can cause the DUT to sample X on its first active edge.
- In \`run_phase\`, wait for reset deassertion before pulling the first item: \`wait (vif.rst_n === 1'b1);\` or \`@(posedge vif.rst_n)\`.
- If reset can occur while a transfer is in progress, monitor \`rst_n\` during the drive loop: for instance check \`if (vif.rst_n !== 1'b1)\` after each clocking event, abort the handshake, set idle values and complete the item (optionally with an error response). Never leave \`item_done\` uncalled because the reset exited the loop early.

Clocking blocks can include reset in their sampling, but reset is asynchronous and may not be aligned to the clock. Sample it directly (\`vif.rst_n\`) or add a \`@(negedge vif.rst_n)\` watcher process in the driver.

> **Quick check:** The driver above uses \`vif.mcb.valid <= 1'b1;\` then \`do @(vif.mcb); while (vif.mcb.ready !== 1'b1);\`. A colleague replaces the clocking-block assignments with \`@(posedge vif.clk); vif.valid <= 1;\` and starts seeing occasional double transfers or missed beats in gate-level simulation. Why? **Answer:** Procedural non-blocking assignments at \`@(posedge clk)\` race with the DUT's positive-edge flops. In zero-delay RTL simulation the simulator may order them harmlessly, but with clock skew or after synthesis/gate-level, the driver and the DUT can see different values on the same edge. The clocking block drives with \`#0\` skew after the edge and samples pre-edge values, eliminating the race.

## Responses back to the sequence

When the protocol returns data or a status for each request (read data on a bus, a completion code, a measured latency), the driver returns a response item:

~~~systemverilog
task automatic drive_item(my_item req);
  my_item rsp;

  // ... drive the request and wait for the transfer ...

  rsp = my_item::type_id::create("rsp");
  rsp.set_id_info(req);            // copy sequence_id and transaction_id
  rsp.data = sampled_read_data;
  rsp.resp = status;

  seq_item_port.item_done(rsp);    // completes the request and returns rsp
endtask
~~~

In the sequence:

~~~systemverilog
start_item(req);
if (!req.randomize() with { write == 0; }) \`uvm_error("SEQ", "rand failed")
finish_item(req);
get_response(rsp);                 // blocks until the driver calls item_done(rsp)
~~~

If the driver needs to send a response **later** than \`item_done\` (for example a delayed completion many cycles after the request was accepted), it can call \`seq_item_port.put_response(rsp)\` after setting the response's ID info from the original request. Do not call \`item_done(rsp)\` and also \`put_response(rsp)\` for the same response; that produces duplicate responses in the sequence's queue.

## A complete valid/ready bus driver

The following adds a response and a timeout to the simple driver, using the \`valid_ready_if\` clocking block from above. It models a bus where each item has a 32-bit \`data\`, a 4-bit \`tag\`, and the slave returns a 2-bit \`resp\` with the transfer.

~~~systemverilog
class valid_ready_item extends uvm_sequence_item;
  rand bit [31:0] data;
  rand bit [3:0]  tag;
  bit      [1:0]  resp;

  \`uvm_object_utils_begin(valid_ready_item)
    \`uvm_field_int(data, UVM_ALL_ON)
    \`uvm_field_int(tag,  UVM_ALL_ON)
    \`uvm_field_int(resp, UVM_ALL_ON)
  \`uvm_object_utils_end

  function new(string name = "valid_ready_item");
    super.new(name);
  endfunction
endclass

class valid_ready_driver extends uvm_driver #(valid_ready_item);
  \`uvm_component_utils(valid_ready_driver)
  virtual valid_ready_if vif;
  int unsigned max_wait_cycles = 500;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(virtual valid_ready_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "valid_ready_if not configured for driver")
  endfunction

  task run_phase(uvm_phase phase);
    valid_ready_item req;
    vif.mcb.valid <= 1'b0;
    vif.mcb.data  <= '0;
    vif.mcb.tag   <= '0;
    wait (vif.rst_n === 1'b1);
    forever begin
      seq_item_port.get_next_item(req);
      drive_item(req);
    end
  endtask

  task automatic drive_item(valid_ready_item req);
    valid_ready_item rsp;
    int unsigned cycles = 0;
    bit timed_out = 1'b0;

    // Present the beat after the current edge
    vif.mcb.valid <= 1'b1;
    vif.mcb.data  <= req.data;
    vif.mcb.tag   <= req.tag;

    // Wait for a rising edge where ready is sampled high (or reset/timeout)
    forever begin
      @(vif.mcb);
      if (vif.rst_n !== 1'b1) begin
        timed_out = 1'b0;
        break;                       // reset aborts the beat
      end
      if (vif.mcb.ready === 1'b1) break;
      cycles++;
      if (cycles >= max_wait_cycles) begin
        \`uvm_error("DRV_TIMEOUT", $sformatf("ready not seen for tag %0h after %0d cycles",
                                            req.tag, cycles))
        timed_out = 1'b1;
        break;
      end
    end

    // Deassert valid so the next beat starts cleanly
    vif.mcb.valid <= 1'b0;

    rsp = valid_ready_item::type_id::create("rsp");
    rsp.set_id_info(req);
    rsp.data = req.data;
    rsp.tag  = req.tag;
    rsp.resp = timed_out ? 2'b10 : (vif.rst_n !== 1'b1) ? 2'b11 : 2'b00;
    seq_item_port.item_done(rsp);
  endtask
endclass
~~~

The sequence sees \`resp = 2'b00\` for a normal completion, \`2'b10\` for a timeout, \`2'b11\` for a reset abort. Note that the driver calls \`item_done(rsp)\` on every path, so the sequencer never stalls. The reset check inside the loop is important because \`@(vif.mcb)\` continues to wake during reset if the clock is still running.

## Common beginner mistakes

1. **Using \`new\` instead of the factory to create the driver, or forgetting \`uvm_component_utils\`.** The driver cannot be overridden or created by name, and the factory may report an unknown type when tests use \`type_id::create\` or factory overrides.
2. **Not calling \`super.new(name, parent)\` in the driver constructor.** UVM component construction expects the parent relationship; skipping it leaves the component parentless and breaks hierarchy, config_db paths and phase traversal.
3. **Fetching the virtual interface in \`run_phase\` or \`connect_phase\`.** Config DB reads should happen in \`build_phase\`, where the handle is available for the whole lifetime. Waiting until later hides ordering bugs and may race with test configuration.
4. **Ignoring the return value of \`uvm_config_db::get\`.** The driver continues with a null \`vif\` and crashes on first use. Always check and \`uvm_fatal\` with the key name and component path.
5. **Driving with procedural assignments on \`posedge clk\` instead of a clocking block or skew.** Creates races with the DUT's sampling flops; the bug may appear only in different simulators or after gate-level timing. Use a clocking block with input \`#1step\` and output \`#0\`.
6. **Changing payload while \`valid\` is high and \`ready\` is low.** The driver must hold \`data\`, \`tag\` and any control signals stable until the accepting edge. Assigning them inside a loop that advances every clock violates the handshake and can be flagged by protocol assertions.
7. **Forgetting \`item_done\` on timeout, reset or error paths.** Any branch that leaves \`drive_item\` early without completing the item hangs the sequence, the sequencer and eventually the test.
8. **Calling \`item_done\` twice, or calling it after \`try_next_item\` returned null.** Produces UVM errors about no outstanding item and confuses the sequencer state.
9. **Deasserting \`valid\` between back-to-back items when the protocol expects continuous beats, or deasserting too late.** Deasserting \`valid\` after the accepting edge (as the example does) is safe; changing payload on the same edge as \`ready\` is a race if not done through the clocking block.
10. **Storing \`req\` directly in a driver queue without cloning.** The sequence may reuse or modify the handle after \`finish_item\` returns; the driver's saved copy silently changes. Clone items (\`req.clone()\`) before storing them long-term.

## Practice exercises

### Exercise 1: Valid/ready driver with back-to-back transfers

Take the \`valid_ready_driver\` above and add an option to drive back-to-back beats without idle cycles: when the sequence has another item ready, keep \`valid\` high and change \`data\`/\`tag\` after the accepting edge. Verify with a 5-item sequence that the monitor observes exactly five transfers, all values match, and there is at most one idle cycle at the end. Then switch the driver to \`try_next_item\` polling and confirm it still drains all items.

Hint: in the \`forever\` loop you can call \`get_next_item(req)\` before deasserting \`valid\`, or check a "next item available" flag. A simple approach: after the accepting edge, call \`seq_item_port.try_next_item(next)\`; if \`next != null\`, set \`data/tag\` to the next item and continue without dropping \`valid\`; otherwise deassert \`valid\` and call \`item_done\` for the completed item.

**Worked solution outline:** Restructure the loop: fetch the first item, then loop { present item; wait for accepting edge; check next item non-blocking; complete current item with \`item_done(rsp)\`; if next exists present it immediately else deassert valid and block on \`get_next_item\` }. Be careful to call \`item_done\` for the current item before starting the next item's wait, and to set \`set_id_info\` from the request that produced each response. Check with a monitor that counts handshakes and compares data/tag order against the sequence's expected values.

### Exercise 2: Reset during a transfer

Configure the testbench so the DUT (or a slave BFM) holds \`ready\` low, start a transfer, then assert reset in the middle of the transfer. Verify the driver aborts the handshake, drives idle values, completes the item with an error status, and recovers cleanly after reset by driving a subsequent item successfully. Ensure no \`item_done\` is missed and the sequence receives \`resp = 2'b11\` for the aborted item and \`2'b00\` for the next one.

Hint: sample \`vif.rst_n\` directly in the clocking-event loop; asynchronous reset may not align with the clock. Count cycles and set a timeout so the test fails if the driver never aborts.

**Worked solution outline:** Drive \`ready\` low via the slave model, start the item, wait two clocks, assert \`rst_n = 0\` for three clocks, then release. The driver's loop sees \`vif.rst_n !== 1\`, deasserts \`valid\`, calls \`item_done(rsp)\` with the reset status and returns to the main loop, which waits for reset deassertion and then processes the next item. The scoreboard/sequence checks the two response codes and the monitor confirms no transfer occurred while \`ready\` was low.

### Exercise 3: Timeout path and response matching

Make the slave hold \`ready\` low for \`max_wait_cycles + 10\` clocks. Verify the driver reports \`UVM_ERROR\` with the tag and cycle count, returns \`resp = 2'b10\` to the sequence, and does not hang. Then run two sequences concurrently against a normal slave and verify each receives its own response (matching by transaction ID) with correct data.

Hint: in the driver timeout branch, deassert \`valid\`, build the response with \`set_id_info(req)\`, set the error status, and call \`item_done(rsp)\`. Do not call \`put_response\` as well.

**Worked solution outline:** Configure the slave BFM with a stuck-ready mode for one tagged item only; the driver times out with an error message; the sequence's \`get_response\` receives \`resp == 2'b10\`. For the concurrent-run test, start two sequences (each with a few items) on the same sequencer; each sequence calls \`get_response\` after each \`finish_item\`; check \`rsp.data == req.data\` and transaction IDs match. Run with \`+UVM_VERBOSITY=UVM_HIGH\` and print driver item fields to see the interleaving.

## Summary

- \`uvm_driver#(REQ,RSP)\` is an active component owning \`seq_item_port\` (pull requests, signal completion) and \`rsp_port\` (analysis broadcast of responses).
- The standard loop is \`get_next_item(req)\` -> drive -> \`item_done()\` or \`item_done(rsp)\`; \`get\`/\`put\` is an alternative pair, and \`try_next_item\` is a non-blocking poll.
- Retrieve the virtual interface in \`build_phase\` with \`uvm_config_db\` and call \`uvm_fatal\` if it is missing.
- Drive synchronous interfaces through clocking blocks with \`input #1step\`/\`output #0\` (or equivalent skews) to avoid races with DUT flops.
- Hold \`valid\` and payload stable until the accepting edge, then deassert or present the next beat after the edge.
- Handle reset, timeouts and errors explicitly, and always complete every item with \`item_done\` on every path so the sequencer never hangs.
- Return data and status via a response item: create it, call \`set_id_info(req)\`, fill fields and pass it to \`item_done(rsp)\`; the sequence receives it with \`get_response\`.
- Clone request items before storing them; do not rely on the sequence's object remaining unchanged after \`finish_item\`.
- When debugging a stuck test, first check that \`item_done\` is reached and that config_db delivered a non-null \`vif\`.

## Interview questions & answers

**Q1. What is the difference between a driver and a monitor?**

**A:** A driver is active: it pulls sequence items from a sequencer and drives DUT input signals through a virtual interface. A monitor is passive: it observes interface signals, reconstructs transactions and publishes them on analysis ports. In a passive agent only the monitor exists; in an active agent both exist.

**Q2. What ports does \`uvm_driver\` provide and how are they connected?**

**A:** \`seq_item_port\` is a \`uvm_seq_item_pull_port#(REQ,RSP)\` that connects to the sequencer's \`seq_item_export\` in the agent's \`connect_phase\`. \`rsp_port\` is a \`uvm_analysis_port#(RSP)\` used to broadcast responses to subscribers if needed (it is optional and often unused when responses go through \`item_done(rsp)\`).

**Q3. Why should the virtual interface be fetched in build_phase?**

**A:** The handle is needed for the whole lifetime of the component, and build_phase is the phase where configuration is read. Fetching later (in connect_phase or run_phase) can race with setup and misses the opportunity to fail early with \`uvm_fatal\` if the interface was not configured. Checking the return value prevents null-handle crashes.

**Q4. Explain the get_next_item/item_done loop.**

**A:** The driver calls \`seq_item_port.get_next_item(req)\`, which blocks until the sequencer grants an item from some waiting sequence. The driver then drives the item on the interface (possibly consuming many clock cycles), and calls \`seq_item_port.item_done()\` when the transfer is complete. \`item_done(rsp)\` additionally sends a response back to the originating sequence. The sequence's \`finish_item\` unblocks when \`item_done\` is called.

**Q5. What is the difference between item_done and put?**

**A:** \`item_done\` completes an item obtained with \`get_next_item\`; \`put\` completes an item obtained with \`get\` and can carry a response. They are paired with different pull methods; mixing them in one driver is an error. Both release the sequencer for the next item.

**Q6. Why use a clocking block for driving, and what skews are typical?**

**A:** Driving at \`@(posedge clk)\` with procedural assignments races with DUT flops that sample the same edge. A clocking block with \`input #1step\` samples the pre-edge value (what the DUT sees) and \`output #0\` drives after the edge (after the DUT has sampled). This makes driver and DUT timing deterministic in RTL simulation and avoids races in gate-level simulation.

**Q7. How do you drive a valid/ready handshake correctly?**

**A:** Assert \`valid\` with stable payload after a clock edge, then on each clocking event check \`ready\`. While \`ready\` is low, keep \`valid\` and payload unchanged. When \`ready\` is sampled high on an edge, the transfer has occurred; after that edge either deassert \`valid\` or, for back-to-back beats, update the payload and keep \`valid\` high.

**Q8. How does a driver return read data to a sequence?**

**A:** Create a response item, call \`rsp.set_id_info(req)\` to copy the sequence and transaction IDs, fill in the read data/status fields, and pass the response to \`seq_item_port.item_done(rsp)\`. The sequence waits with \`get_response(rsp)\` after \`finish_item(req)\`. For delayed responses that arrive after \`item_done\`, use \`put_response(rsp)\` with correct IDs.

**Q9. What happens if the driver never calls item_done on a timeout path?**

**A:** The sequence stays blocked in \`finish_item\`, the sequencer keeps the item active, and no other sequence gets service on that sequencer. The test typically hangs until the global timeout. Always call \`item_done\` (optionally with an error response) on every exit path from the drive routine.

**Q10. When would you use try_next_item instead of get_next_item?**

**A:** When the driver must also service other events or drive idle/keepalive behaviour each cycle and cannot afford to block indefinitely on the next item. \`try_next_item\` returns null immediately if nothing is waiting, letting the driver do other work and loop. Remember to call \`item_done\` only when it returns a non-null item.

**Q11. What is the BFM/driver split, and why might you put drive tasks in the interface?**

**A:** Some teams implement the protocol timing tasks as interface tasks (a BFM) and make the driver a thin class that calls them; others put all drive logic in the driver. The interface-task approach allows the same BFM to be reused by simple directed testbenches without UVM, while the driver keeps UVM sequences and responses clean. Either way, only one place should drive the DUT inputs to avoid multiple drivers on the same signal.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference* - \`uvm_driver\`, \`uvm_seq_item_pull_port\`, \`uvm_sequence_item\` and response methods.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - drivers, sequences and the sequence-driver handshake.
- IEEE 1800-2017 SystemVerilog LRM - clocking blocks (Clause 14), interfaces and virtual interfaces.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - drivers, clocking blocks and race-free testbenches.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['uvm-phases', 'uvm-sequencer', 'interfaces-clocking-blocks'],
      outcomes: [
        'Implement a typed uvm_driver component that retrieves its virtual interface in build_phase and fails cleanly if missing',
        'Drive sequence items onto a synchronous interface race-free using a clocking block and valid/ready handshake rules',
        'Complete items and return responses on all paths, including timeout and reset abort cases',
        'Choose between get_next_item/item_done, get/put and try_next_item for different driver behaviours',
        'Diagnose common driver bugs such as double item_done, missing item_done, races and stale item handles'
      ],
      glossary: [
        { term: 'UVM driver', definition: 'An active uvm_component parameterised as uvm_driver#(REQ,RSP) that pulls items from a sequencer and drives DUT interface signals.' },
        { term: 'seq_item_port', definition: 'The driver-side uvm_seq_item_pull_port used to call get_next_item, try_next_item, get, item_done and put.' },
        { term: 'rsp_port', definition: 'A uvm_analysis_port#(RSP) on uvm_driver for broadcasting responses to subscribers, separate from sequencer response routing.' },
        { term: 'Clocking block skew', definition: 'Input and output timing offsets such as input #1step and output #0 that sample pre-edge values and drive after the clock edge to avoid races.' },
        { term: 'item_done', definition: 'Driver call that marks the current item complete and unblocks the sequence finish_item; item_done(rsp) also returns a response.' },
        { term: 'try_next_item', definition: 'Non-blocking sequencer pull method that returns immediately with a null request if no sequence has an item ready.' },
        { term: 'Virtual interface', definition: 'A handle to a SystemVerilog interface instance that can be stored in class objects and passed via uvm_config_db.' },
        { term: 'Response item', definition: 'An item created by the driver, tagged with set_id_info from the request, that carries read data or status back to the originating sequence via item_done(rsp).' }
      ],
      quiz: [
        {
          id: 'uvm-driver-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Where should a UVM driver retrieve its virtual interface handle?',
          options: ['In the constructor new()', 'In build_phase via uvm_config_db::get', 'In connect_phase', 'In check_phase'],
          answer: 1,
          explanation: 'Configuration including virtual interfaces is fetched in build_phase from uvm_config_db, with failure reported by uvm_fatal if not found.'
        },
        {
          id: 'uvm-driver-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A driver uses get_next_item(req), times out waiting for ready, logs a UVM_ERROR and returns from the drive task without calling item_done. What is the result?',
          options: [
            'The sequencer automatically completes the item',
            'The sequence remains blocked in finish_item and no further items are serviced on that sequencer',
            'The driver immediately receives the next item',
            'The sequence receives an empty response'
          ],
          answer: 1,
          explanation: 'finish_item blocks until item_done is called. Returning without it leaves the item active and the sequencer unable to grant subsequent items to this driver.'
        },
        {
          id: 'uvm-driver-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which clocking block default skew pair is recommended for race-free driving and sampling of a synchronous interface?',
          options: [
            'input #0, output #1step',
            'input #1step, output #0',
            'input #1, output #0',
            'input #0, output #0'
          ],
          answer: 1,
          explanation: 'input #1step samples the value just before the clock edge (what the DUT sees) and output #0 drives after the edge (after the DUT has sampled), avoiding races.'
        },
        {
          id: 'uvm-driver-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A driver should store the incoming req handle directly in a long-lived queue without cloning it, because sequences never touch the item after finish_item returns.',
          answer: 'False',
          explanation: 'The sequence owns the item handle and may reuse or modify it after finish_item returns. Drivers that keep items for later comparison or processing should clone them first.'
        },
        {
          id: 'uvm-driver-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain how a driver and a sequence complete one valid/ready transfer with a read response, listing the driver calls, clocking-block timing and response construction.',
          answer: 'The sequence creates and randomises the item, calls start_item(req) and finish_item(req). The driver blocks in seq_item_port.get_next_item(req), drives valid=1 and payload via the clocking block after an edge, then loops on @(vif.mcb) checking vif.mcb.ready. While ready is low it holds valid and payload unchanged. When ready is sampled high at a clocking event, the transfer is accepted; the driver schedules valid=0 after that edge, creates a response item, calls rsp.set_id_info(req), fills rsp.data from sampled read data and rsp.resp with status, and calls seq_item_port.item_done(rsp). The sequence unblocks from finish_item and calls get_response(rsp) to receive the response.',
          explanation: 'Covers get_next_item, clocking-block race-free drive, handshake hold rule, item_done(rsp) with set_id_info and get_response.'
        }
      ],
      labs: [
        {
          id: 'uvm-driver-lab1',
          title: 'Complete valid/ready driver with responses, timeout and reset abort',
          prompt: 'Build the valid_ready_if interface with clocking block, valid_ready_item, valid_ready_driver and a simple slave BFM with configurable ready delay and stuck-ready mode. Write a UVM test that runs sequences covering normal transfers (zero and random wait states), a timeout case (ready stuck low beyond max_wait_cycles), and a reset asserted mid-transfer. The sequence must receive responses with the expected resp codes (00 normal, 10 timeout, 11 reset abort) and the driver must report a UVM_ERROR for the timeout case.',
          expectedOutcome: 'All normal transfers complete with matching data and tag; timeout produces one UVM_ERROR and response 2\'b10 with no hang; reset mid-transfer aborts the beat, drives idle valid, returns response 2\'b11 and the next item after reset succeeds with 2\'b00.',
          solutionOutline: 'Create the interface with mcb input #1step/output #0, connect signals in tb_top, set vif via uvm_config_db. Driver follows the lesson example: get_next_item loop, handshake with @(vif.mcb) and reset check, responses via set_id_info and item_done(rsp). Slave BFM asserts ready after configured cycles or never. Test orchestrates three phases and checks responses in the sequences; monitor not required for this lab but helpful to count handshakes.',
          rubric: [
            { criterion: 'Driver fetches vif in build_phase with fatal check and registers with factory', weight: 15 },
            { criterion: 'Race-free handshake driving with clocking block holds payload stable during wait states', weight: 25 },
            { criterion: 'Responses carry correct data/status and use set_id_info and item_done(rsp)', weight: 20 },
            { criterion: 'Timeout path reports error, returns status and does not hang the sequencer', weight: 20 },
            { criterion: 'Reset abort path completes the item and recovers cleanly for subsequent transfers', weight: 20 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        },
        {
          id: 'uvm-driver-lab2',
          title: 'Back-to-back valid/ready beats using try_next_item and protocol assertions',
          prompt: 'Extend the driver to support back-to-back beats without idle cycles using try_next_item, and bind SVA assertions to valid_ready_if that check (a) valid stays high and payload stable while ready is low, (b) valid does not change combined with payload between the accepting edge and the next edge except for a new valid beat. Run a 10-item sequence, count handshakes in a monitor, compare data/tag order, and show that the assertion checker reports zero failures for both the simple driver and the back-to-back driver.',
          expectedOutcome: 'Monitor counts exactly 10 handshakes with data and tag matching the sequence order; back-to-back mode shows consecutive valid-high cycles with no idle gap between items; assertions report zero failures; test verifies at most one idle cycle at the end of the burst.',
          solutionOutline: 'Use try_next_item after the accepting edge: if a next item exists, drive its data/tag/valid in the same post-edge update; otherwise deassert valid, call item_done for the completed item, and block on get_next_item. Track the currently active item so item_done and response use the correct request. Add a monitor counting valid&&ready beats and comparing with expected queue. Add SVA properties: valid && !ready |=> valid && $stable({data,tag}); and a cover property for back-to-back valid.',
          rubric: [
            { criterion: 'Back-to-back driver presents consecutive beats correctly with valid held high', weight: 30 },
            { criterion: 'item_done and responses are issued exactly once per item in the correct order', weight: 25 },
            { criterion: 'Monitor verifies count and ordering of all 10 transfers', weight: 20 },
            { criterion: 'SVA assertions pass on legal traffic and would catch stability violations (demonstrated by a quick injected bug)', weight: 15 },
            { criterion: 'Test reports pass/fail automatically with zero UVM errors', weight: 10 }
          ],
          tool: 'Any UVM 1.2-compatible simulator with SVA support'
        }
      ],
      examples: [
        {
          id: 'uvm-driver-ex1',
          title: 'valid_ready_item, valid_ready_driver and interface clocking block with response and timeout handling',
          language: 'uvm',
          notes: 'Requires UVM 1.2 and the valid_ready_if interface from the lesson. The driver must be connected to a typed sequencer in the agent connect_phase and its vif set via uvm_config_db.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Each sequence item is driven on the valid/ready interface, responses return with status 00, 10 or 11 as appropriate, and the UVM report summary shows zero unexpected errors.'
        }
      ],
      references: [
        { title: 'Universal Verification Methodology (UVM) 1.2 Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 User\'s Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 14 Clocking blocks; Clause 16 Assertions', kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' }
      ],
      sources: [
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' },
        { url: 'https://www.accellera.org/images/downloads/standards/uvm/uvm_users_guide_1.2.pdf', licence: 'Accellera UVM 1.2 User Guide (paraphrased)', accessed: '2026-12-28', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['uvm', 'driver', 'sequence-item', 'clocking-block', 'virtual-interface', 'valid-ready', 'handshake', 'responses']
    }
  },
];
