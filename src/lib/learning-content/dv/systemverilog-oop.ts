import type { LearningTopic } from '../types';

export const dvFoundationsTopics: LearningTopic[] = [
  {
    slug: 'systemverilog-basics',
    name: 'SystemVerilog Basics',
    difficulty: 'beginner',
    estimatedMinutes: 40,
    summary: 'A complete foundation in SystemVerilog for RTL and verification: 4-state and 2-state data types, literals and signedness, procedural blocks and assignment rules, packed and unpacked arrays, queues, dynamic and associative arrays, structs, enums and strings, tasks and functions, and the synthesizable subset.',
    keyConcepts: [
      '4-state (logic, integer, time) vs 2-state (bit, int, byte, shortint, longint) types and X/Z propagation',
      'Literal formats, sized/unsized numbers, signedness rules and casts',
      'always_comb, always_ff, always_latch and why non-blocking assignments belong in sequential logic',
      'Packed vs unpacked arrays; fixed, dynamic, associative arrays and queues',
      'Structs (packed/unpacked), unions, typedefs and enums with methods',
      'Strings and string methods',
      'Tasks vs functions: automatic vs static lifetime, ref/input/output/inout arguments, return',
      'Parameters, localparam and generate constructs for reusable hardware',
      'What is synthesizable RTL versus testbench-only SystemVerilog'
    ],
    body: `## Overview

SystemVerilog is the single language used for both the hardware design (RTL) and the testbench that verifies it. That dual role explains both its power and its pitfalls: it offers 4-state simulation semantics for accurate hardware modelling, 2-state types for fast testbench code, powerful data structures such as queues and associative arrays for verification, and synthesizable subsets such as \`always_ff\` and \`always_comb\` for hardware description.

This lesson is the foundation for everything that follows: classes and UVM components are built on SystemVerilog's type system, procedural semantics and task/function rules; assertions rely on its sampling and 4-state semantics; and solid RTL knowledge is essential for writing reference models and understanding what the DUT should do. We cover the language from data types up, with emphasis on the rules that cause real bugs: signedness, 4-state versus 2-state, blocking versus non-blocking assignments, array kinds and object lifetimes.

## What you'll learn

- Choose between 4-state and 2-state data types and explain X/Z propagation and default values.
- Read and write SystemVerilog literals, sized values, signed arithmetic and casts accurately.
- Use \`always_comb\`, \`always_ff\` and \`always_latch\` correctly and apply blocking/non-blocking assignment rules.
- Distinguish packed and unpacked arrays and use fixed, dynamic, associative arrays and queues for the right jobs.
- Define and use structs, enums, typedefs and strings with their common methods.
- Write tasks and functions with correct argument directions, lifetimes and return mechanisms.
- Use parameters, localparams and generate loops to write reusable, parameterised modules.
- Separate synthesizable RTL constructs from testbench-only features.

## Getting the most out of this lesson

Do not try to memorise every type and operator at once. Anchor everything to two questions: **How many states does this value have?** (4-state hardware signals vs 2-state testbench values) and **Does this code need to become hardware?** (synthesizable RTL vs simulation-only verification code). Most SystemVerilog mistakes come from mixing those worlds: using a queue in RTL, using a 2-state \`int\` for a signal that must show X during reset, using blocking assignments in a clocked always block, or forgetting that a \`function\` cannot consume time.

Type the examples into a simulator and print values and bit widths. Observing how \`logic\`, \`bit\`, signed and unsigned behave under arithmetic and X injection builds intuition far faster than reading rules alone.

## Data types: 4-state versus 2-state

SystemVerilog has two-state and four-state types:

| Type | States | Default value | Typical use |
|---|---|---|---|
| \`logic\` / \`reg\` | 4 (0,1,X,Z) | X | RTL signals and variables; testbench signals needing X detection |
| \`wire\` | 4 | Z | Nets driven by continuous assignments or module outputs |
| \`integer\` | 4 | X | 32-bit signed general purpose (signed by default) |
| \`time\` | 4 | X | 64-bit unsigned time values (unsigned by default) |
| \`bit\` | 2 (0,1) | 0 | Testbench variables, coverage/random code, counters where X impossible |
| \`byte\`, \`shortint\`, \`int\`, \`longint\` | 2 | 0 | Signed 8/16/32/64-bit integers (testbench, classes, loops) |
| \`logic signed/unsigned\`, \`bit signed/unsigned\` | as specified | X or 0 | Packed vectors with explicit signedness |
| \`real\`, \`shortreal\`, \`realtime\` | floating point | 0.0 | Testbench calculations only (not synthesizable) |
| \`string\` | dynamic | empty | Testbench messages and names (not synthesizable) |

Key rules and consequences:

- **\`logic\` does not mean 2-state.** It is a 4-state type. It can be used for both nets and variables in most contexts (replacing Verilog \`reg\` and sometimes \`wire\`), but if a signal has multiple drivers you should still use \`wire\` (or let the tool report multiple drivers). Use \`logic\` for signals driven by one continuous assignment, module port or procedural block.
- **\`bit\` and 2-state integer types have no X/Z.** An uninitialised \`bit\` is 0, not X. This makes testbench models faster and avoids spurious X, but it also means a 2-state variable can never reveal uninitialised DUT signals or X propagation. Use 4-state types at DUT boundaries and for scoreboard data copied from sampled signals.
- **Default values matter at time zero.** An uninitialised \`logic\` or \`integer\` reads X; an uninitialised \`int\` or \`bit\` reads 0. A counter written with \`int count;\` in RTL might synthesize identically in some tools but simulate starting at 0 instead of X, hiding a missing reset. RTL should normally use 4-state types (\`logic\`) so missing resets show as X.
- **Signedness defaults differ.** \`integer\` is signed; \`time\` is unsigned. Plain \`logic [7:0]\` and \`bit [7:0]\` are unsigned; add \`signed\` before the range or after the type (\`logic signed [7:0]\`) when signed arithmetic is needed. Mixing signed and unsigned operands in an expression converts unsigned in many contexts; be explicit with casts (\`signed\'()\`, \`unsigned\'()\`) or avoid mixing.
- **\`typedef\` gives names to types.** \`typedef logic [31:0] word_t;\` then \`word_t data;\`. Typedefs make wide vectors and structs self-documenting and are essential for parameterised classes and UVM configuration objects.

## Literals, operators and casts

Number literals follow the pattern \`<size>\'<base><digits>\`, for example:

~~~systemverilog
logic [7:0]  a = 8'hA5;        // 8-bit hex A5
logic [15:0] b = 16'b1010_0101_0000_1111; // underscores are ignored
int          c = 'd42;         // unsized decimal 42
int          d = -32'sd5;      // signed decimal -5 in 32 bits
logic [3:0]  e = 4'b1x0z;      // 4-state literal with X and Z
logic [7:0]  f = '1;           // all ones (fills to width)
logic [7:0]  g = '0;           // all zeros
logic [7:0]  h = 'x;           // all X
~~~

Notes:

- Unsized values default to at least 32 bits (larger if needed by the context); sized literals are zero-extended if assigned to a wider vector, or truncated if narrower. Truncation warnings from lint are your friend.
- \`\'1\`, \`\'0\`, \`\'x\`, \`\'z\` are fill literals that expand to the full width of the context, avoiding size mismatches like \`8\'hFF\` assigned to a 16-bit signal (which zero-extends to 16\'h00FF).
- Underscores in numeric literals improve readability and are ignored by the compiler.
- Signed literals use \`s\` in the base specifier (\`8\'sd5\`); the \`\'sd\` form is signed, \`\'d\` is unsigned.

Operators include the usual arithmetic (\`+ - * / %\`), bitwise (\`& | ^ ~ ~^\`), reduction (\`&a\`, \`|a\`, \`^a\`), logical (\`&& || !\`), relational (\`< <= > >=\`), equality (\`== != === !==\`), shifting (\`<< >> <<< >>>\`), concatenation and replication (\`{a, b}\`, \`{4{a}}\`), conditional (\`?:\`), and inside/inside-like set membership (\`inside\`).

~~~systemverilog
if (state inside {IDLE, SETUP, ACCESS}) ...      // set membership test
logic [7:0] swapped = {a[3:0], a[7:4]};           // concatenation
logic [31:0] zeroes = {4{8'h00}};                 // replication
~~~

Equality operators: \`==\` and \`!=\` are logical equality: if either operand contains X or Z, the result is X (which is false in an if). \`===\` and \`!==\` are case equality: they compare 4-state values exactly, bit by bit, treating X and Z as distinct values. Use \`===\`/\`!==\` when checking for X/Z or comparing sampled 4-state data; use \`==\` only when you know operands are 2-state or X propagation as failure is desired.

> **Quick check:** What does \`if (4'b10x1 == 4'b10x1)\` print? **Answer:** The equality yields X because one operand contains X, and X is treated as false in the if condition, so the else branch executes. Using \`===\` yields true because the bit patterns including X match exactly.

## Procedural blocks and assignments

SystemVerilog has several procedural blocks. The three synthesizable always blocks have explicit intent and stricter tool checking:

~~~systemverilog
// Combinational logic: outputs depend only on current inputs
always_comb begin
  next_state = state;
  case (state)
    IDLE:   if (start) next_state = RUN;
    RUN:    if (done)  next_state = IDLE;
    default: next_state = IDLE;
  endcase
end

// Sequential logic: edge-triggered flip-flops
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n) begin
    state <= IDLE;
    count <= '0;
  end else begin
    state <= next_state;
    if (state == RUN) count <= count + 1'b1;
  end
end

// Latch inference (usually accidental; always_latch documents intent)
always_latch begin
  if (en) q <= d;
end
~~~

Assignment rules:

- **Blocking assignment \`=\`** updates the variable immediately in the current process. Use it in \`always_comb\` and in testbench sequential code where the order of statements matters. Using blocking assignments for clocked state in RTL can cause simulation races between processes reading and writing the same variable on an edge.
- **Non-blocking assignment \`<=\`** schedules the update for the NBA region of the current time step, so all right-hand sides are evaluated before any left-hand side updates. Use it for sequential (clocked) logic in \`always_ff\` and for clocking-block drives. Swapping two registers with non-blocking assignments works as intended:\`a <= b; b <= a;\` swaps values cleanly.
- **\`always_comb\`** automatically executes once at time zero and whenever any signal read inside it changes; tools check that it does not infer latches and that variables are not written by multiple processes. Do not include \`posedge\` in its sensitivity (implicit).
- **\`always_ff\`** requires exactly one event control and tools enforce restrictions on the variables written (single driver, no blocking assignments to clocked variables in most tools). It documents flip-flop intent.
- **\`always_latch\`** is for intentional level-sensitive latches and tools check that a latch is actually inferred.
- Avoid plain \`always @(*) \` or \`always @(posedge clk)\` in new RTL: they compile but do not give the lint benefits of the explicit variants and \`@(*)\` can be tripped up by function contents or missing variables in older code.
- **Avoid mixing blocking and non-blocking assignments to the same variable** in different blocks. A variable assigned with \`<=\` in an \`always_ff\` should not be assigned with \`=\` elsewhere. Multiple drivers are synthesis errors and simulation race sources.

## Arrays, queues and associative arrays

SystemVerilog has several array kinds. Choosing the right one is a core skill.

### Packed versus unpacked arrays

~~~systemverilog
logic [7:0]  packed_vec;          // packed: one 8-bit vector, bit-selectable, can be used in arithmetic
logic [7:0]  unpacked_arr [4];    // unpacked: array of 4 8-bit elements (indices 0..3)
logic [3:0]  matrix [2][3];       // unpacked 2D array: [2] rows of [3] 4-bit elements
logic [7:0][3:0] packed_2d;       // packed 2D: 32 bits total, slices selectable
~~~

- **Packed dimensions** appear before the variable name (after the type) and are part of the bit vector: you can slice, concatenate and do arithmetic on them. They are synthesizable as wide registers/wires.
- **Unpacked dimensions** appear after the variable name and represent separate elements; they can be indexed, looped over and (for fixed sizes) synthesized as register files/memories. Unpacked arrays can have any index type and can be dynamic, associative or queues.
- Dimension order: \`logic [7:0] matrix [2][3];\` is an unpacked array of 2 elements, each an unpacked array of 3 elements, each an 8-bit packed vector. Indexing \`matrix[i][j]\` selects an 8-bit element.

### Fixed-size, dynamic, associative arrays and queues

| Kind | Declaration | Size | Typical use |
|---|---|---|---|
| Fixed array | \`int a[10];\` | Fixed at compile time | RTL memories, small tables, testbench arrays of known length |
| Dynamic array | \`int a[];\` | Set at runtime with \`new[N]\`; can resize | Testbench collections whose size grows; not synthesizable |
| Queue | \`int q[$];\` | Grows/shrinks at runtime with push_back/pop_front | Monitors, scoreboards, transaction streams, FIFOs in testbench |
| Associative array | \`int m[string];\` or \`int m[int];\` | Sparse, indexed by key of chosen type | Per-ID/per-address tables, sparse memories, scoreboards keyed by tag |

~~~systemverilog
// Dynamic array
int dyn[];
dyn = new[4];                  // allocate 4 elements (all 0)
dyn = new[8](dyn);             // grow to 8, copying existing elements
dyn.delete();                  // free/deallocate

// Queue
int q[$];
q.push_back(10);
q.push_front(5);
void'(q.pop_front());          // function; must use return value or cast to void
q.push_back(20);
foreach (q[i]) $display("q[%0d]=%0d", i, q[i]);
q.delete();                    // empty the queue

// Associative array
int tag_table[bit [3:0]];
tag_table[4'h3] = 100;
if (tag_table.exists(4'h3)) $display("tag 3 has %0d", tag_table[4'h3]);
tag_table.delete(4'h3);        // remove one entry
foreach (tag_table[k]) $display("key %0h -> %0d", k, tag_table[k]);
~~~

Queue and array methods to know:

- Queues: \`push_back\`, \`push_front\`, \`pop_back\`, \`pop_front\`, \`insert(index, item)\`, \`delete(index)\` or \`delete()\`, \`size()\`, \`$\` as last index in slicing.
- Dynamic/fixed arrays: \`size()\`, \`delete()\`, \`sum()\`, \`min()\`, \`max()\`, \`unique()\`, \`sort()\`, \`reverse()\`, \`shuffle()\`, and reduction methods (\`and\`, \`or\`, \`xor\`) with \`with\` clauses for arrays of objects. These are testbench tools (not synthesizable in general).
- \`foreach (arr[i])\` iterates over all indices; for associative arrays the loop variable iterates keys (use \`foreach (aa[key])\`).
- Out-of-bounds index on a fixed or dynamic array returns the default value (X for 4-state, 0 for 2-state) and can trigger a warning; reading an empty queue's front/pop is a runtime error. Always check \`size() == 0\` before popping.

## Structs, enums, unions and strings

**Structs** group related fields; **packed structs** are bit vectors that can be used in arithmetic and assignment across the whole structure:

~~~systemverilog
typedef struct packed {
  logic [31:0] addr;
  logic [31:0] data;
  logic [3:0]  id;
  logic        write;
} axi_req_t;

axi_req_t req;
req.addr  = 32'h1000;
req.data  = 32'hDEAD_BEEF;
req.write = 1'b1;

typedef struct {
  string       name;       // unpacked struct: can contain strings, dynamic arrays, objects
  int unsigned count;
} stat_t;
~~~

- Packed structs have a well-defined bit layout (first member is most significant) and are synthesizable as ports/signals. Unpacked structs are convenient in testbenches for grouping heterogeneous data; they are not generally synthesizable unless all members are synthesizable and the tool supports it.
- A struct literal assigns all members by position or name: \`req = \'{addr: 32\'h1000, data: 32\'0, id: 4\'h2, write: 1\'b0};\` (named assignment avoids order bugs).
- **Unions** overlay members on the same storage, useful for reinterpreting bits: \`union packed { logic [31:0] word; struct packed { ... } fields; } u;\` — writing one member changes the others. Unpacked unions are testbench conveniences; synthesizability varies and they should be used carefully.

**Enumerated types** define a set of named constants and are ideal for FSM states and small encodings:

~~~systemverilog
typedef enum logic [1:0] {
  IDLE   = 2'b00,
  SETUP  = 2'b01,
  ACCESS = 2'b10,
  RESP   = 2'b11
} state_t;

state_t state, next_state;
// Enum methods
state = state.first();      // IDLE
state = state.next();       // SETUP
if (state == state.last()) ...
$display("state name: %s", state.name());   // string name
int v = state.num();        // number of enumerators (4)
~~~

Enum details:

- Without an explicit base type, an enum defaults to \`int\` (32-bit signed). Specify a width and signedness (\`logic [1:0]\`) for hardware encodings.
- Unlisted values of the base type are outside the enum; in 4-state simulation an X or out-of-range value can appear on a signal of enum type and compare unequal to every named value. Include a \`default\` branch in case statements over enums for safety and to satisfy lint.
- Enums support \`first()\`, \`last()\`, \`next()\`, \`prev()\`, \`num()\`, \`name()\`; \`next()\`/\`prev()\` wrap around.
- \`typedef enum\` combined with SystemVerilog's strongly typed \`enum\` handling catches accidental assignments of plain numbers; use type casts (\`state_t\'(2)\`) when converting values deliberately.

**Strings** are variable-length byte sequences with methods:

~~~systemverilog
string s = "siliconverse";
int len = s.len();                     // 11
s = {s, "_ai"};                        // concatenation
if (s.toupper() == "SILICONVERSE_AI") ...
if (s.substr(0, 4) == "silicon") ...  // inclusive range
$display("%s has %0d characters", s, s.len());
~~~

Common string methods: \`len()\`, \`getc(i)\` (returns byte), \`putc(i,c)\`, \`toupper()\`, \`tolower()\`, \`compare(s2)\`, \`icompare(s2)\`, \`substr(i,j)\`, \`atoi()\`, \`atohex()\`, \`atobin()\`, \`atoreal()\`, \`itoa()\`, \`hextoa()\`, \`bintohex()\` and formatting via \`$sformatf\`. Strings are testbench-only (not synthesizable).

## Tasks and functions

Both tasks and functions are declared with arguments and can be automatic or static:

~~~systemverilog
// Function: returns a value, cannot consume time, called in expressions
function automatic logic [31:0] parity_mask(input logic [31:0] d, input bit even);
  logic [31:0] m;
  m = d ^ (d >> 1);
  return even ? m : ~m;
endfunction

// Task: may consume time, no return value (can use output/inout args)
task automatic send_byte(input logic [7:0] b, output bit ok);
  ok = 1'b1;
  @(posedge clk);
  if (!ready) ok = 1'b0;
endtask

// Calls
logic [31:0] masked;
bit          acknowledged;
masked = parity_mask(32'h1234_5678, 1'b1);
send_byte(8'hA5, acknowledged);
~~~

Rules:

- **Functions cannot contain time-consuming statements** (no \`#\`, \`@\`, \`wait\`, fork-join, etc.) and must return a value through the function name assignment or \`return expr;\`. Void functions (\`function void\`) perform side effects without returning a value; they are still zero-time.
- **Tasks may consume time** and use \`output\`/\`inout\`/\`ref\` arguments to return data. A task with no timing controls is effectively zero-time but still called as a statement, not inside an expression.
- **Argument directions:** \`input\` (copied in), \`output\` (copied out on return, initialised to default inside), \`inout\` (copied in and out), \`ref\` (passed by reference, reads/writes the caller's variable directly and must be a variable, not an expression). Use \`ref\` for large objects or when the callee must modify the caller's state without copying; use \`const ref\` for read-only by-reference arguments.
- **Automatic vs static lifetime:** Inside \`module\`, \`interface\` or \`program\`, tasks/functions default to \`static\` lifetime: local variables persist between calls (initialised once at time zero), which breaks recursion/reentrancy and causes shared-state bugs in concurrent calls. Declare \`automatic\` (or put code in a \`class\`, where methods are automatic by default) for reentrant tasks/functions with locals. In classes, all methods are automatic unless declared static.
- **Recursion** requires automatic lifetime (or class methods); a static function calling itself shares the same local variables and produces wrong results.
- **Return statement** exits a task/function early; for functions it must return a value compatible with the return type. In tasks, \`return;\` ends the task.
- **Default arguments** and named argument passing exist: \`function int add(int a, int b = 1);\` and \`add(.a(3), .b(4))\`. Use named arguments when a function has many parameters of similar types to avoid ordering mistakes.

> **Quick check:** Why does a static function that declares \`int calls = 0; calls++;\` return increasing values across calls, and why might that be a bug? **Answer:** Static lifetime means the local variable is initialised once at time zero and retains its value between calls. If the function is called concurrently from several processes or used recursively, the shared state is reentrant-unsafe. Declare the function \`automatic\` (or put it in a class) so each call has its own local variables.

## Parameters, localparam and generate

Parameters make modules reusable and are central to verification IP:

~~~systemverilog
module sync_fifo #(
  parameter int DATA_W = 32,
  parameter int DEPTH  = 16,
  localparam int ADDR_W = $clog2(DEPTH)
) (
  input  logic              clk,
  input  logic              rst_n,
  input  logic              wr_en,
  input  logic [DATA_W-1:0] din,
  input  logic              rd_en,
  output logic [DATA_W-1:0] dout,
  output logic              full,
  output logic              empty
);
  logic [DATA_W-1:0] mem [DEPTH];
  logic [ADDR_W:0] wr_ptr, rd_ptr;

  // ... FIFO logic using DATA_W, DEPTH, ADDR_W

  // Generate: build per-entry assertions or logic
  for (genvar g = 0; g < DEPTH; g++) begin : gen_entry
    // per-entry logic or checker
  end
endmodule
~~~

- **Parameters** are module-level constants that can be overridden at instantiation (\`sync_fifo #(.DATA_W(64), .DEPTH(8)) u_fifo (...)\`) or via \`defparam\` (deprecated; avoid).
- **Localparams** are constants computed from parameters or used internally; they cannot be overridden at instantiation. Use \`localparam\` for derived widths (\`$clog2\` is a constant function giving the number of bits needed to represent a value; \`$clog2(DEPTH)\` for DEPTH=16 is 4; for non-power-of-2 DEPTH it rounds up).
- **Parameter types:** parameters can be typed (\`parameter int DATA_W = 32\`, \`parameter logic [7:0] ID = 8\'h00\`, \`parameter type T = logic [31:0]\`). Typed parameters catch width/type mistakes at instantiation.
- **Generate for/if/case** elaborates hardware at compile time: a \`for (genvar ...)\` loop creates repeated instances or blocks, each with an optional block name (\`begin : gen_entry\`). Use generated block names for hierarchical paths; avoid unnamed generate blocks when you need to reference internals in bind or assertions.
- **\`if\` inside generate** selects between elaboration branches based on parameters (\`if (DEPTH == 1) begin : gen_single ... end else begin : gen_multi ... end\`). Both branches must be legal for the tools to parse, even if only one is elaborated.

## Synthesizable RTL versus testbench code

| Construct | Synthesizable RTL? | Testbench use |
|---|---|---|
| \`logic\`, \`always_ff\`, \`always_comb\`, \`always_latch\` | Yes | Yes (interfaces, checkers) |
| \`wire\`, \`assign\`, module instances, \`generate\` | Yes | Yes |
| \`struct packed\`, \`enum\` with base type, \`typedef\` | Yes | Yes |
| Fixed arrays, packed arrays | Yes (memories/register files) | Yes |
| \`class\`, \`virtual\`, inheritance, UVM | No (verification only) | Yes |
| \`initial\` blocks, delays \`#\`, event controls \`@\`, \`wait\` | No for real hardware (FPGA initial values exist but are tool-specific) | Yes |
| Dynamic arrays, queues, associative arrays, strings, \`real\` | No | Yes |
| \`fork...join\`, \`disable\`, \`assert\`/\`assume\`/\`cover\` | \`assert\`/\`assume\` can be synthesised as constraints in some tools; fork/join no | Yes |
| \`program\` blocks, \`clocking\` blocks, \`force\`/\`release\` | No | Yes (limited support for some constructs in emulation/prototyping) |

Design RTL with the synthesizable subset, clear reset strategy and explicit intent (\`always_ff\`/\`always_comb\`). Use the full language in testbenches: queues, classes, randomization, assertions and dynamic structures make verification productive. Keeping the boundary clear prevents synthesis surprises and testbench constructs leaking into design code.

## Common beginner mistakes

1. **Using \`int\` or \`bit\` for RTL signals that need X detection.** Uninitialised 2-state variables read 0 and hide missing resets or undriven logic. Use \`logic\` for RTL signals; reserve 2-state types for testbench variables where X is impossible or explicitly unwanted.
2. **Blocking assignments in clocked always blocks.** \`q = d;\` in an \`always_ff\` can race with other processes sampling \`q\` on the same edge and creates order-dependent simulation results. Use non-blocking \`<=\` for sequential logic and blocking \`=\` in \`always_comb\`.
3. **Forgetting a default in combinational case/if.** An incomplete assignment infers a latch in \`always_comb\` (tool warning/error) or causes unintended storage. Assign defaults at the top of the block and include \`default\` in every \`case\`.
4. **Mixing blocking and non-blocking assignments to the same variable** in different blocks, or writing a variable from multiple always blocks. This is a multiple-driver/race bug; one variable, one driver.
5. **Assuming \`logic\` is 2-state or that \`reg\` is a hardware register.** \`logic\` is 4-state; \`reg\`/\`logic\` are variable types, not guaranteed flip-flops (combinational logic can produce them).
6. **Off-by-one or default-index errors with arrays.** Unpacked arrays default to index 0..N-1; a queue indexing with \`$\` is the last element; popping an empty queue is a runtime error; associative array access for a missing key returns the default value (and creates no entry only if checked with \`exists\`). Check sizes and existence.
7. **Misunderstanding signed arithmetic.** Mixing signed and unsigned operands converts to unsigned in expressions, so a negative signed value compared with an unsigned constant can give surprising results. Keep widths and signedness consistent; cast explicitly with \`signed\'()\`/\`unsigned\'()\` when needed.
8. **Static locals in tasks/functions causing shared state.** In modules/interfaces, tasks/functions are static by default; local variables persist across calls. Declare \`automatic\` or use class methods for reentrancy, recursion and concurrent callers.
9. **Using time-consuming statements in functions.** Delays, \`@\`, \`wait\` and forks are illegal in functions; if you need time, use a task. Trying to call a task from an expression is also illegal.
10. **Using equality \`==\` when X detection matters.** \`==\` returns X if operands contain X, which evaluates false in conditions. Use \`===\`/\`!==\` for 4-state comparisons and X checks.
11. **Unpacked struct with synthesizable intent or packed struct with testbench-only fields.** Packed structs are bit vectors suitable for RTL ports; unpacked structs can contain strings/classes and are testbench-only. Choose according to use and check synthesis support.
12. **Enum width surprises.** An enum without explicit base type is 32-bit int; in hardware use \`typedef enum logic [N-1:0]\` and always handle out-of-range/X values with a default branch.
13. **Skipping reset for memories/arrays or relying on initial blocks for ASIC RTL.** Most ASIC flows do not support \`initial\` values for registers; explicitly reset control state and document memory initialisation assumptions.

## Practice exercises

### Exercise 1: Types, signedness and 4-state behaviour in the simulator

Write a small module that declares pairs of variables (\`logic [7:0]\`, \`bit [7:0]\`, \`integer\`, \`int\`, \`logic signed [7:0]\`, \`bit signed [7:0]\`) uninitialised and prints them at time zero with \`$display("%b %0d", v, v)\`. Then assign values including negative numbers, X and Z, perform arithmetic (\`+\`, \`>\`, \`>>\`, \`>>>\`) and compare with \`==\` and \`===\`. Record which operations produce X, which convert X to 0, and how signed/unsigned mixing changes results. Explain the outputs from the language rules.

Hint: use \`$display("%b %0d %0d", v, v, $signed(v))\` to show bit patterns and numeric interpretations. Try \`logic [7:0] a = 8\'hF0; int r1 = a; int r2 = signed\'(a);\` to see signed cast effects.

**Worked solution outline:** Expected observations: logic/integer uninitialised print x; bit/int print 0. Assigning 4\'b1x0z to logic shows x/z bits; assigning it to bit converts X/Z to 0. \`4\'b10x1 == 4\'b10x1\` yields x (false in if), \`===\` yields 1. Unsigned 8\'hF0 compared to int -1 can behave as 240 vs -1 (false) because mixed signedness yields unsigned comparison; \`signed\'(8\'hF0)\' is -16. Logical right shift \`>>\` of a signed value may zero-fill unless the type is signed, where \`>>>\` sign-extends. Summarise rules with examples.

### Exercise 2: FIFO arrays and methods: fixed, dynamic, queue and associative

Implement four small testbench demonstrations: (a) a 4-entry fixed array used as a shift register (push new value by shifting old entries right); (b) a dynamic array that grows from size 2 to size 6 with manual copy/delete; (c) a queue-based transaction buffer with push_back/pop_front, a loop that drains it, and a helper checking size before pop; (d) an associative array keyed by 4-bit tag that stores the last write data per tag, with exists() checks, delete of one tag and foreach printing. Add a struct packed request type and an enum state type with first/last/next/name prints.

Hint: for the dynamic array copy, use \`dyn = new[6](dyn);\` and verify sizes; for queue, iterate with \`while (q.size() > 0) v = q.pop_front();\`. For associative arrays, indexed access for missing keys returns default; use \`exists()\` before reading when presence matters.

**Worked solution outline:** Fixed array shifts as specified. Dynamic array grows preserving old elements. Queue drains in FIFO order and handles empty case safely. Associative array stores per-tag values, reports existence, deletes one entry and lists remaining keys with foreach. Struct assignment via named literal and individual field assignment both shown; enum method results printed and verified against manual values.

### Exercise 3: Tasks, functions, parameters and generate

Write a parameterised module \`shift_reg #(parameter int WIDTH = 8, parameter int STAGES = 4)\` with \`always_ff\`-based shifting and a combinational parity output. Add an automatic function that computes parity and a task that drives a pulse and waits for an acknowledge with a timeout using a static counter? Explain why the task must be automatic to be called concurrently. Then write a testbench module that instantiates two shift registers with different parameter overrides, uses a generate loop inside the module to create per-stage wires/assertions, and uses immediate assertions to check shift behaviour. Compile, run, and inspect parameter-derived widths.

Hint: use \`localparam int PTR_W = $clog2(STAGES);\` for stage counter width (for STAGES=1, $clog2(1)=0 so special-case if needed). Call the task from two forked processes to observe automatic lifetime isolation, then make it static and show the interference.

**Worked solution outline:** shift_reg shifts in serial data on each clock when enabled; parity function returns XOR reduction of register bits; task drives a request and loops up to N cycles waiting for ack with automatic local variables. Generate loop creates per-stage assertions that stage[i+1] equals previous stage[i] delayed one clock (in a testbench checker bound or separate generate). Instantiating with WIDTH=8,STAGES=4 and WIDTH=16,STAGES=2 demonstrates parameter reuse. Making the task static causes two concurrent callers to share loop counters and produces wrong timeouts, confirming the automatic versus static rule.

## Summary

- SystemVerilog has 4-state types (\`logic\`, \`wire\`, \`integer\`, \`time\`) for accurate hardware/X modelling and 2-state types (\`bit\`, \`int\`, \`byte\`, \`shortint\`, \`longint\`) for fast testbench code; signedness defaults and literal sizing are common bug sources.
- Combinational logic belongs in \`always_comb\` with blocking assignments and defaults; sequential logic belongs in \`always_ff\` with non-blocking assignments; \`always_latch\` documents intentional latches.
- Packed arrays/structs are bit vectors suitable for RTL; unpacked arrays, dynamic arrays, queues, associative arrays and strings are testbench data structures with methods for insertion, removal, ordering and lookup.
- Enums name constants and states, with methods first/last/next/prev/num/name; give them explicit widths and default branches in case statements.
- Tasks can consume time and return via output/inout/ref; functions return values and cannot consume time; class methods are automatic whereas module tasks/functions default to static, so declare \`automatic\` for reentrancy and recursion.
- Parameters and localparams make modules reusable; generate for/if/case elaborates repeated or conditional hardware; \`$clog2\` derives address widths.
- Keep synthesizable RTL to the hardware subset and use classes, queues, strings, delays, assertions and dynamic arrays freely in testbench code.

## Interview questions & answers

**Q1. What is the difference between logic, bit, reg and wire?** **A:** \`logic\` is a 4-state variable type (0,1,X,Z) usable for most signals, continuous assignments and procedural drivers; \`reg\` is the older Verilog name for a procedural 4-state variable; \`wire\` is a 4-state net that must be driven by a continuous assignment or module port and is appropriate for multiple-driver/interconnect situations; \`bit\` is a 2-state type (0,1) with default 0, used for testbench variables where X/Z is not desired.

**Q2. Why should RTL use non-blocking assignments in always_ff and blocking assignments in always_comb?** **A:** Non-blocking assignments evaluate all right-hand sides at the edge and update in the NBA region, matching flip-flop behaviour and preventing races between communicating registers (enabling clean swaps like a<=b; b<=a). Blocking assignments in combinational blocks execute sequentially to produce a final value within zero time, matching combinational evaluation and avoiding unintended latches when defaults are set.

**Q3. What is the difference between packed and unpacked arrays? Give an example of each.** **A:** Packed dimensions are declared before the variable name and form a single bit vector that can be sliced, concatenated and used in arithmetic, for example logic [7:0] v; is a packed 8-bit vector and logic [3:0][7:0] p; is a packed 2D array of 32 bits. Unpacked dimensions appear after the name and denote separate elements, for example logic [7:0] mem [16]; is an unpacked array of 16 bytes; dynamic arrays, queues and associative arrays are unpacked.

**Q4. Compare queues, dynamic arrays and associative arrays.** **A:** A queue (int q[$]) is an ordered variable-size list with O(1) push/pop at both ends, ideal for FIFO-like transaction streams. A dynamic array (int a[]) has a size set at runtime with new[N] and supports indexing/iteration but growing requires reallocation/copy (new[M](a)); it is good for fixed-at-runtime collections. An associative array (int m[string]) is sparse, indexed by an arbitrary key type, and supports exists()/delete(key) and foreach over keys; ideal for per-ID or per-address lookup tables. All three are testbench constructs, not generally synthesizable.

**Q5. What is the difference between a task and a function? When can each be called?** **A:** A function returns a single value (or is void), executes in zero time, cannot contain delays/event controls/wait/fork, and can be called within expressions. A task can consume time and return data via output/inout/ref arguments, is called as a statement, and can contain timing controls and forks. A function cannot call a task.

**Q6. What are automatic vs static lifetimes for tasks and functions?** **A:** Static (the default for tasks/functions declared in modules/interfaces/programs) allocates local variables once; values persist between calls, so reentrant or concurrent calls share state. Automatic allocates fresh locals on each call (stack), enabling recursion and safe concurrent/reentrant use. Class methods are automatic by default. Module tasks/functions calling themselves recursively or called from multiple concurrent processes should be declared automatic.

**Q7. What is the difference between == and === in SystemVerilog?** **A:** \`==\` is logical equality: if either operand has X or Z bits, the result is X, which behaves as false in conditions. \`===\` is case equality comparing exact 4-state bit patterns including X and Z, always returning 0 or 1. Use \`===\`/\`!==\` for X-aware checks and testbench comparisons of sampled 4-state data.

**Q8. What does $clog2 do and how is it used with parameters?** **A:** \`$clog2(N)\` returns the ceiling of log2(N): the minimum number of bits needed to index N values (for example $clog2(16)=4, $clog2(17)=5, $clog2(1)=0). It is a constant function used to derive address/pointer widths from depth parameters, commonly as localparam int ADDR_W = $clog2(DEPTH); Handle DEPTH=1 specially if a width of 0 is undesirable.

**Q9. Why can an incomplete if/case in always_comb cause a latch, and how do you prevent it?** **A:** If some input combination leaves an output unassigned, synthesis must hold its previous value, inferring level-sensitive storage (a latch). \`always_comb\` tools warn or error on missing assignments. Prevent it by assigning defaults to all outputs at the top of the block and including a \`default\` branch in every case statement, then overriding defaults in the appropriate branches.

**Q10. What is the difference between a packed struct and an unpacked struct?** **A:** A packed struct is a bit vector with members packed in a defined order (first member most significant) and supports bit-selects, part-selects and arithmetic; it is synthesizable and useful for RTL interfaces and registers. An unpacked struct groups members of arbitrary types (including strings, dynamic arrays or objects) without a defined bit layout; it is convenient in testbenches and is generally not synthesizable.

**Q11. Name five SystemVerilog constructs that are not synthesizable and explain where they are used.** **A:** Examples: queues/dynamic/associative arrays, strings, classes/objects, delays (#) and event controls (@/wait), fork-join, real/shortreal, program blocks/clocking blocks and initial blocks (in ASIC RTL). They are used in testbenches, scoreboards, stimulus generation and verification components to model transactions, check results and build abstract reusable code. (Some FPGA tools support initial values and limited class/construct usage, but portable ASIC RTL stays within the synthesizable subset.)

**Q12. Why might initialising a register with an initial block be a problem for ASIC RTL?** **A:** ASIC synthesis flows typically do not implement initial blocks for registers; the hardware powers up in an unknown state. Relying on initial values gives simulation behaviour that does not match silicon. Use explicit resets (synchronous or asynchronous) for control state; memory contents are only guaranteed if written before read or reset explicitly.

## References

- IEEE 1800-2017 SystemVerilog LRM - data types (Clause 6), expressions and operators (Clause 11), procedural statements (Clause 9, 12), tasks and functions (Clause 13), classes and arrays.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - data types, procedural blocks, arrays, tasks/functions and testbench constructs.
- Stuart Sutherland, Simon Davidmann and Peter Flake, *SystemVerilog for Design*, 2nd edition, Springer, 2006 - synthesizable subset, always blocks, structures and interfaces.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - SystemVerilog foundations used by UVM.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: [],
      outcomes: [
        'Select 4-state or 2-state SystemVerilog types appropriately and predict default values, signedness and X/Z propagation',
        'Write combinational and sequential logic with always_comb/always_ff and correct blocking/non-blocking assignment discipline',
        'Choose between fixed, dynamic, associative arrays and queues and use their key methods correctly',
        'Define packed/unpacked structs, enums and strings and apply their operations in RTL and testbench code',
        'Write automatic tasks and functions with correct argument directions and use parameters, localparams and generate for reusable modules'
      ],
      glossary: [
        { term: '4-state type', definition: 'A type whose values can be 0, 1, X or Z (for example logic, reg, integer, wire), used to model unknown and high-impedance hardware states.' },
        { term: '2-state type', definition: 'A type whose values are only 0 or 1 (for example bit, int, byte), defaulting to 0 and used mainly in testbench code.' },
        { term: 'always_ff', definition: 'A SystemVerilog procedural block for edge-triggered sequential logic with tool checks enforcing single clock event and non-blocking usage.' },
        { term: 'always_comb', definition: 'A SystemVerilog procedural block for combinational logic that executes at time zero and whenever inputs change, with latch and multiple-driver checks.' },
        { term: 'Packed array/struct', definition: 'A dimension or struct declared as a contiguous bit vector, supporting slicing, concatenation and arithmetic; usable for RTL.' },
        { term: 'Queue', definition: 'A variable-length unpacked array (type name[$]) with fast push/pop operations at both ends, used for transaction streams in testbenches.' },
        { term: 'Associative array', definition: 'A sparse array indexed by a key of a chosen type, supporting exists(), delete(key) and foreach iteration over keys.' },
        { term: 'Automatic lifetime', definition: 'Task/function/block lifetime where local variables are freshly allocated per invocation, enabling recursion and concurrent calls.' },
        { term: 'Generate', definition: 'Elaboration-time for/if/case constructs that replicate or select hardware blocks based on parameters.' }
      ],
      quiz: [
        {
          id: 'systemverilog-basics-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'What is the default value of an uninitialised bit [7:0] variable, and how does it differ from an uninitialised logic [7:0]?',
          options: [
            'bit defaults to X, logic defaults to 0',
            'bit defaults to 0, logic defaults to X',
            'Both default to X',
            'Both default to 0'
          ],
          answer: 1,
          explanation: 'bit is a 2-state type so its default is 0; logic is a 4-state type so its default is X, revealing uninitialised or undriven signals.'
        },
        {
          id: 'systemverilog-basics-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which statement about non-blocking assignments is correct?',
          options: [
            'They update the left-hand side immediately and are used in always_comb',
            'All right-hand sides of non-blocking assignments in a time step are evaluated before any left-hand sides update',
            'They cannot be used in always_ff',
            'They are illegal for clocked logic and only work in testbenches'
          ],
          answer: 1,
          explanation: 'Non-blocking assignments schedule updates for the NBA region after all active events, so RHS values are evaluated before any LHS updates; this models flip-flop behaviour and enables clean register swaps.'
        },
        {
          id: 'systemverilog-basics-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which structure would you use for a scoreboard table that stores expected data keyed by a sparse 4-bit transaction ID and must test whether an entry exists?',
          options: ['Fixed array int table[16]', 'Queue int table[$]', 'Associative array int table[bit [3:0]] with exists()', 'Packed vector logic [15:0] table'],
          answer: 2,
          explanation: 'Associative arrays are sparse and keyed by an arbitrary index type, with exists(key) to check presence. A fixed array wastes space and needs a separate valid bitmap; a queue is ordered, not keyed.'
        },
        {
          id: 'systemverilog-basics-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A task declared inside a module is automatic by default, so it is safe to call recursively without any keyword.',
          answer: 'False',
          explanation: 'Tasks and functions declared in modules/interfaces/programs default to static lifetime; locals persist across calls and break recursion/concurrency. Declare automatic explicitly (class methods are automatic by default).'
        },
        {
          id: 'systemverilog-basics-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain the difference between immediate (blocking) and non-blocking assignments, how always_comb and always_ff use them, and why mixing them to the same variable is a bug.',
          answer: 'Blocking assignments (=) update the variable immediately in procedural order and are used for combinational logic in always_comb, where statement order defines the final computed value and defaults prevent latches. Non-blocking assignments (<=) evaluate RHS values first and update in the NBA region, modelling clocked flip-flops in always_ff so all registers sample old values consistently on the same clock edge and register swaps work. Mixing them on the same variable - or letting multiple blocks drive the same variable - creates races and multiple drivers: processes reading/sampling the variable may see old or new values depending on event ordering, simulation differs between tools and gate-level timing, and synthesis/lint rejects or mis-models the logic. Keep one variable driven by one block and one assignment style.',
          explanation: 'Covers procedural semantics, combinational vs sequential usage, NBA region rationale, and why mixed assignments/multiple drivers cause races.'
        }
      ],
      labs: [
        {
          id: 'systemverilog-basics-lab1',
          title: 'Type and assignment exploration harness',
          prompt: 'Write a SystemVerilog module that displays default values for logic, bit, integer, int, byte, signed and unsigned 8-bit vectors; demonstrates literal sizing/fill literals; shows == vs === with X/Z; demonstrates signed casts and signed vs unsigned comparison pitfalls; and shows automatic vs static function behaviour by calling a recursive function and a concurrent forked task. Run it and produce a short report mapping each observation to language rules.',
          expectedOutcome: 'Printed output shows X vs 0 defaults, exact == vs === results with X, signed/unsigned comparison differences and cast effects, correct recursive results with automatic function and wrong results with static version, and isolated vs interfering concurrent task calls.',
          solutionOutline: 'Use multiple $display statements with %b/%0d/$signed formatting. For recursion, define function automatic int fact automatic with base case; compare with a static function using a static accumulator/local. For concurrent tasks use fork...join calling a task that prints and sleeps then prints, automatic vs static counters. Record outputs and explain each according to type/lifetime rules.',
          rubric: [
            { criterion: 'Default values, literal sizing and X/Z equality behaviour demonstrated correctly', weight: 25 },
            { criterion: 'Signed/unsigned arithmetic and casting pitfalls shown with explanations', weight: 20 },
            { criterion: 'Recursive automatic vs static function behaviour observed and explained', weight: 25 },
            { criterion: 'Concurrent automatic vs static task behaviour observed and explained', weight: 20 },
            { criterion: 'Report maps every observation to correct SystemVerilog rules', weight: 10 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator'
        },
        {
          id: 'systemverilog-basics-lab2',
          title: 'Parameterised shift register with arrays, structs, enums, functions and generate assertions',
          prompt: 'Implement shift_reg #(WIDTH=8, STAGES=4) with always_ff shifting and combinational parity via an automatic function. Define a packed struct request type and an enum state type (IDLE, LOAD, SHIFT, DONE) for a small controller with an FSM that loads STAGES beats then shifts them out. Write a testbench using dynamic array to collect input beats, queue to collect outputs, associative array to map beat index to expected value, and a generate loop with immediate assertions checking stage-to-stage shift on every clock. Instantiate two parameter sets and verify both.',
          expectedOutcome: 'Both parameter instances shift data correctly; parity function works for random data; generate assertions report zero failures; dynamic array/queue/associative array testbench collects and checks outputs; enum state transitions and packed struct field access behave as expected.',
          solutionOutline: 'Design shift_reg with logic [WIDTH-1:0] stages [STAGES], always_ff shifting on en, always_comb parity via parity_func. Testbench: instantiate two DUTs with different parameters; generate test data into a dynamic array, drive serial input according to struct fields and FSM, push outputs into a queue, store expected results in an associative array keyed by beat index, compare at end. Generate loop with $past or sampled registered stages to assert shift. Print summary and assertion results.',
          rubric: [
            { criterion: 'RTL shift register, function and FSM use always_ff/always_comb correctly with resets', weight: 25 },
            { criterion: 'Packed struct, enum and parameter override/derived localparam widths applied correctly', weight: 20 },
            { criterion: 'Dynamic array, queue and associative array used meaningfully in testbench checking', weight: 20 },
            { criterion: 'Generate-based assertions verify shift behaviour and pass', weight: 20 },
            { criterion: 'Both parameter instances checked with automatic pass/fail summary', weight: 15 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator'
        }
      ],
      examples: [
        {
          id: 'systemverilog-basics-ex1',
          title: 'Sync FIFO header with parameters, packed struct, enum and always_ff/always_comb patterns',
          language: 'systemverilog',
          notes: 'Illustrates synthesizable declarations and procedural blocks. The full FIFO pointer logic is outlined in comments; the focus is on syntax and style.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Elaborates with derived ADDR_W; combinational flags and sequential pointer updates simulate as described when instantiated in a testbench.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'SystemVerilog for Design', authors: ['Stuart Sutherland', 'Simon Davidmann', 'Peter Flake'], publisher: 'Springer', edition: '2nd', year: 2006, kind: 'book' },
        { title: 'Verilog and SystemVerilog Gotchas', authors: ['Stuart Sutherland', 'Don Mills'], publisher: 'Springer', year: 2007, kind: 'book' }
      ],
      sources: [
        { url: 'https://ieeexplore.ieee.org/document/8299595', licence: 'IEEE 1800-2017 standard (paraphrased, cited only)', accessed: '2026-12-28', usage: 'paraphrase' },
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['systemverilog', 'data-types', 'arrays', 'queues', 'structs', 'enums', 'always_ff', 'always_comb', 'tasks', 'parameters']
    }
  },
  {
    slug: 'oop-concepts',
    name: 'OOP Concepts',
    difficulty: 'beginner',
    estimatedMinutes: 38,
    summary: 'Object-oriented SystemVerilog for verification: classes, objects and handles, constructors, properties and methods, static and const members, inheritance, virtual methods and polymorphism, abstract classes, $cast and safe downcasting, shallow versus deep copy, and the copy/clone/print hooks that UVM builds upon.',
    keyConcepts: [
      'A class is a type; an object is an instance created with new; a handle is a reference to an object',
      'Null handles, object lifetime and why checking for null before dereferencing matters',
      'Properties, methods, this, super, local/protected, static and const members',
      'Inheritance with extends, method overriding and calling super methods',
      'Polymorphism through virtual methods using base-class handles',
      'Abstract classes and pure virtual methods as interfaces for verification components',
      '$cast for checked downcasting and why static casts are unsafe',
      'Shallow copy versus deep copy; do_copy/do_clone hooks for nested objects and queues',
      'How classes enable parameterisation, reuse and the UVM factory model'
    ],
    body: `## Overview

Object-oriented programming lets verification code model the real world in software: a transaction object carries address, data and status; a driver object owns a virtual interface and a pull port; a scoreboard object holds expected queues and a reference model. Each object has state (properties) and behaviour (methods), and classes let similar objects share code through inheritance while specialising behaviour through overrides.

In SystemVerilog the vocabulary is precise and worth learning carefully:

- A **class** is a type definition. It describes properties and methods but allocates no storage until instantiated.
- An **object** is an instance of a class created with \`new\`. It lives in dynamic memory and contains its own copy of non-static properties.
- A **handle** is a variable of a class type that refers to an object. Copying a handle copies the reference, not the object. Multiple handles can refer to the same object.
- A **null handle** refers to no object; dereferencing a property or method through null is a runtime error.

UVM is written entirely in this model: \`uvm_object\` and \`uvm_component\` are classes, every transaction and test extends them, the factory creates objects by type name, and polymorphism lets a test handle drive any derived testbench component. Understanding classes deeply makes UVM APIs feel natural rather than magical.

## What you'll learn

- Declare classes with properties, methods, constructors and access qualifiers; create objects with \`new\` and manage handles safely.
- Use \`this\`, \`super\`, static members, \`const\` properties and parameterised classes correctly.
- Extend classes, override methods, and use virtual methods to achieve runtime polymorphism.
- Define abstract classes with pure virtual methods as reusable interfaces.
- Downcast safely with \`$cast\` and distinguish static type from dynamic type.
- Implement shallow and deep copying, cloning and printing using the standard hooks (\`do_copy\`, \`do_print\`, \`convert2string\`).
- Recognise the OOP mistakes that cause null handle crashes, lost data in copies and unexpected method dispatch.

## Getting the most out of this lesson

Think in **handles and dynamic types**. When you write \`base b = new();\` the handle's static type is \`base\`, but the object's dynamic type is whatever \`new\` created. Method calls through \`b\` depend on whether the method is virtual: virtual methods use the dynamic type, non-virtual methods use the static type. Almost every subtle bug in OOP SystemVerilog—overridden methods not being called, downcasts failing, copies sharing sub-objects—comes from forgetting the difference between the handle and the object.

## Classes, objects and handles

~~~systemverilog
class packet;
  // Properties (data members)
  bit [31:0] addr;
  bit [31:0] data;
  bit        write;
  int unsigned id;

  // Explicit constructor (a derived class constructor calls super.new to run it)
  function new(string name = "packet");
    // name is not a class property here; constructors can take any arguments
  endfunction

  // Method
  function bit [31:0] get_addr();
    return addr;
  endfunction

  function string convert2string();
    return $sformatf("packet id=%0d %s addr=%08h data=%08h",
                     id, write ? "WR" : "RD", addr, data);
  endfunction
endclass

module tb;
  packet p1, p2;          // handles, initially null
  initial begin
    p1 = new();           // create object; p1 now points to it
    p1.addr  = 32'h1000;
    p1.data  = 32'hCAFE_BABE;
    p1.write = 1'b1;
    p2 = p1;              // copy handle: p2 refers to the SAME object
    p2.id = 7;
    $display("%s", p1.convert2string());   // shows id=7 because p1 and p2 share the object
    if (p1 == null) $fatal(1, "p1 is null");
  end
endmodule
~~~

Key facts:

- **Declaration vs construction.** \`packet p1;\` only declares a handle (null). \`p1 = new();\` constructs the object and assigns its reference to \`p1\`. Forgetting \`new\` leaves the handle null; the first property access fails.
- **Handle assignment shares the object.** \`p2 = p1;\` makes both handles point to the same object; there is no automatic copy. To create an independent object you need \`new\` or a copy/clone method. Equality \`p1 == p2\` compares handles (same object), not contents; content comparison needs a compare method.
- **Constructors.** If no \`new\` is declared, the class gets a default no-argument constructor. A user-declared constructor can require arguments (for example \`function new(string name, uvm_component parent);\` in UVM components). Unlike C++, SystemVerilog constructors are not inherited; if a derived class has a constructor with arguments, its first statement (before using \`this\`) should call \`super.new(...)\` to initialise the base part. If the base has no zero-argument constructor, every derived constructor must call \`super.new(args)\`.
- **Static members.** A property declared \`static\` is shared by all objects of the class and accessed through the class name (\`packet::count\`). A \`static function\` or \`static task\` has no implicit \`this\` object and cannot access non-static properties directly; it is called as \`class::method()\`. Static members exist even if no objects are constructed.
- **\`this\` and \`super\`.** Inside a method, \`this\` refers to the current object; it is needed to disambiguate a property from an argument or local with the same name (\`this.addr = addr;\`), or to pass the current object to another method (\`obj.process(this)\`). \`super\` refers to the base-class part of the object; \`super.method()\` calls the base version of an overridden method, and \`super.new(...)\` calls the base constructor.
- **Access qualifiers.** Properties and methods are public by default. \`local\` restricts access to the declaring class only (not even derived classes can access it directly). \`protected\` restricts access to the declaring class and derived classes. Use them to hide internal implementation while allowing derived classes to extend behaviour. Most verification classes keep members public or protected for testbench configurability; use \`local\` for internals that must not be touched.
- **\`const\` properties.** A \`const\` property (\`const int MAX_LEN = 16;\`) can only be assigned in its declaration or in the constructor (and is read-only afterwards), useful for configuration values fixed at construction. Local constants can also be declared \`localparam\` inside classes? In SystemVerilog use \`localparam\` within parameterised classes or \`const\` properties; both appear in verification code.

> **Quick check:** What is wrong with \`packet p; p.addr = 32\'h1000;\`? **Answer:** \`p\` is only declared, not constructed, so it is a null handle. Dereferencing \`p.addr\` is a runtime error. You must construct the object first: \`p = new();\` (or via factory \`p = packet::type_id::create("p")\` in UVM).

## Inheritance, overriding and polymorphism

A class can extend another class, inheriting its properties and methods and adding or overriding behaviour:

~~~systemverilog
class base_txn;
  bit [31:0] addr;
  bit [31:0] data;

  function void display();
    $display("base_txn addr=%08h data=%08h", addr, data);
  endfunction

  virtual function string kind();
    return "base";
  endfunction
endclass

class write_txn extends base_txn;
  bit [1:0] resp;

  function new();
    super.new();       // not strictly required if base has default constructor, but good habit
  endfunction

  // Override display and call base implementation
  function void display();
    super.display();
    $display("write_txn resp=%0b", resp);
  endfunction

  // Virtual override: runtime dispatch through base handle
  virtual function string kind();
    return "write";
  endfunction
endclass

module tb;
  base_txn   b;
  write_txn  w;
  initial begin
    w = new();
    w.addr = 32'h20; w.data = 32'hDEAD; w.resp = 2'b00;
    b = w;                 // base handle referring to derived object (upcast, always legal)
    b.display();           // calls write_txn::display (virtual? see below)
    $display("kind via base handle: %s", b.kind()); // virtual dispatch -> "write"
  end
endmodule
~~~

The rules of method dispatch:

- **Virtual methods.** When a method is declared \`virtual\`, its implementation is selected by the object's *dynamic type* (the type actually constructed), even if called through a base-class handle. \`b.kind()\` above calls \`write_txn::kind()\` and returns \\"write\\".
- **Non-virtual methods.** When a method is not declared \`virtual\`, the implementation is selected by the *static type* of the handle (the class used to declare the variable). If \`display\` is declared non-virtual in \`base_txn\`, \`b.display()\` calls \`base_txn::display\` even if \`b\` points to a \`write_txn\`. In SystemVerilog, unlike Java, methods are non-virtual by default. In the example above, making \`display\` virtual in the base would make \`b.display()\` call the derived version; if \`display\` is virtual in base, an override in derived is automatically virtual too.
- **Overriding signature.** An overriding method must match the base method's prototype (name, argument types, return type) for virtual dispatch to work as intended. If the signature differs (for example different argument list), it is a new overloaded method, not an override.
- **Upcast and downcast.** Assigning a derived-class handle to a base-class handle (upcast) is always allowed:\`base_txn b = w;\`. Assigning a base-class handle back to a derived handle requires an explicit cast, and the cast must succeed dynamically:\`$cast(w2, b);\`. If the object is not actually a \`write_txn\`, the cast fails.
- **Object slicing is not a C++ problem here.** Handles are references; assigning a derived handle to a base handle does not slice the object. The derived fields remain (accessible only after downcasting to the derived type).
- **\`super\` calls are non-virtual by design.** Calling \`super.display()\` deliberately runs the base-class implementation; this is how overrides extend rather than replace base behaviour.

### Abstract classes and pure virtual methods

An **abstract class** cannot be instantiated; it exists to define an interface and shared implementation for derived classes. A **pure virtual method** is declared with \`virtual\` and \`pure\` and has no body; every non-abstract derived class must implement it:

~~~systemverilog
virtual class base_agent extends uvm_agent;   // abstract if declared virtual; UVM context here
  virtual function void build_children();     // normal virtual method with default body
    // may be empty or shared behaviour
  endfunction

  pure virtual function string get_role();     // every concrete derived class must implement
endclass

class master_agent extends base_agent;
  virtual function void build_children();
    super.build_children();
    // create driver/sequencer/monitor
  endfunction

  virtual function string get_role();
    return "master";
  endfunction
endclass
~~~

Abstract classes are useful when several environments or agents share a common protocol API but have different implementations. The base class defines the contract (pure virtuals and common virtuals with defaults); a factory can create the concrete type by name while tests use the base handle polymorphically.

## Casting with $cast

\`$cast\` is the checked casting operator. It has two forms:

~~~systemverilog
// Function form: returns 1 on success, 0 on failure; does not modify dest on failure
if (!$cast(w2, b))
  $error("b does not refer to a write_txn object");

// Task form: produces a runtime error on failure
$cast(w3, b);
~~~

- The first argument is the destination handle (derived type), the second is the source expression (base handle). \`$cast\` checks the source object's dynamic type at runtime. If the object is of the destination type (or a derived type of it), the assignment succeeds and returns 1; otherwise it fails and returns 0, leaving the destination unmodified (or null if it was null).
- Use the function form with an \`if\` for user-handled cases; use the task form when failure is a fatal testbench error.
- A plain assignment \`w2 = b;\` without \`$cast\` is a compile error when assigning a base handle to a derived handle (static type mismatch), because it cannot be proven safe at compile time. (Some tools allow it with warnings in limited contexts; do not rely on it.)
- After a successful downcast, the derived fields (such as \`resp\` in \`write_txn\`) are accessible through the derived handle. Accessing them through the base handle directly is illegal at compile time.

> **Quick check:** \`base_txn b = new(); write_txn w; $cast(w, b);\` — what happens? **Answer:** \`b\` points to a \`base_txn\` object, not a \`write_txn\` (even though the variable could hold a derived object, here it was constructed as base). \`$cast(w, b)\` returns 0 (and in task form produces a runtime error); \`w\` stays null. Upcasting a hand-constructed \`write_txn\` to \`b\` first would make the downcast succeed.

## Copying, cloning and printing

Because SystemVerilog assignment of handles is a reference copy, copying an object requires explicit code. Verification classes (and UVM base classes) provide standard hooks for this:

- **\`copy(dst)\` / \`do_copy\`.** \`uvm_object::copy(uvm_object rhs)\` performs a shallow copy of registered fields from \`rhs\` to \`this\`; subclasses override \`do_copy(uvm_object rhs)\` to deep-copy nested objects, queues and dynamic arrays. (\`copy\` calls \`do_copy\` after \`rhs\` and this are type-checked.)
- **\`clone()\` / \`do_copy\`.** \`clone()\` creates a new object of the same dynamic type through the factory and copies the source into it; it is the standard way to get an independent transaction object. The new object is created with \`create\` and then \`copy\` is called on it (so \`do_copy\` controls deep-copy behaviour).
- **\`print()\` / \`convert2string()\` / \`do_print\`.** \`print()\` uses field automation or \`do_print\` to write a formatted object to the log; \`convert2string()\` returns a string representation you can use in \`uvm_info\` messages or custom comparisons. \`sprint()\` returns the formatted print output as a string.
- **\`compare()\` / \`do_compare\`.** \`compare(rhs, comparer)\` compares fields and returns 1 if equal; subclasses override \`do_compare\` for custom semantics (for example ignoring timestamp fields).

Without UVM, you can still write explicit copy methods:

~~~systemverilog
class burst;
  bit [31:0] data[$];
  bit [7:0]  tag;
  burst     child;

  function burst deep_copy();
    burst c = new();
    c.tag = tag;
    foreach (data[i]) c.data.push_back(data[i]);
    if (child != null) c.child = child.deep_copy();
    return c;
  endfunction
endclass

// Shallow copy pitfall
burst a = new();
a.data.push_back(32'h1);
burst b = new();
b = a;            // handle copy: b and a are the same object
b.tag = 8'h5;     // also changes a.tag
~~~

Rules for copy hooks:

- **Shallow copy copies values of scalar fields and handles of object fields.** For nested objects or queues of objects, a shallow copy leaves the copy sharing sub-objects with the original; modifying a sub-object through one affects the other. Deep copy creates independent sub-objects, queues and dynamic arrays.
- **Always initialise destination containers before filling.** If a custom copy method appends to a queue, delete/clear the destination queue first, otherwise copying twice accumulates duplicates.
- **Clone before storing or sending.** In monitors, drivers and scoreboard queues, use \`clone()\` (or a custom deep copy) when the object may be modified later by its creator. This is the same principle as transaction handle cloning in monitors and scoreboards.
- **Do not rely on field macros alone for complex fields.** \`uvm_field_*\` macros automate simple copy/print/compare for scalar fields and some arrays but many verification teams implement \`do_copy\`/\`do_print\`/\`do_compare\` for nested objects and queues of class handles to control deep versus shallow semantics and performance.

## Parameterised classes, typedefs and forward declarations

Classes can be parameterised like modules, which is how UVM's \`uvm_sequencer#(REQ,RSP)\` and \`uvm_driver#(REQ,RSP)\` work:

~~~systemverilog
class fifo_model #(type T = bit [31:0], int DEPTH = 16);
  T q[$];
  function void push(T item);
    if (q.size() >= DEPTH) $error("fifo_model overflow");
    else q.push_back(item);
  endfunction
  function T pop();
    if (q.size() == 0) begin
      $error("fifo_model underflow");
      return '0;
    end
    return q.pop_front();
  endfunction
endclass

typedef fifo_model #(bit [31:0], 8) small_fifo_t;
small_fifo_t f = new();
~~~

- **Parameter values must be known at construction?** In SystemVerilog, a parameterised class type is elaborated with its parameters at declaration; objects of different specialisations are different types. Use \`typedef\` to name commonly used specialisations (as with \`uvm_sequencer #(my_item) my_sequencer;\`).
- **Forward declarations.** If class A refers to class B before B is declared (mutual references or handle fields), declare \`typedef class B;\` before A. This tells the compiler B is a class type; the full definition must appear before any member of B is accessed.
- **Nested classes and \`extern\` methods.** A class can be declared inside another (nested) and accessed as \`outer::inner\`. Large method bodies can be declared inside the class with \`extern\` and defined outside using \`function void class_name::method_name(...); ... endfunction\`, which keeps class declarations readable.
- **\`type()\` operator and \`$typename\`.** \`obj.type()\`? In SystemVerilog, \`$typename(expr)\` returns a string of the type name at runtime/compile time; \`obj.get_type_name()\` is UVM's wrapper on \`uvm_object\`. A variable's static type and object's dynamic type can differ; printing \`$typename(handle)\` gives the static type; UVM's \`get_type_name()\` gives the dynamic type registered with the factory.

## OOP in UVM: why these concepts matter

Every UVM concept maps to OOP:

| UVM concept | OOP mechanism |
|---|---|
| \`uvm_object\` / \`uvm_component\` | Base classes; user transactions, tests, drivers, monitors, scoreboards extend them |
| \`uvm_component\` hierarchy | Object handles (parent creates children with \`create\`) forming a tree; \`get_parent()\`, \`get_child()\` traverse it |
| Factory overrides | Dynamic type selection: create returns a handle of the requested base type pointing to a derived object created by type name |
| Sequences and drivers | Parameterised classes \`uvm_sequence#(REQ,RSP)\`, \`uvm_driver#(REQ,RSP)\`, \`uvm_sequencer#(REQ,RSP)\` typed by the transaction class |
| Virtual interfaces and config objects | Handles to interface instances and configuration class objects passed via \`uvm_config_db\` (which stores \`uvm_object\` or virtual interface handles) |
| Analysis ports and subscribers | Parameterised classes \`uvm_analysis_port#(T)\`, \`uvm_subscriber#(T)\` using typed \`write(T t)\` virtual methods |
| \`clone()\`, \`copy()\`, \`print()\`, \`compare()\` | Standard hooks invoked polymorphically on handles of \`uvm_object\` type |

When you see \`uvm_component_utils(my_component)\`, understand it as a set of macros that register the class's type name with the factory (creating a static \`get_type()\` and \`type_id\` object) and implement factory creation hooks. When you see a factory override replacing a base component with a derived one, it works because tests hold base handles and the factory constructs the derived object behind them (polymorphism).

## Common beginner mistakes

1. **Declaring a handle without constructing the object.** \`my_txn t; t.addr = 1;\` crashes at runtime because \`t\` is null. Construct with \`new()\` or factory \`create()\` before dereferencing; check handles received from config_db or function returns for null.
2. **Assuming handle assignment copies the object.** \`b = a;\` makes \`b\` and \`a\` refer to the same object; changing \`b.data\` changes \`a.data\`. Use \`clone()\` or an explicit copy method when independent objects are needed.
3. **Expecting non-virtual methods to dispatch on the dynamic type.** In SystemVerilog methods are non-virtual by default. Calling \`b.display()\` through a base handle calls the base implementation unless \`display\` is declared \`virtual\`. Mark methods intended for polymorphism \`virtual\` in the base class.
4. **Forgetting to call \`super.new(...)\` in a derived constructor.** If the base class has a constructor with required arguments, the derived constructor must call \`super.new(args)\` before using \`this\`. Even with a default base constructor, calling \`super.new()\` is a clear habit when the base has setup logic.
5. **Forgetting \`super.method()\` in overrides that must extend behaviour.** The override replaces the base method entirely if it does not call \`super.method()\`; setup done by the base (registering fields, creating children, calling UVM callbacks) is lost.
6. **Using a plain assignment instead of \`$cast\` for downcasting, or not checking \`$cast\'s return value.** Base-to-derived assignment is not type-safe; \`$cast\` performs the runtime check. With the function form, always check the return value; with the task form, be prepared for a runtime error.
7. **Shallow copy of objects with nested handles.** A custom copy that assigns nested object handles shares sub-objects between original and copy. Deep-copy nested objects/queues explicitly in \`do_copy\` or your copy method, and clear destination containers before filling.
8. **Relying on field automation for deep copy of class handles and performance.** Field macros for object handles may not do what you expect (and add significant simulation performance overhead for printing/compare). Implement targeted \`do_copy\`/\`do_print\` and use field macros judiciously.
9. **Static method accessing non-static properties.** A static method has no \`this\` object, so it cannot refer to instance properties or call non-static methods without an object handle. Declare methods static only when they truly act on class-wide state or take explicit object arguments.
10. **Incorrect \`super\` usage in static contexts or constructors of abstract classes.** You cannot instantiate an abstract class (class declared \`virtual\` with pure virtual methods); \`super.new\` must be the first statement in a derived constructor before any use of \`this\`.
11. **Mutating the same transaction handle after passing it on.** If a monitor sends a transaction handle to a scoreboard and then reuses it for the next item, the scoreboard sees mutated objects. Create a fresh object or clone before storing/publishing. This is the OOP handle semantics bug behind most scoreboard corruption.
12. **Using class names in hierarchical paths or expecting classes to have hierarchy.** Classes are dynamic objects, not modules; they cannot be referenced by hierarchical paths and have no simulation hierarchy of their own. UVM components create a software tree via parent handles; use UVM reporting/hierarchy APIs (\`get_full_name()\`) instead of signal paths.

## Practice exercises

### Exercise 1: Build a transaction class hierarchy with virtual display and safe casts

Implement a base class \`txn_base\` with \`addr\`, \`data\`, a virtual \`display()\` and a virtual \`kind()\` returning \\"base\\". Derive \`read_txn\` (adds \`rdata\` and \`resp\`) and \`write_txn\` (adds \`wstrb\` and \`resp\`). Override \`display()\` to call \`super.display()\` and print derived fields; override \`kind()\`. In a test module: create one object of each class, assign all to \`txn_base\` handles in an array, call \`display()\` and \`kind()\` through the array, use \`$cast\` to downcast each handle to the right type when the kind matches, and demonstrate a failed cast (wrong type) returning 0 without modifying the destination. Explain the output in terms of virtual dispatch and dynamic type.

Hint: declare the base \`display()\` as \`virtual\` so overrides dispatch through the base handle. For the cast loop, check \`kind()\` then \`$cast\` to \`read_txn\` or \`write_txn\`; for a deliberate failure, try casting the read object handle to \`write_txn\`.

**Worked solution outline:** Define classes as described. In initial block create objects and fill in fields; store them in \`txn_base objs[$]\` via push_back (upcast implicit). \`foreach (objs[i]) objs[i].display();\` prints derived fields thanks to virtual display. \`$display(objs[i].kind())\` prints \\"read\\"/\\"write\\". Cast test: for each object, attempt both casts; check returned bit and only access derived fields after success. The failed cast leaves destination null (or unchanged) and returns 0. Note: if display were non-virtual, output would only show base fields.

### Exercise 2: Shallow copy versus deep copy with clone hooks

Create a \`burst\` class containing a scalar \`id\`, a queue of 32-bit data beats \`bit [31:0] beats[$]\`, and a handle \`header hdr\` to a \`header\` class (with fields \`src\`, \`dst\`, \`proto\`). Demonstrate: (a) handle assignment shares the object; (b) a naive shallow copy shares the beats queue and header object, so modifying the copy changes the original; (c) a proper deep \`copy_from\` method that copies scalars, duplicates the queue and creates a new header with the same field values; (d) a \`clone()\` method returning a fully independent object. Test all four and verify independence by mutating the copy and checking the original is unchanged.

Hint: in \`copy_from\`, first \`beats.delete()\` then push each original beat; for header, create a new \`header\` and copy its fields (or add a \`clone\` method to \`header\`). Avoid simply assigning \`hdr = rhs.hdr\`.

**Worked solution outline:** Build \`header\` class with clone method. Naive shallow copy function assigns fields and handles directly; test shows shared references. Deep copy duplicates queue and header. Clone method \`burst c = new(); c.copy_from(this); return c;\` gives independent copy. Print contents before and after mutating the copy's beats, header fields, and id; verify original remains unchanged. Summarise why UVM's \`do_copy\` should handle nested objects explicitly and why monitors clone transactions before publishing/queuing.

### Exercise 3: Parameterised class and factory-style creation by name

Implement a parameterised class \`fifo_model #(type T = bit [31:0], int DEPTH = 4)\` with push/pop and a protected \`T mem[$]\`. Write a small factory-like registry: a base class \`base_checker\` with a pure virtual function \`string describe()\` and a static function \`create_by_name(string kind)\` that returns a \`base_checker\` handle to an instance of a derived checker depending on the string (use \`if/else\` and \`new\`, or a static associative array of wrapper objects if you want to emulate UVM factory registration). Derive \`fifo_checker\` and \`bus_checker\` implementing describe(). Create each by name through the base handle, call describe() polymorphically, and instantiate \`fifo_model\` with two different typedef specialisations to show type safety.

Hint: a pure virtual method must be implemented by every concrete derived class; \`base_checker\` itself must be declared \`virtual class\` or an abstract class cannot be instantiated. To emulate factory names, a static function with string comparison is enough for this exercise; UVM's factory uses registered wrapper objects created by \`uvm_component_utils\`/\`uvm_object_utils\`.

**Worked solution outline:** Define abstract base with pure virtual \`describe\` and static \`create_by_name\` (returns null and $error for unknown names). Derived classes return their name/description. Write test calling each by name, verifying returned object prints expected description, and casting to the concrete type with \`$cast\` to access derived-only methods. For parameterised classes, typedef two fifo_model specialisations (for example 8-bit depth 4 and 32-bit depth 16) and show the compiler rejects pushing wrong type into the 8-bit model.

## Summary

- A class is a type definition; an object is created with \`new\`; a handle references an object and can be null. Copying handles shares the object; independent copies need cloning or explicit copy methods.
- Methods are non-virtual by default in SystemVerilog; declare base methods \`virtual\` for runtime polymorphism so calls through base handles dispatch on the object's dynamic type. \`super\` calls the base implementation and \`super.new\` the base constructor.
- Use \`this\` to disambiguate members, \`static\` for class-wide state/methods, \`const\` for read-only properties assigned in declaration or constructor, and \`local\`/\`protected\` for access control.
- Abstract classes (declared \`virtual\`) cannot be instantiated and can declare pure virtual methods that concrete derived classes must implement, providing polymorphic interfaces for verification components.
- \`$cast\` performs checked downcasting: the function form returns success/failure; the task form reports a runtime error on failure. Always check the result of the function form.
- Copy/clone/print/compare are explicit because handle assignment is shallow; implement deep copy in \`do_copy\`/custom methods, cloning before publishing or storing transactions, and use \`convert2string\`/\`do_print\` for readable diagnostics.
- Parameterised classes and typedefs type transactions, sequencers, drivers and analysis ports; these OOP mechanisms are the basis of UVM's factory, configuration, TLM and component hierarchy.

## Interview questions & answers

**Q1. What is the difference between a class, an object and a handle in SystemVerilog?** **A:** A class is a type definition describing properties and methods. An object is a runtime instance of a class created with \`new\`, holding storage for non-static properties. A handle is a variable of class type that refers to an object. Handles can be null, can share the same object, and copying a handle does not copy the object.

**Q2. Explain virtual methods and polymorphism with an example.** **A:** A virtual method's implementation is chosen based on the dynamic type of the object, not the static type of the handle. If \`write_txn extends base_txn\` and both define \`virtual function string kind()\`, then a \`base_txn b = new_write_txn;\` handle calling \`b.kind()\` executes \`write_txn::kind()\`. Non-virtual methods dispatch based on the handle's declared type. Polymorphism lets tests and UVM components hold base handles while interacting with derived implementations.

**Q3. What does $cast do and what is the difference between its function and task forms?** **A:** \`$cast(dest, src)\` checks at runtime whether the object referenced by \`src\` is compatible with the type of \`dest\` (typically downcasting a base handle to a derived handle). The function form returns 1 on success and 0 on failure, leaving dest unchanged on failure, so you can handle it with an if statement. The task form produces a runtime error if the cast fails. Downcasting requires \`$cast\` because it cannot be proven safe at compile time.

**Q4. Why are methods non-virtual by default, and what pitfall does that create?** **A:** SystemVerilog's default follows C++/hardware-oriented efficiency: non-virtual calls are resolved statically. The pitfall is that calling an overridden method through a base-class handle invokes the base implementation unless the method was declared virtual in the base. Verification base classes intended for extension (drivers, monitors, tests, transactions) should mark overridable APIs \`virtual\` (UVM callbacks/phase methods are already virtual).

**Q5. How do you copy an object deeply in SystemVerilog/UVM?** **A:** Handle assignment is shallow (shares the object). To deep copy, create a new object (for example via \`clone()\` or the factory's \`type_id::create\`) and implement a copy method that copies scalars and explicitly duplicates nested objects, queues and dynamic arrays (for example in UVM, override \`do_copy(uvm_object rhs)\` and call \`super.do_copy(rhs)\\\\), then clone/copy each nested handle!). Do not just assign nested handles or you share sub-objects. Clear destination containers before refilling and avoid relying blindly on field macros for complex nested types.

**Q6. What is an abstract class and a pure virtual method?** **A:** A class declared \`virtual\` (abstract) cannot be instantiated with \`new\`; it serves as a base defining shared behaviour and an interface. A pure virtual method (\`pure virtual function ...;\`) has no implementation in the abstract class, and every concrete derived class must implement it or also be abstract. This enforces a contract across derived verification components while allowing polymorphic use through base handles.

**Q7. What happens to a base handle pointing to a derived object if you access derived-only fields?** **A:** It is a compile-time error: the base handle's static type only exposes base members. You must downcast with \`$cast\` to a derived handle first (and check success), then access derived fields. The derived object's fields still exist in memory; they are merely not visible through the base type.

**Q8. Explain shallow copy, deep copy and clone in UVM.** **A:** Shallow copy duplicates scalar fields (and copies object handles by reference, so both objects share nested objects/queues of objects). Deep copy duplicates scalar fields and recursively creates independent copies of nested objects/containers. UVM's \`copy()\` performs the field-automation copy and calls \`do_copy()\`, which subclasses override for deep semantics; \`clone()\` creates a new object of the same type and copies into it, returning an independent handle. Monitors should clone or deep-copy transactions before storing/publishing them if the producer might reuse the object.

**Q9. What are static properties and static methods?** **A:** Static properties are shared across all instances of a class and exist independently of any object; they are accessed via \`class_name::prop\`. Static methods belong to the class, are callable without an object, have no implicit \`this\` handle, and can only directly access static members (non-static access requires an explicit object handle). They are useful for class-level counters, configuration tables, and factory/registry style helpers.

**Q10. Why does SystemVerilog need typedef class forward declarations?** **A:** When two classes refer to each other (or a class refers to another declared later), the compiler needs to know the name is a class type before its full definition. \`typedef class B;\` declares B as a class type so handles/pointers can be declared; the full definition of B must appear before accessing its members. This is common in mutually referencing transaction or environment classes.

**Q11. Why should methods that are called polymorphically be declared virtual in the base class, and what about super?** **A:** Only virtual methods dispatch on the dynamic type; a non-virtual base method called through a base handle executes the base implementation regardless of the actual object. Declaring \`virtual\` in the base makes overrides in derived classes virtual automatically. \`super.method()\` is an explicit static call to the base implementation, useful for extending rather than replacing base behaviour (for example calling \`super.build_phase(phase)\\\\) in UVM).

**Q12. How does the UVM factory relate to OOP concepts?** **A:** The factory creates objects and components by registered type name and returns a handle of the requested base type. Overrides map one type name to another, so requests for a base type construct a derived object, which is then used through the base handle (polymorphism). This requires classes with virtual methods, constructors callable by the factory, and registration macros that create static type wrapper objects. The factory pattern decouples testbench topology from concrete classes and enables test-specific component swapping without editing environments.

## References

- IEEE 1800-2017 SystemVerilog LRM - Clause 8 (Classes: properties, methods, inheritance, virtual methods, casting, copying), Clause 6 (parameterised classes, typedefs).
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - classes, objects, inheritance, polymorphism, copying and casting.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference* - \`uvm_object\`, \`uvm_component\`, factory registration and the copy/print/compare hooks.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - object model, factory and testbench reuse.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['systemverilog-basics'],
      outcomes: [
        'Create and manage class objects and handles safely, including null checks, constructors and shared-reference semantics',
        'Use inheritance, virtual methods, super calls and abstract classes to build polymorphic verification components',
        'Perform safe downcasting with $cast and distinguish static from dynamic object types',
        'Implement deep copy/clone and string/print hooks to preserve transaction integrity across monitors and scoreboards',
        'Explain how OOP mechanisms map onto UVM objects, components, factory overrides and parameterised TLM classes'
      ],
      glossary: [
        { term: 'Class', definition: 'A type definition in SystemVerilog describing properties and methods from which objects are constructed.' },
        { term: 'Object', definition: 'A runtime instance of a class allocated with new, holding storage for non-static properties.' },
        { term: 'Handle', definition: 'A variable of a class type that refers to an object or is null; copying a handle shares the referenced object.' },
        { term: 'Virtual method', definition: 'A method whose implementation is selected at runtime from the dynamic type of the object, enabling polymorphism through base-class handles.' },
        { term: 'Pure virtual method', definition: 'A method declared in an abstract class without a body that every concrete derived class must implement.' },
        { term: '$cast', definition: 'A checked runtime cast operator: function form returns success/failure; task form issues an error on failure.' },
        { term: 'Deep copy', definition: 'A copy that duplicates nested objects, queues and dynamic arrays so the copy shares no mutable sub-objects with the original.' },
        { term: 'Shallow copy', definition: 'A copy that duplicates scalar values but shares handles to nested objects and containers with the original.' },
        { term: 'Abstract class', definition: 'A class declared virtual that cannot be instantiated directly and typically declares pure virtual methods as an interface.' }
      ],
      quiz: [
        {
          id: 'oop-concepts-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Given packet a = new(); packet b; b = a; which statement is true?',
          options: [
            'a and b refer to two independent objects',
            'a and b refer to the same object; changing b.addr also changes a.addr',
            'b is null because it was not constructed with new',
            'The assignment creates a deep copy automatically'
          ],
          answer: 1,
          explanation: 'Class variable assignment copies the handle, so b references the same object as a. Independent objects require new or a clone/copy method.'
        },
        {
          id: 'oop-concepts-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'base_txn b; write_txn w = new(); b = w; Why does b.display() call a different method depending on whether display is declared virtual in base_txn?',
          options: [
            'Because upcasting is illegal for non-virtual methods',
            'Virtual methods dispatch on the dynamic type of the object (write_txn), while non-virtual methods dispatch on the static type of the handle (base_txn)',
            'Because display() is private in write_txn',
            'Because constructors are always virtual'
          ],
          answer: 1,
          explanation: 'SystemVerilog methods are non-virtual by default. Virtual dispatch uses the actual object type; non-virtual calls use the handle type. Declaring display virtual in the base makes the derived override execute through b.'
        },
        {
          id: 'oop-concepts-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A scoreboard stores transaction handles in a queue for later comparison, and the monitor reuses the same transaction object for every beat. What is the likely problem and the best fix?',
          options: [
            'No problem; queues keep copies automatically',
            'All queued handles point to one mutated object, so comparisons see the latest values; the monitor should create a fresh item or clone before publishing/queuing',
            'The queue must be declared static',
            'The scoreboard must call $cast before reading'
          ],
          answer: 1,
          explanation: 'Because handles are references, storing the same handle repeatedly means every queue entry reflects later mutations. Create a new transaction per item or clone before storing/publishing.'
        },
        {
          id: 'oop-concepts-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'The function form of $cast returns 0 if the downcast fails and leaves the destination handle unchanged.',
          answer: 'True',
          explanation: 'The function form $cast(dest, src) returns 1 on success and 0 on failure without modifying dest; the task form raises a runtime error on failure.'
        },
        {
          id: 'oop-concepts-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain why handle assignment causes testbench bugs when transactions are stored or shared, and describe how clone()/do_copy() and virtual methods solve it.',
          answer: 'Assigning one class handle to another copies only the reference, so multiple owners share one object; if the producer reuses its handle for the next transaction, every stored reference changes (scoreboard queue corruption, mismatched comparisons, wrong expected data). Clone() creates a new object of the same dynamic type and copies the source into it, and do_copy() can be overridden to deep-copy nested objects, queues and dynamic arrays so the new handle is independent. Virtual methods ensure that when the copy or factory creates a derived transaction type, calling copy/print/compare through a base handle dispatches to the derived implementation. Together they preserve snapshot integrity and allow polymorphic operations on transaction hierarchies.',
          explanation: 'Covers reference semantics, aliasing risk, clone/do_copy deep copy, and virtual dispatch necessity.'
        }
      ],
      labs: [
        {
          id: 'oop-concepts-lab1',
          title: 'Polymorphic transaction hierarchy with virtual methods and safe downcasting',
          prompt: 'Implement txn_base (addr, data, virtual display(), virtual kind()) and derived read_txn (adds rdata, resp) and write_txn (adds wstrb, resp). Override display() calling super.display() and kind(). Create a test that instantiates both derived types, stores them in a dynamic array/queue of txn_base handles, calls display() and kind() polymorphically, then iterates and uses $cast to downcast each to the correct derived type and access derived fields. Also attempt intentional wrong casts, verify return 0 and no destination modification. Then remove virtual from display in base and observe the difference, explaining why.',
          expectedOutcome: 'During the run, polymorphic display prints derived fields for both types and kind() returns the derived names. Successful casts allow reading rdata/wstrb/resp. Wrong casts return 0 and log a handled message. Removing virtual causes base display to be called through base handles (derived fields missing), demonstrating dispatch rules.',
          solutionOutline: 'Define classes with constructors. In module initial block, construct objects, fill fields, push into txn_base q[$]. foreach loop calls q[i].display(), q[i].kind(). For each index, attempt $cast(rd, q[i]) and $cast(wr, q[i]); when success print derived fields. Deliberately attempt cast on wrong type and verify dest remains null/unchanged. Recompile/run with non-virtual display and compare output.',
          rubric: [
            { criterion: 'Class hierarchy compiles with correct virtual declarations and super calls', weight: 20 },
            { criterion: 'Polymorphic display and kind calls produce derived behaviour through base handles', weight: 25 },
            { criterion: 'Successful and failed $cast cases handled correctly with return checks', weight: 25 },
            { criterion: 'Non-virtual experiment result observed and explained accurately', weight: 20 },
            { criterion: 'Code is clear and self-checking with summary output', weight: 10 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator'
        },
        {
          id: 'oop-concepts-lab2',
          title: 'Deep copy/clone hooks and transaction snapshot integrity',
          prompt: 'Implement burst class with id, a queue of beats, and a header handle (header has src, dst, proto). Implement a naive shallow copy function, then a correct deep copy_from method that duplicates queue and header, and a clone() returning an independent object. Test all three by mutating the copy (id, beats, header fields) and printing whether the original changed. Then build a mini-monitor/scoreboard scenario: a producer creates one burst object, mutates and publishes it three times through an analysis port (simulated with a subscriber keeping handles) versus cloning before each publish; compare stored values to show the aliasing bug and its fix.',
          expectedOutcome: 'Shallow copy and handle assignment show shared state (mutating copy changes original); deep copy and clone are fully independent. Without cloning, subscriber queue shows three identical latest values; with cloning, it shows the three distinct snapshots correctly.',
          solutionOutline: 'Define header and burst classes; implement copy_from (delete beats then copy each beat; create new header and copy fields), clone (new + copy_from). Demonstrate each case with printed before/after. For monitor/scoreboard demo, implement simple publisher class/function passing burst handle to subscriber that stores in q; publish the same handle after mutating, then publish clones; print subscriber q contents to compare.',
          rubric: [
            { criterion: 'Shallow vs deep copy behavioural difference demonstrated and explained', weight: 25 },
            { criterion: 'Deep copy_from correctly clears and duplicates queue and header', weight: 25 },
            { criterion: 'clone() returns independent object verified by mutation tests', weight: 20 },
            { criterion: 'Monitor/scoreboard aliasing bug and clone fix demonstrated clearly', weight: 20 },
            { criterion: 'Code quality and readable diagnostics', weight: 10 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator'
        }
      ],
      examples: [
        {
          id: 'oop-concepts-ex1',
          title: 'Transaction base/derived classes with virtual methods, $cast downcasting and deep copy method',
          language: 'systemverilog',
          notes: 'Standalone SystemVerilog example (no UVM dependency). Compile with any IEEE 1800-2017 simulator; adapt class names when moving into a UVM project.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Polymorphic calls print derived fields; successful $cast accesses derived members; deliberate wrong cast returns 0 with a handled error message; deep copy is independent of the original.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 8 Classes; Clause 6.20 Parameterised classes', kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 User\'s Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' }
      ],
      sources: [
        { url: 'https://ieeexplore.ieee.org/document/8299595', licence: 'IEEE 1800-2017 standard (paraphrased, cited only)', accessed: '2026-12-28', usage: 'paraphrase' },
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['oop', 'classes', 'inheritance', 'polymorphism', 'virtual-methods', 'cast', 'deep-copy', 'uvm']
    }
  },
  {
    slug: 'constraints',
    name: 'Constraints',
    difficulty: 'intermediate',
    estimatedMinutes: 42,
    summary: 'Constrained random verification in depth: rand and randc variables, constraint blocks, implication, if/else, foreach, dist and inside, solve-before ordering, soft and disabled constraints, inline with constraints, randomize() return values, pre/post randomize hooks, random stability and how to debug failing or biased randomisation.',
    keyConcepts: [
      'rand vs randc and what can be randomized (integral, real, enum, arrays, object handles)',
      'Constraint block syntax: expressions, inside, dist, -> implication, if/else, foreach, unique, solve...before',
      'Hard vs soft constraints; disable soft and constraint_mode(0/1)',
      'Inline constraints with randomize() with {} and std::randomize',
      'randomize() return value, constraint conflicts, and the pre_randomize/post_randomize hooks',
      'Ordering: solve...before as a performance hint, not a semantic override',
      'Random stability: per-process RNG state, srandom, get_randstate/set_randstate, seeding in UVM',
      'Constrained arrays/queues: size constraints, per-element foreach constraints, distribution over dynamic sizes',
      'Constraint inheritance and layering constraints in extended classes',
      'Debugging strategies for over-constrained, under-constrained or biased randomisation'
    ],
    body: `## Overview

Constrained random verification replaces hand-written stimulus with a **specification of legal stimulus**. Instead of writing a thousand directed transactions, you write a class with randomized fields and a set of constraints that describe what values are legal. The solver generates a stream of transactions that obey the constraints, the testbench applies them, and coverage measures whether the interesting corners were reached. When a bug is found, you add a constraint or a directed test to reproduce it.

SystemVerilog has a built-in constraint solver integrated with class randomisation. Classes declare \`rand\` and \`randc\` properties and one or more \`constraint\` blocks; calling \`obj.randomize()\` asks the solver to choose property values satisfying every active constraint. Inline constraints (\`randomize() with { ... }\`) let tests add temporary restrictions without modifying the class. This makes the same transaction and sequence classes reusable across tests with different traffic profiles.

This lesson covers the syntax and semantics of constraints, how the solver interprets distribution, ordering and soft/hard constraints, how random stability works, and how to diagnose the two classic failure modes: randomisation failing (over-constrained or conflicting) and randomisation succeeding but producing biased or uninteresting stimulus (under-constrained or poorly specified distributions).

## What you'll learn

- Declare \`rand\` and \`randc\` properties and write basic constraint blocks using relational, logical, set-membership and distribution operators.
- Control randomisation behaviour with implication (\`->\`), if/else, foreach, unique and size constraints on arrays and queues.
- Use \`solve...before\` correctly as an ordering hint for solver performance and distribution.
- Apply hard constraints, \`soft\` constraints, \`constraint_mode\` and inline \`with\` constraints to layer test-specific behaviour on reusable classes.
- Check \`randomize()\` return status, handle constraint conflicts and use \`pre_randomize\`/\`post_randomize\` hooks.
- Explain and control random stability using per-process RNG and \`srandom\`/state APIs, including UVM seeding practice.
- Debug under-constrained, over-constrained and biased randomisation with practical techniques.

## Getting the most out of this lesson

Write constraints the way you would write a specification: one constraint block per rule, with a descriptive name, and comments explaining the rule. Keep rules independent and simple so that when randomisation fails, the error message and constraint names point to the conflicting rules. Enable \`+ntb_random_seed\` and solver diagnostics in your simulator, and use \`constraint_mode(0)\` to temporarily disable blocks during debug to find which constraint causes a conflict.

Always ask two questions: **Can the solver satisfy this?** (feasibility) and **Does the solver pick the values I intend, with the frequencies I intend?** (distribution). A constraint set can be satisfiable yet produce almost never the corner cases you wanted if distribution and solve-before are not designed.

## Random variables and basic constraints

~~~systemverilog
class bus_txn extends uvm_sequence_item;
  rand bit [31:0] addr;
  rand bit [31:0] data;
  rand bit        write;
  rand bit [2:0]  size;        // bytes: 1,2,4 or 8
  rand bit [4:0]  burst_len;   // 1..16 beats
  rand bit [3:0]  tag;
  randc bit [1:0] color;       // randc: cycles through values without repeat until all used

  constraint c_size {
    size inside {3'd1, 3'd2, 3'd4, 3'd0}; // NOTE: 3'd0 means 8 bytes by encoding? clarify below
  }

  constraint c_burst {
    burst_len inside {[1:16]};
  }

  constraint c_addr_align {
    // Address must be aligned to the transfer size (size decoded to bytes)
    (size == 3'd1) -> (addr[0] == 1'b0);
    (size == 3'd2) -> (addr[1:0] == 2'b00);
    (size == 3'd4) -> (addr[2:0] == 3'b000);
    (size == 3'd0) -> (addr[3:0] == 4'b0000);
  }

  constraint c_no_4k_cross {
    // Simple bound: keep addr + bytes within 32-bit, and avoid crossing 4KB for INCR
    (addr[11:0] + burst_len * 4) <= 12'd4096;
  }

  constraint c_write_data {
    write == 1'b1 -> data != 32'h0;   // non-zero write data half the time by bias
  }

  constraint c_tag_dist {
    tag dist {4'd0 := 1, [4'd1:4'd7] :/ 7, [4'd8:4'd15] := 8};
  }

  \`uvm_object_utils_begin(bus_txn)
    \`uvm_field_int(addr, UVM_ALL_ON)
    \`uvm_field_int(data, UVM_ALL_ON)
    \`uvm_field_int(write, UVM_ALL_ON)
    \`uvm_field_int(size, UVM_ALL_ON)
    \`uvm_field_int(burst_len, UVM_ALL_ON)
    \`uvm_field_int(tag, UVM_ALL_ON)
  \`uvm_object_utils_end

  function new(string name = "bus_txn");
    super.new(name);
  endfunction
endclass
~~~

Important notes on the example:

- The sizes above are deliberately illustrative; real code should map size encodings clearly (for example store \`size_bytes\` and constrain it to \`{1,2,4,8}\` with a separate encoding field). Ambiguous encodings are a common source of coverage holes: always model the field the way the spec and the checker interpret it.
- \`rand\` variables are randomized by \`randomize()\`. Any integral type (bit, logic, int, byte, enum, packed struct), real types and arrays/queues of those can be rand. Class handles can be \`rand\` if the object has rand fields; \`rand\` object handles are randomized by calling randomize on the object too (and must not be null unless constrained). Strings and some dynamic types are not directly rand.
- \`randc\` variables behave like a random permutation: each value in the declared range is returned once before repeating, with no repetition within a cycle. The cycle restarts after all values have been used. \`randc\` is only allowed on integral variables (not arrays) and is implemented by the solver; it is useful for IDs/colours but only if the state space is small.
- Constraint expressions use the same operators as procedural code plus constraint-specific ones: \`inside {set}\`, \`dist {values := weight, [range] :/ weight}\`, \`->\` (logical implication), \`if (...) ... else ...\`, \`foreach\`, \`unique {list}\`, \`solve ... before ...\`, \`soft\`. Constraint blocks can contain multiple expressions; all must hold (logical AND).
- Constraints cannot contain function calls with side effects or time-consuming operations; they may call functions that are pure/automatic and do not modify rand variables (solver restrictions apply; some tools restrict user function calls inside constraints). Keep constraints to arithmetic, bitwise, relational, membership and logical operations for portability.

### Implication and if/else

- \`a -> b\` means: if \`a\` is true, \`b\` must be true. If \`a\` is false, no restriction is placed on \`b\` (implication is equivalent to \`!a || b\`).
- \`a -> b else c\` isn't valid syntax; use \`if (a) { b } else { c }\` or two implications. SystemVerilog constraint if/else is written \`if (cond) { ... } else { ... }\` inside a constraint block.
- Be careful with implication direction: \`(size == 4) -> addr[2:0] == 0\` restricts alignment only when size is 4. Writing \`(addr[2:0] == 0) -> (size == 4)\` says the opposite and forbids aligned addresses for other sizes.

### inside and dist

- \`x inside {1, 3, [8:15]}\` is true if x is 1, 3 or in 8..15 inclusive. \`!inside\` negates. \`inside\` is also usable in procedural code. Arrays/ranges can be combined.
- \`x dist {a := w1, b := w2}\`: \`a\` has weight w1, \`b\` weight w2; the probability ratio is the ratio of weights.
- \`range :/ weight\`: the weight is divided among the values in the range (so total weight for that range is the weight). For example \`tag inside {[0:3] :/ 4}\` — actually syntax inside dist: \`tag dist {[0:3] :/ 4, 4 := 2}\`: range 0..3 shares total weight 4 (1 per value), value 4 has weight 2.
- \`value := weight\` gives each listed value (or range? if a range with :=, each value gets that weight) its weight. Contrast:
  - \`dist {[0:3] := 1}\` gives each of 0,1,2,3 weight 1 (total 4).
  - \`dist {[0:3] :/ 1}\` gives the range total weight 1 (0.25 each), so the range as a whole has the same weight as a single value listed with := 1.
- Dist weights do not have to sum to 100; they are relative.
- Note that constraint solvers must satisfy all constraints simultaneously; \`dist\` influences which satisfying solution is chosen but cannot override hard constraints. If hard constraints restrict values, the distribution applies among remaining solutions.

> **Quick check:** \`rand bit [1:0] x; constraint c { x dist {0 := 1, 1 := 1, [2:3] :/ 2}; }\` What is the relative probability of x=0, x=1, x=2, x=3? **Answer:** 0 gets weight 1, 1 gets weight 1, and 2..3 share total weight 2 (1 each), so all four values have weight 1 and are equally likely. If the range used \`:=\` (\`[2:3] := 2\`), each of 2 and 3 would get weight 2, giving probabilities 1/6, 1/6, 2/6, 2/6.

### Arrays, queues and foreach constraints

~~~systemverilog
class packet;
  rand bit [7:0] payload[];
  rand int unsigned len;
  rand bit [3:0]  words[];

  constraint c_len { len inside {[1:64]}; }

  constraint c_array_size {
    payload.size() == len;
    words.size() == len / 4 + 1;
  }

  constraint c_payload_foreach {
    foreach (payload[i]) {
      payload[i] != 8'h00;
      if (i > 0) payload[i] != payload[i-1];       // no consecutive duplicate bytes
    }
  }

  constraint c_words_foreach {
    foreach (words[i]) words[i] inside {[0:11]};
  }
endclass
~~~

- Dynamic array and queue sizes are randomized when the array is declared \`rand\` and constrained with \`size() == N\` (where N is a rand variable or expression). Fixed arrays have fixed size; per-element constraints use \`foreach\`.
- \`foreach (arr[i])\` applies the body to every current element. The body can use the index \`i\` and other rand variables.
- Constraint solving over large arrays can be expensive; keep per-element constraints simple and consider bounding lengths. \`foreach\` over an array whose size is also being randomized works because the solver considers size and elements together; ensure your size constraints bound the problem.
- \`unique {a, b, c}\` asserts that listed expressions have distinct values. For arrays, unique (arr) means all elements are distinct. It is a hard constraint; on a small value range with many elements it makes the problem unsatisfiable (for example 300 distinct 8-bit values is impossible).
- Be careful with \`rand\` arrays of class handles: randomizing an array of handles does not automatically randomize each referenced object unless constraints call their rand fields or the solver treats nested rand objects; in UVM, common practice is to declare the array non-rand and call randomize on each element explicitly, or use constraints on fields via handle paths where the tool supports it.

### solve...before

~~~systemverilog
class frame;
  rand bit [1:0] kind;
  rand bit [7:0] payload;
  constraint c_kind_first {
    solve kind before payload;
  }
  constraint c_payload {
    kind == 2'd0 -> payload == 8'h00;
    kind == 2'd1 -> payload inside {[8'h01:8'h0F]};
    // ...
  }
endclass
~~~

- \`solve A before B\` tells the solver to choose values for A before B, which can make randomisation faster and changes implied distributions when constraints relate A and B. It is a **hint**, not additional semantic restriction: every solution still satisfies all constraints.
- Distribution effect: without solve-before, the solver tends to select solutions uniformly over all satisfying combinations, which can make some values of A rare if they have many/few compatible B values. \`solve kind before payload\` makes each \`kind\` value equally likely first, then payload solved conditioned on kind — often the intended behaviour when kind is a controlling mode and payload the data.
- Overuse of solve-before can slow the solver or create unintended bias; apply it only where the order reflects the intended distribution (for example small control/kind fields before wide data fields).

## Controlling constraints: soft, inline, modes and hooks

### Hard vs soft constraints and disable soft

- A **hard constraint** must be satisfied. If hard constraints conflict, \`randomize()\` returns 0 and leaves the rand variables unchanged.
- A **soft constraint** (\`soft expr;\`) is a default preference: the solver tries to satisfy it, but if another (hard or inline) constraint conflicts, the soft constraint is discarded so solving succeeds. Soft constraints let a class define a default distribution that tests can override with inline hard constraints.
- \`disable soft var;\` (inside a constraint block or inline) removes soft constraints affecting \`var\` for that call, useful when layering multiple soft defaults.

~~~systemverilog
class txn;
  rand bit [3:0] len;
  constraint c_default_len { soft len inside {[1:8]}; }
endclass

// In a test:
if (!t.randomize() with { len == 15; })
  \`uvm_error("RAND", "randomize failed")
// The inline hard constraint len==15 conflicts with soft c_default_len; the soft constraint is dropped and txn solves with len=15.
~~~

### Inline constraints

\`randomize() with { ... }\` adds constraints for one call only:

~~~systemverilog
if (!req.randomize() with {
      write == 1'b1;
      addr inside {[32'h1000_0000:32'h1000_FFFF]};
      burst_len inside {[1:4]};
    })
  \`uvm_error("RAND", "req randomisation failed")
~~~

- Inline constraints are hard by default. They are scoped inside the class's namespace (\`addr\` resolves to the object's property); use \`local::\` to refer to a variable from the calling scope with the same name if needed.
- Inline constraints combine with all class constraints (including inherited ones and soft ones). Conflicts cause randomize to return 0.
- Use inline constraints to specialise a general transaction class for a specific test phase or sequence step (for example only reads, only small bursts, error-injection tags).

### constraint_mode and rand_mode

- \`obj.constraint_mode(0)\` disables all constraint blocks of the object (or of the class when called as \`class::constraint_mode(0)\`? Tools support \`obj.c_name.constraint_mode(0)\` for named constraint control). A named constraint can be toggled: \`obj.c_addr_align.constraint_mode(0)\` disables just that block; \`1\` re-enables it.
- \`obj.var.rand_mode(0)\` makes a rand variable behave as a state variable (not randomized); \`rand_mode(1)\` re-enables randomisation. \`obj.rand_mode(0)\` can disable all? Use per variable for clarity; query with \`rand_mode()\`.
- Disabling constraints is a debugging technique: if randomisation fails with all constraints enabled, selectively disable blocks to find the conflicting set. Do not ship production tests that rely on disabling core legal-value constraints unless intentional.

### pre_randomize and post_randomize

- \`function void pre_randomize();\` runs before the solver attempts randomisation. Use it to set up non-rand state that constraints depend on, set weights, or update configuration. It cannot prevent randomisation (the solver runs after it); changes to rand variables there are overwritten by the solver.
- \`function void post_randomize();\` runs after successful randomisation. Use it to compute derived non-rand fields (for example parity, CRC, expected response, encoded size fields) and log values. If randomisation fails, \`post_randomize\` is not called.
- Both are virtual in UVM objects (and regular classes); derived classes overriding them should call \`super.pre_randomize()\` / \`super.post_randomize()\` if the base class does setup.
- Do not call \`randomize()\` recursively from these hooks; and keep them quick (they run for every transaction).

### Checking randomize() return value

\`randomize()\` is a function returning 1 on success and 0 if no solution exists (or a constraint is malformed/fatal depending on tool). On failure, rand variables keep their previous values. **Always check the return value** in verification code:

~~~systemverilog
if (!txn.randomize())
  \`uvm_fatal("RAND_FAIL", $sformatf("Failed to randomize %s: %s", txn.get_type_name(), txn.convert2string()))
~~~

Ignoring the return value means the test uses stale or partially updated transaction fields, producing confusing failures far from the cause. During debug, some simulators accept a solver diagnostic option to report the failing constraint; use it together with constraint_mode toggling.

## Random stability and seeding

Randomisation in SystemVerilog is **thread-local**: every \`initial\` block and \`always\` process, and each forked process, starts with its own random number generator (RNG) state derived deterministically from its parent's seed and hierarchy. Objects' random stability is tied to the process that calls randomize and the object's own RNG state; calling randomize on the same object advances its RNG sequence.

Consequences and tools:

- **Same seed, same run.** With a fixed seed (for example \`+ntb_random_seed=1\` in common simulators), the same simulation produces the same random values as long as the code and simulator are unchanged. This makes bugs reproducible.
- **Different seeds explore different stimulus.** Run regressions with multiple seeds (or random seed) to hit different bins; merge coverage across seeds.
- **srandom and get_randstate/set_randstate.** \`obj.srandom(seed)\` reseeds the object's RNG; \`get_randstate()\` returns the current RNG state string and \`set_randstate(state)\` restores it. These let tests reproduce a specific transaction sequence or isolate a misbehaving random stream.
- **Process RNG.** \`process::self().srandom(seed)\` reseeds the calling thread's RNG; \`$urandom\` uses the thread RNG. \`std::randomize(var) with { ... }\` randomizes local variables without needing a class and uses the calling thread's RNG.
- **UVM seeding.** UVM's \`set_global_seed\` / \`+ntb_random_seed\` (plus \`+UVM_TESTNAME\` etc.) seed the test; UVM uses \`uvm_object::srandom\`/\`get_randstate\` for components and sequences as they are created so runs are reproducible per test and per sequence. If you spawn new threads or create objects in different orders, the sequence of random values can change, so keep testbench construction order deterministic when reproducibility matters.
- **Avoid $random in favour of $urandom / randomize().** \`$random\` returns a signed 32-bit value and its seeding/hierarchical sharing behaviour is legacy and can introduce nondeterminism across processes. Use \`$urandom_range(max, min)\` or \`$urandom\` in testbench code, and class randomize() for transaction fields.
- **randc state is per-object** and not reset when constraint_mode toggles; create a fresh object (or randomize with a fresh object) if you need to restart a randc cycle.

## Debugging constrained randomisation

Three failure patterns dominate:

1. **Randomisation returns 0 (no solution).** Common causes: contradictory constraints across class/inherited/inline blocks; a range impossible for the bit width (for example \`addr inside {[32'h1_0000_0000:...]}\` assigned to 32 bits); \`unique\` on more items than possible values; size constraints inconsistent with foreach constraints; an implication that restricts the only values that satisfy its antecedent; a function constraint with side effects or unsupported constructs.
   - Debug: check the return value; print the object state and the inline constraints; toggle constraint blocks off one by one with \`obj.c_name.constraint_mode(0)\` to find the minimal conflicting set; inspect width/signedness of each property; verify dynamic array sizes with size(); check foreach applies to actual elements. In UVM, constrain with a quick directed seed where all inline constraints are removed and add them back one at a time.
2. **Randomisation succeeds but values are biased or corners never hit.** Common causes: wide fields are 32-bit and no distribution/constraint narrows them, so corner values are astronomically rare; \`inside\` ranges without weighting make every value in the range equally likely; relationships need \`solve...before\` or explicit \`dist\` to change probability; constraints permit illegal-but-untested combinations; \`if/else\` implication restricts far more than intended; \`soft\` constraints are being silently dropped due to conflicting inline hard constraints (the intended default mode disappears).
   - Debug: measure coverage (bin hits) and add distributions matching the verification plan; add constraints to bound address spaces/regions, burst lengths and sizes to meaningful ranges; use \`solve...before\` on small control fields; use \`dist\` for weighted modes and corner emphasis; write assertions/constraints to catch illegal stimulus; print histograms of constrained fields over many randomize calls in a small unit test. Remember the solver favours solutions uniformly across satisfying combinations where not otherwise constrained, which may not match human intuition.
3. **Sequence of random values differs between runs with the same seed.** Common causes: changing construction/spawn order, using \`$random\`, calling randomize a different number of times (including failed randomize calls that you ignore), or adding threads that consume from shared RNG. Fix: control seeds explicitly, avoid \\$random, keep object creation order stable, and check return values so the number of solver calls is deterministic.

Other practical tips:

- Use named constraint blocks (\`c_min_len\`, \`c_align\`) so logs/reports and constraint_mode calls identify them.
- Avoid overly clever constraints; split complex rules into several blocks. The solver has to satisfy all simultaneously, and small blocks are easier to debug and disable.
- Watch signedness and width: a rand \`int\` (32-bit signed) constrained inside a small range still consumes bits in solving; a rand \`bit [3:0]\` naturally limits values. Use the narrowest property type that matches the encoding.
- Prefer real specification fields (for example \`size_bytes inside {1,2,4,8}\`) over encoded raw fields with unusual mappings; if encoding is necessary, constrain the encoding directly and compute decoded fields in \`post_randomize\`.
- Constraint blocks can be placed inside classes, inherited, and extended; inherited constraints remain active and cannot be overridden away (except with soft/disable). Adding a conflicting constraint in a derived class turns the class unsatisfiable; use constraint_mode or soft constraints for test-specific relaxations.

## Common beginner mistakes

1. **Ignoring the return value of randomize().** On failure the object retains old values and the test proceeds with stale transactions. Always check \`if (!obj.randomize()) ...\` and treat failure as a testbench error.
2. **Confusing -> implication direction.** \`a -> b\` restricts b when a holds; writing \`b -> a\` when you meant the reverse silently leaves illegal values allowed or over-restricts. Re-read implications as \`!a || b\`.
3. **Using := when you meant :/ in dist, or vice versa.** \`[0:3] := 1\` gives each value weight 1 (total 4), while \`[0:3] :/ 1\` gives the whole range total weight 1 (0.25 each). Misunderstanding this produces wildly skewed or uniform distributions contrary to intent.
4. **Thinking solve...before changes semantics.** It reorders solving for performance/distribution; all constraints remain hard and any solution satisfying them is valid. Do not rely on it to make an impossible problem solvable.
5. **Over-constrained derived/inline constraints.** Adding inline hard constraints that conflict with class or soft constraints makes randomize fail; if class constraints are soft, the inline hard wins silently (dropping intended defaults). Inspect which constraints are soft and whether inline overrides accidentally remove needed restrictions.
6. **Unconstrained wide fields and expecting corner values.** A 32-bit rand field with no range constraints almost never hits small corner addresses or lengths. Constrain into meaningful regions and use dist/solve-before for desired frequencies.
7. **Forgetting to size rand dynamic arrays or queues.** A rand dynamic array with no size constraint may solve to size 0 (depending on tool/default) or be very slow; explicitly constrain \`arr.size() == N\` (with N bounded) before using foreach. Also remember foreach runs over elements determined by the solver, so interplay between size and per-element constraints must be satisfiable.
8. **Putting side-effecting or time-consuming calls in constraints.** Constraints are evaluated by the solver many times and must be pure expressions; functions with side effects, delays or dynamic memory allocation can break solving or be rejected. Compute derived values in post_randomize or pre_randomize instead.
9. **Using randc where uniformity is not wanted or the range is huge.** randc on a large range consumes solver state/cycles and enforces no-repeat behavior that may not match the test plan; use plain rand with dist for weighted distributions, and reserve randc for small ID/colour sets.
10. **Assuming objects referenced by rand handles are randomized deeply.** Randomizing a class with a rand handle may require the handle to be non-null and constraints may need to reach into the referenced object; many tools do not automatically randomize non-rand nested objects. Randomize nested objects explicitly or use UVM's pattern of separate randomize calls, and check the referenced object is not null.
11. **Ignoring rand_mode / constraint_mode left disabled.** A debug session that calls constraint_mode(0) and forgets to re-enable it produces a test that silently stops checking legal ranges. Prefer temporary inline constraints or scoped debug code, and verify constraint modes in self-checks.
12. **Breaking random stability accidentally.** Adding or removing object creation, using \\$random, ignoring failed randomize calls, or using process-shared state changes the RNG stream and makes seeds non-reproducible. Keep construction order deterministic and seed explicitly when reproducing failures.

## Practice exercises

### Exercise 1: Complete bus transaction constraints with dist, implication and alignment

Design a \`bus_txn\` class with rand fields \`addr[31:0], data[31:0], write, size_bytes (1/2/4/8), burst_len (1..16), tag[3:0]\`. Constraints: alignment table based on size, 4KB boundary no-cross rule using size and burst length, write data non-zero distribution, read data unrestricted, tag distribution giving small tags twice the weight of others (choose your own clear mapping), burst length distribution favouring 1, 4, 8, 16 with smaller weights for other lengths. Write a test that randomizes 20,000 transactions and prints histograms for size, burst_len, tag and write/read; checks alignment and boundary rules with assertions after each randomize. Then add a bad inline constraint to force a conflict and verify randomize returns 0 and fields stay unchanged.

Hint: store \`size_bytes\` as an enum or int with inside {1,2,4,8}; compute alignment using \`size_bytes\` (or case over size). For 4KB crossing, check both start and end addresses in the same 4KB page: \`(addr[11:0] + burst_len * size_bytes) <= 4096\` (adjust for exact boundary semantics if start aligned so end doesn't cross; define your rule clearly). Use \`solve size_bytes before addr\` or avoid solve-before if it complicates. For the conflict, add inline constraint \`size_bytes == 3\` (not in allowed set) and check return 0.

**Worked solution outline:** Class with separate constraint blocks for allowed sizes, burst range, alignment implications, page bound, and distributions. In test, loop 20,000 randomize calls with if(!randomize()) $fatal; after each check alignment (\`addr % size_bytes == 0\`) and 4KB rule; increment histogram arrays; at end print percentages and confirm corner values appear. Conflict test: save previous field values, call randomize() with { size_bytes == 3; }, expect 0 and confirm addr/data unchanged.

### Exercise 2: Soft constraints, constraint modes and dynamic array coverage

Create a class \`frame\` with rand dynamic array \`payload[]\`, rand len (1..32), rand kind (enum READ, WRITE, CONFIG), and constraints: payload.size() == len; per-element payload[i] inside {[0:255]}; soft constraint kind == READ unless overridden; soft constraint len inside {[4:8]}; if kind==CONFIG then len <= 8; if kind==WRITE then payload[0] != 0. Run a test with three phases: default randomize (soft defaults), inline \`with { kind == WRITE; }\`, and an inline conflict \`with { len == 32; kind == CONFIG; }\` (should fail because CONFIG requires len<=8). Then disable the CONFIG constraint with constraint_mode(0) and show the same inline call succeeds. Print per-phase distributions of len and kind.

Hint: declare named constraint blocks (\`c_size\`, \`c_kind_cfg\`) so you can toggle \`c_kind_cfg\`. Inline constraints are hard and will drop soft constraints that conflict, so in phase 2 kind==WRITE coexists with soft len range. Phase 3 conflict: len==32 (hard inline) and kind==CONFIG (hard inline) vs hard c_kind_cfg len<=8 -> fail; disabling c_kind_cfg makes it satisfiable.

**Worked solution outline:** Class with rand int len; rand payload[]; rand enum kind; constraints as described. Loop each phase 1000 times, count len/kind histograms, verify constraints (size==len, value ranges, conditional rules). Confirm phase 1 kind mostly/always READ, len 4..8; phase 2 kind always WRITE and len 4..8 (soft default len retained) with payload[0]!=0; phase 3 randomize returns 0 and object values unchanged; after frame.c_kind_cfg.constraint_mode(0), phase 3 inline succeeds with len==32, kind==CONFIG and re-enable afterwards.

### Exercise 3: Random stability reproduction with seeds and state save/restore

Write a testbench with two forked threads each randomizing a small transaction class ten times and printing values. Run with fixed seed (\`+ntb_random_seed=12345\` or simulator equivalent) and verify identical output across runs. Then in one thread use \`process::self().srandom(999)\` before its loop and observe that only that thread's sequence changes. Save an object's RNG state with \`string st = txn.get_randstate();\`, randomize a few times, then restore \`txn.set_randstate(st);\` and verify the next values repeat the earlier sequence. Finally, demonstrate that reordering thread creation or using \\$random changes the sequence, and explain guidelines for reproducible regressions.

Hint: use \`$urandom_range\` or the object's randomized byte field to print values; run the simulator twice with the same plusarg and diff logs. For state save/restore, call randomize once, capture state before a second randomize, then restore and confirm the same next value appears.

**Worked solution outline:** Test module with two initial blocks forked from top calling task run_thread(id) that randomizes txn and $display(id, i, txn.data/byte). Run twice with same seed, verify identical logs. Re-seed thread 1 with process::self().srandom(999) and show its values change while thread 2 unchanged. In another block create txn, randomize to get initial state, save state string, randomize 3 times printing values, restore state, randomize 3 times and confirm identical values. Document findings and rules (fixed seed reproducibility, per-thread RNG, avoid $random, keep creation order stable, check randomize return values).

## Summary

- Declare randomized properties with \`rand\` (general) and \`randc\` (no-repeat permutation on small integral ranges); integral types, real types, enums, packed structs and arrays of them can be randomized, object handles require care.
- Constraint blocks use relational/logical expressions plus \`inside\`, \`dist\` (\`:=\` per-value weight vs \`:/\` range-total weight), \`->\` implication, \`if/else\`, \`foreach\`, \`unique\` and \`solve...before\`.
- Implication \`a -> b\` restricts b only when a is true; delete constraints are just arithmetic/logical rules and must be pure.
- \`solve...before\` is an ordering hint affecting distribution/performance, not a semantic override; solutions must satisfy every hard constraint.
- Hard constraints always apply; \`soft\` constraints are defaults overridden when conflicting hard/inline constraints appear; \`disable soft\` removes soft defaults for a variable; named constraint blocks and \`constraint_mode\`/\`rand_mode\` control activation.
- Inline constraints via \`randomize() with { ... }\` specialise one randomize call; check the 1/0 return value every time and treat failure (no solution) as an error, with stale rand values unchanged.
- pre_randomize sets up non-rand inputs; post_randomize computes derived fields after success; both are virtual hooks and should chain to super in derived classes.
- Random stability is per-thread/per-object and deterministic for a fixed seed: use srandom/get_randstate/set_randstate and UVM seeding for reproducibility, run multiple seeds for coverage, avoid \\$random, and keep construction/call order stable.
- Debug failures by identifying conflicts among constraints (toggle blocks, inspect widths/ranges, use solver diagnostics); debug bias by measuring histograms/coverage and refining ranges, dist weights and solve-before ordering.

## Interview questions & answers

**Q1. What is the difference between rand and randc?** **A:** \`rand\` variables can take any value satisfying the constraints each time randomize() is called, with the solver choosing according to distributions and constraints. \`randc\` variables cycle through all values in their declared range in a random permutation, never repeating a value until every possible value has been used once (then a new permutation starts). randc is only for integral types and small ranges; it is useful for IDs or colours but unsuitable for wide values.

**Q2. Explain dist with := and :/ using an example.** **A:** For \`x dist {0 := 1, 1 := 2, [2:3] :/ 4}\`: value 0 has weight 1, value 1 has weight 2, and the range 2..3 shares total weight 4 (2 each). Total weight = 1+2+4 = 7, giving probabilities 1/7, 2/7, 2/7, 2/7. With \`:=\` on the range \`[2:3] := 4\`, each of 2 and 3 would have weight 4 (total 9, probabilities 1/9, 2/9, 4/9, 4/9). Weights are relative and apply among satisfying solutions.

**Q3. What does solve...before do and when would you use it?** **A:** It instructs the solver to solve the left-hand variables before the right-hand ones. It can improve solver performance and changes the resulting distribution of solutions: for example \`solve kind before payload\` makes each value of kind equally likely first, then payload is chosen conditioned on kind, rather than choosing uniformly among all satisfying (kind,payload) pairs which might make some kind values rare. It cannot make unsatisfiable constraints satisfiable; all constraints still must hold.

**Q4. Hard vs soft constraints: what happens when they conflict?** **A:** Hard constraints must be satisfied; a conflict among hard constraints (including inline constraints) makes randomize() return 0. A soft constraint is a preference dropped when it conflicts with a hard constraint, so solving succeeds with the hard constraint. Soft constraints are useful for default distributions that tests override via inline hard constraints; \`disable soft\` removes soft constraints affecting a variable when needed.

**Q5. How do you debug a randomize() failure?** **A:** First check that the code checks the return value and report the object/constraint context. Inspect property widths, signedness and ranges against constraints (ranges impossible for the bit width, size vs foreach mismatch, unique on too many items). Use named constraints and selectively disable them with constraint_mode(0), or remove inline constraints one at a time, to find the minimal conflicting subset. Enable simulator solver diagnostics to show failing constraints. Verify implications and conditional constraints (a -> b does not constrain b when a is false, so the occasional conflict may come from an unexpected coupling). In UVM, reproduce with a fixed seed and narrow the failing randomize call.

**Q6. What are pre_randomize and post_randomize, and when are they called?** **A:** Both are virtual functions automatically called around randomize(). pre_randomize runs before the solver attempts to solve, allowing setup of non-rand state (weights, configuration, derived inputs); changes it makes to rand variables are overwritten by the solver. post_randomize runs only after successful randomisation, allowing computation of derived non-rand fields (parity, CRC, decoded values), validation/printing or bookkeeping. On failure post_randomize is not called. Derived hooks should call super.

**Q7. How does SystemVerilog random stability work, and how do you reproduce a bug?** **A:** Random number generators are associated with processes/threads and objects, seeded deterministically from the parent and seed so a fixed seed yields the same results if code and execution order are unchanged. To reproduce a bug, run with the same seed (for example +ntb_random_seed=N), keep object creation/thread ordering identical, avoid $random and ignored failed randomize calls. For local replay, save/restore object RNG state with get_randstate/set_randstate or reseed a thread/object with srandom to isolate the random sequence.

**Q8. What does randomize() with { ... } do and what does local:: mean?** **A:** It adds inline constraints for that single randomize call, combined with all class/inherited constraints and soft constraints. Inside the with block, identifiers resolve first to the object's members; \`local::name\` refers to a variable in the enclosing procedural scope when a member with the same name exists or to avoid shadowing ambiguity. Inline constraints are hard unless declared soft.

**Q9. How do you randomize the size and elements of a dynamic array or queue, and what pitfalls exist?** **A:** Declare both the array/queue and a size variable (or constrain size()) as rand, add \`size() == N\` or size range constraints, and constrain elements with \`foreach (arr[i]) { ... }\`. Pitfalls: unconstrained size may be huge (solver performance) or zero; foreach constraints interact with size so keep ranges modest; unique on more elements than possible values is unsatisfiable; rand arrays of class handles need separate handling (handle randomisation/non-null constraints) rather than assuming deep automatic randomisation.

**Q10. Why might constrained randomisation hit corners rarely, and how do you fix it?** **A:** Unconstrained wide fields make specific values very unlikely (32-bit address zero has probability 2^-32); uniform \`inside\` ranges give every value equal likelihood, swamping corners; controlling fields may be skewed by uniform solving over combinations without solve-before. Fix by constraining fields to meaningful ranges (address regions, burst lengths, sizes), using \`dist\` to weight corners or modes, \`solve...before\` on small control fields, adding targeted directed/inline constraints for rare combinations, and measuring histogram/coverage to confirm the intended frequencies. Then add new bins/checks for corners that must occur.

**Q11. What kinds of expressions can appear in constraints, and what is forbidden?** **A:** Constraint expressions use arithmetic, bitwise, relational, logical and constraint-specific operators (inside, dist, ->, foreach, size(), unique, solve...before, soft). They must be pure (no side effects), cannot consume time or contain delays/events/synchronisation, and cannot modify rand variables through function calls with side effects; tools restrict the user functions callable from constraints. Compute complex derived values in post_randomize or pre_randomize instead.

**Q12. Why should you avoid $random and prefer $urandom or randomize()?** **A:** \\$random returns signed 32-bit values and uses legacy seeding semantics that are tied to the calling process/thread and can change across tools/orderings; mixing it with class randomize() and per-thread RNGs makes reproducibility fragile. \\$urandom and \\$urandom_range use the thread's RNG with well-defined seeding via srandom/process seeding and plusargs, while randomize() integrates with constraint solving and object RNG state. Use randomize() for transaction fields and $urandom/_range for simple testbench decisions.

## References

- IEEE 1800-2017 SystemVerilog LRM - Clause 18 (Constrained random value generation: random variables, constraints, distribution, solve...before, random stability).
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - randomisation, constraints, dist, solve-before, random stability and coverage-driven verification.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - sequences, transactions, randomisation best practices and seeding.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference* - \`uvm_object::randomize\`, \`srandom\`, \`get_randstate\`/\`set_randstate\` and random stability APIs.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['oop-concepts', 'systemverilog-basics', 'randomization-advanced'],
      outcomes: [
        'Write constraint blocks using inside, dist, implication, if/else, foreach, unique, size and solve...before correctly',
        'Apply hard/soft constraints, inline with constraints and constraint_mode/rand_mode to layer reusable stimulus behaviour',
        'Check randomize() return values, diagnose conflicts and use pre/post_randomize hooks effectively',
        'Explain and control random stability using seeding, per-thread RNG and object state save/restore',
        'Debug over-constrained and biased randomisation using histograms, constraint toggling and distribution design'
      ],
      glossary: [
        { term: 'rand variable', definition: 'A class property marked rand whose value is chosen by the constraint solver during randomize().' },
        { term: 'randc variable', definition: 'A rand integral property that cycles through all values in a random non-repeating permutation before repeating.' },
        { term: 'Constraint block', definition: 'A named or unnamed block of expressions that must hold (hard) or are preferred (soft) during randomisation.' },
        { term: 'dist', definition: 'Constraint distribution operator assigning weights to values or ranges; := sets weight per value, :/ divides weight across a range.' },
        { term: 'solve...before', definition: 'Hint telling the solver to choose left-hand variables before right-hand variables, influencing performance and solution distribution.' },
        { term: 'Soft constraint', definition: 'A constraint that is discarded if it conflicts with hard constraints, used for default distributions overridden inline.' },
        { term: 'Inline constraint', definition: 'Additional constraints supplied in randomize() with { ... } for a single call, hard by default.' },
        { term: 'Random stability', definition: 'Deterministic behavior of random number generators per thread/object for a fixed seed, enabling reproducible stimulus.' },
        { term: 'post_randomize', definition: 'Virtual hook called after successful randomisation to compute derived fields and perform bookkeeping.' }
      ],
      quiz: [
        {
          id: 'constraints-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'What is the difference between x dist {[0:3] := 1} and x dist {[0:3] :/ 1}?',
          options: [
            'They are identical',
            ':= 1 gives each value 0..3 weight 1 (total 4); :/ 1 gives the whole range total weight 1 (0.25 per value)',
            ':= 1 only allows value 1; :/ 1 allows 0..3',
            ':/ is illegal with ranges'
          ],
          answer: 1,
          explanation: 'In dist, := assigns the weight to each value in the range, while :/ divides the weight among the values in the range. So [0:3] := 1 gives four values weight 1 each; [0:3] :/ 1 distributes 1 across four values.'
        },
        {
          id: 'constraints-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A class has constraint c_soft { soft len inside {[1:8]}; }. A test calls obj.randomize() with { len == 15; }. What happens?',
          options: [
            'randomize returns 0 because the constraints conflict',
            'The inline hard constraint conflicts with the soft constraint, so the soft constraint is dropped and len becomes 15 with randomize returning 1',
            'The soft constraint overrides the inline constraint, so len stays in 1..8',
            'Compile error: inline constraints cannot conflict with class constraints'
          ],
          answer: 1,
          explanation: 'Soft constraints are discarded when they conflict with hard constraints (inline constraints are hard by default). The hard len==15 is satisfied and the soft default len 1..8 is ignored for this call.'
        },
        {
          id: 'constraints-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which statement about solve A before B is correct?',
          options: [
            'It guarantees A is chosen uniformly at random before B regardless of constraints',
            'It is a solver ordering hint for performance/distribution; all constraints remain hard and the result must satisfy them',
            'It makes B independent of A',
            'It disables constraints on A'
          ],
          answer: 1,
          explanation: 'solve...before directs the solver to solve A first, which can change distributions and speed; it never relaxes constraints. Solutions still satisfy the entire constraint set.'
        },
        {
          id: 'constraints-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'When randomize() fails because constraints are unsatisfiable, the rand properties keep their previous values.',
          answer: 'True',
          explanation: 'A failed randomize returns 0 and leaves the object fields unchanged; ignoring the return value leads to using stale values silently.'
        },
        {
          id: 'constraints-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Describe how you would debug a constraint randomisation that returns 0 and one that succeeds but never produces corner-case burst lengths.',
          answer: 'For the returning-0 failure: confirm code checks return value; inspect widths/ranges and constraint interactions (unique count, size vs foreach, implication); ensure dynamic arrays have constrained sizes; selectively disable named constraints with obj.c_name.constraint_mode(0) or strip inline constraints to find the minimal conflicting set; enable solver diagnostics that report failing constraints; check for unsupported side-effecting function calls. For the bias problem: randomize many times and print histograms; if burst_len is a wide unconstrained field or uniformly inside a wide range, corners are rare; add explicit inside/dist constraints to weight corner values (1,4,8,16) or constrain ranges to meaningful values; ensure controlling fields are solved before data with solve...before; avoid soft defaults silently dropped by conflicting hard constraints; confirm by measuring coverage bin hits before and after.',
          explanation: 'Covers conflict debugging via return value, diagnostics, constraint toggling and width/size checks, plus bias diagnosis via histograms/distributions/solve-before.'
        }
      ],
      labs: [
        {
          id: 'constraints-lab1',
          title: 'Bus transaction randomisation with alignment, dist, histograms and conflict test',
          prompt: 'Build bus_txn with rand addr[31:0], data[31:0], write, size_bytes inside {1,2,4,8}, burst_len 1..16, tag[3:0]. Constraints: address alignment per size; no 4KB page crossing for burst; write data non-zero 90% weighting or clear dist; tag distribution with small tags 0..3 weight 2 each and tags 4..15 weight 1 each (use :=/:/ consistently); burst_len dist favouring 1,4,8,16 with others lower weight. Randomize 20,000 times, check every transaction with assertions/immediate checks for alignment and page rule, print histograms and percentages for each field. Then test a failing inline constraint (for example size_bytes == 3 or tag > 15) and verify randomize returns 0 and the transaction fields are unchanged.',
          expectedOutcome: '20,000 valid transactions with zero assertion failures; histogram shows intended weighting (corners appear more often than uniform expectation); failing inline test returns 0, logs handled failure and confirms fields unchanged.',
          solutionOutline: 'Class with named constraint blocks: c_size_legal, c_burst_range, c_align (implications/if), c_page_bound, c_tag_dist, c_burst_dist. Test loop calls if(!txn.randomize()) $fatal; increments hist[field]; checks addr % size_bytes == 0 (using size_bytes) and (addr[11:0] + burst_len*size_bytes) <= 4096; at end prints histograms. Save copy of field values, call randomize with conflicting inline constraint, expect 0, compare values unchanged. Summarise marginals versus expected weights.',
          rubric: [
            { criterion: 'All constraints compile and correctly encode size set, ranges, alignment, page rule and distributions', weight: 25 },
            { criterion: '20,000 random transactions all pass alignment/page self-checks', weight: 20 },
            { criterion: 'Histograms and percentages are collected and match the intended dist weights approximately', weight: 25 },
            { criterion: 'Conflicting inline constraint correctly returns failure and leaves fields unchanged', weight: 20 },
            { criterion: 'Code clarity, named constraints and good diagnostics', weight: 10 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator'
        },
        {
          id: 'constraints-lab2',
          title: 'Soft constraints, inline overrides, constraint_mode and dynamic array randomisation',
          prompt: 'Create frame class with rand enum kind {READ, WRITE, CONFIG}, rand int len, rand bit [7:0] payload[], rand bit [3:0] id. Constraints: c_size payload.size()==len; c_len_range len inside {[1:32]}; c_payload_val foreach(payload[i]) payload[i] inside {[1:255]}; soft c_soft_kind kind inside {READ, WRITE}; soft c_soft_len len inside {[4:8]}; c_cfg_len kind==CONFIG -> len<=8; c_write_first kind==WRITE -> payload[0] != 0; solve kind before len. Run three phases of 1000 randomizations: (1) plain randomize (soft defaults), (2) inline with { kind == WRITE; }, (3) inline with { kind == CONFIG; len == 32; } expecting failure due to hard c_cfg_len; then disable c_cfg_len with constraint_mode(0) and show phase 3 succeeds; re-enable. Print histograms of kind/len per phase and check all constraints and payload sizes.',
          expectedOutcome: 'Phase 1 yields only READ/WRITE kinds with len mostly 4..8 (soft defaults); phase 2 yields all WRITE with len in 4..8 due to soft len and payload[0] != 0; phase 3 fails (randomize returns 0, no change) while c_cfg_len enabled, and succeeds after constraint_mode(0) with len=32 CONFIG. All payload sizes equal len and values in 1..255. Histograms confirm expected behaviour.',
          solutionOutline: 'Define class with named constraints and post_randomize checking derived fields (or test-level checking). Test phases loop 1000 calls each, checking return, constraints, histograms. For phase 3 call once with inline constraints, expect failure; toggle frame.c_cfg_len.constraint_mode(0), rerun loop expecting success, capture histogram; re-enable c_cfg_len. Also demonstrate constraint_mode and rand_mode queries return expected modes. Log results and verify with assertions.',
          rubric: [
            { criterion: 'Named constraints correct including soft defaults, implications and foreach payload rule', weight: 20 },
            { criterion: 'Phase 1 and phase 2 distributions/histograms match soft and inline behaviour', weight: 25 },
            { criterion: 'Phase 3 failure behaviour verified and constraint_mode(0) override demonstrated and restored', weight: 25 },
            { criterion: 'Dynamic array sizes and payload constraints checked on every transaction with zero violations', weight: 20 },
            { criterion: 'Clear reporting and explanation of soft/hard/constraint_mode semantics', weight: 10 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator'
        }
      ],
      examples: [
        {
          id: 'constraints-ex1',
          title: 'Bus transaction class with rand fields, alignment implication, dist weights, soft defaults and inline constraints',
          language: 'systemverilog',
          notes: 'Requires IEEE 1800-2017 simulator. UVM macros are optional in this snippet; the class can be used standalone or extended from uvm_sequence_item.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Randomisation succeeds and produces transactions satisfying legal sizes, alignment, page bound and weighted distributions; overridden soft constraints and failing conflict cases behave as documented in test logs.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 18 Constrained random value generation', kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'Universal Verification Methodology (UVM) 1.2 User\'s Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' }
      ],
      sources: [
        { url: 'https://ieeexplore.ieee.org/document/8299595', licence: 'IEEE 1800-2017 standard (paraphrased, cited only)', accessed: '2026-12-28', usage: 'paraphrase' },
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['constraints', 'randomization', 'rand', 'randc', 'dist', 'solve-before', 'soft-constraints', 'inline-constraints', 'random-stability']
    }
  },
];
