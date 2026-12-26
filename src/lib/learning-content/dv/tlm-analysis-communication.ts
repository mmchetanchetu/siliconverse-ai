export const dvTlMAnalysisCommunicationTopics: LearningTopic[] = [
  {
    slug: 'tlm-analysis-communication',
    name: 'TLM Analysis Communication',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    summary: 'Master UVM TLM analysis ports, exports, imports and FIFOs — the primary mechanism for communication between UVM components and scoreboards.',
    keyConcepts: [
      'uvm_analysis_port, uvm_analysis_imp_decl, uvm_analysis_imp',
      'uvm_analysis_fifo, uvm_subscriber',
      'blocking vs non-blocking put/get/peek',
      'component coupling via analysis ports',
      'coverage collection on analysis interfaces',
      'protocol-agnostic TLM 2.0 generic payload'
    ],
    body: `## Overview

UVM TLM (Transaction Level Modeling) analysis ports provide a push–pull communication mechanism that decouples producers from consumers. They are the primary way UVM components (monitors, drivers, scoreboards) exchange transaction-Level data without tight coupling. This lesson covers the full API: \`uvm_analysis_port\`, \`uvm_analysis_imp_decl\`, \`uvm_analysis_imp\`, \`uvm_analysis_fifo\`, and \`uvm_subscriber\`, plus practical patterns for coverage collection and protocol‑agnostic stimulus.

## Learning objectives

- Differentiate between \`uvm_analysis_port\` (push) and \`uvm_analysis_imp\` (pull).
- Instantiate and connect analysis ports within a UVM environment.
- Implement \`uvm_analysis_fifo\` as a thread‑safe buffer between producer and consumer.
- Derive a \`uvm_subscriber\` from an analysis export to capture and scoreboard transactions.
- Collect functional coverage on analysis interfaces (transaction size, type, timing).
- Use TLM generic payload (\`uvm_transaction\`) for protocol‑agnostic verification.

## Why TLM analysis ports?

In a UVM testbench, dozens of components may need to observe the same transactions: a scoreboard, a coverage collector, a waveform driver, etc. Without analysis ports, each component would require a custom \`analysis\` export–import pair, leading to code duplication and fragile wiring. Analysis ports provide a **publish–subscribe** model: any component can \`subscribe\` to a port, and the producer simply \`puts\` a transaction; the subscriber receives it via \`get\` or \`peek\`.

## uvm_analysis_port — Push API

~~~systemverilog
class my_monitor extends uvm_monitor;
  uvm_analysis_port #(my_txn) ap;

  function new(string name = "ap", uvm_component parent = null);
    super.new(name, parent);
    ap = new(name, this);
  endfunction

  virtual task main_phase(uvm_phase phase);
    forever begin
      // ... extract txn from DUT interface
      ap.write(txn);  // push to all subscribers
    end
  endtask
endclass
~~~

- \`ap.write(txn)\` non‑blocking; the subscriber receives the transaction after the current NBA region.
- Multiple subscribers can bind to the same port; each gets a copy.
- The port is typed: only transactions of the declared type are accepted.

## uvm_analysis_imp_decl and uvm_analysis_imp — Pull API

~~~systemverilog
class my_scoreboard extends uvm_scoreboard;
  \`uvm_analysis_imp_decl(my_txn)  // declare an import port

  function new(string name = "sc", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  // Implement the put method — the scoreboard pulls transactions
  virtual function void put(my_txn txn);
    // ... check, scoreboard update, coverage collection
  endfunction
endclass
~~~

- \`uvm_analysis_imp_decl(my_txn)\` makes \`put\` available in the class.
- The producer calls \`analysis_port.write(txn)\` as usual; the imp's \`put\` method is invoked.
- Useful when the consumer wants explicit control over when to read (e.g., after a barrier, or in a specific phase).

## uvm_analysis_fifo — Bounded Buffer

~~~systemverilog
class my_env extends uvm_env;
  uvm_analysis_fifo #(my_txn) fifo;

  function new(string name = "fifo", uvm_component parent = null);
    super.new(name, parent);
    fifo = new(name, this, 16);  // capacity of 16 transactions
  endfunction

  // Producer writes; FIFO stores; Consumer reads at leisure
  always_ff @(posedge clk) begin
    if (monitor.ap.can_write) monitor.ap.write(txn);
  end

  always_ff @(posedge clk) begin
    if (!fifo.empty) begin
      my_txn txn;
      fifo.get(txn);  // blocking read
      // ... check, scoreboard, coverage
    end
  end
endclass
~~~

- \`fifo.get()\` blocks until a transaction is available (or returns false if the FIFO is empty and has been closed).
- \`fifo.try_get(txn)\` attempts a non‑blocking read.
- Capacity is set at construction; overwrites the oldest entry when full (by default).

## uvm_subscriber — Base Class for Analysis Consumers

~~~systemverilog
class my_subscriber #(type T = uvm_transaction) extends uvm_subscriber #(T);

  // Called automatically when write() is invoked on a connected port
  virtual function void write(T txn);
    // Store, scoreboard, collect coverage
  endfunction

  // Optional: initialize, finalize, etc.
  function void end_of_elaboration_phase(uvm_phase phase);
    // Subscribe to analysis ports here
  endfunction
endclass
~~~

- \`uvm_subscriber\` is the base class for any component that wants to receive analysis transactions.
- \`write()\` is called automatically when a connected analysis port writes a transaction.
- Derive from \`uvm_subscriber #(my_txn)\` and implement \`write()\` to capture, scoreboard, or log the transaction.

## Practical Pattern: Monitor → Scoreboard → Coverage

~~~systemverilog
class env extends uvm_env;
  my_monitor  mon;
  my_scoreboard sc;
  my_subscriber sub;

  function new(string name = "env", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    mon = my_monitor::type_id::create("mon", this);
    sc  = my_scoreboard::type_id::create("sc", this);
    sub = my_subscriber#(my_txn)::type_id::create("sub", this);

    // Monitor writes to its analysis port
    mon.ap = my_analysis_port#(my_txn)::type_id::create("mon.ap", this);

    // Scoreboard subscribes to the same port
    sub.ap = my_analysis_imp#(my_txn)::type_id::create("sc.ap", this);

    // FIFO-based decoupling (optional)
    // my_analysis_fifo#(my_txn) fifo(..., this);
  endfunction
endclass
~~~

- The monitor \`ap.write(txn)\` pushes the transaction.
- The scoreboard \`imp.put(txn)\` is called by the port's internal mechanism.
- Both receive the same transaction; the scoreboard can check, update, and collect coverage.

## Coverage Collection on Analysis Interfaces

| Coverage Type | What it Tracks | Implementation |
|---|---|---|
| \`transaction_type\` | Number of writes of each \`my_txn\` subtype | \`uvm_histogram\` or \`uvm_counter\` |
| \`payload_size\` | Distribution of \`data.size()\` across transactions | \`uvm_weighted_dist\` |
| \`burst_type\` | Count of single‑beat, four‑beat, eight‑beat, etc. | \`uvm_analysis_fifo\` + \`uvm_counter\` per type |
| \`timing_jitter\` | Time between successive \`write()\` calls | Record timestamps; compute delta |

~~~verilog
// Example: histogram of transaction payload lengths
uvm_histogram #(int) payload_dist;
initial begin
  payload_dist = new("payload_dist", 100); // 100 bins
end
always_ff @(posedge clk) begin
  if (mon.ap.can_write) begin
    my_txn txn;
    if (mon.ap.try_get(txn))
      payload_dist.write(txn.data.size());
  end
end
~~~

## TLM Generic Payload (OT TYPE)

UVM transactions typically extend \`uvm_transaction\`, which provides:

- \`record()\` / \`copy()\` / \`compare()\` methods
- \`get_timestamp()\`, \`set_timestamp()\` for timing analysis
- \`get_object_id()\`, \`set_object_id()\` for diagnosis
- \`kind\` field for categorisation (read/write, interrupt, etc.)

~~~verilog
class my_txn extends uvm_transaction;
  rand bit [31:0] addr;
  rand bit [31:0] data[];
  rand bit        is_write;

  \`uvm_object_utils(my_txn)

  function string convert2string();
    return $sformatf("addr=0x%0h data=%p write=%0d", addr, data, is_write);
  endfunction
endclass
~~~

- \`uvm_transaction\` also provides \`record_id()\`, \`is_recorded()\`, and the \`print()\` method for formatted output.
- Transaction-level reuse: one \`my_txn\` class can model AXI writes, Avalon writes, or generic memory writes by changing the \`kind\` field and constraints.

## Common Pitfalls

- **Forgetting to bind the imp to a port** — the producer's \`ap.write(txn)\` has no effect unless an \`imp\` has been registered to receive it.
- **Missing \`uvm_analysis_imp_decl\`** — without the macro, the \`put\` method is not available in the consumer class.
- **Blocking \`get()\` in a time‑critical process** — use \`try_get()\` or increase the FIFO capacity if data is being produced faster than consumed.
- **Type mismatch** — the producer's \`ap.write(txn)\` and the consumer's \`imp.put(txn)\` must use the **exact same type**; UVM does not upcast or downcast automatically.
- **Race between producer and consumer** — if the consumer reads more slowly than the producer writes, the FIFO overflows (default: overwrites oldest). Use \`try_get()\` and back‑pressure if data loss is unacceptable.

## Interview questions & answers

**Q1. What is the difference between \`uvm_analysis_port\` and \`uvm_analysis_imp\`?**

**A:** \`uvm_analysis_port\` provides a **push** API: the producer calls \`ap.write(txn)\` and all registered subscribers receive the transaction. \`uvm_analysis_imp\` provides a **pull** API: the consumer implements \`put(txn)\` which is called by the producer's port; the consumer controls exactly when the transaction is read.

**Q2. How do you connect a scoreboard to a monitor's analysis port?**

**A:** Declare \`uvm_analysis_imp_decl(my_txn)\` in the scoreboard class, implement the \`put(my_txn txn)\` method, and assign an instance of that imp to the monitor's analysis port: \`monitor.ap = my_imp_instance\`.

**Q3. What is \`uvm_analysis_fifo\` and when would you use it?**

**A:** \`uvm_analysis_fifo\` is a bounded buffer that stores transactions between a producer and consumer. Use it when the consumer cannot keep up with the producer's rate; the FIFO decouples the two, retains transactions, and the consumer reads at its own pace via \`get()\` or \`try_get()\`.

**Q4. How do you collect coverage on analysis interfaces?**

**A:** Track transaction properties (size, type, timing) using \`uvm_histogram\`, \`uvm_counter\`, or \`uvm_weighted_dist\`. Record values in \`write()\` or \`put()\` callbacks, and sample them in \`end_of_test\` or periodic intervals.

**Q5. Can multiple subscribers bind to the same analysis port?**

**A:** Yes. When \`ap.write(txn)\` is called, **all** registered subscribers receive a copy of the transaction via their \`write()\` method. This is the publish–subscribe model at the heart of UVM TLM analysis.

## Practice tasks

1. Create a \`my_monitor\` class with \`uvm_analysis_port#(my_txn)\` and a \`my_scoreboard\` with \`uvm_analysis_imp#(my_txn)\`; verify that \`put()\` is called when the monitor writes.
2. Implement a \`uvm_analysis_fifo#(my_txn)\` with capacity 8; write a producer that generates 20 transactions and a consumer that reads 15, observing the FIFO's overflow behaviour.
3. Derive a \`my_subscriber #(my_txn)\` from \`uvm_subscriber\`; implement \`write()\` to log the transaction's \`addr\` and \`is_write\` fields; connect the subscriber to the monitor's port and check that \`write()\` is invoked.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 15 (UVM TLM), Chapters 13/14 (analysis ports/exports/imps).
- UVM 1.2 User Guide — "TLM Analysis Ports and FIFOs", "Subscriber Pattern".
- Verification Academy — "UVM TLM Analysis Ports" course.
- Original prose & examples only; no copyrighted LRM text reproduced.
`,
  },
];