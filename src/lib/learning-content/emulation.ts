import type { LearningTopic } from './types';

export const emulationTopics: LearningTopic[] = [
  {
    slug: 'emulator-architecture',
    name: 'Emulator Architecture',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'How hardware emulators work: custom ASIC/FPGA-based arrays, compile and partition flow, co-emulation transactors and where they fit.',
    keyConcepts: ['emulator vs simulator vs prototype', 'compile and partition', 'co-emulation transactors', 'debug visibility', 'use cases'],
    body: `## Overview

Hardware emulators are dedicated systems (custom emulation ASICs or large FPGA arrays) that implement a design's synthesizable logic so billions of clock cycles run per second — millions of times faster than software simulation, though slower than real silicon.

| Platform | Speed | Typical use |
|---|---|---|
| Software simulator | Hz–kHz | Block verification, UVM, deep debug |
| Emulator | ~0.5–5 MHz | Full-chip validation, firmware bring-up, regressions |
| FPGA prototype | ~10–100 MHz | Software development, early system validation |
| Silicon | GHz | Final validation, production |

## Architecture and flow

- **Compile** — synthesizable RTL is compiled to the emulator's logic elements (FPGA synthesis + emulator mapping). This takes hours for large SoCs.
- **Partition** — the design is cut across multiple devices, ideally at register boundaries, to minimise inter-chip I/O pins and preserve timing.
- **Place & route / image generation** — maps partitions onto devices and produces the emulator image.
- **Runtime** — the host controls the emulator; testbench components run on host CPU communicating via transactors (SCE-MI, DPI-C, PSL) or PCIe/Ethernet.

## Co-emulation and use cases

- **Co-emulation** — HDL testbench or software on host drives synthesizable DUT in the emulator through speed adapters/transactors.
- **Software bring-up** — boot firmware/OS on the emulated SoC before silicon.
- **Long tests** — networking, storage, boot flows, stress regressions that are too slow in simulation.
- **Hybrid** — simulation for one subsystem, emulation for the rest.

## Common pitfalls

- Assuming UVM classes run directly on the emulator — dynamic testbench code must be synthesizable or run on the host.
- Poor partitioning causing pin bottlenecks or timing failures between devices.
- Limited debug probes: plan visibility before the multi-hour compile, not after.
- Treating emulator results as cycle-exact compared to RTL simulation for every construct.

## Interview check

- How does an emulator differ from an FPGA prototype and a simulator?
- What is partitioning and why is it needed?
- When would you choose emulation over simulation for a regression?
`,
  },
  {
    slug: 'fpga-prototyping',
    name: 'FPGA Prototyping',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Mapping a large SoC onto FPGA prototypes: RTL changes for FPGA, partitioning across devices, pin multiplexing, clocks and bring-up.',
    keyConcepts: ['RTL for FPGA prototyping', 'multi-FPGA partitioning', 'pin muxing and I/O', 'clock generation on FPGA', 'memory models and bring-up'],
    body: `## Overview

FPGA prototyping maps an ASIC/SoC design onto one or more FPGAs to run near-real-time workloads for software development, system validation and early customer demos. It trades emulator-like debug for speeds of tens of MHz.

## Converting RTL for an FPGA prototype

- **Memories** — large register files/SRAMs infer from FPGA BRAM/URAM or use vendor memory compilers; ASIC-specific memory wrappers are replaced by FPGA-friendly models.
- **Clocks** — PLL/MMCM tiles generate clocks; ASIC clock-gating cells (ICGs) are mapped to FPGA clock enables or emulated; don't drive logic from gated clocks.
- **Analog/mixed-signal and hard macros** — PLLs, SerDes, PHYs and analog blocks are replaced by behavioural models, transactors, or real daughter cards.
- **Asynchronous / CDC paths** — FPGA fabric timing differs; add attributes and constraints, and expect different behaviour in reset/clock bring-up.
- **Don't-care X handling** — FPGAs are 2-state; X-optimism/pessimism bugs might behave differently.

## Multi-FPGA partitioning

- Split by hierarchy / subsystem boundaries, minimising cut nets to fit I/O pin budgets between FPGAs.
- Time-multiplex (pin mux) wide buses across fewer physical pins at reduced throughput.
- Use high-speed serial links between FPGAs when parallel pins run out.
- Keep clock domains within one device where possible.

## Clocks, reset and bring-up

- Generate SoC clocks from on-board oscillators/programmable clocks through MMCM/PLL; sequence resets and clocks as the ASIC PMU would.
- Provide host interfaces (USB/Ethernet/PCIe) for debug control, register access and trace streaming.
- Bring up in stages: power → bitstream load → clock/reset check → boot ROM → basic tests → full software.

## Common pitfalls

- Unconstrained clocks or incorrect generated-clock definitions causing unreliable timing.
- Forgetting that FPGA prototypes boot from flash with a fixed bitstream — rebuilding takes hours; expose debug registers/ILA probes for visibility.
- Only testing synthesizable RTL and missing simulation models for analog blocks.

## Interview check

- What RTL changes are typically needed for an FPGA prototype?
- How would you partition a large SoC across four FPGAs?
- Why might a prototype fail timing when the ASIC meets timing at the same frequency?
`,
  },
  {
    slug: 'debug-visibility',
    name: 'Debug Visibility',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Instrumenting emulation and prototyping runs: ILA/on-chip logic analysers, trace buffers, triggers, cross-triggering and hybrid debug.',
    keyConcepts: ['on-chip logic analyzers', 'trigger conditions', 'trace buffers and streaming', 'cross-triggering', 'hybrid emulation + simulation'],
    body: `## Overview

Once a design runs on an emulator or FPGA prototype, internal signals are hard to observe — there is no free waveform dump like in simulation. Debug visibility is designed in: on-chip logic analysers, trace buffers, trigger networks and hybrid techniques.

## On-chip logic analysers (ILAs)

- Sample selected internal signals into dedicated BRAM/emulator memory at a chosen clock.
- **Trigger** on conditions (signal value, counter, FSM state, handshake pulse), then capture a window before/after the trigger (pre/post-trigger buffers).
- With limited probe capacity, choose signals strategically: key control FSMs, handshake/valid-ready pairs, error flags, interrupts, bus monitors.
- Tools: Vivado ILA, Intel SignalTap, emulator trace tools; most allow inserting probes on RTL signals and rebuilding the image.

## Trace and streaming

- **Trace buffers** capture bus transactions, CPU trace (instruction flow, function calls), interrupts and timestamped events over long windows.
- Streaming trace sends data to host memory over high-speed links (PCIe/Ethernet) for long captures.
- Cross-triggering lets one instrument (CPU trace, accelerator monitor, emulator/simulator) trigger another for end-to-end debug.

## Hybrid and software-assisted debug

- **Hybrid co-emulation**: run the block under debug in a simulator while the rest of the SoC stays in the emulator; inject/record stimulus to reproduce a bug.
- **Simulation acceleration** replays a failing full-system scenario with full visibility.
- Software debug (JTAG, GDB, printf over UART) often finds firmware bugs quickly; combine with hardware trace for races.

## Common pitfalls

- No spare BRAM/emulator memory or probe pins reserved for debug → impossible to observe key signals.
- Trigger conditions too narrow or sampled in the wrong clock domain (metastable/aliased captures).
- Forgetting timestamp alignment across instruments/domains, making causality analysis wrong.

## Interview check

- How does an ILA capture a window around a trigger event?
- What would you probe to debug a bus hang in a multi-FPGA prototype?
- What is hybrid emulation and when is it useful for debug?
`,
  },
];
