import type { LearningTopic } from '../types';

export const dvUvmSequencesTopics: LearningTopic[] = [
  {
    slug: 'sequences-virtual-sequences',
    name: 'Sequences & Virtual Sequences',
    difficulty: 'advanced',
    estimatedMinutes: 45,
    summary: 'Layered stimulus generation in UVM: sequence items, sequence lifecycle and callbacks, explicit start_item/finish_item handshakes versus the uvm_do macros, arbitration and locking, driver responses, derived and layered sequences, and virtual sequences that coordinate multiple agents.',
    keyConcepts: [
      'Sequence items as factory-registered transaction objects with IDs, copy/compare behaviour and printable debug output',
      'The uvm_sequence lifecycle from start() through pre_start, pre_body, body, post_body and post_start',
      'start_item/finish_item handshake mechanics and why randomization happens after the grant',
      'The uvm_do macro family and when explicit handshakes are clearer and safer',
      'Sequencer arbitration modes, sequence priorities, lock() and grab() for exclusive access',
      'Responses: set_id_info, item_done(rsp), put_response, get_response, response queues and response handlers',
      'Derived sequences, helper tasks, layered sequences, sub-sequences and sequence libraries',
      'Virtual sequencers, uvm_declare_p_sequencer and multi-interface virtual sequences',
      'Parallel coordination with fork/join, uvm_event and uvm_barrier',
      'Objection ownership: test-controlled objections versus starting_phase and automatic phase objection',
      'Diagnosing wrong-sequencer casts, response overflow, priority surprises and premature phase endings'
    ],
    body: `## Overview

UVM splits stimulus into layers so each concern can change independently. A **sequence** decides *what* transactions are generated and in what order. A **sequencer** arbitrates between sequences that want to send an item and forwards the winner to the driver. A **driver** decides *how* a transaction appears on the pins and how long it takes. A **monitor** independently observes the pins and publishes what actually happened.

This lesson lives in the sequence layer and one level above it. You will learn how an individual sequence executes, how items travel through the sequencer, how responses return, and how to compose simple single-interface sequences into **virtual sequences** that coordinate several agents: configure a DUT over APB, stream data over AXI, wait for an interrupt, then shut down cleanly.

~~~text
            +--------------------------- virtual sequence ---------------------------+
            |  starts cfg_seq on apb_sqr, then forks data_seq / irq wait on axi_sqr |
            +-----------------------------+------------------------------------------+
                                          |
                 +------------------------+------------------------+
                 v                                                 v
      virtual sequencer                                virtual sequencer
      +------------------+                             +------------------+
      | apb_sqr -------> | (handle only)               | axi_sqr -------> | (handle only)
      +------------------+                             +------------------+
                 |                                                 |
                 v                                                 v
      physical apb_sqr <--- cfg_seq                     physical axi_sqr <--- data_seq
                 |                                                 |
            apb_driver                                       axi_driver
                 |                                                 |
              APB pins                                         AXI pins

Sequence layer: what to send.  Sequencer layer: who goes next.  Driver layer: how it looks on pins.
~~~

The key separation to keep in mind throughout: a sequence never drives a signal and rarely needs simulation time of its own. It blocks on the sequencer while the driver consumes time. That is why a sequence can be reused with any driver for the same transaction type, and why a virtual sequence can coordinate agents without knowing their pin protocols.

## What you'll learn

- Define reusable sequence items extending \`uvm_sequence_item\`, with factory registration, constraints, IDs and readable debug output.
- Trace the complete sequence lifecycle from \`start()\` through \`pre_start\`, \`pre_body\`, \`body\`, \`post_body\` and \`post_start\`, including state transitions and restart rules.
- Send items with the explicit \`start_item\` / randomize / \`finish_item\` handshake and explain what the sequencer and driver do at each step.
- Choose between explicit handshakes and the \`uvm_do\` macro family, including \`uvm_create\`, \`uvm_send\`, \`uvm_rand_send\`, inline constraints and per-item priorities.
- Configure sequencer arbitration modes and sequence priorities, and use \`lock()\` / \`grab()\` correctly for atomic multi-item operations.
- Return responses from a driver, route them to the originating sequence and consume them with \`get_response\` or a response handler without overflowing the queue.
- Build derived sequences, reusable helper tasks, layered sequences and sub-sequences, and set up a sequence library.
- Create a virtual sequencer, wire physical sequencer handles in the environment and write virtual sequences with \`uvm_declare_p_sequencer\`.
- Coordinate concurrent sequences with \`fork/join\`, \`uvm_event\` and \`uvm_barrier\`, and guard against passive or optional agents.
- Manage objections cleanly, understand \`starting_phase\` and \`set_automatic_phase_objection\`, and diagnose the most common sequence bugs.

## Getting the most out of this lesson

Two mental models make everything else predictable:

1. **A sequence is a coroutine with a mailbox-style handshake.** Its \`body()\` task runs until it asks the sequencer for permission to send an item (\`wait_for_grant\`), gets permission, hands the item over (\`send_request\`), and then waits until the driver reports completion (\`item_done\`). Between grant and send the sequence must not consume simulation time; it randomizes or tweaks the item and finishes the handshake in the same time step.
2. **A virtual sequence is an ordinary sequence running on a sequencer with no driver.** Its only job is to create and start other sequences on physical sequencers and to coordinate their completion. It never sends leaf items to its own sequencer.

When something goes wrong, identify the layer first. If a transaction never arrives, check whether the sequence was started on the right sequencer and whether a driver is connected. If the item arrives but fields are wrong, check what happened between \`start_item\` and \`finish_item\`. If simulation ends early, check objections. If the wrong response comes back, check IDs. If two sequences clash, check arbitration and locks. Print sequence full names, sequencer names and response IDs rather than guessing.

## Sequence items: the transaction unit

A **sequence item** is the object that represents one request or response. It extends \`uvm_sequence_item\`, which extends \`uvm_transaction\` and ultimately \`uvm_object\`. Items are not components: they have no parent, no phases, no hierarchy position, and are created with \`type_id::create("name")\` or \`new()\`. Prefer the factory so that tests can override item types.

~~~systemverilog
class bus_item extends uvm_sequence_item;
  rand bit [31:0] addr;
  rand bit [31:0] data;
  rand bit        write;
  rand bit [3:0]  id;
  rand bit [2:0]  size;
  bit [1:0]       resp = 2'b00;     // filled by driver, not randomized
  bit             is_error;         // test knob

  constraint c_size { size inside {3'd1, 3'd2, 3'd4, 3'd8}; }

  \`uvm_object_utils_begin(bus_item)
    \`uvm_field_int(addr,     UVM_ALL_ON)
    \`uvm_field_int(data,     UVM_ALL_ON)
    \`uvm_field_int(write,    UVM_ALL_ON)
    \`uvm_field_int(id,       UVM_ALL_ON)
    \`uvm_field_int(size,     UVM_ALL_ON)
    \`uvm_field_int(resp,     UVM_ALL_ON | UVM_NOCOMPARE)
    \`uvm_field_int(is_error, UVM_ALL_ON)
  \`uvm_object_utils_end

  function new(string name = "bus_item");
    super.new(name);
  endfunction

  virtual function string convert2string();
    return $sformatf("%s id=%0d addr=0x%08h data=0x%08h size=%0d resp=%0d",
                     write ? "WR" : "RD", id, addr, data, size, resp);
  endfunction
endclass
~~~

Points worth knowing:

- **Registration.** \`uvm_object_utils\` provides \`type_id\`, \`get_type()\` and \`get_type_name()\`. The \`_begin\` / \`_end\` form adds field automation so \`copy()\`, \`compare()\`, \`print()\` and \`pack()\` work automatically. For large items with many fields, explicit \`do_copy\`, \`do_compare\` and \`convert2string\` are often faster and easier to control than field macros; either style is acceptable as long as it is consistent.
- **\`UVM_NOCOMPARE\`** excludes a field from generated comparisons. Response status or timestamps that should not decide whether a transaction matches are typical candidates.
- **Transaction and sequence IDs.** Every item carries a transaction ID and a sequence ID assigned by the sequencer when it is sent. Do not set these by hand for requests. For responses, copy them from the originating request with \`rsp.set_id_info(req)\`.
- **No timing fields in the item unless the protocol needs them.** Protocol timing belongs to the driver; an item describes the transfer request (address, data, direction, size, attributes), not the clock cycles used to carry it.
- **Useful constraints beat random knobs.** Protocol-legal values (allowed sizes, alignment, address ranges) can live in constraints inside the item, and test-specific restrictions are added with \`randomize() with { ... }\` from sequences.

## Sequence lifecycle and callbacks

A sequence extends \`uvm_sequence #(REQ, RSP)\`. Both type parameters default to \`uvm_sequence_item\`, and \`RSP\` defaults to \`REQ\`. Typing the parameters lets the compiler check that a sequence only sends items compatible with its sequencer and driver. The class provides \`req\` and \`rsp\` convenience handles of those types.

~~~systemverilog
class write_burst_seq extends uvm_sequence #(bus_item);
  \`uvm_object_utils(write_burst_seq)

  rand int unsigned num_items = 4;
  rand bit [31:0]   base_addr = 32'h1000_0000;

  function new(string name = "write_burst_seq");
    super.new(name);
  endfunction

  virtual task body();
    bus_item req;
    repeat (num_items) begin
      req = bus_item::type_id::create("req");
      start_item(req);
      if (!req.randomize() with { write == 1; size inside {3'd4, 3'd8}; })
        \`uvm_fatal("SEQ", "Failed to randomize bus_item")
      req.addr = base_addr + 4 * (req.id % num_items);
      finish_item(req);
    end
  endtask
endclass
~~~

Running the sequence from a test or another sequence:

~~~systemverilog
write_burst_seq seq;
seq = write_burst_seq::type_id::create("seq");
if (!seq.randomize() with { num_items == 8; })
  \`uvm_fatal("TEST", "Failed to randomize write_burst_seq")
seq.start(env.agent.sqr);   // blocks until body() completes
~~~

### What start() does

The full signature is:

~~~systemverilog
virtual task start(uvm_sequencer_base sequencer,
                   uvm_sequence_base parent_sequence = null,
                   int this_priority = -1,
                   bit call_pre_post = 1);
~~~

1. **Context setup.** \`set_item_context(parent_sequence, sequencer)\` records the parent sequence and sequencer, sets the sequence depth from the parent and reseeds the sequence. If the sequence is already running (not in created, stopped or finished state), UVM reports a fatal error: a sequence cannot be started twice concurrently.
2. **Priority.** A negative \`this_priority\` means a root sequence gets priority 100 and a child sequence inherits its parent's priority. Explicit values below -1 are illegal.
3. **Clean state.** The response queue is cleared, the sequence ID is reset and the sequence registers with the sequencer. A sequence can be restarted after it finishes or is killed, and starts with a fresh response queue.
4. **Automatic objection (optional).** If automatic phase objection is enabled, the sequence raises an objection on its configured starting phase before \`pre_start\` and drops it after \`post_start\`. By default this feature is off.
5. **Callback order.** The state advances through pre-start, optional pre-body, body, optional post-body and post-start, with a delta cycle between transitions so that waiters can observe each state. The sequence finishes in the finished state.
6. **Cleanup.** The sequencer removes the sequence from its queues unless it was already stopped by a kill, the parent drops it from its children list, and the task returns to the caller.

### Callback table

| Callback | Kind | When it runs | Typical use |
|---|---|---|---|
| \`pre_start()\` | task | Always, before anything else in the body sequence | One-time setup that must happen even when \`call_pre_post\` is 0 |
| \`pre_body()\` | task | Only when \`call_pre_post == 1\`, before \`body()\` | Legacy setup hooks; skipped for sub-sequences started with the macros |
| \`body()\` | task | Main stimulus generation | Create, randomize and send items |
| \`post_body()\` | task | Only when \`call_pre_post == 1\`, after \`body()\` | Legacy cleanup hooks |
| \`post_start()\` | task | Always, after post-body and before the automatic objection drops | Cleanup that must run even when pre/post body are skipped |
| \`pre_do(bit is_item)\` | task | Called on the parent sequence after a grant and before randomization of a child item or sequence | Last-moment preparation in a parent sequence |
| \`mid_do(item)\` | function | Called on the parent sequence after randomization and before the item is sent | Inspect or adjust an item just before transmission |
| \`post_do(item)\` | function | Called on the parent sequence after the driver completes the item | Observe completion in a parent sequence |

The callbacks are hooks, not methods you call directly. Most production sequences override only \`body()\`, occasionally \`pre_start\` / \`post_start\` for setup and teardown. Heavy logic in \`pre_body\` can be surprising because the UVM macros start sub-sequences with \`call_pre_post = 0\`, so \`pre_body\` and \`post_body\` do not run for those children while \`pre_start\` and \`post_start\` still do.

### States, waiting and killing

UVM exposes the sequence state through \`get_sequence_state()\` and lets you block until a state is reached with \`wait_for_sequence_state(mask)\`. The states are:

| State | Meaning |
|---|---|
| \`UVM_CREATED\` | Constructed but not started |
| \`UVM_PRE_START\` | Inside or about to enter \`pre_start()\` |
| \`UVM_PRE_BODY\` | Inside or about to enter \`pre_body()\` |
| \`UVM_BODY\` | Executing \`body()\` |
| \`UVM_ENDED\` | \`body()\` has returned; parent \`post_do\` may run |
| \`UVM_POST_BODY\` | Inside or about to enter \`post_body()\` |
| \`UVM_POST_START\` | Inside or about to enter \`post_start()\` |
| \`UVM_STOPPED\` | Terminated by \`kill()\` or \`stop_sequences()\` |
| \`UVM_FINISHED\` | Completed normally |

~~~systemverilog
fork
  seq.start(env.agent.sqr);
join_none
wait_for_sequence_state(UVM_BODY);   // or: wait (seq.get_sequence_state() == UVM_BODY);
// ... observe or interact while the sequence is running
seq.kill();                          // stops body, skips post_body/post_start
~~~

- \`kill()\` terminates the running sequence process, removes its locks and requests from its sequencer, kills child sequences, calls the \`do_kill()\` hook and sets state to \`UVM_STOPPED\`. \`post_body\` and \`post_start\` are not executed after a kill, so put essential release logic in \`do_kill\` or in the test that kills the sequence.
- If a sequence issued locks or grabs on a different sequencer than its default one, the documentation warns that the caller must unregister it from those other sequencers as well. Prefer a sequence that owns locks on its own sequencer.
- Killing a parent sequence kills its children because children register in the parent's children list when started with a parent sequence argument.

### Objections and starting_phase

Objection handling is a frequent source of confusion because older UVM examples raise objections inside \`pre_start\`, while UVM 1.2 makes that behaviour opt-in. State the rules precisely:

- **Most explicit sequences do not raise objections themselves.** The test (or a virtual sequence controlled by the test) raises an objection on the run-time phase before starting stimulus and drops it after sequences finish and trailing activity drains.
- \`starting_phase\` identifies which phase a sequence is associated with. Use \`set_starting_phase(phase)\` and \`get_starting_phase()\`. The older public \`starting_phase\` field is deprecated in UVM 1.2 and emits warnings if written; use the accessors.
- \`set_automatic_phase_objection(1)\` makes the sequence raise an objection on its starting phase immediately before \`pre_start\` and drop it after \`post_start\` (or when killed). It defaults to 0. Never enable it on a sequence whose \`body()\` runs forever: the objection would never be dropped.
- Default sequences started automatically by a sequencer phase get their starting phase set by the sequencer, so a default sequence with automatic phase objection enabled can control phase lifetime. For most tests, explicit test-level objections are simpler to reason about.
- **Use one owner per objection.** If both the test and a sequence raise objections, the phase ends only when both drop; this is not an error, but it becomes hard to see why simulation continues. Decide whether the test or a virtual sequence owns the phase, and keep that ownership visible.

> **Quick check:** A test sets a sequence's starting phase to \`main_phase\` and calls \`seq.start(env.agent.sqr)\` from \`run_phase\` without raising any objection and without enabling automatic phase objection. The test then waits on the sequence. Will the sequence complete? **Answer:** Not reliably. With no objection held on the run-time phase, the phase ends as soon as all objections are dropped (immediately if the test raised none), which terminates run-time processes including the sequence. Either raise an objection in the test before starting the sequence or enable automatic phase objection with a valid starting phase.

## Sending items: explicit handshakes and macros

### The explicit handshake in detail

The recommended way to send an item is:

~~~systemverilog
bus_item req;
req = bus_item::type_id::create("req");
start_item(req);                          // (1) create item, then wait for sequencer grant
if (!req.randomize() with { write == 1; })
  \`uvm_fatal("SEQ", "randomize failed")
finish_item(req);                         // (2) send item and wait for driver completion
~~~

What each call does in UVM 1.2:

1. **\`start_item(item, set_priority = -1, sequencer = null)\`** checks that the item is not null and is not actually a sequence. It picks the target sequencer from the item, then the sequence argument, then the sequence's own sequencer. It attaches the item context (parent sequence and sequencer). If \`set_priority\` is negative it uses the sequence's current priority. It then calls \`wait_for_grant(this, set_priority)\` on the sequencer, which blocks until arbitration grants this sequence permission to send, and finally calls \`pre_do(1)\`.
2. **Between \`start_item\` and \`finish_item\`** you may randomize the item, set fields, enable or disable constraints, and do any zero-time operations. Do **not** consume simulation time (no delays, no blocking waits on events or mailboxes) and do not issue another sequencer request. The sequencer has reserved the driver for the granted sequence and expects the item immediately; drivers using \`try_next_item\` report an error if no item appears within a delta cycle, and other sequences remain blocked.
3. **\`finish_item(item, set_priority = -1)\`** calls \`mid_do(item)\`, sends the item to the sequencer with \`send_request()\`, and blocks in \`wait_for_item_done()\` until the driver completes the item with \`item_done()\` (with no response argument) or one of the response-producing completion calls. It then calls \`post_do(item)\` and returns.

The receive side of this transaction is the driver:

~~~systemverilog
virtual task run_phase(uvm_phase phase);
  bus_item req;
  forever begin
    seq_item_port.get_next_item(req);
    drive_bus(req);              // consumes simulation time
    seq_item_port.item_done();   // completes the item
  end
endtask
~~~

If a driver calls \`item_done(rsp)\`, the sequence's \`finish_item\` still completes when the driver completes the item, and the response is routed to the sequence's response queue as described later.

### The uvm_do macro family

The macros combine creation, handshake, randomization and sending. They are legal UVM 1.2 but hide several steps; explicit code is generally easier to read, constrain and debug.

| Macro | Item case | Sequence case |
|---|---|---|
| \`uvm_create(x)\` | Create item via factory on current sequencer context; no randomization, no send | Create sub-sequence similarly |
| \`uvm_do(x)\` | Create if needed, \`start_item\`, randomize, \`finish_item\` (late randomization) | Create, randomize, run child body with parent hooks; child started with \`call_pre_post = 0\` |
| \`uvm_do_with(x, { constraints })\` | Same as \`uvm_do\` with inline constraints on randomization | Same with sequence constraints |
| \`uvm_do_on(x, sequencer)\` | Same as \`uvm_do\` but targets the given sequencer | Targets given sequencer |
| \`uvm_do_on_with(x, sequencer, { constraints })\` | \`uvm_do_on\` plus inline constraints | Same |
| \`uvm_do_pri(x, prio)\` / \`uvm_do_pri_with(x, prio, { constraints })\` | \`uvm_do\` with explicit priority | Same |
| \`uvm_send(x)\` | Already-created item: \`start_item\` + \`finish_item\`, no create, no randomize | Already-created sub-sequence: start it |
| \`uvm_rand_send(x)\` / \`uvm_rand_send_with(x, { constraints })\` | Already-created item: \`start_item\`, randomize, \`finish_item\` | Randomizes and starts sub-sequence |

~~~systemverilog
// Macro style: compact, but each macro expands to several calls
bus_item req;
\`uvm_do_with(req, { write == 1; addr[31:28] == 4'h1; })

// Equivalent explicit style: easier to breakpoint and extend
req = bus_item::type_id::create("req");
start_item(req);
if (!req.randomize() with { write == 1; addr[31:28] == 4'h1; })
  \`uvm_fatal("SEQ", "randomize failed")
finish_item(req);
~~~

Why teams increasingly prefer explicit handshakes:

- **Failures are explicit.** \`randomize()\` returns a bit; you decide whether failure is a fatal, an error or a retry. The \`uvm_do\` macros report warnings or errors in some failure cases but hide the call site in macro expansions.
- **Full control between grant and send.** You can compute fields from the randomized result, switch constraints based on sequence state or apply late overrides before \`finish_item\`. With macros you need pre/post randomization hooks or \`uvm_do_with\`.
- **Simpler debugging and code coverage.** Explicit lines appear cleanly in logs and debuggers, and you can set a breakpoint on \`finish_item\` without stepping through macro internals.
- **No hidden creation semantics.** With macros the variable must be declared before use and the macro decides whether to create based on whether the handle is null. If an object already exists and you intended a fresh one, the macro silently reuses it.

Macros remain useful for short test sequences and legacy code. If you use them, understand that for items randomization happens after \`start_item\` (late randomization), and for sub-sequences \`pre_body\` / \`post_body\` are skipped while the parent's \`pre_do\` / \`mid_do\` / \`post_do\` hooks run around the child's body.

> **Quick check:** What is wrong with this code? \`start_item(req); #10ns; req.randomize(); finish_item(req);\` **Answer:** The sequence consumed simulation time between \`start_item\` and \`finish_item\`. After the grant the sequencer and driver are waiting for the item to be sent; inserting a delay can trigger errors from \`try_next_item\`, blocks all other sequences on that sequencer, and may let the driver observe a stale item. Move the delay before \`start_item\` or remove it.

## Arbitration, priorities, locks and grabs

When more than one sequence wants to send on the same sequencer, the sequencer's arbitration mode decides who gets the next grant. Set it on the sequencer instance with \`set_arbitration(UVM_SEQ_ARB_TYPE value)\` and read it with \`get_arbitration()\`.

| Mode | Selection rule | Effect of priority |
|---|---|---|
| \`UVM_SEQ_ARB_FIFO\` (default) | First request in the queue is granted | Ignored for ordering |
| \`UVM_SEQ_ARB_WEIGHTED\` | Random weighted pick; each waiting sequence's priority is its weight | Higher priority gets proportionally more turns |
| \`UVM_SEQ_ARB_RANDOM\` | Uniform random pick among waiting requests | Ignored |
| \`UVM_SEQ_ARB_STRICT_FIFO\` | Among highest-priority requests, the earliest request wins | Highest priority always wins; ties broken FIFO |
| \`UVM_SEQ_ARB_STRICT_RANDOM\` | Among highest-priority requests, one is chosen randomly | Highest priority always wins; ties random |
| \`UVM_SEQ_ARB_USER\` | Calls the sequencer's \`user_priority_arbitration()\` with the available request indices | Arbitrary; user function returns chosen index |

Priorities are integers; higher values mean higher priority. Root sequences default to 100 and child sequences inherit the parent's priority unless \`start()\` or \`start_item()\` supplies another value. The default FIFO mode ignores priority entirely, so changing priorities on a FIFO sequencer has no effect; choose a strict or weighted mode when priority should matter.

~~~systemverilog
// Configure a sequencer to always serve the highest-priority waiting sequence
env.agent.sqr.set_arbitration(UVM_SEQ_ARB_STRICT_FIFO);

// Start a high-priority housekeeping sequence while regular traffic runs
urgent_seq.start(env.agent.sqr, null, 500);   // root sequence, explicit priority 500
~~~

### Locks and grabs

Some operations must not be interleaved with other sequences: for example, a read-modify-write pair where no other write may land between the read and the write, or a multi-beat atomic bus transaction.

- \`lock(sequencer = null)\` requests exclusive access to the sequencer. A lock request is arbitrated like any other request: it is granted when earlier requests have completed and no other lock or grab blocks it. While a sequence holds a lock, other sequences on that sequencer cannot send items (they block in \`wait_for_grant\` or \`start_item\`) until \`unlock()\`.
- \`grab(sequencer = null)\` also obtains exclusive access, but the request is placed at the front of the arbitration queue and is arbitrated before other waiting requests. A grab is granted when no other grabs or locks block it. Use grab for urgent sequences that must pre-empt waiting traffic, not as a routine stronger lock.
- \`unlock()\` and \`ungrab()\` both release locks or grabs owned by the sequence (\`ungrab\` simply calls \`unlock\`). Releasing is mandatory and should be protected against early exits.
- \`is_blocked()\` reports whether another lock or grab currently prevents this sequence from running; \`has_lock()\` reports whether the sequence owns a lock.

~~~systemverilog
virtual task body();
  bus_item req;
  lock();                 // wait until we exclusively own the sequencer
  begin
    // Read-modify-write pair that must be atomic with respect to other sequences
    send_one(1'b0, addr); // helper task performs create/start_item/randomize/finish_item
    send_one(1'b1, addr);
  end
  unlock();               // always release, including on error paths
endtask

task automatic send_one(bit is_write, bit [31:0] a);
  bus_item req = bus_item::type_id::create("req");
  start_item(req);
  if (!req.randomize() with { write == is_write; addr == a; })
    \`uvm_fatal("SEQ", "randomize failed")
  finish_item(req);
endtask
~~~

Locks are scoped to one sequencer. A virtual sequence that needs atomicity across two interfaces cannot lock both simply by calling \`lock()\` on the virtual sequencer, because no driver consumes items there. Either lock the relevant physical sequencers in a defined order (and always release them in reverse order to avoid deadlock), or coordinate at a higher level by ensuring no competing sequences target those interfaces during the critical section. Keep critical sections short: every cycle a lock is held stalls unrelated traffic and can delay interrupts or configuration writes.

## Responses: from driver back to sequence

Some protocols require the sequence to see what happened: read data, completion status, error flags or a per-transaction response code. UVM provides a response path from the driver to the originating sequence.

### Driver side

A response is an item (usually the same transaction type, or a dedicated response type when the driver is parameterised as \`uvm_driver #(REQ, RSP)\`). The driver must create it, populate the result fields, and copy the request's sequence and transaction IDs into it:

~~~systemverilog
virtual task run_phase(uvm_phase phase);
  bus_item req;
  bus_item rsp;
  forever begin
    seq_item_port.get_next_item(req);
    drive_bus(req);                    // consumes time, drives pins

    rsp = bus_item::type_id::create("rsp");
    rsp.set_id_info(req);              // copies sequence_id and transaction_id
    rsp.addr  = req.addr;
    rsp.write = req.write;
    rsp.data  = read_data_or_echo(req);
    rsp.resp  = last_resp;

    seq_item_port.item_done(rsp);      // completes item AND returns response
  end
endtask
~~~

Three response-delivery mechanisms exist:

- **\`seq_item_port.item_done(rsp)\`** completes the item and sends the response through the sequencer's response path in one call. The response argument must have \`sequence_id\` set (via \`set_id_info(req)\`), otherwise the sequencer reports a fatal error about a null sequence ID.
- **\`seq_item_port.put_response(rsp)\`** sends a response without completing the current item. This supports pipelined drivers that may emit zero, one or several responses per request, or respond after the request item was already completed. Call \`item_done()\` separately when the request is consumed.
- **\`rsp_port.write(rsp)\`** sends responses through the driver's analysis port. This requires connecting \`drv.rsp_port.connect(sqr.rsp_export)\` in the agent's connect phase in addition to the normal \`seq_item_port\` connection. It is an alternative when the driver architecture already treats responses as analysis broadcasts.

The sequencer receives the response, looks up the originating sequence by \`sequence_id\`, and either calls the sequence's response handler (if enabled) or pushes the response into that sequence's response queue. If the sequence has already ended or been killed, the sequencer logs an informational message that it is dropping the response for a sequence that was not found; the response is not delivered and does not crash the test.

### Sequence side

By default, a sequence must consume responses explicitly with \`get_response\`:

~~~systemverilog
virtual task body();
  bus_item req;
  bus_item rsp;

  req = bus_item::type_id::create("req");
  start_item(req);
  if (!req.randomize() with { write == 0; addr == 32'h4000_0010; })
    \`uvm_fatal("SEQ", "randomize failed")
  finish_item(req);

  get_response(rsp);                 // blocks until the next response for this sequence
  \`uvm_info("SEQ", $sformatf("read data = 0x%08h resp=%0d", rsp.data, rsp.resp), UVM_LOW)
endtask
~~~

- **FIFO or by transaction ID.** With no \`transaction_id\` argument, \`get_response\` pops the oldest queued response. Passing a specific \`transaction_id\` blocks until a response with that transaction ID arrives. If you need to match responses to requests under out-of-order completion, use the transaction ID or an ID field you control.
- **Queue depth is limited.** The default response queue depth is 8 entries. If a driver produces more responses than the sequence consumes, new responses overflow the queue, are dropped and (by default) an error is reported. Increase the depth with \`set_response_queue_depth(n)\` or, only if dropping is intentional, call \`set_response_queue_error_report_disabled(1)\`. Better still, consume responses promptly or use a response handler.
- **Response handler.** Call \`use_response_handler(1)\` and override \`response_handler(uvm_sequence_item response)\` to be called immediately when a response arrives instead of being queued. This avoids queue overflow and works well for scoreboard-like accounting inside a long-running sequence. Cast the argument to your response type.
- **Queue hygiene.** The response queue is cleared automatically when a sequence starts again. You can clear it manually with \`clear_response_queue()\`. A response that arrives after the sequence has finished is dropped by the sequencer; ensure the sequence waits for responses it needs before returning from \`body()\`.

> **Quick check:** A sequence sends 20 requests with \`finish_item(req)\` and never calls \`get_response\`. The driver calls \`item_done(rsp)\` for every request. What happens? **Answer:** The first 8 responses fill the sequence's default response queue. The 9th and later responses overflow, are dropped, and UVM reports errors unless error reporting was disabled. The sequence should consume responses (for example in a loop) or enable a response handler that processes them as they arrive.

## Derived sequences, layered sequences and sub-sequences

Sequence reuse happens at two levels: **inheritance** (a derived sequence customises a base sequence) and **composition** (a sequence starts child sequences or calls reusable helper tasks).

### Inheritance and helper tasks

Put the common mechanics in a base sequence and let derived sequences override knobs, constraints or virtual methods:

~~~systemverilog
class base_bus_seq extends uvm_sequence #(bus_item);
  \`uvm_object_utils(base_bus_seq)

  bit [31:0] base_addr = 32'h1000_0000;

  function new(string name = "base_bus_seq");
    super.new(name);
  endfunction

  // Reusable helper: one single-beat transfer
  task automatic do_transfer(bit is_write, bit [31:0] a, bit [31:0] d);
    bus_item req = bus_item::type_id::create("req");
    start_item(req);
    if (!req.randomize() with { write == is_write; addr == a; data == d; })
      \`uvm_fatal("SEQ", "randomize failed in do_transfer")
    finish_item(req);
  endtask
endclass

class sequential_write_seq extends base_bus_seq;
  \`uvm_object_utils(sequential_write_seq)
  rand int unsigned num = 8;

  function new(string name = "sequential_write_seq");
    super.new(name);
  endfunction

  virtual task body();
    for (int i = 0; i < num; i++)
      do_transfer(1'b1, base_addr + 4*i, 32'hA000_0000 + i);
  endtask
endclass
~~~

- **Helper tasks** (\`do_transfer\` above) remove repeated create/start_item/randomize/finish_item code and make derived sequences read like scenarios.
- **Virtual methods and knobs** let a test configure a base sequence once and select behaviour without rewriting it. A derived sequence can call \`super.body()\` to extend rather than replace base stimulus.
- **Avoid deep inheritance chains.** Three levels of sequence inheritance are usually enough; beyond that, composition with child sequences is easier to understand and reuse.

### Layered sequences and sub-sequences

A **layered sequence** starts other sequences inside its \`body()\`. The children run on the same physical sequencer (unless started on another handle), and the parent can sequence, interleave or repeat them.

~~~systemverilog
class write_then_read_seq extends base_bus_seq;
  \`uvm_object_utils(write_then_read_seq)

  function new(string name = "write_then_read_seq");
    super.new(name);
  endfunction

  virtual task body();
    sequential_write_seq wr;
    single_read_seq      rd;

    wr = sequential_write_seq::type_id::create("wr");
    if (!wr.randomize() with { num == 4; base_addr == 32'h2000_0000; })
      \`uvm_fatal("SEQ", "wr randomize failed")
    wr.start(m_sequencer, this);          // child of this sequence, same sequencer

    rd = single_read_seq::type_id::create("rd");
    if (!rd.randomize() with { addr == 32'h2000_0000; })
      \`uvm_fatal("SEQ", "rd randomize failed")
    rd.start(m_sequencer, this);          // runs after wr completes
  endtask
endclass
~~~

- Passing \`this\` as the parent sequence argument makes the child a registered child: it inherits the parent's priority, appears under the parent in sequence paths and is killed if the parent is killed. Starting a child with \`child.start(m_sequencer, this)\` is the explicit equivalent of what the \`uvm_do\` macro does for sub-sequences, except that \`uvm_do\` also passes \`call_pre_post = 0\` and runs parent hooks around the child.
- A child started with \`child.start(m_sequencer)\` (no parent) is an independent root sequence: it gets priority 100, is not killed with the parent and does not appear as a child in hierarchy. Both patterns are valid; passing \`this\` is usually what you want inside a composite sequence.
- Each child sequence instance should be created and started separately. Do not reuse one already-finished child handle concurrently in two forks; create two instances instead. Restarting a finished sequence sequentially works, but its response queue is cleared on each start, so consume responses before restarting.

### Sequence libraries

UVM also provides \`uvm_sequence_library #(REQ, RSP)\`, a sequence that contains a set of registered sequence types (added with \`add_sequence()\` or \`add_sequences()\`) and runs them according to a selection mode configured through \`uvm_sequence_library_cfg\`: random selection, random-cyclic selection, item mode, or a user-defined selection function. Register the library with \`uvm_sequence_library_utils\` and call \`init_sequence_library()\` in its constructor. Sequence libraries are convenient for random regression mixes, but explicit virtual sequences are usually clearer for directed scenarios and bring-up tests. Either way, the library is just a sequence started on a physical sequencer; it does not replace the virtual sequence layer.

## Virtual sequencers and virtual sequences

At block level a single agent and sequencer are often enough. At subsystem or chip level a scenario spans several interfaces: configure registers over APB, send traffic over AXI, wait for a DMA interrupt, respond to a sideband request. A virtual sequence coordinates these activities. It runs on a **virtual sequencer**, which has no driver and exists only to hold handles to the physical sequencers.

### Virtual sequencer

UVM defines \`uvm_virtual_sequencer\` as a typedef alias for \`uvm_sequencer #(uvm_sequence_item)\`. In practice you subclass it (or subclass \`uvm_sequencer\`) and add handles to each physical sequencer:

~~~systemverilog
class sys_virtual_sequencer extends uvm_virtual_sequencer;
  \`uvm_component_utils(sys_virtual_sequencer)

  apb_sequencer apb_sqr;
  axi_sequencer axi_sqr;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
endclass
~~~

- The handles are plain references; the virtual sequencer does not create or own the physical sequencers.
- No driver is connected to the virtual sequencer, and no leaf sequence should send items to it. Its item type parameter is the generic \`uvm_sequence_item\`, so it cannot be used as the target of a typed physical sequence anyway.
- Optional or passive interfaces leave their handle null. Every virtual sequence must check for null before using a handle.

### Wiring in the environment

The environment creates the virtual sequencer during build and assigns physical sequencer handles during connect, after the agents have built their children:

~~~systemverilog
class sys_env extends uvm_env;
  \`uvm_component_utils(sys_env)

  apb_agent            apb_agt;
  axi_agent            axi_agt;
  sys_virtual_sequencer vseqr;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    apb_agt = apb_agent::type_id::create("apb_agt", this);
    axi_agt = axi_agent::type_id::create("axi_agt", this);
    vseqr   = sys_virtual_sequencer::type_id::create("vseqr", this);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    // Only active agents have a sequencer; passive agents expose null sqr
    if (apb_agt.get_is_active() == UVM_ACTIVE)
      vseqr.apb_sqr = apb_agt.sqr;
    if (axi_agt.get_is_active() == UVM_ACTIVE)
      vseqr.axi_sqr = axi_agt.sqr;
  endfunction
endclass
~~~

Alternatively the environment can reach the sequencer through a typed agent handle without querying \`get_is_active()\`, as long as the agent guarantees \`sqr\` is null in passive mode. The important rule is the same: assign handles in connect, not build, and tolerate null handles for passive agents.

### Virtual sequence

A virtual sequence extends \`uvm_sequence\` (the default item type is sufficient) and declares its expected virtual sequencer type with \`uvm_declare_p_sequencer\`:

~~~systemverilog
class base_vseq extends uvm_sequence;
  \`uvm_object_utils(base_vseq)
  \`uvm_declare_p_sequencer(sys_virtual_sequencer)

  function new(string name = "base_vseq");
    super.new(name);
  endfunction
endclass

class smoke_vseq extends base_vseq;
  \`uvm_object_utils(smoke_vseq)

  function new(string name = "smoke_vseq");
    super.new(name);
  endfunction

  virtual task body();
    apb_cfg_seq cfg_seq;
    axi_write_seq wr_seq;
    axi_read_seq  rd_seq;

    if (p_sequencer.apb_sqr == null)
      \`uvm_fatal("VSEQ", "APB agent is passive; configuration cannot be driven")

    cfg_seq = apb_cfg_seq::type_id::create("cfg_seq");
    cfg_seq.start(p_sequencer.apb_sqr);

    if (p_sequencer.axi_sqr == null) begin
      \`uvm_info("VSEQ", "AXI agent is passive; skipping data phase", UVM_LOW)
      return;
    end

    repeat (4) begin
      wr_seq = axi_write_seq::type_id::create("wr_seq");
      wr_seq.start(p_sequencer.axi_sqr);

      rd_seq = axi_read_seq::type_id::create("rd_seq");
      rd_seq.start(p_sequencer.axi_sqr);
    end
  endtask
endclass
~~~

How \`uvm_declare_p_sequencer(sys_virtual_sequencer)\` works: the macro declares a \`sys_virtual_sequencer p_sequencer;\` field and overrides \`m_set_p_sequencer()\`. When the sequence is attached to a sequencer, UVM calls that hook and performs a \`$cast\` from \`m_sequencer\` to the declared type. If the cast fails because the sequence was started on the wrong sequencer type, UVM issues a fatal error with the \`DCLPSQ\` ID. This catches configuration mistakes such as starting a virtual sequence on a physical sequencer or on the wrong virtual sequencer class.

Rules for virtual sequences:

- **Start child sequences on physical sequencer handles**, not on \`p_sequencer\` (the virtual sequencer itself has no driver). \`child.start(p_sequencer.axi_sqr)\` is the standard pattern.
- **Check every optional handle.** Passive agents, disabled interfaces and optional sub-environments leave handles null. Decide explicitly whether a missing handle is fatal, a warning or a reason to skip that phase.
- **Keep leaf sequences reusable.** Leaf sequences should accept their target via \`start()\` and should not know about virtual sequencers. Virtual sequences contain the cross-interface ordering, retry and synchronisation logic.
- **Do not duplicate protocol knowledge.** A virtual sequence should not drive pins or call \`uvm_hdl_force\`. If it needs to wait for a hardware event, subscribe through a monitor, analysis export, event or interrupt sequence instead.
- **Starting the virtual sequence.** The test creates the virtual sequence and starts it on the environment's virtual sequencer inside \`run_phase\` with an objection held. The virtual sequence's own \`p_sequencer\` is the virtual sequencer handle, for example \`vseq.start(env.vseqr)\`.

~~~systemverilog
virtual task run_phase(uvm_phase phase);
  smoke_vseq vseq;
  phase.raise_objection(this);
  vseq = smoke_vseq::type_id::create("vseq");
  vseq.start(env.vseqr);
  #200ns;                    // let outstanding responses and monitors drain
  phase.drop_objection(this);
endtask
~~~

## Parallel coordination: fork, join, events and barriers

Virtual sequences become interesting when interfaces must operate concurrently. Inside a virtual sequence's \`body()\`, normal SystemVerilog concurrency applies to the sequence processes:

~~~systemverilog
virtual task body();
  apb_cfg_seq  cfg_seq;
  axi_write_seq wr_seq;
  axi_read_seq  rd_seq;

  cfg_seq = apb_cfg_seq::type_id::create("cfg_seq");
  cfg_seq.start(p_sequencer.apb_sqr);      // configuration completes first

  fork
    begin : data_thread
      wr_seq = axi_write_seq::type_id::create("wr_seq");
      wr_seq.start(p_sequencer.axi_sqr);
    end
    begin : second_thread
      rd_seq = axi_read_seq::type_id::create("rd_seq");
      rd_seq.start(p_sequencer.axi_sqr);
    end
  join                                   // waits for both threads to finish
endtask
~~~

- **\`fork ... join\`** waits for all forked threads. The virtual sequence returns only when every child sequence completes. If two threads target the same sequencer, their items interleave according to arbitration; the threads themselves run concurrently.
- **\`fork ... join_any\` followed by \`disable fork\`** implements "wait for the first of several events, then stop the rest". Wrap the fork in a named block and use \`disable fork\` carefully; inside a sequence, ensure you do not accidentally kill unrelated child threads by placing the fork inside an isolated task or using process handles.
- **Different sequencers are truly independent.** Two leaf sequences on different physical sequencers can overlap in time because their drivers run concurrently. Sequences on the same sequencer still interleave only at item boundaries; each \`finish_item\` waits for driver completion, so a single sequence cannot pipeline multiple items to the same driver unless it uses the driver's pipelining features or forks independent sequences with appropriate responses.
- **Events for ordering.** \`uvm_event\` provides \`trigger()\`, \`wait_trigger()\` (edge-triggered, waits for the next trigger even if the event was already triggered), \`wait_ptrigger()\` (persistent: returns immediately if already triggered and not reset), \`reset()\`, and \`is_on()\`. Place events in the virtual sequencer or a shared configuration object so both sides reference the same object. The \`uvm_event_pool\` (or \`uvm_event_pool::get_global(name)\`) is useful for testbench-wide synchronisation by name.
- **Barriers for rendezvous.** \`uvm_barrier\` is constructed with a name and a participant threshold; each participant calls \`wait_for()\` and all unblock when the threshold number arrives. \`set_auto_reset(1)\` (default behaviour) resets the barrier after each release so it can be reused for repeated rounds; \`reset()\` forces early release and \`set_threshold()\` changes the participant count. Barriers are ideal for lock-step scenarios such as "do not start the next DMA transfer until both the configuration thread and the data thread reach this point".

~~~systemverilog
class sync_vseq extends base_vseq;
  \`uvm_object_utils(sync_vseq)

  function new(string name = "sync_vseq");
    super.new(name);
  endfunction

  virtual task body();
    uvm_barrier b = new("cfg_done_barrier", 2);

    fork
      begin
        apb_cfg_seq cfg = apb_cfg_seq::type_id::create("cfg");
        cfg.start(p_sequencer.apb_sqr);
        b.wait_for();                     // signal config completion, wait for partner
      end
      begin
        axi_write_seq wr = axi_write_seq::type_id::create("wr");
        b.wait_for();                     // wait until config is done before traffic
        wr.start(p_sequencer.axi_sqr);
      end
    join
  endtask
endclass
~~~

Use coordination deliberately: time-based delays (\`#100ns\`) inside virtual sequences are fragile because they depend on clock frequency and DUT latency. Prefer waiting for a sequence to complete, a monitor transaction, an interrupt sequence, a \`uvm_event\` triggered by a scoreboard, or a barrier shared with a reactive component.

## Sequence debugging and best practices

| Symptom | Likely cause | What to check |
|---|---|---|
| Fatal \`DCLPSQ\` about p_sequencer cast | Sequence started on the wrong sequencer type or on a physical sequencer instead of the virtual sequencer | Print \`seq.get_sequencer().get_full_name()\` and confirm the target type |
| Sequence body seems to hang at \`start_item\` | No driver is connected or driver is stuck; another sequence holds a lock or grab; sequencer arbitration | Check driver connection to \`seq_item_export\`, active locks with sequencer print, and whether the driver calls \`item_done\` |
| Error about no item within a delta after grant | Simulation time consumed between \`start_item\` and \`finish_item\` | Remove delays and blocking waits between the two calls |
| Driver receives stale or wrongly constrained item | Randomization done before \`start_item\`, or item handle reused across iterations while driver still holds it | Use late randomization and create a fresh item per transfer |
| Response overflow errors | Driver responds for every request but sequence never calls \`get_response\`; default queue depth is 8 | Consume responses, increase depth, or enable a response handler |
| Fatal about null sequence_id in driver response | Response was not given \`set_id_info(req)\` | Copy sequence and transaction IDs from the request before sending response |
| Test ends before sequence finishes | No objection held, objection dropped too early, or sequence started after phase ended | Raise objection before start, drop after completion and drain time |
| Simulation never ends | Sequence with automatic objection enabled loops forever, or objection leaked on an error path | Never enable automatic objection on infinite sequences; pair raise/drop carefully |
| Low-priority or high-priority sequence has no effect | Sequencer is in default FIFO mode which ignores priority | Use STRICT_FIFO, STRICT_RANDOM or WEIGHTED arbitration |
| Sequence cannot be started again | Attempt to start a sequence that is still running | Create a new instance or wait for the previous start to return |

Best practices summary:

- Create items and sequences through the factory, and give each child a meaningful instance name for readable logs.
- Keep leaf sequences protocol-focused and virtual sequences scenario-focused. Let tests own configuration, overrides, objections and the choice of virtual sequence.
- Randomize as late as possible (after \`start_item\` returns) and keep all work between \`start_item\` and \`finish_item\` zero-time.
- Prefer explicit handshakes for production sequences; use the short macro forms only when their hidden creation and callbacks are acceptable.
- Always check \`randomize()\` return values and fail loudly with the sequence and item name.
- Consume responses or use a response handler; never let the response queue silently overflow.
- Guard every virtual sequencer handle for null and fail with a clear message when a required agent is passive.
- Release locks on every path, avoid nested locks across interfaces and keep exclusive sections short.
- Use events, barriers or monitor transactions instead of arbitrary delays for cross-interface synchronisation.
- Print sequence names, item summaries and sequencer names when debugging; most sequence issues are visible in the first few log lines once names are known.

## Common beginner mistakes

1. **Calling \`start()\` with no sequencer or on a passive agent's null sequencer.** A sequence cannot run without a sequencer that has a driver behind it. For virtual sequences, ensure the virtual sequencer exists and physical handles were assigned only for active agents; check every handle before calling \`start\`.
2. **Consuming simulation time between \`start_item\` and \`finish_item\`.** The sequencer has already granted the item to this sequence and the driver is waiting. Delays or blocking waits break the protocol handshake, can trigger \`try_next_item\` errors, and block all other sequences. Only zero-time randomization or field assignments belong between the two calls.
3. **Randomizing before \`start_item\`.** Randomizing earlier is legal but moves randomization out of the late-randomization window and can interact badly with sequence state or constraints that become known after grant. The standard pattern is create, \`start_item\`, randomize, \`finish_item\`.
4. **Reusing one item handle for every iteration.** If the driver keeps a reference or processes items with pipelining, mutating the same object for the next item corrupts the previous one. Create a fresh item per transfer with \`type_id::create\`, or at least ensure the driver has completed the previous item before changing fields.
5. **Forgetting to check \`randomize()\` return values.** A failed randomization leaves the item with default or partially randomized fields; the sequence then sends nonsense and the bug surfaces far away. Check the return bit and issue a fatal or error with context.
6. **Assuming the default sequencer arbiter honours priority.** \`UVM_SEQ_ARB_FIFO\` is the default and grants requests in arrival order regardless of priority. Use \`UVM_SEQ_ARB_STRICT_FIFO\` or \`UVM_SEQ_ARB_STRICT_RANDOM\` when the highest priority must win, or \`UVM_SEQ_ARB_WEIGHTED\` when priority should bias random selection.
7. **Using \`grab()\` when \`lock()\` was intended.** A lock waits its turn in arbitration; a grab jumps to the front of the queue and can starve or pre-empt ordinary traffic. Use grab only for genuinely urgent operations such as fault handling, and release it immediately with \`ungrab()\` or \`unlock()\`.
8. **Forgetting to release a lock on an error path.** If a fatal or disable aborts the sequence body while it holds a lock, the sequencer may remain locked or the sequence is killed; either way other sequences hang. Keep lock scope small, avoid returning early while locked, and let sequence kill clean up when needed.
9. **Not copying IDs to a driver response.** A response without \`set_id_info(req)\` has a null sequence ID; the sequencer reports a fatal error. Responses must also carry the right transaction ID if the sequence calls \`get_response(rsp, transaction_id)\`.
10. **Never consuming responses or letting them arrive after the sequence ends.** The default queue holds only 8 responses; overflow drops responses and raises errors. Responses arriving after the sequence finishes are dropped by the sequencer. Consume responses promptly, or enable a response handler, and wait inside \`body()\` for responses the sequence needs.
11. **Trying to send items on a virtual sequencer.** A virtual sequencer has no driver. Leaf sequences must be started on physical sequencer handles stored in \`p_sequencer\`; starting a leaf sequence on the virtual sequencer blocks forever or fails type checks.
12. **Starting a virtual sequence on a physical sequencer.** The \`uvm_declare_p_sequencer\` cast from the physical sequencer to the virtual sequencer type fails with a fatal \`DCLPSQ\` error. Start the virtual sequence on the environment's virtual sequencer handle, and start leaf sequences on the physical handles.
13. **Forgetting \`uvm_declare_p_sequencer\` or casting manually.** Without the macro, \`p_sequencer\` does not exist and you must cast \`m_sequencer\` yourself. The macro provides a checked cast at start time and much clearer errors.
14. **Not raising an objection or dropping it too early.** Run-phase stimulus started without an objection may be killed immediately when the phase ends. Dropping the objection right after starting a sequence without waiting for its \`start()\` to return (or for expected responses and monitor latency) truncates the test. Wait for sequence completion and add drain time if needed.
15. **Enabling automatic phase objection on an infinite sequence.** A sequence whose \`body()\` runs forever with automatic objection enabled never drops the objection, so simulation never ends. Keep infinite monitor-like or reactive sequences under test-managed objections or kill them before dropping the phase.
16. **Relying on \`#delay\` inside virtual sequences for synchronisation.** Fixed delays break when clock periods, DUT latency or test configuration change. Synchronise with sequence completion, events, barriers, interrupts or monitor transactions instead.
17. **Starting the same sequence instance twice concurrently.** UVM reports a fatal \`SEQ_NOT_DONE\` error because a sequence can only be in one running start() at a time. Create separate sequence instances for parallel threads.
18. **Passing the wrong parent sequence to a sub-sequence.** Starting a child with \`child.start(m_sequencer)\` makes it an independent root with priority 100 that is not killed with the parent. Pass \`this\` as the second argument when the child should be owned by the parent sequence.

## Practice exercises

### Exercise 1: Item, sequence and driver handshake with responses

Build a bus interface (clock, reset, request/acknowledge handshake) and a registered \`bus_item\` with address, data, write and response fields. Implement \`bus_driver\` and \`bus_sequencer\`, and a \`write_read_seq\` that sends 8 writes followed by 8 reads, using explicit \`start_item\` / \`finish_item\` calls and printing each returned response with \`get_response\`. The driver should echo read data from a small associative-array memory, set \`resp\` to 0 on success or 2 on an unmapped address, and return the response using \`item_done(rsp)\`.

(a) Confirm all 8 read responses return with the expected data and transaction IDs match in order.
(b) Change the sequence to send all 8 reads without calling \`get_response\`, and observe the response queue overflow errors after the eighth response.
(c) Enable \`use_response_handler(1)\` and override \`response_handler\` in the sequence to count responses instead of queuing them; confirm no overflow errors occur.
(d) Start a second sequence in parallel on the same sequencer and confirm both sequences complete without corrupting each other's items.

Hint: in the driver, call \`rsp.set_id_info(req)\` before \`item_done(rsp)\`. In the sequence, use \`get_response(rsp)\` inside the loop for part (a), and remove it or replace with a handler for parts (b) and (c). Check \`randomize()\` return values everywhere.

**Worked solution outline:** The item registers with \`uvm_object_utils_begin/end\` including fields; the sequencer is \`uvm_sequencer #(bus_item)\`; the driver gets an item with \`get_next_item\`, drives it across the interface (waiting for acknowledge), builds a response with \`set_id_info(req)\`, and calls \`item_done(rsp)\`. In part (a), eight writes then eight reads each call \`get_response\` immediately after \`finish_item\`, so the queue stays near empty; read data matches the memory model and the response count is 8. In part (b), skipping \`get_response\` lets 8 responses fill the default queue; the 9th call to \`item_done(rsp)\` exceeds depth 8, producing a UVM error and dropping the response. In part (c), \`use_response_handler(1)\` before starting the sequence routes each response to \`response_handler\`; the override counts them (cast to \`bus_item\`) and no queue is used. In part (d), two forked sequences each create distinct item objects and receive their own responses because the sequencer routes by sequence ID; the test's objection lasts until both \`start()\` calls return.

### Exercise 2: Priority, arbitration, locks and grab

Using the testbench from Exercise 1, create three sequences: a long background \`stream_seq\` that sends 20 random transfers, an \`atomic_rmw_seq\` that performs a read-modify-write pair, and an \`urgent_seq\` that sends a single high-priority write. Experiment with the sequencer configured first as \`UVM_SEQ_ARB_FIFO\` and then as \`UVM_SEQ_ARB_STRICT_FIFO\`. Fork the background and atomic sequences simultaneously, with the urgent sequence started after a short delay with a high priority. Compare the transaction order observed by a monitor (or log prints) with and without \`lock()\` in the atomic sequence, and with and without \`grab()\` in the urgent sequence. Finally, record what happens when the urgent sequence uses \`grab()\` while the atomic sequence holds a lock.

Hint: log an item tag (for example the low bits of the address) so you can identify which sequence produced each transfer. Remember that FIFO arbitration ignores priority, and that \`lock()\` waits for earlier requests and existing owners before it is granted. To observe the effect of a lock, insert a deliberate wait between the read and write inside \`atomic_rmw_seq\` while holding the lock, and confirm no background transfer lands between them.

**Worked solution outline:** With FIFO, the background sequence's requests and the atomic sequence's requests are served in arrival order regardless of priority; the urgent sequence waits until it reaches the head of the queue unless it grabs. With STRICT_FIFO, the urgent sequence's high priority lets it win the next arbitration once it is waiting, but it cannot interrupt an item already in flight or a lock already held. Without \`lock()\`, the atomic sequence's read and write can be separated by background writes, breaking read-modify-write semantics. With \`lock()\`, background sequences block while the atomic sequence holds the lock, so the pair is contiguous; background resumes after \`unlock()\`. An urgent \`grab()\` jumps ahead of waiting requests but still cannot take the sequencer while the atomic sequence holds its lock; once the lock is released, the grab is granted before the waiting FIFO/STRICT requests and then released with \`ungrab()\`. Returning the sequencer to FIFO shows priority no longer matters.

### Exercise 3: Virtual sequence across two interfaces with event coordination and passive handling

Extend the testbench with a second simple configuration interface (for example a register write interface with its own agent and sequencer). Add an AXI-like data interface agent. Build a virtual sequencer holding both physical sequencer handles, wire them in the environment's connect phase only for active agents, and write a virtual sequence that: (a) runs three configuration register writes on the configuration interface; (b) then runs four write/read pairs on the data interface; (c) uses a \`uvm_barrier\` or \`uvm_event\` so two parallel data threads start their traffic only after the other is ready; and (d) is launched from a test's \`run_phase\` with an objection. Then reconfigure the data agent as passive, install a module-level responder that produces handshakes, and modify the virtual sequence to detect the null data sequencer and skip the data phase while still running configuration writes.

Hint: define a typed base virtual sequence with \`uvm_declare_p_sequencer\` and put null checks in the top virtual sequence. For the barrier, create one \`uvm_barrier\` object with threshold 2 and have each thread call \`wait_for()\` before its main loop. For passive mode, remember the passive agent creates no driver and leaves its \`sqr\` handle null, so the environment must guard assignment and the sequence must guard use.

**Worked solution outline:** The environment builds both agents and the virtual sequencer, then in connect assigns the configuration sequencer handle always (config agent active) and the data sequencer handle only when the data agent is active. The virtual sequence extends a base class with \`uvm_declare_p_sequencer(sys_virtual_sequencer)\`; it checks both handles, starts a configuration sequence on the configuration sequencer, then forks two data sequences on the data sequencer after both threads pass a shared barrier, and joins them. The test raises an objection, starts the virtual sequence on the virtual sequencer, waits for it to complete (plus optional drain), and drops the objection. In active mode the monitor/scoreboard sees the configuration writes and data transfers, and no barrier deadlock occurs. In passive mode the data sequencer handle is null, the sequence logs a message and skips the data phase, configuration still completes, and the simulation exits cleanly with no null-handle crash and no driver contention on the data interface.

## Summary

- **Sequence items** are factory-registered, non-component transaction objects extending \`uvm_sequence_item\`. They carry fields, constraints, sequence IDs and transaction IDs; driver responses must copy those IDs with \`set_id_info(req)\`.
- **Sequences** extend \`uvm_sequence #(REQ, RSP)\` and implement \`body()\`. \`start(sequencer, parent_sequence, this_priority, call_pre_post)\` runs pre_start, optionally pre_body, body, optionally post_body and post_start, transitioning through the documented sequence states. A sequence can be restarted after finishing or being stopped, and \`kill()\` terminates it without running post_body/post_start.
- **Explicit sending** is \`start_item(req)\` (wait for grant and pre_do), zero-time randomization and field edits, then \`finish_item(req)\` (mid_do, send request, wait for item_done, post_do). Never consume simulation time between start_item and finish_item. The \`uvm_do\` macro family performs create/randomize/send in one call, with variants for constraints, priorities, targeting another sequencer and sending pre-created objects; explicit code is preferable for production sequences.
- **Arbitration** is controlled per sequencer: FIFO (default), RANDOM, WEIGHTED, STRICT_FIFO, STRICT_RANDOM and USER. Only strict and weighted modes use priority; root sequences default to priority 100 and children inherit their parent's priority. \`lock()\` arbitrates normally for exclusive access; \`grab()\` jumps to the front of the queue; both must be released.
- **Responses** return via \`item_done(rsp)\`, \`put_response(rsp)\` or the driver \`rsp_port\` / sequencer \`rsp_export\` path. The sequencer routes by sequence ID to the sequence's response queue (default depth 8) or to a response handler if enabled. Sequences consume responses with \`get_response\` (optionally by transaction ID); overflow and late responses cause errors or dropped responses.
- **Reuse** comes from derived sequences with helper tasks and knobs, from layered sequences that start child sequences with \`child.start(m_sequencer, this)\`, and optionally from sequence libraries. Children started with \`this\` inherit priority and are killed with the parent.
- **Virtual sequencers** hold physical sequencer handles; they have no driver. Environments assign those handles in connect_phase, guarding passive agents. **Virtual sequences** use \`uvm_declare_p_sequencer\` for a checked cast and start leaf sequences on the physical handles, never on the virtual sequencer.
- **Concurrency** uses fork/join for parallel child sequences, \`uvm_event\` for edge or persistent notifications and \`uvm_barrier\` for rendezvous. Avoid fixed delays for synchronisation.
- **Objections** are usually owned by the test: raise before starting stimulus, wait for sequences and drain time, then drop. In UVM 1.2, automatic phase objection is opt-in via \`set_automatic_phase_objection(1)\` with \`set_starting_phase()\`; never enable it on an infinite sequence.

## Interview questions & answers

**Q1. What is the difference between a sequence, a sequence item, a sequencer and a driver?** **A:** A sequence item is the transaction object carrying one request or response. A sequence is a generator that creates items and sends them in a defined order, implementing \`body()\`. A sequencer arbitrates between sequences requesting to send items and forwards granted items to the driver. A driver pulls items from the sequencer and translates them into pin-level protocol activity over simulation time. Sequences and items are \`uvm_object\`s; sequencers and drivers are \`uvm_component\`s.

**Q2. Walk through what happens during \`start_item\` and \`finish_item\`.** **A:** \`start_item(item)\` checks that the item is valid and not a sequence, determines the target sequencer (item, explicit argument or sequence's sequencer), attaches item context, calls \`wait_for_grant()\` on the sequencer which blocks until arbitration grants this sequence, and then calls \`pre_do(1)\`. Between \`start_item\` and \`finish_item\` the sequence must only perform zero-time work such as randomizing or modifying the item. \`finish_item(item)\` calls \`mid_do(item)\`, sends the item to the sequencer with \`send_request()\`, blocks in \`wait_for_item_done()\` until the driver calls \`item_done()\` (or equivalent), then calls \`post_do(item)\`.

**Q3. Describe the sequence lifecycle callbacks and when each runs.** **A:** \`start()\` sets context, checks state, assigns priority (root default 100, child inherits parent), clears the response queue, registers with the sequencer, and transitions to pre-start. If automatic phase objection is enabled, it raises the objection. It calls \`pre_start()\`, then if \`call_pre_post\` is 1 calls \`pre_body()\`; parent hooks \`pre_do(0)\` and \`mid_do(this)\` run if there is a parent; then \`body()\` executes. After body, \`post_do\` runs on the parent, then \`post_body()\` if \`call_pre_post\` is 1, then \`post_start()\`, then the automatic objection drops, then the state becomes \`UVM_FINISHED\`. For items, the per-item hooks are \`pre_do(1)\`, \`mid_do(item)\`, \`post_do(item)\` on the sequence (or parent sequence) around each item.

**Q4. Why must \`randomize()\` happen between \`start_item\` and \`finish_item\`?** **A:** This is late randomization: the sequencer grants the sequence access only when it reaches the front of arbitration, and randomization after the grant can depend on the latest state and constraints at the moment the item is actually sent. It also allows the item to be modified after randomization before it is handed to the driver. No simulation time may be consumed between the calls because the driver is waiting for the item immediately after the grant.

**Q5. Compare explicit handshakes with the \`uvm_do\` macros.** **A:** The macros expand create, \`start_item\`, randomize and \`finish_item\` (or sub-sequence start) into one line, with variants for inline constraints, priorities and alternate sequencers. They are concise but hide control flow, may reuse an existing handle instead of creating a new one, and make error checking less explicit. Explicit handshakes show every step, allow computing fields from randomized values, and are easier to debug. For sub-sequences, \`uvm_do\` starts the child with \`call_pre_post=0\` and invokes parent hooks around the child body.

**Q6. Explain the sequencer arbitration modes and how priority is used.** **A:** FIFO (default) grants the earliest request, ignoring priority. RANDOM chooses uniformly among waiting requests. WEIGHTED chooses randomly using each request's priority as a weight. STRICT_FIFO selects among the highest-priority waiting requests and grants the earliest of those. STRICT_RANDOM selects randomly among the highest-priority waiting requests. USER calls the sequencer's \`user_priority_arbitration()\` with the available indices. Root sequences default to priority 100, children inherit or may be given explicit priorities; only strict and weighted modes use priority.

**Q7. What is the difference between \`lock()\` and \`grab()\`?** **A:** Both request exclusive access to a sequencer until \`unlock()\` / \`ungrab()\`. A lock request is arbitrated like a normal request: it is granted after earlier requests complete and when no other lock or grab blocks it. A grab request is placed at the front of the arbitration queue and is arbitrated before all other requests, so it is granted as soon as no other grab or lock prevents it. Use lock for atomic multi-item operations and grab for urgent pre-emption; both block other sequences on that sequencer until released.

**Q8. How does a driver return a response to the sequence and how does the sequence receive it?** **A:** The driver creates a response object, populates result fields, and calls \`rsp.set_id_info(req)\` to copy the request's sequence and transaction IDs. It can then call \`seq_item_port.item_done(rsp)\` to complete the request and return the response, call \`seq_item_port.put_response(rsp)\` for pipelined or multiple responses, or connect \`drv.rsp_port\` to \`sqr.rsp_export\` and write through the analysis port. The sequencer looks up the originating sequence by sequence ID and either calls its \`response_handler\` (if \`use_response_handler(1)\`) or queues the response. The sequence calls \`get_response(rsp)\` for FIFO order or \`get_response(rsp, transaction_id)\` to match a specific transaction.

**Q9. What happens if responses are not consumed, and what controls exist?** **A:** The sequence response queue has a default depth of 8. If more responses arrive than are consumed, new responses overflow, are dropped and an error is reported unless \`set_response_queue_error_report_disabled(1)\` is set. The depth can be changed with \`set_response_queue_depth()\`. The clean solutions are to consume responses promptly, use a response handler via \`use_response_handler(1)\` and \`response_handler()\`, or ensure the driver does not send responses for sequences that do not need them. Responses arriving after the sequence ends are dropped with an informational message.

**Q10. How do you reuse and layer sequences?** **A:** Put common mechanics in a base sequence with helper tasks (for one transfer) and configuration knobs or virtual methods; derived sequences override knobs or \`body()\` to create specific scenarios and may call \`super.body()\`. Layered sequences create and start child sequences inside \`body()\`, typically with \`child.start(m_sequencer, this)\` so the child inherits priority and is owned by the parent. Sequence libraries can run a registered mix of sequences under a selection mode, but virtual sequences are typically clearer for directed cross-interface scenarios.

**Q11. What is a virtual sequencer and what does a virtual sequence do?** **A:** A virtual sequencer is a sequencer with no driver that holds handles to physical sequencers in the environment; UVM provides \`uvm_virtual_sequencer\` as an alias of \`uvm_sequencer #(uvm_sequence_item)\`. A virtual sequence is an ordinary sequence started on the virtual sequencer that coordinates multi-interface stimulus by creating leaf sequences and starting them on the physical sequencer handles. It uses \`uvm_declare_p_sequencer\` for a typed, checked cast to the virtual sequencer class and must never send leaf items to the virtual sequencer itself.

**Q12. How are physical sequencer handles given to the virtual sequencer, and what about passive agents?** **A:** The environment creates the virtual sequencer in build_phase and assigns physical sequencer handles during connect_phase, after agents have built their children. Passive agents create only a monitor and have a null sequencer handle (or no sequencer), so the environment guards assignments with \`get_is_active() == UVM_ACTIVE\` or a null check. Virtual sequences check every handle before starting a child sequence and decide whether a missing interface is fatal, a warning or a phase to skip.

**Q13. How do you coordinate parallel sequences across interfaces?** **A:** Inside a virtual sequence, use \`fork ... join\` to run child sequences concurrently; each child starts on its own physical sequencer handle so drivers operate in parallel. Use \`uvm_event\` (trigger / wait_trigger / wait_ptrigger) or \`uvm_barrier\` (threshold, wait_for) to synchronise stages between threads, or trigger events from monitors/scoreboards when hardware conditions occur. Avoid fixed delays and ensure exceptions or early exits do not leave forked threads hanging.

**Q14. How should objections be managed when starting sequences?** **A:** The simplest and clearest pattern is for the test to raise an objection on the run-time phase before starting a virtual sequence, wait for the virtual sequence (and any expected responses or drain time) to complete, then drop the objection. Sequences started explicitly do not raise objections by default in UVM 1.2. A sequence can opt in with \`set_starting_phase()\` and \`set_automatic_phase_objection(1)\`, causing an objection to be raised before pre_start and dropped after post_start (or on kill), but that must never be used on a sequence that runs forever.

**Q15. How do you debug a sequence that hangs waiting for arbitration or data?** **A.** Check the sequencer and driver connection first: is \`drv.seq_item_port\` connected to \`sqr.seq_item_export\`, is the agent active, was the sequence started on the right sequencer, and does the driver call \`item_done()\` / \`item_done(rsp)\` after every item? Print the sequencer's state (locks, arbitration queue) to see whether another sequence holds a lock or grab. Verify no simulation time is consumed between \`start_item\` and \`finish_item\`, and check the sequence's state with \`get_sequence_state()\`. At the phase level, confirm an objection is held; at the response level, check IDs and queue depth. Clear logs with full sequence names and item summaries usually identify the layer quickly.

**Q16. What is \`starting_phase\` in UVM 1.2 and how has objection automation changed?** **A:** \`starting_phase\` records the phase a sequence belongs to. In UVM 1.2 use \`set_starting_phase()\` and \`get_starting_phase()\`; directly writing the deprecated public \`starting_phase\` variable produces warnings. Automatic objection raising is opt-in: \`set_automatic_phase_objection(1)\` causes the sequence to raise an objection on its starting phase before \`pre_start\` and drop it after \`post_start\` (or when killed). It is disabled by default, so ordinary sequences rely on the test or virtual sequence to manage objections.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide*, 2014 - sequence and sequencer concepts, virtual sequences, objections and testbench architecture.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference Implementation* - \`uvm_sequence_item\`, \`uvm_sequence\`, \`uvm_sequence_base\`, \`uvm_sequencer_base\`, \`uvm_sequencer_param_base\`, response routing and macro definitions.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Class Reference* - \`uvm_sequence::start/get_response\`, \`uvm_sequence_base::start_item/finish_item/lock/grab\`, \`uvm_sequencer_base::set_arbitration\`, \`uvm_event\` and \`uvm_barrier\`.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - layered stimulus, sequences, virtual sequencers, arbitration and response handling.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['uvm-phases', 'uvm-sequencer', 'uvm-driver', 'factory-configuration', 'uvm-agents-environment'],
      outcomes: [
        'Define reusable factory-registered sequence items with constraints, IDs and debug output',
        'Explain the full sequence lifecycle, states and callback order including call_pre_post and kill semantics',
        'Implement item transmission with explicit start_item/randomize/finish_item and explain the grant and send handshake',
        'Compare explicit sending with the uvm_do macro family and choose appropriately',
        'Configure arbitration modes and priorities and use lock/grab correctly for atomic operations',
        'Return responses from drivers with proper IDs and consume them with get_response or response handlers without overflow',
        'Build derived, layered and sub-sequences and understand parent/child ownership and priority inheritance',
        'Construct virtual sequencers and virtual sequences that coordinate multiple physical agents with checked p_sequencer casts',
        'Synchronise concurrent sequences using fork/join, uvm_event and uvm_barrier',
        'Manage objections and starting_phase correctly and diagnose common sequence hangs, casts, responses and priority issues'
      ],
      glossary: [
        { term: 'Sequence item', definition: 'A uvm_sequence_item-derived transaction object holding one request or response, created by sequences and consumed by drivers.' },
        { term: 'Sequence', definition: 'A uvm_sequence-derived generator with a body() task that creates, randomizes and sends items through a sequencer.' },
        { term: 'Sequencer', definition: 'A component that arbitrates between sequences requesting to send items and forwards granted items to the driver.' },
        { term: 'Grant', definition: 'Permission from the sequencer to a sequence to send its item, obtained inside start_item via wait_for_grant.' },
        { term: 'Late randomization', definition: 'Randomizing an item after start_item has returned the grant and before finish_item, so constraints apply at the moment of transmission.' },
        { term: 'Arbitration mode', definition: 'The rule a sequencer uses to choose among waiting requests: FIFO, RANDOM, WEIGHTED, STRICT_FIFO, STRICT_RANDOM or USER.' },
        { term: 'Lock and grab', definition: 'Sequence operations that obtain exclusive access to a sequencer; lock waits its turn in arbitration, while grab jumps to the front of the queue.' },
        { term: 'Response queue', definition: 'A per-sequence queue (default depth 8) holding driver responses until the sequence consumes them with get_response.' },
        { term: 'Virtual sequencer', definition: 'A sequencer with no driver that holds handles to physical sequencers, used by virtual sequences to coordinate multiple agents.' },
        { term: 'Virtual sequence', definition: 'A sequence started on a virtual sequencer that starts leaf sequences on physical sequencers and coordinates multi-interface scenarios.' },
        { term: 'p_sequencer', definition: 'A typed handle declared by uvm_declare_p_sequencer that casts m_sequencer to the expected sequencer class with a fatal check on failure.' },
        { term: 'uvm_barrier', definition: 'A reusable synchronisation object with a participant threshold; threads calling wait_for() unblock when the threshold is reached.' }
      ],
      quiz: [
        {
          id: 'sequences-virtual-sequences-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which explicit call sequence correctly sends one randomized item through a sequencer?',
          options: [
            'randomize the item, start_item(item), finish_item(item)',
            'start_item(item), randomize the item (zero time), finish_item(item)',
            'start_item(item), #10ns, randomize the item, finish_item(item)',
            'finish_item(item), randomize the item, start_item(item)'
          ],
          answer: 1,
          explanation: 'Explicit sending is create, start_item (waits for grant and runs pre_do), zero-time randomization/field edits, finish_item (mid_do, send request, wait for item_done, post_do). Delays between start_item and finish_item break the handshake.'
        },
        {
          id: 'sequences-virtual-sequences-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A sequencer is configured with UVM_SEQ_ARB_STRICT_FIFO. Sequence A has priority 100 and has been waiting; sequence B has priority 500 and requests the sequencer later while A is still waiting. No lock or grab is held. Which sequence is granted next?',
          options: [
            'A, because FIFO always serves the earliest request regardless of priority',
            'B, because strict arbitration selects among the highest-priority waiting requests before considering arrival order',
            'Neither; UVM reports an error for conflicting priorities',
            'A first, then B immediately without waiting for A to complete its item'
          ],
          answer: 1,
          explanation: 'STRICT_FIFO first restricts to waiting requests at the highest priority (B at 500) and grants the earliest among those. FIFO (non-strict) would ignore priority and serve A first; strict modes always let higher priority win when it is already waiting.'
        },
        {
          id: 'sequences-virtual-sequences-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which statement about virtual sequencers and virtual sequences is correct?',
          options: [
            'A virtual sequencer needs its own driver that translates virtual items onto pins',
            'A virtual sequence sends leaf items to the virtual sequencer, which forwards them to every physical sequencer',
            'A virtual sequencer holds handles to physical sequencers and has no driver; a virtual sequence starts leaf sequences on those physical handles',
            'A virtual sequence must extend uvm_sequence #(uvm_sequence_item) and cannot use uvm_declare_p_sequencer'
          ],
          answer: 2,
          explanation: 'Virtual sequencers contain only physical sequencer handles and receive no driver. Virtual sequences coordinate by starting leaf sequences on physical handles. uvm_declare_p_sequencer is the standard way to obtain a typed p_sequencer handle in a virtual sequence.'
        },
        {
          id: 'sequences-virtual-sequences-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A driver response must carry the originating request sequence and transaction IDs (typically via rsp.set_id_info(req)) so the sequencer can route it to the correct sequence and get_response can match it.',
          answer: 'True',
          explanation: 'The sequencer looks up the originating sequence by sequence_id and reports a fatal error if sequence_id is null. The transaction_id is used when get_response is called with a specific transaction_id.'
        },
        {
          id: 'sequences-virtual-sequences-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain the complete lifecycle of a sequence started with seq.start(sequencer), including callback order, priority default, response queue handling and objection ownership in UVM 1.2. Then describe how a virtual sequence would coordinate a configuration interface and a data interface.',
          answer: 'start() calls set_item_context, rejects an already-running sequence, sets priority (root default 100, child inherits parent unless explicit), clears the response queue, resets IDs and registers with the sequencer. It then runs: optional automatic phase objection raise if enabled (default off); pre_start; pre_body if call_pre_post=1; parent pre_do(0)/mid_do(this) if a parent exists; body; parent post_do(this); post_body if call_pre_post=1; post_start; optional automatic objection drop; cleanup and state UVM_FINISHED. States include UVM_CREATED, PRE_START, PRE_BODY, BODY, ENDED, POST_BODY, POST_START, STOPPED (on kill) and FINISHED. For coordination, the env builds a virtual sequencer holding config_sqr and data_sqr handles assigned in connect for active agents. A virtual sequence uses uvm_declare_p_sequencer for the virtual sequencer type, checks handles for null, starts a configuration sequence on p_sequencer.config_sqr and waits for it to complete, then forks data sequences on p_sequencer.data_sqr (using fork/join, events or a barrier to synchronize stages as needed). The test raises an objection before starting the virtual sequence on env.vseqr, waits for completion and drain time, then drops the objection. Leaf sequences never run on the virtual sequencer, and passive agents with null sequencer handles are skipped or reported according to policy.',
          explanation: 'Covers start()/pre_start/pre_body/body/post_body/post_start order, priority default, response queue clear, automatic objection opt-in, and virtual sequencer/virtual sequence coordination.'
        }
      ],
      labs: [
        {
          id: 'sequences-virtual-sequences-lab1',
          title: 'Item, driver, responses and queue overflow experiment',
          prompt: 'Implement bus_item (addr, data, write, resp), bus_sequencer, bus_driver and bus_if. The driver maintains a small associative-array memory, echoes read data, sets resp=0 on success and resp=2 on unmapped addresses, and returns responses with set_id_info(req) and item_done(rsp). Write write_read_seq using explicit start_item/randomize/finish_item to send 8 writes then 8 reads, print each response from get_response. Then: (a) run a variant that never calls get_response and observe overflow errors; (b) add use_response_handler(1) and override response_handler to count responses; (c) fork two sequences on the same sequencer and confirm both complete with correct data and no item corruption.',
          expectedOutcome: 'Explicit handshake run completes 8 writes and 8 reads with read data matching written values and responses carrying correct transaction IDs; no-response run reports queue overflow after 8 queued responses and drops later ones; response-handler run counts all responses with no overflow; parallel sequences both complete and each receives its own responses.',
          solutionOutline: 'Define registered classes in a package and connect driver.seq_item_port to sequencer.seq_item_export. Sequence creates fresh item per transfer, calls start_item, randomizes with constraints, sets fields, calls finish_item; driver get_next_item, drives handshake, builds rsp, set_id_info(req), populates fields, item_done(rsp). For part (a) remove get_response from read loop so responses accumulate; 9th response overflows depth 8 producing UVM_ERROR. For part (b) call use_response_handler(1) before start, override response_handler(uvm_sequence_item response) to cast to bus_item and increment counters. For part (c) fork two sequence instances started on same sequencer within test objection; each creates its own items so no shared handle mutation, sequencer routes responses by sequence_id.',
          rubric: [
            { criterion: 'Registered bus_item, sequencer, driver and interface with correct get_next_item/item_done handshake', weight: 25 },
            { criterion: 'Explicit start_item/zero-time-randomize/finish_item sequence sends writes/reads and gets correct responses', weight: 25 },
            { criterion: 'Response construction uses set_id_info and correct data/status mapping', weight: 20 },
            { criterion: 'Overflow experiment and response-handler solution both implemented with observed differences', weight: 20 },
            { criterion: 'Parallel sequences complete without item aliasing or ID mix-ups', weight: 10 }
          ],
          tool: 'Any IEEE 1800-2017 simulator with UVM 1.2 library'
        },
        {
          id: 'sequences-virtual-sequences-lab2',
          title: 'Virtual sequence coordinating configuration and data agents with synchronization',
          prompt: 'Create two interfaces: a configuration register interface (with config_agent, config_sequencer, config_driver, monitor) and a data interface (with data_agent, data_sequencer, data_driver, monitor). Build a virtual sequencer holding both sequencer handles and an environment that assigns them in connect_phase only when each agent is active. Write a base virtual sequence using uvm_declare_p_sequencer, and a top virtual sequence that: runs 3 configuration writes on the config sequencer; then forks two data threads that both synchronize on a shared uvm_barrier before performing 4 write/read pairs; logs a clear message and skips the data phase when the data sequencer is passive/null while still completing configuration. Launch the top virtual sequence from a test run_phase with objections. Also implement the uvm_do macro version of one short sequence and compare it with the explicit version.',
          expectedOutcome: 'Active run: configuration writes execute first; barrier releases both data threads; data sequences complete 4 write/read pairs; monitors/scoreboard observe all transfers; test exits cleanly when the virtual sequence completes. Passive data run: configuration completes, virtual sequence logs skip, no null handle crash. The uvm_do variant produces the same transaction pattern as its explicit equivalent and the comparison explains macro expansion and hidden creation semantics.',
          solutionOutline: 'Define two agents as in earlier lessons with active/passive build logic and sqr null in passive mode. Env builds agents and sys_virtual_sequencer, connects physical sqr handles guarded by active mode. Base vseq extends uvm_sequence with uvm_declare_p_sequencer(sys_virtual_sequencer). Top vseq body starts cfg sequence on p_sequencer.cfg_sqr, checks p_sequencer.data_sqr for null, creates uvm_barrier with threshold 2, forks two threads each calling b.wait_for() then starting data sequences on p_sequencer.data_sqr, joins them. Test raises objection, creates and starts vseq on env.vseqr, waits optional drain, drops objection. For passive run configure data agent passive and install responder if monitoring activity is desired. Explicit sequence and uvm_do variant should generate identical addresses/data when constraints match; note uvm_do creates/randomizes/sends in one call and can reuse existing handle.',
          rubric: [
            { criterion: 'Two agents with active/passive behavior and correct drivers/monitors/sequencers', weight: 20 },
            { criterion: 'Virtual sequencer and environment connect-phase handle wiring with null safety', weight: 20 },
            { criterion: 'Typed virtual sequence with uvm_declare_p_sequencer runs config then data phases in order', weight: 20 },
            { criterion: 'Barrier-based parallel data threads synchronize and complete 4 write/read pairs', weight: 20 },
            { criterion: 'Passive data mode skips cleanly and explicit versus uvm_do comparison is correct', weight: 20 }
          ],
          tool: 'Any IEEE 1800-2017 simulator with UVM 1.2 library'
        }
      ],
      examples: [
        {
          id: 'sequences-virtual-sequences-ex1',
          title: 'Single-agent sequence with explicit handshakes, responses and virtual sequence coordination',
          language: 'uvm',
          notes: 'Combines a registered bus_item, a sequence using start_item/randomize/finish_item with get_response, a driver returning responses via item_done(rsp), and a virtual sequence that starts leaf sequences on physical sequencer handles. Compile with an interface and top module that sets the virtual interface via uvm_config_db before run_test().',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Sequence sends items with correct fields, driver returns responses with matching transaction IDs, get_response prints expected read data, and virtual sequence runs configuration then data phases without p_sequencer cast errors.'
        }
      ],
      references: [
        { title: 'Universal Verification Methodology (UVM) 1.2 User Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Reference Implementation', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Class Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' }
      ],
      sources: [
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-29', usage: 'link' },
        { url: 'https://ieeexplore.ieee.org/document/8299595', licence: 'IEEE 1800-2017 standard (paraphrased, cited only)', accessed: '2026-12-29', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-29',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['uvm', 'sequence', 'sequence-item', 'sequencer', 'virtual-sequence', 'virtual-sequencer', 'arbitration', 'lock-grab', 'response', 'objections']
    }
  },
];
