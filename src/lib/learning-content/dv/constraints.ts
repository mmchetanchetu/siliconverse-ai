import type { LearningTopic } from '../types';

export const dvConstraintsTopics: LearningTopic[] = [
  {
    slug: 'constraints-advanced',
    name: 'Advanced Constraints',
    difficulty: 'advanced',
    estimatedMinutes: 75,
    summary: 'Advanced SystemVerilog constraints: soft-constraint priorities and disable soft, solve ... before and dist weighting, unique, foreach and array reductions, global constraints over object graphs, inheritance, functions and guards, inline constraints with local::, and runtime mode control.',
    keyConcepts: [
      'Soft constraints, soft priority rules and disable soft',
      'solve ... before and dist (:= versus :/) for controlling probability without changing legality',
      'unique, foreach, array reduction and global constraints across rand object handles',
      'Constraint inheritance: same name replaces, new name adds; extern, pure and static blocks',
      'Functions in constraints, implicit priority from function arguments and four-state constraint guards',
      'Inline constraints with randomize() with, local:: and restricted identifier lists',
      'randomize(args), randomize(null), std::randomize(), rand_mode() and constraint_mode()',
      'Systematic debugging of unsatisfiable and distorted randomizations',
    ],
    body: `## Overview

Basic constrained-random verification asks the solver one question: pick values for the \`rand\` variables that satisfy every active constraint. Most engineers stop once \`randomize()\` returns 1 and the obvious ranges look right. Real verification environments ask harder questions. How does a test override a generic default without editing the base class? Why is a legal corner case almost never generated? Why does randomization fail only when two constraint blocks are active together? How do you widen a stress distribution without weakening the legality rules?

Advanced constraint work is mostly about three things: **layering** (soft constraints, inheritance, inline constraints), **controlling probability** (\`solve ... before\` and \`dist\`), and **controlling scope** (\`foreach\`, \`unique\`, global constraints over object graphs, and runtime mode switches). This lesson covers each of them from the language rules up to debug technique, sticking to IEEE 1800 semantics rather than simulator folklore.

## What you'll learn

By the end of this lesson you'll be able to:

- Explain why SystemVerilog constraints are declarative and bidirectional, and why that matters when you add a new constraint.
- Layer reusable defaults with \`soft\`, predict which soft constraint wins a conflict, and discard lower-priority defaults with \`disable soft\`.
- Use \`solve ... before\` and \`dist\` (\`:=\` and \`:/\`) to change probabilities while leaving the legal solution space unchanged.
- Write \`unique\`, \`foreach\`, array-reduction and global constraints for arrays and object graphs.
- Use constraint inheritance, \`extern\` and \`pure\` constraints, and \`static\` constraint blocks correctly.
- Predict how function calls inside constraints and constraint guards affect solving order and failure behaviour.
- Write inline constraints with \`randomize() with\`, resolve names with \`local::\` and restricted identifier lists, and use \`randomize(args)\`, \`randomize(null)\` and \`std::randomize()\`.
- Toggle constraint blocks and random variables at runtime with \`constraint_mode()\` and \`rand_mode()\`, and debug failed or distorted randomizations systematically.

## Getting the most out of this lesson

This is a hands-on advanced lesson. Every construct here is testbench-only SystemVerilog, so open a small class in your favourite simulator and run each example as you read. The single most useful habit is to **predict before you run**: before calling \`randomize()\`, write down the legal value set, the expected probability of each value, and the expected return code. Then sample a few thousand times and compare.

Several examples build on each other. The early sections cover defaults and probability shaping; the middle sections move to arrays, object graphs, inheritance, functions and guards; the last two sections cover scope resolution and runtime control, and then tie everything together with a debug method. Quick check callouts appear throughout: try to answer before reading the answer.

## The advanced constraint toolbox

Start with the mental model. A call to \`randomize()\` collects the active random objects reachable through active \`rand\` handles, selects their active constraints, and selects their active random variables. Every other variable mentioned in a constraint is a **state variable** whose current value is treated as a constant. The solver then finds an assignment to the random variables that satisfies all active constraints. If none exists it returns 0.

By default the solver must give every legal combination equal probability. That default is often not what a test wants: a control bit that "implies" a wide data field is technically legal half the time, but uniformly sampling pairs makes one setting vanishingly rare. Advanced constraints are the tools for changing either the set of legal solutions, the probability of each solution, or which constraints are active in the first place.

| Goal | Tool | What it changes | Key limit |
|---|---|---|---|
| Provide a default that tests may override | \`soft\` | Preference only | Ignored when contradicted; not allowed on \`randc\` |
| Discard earlier defaults before applying a new distribution | \`disable soft\` | Removes lower-priority soft constraints on one variable | Does not touch hard constraints or higher-priority softs |
| Make a corner case frequent without narrowing legality | \`solve ... before\` | Solving order, hence probability | Never changes the solution set; cannot make solving fail |
| Bias or exclude individual values | \`dist\` with \`:=\` or \`:/\` | Probability among legal solutions | \`0\` weight acts as a hard exclusion; not allowed on \`randc\` |
| Add or replace rules in a derived class | Constraint inheritance | Active constraint set | Same name replaces; a new name adds |
| Add a one-off rule at the call site | \`randomize() with\` | Active constraint set for one call | Name resolution must be controlled with \`local::\` or a restricted list |
| Switch rules or variables on and off | \`constraint_mode()\`, \`rand_mode()\`, \`randomize(args)\` | Active blocks or active random variables | Disabled variables become state variables |

A small class shows how the layers look together:

~~~systemverilog
class Txn;
  rand bit [1:0]  kind;
  rand bit [11:0] len;
  rand bit [15:0] addr;

  // Hard legality: every test must respect these.
  constraint c_legal {
    kind inside {2'd0, 2'd1};
    len  inside {[1:64]};
    addr[1:0] == 2'b00;          // word aligned
  }

  // Preferences: useful defaults that a test may contradict.
  constraint c_defaults {
    soft len == 8;
    soft addr[15:12] == 4'h0;
  }
endclass
~~~

A plain \`t.randomize()\` lands on \`len == 8\` and \`addr[15:12] == 0\` every time. The call \`t.randomize() with { len == 64; addr[15:12] == 4'hF; }\` returns 1 and satisfies both inline constraints, because the inline hard constraints contradict both soft defaults and soft constraints are discarded rather than enforced. Legality was never weakened; only the preferences gave way.

> **Quick check:** A class has \`constraint c { soft len == 8; soft len == 16; }\` and no other constraint on \`len\`. What does \`randomize()\` return, and what is \`len\`? **Answer:** It returns 1 and \`len\` is 16. The two soft constraints contradict each other, and the later declaration in the same block has higher soft priority, so the earlier one is discarded.

## Soft constraints and disable soft

Soft constraints let a reusable component publish defaults while leaving tests free to override them. The rules are precise, and interviewers like asking about them because they separate engineers who have read the standard from those who have only used a simulator.

**Hard versus soft.** A hard constraint must be satisfied or \`randomize()\` fails. A soft constraint is satisfied whenever it is consistent with the hard constraints and with higher-priority soft constraints; when it is not, the solver discards it. Three consequences follow directly:

- Soft constraints may only be applied to random variables, and never to \`randc\` variables.
- If a call involves only soft constraints, it can never fail, because the solver is always allowed to discard them all.
- When soft constraints do not contradict anything, the result is exactly as if they were hard, including the uniform-distribution guarantee over the legal combinations.

**Soft priorities.** Every soft constraint has a priority. When two soft constraints conflict, the higher-priority one wins. The standard builds the priority order from these rules (highest first where they apply):

| Rule | Higher priority | Lower priority |
|---|---|---|
| Inline versus class | Constraint in \`randomize() with\` | Constraints in the class being randomized |
| Inheritance | Constraint in the derived class | Constraint in a superclass |
| Declaration order in one block, class or struct | Later constraint expression | Earlier constraint expression |
| External blocks | Block whose prototype appears later in the class | Block whose prototype appears earlier |
| Contained objects | Constraints in the container object | Constraints in a \`rand\` object handle member |
| Order of contained handles | Handle declared later in the container | Handle declared earlier; if the same object is reachable through several handles, it takes the highest-priority position |
| \`foreach\` | Later iteration | Earlier iteration |

**The conflict model.** For a higher-priority soft constraint \`S_high\` and a lower-priority one \`S_low\`, the solver tries in order: both together, then \`S_high\` alone, then \`S_low\` alone, then neither. That ordering explains most "why did my constraint disappear?" questions.

Consider a generic packet class and a specialized derivative:

~~~systemverilog
class Packet;
  rand bit [11:0] len;
  constraint c_default { soft len == 8; }
endclass

class JumboPacket extends Packet;
  constraint c_jumbo { soft len == 64; }
endclass

Packet      p = new();
JumboPacket j = new();

initial begin
  void'(p.randomize());                          // len == 8
  void'(p.randomize() with { len == 16; });      // len == 16 (hard inline beats soft)
  void'(p.randomize() with { soft len == 32; }); // len == 32 (inline soft beats class soft)
  void'(j.randomize());                          // len == 64 (derived soft beats base soft)
end
~~~

\`JumboPacket\` does not replace \`c_default\`; it adds a different-named constraint. That is fine for soft constraints: the derived soft constraint has higher priority, so when the two disagree on \`len\`, the base default is dropped. A hard constraint works the same way against a soft one, regardless of declaration order.

**Widening a default with \`disable soft\`.** Sometimes a soft default is not wrong, just too narrow: a test wants the full distribution to apply instead of the library's favorite value. That is the job of \`disable soft\`. It discards every lower-priority soft constraint that references the named random variable, whether or not those constraints would have conflicted.

~~~systemverilog
class Stream;
  rand bit [7:0] burst_len;

  constraint c_default { soft burst_len == 8; }

  constraint c_stress {
    disable soft burst_len;                       // drop earlier soft defaults on burst_len
    soft burst_len dist { 8 := 1, 64 := 4, 127 := 1 };
  }
endclass
~~~

Without the \`disable soft\`, the earlier \`soft burst_len == 8\` and the later \`soft burst_len dist {...}\` are both satisfied only when \`burst_len\` is 8, so 8 is chosen every time and the distribution weights are effectively invisible. With \`disable soft\`, the earlier default is removed before solving and the weights take over: roughly 1/6 of samples are 8, 4/6 are 64 and 1/6 are 127. The same technique inside an inline constraint lets a single test widen a library default without editing the library:

~~~systemverilog
void'(stream.randomize() with {
  disable soft burst_len;
  soft burst_len dist { 8 := 1, 64 := 4, 127 := 1 };
});
~~~

Two cautions. First, \`disable soft\` only reaches lower-priority soft constraints; an inline \`disable soft\` removes class soft defaults, but a class-level \`disable soft\` does not remove soft constraints added by a derived class or an inline block. Second, \`disable soft\` has no effect on hard constraints, so the legality rules still hold.

> **Quick check:** A base class declares \`constraint c1 { soft x == 10; }\`. A derived class declares a constraint with the same name, \`constraint c1 { soft x == 20; }\`. What is \`x\` after \`randomize()\`? **Answer:** 20. A same-named constraint in a derived class replaces the inherited one outright, so the base soft constraint is not even present; the result would be 20 even if the derived constraint had a different name, because derived constraints have higher soft priority.

## Shaping distributions with solve ... before

Without any distribution-control construct, the solver must assign equal probability to every legal combination of random values. That rule is what makes constrained-random verification unbiased, and it is also the source of a classic surprise. Look at this class:

~~~systemverilog
class DataPacket;
  rand bit        zero_data;
  rand bit [31:0] data;

  constraint c { zero_data -> (data == 32'h0); }
endclass
~~~

The implication reads as if \`zero_data\` decides whether the data is zero. In fact the two variables are solved together. The legal combinations are all 2^32 pairs with \`zero_data == 0\` (any data) plus the single pair \`zero_data == 1, data == 0\`: 2^32 + 1 combinations in total. Uniform sampling over combinations therefore picks \`zero_data == 1\` with probability 1/(2^32 + 1), which is practically never. A test waiting for the zero-data case will wait forever.

The fix is to tell the solver to determine \`zero_data\` first and then solve \`data\` subject to it:

~~~systemverilog
class DataPacketOrdered;
  rand bit        zero_data;
  rand bit [31:0] data;

  constraint c     { zero_data -> (data == 32'h0); }
  constraint c_ord { solve zero_data before data; }
endclass
~~~

Now \`zero_data\` is chosen 0 or 1 with equal probability. When it is 1, \`data\` must be 0. When it is 0, \`data\` is uniform over its 32-bit range. The legal assignments are identical to before; only their probabilities changed.

| Variable | Without \`solve ... before\` | With \`solve zero_data before data\` |
|---|---|---|
| \`zero_data == 1\` | 1 / (2^32 + 1) | 1/2 |
| \`zero_data == 0\` | 2^32 / (2^32 + 1) | 1/2 |
| \`data == 0\` | about 2 / 2^32 | 1/2 + (1/2)(1/2^32) |

### Rules and limits

- \`solve ... before\` orders **random variables only**. Both sides must name \`rand\` variables, and those variables must be integral.
- **\`randc\` variables cannot appear.** Cyclic variables are always solved before ordinary random variables anyway.
- **No circular ordering.** \`solve a before b;\` together with \`solve b before a;\` is illegal.
- Each side may list several variables: \`solve a, b before c, d;\`.
- Variables not mentioned are solved together with the last (lowest-priority) ordered set. The solver may also reorder work internally when the result would be identical.
- The ordering constraint can live in any constraint block, including an inline \`randomize() with\` block.

The most important property to remember is that **\`solve ... before\` never changes the solution space and therefore cannot cause \`randomize()\` to fail**. It only influences which legal solution is selected. If a test fails after you add an ordering constraint, the failure is caused by something else (another edit, a state variable, or a solver limit), never by the ordering itself.

### When ordering is not enough: \`randc\`

\`randc\` variables cycle through a random permutation of their legal values before repeating. Because the language guarantees that cyclic variables are solved before other random variables, the value a \`randc\` variable commits to can leave no valid assignment for the rest of the problem. That is why a class mixing \`randc\` and \`rand\` variables can fail randomization even when plenty of legal combinations exist. \`randc\` also comes with restrictions worth memorizing: it must be a 2-state integral value, it cannot be applied to class handles or unpacked structs, and it cannot be used with \`dist\`, \`solve ... before\`, \`unique\`, or \`soft\`.

> **Quick check:** A colleague adds \`solve kind before len;\` and reports that randomization now fails. What is the most likely explanation? **Answer:** The ordering itself cannot cause failure. Something else in the class is unsatisfiable, or \`kind\` is declared \`randc\` (in which case the ordering constraint is illegal), or a function call or state variable was changed at the same time.

## dist in depth: weights, ranges and dynamic reweighting

\`dist\` does two jobs at once: it restricts a value to a set, and it assigns relative weights to the members of that set. The legal values are still subject to every other active constraint; weights only decide how often those values are selected among the legal ones.

~~~systemverilog
rand bit [7:0] len;
constraint c_len {
  len dist { 4 := 1, 8 := 2, 16 := 5 };
}
~~~

That means \`len\` is one of 4, 8 or 16 in the ratio 1 : 2 : 5. If another constraint forbids 8, the solver simply ignores the 8 term and keeps the ratio 1 : 5 between 4 and 16.

### \`:=\` versus \`:/\`

The two weight operators differ only in how they treat ranges:

| Operator | Applies the weight to | Example | Effective weight per value |
|---|---|---|---|
| \`:=\` | Every value in the range individually | \`[4:7] := 3\` | 3, 3, 3, 3 (total 12 for the range) |
| \`:/\` | The range as a whole, then divided evenly | \`[4:7] :/ 3\` | 0.75 each (total 3 for the range) |

This distinction matters as soon as range sizes differ. Compare:

~~~systemverilog
constraint c_a { len dist { [4:7] := 1, [8:11] :/ 1 }; }  // tiny range dominates
constraint c_b { len dist { [4:7] :/ 1, [8:11] :/ 1 }; }  // equal mass for both ranges
~~~

In \`c_a\`, the first range gets total weight 4 × 1 = 4 while the second gets total weight 1, so 80% of samples fall in \`[4:7]\` even though both ranges look equally weighted in the source. In \`c_b\`, each range receives half the probability mass; because the two ranges happen to have the same size, every value across both ranges ends up equally likely. The difference shows up as soon as the range sizes differ: with \`[4:7] :/ 1\` and \`[100:111] :/ 1\`, the two ranges still split the mass evenly, but each value in the 12-value range is three times less likely than each value in the four-value range. When you intend "each range equally likely", use \`:/\` with equal weights; when you intend "each value equally likely", use \`:=\` or a single \`:/\` across the whole range.

### Defaults, zero weights and restrictions

- If a term has no weight, it behaves as \`:= 1\`.
- Weights may be any integral expressions, not just constants.
- **A weight of zero is a constraint, not a preference.** \`len dist { 0 := 0, [1:255] :/ 1 };\` eliminates 0 outright. For non-zero weights the standard only requires the solver to respect the ordering property (increasing a weight increases the likelihood of the corresponding values) when other constraints permit; zero is the exception that must be honoured.
- A \`dist\` expression must contain at least one random variable.
- \`dist\` cannot be applied to a \`randc\` variable, and a distribution cannot be nested inside a larger expression.

### Dynamic reweighting with state variables

Weights are re-evaluated on every \`randomize()\` call, so a weight expression that reads a non-random member lets a test change the traffic mix between calls without disabling or rewriting constraints:

~~~systemverilog
class Traffic;
  rand bit [10:0] len;
  int short_weight = 1;   // state variables, not rand
  int long_weight  = 1;

  constraint c_len {
    len dist { [64:127] :/ short_weight,
               [128:1518] :/ long_weight };
  }
endclass

// Later in the test:
//   tr.short_weight = 1; tr.long_weight = 3;  -> 25% short frames, 75% long frames
~~~

This pattern is common in VIP and in stress tests: the legal range lives in one hard constraint, the mix lives in a small configuration knob. Keep the knob values legal (a zero weight becomes an exclusion), and remember that other constraints still apply, so the weighted mix is only realized over combinations that are legal overall.

> **Quick check:** In \`x dist { [0:3] :/ 8, [4:7] := 8 }\`, what is the weight of each individual value? **Answer:** 2 for each value in \`[0:3]\` (8 spread across four values) and 8 for each value in \`[4:7]\`. The total mass of the two ranges is 8 versus 32, so 80% of samples land in \`[4:7]\`.

## Iterative constraints, unique and arrays

Constrained-random stimulus is rarely scalar. Transactions contain dynamic byte arrays, fixed tables and rings of sub-objects, and the interesting rules are relationships between elements. SystemVerilog gives you three tools for arrays inside constraints: \`foreach\`, the uniqueness constraint, and array reduction methods.

### foreach over fixed, dynamic and multi-dimensional arrays

A \`foreach\` constraint iterates over the elements of any unpacked array: fixed-size, dynamic, associative or queue. Each loop variable is declared implicitly with the index type of its dimension, and it is scoped to the \`foreach\` constraint set:

~~~systemverilog
class ArrayC;
  rand byte A[];                            // dynamic array

  constraint c_size { A.size inside {[2:8]}; }
  constraint c_elem { foreach (A[i]) A[i] inside {2, 4, 8, 16}; }
  constraint c_idx  { foreach (A[j]) (j > 0) -> (A[j] != A[j-1]); }
endclass
~~~

A few rules keep you out of trouble:

- The loop variable list maps to array dimensions from left to right. You may supply fewer loop variables than dimensions, and an empty position skips a dimension.
- A loop variable may not have the same name as the array. Trailing commas may be omitted.
- An index expression may use loop variables, constants and state variables. **Out-of-bounds indices are not eliminated automatically**; you must exclude them with a predicate.
- When a dynamic array or queue is constrained on both its size and its elements, the size is solved first. Inside \`foreach\`, the size method is treated as a state variable, not as a random variable.

That last rule is subtle and worth an example. The following class generates a sorted dynamic array:

~~~systemverilog
class SortedFrame;
  rand bit [7:0] bytes[];

  constraint c_size   { bytes.size inside {[4:8]}; }
  constraint c_sorted {
    foreach (bytes[i])
      (i < bytes.size() - 1) -> (bytes[i] <= bytes[i+1]);
  }
endclass
~~~

The implication \`(i < bytes.size() - 1)\` mentions only the loop variable and the size of the array being iterated, so it acts as a **constraint guard**: it is evaluated before solving to decide whether the element relation exists at all. For the last element the guard is false and the relation is never created, which is what prevents an out-of-bounds read of \`bytes[i+1]\`. If you wrote \`bytes[i+1]\` in a relation that is not guarded, the solver would have to reason about an index outside the array.

Because size constraints are solved before iterative constraints, a constraint that tries to make the size depend on element values inside the same \`foreach\` can fail even though solutions exist:

~~~systemverilog
class FragileShape;
  rand bit [3:0] v[];
  // The size is solved first from c_sz. Inside c_shape the size is a
  // state variable, so the solver cannot pick a size to help c_shape.
  constraint c_sz    { v.size inside {[1:4]}; }
  constraint c_shape { foreach (v[i]) v[i] < v.size() - 1; }
endclass
~~~

The size is solved from \`[1:4]\` first, without looking at the element rule. Size 1 makes \`v[0] < 0\`, which is impossible; sizes 2, 3 and 4 work (for size 4 every element must be below 3). A solver that commits to size 1 before considering \`c_shape\` fails the call even though legal arrays exist. The fix is to fold the workable sizes into the size constraint, for example \`v.size inside {[2:4]};\`, so the implicit ordering can no longer choose a dead end.

### The unique constraint

\`unique { ... }\` requires that no two members of the list have the same value after randomization. The list may contain scalar integral variables and unpacked arrays of integral leaf elements (or slices of such arrays). All members must have equivalent types, and no \`randc\` variable may appear. If the list has fewer than two members the constraint does nothing.

~~~systemverilog
class PortMap;
  rand bit [3:0] slots[4];
  rand bit [3:0] guard;

  constraint c_guard { guard == 4'd5; }
  constraint c_uniq  { unique {slots, guard}; }
endclass
~~~

Here \`unique\` treats the four \`slots\` elements and \`guard\` as five members that must all differ. Because \`guard\` is fixed to 5, none of the \`slots\` may be 5 either. That cross-effect is the usual reason a \`unique\` constraint fails when a quick mental check says it should succeed: some other constraint pins or narrows one member, leaving too few distinct values for the rest. Four 4-bit slots plus a fifth value have 16 values to choose from, so this class randomizes fine; change the element type to \`bit [1:0]\` and five members cannot be pairwise different out of only four values, so every call fails.

Do not confuse the \`unique\` constraint with the \`unique case\` and \`unique if\` keywords used in procedural code. They share a word but solve completely different problems.

> **Quick check:** What does \`unique {a}\` with a single variable do? **Answer:** Nothing. A uniqueness constraint with fewer than two members has no effect and cannot cause a contradiction.

### Array reductions in constraints

Reduction methods produce a single value from an unpacked array of integral values. Inside a constraint, a reduction is expanded into that expression over the elements, which makes it easy to express sums and checksums:

~~~systemverilog
class BeatStream;
  rand bit [7:0] beats[];

  constraint c_len { beats.size inside {[2:8]}; }
  constraint c_sum { beats.sum() with (int'(item)) < 600; }
endclass
~~~

The standard's own example is \`A.sum() with (int'(item)) < 1000\`, interpreted as \`int'(A[0]) + int'(A[1]) + ... < 1000\`. The \`with\` clause sets the type of the expression that is accumulated, and the cast is not cosmetic: without \`int'(item)\` the sum is computed in the element type (8 bits here), so eight bytes near 200 each would wrap modulo 256 and the constraint would accept values whose true sum is far above 600. Reduction methods such as \`sum\`, \`product\`, \`and\`, \`or\` and \`xor\` all work on unpacked arrays of integral values; they cannot be applied to arrays of class handles.

> **Quick check:** \`rand bit [7:0] a[4]; constraint c { a.sum() with (int'(item)) == 300; }\`. Is this satisfiable, and why is the cast important? **Answer:** Yes, for example 75 + 75 + 75 + 75 = 300. Without the cast the sum is computed in 8 bits, so 300 wraps to 44 and the solver would only need the low byte to match.

## Global constraints across random objects

An object handle declared \`rand\` brings the entire contained object into the same solving problem. The handle itself is never modified by randomization; what happens is that the solver solves the variables and constraints of the object it points to at the same time as the variables and constraints of its container. Constraints that relate random variables belonging to different objects are called **global constraints**.

~~~systemverilog
class Header;
  rand bit [4:0]  len;
  rand bit [15:0] addr;
endclass

class Payload;
  rand bit [4:0]  len;
  rand bit [7:0]  data[];
  constraint c_sz { data.size() == len; }
endclass

class Frame;
  rand Header  hdr;
  rand Payload pay;

  constraint c_match { hdr.len == pay.len; }

  function new();
    hdr = new();        // randomize() does not allocate objects
    pay = new();
  endfunction
endclass
~~~

Calling \`randomize()\` on a \`Frame\` solves \`hdr.len\`, \`hdr.addr\`, \`pay.len\` and all elements of \`pay.data\` in one go, enforcing \`pay.c_sz\` alongside \`Frame.c_match\`. The standard's rules for what gets pulled in are worth restating precisely:

1. Start from the object whose \`randomize()\` was called and add every object reachable through \`rand\` handles that are active. This is recursive and defines the set of **active random objects**.
2. Collect every active constraint from those objects.
3. Collect every active random variable from those objects. Everything else referenced by the constraints, including handles and non-random members, is a state variable.

Three practical consequences:

- **Handles must exist before randomizing.** Randomization never calls \`new()\`. If \`hdr\` is null, the constraint \`hdr.len == pay.len\` dereferences null; either guard it with \`if (hdr != null)\` or construct the object first. The constructor above does the latter.
- **Disabling a handle is not the same as disabling the object's variables.** Turning off the mode of a variable that is itself an object handle stops that object from being reached through this container, but it does not change the \`rand_mode()\` state of the contained object's own variables. To freeze one member of the header inside a frame, name it directly, for example \`frame.hdr.len.rand_mode(0)\`.
- **Deep object graphs multiply solver work.** Recursive structures such as linked lists or trees are expressive, but every \`rand\` handle level adds variables and constraints to one solve call. Keep graphs small, and prefer arrays of values over deep chains of handles when the structure is not important.

~~~systemverilog
class Node;
  rand bit [7:0] key;
  rand Node      next;

  constraint c_order { if (next != null) key < next.key; }
endclass
~~~

This \`Node\` shows both ideas together: a global constraint on \`next.key\` and a guard (\`next != null\`) that removes the relation when the handle is null. Without the guard, a null \`next\` would make the constraint refer to a non-existent object.

> **Quick check:** You call \`frame.randomize()\` and \`frame.hdr\` is null. Does randomization allocate a \`Header\` object for it? **Answer:** No. Randomization never allocates class objects. The handle stays null, and any constraint that dereferences it will fail or need a guard.

## Constraint inheritance, extern blocks and pure constraints

Constraints are class members with their own inheritance rules, and those rules differ from ordinary methods in a way that trips up even experienced users.

**Inheritance.** A derived class inherits every constraint from its superclass. Then:

- A derived constraint with **the same name** as an inherited one **replaces** it.
- A derived constraint with a **different name** is **added** to it.

That is the opposite of the intuition many people carry from virtual methods, and it is deliberate: adding a new rule should never silently remove the old one, while rewriting a rule should be a deliberate name match. \`randomize()\` is virtual, so an object always uses the constraints of its actual class even when you call it through a base-class handle.

~~~systemverilog
class BaseTxn;
  rand bit [7:0] addr;
  rand bit [7:0] len;

  constraint c_len   { len inside {[1:16]}; }
  constraint c_align { addr[1:0] == 2'b00; }
endclass

class ErrorTxn extends BaseTxn;
  constraint c_len { len inside {0, 1}; }      // replaces BaseTxn::c_len
  constraint c_bad { addr[7:4] == 4'hF; }      // adds to the base rules
endclass
~~~

An \`ErrorTxn\` object has \`len\` in \`{0, 1}\` (the base range \`[1:16]\` is gone because the name matched), \`addr\` word aligned from \`c_align\`, and \`addr[7:4] == 4'hF\` from \`c_bad\`. If the derived constraint had been named \`c_short\` instead, both \`c_len\` and \`c_short\` would be active, and \`len\` would only be legal where the two ranges overlap. If the ranges did not overlap, every \`randomize()\` call would fail. Before you write a new constraint in a derived class, decide explicitly whether you are replacing a named rule or tightening the existing set.

**External constraint blocks.** A class can declare a constraint and implement it outside the class body. Inside the class, \`constraint proto;\` is an implicit prototype and \`extern constraint proto;\` is an explicit one. The implementation uses class scope resolution and must appear in the same scope as the class, after the class declaration:

~~~systemverilog
class Packet;
  rand bit [9:0] len;
  constraint c_range;                          // implicit prototype
  extern constraint c_align;                   // explicit prototype
endclass

constraint Packet::c_range { len inside {[10'd64:10'd1518]}; }
constraint Packet::c_align { len[1:0] == 2'b00; }
~~~

The rules are strict: exactly one external block per prototype; an explicit prototype without a block is an error; an implicit prototype without a block acts as an empty constraint (a warning may be issued); a constraint block with the same name as a prototype may not also appear inside the class. External blocks are useful when constraints come from generated code or when you want the class declaration to stay readable.

**Pure constraints.** An abstract class (declared \`virtual class\`) may declare \`pure constraint c_name;\`. Every concrete class derived from it must provide a constraint with that name, and the derived class's constraint becomes an ordinary constraint for its own derivatives. This is how a base transaction can force each concrete protocol variant to define its own legality rules:

~~~systemverilog
virtual class BusTxn;
  rand bit [7:0] addr;
  pure constraint c_legal;
endclass

class AlignedBusTxn extends BusTxn;
  constraint c_legal { addr[1:0] == 2'b00; }
endclass
~~~

**Static constraint blocks.** Prefixing a constraint declaration with \`static\` makes the on/off state of that block class-wide. Calling \`constraint_mode(0)\` on that block through any instance turns it off for every instance of the class. Use this for global test switches such as enabling an aggressive error-injection rule across all transactions; use ordinary (non-static) constraints when instances must be controlled independently.

> **Quick check:** A derived class wants to replace \`constraint c_len\` from its base class, but accidentally writes \`constraint c_len_new\`. What happens? **Answer:** Nothing is replaced. Both \`c_len\` and \`c_len_new\` are active, so the derived object obeys the intersection of the two rules, which may be narrower than intended or outright unsatisfiable.

## Functions in constraints and constraint guards

### Calling functions from constraints

Some properties are easier to express as a function than as a single expression, such as counting set bits or packing several fields into a table lookup. SystemVerilog allows function calls inside constraint expressions, but with semantic restrictions that you need to know before debugging a strange result:

- Functions used in constraints **cannot have \`output\` or \`ref\` arguments**; \`const\` \`ref\` and input arguments are fine.
- They **should be automatic (or preserve no state) and free of side effects**.
- They **cannot modify constraints**, for example by calling \`rand_mode()\` or \`constraint_mode()\`.
- Every function call is evaluated **before solving**, and its return value is treated as a **state variable** (a constant) for the constraints that use it.
- Random variables passed as arguments establish an **implicit priority**: constraints that mention only those higher-priority variables are solved first, and their values become state variables for the remaining constraints.
- That implicit ordering **subdivides the solution space and can make randomization fail**, unlike \`solve ... before\`.
- Circular dependencies created by the implicit ordering are an error, and active constraint functions may be called an unspecified number of times in an unspecified order.

The count-ones example shows the useful side:

~~~systemverilog
class BitCounter;
  rand bit [9:0] word;
  rand int       ones;

  function automatic int count_ones(bit [9:0] w);
    int n = 0;
    for (int i = 0; i < 10; i++) n += w[i];
    return n;
  endfunction

  constraint c_popcount { ones == count_ones(word); }
  constraint c_range    { word inside {[10'h001:10'h3FE]}; }
endclass
~~~

Because \`word\` is an argument to \`count_ones\`, constraints involving \`word\` are solved first; then the function result is a constant and \`ones\` is solved against it. The relation is effectively one-way. Writing the same relation as a pure expression (\`ones == word[0] + word[1] + ...\`) would let the solver work bidirectionally, but the function keeps the source readable and is fine when you do not need reverse propagation.

The failure side is easy to underestimate. Consider:

~~~systemverilog
class Sampler;
  rand bit [3:0] y;
  rand bit [6:0] x;

  function automatic int sat(int v);
    return (v > 4) ? 100 : 0;
  endfunction

  constraint c_map { x == sat(y); }
  constraint c_x   { x == 100; }
  constraint c_y   { y inside {[1:8]}; }
endclass
~~~

Because \`y\` is passed to \`sat\`, the solver may determine \`y\` from \`c_y\` alone, uniformly over 1 through 8. For \`y\` of 5 through 8 the function returns 100 and everything is consistent; for \`y\` of 1 through 4 the function returns 0, which contradicts \`x == 100\`, so \`randomize()\` fails. Roughly half of all calls fail even though the class obviously has legal solutions. Rewriting \`c_map\` as \`x == ((y > 4) ? 100 : 0);\` removes the function priority rule and lets the solver select a legal \`y\` every time. Use functions when the computation is one-way or expensive to inline, and prefer plain expressions when the arguments must stay coupled to the rest of the constraint set.

### Constraint guards

A **constraint guard** is a predicate evaluated before solving to decide whether a constraint should exist at all. The standard treats a predicate as a guard when it mentions only:

- constants,
- state variables,
- object handle comparisons (handle versus handle, or handle versus \`null\`),
- and, inside \`foreach\`, loop variables and the size of the array being iterated.

Guards make it possible to write safe constraints against optional objects and variable-length arrays. The classic example is a singly linked list or tree node:

~~~systemverilog
class Chain;
  rand int   value;
  rand Chain next;

  constraint c_order { if (next != null) value < next.value; }
endclass
~~~

When \`next\` is null, the predicate is false, the relation is eliminated, and no evaluation error occurs. When \`next\` points to an object, the predicate is true and \`value < next.value\` becomes a real constraint solved together with the next node's variables.

Guard evaluation is four-state rather than two-state. Each subexpression can come out as FALSE, TRUE, ERROR (for example a null dereference) or RANDOM (it still contains random variables). The rules for combining them are designed so that a decisive constant wins over an error:

| Expression | Result |
|---|---|
| \`FALSE && anything\` | FALSE |
| \`TRUE && ERROR\` | ERROR |
| \`TRUE || anything\` | TRUE |
| \`FALSE || ERROR\` | ERROR |
| \`!FALSE\`, \`!TRUE\` | TRUE, FALSE |
| \`!ERROR\` | ERROR |
| \`FALSE && RANDOM\` | FALSE |
| \`TRUE || RANDOM\` | TRUE |

After all subexpressions are reduced, the final value determines what happens: TRUE creates an unconditional constraint, FALSE removes the constraint, ERROR makes \`randomize()\` fail, and RANDOM keeps a conditional constraint whose remaining random parts are solved normally. Two practical points follow. First, you can safely guard a null-prone subexpression by conjoining it with a test that is false in that case, for example \`(a != null && a.ready) -> ...\`, because any FALSE conjunct resolves the guard to FALSE even if another conjunct would have errored. Second, an error can still escape: if the guard reduces to ERROR, randomization fails, so test the handle that is actually dereferenced.

> **Quick check:** In \`constraint c { if (next != null) value < next.value; }\`, what happens when \`next\` is null? **Answer:** The predicate mentions only an object handle comparison, so it is a guard. It evaluates to FALSE and the constraint is eliminated; \`next.value\` is never used, so there is no null-dereference error.

## Inline constraints and scope resolution

\`obj.randomize() with { ... }\` adds an unnamed constraint block at the call site. The block can use every constraint form you can write in a class: \`if\`/\`else\`, implication, \`dist\`, \`foreach\`, \`unique\`, \`soft\`, \`disable soft\` and even \`solve ... before\`. Inline constraints have higher soft priority than class constraints, and they take part in the same solve as the class constraints; they do not replace them.

The interesting part is names. Inside an unrestricted inline block, an unqualified name is looked up first in the class of the object being randomized, and only if it does not resolve there does it fall back to the scope containing the \`randomize()\` call. That is usually what you want, but it produces a trap when a local variable or argument has the same name as a class member:

~~~systemverilog
class Req;
  rand bit [11:0] len;
  rand bit [7:0]  tag;
  rand bit [7:0]  addr;
endclass

function int build_req(Req r, int len, int tag);
  // Unqualified len is Req::len; local::len is the function argument.
  return r.randomize() with {
    len == local::len;
    tag <= local::tag;
  };
endfunction
~~~

The \`local::\` qualifier bypasses the object's class and resolves the name in the scope containing the call. Names qualified with \`this\` or \`super\` always bind to the class of the object being randomized, and \`local::this\` refers to the scope containing the call. If the shadowing is accidental rather than intended, the cleaner fix is to rename the argument.

When you want a guarantee that a local name can never be captured by a future class member, use the **restricted** form, which adds an identifier list after \`with\`:

~~~systemverilog
function int cap_len(Req r, int limit);
  // Only len resolves into Req. limit always resolves locally, even if Req
  // later gains a member named limit.
  return r.randomize() with (len) { len <= limit; };
endfunction
~~~

With a restricted list, only names beginning with identifiers in the list resolve into the randomized object's class; every other name resolves starting in the scope containing the call. \`local::\` still forces local resolution when a name is present in the list.

### Scope randomization with std::randomize()

Not every random value deserves a class. \`std::randomize()\` randomizes local variables directly, without an object:

~~~systemverilog
function automatic bit make_burst(output int unsigned len,
                                  output int unsigned gap);
  int unsigned max_len = 64;          // state variable
  return std::randomize(len, gap) with {
    len inside {[1:max_len]};
    gap inside {[0:8]};
    len + gap <= max_len;
  };
endfunction
~~~

The arguments to \`std::randomize\` are the complete set of random variables. Every other name in the \`with\` block, including \`max_len\`, is a state variable. The call returns 1 on success and 0 on failure, and on failure the arguments keep their previous values, just like class randomization. Called with no arguments, a scope \`randomize\` changes nothing and only checks its constraints, returning 1 if they hold and 0 otherwise. The parenthesized identifier list and \`null\` are not allowed in the scope form.

> **Quick check:** Inside \`r.randomize() with { tag <= local::tag; }\`, which \`tag\` is the class member and which is the function argument? **Answer:** The left-hand \`tag\` is \`Req::tag\` (unqualified names search the object's class first); \`local::tag\` is the function argument named \`tag\`.

## Runtime control: rand_mode, constraint_mode and scoped randomize

SystemVerilog gives you three ways to change which parts of a class participate in the next solve. They are easy to confuse, so learn what each one acts on.

| Mechanism | Acts on | Lifetime | Effect |
|---|---|---|---|
| \`obj.constraint_mode(0)\` / \`obj.cblock.constraint_mode(0)\` | All constraints in \`obj\`, or one named constraint block | Persistent until changed back | Disabled constraint blocks are ignored by \`randomize()\` |
| \`obj.rand_mode(0)\` / \`obj.var.rand_mode(0)\` | All random variables in \`obj\`, or one named variable | Persistent until changed back | Disabled variables are not randomized; they act as state variables |
| \`obj.randomize(v1, v2)\` or \`obj.randomize(null)\` | The named properties only | Just this one call | Other properties, even \`rand\` ones, act as state variables; \`null\` means all of them |
| \`randomize() with { ... }\` | Extra constraints | Just this one call | Added to the active constraints |
| \`soft\` | One constraint expression | Until contradicted | A preference, discarded when in conflict |

### constraint_mode()

\`constraint_mode()\` controls whether a constraint block is considered. With no constraint name it turns every constraint in the object on or off; with a name it targets one block, which may be inherited. As a task it takes 0 (off) or 1 (on); as a function it returns the current state. Naming a constraint that does not exist is a compile error.

~~~systemverilog
class Pkt;
  rand bit [7:0] src, dst;
  constraint c_same_net { src[7:4] == dst[7:4]; }
  constraint c_legal    { src != 8'hFF; dst != 8'hFF; }
endclass

task send_relaxed(Pkt p);
  p.c_same_net.constraint_mode(0);         // disable one block
  if (!p.randomize()) $fatal(1, "randomize failed");
  $display("src=%02h dst=%02h block_on=%0d",
           p.src, p.dst, p.c_same_net.constraint_mode());  // block_on=0
  p.c_same_net.constraint_mode(1);         // restore before returning
endtask
~~~

For a constraint declared \`static\`, \`constraint_mode()\` acts on that block in every instance of the class, not just the object you called it on.

### rand_mode()

\`rand_mode()\` decides whether a random variable is active. An inactive variable is treated exactly as if it were not declared \`rand\`: its current value is frozen and the solver sees it as a state variable, even if constraints reference it. Without a variable name, the task applies to every random variable in the object; with a name, to that one variable. In function form it returns 1 if active and 0 if inactive.

~~~systemverilog
Pkt p = new();
p.rand_mode(0);               // freeze all random variables in p
p.src.rand_mode(1);           // unfreeze only src
if (p.dst.rand_mode() == 0)   // query one variable
  $display("dst is currently frozen");
~~~

A few details matter in practice. Individual elements of an unpacked array can be controlled by index (\`p.data[0].rand_mode(0)\`); naming a non-random variable or a variable that does not exist is a compile error; and when the variable is an object handle, only that handle's mode changes, not the \`rand_mode\` state of the variables inside the object it points to. If the handle itself is frozen, however, the contained object is no longer reached from this container during \`randomize()\`, so its variables stop participating through that path.

### randomize(args) and randomize(null)

Passing property names to \`randomize()\` overrides the random set for that single call. Everything not listed becomes a state variable, even if it was declared \`rand\`, and the mechanism can even randomize a property that was never declared \`rand\`. Arguments must be names of properties of the calling object; expressions are not allowed.

~~~systemverilog
class LinkCfg;
  rand bit [7:0] src, dst;
  bit [7:0]      crc;                 // not rand
  constraint c_net { src[7:4] == dst[7:4]; }
endclass

LinkCfg c = new();
c.src = 8'h00; c.dst = 8'h2A;
if (!c.randomize(c.src)) $fatal(1, "src solve failed");  // dst and crc fixed
if (!c.randomize(c.crc)) $fatal(1, "crc solve failed");  // crc may be randomized too
if (!c.randomize(null))  $display("current state violates c_net");
~~~

With \`randomize(c.src)\`, only \`src\` is randomized while \`dst\` stays at \`8'h2A\`, so \`src[7:4]\` must become 2. With \`randomize(c.crc)\`, \`src\` and \`dst\` are state variables, and since no constraint mentions \`crc\`, it is simply assigned a random value. \`randomize(null)\` is the **checker** form: no variable is randomized, every constraint is evaluated against the current values, and the call returns 1 if they all hold or 0 otherwise. Passing arguments does not change whether a variable is cyclic; a \`randc\` variable stays cyclic and a non-\`randc\` variable does not become cyclic.

> **Quick check:** A class has a \`rand\` handle member \`h\` referring to an object with its own \`rand\` variables. You call \`h.rand_mode(0)\`. Does that disable the random variables inside the object \`h\` points to? **Answer:** No. It marks the handle variable itself inactive, so the object is not reached as an active random object through this parent, but the contained object's own \`rand_mode\` settings are unchanged.

## Debugging complex constraint failures

Randomization failures are not rare, and they are rarely caused by a typo in one expression. They come from the interaction of several rules. Use a repeatable method instead of guessing.

1. **Check the return value.** A failed \`randomize()\` returns 0, leaves all random variables at their previous values, and does not call \`post_randomize()\`. If you ignore the return value, stale values look like a distribution bug.
2. **Make the failure reproducible.** Seed the object or the thread (\`srandom(seed)\`) and print the seed with the failing state. Record the exact values of state variables, because they change the legal set from call to call.
3. **Isolate the conflicting block with \`constraint_mode()\`.** Disable blocks one at a time (or bisect) and retry. If disabling block A makes the call succeed, A conflicts with the rest of the active set. Restore the mode afterwards.
4. **Check the implicit orderings.** A \`randc\` variable is solved before everything else. Random variables passed to a function in a constraint are solved early, and that ordering can fail randomization. Inside \`foreach\`, an array's size is solved before its elements and acts as a state variable. None of these failures is fixed by adding \`solve ... before\`.
5. **Check guards and handles.** Null object handles without an \`if (h != null)\` guard and out-of-bounds indices in iterative constraints are the two most common causes of errors during guard evaluation. \`randomize()\` does not allocate objects.
6. **Check \`unique\` and \`dist\` arithmetic.** \`unique\` fails when the group cannot fit distinct values given other constraints (including a value pinned elsewhere). A \`dist\` weight of 0 is a hard exclusion, and a \`:/\` weight is divided across the range.
7. **Check the soft/hard layering.** A hard constraint that contradicts a soft one is legal (the soft one is dropped), but two contradictory hard constraints always fail. If a distribution looks pinned to one value, look for a higher-priority soft default and discard it with \`disable soft\`.
8. **Measure before concluding anything about distribution.** One \`randomize()\` call produces one sample. Collect at least a few thousand samples, print a histogram, and compare with the weights you expect after accounting for every other active constraint.
9. **Watch solver cost.** Deep \`foreach\` constraints with arithmetic, large object graphs, wide \`dist\` lists and highly coupled 32-bit variables all increase solve time. Narrow ranges first, remove constraints from the solve with \`rand_mode(0)\` / \`constraint_mode(0)\` when they are not needed, and keep functions short and side-effect free.

A small isolation helper captures step 3:

~~~systemverilog
task debug_solve(MyTxn t);
  if (t.randomize()) begin
    $display("baseline passed");
    return;
  end
  $display("baseline failed; variables unchanged");
  t.c_range.constraint_mode(0);
  if (t.randomize())
    $display("c_range is involved in the conflict");
  else
    $display("conflict is among the remaining constraints");
  t.c_range.constraint_mode(1);
endtask
~~~

| Symptom | First things to check |
|---|---|
| \`randomize()\` always returns 0 | Contradictory hard constraints (often an added derived constraint), \`unique\` too small, null handle, \`randc\` solved first |
| \`randomize()\` fails only sometimes | \`randc\` first-value commitment, function-argument priority, unguarded null/array index, state-variable range change |
| One legal value never appears | Hard constraint narrowing the range, weight 0, a soft default pinning it, ineffective \`/:\` versus \`:=\`, small sample size |
| Corner case far rarer than intended | Missing \`solve ... before\`, implication interpreted bidirectionally, distribution only among legal combinations |
| \`constraint_mode(0)\` has no visible effect | Wrong block or wrong object; or the block was already satisfied by another constraint |
| Distribution looks biased after changing a knob | Solver re-evaluates weights each call, but other constraints may exclude the weighted values; verify the knob is not \`rand\` |

> **Quick check:** \`randomize()\` returned 0. You inspect the object and find the random variables still hold their earlier values. Is that a simulator bug? **Answer:** No. The standard requires random variables to keep their previous values when randomization fails, and \`post_randomize()\` is skipped.

## Design vs verification

\`rand\`, \`randc\`, \`constraint\`, \`randomize()\` and \`std::randomize()\` are verification constructs. They are not synthesizable; RTL describes fixed hardware relationships, not a solver's search space. That does not mean constrained-random stimulus has nothing to do with hardware: the constraints encode the same protocol rules that the assertions check and the coverage model measures. When a specification changes, the constraint, the assertion and the covergroup should change together, which is why reading constraint rules carefully pays off on both sides of the interface.

## Common beginner mistakes

1. **Ignoring the return value of \`randomize()\`.** A failed call returns 0, leaves every random variable at its previous value and skips \`post_randomize()\`. The test keeps running with stale or repeated stimulus. **Fix:** always check the return value (\`if (!t.randomize()) ...\`) and fail loudly with the seed and state.
2. **Adding a contradicting constraint in a derived class with a new name.** Only a same-named constraint replaces the inherited one; a new name adds to it, so both rules apply and randomization can fail or become narrower than expected. **Fix:** match the base constraint's name when replacing it.
3. **Using \`soft\` for legality rules.** Soft constraints are discarded whenever they conflict with a hard constraint or a higher-priority soft constraint, so a "legal" range written with \`soft\` can silently disappear. **Fix:** legality is hard; use \`soft\` only for defaults and preferences.
4. **Expecting \`solve ... before\` to fix an unsatisfiable class or shrink the solution set.** It never changes the legal assignments and cannot cause (or cure) a failure. It only changes probabilities. **Fix:** fix real conflicts with the constraints themselves; use ordering only to tune the distribution.
5. **Confusing \`:=\` and \`:/\` on ranges.** \`:=\` gives the weight to every value in the range; \`:/\` divides it across the range. Using \`:=\` where \`:/\` was intended makes a wide range dominate the mix. **Fix:** compute the total range weight (\`size × per-value weight\` for \`:=\`) and check it against what you meant.
6. **Forgetting \`disable soft\` when replacing a default with a distribution.** The old soft default remains satisfied and pins the variable, so the new \`dist\` never gets a chance to spread. **Fix:** precede the new distribution with \`disable soft <var>;\`, or put it in an inline block where the higher-priority soft wins.
7. **Using \`dist\`, \`solve ... before\`, \`unique\` or \`soft\` with a \`randc\` variable.** These combinations are not allowed, and \`randc\` variables are solved before ordinary random variables, which can also make other constraints fail. **Fix:** use \`rand\` with \`dist\` or ordering; keep \`randc\` for small cyclic sequences and keep its constraints simple.
8. **Dereferencing a null handle or an out-of-bounds index in a constraint.** Randomization does not allocate objects, and \`foreach\` does not remove out-of-range indices automatically. **Fix:** construct handles before randomizing, guard relations with \`if (h != null)\`, and bound index expressions with an explicit predicate.
9. **Treating an array's size as random inside its own \`foreach\`.** Size constraints are solved first; inside \`foreach\` the size behaves like a state variable, so relations that assume the solver can adjust the size can fail unexpectedly. **Fix:** constrain the size to the set of workable sizes in its own constraint.
10. **Putting side effects, \`$display\` counting or \`rand_mode\` changes in a function called from a constraint.** Constraint functions may be called an unspecified number of times in an unspecified order, and their return values are computed before solving. **Fix:** make them automatic, pure and cheap; never rely on how often they run.
11. **Misreading soft priority between declarations.** A soft constraint declared earlier in the same block has lower priority than one declared later, and base-class soft constraints are lower than derived-class ones. If the wrong value wins, check declaration and inheritance order first. **Fix:** put the default you want overridden in the base class and the override in the derived class or inline block.
12. **Judging a distribution from a handful of samples or ignoring coupling.** Twenty samples cannot distinguish 50% from 70%, and other constraints can remove the values you weighted. **Fix:** collect thousands of samples, plot a histogram, and reason about the legal set after all active constraints are applied.

## Practice exercises

### Exercise 1: Predict five soft-constraint calls

~~~systemverilog
class Cfg;
  rand bit [2:0] mode;
  rand bit [7:0] retry;
  constraint c_legal { mode inside {[1:4]}; retry inside {[0:15]}; }
  constraint c_def   { soft mode == 3; soft retry == 3; }
endclass
~~~

For each call, give the return value, the resulting \`mode\` and \`retry\` (or the distribution), and the rule that decides it:

1. \`c.randomize();\`
2. \`c.randomize() with { mode == 2; };\`
3. \`c.randomize() with { soft mode == 5; };\`
4. \`c.randomize() with { disable soft mode; mode inside {[1:4]}; };\`

**Hint:** Hard constraints beat every soft constraint. Between two soft constraints, run the four-step model: try both, then the higher-priority one, then the lower-priority one, then neither.

**Solution:**

1. Returns 1; \`mode == 3\`, \`retry == 3\`. Both soft defaults are consistent with the hard constraints, so they act like hard constraints.
2. Returns 1; \`mode == 2\`, \`retry == 3\`. The inline hard constraint contradicts the soft \`mode == 3\`, so that soft constraint is discarded; \`retry == 3\` is untouched.
3. Returns 1; \`mode == 3\`, \`retry == 3\`. The inline soft \`mode == 5\` has higher priority than the class soft \`mode == 3\`, but it contradicts the hard \`mode inside {[1:4]}\`. Trying "both" fails, trying "inline soft only" fails, so the solver falls back to the lower-priority soft, \`mode == 3\`, and succeeds.
4. Returns 1; \`mode\` is uniform over 1 through 4, \`retry == 3\`. \`disable soft mode\` discards lower-priority soft constraints that reference \`mode\`, clearing \`mode == 3\`; only the hard range remains. \`retry\` is not named, so its soft default stays.

### Exercise 2: Compute a dist table

~~~systemverilog
rand bit [7:0] x;
constraint c { x dist { [10:13] :/ 12, [20:21] := 3, 30 := 0 }; }
~~~

(a) What is the effective weight of each value in \`[10:13]\` and of each value in \`[20:21]\`? (b) Can \`x\` ever be 30? (c) What is \`P(x inside {[10:13]})\` and \`P(x == 20)\`? (d) What is the probability of each individual value in \`[10:13]\`?

**Hint:** \`:/\` divides the weight across the range; \`:=\` gives it to every value; a zero weight is a hard exclusion.

**Solution:**

(a) \`[10:13]\` has four values and total weight 12, so each value gets weight 3. \`[20:21]\` uses \`:= 3\`, so each of 20 and 21 gets weight 3. (b) No: weight 0 is treated as a constraint, so 30 is excluded. (c) The total weight is 12 + 6 = 18. \`P([10:13]) = 12/18 = 2/3\`; \`P(x == 20) = 3/18 = 1/6\`. (d) Every individual value in \`[10:13]\` has weight 3, so each has probability \`3/18 = 1/6\`. As a check: four values at 1/6 plus two values at 1/6 equals 1.

### Exercise 3: Debug a unique constraint

~~~systemverilog
class TicketA;
  rand bit [1:0] num[4];
  rand bit [1:0] bonus;
  constraint c { unique {num, bonus}; bonus == 2'd1; }
endclass
~~~

(a) What does \`randomize()\` return for \`TicketA\`, and why? (b) The class is changed to \`constraint c { unique {num}; bonus == 2'd1; }\`. Is it satisfiable, and must \`num\` contain the value 1? (c) Instead the class is changed to \`rand bit [1:0] num[3];\` with \`unique {num, bonus}; bonus == 2'd1;\`. Is it satisfiable, and can \`num\` contain the value 1?

**Hint:** \`unique\` applies to scalar variables and unpacked arrays of integral elements; arrays contribute all their leaf elements to the group.

**Solution:**

(a) It returns 0 every time. \`unique {num, bonus}\` has five members (\`num[0]\` through \`num[3]\`, plus \`bonus\`), all 2-bit values, but only four distinct values exist. Five pairwise different values cannot be drawn from a four-value set, so the constraint is unsatisfiable regardless of \`bonus == 1\`.
(b) Satisfiable. \`num\` alone has four 2-bit members, so the only legal assignments are permutations of \`{0, 1, 2, 3}\`; \`bonus\` is fixed to 1 separately. \`num\` must contain 1, because it contains every value.
(c) Satisfiable. The group now has four members (\`num[0]\`, \`num[1]\`, \`num[2]\`, \`bonus\`) and four available values, so it must be a permutation of \`{0, 1, 2, 3}\`. Since \`bonus == 1\`, \`num\` must be a permutation of \`{0, 2, 3}\` and cannot contain 1.

### Exercise 4: Predict the effect of solve ... before

~~~systemverilog
class Req;
  rand bit       has_ext;
  rand bit [7:0] ext_len;
  constraint c_rel { has_ext -> (ext_len inside {[1:4]}); }
endclass
~~~

(a) Without any ordering constraint, how many legal combinations of \`(has_ext, ext_len)\` exist, and what is \`P(has_ext == 1)\`? (b) After adding \`constraint c_ord { solve has_ext before ext_len; }\`, what are \`P(has_ext == 1)\` and \`P(ext_len == 0)\`? (c) Does the added constraint change the legal set or risk making \`randomize()\` fail?

**Hint:** Without ordering, every legal combination is equally likely. With ordering, \`has_ext\` is chosen first with probability 1/2, then \`ext_len\` is uniform over the values legal for that branch.

**Solution:**

(a) \`has_ext == 0\` allows all 256 values of \`ext_len\`; \`has_ext == 1\` allows \`ext_len\` in \`{1, 2, 3, 4}\`, four values. Total 260 legal combinations, so \`P(has_ext == 1) = 4/260 = 1/65\`, about 1.5%.
(b) With ordering, \`has_ext\` is 0 or 1 with equal probability. When it is 0, \`ext_len\` is uniform over 0 through 255, so \`P(ext_len == 0)\` gets a contribution of \`(1/2) × (1/256) = 1/512\`; when \`has_ext == 1\`, \`ext_len\` is in \`[1:4]\` and is never 0. Thus \`P(has_ext == 1) = 1/2\` and \`P(ext_len == 0) = 1/512\`.
(c) No. The set of legal assignments is identical (260 combinations), and an ordering constraint cannot cause a solver failure. Only the probabilities changed.

### Exercise 5: Explain an intermittent failure caused by a function

~~~systemverilog
class Compact;
  rand bit [3:0] raw;
  rand bit [6:0] code;

  function automatic int enc(int v);
    return (v[1:0] == v[3:2]) ? 100 : 50;
  endfunction

  constraint c_map  { code == enc(raw); }
  constraint c_code { code == 100; }
  constraint c_raw  { raw inside {[0:15]}; }
endclass
~~~

(a) Why does \`randomize()\` succeed only about one quarter of the time? (b) Rewrite the relation so it always succeeds without changing the legal solution set. (c) Would adding \`solve raw before code;\` remove the failures?

**Hint:** Passing a random variable to a function gives that variable implicit priority; the function result is then a state variable for the remaining constraints.

**Solution:**

(a) Because \`raw\` is an argument to \`enc\`, constraints that involve only \`raw\` are solved first; \`c_raw\` lets \`raw\` take any value 0 through 15 with equal probability. After that, \`enc(raw)\` is a constant: it returns 100 only when \`raw[1:0] == raw[3:2]\`, which holds for four of the sixteen values (nibble 0, 5, 10 and 15) and returns 50 otherwise. For the other twelve values, \`code == 100\` conflicts with \`code == enc(raw)\`, so the call fails. The success rate is therefore about 4/16 = 25%, even though the class has legal solutions.
(b) Inline the table as a plain expression: \`constraint c_map { code == ((raw[1:0] == raw[3:2]) ? 100 : 50); }\`. Now the solver sees a single bidirectional relation and can choose \`raw\` from the four values that yield 100, so every call succeeds. The legal pairs \`(raw, code)\` are the same as before.
(c) No. \`solve ... before\` never changes feasibility, and the function argument rule already gives \`raw\` priority in the failing version. The problem is the one-way evaluation of the function result, not the absence of an ordering directive.

## Summary

- Constraints are declarative and bidirectional; the solver finds an assignment satisfying every active constraint, and returns 0 on failure while leaving variables unchanged.
- \`soft\` expresses defaults and preferences: they are discarded when contradicted by a hard constraint or a higher-priority soft constraint, and a randomization involving only soft constraints cannot fail.
- Soft priority increases with later declaration order, derived classes, inline blocks, container objects over contained ones, and later \`foreach\` iterations.
- \`disable soft x\` discards lower-priority soft constraints that reference \`x\`, which is the standard way to replace a default with a full distribution.
- \`solve ... before\` changes the solving order and therefore probabilities, but never the solution set, and cannot cause failure; \`randc\` is solved first regardless and can make other constraints fail.
- \`dist\` sets weights with \`:=\` for each value and \`:/\` for a whole range; weight 0 is a hard exclusion; weights can be driven by state variables for dynamic reweighting.
- \`unique\` enforces pairwise distinct values over scalars and unpacked integral arrays; \`foreach\` handles arrays with guards for bounds and size; array reductions such as \`sum() with (int'(item))\` express aggregate checks.
- \`rand\` object handles bring whole object graphs into one solve (global constraints); handles must be allocated beforehand and guarded when they may be null.
- A derived constraint with the same name replaces the inherited one; with a new name it adds; \`extern\`, \`pure\` and \`static\` constraints cover external definitions, abstract obligations and class-wide mode control.
- Functions in constraints must be pure, return a value treated as a state variable, and give their random arguments implicit priority that can both change the solution space and cause failures; constraint guards are evaluated in four states before solving to safely handle nulls and array bounds.
- Inline constraints can reference class scope and local scope; \`local::\` and the restricted \`with (names)\` form make resolution explicit. Runtime control comes from \`constraint_mode()\`, \`rand_mode()\`, scoped \`randomize(args)\` and \`randomize(null)\`.

## Interview questions & answers

**Q1. What is the difference between a hard constraint and a soft constraint?**
**A:** Hard constraints must always be satisfied, or \`randomize()\` returns 0. Soft constraints are preferences: the solver discards them when they conflict with a hard constraint or a higher-priority soft constraint. If only soft constraints are present, randomization can never fail.

**Q2. What does \`solve a before b\` change, and what does it not change?**
**A:** It changes the order in which the solver determines the variables, which changes the probability of each legal combination. It does not change the set of legal solutions and cannot make randomization fail.

**Q3. Why is \`P(s == 1)\` tiny in \`constraint c { s -> d == 0; }\` with a 1-bit \`s\` and 32-bit \`d\`, and how do you fix it?**
**A:** The solver gives equal probability to every legal combination: 2^32 combinations with \`s == 0\` plus one combination with \`s == 1\`, so \`s == 1\` has probability 1/(2^32 + 1). Adding \`solve s before d;\` makes \`s\` equally likely to be 0 or 1, and then solves \`d\` subject to it.

**Q4. Explain the difference between \`:=\` and \`:/\` in a dist constraint.**
**A:** \`:=\` assigns the weight to every value in the range, so a range of n values receives total weight n × weight. \`:/\` assigns the weight to the range as a whole and divides it evenly among its n values.

**Q5. What happens to a soft constraint with a weight of zero in \`dist\`?**
**A:** A zero weight is treated as a constraint rather than a preference, so the value or range is excluded from the legal set.

**Q6. When do you need \`disable soft\`?**
**A:** When a higher-level constraint wants to replace an existing soft default on a variable, especially with a distribution or a wider range. Without it, the earlier soft constraint can still be satisfied and pin the variable to the default value. \`disable soft x\` discards all lower-priority soft constraints that reference \`x\`.

**Q7. How does \`unique\` treat an unpacked array in its list?**
**A:** Every leaf element of the array becomes a member of the uniqueness group, so the elements must be pairwise different and also different from the other scalar members in the list. Members must have equivalent integral types, \`randc\` is not allowed, and fewer than two members has no effect.

**Q8. What is the difference between \`constraint_mode()\` and \`rand_mode()\`?**
**A:** \`constraint_mode()\` enables or disables constraint blocks; disabled blocks are ignored. \`rand_mode()\` enables or disables random variables; disabled variables are not randomized and act as state variables whose current values are frozen. On a static constraint block, \`constraint_mode()\` affects all instances.

**Q9. What does \`obj.randomize(null)\` do?**
**A:** It treats every property as a state variable: nothing is randomized, all constraints are evaluated against the current values, and the call returns 1 if they all hold or 0 otherwise. It turns \`randomize()\` into a constraint checker.

**Q10. Inside \`obj.randomize() with { ... }\`, how do you refer to a local variable that has the same name as a class member?**
**A:** Use the \`local::\` qualifier, for example \`len == local::len\`. Alternatively, use the restricted form \`with (member_names) { ... }\` so that unlisted names resolve in the calling scope; \`local::\` still bypasses the class when needed.

**Q11. Why can a function call cause intermittent randomization failures even when the relation looks satisfiable?**
**A:** Random variables passed as function arguments get implicit priority: constraints involving only those variables are solved first, and the function's return value becomes a constant for the remaining constraints. A value chosen for the argument can therefore be incompatible with the constraints that use the result. The function ordering subdivides the solution space, unlike \`solve ... before\`.

**Q12. What is a constraint guard, and why does \`if (next != null) value < next.value;\` not crash when \`next\` is null?**
**A:** A predicate involving only constants, state variables, object handle comparisons and (inside \`foreach\`) loop variables and sizes is evaluated before solving as a guard. When \`next\` is null the predicate is FALSE, so the relation is never created and \`next.value\` is not evaluated.

## References

- IEEE Std 1800-2017, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE, 2017. Clauses 18.4–18.12 cover random variables, constraint blocks, randomization methods, inline constraints and mode control.
- IEEE Std 1800-2023, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE, 2023. Clause 18 gives the current normative wording for constraints and randomization.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd edition, Springer, 2012. Chapters on object-oriented programming and randomization explain how these constructs are used in testbenches.
`,
    academic: {
      "prerequisites": [
        "oop-concepts",
        "constraints",
        "randomization-advanced"
      ],
      "outcomes": [
        "Apply soft-constraint priorities and disable soft to layer reusable defaults over hard legality rules",
        "Use solve ... before and dist weights to control the probability of legal solutions without changing the solution space",
        "Write iterative, unique, array-reduction and global constraints for arrays and object graphs",
        "Explain how constraint inheritance, extern, pure and static constraints behave across class hierarchies",
        "Predict how functions in constraints and four-state constraint guards affect solving order and failure behaviour",
        "Use inline constraints, local::, restricted with-lists, scoped randomize() and std::randomize() correctly",
        "Debug unsatisfiable or distorted randomizations systematically with constraint_mode(), rand_mode() and measured histograms"
      ],
      "glossary": [
        {
          "term": "Constraint block",
          "definition": "A class member declared with the constraint keyword; it holds declarative rules that are applied whenever the object is randomized."
        },
        {
          "term": "Hard constraint",
          "definition": "A constraint that must be satisfied; if no legal assignment exists, randomize() returns 0 and leaves the variables unchanged."
        },
        {
          "term": "Soft constraint",
          "definition": "A constraint expression prefixed with soft; it is a preference that the solver discards when it conflicts with a hard constraint or a higher-priority soft constraint."
        },
        {
          "term": "Soft constraint priority",
          "definition": "The ordering that decides which soft constraint survives a conflict; inline constraints, derived classes, later declarations, container objects and later foreach iterations have higher priority."
        },
        {
          "term": "disable soft",
          "definition": "A constraint of the form disable soft x; that discards all lower-priority soft constraints referencing random variable x."
        },
        {
          "term": "solve ... before",
          "definition": "A constraint ordering directive that makes the solver determine one set of random variables before another, changing probabilities without changing the legal solution set."
        },
        {
          "term": "dist",
          "definition": "The distribution constraint operator that assigns relative weights to a comma-separated list of values and ranges."
        },
        {
          "term": ":= (per-value weight)",
          "definition": "A dist weighting operator that applies the specified weight to every value in the range, so a range of n values receives n times that weight."
        },
        {
          "term": ":/ (per-range weight)",
          "definition": "A dist weighting operator that applies the specified weight to the range as a whole and divides it evenly among the values in the range."
        },
        {
          "term": "unique constraint",
          "definition": "The unique { ... } constraint, which requires all listed scalar variables and all leaf elements of listed unpacked integral arrays to have pairwise different values."
        },
        {
          "term": "Iterative constraint",
          "definition": "A foreach constraint that generates one constraint per index or element of an unpacked array."
        },
        {
          "term": "Constraint guard",
          "definition": "A predicate involving only constants, state variables, object handle comparisons, and (inside foreach) loop variables and array sizes, evaluated before solving to decide whether a constraint is created."
        },
        {
          "term": "Global constraint",
          "definition": "A constraint that relates random variables belonging to different objects connected through rand object handles."
        },
        {
          "term": "constraint_mode()",
          "definition": "Built-in task or function that turns a named constraint block, or all constraints in an object, on or off."
        },
        {
          "term": "rand_mode()",
          "definition": "Built-in task or function that marks random variables active or inactive; inactive variables are not randomized and are treated as state variables."
        },
        {
          "term": "randc",
          "definition": "Random-cyclic variable modifier: the variable steps through a random permutation of its legal values before repeating, and it is always solved before ordinary rand variables."
        },
        {
          "term": "Inline constraint",
          "definition": "An unnamed constraint block supplied in a randomize() with call, added to the object's constraints for that call only and higher in soft priority than class constraints."
        },
        {
          "term": "local::",
          "definition": "Scope qualifier used inside an inline constraint to resolve a name in the scope containing the randomize() call instead of in the randomized object's class."
        },
        {
          "term": "Pure constraint",
          "definition": "A constraint prototype declared in an abstract class that every concrete derived class is required to implement."
        },
        {
          "term": "Extern constraint block",
          "definition": "A constraint implementation written outside its class body with the class scope operator, matching a prototype declared inside the class."
        },
        {
          "term": "Static constraint block",
          "definition": "A constraint declared static whose constraint_mode() on/off state is shared by all instances of the class."
        },
        {
          "term": "Randomization checker",
          "definition": "A call such as randomize(null) or an argument-less std::randomize() that evaluates constraints against current values without randomizing any variable."
        }
      ],
      "quiz": [
        {
          "id": "constraints-advanced-q1",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "What does adding solve mode before len; to a class change?",
          "options": [
            "It removes legal solutions in which len depends on mode",
            "It changes the probability of legal solutions but not the set of legal solutions",
            "It causes randomize() to fail whenever mode and len conflict",
            "It converts mode into a randc variable"
          ],
          "answer": 1,
          "explanation": "solve ... before is an ordering directive: it changes which legal combination is selected and how often, but it never changes the solution space and cannot by itself make randomization fail."
        },
        {
          "id": "constraints-advanced-q2",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "In the constraint x dist { [100:103] :/ 8 };, what is the effective weight of each value in the range?",
          "options": [
            "2",
            "4",
            "8",
            "32"
          ],
          "answer": 0,
          "explanation": ":/ assigns weight 8 to the range as a whole. The four values share it evenly, so each value has weight 8 / 4 = 2. By contrast, := 8 would give each value weight 8."
        },
        {
          "id": "constraints-advanced-q3",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "A derived class declares a constraint with the same name as a constraint in its base class. What is the effect?",
          "options": [
            "The derived constraint is ignored and the base constraint remains active",
            "Both constraints are applied together",
            "The derived constraint replaces the inherited constraint of that name",
            "It is a compile error unless the base constraint is declared virtual"
          ],
          "answer": 2,
          "explanation": "Constraint inheritance replaces by name: a derived constraint with the same name as an inherited one replaces it, while a constraint with a different name is added to the inherited set."
        },
        {
          "id": "constraints-advanced-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "A randomization call whose only active constraints are soft constraints cannot fail because of those soft constraints.",
          "answer": "True",
          "explanation": "Soft constraints are discarded when they cannot be satisfied, and the solver may discard all of them if necessary. The standard therefore guarantees that a call involving only soft constraints can never fail."
        },
        {
          "id": "constraints-advanced-q5",
          "type": "short",
          "difficulty": "beginner",
          "question": "Name the built-in method used to turn one named constraint block on or off at runtime (include the parentheses).",
          "answer": "constraint_mode()",
          "explanation": "obj.c_name.constraint_mode(0) disables the block, constraint_mode(1) enables it, and the function form constraint_mode() returns its current on/off state. rand_mode() is the corresponding method for variables, not constraint blocks."
        }
      ],
      "labs": [
        {
          "id": "constraints-advanced-lab1",
          "title": "Layer soft defaults, hard legality and inline overrides",
          "prompt": "Implement class Txn with rand bit [1:0] kind, rand bit [11:0] len and rand bit [15:0] addr. Add hard constraint c_legal: kind inside {2'd0, 2'd1}; len inside {[1:64]}; addr[1:0] == 2'b00. Add constraint c_defaults: soft len == 8; soft addr[15:12] == 4'h0. Write a testbench that runs 2,000 randomizations in each of five scenarios and records the observed values or histogram of len and addr[15:12]: (a) plain t.randomize() on Txn; (b) t.randomize() with { len == 64; addr[15:12] == 4'hF; }; (c) t.randomize() with { soft len == 32; }; (d) plain randomize() on a derived class JumboTxn that adds constraint c_jumbo { soft len == 48; }; (e) plain randomize() on a derived class WideTxn that adds constraint c_wide { disable soft len; soft len dist { 8 := 1, 64 := 3 }; }. Every iteration must also check that randomize() returns 1 and that the hard legality rules hold. Print a summary table with the expected and observed result for each scenario and explain each result using soft priority rules.",
          "starter": "class Txn;\n  rand bit [1:0]  kind;\n  rand bit [11:0] len;\n  rand bit [15:0] addr;\n  // add c_legal and c_defaults here\nendclass\n\n// add JumboTxn and WideTxn, then a testbench with a 2,000-iteration loop per scenario",
          "expectedOutcome": "A compiling testbench that prints a table showing: (a) len = 8 and addr[15:12] = 0 in every sample; (b) len = 64 and addr[15:12] = 4'hF in every sample; (c) len = 32 and addr[15:12] = 0 in every sample; (d) len = 48 and addr[15:12] = 0 in every sample; (e) len is 8 or 64 with roughly 25% 8 and 75% 64, and addr[15:12] = 0. Every scenario reports 2,000 of 2,000 successful randomizations with hard legality preserved, plus a short explanation of which priority rule decided each case.",
          "solutionOutline": "Declare c_legal and c_defaults exactly as specified. JumboTxn extends Txn and adds a differently named soft constraint c_jumbo on len; derived constraints outrank base constraints, so len becomes 48 while the base soft addr default still holds. WideTxn extends Txn and adds c_wide with disable soft len followed by soft len dist {8 := 1, 64 := 3}: disable soft discards the base soft len == 8 because it has lower priority, and the dist then yields len 8 or 64 with probability 1/4 and 3/4; addr[15:12] still follows the untouched soft default 0. In scenario (b) the inline hard constraints contradict both soft defaults, so both are discarded and the hard rules plus inline values apply. In scenario (c) the inline soft len == 32 outranks the class soft len == 8, so 32 wins while the addr soft default is not contradicted and stays 0. The testbench should check randomize() == 1 and hard legality on every iteration, accumulate counts in arrays sized 65 for len and 16 for addr[15:12], and compare observed counts with expected values with a tolerance appropriate for 2,000 samples (for example, 75% +/- 5%).",
          "rubric": [
            {
              "criterion": "Txn, JumboTxn and WideTxn compile and all five scenario loops run 2,000 iterations with randomize() returning 1 and hard legality holding",
              "weight": 25
            },
            {
              "criterion": "Observed results match the expected table for all five scenarios, including the 25/75 split in scenario (e)",
              "weight": 25
            },
            {
              "criterion": "Explanation correctly applies soft priority, hard-over-soft override and disable soft to each scenario",
              "weight": 30
            },
            {
              "criterion": "Testbench is reproducible, prints a clear expected-versus-observed table, and uses adequate sample counts",
              "weight": 20
            }
          ],
          "tool": "Any SystemVerilog simulator"
        },
        {
          "id": "constraints-advanced-lab2",
          "title": "All-different burst IDs with an array-reduction constraint",
          "prompt": "Define typedef struct { rand bit [3:0] id; rand bit [7:0] data; } beat_t; and class Burst with rand beat_t beats[4]; rand bit [3:0] ids[4]; and three named constraints: c_ids requires each ids[i] inside {[0:11]} and unique {ids}; c_sum requires ids.sum() with (int'(item)) == 22; c_map requires that for every i, beats[i].id == ids[i] and beats[i].data inside {[8'h10:8'h1F]}. In a testbench, run 2,000 randomizations with all constraints active. On every iteration check that randomize() returns 1, that the four ids are pairwise different and each is at most 11, that their sum is 22, that beats[i].id equals ids[i], and that beats[i].data lies in [8'h10:8'h1F]. Record a histogram of ids[0] over the 2,000 samples. Then call c_sum.constraint_mode(0), verify that c_sum.constraint_mode() returns 0, run another 2,000 randomizations checking the remaining invariants (not the sum), and record a second histogram of ids[0]. Re-enable c_sum, verify constraint_mode() returns 1, and confirm the sum is 22 again. Print both histograms side by side and explain why the shape of the ids[0] histogram differs between the two runs.",
          "starter": "typedef struct { rand bit [3:0] id; rand bit [7:0] data; } beat_t;\n\nclass Burst;\n  rand beat_t beats[4];\n  rand bit [3:0] ids[4];\n  // add c_ids, c_sum and c_map\nendclass\n\n// add a testbench with invariant checks, two histograms and a constraint_mode() toggle check",
          "expectedOutcome": "A compiling, self-checking testbench whose 4,000 randomizations all succeed with zero invariant failures; a printed pair of histograms for ids[0]; a verified constraint_mode() toggle returning 0 while disabled and 1 when restored; and a correct explanation that with c_sum active the marginal distribution of ids[0] is weighted by the number of valid completions of the remaining distinct ids (so it is visibly non-uniform), while with c_sum disabled the symmetry of the rules makes ids[0] approximately uniform over 0 through 11.",
          "solutionOutline": "The struct beat_t holds rand members, so declaring rand beat_t beats[4] brings all four id and data fields into the solve; no handle allocation is needed. c_ids uses foreach over ids with the range [0:11] and unique {ids}, which is legal because ids is an unpacked array of integral values. c_sum uses the array reduction sum() with (int'(item)) to avoid 4-bit width wrap; a sum of 22 is feasible for four distinct values in [0:11]. c_map uses foreach over beats and relates beats[i].id to ids[i] while bounding data. The testbench should write a check_ids task that verifies range, distinctness (for example with a 12-bit seen mask) and, when the sum constraint is enabled, sum == 22; check_map verifies beats[i].id == ids[i] and data range. Calling b.c_sum.constraint_mode(0) disables only the sum constraint, leaving c_ids and c_map active; the function form returns 0. After restoring with constraint_mode(1), the function form returns 1 and the sum check applies again. Explanation: with c_sum active, not every value of ids[0] has the same number of legal completions for the other three distinct ids summing to 22 minus ids[0], so the marginal histogram is non-uniform; with c_sum disabled, relabeling symmetry across ids[0]..ids[3] makes each of the 12 values equally likely in expectation, so the histogram is approximately flat up to random sampling variation.",
          "rubric": [
            {
              "criterion": "beat_t, Burst and the three constraints are syntactically and semantically correct, including the int' cast in the reduction",
              "weight": 25
            },
            {
              "criterion": "Invariant checks cover distinctness, range, sum, id mapping and data range with zero failures across all 4,000 randomizations",
              "weight": 25
            },
            {
              "criterion": "Both histograms are collected and the difference between the coupled and uncoupled distributions is explained correctly",
              "weight": 30
            },
            {
              "criterion": "constraint_mode() toggle is verified (0 while disabled, 1 after restoring) and the run is reproducible",
              "weight": 20
            }
          ],
          "tool": "Any SystemVerilog simulator"
        }
      ],
      "examples": [
        {
          "id": "constraints-advanced-ex1",
          "title": "Soft defaults, inline overrides and disable soft",
          "language": "systemverilog",
          "compileWith": [
            "VCS",
            "Questa",
            "Xcelium"
          ],
          "runWith": "Compile and run with any SystemVerilog simulator; print len and addr[15:12] after each randomize() call.",
          "expectedOutput": "p.randomize(): len=8, addr_hi=0; p.randomize() with hard inline override: len=16, addr_hi=0; p.randomize() with soft inline len==32: len=32, addr_hi=0; Stream randomize with disable soft: len=8/64/127 in roughly 1:4:1 ratio.",
          "notes": "Shows how a hard inline constraint discards a contradicted soft default, how an inline soft constraint outranks a class soft constraint, and how disable soft followed by soft dist widens a default into a distribution."
        }
      ],
      "references": [
        {
          "title": "IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2017,
          "clause": "Clauses 18.4–18.12",
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8299595"
        },
        {
          "title": "IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2023,
          "clause": "Clause 18",
          "kind": "standard"
        },
        {
          "title": "SystemVerilog for Verification: A Guide to Learning the Testbench Language Features",
          "authors": [
            "Chris Spear",
            "Greg Tumbush"
          ],
          "publisher": "Springer",
          "year": 2012,
          "edition": "3rd",
          "kind": "book"
        }
      ],
      "sources": [
        {
          "url": "https://ieeexplore.ieee.org/document/8299595",
          "licence": "IEEE 1800-2017 SystemVerilog standard (paraphrased; cited, not reproduced)",
          "accessed": "2026-12-31",
          "usage": "paraphrase"
        },
        {
          "url": "https://www.accellera.org/downloads/standards/systemverilog",
          "licence": "Accellera SystemVerilog standards page (linked, not quoted)",
          "accessed": "2026-12-31",
          "usage": "link"
        }
      ],
      "version": "1.0",
      "reviewStatus": "in-review",
      "lastReviewed": "2026-12-31",
      "reviewers": [
        "SiliconVerse DV Curriculum"
      ],
      "tags": [
        "constraints",
        "constrained-random",
        "systemverilog",
        "soft-constraints",
        "dist",
        "solve-before",
        "unique",
        "foreach",
        "inline-constraints",
        "constraint-mode",
        "rand-mode",
        "advanced"
      ]
    }
  },
];
