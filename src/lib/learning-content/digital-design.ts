import type { LearningTopic } from './types';

export const digitalDesignTopics: LearningTopic[] = [
  {
    slug: 'boolean-logic',
    name: 'Boolean Logic',
    difficulty: 'beginner',
    estimatedMinutes: 14,
    summary: 'Boolean algebra, truth tables, Karnaugh maps and gate-level simplification — the mathematical foundation of digital circuits.',
    keyConcepts: ['Boolean algebra', "De Morgan's laws", 'truth tables', 'Karnaugh maps', 'SOP / POS and hazards'],
    body: `## Overview

Boolean logic describes circuits that operate on binary values using AND, OR and NOT. Any combinational function can be expressed as a truth table, then simplified into gates.

## Key identities

- **Commutative/associative/distributive** laws behave like ordinary algebra.
- **De Morgan's laws**: \`¬(A · B) = ¬A + ¬B\` and \`¬(A + B) = ¬A · ¬B\` — convert between AND/OR forms (NAND/NOR are universal gates).
- **Consensus / absorption**: \`A + A·B = A\`, \`A + ¬A·B = A + B\`.
- **XOR**: \`A ⊕ B = A·¬B + ¬A·B\` — true when inputs differ (sum bit of a half adder).

## Simplification with K-maps

For 3–4 variables, plot 1s on a Gray-coded grid and group adjacent 1s in powers of two; each group becomes a product term.

~~~text
F(A,B,C) = Σm(1,3,5,7)  ->  K-map groups all four minterms in one pair of rows
            = C          (independent of A and B)
SOP form:  F = A·B + ¬A·C + B·¬C  (for a less trivial example, group the 1s and read literals)
~~~

## Forms and hazards

- **SOP** (sum of products) and **POS** (product of sums) map naturally to two-level AND-OR or OR-AND logic.
- **Static hazards** — glitches when a single input change crosses two paths with different delays (e.g., \`A·B + ¬A·C\` when \`B = C = 1\`). Add a consensus term to remove the hazard.
- **Don't-care conditions** (inputs that never occur) can be used as 1 or 0 to shrink logic.

## Common pitfalls

- Grouping K-map cells in non-power-of-two groups or diagonally.
- Forgetting to check every variable in a group's literals.
- Ignoring hazards in asynchronous or clock-gating logic.

## Interview check

- Simplify \`A·B + A·¬B + ¬A·B\` and explain the steps.
- State De Morgan's laws and why NAND is a universal gate.
- What causes a static hazard and how do you remove it?
`,
  },
  {
    slug: 'combinational-circuits',
    name: 'Combinational Circuits',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Building blocks with no memory: adders, multiplexers, decoders, comparators and ALUs, plus their timing and glitch behaviour.',
    keyConcepts: ['adders and carry lookahead', 'multiplexers', 'decoders / encoders', 'comparators', 'propagation delay and glitches'],
    body: `## Overview

Combinational circuits produce outputs that depend only on current inputs. The core building blocks are adders, multiplexers, decoders, comparators and shifter/ALU structures, combined to implement datapaths.

## Common blocks

| Block | Function | Notes |
|---|---|---|
| Half / full adder | sum and carry of 2–3 bits | ripple carry is simple but slow (\`O(n)\` critical path) |
| Carry-lookahead adder (CLA) | computes carries in parallel | faster, more area |
| Multiplexer (MUX) | selects 1 of \`2^n\` inputs | implements logic functions directly; \`sel\` is a critical path |
| Decoder | asserts one of \`2^n\` outputs per code | used for select lines, address decode |
| Encoder / priority encoder | inverse of decoder | finds highest-priority request |
| Comparator | equality and magnitude compare | built from XNOR + carry chain / subtractor |
| ALU | ADD, SUB, AND, OR, shift, compare | MUX selects result by opcode |

## Example — 4:1 MUX in SystemVerilog

~~~verilog
module mux4 #(parameter int W = 8) (
  input  logic [W-1:0] d0, d1, d2, d3,
  input  logic [1:0]   sel,
  output logic [W-1:0] y
);
  always_comb begin
    unique case (sel)
      2'd0: y = d0;
      2'd1: y = d1;
      2'd2: y = d2;
      default: y = d3;
    endcase
  end
endmodule
~~~

## Timing and glitches

- The **critical path** is the longest combinational delay between registers; it sets the maximum clock frequency.
- Different path delays through combinational logic cause **glitches** when inputs change; synchronous design samples after settling.
- Ripple-carry adders trade speed for area; carry-lookahead and prefix adders trade area for speed.

## Common pitfalls

- Incomplete \`case\` / \`if\` in combinational blocks infers latches.
- Ignoring the select-to-output delay of wide MUX trees in timing-critical paths.
- Using combinational feedback (creates oscillation / latches).

## Interview check

- Compare ripple-carry and carry-lookahead adders.
- How would you implement an XOR using a 2:1 MUX?
- Why can combinational circuits produce glitches, and why doesn't synchronous logic care?
`,
  },
  {
    slug: 'sequential-circuits',
    name: 'Sequential Circuits',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Latches, flip-flops and registers: how state is stored, setup and hold requirements, resets and clock enables.',
    keyConcepts: ['latches vs flip-flops', 'setup and hold time', 'synchronous vs asynchronous reset', 'clock enable', 'metastability'],
    body: `## Overview

Sequential circuits have memory: their outputs depend on current inputs **and** stored state. Edge-triggered D flip-flops are the standard storage element in synchronous digital design; latches are level-sensitive and usually avoided except in specific structures (ICGs, retiming).

## Flip-flop timing

- **Setup time (\`t_su\`)** — data must be stable before the active clock edge.
- **Hold time (\`t_h\`)** — data must remain stable after the active clock edge.
- **Clock-to-Q (\`t_cq\`)** — delay from clock edge to output change.
- Violating setup/hold can make the flip-flop **metastable** (output neither 0 nor 1 for an unbounded time).

## Reset styles

~~~verilog
// Asynchronous active-low reset
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n) q <= '0;
  else        q <= d;
end

// Synchronous active-high reset
always_ff @(posedge clk) begin
  if (rst) q <= '0;
  else     q <= d;
end
~~~

- **Asynchronous reset** works even without a clock, but deassertion near a clock edge can cause recovery/removal violations — synchronize reset release.
- **Synchronous reset** is easier to time and test, but requires a running clock.
- **Clock enable** (\`if (en) q <= d;\`) maps to mux feedback or an integrated clock gate (ICG) — preferred for power.

## Common pitfalls

- Using latches unintentionally in combinational logic; they create timing loops and hard-to-debug races.
- Mixing asynchronous assert with synchronous deassert without a reset synchronizer.
- Driving the same flop from two always blocks (multi-driver).

## Interview check

- What is the difference between a latch and a flip-flop?
- Explain setup and hold time with a timing diagram.
- When would you choose asynchronous vs synchronous reset?
`,
  },
  {
    slug: 'counters-shift-registers',
    name: 'Counters & Shift Registers',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Binary, ring, Johnson and LFSR counters plus shift register variants — classic sequential building blocks and their applications.',
    keyConcepts: ['up/down and gray counters', 'ring and Johnson counters', 'LFSR', 'SISO / SIPO / PISO', 'clock division'],
    body: `## Overview

Counters and shift registers are simple sequential blocks reused everywhere: frequency dividers, timers, address generators, pseudo-random sequence generators, serializers and deserializers.

## Counters

- **Binary up/down counter** — \`count <= count + (up ? 1 : -1);\` — wraps naturally; \`N\` bits divide the clock by \`2^N\`.
- **Gray counter** — only one bit changes per step; used when passing counts across clock domains.
- **Ring counter** — one-hot shift register with feedback of the last bit; \`N\` states for \`N\` flops, low decode cost.
- **Johnson counter** — twisted ring counter with inverted feedback; \`2N\` states for \`N\` flops.
- **LFSR (Linear Feedback Shift Register)** — XOR taps on a shift register produce a maximal-length pseudo-random sequence of \`2^N − 1\` states.

~~~verilog
// 4-bit LFSR, maximal length (x^4 + x^3 + 1)
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n)       lfsr <= 4'b0001;   // non-zero seed!
  else              lfsr <= {lfsr[2:0], lfsr[3] ^ lfsr[2]};
end
~~~

## Shift registers

| Type | Function |
|---|---|
| SISO | Serial in, serial out — delay line |
| SIPO | Serial in, parallel out — deserializer |
| PISO | Parallel in, serial out — serializer |
| Bidirectional | Shifts left/right based on control |

## Common pitfalls

- LFSR seeded with all zeros — XOR feedback keeps it locked at zero forever.
- Using binary (multi-bit) counts directly across clock domains instead of Gray code or a handshake.
- Forgetting reset/init for ring counters (otherwise they start with illegal states).

## Interview check

- How many states does an N-bit Johnson counter have?
- Why does an LFSR lock up at zero?
- How do you build a divide-by-5 clock from a counter?
`,
  },
];
