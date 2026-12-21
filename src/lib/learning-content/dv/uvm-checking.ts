import type { LearningTopic } from '../types';

export const dvUvmCheckingTopics: LearningTopic[] = [
  {
    slug: 'uvm-monitor',
    name: 'UVM Monitor',
    difficulty: 'intermediate',
    estimatedMinutes: 28,
    summary: 'Passive, race-free observation: sample pin activity through clocking blocks, reconstruct protocol transactions (including bursts), and broadcast them through TLM analysis ports.',
    keyConcepts: [
      'passive observation (never drives)',
      'uvm_analysis_port & write()',
      'clocking-block sampling',
      'valid/ready handshake reconstruction',
      'multi-beat burst assembly',
      'reset & abort handling',
      'publishing fresh objects (no reuse)',
    ],
    body: `## Overview

A UVM **monitor** is a passive component that watches the DUT interface, reconstructs complete protocol transactions from pin-level activity, and broadcasts those transactions to the rest of the testbench through **analysis ports**. It never drives a signal and never decides stimulus — its job is faithful, race-free observation.

~~~text
                 DUT pins
                    │
                    ▼
            ┌──────────────┐   ap.write(txn)   ┌───────────┐   ┌────────────┐
            │ uvm_monitor  │ ─────────────────▶│ scoreboard│   │  coverage  │
            │  (passive)   │ ─────────────────▶│ subscriber│   │ subscriber │
            └──────────────┘                   └───────────┘   └────────────┘
~~~

Monitors are the single source of truth about what happened on the bus. Because the scoreboard, coverage collectors, and any reference model all consume the same monitor stream, the verification environment stays consistent and works identically whether the agent is active (driving) or passive (only observing another master).

## Learning objectives

- Explain why a monitor must be passive and how it fits in active and passive agents.
- Declare and connect a \`uvm_analysis_port\` and implement a \`run_phase\` sampling loop.
- Sample signals race-free through clocking blocks and handle reset correctly.
- Reconstruct single transfers, valid/ready handshakes and multi-beat bursts into transaction objects.
- Avoid object-reuse bugs by creating a fresh item for every observed transaction.
- Keep \`write()\` subscribers zero-time and decide when to use an analysis FIFO instead.

## Class skeleton

~~~verilog
class stream_monitor extends uvm_monitor;
  \`uvm_component_utils(stream_monitor)

  virtual stream_if     vif;
  uvm_analysis_port #(stream_item) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    ap = new("ap", this);                                  // create the analysis port
    if (!uvm_config_db #(virtual stream_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "stream_if not set for monitor")
  endfunction

  virtual task run_phase(uvm_phase phase);
    stream_item t;
    forever begin
      @(vif.cb);                                           // wait for a clock edge
      if (!vif.rst_n) continue;                            // ignore reset cycles
      if (vif.cb.valid && vif.cb.ready) begin
        t = stream_item::type_id::create("t");             // fresh object per transfer
        t.data = vif.cb.data;
        t.last = vif.cb.last;
        ap.write(t);                                       // broadcast (function call)
      end
    end
  endtask
endclass
~~~

Key details:

- **\`ap = new("ap", this)\`** creates the analysis port in \`build_phase\`; the parent connects it in \`connect_phase\`.
- **Sampling is done in \`run_phase\` via \`@(vif.cb)\`** — the clocking block event, not raw \`posedge clk\` reads. \`vif.cb.valid\` and \`vif.cb.ready\` are the values from just before the clock edge (\`input #1step\`), i.e., the stable values the DUT also sampled.
- **\`ap.write(t)\` is a function** and executes in zero time. Every connected subscriber's \`write()\` method is called immediately, in connection order. Therefore \`write()\` implementations must be fast and must not consume time.
- **A fresh item is created for every transfer.** Never fill one persistent item object and call \`ap.write(t)\` repeatedly: subscribers that store the handle in a queue (like a scoreboard) would all end up pointing at the same mutated object — a subtle and very common bug.

## Sampling: where monitors go wrong

The most common monitor bug is a race at the clock edge. Consider a DUT that updates \`ready\` with a non-blocking assignment on \`posedge clk\`:

- A monitor doing \`@(posedge clk); if (valid && ready)\` in the active region may read \`ready\` **before** the DUT's NBA update (the old value) or after, depending on event ordering.
- A monitor that waits \`#1\` after the edge reads the **new** value (next cycle's \`ready\`) and might record a transfer a cycle early or miss one.

A clocking block with \`input #1step\` gives the value from the Preponed region — the same value the DUT's flip-flops sampled at that edge:

~~~verilog
interface stream_if #(parameter int WIDTH = 8) (input logic clk, input logic rst_n);
  logic             valid, ready, last;
  logic [WIDTH-1:0] data;

  clocking cb @(posedge clk);
    default input #1step output #1;
    input  valid, ready, data, last;
    output valid, data, last;
  endclocking
endinterface
~~~

**Handshake rule for valid/ready protocols:** a transfer happens on a clock edge where both \`valid\` and \`ready\` are high (sampled values). On that edge the monitor captures one beat. When \`valid && !ready\`, the master is stalling — no transfer occurs, so do not publish anything. When \`!valid\`, the bus is idle.

For request/acknowledge protocols (no backpressure), a transfer occurs on the cycle \`valid\` (or \`req\`) is asserted, and the response may arrive cycles later — the monitor often splits this into a request monitor plus a response monitor, or captures the request, waits for the acknowledge, and emits one combined transaction.

## Reconstructing multi-beat bursts

For burst protocols (AXI bursts, stream with \`last\`, Ethernet frames), one **transaction** spans many **beats**. Options:

1. **Beat-level monitor** — emit one item per beat; scoreboard/coverage assemble or match beats. Simpler monitor; more complex subscribers.
2. **Transaction-level monitor** — assemble all beats of a burst into one item and emit once when \`last\` is seen. Most testbenches prefer this because the scoreboard compares whole transactions.

Transaction-level example with timeout and abort handling:

~~~verilog
class stream_monitor extends uvm_monitor;
  \`uvm_component_utils(stream_monitor)

  virtual stream_if vif;
  uvm_analysis_port #(stream_item) ap;
  int unsigned max_burst_beats = 256;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    ap = new("ap", this);
    if (!uvm_config_db #(virtual stream_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "stream_if not set for monitor")
  endfunction

  virtual task run_phase(uvm_phase phase);
    stream_item t;
    forever begin
      collect_burst(t);
      if (t != null) ap.write(t);
    end
  endtask

  // Collects beats until 'last' or reset; returns null if interrupted by reset.
  virtual task automatic collect_burst(output stream_item t);
    t = stream_item::type_id::create("t");
    forever begin
      @(vif.cb);
      if (!vif.rst_n) begin
        t = null;                       // partial burst discarded on reset
        return;
      end
      if (vif.cb.valid && vif.cb.ready) begin
        t.data_q.push_back(vif.cb.data);
        if (vif.cb.last) return;        // complete burst ready to publish
        if (t.data_q.size() >= max_burst_beats) begin
          \`uvm_error("MON", $sformatf("Burst exceeded %0d beats without 'last'", max_burst_beats))
          t = null;
          return;
        end
      end
    end
  endtask
endclass
~~~

Notes on the code above:

- The helper task must be declared \`automatic\` (or be a class method — class methods are automatic by default) so the local \`t\` handle is per call.
- \`collect_burst\` blocks until a complete burst is observed; the outer \`forever\` loop calls it again immediately, so back-to-back bursts are captured without loss.
- On reset, the partial transaction is discarded (\`t = null\`), and the outer loop starts fresh once reset releases. Never publish a half-collected burst.
- The max-beat guard protects the testbench from a DUT that never asserts \`last\` (or a stuck \`last\` signal): report an error and discard.

**Cycle-accurate note on back-to-back bursts:** because \`collect_burst\` returns on the same clocking event where \`last\` was sampled and the next call waits for the next \`@(vif.cb)\`, the first beat of the next burst on the very next cycle is captured correctly. If you add any extra \`@(vif.cb)\` between bursts you will drop a beat — a classic off-by-one bug.

## Analysis ports and subscribers

A monitor publishes transaction objects; any number of subscribers can connect to its analysis port:

~~~verilog
// In the agent or environment connect_phase:
agent.mon.ap.connect(scoreboard.act_imp);
agent.mon.ap.connect(coverage.analysis_export);
~~~

- **Analysis port → analysis imp**: the subscriber implements \`class scoreboard extends uvm_scoreboard; uvm_analysis_imp #(stream_item, stream_scoreboard) act_imp; function void write(stream_item t); ... endfunction\`. \`uvm_analysis_imp\` has one \`write\` method; when a component needs two different input streams, use \`uvm_analysis_imp_decl\` (see the Scoreboard lesson).
- **Analysis port → analysis FIFO**: when the consumer needs time (e.g., compare after a DUT response arrives, or run complex code), use \`uvm_tlm_analysis_fifo #(stream_item) fifo;\`. \`ap.connect(fifo.analysis_export);\` and then in \`run_phase\` call \`fifo.get(t)\` (blocking, consumes time). This decouples the zero-time \`write()\` from time-consuming processing.
- **Analysis port → analysis export of a subscriber**: \`uvm_subscriber #(T)\` already provides \`analysis_export\` and an abstract \`write(T t)\` function; extend it for coverage collectors (\`uvm_subscriber#(stream_item)\` with a covergroup sampled in \`write\`).
- **Multiple ports**: split streams cleanly — e.g., \`ap_req\` (read/write requests) and \`ap_rsp\` (responses) — so subscribers do not have to filter mixed traffic. Alternatively one port and a \`kind\` field in the item.

## Publishing objects correctly

- **Create a new object per published transaction** (or \`clone()\` before writing if your builder reuses an object). Subscribers receive handles; if you mutate the object later, every stored reference changes too.
- **Don't modify the item after \`ap.write()\`** — subscribers are called synchronously during \`write()\`, and some store the handle.
- **Check for null subscribers?** No — the analysis port handles zero connections fine (a port with no subscribers is a no-op). But remember to connect it in the environment, otherwise the scoreboard silently receives nothing.
- **Keep \`write()\` fast**: subscribers called from \`ap.write()\` run in zero time inside the monitor's process. Logging, \`$sformatf\` on large payloads and copying giant arrays on every transaction slow regressions dramatically. Use \`uvm_info(..., UVM_HIGH)\` guards for verbose logs.

## Passive vs active agents

In a UVM agent:

- **Active agent** (\`is_active == UVM_ACTIVE\`): instantiate sequencer + driver + monitor. The monitor observes the traffic the driver generates and the DUT responses.
- **Passive agent** (\`is_active == UVM_PASSIVE\`): instantiate **only the monitor**. Used when the interface is driven by another agent or by real hardware/another subsystem — the environment still needs to observe and check its traffic.

The monitor code is identical in both modes because it never drives. Make sure the agent's \`connect_phase\` connects the monitor's analysis port to subscribers in both modes, and that the environment's virtual sequencer handles are only dereferenced when the agent is active.

## Common pitfalls

- **Driving signals from a monitor** — monitors must be strictly passive; even \"fixing\" a protocol glitch in a monitor hides DUT bugs and breaks passive mode.
- **Sampling raw signals at \`@(posedge clk)\`** instead of through a clocking block — intermittent off-by-one captures and races with DUT NBA updates.
- **Publishing on \`valid\` alone** instead of \`valid && ready\` — records stalled cycles as transfers and inflates transaction counts.
- **Reusing a single item object** across \`ap.write()\` calls — subscribers' queues all end up holding the last transaction.
- **Dropping or publishing partial bursts on reset** — discard partial transactions and restart cleanly after reset.
- **An extra \`@(vif.cb)\` per loop iteration** — drops every other beat on back-to-back traffic.
- **Doing time-consuming work inside \`write()\`** — \`write()\` is a function; time-consuming work must live in a \`run_phase\` task fed by an analysis FIFO.
- **No watchdog on incomplete bursts** — a stuck \`last\` hangs the monitor forever and silently stops all checking; add a max-beat or cycle timeout that reports an error.
- **Sampling \`rst_n\` through a stale clocking block value** — for asynchronous resets, sample the raw \`vif.rst_n\` at the clock edge (it is stable asynchronously) or include reset handling at the top of every loop.

## Interview questions & answers

**Q1. Why is a monitor called passive?** 
A: It only observes interface signals and never drives them. This lets the same monitor work in active agents (watching traffic generated by the agent's driver) and passive agents (watching traffic generated by another master or real hardware), and guarantees that observation cannot alter DUT behavior.

**Q2. How does a monitor differ from a driver?** 
A: A driver is an active component that pulls sequence items from the sequencer and drives pins with protocol timing. A monitor is passive: it samples pins, reconstructs transactions and broadcasts them through analysis ports. Drivers convert transactions to pins; monitors convert pins to transactions.

**Q3. How do you reconstruct a multi-cycle burst in a monitor?** 
A: Detect accepted beats on each clocking event (\`valid && ready\`), push the data into the transaction's queue, and publish the transaction when the end-of-burst indicator (\`last\`) is sampled. Discard partial bursts on reset, and add a maximum-beat/timeout guard to detect a missing \`last\`. The helper returns immediately on the last beat so the next burst starting on the following cycle is not missed.

**Q4. Why should subscribers connected to an analysis port implement \`write()\` as a function with no time consumption?** 
A: \`ap.write()\` is a function called synchronously from the monitor's process; every connected \`write()\` executes immediately. If a subscriber needs to consume time (wait for a response, do complex processing), it must buffer the transaction — typically with a \`uvm_tlm_analysis_fifo\` — and process it in its own \`run_phase\` task.

**Q5. What is the difference between \`uvm_analysis_port\` and \`uvm_analysis_imp\`?** 
A: An analysis port is the producer side (broadcasts to zero or more subscribers); an analysis imp is the consumer side implemented by a component that provides \`write(T t)\`. The port is connected to one or more imps or analysis exports during \`connect_phase\`.

**Q6. Why create a new transaction object for every \`ap.write()\`?** 
A: Because subscribers receive handles. If the monitor reuses and modifies one object, every handle stored by a scoreboard or coverage collector references the same object and reflects the latest values instead of the transaction that occurred. Creating a fresh object (or cloning) gives each transaction independent lifetime.

**Q7. How does a monitor handle reset asserted in the middle of a burst?** 
A: When reset is sampled asserted, the monitor discards any partially collected transaction and returns to waiting for reset release. It must not publish the partial burst, and it should restart cleanly on the first post-reset transfer.

**Q8. Why might a monitor miss every second beat on back-to-back transfers?** 
A: Usually because of an extra \`@(vif.cb)\` wait inside the loop or because the loop waits for a new burst start after returning from a collection task that already consumed one clock edge. Each loop iteration must consume exactly one clocking event when collecting; returning on the \`last\` beat and immediately re-entering the wait captures the next cycle's beat.

## Practice tasks

1. Write a beat-level monitor for the \`stream_if\` interface that publishes one item per \`valid && ready\` transfer. Connect it to a simple analysis FIFO and print each transaction in a separate task.
2. Extend it to a transaction-level burst monitor using the \`collect_burst\` pattern above; test with back-to-back bursts and with a burst interrupted by reset.
3. Add a \`uvm_subscriber #(stream_item)\` that samples a covergroup on every completed burst (payload length, \`last\` seen).
4. Create an interface where \`ready\` deasserts randomly and verify the monitor counts only accepted beats.

## References & further reading

- IEEE 1800.2-2020 UVM Standard — \`uvm_monitor\`, \`uvm_analysis_port\`, \`uvm_subscriber\`, \`uvm_tlm_analysis_fifo\`.
- Accellera UVM 1.2 User Guide — Chapter 5 (Monitors), Chapter 13 (Analysis ports and FIFOs).
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapter 11 (Monitors).
- *The UVM Primer* (Ray Salemi) — monitor and analysis port example.
- Verification Academy — \"UVM Monitors\" and \"TLM Analysis Ports\" sessions.
`,
  },
  {
    slug: 'uvm-scoreboard',
    name: 'UVM Scoreboard',
    difficulty: 'intermediate',
    estimatedMinutes: 32,
    summary: 'Design data checkers that catch real bugs: analysis imps for multiple streams, reference models, in-order and out-of-order matching, object copies, reset flushing and end-of-test drain checks.',
    keyConcepts: [
      'uvm_analysis_imp & uvm_analysis_imp_decl',
      'uvm_tlm_analysis_fifo',
      'reference model (expected stream)',
      'in-order vs out-of-order matching',
      'clone/copy instead of handle comparison',
      '4-state compare (!==)',
      'check_phase drain & reset flushing',
    ],
    body: `## Overview

A UVM **scoreboard** is the data checker of a testbench. It receives **expected** transactions (from a reference model, or computed from the input stream) and **actual** transactions (from the monitor on the DUT output) and verifies that they match. Where assertions check protocol rules cycle by cycle, the scoreboard checks end-to-end data integrity across arbitrarily complex transformations and latencies.

~~~text
                       ┌────────────────────┐
 input monitor ──ap──▶ │  reference model   │ ──ap──▶ expected_imp ─┐
                       └────────────────────┘                       │
                                                                   ▼
 output monitor ──────────────────── ap ─────────────────▶ actual_imp ─▶ [ scoreboard ]
                                                                          │
                                                      match / mismatch / leftovers in check_phase
~~~

The scoreboard is where most functional bugs are detected, so it must be built carefully: correct stream separation, correct copies of transactions, a clear matching policy, and an end-of-test check that fails if anything expected never arrived.

## Learning objectives

- Declare a scoreboard that receives two transaction streams using \`uvm_analysis_imp_decl\`.
- Choose between function-based \`write\` imps and FIFO + \`run_phase\` processing.
- Build a reference model that converts observed input transactions into expected outputs.
- Implement in-order matching with queues and out-of-order matching keyed by transaction ID.
- Store copies, compare fields with the right equality operator, and report readable mismatch messages.
- Flush state on reset and check leftover expected transactions in \`check_phase\`.

## Receiving multiple streams: \`uvm_analysis_imp_decl\`

A plain \`uvm_analysis_imp #(T, this_type)\` provides only one \`write()\` function. When the scoreboard needs an **expected** stream and an **actual** stream, declare suffixed analysis imps with the macro \`uvm_analysis_imp_decl\`:

~~~verilog
// Macro invocations must appear at package or compilation-unit scope,
// OUTSIDE the class — they define new classes uvm_analysis_imp_exp, etc.
\`uvm_analysis_imp_decl(_exp)
\`uvm_analysis_imp_decl(_act)

class stream_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(stream_scoreboard)

  uvm_analysis_imp_exp #(stream_item, stream_scoreboard) exp_imp;
  uvm_analysis_imp_act #(stream_item, stream_scoreboard) act_imp;

  stream_item exp_q[$];
  int unsigned matched, mismatched;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    exp_imp = new("exp_imp", this);
    act_imp = new("act_imp", this);
  endfunction

  // Called whenever the reference model publishes an expected item
  virtual function void write_exp(stream_item t);
    stream_item copy;
    $cast(copy, t.clone());
    exp_q.push_back(copy);
  endfunction

  // Called whenever the output monitor publishes an actual item
  virtual function void write_act(stream_item t);
    stream_item exp;
    if (exp_q.size() == 0) begin
      \`uvm_error("SB", $sformatf("Unexpected output with no expected item: %s", t.convert2string()))
      mismatched++;
      return;
    end
    exp = exp_q.pop_front();
    if (exp.data !== t.data || exp.last !== t.last) begin
      \`uvm_error("SB", $sformatf("Mismatch #%0d: exp=%s act=%s", matched + mismatched + 1, exp.convert2string(), t.convert2string()))
      mismatched++;
    end else begin
      matched++;
    end
  endfunction

  virtual function void check_phase(uvm_phase phase);
    super.check_phase(phase);
    if (exp_q.size() != 0)
      \`uvm_error("SB", $sformatf("%0d expected items were never observed", exp_q.size()))
  endfunction

  virtual function void report_phase(uvm_phase phase);
    super.report_phase(phase);
    \`uvm_info("SB", $sformatf("Scoreboard summary: matched=%0d mismatched=%0d pending=%0d", matched, mismatched, exp_q.size()), UVM_LOW)
  endfunction
endclass
~~~

Important details:

- **The macro is outside the class.** \`uvm_analysis_imp_decl(_exp)\` defines a class named \`uvm_analysis_imp_exp\` with a \`write_exp(stream_item t)\` method that calls the scoreboard's \`write_exp\`. Calling the macro inside a class is a compile error.
- **Suffix names must match:** suffix \`_exp\` gives type \`uvm_analysis_imp_exp\` and callback \`write_exp()\`; suffix \`_act\` gives \`uvm_analysis_imp_act\` and \`write_act()\`.
- **The imp constructor takes the parent component:** \`exp_imp = new("exp_imp", this);\` in \`build_phase\`.
- **Connections in the environment's \`connect_phase\`:** \`ref_model.ap.connect(sb.exp_imp); out_monitor.ap.connect(sb.act_imp);\`.

### Alternative: analysis FIFOs and a \`run_phase\` loop

For comparisons that need to wait for either stream, or when you want the comparison logic in a task, use two \`uvm_tlm_analysis_fifo\` instances:

~~~verilog
class stream_scoreboard_t extends uvm_scoreboard;
  \`uvm_component_utils(stream_scoreboard_t)

  uvm_tlm_analysis_fifo #(stream_item) exp_fifo;
  uvm_tlm_analysis_fifo #(stream_item) act_fifo;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    exp_fifo = new("exp_fifo", this);
    act_fifo = new("act_fifo", this);
  endfunction

  virtual task run_phase(uvm_phase phase);
    stream_item exp, act;
    forever begin
      exp_fifo.get(exp);
      act_fifo.get(act);
      if (exp.data !== act.data)
        \`uvm_error("SB", $sformatf("Mismatch exp=%s act=%s", exp.convert2string(), act.convert2string()))
    end
  endtask

  virtual function void check_phase(uvm_phase phase);
    super.check_phase(phase);
    if (!exp_fifo.is_empty() || !act_fifo.is_empty())
      \`uvm_error("SB", $sformatf("Unmatched transactions at end of test: exp_fifo=%0d act_fifo=%0d", exp_fifo.used(), act_fifo.used()))
  endfunction
endclass
~~~

Connect with \`ref_model.ap.connect(sb.exp_fifo.analysis_export);\` and \`out_monitor.ap.connect(sb.act_fifo.analysis_export);\`. The FIFO's \`write\` simply stores the handle without blocking, and the \`get\` calls in \`run_phase\` consume time safely.

## Reference models

The **expected** stream comes from a reference model (also called a predictor or golden model) that mirrors the DUT's intended transformation:

- **Stateless combinational/transform DUT** (e.g., CRC, codec, packet rewriter): the reference model subscribes to the same input monitor and computes expected output in \`write()\`, then publishes to the scoreboard.
- **Stateful DUT** (FIFO, arbiter, cache, DMA): the reference model maintains its own queue/state as it processes observed inputs and produces expected outputs in order.
- **Transaction-level model**: sometimes the reference model is embedded directly in the scoreboard — \`write_in()\` computes and pushes the expected item onto \`exp_q\`, while \`write_out()\` pops and compares. That avoids a separate component when transformation is simple.

~~~verilog
class stream_ref_model extends uvm_component;
  \`uvm_component_utils(stream_ref_model)

  uvm_analysis_imp #(stream_item, stream_ref_model) in_imp;
  uvm_analysis_port #(stream_item) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    in_imp = new("in_imp", this);
    ap     = new("ap", this);
  endfunction

  virtual function void write(stream_item t);
    stream_item exp = stream_item::type_id::create("exp");
    // Reference transformation: e.g., invert each byte and append parity
    exp.data_q = new[t.data_q.size()];
    foreach (t.data_q[i]) exp.data_q[i] = ~t.data_q[i];
    exp.last = t.last;
    ap.write(exp);
  endfunction
endclass
~~~

The reference model should be written from the **specification**, never by copying the RTL — otherwise a shared misconception passes both sides.

## In-order vs out-of-order matching

**In-order** (FIFO-like DUTs, single ID streams, most streaming protocols): expected and actual arrive in the same order. A queue (\`exp_q[$]\`) with \`push_back\` / \`pop_front\` is the right structure — as shown in the first example.

**Out-of-order** (AXI with multiple IDs, pipelined memories, caches, networks with reordering): actual items can return in a different order than expected. Key the expected items by an identifier field and match by key:

~~~verilog
typedef stream_item stream_item_q[$];

class ooo_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(ooo_scoreboard)
  \`uvm_analysis_imp_decl(_exp)
  \`uvm_analysis_imp_decl(_act)

  uvm_analysis_imp_exp #(stream_item, ooo_scoreboard) exp_imp;
  uvm_analysis_imp_act #(stream_item, ooo_scoreboard) act_imp;

  stream_item_q exp_by_id [int unsigned];   // one expected queue per ID
  int unsigned  total_expected;
  int unsigned  matched, mismatched;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    exp_imp = new("exp_imp", this);
    act_imp = new("act_imp", this);
  endfunction

  virtual function void write_exp(stream_item t);
    stream_item copy;
    $cast(copy, t.clone());
    exp_by_id[copy.id].push_back(copy);       // same-ID transactions stay ordered
    total_expected++;
  endfunction

  virtual function void write_act(stream_item t);
    stream_item exp;
    if (!exp_by_id.exists(t.id) || exp_by_id[t.id].size() == 0) begin
      \`uvm_error("SB", $sformatf("Unexpected response for id=%0d: %s", t.id, t.convert2string()))
      mismatched++;
      return;
    end
    exp = exp_by_id[t.id].pop_front();        // in-order per ID, any order across IDs
    if (exp.data !== t.data) begin
      \`uvm_error("SB", $sformatf("Mismatch id=%0d exp=%s act=%s", t.id, exp.convert2string(), t.convert2string()))
      mismatched++;
    end else matched++;
  endfunction

  virtual function void check_phase(uvm_phase phase);
    super.check_phase(phase);
    foreach (exp_by_id[id]) begin
      if (exp_by_id[id].size() != 0)
        \`uvm_error("SB", $sformatf("id=%0d still has %0d expected responses outstanding", id, exp_by_id[id].size()))
    end
    if (total_expected == 0)
      \`uvm_error("SB", "No transactions were checked — scoreboard stimulus or connections are broken")
  endfunction
endclass
~~~

- **Same-ID ordering must be preserved** (AXI rule): queue-per-ID matches FIFO within each ID while allowing arbitrary completion order across IDs.
- **Unexpected responses** (no matching expected entry) are errors — don't ignore them; they usually point to a missing reference-model path, a DUT duplicate response, or a reset-sync bug.
- **Timeout for missing responses**: if a response never arrives, \`check_phase\` catches leftover expected items at end of test. For early detection, add a watchdog in \`run_phase\` that reports when an expected item is older than N cycles.

## Copies, compares and 4-state equality

- **Store copies, not handles.** Monitors *should* create fresh objects per transaction, but the reference model may reuse objects or the monitor might not follow the rule. In \`write_exp\`, clone the incoming item (\`$cast(copy, t.clone())\`) or write an explicit field copy. \`clone()\` relies on the object's \`do_copy\` / field macros being registered; an explicit copy method is more predictable for complex classes.
- **Compare fields, not handles.** \`if (exp == act)\` compares handles (always false for different objects). Compare each meaningful field, or call a registered \`compare()\` / \`do_compare\` method.
- **Use 4-state operators.** \`!==\` / \`===\` treat X and Z literally, so an expected 0 versus an actual X is caught as a mismatch. \`==\` returns X and an \`if (exp.data != act.data)\` with X takes the *else* branch, silently passing X mismatches. For 4-state \`logic\` fields always use \`!==\`.
- **Exclude non-deterministic fields** (timestamps, latency counters, don't-care bits) from comparison or mask them before comparing.
- **Readable error messages**: print both transactions with \`convert2string()\` or \`sprint()\` and include the matching key/sequence number. Debug time is proportional to message quality.

## Reset handling

When the DUT resets, in-flight transactions are lost. The scoreboard must know:

- The monitor discards partial transactions on reset; the reference model should reset its state on the same reset event.
- The scoreboard should **flush expected queues** on reset (or drain them in an agreed way) so \`check_phase\` doesn't report lost pre-reset transactions as errors. A common pattern: monitors publish a special reset transaction or a separate reset analysis port; subscribers like the scoreboard and reference model clear their queues on it. Alternatively, the scoreboard gets the virtual interface and watches reset in its own \`run_phase\`.
- Coordinate carefully: if the scoreboard flushes immediately on reset while the monitor still emits a final pre-reset beat, counts will mismatch. Define the rule once (e.g., \"all monitors stop publishing on the first clock where reset is sampled; scoreboard flushes on the same clock event\") and apply it consistently.

~~~verilog
// Inside scoreboard run_phase (if it watches reset directly):
virtual task run_phase(uvm_phase phase);
  forever begin
    @(negedge vif.rst_n);
    exp_q.delete();
    foreach (exp_by_id[id]) exp_by_id[id].delete();
    \`uvm_info("SB", "Reset observed — expected queues flushed", UVM_MEDIUM)
  end
endtask
~~~

## End-of-test drain and reporting

- **\`check_phase\`** is the standard place to verify no expected transactions are left, no unexpected queue overflow occurred, and optionally that at least one transaction was checked (a scoreboard that compared zero transactions usually means a broken connection or missing stimulus).
- **\`report_phase\`** prints the final counts (expected, actual, matched, mismatched, dropped) — this summary is the first thing an engineer reads after a regression.
- **Late responses**: if the DUT legitimately responds after the last sequence returns, the test's drain time (see UVM Phases) must keep the phase alive until responses arrive. If the scoreboard itself needs to hold the phase open, \`raise_objection\`/\`drop_objection\` in \`phase_ready_to_end\` or set drain time from the test.
- **\`uvm_error\` count** is tracked by UVM's report server; any \`uvm_error\` / \`$error\` reported by the scoreboard fails the test summary and regression scripts should treat it as a failure.

## Performance considerations

- Avoid expensive string formatting unless an error or high verbosity is enabled.
- Queues/associative arrays are fast for typical testbench volumes (thousands to millions of items), but cloning large payloads on every transaction costs memory and time. Clone only what the comparison needs, or compare immediately when ordering is guaranteed.
- For huge streams, periodically prune consumed associative-array entries (\`if (exp_by_id[id].size() == 0) exp_by_id.delete(id);\`).
- Bound queue growth: if the DUT never responds, the expected queue grows without limit; a watchdog that errors when queue depth exceeds a threshold catches hung DUTs early.

## Common pitfalls

- **Declaring \`uvm_analysis_imp_decl\` inside the class** — compile error; place it at package/file scope before the class.
- **Forgetting to connect one of the streams** — the scoreboard waits forever or reports all transactions as unexpected; add a \`total_expected == 0\` sanity check in \`check_phase\`.
- **No leftover check in \`check_phase\`** — a DUT that drops the last response passes silently. Always check queues are empty.
- **Comparing handles instead of fields** — always \"matches\" or always fails; use field comparison or \`compare()\`.
- **Using \`==\` / \`!=\` for 4-state data** — X values silently pass; use \`!==\`.
- **Storing the monitor's handle without copying** — later mutation changes the \"expected\" value; clone or copy on receipt.
- **Wrong matching policy** — using a simple queue for a reordering DUT produces false mismatches; using per-ID queues for an in-order DUT hides ordering bugs. Choose according to the protocol's ordering rules.
- **Not flushing on reset** — phantom \"missing response\" errors after reset tests; coordinate reset handling between monitor, reference model and scoreboard.
- **Ignoring unexpected transactions** — a \`return\` without \`uvm_error\` hides duplicate or spurious DUT outputs.
- **Using \`uvm_error\` in a loop for every item after one failure** — catastrophic log sizes; cap repeated mismatch messages or use \`uvm_error\` context with a counter and stop after N.

## Interview questions & answers

**Q1. What is the difference between \`uvm_analysis_imp\` and \`uvm_tlm_analysis_fifo\`?** 
A: \`uvm_analysis_imp\` is a zero-time callback — the subscriber's \`write()\` function runs immediately inside the producer's \`ap.write()\`. \`uvm_tlm_analysis_fifo\` buffers transactions in a FIFO; its \`write\` is also zero-time, but the subscriber consumes items with blocking \`get()\` calls inside its own \`run_phase\` task, allowing time-consuming processing and decoupling between producer and consumer.

**Q2. How do you handle out-of-order responses in a scoreboard?** 
A: Store expected transactions in an associative array keyed by transaction ID, with a queue per ID to preserve ordering within the same ID. When an actual transaction arrives, pop the front of the queue for its ID and compare. Check leftover queues in \`check_phase\`, and report unexpected IDs as errors.

**Q3. Why must a scoreboard be careful about object handles?** 
A: Analysis ports pass object handles. If the scoreboard stores a handle that the producer later modifies, the stored expected value changes. Clone or copy transactions on receipt, and compare fields rather than handles.

**Q4. What should \`check_phase\` verify in a scoreboard?** 
A: That all expected queues (in-order queue and per-ID queues) are empty, that no transactions remain unmatched, and ideally that at least one transaction was actually compared so a broken connection is detected. Errors raised here fail the test summary.

**Q5. How do you handle reset in a scoreboard?** 
A: Flush expected queues and reset reference-model state on reset, using the same reset observation point as the monitors (monitors discard partial transactions on the same clock edge). This prevents pre-reset in-flight transactions from being reported as missing at end of test.

**Q6. Why use \`!==\` instead of \`!=\` when comparing DUT outputs?** 
A: \`!==\` compares 4-state values literally: 0 vs X or Z is reported as a mismatch. \`!=\` returns X when either operand contains X/Z, and an \`if (exp != act)\` treats X as false, silently passing a DUT output that is X when it should have been 0.

**Q7. How do you drain the DUT before checking at end of test?** 
A: Ensure the test keeps the phase alive (drain time or objection in \`shutdown_phase\`) until all responses arrive, have the scoreboard require empty queues in \`check_phase\`, and optionally implement a watchdog in the scoreboard's \`run_phase\` that reports outstanding expected transactions older than a timeout.

**Q8. What is a reference model and how does it connect to a scoreboard?** 
A: A component that models the DUT's expected behaviour at transaction level from the specification. It subscribes to the input monitor, computes expected outputs (maintaining internal state if needed), and publishes them through an analysis port to the scoreboard's expected imp; the output monitor feeds the scoreboard's actual imp.

## Practice tasks

1. Build a scoreboard for a DUT that transforms each byte (\`out = ~in\`) with a reference model connected to the input monitor. Add a deliberate one-byte bug in the DUT and verify the mismatch message is readable.
2. Convert the scoreboard to per-ID out-of-order matching for a DUT with 4 IDs that reorder responses; add a test with same-ID ordering and check that reordering across IDs passes while out-of-order within an ID fails.
3. Add a reset test: start a burst, assert reset mid-flight, verify no leftover expected transactions are reported at end of test.
4. Add a watchdog in the scoreboard's \`run_phase\` that raises \`uvm_error\` if the expected queue has more than 16 entries (indicating the DUT stopped responding).

## References & further reading

- IEEE 1800.2-2020 UVM Standard — \`uvm_scoreboard\`, \`uvm_analysis_imp_decl\`, \`uvm_tlm_analysis_fifo\`, \`uvm_in_order_comparator\`.
- Accellera UVM 1.2 User Guide — Chapter 5 (Scoreboards and reference models), Chapter 13 (Analysis communication).
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapter 11 (Scoreboards and coverage).
- *The UVM Primer* (Ray Salemi) — scoreboard and analysis port examples.
- Verification Academy — \"UVM Scoreboards\" and \"TLM Analysis Ports\" sessions.
`,
  },
];
