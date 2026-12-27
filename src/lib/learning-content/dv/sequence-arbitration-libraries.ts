import type { LearningTopic } from '../types';

export const dvSequenceArbitrationLibrariesTopics: LearningTopic[] = [
  {
    slug: 'sequence-arbitration-libraries',
    name: 'Sequence Arbitration & Libraries',
    difficulty: 'intermediate',
    estimatedMinutes: 60,
    summary: 'Control who drives the bus and when: UVM sequencer arbitration modes and priorities, lock() and grab() for critical sections, uvm_sequence_library for reusable stimulus sets, and virtual sequences that coordinate several sequencers.',
    keyConcepts: [
      'The request/grant handshake and where arbitration happens',
      'Sequencer arbitration modes: FIFO, RANDOM, WEIGHTED, STRICT_FIFO, STRICT_RANDOM, USER',
      'Priority with set_priority() and custom user_priority_arbitration()',
      'lock()/unlock() versus grab()/ungrab() and how to avoid deadlocks',
      'uvm_sequence_library: registration, selection modes and counts',
      'Virtual sequencers and virtual sequences across multiple agents',
      'Response routing in an arbitrated environment'
    ],
    body: `## Overview

A UVM testbench often has more than one sequence that wants to drive the same interface. A register sequence wants to send a configuration write, a random traffic sequence is mid-burst, and a reset sequence suddenly needs the bus for a few cycles. Who goes first? The answer comes from three related but different mechanisms:

- **Sequencer arbitration** decides, every time a driver becomes free, which of the sequences *already waiting* gets the next item.
- **lock() and grab()** let one sequence reserve the driver so it can finish a multi-item critical section without interruption.
- **Sequence libraries** package a reusable set of sequences and choose the next sequence to run according to a selection policy.

Add a **virtual sequencer** to coordinate several physical sequencers, and you can control the order of traffic across an entire subsystem. This lesson explains each mechanism precisely, because mixing them up is one of the most common sources of hangs and non-deterministic tests in UVM environments.

## What you'll learn

- Describe the sequence item handshake and identify the exact point where arbitration happens.
- Choose and configure the right sequencer arbitration mode for a testbench requirement.
- Use priorities correctly — and explain why priorities do nothing in some modes.
- Reserve the sequencer for a critical section with \`lock()\` and \`grab()\`, and release it safely.
- Build a \`uvm_sequence_library\` from existing sequences and run it in the selection mode you want.
- Coordinate multiple sequencers from a virtual sequence without creating a second driver.
- Recognise and fix the classic arbitration bugs: deadlocks, starvation and starved high-priority sequences.

## Getting the most out of this lesson

Read the concepts in the order of the three questions a real testbench asks: **which sequence runs next?** (arbitration), **which sequence must not be interrupted?** (lock/grab), and **where do the sequences come from?** (libraries and virtual sequences). For each code example, ask which sequencer is granting access, which sequence is requesting it, and when that request is released. That single question explains almost every hang you will debug in a UVM environment.

## How a sequence gets the driver

Before arbitration makes sense, recall the handshake a sequence performs when it sends an item:

1. The sequence (or the \`uvm_do\` macro for it) creates and usually randomizes the item.
2. \`start_item(item)\` calls the sequencer to request access. The sequence blocks here until the sequencer grants it.
3. After the grant, the sequence may randomize the item (late randomization) and then calls \`finish_item(item)\`.
4. \`finish_item\` sends the item to the driver through the sequencer and blocks until the driver calls \`item_done()\`.

The timeout-based, serial nature of this flow matters: a sequencer is a single-lane bridge. **Arbitration happens during step 2**, when two or more sequences are blocked in \`start_item()\` waiting for the current item to finish. The driver never chooses between sequences; it just asks the sequencer for the next item with \`get_next_item()\`, and the sequencer hands over whichever request arbitration selected.

> **Quick check:** Sequence A is in the middle of a four-beat burst (the driver has called \`get_next_item\` for beat 2). Sequence B calls \`start_item()\` and sets its priority to 100. Does B cut in before beat 3? **Answer:** No. Arbitration only runs when the driver finishes the current item and asks for the next one; A's remaining beats are simply later items and are arbitrated one at a time (which is exactly why multi-item critical sections need \`lock()\` or \`grab()\`).

## Sequencer arbitration modes

\`uvm_sequencer_base\` defines the mode enum \`uvm_sequencer_arb_mode\`. The mode is a property of the sequencer and is changed with \`set_arbitration()\`.

| Mode | How the next sequence is chosen | Are priorities used? |
|---|---|---|
| \`UVM_SEQ_ARB_FIFO\` (default) | Oldest waiting request wins | No |
| \`UVM_SEQ_ARB_RANDOM\` | Uniformly random among waiting requests | No |
| \`UVM_SEQ_ARB_WEIGHTED\` | Random, with higher-priority requests weighted more likely | Yes (as weights) |
| \`UVM_SEQ_ARB_STRICT_FIFO\` | Highest priority wins; ties broken FIFO | Yes |
| \`UVM_SEQ_ARB_STRICT_RANDOM\` | Uniformly random among the highest-priority requests | Yes |
| \`UVM_SEQ_ARB_USER\` | Calls \`user_priority_arbitration()\` which you override | Whatever you code |

~~~verilog
class my_sequencer extends uvm_sequencer #(my_item);
  \`uvm_component_utils(my_sequencer)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    set_arbitration(UVM_SEQ_ARB_STRICT_FIFO);
  endfunction
endclass
~~~

### Setting priorities

Every sequence has a priority set with \`set_priority()\`. The UVM default priority is 100 (the highest value; lower numbers are lower priority, and -1 is the lowest). Priorities matter only in \`WEIGHTED\`, \`STRICT_FIFO\` and \`STRICT_RANDOM\` modes.

~~~verilog
class urgent_cfg_seq extends uvm_sequence #(my_item);
  \`uvm_object_utils(urgent_cfg_seq)

  function new(string name = "urgent_cfg_seq");
    super.new(name);
    set_priority(100);
  endfunction

  task body();
    repeat (4) begin
      my_item tr = my_item::type_id::create("tr");
      start_item(tr);
      if (!tr.randomize() with { addr inside {[32'h0:32'h3c]}; })
        \`uvm_error("RAND", "cfg item randomization failed")
      finish_item(tr);
    end
  endtask
endclass
~~~

A normal traffic sequence can lower its priority (for example \`set_priority(10)\`) in \`pre_body()\` or its constructor. Under \`STRICT_FIFO\`, the urgent configuration sequence will always be served first whenever both are waiting; under \`WEIGHTED\`, it is about ten times more likely to be picked on each Arbitration opportunity, but is not guaranteed to go first.

### Writing a custom arbitration policy

For unusual policies — say, alternating between two channels, or preferring the sequence that has waited longest among equal priorities — select \`UVM_SEQ_ARB_USER\` and override \`user_priority_arbitration()\`. It receives the indices of all waiting sequences and returns the index of the one to grant.

~~~verilog
class lru_sequencer extends uvm_sequencer #(my_item);
  \`uvm_component_utils(lru_sequencer)

  function new(string name, uvm_component parent);
    super.new(name, parent);
    set_arbitration(UVM_SEQ_ARB_USER);
  endfunction

  virtual function integer user_priority_arbitration(integer avail_sequences[$]);
    // Example policy: pick the last entry in the queue.
    // Replace this with your own rule (round-robin, age-based, etc.).
    if (avail_sequences.size() == 0) return 0;
    return avail_sequences.size() - 1;
  endfunction
endclass
~~~

Note what this example does *not* do: it does not inspect item contents, because the items have not been sent yet. Arbitration selects a requester, not a transaction.

## Reserving the bus: lock() and grab()

Arbitration is per item. A multi-beat transaction, a read-modify-write register sequence, or a reset sequence needs several items in a row with no interleaving. UVM sequences reserve the sequencer with \`lock()\` (wait your turn, then hold the bus) or \`grab()\` (jump the queue, then hold the bus).

| Call | Behaviour when other requests are waiting | When granted |
|---|---|---|
| \`lock(sequencer)\` | Joins the queue like a normal request | When it reaches the front under the arbitration policy |
| \`grab(sequencer)\` | Jumps ahead of queued requests | As soon as the current item completes (highest effective priority) |
| \`unlock(sequencer)\` / \`ungrab(sequencer)\` | Releases the reservation | Immediately after the last item of the critical section |

Both are tasks that block until the reservation is granted, so they are called from the sequence body (or any task). Inside a sequence that was started on one sequencer, the argument identifies which sequencer to reserve.

~~~verilog
class atomic_config_seq extends uvm_sequence #(my_item);
  \`uvm_object_utils(atomic_config_seq)

  function new(string name = "atomic_config_seq");
    super.new(name);
  endfunction

  task body();
    my_item tr;
    grab(m_sequencer);                 // take the bus at the next opportunity
    // ---- critical section: all three writes stay back-to-back ----
    tr = my_item::type_id::create("ctrl");
    start_item(tr);
    if (!tr.randomize() with { addr == 32'h10; write == 1; }) \`uvm_error("RAND", "fail")
    finish_item(tr);

    tr = my_item::type_id::create("size");
    start_item(tr);
    if (!tr.randomize() with { addr == 32'h14; write == 1; }) \`uvm_error("RAND", "fail")
    finish_item(tr);

    tr = my_item::type_id::create("go");
    start_item(tr);
    if (!tr.randomize() with { addr == 32'h18; write == 1; }) \`uvm_error("RAND", "fail")
    finish_item(tr);
    // ---- end critical section ----
    ungrab(m_sequencer);
  endtask
endclass
~~~

Two practical rules keep reservations safe:

1. **Always release.** If a reservation is taken and the sequence is killed or returns early without releasing it, every other sequence on that sequencer waits forever. In UVM, \`unlock()\` is the counterpart of \`lock()\`, and \`ungrab()\` is the counterpart of \`grab()\`. Release as soon as the critical items finish, not at the end of the whole test.
2. **Never hold a reservation while waiting on something else.** Holding \`grab()\` across a \`wait(flag)\` or a \`#100ns\` idle delay blocks unrelated traffic and can deadlock a virtual sequence that is waiting for another agent to respond before it can release the bus. Keep the critical section to the items that truly must be contiguous.

> **Quick check:** Sequences A and B both call \`lock()\` at time 0 on a FIFO sequencer, A first. A third sequence C is already executing. What happens after C finishes? **Answer:** A gets the sequencer (FIFO), and B waits until A calls \`unlock()\`. If A had called \`grab()\` instead, it would be served before requests that were already queued ahead of it.

### Lock/grab against arbitration modes

Reservations sit above the arbitration policy: \`grab()\` reserves the sequencer regardless of whether the mode is FIFO or RANDOM, and while a reservation is held, no other sequence receives a grant. A sequence that already holds a lock keeps the sequencer until it releases it. This also explains why priorities cannot break a lock — if you need priority-aware sharing, change the arbitration mode rather than holding the bus hostage.

## Reusable stimulus sets: uvm_sequence_library

A \`uvm_sequence_library #(REQ, RSP)\` is a sequence that contains other sequences. You start the library on a sequencer like any other sequence; the library decides which of its contained sequences to run, starts them one after another on that sequencer, and repeats until the configured count is reached.

~~~verilog
class my_seq_lib extends uvm_sequence_library #(my_item);
  \`uvm_object_utils(my_seq_lib)

  function new(string name = "my_seq_lib");
    super.new(name);
    init_sequence_library();
  endfunction
endclass

class write_seq extends uvm_sequence #(my_item);
  \`uvm_object_utils(write_seq)
  \`uvm_add_to_seq_lib(write_seq, my_seq_lib)   // register sequence in the library
  task body();
    my_item tr = my_item::type_id::create("tr");
    start_item(tr);
    if (!tr.randomize() with { write == 1; }) \`uvm_error("RAND", "fail")
    finish_item(tr);
  endtask
endclass

class read_seq extends uvm_sequence #(my_item);
  \`uvm_object_utils(read_seq)
  \`uvm_add_to_seq_lib(read_seq, my_seq_lib)
  task body();
    my_item tr = my_item::type_id::create("tr");
    start_item(tr);
    if (!tr.randomize() with { write == 0; }) \`uvm_error("RAND", "fail")
    finish_item(tr);
  endtask
endclass
~~~

Key pieces of the pattern:

- The library's constructor calls \`init_sequence_library()\` so the internal setup is performed.
- Each sequence is registered with \`uvm_add_to_seq_lib(sequence_type, library_type)\` in the sequence class, next to its factory registration. If you forget this line, the sequence can never be selected by the library.
- The library is started with \`start(sequencer)\` like any sequence; it then creates and starts its child sequences on the same sequencer.

### Selection modes and counts

\`selection_mode\` controls how the library picks the next child sequence:

| Selection mode | Behaviour |
|---|---|
| \`UVM_SEQ_LIB_RAND\` | Each pick is random with replacement — the same sequence can run several times in a row |
| \`UVM_SEQ_LIB_RANDC\` | Random without replacement — every sequence runs once before any repeats |
| \`UVM_SEQ_LIB_ITEM\` | The library itself behaves as one item in the selection flow |
| \`UVM_SEQ_LIB_USER\` | Calls your overridden \`select_sequence()\` to choose the next sequence |

The number of child sequences executed is controlled by \`min_random_count\` and \`max_random_count\` (the library picks within that range). A common setup looks like this:

~~~verilog
class traffic_test extends uvm_test;
  \`uvm_component_utils(traffic_test)

  function new(string name = "traffic_test", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  task run_phase(uvm_phase phase);
    my_seq_lib lib = my_seq_lib::type_id::create("lib");
    phase.raise_objection(this);
    lib.selection_mode     = UVM_SEQ_LIB_RANDC;   // cover every sequence before repeating
    lib.min_random_count   = 30;
    lib.max_random_count   = 30;
    lib.start(env.agent.seqr);
    phase.drop_objection(this);
  endtask
endclass
~~~

Notice the distinction: the **library** chooses *which child sequence* runs next, while the **sequencer** chooses *which waiting sequence* gets the driver. If another sequence is started on the same sequencer in parallel, that request competes with the library's children through normal arbitration.

## Coordinating agents: virtual sequencer and virtual sequences

A virtual sequencer is a plain \`uvm_sequencer\` (often unparameterized) that owns no driver and no items of its own. Its job is to hold handles to the physical sequencers in the environment so that a virtual sequence can reach them. The virtual sequence runs on the virtual sequencer; when it starts a child sequence on a physical sequencer, that child competes for the physical driver using normal arbitration.

~~~verilog
class my_vsequencer extends uvm_sequencer;
  \`uvm_component_utils(my_vsequencer)

  axi_sequencer axi_seqr;
  apb_sequencer apb_seqr;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
endclass

class my_vseq extends uvm_sequence #(uvm_sequence_item);
  \`uvm_object_utils(my_vseq)
  \`uvm_declare_p_sequencer(my_vsequencer)   // provides p_sequencer

  function new(string name = "my_vseq");
    super.new(name);
  endfunction

  task body();
    apb_cfg_seq cfg = apb_cfg_seq::type_id::create("cfg");
    axi_burst_seq burst = axi_burst_seq::type_id::create("burst");

    cfg.start(p_sequencer.apb_seqr);        // configure first
    fork
      burst.start(p_sequencer.axi_seqr);    // then run traffic in parallel
      begin
        #200ns;
        \`uvm_info("VSEQ", "traffic window elapsed", UVM_LOW)
      end
    join
  endtask
endclass
~~~

In the environment, the virtual sequencer is created in \`build_phase\` and its physical handles are assigned in \`connect_phase\`, after the agents and their sequencers exist:

~~~verilog
function void connect_phase(uvm_phase phase);
  super.connect_phase(phase);
  vseqr.axi_seqr = axi_agent.seqr;
  vseqr.apb_seqr = apb_agent.seqr;
endfunction
~~~

The virtual sequence does not send its own items and has no driver connection. It is purely a coordinator: its child sequences are the ones that drive pins. Starting the virtual sequence on the virtual sequencer gives it access to \`p_sequencer\`; starting a child sequence on \`p_sequencer.axi_seqr\` puts that child in the arbitration queue of the AXI sequencer.

> **Quick check:** Should a virtual sequence be started with \`my_vseq.start(p_sequencer.axi_seqr)\`? **Answer:** No. Start it on the virtual sequencer (\`my_vseq.start(env.vseqr)\`). If it is started on the AXI sequencer, \`p_sequencer\` is not the virtual sequencer type, the \`uvm_declare_p_sequencer\` cast fails, and the sequence loses access to the other agents.

> **Quick check:** A plain \`uvm_sequencer\` has a FIFO/RANDOM/WEIGHTED/STRICT_*/USER arbitration mode. Does it have a built-in round-robin mode? **Answer:** No. If you need strict round-robin among several sequences, use a \`uvm_sequence_library\` with \`UVM_SEQ_LIB_RANDC\`, or select \`UVM_SEQ_ARB_USER\` and implement the rotation in \`user_priority_arbitration()\`.

## Responses in an arbitrated environment

When a driver needs to return data to a sequence, it has two choices:

- **\`item_done(rsp)\`** returns the response for the item just completed. The sequence that sent that item receives it through its response queue.
- **\`put_response(rsp)\`** enqueues a response independently of the current item, useful when the driver generates responses out of band.

On the sequence side, \`get_response(rsp)\` blocks for the next response for that sequence, or \`use_response_handler(1)\` enables the callback \`response_handler(rsp)\`. The driver should call \`rsp.set_id_info(req)\` so the response carries the requesting sequence's and transaction's identifiers. Because identifiers travel with the response, the arbitrated delivery still reaches the correct sequence even though the sequencer interleaved many other items in between.

## Common beginner mistakes

1. **Using an arbitration mode name that does not exist, such as "round-robin", "priority" or "fixed".** The enum values are \`UVM_SEQ_ARB_FIFO\`, \`UVM_SEQ_ARB_RANDOM\`, \`UVM_SEQ_ARB_WEIGHTED\`, \`UVM_SEQ_ARB_STRICT_FIFO\`, \`UVM_SEQ_ARB_STRICT_RANDOM\` and \`UVM_SEQ_ARB_USER\`; priorities are a separate property set with \`set_priority()\`.
2. **Expecting priorities to work in FIFO or RANDOM mode.** Those two modes ignore priority. Use the STRICT or WEIGHTED modes if priority should affect selection.
3. **Assuming sequence start order is execution order.** Starting three sequences at the same timestamp only enqueues three requests; actual grants follow the arbitration policy.
4. **Forgetting to release a lock or grab.** A sequence that returns or is killed while holding a reservation leaves the sequencer permanently blocked for everyone else.
5. **Using \`lock()\` when \`grab()\` is needed (or the reverse).** \`lock()\` queues behind existing requests, so high-priority urgent traffic may wait behind an earlier sequence; \`grab()\` jumps to the front, so overusing it starves everyone else.
6. **Forgetting \`uvm_add_to_seq_lib\` or \`init_sequence_library()\`.** A library that appears empty (or runs nothing) usually missed the registration macro in the child sequences or the init call in the library constructor.
7. **Putting driver logic in a virtual sequencer, or expecting the virtual sequencer to arbitrate physical drivers.** It only holds handles; arbitration happens on each physical sequencer individually.

## Practice exercises

### Exercise 1 — FIFO versus STRICT_FIFO

Start two sequences at the same time on a FIFO sequencer: \`low_seq\` with priority 1 and \`high_seq\` with priority 100, starting \`low_seq\` first. Record the observed item order. Then switch the sequencer to \`UVM_SEQ_ARB_STRICT_FIFO\` and repeat. **Hint:** look at which sequence is granted the driver when both are waiting; remember that priorities do not preempt a sequence that has already been granted an item.

**Solution:** Under FIFO, both runs produce the same order — the order requests arrived — regardless of priority. Under STRICT_FIFO, the highest-priority waiting request is chosen at each opportunity, so \`high_seq\` gets served first (and keeps going ahead of \`low_seq\` as long as both have items waiting). If \`low_seq\` starts slightly earlier and grabs the first item before \`high_seq\` requests, that first item is already granted; priority only affects the next decision.

### Exercise 2 — Why does my test hang? (lock/grab diagnosis)

A test starts \`atomic_config_seq\` (which calls \`grab()\` and then waits for a \`cfg_done\` event raised by a monitor before calling \`ungrab()\`) and a background traffic sequence. The monitor raises \`cfg_done\` only after seeing the AXI response from the driver, but the AXI driver is blocked waiting for the sequencer... or is it? Explain the hang and fix the sequence. **Hint:** holding a grab blocks other sequences, not the driver of the items already sent by the holder.

**Solution:** If the critical sequence sends all its items before waiting for \`cfg_done\`, the driver can still process them and the monitor can raise the event; the hang occurs when the sequence waits for something that requires *another* sequence (for example a monitor check that needs traffic from the background sequence) before releasing the grab. Fix: keep the grabbed section to the contiguous items that need protection, release \`ungrab()\` as soon as they complete, and wait for \`cfg_done\` outside the critical section.

### Exercise 3 — Sequence library with every sequence covered

Create a library \`my_seq_lib\` containing \`write_seq\` and \`read_seq\`, configure it to run each sequence once in a random order before repeating, and run 20 child sequences. **Hint:** which selection mode avoids repeating a sequence until all have run?

**Solution:** Use \`UVM_SEQ_LIB_RANDC\` (random without replacement) with \`min_random_count = 20\` and \`max_random_count = 20\`. Register both sequences with \`uvm_add_to_seq_lib(write_seq, my_seq_lib)\` and \`uvm_add_to_seq_lib(read_seq, my_seq_lib)\`, and call \`init_sequence_library()\` in the library constructor. Start the library with \`lib.start(seqr)\`.

### Exercise 4 — Virtual sequence across two agents

Write a virtual sequence that first runs \`apb_cfg_seq\` on \`p_sequencer.apb_seqr\`, then starts \`axi_burst_seq\` on \`p_sequencer.axi_seqr\` and \`apb_status_seq\` on \`p_sequencer.apb_seqr\` concurrently. **Hint:** \`fork...join\` the two child sequences after the configuration completes.

**Solution:** Complete the configuration with \`cfg.start(p_sequencer.apb_seqr);\` then \`fork axi.start(p_sequencer.axi_seqr); status.start(p_sequencer.apb_seqr); join\`. The two branches run concurrently on different physical sequencers; each physical sequencer still arbitrates with any other sequences started on it.

## Summary

- A UVM sequence requests the sequencer with \`start_item()\`, and arbitration chooses among waiting requests when the driver becomes free.
- The six arbitration modes are FIFO (default), RANDOM, WEIGHTED, STRICT_FIFO, STRICT_RANDOM and USER; priorities are set with \`set_priority()\` and only matter in the priority-aware modes.
- \`lock()\` and \`unlock()\` reserve the sequencer in queue order; \`grab()\` and \`ungrab()\` reserve it ahead of queued requests. Both must always be released, and the critical section should be as short as possible.
- \`uvm_sequence_library\` is a sequence that selects and runs registered child sequences; configure it with \`init_sequence_library()\`, \`uvm_add_to_seq_lib\`, \`selection_mode\` and the random count fields.
- A virtual sequencer holds physical sequencer handles; a virtual sequence runs on it and starts child sequences on those physical sequencers.
- Responses are routed back to the requesting sequence by identifier, so driver responses still reach the right sequence after arbitration interleaves other items.

## Interview questions & answers

**Q1. List the UVM sequencer arbitration modes and the default.**

**A:** \`UVM_SEQ_ARB_FIFO\` (default), \`UVM_SEQ_ARB_RANDOM\`, \`UVM_SEQ_ARB_WEIGHTED\`, \`UVM_SEQ_ARB_STRICT_FIFO\`, \`UVM_SEQ_ARB_STRICT_RANDOM\` and \`UVM_SEQ_ARB_USER\`. They are selected with \`set_arbitration()\`.

**Q2. Which modes use sequence priority?**

**A:** WEIGHTED (priority as a weight for random choice), STRICT_FIFO (highest priority wins, FIFO among ties) and STRICT_RANDOM (random only among highest priority). USER uses whatever your \`user_priority_arbitration()\` implements. FIFO and RANDOM ignore priority.

**Q3. What is the difference between lock() and grab()?**

**A:** Both reserve the sequencer for a critical section. \`lock()\` waits in line under the current arbitration policy before being granted; \`grab()\` jumps ahead of queued requests and is granted as soon as the current item completes. \`unlock()\` and \`ungrab()\` release the reservation respectively.

**Q4. When exactly does arbitration happen?**

**A:** When a sequence calls \`start_item()\` (or awaits a grant) and the sequencer has to decide which waiting sequence gets the next access after the driver completes the current item. It does not happen mid-item and it does not preempt an already granted item.

**Q5. What is uvm_sequence_library?**

**A:** It is a sequence that contains a registered collection of sequences and chooses which one to start next according to its \`selection_mode\` (for example random with or without replacement) for a random number of runs between \`min_random_count\` and \`max_random_count\`.

**Q6. What is the difference between a virtual sequencer and a physical sequencer?**

**A:** A physical sequencer connects sequences to a driver and arbitrates access to that driver. A virtual sequencer has no driver or items; it holds handles to physical sequencers so a virtual sequence can start child sequences on several agents in a coordinated way.

**Q7. How are responses delivered in an arbitrated environment?**

**A:** The driver sends a response with \`item_done(rsp)\` or \`put_response(rsp)\`, after copying identifiers with \`rsp.set_id_info(req)\`. The response queue is per sequence and \`get_response(rsp)\` returns the next response for the calling sequence, so interleaving at the sequencer does not misroute responses.

**Q8. A test hangs and never completes. What are the first three things to check?**

**A:** (1) An exception or early return in a sequence that called \`lock()\` or \`grab()\` without releasing it; (2) a sequence waiting for a response while the driver uses \`get_next_item()\` and \`item_done()\` without sending one; (3) a virtual sequence started on the wrong sequencer or with a missing physical sequencer handle in the environment's \`connect_phase\`.

## References

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Clause 15 (Interprocess communication) and the class-based testbench constructs used by UVM.
- Accellera UVM 1.2 Class Reference — \`uvm_sequencer_base\`, \`uvm_sequence_base\`, \`uvm_sequence_library\`.
- Verification Academy — UVM sequence arbitration, sequence library and virtual sequence articles.
- Original prose and examples only; no copyrighted LRM or UVM source text reproduced.`,
    academic: {
      prerequisites: ['oop-concepts', 'sequences-virtual-sequences', 'uvm-sequencer'],
      outcomes: [
        'Explain the request/grant handshake and when sequencer arbitration runs',
        'Select and configure the appropriate UVM sequencer arbitration mode and priorities',
        'Write and override user_priority_arbitration for a custom policy',
        'Use lock/grab and unlock/ungrab safely to protect critical sections',
        'Build and run a uvm_sequence_library with registration and selection modes',
        'Coordinate multiple physical sequencers from a virtual sequence'
      ],
      glossary: [
        { term: 'Sequencer arbitration', definition: 'The policy that chooses which waiting sequence receives the driver when the sequencer is ready for the next item.' },
        { term: 'UVM_SEQ_ARB_FIFO', definition: 'Default arbitration mode in which the oldest waiting request is granted first; priority is ignored.' },
        { term: 'UVM_SEQ_ARB_WEIGHTED', definition: 'Random arbitration in which a waiting sequence is chosen with probability proportional to its priority.' },
        { term: 'UVM_SEQ_ARB_STRICT_FIFO', definition: 'Arbitration mode in which the highest-priority request wins, with FIFO ordering among equal priorities.' },
        { term: 'lock()', definition: 'A sequence method that reserves a sequencer after waiting in the normal request order, blocking other sequences from being granted until unlock().' },
        { term: 'grab()', definition: 'A sequence method that reserves a sequencer ahead of queued requests, blocking other sequences until ungrab().' },
        { term: 'uvm_sequence_library', definition: 'A sequence subclass that contains a registered collection of child sequences and selects which one to start next according to a selection mode.' },
        { term: 'Virtual sequencer', definition: 'A sequencer with no driver that holds handles to physical sequencers so a virtual sequence can start child sequences on them.' },
        { term: 'uvm_add_to_seq_lib', definition: 'Macro used inside a sequence class to register that sequence type with a uvm_sequence_library class.' }
      ],
      quiz: [
        {
          id: 'sequence-arbitration-libraries-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'What is the default arbitration mode of a UVM sequencer?',
          options: ['UVM_SEQ_ARB_RANDOM', 'UVM_SEQ_ARB_FIFO', 'UVM_SEQ_ARB_WEIGHTED', 'UVM_SEQ_ARB_STRICT_FIFO'],
          answer: 1,
          explanation: 'UVM sequencers default to FIFO arbitration: waiting sequence requests are granted in arrival order and priority is not consulted.'
        },
        {
          id: 'sequence-arbitration-libraries-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which arbitration mode chooses uniformly at random among only the highest-priority waiting sequences?',
          options: ['UVM_SEQ_ARB_RANDOM', 'UVM_SEQ_ARB_WEIGHTED', 'UVM_SEQ_ARB_STRICT_RANDOM', 'UVM_SEQ_ARB_USER'],
          answer: 2,
          explanation: 'STRICT_RANDOM narrows the candidates to those with the highest priority and chooses randomly among them; RANDOM ignores priority and WEIGHTED uses priority as a weight.'
        },
        {
          id: 'sequence-arbitration-libraries-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A sequence needs the next three items to go to the driver back-to-back, ahead of other requests already waiting. Which call should it use?',
          options: ['lock()', 'grab()', 'start_item()', 'wait_for_grant()'],
          answer: 1,
          explanation: 'grab() jumps ahead of queued requests and reserves the sequencer until ungrab(); lock() would wait its turn first.'
        },
        {
          id: 'sequence-arbitration-libraries-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'In UVM_SEQ_ARB_FIFO mode, raising a sequence priority with set_priority() makes it be served before earlier requests.',
          answer: 'False',
          explanation: 'FIFO ignores priority; the oldest request is granted first. Priority matters only in WEIGHTED, STRICT_FIFO and STRICT_RANDOM modes (or a USER policy that reads it).'
        },
        {
          id: 'sequence-arbitration-libraries-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'What must a sequence class include, and what must the library constructor call, for the sequence to be runnable from a uvm_sequence_library?',
          answer: 'The sequence must register itself with uvm_add_to_seq_lib(sequence_type, library_type), and the library constructor must call init_sequence_library().',
          explanation: 'Without the macro the library has no entry for the sequence; without init_sequence_library() the library is not prepared to select and start children.'
        }
      ],
      labs: [
        {
          id: 'sequence-arbitration-libraries-lab1',
          title: 'Compare FIFO, STRICT_FIFO and WEIGHTED arbitration',
          prompt: 'Create a sequencer and two sequences (low priority 1, high priority 100) that each send 5 items. Run them concurrently under UVM_SEQ_ARB_FIFO, UVM_SEQ_ARB_STRICT_FIFO and UVM_SEQ_ARB_WEIGHTED, printing the granted sequence name from the driver. Compare the grant order in each mode.',
          expectedOutcome: 'FIFO produces arrival-order grants regardless of priority; STRICT_FIFO serves all high-priority items ahead of low-priority waiting items; WEIGHTED produces a mix biased toward the high-priority sequence.',
          solutionOutline: 'Set the mode with set_arbitration() before starting the sequences. Run the three configurations in separate simulations or tests to keep the comparison clean. Print the sequence name in the driver after get_next_item() and before item_done().',
          rubric: [
            { criterion: 'Sequences and priorities are set correctly and run concurrently', weight: 35 },
            { criterion: 'Observed grant orders match the three modes', weight: 45 },
            { criterion: 'Explanation of why priorities do not affect FIFO', weight: 20 }
          ],
          tool: 'Any UVM-capable SV simulator'
        },
        {
          id: 'sequence-arbitration-libraries-lab2',
          title: 'Protect a critical section with grab() and release it safely',
          prompt: 'Implement a sequence that holds the sequencer for three consecutive register writes using grab()/ungrab() while a background sequence continuously sends random items. Then build a second variant that forgets ungrab() on an error path and explain the resulting hang.',
          expectedOutcome: 'In the fixed variant the three writes appear consecutively in the driver log with no interleaved background items, and the background traffic resumes afterwards; in the broken variant the background sequence never gets another grant after the error.',
          solutionOutline: 'Call grab(seqr) before the first write and ungrab(seqr) immediately after the third item completes. Ensure every return/abort path calls ungrab() (for example by structuring the body so the release is unconditional).',
          rubric: [
            { criterion: 'Fixed variant shows three contiguous writes and resumed background traffic', weight: 50 },
            { criterion: 'Broken variant reproduces and explains the permanent block', weight: 30 },
            { criterion: 'Release runs on all paths', weight: 20 }
          ],
          tool: 'Any UVM-capable SV simulator'
        },
        {
          id: 'sequence-arbitration-libraries-lab3',
          title: 'Sequence library RANDC and a two-agent virtual sequence',
          prompt: 'Build a uvm_sequence_library with write and read sequences, run 12 selections with UVM_SEQ_LIB_RANDC, and log the chosen sequence names. Then write a virtual sequence that starts a configuration sequence on an APB sequencer and, after it finishes, starts an AXI burst sequence and an APB status sequence concurrently.',
          expectedOutcome: 'The library log shows both sequences used before either repeats, for 12 total sequences; the virtual sequence log shows configuration completing before the concurrent AXI and APB child sequences start.',
          solutionOutline: 'Register both sequences with uvm_add_to_seq_lib and call init_sequence_library() in the library constructor; set selection_mode, min_random_count and max_random_count before start(). For the virtual sequence, use uvm_declare_p_sequencer and fork...join after the configuration child completes.',
          rubric: [
            { criterion: 'Library runs 12 selections covering both sequences in RANDC order', weight: 40 },
            { criterion: 'Virtual sequence orders configuration before concurrent children', weight: 40 },
            { criterion: 'p_sequencer handles wired in connect_phase', weight: 20 }
          ],
          tool: 'Any UVM-capable SV simulator'
        }
      ],
      examples: [
        {
          id: 'sequence-arbitration-libraries-ex1',
          title: 'Arbitration, grab/ungrab, sequence library and virtual sequence snippets',
          language: 'uvm',
          notes: 'Use the snippets as templates: set_arbitration in build_phase, grab/ungrab around contiguous items, uvm_add_to_seq_lib on child sequences, and uvm_declare_p_sequencer in the virtual sequence.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Driver log shows contiguous critical-section items, library log shows RANDC selection order, virtual sequence log shows config before concurrent traffic.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017 / 1800-2023)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 15 Interprocess communication; class-based testbench constructs', kind: 'standard' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Class Reference', authors: ['Accellera'], publisher: 'Accellera Systems Initiative', year: 2014, url: 'https://www.accellera.org/downloads/standards/uvm', kind: 'standard' },
        { title: 'UVM Sequence Library and Sequencer Arbitration articles', publisher: 'Verification Academy', url: 'https://verificationacademy.com', kind: 'course', accessed: '2026-12-26' }
      ],
      sources: [
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'UVM standard (public download; cited only)', accessed: '2026-12-26', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-26',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['uvm', 'sequencer', 'arbitration', 'sequence-library', 'virtual-sequence', 'lock', 'grab']
    }
  }
];
