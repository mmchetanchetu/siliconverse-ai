import type { LearningTopic } from './types';

export const fpgaTopics: LearningTopic[] = [
  {
    slug: 'fpga-architecture',
    name: 'FPGA Architecture',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'What is inside an FPGA: configurable logic blocks, lookup tables, flip-flops, DSP slices, block RAM, routing and I/O resources.',
    keyConcepts: ['LUTs and flip-flops', 'CLB / slices', 'BRAM', 'DSP slices', 'routing and I/O'],
    body: `## Overview

A field-programmable gate array is a sea of configurable logic and routing whose function is defined by a configuration bitstream loaded at power-up. Unlike an ASIC, the same silicon can implement any digital design that fits its resources.

## Core resources

| Resource | What it does |
|---|---|
| **LUT** (look-up table) | Implements any Boolean function of its inputs (typically 4–6 inputs) via a small SRAM |
| **Flip-flops** | Register LUT outputs (often 1–2 FFs per LUT in a logic slice) |
| **Carry chain** | Dedicated fast carry logic for adders/counters inside slices |
| **Block RAM (BRAM)** | Dedicated on-chip memory blocks (typically 18–36 Kb, dual-port) |
| **DSP slices** | Hardened multiply-accumulate units (e.g., 18×25 or 27×18 multipliers + accumulator) |
| **I/O blocks** | Configurable pin drivers/receivers with SERDES, IDELAY/ODELAY and voltage standards |
| **Clock management** | PLL / MMCM tiles for frequency synthesis, deskew and jitter filtering |
| **Hard IP** | PCIe, Ethernet MAC, memory controllers, transceivers |

## Routing and configuration

- The routing fabric is made of switch boxes and connection boxes controlled by configuration SRAM bits.
- Because routing is fixed on silicon, delays are predictable after place & route but differ from ASIC wires; timing closure depends heavily on placement.
- Configuration memory is volatile — most FPGAs load the bitstream from external flash on boot.

## Common pitfalls

- Treating an FPGA like an ASIC and expecting free latches or custom analog structures.
- Forgetting that BRAM/DSP are fixed resources — excessive widths can waste them.
- Ignoring dedicated clock routing resources and using general fabric for clocks (causes skew/DRC issues).

## Interview check

- How does a LUT implement an arbitrary Boolean function?
- What are the advantages of using DSP slices and BRAM instead of LUT fabric?
- Why are FPGAs well suited to pipelined designs?
`,
  },
  {
    slug: 'synthesis-flow',
    name: 'Synthesis Flow',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'From RTL to a programmed FPGA: synthesis, constraints, place and route, bitstream generation and timing reports.',
    keyConcepts: ['RTL to netlist', 'XDC constraints', 'place and route', 'bitstream', 'reports and warnings'],
    body: `## Overview

The FPGA implementation flow turns RTL into a configuration bitstream through synthesis, mapping to LUTs/FFs/DSP/BRAM, placement, routing and static timing analysis.

## Typical Vivado flow

~~~bash
# 1. Read sources and constraints
read_verilog rtl/top.v
read_xdc constraints/top.xdc

# 2. Synthesize RTL to a device netlist
synth_design -top top -part xc7a100tcsg324-1

# 3. Implement: place, optimize, route
opt_design
place_design
phys_opt_design
route_design

# 4. Timing and utilization reports
report_timing_summary
report_utilization
report_drc

# 5. Bitstream
write_bitstream -force top.bit
~~~

Quartus and other tools follow the same conceptual flow (analysis & synthesis → fitter/place & route → assembler → timing analyzer).

## Constraints (XDC/SDC)

- \`create_clock\` for every clock input; \`create_generated_clock\` for MMCM/PLL outputs if needed.
- \`set_input_delay\` / \`set_output_delay\` relative to clocks for I/O timing.
- \`set_false_path\` and \`set_max_delay\` for CDC and configuration paths, with justification.
- Pin assignments (\`PACKAGE_PIN\`, \`IOSTANDARD\`) and clock region constraints.

## Reading results

- Check for latches inferred, unintended clock gating, unconnected or optimized-away logic.
- Utilization (LUT, FF, BRAM, DSP) vs device capacity.
- WNS/TNS and hold violations after route; check all clocks are constrained.

## Common pitfalls

- Missing clock constraints → timing analysis silently ignores paths.
- Ignoring synthesis warnings about width mismatches or combinational loops.
- Long combinational paths that meet synthesis estimates but fail after routing.

## Interview check

- List the main steps of the FPGA implementation flow.
- Why must every clock be constrained before timing analysis?
- What happens between synthesis and route?

`,
  },
  {
    slug: 'timing-closure',
    name: 'Timing Closure',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Meeting timing in an FPGA: reading timing reports, constraining clocks and I/O correctly, pipelining and handling CDC.',
    keyConcepts: ['setup and hold in FPGA', 'XDC timing constraints', 'timing report analysis', 'pipelining and retiming', 'CDC constraints'],
    body: `## Overview

Timing closure means meeting setup and hold on every path at the target clock frequency. In FPGAs routing delays dominate, so coding style, placement and constraints all matter.

## Reading a timing report

~~~text
Slack (VIOLATED) : -1.245ns
  Source:       data_reg[3]/C
  Destination:  pipe_reg[0]/D
  Path Group:   clk_fast
  Logic Levels: 14 (LUT6=9, CARRY4=3, MUXF7=2)
  Data Path Delay: 10.482ns (logic 4.1ns, route 6.4ns)
~~~

- Negative slack on setup → reduce logic levels, add pipeline stages, or relax/verify the clock constraint.
- Negative hold → usually clock skew/CDC or I/O constraints; fix with placement/constraints, not by slowing the clock.
- **High logic levels / route delay** → consider retiming, pipelining, or floorplanning (Pblocks) to keep related logic close.

## Tools for closure

1. **Constraints hygiene** — every clock defined; generate clocks for MMCMs; I/O delays set; false paths only where justified.
2. **Pipelining** — insert registers in long combinational paths and along DSP/BRAM boundaries.
3. **Retiming** — move registers across logic (manual or tool option) to balance stages.
4. **Floorplanning** — Pblocks, LOC constraints and hierarchy placement to shorten critical routes.
5. **Clock domain crossings** — synchronizers with \`set_max_delay\`/\`set_false_path\` (datapath only) and \`ASYNC_REG\` attributes.
6. **Multi-cycle paths** — \`set_multicycle_path\` for slow enables (e.g., every 4th cycle) with matching hold adjustment.

## Common pitfalls

- Slapping \`set_false_path\` on violating paths to "close" timing — hides real bugs and CDC failures.
- Ignoring unconstrained paths (check \`report_timing_summary\` for "no_clock" / "unconstrained").
- Pipelining changes latency — testbench and control logic must account for it.

## Interview check

- How do you approach a failing setup path in an FPGA?
- When is a multicycle path constraint legitimate?
- Why is hold usually not fixed by lowering the clock frequency?

`,
  },
  {
    slug: 'ip-cores-interfaces',
    name: 'IP Cores & Interfaces',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Reusing soft and hard IP blocks and connecting them with standard on-chip interfaces such as AXI, AXI-Stream, APB and Wishbone.',
    keyConcepts: ['soft vs hard IP', 'AXI4 / AXI-Lite / AXI-Stream', 'APB and AHB', 'Wishbone', 'integration and verification'],
    body: `## Overview

Modern FPGAs and SoCs are assembled from intellectual property (IP) cores — from vendor catalogs, third parties or in-house — connected through standard interfaces. Knowing the bus protocols is essential for integration.

## Types of IP

- **Soft IP** — synthesizable RTL delivered as source or netlist (e.g., a UART, AXI interconnect, FIR filter). Portable across devices.
- **Hard IP** — fixed silicon blocks inside the FPGA/SoC (PCIe, Ethernet, transceivers, PLL, memory controllers). Higher performance, fixed location and configuration.
- **Firm IP** — pre-optimized netlists mapped to specific device primitives.

## Common interfaces

| Interface | Characteristics | Typical use |
|---|---|---|
| **AXI4** | Memory-mapped, bursts, separate channels, outstanding transactions, IDs | High-bandwidth data between masters and memories |
| **AXI4-Lite** | Single-beat memory-mapped, simple handshake | Control/status registers |
| **AXI4-Stream** | Address-less stream with \`TVALID\`/\`TREADY\` + optional \`TLAST\`, \`TKEEP\` | Streaming data (DSP chains, video) |
| **APB** | Simple two-phase (SETUP/ACCESS), low bandwidth | Peripheral registers |
| **AHB** | Pipelined bus, shared address/data | Legacy microcontroller buses |
| **Wishbone** | Open-source, simple request/ack | Open-source cores |

## AXI read/write channels

| Channel | Signals (main) | Function |
|---|---|---|
| AW | AWADDR, AWLEN, AWVALID, AWREADY | Write address |
| W | WDATA, WSTRB, WLAST, WVALID, WREADY | Write data |
| B | BRESP, BVALID, BREADY | Write response |
| AR | ARADDR, ARLEN, ARVALID, ARREADY | Read address |
| R | RDATA, RRESP, RLAST, RVALID, RREADY | Read data |

Handshake rule: sender asserts VALID and holds payload stable; receiver asserts READY; transfer occurs when both are high on a clock edge.

## Integration checklist

- Clock and reset connections (synchronous vs async reset, clock-domain crossings).
- Address map uniqueness and alignment; interconnect arbitration and ID widths.
- Interrupt wiring and test/DFT hooks.
- Verify with VIP/BFMs: protocol assertions, random backpressure, error responses.

## Common pitfalls

- Mixing AXI4 and AXI-Lite handshakes/signals (e.g., expecting bursts on Lite).
- Connecting AXI-Stream components with mismatched \`TDATA\` widths or missing \`TLAST\`.
- Ignoring reset sequencing across IP blocks or holding one in reset.

## Interview check

- What are the five AXI channels and their handshake signals?
- When would you use AXI-Lite instead of full AXI4?
- What is the difference between soft IP and hard IP?
`,
  },
];
