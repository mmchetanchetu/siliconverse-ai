import type { LearningTopic } from './types';

export const designVerificationTopics: LearningTopic[] = [
  {
    slug: 'systemverilog-basics',
    name: 'SystemVerilog Basics',
    difficulty: 'beginner',
    estimatedMinutes: 15,
    summary: 'The data types, procedural blocks and arrays that modern verification and RTL code rely on every day.',
    keyConcepts: ['logic vs bit', 'always_ff / always_comb', 'packed & unpacked arrays', 'structs and enums', 'queues'],
    body: `## Overview

SystemVerilog extends Verilog with stronger typing, cleaner procedural blocks and rich data structures. Almost every UVM testbench and modern RTL block depends on these basics.

## Data types

- \`logic\` is a 4-state type (0, 1, X, Z). It replaces \`reg\` and single-driver \`wire\` in most RTL.
- \`bit\` is 2-state (0, 1). Faster in simulation, but it hides X-propagation bugs — avoid it for design signals.
- Use \`int\`, \`byte\`, \`shortint\` and \`longint\` for 2-state arithmetic variables.
- \`wire\` is still required for nets with multiple drivers or for module ports driven externally.

## Procedural blocks

~~~verilog
typedef enum logic [1:0] { IDLE = 2'b00, RUN = 2'b01, DONE = 2'b10 } state_t;

module counter (input logic clk, input logic rst_n, output logic [3:0] count);
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) count <= 4'd0;
    else        count <= count + 4'd1;
  end
endmodule
~~~

- \`always_ff\` — sequential logic, non-blocking assignments (\`<=\`).
- \`always_comb\` — combinational logic, blocking assignments (\`=\`); the tool checks sensitivity for you.
- \`always_latch\` — intentional latches only.

## Arrays and structures

- Packed: \`logic [7:0][3:0] data;\` (a vector, bit-selectable).
- Unpacked: \`logic [7:0] mem [0:255];\` (an array of elements).
- Dynamic arrays (\`int a[];\`), queues (\`int q[$];\`) and associative arrays (\`int m[string];\`) are workhorses in testbenches.
- \`typedef struct packed\` groups fields into a vector; \`typedef enum\` gives states readable names.

## Common pitfalls

- Mixing blocking and non-blocking assignments in the same sequential block.
- Using \`bit\` for DUT or testbench signals so X values silently become 0.
- Indexing a packed array in the opposite order from what you intended.

## Interview check

- What is the difference between \`logic\`, \`bit\` and \`reg\`?
- Why is \`always_comb\` preferred over \`always @(*)\`?
- When would you still use \`wire\` in SystemVerilog?
`,
  },
  {
    slug: 'oop-concepts',
    name: 'OOP Concepts',
    difficulty: 'beginner',
    estimatedMinutes: 15,
    summary: 'Classes, inheritance, polymorphism and virtual methods — the object model that UVM testbenches are built on.',
    keyConcepts: ['classes and objects', 'inheritance', 'virtual methods', 'polymorphism', 'shallow copy'],
    body: `## Overview

SystemVerilog classes bring object-oriented programming into verification. UVM components, transactions, sequences and analysis ports are all classes, so understanding dispatch and copying is essential.

## Core ideas

- **Encapsulation** — keep data and the methods that operate on it together; use \`local\` and \`protected\` to restrict access.
- **Inheritance** — \`class derived extends base;\` reuses behaviour and adds specialization.
- **Polymorphism** — a base-class handle can point to a derived object. A method declared \`virtual\` in the base class is dispatched at runtime to the derived implementation.
- **Constructors** — \`function new(string name = "txn");\` allocates an object; always call \`super.new(name)\` in derived classes.
- **Copy** — SystemVerilog's built-in \`clone()\` / assignment performs a **shallow** copy for objects. Override \`do_copy\` (UVM) to deep-copy nested handles.

## Example

~~~verilog
class base_txn;
  virtual function string kind();
    return "base";
  endfunction
endclass

class read_txn extends base_txn;
  bit [31:0] addr;
  function new(bit [31:0] a = 0);
    addr = a;
  endfunction
  virtual function string kind();
    return $sformatf("read@0x%0h", addr);
  endfunction
endclass

// Polymorphic call
base_txn b;
read_txn r = new(32'h1000);
b = r;
$display("%s", b.kind()); // read@0x1000
~~~

## Common pitfalls

- Forgetting \`virtual\` on a base method, so calling through a base handle runs the base version.
- Assuming object assignment deep-copies nested objects.
- Declaring \`static\` members and then sharing them unintentionally between test instances.

## Interview check

- What happens if a method is not virtual and is called through a base-class handle?
- How does UVM's factory relate to OOP polymorphism?
- What is the difference between shallow copy and deep copy?
`,
  },
  {
    slug: 'constraints',
    name: 'Constraints',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Constrained-random stimulus: rand variables, constraint blocks, distribution, implication and solver ordering.',
    keyConcepts: ['rand / randc', 'randomize() with', 'dist and inside', 'implication ->', 'solve ... before'],
    body: `## Overview

Constrained-random verification replaces hand-written vectors with a solver that produces legal, varied stimulus. You declare random variables and describe the legal space with constraint blocks.

## Syntax essentials

- \`rand\` — re-randomized on every \`randomize()\`; \`randc\` — cycles through all values before repeating.
- Constraints can be written inline, in named \`constraint\` blocks, or passed with \`randomize() with { ... }\`.
- Operators: \`inside { ... }\`, \`dist { ... }\`, implication \`->\`, \`if/else\`, \`foreach\`, and \`solve ... before\` to control distribution order.
- \`soft\` constraints are defaults that can be overridden by harder constraints.
- \`constraint_mode(0/1)\` and \`rand_mode(0/1)\` disable constraints or variables at runtime.
- \`pre_randomize()\` and \`post_randomize()\` run before and after the solve.

## Example

~~~verilog
class packet;
  rand bit [1:0]  kind;
  rand bit [7:0]  len;
  rand bit [31:0] addr;
  rand bit [7:0]  payload[];

  constraint c_len {
    len inside {[1:64]};
    (kind == 0) -> len <= 16;          // short control packets
  }
  constraint c_addr {
    addr[1:0] == 2'b00;                 // word aligned
  }
  constraint c_dist {
    kind dist { 0 := 40, 1 := 30, 2 := 20, 3 := 10 };
  }
  constraint c_size {
    payload.size() == len;
    solve kind before len;              // pick kind first
  }
endclass
~~~

Call \`p.randomize() with { kind == 2; }\` to add a per-test constraint.

## Common pitfalls

- **Over-constraining** — conflicting constraints make \`randomize()\` return 0; always check the return value.
- Using \`dist\` without accounting for weights on values that are later excluded.
- Expecting \`solve ... before\` to fix an unsolvable model rather than only guiding distribution.
- Forgetting to disable a constraint that contradicts test-specific inline constraints.

## Interview check

- What is the difference between \`rand\` and \`randc\`?
- When would you use \`soft\` constraints and \`solve ... before\`?
- How do you debug a failing \`randomize()\` call?
`,
  },
  {
    slug: 'assertions-sva',
    name: 'Assertions (SVA)',
    difficulty: 'intermediate',
    estimatedMinutes: 20,
    summary: 'Immediate and concurrent assertions that check temporal protocol behaviour directly in simulation and formal.',
    keyConcepts: ['immediate vs concurrent', '|-> and |=>', 'disable iff', '$rose / $fell', 'cover property'],
    body: `## Overview

SystemVerilog Assertions (SVA) express design intent as temporal properties. The simulator evaluates them every clock, and the same properties can be proven formally.

## Immediate vs concurrent

- **Immediate**: evaluated like a procedural statement, e.g. \`assert (data != 'x) else $error("X on data");\`.
- **Concurrent**: evaluated over clock ticks using \`property\` and \`sequence\` definitions.

Key operators:

| Operator | Meaning |
|---|---|
| \`|->\` | Overlapped implication: consequent starts in the same cycle |
| \`|=>\` | Non-overlapped: consequent starts the next cycle |
| \`##[1:3]\` | Delay range in cycles |
| \`[*n]\` | Repetition (consecutive) |
| \`$rose, $fell, $stable\` | Sampled-value transitions |
| \`$past(sig, n)\` | Value n clocks ago |
| \`disable iff (!rst_n)\` | Asynchronous reset / abort |

## Example — request/acknowledge handshake

~~~verilog
property p_req_gets_ack;
  @(posedge clk) disable iff (!rst_n)
  $rose(req) |-> ##[1:5] ack;
endproperty

a_req_ack: assert property (p_req_gets_ack)
  else $error("req not acknowledged within 5 cycles");

c_req_ack: cover property (p_req_gets_ack);

// Ack must only be high when a request is pending (allowing 1-cycle latency)
a_ack_has_req: assert property (@(posedge clk) disable iff (!rst_n)
  $rose(ack) |-> $past(req) || req);
~~~

## Common pitfalls

- Confusing overlapped (\`|->\`) and non-overlapped (\`|=>\`) implication — off-by-one errors follow.
- Forgetting that sampling happens in the preponed region; use \`$sampled\` or clocking blocks when reading signals driven on the same edge.
- Treating vacuous success as a real pass; use \`cover property\` to confirm the antecedent actually occurs.
- Missing \`disable iff\` so assertions fire during reset.

## Interview check

- What is the difference between \`|->\` and \`|=>\`?
- What does a vacuous pass mean and how do you detect it?
- How do local variables in sequences capture sampled values?
`,
  },
  {
    slug: 'coverage',
    name: 'Coverage',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Functional coverage with covergroups, coverpoints, crosses and bins — measuring whether stimulus exercised the plan.',
    keyConcepts: ['covergroup', 'coverpoint', 'cross coverage', 'bins / ignore_bins', 'coverage closure'],
    body: `## Overview

Coverage answers a different question from assertions: assertions say "nothing went wrong", coverage says "we actually tried it". Code coverage measures what lines/toggles ran; functional coverage measures whether the verification plan's scenarios occurred.

## Building a covergroup

- \`covergroup cg @(posedge clk);\` samples on an event or via \`cg.sample()\`.
- \`coverpoint\` splits a variable into \`bins\`; use \`bins\`, \`ignore_bins\`, \`illegal_bins\`, \`wildcard bins\`, transition bins and \`default\`.
- \`cross\` combines coverpoints; \`cross cp_a, cp_b\` creates a bin per combination.
- \`option.per_instance = 1;\` keeps per-instance coverage separate.
- Read with \`cg.get_inst_coverage()\` / \`cg.get_coverage()\`.

## Example

~~~verilog
covergroup cg_bus @(posedge clk);
  cp_kind: coverpoint kind {
    bins read  = {0};
    bins write = {1};
    bins burst = {2, 3};
    illegal_bins bad = {4};
  }
  cp_len: coverpoint len {
    bins single = {1};
    bins short  = {[2:8]};
    bins long   = {[9:64]};
  }
  cx_kind_len: cross cp_kind, cp_len {
    ignore_bins burst_single = binsof(cp_kind.burst) && binsof(cp_len.single);
  }
endgroup
~~~

## Closing coverage

1. Write a coverage plan from the spec (features, scenarios, illegal cases).
2. Implement covergroups and collect across seeds/tests.
3. Merge coverage, analyse holes, add stimulus (or exclusions with justification).
4. Repeat until functional coverage hits target and code coverage gaps are understood.

## Common pitfalls

- Chasing 100% code coverage without functional scenarios — or the reverse.
- Creating huge automatic crosses that explode into thousands of unreachable bins.
- Using \`ignore_bins\` when the case is actually an error (\`illegal_bins\` is stronger).
- Not sampling covergroups at the right event, producing constant or zero coverage.

## Interview check

- What is the difference between code coverage and functional coverage?
- When should a bin be \`ignore_bins\` rather than \`illegal_bins\`?
- How do you handle cross-coverage explosion?
`,
  },
  {
    slug: 'uvm-phases',
    name: 'UVM Phases',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'The UVM phasing model — build, connect, runtime phases with objections, shutdown and report phases.',
    keyConcepts: ['build_phase', 'connect_phase', 'run_phase objections', 'runtime phases', 'phase ordering'],
    body: `## Overview

UVM builds and runs a testbench in synchronized phases. Every component moves through the same phase sequence, which guarantees all components exist before they are connected and all are running at the same simulation time.

## Phase order

| Phase | Type | Purpose |
|---|---|---|
| \`build_phase\` | function, bottom-up | Create children and get config |
| \`connect_phase\` | function, bottom-up | Connect TLM ports/exports and analysis ports |
| \`end_of_elaboration_phase\` | function | Final topology checks |
| \`start_of_simulation_phase\` | function | Print topology, initial setup |
| \`run_phase\` | task, parallel | Main stimulus and monitoring |
| \`extract_phase\` | function | Collect results |
| \`check_phase\` | function | Assert end-of-test checks |
| \`report_phase\` | function | Summaries and pass/fail |
| \`final_phase\` | function | Cleanup |

The runtime sub-phases (\`pre_reset\`, \`reset\`, \`post_reset\`, \`pre_configure\`, \`configure\`, \`post_configure\`, \`pre_main\`, \`main\`, \`post_main\`, \`shutdown\`) run in parallel with \`run_phase\` and are optional.

## Objections

\`raise_objection(this)\` / \`drop_objection(this)\` inside a runtime task keep that phase alive. Simulation ends when all objections are dropped and all run-time tasks have returned.

~~~verilog
task main_phase(uvm_phase phase);
  phase.raise_objection(this);
  seq.start(env.agent.sequencer);
  #100ns;
  phase.drop_objection(this);
endtask
~~~

## Common pitfalls

- Creating components in \`connect_phase\` instead of \`build_phase\`.
- Raising an objection in a component that is never constructed, so the phase ends immediately.
- Calling \`phase.phase_done.set_drain_time\` for late responses but forgetting to raise the objection long enough.
- Using \`new()\` instead of the factory (\`type_id::create\`) in \`build_phase\`.

## Interview check

- Why is \`build_phase\` bottom-up while \`connect_phase\` is also bottom-up?
- How do objections end a phase, and what is drain time?
- What is the difference between \`run_phase\` and \`main_phase\`?
`,
  },
  {
    slug: 'uvm-sequencer',
    name: 'UVM Sequencer',
    difficulty: 'intermediate',
    estimatedMinutes: 14,
    summary: 'The arbiter between sequences and the driver: parameterized sequencers, TLM handshakes, arbitration and locking.',
    keyConcepts: ['uvm_sequencer#(REQ,RSP)', 'get_next_item / item_done', 'arbitration modes', 'grab / lock'],
    body: `## Overview

The sequencer routes sequence items from one or more sequences to the driver in an agent. It is parameterized by the request and response item types:

~~~verilog
typedef uvm_sequencer #(bus_item, bus_item) bus_sequencer;
~~~

## How items flow

1. A sequence calls \`start_item(item)\`, randomizes it, and calls \`finish_item(item)\`.
2. The sequencer arbitrates between waiting sequences and hands one item to the driver.
3. The driver calls \`seq_item_port.get_next_item(req)\`, drives the bus, optionally sends a response, then calls \`seq_item_port.item_done()\`.
4. If the driver wants to return a response, it uses \`put_response(rsp)\`; the sequence receives it via \`get_response(rsp)\`.

## Arbitration

- Default \`UVM_SEQ_ARB_FIFO\` serves requests in arrival order.
- Other modes: \`WEIGHTED\`, \`RANDOM\`, \`STRICT_FIFO\`, \`STRICT_RANDOM\`.
- \`seq.grab(sequencer)\` / \`seq.lock(sequencer)\` give a sequence exclusive access for a critical section (e.g., reset or atomic burst).

## Wiring in the agent

~~~verilog
class bus_agent extends uvm_agent;
  bus_sequencer sqr;
  bus_driver    drv;

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    sqr = bus_sequencer::type_id::create("sqr", this);
    drv = bus_driver::type_id::create("drv", this);
  endfunction

  function void connect_phase(uvm_phase phase);
    drv.seq_item_port.connect(sqr.seq_item_export);
  endfunction
endclass
~~~

## Common pitfalls

- Driver failing to call \`item_done()\`, which hangs every sequence on that sequencer.
- Starting a sequence meant for another interface on the wrong sequencer handle.
- Assuming \`item_done()\` returns a response — use explicit response handling when needed.

## Interview check

- How do a sequencer, driver and sequence interact?
- What is the difference between \`lock()\` and \`grab()\`?
- How do responses travel back to a sequence?
`,
  },
  {
    slug: 'uvm-driver',
    name: 'UVM Driver',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'The active agent component that converts sequence items into pin-level protocol activity on the DUT interface.',
    keyConcepts: ['get_next_item', 'item_done', 'virtual interface', 'clocking blocks', 'reset handling'],
    body: `## Overview

A UVM driver receives transaction objects from the sequencer and translates them into signal transitions on the DUT's virtual interface. Drivers are active components; they never inspect DUT outputs to decide legality (that is the monitor's job).

## Skeleton

~~~verilog
class bus_driver extends uvm_driver #(bus_item);
  \`uvm_component_utils(bus_driver)
  virtual bus_if vif;

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "virtual interface not set")
  endfunction

  task run_phase(uvm_phase phase);
    bus_item req;
    reset_bus();
    forever begin
      seq_item_port.get_next_item(req);
      drive_item(req);
      seq_item_port.item_done();
    end
  endtask

  task drive_item(bus_item req);
    vif.cb.valid <= 1'b1;
    vif.cb.addr  <= req.addr;
    vif.cb.data  <= req.data;
    do @(vif.cb); while (!vif.cb.ready);   // wait for slave
    vif.cb.valid <= 1'b0;
  endtask
endclass
~~~

## Good practice

- Drive outputs through a **clocking block** (\`vif.cb.sig <= ...\`) to avoid races at the clock edge.
- Drive idle values during reset and wait for reset release before accepting items.
- Keep \`drive_item\` protocol-focused; the sequence randomizes the item, the driver only adds timing.
- For pipelined protocols, call \`item_done()\` once the item is accepted into the pipeline, not when the response returns (send a separate response).

## Common pitfalls

- Blocking forever inside reset handling and never pulling the first item.
- Driving signals with blocking assignments at \`posedge clk\` — creates zero-delay races with the DUT.
- Using \`get()\` instead of \`get_next_item()\` and losing response pairing.

## Interview check

- Why should a driver use a clocking block?
- When is \`item_done()\` called in a pipelined protocol?
- How does a driver return read data to a sequence?
`,
  },
  {
    slug: 'uvm-monitor',
    name: 'UVM Monitor',
    difficulty: 'intermediate',
    estimatedMinutes: 14,
    summary: 'Passive observation of pin-level activity, reconstructing protocol transactions and broadcasting them to the testbench.',
    keyConcepts: ['uvm_analysis_port', 'passive sampling', 'clocking blocks', 'transaction reconstruction', 'write()'],
    body: `## Overview

A monitor passively watches the DUT interface, assembles complete transactions from pin activity, and broadcasts them through a \`uvm_analysis_port\`. Scoreboards, coverage collectors and reference models all consume monitored transactions.

## Skeleton

~~~verilog
class bus_monitor extends uvm_monitor;
  \`uvm_component_utils(bus_monitor)
  virtual bus_if vif;
  uvm_analysis_port #(bus_item) ap;

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    ap = new("ap", this);
    if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "virtual interface not set")
  endfunction

  task run_phase(uvm_phase phase);
    forever begin
      bus_item t;
      @(vif.cb);
      if (vif.cb.valid && vif.cb.ready) begin
        t = bus_item::type_id::create("t");
        t.addr = vif.cb.addr;
        t.data = vif.cb.data;
        t.write = vif.cb.write;
        ap.write(t);
      end
    end
  endtask
endclass
~~~

## Rules for robust monitors

- **Never drive** DUT signals.
- Sample only through clocking blocks or after a small skew so you capture stable post-edge values.
- Emit exactly one transaction per protocol transfer, with the same fields the driver used.
- Handle idle cycles, aborted transfers and reset correctly (discard partial transactions on reset).
- Put protocol-specific reconstruction (e.g., burst assembly) inside the monitor, not in the scoreboard.

## Common pitfalls

- Sampling directly at \`posedge clk\` and racing with DUT non-blocking updates.
- Publishing incomplete or duplicated transactions (for example on both request and acknowledge cycles).
- Creating a new analysis port with \`uvm_analysis_port#(bus_item) ap = new(...)\` inside \`build_phase\` without a parent — fine, but forgetting to connect it in the agent is the usual bug.

## Interview check

- Why is a monitor called passive?
- How does a monitor differ from a driver?
- How would you reconstruct a multi-cycle burst in a monitor?
`,
  },
  {
    slug: 'uvm-scoreboard',
    name: 'UVM Scoreboard',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'The data checker: compares expected transactions from a reference model against actual DUT output using TLM analysis ports.',
    keyConcepts: ['uvm_analysis_imp', 'uvm_tlm_analysis_fifo', 'reference model', 'in-order vs out-of-order', 'check_phase drain'],
    body: `## Overview

A scoreboard receives transactions from monitors (and optionally a reference model) and verifies that what came out of the DUT matches what should have come out. It connects through analysis exports:

- \`\`uvm_analysis_imp_decl(_exp)\` / \`_act\` handles two streams in one component, or
- use two \`uvm_tlm_analysis_fifo\` instances and read them in \`run_phase\`.

## In-order example

~~~verilog
class bus_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(bus_scoreboard)
  \`uvm_analysis_imp_decl(_exp)
  \`uvm_analysis_imp_decl(_act)

  uvm_analysis_imp_exp #(bus_item, bus_scoreboard) exp_imp;
  uvm_analysis_imp_act #(bus_item, bus_scoreboard) act_imp;

  bus_item exp_q[$];
  int matched, mismatched;

  function void write_exp(bus_item t);
    exp_q.push_back(t);
  endfunction

  function void write_act(bus_item t);
    bus_item e;
    if (exp_q.size() == 0) begin
      \`uvm_error("SB", "Unexpected output transaction")
      mismatched++;
      return;
    end
    e = exp_q.pop_front();
    if (e.data !== t.data || e.addr !== t.addr) begin
      \`uvm_error("SB", $sformatf("Mismatch exp=%p act=%p", e, t))
      mismatched++;
    end else matched++;
  endfunction

  function void check_phase(uvm_phase phase);
    if (exp_q.size() != 0)
      \`uvm_error("SB", $sformatf("%0d expected transactions were never seen", exp_q.size()))
  endfunction
endclass
~~~

## Out-of-order matching

When responses can return out of order (multiple IDs, pipelined buses), store expected items in an associative array keyed by ID or address, and pop the matching key when the actual item arrives. Mark timeout conditions in \`check_phase\`.

## Common pitfalls

- Never checking for leftover expected transactions in \`check_phase\`.
- Comparing handles instead of fields (especially after objects are reused).
- Starting the comparison before reset settles, so phantom transactions poison the queue.
- Using \`==\` between 4-state values where X should cause a mismatch — use \`!==\` / \`!=\`.

## Interview check

- What is the difference between \`uvm_analysis_imp\` and \`uvm_tlm_analysis_fifo\`?
- How do you handle out-of-order responses in a scoreboard?
- How do you drain the DUT before checking at end of test?
`,
  },
  {
    slug: 'sequences-virtual-sequences',
    name: 'Sequences & Virtual Sequences',
    difficulty: 'advanced',
    estimatedMinutes: 20,
    summary: 'Layered stimulus: sequences that generate item streams and virtual sequences that coordinate several agents.',
    keyConcepts: ['uvm_sequence', 'start_item / finish_item', 'uvm_do macros', 'virtual sequence', 'p_sequencer'],
    body: `## Overview

A **sequence** generates transactions and sends them to a sequencer. A **virtual sequence** is a sequence that holds handles to multiple sequencers and coordinates stimulus across agents (for example: configure via APB, then stream data over AXI, then check an interrupt).

## Basic sequence

~~~verilog
class burst_seq extends uvm_sequence #(bus_item);
  \`uvm_object_utils(burst_seq)
  rand int unsigned count = 8;

  function new(string name = "burst_seq"); super.new(name); endfunction

  task body();
    repeat (count) begin
      bus_item req = bus_item::type_id::create("req");
      start_item(req);
      if (!req.randomize() with { write == 1; })
        \`uvm_fatal("SEQ", "randomize failed")
      finish_item(req);
    end
  endtask
endclass
~~~

The older \`\`uvm_do(req)\` macro wraps create/start_item/randomize/finish_item, but the explicit form is easier to debug and preferred in new code.

## Virtual sequence

~~~verilog
class smoke_vseq extends uvm_sequence;
  \`uvm_object_utils(smoke_vseq)
  \`uvm_declare_p_sequencer(virtual_sequencer)

  function new(string name = "smoke_vseq"); super.new(name); endfunction

  task body();
    apb_cfg_seq cfg = apb_cfg_seq::type_id::create("cfg");
    axi_burst_seq burst = axi_burst_seq::type_id::create("burst");

    cfg.start(p_sequencer.apb_sqr);
    fork
      burst.start(p_sequencer.axi_sqr);
      wait_irq_seq irq = wait_irq_seq::type_id::create("irq");
      // irq sequence can run on a separate sequencer if needed
    join

    // sequence-level error reporting
    \`uvm_info("VSEQ", "smoke sequence complete", UVM_LOW)
  endtask
endclass
~~~

The virtual sequencer is a plain \`uvm_sequencer\` holding handles to the real agent sequencers; it is connected in the environment's \`connect_phase\`.

## Common pitfalls

- Starting a virtual sequence on an agent sequencer instead of the virtual sequencer (or vice versa) — \`p_sequencer\` casts fail.
- Using \`fork ... join\` carelessly, letting sequences run after the test drops its objection.
- Sharing one sequence object between threads without understanding its state.
- Forgetting \`super.body()\` in derived sequences that override a base body.

## Interview check

- What is a virtual sequence and why is it needed?
- How does \`start_item\` / \`finish_item\` work with the sequencer arbitration?
- What does \`uvm_declare_p_sequencer\` do?
`,
  },
  {
    slug: 'register-models-ral',
    name: 'Register Models (RAL)',
    difficulty: 'advanced',
    estimatedMinutes: 22,
    summary: 'UVM register abstraction: describing registers and fields, mapping them through adapters, and using frontdoor/backdoor access.',
    keyConcepts: ['uvm_reg_block', 'uvm_reg_field', 'uvm_reg_adapter', 'frontdoor vs backdoor', 'mirror / update / predict'],
    body: `## Overview

The UVM Register Abstraction Layer (RAL) gives the testbench an object model of the DUT's registers. Tests read and write named registers instead of raw addresses, and RAL can check that the DUT's register state matches the mirrored model.

## Model structure

- \`uvm_reg_field\` — a field inside a register (width, access policy such as RW/RO/W1C, reset value).
- \`uvm_reg\` — a register containing fields.
- \`uvm_reg_block\` — a hierarchy of registers and sub-blocks (the register map).
- \`uvm_reg_map\` — translates abstract register accesses to bus addresses through a \`uvm_reg_adapter\`.
- \`uvm_reg_predictor\` — optionally updates the mirror from monitored bus transactions.

## Example

~~~verilog
class ctrl_reg extends uvm_reg;
  \`uvm_object_utils(ctrl_reg)
  rand uvm_reg_field enable;
  rand uvm_reg_field mode;

  function new(string name = "ctrl_reg");
    super.new(name, 32, UVM_NO_COVERAGE);
  endfunction

  virtual function void build();
    enable = uvm_reg_field::type_id::create("enable");
    enable.configure(this, 1, 0, "RW", 0, 1'b0, 1, 1, 0);
    mode   = uvm_reg_field::type_id::create("mode");
    mode.configure(this, 2, 1, "RW", 0, 2'b00, 1, 1, 0);
  endfunction
endclass

class dut_reg_block extends uvm_reg_block;
  \`uvm_object_utils(dut_reg_block)
  rand ctrl_reg ctrl;

  function new(string name = "dut_reg_block"); super.new(name, 32, UVM_NO_COVERAGE); endfunction

  virtual function void build();
    default_map = create_map("default_map", 'h0, 4, UVM_LITTLE_ENDIAN);
    ctrl = ctrl_reg::type_id::create("ctrl");
    ctrl.configure(this, null, "");
    ctrl.build();
    default_map.add_reg(ctrl, 'h00, "RW");
  endfunction
endclass
~~~

## Using it in a test

~~~verilog
regmodel.reset();
regmodel.ctrl.write(status, 32'h1);         // frontdoor via adapter
regmodel.ctrl.mirror(status, UVM_CHECK);    // read and compare against mirror
~~~

- **Frontdoor** — access through the bus protocol using the adapter.
- **Backdoor** — direct peek/poke into the HDL path via \`add_hdl_path\`; fast, but bypasses the bus and can break with hierarchy changes.
- Call \`lock_model()\` after building, and connect the adapter and predictor in the environment.

## Common pitfalls

- Adapter address/byte-enable mapping wrong for multi-byte registers.
- Reading status with \`UVM_NO_CHECK\` and then wondering why the mirror never updates.
- Using backdoor accesses on registers with side effects (e.g., read-to-clear interrupt status).
- Forgetting that \`reset()\` sets the mirror to reset values; call \`reset()\` when the DUT is reset.

## Interview check

- What is the difference between frontdoor and backdoor register access?
- What does the register predictor do and when is it optional?
- How does an adapter convert bus items to register operations?
`,
  },
  {
    slug: 'formal-verification',
    name: 'Formal Verification',
    difficulty: 'advanced',
    estimatedMinutes: 20,
    summary: 'Mathematically proving properties hold for all inputs and all time, using assertions, assumptions and cover points.',
    keyConcepts: ['assert / assume / cover', 'bounded vs unbounded proof', 'counterexample', 'constraints', 'formal for control logic'],
    body: `## Overview

Formal verification explores the entire state space of a design mathematically instead of running simulations. You write properties (usually SVA), describe legal input constraints (assumptions), and the formal engine either proves every assertion holds or returns a counterexample trace.

## The three property types

- \`assert property (...)\` — must always hold; a failing trace is a **counterexample**.
- \`assume property (...)\` — constrains the environment; formal treats it as true. Over-assuming can make proofs vacuous.
- \`cover property (...)\` — asks whether a scenario is reachable; confirms assumptions are not blocking real behaviour.

## Example — arbiter

~~~verilog
// Environment: at most one request changes per cycle is NOT assumed; instead
// assume reset is eventually released.
m_rst_release: assume property (@(posedge clk) s_eventually rst_n);

// Safety: a grant always matches a pending request
a_grant_valid: assert property (@(posedge clk) disable iff (!rst_n)
  grant |-> req[grant_idx]);

// Liveness: every request is eventually granted
a_eventual_grant: assert property (@(posedge clk) disable iff (!rst_n)
  req[0] |-> s_eventually grant[0]);

// Reachability: the corner case where all requesters ask at once is reachable
c_all_req: cover property (@(posedge clk) disable iff (!rst_n) &req);
~~~

## Strengths and limits

- Excellent for **control logic, arbiters, FSMs, FIFOs, protocols and cache coherency**: small state, subtle corner cases.
- Bounded model checking proves properties up to N cycles; unbounded proofs need induction / fixpoint engines and invariants.
- Datapaths (multipliers, large counters) often need abstraction or are better left to simulation.
- Formal is also used for **connectivity checks**, register checks and **X-propagation** analysis.

## Common pitfalls

- **Over-constraining** the environment so proofs become vacuous — always check cover points.
- Assuming fairness constraints only where needed, and forgetting liveness needs them.
- Writing properties that are trivially true (e.g., implying something identical to the antecedent).
- Not constraining inputs to protocol-legal values, producing spurious counterexamples.

## Interview check

- What is the difference between bounded and unbounded formal proofs?
- How do assumptions risk making a proof vacuous?
- When would you choose formal over simulation?
`,
  },
  {
    slug: 'emulation',
    name: 'Emulation',
    difficulty: 'advanced',
    estimatedMinutes: 16,
    summary: 'Running a design on dedicated emulation hardware at MHz speeds for full-system validation and software bring-up.',
    keyConcepts: ['emulator vs simulator', 'compile and partition', 'co-emulation transactors', 'visibility trade-offs', 'software bring-up'],
    body: `## Overview

Emulation maps a design onto a dedicated hardware platform (FPGA-based or custom emulation ASICs) so that billions of cycles run in minutes instead of days. It sits between software simulation and silicon prototyping:

| Platform | Speed | Capacity | Visibility / debug | Primary use |
|---|---|---|---|---|
| Simulator | Hz–kHz | Millions of gates | Full (waveforms, UVM) | Block-level verification, debug |
| Emulator | ~0.5–5 MHz | Billions of gates | Good, with instrumentation | Full-chip validation, firmware, regression |
| FPGA prototype | ~10–100 MHz | Billions of gates | Limited | Software development, early bring-up |
| Silicon | GHz | Full chip | Extremely limited | Final validation |

## How a design gets onto an emulator

1. **Compile**: run synthesizable RTL through FPGA synthesis and emulator-specific mapping.
2. **Partition**: split the design across multiple FPGAs when it exceeds one device, cutting minimally at register boundaries.
3. **Place & route** and generate the emulator image (takes hours).
4. **Run**: use testbenches, co-emulation transactors (DPI / SCE-MI) or real software stacks connected over PCIe/Ethernet.

## What emulation is good for

- **Software bring-up** — boot an OS or firmware before silicon arrives.
- **Long tests** — USB/PCIe/Ethernet traffic, boot flows, stress regressions, performance estimation.
- **Hybrid co-emulation** — simulation testbench drives synthesizable RTL running in the emulator via transactors.

## Common pitfalls

- Testbench code must be synthesizable or run on the host (DPI); dynamic UVM constructs don't map directly.
- Limited internal visibility: plan debug probes before the long compile, not after.
- Long compile/place-and-route cycles mean bugs should be found in simulation first.

## Interview check

- How does an emulator differ from an FPGA prototype?
- What is co-emulation and when do you need a transactor?
- Why is compile time a bottleneck in emulation flows?
`,
  },
];
