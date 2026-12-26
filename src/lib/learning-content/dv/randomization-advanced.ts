export const dvRandomizationAdvancedTopics: LearningTopic[] = [
  {
    slug: 'randomization-advanced',
    name: 'Advanced Randomization',
    difficulty: 'intermediate',
    estimatedMinutes: 34,
    summary: 'Master constrained-random verification: solve-before, soft constraints, random stability, constraint_mode, and seed management for reproducible testbenches.',
    keyConcepts: [
      'solve ... before for ordering dependent variables',
      'soft vs hard constraints and constraint_mode(0)',
      'random stability and seeding (+ntb_random_seed, srand)',
      'inline constraints with { } and pre_randomize() hooks',
      'randc vs rand and cyclic behavior',
      'per-object randomisation vs shared RNG',
      'common pitfalls: ignoring randomize() return value, boundary values in dist'
    ],
    body: `## Overview

Constrained-random verification (CRV) replaces hand-written testbenches with a solver that generates legal, varied stimulus from a seed. This lesson covers everything from \`rand\` / \`randc\` and constraint operators to probability control with \`dist\` and \`solve ... before\`, plus layered stimulus using inline constraints, soft constraints and \`constraint_mode()\`.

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
- **\`pre_randomize()\`** / **\`post_randomize()\`** hooks run before/after the solver; use them to compute non-random derived fields or fix up state.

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

### \`solve ... before\` — Ordering Matters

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

### Layering stimulus without editing the class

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

3. **\`constraint_mode(0)\` / \`rand_mode(0)\`** to disable a named constraint or a field's randomisation at runtime.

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

**A:** \`rand\` chooses any valid value each time (uniform over the solution set). \`randc\` cycles through all values in a random order before repeating — useful for unique IDs or round-robin ports.

**Q2. What does \`solve a before b\` do?**

**A:** It orders the solving process so \`a\` is chosen first and \`b\` is solved conditionally afterwards, producing the expected distribution when \`b\`'s range depends on \`a\`. Without it, the solver may bias the distribution.

**Q3. Difference between \`:=\` and \`:/\` in \`dist\`?**

**A:** \`v := w\` assigns weight \`w\` to that specific value (or uniformly to a range item as a whole); \`[lo:hi] :/ w\` splits weight \`w\` equally among all values in the range. So \`:= 10\` on a 16-value range makes each value 10× more likely than \`:/ 10\` would.

**Q4. How do you inject errors while keeping base constraints intact?**

**A:** Use \`soft\` constraints for defaults and override them in \`randomize() with {...}\`, override \`constraint_mode(0)\` on a named error-related constraint, or derive an error class. Keep error knobs as \`rand\` fields so error injection is itself randomised.

**Q5. Why did my \`randomize()\` return 0?**

**A:** The constraints are contradictory for the given call (including inline constraints). Common causes: inline constraints conflicting with a hard \`==\` constraint, an empty \`inside\` intersection, or \`foreach\` on an array whose size is fixed by another constraint.

**Q6. What are \`pre_randomize()\` and \`post_randomize()\` used for?**

**A:** They are automatic callbacks around the solver. \`pre_randomize()\` can adjust state before solving; \`post_randomize()\` computes derived fields (checksums, parity, addresses) that should not be random themselves.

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