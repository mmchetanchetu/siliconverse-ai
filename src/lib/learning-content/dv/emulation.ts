import type { LearningTopic } from '../types';

export const dvEmulationTopics: LearningTopic[] = [
  {
    slug: 'emulation',
    name: 'Emulation',
    difficulty: 'advanced',
    estimatedMinutes: 30,
    summary: 'Run synthesizable designs on dedicated emulation hardware at MHz speed: emulator vs FPGA prototype vs simulation, compile/partition/image build, co-emulation transactors, UVM integration, debug visibility and software bring-up.',
    keyConcepts: [
      'emulator vs simulator vs FPGA prototype vs silicon',
      'compile, partition, place & route, image build',
      'synthesizable subset & emulation-ready RTL',
      'co-emulation transactors (SCE-MI / DPI)',
      'UVM testbench on host + DUT in emulator',
      'probes, triggers, waveform capture, save/restore',
      'software bring-up & long stress tests',
      'compile time vs debug trade-offs',
    ],
    body: `## Overview

**Emulation** maps a synthesizable design onto dedicated hardware — large arrays of FPGAs with custom interconnect, or purpose-built emulation ASICs — so that billions of clock cycles run in minutes instead of days. It sits between simulation and silicon:

~~~text
  Simulation (software)        Emulation hardware         FPGA prototype          Silicon
  ─────────────────────        ────────────────────       ──────────────          ───────
  Hz – kHz                     0.5 – 5 MHz (higher       10 – 100 MHz            GHz
                               with acceleration)
  millions of gates            billions of gates          billions of gates       full chip
  full visibility              good with instrumentation  limited                  very limited
  compile: minutes             build: hours               build: hours–days       no build
  block-level debug            full-chip validation,      software dev,            final validation,
                               software bring-up, SW      early bring-up,          production
                               regressions, long tests    performance              deployment
~~~

An emulator is not a faster simulator: it is a **hardware platform** on which only the synthesizable portion of the design (and optionally synthesizable testbench components) runs. The UVM testbench, sequences, scoreboards and software stacks live on a host workstation (or on an attached CPU/FPGA system) and communicate with the emulated DUT through **transactors** — this is **co-emulation**.

## Learning objectives

- Compare simulation, emulation, FPGA prototyping and silicon across speed, capacity, visibility, build time and primary use case.
- Describe the emulation flow: RTL preparation, synthesis, partitioning, place & route, image build and bring-up.
- Explain co-emulation architecture: host-side UVM, synthesizable DUT/BFMs/transactors, SCE-MI/DPI links and clock-ratio handling.
- Plan debug visibility before the image build: probes, triggers, waveform capture, save/restore and assertion/coverage strategies.
- Identify which tests belong in emulation (software bring-up, long stress, full-chip integration) vs simulation (block-level debug, non-synthesizable constructs).
- Recognise the common failure modes: clock/reset modelling, partition cuts, memory modelling, non-synthesizable testbench code and over-long compile iterations.

## Why emulation exists

Simulation speed collapses as design size grows: a full SoC with CPUs, interconnects, memory controllers and peripherals may simulate at a few Hz to a few hundred Hz. Booting Linux (hundreds of millions of cycles) would take weeks in software simulation. On an emulator at ~1 MHz, the same boot takes minutes.

At the same time, the \`uvm_testbench\` itself does not need to run at emulation speed for everything:

- Long software execution (boot, drivers, stress traffic) runs on the emulator at high speed.
- Checking, coverage collection and complex stimulus can run on the host at transaction level through transactors, or as synthesizable checkers inside the emulator for cycle-level assertions.
- A host-side testbench can pause, inspect state and interact with the emulator through co-emulation interfaces.

FPGA prototyping uses similar hardware building blocks but optimises for **speed and software development**; emulators optimise for **capacity, compile turnaround, visibility and debug** across many concurrent users. Both are used before tape-out, often for different phases of the project.

## Emulation platforms

| Platform type | Examples | Characteristics |
|---|---|---|
| Custom emulation ASIC + FPGA boxes | Cadence Palladium, Synopsys ZeBu, Siemens Veloce | Large capacity (billions of gates), broad debug/instrumentation, multi-user, co-emulation and acceleration modes, mature software stacks |
| FPGA-based emulation/prototyping | Synopsys HAPS, Cadence Protium, proFPGA, S2C | Fast, flexible, used for both emulation and prototyping; smaller capacity per box, often lower cost |
| Cloud / hosted emulation | Vendor-hosted or cloud emulation farms | Access to emulators without owning hardware; job scheduling, remote debug |

Modern platforms combine:

- **Arrays of large FPGAs** with high-bandwidth interconnect; the design is partitioned across devices.
- **Emulation compilers** that translate RTL (plus emulation-friendly memories, clock logic and transactors) into FPGA/emulator images.
- **Speed bridges / transactors** that connect host UVM or software to emulated interfaces at transaction level (PCIe, AXI, DDR, USB, Ethernet etc.).
- **Instrumentation** for probes, waveform capture, coverage and assertions.
- **Save/restore** (snapshots) to jump back to interesting states without replaying billions of cycles.

## Emulation flow

~~~text
 RTL + constraints
      │
      ▼
 1. Emulation-readiness checks (synthesizable subset, memories, clocks/resets, blackboxes)
      │
      ▼
 2. Compile / synthesis (emulation compiler / FPGA synthesis, speed bridges, pin mux)
      │
      ▼
 3. Partition design across devices (register cuts, pin limits, bandwidth)
      │
      ▼
 4. Place & route + timing closure per device  →  image build (hours)
      │
      ▼
 5. Bring-up: load image, clocks/resets, initial memory, sanity test
      │
      ▼
 6. Run: co-emulation UVM tests, software boot, long stress, regression + debug
~~~

### 1. Emulation-ready RTL

Emulation imposes constraints similar to synthesis (often stricter than simulation):

- **Synthesizable subset only**: no delays (\`#10\`), no \`initial\` blocks for behavioural state in ASIC flow (FPGA prototypes may allow RAM init), no non-synthesizable classes/queues/dynamic arrays, no \`real\` arithmetic in synthesizable logic, no file I/O.
- **Clocks and resets** must be modelled with emulation-friendly wrappers: clock muxes/generated clocks mapped to emulator clock networks, gated clocks implemented with enable logic, reset synchronisers preserved. Glitchy generated clocks that work in simulation may not map to FPGA clock resources; the emulation team often inserts clock-conversion wrappers.
- **Memories** are mapped to emulator RAM, FPGA block RAM, or external memory models; large memories may be blackboxed and modelled externally via transactors. Memory initialisation (boot ROM, firmware image) is loaded through dedicated mechanisms rather than \`$readmemh\` in synthesizable code (or via synthesis-supported init).
- **Analog/PHY/mixed-signal blocks** (PLLs, SerDes, DDR PHY) are replaced by blackboxes with emulation models or virtual transactors.
- **Assertions and checkers** included in emulation must be emulation-friendly: simple SVA/checker logic or converted to synthesizable monitors; complex sequences/covergroups are handled by host-side transactors or emulation-aware assertion tools.
- **X-handling**: FPGAs are 2-state (0/1). X-propagation behaviour differs from simulation — reset/initialisation verification of X issues should be done in simulation (or with 4-state emulation options where available). Emulation assumes resets initialise all state.

### 2. Compile and synthesis

The emulation compiler (or FPGA synthesis tool flow) converts the RTL into device netlists:

- Run RTL lint/readiness checks early; fix unsynthesizable constructs, latches, combinational loops, multi-driven nets.
- Insert **speed bridges / transactors** and debug probes at this stage — instrumentation added after synthesis requires a rebuild, so plan it up front.
- Apply **pin multiplexing** constraints: every signal crossing between FPGA devices or to external memories consumes I/O pins; wide buses and many partitions compete for pin resources. Time-multiplexing (running logic at a higher internal clock and transferring multiple bits per cycle) trades speed for pin count.
- Memories, clock generators and blackboxes are bound to emulation models.
- Compile time for a large SoC is typically **several hours to a day** (synthesis + partition + place & route). Teams use incremental builds, partition-level compile and blackboxing to reduce turnaround.

### 3. Partitioning

When the design exceeds one FPGA/emulator device, it must be split:

- **Cut at register boundaries** where possible — cutting combinational logic across devices creates long paths and timing violations.
- **Minimise cross-partition bandwidth and pins**: each crossing uses FPGA I/O; too many signals force time-multiplexing or a different partition.
- **Balance utilisation**: logic, memory (BRAM/URAM), DSP blocks and I/O must fit per device with margin for debug instrumentation.
- **Respect hard macros**: keep memories, clock domains and tightly coupled datapaths together where possible.
- **Clock-domain and reset** signals crossing partitions need careful handling (synchronisers preserved).
- Emulation compilers automate partitioning with timing/pin constraints, but floorplanning guidance from the user (hierarchy boundaries, critical blocks) matters. Bad partitions cause timing failures that force late-night rebuilds.

### 4. Place & route and timing closure

Each device's netlist goes through place & route. Timing closure on emulation FPGAs must handle:

- The **emulated clock** may be slower than the FPGA's maximum frequency; paths that pass synthesis timing at the chosen emulation frequency are acceptable. The compiler reports the achievable emulation clock after place & route.
- **Multi-cycle paths and false paths** from RTL constraints/SDC must be appropriately handled (or paths over-constrained), otherwise place & route wastes effort or fails.
- After place & route, an **image** (bitstreams + partition map + probe definitions) is produced for download to the emulator.

### 5. Bring-up

Once the image is loaded:

- Configure **clocks**: the emulator generates the design clocks from its internal clock resources according to the clock configuration; ratios between design clocks must be modelled (e.g., 2:1, asynchronous relationships as virtual clocks).
- Configure **resets** and initial states.
- Load **initial memories** (firmware/ROM images, test data) into emulated memories through backdoor loaders.
- Run a **sanity test** (small directed test, register read/write through a transactor) and verify communication between host testbench/software and the emulated DUT.
- Set up **probes and triggers** for the signals you plan to observe before running long tests.

### 6. Running emulation

Three main usage modes:

1. **Co-emulation with UVM testbench on host** — the testbench runs on the workstation, the DUT (and synthesizable BFMs/transactors) runs on the emulator; they communicate through SCE-MI or DPI/API transactors. Used for block/subsystem regression with existing UVM environments adapted to emulation.
2. **Software-driven validation** — firmware, drivers, OS and applications run on a CPU model/emulator (or a real host CPU attached via PCIe to the emulated subsystem), exercising the emulated DUT at high speed. This is the primary use case for full-chip emulation: boot flows, driver development, stress tests, performance profiling.
3. **Hybrid / in-circuit emulation (ICE)** — real peripherals, memories or speed bridges attached to emulator I/O: a real SSD, Ethernet PHY or DRAM model connected while the controller RTL runs in the emulator.

## Co-emulation architecture

~~~text
 Host workstation                                       Emulator hardware
 ┌─────────────────────────────────────┐               ┌──────────────────────────────────┐
 │ UVM testbench (classes, sequences,  │               │  DUT RTL (synthesizable)         │
 │ monitors, scoreboards, coverage)    │               │  + synthesizable transactors /   │
 │                                     │  SCE-MI / DPI │    BFMs / bus functional models  │
 │  co-emulation transactor (host)  ◀──┼──────────────▶│  + probes / assertion checkers   │
 │                                     │  message      │  + memory models / clock logic   │
 │ Software stack (firmware, OS)     ──┼── PCIe/Eth ──▶│                                  │
 └─────────────────────────────────────┘  transactor   └──────────────────────────────────┘
~~~

### Transactors and interfaces

The host cannot drive or sample individual emulated pins every cycle (the round-trip latency would destroy speed). Instead, transactions cross the boundary:

- **Host-side transactor**: a UVM driver/monitor pair that converts high-level sequence items into messages (e.g., \"AXI write addr=0x1000 data=0x55\", \"send Ethernet frame\") and sends them to the emulator over SCE-MI (Standard Co-Emulation Modeling Interface), DPI, or a vendor message channel.
- **Emulator-side synthesizable transactor/BFM**: receives the message inside the emulator, runs the cycle-accurate protocol on the DUT pins at emulation speed, and returns results/events (read data, interrupts, captured packets) to the host.
- **SCE-MI** (Accellera standard) defines function-call and message-based channels between host and emulator, with clock-ratio synchronisation.
- **Clock ratio & gating**: the host testbench may run in a different clock domain; transactors handle synchronisation, backpressure and time advancement (e.g., host requests can be pipelined to hide latency; \"model time\" advancing only when the emulator is stopped or via cycle counts).
- **Virtual vs real peripherals**: virtual peripherals are transactors/modules on the host or emulator; real peripherals are physically attached (PCIe cards, Ethernet PHYs) via speed bridges.

### UVM on an emulator

- **Classes, dynamic arrays, queues, randomisation loops and sequences do not synthesise** — they stay on the host. The DUT plus selected synthesizable BFMs/transactors/checkers run on the emulator.
- **Reuse**: the same UVM agents and sequences can often be reused if an emulation transactor provides a compatible \`seq_item\` interface; the driver/monitor implementation is swapped for a transactor (factory override / emulation build). Protocol-level checking and scoreboards stay on the host unchanged.
- **Latency**: each host–emulator transaction has latency (microseconds to milliseconds). Tests dominated by small random transactions run slower than tests with large bursts or long software execution; emulation shines when transactions are large/infrequent relative to cycles executed (DMA bursts, packets, boot sequences).
- **Assertions and coverage**: cycle-level assertions can be synthesised into emulation checkers or evaluated from captured traces; coverage (code/functional) is collected via instrumented counters or host-side transactors at transaction granularity. 4-state and some SVA operators are limited in hardware — review which properties are emulated vs simulated.
- **Memory models**: DDR controllers are connected to DDR models or real memory via speed bridges; emulation models must match timing expectations but often simplify latency. Coherency/cache tests are typical emulation workloads.

### Acceleration and speed bridges

Emulators support modes beyond plain co-emulation:

- **In-circuit acceleration**: the DUT runs in the emulator while real software executes on a host CPU or attached processor board through a PCIe/Ethernet bridge; the host sees the emulated subsystem as a device.
- **Speed bridges** translate high-level host transactions (e.g., PCIe TLP, Ethernet frames) into pin-level emulator activity, so real PCIe endpoints or network gear can connect.
- **Hybrid emulation** keeps the critical RTL in the emulator and behavioural models (testbench, analog models, memories) in software simulation, with transactors bridging both.

## Debug and visibility

The trade-off for speed and capacity is **limited visibility**. Debug must be designed into the emulation build:

- **Probes**: choose signals to observe before the build; adding them later requires a rebuild. Emulation compilers let you mark probe points and groups; limited probe bandwidth means capture only what you need.
- **Triggers and capture**: equip the design with trigger conditions (e.g., \"start capturing when \`axi_awvalid && axi_awready && axi_awaddr == 0x1000\`\") and circular buffers. Waveform capture runs at full or reduced speed; long captures require on-chip memory and careful setup.
- **Assertions / synthesizable checkers**: embed simple checkers and counters as synthesizable RTL alongside the DUT so violations are flagged at speed; complex checks run on host-side transactors or assertion tools.
- **Save/restore (snapshots)**: emulators can save the complete DUT state (registers, memories) and restore it later. Combined with a trigger, you can run a long boot once, snapshot before an interesting event, and replay/debug the last few thousand cycles without rerunning the entire boot.
- **Host-side debug**: scoreboard mismatches, transactor logs, transaction-level traces, and software debuggers connected through the emulator (JTAG/UART/Ethernet to firmware) are primary debug tools.
- **X and reset issues**: FPGAs are 2-state; reset/initialisation bugs that show as X in simulation can behave differently (random 0/1 states) in emulation. Run reset/X verification in simulation first, and provide proper initialisation for emulation.

## What emulation is used for

| Use case | Why emulation fits |
|---|---|
| **Software bring-up** | Boot ROM, firmware, drivers and OS need millions–billions of cycles; emulation runs them before silicon |
| **Full-chip validation** | Integrates CPU, interconnect, memory controllers, peripherals at scale; checks real software-hardware interactions |
| **Long stress/regression tests** | USB/PCIe/Ethernet traffic, DMA, cache coherency stress, error recovery, boot loops |
| **Performance estimation** | Cycle counts and throughput measurements on large workloads (with the caveat of model fidelity) |
| **Early hardware/software co-design** | Software teams get a fast, programmable target before silicon or FPGA prototypes are ready |
| **Power-aware and gate-level flows** | Combined with power models/libraries for low-power scenarios (tool-dependent) |

It does **not** replace:

- **Block-level simulation** for fast iteration, waveform debug, X-propagation, non-synthesizable testbench constructs, constrained-random coverage closure and formal-style property debugging.
- **Analog/mixed-signal and PHY validation** — these need special models or real silicon.
- **Final silicon validation** — bring-up on real silicon, lab characterization and compliance testing.

## Worked example: subsystem emulation flow

A typical SoC subsystem emulation (CPU + interconnect + DMA + DDR controller + UART + timers):

1. **Readiness**: RTL lint shows synthesizable RTL; DDR PHY and PLL are blackboxed with emulation models; boot ROM initialised via memory loader; UVM testbench uses AXI transactor on the host.
2. **Compile & partition**: CPU + interconnect on FPGA 1, DDR controller + DMA + peripherals on FPGA 2 — cut at the AXI register boundary; pin count checked; debug probes added on AXI request/response channels and interrupt pins.
3. **Build**: place & route succeeds at 1.2 MHz emulated clock; image built featuring SCE-MI AXI transactor connected to host UVM driver and Ethernet speed bridge for external traffic.
4. **Bring-up**: load image; testbench sends AXI register reads via transactor (ID register returns expected value); boot ROM loaded; trigger set on \`irq\` assertion.
5. **Software boot**: host downloads firmware over UART transactor; firmware initialises DDR controller (via DDR model), copies code and prints \"boot OK\" over UART; trigger captures AXI trace around an interrupt handler; host-side UVM monitor collects transaction coverage.
6. **Regression & debug**: long stress tests run for billions of cycles; assertion counters flag a protocol violation; save/restore snapshot near the violation lets engineers capture waveforms locally and debug without replaying the full run.

## Common pitfalls

- **Non-synthesizable testbench code placed in the emulator** — classes, queues, \`$display\`-heavy monitors, delays and \`uvm_*\` calls must remain on the host or be replaced by synthesizable transactors/checkers.
- **Forgetting to plan probes before the build** — adding visibility later forces another multi-hour build; plan debug instrumentation with the verification plan.
- **Ignoring pin/bandwidth limits in partitioning** — crossing hundreds of signals between devices causes time-multiplexing, frequency drop or place-and-route failure. Partition along clean register boundaries with explicit budgets.
- **Combinational paths cut across partitions** — timing failures and long rebuilds; keep cut boundaries registered.
- **Clock/reset modelling mistakes** — generated/gated clocks that work in simulation fail to map; reset synchronisers dropped; clock ratios wrong at bring-up. Validate clock/reset architecture with the emulation team early.
- **X-handling difference** — uninitialised state behaves differently on 2-state hardware; verify reset/X issues in simulation.
- **Using emulation for block-level debug** — slow iteration and low visibility; debug blocks in simulation first.
- **Assuming emulation speed for transaction-level tests** — many tiny host-emulator round trips are latency-bound; use bursts, software execution or modelled time appropriately.
- **Treating emulation as signoff for analog/PHY/real-time behaviour** — blackboxes and simplified models cannot prove physical-layer or analog timing.
- **Long rebuild loops** — changing RTL frequently for small fixes; freeze RTL for emulation milestones and use incremental/partition compile, or use simulation for rapid iteration.

## Interview questions & answers

**Q1. How does an emulator differ from a simulator?** 
A: A simulator executes the design as software on a host CPU, providing full visibility and fast compile but low speed (Hz–kHz for large designs). An emulator maps the synthesizable design onto dedicated hardware (FPGAs/emulation ASICs) running at MHz speeds with billions-of-gate capacity, but with limited visibility, a multi-hour build flow and only synthesizable constructs. Simulation is for block-level debug and full testbench features; emulation is for full-chip, long-running and software-driven validation.

**Q2. How does an emulator differ from an FPGA prototype?** 
A: Both use FPGA-class hardware, but emulators are optimised for capacity, compile turnaround, visibility/debug, co-emulation and multi-user use, while FPGA prototypes are optimised for maximum speed (tens–hundreds of MHz) so software can run close to real speed and early hardware can be demonstrated. Prototypes typically have less instrumentation/visibility and fewer debug features than emulators.

**Q3. What is co-emulation and when do you need a transactor?** 
A: Co-emulation splits the system: synthesizable DUT (and BFMs) run on the emulator while the behavioural testbench (UVM) or software runs on a host. A transactor converts high-level transactions on the host (sequence items, reads/writes, packets) into pin-level protocol activity in the emulator and returns results; it is needed whenever the host must stimulate or observe the emulated design without cycle-by-cycle pin access.

**Q4. How does a UVM testbench run with an emulator?** 
A: UVM components (sequences, drivers, monitors, scoreboards) stay on the host. The driver/monitor for an interface can be replaced (e.g., via factory override) by a co-emulation transactor that sends transactions over SCE-MI/DPI to a synthesizable BFM/transactor inside the emulator. Scoreboards, coverage and checking remain host-side; synthesizable checkers/assertions can run in the emulator for cycle-level checks.

**Q5. Why is compile time a bottleneck in emulation flows, and how is it managed?** 
A: Emulation requires synthesis, partitioning across devices, place & route and image generation — typically hours to a day. It is managed by freezing RTL for emulation milestones, using incremental and partition-level compiles, blackboxing or abstracting blocks, planning debug probes in advance to avoid rebuilds, and doing block-level debug in simulation first.

**Q6. How do you debug a failure seen on an emulator?** 
A: Use planned probes and trigger conditions to capture waveforms around the failure, assertion/checker counters to localise the cycle, scoreboard/transactor logs to identify the failing transaction, and save/restore snapshots to avoid replaying long runs. If needed, reproduce the failing scenario in simulation where visibility is full (e.g., replay captured input transactions).

**Q7. What RTL or testbench changes are needed to make a design emulation-ready?** 
A: Ensure synthesizable RTL subset (no delays, non-synthesizable constructs), emulation-friendly clock/reset structures, memory mappings/blackboxes and models for analog/PHY blocks, synthesizable BFMs/transactors for host communication, loadable memory initialisation for firmware, and debug probes/checkers. Non-synthesizable testbench code moves to the host side.

**Q8. What kinds of tests are best suited to emulation, and which are better in simulation?** 
A: Emulation: software boot/firmware/drivers, long stress and system-level regression, DMA/cache coherency traffic, throughput/performance estimates, full-chip integration with real or virtual peripherals. Simulation: block-level constrained-random verification, detailed waveform debug, X-propagation, formal-like assertion debugging, analog/mixed-signal and non-synthesizable testbench features.

## Practice tasks

1. Draw a co-emulation architecture for a CPU subsystem with an AXI interconnect and a UART, showing host UVM components, transactors (SCE-MI/DPI), emulated blocks, and virtual/real peripherals.
2. Given a 2-FPGA emulation platform with limited inter-FPGA pins, propose a partition for a CPU + cache + DDR controller + DMA + Ethernet MAC + timer subsystem. Justify cut points and probe placement.
3. List which parts of a typical UVM environment (sequencer, driver, monitor, scoreboard, coverage, SVA assertions) run on the host versus the emulator, and how each communicates across the boundary.
4. Design a debug plan for a failure where an interrupt is not serviced: which probes, triggers, assertions and snapshots would you set before the build?
5. Compare running a 50-million-cycle boot test in simulation at 300 Hz versus emulation at 1.5 MHz; compute approximate wall-clock times and discuss which checks belong on the host vs in the emulator.

## References & further reading

- Accellera SCE-MI standard (Standard Co-Emulation Modeling Interface) documentation.
- Synopsys ZeBu, Cadence Palladium, Siemens Veloce product documentation and application notes on emulation flows and transactors.
- Synopsys HAPS / Cadence Protium FPGA prototyping documentation for emulation vs prototyping comparisons.
- *Writing Testbenches: Functional Verification of HDL Models* (Janick Bergeron) — system-level verification and acceleration chapters.
- Verification Academy — emulation and hardware-assisted verification sessions.
- *The UVM Primer* / UVM User Guide — integrating UVM with acceleration and emulation.
`,
  },
];
