import type { LearningTopic } from '../types';

export const dvFoundationsTopics: LearningTopic[] = [
  {
    slug: 'systemverilog-basics',
    name: 'SystemVerilog Basics',
    difficulty: 'beginner',
    estimatedMinutes: 30,
    summary: 'A complete foundation in SystemVerilog: 4-state data types, literals, procedural blocks, arrays and queues, structs/enums, tasks/functions and the synthesizable RTL subset.',
    keyConcepts: [
      'logic vs bit vs wire',
      'always_ff / always_comb / always_latch',
      'blocking vs non-blocking',
      'packed vs unpacked arrays',
      'queues & associative arrays',
      'structs, enums & unions',
      'fork...join & mailboxes',
    ],
    body: `## Overview

SystemVerilog (IEEE 1800) is the single language used for both RTL design and verification in modern VLSI flows. This lesson builds your foundation: the type system (4-state vs 2-state), procedural blocks and the blocking/non-blocking rules, arrays/queues/structs, and testbench concurrency primitives. It ends with a complete parameterised synchronous FIFO you can simulate and synthesise.

## Learning objectives

By the end of this lesson you will be able to:

- Choose the right data type for RTL and testbench signals (\`logic\`, \`bit\`, \`wire\`, 2-state integers).
- Write clean sequential and combinational logic with \`always_ff\`, \`always_comb\` and \`always_latch\`.
- Store and manipulate data with packed/unpacked arrays, queues, associative arrays, structs and enums.
- Explain blocking vs non-blocking assignments and avoid the classic race conditions.
- Use tasks, functions, \`fork...join\` and basic inter-process communication in testbenches.
- Recognise which constructs are synthesizable and which are testbench-only.

## Where SystemVerilog fits

SystemVerilog (IEEE 1800) is one language for **design** and **verification**. It extends Verilog-2001 with stronger types, C-like data structures, object-oriented programming and assertions. The same file can contain synthesizable RTL and testbench code — the difference is the **subset** of constructs you use.

| Use | Constructs | Synthesizable? |
|---|---|---|
| RTL design | \`logic\`, \`always_ff\`, \`always_comb\`, \`assign\`, \`typedef enum/struct packed\` | Yes |
| Testbench | \`class\`, \`randomize()\`, \`fork...join\`, queues, \`mailbox\`, \`initial\`, \`#delay\`, \`=== \` | No |

## Data types

### 4-state vs 2-state

| Type | States | Size | Typical use |
|---|---|---|---|
| \`logic\` | 0, 1, X, Z | 1 bit | Default for RTL signals and TB variables |
| \`reg\` | 0, 1, X, Z | 1 bit | Legacy Verilog variable — prefer \`logic\` |
| \`wire\` | 0, 1, X, Z | 1 bit | Nets with multiple drivers, \`inout\` ports, tri-states |
| \`bit\` | 0, 1 | 1 bit | Testbench bookkeeping where X cannot occur |
| \`byte\` / \`shortint\` / \`int\` / \`longint\` | 0, 1 | 8/16/32/64 | 2-state arithmetic, loop counters, indices |
| \`integer\` | 0, 1, X, Z | 32 | Legacy 4-state loop variable — prefer \`int\` |
| \`real\` / \`shortreal\` | real numbers | 64/32 | Analog models, delays, statistics |
| \`string\` | text | dynamic | Names, messages, file paths |
| \`event\` | trigger | — | Lightweight synchronisation |

- **\`logic\`** can be driven by one continuous assignment, one \`always\` block or one module port. If a signal has **multiple drivers** (tri-state bus, \`inout\` port), declare it as \`wire\`.
- **\`bit\` and 2-state integers start at 0**, while 4-state variables start at **X**. Using \`bit\` for design signals silently converts X to 0 and hides reset/uninitialised bugs — keep \`bit\` for testbench variables only.
- \`int unsigned\` is the usual type for counters and addresses; plain \`int\` is signed.

### Literals and operators

~~~verilog
logic [7:0]  a = 8'hA5;       // sized hexadecimal
logic [3:0]  b = 4'b10_10;    // underscores improve readability
logic [15:0] c = '0;          // fill with all zeros ('1 fills with ones)
logic [7:0]  d = 8'd255;      // decimal
int          n = -42;         // signed 32-bit
~~~

- **Bitwise**: \`& | ^ ~\`; **logical**: \`&& || !\`; **reduction**: \`&a |a ^a ~&a\`; **shift**: \`<< >> <<< >>>\`.
- **Equality**: \`==\` / \`!=\` treat X/Z as unknown (the result can be X); \`===\` / \`!==\` compare 0, 1, X and Z literally — used in testbenches and assertions.
- **Concatenation** \`{a, b}\` joins vectors; **replication** \`{4{1'b1}}\` repeats a pattern.
- **Width matters**: in \`a + b\` the result width is \`max(width(a), width(b))\` — carry bits are lost silently. Use explicit widths or \`'0\` extension.

## Procedural blocks

| Block | Purpose | Assignment | Tool checks |
|---|---|---|---|
| \`always_ff\` | Sequential (flip-flops) | Non-blocking \`<=\` | Single driver per variable; event control at the top |
| \`always_comb\` | Combinational logic | Blocking \`=\` | Complete sensitivity, no unintended latches |
| \`always_latch\` | Intentional latch | Blocking \`=\` | Latch is deliberate |
| \`assign\` | Continuous assignment | \`=\` | Simple combinational expressions |
| \`initial\` | Testbench initialisation | \`=\` | Testbench only (FPGA can use for ROM init) |

~~~verilog
module counter #(parameter int WIDTH = 4) (
  input  logic             clk,
  input  logic             rst_n,
  input  logic             en,
  output logic [WIDTH-1:0] count,
  output logic             overflow
);
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n)  count <= '0;
    else if (en) count <= count + 1'b1;
  end

  assign overflow = &count;   // combinational continuous assignment
endmodule
~~~

### Blocking vs non-blocking — the one rule to remember

- **Non-blocking (\`<=\`)** updates at the end of the time step. Use it for **sequential** logic so all flip-flops sample the *old* values on the same clock edge.
- **Blocking (\`=\`)** updates immediately. Use it for **combinational** logic and testbench variables.
- **Never mix** the two styles for the same variable, and never write the same variable from two \`always\` blocks.

~~~verilog
// Non-blocking swap: both read the old values
always_ff @(posedge clk) begin
  a <= b;
  b <= a;
end
// With blocking assignments, b would already hold a's new value — not a swap
~~~

## Arrays, queues and data structures

| Container | Declaration | Size | Use |
|---|---|---|---|
| Packed array | \`logic [3:0][7:0] w;\` | fixed at compile time | bit-slicing vectors, buses |
| Unpacked fixed array | \`logic [7:0] mem [0:255];\` | fixed | memories, register files |
| Dynamic array | \`int d[];\` | runtime (\`new[n]\`) | variable-length stimulus |
| Queue | \`int q[$];\` | runtime | FIFO-like TB containers (\`push_back\`, \`pop_front\`) |
| Associative array | \`int m[string];\` | sparse | scoreboards, register maps by name |

~~~verilog
typedef enum logic [1:0] { IDLE, RUN, DONE, ERR } state_t;
typedef struct packed {
  logic       valid;
  logic [7:0] data;
  logic [3:0] last;
} beat_t;

state_t state, next_state;
beat_t  beat;
beat_t  buffer [0:7];      // unpacked array of structs
int     counts [string];   // counts["read"]++

initial begin
  beat       = '0;
  beat.valid = 1'b1;
  beat.data  = 8'h55;
  counts["read"] = 1;
end
~~~

- **\`typedef struct packed\`** keeps fields addressable by name and also lets the whole struct be used as a vector.
- **\`typedef enum\`** gives readable states; \`state == IDLE\` is clearer than \`state == 2'b00\`. Always add a \`default\` in \`case\` to recover from illegal encodings.
- **Queues** support \`push_front/back\`, \`pop_front/back\`, indexing \`q[0]\`, \`q.size()\` and slicing.
- **Associative arrays** are ideal for sparse data, e.g. a scoreboard keyed by transaction id.

## Tasks, functions and concurrency

- \`function\` returns a value and executes in zero time; \`task\` can consume time and returns results through \`output\` arguments.
- Declare TB tasks/functions \`automatic\` so recursive or concurrent calls do not share local variables.
- \`ref\` passes a variable by reference; \`const ref\` is read-only but avoids copying large arrays.
- \`fork ... join\` runs processes in parallel; \`join_any\` continues when the first finishes; \`join_none\` continues immediately. Use \`wait fork\` or \`disable fork\` to clean up.

~~~verilog
task automatic drive_and_wait(ref logic req, input int cycles);
  req = 1'b1;
  repeat (cycles) @(posedge clk);
  req = 1'b0;
endtask

initial begin
  fork
    begin : stimulus
      drive_and_wait(req, 4);
    end
    begin : timeout
      repeat (100) @(posedge clk);
      $display("Timeout waiting for response");
    end
  join_any
  disable fork;        // kill the remaining branch
end
~~~

Inter-process communication primitives:

| Primitive | Purpose |
|---|---|
| \`event\` + \`->\` / \`@\` | Simple notification between processes |
| \`semaphore\` | Mutual exclusion / resource counting (\`get\`, \`put\`) |
| \`mailbox\` | Typed FIFO channel between processes (\`put\`, \`get\`, \`try_get\`) |

## Worked example: 4-entry synchronous FIFO

~~~verilog
module sync_fifo #(parameter int DATA_W = 8, parameter int DEPTH = 4) (
  input  logic              clk,
  input  logic              rst_n,
  input  logic              push,
  input  logic              pop,
  input  logic [DATA_W-1:0] din,
  output logic [DATA_W-1:0] dout,
  output logic              full,
  output logic              empty,
  output logic [$clog2(DEPTH+1)-1:0] count
);
  localparam int PTR_W = $clog2(DEPTH);
  logic [DATA_W-1:0] mem [0:DEPTH-1];
  logic [PTR_W-1:0]  wptr, rptr;

  assign empty = (count == 0);
  assign full  = (count == DEPTH);
  assign dout  = mem[rptr];

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      wptr <= '0; rptr <= '0; count <= '0;
    end else begin
      if (push && !full) begin
        mem[wptr] <= din;
        wptr      <= wptr + 1'b1;
      end
      if (pop && !empty) rptr <= rptr + 1'b1;
      case ({push && !full, pop && !empty})
        2'b10:   count <= count + 1'b1;
        2'b01:   count <= count - 1'b1;
        default: count <= count;
      endcase
    end
  end
endmodule
~~~

Study this example: \`localparam\` sizing, \`$clog2\`, \`logic\` vs unpacked memory, one \`always_ff\` for the state elements, boundary conditions (\`!full\`, \`!empty\`), and a \`case\` covering simultaneous push+pop.

## Common pitfalls

- **Mixing blocking and non-blocking** in one sequential block → simulation/synthesis mismatch.
- **Using \`bit\` for RTL** so X values turn into 0 and mask un-reset registers.
- **Multiple drivers on \`logic\`** (e.g. assigning in two \`always\` blocks) → compile errors or X.
- **Latch inference** in \`always_comb\` when a signal is not assigned on every path; assign defaults at the top of the block.
- **Width/sign bugs** — \`count + 1'b1\` vs \`count + 1\`, comparing signed and unsigned values.
- **\`case\` without \`default\`** in combinational logic → latch.
- **Delays (\`#10\`) in synthesizable code** — ignored by synthesis and cause simulation/synthesis mismatch.

## Interview questions & answers

**Q1. What is the difference between \`logic\`, \`bit\`, \`reg\` and \`wire\`?**
A: \`logic\` and \`reg\` are 4-state variables (0, 1, X, Z); \`logic\` is the modern replacement for \`reg\`. \`wire\` is a net for continuous or multi-driver connections (including \`inout\` ports). \`bit\` is a 2-state variable that starts at 0 and hides X/Z.

**Q2. Why is \`always_comb\` preferred over \`always @(*)\`?**
A: Tools verify the sensitivity list is complete, reject inferred latches unless \`always_latch\` is used, enforce that the variable is not driven by another process, and execute the block once at time zero (useful for initialisation).

**Q3. When must you use \`wire\` instead of \`logic\`?**
A: When a signal has multiple drivers — tri-state buses, bidirectional/inout ports — or drives a net-type port. A \`logic\` variable cannot be driven by multiple continuous assignments.

**Q4. What happens if you use blocking assignments for sequential logic?**
A: Ordering inside the block changes the result — later statements see updated values, so simulation behaves as if flip-flops chained within the same clock edge. Synthesis still infers separate flops, producing a mismatch and race conditions.

**Q5. How does \`fork...join_none\` differ from \`fork...join\`?**
A: \`join\` blocks until all forked processes finish; \`join_any\` continues when the first completes; \`join_none\` lets the parent continue immediately while children run in the background. Use \`wait fork\` or \`disable fork\` to manage orphaned threads.

**Q6. What is the difference between \`==\` and \`===\`?**
A: \`==\` yields X when either operand has X/Z bits; \`===\` compares all four states exactly and always returns 0 or 1. \`===\` is common in testbenches and case statements.

## Practice tasks

1. Write a parameterized up/down counter with synchronous load and saturating limits using only \`always_ff\` + \`always_comb\`.
2. Extend the FIFO above to emit \`overflow\`/\`underflow\` pulses on push-when-full and pop-when-empty.
3. Create a queue of random 8-bit transactions and sort it by a \`last\` field.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — data types, arrays, procedural blocks.
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapters 2–4.
- Verification Academy — "SystemVerilog Data Types" and "Procedural Blocks".
- Sutherland HDL papers on \`always_ff\` / \`always_comb\` coding guidelines.
`,
  },
  {
    slug: 'oop-concepts',
    name: 'OOP Concepts',
    difficulty: 'beginner',
    estimatedMinutes: 28,
    summary: 'Classes, handles, inheritance, virtual methods, polymorphism, $cast and deep copy — the object model every UVM testbench is built on, with practical verification examples.',
    keyConcepts: [
      'classes vs objects (handles)',
      'properties, methods & visibility',
      'inheritance & virtual methods',
      'polymorphism & $cast',
      'static members & parameterized classes',
      'copy, clone & comparison',
    ],
    body: `## Overview

Verification is software engineering wrapped around hardware. Classes, handles, inheritance, virtual methods and polymorphism are the building blocks of every UVM testbench. This lesson explains the SystemVerilog object model precisely — including where copy semantics and handle aliasing bite — and shows how transaction class hierarchies and \`$cast\` are used in practice.

## Learning objectives

- Model testbench data and components with SystemVerilog \`class\`es.
- Explain the difference between an object and a handle, and avoid shared-handle bugs.
- Use inheritance, \`virtual\` methods, \`super\` and \`$cast\` to build reusable verification components.
- Control visibility with \`local\` and \`protected\`, and use \`static\` and parameterized classes correctly.
- Implement shallow vs deep copy and explain why UVM's \`do_copy\` matters.

## Why OOP in verification

A testbench is a small software system: transactions, drivers, monitors, scoreboards, sequences and environments. Classes give you:

- **Encapsulation** — keep transaction fields and helper methods together.
- **Inheritance** — specialise a base transaction or base test without editing it.
- **Polymorphism** — a UVM driver handles any transaction derived from its base type.
- **Dynamic lifetimes** — objects are created, randomised, copied and garbage-collected at runtime.

UVM itself is a class library: \`uvm_component\`, \`uvm_object\`, \`uvm_sequence_item\`, \`uvm_sequence\` are all classes. Understanding handles and virtual dispatch makes UVM predictable instead of magical.

## Classes, objects and handles

~~~verilog
class Packet;
  bit [7:0]  data;
  int        length;

  function new(bit [7:0] data = 0, int length = 1);
    this.data   = data;
    this.length = length;
  endfunction

  function void print();
    $display("data=0x%02h length=%0d", data, length);
  endfunction
endclass

Packet p1, p2;          // handles (null by default)
initial begin
  p1 = new(8'hAA, 4);   // object created; p1 refers to it
  p2 = p1;              // p2 is another handle to the SAME object
  p2.data = 8'hBB;
  p1.print();           // prints data=0xBB — both handles see one object
end
~~~

- A **class variable is a handle** (like a pointer). \`Packet p;\` allocates no object until \`new\`.
- Assigning handles (\`p2 = p1\`) **does not copy** the object.
- Objects live until no handle references them; you cannot free them explicitly.
- Accessing a member through a \`null\` handle is a runtime error — check \`if (p != null)\` when a handle is optional.

## Properties, methods and visibility

| Keyword | Meaning |
|---|---|
| \`local\` | Visible only inside the class that declares it |
| \`protected\` | Visible in the class and its derived classes |
| (default) public | Visible everywhere the handle is visible |
| \`static\` | One copy shared by all instances; accessible via \`ClassName::member\` |
| \`virtual\` (method) | Can be overridden and dispatched at runtime |
| \`pure virtual\` | Must be implemented by a derived class (class becomes \`virtual class\`) |
| \`extern\` | Method prototype inside the class, body defined outside (\`function void Packet::print();\`) |

- **\`this\`** refers to the current object; **\`super\`** refers to the base-class version of a method or constructor.
- **\`super.new(...)\`** must be called in a derived constructor (first statement) to initialise the base part.
- A \`static\` method cannot access non-static members and is called as \`Packet::count()\`.

~~~verilog
class Base;
  int id;
  function new(int id = 0);
    this.id = id;
  endfunction
  virtual function string convert2string();
    return $sformatf("Base(id=%0d)", id);
  endfunction
endclass
~~~

## Inheritance and polymorphism

~~~verilog
class EthPkt extends Packet;
  bit [47:0] dst_mac;
  bit [47:0] src_mac;
  bit [15:0] ether_type;

  function new(bit [7:0] data = 0, int length = 1);
    super.new(data, length);     // always initialise the base
    ether_type = 16'h0800;       // default: IPv4
  endfunction

  virtual function void print();
    super.print();
    $display("dst=%012h src=%012h type=%04h", dst_mac, src_mac, ether_type);
  endfunction
endclass
~~~

### Virtual dispatch

~~~verilog
Packet p;
EthPkt e;
p = new(8'h11, 1);      // base object
p = e;                  // base handle may hold a derived object (upcast, implicit)
e = p;                  // ILLEGAL without a cast: derived handle needs an explicit $cast
if (!$cast(e, p))       // runtime check; returns 0 if p is not an EthPkt
  $display("p is not an EthPkt");
~~~

- If \`print()\` is declared \`virtual\` in the base class, \`p.print()\` calls \`EthPkt::print()\` when \`p\` actually holds an \`EthPkt\`.
- If \`print()\` is **not** virtual, the base version is called based on the handle type — a classic bug.
- Always declare methods you intend to override as \`virtual\` in the base class.
- \`$cast(derived_handle, base_handle)\` checks the object's real type at runtime and copies the handle only if it is compatible.

### Abstract base classes

~~~verilog
virtual class base_item extends uvm_sequence_item;   // cannot be instantiated directly
  pure virtual function bit [7:0] get_id();          // every derived class must implement
endclass
~~~

UVM relies heavily on abstract base classes such as \`uvm_sequence_item\` and \`uvm_phase\`.

## Copying objects: shallow vs deep

SystemVerilog provides \`clone()\`, \`copy()\` and \`compare()\` methods on classes, but by default they copy **only the top-level class properties** for objects that contain handles:

~~~verilog
class Burst;
  bit [31:0] addr;
  int        len;
  byte       payload[];    // dynamic array — a handle-like property

  // Deep copy helper
  function void copy_from(Burst rhs);
    this.addr = rhs.addr;
    this.len  = rhs.len;
    this.payload = new[rhs.payload.size()](rhs.payload);   // new array copy
  endfunction
endclass
~~~

- Assigning \`b2 = b1\` shares the object — no copy at all.
- \`b2 = b1.clone()\` creates a **shallow** copy: fields copied, but nested objects/dynamic arrays may still be shared unless the class overrides \`do_copy\` (in UVM) or you write a custom deep-copy method.
- In UVM, override \`do_copy\`, \`do_compare\`, \`convert2string\` and register fields with the field macros (or implement \`__m_uvm_field_automation\`) — covered in the UVM lessons.

## Static members & parameterized classes

~~~verilog
class Counter #(type T = int);
  static int instance_count = 0;
  T value;

  function new();
    instance_count++;
    value = '0;
  endfunction

  function T get();
    return value;
  endfunction
endclass

Counter #(bit [7:0]) c8 = new();   // 8-bit counter
Counter #(int)       c32 = new();  // 32-bit counter
~~~

- **Parameterized classes** let one implementation serve multiple data widths/types — e.g. \`class fifo #(type T = logic [31:0], int DEPTH = 16)\`.
- A \`static\` member is per specialisation: \`Counter#(int)::instance_count\` and \`Counter#(bit[7:0])::instance_count\` are different variables.

## Randomisation inside classes (preview)

Classes integrate with the constraint solver: mark fields \`rand\` / \`randc\`, write \`constraint\` blocks, and call \`obj.randomize()\`. The next lesson covers constraints in depth.

~~~verilog
class AddrRange;
  rand bit [31:0] addr;
  constraint c_range { addr inside {[32'h1000 : 32'h1FFF]}; }
endclass
~~~

## Worked example: transaction family

~~~verilog
class Txn;
  rand bit [3:0]  id;
  rand bit [31:0] addr;
  rand bit [31:0] data;
  bit             is_write;

  virtual function string convert2string();
    return $sformatf("%s id=%0d addr=0x%08h data=0x%08h",
                     is_write ? "WR" : "RD", id, addr, data);
  endfunction
endclass

class AxiTxn extends Txn;
  rand bit [2:0]  burst_len;
  rand bit [1:0]  burst_size;
  bit [1:0]       resp;

  virtual function string convert2string();
    return $sformatf("%s len=%0d size=%0d resp=%0d",
                     super.convert2string(), burst_len, burst_size, resp);
  endfunction
endclass

// Polymorphic scoreboard queue
Txn exp_q[$];
initial begin
  AxiTxn a = new();
  a.is_write = 1;
  a.addr = 32'h2000_0000;
  exp_q.push_back(a);                  // upcast: AxiTxn stored as Txn
  foreach (exp_q[i]) $display("%s", exp_q[i].convert2string());  // virtual dispatch
end
~~~

## Common pitfalls

- **Forgetting \`virtual\`** on methods you override → the base implementation is called and specialised behaviour silently disappears.
- **Sharing handles instead of copying** — passing the same transaction object to both expected and actual queues; later stimulus modifies both.
- **Missing \`super.new()\`** in a derived constructor leaves base fields uninitialised.
- **\`null\` handle access** — call a method on a handle that was never constructed or failed \`$cast\`.
- **Calling a pure virtual method** from the base constructor (the derived override is not ready yet).
- **Static members expecting per-instance values** — \`static\` is shared by every instance.
- **Casting without checking** — always test the return value of \`$cast\`.

## Interview questions & answers

**Q1. What is the difference between an object and a handle in SystemVerilog?**
A: A handle is a variable that refers to an object (like a pointer). \`new\` creates the object and returns a handle; assigning one handle to another makes both refer to the same object — there is no implicit copy.

**Q2. Why are methods declared \`virtual\`?**
A: A virtual method is dispatched at runtime based on the actual object type, not the handle type. Without \`virtual\`, calling through a base-class handle invokes the base implementation, breaking polymorphism in testbenches and UVM.

**Q3. What does \`$cast\` do and when do you need it?**
A: \`$cast(derived, base)\` checks at runtime whether the object referenced by \`base\` is assignment-compatible with \`derived\`; if so it copies the handle and returns 1, otherwise returns 0. Upcasting (derived→base) is implicit; downcasting (base→derived) requires \`$cast\`.

**Q4. What is the difference between \`local\` and \`protected\`?**
A: \`local\` members are accessible only inside the class where they are declared. \`protected\` members are also accessible in derived classes. Both are hidden from external code using the handle.

**Q5. How do shallow and deep copies differ?**
A: A shallow copy duplicates the top-level properties; nested objects and handles still point to the same data. A deep copy duplicates nested objects/arrays too, so modifying the copy does not affect the original. SystemVerilog's default \`clone()\`/assignment is shallow; UVM's \`do_copy\` must be used for deep copies.

**Q6. When would you make a class \`virtual\`?**
A: When it is an abstract base class that should never be instantiated directly — it defines the interface (often with pure virtual methods) and concrete behaviour lives in derived classes (e.g. \`uvm_sequence_item\` or a base transaction). Also, \`virtual class\` with \`static\` methods is a common namespace pattern.

## Practice tasks

1. Define \`class Packet\` with \`rand\` fields, a \`convert2string()\` method and a derived \`JumboPacket\` that overrides it. Store both in one queue and print via the base handle.
2. Add a proper deep-copy \`copy_from()\` method for a class containing a dynamic array and a nested object handle.
3. Use \`$cast\` in a scoreboard to check whether an incoming \`Txn\` handle is an \`AxiTxn\` before reading burst fields.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 8 (Classes) and Chapter 7 (Aggregate data types).
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapters 5–6 (Classes, Randomisation).
- Verification Academy — "SystemVerilog OOP" course.
- UVM 1.2 User Guide — object model overview (\`uvm_object\`, \`uvm_component\`).
`,
  },
  {
    slug: 'constraints',
    name: 'Constraints',
    difficulty: 'intermediate',
    estimatedMinutes: 32,
    summary: 'Constrained random verification in depth: rand/randc, constraint blocks, implication, distribution, foreach, solve-before, inline constraints and random stability.',
    keyConcepts: [
      'rand and randc',
      'constraint blocks & implication',
      'dist and inside',
      'foreach & unique',
      'solve ... before',
      'inline constraints & soft constraints',
      'random stability and seeding',
    ],
    body: `## Overview

Constrained-random verification (CRV) replaces hand-written vectors with a solver that generates legal, varied stimulus from a seed. This lesson covers everything from \`rand\` / \`randc\` and constraint operators to probability control with \`dist\` and \`solve ... before\`, plus layered stimulus using inline constraints, soft constraints and \`constraint_mode()\`.

## Learning objectives

- Explain why constrained-random verification (CRV) finds bugs directed tests miss.
- Write legal, non-conflicting constraint blocks using implication, \`dist\`, \`inside\`, \`foreach\` and \`unique\`.
- Control probability distributions with \`solve ... before\`, \`dist\` weights and \`soft\` constraints.
- Use inline constraints, \`constraint_mode()\` and \`rand_mode()\` to layer stimulus without editing the base class.
- Debug \`randomize()\` failures and understand seed stability.

## Why constrained random?

A directed test checks one scenario the engineer already thought of. Constrained-random verification generates **millions of legal, varied transactions** from a seed, exploring combinations nobody wrote by hand. Your job shifts from writing stimulus to writing **constraints that describe legal input space** — and then measuring what got covered.

~~~text
   constraints (legal space)          randomize()              DUT + scoreboard
  ┌────────────────────────┐      ┌──────────────────┐      ┌──────────────────┐
  │ bus protocol rules     │ ───▶ │ solver picks a   │ ───▶ │ check results,   │
  │ ranges, alignment      │      │ valid assignment │      │ collect coverage │
  │ error-injection hooks  │      │ from the seed    │      │                  │
  └────────────────────────┘      └──────────────────┘      └──────────────────┘
~~~

A seed reproduces the exact same transaction sequence, so every failure can be replayed and debugged.

## rand, randc and randomize()

~~~verilog
class Packet;
  rand  bit [7:0]  length;        // uniform random each call
  randc bit [3:0]  port_id;       // random cyclic: no repeats until all values used
  rand  bit [31:0] addr;
  rand  bit [7:0]  payload[];     // dynamic array — solver sizes and fills it
  bit              is_error;      // not rand: set by the test, not the solver

  constraint c_len  { length inside {[1:64]}; }
  constraint c_addr { addr[1:0] == 2'b00; }          // 4-byte aligned
  constraint c_size { payload.size() == length; }
endclass

Packet p = new();
initial begin
  repeat (10) begin
    if (!p.randomize()) $fatal(1, "randomize failed");
    $display("len=%0d port=%0d addr=0x%08h", p.length, p.port_id, p.addr);
  end
end
~~~

- **\`rand\`**: chosen uniformly from the solution set on every \`randomize()\` call (weighted by constraints).
- **\`randc\`**: cycles through all values in a random order before repeating — ideal for port/channel selection, round-robin IDs.
- **\`randomize()\`** returns 1 on success and 0 if constraints conflict. Always check the return value.
- **\`randomize(field1, field2)\`** restricts randomisation to the listed fields (others keep their values).
- **\`pre_randomize()\` / \`post_randomize()\`** hooks run before/after the solver; use them to compute non-random derived fields or fix up state.

## Constraint blocks

| Form | Example | Meaning |
|---|---|---|
| Relational | \`a < b; a + b == 10;\` | Arithmetic relations |
| Set membership | \`addr inside {[0:255], 32'h1000};\` | Range or list |
| Implication | \`is_write -> len inside {[1:16]};\` | If \`is_write\` then \`len\` limited |
| If / else | \`if (mode == 1) len == 4; else len == 8;\` | Conditional constraints |
| Distribution | \`len dist {1 := 5, [2:8] :/ 3};\` | Weighted distribution |
| Iteration | \`foreach (payload[i]) payload[i] != 0;\` | Per-element constraints |
| Uniqueness | \`unique {a, b, c};\` | All listed values differ |
| Disable | \`constraint c_err { is_error == 0; }\` + \`c_err.constraint_mode(0);\` | Toggle constraints at runtime |
| Soft | \`soft addr[1:0] == 2'b00;\` | Default that inline constraints can override |

### Why \`solve ... before\` matters

Without guidance, the solver treats all solutions as equally likely. That often skews the distribution of dependent variables. \`solve a before b\` tells the solver to choose \`a\` first and then \`b\`, which produces the distribution you intuitively expect.

~~~verilog
class Burst;
  rand bit [1:0] size;     // 0:1B 1:2B 2:4B 3:8B
  rand bit [7:0] len;
  constraint c_order { solve size before len; }
  constraint c_len   { len dist {1 := 4, [2:8] :/ 4, [16:32] :/ 2}; }
endclass
~~~

Only use \`solve ... before\` when variables are related through constraints; overusing it can slow the solver or leave it unsolved for cyclic dependencies.

### Distribution operators

- \`value := weight\` gives each listed value/range its own weight.
- \`[lo:hi] :/ weight\` divides the weight **across** the range (each value gets \`weight / number_of_values\`).

~~~verilog
constraint c_dist {
  length dist { 1 := 10, 2 := 20, [4:8] :/ 30, [16:64] :/ 40 };
  // '1' is 10x as likely as any single value in [4:8]
}
~~~

## Layering stimulus without editing the class

Real testbenches reuse one transaction class across tests. Layer variation with:

1. **Inline constraints** on \`randomize() with { ... }\`:

~~~verilog
assert(p.randomize() with { is_write == 1; addr inside {[32'h4000:32'h4FFF]}; });
~~~

2. **Constraint inheritance** — extend the class and add constraints:

~~~verilog
class ErrPacket extends Packet;
  constraint c_err { is_error dist {1 := 1, 0 := 9}; }
endclass
~~~

3. **Random variables in sequences** (UVM):

~~~verilog
class wr_seq extends uvm_sequence #(Packet);
  rand bit [7:0] fixed_len;
  constraint c_fixed { fixed_len inside {[8:16]}; }
  \`uvm_object_utils(wr_seq)
  \`uvm_declare_p_sequencer(uvm_sequencer #(Packet))
  virtual task body();
    Packet p = Packet::type_id::create("p");
    start_item(p);
    if (!p.randomize() with { length == fixed_len; })
      \`uvm_error("SEQ", "randomize failed")
    finish_item(p);
  endtask
endclass
~~~

4. **\`constraint_mode(0)\` / \`rand_mode(0)\`** to disable a named constraint or a field's randomisation at runtime.

## Worked example: legal AXI-style write burst

~~~verilog
class AxiWriteTxn;
  rand bit [31:0] addr;
  rand bit [7:0]  len;          // beats - 1  (AXI AxLEN)
  rand bit [2:0]  size;         // bytes per beat = 2**size
  rand bit [3:0]  id;
  rand bit        addr_unaligned;
  rand bit [7:0]  data[];

  constraint c_align {
    addr_unaligned == 0 -> addr[3:0] == 4'h0;        // 16-byte aligned normally
    addr inside {[32'h1000_0000 : 32'h1000_FFFF]};
  }

  constraint c_burst {
    len  dist { 0 := 5, [1:7] :/ 3, [8:15] :/ 2 };
    size inside {[0:3]};
    solve size before len;
    (len + 1) * (1 << size) <= 256;                  // max 256 bytes per burst
    (len + 1) <= 16;                                 // 4 KB boundary rule simplified
  }

  constraint c_data {
    data.size() == (len + 1) * (1 << size);
    foreach (data[i]) data[i] inside {8'h00, [8'h01:8'hFE]};
  }

  constraint c_soft {
    soft id inside {[0:3]};
  }
endclass
~~~

**Reading the constraints:** implication keeps alignment conditional; \`solve size before len\` selects the beat size first; the burst length is then limited by the 256-byte cap; \`soft\` gives a preferred ID that inline constraints can override.

~~~verilog
AxiWriteTxn t = new();
initial begin
  assert(t.randomize() with { len == 15; size == 2; });   // override for a long 4-byte-beat burst
end
~~~

## Debugging randomize failures

- **\`randomize()\` returns 0** when constraints conflict. Inline constraints that contradict a hard constraint are the usual cause.
- Use the solver's constraint-failure debug options (e.g. VCS \`+ntb_solver_debug=extended\`, Questa \`-solvefaildebug\`) or bisect by disabling constraint blocks one at a time.
- Start minimal: comment out constraints, re-enable one by one, and print values.
- Constraint with \`dist\` showing surprising frequencies? Check whether another variable should be \`solve ... before\` it.
- \`randc\` variables are per-instance and reset when the object is re-created — don't expect cycling across different objects.

## Random stability and seeding

- Every process has its own RNG state derived from the simulator seed and hierarchy. Use \`+ntb_random_seed=<n>\` or \`+ntb_random_seed_automatic\` on the simulator command line.
- \`$urandom\` / \`$urandom_range\` draw from the current process RNG; \`$random\` is the legacy Verilog function whose seed argument makes it order-dependent — avoid mixing them.
- \`obj.srandom(seed)\` seeds one object's RNG for repeatable local behaviour.
- Adding or removing a process can change how many random numbers other processes draw if they share a parent RNG — prefer per-object randomisation via \`randomize()\` for stability.
- Always log the seed with every regression run so failures can be reproduced.

## Common pitfalls

- **Ignoring the return value** of \`randomize()\` — a failed randomisation silently leaves stale values.
- **Hard constraints that block error injection** — make error knobs \`soft\` or disable the constraint with \`constraint_mode(0)\`.
- **Using \`$\` inside constraints** (e.g. \`$countones\`) is allowed only where the solver supports it; prefer plain boolean/array constraints.
- **Expecting uniform distribution without \`solve ... before\`** when variables are interdependent.
- **Randomising the same object from two processes** — share through a sequencer instead.
- **Skipping boundary values** — add directed corner cases and weights for min/max values in \`dist\`.

## Interview questions & answers

**Q1. What is the difference between \`rand\` and \`randc\`?**
A: \`rand\` chooses any valid value each time (uniform over the solution set). \`randc\` chooses randomly among values not yet used in the current cycle and only repeats after every possible value has appeared once — useful for unique IDs or round-robin ports.

**Q2. What does \`solve a before b\` do?**
A: It orders the solving process so \`a\` is chosen first and \`b\` is solved conditionally afterwards, producing the expected distribution when \`b\`'s range depends on \`a\`. Without it, the solver may bias the distribution.

**Q3. Difference between \`:=\` and \`:/ \` in \`dist\`?**
A: \`v := w\` assigns weight \`w\` to that specific value (or uniformly to a range item as a whole); \`[lo:hi] :/ w\` splits weight \`w\` equally among all values in the range. So \`:= 10\` on a 16-value range makes each value 10× more likely than \`:/ 10\` would.

**Q4. How do you inject errors while keeping base constraints intact?**
A: Use \`soft\` constraints for defaults and override them in \`randomize() with {...}\`, override \`constraint_mode(0)\` on a named error-related constraint, or derive an error class. Keep error knobs as \`rand\` fields so error injection is itself randomised.

**Q5. Why did my \`randomize()\` return 0?**
A: The constraints are contradictory for the given call (including inline constraints). Common causes: inline constraints conflicting with a hard \`==\` constraint, an empty \`inside\` intersection, or \`foreach\` on an array whose size is fixed by another constraint.

**Q6. What are \`pre_randomize()\` and \`post_randomize()\` used for?**
A: They are automatic callbacks around the solver. \`pre_randomize()\` can adjust state before solving; \`post_randomize()\` computes derived fields (checksums, parity, addresses) that should not be random themselves.

## Practice tasks

1. Write a \`TcpHeader\` class with flags, window size (dist prefer 0, 1–255, 1024), payload length and a constraint that SYN/FIN packets have no payload.
2. Add a \`soft\` constraint for destination port 80/443 and override it inline to test an ephemeral port.
3. Create a test that randomises 1,000 \`AxiWriteTxn\` objects with error injection on 10% of them and print the histogram of \`len\`.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 18 (Constrained random value generation).
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapters 6–8.
- Verification Academy — "SystemVerilog Random Constraints" and "Random Stability".
- *The UVM Primer* (Ray Salemi) — randomisation in sequences.
`,
  },
];
