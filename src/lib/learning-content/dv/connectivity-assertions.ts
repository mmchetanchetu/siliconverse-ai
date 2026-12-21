import type { LearningTopic } from '../types';

export const dvConnectivityTopics: LearningTopic[] = [
  {
    slug: 'interfaces-clocking-blocks',
    name: 'Interfaces & Clocking Blocks',
    difficulty: 'beginner',
    estimatedMinutes: 26,
    summary: 'Bundle signals, define directions with modports, sample and drive race-free with clocking blocks, and pass interfaces into classes as virtual interfaces.',
    keyConcepts: [
      'interface declaration & parameters',
      'modports',
      'clocking blocks & skews',
      'virtual interfaces',
      'race-free sampling (#1step)',
      'interface vs port connections',
    ],
    body: `## Overview

A SystemVerilog interface bundles protocol signals so they are declared once and connected everywhere; clocking blocks make testbench sampling and driving race-free. Together they form the physical layer of every class-based testbench — the DUT sees a modport, while UVM drivers and monitors reach the same signals through a virtual interface.

## Learning objectives

- Bundle protocol signals into a reusable \`interface\`.
- Restrict signal directions per module with \`modport\`.
- Eliminate testbench/DUT races using \`clocking\` blocks.
- Pass interfaces into testbench classes as \`virtual interfaces\`.
- Decide between plain module ports and interfaces in RTL.

## Why interfaces?

A bus with 40 signals connected through traditional module ports requires 40 port declarations in every module and 40 connections at every instantiation. Change one signal and dozens of files break. A SystemVerilog **interface** is a named bundle of signals (and optionally clocking blocks, modports, tasks and assertions) that you declare once and pass around as a single port.

~~~text
        ┌─────────────── stream_if ───────────────┐
        │  valid  ready  data[7:0]  last          │
        └────────┬───────────────────────┬────────┘
                 │                       │
          ┌──────▼──────┐         ┌──────▼──────┐
          │   driver    │         │  DUT slave  │
          │ (TB class   │         │ (modport    │
          │  via vif)   │         │  slave)     │
          └─────────────┘         └─────────────┘
~~~

## Declaring and instantiating an interface

~~~verilog
interface stream_if #(parameter int WIDTH = 8) (
  input logic clk,
  input logic rst_n
);
  logic             valid;
  logic             ready;
  logic [WIDTH-1:0] data;
  logic             last;

  // Signal direction seen by each side of the protocol
  modport master (output valid, data, last, input ready);
  modport slave  (input  valid, data, last, output ready);
endinterface
~~~

- Interfaces can have **parameters**, **ports** (clocks are commonly passed as ports), internal signals, tasks/functions and assertions.
- Instantiate in the testbench top: \`stream_if #(.WIDTH(16)) sif (.clk(clk), .rst_n(rst_n));\`.
- Interface arrays are allowed: \`stream_if #(8) ch_if[4] (.clk(clk), .rst_n(rst_n));\`.

## Modports

A \`modport\` declares the direction of each signal **from the point of view of the module that uses it**. It catches wiring errors at compile time.

~~~verilog
module stream_sink (
  input  logic clk,
  input  logic rst_n,
  stream_if.slave s
);
  logic [7:0] mem_q [$];

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) mem_q.delete();
    else if (s.valid && s.ready) mem_q.push_back(s.data);
  end

  assign s.ready = 1'b1;      // slave drives ready
endmodule
~~~

- Port type \`stream_if.slave s\` selects the slave view: \`valid\`, \`data\`, \`last\` are inputs, \`ready\` is an output.
- **Do not** create multiple modports that drive the same signal from both sides unless it really is a net (\`wire\`) with resolved drivers.
- Clocking modports (\`modport tb (clocking cb);\`) can expose only the clocking block to testbench code.

## Clocking blocks — race-free sampling and driving

Without a clocking block, the order in which the testbench and DUT execute on \`posedge clk\` is nondeterministic:

- If the TB drives \`valid\` at \`@(posedge clk)\` with a blocking assignment, the DUT may see the new value in the same cycle (race).
- If the TB samples \`ready\` at \`@(posedge clk)\`, it may read the value *after* the DUT updated it.

A **clocking block** fixes both:

~~~verilog
interface stream_if #(parameter int WIDTH = 8) (
  input logic clk,
  input logic rst_n
);
  logic             valid;
  logic             ready;
  logic [WIDTH-1:0] data;
  logic             last;

  modport master (output valid, data, last, input ready);
  modport slave  (input  valid, data, last, output ready);

  clocking cb @(posedge clk);
    default input #1step output #1;
    input  valid, ready, data, last;
    output valid, data, last;
  endclocking
endinterface
~~~

| Skew | Meaning |
|---|---|
| \`input #1step\` | Sample the value **just before** the clock edge (in the Preponed region) — race-free |
| \`input #1\` / \`input #2\` | Sample 1 / 2 time units after the clock edge |
| \`output #0\` | Drive immediately after the edge (still after the DUT sampled) |
| \`output #1\` | Drive 1 time unit after the edge |
| \`output #0;\` + \`##1\` | Cycle-delay drive to the next clocking event |

Usage from testbench code that holds a virtual interface \`vif\`:

~~~verilog
// Sample — reads values from just before the clock edge
@(vif.cb);
if (vif.cb.valid && vif.cb.ready)
  $display("received 0x%02h", vif.cb.data);

// Drive — non-blocking assignment to clockvar, takes effect after this edge
vif.cb.valid <= 1'b1;
vif.cb.data  <= 8'h5A;
vif.cb.last  <= 1'b0;
@(vif.cb);                 // advance one clock
vif.cb.valid <= 1'b0;
~~~

- Use **non-blocking \`<=\`** when assigning to clocking-block outputs; that schedules the drive at the specified skew.
- Multiple clocks in a cycle are handled by the specified skews, not by \`#delay\` guesses.
- \`default clocking cb;\` inside an interface/module sets the clock for properties that omit \`@(posedge clk)\`.

## Virtual interfaces

An interface is a hardware-like scope, not a class. Classes cannot hold an interface directly — they hold a **virtual interface** handle:

~~~verilog
class stream_driver extends uvm_driver #(stream_item);
  virtual stream_if #(8) vif;     // handle to the interface

  \`uvm_component_utils(stream_driver)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db #(virtual stream_if #(8))::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "virtual interface not set for driver")
  endfunction

  virtual task run_phase(uvm_phase phase);
    stream_item item;
    vif.cb.valid <= 1'b0;
    forever begin
      seq_item_port.get_next_item(item);
      drive(item);
      seq_item_port.item_done();
    end
  endtask

  task drive(stream_item item);
    vif.cb.valid <= 1'b1;
    vif.cb.data  <= item.data;
    vif.cb.last  <= item.last;
    do @(vif.cb); while (!vif.cb.ready);
    vif.cb.valid <= 1'b0;
  endtask
endclass
~~~

In the top-level testbench module, the interface instance is published to the UVM configuration database:

~~~verilog
module tb_top;
  logic clk = 0, rst_n = 0;
  always #5 clk = ~clk;               // 100 MHz clock
  stream_if #(8) sif (.clk(clk), .rst_n(rst_n));
  stream_sink    dut (.clk(clk), .rst_n(rst_n), .s(sif.slave));

  initial begin
    uvm_config_db #(virtual stream_if #(8))::set(null, "*", "vif", sif);
    run_test("stream_base_test");
  end
endmodule
~~~

- \`virtual interface\` must be assigned before the class uses it; otherwise \`vif\` is \`null\`.
- You cannot construct a virtual interface with \`new()\` — it is only a reference to an existing instance.
- Remember to match the **parameterisation** (\`#(8)\`) everywhere: the config_db type and the interface instance must agree.

## Interface ports vs plain ports in RTL

| Situation | Recommendation |
|---|---|
| Internal RTL blocks, reusable IP | Use a named interface for bus protocols |
| Tiny leaf modules (e.g. adder) | Plain ports are simpler and more portable |
| Testbench connection | Interface + clocking block + virtual interface |
| Bus with tri-states / multiple drivers | Declare the shared signal as \`wire\` inside the interface |
| Signal passing through hierarchy unchanged | Interface port avoids re-listing every signal |

## Common pitfalls

- **Driving from a clocking block and also directly assigning the same signal** → multiple drivers and races.
- **Sampling signals directly with \`@(posedge clk)\` in classes** instead of through the clocking block → read/write races with the DUT.
- **Forgetting \`.slave\` / \`.master\` on the interface port** — a plain \`stream_if s\` port exposes everything and gives up compile-time direction checks.
- **Modport output on a variable driven by multiple sources** — use a \`wire\` inside the interface if two sides can drive (open-drain, tri-state).
- **Mismatched parameterisation** between the interface instance, DUT port and \`uvm_config_db\` type.
- **Using \`program\` blocks and clocking blocks together without understanding scheduling** — programs add a separate reactive region; most UVM testbenches use classes with clocking blocks instead.

## Interview questions & answers

**Q1. What is an interface and why use it?**
A: A named bundle of signals, modports, clocking blocks and helper tasks that represents a protocol. It eliminates repetitive port lists, gives one place to change a protocol, and lets classes access pins through a virtual interface.

**Q2. What is a modport?**
A: A view of an interface that declares directions (input/output/inout) and optionally clocking blocks for a particular user (e.g. \`master\`, \`slave\`). It is used as the port type in modules to enforce connectivity at compile time.

**Q3. Why do we need clocking blocks in a testbench?**
A: To remove race conditions. Input skews (e.g. \`#1step\`) sample signal values just before the clock edge (Preponed region) and output skews drive values after the edge, so the TB never samples a mid-update value or races with DUT non-blocking assignments.

**Q4. What is a virtual interface?**
A: A handle to an interface instance that can be stored in a class (driver, monitor, sequence). It is assigned at runtime (commonly via \`uvm_config_db\`) from the testbench top, since classes have no static hierarchical location.

**Q5. What does \`input #1step\` mean in a clocking block?**
A: Sample the input in the Preponed region — the value just before the clocking event. It is the most common setting for testbenches because it guarantees the sampled value is stable and race-free.

**Q6. When would you NOT use an interface?**
A: For simple leaf modules with few signals where plain ports keep the module reusable and synthesizable across tools; or when a standard bus interface already exists in the IP library.

## Practice tasks

1. Write an \`apb_if\` interface (psel, penable, pwrite, paddr, pwdata, prdata, pready) with master/slave modports and a clocking block.
2. Connect two modules through it — a simple APB slave memory and a testbench driver class that writes and reads two registers.
3. Add a \`default clocking\` and assert \`pready\` reaches 1 within four cycles of \`penable\`.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 3 (Scheduling semantics), Chapter 14 (Clocking blocks), Chapter 19 (Interfaces), Chapter 25 (Virtual interfaces).
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapter 4 (Interfaces).
- Verification Academy — "SystemVerilog Interfaces" and "Clocking Blocks".
- UVM 1.2 User Guide — virtual interfaces and \`uvm_config_db\`.
`,
  },
  {
    slug: 'assertions-sva',
    name: 'Assertions (SVA)',
    difficulty: 'intermediate',
    estimatedMinutes: 34,
    summary: 'Write immediate and concurrent assertions that catch protocol bugs early: temporal sequences, implication, local variables, bind files, and formal-friendly properties.',
    keyConcepts: [
      'immediate vs concurrent assertions',
      'sampling & clocking semantics',
      '|-> and |=> implication',
      'sequence operators (##, [*], throughout)',
      'system functions ($rose, $past, $stable)',
      'bind & checker modules',
      'cover and assume properties',
    ],
    body: `## Overview

SystemVerilog Assertions (SVA) are executable specifications: temporal properties checked every clock in simulation and provable in formal verification. This lesson teaches immediate and concurrent assertions from sampling semantics through multi-cycle sequences, \`bind\`-able protocol checkers, local variables and the differences between \`assert\`, \`assume\` and \`cover\`.

## Learning objectives

- Write immediate and concurrent assertions and explain when each is appropriate.
- Read and build temporal sequences with \`##\`, repetition, \`and\`, \`or\`, \`within\`, \`throughout\` and \`intersect\`.
- Use implication (\`|->\` / \`|=>\`), \`disable iff\` and local variables correctly.
- Attach checkers to RTL with \`bind\` without modifying design files.
- Use \`cover property\` to confirm stimulus reaches the checker (avoid vacuous proofs).
- Recognise SVA pitfalls that waste simulation or formal runtime.

## Why assertions?

Assertions turn an engineer's understanding of a protocol into **executable checks** embedded next to the signals. When a bug occurs they point directly at the offending cycle and signal, in simulation or formal verification.

| | Immediate assertion | Concurrent assertion |
|---|---|---|
| Syntax | \`assert (expr) else ...\` | \`assert property (@(posedge clk) ...)\` |
| Evaluated | Procedurally when the statement executes | Every clock tick over time (temporal) |
| Use | Within \`always\` blocks, functions, \`initial\` | Protocol/temporal checks in checkers, modules, interfaces |
| Formal | No | Yes |

## Immediate assertions

~~~verilog
always_comb begin
  assert (!$isunknown({req, gnt}))
    else $error("X on handshake: req=%b gnt=%b", req, gnt);
end

always_ff @(posedge clk) begin
  if (rst_n) begin
    assert (count <= DEPTH)
      else $fatal(1, "FIFO count overflowed: %0d > %0d", count, DEPTH);
  end
end
~~~

- \`assert\` reports an error if the expression is false; optional \`else\` executes the action (\`$error\`, \`$fatal\`, \`$warning\`, custom task).
- Only evaluated when the surrounding procedural code executes — not suitable for pipelined temporal checks.

## Concurrent assertions: sampling semantics

A concurrent assertion samples its variables in the **Preponed region** (just before the clock edge) — the same values the DUT's flip-flops see for that edge. Values changed by non-blocking assignments at that edge are seen on the *next* edge.

~~~verilog
property p_valid_stable;
  @(posedge clk) disable iff (!rst_n)
  valid && !ready |=> $stable(data) && valid;
endproperty
a_valid_stable: assert property (p_valid_stable)
  else $error("valid dropped or data changed while stalled");
~~~

- **\`disable iff (!rst_n)\`** asynchronously aborts an in-flight property when reset asserts. Without it, assertions fire during reset.
- Use the **clocking event** \`@(posedge clk)\` (or \`default clocking\`) — one clock per property keeps reasoning simple.

## Sequence basics

| Operator | Example | Meaning |
|---|---|---|
| Concatenation | \`a ##1 b\` | \`a\` then \`b\` one clock later |
| Range delay | \`a ##[1:4] b\` | \`b\` occurs 1–4 clocks after \`a\` |
| Unbounded | \`a ##[1:$] b\` | Eventually \`b\` (always terminates in finite time) |
| Consecutive repetition | \`a[*3]\` | \`a\` true 3 clocks in a row |
| Range repetition | \`a[*2:5]\` | \`true\` 2–5 consecutive clocks |
| Goto repetition | \`a[->2] b\` | \`a\` occurs twice (not necessarily consecutive) then \`b\` |
| Non-consecutive repetition | \`a[=2] b\` | \`a\` twice, then \`b\`, no extra \`a\` before \`b\` |
| AND / OR | \`a and b\`, \`a or b\` | Both / either start together |
| Intersect | \`a intersect b\` | Both match and end at the same clock |
| Throughout | \`enable throughout (a ##1 b)\` | \`enable\` holds for the whole sequence |
| Within | \`a within b\` | \`a\` completes within the duration of \`b\` |
| \`first_match\` | \`first_match(a ##[1:4] b)\` | Only the first successful match (simulation efficiency) |

## Implication: overlapped vs non-overlapped

\`antecedent |-> consequent\` (overlapped) checks the consequent **starting in the same clock** as the antecedent. \`antecedent |=> consequent\` (non-overlapped) checks it **starting one clock later**.

~~~verilog
// If req is high this clock, gnt must be high in the SAME clock
property p_gnt_same_cycle;
  @(posedge clk) disable iff (!rst_n) req |-> gnt;
endproperty

// If req is high this clock, gnt must be high on the NEXT clock
property p_gnt_next_cycle;
  @(posedge clk) disable iff (!rst_n) req |=> gnt;
endproperty

// If valid is high, data must remain stable until ready is high (or timeout)
property p_stable_until_ready;
  @(posedge clk) disable iff (!rst_n)
  valid && !ready |=> $stable(data) throughout (ready [->1] or ##8 !valid);
endproperty
~~~

**Vacuity:** if the antecedent is false, the implication succeeds *vacuously*. Always add a \`cover property\` for the antecedent so you know the scenario was actually exercised:

~~~verilog
c_req_seen: cover property (@(posedge clk) disable iff (!rst_n) req);
~~~

## Built-in sequence methods and functions

| Function | True when |
|---|---|
| \`$rose(sig)\` | \`sig\` was 0 and is 1 at this clock |
| \`$fell(sig)\` | \`sig\` was 1 and is 0 at this clock |
| \`$stable(sig)\` | \`sig\` did not change since the previous clock |
| \`$changed(sig)\` | \`sig\` changed since the previous clock |
| \`$past(sig, n)\` | Value sampler of \`sig\` n clocks ago |
| \`$onehot(v)\` | Exactly one bit set |
| \`$onehot0(v)\` | At most one bit set |
| \`$countones(v)\` | Number of 1 bits |
| \`$isunknown(v)\` | Any bit is X or Z |

~~~verilog
// One-hot arbiter grant
property p_gnt_onehot;
  @(posedge clk) disable iff (!rst_n) $onehot0(gnt);
endproperty

// AXI-style: once valid is asserted it stays asserted until ready
property p_valid_held_until_ready;
  @(posedge clk) disable iff (!rst_n)
  $rose(valid) |-> valid until_with ready;
endproperty

// Request must be granted between 1 and 4 cycles later
property p_gnt_latency;
  @(posedge clk) disable iff (!rst_n)
  req && !gnt |-> ##[1:4] gnt;
endproperty
~~~

## Local variables in properties

Sequences can capture values and compare them later — powerful for checking read data against captured addresses or IDs:

~~~verilog
property p_read_data_matches_id;
  logic [3:0] id_captured;
  @(posedge clk) disable iff (!rst_n)
  (rd_req, id_captured = req_id) |-> ##[1:8] (rd_valid && rsp_id == id_captured);
endproperty
~~~

- Assign the local variable in the sequence (using the comma operator).
- Avoid assigning the same variable in overlapping threads without care — each attempt has its own copy.

## Worked checker: stream interface bound to a DUT

~~~verilog
module stream_sva #(parameter int WIDTH = 8) (
  input logic             clk,
  input logic             rst_n,
  input logic             valid,
  input logic             ready,
  input logic [WIDTH-1:0] data,
  input logic             last
);
  default clocking cb @(posedge clk); endclocking

  // 1. Handshake stability: once valid, hold it and the payload until ready
  property p_hold_until_ready;
    disable iff (!rst_n) valid && !ready |=> valid && $stable(data) && $stable(last);
  endproperty

  // 2. No X on control signals out of reset
  property p_no_x_ctrl;
    disable iff (!rst_n) !$isunknown({valid, ready});
  endproperty

  // 3. Beat counter: 'last' must not appear after 256 beats without a new frame
  int beat_cnt;
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) beat_cnt <= 0;
    else if (valid && ready) beat_cnt <= last ? 0 : beat_cnt + 1;
  end

  property p_max_burst;
    disable iff (!rst_n) valid && ready && !last |-> beat_cnt < 255;
  endproperty

  a_hold:   assert property (p_hold_until_ready) else $error("stream protocol: valid/data changed while stalled");
  a_no_x:   assert property (p_no_x_ctrl)       else $error("stream protocol: X on valid/ready");
  a_burst:  assert property (p_max_burst)       else $error("stream protocol: burst exceeded 256 beats");

  c_last:   cover property (disable iff (!rst_n) valid && ready && last);
endmodule

// Attach the checker to any instance without touching its source
bind stream_sink stream_sva #(.WIDTH(8)) u_stream_sva (
  .clk   (clk),
  .rst_n (rst_n),
  .valid (s.valid),
  .ready (s.ready),
  .data  (s.data),
  .last  (s.last)
);
~~~

- \`bind\` instantiates the checker inside the target module (or interface) so it sees internal signals; keep checkers in separate files and bind them in the testbench or via tool files.
- In UVM testbenches the same properties are often placed in interface or a \`uvm_component\` with \`assert property\`.

## Assume and cover properties

- \`assume property (...)\`: in formal, constrains the environment (inputs) to legal behaviour; in simulation it is checked like an assertion. Use it in formal to document protocol assumptions.
- \`cover property (...)\`: records whether the sequence was ever matched — used to verify non-vacuity and for functional coverage of temporal scenarios.

~~~verilog
assume property (@(posedge clk) disable iff (!rst_n) !($rose(valid) && $past(!rst_n)));
cover  property (@(posedge clk) disable iff (!rst_n) valid && ready ##1 !valid ##[1:8] valid);
~~~

## Common pitfalls

- **Missing \`disable iff\`** → assertions fire during reset and create noise (or fail formal proofs).
- **Assuming \`|=>\` means "1 cycle after the antecedent completes"** — for multi-cycle sequences it means one clock after the *end* of the antecedent; check the intended timing with a waveform.
- **Vacuity** — a passing assertion whose antecedent never occurred proves nothing; add \`cover property\` for the antecedent.
- **Sampling in procedural \`always\` blocks instead of clocking blocks** — use concurrent assertions for temporal checks; immediate assertions inside \`always_ff\` see the sampled values of that block but have no temporal operators.
- **Using X-optimistic expressions** — \`valid === 1'b1\` vs \`valid\` when X can occur; use \`$isunknown\` explicitly.
- **Overly complex sequences in formal** — unbounded repetitions and deep ranges blow up proofs; simplify, add lemmas and assumptions.
- **Wrong clock in multi-clock designs** — every property must use the clock of the domain where its signals are stable; use clocking blocks or handshake synchronisers for CDC properties.

## Interview questions & answers

**Q1. Difference between \`|->\` and \`|=>\`?**
A: \`a |-> b\` checks \`b\` starting at the same clock tick where \`a\` completes (overlapped). \`a |=> b\` checks \`b\` starting one clock tick after \`a\` completes (non-overlapped, equivalent to \`a |-> ##1 b\`).

**Q2. When is a concurrent assertion vacuous and why does it matter?**
A: If the antecedent never evaluates true, the implication passes without checking the consequent. It's dangerous because a test may report "all assertions pass" while never exercising the protocol. Add \`cover property\` for antecedents and check coverage.

**Q3. How does SVA avoid races with the DUT?**
A: Concurrent assertions sample their operands in the Preponed region — the values present immediately before the clock edge — matching what the flip-flops see. By the time the assertion is evaluated (Observed region) the sampled values are fixed, so DUT updates at that edge cannot corrupt the check.

**Q4. What does \`disable iff (expr)\` do?**
A: It asynchronously disables (aborts) any in-progress attempt of the property while the expression is true (typically \`!rst_n\`). Once the condition goes false the property starts fresh.

**Q5. What is \`$stable(data)\` and how does it differ from \`$past(data) == data\`?**
A: \`$stable(x)\` is true when \`x\` equals its value at the previous clock event (and handles X/Z consistently); \`$past(x) == x\` returns X when either value has X bits. Prefer \`$stable\` for 4-state signals.

**Q6. What is \`bind\` used for?**
A: \`bind\` instantiates a checker/assertion module inside a target module or interface without modifying the design source. It lets verification engineers attach protocol checkers to third-party or frozen RTL.

**Q7. What is the difference between \`assert\`, \`assume\` and \`cover\`?**
A: \`assert\` states a property that must always hold (checked in sim, proven in formal). \`assume\` constrains the environment in formal (and is checked like an assertion in simulation). \`cover\` checks that a scenario is reachable/observed — it never fails, it reports hits.

## Practice tasks

1. Write a property that \`grant\` never asserts without \`request\` and is one-hot.
2. Write a property that a FIFO's \`full\` output is never high when \`count < DEPTH\`.
3. Add a \`cover property\` that both simultaneous push and pop occur while the FIFO is full.
4. Bind the stream checker above to a two-instance design and run a smoke test.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 16 (Assertions).
- E. Cerny et al., *SVA: The Power of Assertions in SystemVerilog* (3rd ed.).
- Verification Academy — "SystemVerilog Assertions" course and "SVA Basics".
- Mentor/Siemens *Assertions and Formal Verification* cookbook examples.
`,
  },
  {
    slug: 'coverage',
    name: 'Coverage',
    difficulty: 'intermediate',
    estimatedMinutes: 32,
    summary: 'Functional coverage with covergroups, bins, crosses and transitions plus code coverage metrics — and how to use both to drive coverage closure and verification signoff.',
    keyConcepts: [
      'functional vs code coverage',
      'covergroup, coverpoint, bins',
      'cross coverage',
      'transition bins & iff guards',
      'line/branch/condition/toggle/FSM coverage',
      'coverage closure & merging (urg)',
      'illegal_bins & exclusions',
    ],
    body: `## Overview

Coverage answers the question assertions cannot: did we actually test everything we planned? This lesson covers functional coverage with covergroups, bins, crosses and transition bins, the code coverage metrics simulators extract from RTL, and the coverage closure loop used to reach verification signoff with evidence.

## Learning objectives

- Explain the difference between functional and code coverage and why both are needed.
- Write covergroups with explicit bins, transition bins, crosses, \`ignore_bins\` and \`illegal_bins\`.
- Sample coverage at the right event with the right granularity.
- Read code coverage reports (line, branch, condition, toggle, FSM) and identify unreachable code.
- Run a coverage closure loop from holes to tests and sign off with evidence.

## Two kinds of coverage

| | Functional coverage | Code coverage |
|---|---|---|
| Question answered | "Did we test every *intended* scenario?" | "Did we execute every *line/branch/toggle* of the RTL?" |
| Defined by | Verification engineer, from the spec/plan | Automatically by the simulator from RTL |
| Measures | Features, values, sequences, crosses | Structural code activity |
| Blind to | Untested features not written in the plan | Scenarios requiring specific data values (e.g. same address twice) |
| Typical goal | 100% of planned bins | 95–100% after exclusions |

They complement each other: functional coverage shows you exercised the plan; code coverage exposes RTL you never touched (and possibly features missing from the plan).

## Covergroups, coverpoints and bins

~~~verilog
class BusTxn;
  rand bit [1:0]  kind;      // 0=read 1=write 2=atomic 3=reserved
  rand bit [1:0]  size;      // 0=1B 1=2B 2=4B 3=8B
  rand bit [3:0]  len;       // burst beats - 1
  rand bit [31:0] addr;
  bit             is_error;
endclass

covergroup cg_bus with function sample(bit [1:0] kind, bit [1:0] size, bit [3:0] len, bit [4:0] addr_region);
  cp_kind: coverpoint kind {
    bins read   = {0};
    bins write  = {1};
    bins atomic = {2};
    illegal_bins reserved = {3};        // hitting this is a testbench/DUT bug
  }

  cp_size: coverpoint size {
    bins b1 = {0};
    bins b2 = {1};
    bins b4 = {2};
    bins b8 = {3};
  }

  cp_len: coverpoint len {
    bins single = {0};
    bins short_burst = {[1:3]};
    bins medium = {[4:7]};
    bins long = {[8:15]};
  }

  cp_addr: coverpoint addr_region {
    bins low   = {[0:7]};
    bins mid   = {[8:23]};
    bins high  = {[24:31]};
  }

  // Cross: every combination of size and burst length
  cx_size_len: cross cp_size, cp_len {
    ignore_bins big_single = binsof(cp_size.b8) && binsof(cp_len.single); // not supported by protocol
  }

  // Transition: read followed by write, single beat followed by burst
  cp_kind_order: coverpoint kind {
    bins rd_then_wr = (0 => 1);
    bins wr_then_rd = (1 => 0);
  }

  // Guard: only sample address region for non-error transactions
  cp_good_addr: coverpoint addr_region iff (!is_error) {
    bins seen[3] = {[0:23]};
  }
endgroup
~~~

- A **covergroup** contains one or more **coverpoints**; each coverpoint partitions values into **bins**.
- \`bins name = {value};\` creates a named bin; \`bins name[] = {[0:7]};\` creates one bin per value; \`bins name = {[lo:hi]};\` creates a single range bin.
- \`ignore_bins\` removes illegal or irrelevant combinations; \`illegal_bins\` flags any hit as an error at simulation time.
- \`iff (expr)\` samples the coverpoint only when the guard is true — useful for error vs normal traffic.

## Instantiating and sampling

~~~verilog
cg_bus cg;
initial begin
  cg = new();                 // constructs the covergroup
  // ... after each completed transaction:
  cg.sample(txn.kind, txn.size, txn.len, txn.addr[31:27]);
end
~~~

- With \`with function sample(...)\` the covergroup does not need to be embedded in the transaction class; call \`sample()\` explicitly from the monitor/scoreboard when a transaction is observed.
- Alternatively a covergroup declared inside a class can sample class fields directly and use an event: \`covergroup cg @(posedge clk);\` or \`cg.sample()\`.
- **Sample once per meaningful event** — sampling a bus on every clock inflates coverage of idle cycles and distorts crosses.
- Options:
  - \`option.per_instance = 1;\` — report each instance separately (otherwise instances are merged by type).
  - \`option.auto_bin_max = 64;\` — cap auto-generated bins for wide coverpoints (default 64).
  - \`option.goal = 100;\`, \`option.comment = "...";\`
  - \`cp.option.weight\`, \`cx.option.weight\` — weight when computing overall group coverage.
  - \`type_option.merge_instances = 1;\` — merge across instances at report time.

## Cross coverage

~~~verilog
cx_kind_size: cross cp_kind, cp_size {
  // Exclude atomic transactions with 1-byte size
  ignore_bins atomic_small = binsof(cp_kind.atomic) && (binsof(cp_size.b1) || binsof(cp_size.b2));
  // Keep only the write kind in the cross for a dedicated bin
  bins write_full = binsof(cp_kind.write) && binsof(cp_size);
}
~~~

- A \`cross\` creates bins for every combination of its coverpoint bins — 4 kinds × 4 sizes = 16 bins.
- Crosses of wide coverpoints explode combinatorially: limit with \`ignore_bins\` or defined bins.
- Cross coverage counts a combination only if both coverpoints have a bin for the sampled values.

## A practical monitor-side covergroup

~~~verilog
class bus_monitor extends uvm_monitor;
  \`uvm_component_utils(bus_monitor)
  uvm_analysis_port #(BusTxn) ap;
  cg_bus cg;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    cg = new();
    cg.set_inst_name("bus_cg");
  endfunction

  virtual task run_phase(uvm_phase phase);
    BusTxn t;
    forever begin
      // ... collect a completed transaction from the interface into t ...
      cg.sample(t.kind, t.size, t.len, t.addr[31:27]);
      ap.write(t);
    end
  endtask
endclass
~~~

In UVM, coverage subscribers often extend \`uvm_subscriber#(T)\` and sample in \`write()\` — separating coverage from the monitor implementation.

## Code coverage metrics

| Metric | What it measures | Typical hole means |
|---|---|---|
| Line / statement | Each executable statement ran | Missing test for a branch or block |
| Branch | Each \`if/else\`, \`case\` arm taken | Untested condition outcome |
| Condition / expression | Each sub-expression of a condition took both 0 and 1 | Combined conditions never exercised individually |
| FSM | Every state and transition | Illegal/unreachable states, missing transitions in tests |
| Toggle | Every bit of every net/reg toggled 0→1 and 1→0 | Constant tie-offs, unused address bits, configuration never changed |

- Tools report coverage per design unit/hierarchy; **toggle coverage** on wide buses (e.g. 64-bit data where only low bits ever carry useful data) needs justified exclusions.
- **Exclusions** (\`.el\` files or tool GUI) must have justification and review; they do not change the RTL, only the reported metric.
- **Code coverage is blind to data**: an adder exercised with 0+0 and 1+1 gets 100% line/toggle coverage but never tests carry chains. Pair it with functional coverage and assertions.

## Coverage closure loop

1. **Plan** — extract features from the spec into a verification plan; write covergroups/bins mapping to each feature.
2. **Run regressions** — merge coverage across tests and seeds. With Synopsys \`urg\`, for example: \`urg -dir simv.vdb test1.vdb ... -dbname merged -report cov_report\`.
3. **Analyse holes** — classify each uncovered bin:
   - *Not tested yet* → write a new directed/constrained-random test or a sequence.
   - *Impossible / illegal* → add \`ignore_bins\` or an exclusion with justification.
   - *Constrained out* → fix constraints so the solver can reach it.
4. **Close the loop** — re-run, re-merge, review trends. Track coverage vs time and per-feature status.
5. **Sign off** — target thresholds (e.g. 100% planned functional bins, ≥95% code coverage after reviewed exclusions), plus all assertions passing, no open bugs of severity ≥ target.

## Common pitfalls

- **Auto bins on wide fields** — a 32-bit address coverpoint creates 64 coarse bins; define meaningful ranges instead.
- **Sampling on the clock instead of on transaction completion** — counts idle cycles and can mark bins hit by transient values.
- **Forgetting to construct the covergroup** (\`cg = new()\`) → \`sample()\` on a null handle or zero coverage.
- **Cross explosion** — 10×10×10×10 cross = 10,000 bins with most impossible; filter with \`ignore_bins\`.
- **\`illegal_bins\` firing silently in UVM** — make sure the test's report catcher or assertions promote illegal-bin hits to errors.
- **\`option.per_instance\` not set** when two agents have different covergroups merged by type — you lose per-agent visibility.
- **Coverage collected only on one seed** and mistaken for closure; merge across the full regression.

## Interview questions & answers

**Q1. What is the difference between functional and code coverage?**
A: Functional coverage is user-defined in covergroups and measures whether planned scenarios/values occurred; it reflects the verification plan and the spec. Code coverage is automatically extracted from RTL simulation and measures which statements, branches, conditions, FSMs and toggle bits were exercised. Both are required: functional coverage can miss untested RTL, code coverage can't tell whether meaningful data combinations were tried.

**Q2. What is the difference between \`ignore_bins\` and \`illegal_bins\`?**
A: \`ignore_bins\` removes values/combinations from coverage calculation (they're not counted and don't cause errors). \`illegal_bins\` flags an error whenever a sampled value lands in that bin — used to detect protocol violations or testbench bugs.

**Q3. What is cross coverage and what problems can it cause?**
A: A cross creates bins for combinations of two or more coverpoints. With many coverpoints/bins it explodes combinatorially, so most combinations are impossible and 100% coverage is unreachable. Use \`ignore_bins\` with \`binsof\`/\`intersect\` to remove impossible combinations.

**Q4. How do you sample a coverpoint only for certain transactions?**
A: Use \`coverpoint expr iff (guard)\` so the coverpoint only samples when the guard is true, or conditionally call \`cg.sample(...)\` / sample method with a guard.

**Q5. What does toggle coverage measure and why might 100% be unrealistic?**
A: It measures whether each bit of every signal toggled both 0→1 and 1→0. Constant configuration straps, tie-off inputs, unused address bits and reset-only signals will never toggle, so justified exclusions are needed.

**Q6. How do you close coverage holes?**
A: Classify each hole: missing stimulus (add directed/random tests or fix constraints), unreachable/illegal (add \`ignore_bins\` or justified exclusion), or a spec feature not yet covered (extend the test plan). Re-run merged regressions and review per-feature status until thresholds are met, then sign off.

**Q7. Why is 100% code coverage not sufficient?**
A: Code coverage only measures structural execution, not data or timing. An ALU can execute every line while never testing overflow or carry propagation; buses can be exercised only with zeros. Functional coverage, assertions and formal checks are needed to validate behaviour.

## Practice tasks

1. Write a covergroup for an AXI-Lite register block: cover \`write\`, \`read\`, address region, and a cross of direction × region.
2. Add transition bins for \`valid && !ready ##1 valid && ready\` in a stream interface covergroup.
3. Run a simple regression, merge coverage, and classify three holes as "missing test" or "unreachable".
4. Given a 16-bit address bus where the upper 4 bits are tied off in the testbench, decide whether toggle coverage for those bits should be excluded or exercised.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 19 (Coverage).
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapters 9–10.
- Verification Academy — "Functional Coverage" and "Coverage Closure" courses.
- Synopsys VCS / Siemens Questa coverage user guides (urg, vcover merge).
`,
  },
];
