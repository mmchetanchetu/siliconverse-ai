import type { LearningTopic } from '../types';

export const dvRandomizationAdvancedTopics: LearningTopic[] = [
  {
    slug: 'randomization-advanced',
    name: 'Advanced Randomization',
    difficulty: 'intermediate',
    estimatedMinutes: 55,
    summary: 'Go from writing constraints that compile to writing constraints that generate the stimulus you intended: solve-before ordering, soft constraints, inline and layered constraints, constraint_mode, randc, random stability and reproducible seeding.',
    keyConcepts: [
      'rand, randc, randomize() return value, randomize(vars), rand_mode() and pre/post_randomize()',
      'Constraint blocks: inside, dist (:= vs :/), implication, if/else, foreach, unique, inheritance',
      'solve ... before: changing probabilities without changing the legal solution set',
      'soft constraints, inline randomize() with { }, disable soft and local:: references',
      'constraint_mode(0): disabling one named constraint or every constraint on an object',
      'Random stability: per-object and per-thread RNG streams, srandom(), get/set_randstate()',
      'Seeding and reproduction: +ntb_random_seed, $urandom, $urandom_range, std::randomize()',
      'Debugging randomize() returning 0 and evaluating distribution quality with histograms'
    ],
    body: `## Overview

Constrained-random verification (CRV) replaces hand-written stimulus with a constraint solver that produces legal, varied transactions from a seed. The hard part is rarely the syntax of a constraint block. The hard part is writing constraints that (a) never contradict each other, (b) produce the distribution you intended, (c) can be layered per test without editing the base class, and (d) reproduce exactly from a logged seed when a failure appears.

This lesson picks up after basic \`rand\` variables and \`randomize()\` calls are familiar. It treats constraints as a specification of the legal input space, shows how the solver turns that specification into probabilities, and explains the seeding model so failures stay reproducible.

## What you'll learn

- Distinguish \`rand\` from \`randc\`, and use \`rand_mode()\` to freeze individual fields or a whole object.
- Check the return value of \`randomize()\`, restrict it with \`randomize(vars)\`, and use \`pre_randomize()\` / \`post_randomize()\` for derived fields.
- Write constraints with \`inside\`, \`dist\`, implication, \`if/else\`, \`foreach\`, \`unique\` and array-size constraints, and explain why constraints are bidirectional.
- Compute the exact effect of \`:= \` versus \`:/ \` weights in a \`dist\` constraint.
- Predict how \`solve a before b\` changes the probability of each value without changing which solutions are legal, and explain why cyclic \`solve ... before\` is an error.
- Layer stimulus using inheritance, \`soft\` constraints, inline \`with { }\` constraints, \`disable soft\` and \`local::\`.
- Turn named constraints off with \`constraint_mode(0)\` and explain the precedence of inline, soft and hard constraints.
- Model the random-number streams of threads and objects, reseed with \`srandom()\`, save and restore state with \`get_randstate()\` / \`set_randstate()\`, and reproduce a failing run from a seed.
- Diagnose the common reasons \`randomize()\` returns 0 and verify a distribution with a histogram instead of guessing.

## Getting the most out of this lesson

Read each constraint block as two separate questions: **what assignments are legal?** and **how likely is each legal assignment?** Most constraint bugs are about the first question (contradictions, missing \`foreach\`, array sizes), while most "my random test never hits the corner case" problems are about the second (\`dist\` weights, missing \`solve ... before\`, or a constraint that silently excludes the corner). Every time you write a constraint, ask both questions.

Type the examples in a simulator. The solver is the ground truth for distribution questions: a short loop that calls \`randomize()\` 10,000 times and prints counts settles arguments about \`solve ... before\` and \`:= \` versus \`:/ \` faster than reasoning alone.

## Why constrained-random verification

A directed test checks the scenario its author already thought of. Constrained-random verification generates many legal scenarios and lets coverage show which parts of the input space have been exercised. Your job moves from writing stimulus values to writing the **rules** that describe legal stimulus.

~~~text
   your constraints + seed
              |
              v
   +---------------------+        legal transactions        +-------------------+
   |  constraint solver  |  ---------------------------->   |  driver / bus /   |
   |  (randomize calls)  |  <----------------------------   |  DUT + monitor    |
   +---------------------+        responses, coverage       +-------------------+
              ^                                                    |
              |            histogram / functional coverage         |
              +----------------------------------------------------+
~~~

The seed is the second half of the method. Any run can be replayed by feeding the same seed back to the simulator, which turns a one-in-a-million failure into a debuggable, repeatable test. A random test whose seed is not logged is not reproducible; a random test whose distribution is never measured is just unpredictable.

## Random variables: rand, randc and randomize()

A random variable is a class property declared \`rand\` or \`randc\`. Only class properties can be random; module variables are randomized with \`std::randomize()\` instead.

~~~systemverilog
class Packet;
  rand  bit [7:0] length;      // any legal value each call
  randc bit [3:0] port_id;     // cycles through all 16 values in random order
  rand  bit [31:0] addr;
  rand  bit [7:0] payload[];   // dynamic array: solver picks size and contents
  rand  bit [2:0] kind;        // enum or integral field
  bit             is_error;    // NOT random: a test-level knob

  constraint c_basic {
    length inside {[1:64]};
    addr[1:0] == 2'b00;                 // 4-byte aligned
    payload.size() == length;
    kind inside {3'd0, 3'd1, 3'd3};
  }
endclass
~~~

| Mechanism | What it does | When to use |
|---|---|---|
| \`rand\` | Solver chooses any value allowed by the constraints; the same value may repeat on consecutive calls | General stimulus fields |
| \`randc\` | Solver visits every possible value once in a random order before repeating; state is per object and per variable | Unique IDs, round-robin ports, no-repeat selection |
| \`randomize()\` | Solves all constraints and assigns all random fields; returns 1 on success, 0 on failure | Normal stimulus generation |
| \`randomize(a, b)\` | Randomizes only the listed fields; other random fields keep their current values and act as constants in constraints | Re-randomizing a payload while keeping an address fixed |
| \`obj.field.rand_mode(0)\` | Freezes one random field (it keeps its current value); \`rand_mode(1)\` re-enables it | Pin a field from a test without changing constraints |
| \`pre_randomize()\` | Method called automatically before the solver runs; can adjust knobs or modes | Deriving a mode from test state before solving |
| \`post_randomize()\` | Method called automatically after solving; computes non-random derived fields | Filling strobes, checksums, byte enables from solved fields |

### randc is cyclic only within one variable of one object

\`randc\` guarantees no repeat until every value in its range has appeared - but only for that variable in that object. Two objects with \`randc\` fields are independent, and a \`randc\` field that is frozen with \`rand_mode(0)\` does not advance. \`randc\` works on integral fields; it cannot be declared on a dynamic array, queue or class handle. If a constraint restricts a \`randc\` field to a small subset, the cycle only visits values that satisfy the constraint, and if the constraints leave fewer legal values than the cycle expects, the solver simply revisits the legal subset each pass.

~~~systemverilog
class PortPicker;
  randc bit [1:0] port;             // values 0,1,2,3 in random order, then a new order
  constraint c_legal { port != 2'b11; }

  function void print_cycle();
    repeat (12) begin
      if (!randomize()) $fatal(1, "PortPicker randomization failed");
      $write("%0d ", port);
    end
    $display("");
  endfunction
endclass
~~~

Because \`port == 3\` is excluded, the cycle runs over the three legal values \{0, 1, 2\} in a random order, repeats, and so on. \`randc\` does not skip values silently in a way that breaks legality - it only ever produces assignments the solver accepted.

> **Quick check:** A class has \`randc bit [2:0] id\` and two instances \`a\` and \`b\`. Instance \`a\` is randomized seven times. Can \`b\`'s first randomization repeat a value that \`a\` has already seen? **Answer:** Yes. \`randc\` state belongs to each variable in each object, so \`b\` has its own independent cycle.

### Always check what randomize() returns

If the constraints cannot be satisfied, \`randomize()\` returns 0 and leaves the random fields unchanged. Code that ignores the return value then drives stale data, and the failure surfaces later as a mysterious protocol error. Use an assertion, a check, or \`if\` with a fatal message:

~~~systemverilog
Packet p = new();
initial begin
  if (!p.randomize() with { length == 64; })
    $fatal(1, "constraint conflict while building a 64-byte Packet");
  $display("len=%0d addr=0x%08h", p.length, p.addr);
end
~~~

### pre_randomize() and post_randomize()

These two methods are called automatically around the solver. Use \`pre_randomize()\` to set up state that constraints depend on (for example, derive a test-mode knob from the current phase), and \`post_randomize()\` to compute fields that should follow from the random ones rather than be solved independently - strobes, parity, checksums, derived addresses. Remember that \`post_randomize()\` runs after every successful randomization, including calls that used \`randomize(field)\` or inline constraints, so it must not overwrite fields in a way that contradicts the constraints that were just solved.

## Writing constraint blocks

A constraint block is a named, class-scoped specification. All constraint blocks of the object that are enabled are ANDed together; the solver finds assignments that satisfy all of them at once. Expression syntax is SystemVerilog expression syntax, but with one important twist: **constraint expressions are equations, not procedural code**. They are solved bidirectionally. Writing \`a == b + 1;\` does not assign \`a\` from \`b\`; it restricts both to pairs where the relation holds, and the solver is free to start from either side.

~~~systemverilog
class Burst;
  rand bit [3:0]  id;
  rand bit [7:0]  len;
  rand bit [2:0]  size;
  rand bit [15:0] addr;
  rand bit [7:0]  data[];

  // bidirectional relationships
  constraint c_sizes {
    len inside {[0:15]};
    size inside {[0:2]};
    (len + 1) * (1 << size) <= 64;
    data.size() == (len + 1) * (1 << size);
  }

  constraint c_addr {
    addr[1:0] == 2'b00;
  }

  constraint c_data {
    foreach (data[i]) data[i] inside {[8'h01:8'hFE]};
  }
endclass
~~~

### Constraint forms at a glance

| Form | Example | Notes |
|---|---|---|
| Set membership | \`len inside \{1, 2, [4:8]\};\` | Ranges can depend on other random variables or parameters |
| Negated membership | \`!(state inside \{[ONLY:1]\})\` with concrete values, e.g. \`!(mode inside \{2'b11\});\` | Order is a relation, not a set restriction |
| Implication | \`is_write -> len != 0;\` | Equivalent to \`!is_write || len != 0\`; prefer \`if/else\` when both branches matter |
| Conditional | \`if (kind == READ) len == 4; else len inside \{[1:8]\};\` | Both branches act as constraints together |
| Distribution | \`len dist \{0 := 5, [1:3] :/ 3\};\` | Controls probability, never legality |
| Iteration | \`foreach (data[i]) data[i] != 0;\` | Applies per element; array size must be constrained too |
| Uniqueness | \`unique \{a, b, c\};\` | All expressions in the list must evaluate to distinct values |
| solve before | \`solve size before len;\` | Controls solving order and probability; never removes a legal solution |
| Disable soft | \`disable soft addr;\` | Inside inline \`with { }\` only; discards soft constraints on that variable |
| Array methods | \`data.sum() with (int'(item)) < 1000;\` | Many array reduction methods are allowed in constraints; keep them simple for solver speed |
| Distribution skip | \`len dist \{0 := 1, [1:63] :/ 0\};\` | A weight of 0 removes those values from consideration (prefer \`inside\` for clarity) |

### dist: := versus :/

The \`dist\` operator assigns weights to values or ranges. The two operators look similar and behave very differently:

- \`v := w\` gives weight \`w\` to \`v\`. For a single value, that value's weight is \`w\`. For a range \`[lo:hi] := w\`, **each** value in the range gets weight \`w\` (so the range's total weight is \`w\` times the number of values).
- \`[lo:hi] :/ w\` splits weight \`w\` **across** the range, so each value receives \`w / (hi - lo + 1)\`.

~~~systemverilog
constraint c_len_dist {
  len dist { 0 := 5, 1 := 5, [2:3] :/ 10, [4:7] := 2 };
}
~~~

| Value | Source | Weight | Probability |
|---|---|---|---|
| 0 | \`0 := 5\` | 5 | 5/38 |
| 1 | \`1 := 5\` | 5 | 5/38 |
| 2 | \`[2:3] :/ 10\` | 10 / 2 = 5 | 5/38 |
| 3 | \`[2:3] :/ 10\` | 10 / 2 = 5 | 5/38 |
| 4 | \`[4:7] := 2\` | 2 | 2/38 |
| 5 | \`[4:7] := 2\` | 2 | 2/38 |
| 6 | \`[4:7] := 2\` | 2 | 2/38 |
| 7 | \`[4:7] := 2\` | 2 | 2/38 |

Total weight is 38. Notice that the range \`[4:7] := 2\` contributes 8 to the total, not 2: every value in it gets weight 2. The earlier mistake to avoid is writing \`[4:8] :/ 30\` and believing each value has weight 30; each value has weight 6, and the whole range contributes 30.

Weights are relative, not percentages, and they do **not** have to sum to 100. They interact with other constraints: a \`dist\` weight only applies among the values that survive all the other constraints. If a later constraint removes some values in a weighted range, the remaining values keep their individual weights and the solver renormalizes.

> **Quick check:** In the table above, what is the probability of \`len\` being in \`[4:7]\`? **Answer:** The four values each have weight 2, so the range carries 8 of the 38 total weight: 8/38, not 2/38.

### Bidirectional solving and per-field constraints

Because constraints are not procedural, you cannot assume evaluation order. In \`a == b + 1\`, the solver may choose \`b\` first or \`a\` first. This becomes important when one variable has an unbounded range and another is restricted: a naive \`b == a * 1000\` can create a huge search space. Constrain the small domain first and use \`solve ... before\` when you need a particular sampling order.

Array constraints need two parts: a size constraint and a \`foreach\` (or reduction) over the elements. Forgetting the size leaves the solver free to choose any legal size, which is usually 0 or huge; forgetting the \`foreach\` leaves elements unconstrained.

~~~systemverilog
class Frame;
  rand bit [7:0]  payload[];
  rand bit [15:0] crc;

  constraint c_frame {
    payload.size() inside {[4:32]};
    foreach (payload[i]) payload[i] != 8'hFF;
    payload.sum() with (int'(item)) < 2048;
  }
endclass
~~~

### unique and its failure mode

\`unique \{a, b, c\};\` requires all listed expressions to take distinct values. If the domains are too small for the number of distinct expressions, the constraint has no solution and \`randomize()\` returns 0. \`unique\` is a strong, easy-to-read way to say "no duplicates", but it is not the same as \`randc\`: \`unique\` applies to one solved assignment of the listed fields; \`randc\` enforces no-repeat across consecutive calls of one variable.

~~~systemverilog
class TxnBatch;
  rand bit [3:0] ids[4];
  constraint c_unique { unique { ids }; }   // 4 distinct values out of 16
endclass
~~~

> **Quick check:** Is \`unique \{ a, b \}\` with \`rand bit [1:0] a, b\` always solvable? **Answer:** Yes - each has 4 values, so distinct pairs exist. If the class also had \`constraint c_pin \{ a == 2; b inside \{2, 3\}; \}\`, the pair would still be solvable as (2, 3), but \`b inside \{2\}\` would make it unsatisfiable and \`randomize()\` would return 0.

## Controlling distributions with solve ... before

Without ordering, the solver treats the constraint set as a whole and, broadly speaking, samples uniformly across legal solutions. That is often not the distribution a verification engineer intends, because constraints make some variables dependent on others and the number of completions differs per value.

Consider the classic example:

~~~systemverilog
class ABSolve;
  rand bit       a;
  rand bit [1:0] b;
  constraint c_ab { (a == 0) -> (b == 0); }
endclass
~~~

The legal assignments of \`(a, b)\` are \`(0,0)\`, \`(1,0)\`, \`(1,1)\`, \`(1,2)\`, \`(1,3)\` - five solutions. If each solution is equally likely, \`a\` is 0 with probability 1/5 and 1 with probability 4/5. But the test author probably wrote the constraint intending "when \`a\` is 0, \`b\` is forced to 0; when \`a\` is 1, \`b\` is free" - meaning \`a\` should be 0 half the time.

\`solve a before b;\` orders the solving: choose \`a\` first from its domain (uniformly, 50/50 for a 1-bit variable), then solve \`b\` given the chosen \`a\`. The result:

| Ordering | P(a = 0) | P(a = 1) | P(b = 0) | P(b = 1) | P(b = 2) | P(b = 3) |
|---|---|---|---|---|---|---|
| No solve-before (uniform over 5 solutions) | 1/5 | 4/5 | 2/5 | 1/5 | 1/5 | 1/5 |
| \`solve a before b\` | 1/2 | 1/2 | 1/2 | 1/6 | 1/6 | 1/6 |
| \`solve b before a\` | 1/8 | 7/8 | 1/4 | 1/4 | 1/4 | 1/4 |

With \`solve a before b\`: \`a = 0\` half the time and then \`b = 0\`; \`a = 1\` half the time and then \`b\` is uniform over four values. With \`solve b before a\`: \`b\` is uniform over four values; if \`b = 0\`, \`a\` may be 0 or 1 (each 1/2), otherwise \`a\` must be 1, giving P(a = 0) = 1/4 × 1/2 = 1/8. The **legal solutions are identical in all three rows**; only their weights change.

That is the rule to remember: \`solve x before y\` changes probabilities, never the solution set. It is a hint about how to sample, and it must be consistent with the constraints.

### Rules and limits

- \`solve a before b\` is declared inside a constraint block and can list several variables on either side (\`solve a, b before c, d;\`).
- Cyclic ordering is illegal. \`solve a before b; solve b before a;\` is an error; the solver cannot honor both.
- Ordering must not contradict the constraints. Ordering \`c\` before \`a\` in a chain that forces \`c == a + 1\` is legal but can reduce the solver's freedom and slow it down.
- Use it only where distributions matter. Every \`solve ... before\` adds solver work; do not sprinkle it on every pair "just in case".
- Variables not named in any \`solve ... before\` are solved together in the general constraint network.

> **Quick check:** A test author adds \`solve kind before len;\` and asks whether it could make the test miss a legal transaction. **Answer:** No. Ordering affects probability, not legality; every legal solution is still reachable in principle. It can make some solutions extremely rare, which is why coverage and histograms matter.

## Layering stimulus without editing the class

A reusable transaction class should carry the always-true protocol constraints. Test-specific restrictions belong in derived classes or in the test itself. SystemVerilog gives several tools for this, with a clear precedence order.

### Inline constraints with randomize() with { }

An inline constraint is added to the object's constraints for that one call:

~~~systemverilog
Packet p = new();
initial begin
  if (!p.randomize() with {
        is_write == 1;
        addr inside {[32'h4000_0000 : 32'h4000_0FFF]};
      })
    $fatal(1, "inline constraints conflicted with Packet rules");
end
~~~

Inline constraints are ANDed with the enabled constraints of the object. If they conflict with a hard constraint, \`randomize()\` returns 0 - they do not override hard constraints. To make a default overridable, declare it \`soft\` in the class. Inline expressions may refer to variables in the calling scope; if a name exists both in the object and in the calling scope, prefix the local one with \`local::\`:

~~~systemverilog
task send_frames(int n, bit [31:0] min_addr);
  repeat (n) begin
    Packet p = new();
    if (!p.randomize() with {
          length inside {[1:16]};
          addr >= local::min_addr;     // min_addr is the task argument, not a Packet field
        })
      $fatal(1, "frame constraints failed");
    // drive p ...
  end
endtask
~~~

### soft constraints

A \`soft\` constraint is a preference: it applies only if no hard constraint (in the class or inline) contradicts it. When a hard or inline constraint does contradict it, the soft constraint is dropped for that call without failing randomization.

~~~systemverilog
class ReadTxn;
  rand bit [31:0] addr;
  rand bit [7:0]  len;

  constraint c_defaults {
    soft len == 1;
    soft addr[1:0] == 2'b00;
  }
  constraint c_legal {
    len inside {[1:16]};
  }
endclass

ReadTxn t = new();
initial begin
  void'(t.randomize());                              // soft len == 1 is honored
  void'(t.randomize() with { len == 8; });           // soft len == 1 yields to inline len == 8
  void'(t.randomize() with { addr[1:0] == 2'b01; }); // addr is unaligned; soft alignment yields
end
~~~

If two soft constraints conflict with each other, the solver may fail or discard both depending on the simulator's handling; avoid contradictory defaults. To deliberately discard soft constraints on a variable before imposing a new range, use \`disable soft\`:

~~~systemverilog
void'(t.randomize() with {
  disable soft addr;          // drop soft constraints on addr for this call
  addr inside {[32'hFFFF_FFF0 : 32'hFFFF_FFFF]};
});
~~~

\`disable soft var;\` only affects variables; it is used inside an inline constraint (or inside a constraint) to say "do not apply any soft constraints to this variable". It is the clean way to model "the test is now deliberately driving near the top of the address map".

### constraint_mode(): turn constraints on and off

\`constraint_mode()\` toggles an entire constraint block or every constraint on an object:

~~~systemverilog
Packet p = new();
initial begin
  p.c_basic.constraint_mode(0);     // disable only the c_basic constraint
  if (!p.randomize() with { length == 200; })
    $fatal(1, "still constrained?"); // c_basic is off; length is no longer limited to 64
  p.c_basic.constraint_mode(1);     // restore the default rules
end
~~~

| Call | Effect |
|---|---|
| \`obj.c_name.constraint_mode(0)\` | Disable one named constraint on one object |
| \`obj.c_name.constraint_mode(1)\` | Re-enable that constraint |
| \`obj.constraint_mode(0)\` | Disable every constraint directly on the object (equivalently, disable all named blocks) |
| \`obj.constraint_mode()\` / \`obj.c_name.constraint_mode()\` | Read the current mode without changing it |
| \`obj.field.rand_mode(0)\` | Freeze one random field at its current value |
| \`obj.rand_mode(0)\` | Freeze all random fields of the object |
| \`$constraint_mode\`? | Not an API - modes are methods on objects/constraint blocks |

Disabling a constraint is a powerful escape hatch for error injection and corner-case tests, but it is also easy to leave disabled. Restore modes in a paired way (for example inside the same task or via \`post_randomize\`), and prefer \`soft\` constraints or derived classes when the override is a normal variation rather than a debug hack.

### Inheritance: adding constraints in a derived class

Derived classes inherit every constraint block of the base class and can add their own blocks. The object's constraint set is always the union of enabled blocks across the inheritance chain.

~~~systemverilog
class ErrorPacket extends Packet;
  constraint c_inject {
    is_error dist { 1 := 1, 0 := 9 };
    is_error == 0 -> length inside {[1:64]};
    is_error == 1 -> length inside {[256:264]};   // would conflict with c_basic if both were enforced
  }
endclass
~~~

The comment highlights a trap: \`Packet::c_basic\` already requires \`length inside \{[1:64]\}\`, so the \`is_error == 1\` branch of \`ErrorPacket::c_inject\` can never be satisfied. The solver returns 0 every time \`is_error\` takes the value 1. The fix is to make the base constraint soft (\`soft length inside \{[1:64]\}\`), or to gate the base constraint on \`is_error == 0\`, or to disable \`c_basic\` for error objects explicitly. Design classes so variation points are \`soft\` from the start.

### Choosing the right layering tool

| Need | Tool | Precedence / behaviour |
|---|---|---|
| One-call restriction, consistent with base rules | \`randomize() with { ... }\` | ANDed with enabled constraints; conflict fails |
| Overridable default in the class | \`soft\` constraint | Dropped when a hard or inline constraint contradicts it |
| Deliberately ignore a soft default | \`disable soft var;\` inside inline \`with\` | Removes soft constraints on that variable for the call |
| Permanent alternative rules | Derived class adding constraints | Union of base and derived blocks |
| Temporarily bypass a named rule | \`obj.c_name.constraint_mode(0)\` | Removes that block from the solve; remember to re-enable |
| Keep a field fixed while others re-randomize | \`randomize(field)\` or \`field.rand_mode(0)\` | Non-listed fields act as constants during the solve |

> **Quick check:** A base class has \`constraint c_a \{ addr < 32'h1000; \}\`. A test calls \`obj.randomize() with \{ addr == 32'h2000; \}\`. Does the inline constraint win? **Answer:** No. Both are hard constraints, they contradict, and \`randomize()\` returns 0. Make the base constraint \`soft\` or disable it with \`obj.c_a.constraint_mode(0)\` first.

## Random stability and seeding

Constrained-random failures are only useful if they can be reproduced. SystemVerilog defines a hierarchical random-number generator model:

- Every **thread** (initial or always block, fork process, etc.) has its own RNG state. A child thread's RNG is seeded from the parent's RNG when the child is created, so the child's later draws do not disturb the parent and vice versa.
- Every **class object** gets its own RNG state, seeded from the RNG of the thread that constructs it. \`obj.randomize()\` uses the object's RNG, not the calling thread's RNG.
- Because seeding is hierarchical, adding a completely new, independent thread does not change the values generated by existing threads. But changing the order of object creation **within a thread** changes the seeds of objects created later in that thread.
- The simulator starts from a seed chosen at elaboration/run time, either a default, a user-supplied value, or a generated value.

This model is why UVM environments prefer per-object randomization through sequences and sequencers: it keeps every sequence item's random stream independent from unrelated testbench activity.

### Controlling seeds and state

| API / option | Applies to | Purpose |
|---|---|---|
| \`+ntb_random_seed=<n>\` (VCS; \`-svseed <n>\` on other simulators) | Whole simulation | Reproduce a run from a known seed |
| \`+ntb_random_seed_automatic\` (VCS) | Whole simulation | Seed from the current time and print the seed for replay |
| \`obj.srandom(seed)\` | One object | Reseed the object's RNG for repeatable local behaviour |
| \`process::self().srandom(seed)\` | One thread | Reseed the thread's RNG |
| \`obj.get_randstate()\` / \`obj.set_randstate(state)\` | One object | Save and restore the object's RNG state as a string |
| \`process::self().get_randstate()\` / \`set_randstate(state)\` | One thread | Snapshot and restore a thread's RNG state |
| \`$urandom()\` / \`$urandom_range(max, min = 0)\` | Current thread | Draw a 32-bit value or a value in a range from the thread RNG |
| \`$urandom(seed)\` | Current thread | Reseed the thread's RNG and return the first value |
| \`std::randomize(v1, v2, ...) with { ... }\` | Local variables in scope | Randomize non-class variables; its seed comes from the calling thread |
| \`$random(seed)\` | Global legacy RNG | Old Verilog function; the explicit seed variable makes it order-dependent - avoid in new code |

A typical reproducible object setup seeds objects from the test's own seed hierarchy rather than from a constant:

~~~systemverilog
class env_test extends uvm_test;
  \`uvm_component_utils(env_test)

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    // Each agent gets an independent, reproducible stream: agent i is seeded with a derived value.
    for (int i = 0; i < 4; i++) begin
      agt[i] = my_agent::type_id::create($sformatf("agt_%0d", i), this);
      agt[i].srandom(seed_base + i * 1009);
    end
  endfunction
endclass
~~~

The exact derivation is up to your environment; what matters is that reseeding one agent never changes the transactions of another and that the test's own seed is logged. Avoid reseeding objects with a constant inside a loop over instances - identical seeds produce identical streams, which can hide bugs that only appear when instances behave differently.

### Reproducing and debugging a failure

1. **Find the seed.** The regression script should log the seed used for every run (either via the simulator's seed option or an explicit \`$display\`). Many simulators print the seed automatically under the automatic-seed plusarg.
2. **Rerun with the same seed.** With the same simulator, same executable, and same seed, the same thread and object creation order reproduces the same stimulus. Recompiling or changing the testbench can change elaboration order enough to shift seeds; if the failure disappears after a rebuild, keep the failing snapshot and seed together.
3. **Narrow to one object.** Once the failing transaction is identified, call \`obj.srandom(known_seed)\` before its \`randomize()\` to isolate just that item's stream.
4. **Save and restore mid-stream state.** To skip a long prelude and jump straight to the failing point, snapshot \`get_randstate()\` at a known point and restore it with \`set_randstate()\` in a focused debug test. The state is a string whose format is simulator-defined; treat it as opaque.

~~~systemverilog
initial begin
  Packet p = new();
  string snap;

  p.srandom(32'hC0FFEE01);
  repeat (50) void'(p.randomize());
  snap = p.get_randstate();          // checkpoint after 50 transactions

  repeat (50) void'(p.randomize());  // transactions 51..100
  $display("txn 100: len=%0d addr=0x%08h", p.length, p.addr);

  p.set_randstate(snap);             // rewind to just after transaction 50
  repeat (50) void'(p.randomize());  // regenerates transactions 51..100 identically
end
~~~

> **Quick check:** A test adds a brand-new \`initial\` block that calls \`$urandom()\` for a timeout, and existing objects' random sequences change. Is that expected under random stability? **Answer:** No - a new independent thread should not disturb existing threads or objects, provided it does not change creation order in the threads that create those objects. If the objects' values changed, look for \`$urandom\` calls added inside the creating thread or for object creation order changes.

### Distribution quality: measure it

Randomization is a statistical process; a single run can look suspiciously "unrandy". Before concluding that the solver is biased, collect a histogram over many calls:

~~~systemverilog
initial begin
  Packet p = new();
  int unsigned hist[256];
  int total = 50000;

  p.srandom(32'h1234_5678);
  repeat (total) begin
    if (!p.randomize()) $fatal(1, "randomization failed");
    hist[p.length]++;
  end

  foreach (hist[i])
    if (hist[i] != 0)
      $display("length %0d: %0d hits (%.2f%%)", i, hist[i], 100.0 * hist[i] / total);
end
~~~

Compare the measured percentages with the weights you intended, and remember that constraints on other variables can filter the distribution. If a corner value never appears, check whether an \`inside\`, implication or \`solve ... before\` silently makes it rare or unreachable.

## Worked example: a constrained AXI4 write burst

This example combines the ideas above into a transaction class for a 32-bit AXI4 write channel. The protocol facts used here come from the AMBA AXI4 specification: a burst is \`AxLEN + 1\` beats; AXI4 allows 1-256 beats for INCR bursts and at most 16 beats for other burst types; WRAP bursts must have 2, 4, 8 or 16 beats; and no burst may cross a 4KB address boundary.

~~~systemverilog
class Axi4WriteBurst;
  rand bit [31:0] addr;
  rand bit [7:0]  len;       // AXI4 AxLEN: bursts have len + 1 beats
  rand bit [2:0]  size;      // AxSIZE: bytes per beat = 2**size
  rand bit [3:0]  id;        // AxID
  rand bit [3:0]  strb[];    // write strobes, one per beat (32-bit data bus)
  rand bit [7:0]  data[];    // data bytes, 2**size per beat

  // Always-true protocol rules; soft defaults are placed below so tests can override them.
  constraint c_axi_legal {
    size inside {[0:2]};                         // 1, 2 or 4 bytes per beat
    len + 1 <= 16;                               // keep bursts <= 16 beats (AXI4 allows 256 for INCR)
    addr % (1 << size) == 0;                     // aligned start address for this simple model
    (int'(addr[11:0]) + (len + 1) * (1 << size)) <= 4096;  // never cross a 4KB boundary
    strb.size() == len + 1;
    data.size() == (len + 1) * (1 << size);
  }

  // Probability shaping: short bursts common, long bursts rarer; IDs soft so inline can override.
  constraint c_axi_dist {
    len dist { 0 := 5, [1:3] :/ 3, [4:7] :/ 2, [8:15] :/ 1 };
    soft id inside {[0:3]};
  }

  function void post_randomize();
    bit [3:0] mask;
    case (size)
      0: mask = 4'b0001;
      1: mask = 4'b0011;
      default: mask = 4'b1111;
    endcase
    foreach (strb[i]) strb[i] = mask;
  endfunction
endclass
~~~

Points to notice:

- \`addr % (1 << size) == 0\` is a bidirectional relation between \`addr\` and \`size\`: the solver picks a size and an address that agree. Real AXI permits unaligned start addresses for the first beat with appropriate byte strobes; this class intentionally simplifies to aligned transfers so the strobe mask is uniform across the burst.
- The 4KB rule is written with an explicit width cast on \`addr[11:0]\`. Without it, the 12-bit addition could wrap and pass for a burst that actually crosses the boundary. This is a classic bit-width bug in constraints.
- \`len\` has weight distributed across ranges; the solver still only picks \`len\` values from 0 to 15 because \`c_axi_legal\` caps \`len + 1 <= 16\`.
- \`post_randomize()\` derives \`strb\` masks instead of randomizing them; the solver already fixed \`size\`, so the strobes are not independent choices.

Now use the class in a test that generates different traffic profiles without editing it:

~~~systemverilog
initial begin
  Axi4WriteBurst b = new();
  int i;

  // Profile 1: default distribution
  repeat (100) begin
    if (!b.randomize()) $fatal(1, "default burst failed");
    // drive b ...
  end

  // Profile 2: long bursts at a specific ID, overriding the soft id constraint
  repeat (20) begin
    if (!b.randomize() with { len inside {[8:15]}; id == 4'hA; })
      $fatal(1, "long-burst profile failed");
    // drive b ...
  end

  // Profile 3: force a 4KB boundary test near the end of a page; the 4KB rule now shrinks len
  repeat (10) begin
    if (!b.randomize() with { addr[11:0] == 12'hFF0; size == 2; })
      $fatal(1, "boundary profile failed");
    // With addr[11:0] = 0xFF0 and size 2, the most that fits is 4 beats (len == 3).
    $display("boundary burst len=%0d bytes=%0d", b.len, (b.len + 1) * (1 << b.size));
  end
end
~~~

In Profile 3 the inline constraints do not contradict the protocol rules; they combine with them so that the solver derives \`len == 3\` automatically. That is the payoff of writing constraints as relations rather than as procedural assignments. If you had written the length cap as a procedural \`if\` inside a loop, the solver could never have derived the boundary condition for you.

## Debugging randomization failures

When \`randomize()\` returns 0, the object is left unchanged and you need to find which constraints conflict. Work from the outside in:

| Symptom | Likely cause | Fix |
|---|---|---|
| Fails only with an inline \`with { }\` | Inline constraint contradicts a hard class constraint | Make the class default \`soft\`, gate it on a mode field, or disable the named constraint with \`constraint_mode(0)\` |
| Fails always with a derived class | Base and derived constraints overlap on the same field | Refactor base rules as \`soft\` or mode-gated |
| Fails intermittently | Arithmetic overflow/width truncation, or an implication branch that leaves no legal value | Add width casts, check both branches of every \`if/else\`, inspect edge values |
| Fails with \`unique\` | Not enough distinct values remain after other constraints | Widen domains, reduce list length, or constrain with a loop that guarantees distinctness |
| Fails with dynamic arrays | Size constraint contradicts a \`foreach\` or reduction | Print bounds and test the size/loops independently |
| Compile error mentioning \`solve\` | Cyclic \`solve a before b\` / \`solve b before a\` | Remove one direction; ordering is a DAG |
| Distribution ignores \`dist\` | Another constraint restricts the field, or the range entries are misunderstood (\`:=\` vs \`:/\`) | Remove filters temporarily and plot a histogram |
| Solver very slow | Huge search space, expensive array reductions, unnecessary \`solve ... before\` | Solve small-domain fields first, simplify reductions, reduce constraints |

Simulators offer solver-debug options that explain unsatisfiable constraint sets (names vary by vendor; for example, VCS uses \`+ntb_solver_debug=extended\` and Questa has a constraint solver failure debug switch - check the manual for your version). If no debug switch is available, bisect manually: disable named constraint blocks one at a time with \`constraint_mode(0)\`, or comment out inline constraints, until the failing constraint is isolated. Also verify that the object was constructed with \`new()\` before \`randomize()\` is called; calling \`randomize()\` on a \`null\` handle is a runtime error, not a solver failure.

A subtle one: a constraint that calls a function reading non-random state (or a \`post_randomize\`-like helper) can make the solver see inconsistent values during search. Constraints should depend only on random variables, parameters and variables that stay constant during the solve; compute derived values in \`post_randomize()\`.

## Common beginner mistakes

1. **Ignoring the return value of \`randomize()\`.** A failed solve leaves stale fields and you drive duplicate or illegal data. Fix: always check, for example \`if (!p.randomize()) $fatal(1, "reason")\` or wrap it in a helper that asserts success.
2. **Believing inline constraints override hard constraints.** They are ANDed. If the class says \`length <= 64\` hard, \`with \{ length == 200; \}\` simply fails. Fix: declare the class default \`soft\`, or disable the named constraint first.
3. **Confusing \`:=\` and \`:/\` in \`dist\`.** \`[0:15] := 1\` gives each of 16 values weight 1 (total 16), while \`[0:15] :/ 1\` gives each value weight 1/16 (total 1). Mixing them up changes the distribution by a factor of the range size. Fix: write the weights out in a table or histogram and verify by simulation.
4. **Forgetting \`solve ... before\` when constraints make one variable range depend on another.** The legal set is right but the probabilities are skewed (for example \`a\` is 0 only 1/5 of the time instead of 1/2). Fix: add \`solve a before b;\` and confirm with a histogram.
5. **Writing constraints as procedural code.** Assignments inside constraint blocks are illegal or misunderstood; constraints are relations. \`if\` in a constraint is a conditional constraint, not a runtime branch, and the solver must satisfy the active branches simultaneously. Fix: think "what relation must hold", not "what statement executes first".
6. **Forgetting \`foreach\` or the array-size constraint.** Constraining only \`data.size() == 8\` leaves the elements fully random; constraining only \`foreach (data[i]) data[i] != 0\` leaves the size unconstrained. Fix: always pair a size constraint with element constraints.
7. **Using \`randc\` for uniqueness across objects or across calls of different fields.** \`randc\` cycles only one variable in one object; for a set of fields in one solve use \`unique\`; for a stream-wide unique ID use a shared generator or sequence-controlled allocation. Fix: match the tool to the scope of the uniqueness requirement.
8. **Expecting a new thread or object not to shift existing random streams.** Threads and object creation consume seed state from the parent RNG. Fix: keep creation order stable, reseed via \`srandom()\` for strict isolation, and log the seed so you can replay.
9. **Reseeding every object with the same constant.** All instances then produce identical streams, hiding instance-dependent bugs. Fix: derive per-instance seeds or let the hierarchical RNG seed each object once from a reproducible parent.
10. **Treating a single run as evidence of distribution.** Twenty samples cannot show whether a weight is 5% or 10%. Fix: run tens of thousands of iterations with a fixed seed and print a histogram.

## Practice exercises

### Exercise 1 - Legal Ethernet-style frame constraints

Write a \`EthFrame\` class with \`rand bit [47:0] dst, src;\`, \`rand bit [15:0] ethertype;\`, and \`rand byte payload[];\`. Constraints: \`dst\` and \`src\` must be non-zero and not equal to each other; \`ethertype\` is either \`16'h0800\` (IPv4 payload 46-1500 bytes) or \`16'h86DD\` (IPv6 payload 46-1500 bytes), while any other ethertype carries 0-1500 bytes; payload length must be constrained with \`foreach\` so no byte equals \`8'hFF\`? (Only the length rule is required; the \`foreach\` is optional practice.) Write a loop that randomizes 1,000 frames and prints the ethertype histogram.

**Hint:** Use \`if/else\` on \`ethertype\`, \`payload.size() inside\`, and remember that \`dst != src\` over 48-bit values is trivially satisfiable.

**Solution:**

~~~systemverilog
class EthFrame;
  rand bit [47:0] dst, src;
  rand bit [15:0] ethertype;
  rand byte       payload[];

  constraint c_addrs {
    dst != 48'h0;
    src != 48'h0;
    dst != src;
  }
  constraint c_type { ethertype inside {16'h0800, 16'h86DD}; }
  constraint c_len {
    if (ethertype inside {16'h0800, 16'h86DD})
      payload.size() inside {[46:1500]};
    else
      payload.size() inside {[0:1500]};
  }
endclass

initial begin
  EthFrame f = new();
  int n4 = 0, n6 = 0;
  repeat (1000) begin
    if (!f.randomize()) $fatal(1, "EthFrame failed");
    if (f.ethertype == 16'h0800) n4++;
    else if (f.ethertype == 16'h86DD) n6++;
  end
  $display("IPv4=%0d IPv6=%0d", n4, n6);
end
~~~

Because the \`else\` branch is unreachable once \`c_type\` restricts \`ethertype\` to the two values, both types always take the 46-1500 branch; the \`else\` documents intent for a future where more ethertypes are allowed. Do not let an unreachable branch fool you into thinking you tested it.

### Exercise 2 - soft default port and an ephemeral-port override

A \`TcpFlow\` class has \`rand bit [15:0] sport, dport;\` and \`soft\` defaults of \`dport inside \{80, 443\}\` and \`sport inside \{[1024:65535]\}\`. In a test, override the destination port to an ephemeral value in \`[49152:65535]\` without editing the class or disabling the whole constraint block. Verify both the default run and the override produce valid ports over 500 randomizations.

**Hint:** Inline constraints override soft constraints automatically when they conflict; if you want to remove all soft constraints on \`sport\` or \`dport\` before applying a range, use \`disable soft\`.

**Solution:**

~~~systemverilog
class TcpFlow;
  rand bit [15:0] sport, dport;
  constraint c_soft_ports {
    soft dport inside {80, 443};
    soft sport inside {[1024:65535]};
  }
endclass

initial begin
  TcpFlow f = new();
  repeat (500) begin
    if (!f.randomize()) $fatal(1, "default ports failed");
    assert (f.dport inside {80, 443});
    assert (f.sport inside {[1024:65535]});
  end
  repeat (500) begin
    if (!f.randomize() with {
          disable soft dport;
          dport inside {[49152:65535]};
        })
      $fatal(1, "ephemeral port failed");
    assert (f.dport inside {[49152:65535]});
    assert (f.sport inside {[1024:65535]});   // soft sport default still applies
  end
  $display("both profiles passed");
end
~~~

The \`disable soft dport\` line is defensive: the inline range already conflicts with the soft \`dport inside \{80, 443\}\`, so the soft constraint would be dropped anyway. Making it explicit documents that the override intends to replace the soft rule completely.

### Exercise 3 - solve ... before and a measured histogram

Create a class with \`rand bit a; rand bit [2:0] b; constraint c \{ a == 0 -> b inside \{[0:3]\}; \}\` (note that the constraint permits \`b\` in \`[4:7]\` when \`a == 1\`, and only \`[0:3]\` when \`a == 0\`). Compare the observed probability of \`a == 0\` with no \`solve ... before\`, with \`solve a before b\`, and with \`solve b before a\`. Measure over 100,000 calls using a fixed seed and explain what you see.

**Hint:** The probabilities depend on how many completions each value has. With no ordering, count legal \`(a, b)\` pairs; with ordering, count the first variable's distribution and then the second's.

**Solution outline:** Legal pairs: for \`a = 0\`, \`b\` in 0..3 (4 pairs); for \`a = 1\`, \`b\` in 0..7 (8 pairs); total 12 pairs, so without ordering P(a = 0) = 4/12 = 1/3. With \`solve a before b\`, \`a\` is 0 or 1 with probability 1/2 each. With \`solve b before a\`, \`b\` is uniform over 0..7; if \`b\` is in 0..3 then both \`a\` values are legal, otherwise \`a\` must be 1; P(a = 0) = (4/8) × (1/2) = 1/4. A histogram over 100,000 calls should land near 33%, 50% and 25% respectively, with small sampling noise.

~~~systemverilog
class OrderDemo;
  rand bit       a;
  rand bit [2:0] b;
  constraint c { a == 0 -> b inside {[0:3]}; }
endclass
~~~

Run three copies of the class (or toggling one constraint block on/off) because solve-before is declared inside the class; each copy adds either nothing, \`solve a before b;\`, or \`solve b before a;\` to its constraint block.

### Exercise 4 - reproducible failure using srandom and get_randstate

A regression fails on transaction 251 of a simple \`rand bit [7:0] addr; constraint c \{ addr inside \{[0:200]\}; \}\` class. Write a short test that seeds the object with \`32'hDEAD_BEEF\`, records the first 50 addresses, then reseeds with \`32'h1234\` and generates 300 addresses looking for a value above 190. When it finds one, it prints the address and the index, restores the saved state and regenerates the same value. Explain which calls guarantee reproducibility.

**Hint:** Use \`get_randstate()\` before the second run, \`post_randomize\`-free class, and compare stored addresses with a second pass after \`set_randstate()\`.

**Solution outline:**

~~~systemverilog
class AddrTxn;
  rand bit [7:0] addr;
  constraint c { addr inside {[0:200]}; }
endclass

initial begin
  AddrTxn t = new();
  bit [7:0] first50[50];
  string checkpoint;
  bit [7:0] hit;
  int hit_idx = -1;

  t.srandom(32'hDEAD_BEEF);
  foreach (first50[i]) begin
    void'(t.randomize());
    first50[i] = t.addr;
  end

  checkpoint = t.get_randstate();
  t.srandom(32'h1234);
  for (int i = 0; i < 300; i++) begin
    void'(t.randomize());
    if (t.addr > 190) begin
      hit = t.addr;
      hit_idx = i;
      break;
    end
  end

  if (hit_idx >= 0) begin
    $display("hit addr=%0d at index %0d", hit, hit_idx);
    t.set_randstate(checkpoint);
    for (int i = 0; i <= hit_idx; i++) void'(t.randomize());
    if (t.addr != hit) $fatal(1, "replay mismatch");
    $display("replay matched addr=%0d", t.addr);
  end else begin
    $display("no hit in 300 draws - rerun with a different seed");
  end
end
~~~

Reproducibility here rests on: the fixed \`srandom(32'h1234)\` seed before the loop, no other random calls in the same object or scope of the loop that would consume its RNG, the saved \`get_randstate()\` taken immediately before seeding, and restoring that snapshot with \`set_randstate()\` before replaying the same number of iterations. If the loop body or the class constraints change, the replay is no longer valid even with the same seed.

## Summary

- Random fields are class properties declared \`rand\` or \`randc\`; \`randc\` cycles one integral variable of one object without repeats until all legal values have been visited.
- \`randomize()\` returns 1 on success and 0 on failure, leaving fields unchanged on failure; always check it. \`randomize(vars)\` re-randomizes only the listed fields.
- Constraints are bidirectional relations, not procedural statements; \`pre_randomize()\` and \`post_randomize()\` handle setup and derived fields.
- Use \`inside\`, \`dist\`, implication, \`if/else\`, \`foreach\`, \`unique\` and array-size constraints together; pair every array-size constraint with an element constraint.
- In \`dist\`, \`v := w\` gives weight \`w\` to \`v\` (and to each value of a range), while \`[lo:hi] :/ w\` splits weight \`w\` across the range; weights are relative and interact with all other constraints.
- \`solve a before b\` changes sampling probabilities by choosing \`a\` first; it never changes the legal solution set, and cyclic ordering is illegal.
- Layer stimulus with derived classes, \`soft\` constraints, inline \`randomize() with { }\`, \`disable soft\`, and \`constraint_mode(0)\` on a named block or the whole object; inline constraints do not override hard constraints.
- \`rand_mode(0)\` freezes a field or the whole object; \`constraint_mode(0)\` disables rules.
- Threads and objects each have hierarchical RNG streams; \`srandom()\`, \`get_randstate()\`/\`set_randstate()\`, \`$urandom\`/\`$urandom_range\` and the simulator seed option (\`+ntb_random_seed=<n>\` on VCS, \`-svseed\` elsewhere) control and reproduce them.
- Log seeds, measure distributions with histograms over many iterations, and use solver-debug or constraint bisection when \`randomize()\` fails.

## Interview questions & answers

**Q1. What is the difference between \`rand\` and \`randc\`?**

**A:** \`rand\` may return any legal value on every call, including the same value twice in a row. \`randc\` remembers the values already produced in the current cycle and does not repeat one until every legal value has been produced; then it starts a new cycle. \`randc\` applies only to one integral variable per object.

**Q2. What does \`randomize()\` return, and what happens to the fields when it returns 0?**

**A:** It returns 1 on success and 0 if the constraint set has no solution, including conflicts from inline constraints. On failure the random fields keep their previous values, so ignoring the return value silently drives stale data.

**Q3. Explain \`:=\` versus \`:/\` in a dist constraint with an example.**

**A:** \`v := w\` assigns weight \`w\` to \`v\` (for a range, each value gets \`w\`); \`[lo:hi] :/ w\` divides weight \`w\` across the range so each value gets \`w / (hi - lo + 1)\`. For a 16-value range, \`[0:15] := 1\` gives each value weight 1 (total 16), while \`[0:15] :/ 1\` gives each value weight 1/16 (total 1).

**Q4. How does \`solve a before b\` change the generated values?**

**A:** It changes the sampling order: the solver chooses \`a\` first, then solves \`b\` consistent with that choice. The legal set of assignments is unchanged, but the probability of each assignment can change substantially. Cyclic ordering (\`solve a before b\` and \`solve b before a\`) is an error.

**Q5. How can a test override a class constraint without editing the class?**

**A:** Several ways, depending on intent: add an inline constraint in \`randomize() with { }\` (must be consistent with hard constraints); make the class default \`soft\` so conflicting inline or hard constraints override it; disable a named block with \`obj.c_name.constraint_mode(0)\`; derive a subclass with additional constraints; or use \`pre_randomize()\` to set a mode field. \`disable soft var;\` inside an inline constraint discards soft constraints on that variable for the call.

**Q6. What are \`pre_randomize()\` and \`post_randomize()\` used for?**

**A:** They are callback methods invoked automatically around randomization. \`pre_randomize()\` prepares state used by the constraints (knobs, modes); \`post_randomize()\` computes values that are derived from the randomized fields, such as strobes or checksums, rather than solving for them independently.

**Q7. How do you turn off a single constraint versus all constraints on an object, and how do you freeze one field?**

**A:** \`obj.c_name.constraint_mode(0)\` disables one named constraint block; \`obj.constraint_mode(0)\` disables all constraints on the object. \`obj.field.rand_mode(0)\` freezes one random field at its current value; \`obj.rand_mode(0)\` freezes all random fields. Remember to restore modes afterwards.

**Q8. How does random stability work with objects and threads?**

**A:** Every thread gets its own RNG seeded from the thread that spawns it, and every object gets its own RNG seeded from the thread that constructs it. \`obj.randomize()\` uses the object's RNG. Changing random calls in one independent thread does not affect another thread, but changing object creation order within a thread shifts the seeds of later objects created by that thread.

**Q9. How would you reproduce a random failure observed in regression?**

**A:** Use the logged seed to rerun the same binary and testbench, or reseed the failing object with \`obj.srandom(seed)\`. \`get_randstate()\` and \`set_randstate()\` snapshot and restore the exact RNG state to jump to a failing point. Recompilation or testbench changes can alter seed derivation, so keep the failing snapshot together with the seed.

**Q10. Why might a \`randomize()\` call fail only for a derived class?**

**A:** The derived class adds constraints that conflict with an inherited hard constraint on the same fields. Refactor the base constraint to be \`soft\` or mode-gated, or disable the named base constraint before randomizing. Debug by disabling blocks with \`constraint_mode(0)\` or using the simulator's solver-failure debug output.

**Q11. How would you verify that your random distribution is correct?**

**A:** Run tens of thousands of iterations with a fixed seed, count occurrences of the values of interest, and compare percentages with the intended weights after accounting for all other constraints. A handful of samples is not statistically meaningful; a histogram or coverage bin counts makes distribution bugs visible.

## References

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM, Clause 18 (Constrained random value generation), including \`rand\`/\`randc\`, constraint blocks, \`dist\`, \`solve ... before\`, \`constraint_mode\`, and random stability clauses.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - chapters on random testing and constraints.
- Verification Academy, SystemVerilog constraints and random stability courses and articles (https://verificationacademy.com).
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - sequence items and randomization in UVM sequences.
- ARM, *AMBA AXI and ACE Protocol Specification* (AXI4 burst length, burst types and 4KB boundary rules used in the worked example).

Original prose and examples only; no copyrighted specification or textbook text is reproduced.`
    ,
    academic: {
      prerequisites: ['systemverilog-basics', 'oop-concepts', 'systemverilog-processes-scheduling'],
      outcomes: [
        'Choose between rand and randc and control fields with rand_mode() and randomize(vars)',
        'Write legal constraint blocks with inside, dist, implication, if/else, foreach and unique',
        'Compute the probability of values under := and :/ weights and verify it with a histogram',
        'Explain how solve ... before changes sampling probabilities without changing the solution set',
        'Layer stimulus using inheritance, soft constraints, inline randomize() with, disable soft and local:: references',
        'Disable one named constraint or all constraints with constraint_mode() and justify when to use it',
        'Trace the hierarchical RNG model across threads and objects and reseed or snapshot state with srandom, get_randstate and set_randstate',
        'Diagnose a failing randomize() call and reproduce a failure from a logged seed'
      ],
      glossary: [
        { term: 'rand', definition: 'Class property qualifier allowing the solver to choose any value satisfying the enabled constraints on each randomize() call.' },
        { term: 'randc', definition: 'Class property qualifier for integral fields that cycles through all legal values of that variable in random order before repeating.' },
        { term: 'randomize()', definition: 'Built-in class method that solves enabled constraints and assigns random fields; returns 1 on success, 0 on failure leaving fields unchanged.' },
        { term: 'Constraint block', definition: 'Named class-scoped relation set, enabled by default, that the solver must satisfy simultaneously with all other enabled constraints.' },
        { term: 'dist', definition: 'Distribution constraint operator assigning relative weights to values or ranges; := gives weight per value and :/ splits weight across a range.' },
        { term: 'solve ... before', definition: 'Constraint ordering directive that makes the solver choose listed variables first, changing probabilities but not the legal solution set.' },
        { term: 'soft constraint', definition: 'Preference constraint that is dropped when a hard or inline constraint conflicts with it, letting tests override defaults without editing the class.' },
        { term: 'constraint_mode()', definition: 'Method on an object or a named constraint block that enables or disables constraints at runtime.' },
        { term: 'rand_mode()', definition: 'Method on an object or random field that freezes or re-enables randomization of the field or all fields of the object.' },
        { term: 'Random stability', definition: 'SystemVerilog model in which threads and objects have hierarchical, independent RNG streams seeded from their parents so unrelated changes do not disturb existing random sequences.' },
        { term: 'srandom()', definition: 'Method that reseeds an object or thread RNG; paired with get_randstate() and set_randstate() for reproducible checkpointing.' },
        { term: 'local::', definition: 'Scope qualifier in inline constraints that resolves a name in the calling scope instead of as a member of the randomized object.' }
      ],
      quiz: [
        {
          id: 'randomization-advanced-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'In `len dist { 0 := 5, [2:3] :/ 10, [4:7] := 2 };`, what is the total weight contributed by the range [4:7]?',
          options: ['2', '4', '8', '10'],
          answer: 2,
          explanation: 'The operator := gives each value in the range the stated weight. With four values (4, 5, 6, 7) each weighted 2, the range contributes 8 to the total.'
        },
        {
          id: 'randomization-advanced-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A class has `rand bit a; rand bit [1:0] b; constraint c { a == 0 -> b == 0; }` with no solve-before. Which statement is true before any ordering hint is added?',
          options: [
            'a is 0 with probability 1/2 because the implication forces only b',
            'a is 0 with probability 1/5, and adding `solve a before b` makes it 1/2',
            'a is 0 with probability 1/4, and adding `solve b before a` makes it 1/2',
            'a and b are independent uniform variables'
          ],
          answer: 1,
          explanation: 'The five legal solutions are (0,0), (1,0), (1,1), (1,2), (1,3). Uniform sampling over them gives P(a=0)=1/5. `solve a before b` picks a uniformly first, giving P(a=0)=1/2.'
        },
        {
          id: 'randomization-advanced-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A base class declares `constraint c_len { length inside {[1:64]}; }` and a test calls `p.randomize() with { length == 200; }`. What happens?',
          options: [
            'The inline constraint overrides the class constraint and length becomes 200',
            'Both constraints are dropped and length is uniform over 0..255',
            'randomize() returns 0 because the hard class constraint and inline constraint conflict',
            'The inline constraint is ignored and length stays in 1..64'
          ],
          answer: 2,
          explanation: 'Inline constraints are ANDed with the enabled class constraints. A hard constraint cannot be overridden by an inline constraint; the solver finds no legal length and randomize() returns 0 without changing fields.'
        },
        {
          id: 'randomization-advanced-q4',
          type: 'true-false',
          difficulty: 'intermediate',
          question: 'A randc field in one object shares its no-repeat cycle with a randc field of the same type in another object.',
          answer: 'False',
          explanation: 'randc state is per variable per object. Each object has its own independent cycle; two objects can produce the same value at the same time.'
        },
        {
          id: 'randomization-advanced-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'What is the difference between constraint_mode(0) and rand_mode(0), and how do you disable only one named constraint?',
          answer: 'constraint_mode(0) disables constraints (rules), while rand_mode(0) freezes random fields at their current values. obj.c_name.constraint_mode(0) disables only that named constraint block; obj.constraint_mode(0) disables all constraints on the object.',
          explanation: 'Disabling a constraint removes rules from the solve; freezing a field makes it act as a constant. Both need to be restored to keep later test behavior predictable.'
        }
      ],
      labs: [
        {
          id: 'randomization-advanced-lab1',
          title: 'Measure dist and solve-before probabilities',
          prompt: 'Build three classes with `rand bit a; rand bit [1:0] b; constraint c { a == 0 -> b == 0; }`: one with no ordering, one with `solve a before b`, and one with `solve b before a`. Seed each object identically, run 100,000 randomizations, and print the observed P(a=0), P(b=0..3) for each. Compare with the theoretical values 1/5, 1/2 and 1/8 for P(a=0).',
          expectedOutcome: 'Histograms converge to the theoretical probabilities within sampling noise and show that all three classes have the same legal solution set but different sampling distributions.',
          solutionOutline: 'Run each class with a fixed srandom seed and 100,000 iterations; count occurrences with integer counters; print percentages with %0.2f. Verify the no-ordering class includes exactly the five legal pairs. Disable ordering by omitting the solve-before line in separate class declarations.',
          rubric: [
            { criterion: 'All three classes compile and generate only legal pairs', weight: 25 },
            { criterion: 'Histogram counts are collected over 100,000 iterations with a fixed seed', weight: 25 },
            { criterion: 'Observed P(a=0) matches 1/5, 1/2 and 1/8 within tolerance', weight: 35 },
            { criterion: 'Conclusion explains that ordering changes probabilities, not legality', weight: 15 }
          ],
          tool: 'Any SV simulator'
        },
        {
          id: 'randomization-advanced-lab2',
          title: 'Layered constraints: soft defaults and inline overrides',
          prompt: 'Create a `Packet` class with hard legal constraints and soft defaults for length, alignment and id. Write three test profiles: default, long unaligned with an explicit `disable soft`, and a derived ErrorPacket class. Prove with 1,000 iterations per profile that soft constraints yield to inline constraints, hard constraints cannot be overridden, and `constraint_mode(0)` restores and removes rules as expected.',
          expectedOutcome: 'Default profile always respects soft and hard constraints; inline profile produces unaligned/long values only when disable soft or soft defaults allow it; a conflicting hard inline constraint makes randomize() return 0 and is caught; restoring constraint_mode returns the object to its original distribution.',
          solutionOutline: 'Declare `soft length inside {[1:64]}; soft addr[1:0] == 2\x27b00; soft id inside {[0:3]};` in Packet, then call randomize() with inline constraints for each profile. Assert success with if (!randomize()) and $fatal or a recorded error counter. Use a histogram to confirm overrides take effect.',
          rubric: [
            { criterion: 'Soft constraints override correctly under inline constraints', weight: 30 },
            { criterion: 'Hard constraint conflict is detected via randomize() return value', weight: 25 },
            { criterion: 'A named constraint is disabled and re-enabled with constraint_mode and the effect is demonstrated', weight: 25 },
            { criterion: 'Derived class adds constraints without breaking base legality', weight: 20 }
          ],
          tool: 'Any SV simulator'
        },
        {
          id: 'randomization-advanced-lab3',
          title: 'Design and validate an AXI4 write burst class',
          prompt: 'Complete an `Axi4WriteBurst` class that models aligned INCR bursts on a 32-bit bus, enforces the 4KB boundary, constrains data and strobe sizes, and computes write strobes in post_randomize(). Write a 10,000-transaction test that reports burst length and size histograms, verifies that no burst crosses 4KB, and verifies that every strobe matches the beat size.',
          expectedOutcome: 'All 10,000 randomizations pass; no transaction crosses a 4KB boundary (addr[11:0] + bytes <= 4096); data and strobe array sizes match; strobe masks match the enabled byte lanes for each size; boundary-directed inline constraints shrink len as expected without failing.',
          solutionOutline: 'Use the worked example class as a starting point. Add a check loop that records min/max and asserts the 4KB rule with int arithmetic, compares strb.size() to len+1 and data.size() to (len+1)*(1<<size), and confirms each strb entry equals the expected mask. Add directed inline constraints such as addr[11:0] == 12\x27hFF0 and size == 2 to exercise the boundary rule.',
          rubric: [
            { criterion: 'Class constraints are satisfied in all 10,000 randomizations', weight: 25 },
            { criterion: '4KB boundary rule is enforced and independently checked in the test', weight: 30 },
            { criterion: 'Strobe and data array sizes and masks are derived correctly in post_randomize', weight: 25 },
            { criterion: 'Histograms and boundary-directed tests demonstrate intended distributions and edge behavior', weight: 20 }
          ],
          tool: 'Any SV simulator'
        }
      ],
      examples: [
        {
          id: 'randomization-advanced-ex1',
          title: 'Dist, solve-before, soft constraints and an AXI4 burst class',
          language: 'systemverilog',
          notes: 'Self-contained class examples for dist weight tables, solve-before probability differences, layered soft/inline constraints, and the AXI4 write burst worked example. Call randomize() checks included.',
          runWith: 'Any SystemVerilog simulator with constraint solver support',
          expectedOutput: 'A 50,000-iteration histogram matches the computed weights; solve-before rows give P(a=0) near 1/5, 1/2 and 1/8; AXI4 burst randomizations always satisfy alignment and 4KB rules.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017 / 1800-2023)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 18 Constrained random value generation', kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'Verification Academy - SystemVerilog Random Constraints and Random Stability', publisher: 'Siemens EDA', kind: 'course', url: 'https://verificationacademy.com' },
        { title: 'AMBA AXI and ACE Protocol Specification (AXI4)', authors: ['Arm'], publisher: 'Arm', year: 2011, clause: 'Chapter A3: burst length, burst types and 4KB boundary', kind: 'standard' }
      ],
      sources: [
        { url: 'https://standards.ieee.org/ieee/1800/7103/', licence: 'IEEE 1800 standard (purchase; cited only)', accessed: '2026-12-27', usage: 'paraphrase' },
        { url: 'https://verificationacademy.com', licence: 'Verification Academy course pages (cited only)', accessed: '2026-12-27', usage: 'link' },
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'UVM 1.2 User Guide (public download; cited only)', accessed: '2026-12-27', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-27',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['systemverilog', 'randomization', 'constraints', 'dist', 'solve-before', 'soft-constraints', 'constraint-mode', 'random-stability', 'seeding', 'randc']
    }
  },
];
