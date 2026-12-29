import type { LearningTopic } from '../types';

export const dvUvmCheckingTopics: LearningTopic[] = [
  {
    slug: 'uvm-monitor',
    name: 'UVM Monitor',
    difficulty: 'intermediate',
    estimatedMinutes: 38,
    summary: 'Passive, race-free observation in UVM: extending uvm_monitor, sampling pins through clocking blocks, detecting handshakes, reconstructing multi-beat and multi-channel transactions, publishing completed items through uvm_analysis_port, connecting subscribers and avoiding the classic sampling and cloning bugs.',
    keyConcepts: [
      'Monitors are passive: they never drive DUT signals',
      'uvm_monitor extends uvm_component; analysis ports are created in build_phase',
      'Sampling through a virtual interface and clocking block with input #1step',
      'Detecting protocol handshakes such as valid && ready at a clocking event',
      'Reconstructing multi-beat bursts and multi-channel transactions before publishing',
      'uvm_analysis_port#(T) and ap.write(txn) to broadcast completed transactions',
      'Cloning transactions before storing or reusing them',
      'Reset handling, avoiding duplicate samples and uvm_subscriber connections'
    ],
    body: `## Overview

A **monitor** is the passive observer of an interface. It watches pins, recognises protocol events, assembles them into transactions, and broadcasts each completed transaction to the rest of the testbench through analysis ports. A monitor never drives the DUT and never changes interface signals; that is the driver's job. Monitors are instantiated inside agents (both active and passive) and connected to scoreboards, coverage collectors and other subscribers.

In UVM 1.2 \`uvm_monitor\` is a thin extension of \`uvm_component\` (it adds no extra API of its own). The value of a good monitor comes from how carefully it samples and reconstructs. The same interface might be observed by a naive monitor that samples on every clock edge and produces phantom or duplicate transactions, or by a correct monitor that samples through a clocking block, only acts on real handshakes, assembles bursts, and publishes one item per complete transaction. This lesson builds the second kind.

## What you'll learn

- Explain the monitor's role and how it differs from a driver and a sequencer.
- Create a \`uvm_monitor\` with a typed analysis port in \`build_phase\` and retrieve its virtual interface from \`uvm_config_db\`.
- Sample synchronous interfaces race-free using a clocking block and clocking events.
- Detect handshakes and reconstruct single-beat, multi-beat burst and two-channel transactions.
- Publish complete transactions through \`uvm_analysis_port\` and connect \`uvm_subscriber\` or scoreboards.
- Handle reset, avoid duplicate samples, and clone items when reusing storage.
- Recognise and fix the common monitor bugs that produce wrong counts or mismatched transactions.

## Getting the most out of this lesson

Think of the monitor as a **protocol decoder**: its input is the set of pins on every clock cycle, and its output is a stream of transaction objects that a software engineer can reason about. Everything in the monitor answers two questions: *when is a pin value meaningful?* (sampling) and *when is a transaction complete?* (assembly and publishing).

If the monitor's output stream is correct, the scoreboard becomes simple and coverage is meaningful. If the monitor publishes incomplete, duplicated or mis-sampled items, every downstream component inherits the bugs.

## Monitor anatomy

~~~systemverilog
class my_monitor extends uvm_monitor;
  \`uvm_component_utils(my_monitor)

  virtual my_if vif;
  uvm_analysis_port #(my_item) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    ap = new("ap", this);
    if (!uvm_config_db#(virtual my_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", $sformatf("Virtual interface not set for %s", get_full_name()))
  endfunction

  task run_phase(uvm_phase phase);
    my_item txn;
    // Wait out reset, then loop forever sampling on the clocking block
    wait (vif.rst_n === 1'b1);
    forever begin
      @(vif.mon_cb);
      if (vif.rst_n !== 1'b1) continue;
      if (vif.mon_cb.valid && vif.mon_cb.ready) begin
        txn = my_item::type_id::create("txn");
        txn.data = vif.mon_cb.data;
        txn.tag  = vif.mon_cb.tag;
        ap.write(txn);
      end
    end
  endtask
endclass
~~~

Key parts:

- **Typed analysis port.** \`uvm_analysis_port#(my_item)\` carries transactions of one type. Create it in \`build_phase\` so it exists before \`connect_phase\` connects it.
- **Virtual interface from config_db.** The monitor samples the same interface the driver drives, but through its own clocking block (for example \`mon_cb\` with \`input #1step\`) or the same clocking block. Never use hierarchical references from a class.
- **Sampling only on valid events.** The \`if (valid && ready)\` condition means the monitor emits an item only on a completed handshake, not on idle cycles or wait states.
- **wait for reset.** In this sketch the monitor waits for reset deassertion before its loop. If reset can reassert mid-simulation, check \`vif.rst_n\` around every sample and clear any partial transaction state.

> **Quick check:** Why does the monitor sample through a clocking block input with skew \`#1step\` instead of reading \`vif.data\` directly after \`@(posedge vif.clk)\`? **Answer:** A clocking block input with \`#1step\` returns the value sampled just before the clock edge, i.e. the value the DUT's flip-flops saw. Reading the raw signal after \`@(posedge clk)\` in the same time step races with DUT updates and can return the new post-edge value, causing the monitor to capture a different cycle than the DUT used.

## Sampling patterns

### Clocking blocks: mon_cb vs mcb

A common interface pattern declares separate clocking blocks for driving and monitoring, or a single one used by both:

~~~systemverilog
interface my_if (input logic clk, input logic rst_n);
  logic        valid;
  logic        ready;
  logic [31:0] data;
  logic [3:0]  tag;

  clocking mcb @(posedge clk);
    default input #1step output #0;
    output valid, data, tag;
    input  ready;
  endclocking

  clocking mon_cb @(posedge clk);
    default input #1step;
    input valid, ready, data, tag, rst_n;
  endclocking
endinterface
~~~

The monitor uses \`mon_cb\` and sees \`valid\`, \`ready\`, \`data\`, \`tag\` exactly as they were just before each rising edge. The driver uses \`mcb\` to drive after the edge and sample \`ready\`. If a single clocking block carries both directions, the monitor can still use it for inputs; separate blocks make the intent clearer and let you change skews independently.

### Handshake detection

For a valid/ready interface, a transfer occurs on an edge where both \`valid\` and \`ready\` are sampled high. The monitor should check \`valid && ready\` only; it should not sample when only \`valid\` is high (a stall) or when only \`ready\` is high (an idle slave). Getting this condition wrong is the most common source of wrong transaction counts.

### Two-channel transactions

Many protocols use separate request and response channels (read address and read data, or command and completion). The monitor then needs to correlate:

- Track a queue of issued requests when a request handshake occurs.
- When a response handshake occurs, match it to the right request (by order, or by ID/tag field) and combine request and response fields into one transaction, or publish two separate item streams (one for requests, one for responses) depending on what the subscribers need.
- Handle out-of-order responses by ID when the protocol allows it: keep a per-ID queue or associative array.

~~~systemverilog
// Inside a monitor with request and response channels carrying a tag
my_req req_q[bit [3:0]][$];   // outstanding requests per tag

// On request handshake:
//   create req, fill fields, req_q[req.tag].push_back(req);

// On response handshake:
//   if (!req_q.exists(rsp.tag) || req_q[rsp.tag].size() == 0)
//     \`uvm_error("MON", $sformatf("Response for unknown tag %0h", rsp.tag))
//   else begin
//     my_req req = req_q[rsp.tag].pop_front();
//     my_txn t = combine(req, rsp);
//     ap.write(t);
//   end
~~~

### Multi-beat bursts

For burst protocols, the monitor does not publish on every beat. It creates a transaction on the first beat, appends beats until a \`last\` marker arrives, and publishes once:

~~~systemverilog
// Valid/ready packet interface with start, last and data beats
bit in_packet = 0;
my_packet pkt;

forever begin
  @(vif.mon_cb);
  if (vif.rst_n !== 1'b1) begin
    in_packet = 0;
    continue;
  end
  if (vif.mon_cb.valid && vif.mon_cb.ready) begin
    if (!in_packet) begin
      pkt = my_packet::type_id::create("pkt");
      in_packet = 1;
    end
    pkt.beats.push_back(vif.mon_cb.data);
    if (vif.mon_cb.last) begin
      ap.write(pkt);
      in_packet = 0;
    end
  end
end
~~~

The burst state (\`in_packet\`) resets on reset and on protocol errors such as an unexpected \`last\` or a new \`start\` mid-packet (the monitor should report a \`uvm_error\` and recover). If the monitor needs to publish individual beats as well as packets, it can use two analysis ports (\`beat_ap\` and \`pkt_ap\`), each typed for its own item class.

> **Quick check:** On a 4-beat burst where the slave inserts a wait state on beat 2, how many times does the burst monitor call \`ap.write(pkt)\`, and how many \`valid && ready\` handshakes does it observe? **Answer:** It calls \`ap.write(pkt)\` once, after the fourth beat with \`last\` high. It observes four \`valid && ready\` handshakes; the wait-state cycle has \`valid=1, ready=0\` and is ignored by the beat capture condition while the partial packet stays in \`in_packet\`.

## Publishing transactions and connecting subscribers

The monitor's analysis port must be connected in \`connect_phase\` of the containing environment or agent. Any number of subscribers can connect to one analysis port: a scoreboard, one or more coverage collectors, a protocol logger. \`uvm_analysis_port::write\` is a function that calls \`write\` on every connected subscriber immediately (in zero time), so subscribers must not consume time inside \`write\`.

A simple subscriber extends \`uvm_subscriber#(T)\`:

~~~systemverilog
class my_logger extends uvm_subscriber #(my_item);
  \`uvm_component_utils(my_logger)
  int unsigned count;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void write(my_item t);
    count++;
    \`uvm_info("LOG", $sformatf("item %0d: data=%08h tag=%0h", count, t.data, t.tag), UVM_HIGH)
  endfunction
endclass

// In the environment connect_phase:
monitor.ap.connect(logger.analysis_export);
monitor.ap.connect(scoreboard.analysis_export);
~~~

\`uvm_subscriber\` provides an \`analysis_export\` and a pure virtual \`write(T t)\` method. Scoreboards that receive more than one stream type usually do not extend \`uvm_subscriber\` directly; instead they declare one or more analysis implementations (\`uvm_analysis_imp\` or the \`uvm_analysis_imp_decl\` pattern) as covered in the scoreboard lesson.

### Cloning and object reuse

When the monitor calls \`ap.write(txn)\`, every connected subscriber receives the **same handle**. If the monitor then reuses or modifies that object (for example by overwriting \`txn.data\` for the next transaction), subscribers that stored the handle see all their queued items change to the latest values. To avoid this, either create a fresh object for every transaction (the simple example does this) or clone before publishing:

~~~systemverilog
my_item to_send;
$cast(to_send, txn.clone());
ap.write(to_send);
~~~

If your item uses \`uvm_object_utils_begin/end\` field macros, \`clone()\` copies all registered fields. If you implement your own \`do_copy\`, make sure every field that matters is copied, including dynamic arrays and queues of beats.

## Reset, error recovery and edge cases

- **Reset during sampling.** If the DUT resets in the middle of a burst, the monitor should discard the partial transaction (and optionally report it) rather than publishing a truncated packet. Track \`rst_n\` at every clocking event and clear \`in_packet\` or outstanding queues on reset.
- **Unexpected protocol events.** A \`last\` beat with no packet in progress, a new \`start\` before \`last\`, a response tag that was never requested, or beats arriving while no transaction is outstanding indicate either a DUT bug or a monitor bug. Report \`uvm_error\` with signal values and cycle count; do not silently ignore them.
- **X/Z values.** At reset or before drivers initialise, sampled signals can be X. Decide explicitly: the monitor should stay idle during reset (or when \`valid\` is X), and report an error if X appears on \`valid\`/\`ready\` outside reset.
- **Sampling after reset deassertion.** \`wait (vif.rst_n === 1'b1)\` before the loop avoids sampling reset-time garbage. If reset may reassert, keep checking \`rst_n\` inside the loop as shown.
- **Never drive.** Assigning to \`vif.mon_cb.*\` outputs or \`vif.signal\` from a monitor is a bug even if it compiles. A monitor that drives fights the driver and corrupts the DUT stimulus.

## Common beginner mistakes

1. **Sampling on every clock edge instead of on handshakes.** This creates an item per cycle during stalls and inflates transaction counts. Sample only when \`valid && ready\` (or the protocol's specific completion condition).
2. **Sampling raw signals after \`@(posedge clk)\` without a clocking block.** Races with DUT updates on the same edge can capture post-edge values. Use a clocking block with \`input #1step\`.
3. **Publishing a burst item on every beat.** A four-beat burst must produce one transaction after the \`last\` beat, not four items. Keep partial state until the burst completes.
4. **Reusing one item object and publishing its handle.** Subscribers that store the handle all end up pointing at the last modified data. Create a new item per transaction or clone before publishing.
5. **Forgetting to create the analysis port in build_phase.** A null analysis port crashes in \`run_phase\` when \`ap.write\` is called, or the connection in \`connect_phase\` fails. Create all ports in \`build_phase\`.
6. **Consuming time inside a subscriber's \`write\`.** \`write\` is a function called synchronously by \`ap.write\`; it must not wait or consume time. For time-consuming processing, enqueue the item (for example into a \`uvm_tlm_analysis_fifo\`) and process it in a task loop.
7. **Not clearing state on reset.** A partial burst or outstanding request queue left over from before reset produces a corrupted transaction or spurious "unknown response" error after reset. Clear monitor state whenever reset is asserted.
8. **Treating monitor errors as testbench noise.** A monitor that logs protocol violations with \`uvm_error\` is doing its job; suppressing or downgrading those messages hides real DUT and testbench bugs. Investigate them.
9. **Sampling the wrong clocking block or wrong signal set.** For example sampling \`ready\` from the driver's clocking block (which may have different skew) while sampling \`valid\` from the monitor's block; mixing sampling points can produce inconsistent snapshots. Use one clocking block consistently.
10. **Connecting the monitor's analysis port to nothing.** The monitor runs and reports transactions nobody consumes; the scoreboard never checks anything. Verify the connection in \`connect_phase\` and add a count check in \`check_phase\`.

## Practice exercises

### Exercise 1: Valid/ready monitor with handshake counting

Using the \`valid_ready_if\` interface from the driver lesson (with \`mon_cb\`), write a \`uvm_monitor\` that publishes one item per \`valid && ready\` handshake. Connect it to a \`uvm_subscriber\` logger and a small scoreboard. Drive 20 items with random ready delays from a slave BFM and verify that the monitor publishes exactly 20 items whose data and tag match the sequence's items in order. Also check that wait-state cycles do not produce items.

Hint: create the item fresh inside the \`if (valid && ready)\` branch; use \`mon_cb.valid\` and \`mon_cb.ready\` (both input skew \`#1step\`). Add a \`check_phase\` to the subscriber that verifies its count is 20.

**Worked solution outline:** Interface \`mon_cb\` declares all signals as inputs. Monitor waits for \`rst_n\`, loops \`@(vif.mon_cb)\`, skips reset, and on handshake builds an item from \`mon_cb.data/tag\`, then \`ap.write(item)\`. The slave BFM holds \`ready\` low for a random number of cycles before accepting each beat. The logger increments a count and prints. Verify count == 20 and that every logged item's data/tag matches the expected queue.

### Exercise 2: Two-channel monitor with tagged responses

Create a request channel (\`req_valid\`, \`req_ready\`, \`req_tag\`, \`req_addr\`, \`req_write\`, \`req_wdata\`) and a response channel (\`rsp_valid\`, \`rsp_ready\`, \`rsp_tag\`, \`rsp_rdata\`, \`rsp_resp\`). Write a monitor that records each request handshake in a per-tag queue and, on each response handshake, matches the oldest request with the same tag, combines them into a single completed transaction, and publishes it. Simulate the slave returning responses out of tag order and verify the monitor pairs them correctly and reports an error for a response with an unknown tag.

Hint: use an associative array of queues indexed by tag; create a new combined transaction object on each response. On reset, clear all queues.

**Worked solution outline:** Monitor has two forever loops (or one loop polling both handshake conditions at each clocking event). Request capture pushes a request item into \`req_q[tag]\`. Response capture checks \`req_q.exists(tag)\` and queue non-empty, pops the oldest, copies request and response fields into a combined \`my_txn\`, and calls \`ap.write(txn)\`. A directed test injects a stray response tag to confirm the unknown-tag error path.

### Exercise 3: Burst monitor with reset recovery

Write a packet/burst monitor that assembles beats until \`last\` and publishes one packet per burst. Test three things: a normal 4-beat burst with wait states produces one packet containing all four beats; a reset asserted after beat 2 discards the partial packet and a subsequent burst is published cleanly; a protocol violation (a \`last\` with no active packet) is reported as a \`uvm_error\` without crashing the monitor.

Hint: track \`in_packet\` and the current packet handle; clear \`in_packet\` and the handle on reset and after a \`last\`. Use \`uvm_error\` with cycle count and signal values.

**Worked solution outline:** In the monitor loop, first check reset and clear state. On a handshake, if \`!in_packet\` create the packet and set \`in_packet=1\`; append the beat; if \`last\` is high, publish and clear \`in_packet\`. A \`last\` when \`!in_packet\` reports the error but does not publish. Drive the scenarios from a master BFM under test control and check published packet count and contents with a subscriber.

## Summary

- \`uvm_monitor\` is a passive \`uvm_component\` that observes pins, reconstructs transactions and publishes them on \`uvm_analysis_port\`s; it never drives DUT signals.
- Create analysis ports and fetch the virtual interface in \`build_phase\`, committing to a fatal error when the interface is missing.
- Sample synchronous interfaces through a clocking block with input skew \`#1step\` so the monitor sees pre-edge values consistently with the DUT.
- Detect the protocol's actual completion event (such as \`valid && ready\`) and do not publish on idle or wait-state cycles.
- Reconstruct multi-beat bursts and multi-channel transactions before publishing; match responses by ID when the protocol allows out-of-order completion.
- Create a fresh transaction per publish or clone before publishing, because all subscribers share the same object handle.
- Subscribers (\`uvm_subscriber\` or scoreboards) receive transactions in zero time inside \`write()\`; never consume time there.
- Handle reset by clearing partial state; report unexpected protocol events as errors rather than silently ignoring them.

## Interview questions & answers

**Q1. What is the role of a UVM monitor and how does it differ from a driver?**

**A:** A monitor passively observes interface pins, detects protocol events, reconstructs transactions and broadcasts them on analysis ports. It never drives signals. A driver actively pulls sequence items from a sequencer and drives DUT inputs. A monitor exists in both active and passive agents; a driver exists only in active agents.

**Q2. Why is a clocking block with input skew #1step preferred for monitor sampling?**

**A:** It samples signal values just before the clock edge, matching what DUT flip-flops sample, avoiding races with DUT outputs or testbench drives that change on the same edge. Reading raw signals after \`@(posedge clk)\` can return post-edge values depending on event ordering.

**Q3. When should a monitor publish a transaction on a valid/ready interface?**

**A:** Only on an edge where both \`valid\` and \`ready\` are sampled high. Cycles with \`valid=1, ready=0\` are wait states and \`valid=0\` is idle; publishing on those creates phantom or duplicate transactions.

**Q4. How does a monitor reconstruct a burst or packet?**

**A:** On the first accepted beat it creates a transaction and marks a packet in progress; it appends every accepted beat to the transaction until the protocol's last marker (for example \`last\` or \`WLAST\`) is accepted, then publishes the complete transaction once and clears the in-progress state. The state is also cleared on reset and on protocol errors.

**Q5. What happens if a monitor always reuses the same transaction object handle when calling ap.write?**

**A:** Every subscriber receives the same handle; if a subscriber stores it in a queue and the monitor later changes the object's fields for the next transaction, all stored items change too. Create a new item per transaction or clone the item before writing it.

**Q6. How do you connect a monitor to multiple subscribers?**

**A:** In \`connect_phase\`, call \`monitor.ap.connect(subscriber.analysis_export)\` for each subscriber (subscribers extend \`uvm_subscriber#(T)\` and provide \`analysis_export\` and \`write(T t)\`); a scoreboard connects its analysis implementation(s) the same way. \`ap.write\` then calls \`write\` on all connected subscribers in zero time.

**Q7. Why can't a subscriber's write() method consume simulation time?**

**A:** \`uvm_analysis_port::write\` is a function; it calls every connected subscriber's \`write\` inline in zero time. A function cannot contain delays or blocking waits. If processing needs time, the subscriber should put the item into a queue or \`uvm_tlm_analysis_fifo\` in \`write\` and process it in a \`run_phase\` task loop.

**Q8. How should a monitor handle reset that occurs in the middle of a transaction?**

**A:** Check reset at each sampling event; when reset is asserted, discard any partial transaction, clear outstanding queues and counters, and do not publish the incomplete transaction. After reset deasserts, resume sampling from a clean state.

**Q9. What should a monitor do when it sees an illegal protocol event, such as a response with an unknown ID?**

**A:** Report it with \`uvm_error\` (including ID, cycle or time, and relevant signal values) and recover safely without corrupting state. Protocol violations are valuable information about DUT or testbench bugs; silently ignoring them hides failures.

**Q10. Can one monitor have multiple analysis ports?**

**A:** Yes. A monitor may publish different transaction types on separate typed ports (for example a beat port and a packet port, or request and response ports) or publish the same transaction type on multiple ports. Each port needs its own subscribers connected in \`connect_phase\`.

**Q11. Where should monitor analysis ports be created, and why?**

**A:** In \`build_phase\`. Connections happen in \`connect_phase\`, which is after build. A port created later (for example in \`run_phase\`) would not exist when \`connect_phase\` runs, and connections would fail or be null when the first \`write\` occurs.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference* - \`uvm_monitor\`, \`uvm_analysis_port\`, \`uvm_analysis_export\`, \`uvm_subscriber\` and analysis implementations.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - monitors, analysis ports and subscribers.
- IEEE 1800-2017 SystemVerilog LRM - interfaces, clocking blocks (Clause 14) and dynamic arrays/queues.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - monitors, clocking blocks and transaction-level modeling.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['uvm-driver', 'interfaces-clocking-blocks', 'tlm-analysis-communication'],
      outcomes: [
        'Explain the passive role of a monitor and build a uvm_monitor component with typed analysis ports',
        'Sample synchronous interfaces through a clocking block and detect protocol handshakes accurately',
        'Reconstruct multi-beat and multi-channel transactions including out-of-order tag correlation',
        'Publish complete transactions through analysis ports and connect subscribers without time-consuming write methods',
        'Handle reset, cloning, protocol errors and common monitor pitfalls in practical testbenches'
      ],
      glossary: [
        { term: 'UVM monitor', definition: 'A passive uvm_component that observes interface pins, reconstructs transactions and broadcasts them via analysis ports.' },
        { term: 'Analysis port', definition: 'A TLM port (uvm_analysis_port#(T)) whose write() function broadcasts a transaction to all connected subscribers in zero time.' },
        { term: 'uvm_subscriber', definition: 'A convenience component parameterised by transaction type with an analysis_export and a pure virtual write(T t) method.' },
        { term: 'Sampling skew', definition: 'The timing offset of a clocking block input; #1step samples the value just before the clock edge.' },
        { term: 'Handshake', definition: 'A transfer event where both valid and ready are asserted on the same clock edge, as observed by the monitor.' },
        { term: 'Burst reconstruction', definition: 'Assembling accepted beats into one transaction until the last-beat marker is seen, then publishing it once.' },
        { term: 'Tag correlation', definition: 'Matching responses to requests using an ID or tag field, often with per-tag queues for out-of-order completion.' },
        { term: 'Clone', definition: 'A deep copy of a uvm_object made with clone() or do_copy so that transaction handles shared with subscribers remain independent.' }
      ],
      quiz: [
        {
          id: 'uvm-monitor-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which method should a monitor call to broadcast a completed transaction to connected subscribers?',
          options: ['ap.put(txn)', 'ap.write(txn)', 'ap.get(txn)', 'ap.connect(txn)'],
          answer: 1,
          explanation: 'uvm_analysis_port::write(txn) broadcasts the transaction to every connected subscriber by calling their write method in zero time.'
        },
        {
          id: 'uvm-monitor-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'On a valid/ready bus with intermittent wait states, a monitor should create and publish an item when:',
          options: [
            'valid is high on any clock edge',
            'valid and ready are both high at the sampling clocking event',
            'ready is high regardless of valid',
            'the clock edge occurs'
          ],
          answer: 1,
          explanation: 'A transfer completes only when valid and ready are both high on the same clock edge. Sampling on valid alone or on every clock creates phantom and duplicate items.'
        },
        {
          id: 'uvm-monitor-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A monitor reuses one my_item object, overwriting its fields every transaction, and calls ap.write(txn) each time. A scoreboard stores received handles in a queue. What is the likely symptom?',
          options: [
            'The scoreboard queue contains every transaction correctly',
            'All stored queue entries show the last transaction\'s field values',
            'The analysis port raises a UVM_ERROR automatically',
            'The monitor cannot call write() more than once'
          ],
          answer: 1,
          explanation: 'Every subscriber receives the same object handle. Reusing and modifying that object changes the fields seen by all stored references. Create a new item per transaction or clone before publishing.'
        },
        {
          id: 'uvm-monitor-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A UVM monitor may drive interface signals when the driver is idle, as long as it only does so during reset.',
          answer: 'False',
          explanation: 'Monitors are strictly passive. Driving from a monitor, even during reset, fights the driver and can corrupt stimulus. Only drivers and BFMs drive DUT inputs.'
        },
        {
          id: 'uvm-monitor-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Describe how a monitor samples a valid/ready interface race-free and reconstructs a multi-beat burst, including reset handling.',
          answer: 'The monitor fetches a virtual interface handle in build_phase and samples through a clocking block with input skew #1step at each clocking event, so it sees the values just before the clock edge. It treats a beat as transferred only when valid and ready are both sampled high. On the first beat it creates a new transaction; it appends subsequent beats until the last marker is high, then publishes the complete transaction on ap.write and clears the in-progress state. If reset is asserted at a sampling event it discards the partial transaction and clears state, and it never drives any interface signal.',
          explanation: 'Combines clocking-block sampling, handshake qualification, burst assembly with last marker, reset clearing and passive-only behaviour.'
        }
      ],
      labs: [
        {
          id: 'uvm-monitor-lab1',
          title: 'Valid/ready monitor, subscriber and scoreboard hookup',
          prompt: 'Build the valid_ready_if interface with a mon_cb clocking block, a uvm_monitor publishing one item per valid&&ready handshake, a uvm_subscriber logger, and a simple in-order scoreboard. Drive 20 items with random ready delays from a master BFM and a slave BFM, including several cycles where ready stays low. Verify the monitor publishes exactly 20 items with data and tag matching the sequence order and that the subscriber receives all of them.',
          expectedOutcome: 'Logger count equals 20, every item data/tag matches expected, wait states produce no items, scoreboard reports zero mismatches, and UVM report summary shows zero errors.',
          solutionOutline: 'Create interface with mcb for driver and mon_cb for monitor. Monitor fetches vif via uvm_config_db in build_phase, creates uvm_analysis_port#(item) in build_phase, waits for reset then loops on @(vif.mon_cb), creates a fresh item on each valid&&ready sample and calls ap.write. Connect monitor.ap to logger.analysis_export and scoreboard imp in env connect_phase. Slave BFM inserts random waits; sequence records expected order for the scoreboard.',
          rubric: [
            { criterion: 'Monitor uses clocking block sampling and correct valid&&ready qualification', weight: 25 },
            { criterion: 'Analysis port created in build_phase and connected to subscriber/scoreboard', weight: 20 },
            { criterion: 'Fresh item per transaction avoids shared-handle corruption', weight: 15 },
            { criterion: 'Transaction count and contents match expected for all 20 transfers', weight: 30 },
            { criterion: 'Zero UVM errors and clean end-of-test check', weight: 10 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        },
        {
          id: 'uvm-monitor-lab2',
          title: 'Burst monitor with reset recovery and two-channel tag correlation',
          prompt: 'Implement two monitors: (a) a burst monitor for a packet interface that assembles beats until last, publishes one packet per burst and clears state on reset or unexpected protocol events; (b) a two-channel monitor that matches tagged responses to outstanding requests and publishes combined transactions. Test (a) with a 4-beat burst with wait states, a mid-burst reset, and a stray last; test (b) with responses returned out of tag order and a stray response tag. Confirm correct packet counts, correct pairing and reported errors for protocol violations.',
          expectedOutcome: 'Burst monitor publishes one 4-beat packet for the normal burst, discards the interrupted burst and recovers after reset, reports an error for the stray last without crashing; two-channel monitor pairs out-of-order tagged responses correctly and reports an error for the unknown tag; all legal traffic produces zero errors.',
          solutionOutline: 'For bursts keep in_packet and pkt handle; clear both on reset and after publishing; error on last when !in_packet. For two-channel monitor keep associative array of request queues keyed by tag; on request handshake push; on response handshake check existence/non-empty, pop oldest, combine fields into a new transaction and ap.write. Drive scenarios from BFM and check with subscriber counters and logs.',
          rubric: [
            { criterion: 'Burst monitor assembles packets correctly across wait states and publishes once per packet', weight: 25 },
            { criterion: 'Reset recovery discards partial packet and resumes cleanly', weight: 20 },
            { criterion: 'Two-channel monitor pairs responses by tag with out-of-order handling', weight: 25 },
            { criterion: 'Protocol violations (stray last, unknown tag) reported as UVM_ERROR without corrupting state', weight: 20 },
            { criterion: 'Test checks counts and contents automatically with zero unexpected errors', weight: 10 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        }
      ],
      examples: [
        {
          id: 'uvm-monitor-ex1',
          title: 'uvm_monitor with clocking-block sampling, analysis port, subscriber and burst packet assembly',
          language: 'uvm',
          notes: 'Requires UVM 1.2 and the my_if interface with mon_cb clocking block. my_item and my_packet are user-defined uvm_sequence_item classes registered with the factory.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'One item is published per handshake for the single-beat monitor and one packet per burst for the burst monitor; subscriber counts match; zero UVM errors on legal traffic.'
        }
      ],
      references: [
        { title: 'Universal Verification Methodology (UVM) 1.2 Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 User\'s Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 14 Clocking blocks', kind: 'standard' },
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
      tags: ['uvm', 'monitor', 'analysis-port', 'subscriber', 'clocking-block', 'sampling', 'burst', 'transactions']
    }
  },
  {
    slug: 'uvm-scoreboard',
    name: 'UVM Scoreboard',
    difficulty: 'intermediate',
    estimatedMinutes: 40,
    summary: 'Functional checking in UVM: scoreboard architecture with reference models, analysis implementations (uvm_analysis_imp and the uvm_analysis_imp_decl suffix pattern), expected/actual queues, uvm_tlm_analysis_fifo, in-order and out-of-order (ID-based) checking, multi-stream and multi-channel comparison, end-of-test check_phase invariants, reset handling and common scoreboard bugs.',
    keyConcepts: [
      'Scoreboard versus reference model: predict expected results, compare with observed transactions',
      'uvm_analysis_imp#(T, IMP) and write() for a single input stream',
      'uvm_analysis_imp_decl(_exp) and _act pattern for multiple input streams',
      'uvm_tlm_analysis_fifo for buffering transactions and processing them in a run_phase task loop',
      'In-order checking with an expected queue; out-of-order checking keyed by transaction ID',
      'Comparing fields explicitly or with do_compare; ignoring timing and transient fields',
      'check_phase invariants: empty queues, expected vs actual counts, no outstanding transactions',
      'Reset handling, draining, error counting and avoiding blocking in write()'
    ],
    body: `## Overview

A **scoreboard** answers the question simulation alone cannot: *did the DUT produce the right result?* It receives completed transactions from monitors (the observed/actual stream), computes or retrieves the expected results (from a reference model), and compares them, reporting mismatches with \`uvm_error\`.

UVM 1.2 provides \`uvm_scoreboard\`, a \`uvm_component\` base class that adds no mandatory API but signals intent and is the standard place for checking logic. The mechanics live in the TLM analysis implementations the scoreboard declares (\`uvm_analysis_imp\` or the suffix macros), the queues that buffer expected and actual transactions, and the \`check_phase\`/\`report_phase\` end-of-test checks. A scoreboard that is well structured gives precise error messages (what was expected, what arrived, for which address/ID) and cannot silently pass when transactions are missing.

## What you'll learn

- Explain the difference between a scoreboard and a reference model and how they cooperate.
- Declare a single-stream scoreboard with \`uvm_analysis_imp#(T, IMP)\` and implement \`write\`.
- Handle multiple input streams using \`uvm_analysis_imp_decl\` suffixes or \`uvm_tlm_analysis_fifo\`s.
- Build an in-order expected queue and an ID-keyed out-of-order checker.
- Write a byte-accurate reference model and compare only meaningful fields.
- Implement \`check_phase\` invariants that catch missing, extra or dangling transactions.
- Handle resets, drains and error counting, and report useful diagnostics on mismatch.
- Recognise and fix the classic scoreboard bugs: blocking in \`write\`, shared handles, wrong comparison timing, comparing before the DUT has updated, ignoring error responses and skipping end-of-test checks.

## Getting the most out of this lesson

A scoreboard is a **bookkeeper**, not a second DUT. Keep it fed by monitors and make it as independent as possible from the DUT's internals: the reference model should be written from the specification (a memory array, a register map, a small behavioural model), never by copying the DUT's RTL structure.

Two questions decide the structure of every scoreboard:

1. **What is the unit of comparison?** One transaction, a transaction plus its response, or a stream of beats? Monitors should hand the scoreboard complete transactions in that unit.
2. **What is the ordering?** In-order (expected queue, pop front on each actual) or out-of-order keyed by ID (associative array of queues). This choice determines the data structures.

## Scoreboard anatomy

A simple single-stream scoreboard receives one transaction type and compares it against expectations computed on the fly:

~~~systemverilog
class fifo_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(fifo_scoreboard)

  uvm_analysis_imp #(fifo_item, fifo_scoreboard) analysis_export;
  fifo_item expected_q[$];
  int unsigned n_compared, n_errors;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    analysis_export = new("analysis_export", this);
  endfunction

  // Called by uvm_analysis_imp whenever a monitor publishes a transaction
  function void write(fifo_item t);
    fifo_item exp;
    if (expected_q.size() == 0) begin
      n_errors++;
      \`uvm_error("SB_EMPTY", $sformatf("Unexpected item: %s", t.convert2string()))
      return;
    end
    exp = expected_q.pop_front();
    n_compared++;
    if (t.data !== exp.data || t.is_write !== exp.is_write) begin
      n_errors++;
      \`uvm_error("SB_MISMATCH",
        $sformatf("Mismatch #%0d: expected write=%0b data=%08h, got write=%0b data=%08h",
                  n_compared, exp.is_write, exp.data, t.is_write, t.data))
    end
  endfunction

  function void check_phase(uvm_phase phase);
    super.check_phase(phase);
    if (expected_q.size() != 0) begin
      n_errors += expected_q.size();
      \`uvm_error("SB_LEFT", $sformatf("%0d expected items were never observed", expected_q.size()))
    end
    \`uvm_info("SB_SUMMARY", $sformatf("Compared %0d items, %0d errors", n_compared, n_errors), UVM_LOW)
  endfunction
endclass
~~~

Here the environment (or another scoreboard component) pushes expected items into \`expected_q\` when stimulus is generated, and the monitor publishes actual items to \`analysis_export\`. Note the use of \`!==\` so that X/Z values compare unequal to any expected value (a 4-state comparison catches X propagation).

### Single-stream vs multi-stream inputs

The single parameter \`uvm_analysis_imp#(T, IMP)\` requires the scoreboard to implement \`write(T t)\` and can only receive one transaction type. Real scoreboards usually need at least two streams: **expected** items (from a stimulus generator, a coverage/command predictor, or an input-side monitor feeding the reference model) and **actual** items (from the output-side monitor). Use the suffix macro pattern:

~~~systemverilog
\`uvm_analysis_imp_decl(_exp)
\`uvm_analysis_imp_decl(_act)

class mac_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(mac_scoreboard)

  uvm_analysis_imp_exp #(mac_item, mac_scoreboard) exp_imp;
  uvm_analysis_imp_act #(mac_item, mac_scoreboard) act_imp;

  mac_item exp_q[bit [7:0]][$];   // per-flow expected queue
  int unsigned n_checked, n_errors;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    exp_imp = new("exp_imp", this);
    act_imp = new("act_imp", this);
  endfunction

  function void write_exp(mac_item t);
    mac_item c;
    $cast(c, t.clone());
    exp_q[c.flow_id].push_back(c);
  endfunction

  function void write_act(mac_item t);
    mac_item exp;
    if (!exp_q.exists(t.flow_id) || exp_q[t.flow_id].size() == 0) begin
      n_errors++;
      \`uvm_error("SB_UNEXP", $sformatf("Unexpected output for flow %0d", t.flow_id))
      return;
    end
    exp = exp_q[t.flow_id].pop_front();
    n_checked++;
    if (t.payload !== exp.payload) begin
      n_errors++;
      \`uvm_error("SB_DATA", $sformatf("Flow %0d mismatch: exp %08h got %08h",
                                      t.flow_id, exp.payload, t.payload))
    end
  endfunction

  function void check_phase(uvm_phase phase);
    super.check_phase(phase);
    foreach (exp_q[id])
      if (exp_q[id].size() != 0) begin
        n_errors += exp_q[id].size();
        \`uvm_error("SB_LEFT", $sformatf("Flow %0d still expects %0d items",
                                        id, exp_q[id].size()))
      end
  endfunction
endclass
~~~

\`uvm_analysis_imp_decl(_exp)\` defines a class \`uvm_analysis_imp_exp#(T, IMP)\` whose \`write\` calls \`IMP.write_exp(T)\`. The macro must appear at file scope (outside the class), once per suffix per compilation unit. The scoreboard declares members of the generated classes and implements the matching \`write_exp\` and \`write_act\` methods, both of which are functions and must not consume time.

In the environment's \`connect_phase\`:

~~~systemverilog
predictor.ap.connect(sb.exp_imp);
output_monitor.ap.connect(sb.act_imp);
~~~

### Using uvm_tlm_analysis_fifo

An alternative to \`write_*\` callbacks is to buffer each input stream in a \`uvm_tlm_analysis_fifo\` and process it from a \`run_phase\` task loop:

~~~systemverilog
class fifo_sb extends uvm_scoreboard;
  \`uvm_component_utils(fifo_sb)
  uvm_tlm_analysis_fifo #(fifo_item) exp_fifo;
  uvm_tlm_analysis_fifo #(fifo_item) act_fifo;

  function new(string name, uvm_component parent); super.new(name, parent); endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    exp_fifo = new("exp_fifo", this);
    act_fifo = new("act_fifo", this);
  endfunction

  task run_phase(uvm_phase phase);
    fifo_item exp, act;
    forever begin
      act_fifo.get(act);     // blocks for next actual item
      exp_fifo.get(exp);     // blocks for next expected item
      if (act.data !== exp.data)
        \`uvm_error("SB", $sformatf("exp %08h got %08h", exp.data, act.data))
    end
  endtask
endclass
~~~

\`uvm_tlm_analysis_fifo\` is a \`uvm_tlm_fifo\` with an \`analysis_export\` whose \`write\` calls \`try_put\`. Its default size is unbounded (\`size = 0\` means unbounded in \`uvm_tlm_fifo::new(name, parent, size=1)\`; \`uvm_tlm_analysis_fifo\` is typically used unbounded). Connect \`monitor.ap.connect(sb.act_fifo.analysis_export)\`.

The FIFO approach is useful when checking needs ordering across streams (for example pair the Nth expected with the Nth actual) or when the comparison itself wants to wait for time (for example expect a timeout if no actual arrives within N cycles, using \`act_fifo.try_get(act)\` in a timed loop). A blocking \`exp_fifo.get(exp)\` after \`act_fifo.get(act)\` has a subtle failure mode: if the expected item never arrives, the loop blocks forever rather than reporting a mismatch; prefer \`try_get\` or check queue state in \`check_phase\`.

> **Quick check:** Why can't \`write_act\` call a blocking \`uvm_tlm_fifo::get()\` to fetch the expected transaction? **Answer:** \`write_act\` is a function invoked in zero time by the analysis port. Blocking calls are only legal inside tasks. Use a non-blocking \`try_get\` or (with the \`write_exp\`/\`write_act\` pattern) a plain queue, and let the function return immediately; if the expected item has not arrived yet, either report an error (for strict ordering where expected is always predicted before the DUT output) or buffer the actual item until its expectation arrives.

## Reference models and comparison timing

The reference model computes what the DUT *should* output. Two common kinds:

- **Input-side prediction.** A predictor receives the same stimulus that goes to the DUT (or the input-side monitor's transactions) and feeds a model: a memory array, a register file, a FIFO queue, a protocol state machine. Its predicted output transactions are sent to the scoreboard's expected stream. This works when the DUT's output latency is known or irrelevant to comparison.
- **Output-side model with shadow state.** The scoreboard keeps a model updated by the expected stream and checks each actual item against the model state at the moment the actual item arrives. For example, a memory model is updated by write transactions and read expectations are derived from the memory contents; a FIFO model pushes writes and expects reads to pop the matching data in order.

Timing matters: the model must be updated **before** the DUT's output for that transaction is compared, or the comparison uses stale state. If the expected stream and actual stream arrive in the same simulation time step, order of \`write_exp\` and \`write_act\` calls is nondeterministic (they depend on process scheduling). For same-cycle outputs, buffer the actual item in a queue when the expected queue is empty (or vice versa) and resolve the pairing at the end of the time step or when the counterpart arrives. The \`uvm_tlm_analysis_fifo\` pattern naturally decouples the two streams when ordering is fixed (Nth expected pairs with Nth actual).

### Comparing fields explicitly

Prefer explicit field comparisons with informative error messages:

~~~systemverilog
function bit compare_item(bus_item exp, bus_item act);
  bit ok = 1'b1;
  if (act.addr !== exp.addr) begin
    ok = 0;
    \`uvm_error("SB_CMP", $sformatf("addr mismatch exp=%08h act=%08h", exp.addr, act.addr))
  end
  if (act.data !== exp.data) begin
    ok = 0;
    \`uvm_error("SB_CMP", $sformatf("data mismatch at %08h exp=%08h act=%08h",
                                    exp.addr, exp.data, act.data))
  end
  if (act.resp !== exp.resp) begin
    ok = 0;
    \`uvm_error("SB_CMP", $sformatf("resp mismatch at %08h exp=%0b act=%0b",
                                    exp.addr, exp.resp, act.resp))
  end
  return ok;
endfunction
~~~

UVM's \`uvm_object::compare(rhs, comparer)\` uses \`do_compare\` or field-automation comparisons and logs through a \`uvm_comparer\`. It can be convenient when items are registered with field macros, but its generic messages are less informative than a hand-written comparison telling you exactly which byte or response differed. A common compromise is to use \`do_compare\` for deep nested objects (for example packet payload queues) and custom top-level checks for the main fields.

Only compare fields that represent functional behaviour. Usually the scoreboard should ignore timestamps, transaction IDs that are allowed to vary, sequence numbers, and response latency unless timing itself is being verified. Strip or mask these before comparing (or exclude them from the explicit comparison).

## Out-of-order and multi-channel checking

Many protocols allow outputs to return out of order when IDs differ. The scoreboard must then key its expectations by ID (or tag/address) rather than by strict order:

~~~systemverilog
peripheral_item exp_by_id[bit [3:0]][$];

function void write_exp(peripheral_item t);
  peripheral_item c;
  $cast(c, t.clone());
  exp_by_id[c.id].push_back(c);
endfunction

function void write_act(peripheral_item t);
  if (!exp_by_id.exists(t.id) || exp_by_id[t.id].size() == 0) begin
    \`uvm_error("SB_UNEXP", $sformatf("Unexpected response for ID %0d", t.id))
    return;
  end
  // Same-ID ordering must be preserved: compare against the oldest for this ID
  compare_item(exp_by_id[t.id].pop_front(), t);
endfunction
~~~

Within one ID, expected items are still FIFO; across IDs any interleaving is allowed. At the end of test, \`check_phase\` must iterate over all keys in the associative array and report any non-empty queues. This is the scoreboard analogue of a per-ID outstanding tracker.

For multiple independent channels, either instantiate one scoreboard per channel or let one scoreboard keep per-channel queues keyed by channel/port ID. One scoreboard per channel usually gives clearer messages and simpler state.

## Reset, end-of-test and error accounting

- **Reset.** When the DUT resets, in-flight transactions may be aborted and model state may reset to default register values. The scoreboard should clear expected queues, reset the reference model to its reset state, and avoid flagging the discarded items as errors. Use a reset event or a reset transaction from the monitor; guard against stale outputs that arrive after reset.
- **End-of-test checks in \`check_phase\`.** Verify every expected queue (including per-ID entries) is empty, the number of compared items is non-zero (a test that compares nothing usually has a broken connection), and any error counter is zero or within threshold. A test with 0 checked items should be treated as suspicious.
- **Error accounting.** Keep \`n_compared\` and \`n_errors\` counters and print them in \`report_phase\`. Do not flood logs with thousands of identical mismatch messages; cap individual mismatch messages (for example report the first 20, then print a summary count) while keeping the error count accurate.
- **Draining.** If the DUT can have transactions in flight when stimulus ends, the test must wait (raise/drop objection around a drain delay) before \`check_phase\`. Otherwise the scoreboard sees a valid but incomplete stream and flags expected items as missing even though the DUT was correct.

## Common beginner mistakes

1. **Blocking inside a \`write\` callback.** \`write\`, \`write_exp\` and \`write_act\` are functions called synchronously by the analysis port; calling \`get\`/\`put\` on a blocking FIFO or waiting on an event is illegal or hangs. Use queues or non-blocking FIFO calls inside \`write\`, and put time-consuming processing in a \`run_phase\` loop.
2. **Storing the monitor's handle without cloning.** If the scoreboard queues expected or actual items for later comparison and the monitor reuses the item object, queued items change under the scoreboard's feet. Clone items (\`t.clone()\`) before storing them.
3. **No end-of-test check.** The scoreboard compares 10 of 100 expected items and passes because the remaining 90 never arrived. \`check_phase\` must report non-empty expected queues for every stream and ID.
4. **Forgetting to return after an unexpected item.** After logging "unexpected item" the function continues to \`pop_front()\` from an empty queue, causing a simulator runtime error or a second bogus comparison. Always \`return\` after handling an unexpected item.
5. **Comparing X optimistically with \`==\` instead of \`!==\`.** A 2-state comparison can treat a DUT output of X as matching something or yield X which is false in an \`if\`, hiding bugs. Use \`!==\` and \`===\` for 4-state checks so X on a DUT output is flagged.
6. **Updating the reference model after comparing.** If the model is updated only in the actual stream path after the comparison, reads of state written earlier in the same cycle can compare against stale data. Predict before compare, or buffer and resolve ordering deterministically.
7. **Comparing transactions before the DUT updates its output.** A monitor that samples an output on the same edge the DUT changes it (race) yields wrong actual values; fix the monitor's clocking block sampling, not the scoreboard.
8. **Ignoring response codes or strobes.** Checking only data and address misses error-response bugs and partial-write bugs. Compare \`resp\`, byte strobes and valid flags according to the protocol's semantics.
9. **Using a single \`write\` for two streams.** Declaring two \`uvm_analysis_imp#(T, this)\` ports both named for a default \`write\` does not compile or needs distinct suffixes; use \`uvm_analysis_imp_decl(_exp)\`/\`_act\` or \`uvm_tlm_analysis_fifo\`.
10. **Letting the scoreboard drive or force DUT signals to "fix" mismatches.** A scoreboard observes and compares only. Driving from a scoreboard masks real bugs and breaks the testbench architecture.

## Practice exercises

### Exercise 1: In-order FIFO scoreboard with a reference model

Build a DUT (or behavioural model) for a synchronous FIFO with \`wr_en\`, \`rd_en\`, \`din\`, \`dout\`, \`full\`, \`empty\` and \`count\` flags. Add a monitor that publishes push events and pop events as transactions. Write a scoreboard with a queue-based reference model that: on each push, stores the data and checks the DUT's push acceptance behaviour; on each pop, compares \`dout\` with the queue head; and in \`check_phase\` verifies the model queue is empty when the test ends after draining the FIFO. Test full/empty boundaries (push when full, pop when empty) and check the outcomes.

Hint: the scoreboard model is a \`bit [31:0] model_q[$]\`. Use expected/actual streams or sample the DUT outputs in the monitor. For push-when-full, the DUT should keep the old contents and not overflow.

**Worked solution outline:** Interface with clocking block; FIFO DUT with parameters DW and DEPTH. Monitor emits \`fifo_item\` with \`is_push\`, \`data\` and observed \`dout\`, \`full\`, \`empty\`, \`count\`. Scoreboard's \`write\` updates the model queue: if push accepted (not full), push data; if pop, pop front and compare with \`dout\` from the monitor. For rejected pushes/pops (full/empty), verify the model is unchanged and the DUT flags are consistent. \`check_phase\` checks model queue empty and counters non-zero.

### Exercise 2: Multi-stream scoreboard with write_exp/write_act and out-of-order IDs

Write a scoreboard for a tag-ordered request/response system (4-bit tags) where responses may return out of tag order but in order per tag. Use \`uvm_analysis_imp_decl(_exp)\` and \`_act\`, per-tag expected queues, and a random responder model that delays responses by random amounts. Verify: correct pairing, error on unexpected response tag, error when expected items remain at end of test, and no errors on legal traffic with reordering.

Hint: use \`bit [3:0] tag;\` as the associative array index. Clone request items on expectation. Responder sends responses from a queue, shuffling across tags but keeping the same-tag order.

**Worked solution outline:** Build a simple testbench where predictor produces request items and sends clones to \`sb.exp_imp\`; the responder receives requests and emits responses (same tag, echoed or transformed payload) to \`sb.act_imp\` in an order that differs across tags. Scoreboard \`write_exp\` pushes into \`exp_by_tag[tag]\`; \`write_act\` pops the oldest for \`tag\`, compares payload and response status. \`check_phase\` iterates all tags and reports leftovers. Add a directed test injecting a response with a never-requested tag and confirm the unexpected-response error; add a test where one request is never answered and confirm the leftover check fails.

### Exercise 3: Analysis FIFO-based scoreboard with timeout and draining

Refactor Exercise 2 to use \`uvm_tlm_analysis_fifo\` for expected and actual streams and process pairs in \`run_phase\`. Add a timeout: if an actual item does not arrive within 200 clock cycles of its expected counterpart going to the head of the pair, report a \`uvm_error\`. Verify the timeout catches a dropped response, and that a drain delay in the test's objection sequence prevents false "leftover" errors on a slow but correct responder.

Hint: in \`run_phase\`, block on \`exp_fifo.get(exp)\` and then poll \`act_fifo.try_get(act)\` with a \`fork...join_any\` between waiting and a 200-clock timeout loop; or maintain counters and check queues in a periodic loop. Ensure \`check_phase\` still checks both FIFOs' \`used()\` counts.

**Worked solution outline:** Declare \`uvm_tlm_analysis_fifo#(peripheral_item) exp_fifo, act_fifo\`; create and connect in env. In \`run_phase\`, loop: \`exp_fifo.get(exp)\`; fork a thread waiting \`act_fifo.get(act)\` and a timeout thread counting 200 clocking events; on act, compare and disable timeout; on timeout, \`uvm_error\` and continue. Track tested pairs; \`check_phase\` verifies \`exp_fifo.used() == 0 && act_fifo.used() == 0\` and reports counts. Add drain wait before dropping the test objection and confirm it prevents leftovers in the slow-responder scenario.

## Summary

- A scoreboard compares observed transactions from monitors against expected results computed by a reference model, and reports mismatches with precise diagnostics.
- \`uvm_scoreboard\` is a \`uvm_component\`; real machinery comes from analysis implementations: \`uvm_analysis_imp#(T, IMP)\` for one stream, \`uvm_analysis_imp_decl(_suffix)\` macros for multiple streams, or \`uvm_tlm_analysis_fifo\` buffers processed in a task loop.
- Analysis callback methods (\`write\`, \`write_exp\`, \`write_act\`) are zero-time functions; never block inside them. Process time-consuming comparisons in \`run_phase\`.
- Clone transactions before storing them if the monitor may reuse the object handle.
- In-order checking uses expected queues with \`pop_front\`; out-of-order protocols key expectations by ID/tag with same-ID FIFO ordering preserved.
- Compare fields with \`!==\` (4-state) and include response codes and strobes; ignore timing fields unless timing is being verified.
- \`check_phase\` must verify that all expected queues (including per-ID entries) are empty and that comparisons actually happened; \`report_phase\` prints counts and error totals.
- Reset must clear model state and in-flight expectations without false errors; test draining before end-of-test avoids spurious leftover reports.

## Interview questions & answers

**Q1. What is the difference between a scoreboard and a reference model?**

**A:** The reference model predicts expected DUT outputs from the specification (for example a memory model, FIFO queue or protocol state machine). The scoreboard is the checking component that receives observed transactions from monitors, obtains expected transactions (from the model or predictors), compares them and reports mismatches. A scoreboard may contain a reference model, or the model may be a separate component feeding the scoreboard's expected stream.

**Q2. How do you give a scoreboard more than one analysis input stream?**

**A:** Declare a suffix with \`uvm_analysis_imp_decl(_exp)\` (at file scope) and declare an \`uvm_analysis_imp_exp#(T, my_scoreboard)\` member; the macro creates a class whose \`write\` calls \`write_exp(T)\`, which the scoreboard implements. Repeat with different suffixes (\`_act\`, \`_cfg\`, etc.) for each stream, or use \`uvm_tlm_analysis_fifo\` buffers instead.

**Q3. Why must analysis callback methods not block, and how do you handle checking that needs time?**

**A:** The analysis port's \`write\` is a function that calls subscriber callbacks synchronously in zero time; it cannot contain delays or blocking waits. For checking that needs time (timeouts, pairing with later items), buffer transactions in queues or \`uvm_tlm_analysis_fifo\` inside the callback and process them in a \`run_phase\` task loop using \`get\`/\`try_get\`.

**Q4. How do you check transactions that may complete out of order?**

**A:** Key expectations by transaction ID/tag: keep a per-ID queue of expected items (same-ID ordering must be preserved), and when an actual item arrives, pop the oldest expectation for that ID and compare. At end of test, iterate all IDs and flag any remaining expected items. Different IDs may interleave in any order.

**Q5. What checks belong in check_phase of a scoreboard?**

**A:** All expected queues are empty (including per-ID queues), no unexpected items remain unpaired, the number of comparisons is non-zero (catching unconnected streams), error counts are within threshold, and any outstanding-transaction tracker is zero. It runs after the run phase drains, as a function, so checks must be instantaneous.

**Q6. Why use !== instead of == when comparing data fields?**

**A:** \`!==\` is the case inequality operator that treats X and Z as distinct values, so a DUT output containing X never silently compares equal to an expected 0/1 value and an \`if (a != b)\` condition yields a definite result rather than X. Using \`==\` with X can produce X that evaluates false in an if, hiding the mismatch.

**Q7. What is a common reason a scoreboard reports stale or random data mismatches?**

**A:** The scoreboard or monitor stored a transaction handle without cloning while the producer reused/modified the object, or the monitor sampled the output on the same clock edge the DUT updated it (race). Cloning items before queueing and sampling via a clocking block with proper skew usually fixes it.

**Q8. How should a scoreboard handle reset?**

**A:** Clear expected queues and reset the reference model to its reset state, discarding in-flight expectations that the DUT legitimately aborts during reset. Avoid reporting them as errors. Use a reset notification (from a monitor or a reset event) and ensure outputs arriving right after reset are compared against reset state, not pre-reset state.

**Q9. How do you compare nested objects like packets with payload queues?**

**A:** Either write an explicit comparison loop over the payload queue (reporting the first differing byte/beat with its index), or implement \`do_compare\`/field automation so \`uvm_object::compare\` recurses into the queue. Explicit field/queue comparison usually gives better diagnostics for debugging.

**Q10. What is the uvm_tlm_analysis_fifo and why would you use it in a scoreboard?**

**A:** It is a \`uvm_tlm_fifo\` with an \`analysis_export\` whose \`write\` calls \`try_put\`, buffering incoming analysis transactions. In a scoreboard it decouples zero-time monitor broadcasts from time-consuming checking in a \`run_phase\` task loop: the loop can block on \`get\`, use \`try_get\` with timeouts, and inspect \`used()\`/empty state in \`check_phase\`.

**Q11. What is the difference between expected-side prediction and shadow-state checking?**

**A:** In expected-side prediction, a predictor runs the stimulus through a model and sends predicted output transactions to the scoreboard's expected stream before the DUT output arrives. In shadow-state checking, the scoreboard maintains a model updated by inputs and checks each actual output against the model's current state. Both need deterministic ordering: update before compare, or buffer until counterpart arrives.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference* - \`uvm_scoreboard\`, \`uvm_analysis_imp\`, \`uvm_analysis_imp_decl\`, \`uvm_tlm_analysis_fifo\`, \`uvm_comparer\` and \`uvm_object::compare\`.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - scoreboards, analysis implementations, reference models and end-of-test checking.
- IEEE 1800-2017 SystemVerilog LRM - associative arrays, queues and 4-state comparison operators.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - scoreboards, reference models and transaction-level checking.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['uvm-monitor', 'tlm-analysis-communication', 'uvm-reporting-callbacks'],
      outcomes: [
        'Design a scoreboard architecture with reference model, expected/actual streams and end-of-test checks',
        'Implement single-stream and multi-stream analysis inputs using uvm_analysis_imp and the suffix macro pattern',
        'Use uvm_tlm_analysis_fifo and run_phase task loops for checking that requires buffering or timeouts',
        'Build in-order, ID-keyed out-of-order and multi-channel comparison logic with precise diagnostics',
        'Handle reset, draining, cloning, error accounting and common scoreboard anti-patterns'
      ],
      glossary: [
        { term: 'Scoreboard', definition: 'A UVM component that receives observed transactions from monitors, compares them with expected results from a reference model, and reports mismatches.' },
        { term: 'Reference model', definition: 'A specification-derived behavioural model (memory, FIFO, register map, protocol model) used to predict expected DUT outputs.' },
        { term: 'uvm_analysis_imp', definition: 'A single-stream analysis implementation class uvm_analysis_imp#(T, IMP) whose write method forwards transactions to IMP.write(T).' },
        { term: 'uvm_analysis_imp_decl', definition: 'A macro generating a suffixed analysis implementation class (for example uvm_analysis_imp_exp) whose write calls a suffixed method such as write_exp on the scoreboard.' },
        { term: 'uvm_tlm_analysis_fifo', definition: 'A FIFO buffering analysis transactions through its analysis_export, used to process transactions in a run_phase task loop with get/try_get.' },
        { term: 'In-order checking', definition: 'Comparing the oldest expected transaction with each arriving actual transaction using a FIFO expected queue.' },
        { term: 'Out-of-order checking', definition: 'Keying expectations by transaction ID or tag so different IDs may complete in any order while same-ID order is preserved.' },
        { term: 'check_phase invariant', definition: 'End-of-test check that expected queues are empty, comparisons occurred and no outstanding transactions remain.' }
      ],
      quiz: [
        {
          id: 'uvm-scoreboard-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which UVM mechanism lets a scoreboard receive two different analysis streams named "expected" and "actual"?',
          options: [
            'Two uvm_analysis_imp#(T, sb) instances with the same write method',
            'uvm_analysis_imp_decl(_exp) and uvm_analysis_imp_decl(_act) macros plus write_exp and write_act methods',
            'A single uvm_subscriber with two analysis_exports',
            'Calling uvm_config_db::set from the monitor'
          ],
          answer: 1,
          explanation: 'The suffix macros generate distinct implementation classes whose write methods dispatch to write_<suffix> methods on the scoreboard. Two plain uvm_analysis_imp instances would both call the same write(T) method and cannot distinguish the streams.'
        },
        {
          id: 'uvm-scoreboard-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A scoreboard\'s write_act method calls exp_fifo.get(exp) on a blocking uvm_tlm_fifo when the expected queue is empty. What is the problem?',
          options: [
            'No problem; blocking in write is allowed',
            'write_act is a zero-time function called by the analysis port; blocking is illegal and the FIFO should be accessed non-blockingly or the comparison moved to a run_phase task',
            'The FIFO must be declared in the monitor',
            'get() can only be called from check_phase'
          ],
          answer: 1,
          explanation: 'Analysis callbacks are functions invoked synchronously by the port; they cannot block. Use try_get or queues in the callback, or buffer streams in uvm_tlm_analysis_fifo and do blocking get in a run_phase task loop.'
        },
        {
          id: 'uvm-scoreboard-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'What is the purpose of cloning transactions before pushing them into a scoreboard\'s expected queue?',
          options: [
            'It speeds up simulation',
            'It avoids errors from the producer reusing or modifying the same object handle later',
            'It converts 4-state values to 2-state values',
            'It automatically registers the transaction with the factory'
          ],
          answer: 1,
          explanation: 'The monitor or predictor owns the original handle and may overwrite it for subsequent transactions. Cloning preserves the queued snapshot so comparisons use the values as they were when published.'
        },
        {
          id: 'uvm-scoreboard-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A scoreboard check_phase should flag any expected transactions still queued because the DUT never produced matching outputs.',
          answer: 'True',
          explanation: 'Leftover expected items mean transactions were predicted but never observed, which must fail the test (after allowing proper drain time).'
        },
        {
          id: 'uvm-scoreboard-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain how a scoreboard compares an in-order stream out of a FIFO model versus an out-of-order tagged response stream, and what check_phase must verify in each case.',
          answer: 'For the in-order FIFO stream, expected items (push events or predicted pop data) are kept in a FIFO queue; each actual pop compares its data with pop_front(). Mismatch is reported with the index/cycle; unexpected actual with empty queue is an error. At check_phase, the expected queue must be empty (after test draining) and the comparison count must be non-zero. For the tagged out-of-order stream, expectations are stored in per-tag queues (associative array of queues); each actual response pops the oldest expectation for its tag and compares payload/response, so different tags may interleave arbitrarily while same-tag order is preserved. check_phase iterates all tags and reports any non-empty queues, and any unexpected-tag response is reported immediately with an error.',
          explanation: 'In-order uses a single FIFO queue; out-of-order keys expectations by tag/ID while preserving per-key FIFO order; both require empty-queue and count checks in check_phase.'
        }
      ],
      labs: [
        {
          id: 'uvm-scoreboard-lab1',
          title: 'FIFO scoreboard with reference model, boundary tests and end-of-test checks',
          prompt: 'Build a synchronous FIFO (with wr_en/rd_en/din/dout/full/empty/count), a monitor publishing push/pop events, and a scoreboard with a queue-based reference model. Test: normal push/pop sequences, push when full (no change/no overflow), pop when empty, simultaneous push and pop, and finally drain the FIFO. Verify data integrity on every pop, status flag consistency and that check_phase confirms the model queue is empty with a non-zero comparison count.',
          expectedOutcome: 'All scoreboard comparisons pass, full/empty boundary behaviour matches the model, the final drain empties the queue, and check_phase reports zero leftover expectations and a non-zero checked count.',
          solutionOutline: 'Interface with clocking block; FIFO DUT with tracking of write/read pointers. Monitor reconstructs events and observed outputs. Scoreboard keeps bit [31:0] model_q[$]; on accepted push add data, on accepted pop compare dout with model_q.pop_front(), on rejected operations verify queue unchanged and flags correct. check_phase asserts model_q.size()==0 and n_checked>0.',
          rubric: [
            { criterion: 'FIFO DUT and interface compile and implement correct push/pop behaviour', weight: 20 },
            { criterion: 'Scoreboard reference model tracks contents accurately across boundary conditions', weight: 25 },
            { criterion: 'Full/empty policy checks verify rejected operations do not corrupt contents', weight: 20 },
            { criterion: 'check_phase verifies empty queue and non-zero checks after draining', weight: 20 },
            { criterion: 'Test is self-checking and reports a clear summary with zero errors', weight: 15 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        },
        {
          id: 'uvm-scoreboard-lab2',
          title: 'Multi-stream tagged scoreboard with out-of-order responses, unexpected tags and leftovers',
          prompt: 'Using uvm_analysis_imp_decl suffixes _exp and _act, build a scoreboard with per-tag expected queues for 4-bit tags. Create a predictor sending expected requests and a responder returning tagged responses out of order across tags but in order within each tag. Verify correct pairing on legal traffic, error on an unexpected tag, and leftover detection in check_phase when one request is never answered. Then refactor to use uvm_tlm_analysis_fifo and a run_phase loop with a 200-cycle response timeout and show the timeout catches a dropped response.',
          expectedOutcome: 'Legal reordered traffic passes with all items paired; injected unexpected-tag response raises a clear UVM_ERROR; unanswered request is flagged in check_phase; FIFO-based refactor detects a dropped response via timeout and reports counts with zero false positives after adding drain time.',
          solutionOutline: 'Declare the two imp_decl macros at file scope; scoreboard members exp_imp/act_imp and exp_by_tag[bit [3:0]][$]. write_exp clones and pushes; write_act checks tag existence, pops front, compares, returns after unexpected error. check_phase loops tags for leftovers and counts checks. Responder tests shuffle emission order across tags while preserving per-tag sequence. For FIFO refactor declare uvm_tlm_analysis_fifo instances, connect monitor/predictor to analysis_export, process in run_phase with fork/join_any timeout loop, and check used() in check_phase.',
          rubric: [
            { criterion: 'Multi-stream suffix macro pattern implemented and connected correctly', weight: 20 },
            { criterion: 'Per-tag queue logic pairs out-of-order responses while preserving same-tag order', weight: 25 },
            { criterion: 'Unexpected tag and leftover expectations are detected with precise messages', weight: 20 },
            { criterion: 'FIFO-based refactor handles timeout for dropped responses without blocking callbacks', weight: 20 },
            { criterion: 'Counts, summary and drain handling produce zero false errors on legal traffic', weight: 15 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        }
      ],
      examples: [
        {
          id: 'uvm-scoreboard-ex1',
          title: 'Single-stream scoreboard, suffix macro multi-stream scoreboard and uvm_tlm_analysis_fifo scoreboard patterns',
          language: 'uvm',
          notes: 'Requires UVM 1.2 and user-defined transaction classes (fifo_item, mac_item, peripheral_item) registered with the factory and implementing convert2string. The imp_decl macros are placed at file scope.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Scoreboards compare all observed transactions with expected ones, report precise errors for mismatches, unexpected items and leftovers, and print final compared/error counts in report_phase.'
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
      tags: ['uvm', 'scoreboard', 'reference-model', 'analysis-imp', 'analysis-fifo', 'checking', 'out-of-order', 'check-phase']
    }
  },
];
