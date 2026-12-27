import type { LearningTopic } from '../types';

export const dvTlMAnalysisCommunicationTopics: LearningTopic[] = [
  {
    slug: 'tlm-analysis-communication',
    name: 'TLM Analysis Communication',
    difficulty: 'intermediate',
    estimatedMinutes: 60,
    summary: 'How UVM components broadcast transactions without being wired to each other: analysis ports, exports and imps, multiple-analysis-imp components with uvm_analysis_imp_decl, uvm_subscriber, uvm_tlm_analysis_fifo buffering, clone discipline, and where TLM 1.0 and TLM 2.0 fit alongside the analysis path.',
    keyConcepts: [
      'Why analysis communication is a broadcast, not a pull or request/response',
      'uvm_analysis_port write() semantics and subscriber call order',
      'The port / export / imp hierarchy and legal connection rules',
      'uvm_analysis_imp #(T, IMP) and the write() contract',
      'uvm_analysis_imp_decl suffixes for components with several analysis inputs',
      'uvm_subscriber and its analysis_export handle',
      'uvm_tlm_analysis_fifo as an unbounded buffer between producer and consumer',
      'Clone discipline when one transaction handle is broadcast to many subscribers',
      'TLM 1.0 put/get/peek ports and TLM 2.0 generic payload compared with analysis ports'
    ],
    body: `## Overview

A UVM monitor observes pins and reconstructs transactions. Several other components usually want those transactions: a scoreboard to check them, a coverage collector to sample them, a protocol checker, maybe a trace logger. The monitor should not know or care who those components are. If it held direct handles to each one, every new subscriber would mean editing the monitor, and the monitor could not be reused in another environment.

**TLM analysis communication** solves this with a broadcast: the monitor owns an \`uvm_analysis_port #(T)\` and calls \`ap.write(txn)\`. Every component connected to that port receives the same call through its own analysis implementation (\`imp\`), in the form of a \`write(txn)\` function. The producer knows only its port; the consumers know only their imp; the environment wires them together in \`connect_phase\`.

That sounds simple, and at the level of one monitor and one scoreboard it is. The subtle parts are the ones that cause real testbench bugs:

- Analysis ports are **not** pull ports, and imps are **not** pull interfaces. A common misreading is that the consumer "pulls" transactions from a producer. In UVM's TLM1 analysis layer both sides are push: the producer always initiates \`write()\`.
- \`write()\` is a **function**. The producer does not wait for the consumer to finish processing the data — it cannot block, because functions cannot consume time. Every subscriber's \`write()\` runs to completion before the producer's \`write()\` call returns, but no subscriber can call \`#delay\`, \`wait\` or a blocking task inside it.
- All subscribers receive the **same object handle**, not copies. A subscriber that stores the transaction for later comparison must clone it, or it will observe the monitor's next reuse of the object.
- A component that needs transactions from two different monitors needs either two differently named imps (created with \`\` \`uvm_analysis_imp_decl \`\` and the \`write_<suffix>()\` methods) or a FIFO that decouples the producer's timing from the consumer's.

This lesson covers the analysis API precisely, then places it in context against TLM 1.0's put/get/peek ports and TLM 2.0's generic payload.

## What you'll learn

- Describe the difference between a broadcast analysis port and a point-to-point TLM port.
- Declare \`uvm_analysis_port #(T)\` in a monitor and call \`write()\` correctly.
- Implement a consumer with \`uvm_analysis_imp #(T, IMP)\` and the \`write(T t)\` function.
- Expose analysis traffic through hierarchy with \`uvm_analysis_export\`.
- Handle several analysis inputs in one component using \`uvm_analysis_imp_decl\` and suffixed \`write_*\` methods.
- Derive from \`uvm_subscriber #(T)\` for the standard subscriber pattern.
- Connect producers and buffered consumers with \`uvm_tlm_analysis_fifo\` and read it with blocking and non-blocking calls.
- Explain why stored transactions must be cloned and modify a subscriber so it does not mutate shared data.
- Identify when TLM 1.0 put/get/peek or TLM 2.0 generic payload is the right tool instead of an analysis port.

## Getting the most out of this lesson

Keep one question in mind for every connection: **who owns the imp?** Every analysis connection terminates at exactly one \`imp\` inside the consumer component, and every producer holds a \`port\`. Exports are only pass-throughs that forward transactions up or down a component hierarchy. When you read the code examples, trace the call path monitor → port → (export →) imp → consumer's \`write()\`, and ask at which point a transaction is copied. If you can answer those two things — where the imp lives and where the copy happens — the rest of UVM's analysis layer follows naturally.

## The analysis broadcast model

### The three roles

| Role | Class | Lives in | What it does | Typical name |
|---|---|---|---|---|
| Initiator | \`uvm_analysis_port #(T)\` | Producer (monitor, driver, agent) | Broadcasts \`write(t)\` to every connected target | \`ap\` |
| Pass-through | \`uvm_analysis_export #(T)\` | Wrapper (agent, sub-environment) | Forwards broadcasts between parent and child | \`ap\` or \`analysis_export\` |
| Terminator | \`uvm_analysis_imp #(T, IMP)\` | Consumer (scoreboard, coverage collector, FIFO) | Calls the consumer's \`write()\` | \`imp\` or \`analysis_export\` |

An analysis port can be connected to **any number** of imps and exports. \`uvm_analysis_port\` is created with \`UVM_UNBOUNDED_CONNECTIONS\`, so there is no one-to-one limit. When \`write(t)\` is called on the port, UVM iterates over every connected interface in connection order and calls its \`write(t)\`. That is the whole mechanism: broadcast, by handle, synchronously, in zero time.

~~~systemverilog
class bus_monitor extends uvm_monitor;
  \`uvm_component_utils(bus_monitor)

  virtual bus_if vif;
  uvm_analysis_port #(bus_txn) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    ap = new("ap", this);            // created in build_phase, not in new()
    if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "bus_monitor: virtual interface not set")
  endfunction

  task run_phase(uvm_phase phase);
    bus_txn txn;
    forever begin
      @(posedge vif.clk);
      if (vif.valid && vif.ready) begin
        txn = bus_txn::type_id::create("txn");
        txn.addr  = vif.addr;
        txn.data  = vif.data;
        txn.write = vif.write;
        ap.write(txn);               // broadcast this handle to all subscribers
      end
    end
  endtask
endclass
~~~

Two observations about that code:

1. The monitor creates a **fresh** \`bus_txn\` for every observed transfer. That is the recommended discipline, because subscribers receive the same handle and some will keep it. If the monitor instead reused one object and overwrote its fields next cycle, every scoreboard entry would point at the same mutated object.
2. \`ap.write(txn)\` is a function call. Even if three subscribers are connected, control returns to the monitor only after all three \`write()\` implementations have returned. None of them can consume time.

### The consumer side: uvm_analysis_imp

The consumer implements the analysis interface with an imp port. \`uvm_analysis_imp\` takes **two** parameters: the transaction type and the implementing component type.

~~~systemverilog
class bus_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(bus_scoreboard)

  uvm_analysis_imp #(bus_txn, bus_scoreboard) imp;   // T, IMP

  bus_txn expected[$];

  function new(string name, uvm_component parent);
    super.new(name, parent);
    imp = new("imp", this);          // the imp is created in new(), or build_phase
  endfunction

  // The imp calls THIS function when the connected monitor writes.
  function void write(bus_txn t);
    bus_txn copy;
    $cast(copy, t.clone());          // keep a copy, not the monitor's handle
    expected.push_back(copy);
  endfunction
endclass
~~~

Key facts to lock down:

- The method is named \`write\` and it is a **function** with one argument of type \`T\`. Its signature must match exactly; \`uvm_analysis_imp\` calls \`m_imp.write(t)\`.
- The reference notes that the implementation should not modify the object passed to it. Because all subscribers share the handle, a subscriber that changes \`t.addr\` alters what later subscribers see. If a subscriber needs to annotate a transaction, it should clone first.
- \`uvm_analysis_imp\` is a terminal. You do not connect an imp to another port; the imp connects upward to the port or export that feeds it.
- The consumer's \`write\` may call other functions, queue operations, covergroup sampling, and non-blocking variable assignments. It may not contain timing controls or call tasks.

### Wiring producer to consumer

Connections are made in \`connect_phase\`, after every component has been built. Both sides must already exist.

~~~systemverilog
class bus_env extends uvm_env;
  \`uvm_component_utils(bus_env)

  bus_monitor    mon;
  bus_scoreboard sb;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    mon = bus_monitor::type_id::create("mon", this);
    sb  = bus_scoreboard::type_id::create("sb", this);
  endfunction

  function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    mon.ap.connect(sb.imp);          // port -> imp
  endfunction
endclass
~~~

The order of arguments on \`connect()\` matters: the **initiator** (port or export) calls \`connect()\` with the **target** (export or imp) as its argument. \`sb.imp.connect(mon.ap)\` is a backwards connection and UVM will report a connection error.

### Legal connections

| From (left of \`.connect()\` ) | To (argument of \`.connect()\`) | Allowed? | Typical use |
|---|---|---|---|
| port | imp | Yes | Monitor to scoreboard |
| port | export | Yes | Monitor port in an agent to the agent's outward export |
| export | imp | Yes | Agent export to scoreboard imp in the parent environment |
| export | export | Yes | Hierarchical forwarding through nested wrappers |
| imp | anything | No | Imp is a terminal |
| port | port | No | Connect through an export/imp, not port to port |
| export | port | No | Same: the child port should connect to the parent's export |

\`uvm_analysis_port #(T)\` is parameterised by the transaction type. Both sides of a connection must use compatible types; UVM checks the type at connect time and reports a mismatch if the imp expects a different class.

> **Quick check:** A scoreboard calls \`mon.ap.connect(sb.imp)\`, and the monitor's \`ap\` is declared as \`uvm_analysis_port #(bus_txn)\` while \`sb.imp\` is \`uvm_analysis_imp #(bus_txn, bus_scoreboard)\`. Does the direction of that call work? **Answer:** No. \`mon.ap\` is the initiator and must be on the left: \`mon.ap.connect(sb.imp)\`. Also, the connection must be made in \`connect_phase\`, when both \`mon.ap\` and \`sb.imp\` have been constructed.

> **Quick check:** The monitor calls \`ap.write(txn)\` and then immediately changes \`txn.data\`. A subscriber that pushed \`txn\` into a queue five lines later compares old data. What is wrong? **Answer:** The subscriber stored the shared handle instead of a clone. Either the subscriber clones in \`write()\`, or the monitor allocates a new transaction per observation (best: do both).

## Multiple analysis inputs: uvm_analysis_imp_decl

A scoreboard for a bus with requests and responses often observes two streams: one monitor publishes requests (or writes) and another publishes responses (or reads). Both arrive as the same transaction type. If the scoreboard had only one \`write(T t)\` method, it could not tell which stream a transaction came from.

The standard solution is the macro \`\` \`uvm_analysis_imp_decl \`\` with a **suffix**. It declares a new imp class whose write method is renamed from \`write\` to \`write_<suffix>\`, and whose constructor calls the component's method of that name.

~~~systemverilog
// Declare two imp flavours at file scope, before the class that uses them.
\`uvm_analysis_imp_decl(_req)
\`uvm_analysis_imp_decl(_rsp)

class bus_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(bus_scoreboard)

  uvm_analysis_imp_req #(bus_txn, bus_scoreboard) req_imp;
  uvm_analysis_imp_rsp #(bus_txn, bus_scoreboard) rsp_imp;

  bus_txn pending[$];

  function new(string name, uvm_component parent);
    super.new(name, parent);
    req_imp = new("req_imp", this);
    rsp_imp = new("rsp_imp", this);
  endfunction

  function void write_req(bus_txn t);
    bus_txn c;
    $cast(c, t.clone());
    pending.push_back(c);
  endfunction

  function void write_rsp(bus_txn t);
    bus_txn exp;
    if (pending.size() == 0) begin
      \`uvm_error("UNEXP", $sformatf("response with no request: %s", t.convert2string()))
      return;
    end
    exp = pending.pop_front();
    if (exp.addr !== t.addr || exp.data !== t.data)
      \`uvm_error("MISMATCH", $sformatf("exp %s got %s", exp.convert2string(), t.convert2string()))
  endfunction
endclass
~~~

The wiring is ordinary: the request monitor connects to \`sb.req_imp\` and the response monitor connects to \`sb.rsp_imp\`.

Three practical details:

- \`\` \`uvm_analysis_imp_decl(_req) \`\` expands to a class \`uvm_analysis_imp_req #(T, IMP)\` whose \`write()\` calls \`m_imp.write_req(t)\`. The name you use in the imp declaration is the macro name with the suffix appended.
- The suffix must be a legal identifier fragment starting with an underscore to avoid visual ambiguity (\`_req\`, \`_rsp\`, \`_apb\`). A suffix like \`_a\` and \`_ab\` does not clash, but keep suffixes distinct prefixes of each other's names to stay readable.
- Declare the macro once at package or compilation-unit scope, not inside the class. Declaring it twice with the same suffix produces duplicate class definitions at compile time.

> **Quick check:** A coverage collector needs transactions from an APB monitor and an AXI monitor in one component. It already has \`uvm_analysis_imp #(bus_txn, cov)\` and a \`write\` function for the shared bus. What changes? **Answer:** Replace the unnamed imp with suffixed imps declared by \`\` \`uvm_analysis_imp_decl(_apb) \`\` and \`\` \`uvm_analysis_imp_decl(_axi) \`\` (or reuse the existing one for one of the streams), rename \`write\` to \`write_apb\`, add \`write_axi\`, and connect each monitor to its own imp.

## uvm_subscriber: the standard consumer base class

Many consumers only receive transactions and sample them into a covergroup or compare them. \`uvm_subscriber #(T)\` packages the common shape: it is a \`uvm_component\` that already contains an analysis imp called \`analysis_export\`, plus a pure virtual \`write(T t)\` that the subclass must implement.

~~~systemverilog
class bus_cov_collector extends uvm_subscriber #(bus_txn);
  \`uvm_component_utils(bus_cov_collector)

  covergroup cg_bus with function sample(bus_txn t);
    cp_write: coverpoint t.write;
    cp_addr:  coverpoint t.addr {
      bins low  = {[32'h0000_0000:32'h0000_FFFF]};
      bins high = {[32'hFFFF_0000:32'hFFFF_FFFF]};
    }
    cp_len: coverpoint t.data.size() {
      bins one = {1};
      bins few = {[2:4]};
      bins many = {[5:16]};
    }
    cx: cross cp_write, cp_addr, cp_len;
  endgroup

  function new(string name, uvm_component parent);
    super.new(name, parent);
    cg_bus = new();
  endfunction

  function void write(bus_txn t);
    cg_bus.sample(t);              // sample synchronously in the call
  endfunction

  function void report_phase(uvm_phase phase);
    \`uvm_info("COV", $sformatf("bus coverage = %0.2f%%", cg_bus.get_inst_coverage()), UVM_LOW)
  endfunction
endclass
~~~

Connect with the inherited imp handle:

~~~systemverilog
mon.ap.connect(cov.analysis_export);
~~~

Note the naming: on a \`uvm_subscriber\`, the imp handle is called \`analysis_export\`, even though its type is \`uvm_analysis_imp #(T, uvm_subscriber #(T))\`. That is the UVM naming convention for the imp inside the base class. A subscriber has no constructor of its own to write — inherit \`new(string name, uvm_component parent)\` and call \`super.new\` — but you may add fields and phases as in any component.

## Decoupling with uvm_tlm_analysis_fifo

A subscriber's \`write()\` is a function, so it cannot wait for anything. That is fine for coverage sampling and for comparisons that take zero time, but sometimes the consumer needs to run a time-consuming process: pair requests with responses that arrive later, perform multi-cycle bookkeeping, or pace checking. Writing a \`fork ... join_none\` in every \`write()\` is fragile and can hide ordering bugs.

\`uvm_tlm_analysis_fifo #(T)\` is the buffer designed for exactly this. It is a \`uvm_tlm_fifo\` with an unbounded size and an analysis write interface. Its \`analysis_export\` is an imp whose \`write(t)\` calls \`try_put(t)\`, so the producer's broadcast never blocks and never loses a transaction.

~~~systemverilog
class bus_env extends uvm_env;
  \`uvm_component_utils(bus_env)

  bus_monitor               mon;
  uvm_tlm_analysis_fifo #(bus_txn) txn_fifo;
  bus_checker               chk;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    mon      = bus_monitor::type_id::create("mon", this);
    txn_fifo = new("txn_fifo", this);       // no size argument: always unbounded
    chk      = bus_checker::type_id::create("chk", this);
  endfunction

  function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    mon.ap.connect(txn_fifo.analysis_export);   // producer -> FIFO imp
  endfunction
endclass

class bus_checker extends uvm_component;
  \`uvm_component_utils(bus_checker)

  uvm_tlm_analysis_fifo #(bus_txn) txn_fifo;   // handle to the same FIFO
  bus_txn exp;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(uvm_tlm_analysis_fifo #(bus_txn))::get(this, "", "txn_fifo", txn_fifo))
      \`uvm_fatal("NOFIFO", "txn_fifo not found in config_db")
  endfunction

  task run_phase(uvm_phase phase);
    bus_txn t;
    forever begin
      txn_fifo.get(t);                          // blocking: waits until a txn arrives
      // time may pass here; the monitor keeps writing into the FIFO meanwhile
      if (exp != null)
        if (exp.addr !== t.addr || exp.data !== t.data)
          \`uvm_error("MISMATCH", "data mismatch")
    end
  endtask
endclass
~~~

The FIFO API worth remembering:

| Method | Kind | Behaviour |
|---|---|---|
| \`write(t)\` (via \`analysis_export\`) | function | Called by the connected analysis port; puts \`t\` into the FIFO; never blocks |
| \`get(t)\` | task | Blocks until a transaction is available, removes it, returns it in \`t\` |
| \`peek(t)\` | task | Blocks until available, copies the front transaction without removing it |
| \`try_get(t)\` | function | Returns 1 and removes the front transaction if one exists; returns 0 otherwise |
| \`try_peek(t)\` | function | Returns 1 and copies the front transaction if one exists; returns 0 otherwise |
| \`used()\` | function | Number of transactions currently buffered |
| \`is_empty()\` | function | 1 when no transactions are buffered |
| \`flush()\` | function | Removes all buffered transactions (errors if a blocked \`get\` is pending) |

Because \`uvm_tlm_analysis_fifo\` is constructed with effective size 0 (unbounded), \`try_put\` always succeeds and you never pass a capacity argument. (\`uvm_tlm_fifo #(T)\` itself takes a size; 0 means unbounded.) If you try \`new("txn_fifo", this, 16)\` you will get a constructor argument error in most tools because the analysis FIFO's constructor only takes the name and parent.

> **Quick check:** The producer calls \`ap.write(t)\` at 10 ns, 20 ns, 30 ns. The checker only reaches its first \`get()\` at 45 ns. How many transactions does the checker process? **Answer:** All three. They are buffered in order; \`get()\` returns the 10 ns transaction, then 20 ns, then 30 ns, and the next \`get()\` blocks.

> **Quick check:** Why does the analysis FIFO use an unbounded size while a regular point-to-point \`uvm_tlm_fifo\` can be bounded? **Answer:** The producer calls an analysis \`write()\`, which is a function and cannot wait. If the FIFO could be full, the write would either fail or overwrite data. An unbounded FIFO guarantees every broadcast transaction is stored; a bounded TLM FIFO is used with blocking \`put()\` where back-pressure is allowed.

### Buffered head of the scoreboard

If you connect both the analysis FIFO and a scoreboard, remember not to let both consume the same transaction silently. A clean pattern is to put the FIFO *in front* of the scoreboard: connect monitor → FIFO, then let the scoreboard pull from the FIFO in a \`run_phase\` loop. Another valid pattern is to fan out to two independent consumers (a subscriber for coverage and a FIFO-backed checker), each receiving its own copy of the txn handle — which is safe only if the monitor never reuses the object and subscribers do not mutate it.

## Hierarchy: analysis exports in agents and wrappers

Consider an AXI agent whose monitor sits inside the agent. The scoreboard lives in the environment above the agent. The environment should not reach into \`agent.mon.ap\` and connect directly across levels unless necessary; the reusable agent exposes its own analysis export.

~~~systemverilog
class axi_agent extends uvm_agent;
  \`uvm_component_utils(axi_agent)

  axi_monitor              mon;
  uvm_analysis_export #(axi_txn) ap;     // outward analysis port of the agent

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    mon = axi_monitor::type_id::create("mon", this);
    ap  = new("ap", this);                // the export belongs to the agent
  endfunction

  function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    mon.ap.connect(ap);                   // child monitor port -> agent export
  endfunction
endclass

class soc_env extends uvm_env;
  \`uvm_component_utils(soc_env)
  axi_agent     axi_agt;
  axi_scoreboard axi_sb;

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    axi_agt = axi_agent::type_id::create("axi_agt", this);
    axi_sb  = axi_scoreboard::type_id::create("axi_sb", this);
  endfunction

  function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    axi_agt.ap.connect(axi_sb.imp);       // agent export -> scoreboard imp
  endfunction
endclass
~~~

The path is now \`mon.ap\` → \`axi_agt.ap\` → \`axi_sb.imp\`. Connections always join either a parent and child component (hierarchical connection) or components in the same environment (cross connection); an agent's port is normally connected to an export in the same agent, and the environment sees only that export. This keeps the agent self-contained and lets another environment reuse it without knowing its internal monitor names.

## Coverage and TLM communication

Analysis ports and covergroups are natural partners because both work on complete transactions rather than raw pins:

| What to cover | Where to sample it | Typical coverpoint |
|---|---|---|
| Transaction kinds | Subscriber \`write()\` | \`write\`, \`burst_len\`, \`response\` |
| Address regions | Subscriber or FIFO consumer | \`addr\` ranges, bank, rank |
| Data patterns | Subscriber | all-zero, all-ones, walking patterns, random bins |
| Timing/pipelining | Consumer with timestamps | outstanding requests, back-to-back gap |
| Cross coverage | Subscriber covergroup | \`write × addr × burst_len\` |

For simple covergroups the subscriber pattern in the previous section is ideal: one \`write()\` call samples the transaction synchronously, no buffering needed. For coverage that needs to correlate request and response, derive from \`uvm_subscriber\` and keep a small queue of open requests inside the subscriber, or use \`uvm_analysis_imp_decl\` for separate request and response imps. What analysis coverage cannot do is measure time between events in a function; either sample timestamps captured in the transaction (\`$time\` stored by the monitor) or move the timing correlation into a FIFO-backed consumer that runs as a task.

## Analysis ports versus TLM 1.0 and TLM 2.0

UVM beginners hear "TLM" and picture a single API. UVM actually uses three related things:

| Mechanism | Direction | Blocking? | Typical use |
|---|---|---|---|
| TLM1 analysis port (this lesson) | Push broadcast, one-to-many | No (function) | Monitor → scoreboard, coverage, FIFO |
| TLM1 put/get/peek/transport ports | Point-to-point connections | Blocking and non-blocking variants | Sequence items, FIFOs, TLM channels |
| TLM 2.0 sockets + generic payload | Initiator-target method calls | Blocking or non-blocking | Memory-mapped bus models, VP reuse |

TLM 1.0's \`uvm_blocking_put_port\`, \`uvm_get_port\`, \`uvm_peek_port\` and \`uvm_transport_port\` (plus non-blocking and combined variants) are point-to-point: one port connects to one imp/export and each transaction is a blocking or non-blocking method call with a return status. They support back-pressure and request/response. The sequencer-driver handshake is built on these concepts. Analysis ports deliberately drop back-pressure and return values: every subscriber is invoked, the call returns immediately, and the producer cannot tell whether the consumer kept up.

TLM 2.0 is a separate standard aimed at modelling memory-mapped communication. Its central class is \`tlm_generic_payload\`, carrying a command (\`TLM_READ_COMMAND\`, \`TLM_WRITE_COMMAND\` or a custom command), address, data pointer and length, byte enables, streaming width, and a response status (\`TLM_OK_RESPONSE\`, \`TLM_INCOMPLETE_RESPONSE\`, \`TLM_GENERIC_ERROR_RESPONSE\`). Initiators call \`b_transport\`, \`nb_transport_fw\` or \`get_direct_mem_ptr\` through \`tlm_initiator_socket\` to a \`tlm_target_socket\`. Although UVM testbenches can embed TLM 2.0 models inside components, the everyday verification transaction flow (monitor to scoreboard) uses the TLM1 analysis port described in this lesson.

## Common beginner mistakes

1. **Treating \`uvm_analysis_imp\` as a pull port.** The consumer does not call the producer. The producer calls \`write()\`, which invokes the consumer's \`write()\` function. There is no \`get()\` on an analysis imp; if the consumer needs to read at its own pace, insert a \`uvm_tlm_analysis_fifo\`.
2. **Giving \`uvm_analysis_imp\` only one parameter.** The declaration is \`uvm_analysis_imp #(T, IMP)\`; forgetting the implementing component type fails to compile, and parameterising with an interface or a random class instead of the consuming component causes type errors.
3. **Writing the wrong macro usage for multiple inputs.** \`\` \`uvm_analysis_imp_decl(my_txn) \`\` does not "make put available". The argument is a *suffix*, the macro is applied before the class declaration, and the resulting imp class is \`uvm_analysis_imp_<suffix>\` calling \`write_<suffix>\`. Using the transaction type as the suffix produces confusing names and duplicate declarations.
4. **Connecting backwards or in the wrong phase.** The initiator (port/export) must be on the left of \`connect()\`. Connections belong in \`connect_phase\`; doing them in \`build_phase\` can fail because the other component may not be built yet.
5. **Storing the handle without cloning.** All subscribers see the same object. Queueing or storing \`t\` directly means later reuse or modification corrupts your record. Clone into the subscriber's own storage.
6. **Modifying the transaction inside \`write()\`.** Because the object is shared, adding \`t.checked = 1\` in one subscriber changes what later subscribers see and can make results depend on connection order.
7. **Trying to wait inside \`write()\`.** It is a function; \`#10ns\`, \`@(posedge clk)\`, \`wait(...)\` and task calls do not compile. Use a FIFO and a \`run_phase\` task instead.
8. **Passing a size to \`uvm_tlm_analysis_fifo\`.** Its constructor takes only \`name\` and \`parent\`, and it is unbounded by design (internally constructed with size 0). Use \`uvm_tlm_fifo #(T)\` if you need a bounded FIFO with blocking \`put()\`.
9. **Creating the analysis port in \`new()\` with the wrong parent.** A port must be constructed with its owning component as the parent, usually in \`build_phase\` for ports/exports and in the constructor for imps. \`new("ap", null)\` leaves the port unparented and breaks hierarchy and factory-based topology.
10. **Forgetting \`super.connect_phase(phase)\`.** Sub-environments and reusable agents rely on base-class phase chaining; omitting the super call in \`connect_phase\` can silently disable internal connections.
11. **Connecting an analysis port to another analysis port.** Ports cannot connect to ports. Insert an \`uvm_analysis_export\` for hierarchy or connect directly to the consumer's imp.

## Practice exercises

### Exercise 1 — Monitor, subscriber and scoreboard

A bus monitor publishes \`bus_txn\` on \`ap\`. Write a coverage subscriber that samples write/read and address region, and a scoreboard that stores writes and checks subsequent reads against the stored value for the same address. Connect both to the monitor from \`bus_env\`.

**Hint:** the scoreboard needs state per address; use an associative array keyed by address. Clone the incoming transaction before storing it.

**Solution:** \`bus_cov\` extends \`uvm_subscriber #(bus_txn)\` and samples a covergroup in \`write()\`. \`bus_scoreboard\` owns \`uvm_analysis_imp #(bus_txn, bus_scoreboard) imp\` and a \`bit [31:0] mem[bit [31:0]]\` associative array; on a write it does \`mem[t.addr] = t.data\`, on a read it compares \`t.data\` against \`mem.exists(t.addr) ? mem[t.addr] : 'x\` and reports an error on mismatch. In \`bus_env::connect_phase\`: \`mon.ap.connect(cov.analysis_export); mon.ap.connect(sb.imp);\`. Because both connect to the same port, each broadcast reaches coverage and scoreboard in connection order.

### Exercise 2 — Two streams into one scoreboard

Extend the scoreboard to receive command transactions from an APB monitor and response data from a memory monitor, using separate imps. Log an error if a response arrives without a matching outstanding command.

**Hint:** use two \`\` \`uvm_analysis_imp_decl \`\` suffixes, and keep a queue of outstanding commands keyed or ordered by request.

**Solution:** Add \`\` \`uvm_analysis_imp_decl(_cmd) \`\` and \`\` \`uvm_analysis_imp_decl(_rsp) \`\` at file scope; declare \`uvm_analysis_imp_cmd #(apb_txn, scoreboard) cmd_imp\` and \`uvm_analysis_imp_rsp #(bus_txn, scoreboard) rsp_imp\`; implement \`write_cmd\` (push a cloned command into \`outstanding[$]\`) and \`write_rsp\` (pop and compare, or \`uvm_error("UNEXP", ...)\` if the queue is empty). Connect \`apb_mon.ap.connect(sb.cmd_imp)\` and \`mem_mon.ap.connect(sb.rsp_imp)\`.

### Exercise 3 — Buffer with an analysis FIFO

A checker needs to reconstruct multi-beat bursts, which takes several clock cycles, while the monitor writes a beat on every clock edge. Convert the checker to pull from an analysis FIFO so no beat is lost.

**Hint:** connect the monitor to \`fifo.analysis_export\`, share the FIFO handle with the checker through \`uvm_config_db\` or a direct field assignment in the environment, and call \`fifo.get(t)\` in the checker's \`run_phase\`.

**Solution:** In \`build_phase\`, create \`txn_fifo = new("txn_fifo", this);\` and pass it to the checker with \`uvm_config_db#(uvm_tlm_analysis_fifo #(bus_txn))::set(this, "chk", "txn_fifo", txn_fifo)\`. In \`connect_phase\`, \`mon.ap.connect(txn_fifo.analysis_export)\`. In \`chk.run_phase\`, loop forever on \`txn_fifo.get(t)\` and accumulate beats until the burst boundary; because the FIFO is unbounded, no beat is dropped while the checker is busy.

### Exercise 4 — Guard against mutation

Two subscribers connect to one monitor: subscriber A stores every transaction in a queue for end-of-test analysis; subscriber B "normalizes" \`t.data\` to lowercase before sampling coverage. A reproducible test suddenly fails because the values A sees change after B runs. Explain and fix the bug.

**Hint:** both subscribers received the same object handle, and connection order decides who sees the modified data.

**Solution:** Subscriber B must not modify the shared object: either clone the transaction inside \`write()\` before normalizing, or do the normalization only on a local variable when sampling (\`cg.sample(t.data.tolower())\`). Subscriber A should also clone before storing, so it is protected from any other consumer. As a belt-and-braces rule, the monitor allocates a new transaction per observation.

## Summary

- Analysis communication is a synchronous **push broadcast** by object handle: a producer calls \`ap.write(t)\` and every connected imp's \`write()\` function runs before the call returns.
- A producer owns an \`uvm_analysis_port #(T)\`. Consumers own \`uvm_analysis_imp #(T, IMP)\` and implement \`function void write(T t)\`. Wrappers use \`uvm_analysis_export #(T)\` for pass-through connections.
- Connections are made in \`connect_phase\` from initiator (port/export) to target (export/imp). Ports connect to exports/imps, never to ports; imps are terminals.
- A component with several analysis inputs declares \`\` \`uvm_analysis_imp_decl(<suffix>) \`\` at file scope and implements \`write_<suffix>()\` for each imp.
- \`uvm_subscriber #(T)\` provides an \`analysis_export\` imp and requires the subclass to implement \`write(T t)\`.
- Because \`write()\` is a function, consumers that need time-consuming processing pull from a \`uvm_tlm_analysis_fifo #(T)\` (unbounded, connected via \`analysis_export\`, read with \`get/peek/try_get/try_peek\`, inspected with \`used/is_empty/flush\`).
- All subscribers see the same handle: do not mutate it in \`write()\`, and clone before storing. Fresh allocation per transaction plus defensive cloning is the safe pattern.
- TLM 1.0 put/get/peek/transport ports are point-to-point and can block; TLM 2.0 generic payloads model memory-mapped bus calls. Neither replaces the analysis port for monitor-to-scoreboard traffic.

## Interview questions & answers

**Q1. What is the difference between \`uvm_analysis_port\` and \`uvm_analysis_imp\`?**

**A:** \`uvm_analysis_port #(T)\` is the producer-side initiator that broadcasts \`write(t)\` to every connected target. \`uvm_analysis_imp #(T, IMP)\` is the consumer-side terminal whose \`write(t)\` forwards to \`IMP.write(t)\`. Both are push; the imp is not a pull port.

**Q2. Is \`write()\` blocking or non-blocking? Can a subscriber consume time in it?**

**A:** It is a function, so it cannot consume time. It is non-blocking in the sense that it returns to the producer without waiting for anything, though each connected subscriber's \`write()\` runs to completion synchronously during the call. Use a \`uvm_tlm_analysis_fifo\` and a task if the consumer needs time.

**Q3. How do you connect one monitor to a scoreboard and a coverage collector?**

**A:** Create the analysis port on the monitor, an imp on the scoreboard and either \`uvm_subscriber #(T)\` or another imp on the coverage collector, then in \`connect_phase\` call \`mon.ap.connect(sb.imp)\` and \`mon.ap.connect(cov.analysis_export)\`. The port supports unbounded connections.

**Q4. How can one scoreboard receive write and read transactions from two monitors?**

**A:** Declare two suffixed imp classes with \`\` \`uvm_analysis_imp_decl(_wr) \`\` and \`\` \`uvm_analysis_imp_decl(_rd) \`\`, instantiate \`uvm_analysis_imp_wr\` and \`uvm_analysis_imp_rd\` in the scoreboard, implement \`write_wr(T)\` and \`write_rd(T)\`, and connect the two monitors to their respective imps.

**Q5. Why is \`uvm_tlm_analysis_fifo\` unbounded, and how do you read from it?**

**A:** Producers call \`write()\`, a function that cannot wait for space, so the FIFO must always accept the transaction. It is constructed with no size argument and internally has unlimited capacity. The consumer reads in a task with blocking \`get(t)\` or \`peek(t)\`, or polls with non-blocking functions \`try_get(t)\` and \`try_peek(t)\`; \`used()\` and \`is_empty()\` report its state.

**Q6. What happens if two subscribers share a transaction handle and one modifies it?**

**A:** The modification is visible to every subscriber called afterward and to any subscriber that stored the handle. Results become dependent on connection order. Cloning in each subscriber before storing or modifying prevents it; the monitor should also allocate a new object per transaction.

**Q7. When would you use \`uvm_analysis_export\` instead of connecting a monitor directly to a scoreboard?**

**A:** When the monitor lives inside a reusable agent or sub-environment and the parent should not depend on internal monitor names. The agent contains the monitor port to its own export in \`connect_phase\`; the parent connects the agent's export to the scoreboard. It also allows several nested levels to forward analysis traffic cleanly.

**Q8. Compare an analysis port with a TLM 1.0 put port and with TLM 2.0.**

**A:** An analysis port is a one-to-many broadcast with a function call and no back-pressure. A TLM 1.0 put/get/peek/transport port is a one-to-one connection with blocking or non-blocking methods and status returns, used where flow control matters. TLM 2.0 defines sockets and \`tlm_generic_payload\` for memory-mapped bus transactions with commands, byte enables and response status; it is a modelling interface, not UVM's monitor-to-scoreboard broadcast mechanism.

## References

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — classes, covergroups, and the SystemVerilog code used in the examples.
- IEEE 1800.2-2020 (UVM) Class Reference — \`uvm_analysis_port\`, \`uvm_analysis_export\`, \`uvm_analysis_imp\`, \`uvm_subscriber\`, \`uvm_tlm_fifo\`, \`uvm_tlm_analysis_fifo\`.
- Accellera UVM 1.2 Class Reference and reference implementation — \`src/tlm1/uvm_analysis_port.svh\`, \`src/tlm1/uvm_tlm_fifos.svh\`.
- Accellera UVM User Guide — TLM analysis communication and subscriber patterns.
- Original prose and examples only; no copyrighted LRM or UVM source text reproduced.`,
    academic: {
      prerequisites: ['oop-concepts', 'uvm-monitor', 'uvm-scoreboard'],
      outcomes: [
        'Explain the broadcast analysis model and why analysis_imp is a push terminal, not a pull port',
        'Declare and connect uvm_analysis_port, uvm_analysis_export and uvm_analysis_imp in the correct phases and direction',
        'Implement a consumer with write() and a multi-input consumer with uvm_analysis_imp_decl suffixed imps',
        'Derive from uvm_subscriber and connect through analysis_export',
        'Buffer transactions with uvm_tlm_analysis_fifo and read them with blocking and non-blocking methods',
        'Apply clone discipline so shared handles are not mutated or corrupted across subscribers',
        'Distinguish analysis ports from TLM 1.0 put/get ports and TLM 2.0 generic payload'
      ],
      glossary: [
        { term: 'uvm_analysis_port', definition: 'Producer-side TLM1 port that broadcasts write(t) to every connected analysis export or imp.' },
        { term: 'uvm_analysis_imp', definition: 'Consumer-side terminal parameterised by transaction type and implementing component; forwards write(t) to the component\'s write() function.' },
        { term: 'uvm_analysis_export', definition: 'Pass-through analysis port used inside wrappers such as agents and sub-environments to forward broadcasts between hierarchy levels.' },
        { term: 'uvm_analysis_imp_decl', definition: 'Macro that declares a suffixed analysis imp class (for example uvm_analysis_imp_req) which calls write_req() instead of write().' },
        { term: 'uvm_subscriber', definition: 'Base component that contains an analysis imp named analysis_export and requires the subclass to implement write(T t).' },
        { term: 'uvm_tlm_analysis_fifo', definition: 'Unbounded FIFO with an analysis_export imp that stores broadcast transactions for a consumer to get or peek in a task.' },
        { term: 'Broadcast', definition: 'One producer write() invoking every connected subscriber in zero time; there is no back-pressure or return status.' },
        { term: 'Clone discipline', definition: 'Practice of copying a transaction before storing or modifying it, because all subscribers receive the same object handle.' },
        { term: 'tlm_generic_payload', definition: 'TLM 2.0 transaction object carrying command, address, data, byte enables and response status for memory-mapped bus models.' }
      ],
      quiz: [
        {
          id: 'tlm-analysis-communication-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'What must a component implement to terminate a uvm_analysis_port #(bus_txn)?',
          options: [
            'A task named put(bus_txn t)',
            'A function named write(bus_txn t) on the component owning uvm_analysis_imp #(bus_txn, comp)',
            'A function named get(output bus_txn t) connected to the port',
            'An interface with a clocking block'
          ],
          answer: 1,
          explanation: 'uvm_analysis_imp forwards write(t) to the implementing component\'s write() function. Analysis imps are push terminals, not pull or put interfaces.'
        },
        {
          id: 'tlm-analysis-communication-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Why does a subscriber that stores transactions need to clone them?',
          options: [
            'Because UVM frees the transaction after write() returns',
            'Because all subscribers receive the same object handle, and the monitor may reuse or another subscriber may modify that object later',
            'Because clone() is the only way to put a transaction into a FIFO',
            'Because write() automatically randomizes the transaction'
          ],
          answer: 1,
          explanation: 'The broadcast passes one handle to every subscriber. Without cloning, stored entries point at the shared object, which may be reused by the monitor or mutated by another subscriber.'
        },
        {
          id: 'tlm-analysis-communication-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which declaration correctly gives a scoreboard separate request and response analysis inputs?',
          options: [
            'uvm_analysis_imp_decl(my_txn) makes put() and get() available in the scoreboard',
            'Declare uvm_analysis_imp_decl(_req) and uvm_analysis_imp_decl(_rsp) at file scope, then use uvm_analysis_imp_req and uvm_analysis_imp_rsp with write_req() and write_rsp()',
            'Two uvm_analysis_imp #(my_txn, scoreboard) members with the same write() method',
            'Call mon.ap.connect(sb.imp) twice with different names'
          ],
          answer: 1,
          explanation: 'The macro argument is a suffix. Each suffixed imp calls a matching write_<suffix>() method, letting one component receive several analysis streams.'
        },
        {
          id: 'tlm-analysis-communication-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A uvm_tlm_analysis_fifo accepts a size argument in its constructor because producers block when it is full.',
          answer: 'False',
          explanation: 'uvm_tlm_analysis_fifo is unbounded by design: its constructor takes only name and parent and it is created with internal size 0. Analysis write() is a function and cannot wait, so the FIFO always accepts the transaction. Use uvm_tlm_fifo with a size if you want a bounded FIFO with blocking put().'
        },
        {
          id: 'tlm-analysis-communication-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'A checker samples a burst counter over several clock cycles after each transaction. Why should it not do this work directly in write(), and what structure should be used?',
          answer: 'write() is a function and cannot consume time, so it cannot wait across clock cycles. Put a uvm_tlm_analysis_fifo between the monitor and the checker, connect the monitor to the FIFO\'s analysis_export, and have the checker call the blocking get() task in run_phase and do its multi-cycle work there.',
          explanation: 'The unbounded FIFO absorbs every broadcast when it happens and preserves order, so the checker processes all transactions at its own pace without losing any.'
        }
      ],
      labs: [
        {
          id: 'tlm-analysis-communication-lab1',
          title: 'Monitor with fan-out to coverage subscriber and scoreboard',
          prompt: 'Build a monitor that publishes bus_txn on an analysis port, a coverage subscriber derived from uvm_subscriber that samples write/read and address region, and a scoreboard with uvm_analysis_imp that models a memory and checks read data. Connect all three in the environment in connect_phase and run a short sequence of writes and reads.',
          expectedOutcome: 'Both subscribers receive every transaction; coverage reports hits for both write and read and both address regions; the scoreboard reports no errors for matching reads and reports a mismatch when a read returns wrong data.',
          solutionOutline: 'Create the monitor port in build_phase, the subscriber and scoreboard in the environment, connect mon.ap to cov.analysis_export and sb.imp in connect_phase. In the scoreboard store write data in an associative array indexed by address; on a read compare against stored data. Inject one corrupted read to verify the error path.',
          rubric: [
            { criterion: 'Port, imp and subscriber connections are made in connect_phase and both subscribers see transactions', weight: 35 },
            { criterion: 'Coverage subscriber samples a cross in write()', weight: 25 },
            { criterion: 'Scoreboard detects a corrupted read with a clear message', weight: 40 }
          ],
          tool: 'Any UVM-capable SV simulator'
        },
        {
          id: 'tlm-analysis-communication-lab2',
          title: 'Dual-input scoreboard with uvm_analysis_imp_decl',
          prompt: 'Create two monitors (command and response) publishing the same transaction class. Build a scoreboard with two suffixed analysis imps, queue outstanding commands in write_cmd(), and compare responses in write_rsp(). Include a test where a response arrives with no outstanding command.',
          expectedOutcome: 'Matched command/response pairs pass, an unexpected response produces a UVM_ERROR with the transaction contents, and the two streams are clearly separated into write_cmd() and write_rsp() functions.',
          solutionOutline: 'Declare uvm_analysis_imp_decl(_cmd) and uvm_analysis_imp_decl(_rsp) before the class. Instantiate the two imp handles in the scoreboard constructor. Send duplicate, reordered and unmatched responses to confirm the scoreboard flags each error case.',
          rubric: [
            { criterion: 'Suffixed imp declaration and method names compile and receive their respective streams', weight: 40 },
            { criterion: 'Matched transactions are checked and pass', weight: 30 },
            { criterion: 'Unmatched or reordered response produces a descriptive error', weight: 30 }
          ],
          tool: 'Any UVM-capable SV simulator'
        },
        {
          id: 'tlm-analysis-communication-lab3',
          title: 'Buffered checker with uvm_tlm_analysis_fifo and clone guard',
          prompt: 'Replace direct subscriber checking with a uvm_tlm_analysis_fifo feeding a checker task that waits 5 cycles between transactions. Verify all transactions are processed in order without loss. Then add a second subscriber that mutates a field of the received handle and show how cloning in the storing subscriber isolates it from the change.',
          expectedOutcome: 'All monitor transactions are processed by the slow checker in order with used() returning to 0; the mutation experiment demonstrates corrupted stored data before the clone fix and correct data afterward.',
          solutionOutline: 'Create the FIFO in the environment, share its handle with the checker through uvm_config_db, connect the monitor port to fifo.analysis_export, and loop on fifo.get(t) in run_phase. For the mutation part, queue raw handles in one subscriber and run a mutating subscriber before it, then switch to clone() in write() and observe the difference.',
          rubric: [
            { criterion: 'Analysis FIFO buffers all transactions for the slow checker without loss', weight: 45 },
            { criterion: 'Checker processes transactions in FIFO order', weight: 25 },
            { criterion: 'Mutation bug reproduced and fixed by cloning', weight: 30 }
          ],
          tool: 'Any UVM-capable SV simulator'
        }
      ],
      examples: [
        {
          id: 'tlm-analysis-communication-ex1',
          title: 'Monitor port, imp and subscriber, suffixed imps, FIFO checker and hierarchical export',
          language: 'systemverilog',
          notes: 'Every snippet connects producer to consumer through build_phase creation and connect_phase wiring; the FIFO example shows the unbounded buffer feeding a run_phase task.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Environment builds and connects without UVM connection errors; subscriber write() calls occur synchronously on each ap.write(); FIFO checker drains transactions in arrival order.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017 / 1800-2023)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clauses 8 and 19: classes and covergroups', kind: 'standard' },
        { title: 'IEEE 1800.2-2020 Universal Verification Methodology (UVM) Class Reference', authors: ['IEEE'], publisher: 'IEEE', year: 2020, clause: 'Clause 12: TLM1 communication, analysis ports and FIFOs', kind: 'standard' },
        { title: 'Accellera UVM 1.2 Class Reference and reference implementation', authors: ['Accellera Systems Initiative'], publisher: 'Accellera', year: 2014, url: 'https://www.accellera.org/downloads/standards/uvm', kind: 'standard' }
      ],
      sources: [
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Apache-2.0 reference implementation; cited and paraphrased only', accessed: '2026-12-27', usage: 'paraphrase' },
        { url: 'https://raw.githubusercontent.com/accellera-official/uvm-core/main/src/tlm1/uvm_tlm_fifos.svh', licence: 'Apache-2.0', accessed: '2026-12-27', usage: 'reference for API semantics only' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-27',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['uvm', 'tlm', 'analysis-port', 'analysis-imp', 'subscriber', 'fifo', 'scoreboard', 'coverage']
    }
  }
];
