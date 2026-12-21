import type { LearningTopic } from './types';

export const rtlDesignTopics: LearningTopic[] = [
  {
    slug: 'verilog-fundamentals',
    name: 'Verilog Fundamentals',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Modules, nets and variables, blocking vs non-blocking assignments, parameters and the synthesizable subset of Verilog.',
    keyConcepts: ['module and ports', 'wire vs reg', 'blocking vs non-blocking', 'parameters', 'generate blocks'],
    body: `## Overview

Verilog describes digital hardware as a set of modules connected by nets. Every synthesizable construct maps to gates, flip-flops or wires — thinking in hardware (parallel logic) rather than in software (sequential statements) is the key skill.

## Core building blocks

- \`module\` with \`input\` / \`output\` ports (use \`logic\` in SystemVerilog, \`wire\`/\`reg\` in classic Verilog).
- \`always @(posedge clk)\` describes sequential logic — use **non-blocking** assignments (\`<=\`).
- \`always @(*)\` (or \`always_comb\`) describes combinational logic — use **blocking** assignments (\`=\`).
- \`parameter\` and \`localparam\` make widths and constants reusable.
- \`generate for\` builds repeated structures like register files or adder stages.

## Example — synchronous counter with enable

~~~verilog
module counter #(
  parameter int WIDTH = 8
) (
  input  logic             clk,
  input  logic             rst_n,
  input  logic             en,
  output logic [WIDTH-1:0] count
);
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n)     count <= '0;
    else if (en)    count <= count + 1'b1;
  end
endmodule
~~~

## Rules of thumb

- Non-blocking (\`<=\`) in sequential blocks; blocking (\`=\`) in combinational blocks. Never mix them carelessly.
- Keep next-state logic separate from the state register for readable FSMs and pipelines.
- Size every literal (\`8'd10\`, not \`10\`) to avoid width-mismatch warnings.
- Use \`default_nettype none\` to catch implicit nets.

## Common pitfalls

- Blocking assignments in clocked blocks infer the wrong hardware or create simulation races.
- Incomplete assignments in combinational blocks infer latches.
- Port width mismatches silently truncate or zero-extend values.

## Interview check

- Why must sequential logic use non-blocking assignments?
- How does a latch get inferred accidentally?
- What is the difference between \`parameter\` and \`localparam\`?
`,
  },
  {
    slug: 'fsm-design',
    name: 'FSM Design',
    difficulty: 'beginner',
    estimatedMinutes: 18,
    summary: 'Moore vs Mealy machines, state encoding choices, two/three-process coding styles and safe state recovery.',
    keyConcepts: ['Moore vs Mealy', 'state encoding', 'three-process FSM', 'next-state logic', 'default state recovery'],
    body: `## Overview

A finite state machine (FSM) has a state register and combinational logic computing the next state and outputs from the current state and inputs. FSMs are the backbone of protocol controllers and sequencers in RTL.

## Moore vs Mealy

| | Moore | Mealy |
|---|---|---|
| Outputs depend on | current state only | current state **and** inputs |
| Output timing | synchronous to state register | can react combinationally to input changes |
| Glitches | none from inputs | possible combinational glitches |

## Three-process style (recommended)

~~~verilog
typedef enum logic [1:0] { S_IDLE, S_LOAD, S_RUN, S_DONE } state_t;
state_t state, next_state;

// 1. State register
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n) state <= S_IDLE;
  else        state <= next_state;
end

// 2. Next-state logic
always_comb begin
  next_state = state;
  case (state)
    S_IDLE: if (start) next_state = S_LOAD;
    S_LOAD: next_state = S_RUN;
    S_RUN:  if (last)  next_state = S_DONE;
    S_DONE: next_state = S_IDLE;
    default: next_state = S_IDLE;   // recover from illegal encodings
  endcase
end

// 3. Outputs (registered or Moore)
assign busy = (state != S_IDLE);
~~~

## Encoding choices

- **Binary** — smallest register count, more next-state logic.
- **One-hot** — one flip-flop per state, shallow logic, natural for FPGAs (LUT-based).
- **Gray** — one bit changes per transition; useful for CDC passes, not general FSMs.

## Common pitfalls

- Missing \`default\` branch leaves next-state unassigned → latch.
- Unreachable states without a recovery path.
- Timing outputs in the case statement as Mealy outputs when a registered output is expected.

## Interview check

- Compare Moore and Mealy FSMs with an example.
- Why does the three-process FSM style improve readability?
- How would you recover from an illegal state?
`,
  },
  {
    slug: 'clock-domain-crossing',
    name: 'Clock Domain Crossing',
    difficulty: 'intermediate',
    estimatedMinutes: 22,
    summary: 'Passing data safely between unrelated clock domains: two-flop synchronizers, handshakes and async FIFOs.',
    keyConcepts: ['metastability', 'two-flop synchronizer', 'handshake', 'async FIFO with Gray pointers', 'CDC constraints'],
    body: `## Overview

When a signal generated in one clock domain is sampled by another asynchronous clock, the first flop can go metastable if the input changes near the sampling edge. CDC design makes the probability of failure negligible and keeps multi-bit data coherent.

## Techniques

- **Single-bit control** — two-flop synchronizer (never one flop, never combinational logic before the first flop).
  ~~~verilog
  always_ff @(posedge dst_clk or negedge dst_rst_n) begin
    if (!dst_rst_n) {sync_b, sync_a} <= 2'b00;
    else            {sync_b, sync_a} <= {sync_a, src_signal};
  end
  ~~~
- **Pulse crossing** — toggle synchronizer: flip a level in the source domain, synchronize the level, XOR in the destination to recover a one-cycle pulse.
- **Multi-bit data** — never synchronize a bus bit-by-bit. Use:
  - **Handshake**: hold data stable, send a synchronized request/valid, receive synchronized acknowledge.
  - **Async FIFO**: dual-port memory with Gray-coded read/write pointers synchronized across domains; coherent data by construction.
- **Constraints** — mark synchronizer flops (\`set_async_reg\` / \`ASYNC_REG\`) and define \`set_max_delay -datapath_only\` (or false path between the two synchronizer flops depending on flow) plus max skew constraints for Gray pointers.

## Async FIFO pointers (Gray code)

~~~verilog
// Binary pointer for memory addressing, Gray pointer for crossing
assign wptr_gray = (wptr_bin >> 1) ^ wptr_bin;
// Synchronize wptr_gray into read domain with 2 flops, then convert back:
assign wptr_bin_sync = gray2bin(wptr_gray_sync);
~~~

## Common pitfalls

- Synchronizing a multi-bit bus directly — different bits may resolve in different cycles.
- Putting combinational logic between the source flop and the synchronizer (glitches get sampled).
- Reconverging multiple synchronized signals that must remain coherent.
- Forgetting reset synchronization on the destination side.

## Interview check

- Why does a two-flop synchronizer reduce metastability failures?
- How do you safely cross a 32-bit counter value?
- Why are Gray-coded pointers used in an asynchronous FIFO?
`,
  },
  {
    slug: 'pipelining-retiming',
    name: 'Pipelining & Retiming',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Trading latency for throughput by inserting registers, balancing stage delays, and using retiming to move registers across logic.',
    keyConcepts: ['latency vs throughput', 'pipeline registers', 'valid/ready handshake', 'retiming', 'useful skew'],
    body: `## Overview

Pipelining splits a long combinational path into shorter stages separated by registers. Each stage runs at a higher clock frequency, so **throughput** increases while **latency** (in cycles) grows by the number of added stages.

## Key principle

The clock period is set by the **slowest stage**, so adding a register in the middle of a balanced path helps only if every stage is balanced:

~~~verilog
// 3-stage pipeline with valid propagation
always_ff @(posedge clk) begin
  if (rst) begin
    v1 <= 0; v2 <= 0; v3 <= 0;
  end else begin
    v1 <= in_valid;          // stage 1
    v2 <= v1;                // stage 2
    v3 <= v2;                // stage 3
    s1_data <= in_data;      // stage 1 logic
    s2_data <= f(s1_data);   // stage 2 logic
    out_data <= g(s2_data);  // stage 3 logic
  end
end
assign out_valid = v3;
~~~

## Pipeline details that cause bugs

- **Valid/data alignment** — valid, parity, sideband and reset must be delayed by the same number of stages as the data.
- **Stalls and backpressure** — use valid/ready handshakes or a skid buffer when downstream can stall.
- **Hazards** — data forwarding and hazard detection are needed in processors.
- **Reset** — every pipeline register must be reset, otherwise Xs propagate and hide bugs.

## Retiming

Retiming moves existing registers across combinational logic (forward or backward) without changing overall latency at the boundary, balancing stage delays. Synthesis and P&R tools can retime automatically; RTL designers can also do **manual retiming** by moving \`f(x)\` before a register or delaying inputs by one cycle. **Useful skew** is another technique that deliberately shifts clock arrival to borrow time from a neighbouring stage.

## Common pitfalls

- Adding many stages that are unevenly loaded — frequency barely improves.
- Forgetting valid/sideband pipeline alignment (causes intermittent wrong data).
- Retiming logic across a module boundary or reset that changes observable cycle behaviour; always verify with equivalence checking.

## Interview check

- How do latency and throughput change when you add pipeline stages?
- What is retiming and what invariant must it preserve?
- How do you propagate stalls through a valid/ready pipeline?
`,
  },
  {
    slug: 'low-power-rtl',
    name: 'Low Power RTL',
    difficulty: 'advanced',
    estimatedMinutes: 18,
    summary: 'RTL techniques that reduce dynamic and leakage power: clock gating, operand isolation, enable coding and multi-Vt awareness.',
    keyConcepts: ['dynamic vs leakage', 'clock gating', 'operand isolation', 'data gating', 'multi-Vt cells'],
    body: `## Overview

Power has two components:

- **Dynamic power** ∝ α · C · V² · f (switching activity, capacitance, voltage, frequency).
- **Leakage power** — static current that flows even when idle; grows with smaller nodes and higher temperature.

RTL can directly reduce switching activity and give synthesis tools the enables they need to infer clock gating.

## RTL techniques

1. **Enable-based clock gating (ICG inference)** — write registers with an explicit enable; synthesis replaces mux feedback with an integrated clock-gating cell.
   ~~~verilog
   always_ff @(posedge clk) begin
     if (en) data_q <= data_d;   // synthesis can infer an ICG on data_q
   end
   ~~~
2. **Operand isolation** — block inputs to large combinational blocks (multipliers, ALUs) when their output isn't used:
   ~~~verilog
   assign mul_a = op_valid ? a : '0;
   assign mul_b = op_valid ? b : '0;
   ~~~
3. **Data gating** — avoid unnecessary toggling of wide buses by gating or zeroing when idle.
4. **FIFO / memory access reduction** — read enables and bank selects so only needed banks toggle.
5. **Multi-Vt** — non-critical paths use high-Vt cells (low leakage), critical paths use low-Vt cells. RTL can guide this via timing constraints or \`set_vt\` attributes.
6. **Power gating & retention** — shut off whole regions with isolation and retention registers (see the Low Power Verification domain).

## Verification impact

- Clock-gated designs need correct enable timing and latched ICG cells; glitchy combinational clock gates are forbidden.
- Simulation must reflect gated clocks (usually via the ICG model) and power-aware checks where applicable.

## Common pitfalls

- Manual \`assign gclk = clk & en;\` — glitch-prone; use library ICG cells or infer them.
- Gating enables that depend on the register's own output in a way that changes functional behaviour.
- Isolating operands but forgetting that the gating logic itself adds delay on the critical path.

## Interview check

- How does RTL code influence clock-gating insertion?
- What is operand isolation and when does it help?
- Why is leakage power a bigger concern at advanced nodes?
`,
  },
  {
    slug: 'synthesis-constraints',
    name: 'Synthesis & Constraints',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'How RTL becomes gates and how SDC constraints define clocks, I/O timing and exceptions for synthesis and STA.',
    keyConcepts: ['synthesis flow', 'synthesizable subset', 'SDC clocks', 'input/output delay', 'false and multicycle paths'],
    body: `## Overview

Logic synthesis translates RTL into a gate-level netlist for a target library. Constraints (typically SDC — Synopsys Design Constraints) tell the tool what timing the hardware must meet. Garbage constraints produce either failing silicon or wasted area and power.

## Synthesis flow

1. **Analyze / elaborate** — parse RTL, resolve parameters, build generic logic.
2. **Link** — resolve references to libraries and sub-modules.
3. **Compile / optimize** — map to library cells, optimize for timing, area and power.
4. **Report & export** — timing, area, QoR; write netlist + SDC for P&R.

Only a synthesizable subset is allowed: no delays (\`#\`), no initial blocks for ASIC (except ROM inference), no simulation-only system tasks, no dynamic classes/queues.

## Essential SDC

~~~tcl
create_clock -name clk -period 2.0 [get_ports clk]
set_clock_uncertainty 0.1 [get_clocks clk]

# Boundary timing for block-level synthesis
set_input_delay  0.4 -clock clk [remove_from_collection [all_inputs] [get_ports clk]]
set_output_delay 0.4 -clock clk [all_outputs]

# Environment
set_driving_cell -lib_cell INVX1 [all_inputs]
set_load 0.05 [all_outputs]

# Exceptions (use sparingly and document why)
set_false_path -from [get_ports async_rst_n]
set_multicycle_path 2 -setup -from [get_clocks clk_slow] -to [get_clocks clk]
~~~

## Common pitfalls

- No clock defined or wrong period — every timing number is then meaningless.
- Using \`set_false_path\` to silence violations that are real bugs (CDC, reset deassertion).
- Multicycle constraints without matching \`-hold\` adjustment.
- Synthesizing non-synthesizable constructs and relying on error-tolerance options.

## Interview check

- What are the main steps of logic synthesis?
- Why do you need input/output delay constraints at block boundaries?
- When is a multicycle path constraint legitimate?
`,
  },
];
