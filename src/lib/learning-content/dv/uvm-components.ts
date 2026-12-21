import type { LearningTopic } from '../types';

export const dvUvmComponentsTopics: LearningTopic[] = [
  {
    slug: 'uvm-phases',
    name: 'UVM Phases',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    summary: 'The UVM phasing model in depth: function phases for building and checking, task phases for runtime, objections and drain time, and the 12 runtime sub-phases.',
    keyConcepts: [
      'build_phase (top-down) vs connect_phase (bottom-up)',
      'run_phase and runtime sub-phases',
      'raise_objection / drop_objection',
      'drain time & phase_ready_to_end',
      'phase ordering & traversal',
      'domain & phase jumping',
    ],
    body: `## Overview

UVM builds and runs a testbench in a fixed, synchronized sequence of **phases**. Every component moves through the same phase at the same time, which guarantees that:

- all components exist before any of them is connected,
- configuration is applied before simulation starts,
- every component starts running at the same simulation time,
- results are checked and reported in a deterministic order.

Phases are what make UVM testbenches composable: an agent written by another team plugs into a test's environment and automatically builds, connects, runs and reports in lockstep with everything else.

## Learning objectives

- List the UVM common phases and the runtime sub-phases, and state which are functions and which are tasks.
- Explain top-down vs bottom-up phase traversal and why \`build_phase\` creates children.
- Use objections, drain time and \`phase_ready_to_end\` to control when a test ends.
- Choose between \`run_phase\` and the runtime sub-phases (reset, configure, main, shutdown).
- Debug a test that ends immediately, hangs forever, or runs stimulus twice.
- Know the phase-related rules for factory creation and \`uvm_config_db\` access.

## The phase list

UVM 1.2 has **nine common phases** plus **twelve runtime sub-phases** that execute in parallel with \`run_phase\`:

| # | Phase | Kind | Traversal | Purpose |
|---|---|---|---|---|
| 1 | \`build_phase\` | function | top-down | Create child components via the factory; fetch configuration |
| 2 | \`connect_phase\` | function | bottom-up | Connect TLM ports, exports, analysis ports; assign sequencers |
| 3 | \`end_of_elaboration_phase\` | function | bottom-up | Final topology and configuration checks before time starts |
| 4 | \`start_of_simulation_phase\` | function | bottom-up | Print topology, open files, one-time setup |
| 5 | \`run_phase\` | **task** | parallel | Time-consuming simulation; runs across all runtime sub-phases |
| — | runtime sub-phases (12) | **task** | parallel | Optional ordered runtime stages (see below) |
| 6 | \`extract_phase\` | function | bottom-up | Gather results from components |
| 7 | \`check_phase\` | function | bottom-up | End-of-test checks (e.g., scoreboard queues empty) |
| 8 | \`report_phase\` | function | bottom-up | Print summaries, pass/fail verdicts |
| 9 | \`final_phase\` | function | top-down | Final cleanup (close files, print final status) |

**Top-down vs bottom-up:** In a top-down phase, the test (\`uvm_test_top\`) runs first, then its children, then grandchildren. \`build_phase\` must be top-down because a parent creates its children — the children don't exist until the parent's \`build_phase\` has run. \`connect_phase\` is bottom-up so that every child has already built its ports and sub-components before the parent wires them together.

## Function phases in detail

### build_phase — create and configure

~~~verilog
class bus_agent extends uvm_agent;
  \`uvm_component_utils(bus_agent)

  bus_sequencer sqr;
  bus_driver    drv;
  bus_monitor   mon;
  virtual bus_if vif;
  uvm_active_passive_enum is_active = UVM_ACTIVE;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    // 1. Configuration first — it decides what to build.
    if (!uvm_config_db #(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "bus_if was not set for this agent")
    void'(uvm_config_db #(uvm_active_passive_enum)::get(this, "", "is_active", is_active));

    // 2. Create children through the factory, never with new().
    mon = bus_monitor::type_id::create("mon", this);
    if (is_active == UVM_ACTIVE) begin
      sqr = bus_sequencer::type_id::create("sqr", this);
      drv = bus_driver::type_id::create("drv", this);
    end

    // 3. Publish the interface downward to children.
    uvm_config_db #(virtual bus_if)::set(this, "mon", "vif", vif);
    if (is_active == UVM_ACTIVE)
      uvm_config_db #(virtual bus_if)::set(this, "drv", "vif", vif);
  endfunction
endclass
~~~

Rules for \`build_phase\`:

- **Create every child component here** with \`type_id::create("name", this)\` so factory overrides can replace it.
- **Read config with \`uvm_config_db::get\` here** — later phases are too late to decide topology.
- **Never consume time** (it's a function) and never connect TLM ports here — children created later in the same phase still need to build themselves first.
- Call \`super.build_phase(phase)\` first, especially when extending a component (the base class may read field macros or config).

### connect_phase — wire TLM and handles

~~~verilog
class bus_env extends uvm_env;
  \`uvm_component_utils(bus_env)

  bus_agent      agent;
  bus_scoreboard sb;
  bus_coverage   cov;
  virtual_sequencer vsqr;

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    agent = bus_agent::type_id::create("agent", this);
    sb    = bus_scoreboard::type_id::create("sb", this);
    cov   = bus_coverage::type_id::create("cov", this);
    vsqr  = virtual_sequencer::type_id::create("vsqr", this);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);

    // Driver pulls items from the sequencer
    if (agent.sqr != null)
      agent.drv.seq_item_port.connect(agent.sqr.seq_item_export);

    // Monitor broadcasts observed transactions to scoreboard and coverage
    agent.mon.ap.connect(sb.act_imp);
    agent.mon.ap.connect(cov.analysis_export);

    // Virtual sequencer sees the real agent sequencer
    vsqr.bus_sqr = agent.sqr;
  endfunction
endclass
~~~

- \`connect_phase\` is for **connections only**: \`port.connect(export)\`, \`ap.connect(imp)\`, assigning sequencer handles, setting \`map.set_sequencer(...)\` for RAL.
- It runs bottom-up, so every child's ports and analysis exports exist by the time the parent's \`connect_phase\` executes.
- Check for missing optional components (e.g., passive agent has no sequencer) before dereferencing.

### end_of_elaboration, start_of_simulation, extract, check, report, final

- \`end_of_elaboration_phase\` — last chance to validate the built topology or adjust configuration before time 0.
- \`start_of_simulation_phase\` — print the topology (\`env.print()\`), start coverage, open log files. Time is still 0.
- \`extract_phase\` / \`check_phase\` — harvest results and assert end-of-test invariants (empty scoreboard queues, all expected transactions observed).
- \`report_phase\` — print pass/fail summaries and error counts (\`uvm_report_server\`).
- \`final_phase\` — runs after all objections have dropped and the report server has printed; avoid raising errors here.

## Runtime: run_phase and the 12 sub-phases

\`run_phase\` is a task that starts at time 0 and runs in parallel with all runtime sub-phases. The runtime sub-phases are optional, run sequentially in this order, and have both a task phase and a matching function phase (e.g., \`reset_phase\` and \`reset_process\`... \`reset_phase\` is a task; \`reset_process\`? No — the function-phase companion is not commonly used; stick to the task phases). The 12 runtime task phases are:

| Stage | Phases | Typical work |
|---|---|---|
| Reset | \`pre_reset_phase\` → \`reset_phase\` → \`post_reset_phase\` | Assert/deassert reset, wait for DUT ready |
| Configure | \`pre_configure_phase\` → \`configure_phase\` → \`post_configure_phase\` | Program CSR/registers, set up clock ratios |
| Main | \`pre_main_phase\` → \`main_phase\` → \`post_main_phase\` | **Actual stimulus and checking** |
| Shutdown | \`pre_shutdown_phase\` → \`shutdown_phase\` → \`post_shutdown_phase\` | Drain pipelines, quiesce interfaces |

~~~text
run_phase       : ██████████████████████████████████████████████████  (always runs)
reset_phase     : ████
configure_phase :     ██████
main_phase      :           ████████████████████████
shutdown_phase  :                                   ██████
extract/check/report/final follow after all runtime activity ends
~~~

**\`run_phase\` and the runtime sub-phases run in parallel.** If a test starts stimulus in both \`run_phase\` and \`main_phase\`, both will execute at the same time — a classic cause of duplicate transactions. Choose one style per testbench:

- **Simple tests/agents**: put all behavior in \`run_phase\` (drivers and monitors almost always implement \`run_phase\`).
- **Structured tests**: put reset/configure/main/shutdown stimulus in the runtime sub-phases and keep \`run_phase\` for nothing (or for components that don't care about stage).

Runtime phases have **domains**. Every runtime phase has a default domain that runs the full sequence; you can define a custom \`uvm_domain\` with only the phases you want, or synchronize two domains with \`domain.sync(...)\`. Advanced users use \`phase.jump(...)\` to restart from an earlier phase (e.g., jump back to \`reset_phase\` after an error-injection reset). Use these sparingly — they make regressions harder to reason about.

## Objections: controlling when the test ends

UVM does not know how long your test should run. Components tell it by **raising an objection** while they still have work to do. When the total objection count for a phase drops to zero (and the drain time has elapsed), the phase ends; after the last runtime stage completes, \`run_phase\` is killed and the function phases run.

~~~verilog
class smoke_test extends base_test;
  \`uvm_component_utils(smoke_test)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual task main_phase(uvm_phase phase);
    smoke_vseq vseq;
    phase.raise_objection(this, "Starting smoke sequence", 1);

    vseq = smoke_vseq::type_id::create("vseq");
    vseq.start(env.vsqr);          // blocks until the sequence finishes

    // Optional: let in-flight responses drain before dropping
    phase.get_objection().set_drain_time(this, 200ns);
    phase.drop_objection(this, "Smoke sequence complete", 1);
  endtask
endclass
~~~

Key points about objections:

- **\`raise_objection(this)\`** increments the count; **\`drop_objection(this)\`** decrements it. The optional arguments are a description for debug and a count (default 1).
- **Raise before starting a blocking sequence, drop after it returns.** Raising and immediately dropping (e.g., before a \`fork\`) ends the phase while stimulus is still running.
- **Drain time** (\`phase.get_objection().set_drain_time(component, time)\` or \`phase.phase_done.set_drain_time(this, time)\`) keeps the phase alive for extra time after the count reaches zero, so late responses and monitors can finish.
- **\`phase_ready_to_end(uvm_phase phase)\`** is a callback invoked when the phase is about to end. A component can raise a new objection inside it to delay the end (for example, wait until a scoreboard queue is empty and then \`phase.drop_objection(this)\`). \`uvm_component::phase_ready_to_end\` must call \`super.phase_ready_to_end(phase)\`.
- **\`all_dropped(uvm_objection objection)\`** is called when the count hits zero, before the phase ends — used in\`uvm_objection\` callbacks for final cleanup.
- **Simulation never ends by itself**: a test with no objections ends at time 0, runs extract/check/report, and exits. If no test raises an objection, you see zero-time simulation and failing checks.
- **Debugging a hang**: the test never drops an objection (sequence blocked on a driver that never calls \`item_done\`, or a \`forever\` loop in a sequence). Use \`+UVM_OBJECTION_TRACE\` or print \`phase.get_objection().get_objection_count(this)\` to find the culprit.
- **Monitoring components should not raise objections.** Only stimulus-generating components (tests, sequences, sometimes a virtual sequence) control the run time.

Objections raised inside a sequence: in UVM 1.2, if \`seq.start(sequencer, ..., phase)\` is given a \`starting_phase\` (or \`seq.set_starting_phase(phase)\` before \`start\`), the default \`pre_start()\` raises an objection and \`post_start()\` drops it. Inside \`body()\` you can also raise/drop directly on \`p_sequencer\`? No — use \`starting_phase.raise_objection(this)\` guarded by \`if (starting_phase != null)\`. Tests commonly raise in the phase task instead, which is easier to read.

## Worked example: structured test with runtime phases

~~~verilog
class base_test extends uvm_test;
  \`uvm_component_utils(base_test)
  bus_env env;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    env = bus_env::type_id::create("env", this);
  endfunction

  virtual function void end_of_elaboration_phase(uvm_phase phase);
    super.end_of_elaboration_phase(phase);
    // Print topology when +UVM_TOPOLOGY_DEBUG or high verbosity
    if (uvm_report_enabled(UVM_HIGH)) uvm_top.print_topology();
  endfunction

  virtual task reset_phase(uvm_phase phase);
    phase.raise_objection(this);
    // Reset is driven by tb_top or a reset agent; wait until DUT is out of reset
    @(posedge env.agent.vif.rst_n);
    repeat (5) @(posedge env.agent.vif.clk);
    phase.drop_objection(this);
  endtask

  virtual task configure_phase(uvm_phase phase);
    phase.raise_objection(this);
    begin
      apb_cfg_seq cfg = apb_cfg_seq::type_id::create("cfg");
      cfg.start(env.apb_agent.sqr);
    end
    phase.drop_objection(this);
  endtask

  virtual task main_phase(uvm_phase phase);
    phase.raise_objection(this);
    begin
      axi_traffic_seq traffic = axi_traffic_seq::type_id::create("traffic");
      traffic.start(env.axi_agent.sqr);
    end
    phase.get_objection().set_drain_time(this, 500ns);
    phase.drop_objection(this);
  endtask

  virtual task shutdown_phase(uvm_phase phase);
    phase.raise_objection(this);
    // Wait for outstanding DUT responses to complete
    wait (env.sb.pending() == 0);
    repeat (10) @(posedge env.agent.vif.clk);
    phase.drop_objection(this);
  endtask
endclass
~~~

Flow for this test: \`build_phase\` creates \`env\`; \`connect_phase\` wires TLM inside \`env\`; \`reset_phase\` waits for reset release; \`configure_phase\` programs registers; \`main_phase\` sends traffic and drains; \`shutdown_phase\` waits for outstanding responses; \`extract/check/report/final\` run after that.

## Common pitfalls

- **Creating components in \`connect_phase\` or later** — children must be created in \`build_phase\`; later creation misses phase callbacks.
- **Connecting TLM in \`build_phase\`** — the other side may not have built its ports yet; wait for \`connect_phase\`.
- **Reading config with \`get(this, "", ...)\` outside \`build_phase\`** for something that affects topology — by connect time the children are already built with the old value.
- **Forgetting \`super.build_phase(phase)\` / \`super.connect_phase(phase)\`** in derived components — base-class setup is skipped.
- **Mixing \`run_phase\` and runtime sub-phases with active stimulus** — both run concurrently, so sequences execute twice.
- **Raising an objection in \`run_phase\` of an agent or monitor** — it will keep the phase alive forever; only tests/sequences should manage objections.
- **Dropping the objection before the sequence finishes** — phase ends mid-transaction and late responses are lost; always drop after \`start()\` returns, and use drain time for post-sequence traffic.
- **Using \`#delay\` instead of waiting for events** inside phases — races with DUT responses and fragile at different clock frequencies.
- **Expecting \`final_phase\` to raise errors** — the report server has already printed the summary; do checks in \`check_phase\`.

## Interview questions & answers

**Q1. List the UVM common phases in order and classify them as function or task.** 
A: \`build_phase\` (function, top-down), \`connect_phase\` (function, bottom-up), \`end_of_elaboration_phase\` (function, bottom-up), \`start_of_simulation_phase\` (function, bottom-up), \`run_phase\` (task, parallel), \`extract_phase\` (function, bottom-up), \`check_phase\` (function, bottom-up), \`report_phase\` (function, bottom-up), \`final_phase\` (function, top-down).

**Q2. Why is \`build_phase\` top-down and \`connect_phase\` bottom-up?** 
A: \`build_phase\` creates children, so parents must execute before children exist. By the time \`connect_phase\` runs, all children have been built; running it bottom-up guarantees every child's ports and sub-components exist before the parent connects them.

**Q3. What happens if no objection is raised in a test?** 
A: The runtime phases end immediately at time 0 (or as soon as the phase's processes have nothing keeping them alive — for practical purposes, the phase ends when the objection count reaches zero), then extract/check/report/final run and simulation exits. The test does not simulate any cycles.

**Q4. What is drain time and when do you need it?** 
A: Drain time is an extra delay after the last objection is dropped before the phase actually ends. It lets in-flight responses, monitor broadcasts and scoreboard comparisons complete — useful for buses where the last transaction's response arrives after the sequence returns. Set it via \`phase.get_objection().set_drain_time(this, time)\` before dropping the objection.

**Q5. Difference between \`run_phase\` and \`main_phase\`?** 
A: \`run_phase\` is one task phase that runs for the whole simulation and is executed in parallel with the runtime sub-phases. \`main_phase\` is one of the 12 runtime sub-phases (part of the pre_reset…shutdown sequence) intended for main stimulus. Components can implement either; tests should implement stimulus in one of them, not both.

**Q6. Where do you call \`uvm_config_db::set\` for a virtual interface used by a driver?** 
A: Set it before the driver's \`build_phase\` executes — typically in the testbench top module's \`initial\` block or in the test using \`uvm_config_db#(virtual bus_if)::set(null, "uvm_test_top.env.agent*", "vif", vif)\`. The driver reads it with \`get(this, "", "vif", vif)\` in its \`build_phase\`.

**Q7. How do you delay the end of a phase when a scoreboard queue is not empty?** 
A: Override \`phase_ready_to_end(uvm_phase phase)\` in the scoreboard: when the phase is about to end and expected items remain, raise an objection and drop it when the queue drains (or after a timeout). Remember to call \`super.phase_ready_to_end(phase)\`.

**Q8. Why should only tests/sequences raise objections?** 
A: Objections define the test's lifetime. A component that raises an objection in every test (e.g., a monitor in \`run_phase\`) prevents the phase from ending unless it explicitly drops it, making tests hang or run for the wrong duration. Stimulus owners know when the test is done.

## Practice tasks

1. Build a minimal \`uvm_test\` with an \`env\` containing one agent; print the topology in \`start_of_simulation_phase\`, run one sequence in \`main_phase\`, and verify \`check_phase\` runs after drain time.
2. Intentionally forget to drop an objection and observe the hang; fix it with \`+UVM_OBJECTION_TRACE\` to identify the object holding the phase open.
3. Move the stimulus from \`run_phase\` to \`reset_phase\`/\`main_phase\` in the same test and confirm it is not executed twice.
4. Add a \`phase_ready_to_end\` callback in a scoreboard that delays phase end until a counter reaches zero.

## References & further reading

- IEEE 1800.2-2020 UVM Standard — Phase mechanism and objection classes.
- Accellera UVM 1.2 User Guide — Chapter 4 (Testbench architecture), Chapter 5 (Phasing).
- *The UVM Primer* (Ray Salemi) — chapters on phasing and objections.
- Verification Academy — "UVM Phasing" and "Objections" courses.
- UVM 1.2 reference source: \`uvm_phase.svh\`, \`uvm_objection.svh\`, \`uvm_domain.svh\`.
`,
  },
  {
    slug: 'uvm-sequencer',
    name: 'UVM Sequencer',
    difficulty: 'intermediate',
    estimatedMinutes: 28,
    summary: 'The UVM sequencer in depth: item handshake with the driver, request/grant/response routing, arbitration modes and priorities, lock/grab, and wiring inside an agent.',
    keyConcepts: [
      'uvm_sequencer #(REQ, RSP)',
      'start_item / finish_item',
      'get_next_item / item_done',
      'request, grant and response paths',
      'arbitration modes & priority',
      'lock() / grab() & is_blocked',
      'seq_item_port → seq_item_export',
    ],
    body: `## Overview

The UVM **sequencer** sits between sequences (which generate transactions) and the driver (which converts transactions into pin activity). It is a traffic controller: it arbitrates between multiple sequences that want to send items at the same time, delivers one item at a time to the driver, and routes responses back to the sequence that sent the request.

~~~text
   sequence A ─┐
   sequence B ─┼─▶ [  uvm_sequencer  ] ── item ──▶ [ uvm_driver ] ──▶ pins
   sequence C ─┘      arbitration        ◀── done ──
                         │
                         └── responses routed back to the originating sequence
~~~

Understanding the sequencer is the key to debugging \"my sequence is stuck\" — almost always a mismatch in the handshake or a driver that never calls \`item_done()\`.

## Learning objectives

- Explain the class parameters of \`uvm_sequencer\` and how to declare an agent sequencer.
- Trace an item from \`start_item\` to \`finish_item\` through arbitration and the driver handshake.
- Connect a sequencer to a driver and set up a virtual sequencer.
- Choose an arbitration mode and use priority, \`lock()\` and \`grab()\` correctly.
- Route responses from driver back to sequence and diagnose response-queue errors.
- Recognise and fix the classic sequencer deadlocks.

## Declaration and wiring

\`uvm_sequencer\` is parameterised by the request and response item types. The response type defaults to the request type, so both of these are valid:

~~~verilog
typedef uvm_sequencer #(bus_item)        bus_sequencer;  // RSP = REQ
typedef uvm_sequencer #(bus_item, bus_rsp) bus_rsp_sequencer;

// Or as a dedicated class when you need custom behaviour:
class bus_sequencer extends uvm_sequencer #(bus_item);
  \`uvm_component_utils(bus_sequencer)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
endclass
~~~

The sequencer exports a **pull port** on which the driver pulls items:

| Endpoint | Component | Type |
|---|---|---|
| \`seq_item_export\` | sequencer (implemented by \`uvm_seq_item_pull_imp\`) | \`uvm_seq_item_pull_imp #(REQ, RSP, this_type)\` |
| \`seq_item_port\` | driver (\`uvm_driver #(REQ, RSP)\`) | \`uvm_seq_item_pull_port #(REQ, RSP)\` |

Connect them in the agent's \`connect_phase\`:

~~~verilog
class bus_agent extends uvm_agent;
  \`uvm_component_utils(bus_agent)
  bus_sequencer sqr;
  bus_driver    drv;
  bus_monitor   mon;

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    mon = bus_monitor::type_id::create("mon", this);
    sqr = bus_sequencer::type_id::create("sqr", this);
    drv = bus_driver::type_id::create("drv", this);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    drv.seq_item_port.connect(sqr.seq_item_export);
  endfunction
endclass
~~~

In a **passive agent** (\`is_active == UVM_PASSIVE\`) the sequencer and driver are not created at all — a passive agent only monitors.

## The item handshake in detail

A sequence does not push items into the sequencer directly; it uses a blocking two-step handshake:

~~~verilog
class write_seq extends uvm_sequence #(bus_item);
  \`uvm_object_utils(write_seq)
  rand int unsigned num_items = 4;

  function new(string name = "write_seq");
    super.new(name);
  endfunction

  virtual task body();
    repeat (num_items) begin
      bus_item req = bus_item::type_id::create("req");

      // 1. Wait for the sequencer to grant this sequence access
      start_item(req);

      // 2. Randomize after the grant (or set fields deterministically)
      if (!req.randomize() with { write == 1; })
        \`uvm_fatal("SEQ", "Randomization of bus_item failed")

      // 3. Send the item to the driver and block until item_done()
      finish_item(req);
    end
  endtask
endclass
~~~

What happens inside each call:

1. **\`start_item(req)\`** — the sequence requests a grant from the sequencer's arbiter. The sequence blocks here until the arbiter selects it. When granted, the sequence has exclusive permission to prepare and hand over the item. (Overloads: \`start_item(req, priority, sequencer)\` to set priority and target a specific sequencer.)
2. Between \`start_item\` and \`finish_item\` you call \`req.randomize()\` or set fields. This is the recommended place to randomize because late randomisation lets constraints see test state that changed while waiting in arbitration.
3. **\`finish_item(req)\`** — sends the item to the sequencer's request FIFO (the driver's \`get_next_item\` unblocks) and then waits until the driver calls \`item_done()\`. If the driver supplies a response, \`finish_item\` returns when the item is done — the sequence then retrieves any response explicitly (see below).

On the driver side, the matching loop is:

~~~verilog
forever begin
  seq_item_port.get_next_item(req);   // blocks until a sequence sends an item
  drive_item(req);                    // consume time: drive the bus
  seq_item_port.item_done();          // unblocks finish_item() in the sequence
end
~~~

**Request–grant–response**: the sequencer supports detailed handshake methods (\`wait_for_grant\`, \`send_request\`, \`wait_for_item_done\`). \`start_item\`/\`finish_item\` wrap these; only use the lower-level methods if you are building custom sequence base classes.

## Arbitration, priority and locking

When several sequences call \`start_item\` at the same time, the sequencer's arbiter chooses which one proceeds. Set the mode with \`sqr.set_arbitration(mode)\` (a per-call override can also be passed to \`start_item\`):

| Mode | Behaviour |
|---|---|
| \`UVM_SEQ_ARB_FIFO\` (default) | First request to arrive is granted first; priority is ignored |
| \`UVM_SEQ_ARB_WEIGHTED\` | Randomised grant weighted by the sequence's priority |
| \`UVM_SEQ_ARB_RANDOM\` | Random grant, weights ignored |
| \`UVM_SEQ_ARB_STRICT_FIFO\` | Highest priority wins first; ties served FIFO |
| \`UVM_SEQ_ARB_STRICT_RANDOM\` | Highest priority wins first; ties chosen randomly |
| \`UVM_SEQ_ARB_USER\` | Calls the sequencer's \`user_priority_arbitration()\` method |

Sequence priority is set when the sequence starts: \`seq.start(sqr, null, 200)\` gives priority 200; the default is 100. Higher numbers mean higher priority in strict modes.

### Exclusive access: \`lock()\` and \`grab()\`

Sometimes a sequence must run a group of items without interleaving from other sequences — for example a register write followed by a read-modify-write, or an atomic burst. The sequence calls:

- \`lock(sequencer)\` — waits until all items **already requested** by other sequences have been granted, then blocks all other sequences until \`unlock(sequencer)\`.
- \`grab(sequencer)\` — takes effect **immediately** (ahead of other waiting requests) and blocks all other sequences until \`ungrab(sequencer)\`.
- \`is_blocked(sequencer)\` — returns 1 if the sequencer is currently locked/grabbed by another sequence.
- \`lock()\` / \`grab()\` can be called with no argument from inside a sequence started on a sequencer to refer to that sequencer.

~~~verilog
virtual task body();
  bus_item w, r;
  lock(m_sequencer);           // reserve the bus for this sequence

  w = bus_item::type_id::create("w");
  start_item(w);
  w.addr = 32'h0000_0010; w.data = 32'h1; w.write = 1;
  finish_item(w);

  r = bus_item::type_id::create("r");
  start_item(r);
  r.addr = 32'h0000_0010; r.write = 0;
  finish_item(r);
  bus_item rsp = bus_item::type_id::create("rsp");
  get_response(rsp);           // only if the driver sends responses

  unlock(m_sequencer);
endtask
~~~

Use \`lock\` when fairness is acceptable and \`grab\` for urgent atomic access (error handling, reset). Always pair lock/grab with unlock/ungrab — an exception or early return that skips unlock deadlocks the sequencer for every other sequence.

## Responses: sending data back to sequences

Read transactions, status results, and error codes travel back to the sequence through the response path. The driver creates a response item, copies the routing identifiers from the request, and sends it:

~~~verilog
task drive_item(bus_item req);
  bus_item rsp;
  // ... perform bus transfer ...
  if (!req.write) begin
    rsp = bus_item::type_id::create("rsp");
    rsp.set_id_info(req);           // copy sequence_id and transaction_id
    rsp.data = captured_read_data;
    seq_item_port.item_done(rsp);   // preferred: done + response in one call
  end else begin
    seq_item_port.item_done();      // no response
  end
endtask
~~~

The sequence receives the response after \`finish_item(req)\` returns:

~~~verilog
finish_item(req);
begin
  bus_item rsp;
  get_response(rsp);                // blocks until the matching response arrives
  \`uvm_info("SEQ", $sformatf("read data = 0x%08h", rsp.data), UVM_LOW)
end
~~~

- **Pairing**: \`set_id_info(req)\` copies \`sequence_id\` and \`transaction_id\` so the sequencer routes the response to the right sequence and \`get_response\` matches the right request. Forgetting it causes a \"sequence receives response it did not request\" fatal.
- **\`get_response(rsp, transaction_id)\`**: pass the request's \`transaction_id\` if multiple requests are in flight and you need a specific response.
- **\`item_done(rsp)\` vs \`put_response(rsp)\`**: \`item_done(rsp)\` both finishes the request and queues the response; \`put_response(rsp)\` sends a response without ending the current request (useful when the driver calls \`item_done()\` early and sends responses later, e.g., pipelined protocols).
- **Response queue depth**: each sequence has a response queue (default depth 8). If the driver sends more responses than the sequence consumes, simulation stops with a \"response queue overflow\" error. Consume responses promptly, call \`set_response_queue_depth()\` / \`set_response_queue_error_report_disabled()\`, or use \`use_response_handler(1)\` and override \`response_handler(rsp)\` for callback-style handling.
- **Pipelined drivers** use \`seq_item_port.get(req)\` (instead of \`get_next_item\`) which returns immediately after the item is pulled and lets the driver call \`item_done()\` at a later time; multiple items can be in flight. The sequence side is unchanged.

## Virtual sequencer

A **virtual sequencer** is usually a plain \`uvm_sequencer\` (or class extending it) that has no driver and no items. It holds handles to the real sequencers of several agents so a virtual sequence can start sequences on each of them:

~~~verilog
class virtual_sequencer extends uvm_sequencer;
  \`uvm_component_utils(virtual_sequencer)

  bus_sequencer bus_sqr;
  apb_sequencer apb_sqr;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
endclass
~~~

The environment assigns the handles in \`connect_phase\` (as shown in the UVM Phases lesson). A virtual sequence running on \`vsqr\` accesses them via \`p_sequencer.bus_sqr\`. Never send items to a virtual sequencer — there is no driver pulling them, so \`finish_item\` would hang forever.

## Debugging sequence hangs

| Symptom | Likely cause | Fix |
|---|---|---|
| Sequence blocks in \`finish_item\` forever | Driver never called \`item_done()\` (reset loop, exception path, waiting on a signal that never arrives) | Add watchdog/timeout in driver; ensure every \`get_next_item\` has a matching \`item_done\` |
| Sequence blocks in \`start_item\` forever | Another sequence called \`lock()\`/\`grab()\` and never unlocked; or a higher-priority sequence is monopolising a strict arbiter | Check lock/unlock pairing; inspect sequencer state |
| \`get_next_item\` never returns | Sequence never reached \`finish_item\`, or started on a different sequencer | Verify \`seq.start(sqr)\` uses the right sequencer; print item flow with \`+UVM_SEQ_DEBUG\` |
| Response overflow error | Driver sends responses that the sequence never calls \`get_response\` for | Add response consumption, \`use_response_handler\`, or increase queue depth |
| Fatal \"response queue, sequence...\" / wrong response | Missing \`rsp.set_id_info(req)\` | Copy id info before sending response |
| Duplicate transactions | Sequence started twice (e.g., in \`run_phase\` and \`main_phase\`), or \`start_item\` called without matching \`finish_item\` | Start once; check sequence lifecycle |

## Common pitfalls

- **Calling \`get_next_item()\` twice before \`item_done()\`** — protocol error in UVM; the driver loop must be strictly get → process → item_done.
- **Randomising after \`finish_item()\`** — the driver already has the handle; changes race with the driver reading fields.
- **Storing a handle and calling \`item_done()\` later while a new item is pulled** — use \`get()\` for pipelining, or create separate response objects; never reuse the request handle while the driver still holds it.
- **Using \`new()\` instead of \`type_id::create\` for items in sequences** — bypasses factory overrides of the item class.
- **Starting a sequence on the wrong sequencer type** — with \`uvm_declare_p_sequencer(bus_sequencer)\`, a mismatch triggers a fatal cast error; check the sequencer handle in the environment/virtual sequencer.
- **Forgetting that \`lock()\` blocks even the same test's other sequences** — only hold the lock for the minimal necessary window.
- **Custom arbiters expecting priority in FIFO mode** — FIFO ignores priority; use a strict mode or weighted/random mode.

## Interview questions & answers

**Q1. What is the role of the UVM sequencer?** 
A: It arbitrates among sequences that request to send items, delivers an item from the granted sequence to the driver via the pull port handshake, and routes responses back to the originating sequence. It decouples stimulus generation (sequences) from pin-level timing (driver).

**Q2. Explain the difference between \`start_item\` and \`finish_item\`.** 
A: \`start_item\` requests a grant from the sequencer and blocks until the sequence wins arbitration; after it returns, the sequence can randomize or fill the item. \`finish_item\` sends the item to the driver and blocks until the driver calls \`item_done()\` (and optionally sends a response).

**Q3. What is the difference between \`get_next_item()\` and \`get()\` in the driver?** 
A: \`get_next_item()\` blocks until a new item is available and must be followed by \`item_done()\` before the next \`get_next_item()\`. \`get()\` retrieves an item and lets the driver call \`item_done()\` later, enabling pipelined or out-of-order processing with multiple items in flight.

**Q4. How does a driver send a read response to a sequence?** 
A: Create a response item, copy routing info with \`rsp.set_id_info(req)\`, set the read data, and call \`seq_item_port.item_done(rsp)\` (or \`put_response(rsp)\` followed by \`item_done()\`). The sequence collects it with \`get_response(rsp)\` after \`finish_item(req)\`. The response must have \`set_id_info\` or routing fails.

**Q5. Difference between \`lock()\` and \`grab()\`?** 
A: \`lock()\` waits for requests already pending ahead of it to complete, then blocks other sequences. \`grab()\` takes immediate priority over all waiting requests, even those already queued. Both must be released with \`unlock()\` / \`ungrab()\`; use \`lock\` for ordinary atomic sequences and \`grab\` for urgent access.

**Q6. How does the sequencer arbitrate between sequences?** 
A: Using an arbitration mode: FIFO (arrival order, default), weighted (random weighted by priority), random, strict FIFO (highest priority first, FIFO ties), strict random (highest priority first, random ties), or user-defined. Priority is supplied when starting the sequence (\`seq.start(sqr, null, priority)\`) and can be overridden per \`start_item\` call.

**Q7. Why would a sequence hang in \`finish_item\`?** 
A: Most often the driver never calls \`item_done()\` because it is stuck waiting for a DUT signal, looping in reset handling, or exited via a path that skips \`item_done\`. Other causes: the sequencer is locked by another sequence, or the sequence was started on a sequencer that no driver is connected to.

**Q8. What is a virtual sequencer and what does it contain?** 
A: A sequencer (usually a \`uvm_sequencer\` subclass) that has no driver attached and holds handles to the real sequencers of multiple agents. Virtual sequences started on it coordinate stimulus across interfaces. It never has items sent to its own FIFO.

## Practice tasks

1. Write a \`bus_item\`, a \`bus_sequencer\`, and two sequences started concurrently on the same sequencer. Observe FIFO arbitration, then switch to \`UVM_SEQ_ARB_STRICT_FIFO\` and give one sequence higher priority.
2. Implement a read transaction: the driver returns read data through \`item_done(rsp)\` and the sequence prints it using \`get_response(rsp)\`.
3. Deliberately omit \`item_done()\` in one driver branch and observe the hang; add a timeout watchdog so the driver reports an error and recovers.
4. Add a \`lock()\`/\`unlock()\` section around a write-then-read pair in one sequence and verify a second concurrent sequence's items do not interleave.

## References & further reading

- IEEE 1800.2-2020 UVM Standard — \`uvm_sequencer\`, \`uvm_sequencer_base\`, \`uvm_seq_item_pull_port\`.
- Accellera UVM 1.2 User Guide — Chapter 5 (Sequences and sequencers), Chapter 6 (Transactions).
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapter 11 (UVM sequences).
- *The UVM Primer* (Ray Salemi) — sequence/sequencer/driver walkthrough.
- Verification Academy — \"UVM Sequences\" and \"Sequencer Arbitration\" sessions.
`,
  },
  {
    slug: 'uvm-driver',
    name: 'UVM Driver',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    summary: 'Build production-quality UVM drivers: virtual interface + clocking blocks, reset-safe run loops, pipelined handshakes, read responses, timeouts and protocol timing without races.',
    keyConcepts: [
      'uvm_driver #(REQ, RSP) & seq_item_port',
      'virtual interface via uvm_config_db',
      'clocking block driving & sampling',
      'reset-safe run_phase loop',
      'valid/ready handshake & bursts',
      'response path (item_done(rsp))',
      'pipelines, timeouts & abort handling',
    ],
    body: `## Overview

A UVM **driver** is the active component that converts abstract sequence items into pin-level protocol activity on the DUT interface. It receives transactions from its sequencer, applies the protocol timing and waits for handshakes, and reports completion back to the sequence. Drivers never check DUT functionality — monitors and scoreboards do that — and never randomise stimulus: that belongs to sequences.

~~~text
sequence items ─▶ sequencer ─▶ [ driver ] ─▶ interface pins ─▶ DUT
                                   ▲                              │
                                   └──────── handshake ◀──────────┘
~~~

## Learning objectives

- Declare a \`uvm_driver #(REQ, RSP)\` and connect its \`seq_item_port\` to the sequencer.
- Obtain the virtual interface from \`uvm_config_db\` and drive exclusively through clocking blocks.
- Write a reset-safe \`run_phase\` loop that handles idle values, aborted transfers and shutdown.
- Implement valid/ready handshakes, multi-beat bursts and back-to-back transfers without races.
- Return read/status responses to sequences correctly.
- Add timeouts and error recovery so a misbehaving DUT never hangs a regression.

## Class skeleton

\`uvm_driver #(REQ, RSP)\` extends \`uvm_component\` and provides the \`seq_item_port\` (\`uvm_seq_item_pull_port #(REQ, RSP)\`). The response type defaults to \`REQ\`.

~~~verilog
class stream_driver extends uvm_driver #(stream_item);
  \`uvm_component_utils(stream_driver)

  virtual stream_if vif;          // handle to the DUT interface
  int unsigned     max_wait_cycles = 50;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db #(virtual stream_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "stream_if not found in config_db for driver")
  endfunction

  virtual task run_phase(uvm_phase phase);
    stream_item req;
    drive_idle();
    wait_reset_release();

    forever begin
      seq_item_port.get_next_item(req);   // block until a sequence sends an item
      drive_item(req);                    // protocol timing on the pins
      seq_item_port.item_done();          // tell the sequence the item is done
    end
  endtask

  virtual task drive_idle();
    vif.cb.valid <= 1'b0;
    vif.cb.data  <= '0;
    vif.cb.last  <= 1'b0;
  endtask

  virtual task wait_reset_release();
    // Wait until the DUT is out of reset before accepting any items
    do @(vif.cb); while (vif.rst_n !== 1'b1);
  endtask

  virtual task drive_item(stream_item req);
    vif.cb.valid <= 1'b1;
    vif.cb.data  <= req.data;
    vif.cb.last  <= req.last;

    do @(vif.cb); while (vif.cb.ready !== 1'b1);   // wait for slave handshake

    vif.cb.valid <= 1'b0;
    vif.cb.last  <= 1'b0;
  endtask
endclass
~~~

## Getting the virtual interface

- The driver cannot access hierarchical signals directly (it's an object, not a module). It stores a **virtual interface** handle, \`virtual stream_if vif\`.
- The testbench top module creates the interface instance and publishes it with \`uvm_config_db\`. The agent or test can set it for the driver, or the top can target a wildcard path:

~~~verilog
module tb_top;
  logic clk = 0, rst_n = 0;
  always #5 clk = ~clk;

  stream_if #(8) sif (.clk(clk), .rst_n(rst_n));
  stream_dut      dut (.clk(clk), .rst_n(rst_n), .s(sif.slave));

  initial begin
    uvm_config_db #(virtual stream_if #(8))::set(null, "uvm_test_top.env.agent*", "vif", sif);
    run_test("stream_smoke_test");
  end
endmodule
~~~

- **Always fetch \`vif\` in \`build_phase\`** and fail fast with \`uvm_fatal\` if it is missing — debugging a null handle later is far harder.
- Remember the parameterisation: \`virtual stream_if #(8)\` in the config_db type must match the interface instance exactly.

## Driving through clocking blocks

Driving signals with blocking assignments right at \`@(posedge clk)\` creates races: depending on simulator event ordering, the DUT may sample the old or the new value. A **clocking block** removes the race by defining drive skews and sampling skews:

~~~verilog
interface stream_if #(parameter int WIDTH = 8) (input logic clk, input logic rst_n);
  logic             valid;
  logic             ready;
  logic [WIDTH-1:0] data;
  logic             last;

  clocking cb @(posedge clk);
    default input #1step output #1;
    input  valid, ready, data, last;
    output valid, data, last;
  endclocking
endinterface
~~~

- Drive with **non-blocking assignments** to clocking-block outputs: \`vif.cb.valid <= 1'b1;\` — the drive takes effect after the clock edge with the configured skew (#1 in this example, i.e., a small delay after the edge).
- Sample inputs through the clocking block: \`vif.cb.ready\` is the value just **before** the clock edge (\`input #1step\`), which is exactly what the DUT's flip-flops saw. Never mix direct signal reads with clocking-block drives for the same handshake.
- Sequence of a transfer: drive valid/data at edge N → wait \`@(vif.cb)\` at edge N+1 → check \`vif.cb.ready\` → if ready, transfer happened on edge N+1; deassert valid (or drive the next back-to-back item).
- Note the cycle count: \`vif.cb.valid <= 1;\` before \`@(vif.cb)\` drives after the current edge; the next clocking event samples the bus, and the DUT sees valid on that next edge. Drawing a cycle-by-cycle timeline on paper while writing the first driver prevents off-by-one errors.

## Handling reset and shutdown

A robust driver handles reset in every phase of its life — including reset asserted in the middle of a transfer.

~~~verilog
virtual task run_phase(uvm_phase phase);
  stream_item req;

  forever begin
    // 1. While reset is asserted, keep the bus idle.
    drive_idle();
    wait (vif.rst_n === 1'b1);
    @(vif.cb);

    // 2. Serve items until reset comes back.
    fork
      begin : item_loop
        forever begin
          seq_item_port.get_next_item(req);
          drive_item(req);
          seq_item_port.item_done();
        end
      end
      begin : reset_watch
        @(negedge vif.rst_n);
        \`uvm_info("DRV", "Reset asserted during transfer — aborting", UVM_MEDIUM)
      end
    join_any
    disable fork;

    // 3. Any request in flight is dropped; the sequence may retry.
    //    Some drivers signal a reset response so sequences can react.
  end
endtask
~~~

- **Never wait inside reset handling forever**: the loop above re-enters, keeps idle, and resumes when reset is released.
- **Aborted transfers**: if reset arrives mid-burst, discard the remainder, drive idle, and complete or fail the item (call \`item_done()\` so the sequence doesn't stay blocked; optionally send a response with an error flag).
- **End of test**: when the test drops its objection, the phase is killed and \`run_phase\` stops; make sure this happens after all items complete (drain time in the test) so no sequence is left mid-\`finish_item\`.

## Multi-beat bursts and back-to-back transfers

For burst protocols (AXI, stream with \`last\`, PCIe TLPs), a single sequence item usually represents a whole burst. The driver loops over beats:

~~~verilog
virtual task drive_item(stream_item req);
  int unsigned beat = 0;
  while (beat < req.data_q.size()) begin
    vif.cb.valid <= 1'b1;
    vif.cb.data  <= req.data_q[beat];
    vif.cb.last  <= (beat == req.data_q.size() - 1);

    do @(vif.cb); while (vif.cb.ready !== 1'b1);   // handshake accepted on this edge
    beat++;
  end
  vif.cb.valid <= 1'b0;
  vif.cb.last  <= 1'b0;
endtask
~~~

- With this loop, the next beat's valid stays high across consecutive cycles — **back-to-back beats** with no idle bubble. For back-to-back *items*, the outer loop naturally drives the next item immediately after \`item_done\`.
- A slave may accept a beat on the same cycle valid is first seen; the \`do @(vif.cb); while (!ready)\` pattern samples \`ready\` at the next edge and handles both zero-wait and wait-state slaves.
- Keep queues inside the item and randomise them in the sequence with constraints; the driver must not modify transaction fields.

## Read responses and error reporting

When the protocol returns data after a request (reads, status responses), the driver builds a response item:

~~~verilog
virtual task drive_item(stream_item req);
  if (req.write) begin
    vif.cb.write <= 1'b1;
    // ... drive write ...
    seq_item_port.item_done();
  end else begin
    stream_item rsp = stream_item::type_id::create("rsp");
    rsp.set_id_info(req);                       // route response to the right sequence
    // ... drive read and sample rdata ...
    rsp.data = vif.cb.rdata;
    rsp.resp = error_seen ? 2'b10 : 2'b00;      // e.g., SLVERR / OKAY
    seq_item_port.item_done(rsp);
  end
endtask
~~~

- Call \`rsp.set_id_info(req)\` **before** sending the response — otherwise the sequencer cannot route it.
- A single driver cannot send a response before the sequence expects it; sequences call \`get_response(rsp)\` after \`finish_item()\` (or register a response handler). If the test never reads responses, either don't send them or configure the sequence's response queue appropriately.
- Report protocol/configuration errors from the driver with \`uvm_error\` and include the transaction context (\`req.sprint()\` or \`req.convert2string()\`).

## Timeouts and pipelining

**Timeouts.** If the DUT never asserts \`ready\`, the driver must not block forever. Wrap the wait in a fork with a watchdog:

~~~verilog
virtual task wait_ready(int unsigned max_cycles, output bit timed_out);
  timed_out = 0;
  fork
    begin : wait_blk
      do @(vif.cb); while (vif.cb.ready !== 1'b1);
    end
    begin : timeout_blk
      repeat (max_cycles) @(vif.cb);
      timed_out = 1;
    end
  join_any
  disable fork;
endtask
~~~

On timeout, deassert valid, report \`uvm_error\`, and still call \`item_done()\` (or \`item_done(rsp)\` with an error code) so sequences do not hang. Use the same pattern only where a timeout is legal — in normal tests a hung handshake is a DUT bug and the timeout makes it visible instead of stalling the regression.

**Pipelining.** For protocols that accept multiple outstanding requests (AXI, caches, DMA), a driver can pull the next item before the previous completes by using \`get(req)\` instead of \`get_next_item(req)\` and calling \`item_done()\` separately:

~~~verilog
virtual task run_phase(uvm_phase phase);
  stream_item req, rsp;
  drive_idle();
  wait (vif.rst_n === 1'b1);
  forever begin
    seq_item_port.get(req);
    fork
      automatic stream_item item = req;
      begin
        // drive item; when accepted, create and send response if needed
        drive_pipelined(item);
        seq_item_port.item_done();
      end
    join_none
    // avoid spawning an unbounded number of threads with a semaphore or counter
  end
endtask
~~~

Most block-level drivers do **not** need pipelining — the simple \`get_next_item\` / \`item_done\` loop is easier to verify. Use pipelining only when the protocol requires overlapping requests, and manage concurrency with a semaphore or outstanding-count limit so the driver cannot be flooded.

## Common pitfalls

- **Blocking assignments on interface signals at \`posedge clk\`** — races with the DUT. Always drive via clocking blocks (or apply a small output skew in a clocking block).
- **Reading \`vif.ready\` directly instead of \`vif.cb.ready\`** — you see post-edge updates instead of what the DUT sampled.
- **Forgetting \`item_done()\` on any path** (error, timeout, reset) — every sequence using this driver hangs.
- **Calling \`drive_item\` before reset is released** — DUT ignores or corrupts the first transaction.
- **Creating the response with \`new()\` or without \`set_id_info()\`** — factory overrides missed and response routing fails.
- **Randomising or modifying the request in the driver** — breaks the sequence/driver contract; randomise in the sequence between \`start_item\` and \`finish_item\`.
- **Check DUT outputs in the driver to decide behaviour** — drivers drive; monitors observe and check. Drivers may sample handshake signals (\`ready\`) to time the transfer, but functional checks belong in assertions, monitors and scoreboards.
- **Using \`uvm_config_db::get\` in \`run_phase\`** — configuration must be read in \`build_phase\`; fetching late returns defaults and hides mistakes.
- **Forgetting to set idle values on *all* driven signals after reset/shutdown** — leftover \`valid\` or \`last\` causes phantom transfers during the next phase.

## Interview questions & answers

**Q1. What is a UVM driver and how does it differ from a monitor?** 
A: A driver is an active component that pulls items from the sequencer and drives pins according to protocol timing, including handshakes and responses. A monitor is passive: it observes pins, reconstructs transactions and broadcasts them via an analysis port. The driver controls stimulus; the monitor observes both stimulus and response.

**Q2. Why must a driver use a clocking block?** 
A: Clocking blocks provide race-free sampling (e.g., \`input #1step\` samples just before the clock edge, matching what the DUT's flip-flops see) and deterministic driving (e.g., \`output #1\` drives after the edge). Writing interface signals directly at \`posedge clk\` races with DUT non-blocking updates and produces nondeterministic simulation results.

**Q3. When is a driver's \`item_done()\` called for a pipelined protocol?** 
A: For a simple non-pipelined protocol, after the item's transfer completes on the bus. For pipelined protocols where multiple requests can be outstanding, the driver uses \`get(req)\` and may call \`item_done()\` when the request is accepted into the pipeline, sending responses later via \`put_response(rsp)\`; or it tracks outstanding items and calls \`item_done()\` when the corresponding response completes.

**Q4. How does a driver return read data to a sequence?** 
A: It creates a response item, copies routing info with \`rsp.set_id_info(req)\`, fills in the read data/status and calls \`seq_item_port.item_done(rsp)\` (or \`put_response(rsp)\` then \`item_done()\`). The sequence retrieves it via \`get_response(rsp)\` after \`finish_item(req)\`.

**Q5. How should a driver handle reset?** 
A: Drive idle values on all outputs during reset, wait for reset deassertion before pulling items, and abort/discard any transfer in progress when reset re-asserts. Any item handed to the driver must still get an \`item_done()\` (optionally with an error response) so the sequence is not blocked permanently.

**Q6. Where does the driver get its virtual interface, and what if it is null?** 
A: In \`build_phase\` from \`uvm_config_db#(virtual if_type)::get(this, "", "vif", vif)\`, set by the testbench top or test. If the lookup fails the driver should immediately \`uvm_fatal\` — continuing with a null virtual interface causes null-object errors when accessing \`vif.cb\`.

**Q7. What is a timeout watchdog in a driver and why is it needed?** 
A: A parallel process that waits a maximum number of cycles for a handshake and reports an error if it never arrives, then deasserts valid and completes the item. It turns a DUT hang (or driver bug) into a clear test failure instead of an infinite regression hang.

**Q8. Why should drivers not randomise sequence items or perform functional checks?** 
A: Randomisation is the sequence's responsibility and must happen between \`start_item\` and \`finish_item\` where test context is available; drivers apply timing. Functional checks belong in monitors, assertions and scoreboards so that checking is independent of the stimulus path and works in passive agents too.

## Practice tasks

1. Implement a simple \`stream_driver\` for a valid/ready interface with a ready signal that randomly stalls; add a cycle-accurate timeline comment showing when valid, ready and the transfer occur.
2. Extend the driver to support a burst item with a queue of beats and \`last\` on the final beat; verify back-to-back beats with no idle cycles.
3. Add a reset-abort path: assert reset mid-burst and confirm the driver returns to idle and the sequence does not hang.
4. Add a response path for a read transaction and a sequence that prints the read data.
5. Add a watchdog timeout of 20 cycles and write a test that leaves \`ready\` low to observe the error message and clean recovery.

## References & further reading

- IEEE 1800.2-2020 UVM Standard — \`uvm_driver\`, \`uvm_seq_item_pull_port\`, \`uvm_sequence_item\`.
- Accellera UVM 1.2 User Guide — Chapter 5 (Drivers and sequencers), Chapter 13 (TLM).
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapter 11 (UVM driver patterns).
- *The UVM Primer* (Ray Salemi) — driver/sequencer walkthrough.
- Verification Academy — \"UVM Driver\" and \"Clocking Blocks\" sessions.
`,
  },
];
