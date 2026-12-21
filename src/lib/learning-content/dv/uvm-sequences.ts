import type { LearningTopic } from '../types';

export const dvUvmSequencesTopics: LearningTopic[] = [
  {
    slug: 'sequences-virtual-sequences',
    name: 'Sequences & Virtual Sequences',
    difficulty: 'advanced',
    estimatedMinutes: 34,
    summary: 'Layered stimulus generation: sequence items, lifecycle callbacks, start_item/finish_item vs the uvm_do macros, derived and layered sequences, virtual sequencers, and multi-agent virtual sequences.',
    keyConcepts: [
      'uvm_sequence_item & uvm_sequence #(REQ, RSP)',
      'sequence lifecycle & call_pre_post',
      'start_item / finish_item vs uvm_do macros',
      'layered & derived sequences',
      'virtual sequencer & virtual sequences',
      'parallel coordination (fork/join, uvm_event)',
      'starting_phase & objections',
    ],
    body: `## Overview

UVM separates **what** stimulus is sent from **how** it is driven on the pins. Sequences describe which transactions to generate and in what order; sequencers arbitrate; drivers apply timing. As testbenches grow, simple single-interface sequences are composed into **virtual sequences** that coordinate multiple agents — configure over APB, stream data over AXI, wait for an interrupt, then shut down.

~~~text
                    virtual_sequencer (no driver)
                    ┌──────────────┬────────────────┐
                    │ apb_sqr ─────┼──▶ apb_driver  │   configure DUT
                    │ axi_sqr ─────┼──▶ axi_driver  │   data traffic
                    └──────────────┴────────────────┘
                              ▲
                    virtual sequence: starts cfg_seq on apb_sqr,
                    then forks data_seq + irq wait across agents
~~~

## Learning objectives

- Define reusable sequence items with fields, factory registration, \`convert2string()\` and copy/compare callbacks.
- Explain the sequence lifecycle and the difference between \`start_item\` / \`finish_item\` and the \`uvm_do\` macro family.
- Build derived sequences and layered sequences that reuse stimulus without copy-paste.
- Create a virtual sequencer, connect it in the environment, and write virtual sequences that coordinate several agents.
- Run sequences sequentially and in parallel, synchronize them with \`uvm_event\` / \`uvm_barrier\`, and manage objections correctly.
- Diagnose the common failure modes: wrong sequencer, p_sequencer cast failure, responses never consumed, objections dropped too early.

## Sequence items

A **sequence item** is a transaction object: the unit of stimulus or response. It extends \`uvm_sequence_item\` (which extends \`uvm_transaction\` → \`uvm_object\`). Items are created by sequences, randomised, sent through the sequencer, and sometimes modified or returned by drivers.

~~~verilog
class bus_item extends uvm_sequence_item;
  rand bit [31:0] addr;
  rand bit [31:0] data;
  rand bit        write;
  rand bit [3:0]  id;
  rand bit [2:0]  size;
  bit [1:0]       resp;             // filled by driver/monitor; not random
  bit             is_error;         // test knob for error injection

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

- **Register with the factory** using \`uvm_object_utils\` (or the \`_begin/_end\` form). Field macros automatically implement \`copy\`, \`compare\`, \`print\`, \`pack\`, \`record\` for the listed fields. For large items or performance-critical code, many teams replace field macros with manual \`do_copy\`, \`do_compare\`, \`do_print\` and \`convert2string\` — both are valid; just be consistent.
- **\`UVM_NOCOMPARE\`** excludes a field (like \`resp\` set late or a timestamp) from the auto-generated \`compare()\`.
- **Sequences and items are \`uvm_object\`s, not components** — they have no \`build_phase\`/\`connect_phase\` and are created with \`type_id::create("name")\` (no parent).
- **Responses** are also items: if a driver returns read data, the same class (or a dedicated \`bus_rsp\`) is used, usually with \`uvm_object_utils\` registered.

## Sequences and their lifecycle

A **sequence** extends \`uvm_sequence #(REQ, RSP)\` (defaults: \`REQ = uvm_sequence_item\`, \`RSP = REQ\`). It generates items in its \`body()\` task and is executed by calling \`start(sequencer)\`:

~~~verilog
class write_burst_seq extends uvm_sequence #(bus_item);
  \`uvm_object_utils(write_burst_seq)

  rand int unsigned num_items = 4;
  rand bit [31:0]   base_addr = 32'h1000_0000;

  function new(string name = "write_burst_seq");
    super.new(name);
  endfunction

  virtual task body();
    repeat (num_items) begin
      bus_item req = bus_item::type_id::create("req");
      start_item(req);
      if (!req.randomize() with { write == 1; size == 2; })
        \`uvm_fatal("SEQ", "Failed to randomize bus_item")
      req.addr = base_addr + 4 * (req.get_inst_id() % num_items);  // deterministic field
      finish_item(req);
    end
  endtask
endclass
~~~

Running it from a test or another sequence:

~~~verilog
write_burst_seq seq = write_burst_seq::type_id::create("seq");
if (!seq.randomize() with { num_items == 8; })
  \`uvm_fatal("TEST", "seq randomize failed")
seq.start(env.agent.sqr);                  // blocks until body() completes
~~~

### Lifecycle and callbacks

\`seq.start(sequencer, parent_sequence = null, this_priority = -1, call_pre_post = 1)\` executes:

1. **\`pre_start()\`** — called once before anything else (even with \`call_pre_post = 0\`). In UVM 1.2, the default implementation raises an objection on \`starting_phase\` if one has been set.
2. If \`call_pre_post\` is 1 (default): **\`pre_body()\`** — called before \`body()\`.
3. **\`body()\`** — your stimulus; the only method you must implement.
4. If \`call_pre_post\` is 1: **\`post_body()\`** — called after \`body()\`.
5. **\`post_start()\`** — called once after everything; the default drops the objection raised in \`pre_start()\`.

**\`starting_phase\`**: if you want the sequence itself to control simulation time, set \`seq.set_starting_phase(phase)\` (or pass the phase via \`start\` in UVM 1.1 style) before starting it from a runtime phase. For most tests it is simpler and clearer to raise/drop objections in the test's \`main_phase\` and let \`seq.start()\` block until \`body()\` finishes. Whichever style you choose, use only one — raising objections in both the test and the sequence double-counts and can keep the test alive longer than intended.

**\`get_sequencer()\` / \`m_sequencer\`**: inside a sequence, \`m_sequencer\` is the sequencer passed to \`start()\`. \`uvm_declare_p_sequencer(TYPE)\` declares a typed handle \`p_sequencer\` that is assigned by casting \`m_sequencer\` to \`TYPE\` when the sequence starts; access sequencer-specific members (like \`p_sequencer.apb_sqr\` on a virtual sequencer) through it.

## Sending items: explicit handshake vs \`uvm_do\` macros

### Explicit (recommended)

~~~verilog
bus_item req = bus_item::type_id::create("req");
start_item(req);                                  // wait for arbitration grant
if (!req.randomize() with { addr inside {[32'h2000:32'h2FFF]}; })
  \`uvm_fatal("SEQ", "randomize failed")
finish_item(req);                                 // send and wait for item_done()
~~~

### The \`uvm_do\` macro family

The UVM sequence macros expand into create + \`start_item\` + randomize + \`finish_item\` combinations:

| Macro | What it does |
|---|---|
| \`uvm_do(item)\` | create, \`start_item\`, randomize, \`finish_item\` |
| \`uvm_do_with(item, { constraints })\` | same as \`uvm_do\` with inline constraints |
| \`uvm_do_on(item, sequencer)\` | \`uvm_do\` but targeted at a specific sequencer (item or sub-sequence) |
| \`uvm_do_on_with(item, sequencer, { constraints })\` | \`uvm_do_on\` with inline constraints |
| \`uvm_create(item)\` | create the item only |
| \`uvm_send(item)\` | \`start_item\` + \`finish_item\` on an already-created item |
| \`uvm_rand_send(item)\` / \`uvm_rand_send_with(item, { constraints })\` | \`start_item\`, randomize, \`finish_item\` |

~~~verilog
// Compact macro form — still common in legacy code
\`uvm_do_on_with(req, p_sequencer.axi_sqr, { write == 1; size == 2; })
~~~

Why explicit is preferred in new code:

- **Readable control flow** — no hidden create/randomize steps; easier to set fields between \`start_item\` and \`finish_item\`, or to check \`randomize()\` failures.
- **Declared handles** — the macro declares variables in the enclosing scope, which can shadow names and generate confusing compile errors.
- **Late randomisation** — explicit code shows exactly what is randomized after the arbitration grant.
- **UVM 1.2+ style** — Accellera documentation and most verification style guides recommend the explicit API.

## Derived sequences and layered sequences

### Derived sequences (reuse via inheritance)

~~~verilog
class write_burst_seq extends uvm_sequence #(bus_item);
  \`uvm_object_utils(write_burst_seq)
  rand int unsigned num_items = 4;
  rand bit [31:0]   base_addr = 32'h1000_0000;

  function new(string name = "write_burst_seq"); super.new(name); endfunction

  virtual task body();
    repeat (num_items) begin
      bus_item req = bus_item::type_id::create("req");
      start_item(req);
      if (!req.randomize() with { write == 1; size == 2; })
        \`uvm_fatal("SEQ", "randomize failed")
      req.addr = base_addr + 4 * req_counter;   // uses a class field
      finish_item(req);
    end
  endtask

  protected int unsigned req_counter;
endclass

// Error-injection variant adds a knob without touching the base class
class error_burst_seq extends write_burst_seq;
  \`uvm_object_utils(error_burst_seq)
  rand int unsigned error_every = 4;

  function new(string name = "error_burst_seq"); super.new(name); endfunction

  virtual task body();
    for (int i = 0; i < num_items; i++) begin
      bus_item req = bus_item::type_id::create("req");
      start_item(req);
      if (!req.randomize() with { write == 1; })
        \`uvm_fatal("SEQ", "randomize failed")
      req.addr = base_addr + 4 * i;
      req.is_error = ((i + 1) % error_every == 0);
      finish_item(req);
    end
  endtask
endclass
~~~

- Keep \`body()\` virtual and call \`super.body()\` if a derived sequence only augments the base behaviour.
- Modify the example above: if the base \`body()\` is used by the derived class, avoid duplicating the loop — add virtual hooks (e.g., \`virtual function void configure_item(bus_item req, int idx);\`) that derived classes override. That keeps one loop and one source of truth.
- Sequence-level \`rand\` fields (like \`num_items\`, \`base_addr\`) are randomized before \`start()\` with inline constraints: \`seq.randomize() with { num_items == 16; }\`.

### Layered sequences (sequences starting sequences)

A sequence can create and start another sequence on its own sequencer (\`subseq.start(m_sequencer)\`) or on a specific sequencer (\`subseq.start(p_sequencer.other_sqr)\`):

~~~verilog
class rw_pair_seq extends uvm_sequence #(bus_item);
  \`uvm_object_utils(rw_pair_seq)
  rand bit [31:0] addr = 32'h100;

  function new(string name = "rw_pair_seq"); super.new(name); endfunction

  virtual task body();
    write_one_seq wr = write_one_seq::type_id::create("wr");
    read_one_seq  rd = read_one_seq::type_id::create("rd");
    if (!wr.randomize() with { addr == local::addr; }) \`uvm_fatal("SEQ", "wr rand failed")
    if (!rd.randomize() with { addr == local::addr; }) \`uvm_fatal("SEQ", "rd rand failed")
    wr.start(m_sequencer);
    rd.start(m_sequencer);
  endtask
endclass
~~~

- **\`local::addr\`** in an inline constraint refers to the field of the enclosing sequence; without \`local::\`, \`addr\` would refer to the sub-sequence's own \`addr\` field. This is a very common constraint-scoping bug.
- Layered sequences are the basis of **virtual sequences** across agents. They also let you build a library of reusable protocol operations (single write, single read, burst, reset sequence) and compose tests from them.

## Virtual sequencers and virtual sequences

A **virtual sequence** coordinates stimulus across multiple agents. It does not generate its own items (or rarely); it starts sub-sequences on the real sequencers of each agent, controlling ordering, parallelism and data dependencies.

~~~text
                 ┌──────────────────────────────┐
                 │        virtual_sequencer     │  (uvm_sequencer, no driver)
                 │  apb_sqr : apb_sequencer     │
                 │  axi_sqr : bus_sequencer     │
                 │  cfg     : env_cfg           │
                 └──────────────┬───────────────┘
                                │ started on
                 ┌──────────────▼───────────────┐
                 │       virtual sequence       │
                 │  cfg_seq.start(apb_sqr)      │
                 │  fork data_seq.start(axi_sqr)│
                 │       wait_irq_seq.start(..) │
                 └──────────────────────────────┘
~~~

### Virtual sequencer

~~~verilog
class virtual_sequencer extends uvm_sequencer;
  \`uvm_component_utils(virtual_sequencer)

  apb_sequencer apb_sqr;
  bus_sequencer axi_sqr;
  env_config    cfg;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
endclass
~~~

The environment creates it in \`build_phase\` and fills the handles in \`connect_phase\`:

~~~verilog
virtual_sequencer vsqr;

function void build_phase(uvm_phase phase);
  super.build_phase(phase);
  vsqr = virtual_sequencer::type_id::create("vsqr", this);
endfunction

function void connect_phase(uvm_phase phase);
  super.connect_phase(phase);
  vsqr.apb_sqr = apb_agent.sqr;
  vsqr.axi_sqr = axi_agent.sqr;
  vsqr.cfg     = cfg;
endfunction
~~~

- The virtual sequencer is a **\`uvm_sequencer\` with no driver**. Never send items to it (no \`start_item\` on it) — \`finish_item\` would wait forever for a driver that doesn't exist.
- Alternatively, a virtual sequence can hold the agent sequencer handles (or a config object) directly, assigned by the test, and start with \`vseq.start(null)\`. The virtual sequencer approach centralises the handles and supports \`p_sequencer\` casts; both are valid, but pick one convention per testbench.

### Virtual sequence

~~~verilog
class smoke_vseq extends uvm_sequence;
  \`uvm_object_utils(smoke_vseq)
  \`uvm_declare_p_sequencer(virtual_sequencer)

  function new(string name = "smoke_vseq");
    super.new(name);
  endfunction

  virtual task body();
    apb_cfg_seq  cfg_seq;
    axi_data_seq data_seq;
    irq_wait_seq irq_seq;

    // 1. Configure the DUT over APB (sequential)
    cfg_seq = apb_cfg_seq::type_id::create("cfg_seq");
    if (!cfg_seq.randomize() with { mode == 2; })
      \`uvm_fatal("VSEQ", "cfg_seq randomize failed")
    cfg_seq.start(p_sequencer.apb_sqr);

    // 2. Run data traffic on AXI and wait for an interrupt in parallel
    data_seq = axi_data_seq::type_id::create("data_seq");
    irq_seq  = irq_wait_seq::type_id::create("irq_seq");
    fork
      data_seq.start(p_sequencer.axi_sqr);
      irq_seq.start(p_sequencer.axi_sqr);   // or another sequencer / event-based wait
    join

    // 3. Quiesce with a final status read
    begin
      apb_status_seq st = apb_status_seq::type_id::create("st");
      st.start(p_sequencer.apb_sqr);
    end
  endtask
endclass
~~~

- **\`uvm_declare_p_sequencer(virtual_sequencer)\`** creates the \`p_sequencer\` handle and casts \`m_sequencer\` to the declared type. The virtual sequence must be started on the matching \`virtual_sequencer\` instance (e.g., \`vseq.start(env.vsqr)\` in the test), otherwise the cast fails with a fatal.
- **\`uvm_sequence\` without parameters** is fine for virtual sequences (default item type \`uvm_sequence_item\`), since they start other sequences rather than sending items themselves. Some teams define \`typedef uvm_sequence #(uvm_sequence_item) base_vseq;\`.
- **Sequential vs parallel**: plain calls run one after another; \`fork ... join\` runs sub-sequences concurrently; \`fork ... join_any\` + \`disable fork\` implements timeouts and "first response wins" behaviour (for example: wait for either the interrupt sequence or a 10,000-cycle watchdog).
- **Data sharing between sub-sequences**: pass values through sequence fields — e.g., have \`cfg_seq\` store the programmed base address; start a later sequence with \`with { base_addr == cfg_seq.base_addr; }\`. Using the virtual sequencer's \`cfg\` object is another common route.
- **Be careful with \`fork ... join\` and objections**: if the test drops its objection while forked sequences are still running, they are killed mid-transaction. The test raises an objection around \`vseq.start()\` and drops only after it returns (i.e., after all forked threads have joined, or after \`disable fork\`).

### Synchronisation primitives across sequences

| Mechanism | Use |
|---|---|
| \`fork ... join\` / \`join_any\` | Run sub-sequences in parallel; combine with \`disable fork\` for timeouts |
| \`uvm_event\` (via \`uvm_event_pool::get_global("ev")\`) | Signal between sequences/components: one calls \`trigger()\`, another \`wait_trigger()\` or \`wait_ptrigger()\` |
| \`uvm_barrier\` | N processes wait until all arrive, then proceed together |
| \`lock()\` / \`grab()\` | Reserve a sequencer for an atomic group of items |
| \`wait (condition)\` on sequencer/config fields | Simple flag-based coordination (e.g., \`wait (p_sequencer.cfg.pll_locked)\`) |

~~~verilog
// Producer sequence
uvm_event ev = uvm_event_pool::get_global("phy_ready");
// ... start training sequence ...
ev.trigger();

// Consumer sequence (started later or in parallel)
uvm_event ev = uvm_event_pool::get_global("phy_ready");
ev.wait_trigger();          // blocks until triggered (edge)
~~~

Global events are convenient but invisible in the topology; keep names documented and prefer virtual-sequencer coordination when ordering matters.

### Timeouts and watchdogs

A virtual sequence should never wait forever for an event that a buggy DUT may never produce:

~~~verilog
fork
  begin : wait_irq
    irq_seq.start(p_sequencer.axi_sqr);
  end
  begin : timeout
    repeat (10_000) @(posedge p_sequencer.cfg.clk);
    \`uvm_error("VSEQ", "Timed out waiting for interrupt after 10,000 cycles")
  end
join_any
disable fork;
~~~

\`disable fork\` kills the remaining branch. Note that killing a sequence blocked inside \`finish_item\` leaves the driver's request/response state to be cleaned up — the driver has already called \`item_done\` for the interrupted item only if it completed; when the timeout fires, a driver still waiting on the DUT is fine (it will complete the hardware transfer), but do not reuse the same sequencer until it is free, and make sure the test is marked failed so the hung DUT is investigated.

## Worked example: multi-agent flow

Scenario: a DUT with an APB control port and an AXI stream data port. The test must program the length register, enable the engine, send 16 beats, wait for an interrupt, read the status register and check the count.

~~~verilog
class full_flow_vseq extends uvm_sequence;
  \`uvm_object_utils(full_flow_vseq)
  \`uvm_declare_p_sequencer(virtual_sequencer)

  rand int unsigned num_beats = 16;

  function new(string name = "full_flow_vseq");
    super.new(name);
  endfunction

  virtual task body();
    // 1. Program length via APB
    begin
      apb_write_seq wr_len = apb_write_seq::type_id::create("wr_len");
      if (!wr_len.randomize() with { addr == 32'h04; data == num_beats; })
        \`uvm_fatal("VSEQ", "wr_len randomize failed")
      wr_len.start(p_sequencer.apb_sqr);
    end

    // 2. Enable the engine
    begin
      apb_write_seq wr_en = apb_write_seq::type_id::create("wr_en");
      if (!wr_en.randomize() with { addr == 32'h00; data == 32'h1; })
        \`uvm_fatal("VSEQ", "wr_en randomize failed")
      wr_en.start(p_sequencer.apb_sqr);
    end

    // 3. Send beats on the stream agent and wait for IRQ in parallel
    begin
      stream_burst_seq burst = stream_burst_seq::type_id::create("burst");
      apb_wait_irq_seq irq   = apb_wait_irq_seq::type_id::create("irq");
      if (!burst.randomize() with { beats == num_beats; })
        \`uvm_fatal("VSEQ", "burst randomize failed")
      fork
        burst.start(p_sequencer.stream_sqr);
        irq.start(p_sequencer.apb_sqr);
      join
    end

    // 4. Read status and verify the completed count
    begin
      apb_read_seq st = apb_read_seq::type_id::create("st");
      if (!st.randomize() with { addr == 32'h08; })
        \`uvm_fatal("VSEQ", "st randomize failed")
      st.start(p_sequencer.apb_sqr);
      if (st.rdata !== num_beats)
        \`uvm_error("VSEQ", $sformatf("Expected count=%0d, status read 0x%08h", num_beats, st.rdata))
    end
  endtask
endclass
~~~

Observations:

- Each sub-sequence is **typed and configured** with inline constraints using \`local::\` only where needed (here field names are distinct so plain names are unambiguous within the inline constraint).
- The interrupt wait runs in parallel with the data burst so the sequence doesn't deadlock if the interrupt fires before all beats are sent.
- The status read uses a sub-sequence that stores its result in a field (\`st.rdata\`), which the virtual sequence later checks. A virtual sequence reading back results from sub-sequences must access fields the sub-sequence populated — document those fields.

## Common pitfalls

- **Starting a virtual sequence on an agent sequencer** (or an agent sequence on the virtual sequencer) — \`p_sequencer\` casts fail or items hang with no driver.
- **Forgetting \`local::\` in inline constraints** — a constraint silently refers to the sub-sequence's field and leaves the intended outer value unconstrained.
- **Using \`start_item\` in a virtual sequence** — there is no driver on the virtual sequencer; \`finish_item\` blocks forever.
- **Starting sub-sequences after the test drops its objection** — forked threads are killed mid-transaction; keep the objection raised until the virtual sequence returns.
- **Sharing one sequence object across concurrent threads** — sequence state (\`m_sequencer\`, response queue, item counters) is per object; create a distinct sequence instance per thread.
- **Not consuming responses** when the driver sends them — response-queue overflow halts simulation; add \`get_response()\` or a response handler in the sequence.
- **Calling \`start()\` without randomizing the sequence's \`rand\` fields** — defaults are used silently; call \`seq.randomize()\` (with constraints) and check the return value.
- **Using \`uvm_do\` macros with undeclared variables** — the macro declares a local handle; later code referencing a differently-scoped handle fails to compile or shadows a class member.
- **Putting \`body()\`-level delays in a sequence expected to run concurrently** — \`#delay\` blocks are not synchronised to the agent's clock; use \`@(posedge clk)\` via a virtual interface or let the driver apply timing.
- **Derived sequence overrides that forget \`super.body()\`** — base functionality silently disappears.
- **Timeout \`disable fork\` killing the driver's handshake** — after a timeout, the sequencer may still be waiting for the driver; keep the failure visible and avoid reusing the sequencer in the same test phase.

## Interview questions & answers

**Q1. What is the difference between a sequence and a sequence item?** 
A: A sequence item (\`uvm_sequence_item\`) is a data object representing one transaction. A sequence (\`uvm_sequence #(REQ, RSP)\`) is a process that creates, configures/randomizes and sends one or more items via a sequencer, and may also start sub-sequences.

**Q2. What are \`pre_start\`, \`pre_body\`, \`post_body\` and \`post_start\`?** 
A: Callbacks around a sequence's execution. \`pre_start\`/\`post_start\` always run around \`start()\`; \`pre_body\`/\`post_body\` run around \`body()\` only when \`call_pre_post\` is 1 (the default). They are used for setup/cleanup and, in UVM 1.2, \`pre_start\`/\`post_start\` raise/drop objections if \`starting_phase\` is set.

**Q3. What does \`uvm_declare_p_sequencer(virtual_sequencer)\` do?** 
A: It declares a handle \`p_sequencer\` of the given sequencer type and casts the sequence's \`m_sequencer\` to it when the sequence starts, so the sequence can access the virtual sequencer's sub-sequencer handles (e.g., \`p_sequencer.apb_sqr\`). A type mismatch causes a fatal cast error.

**Q4. Why is a virtual sequencer used, and does it need a driver?** 
A: A virtual sequencer centralises handles to several real agent sequencers (and often a config object) so virtual sequences can start sub-sequences on the right agents without hard-coded hierarchical paths. It has no driver and never carries items — only sub-sequences are started on the real sequencers.

**Q5. What is a virtual sequence and why is it needed?** 
A: A sequence that coordinates stimulus across multiple agents/sequencers (sequential or parallel), for example configuring a DUT over APB, sending traffic on AXI, and waiting for an interrupt. It is needed because a single agent's sequence can only reach its own sequencer; cross-interface scenarios require a higher-level orchestrator.

**Q6. Compare \`start_item\`/\`finish_item\` with \`uvm_do\`.** 
A: \`start_item\` waits for an arbitration grant; the sequence then randomizes/fills the item, and \`finish_item\` sends it and waits for the driver's \`item_done()\`. \`uvm_do(item)\` is a macro that performs create, \`start_item\`, randomize and \`finish_item\` in one statement; explicit calls are preferred for readability, error checking and field assignment between grant and send.

**Q7. How do you get a value from one sub-sequence to another in a virtual sequence?** 
A: Store the value in a field of the sub-sequence object after it completes (e.g., \`cfg_seq.base_addr\`), or pass shared handles/config objects through the virtual sequencer. Later sequences are started with inline constraints referencing those values (use \`local::\` where names collide).

**Q8. Why would a virtual sequence deadlock when waiting for an interrupt?** 
A: If the interrupt wait is sequential after a data burst that never finishes (driver hung or DUT waiting for the interrupt to be serviced), or the wait sequence is started on the wrong sequencer. Run producer and waiter in parallel with \`fork\` and add a timeout watchdog so a bug produces an error rather than a hang.

## Practice tasks

1. Create a \`bus_item\` with \`rand\` fields and constraints (alignment, ranges), a \`single_write_seq\` and a \`burst_read_seq\`; run them on a sequencer and inspect the transaction flow in the log.
2. Write a derived \`error_seq\` that extends the burst sequence and injects one error per N items using a virtual hook instead of duplicating \`body()\`.
3. Build a virtual sequencer for two agents and a virtual sequence that configures agent A, then runs traffic on agents A and B in parallel with \`fork ... join\`, followed by a status read on A.
4. Add a watchdog to the parallel block: if the data sequence doesn't finish within 5,000 clock cycles, report \`uvm_error\` and disable the fork.
5. Use a \`uvm_barrier\` to start three parallel sequences at the same simulation time.

## References & further reading

- IEEE 1800.2-2020 UVM Standard — \`uvm_sequence\`, \`uvm_sequence_item\`, \`uvm_sequence_base\`, \`uvm_sequencer_base\`.
- Accellera UVM 1.2 User Guide — Chapter 5 (Sequences), Chapter 6 (Sequence items and macros).
- *The UVM Primer* (Ray Salemi) — chapters on sequences, virtual sequences and test composition.
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapter 11 (Sequences and virtual sequences).
- Verification Academy — \"UVM Sequences\", \"Virtual Sequences\" and \"Sequence Library\" sessions.
`,
  },
];
