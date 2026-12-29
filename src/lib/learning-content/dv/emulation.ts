import type { LearningTopic } from '../types';

export const dvEmulationTopics: LearningTopic[] = [
  {
    slug: 'emulation',
    name: 'Emulation',
    difficulty: 'advanced',
    estimatedMinutes: 55,
    summary: 'Run synthesizable designs on dedicated emulation hardware at MHz speed: emulator vs FPGA prototype vs simulation, build and partitioning flow, synthesizable RTL readiness, co-emulation transactors and UVM integration, probes, triggers, synthesizable checkers and save/restore snapshots, software bring-up, and failure triage.',
    keyConcepts: [
      'simulation vs hardware emulation vs FPGA prototyping vs virtual prototype vs silicon',
      'emulation build flow: readiness, synthesis, partitioning, TDM, place and route, image, bring-up',
      'emulation-ready RTL: synthesizable subset, clocks/enables, resets, memories, DFT tie-offs, analog wrappers',
      'partitioning across devices: registered cuts, capacity, pins, TDM and bandwidth trade-offs',
      'co-emulation: host UVM/software vs emulator DUT/BFMs/checkers; transactors and SCE-MI',
      'pipelined host proxies, transaction IDs, clock ratios and throughput limits',
      'probes, triggers, capture buffers, backdoor access, synthesizable protocol checkers',
      'save/restore snapshots and host/external interface resynchronisation',
      'software bring-up milestones, stress regression, watchdog and manifest discipline',
      '2-state X limits, emulated speed vs silicon performance, failure triage',
    ],
    body: `## Overview

Software simulation is the default home of functional verification, but its speed collapses as designs grow. A full SoC with CPUs, an interconnect, memory controllers and peripherals may run at tens to hundreds of clock cycles per second on a host workstation. A Linux boot of a few hundred million cycles then takes weeks, a firmware stress loop takes months, and the software team has no realistic target until silicon arrives. **Hardware emulation** closes that gap by mapping the synthesizable design onto dedicated emulation hardware — arrays of large FPGAs, purpose-built emulation processors, or a combination of both — where the design executes at hundreds of kilohertz to a few megahertz with billions of clocks per day.

Emulation is neither "faster simulation" nor "an FPGA prototype". It is a complete hardware-assisted verification platform with its own compile flow, hardware partitioning, transactor-based connection to a host testbench, software bring-up environment and save/restore debugging. The design must be synthesizable, the testbench classes and dynamic constructs stay on a host workstation, and the two halves talk through **transactors** using message channels such as SCE-MI or DPI-based interfaces. Understanding that split — synthesizable design and interfaces on hardware, UVM and software on the host — is the key to using emulation productively.

This lesson explains where emulation sits relative to simulation, FPGA prototyping and silicon; how an emulation image is built and partitioned; how co-emulation testbenches and transactors work; how to plan debug visibility, probes, triggers and save/restore snapshots before you build; how to use emulation for software bring-up and long stress tests; and how to recognise its limits. A worked subsystem example, a synthesizable protocol checker, and several troubleshooting and partitioning exercises tie the concepts together.

## What you'll learn

- Compare simulation, emulation, FPGA prototyping, virtual prototypes and silicon across speed, capacity, visibility, build time and primary use case.
- Describe the emulation platform architecture and the complete build flow: readiness checks, synthesis, partitioning, place and route, image generation and bring-up.
- Identify which RTL and testbench constructs are emulation-ready and how to handle clocks, resets, memories, analog blocks and 2-state X behaviour.
- Design co-emulation architecture: host-side UVM and software, emulator-side synthesizable DUT, BFMs, checkers, transactors, SCE-MI-style channels and clock-ratio handling.
- Plan debug visibility before building: probe points, triggers, waveform capture buffers, synthesizable checkers, backdoor access and save/restore snapshots.
- Apply emulation to software bring-up, firmware/driver/OS development, long stress tests and full-chip integration, and explain when those jobs belong in simulation instead.
- Estimate cycle budgets and wall-clock times across simulation, emulation and prototyping, and explain why emulation still does not replace timing signoff or analog validation.
- Diagnose common emulation failures: non-synthesizable constructs, partition and timing problems, clock/reset modelling bugs, transactor bottlenecks, probe blindness and 2-state X mismatches.

## Getting the most out of this lesson

Emulation is best learned by treating it as a system integration discipline. Every section asks the same three questions: *What runs on the emulator hardware? What runs on the host? What crosses the boundary, and how fast can it cross?* If you can answer those for a subsystem, you can plan its emulation bring-up. If not, you are likely to build an image that runs fast and tells you nothing.

You do not need access to a commercial emulator to learn the concepts. A small FPGA board with a soft or hard processor, a UART and a DDR interface exercises the same ideas: synthesizable partition, memory loading, software boot, probe insertion, and host communication. When reading the code examples, note which blocks are emulation-side SystemVerilog and which are host-side or tool-driven. Vendor tool commands, Tcl APIs, SCE-MI bindings and probe syntax vary widely, so this lesson deliberately keeps tool configuration conceptual and focuses on portable RTL, protocol and methodology content.

Read the overview and platform sections first, then read the build flow and co-emulation sections together — almost every emulation surprise comes from that boundary. Keep the worked subsystem example at hand while reading the debug and software bring-up sections; it shows where probes, snapshots and transactors are planned before the build. Finish with the exercises, especially the partitioning and failure-triage problems, because those are the daily decisions of an emulation engineer.

## Where emulation fits in the verification landscape

### Four execution platforms and what each optimises

Verification teams use several execution engines, and the names are often blurred in conversation. Sorting them by what they optimise makes the trade-offs clear.

| Platform | What executes the design | Typical speed on a large SoC | Main strengths | Main limits | Best used for |
|---|---|---|---|---|---|
| Software simulation | Event-driven or compiled-code simulator on a host CPU | Roughly Hz to hundreds of Hz on a full SoC; much faster on small blocks | Full SystemVerilog/UVM language, complete visibility, fast edit-compile-debug, easy waveform, X and 4-state semantics, constrained random | Very slow on long software workloads, huge cycle counts are impractical | Block-level verification, constrained-random closure, X-propagation, SVA debug, RTL bring-up |
| Hardware emulation | Synthesizable design mapped to emulation hardware (emulation processors and/or large FPGAs) | Roughly 0.5 to 5 MHz on large designs, design-dependent | Large capacity, high throughput, rich debug instrumentation, save/restore, multi-user software and UVM co-emulation | Multi-hour builds, synthesizable subset only, 2-state hardware, transactor latency, limited full visibility | Full-chip validation, software bring-up, OS boot, long stress, system-level regression |
| FPGA prototyping | Synthesizable design mapped to one or more FPGAs, usually on PCIe or standalone boards | Roughly 10 to 100 MHz, design-dependent | Highest hardware speed, real physical interfaces, low cost for small systems, early software and system demos | Limited debug visibility and instrumentation, less capacity headroom than a large emulator system, long place-and-route for large multi-FPGA systems | Early software development, system demonstration, real I/O and performance exploration, in-circuit validation |
| Silicon | Manufactured chip | GHz | True timing, analog, power and software behaviour | Not available until tape-out, expensive respins, limited internal observability | Final validation, characterisation, compliance and production software |

The speeds in the table are orders of magnitude, not guarantees. A small emulated block can run faster than 5 MHz, and a badly partitioned prototype can run slower than 10 MHz. What matters is the pattern: **emulation buys capacity and cycles at the cost of a hardware build and a synthesizable boundary; prototyping buys more speed and real I/O at the cost of debug visibility and flexibility.** Both are vastly faster than simulation for long workloads.

### Emulation, acceleration, co-emulation and prototyping terminology

Vendors and papers use overlapping terms. In this lesson the following meanings apply.

- **Simulation acceleration (hardware acceleration)** means the testbench runs in a software simulator on a host while the design (or a large part of it) executes in a hardware accelerator. The workflow is close to simulation: existing tests run, but the DUT runs on hardware through a co-simulation channel.
- **Emulation** means the design is compiled onto emulation hardware, and verification software — a host UVM testbench, a software stack, or both — exercises it. Emulators are designed for large capacity, fast debug, multi-user access and software bring-up.
- **Co-emulation** specifically describes the cooperative execution of a host-side testbench or software stack with the emulator-side design, exchanging transactions across a channel. In practice "emulation" and "co-emulation" are frequently used for the same hardware-assisted flow.
- **In-circuit emulation (ICE)** connects the emulated design to real physical hardware — real peripherals, memories, processor boards or network interfaces — through adapters or speed bridges. It lets the design interact with real-world traffic that is hard to model.
- **FPGA prototyping** maps the design to FPGAs with minimal protocol conversion, optimised for speed and real interfaces. It is ideal for early software development, system integration and demonstrations, but has less capacity, visibility and debug support than an emulator.
- **Virtual prototype** is a software model of a system (often SystemC/TLM or a custom fast model) used for early software development, architectural exploration and firmware bring-up. It runs functionally and much faster than detailed simulation, but it is not the synthesizable RTL. A virtual prototype can be combined with an emulator in a **hybrid** setup where some blocks are modelled in software and some run on emulated hardware.

The practical rule is to match the platform to the question. "Does this block obey its protocol in every corner case?" is a formal and simulation question. "Does the full SoC boot Linux and pass driver stress over millions of cycles?" is an emulation question. "Can firmware run at realistic speed with real PCIe and Ethernet traffic?" is an emulation or prototyping question depending on debug and capacity needs.

### Why cycle counts dominate tool choice

A single throughput calculation explains why emulation exists. Suppose firmware boot and stress need 400 million clock cycles.

| Engine | Assumed average speed | Wall-clock time for 400 M cycles | Practical consequence |
|---|---|---|---|
| Large-SoC software simulation | 300 Hz | About 15.4 days | Impossible for daily regression; useful only for short directed replays |
| Fast small-block simulation | 50 kHz | About 2.2 hours | Viable for focused block tests, not full-chip software |
| Hardware emulation | 1 MHz | About 6.7 minutes | Fits in a regression loop; hundreds of runs per day possible |
| FPGA prototype | 50 MHz | About 8 seconds | Real-time software and demos; limited debug and slow build |

Two cautions apply to such arithmetic. First, emulation speed is not always the nominal megahertz figure: debug probes, waveform capture, transactor activity and clock-ratio synchronisation reduce effective throughput, and small transactions may be limited by host round-trip latency rather than emulator clock rate. Second, a long stress test only has value if failures are detectable and reproducible. Emulation's speed must be paired with planned checkers, triggers and snapshots; otherwise the tool simply reaches the wrong answer faster.

> **Quick check:** A regression needs 200 million cycles per seed and 50 seeds per night. At a measured 250 Hz in full-chip simulation, can the job finish in one night? At 800 kHz in emulation with 30% overhead, roughly how long do all 50 seeds take? **Answer:** Simulation at 250 Hz takes 800,000 seconds per seed, about 9.3 days per seed, so the night run is impossible. Emulation at 800 kHz effective (0.8 million cycles per second) takes 250 seconds per seed, about 4.2 minutes; 50 seeds take roughly 3.5 hours before any image build overhead, so the regression fits comfortably in a night.

### What an emulator preserves and what it does not

A common misconception is that emulation is "just simulation with a faster clock". Emulation is closer to building a special-purpose computer whose gates are the design's synthesizable logic. Within its supported subset, a well-built emulator preserves the **cycle-by-cycle functional behaviour** of the RTL for synchronous logic: if reset and clock relationships are modelled correctly, the register updates and outputs at each clock match the RTL simulation. It does not preserve, and is not intended to preserve:

- **Propagation delays and timing**: no setup/hold, hold-time, clock-to-output delay, signal integrity or true clock-tree behaviour. Emulation abstracts physical timing; static timing analysis (STA) and gate-level timing simulation handle those questions.
- **Analog and mixed-signal behaviour**: PLLs, SerDes, DDR PHYs, ADCs, DACs and oscillators are replaced by digital abstractions, blackboxes or external models. A digital PLL model is not analog validation.
- **Four-state X and Z semantics**: FPGA and emulation hardware is generally 2-state. A flip-flop without proper reset may come up as 0 or 1 rather than X, hiding an X-dependency. Some emulators offer limited X-propagation modes or four-state modelling at reduced speed and capacity, but X verification must be planned deliberately and usually completed in simulation.
- **Physical timing at external pins**: transactors and speed bridges reconstruct protocol activity, but pin-level timing, clock-data relationships and electrical specifications belong to the real interface or silicon validation.
- **Software execution**: software running on an emulated CPU uses the same emulated hardware as silicon would, so functional boot is meaningful; its wall-clock speed and timing relative to external events are not silicon-accurate.

This is why emulation and simulation are complementary. Simulation owns abstract, non-synthesizable constructs, X semantics, constrained-random coverage closure and rapid block debug. Emulation owns full-chip integration, software execution, long stress and system-level scenarios that need billions of cycles.

## Emulation platforms and architecture

### What is inside an emulation system

Although architectures differ by vendor and generation, a hardware emulation platform consists of the same logical layers:

~~~text
 Host workstation(s)                         Emulation hardware
 ┌──────────────────────────────────┐        ┌─────────────────────────────────────────┐
 │ UVM testbench / virtual sequences│        │  Emulation chassis                      │
 │ scoreboards, coverage, software  │        │  ┌──────────┐  ┌──────────┐  ┌────────┐  │
 │ debugger / console / drivers     │        │  │ Device A │  │ Device B │  │ Device │  │
 │                                  │        │  │  CPU/DMA │  │ DDR ctrl │  │ UART   │  │
 │  transactor proxy  ◀── channel ──┼────────┼──▶  blocks   │◀─▶ blocks  │◀─│ timer  │  │
 │  (driver/monitor replacement)    │  PCIe/ │  └──────────┘  └──────────┘  └────────┘  │
 │  software (console, JTAG, net)   │  Eth   │       │ inter-device links + TDM         │
 └──────────────────────────────────┘        │  memory boards, speed bridges, I/O       │
                                             └─────────────────────────────────────────┘
~~~

Key components:

- **Emulation devices.** High-capacity devices are either large FPGAs with abundant logic, memory and DSP resources, or custom emulation processors tailored to compile RTL efficiently. Many commercial emulators combine custom silicon, FPGAs and memory boards, and product architectures vary by vendor and generation; always check the specific platform's documentation rather than assuming a generic structure.
- **Interconnect and memory hardware.** High-bandwidth links connect devices so a partitioned design can communicate across device boundaries. Memory boards or external DDR models provide the storage that large memories and software need. Pin and bandwidth limits on these links are the main reason partitioning is a hard problem.
- **Host and runtime software.** The host runs the RTL compiler, partitioner, place-and-route engine, image loader, runtime scheduler, waveform viewer, debugger, transactor drivers and interfaces to software tools. A typical emulator supports many users sharing one chassis, each loading separate images or running different jobs on separate partitions.
- **Transactors and speed bridges.** Co-emulation channels connect host-side testbenches to emulation-side BFMs. Physical speed bridges (for example PCIe, Ethernet, USB, DDR or MIPI bridges) connect real peripheral devices, memories or processor boards to the emulated SoC at speed.
- **Instrumentation.** Hardware probes, trigger units, waveform capture memories, assertion/checker monitors, coverage counters and snapshot storage are built into the emulation image or runtime. They consume emulation resources and must be planned with the build.

### Commercial platform families

The major EDA vendors offer emulation and prototyping systems with overlapping capabilities. Examples include Cadence Palladium and Protium, Synopsys ZeBu and HAPS, and Siemens EDA Veloce, along with FPGA prototyping platforms such as proFPGA and S2C. Cloud-hosted emulation services let teams rent access to a chassis by the hour or project instead of owning one. Product names, underlying device types and capacities change frequently, so the engineering lesson is not the brand list but the architecture: capacity-optimised emulation systems prioritise large designs, debug and compile turnaround, while prototyping systems prioritise speed and real physical interfaces. A project often uses both — an emulator for system validation and software bring-up, and a prototype for faster software development or customer demonstrations.

> **Quick check:** A team says it needs "an emulator" because simulation takes too long, but its main goal is to hit 60 frames per second in a demo on real HDMI hardware with firmware running on the SoC. Is an emulator the obvious first choice? **Answer:** No. Real-time display and physical HDMI suggest an FPGA prototype (possibly with a speed bridge) because a prototype runs at tens to hundreds of megahertz and exposes real I/O. An emulator is better for debugging deep firmware/driver issues, capacity, visibility and save/restore, but it rarely hits real-time display rates and its HDMI interface is a speed bridge or transactor. The team should clarify whether debug/software bring-up or real-time I/O is the primary requirement; many projects use both platforms.

### Capacity, speed and cost trade-offs

Emulation hardware is expensive and valuable, so programmes share it across teams and schedule it carefully. Three resources are contended:

1. **Capacity**: logic cells, flip-flops, memories, DSP blocks and pins. Debug probes and checkers consume capacity too, so leaving 10–20% headroom is normal; a design that fits at 99% leaves no room for instrumentation or late RTL fixes.
2. **Compile/build turnaround**: a full emulation build for a large SoC can take hours; prototyping can take hours to a day or more per full place-and-route. This is why incremental builds, partition-level compiles, blackboxing and frozen RTL milestones are essential.
3. **Wall-clock speed and emulation time**: multiple users share the emulator; debug instrumentation slows execution; host-transactor round trips constrain transaction rate. Teams schedule long night regressions, shorter debug sessions and concurrent jobs on separate partitions or chassis.

The economics shape the workflow. If a build takes eight hours, nobody makes a one-character RTL change and waits for the emulator. Blocks are verified in simulation first, RTL is frozen or stabilised for emulation milestones, and simulation remains the fast iteration loop. Emulation is reserved for integration, software and long-cycle validation where a build cost is amortised over millions or billions of cycles.

## The emulation build flow

A simulation compile takes seconds to minutes and is followed by immediate wave debugging. An emulation build is a hardware implementation flow: RTL is checked, synthesised, partitioned across devices, placed and routed, timed and packed into an image that is loaded onto the emulator. Treating this as "next" to simulation instead of a separate milestone is the source of most schedule pain.

~~~text
 RTL + testbench/host software + constraints
                 │
                 ▼
 1. Emulation readiness: synthesizable subset, lint, memories, clocks/resets, DFT modes
                 │
                 ▼
 2. Compile / synthesis: map RTL to device resources (logic, RAM, DSP, custom processors)
                 │
                 ▼
 3. Partitioning: split across devices, budget pins/bandwidth, insert TDM or links
                 │
                 ▼
 4. Place & route + timing closure per device at the target emulation clock
                 │
                 ▼
 5. Image build: device images, memory images, probe/trigger config, transactor build
                 │
                 ▼
 6. Bring-up: load image, clocks/resets, memory init, transactors, sanity test
                 │
                 ▼
 7. Run: UVM co-emulation, software boot, long stress, debug with probes/snapshots
~~~

### Step 1: Emulation-ready RTL

Emulation accepts a synthesizable subset of SystemVerilog/Verilog. Many "simulation passes, emulation build fails" surprises come from constructs that are legal in simulation but have no hardware meaning. Run an emulation-readiness lint before the expensive build.

| Construct or feature | Emulation status | What to do instead |
|---|---|---|
| \`always_ff\`, \`always_comb\`, \`always_latch\`, assignments, \`generate\`, \`typedef\`, packed structs/enums, packages, synthesizable interfaces | Generally supported; check tool subset | Keep RTL clean and synthesis-friendly; run lint and synthesis checks early |
| \`#\` delays, \`wait\`, event controls not tied to clocks, \`fork\`/\`join\` testbench processes | Not synthesizable hardware | Remove from DUT; keep delays and temporal testbench code on the host |
| Classes, objects, queues, dynamic arrays, associative arrays, mailboxes, semaphores, \`randomize()\` | Not synthesizable | Keep UVM and testbench code on the host; use the synthesizable subset only for BFMs and checkers |
| \`real\`, \`shortreal\`, \`realtime\`, real arithmetic | Not synthesizable | Use fixed-point integer arithmetic if the algorithm allows; keep real models on the host or in a behavioural model |
| \`initial\` blocks that drive functional state | Generally unsupported for ASIC RTL; FPGA prototypes may allow RAM initialisation in specific ways | Use reset logic, memory initialisation files, or emulator memory loaders; never depend on an initial block for ASIC register values |
| \`$readmemh\`/\`$readmemb\` for ROM/RAM contents | Tool-dependent; synthesis may support initialisation only in limited forms | Put memory contents in a loadable image or use an explicit memory initialisation flow; verify the emulator loads it correctly |
| DPI-C calls inside the DUT | Not synthesizable | Move calls to the host or to co-emulation transactors at the interface; replace DUT-side models with synthesizable logic |
| \`$display\`, \`$monitor\`, heavy \`$fwrite\`/file I/O | Not meaningful at emulation speed or unsupported in hardware | Use synthesizable counters/error flags, host-side transactors and transaction logs; keep prints minimal |
| Concurrent SVA, \`covergroup\`, complex sequences, local variables, \`s_eventually\` | Only a supported subset may compile; complex temporal checks are usually host-side | Write synthesizable checkers (counters and error flags) for always-on emulation checks; run full SVA in simulation or on captured traces |
| \`casex\`, \`casez\`, X-dependent comparisons, \`===\`/\`!==\`, \`$isunknown\` in functional logic | 2-state hardware loses X/Z information; \`casex\` can hide real hardware priorities | Use \`case\` with \`unique\`/\`priority\` carefully, remove X-dependent logic from functional RTL, verify X behaviour in simulation |
| Unintended latches, combinational loops, multi-driven nets, out-of-range indices | Problematic: latches may be unsupported or break timing; combinational loops and multi-drive conflict with emulation hardware | Fix RTL; complete assignments in \`always_comb\`, add defaults, run lint |

Three areas deserve separate attention because they cause the most build failures: clocks and resets, memories, and analog or hard macros.

#### Clocks and resets

Emulation hardware has dedicated clock networks and rules about what can drive them. A clock generated by combinational logic — for example \`assign gclk = clk & en;\` — creates glitches in silicon, defeats static timing, and may not map cleanly to the emulator's clock resources. Ripple counters, clocks generated from flip-flops, data-driven clocks and freely muxed clocks are all hazards that a simulator tolerates but an emulation build may reject or implement incorrectly.

The emulation-friendly approach is to keep clocks structurally simple:

- Use dedicated clock enables instead of manually gated clocks wherever the architecture allows.
- When a real integrated clock gate (ICG) is required for power intent, isolate it behind a wrapper with a technology cell model and an emulation-specific model, and let the emulator map it to a clock-gating resource or verified behavioural equivalent.
- Declare generated and divided clocks explicitly so the emulator runtime can configure their relationships and ratios. Keep clock ratios simple (1:1, 2:1, integer multiples) when possible; synchronous rational ratios are easier than unrelated asynchronous clocks.
- Do not use data signals as clocks; route them into a small synchroniser or handshake instead.
- Model **reset** carefully. Asynchronous resets should be distributed through reset synchronisers where the design requires synchronized deassertion, and reset trees should be visible to the emulator compiler and runtime. Do not create resets from combinational logic or combine unrelated resets informally. During bring-up, verify every clock and reset domain is actually released at the right time — a stuck reset or an unconnected reset pin looks like dead software or a silent DUT.

The classic emulation-friendly register style uses a single clock with an enable:

~~~systemverilog
// Preferred: synchronous clock-enable style, easy to map and time
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n) begin
    data_q <= '0;
  end else if (en) begin
    data_q <= data_d;
  end
end
~~~

When a clock-gating cell is unavoidable, wrap it so the RTL and the emulation library have clear, separate models. The two leaf cells below are placeholders for library cells supplied by the technology or emulator vendor; the point is the structure, not the leaf names.

~~~systemverilog
module clock_gate_wrap (
  input  logic clk,
  input  logic en,
  output logic gclk
);
\`ifdef EMULATION
  // Emulation library cell: clock-gating aware mapping
  emul_icg_cell u_icg (.clk(clk), .en(en), .gclk(gclk));
\`else
  // Technology ICG cell used for synthesis / silicon
  tech_icg_cell  u_icg (.CP(clk), .E(en), .Q(gclk));
\`endif
endmodule
~~~

The wrapper keeps the RTL portable, documents that the gating is intentional, and gives the emulation team a single place to bind a validated model. Note that an ICG cell has a latch on the enable inside the library cell, so the enable must meet the cell's setup and minimum-pulse requirements; a hand-built latch-plus-AND gate outside a library cell is not equivalent in verification or silicon.

For multi-clock systems, group logic by clock domain, keep synchronisers intact, keep generated clocks behind named wrappers, and tell the emulator runtime the exact frequency ratio or relationship between clocks. Incoherent ratios or unconnected clocks at bring-up cause failures that look like RTL bugs but are configuration bugs.

#### Memories

Memories are usually the largest part of a modern SoC and the most common source of emulation resource surprises. Emulation platforms map memories to on-device RAM, dedicated memory boards, external DDR or blackbox models. Good practices:

- Put every RAM and ROM behind a consistent memory wrapper with simple, single-clock or well-defined dual-port behaviour. Avoid generating memories from irregular register arrays with asynchronous reads unless the tool explicitly supports them; inferrable RAM templates map far more reliably.
- Keep memory sizes and port counts realistic. FPGA block RAM and ultra-RAM have limited ports, widths and depths; a memory that infers fine in simulation may need banking, replication or external storage in emulation.
- Decide how memory contents are initialised. A boot ROM or firmware image should be loaded through the emulator's memory-image mechanism or through backdoor writes; verify the load address and contents before boot.
- Model large external memory (DDR) through a memory board, a DDR speed bridge or a memory model. Ensure the memory controller's training/initialisation sequence matches the model: an emulated DDR controller and a simplified behavioural DDR model must agree on the startup handshake the controller expects, or the controller may wait forever or calibrate incorrectly.
- Be aware of initialisation time. Filling a gigabyte of emulated memory or loading a large memory image at bring-up can take real wall-clock time; plan how snapshots and memory initialisation images will be stored and restored.

#### Analog, PHY and mixed-signal blocks

PLLs, SerDes, DDR PHY, USB PHY, Ethernet PHY, ADCs, DACs and power-management blocks do not map to digital emulation logic. They are handled in one of three ways:

1. **Blackbox or bypass** the analog block and replace it with a small digital model for the interface the rest of the chip sees. For example, a PLL model might synthesize a lock output after a programmable delay, while a SerDes wrapper exposes parallel symbol streams through a speed bridge or transactor.
2. **Connect a speed bridge** to the emulator I/O so the digital controller talks to real PHY hardware, an external memory or a protocol partner. This is common for PCIe, Ethernet, USB, DDR and display interfaces.
3. **Model at the boundary** with a behavioural digital transactor on the host or emulator. This verifies the digital protocol and controller interaction but cannot validate analog timing, signal integrity, jitter or electrical compliance.

Make every abstraction explicit in the verification plan: what is replaced, what its contract is, and what cannot be verified because of it.

### Step 2: Compile and synthesis

The emulation compiler elaborates the design and maps it to the target platform's resources. For custom emulation processors this is a special compilation; for FPGA-based systems it includes logic synthesis, mapping, packing and place-and-route. In both cases the compiler handles more than a simulator would:

- **RTL analysis and synthesis**: converts SystemVerilog to gates or emulator primitives, checks for unsupported constructs, reports latches, unresolved modules, combinational loops and multiple drivers.
- **Resource mapping**: technology mapping to logic cells, carry chains, multipliers/DSP blocks, memory and special primitives. Arithmetic-heavy blocks and wide muxes may need different implementations or may not meet timing at the target emulation clock.
- **Memory compilation**: splits large memories into physical RAM banks or blackboxes them to external memory/transactor models; creates init images where supported.
- **DFT and test-mode handling**: scan chains, memory BIST, test controllers, clock test muxes and boundary-scan logic are normally bypassed or tied to functional mode during emulation. If the design has a scan-enable or test-mode pin that is left floating, the emulated design may sit in test mode. Constraints must force functional mode; if test logic cannot be mapped, wrapper/blackbox it with functional-mode tie-offs.
- **Clock and reset network**: identifies clock roots, generated clocks, gated clocks and resets; maps them to emulator resources and reports clock-related failures early.
- **Instrumentation insertion**: probes, triggers, checkers and debug logic that are compiled in at this stage cost resources and influence routing. Plan them with the design, not after the first image.

Compile and synthesis errors should be resolved with the same discipline as synthesis for silicon. Emulation compile logs are long; the first error is usually the real one, and a single unsupported construct can cascade into hundreds of downstream messages.

### Step 3: Partitioning across devices

When the design does not fit on one device, it must be split into partitions. Partitioning is both an automatic optimisation problem and a human floorplanning decision. Bad partitions cause long place-and-route runs, timing failures, insufficient inter-device bandwidth and painful debug.

Key partitioning principles:

- **Cut on registered boundaries.** Split where signals pass through flip-flops or clean interface boundaries (bus bridges, pipeline registers, FIFO wrappers). A cut through combinational logic creates a long inter-device path that must traverse device pins, board traces and TDM logic, usually failing timing at the target emulator clock. Modern partitioners can insert retiming or pipeline registers at cuts under some conditions, but each such transformation must preserve cycle behaviour and is best handled by the tool with constraints rather than assumed.
- **Minimise the cut-set bandwidth.** Each signal crossing devices consumes a pin or a TDM slot. Wide buses, crossbars, cache-interconnect traffic and DDR data paths are expensive across partitions. Keep tightly coupled blocks (CPU and its caches/L1, DMA and its local buffers, memory controller and its PHY interface) on the same device when possible.
- **Balance per-device resources.** Check logic utilisation, flip-flop count, block RAM, ultra-RAM, DSP slices, clocking resources and I/O pins per device, leaving margin for instrumentation and routing. One device at 98% utilisation will stretch place-and-route and fail timing; another at 50% wastes capacity.
- **Plan for time-division multiplexing (TDM).** When logical signals across a partition outnumber physical pins, the emulation system can multiplex several logical signals onto each physical connection using a pin multiplier. The emulator runtime schedules the transfers at a higher internal rate. TDM rescues pin-limited designs, but high TDM ratios reduce effective cross-partition bandwidth, consume emulator routing resources and can lower the achievable design clock. Do the pin and bandwidth arithmetic before partitioning.
- **Keep clock domains coherent per device.** Splitting a small clock domain across devices adds synchroniser and clock-distribution complexity. Group each clock domain with its clock generation and reset logic where feasible, and declare all clock relationships to the runtime.
- **Place memories deliberately.** Large memory banks may be fixed resources on particular boards or devices. A CPU and its tightly coupled memory should stay together; external DDR controller ports should be near the speed bridge or memory board connections; avoid long cross-device paths to high-traffic memories.

A simple pin-budget check for a two-device partition looks like this: suppose 260 single-bit signals cross from device A to device B and the platform allows 160 pins with support for a TDM ratio of up to 4. At ratio 2, the logical capacity is 320 bits, so 260 signals fit with 60 bits of headroom but every cross-device signal effectively uses half the available transfer slots. At ratio 3 or 4, headroom grows but bandwidth per signal falls. If those 260 signals include a 128-bit memory data bus toggling every cycle, the partition is likely bandwidth-bound even if pin-count arithmetic fits; the better partition keeps the memory controller and memory interface on one device and moves low-bandwidth control/status signals across the boundary.

### Step 4: Place and route and timing closure

Each device's netlist goes through place and route at the target emulation clock. The emulator clock is much slower than final silicon, so timing closure is usually far easier than ASIC timing closure — but not automatic. Wide adders/multipliers, deep combinational logic (for example a large CAM or priority encoder), cross-device cuts, high-fanout resets and clock enables, and congestion around probe logic can all fail timing.

Team practices that shorten timing closure:

- Target a realistic emulation clock from the start. A 1 MHz target is typical for large SoC emulation; trying for 4 MHz on a control-heavy design can turn a one-hour place-and-route into an all-day fight. Choose the speed the tests actually need.
- Review timing constraints. Timing exceptions written for silicon (multicycle paths, false paths, clock groups) are not automatically valid for emulation. A false path that is functionally real logic will break the emulated behaviour if the tools ignore its delays; a multicycle path must reflect real cycle semantics. Work with the emulation compiler's constraints, not blindly copied SDC files.
- Keep generated clocks and clock relations declared; unresolved generated clocks create unconstrained paths that fail timing or run incorrectly.
- Reduce congestion: place probes selectively, avoid placing large probe muxes in the middle of the design, and split wide debug buses into probe groups that are enabled only when needed.
- Use incremental place-and-route after small RTL changes where the platform supports it. For large systems, compile and route one partition at a time while locking unchanged partitions; changing one block should not require re-routing the whole SoC.

### Step 5: Image build and Step 6: Bring-up

The build produces device images (bitstreams or emulator code), memory initialisation images, a partition map, probe/trigger configuration, clock/reset configuration and transactor software. Bring-up is a staged debug process in its own right:

1. **Load the image and start clocks.** Confirm the emulator recognises every device and the runtime reports the design as running.
2. **Check clocks and resets.** Probe clock outputs (through an emulator hardware probe or a divided visible clock if available) and read reset nets or status signals. Confirm all resets release in the right order and that no domain is held in reset.
3. **Test the host-emulator channel.** Use a minimal transactor operation — a single register read, a UART character, a known memory read through a backdoor path. If this fails, fix the transactor, clock ratio and address map before suspecting the DUT.
4. **Sanity-test the DUT.** Run a tiny directed test that exercises a simple path (read an ID register, write a scratch register and read it back, toggle an LED/GPIO). This proves the image, transactors, clocks and reset all work together.
5. **Load memories and firmware.** Verify ROM/RAM contents by backdoor reads before releasing a CPU. Check boot vector, stack pointer and memory controller initialisation.
6. **Run the shortest meaningful software/UVM test.** Only after the sanity tests pass should long regressions begin.

> **Quick check:** Your first emulation image loads and runs, but a simple register read from the host UVM driver always returns zero. List four things to check before filing an RTL bug. **Answer:** Check that the transactor is bound to the correct design interface and that its clock is running; verify the address map and byte-lane mapping in the proxy and BFM; confirm the DUT block is out of reset and its clock is enabled; confirm the memory/register image and read path (including bus protocol response and any blackbox tied off to zero). Only after these are excluded is an RTL bug the likely explanation.

### Managing build turnaround

Because an emulation build can take hours, teams structure work to avoid rebuild loops:

- **Freeze RTL at milestones.** Verify blocks in simulation first; use emulation for integration, system tests and software. Keep a small diffusion of RTL changes per emulation build.
- **Use incremental and partition-level compilation.** Tools can reuse unchanged partitions or technology-mapped blocks. Change only the affected partition for small fixes, and keep a known-good baseline image.
- **Start with a small but representative configuration.** For early bring-up, reduce parameter sizes (fewer cores, smaller caches, reduced channel count) where the architecture allows, then build the full configuration once the flow works. Keep at least one configuration that exercises every interface crossing and corner case.
- **Stage instrumentation.** Build a smoke image with minimal probes for software bring-up, and a debug image with full probes/triggers only when needed. Extra instrumentation costs capacity, timing and run speed.
- **Version everything.** Record the exact RTL revision, emulation compiler version, device images, memory images, transactor version, runtime scripts and host testbench revision for every run. An emulation bug that cannot be reproduced from a recorded setup is very expensive.

## Co-emulation, transactors and testbench integration

### What runs where

The fundamental split in co-emulation is between synthesizable hardware and behavioural software. The following table is the default starting point; exact boundaries vary with the transactor and verification plan.

| Component | Typical location | Why |
|---|---|---|
| DUT RTL | Emulator hardware | Must run at high cycle throughput; must be synthesizable |
| Synthesizable BFMs / protocol agents | Emulator hardware | Generate or respond to pin-level protocol traffic at emulation speed |
| Synthesizable checkers / assertion subset / error counters | Emulator hardware | Cycle-level checks that cannot be done on the host without per-cycle pin access |
| UVM test, sequences, virtual sequences | Host | Classes, objects, queues, dynamic arrays and randomisation are not synthesizable |
| UVM driver / monitor replacement proxies | Host | Convert sequence items to transactor messages and analyse returned transactions |
| Scoreboards, coverage collectors, analysis components | Host | Full UVM/TLM and dynamic data structures; transaction-rate traffic is manageable |
| Firmware, boot ROM, drivers, OS, applications | Emulated CPU (inside emulator) and/or host via speed bridge | Runs on the emulated processor at emulation speed; real software validation |
| Console, JTAG, Ethernet, PCIe, USB interfaces | Host/speed bridge/real hardware | Speed bridges connect real protocols; virtual interfaces emulate them in software |
| Memory models | Emulator memory boards, speed bridge or host transactor | Large memories need dedicated storage; timing/behaviour chosen to fit the controller |

The key architectural decision is what crosses the host-emulator boundary. Every crossing has latency and protocol conversion cost, so high-volume pin-level traffic should be generated on the emulator side (BFM), while high-level control, checking and transaction analysis stay on the host.

### Transactor architecture

A transactor is a pair of cooperating components: a **host-side proxy** that looks like a UVM driver/monitor (or a software API) to the testbench, and an **emulator-side BFM** that drives and samples the DUT's pins cycle by cycle. The two exchange messages over a co-emulation channel.

~~~text
 Host side (simulator/UVM)                       Emulator side (hardware)
 ┌───────────────────────────────┐              ┌────────────────────────────────┐
 │ sequence item                 │              │ synthesizable BFM              │
 │   │                           │  messages    │   │                            │
 │   ▼                           │  / channel   │   ▼                            │
 │ emulation driver proxy  ──────┼─────────────▶│ request mailbox / pipe         │
 │   (packs addr, data, kind)    │              │ pin-level protocol engine      │
 │                               │              │   │                            │
 │ emulation monitor proxy ◀─────┼─────────────│ response mailbox  ◀── DUT pins │
 │   (publishes analysis items)  │              │ monitors sample DUT outputs    │
 └───────────────────────────────┘              └────────────────────────────────┘
~~~

How the channel is implemented varies:

- **SCE-MI (Standard Co-Emulation Modeling Interface)** is an Accellera standard that defines a common modeling interface between verification environments and emulation/acceleration systems. It has evolved from function-based interfaces towards message-based transactor communication with channels, synchronisation and clock-ratio management. The standard's value is portability: a transactor written to SCE-MI can, in principle, run across compliant emulators from different vendors. Vendors also provide proprietary, often higher-performance APIs.
- **DPI-based co-emulation** uses SystemVerilog DPI-C calls across the host-emulator boundary, often for low-rate control/status or function-based transactors. Per-call round trips are expensive, so DPI is a poor choice for per-cycle pin wiggling or high-throughput streaming; message-based or vendor-specific channels are preferred for those.
- **Vendor message channels** provide optimised shared-memory queues, pipes or PCIe-based transports with batching, asynchronous completion and clock-aware scheduling. They are usually accessed through a SystemVerilog API, a C/C++/Python layer, or a UVM integration kit.

A host-side UVM driver proxy is structurally similar to a normal driver, but instead of driving pins cycle by cycle it sends transactions to the emulator-side BFM. The snippet below is illustrative: function names such as \`send_request\` stand for the vendor's co-emulation API and are not portable standard methods.

~~~systemverilog
// ILLUSTRATIVE host-side UVM proxy. The send_request / get_response calls
// are placeholders for a vendor SCE-MI, DPI or message-channel API.
class axi_emul_driver extends uvm_driver #(axi_item);
  \`uvm_component_utils(axi_emul_driver)

  virtual axi_emul_channel_if chan;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual task run_phase(uvm_phase phase);
    axi_item tr;
    forever begin
      seq_item_port.get_next_item(tr);
      chan.send_request(tr.write, tr.addr, tr.wdata, tr.strb, tr.resp);
      seq_item_port.item_done();
    end
  endtask
endclass
~~~

In a throughput-oriented environment, the driver proxy usually pipelines requests rather than blocking on one response at a time: a request thread pushes transactions into a channel queue, a response thread matches returned transaction IDs to the original items, and the monitor proxy independently publishes completed transactions on the agent's analysis port. The UVM sequence, sequence item, virtual sequence, scoreboard, coverage subscriber and configuration mechanism all remain exactly as they were in simulation. A typical emulation integration swaps only the driver and monitor layers through a factory override, a configuration setting, or an emulation-specific build macro, keeping the rest of the UVM environment reusable.

Similarly, the emulator-side BFM is not a UVM component. It is a synthesizable state machine that implements the bus protocol on the design's pins. For an AXI agent, for example, it might contain separate write-address, write-data, write-response, read-address and read-data state machines with small FIFOs to absorb channel latency. It reads request descriptors from an emulator-side mailbox, executes the protocol transactions according to the bus timing, and writes completion descriptors (including read data and response status) back to a response mailbox. The BFM must be designed for the target emulation clock and reset behaviour, and it must obey the same protocol rules as a simulation agent.

### Clock ratios and time synchronisation

The host testbench and the emulated design do not share a wall-clock. The emulator drives design clocks at its own frequency; the host simulator runs when the runtime gives it time and can be faster or slower than the emulator. Co-emulation runtimes manage this with explicit time synchronisation:

- The emulator-side BFM runs in a design clock domain. Incoming requests are synchronised into that clock domain, and completion responses are sent back asynchronously to the host.
- A co-emulation clock ratio determines how host model time relates to emulator clock cycles. A correct ratio ensures a host delay or timeout corresponds to the intended number of emulator clocks. Getting this wrong causes testbench timeouts that are too short or too long, or sequences that appear to hang.
- The DUT must not stall indefinitely waiting for a host response unless the protocol allows backpressure. The BFM's queues and the host proxy's scheduling must collectively sustain the required transaction rate; otherwise long bursts run slower than expected or trigger protocol watchdogs.
- For designs with multiple unrelated clocks, the emulator runtime must be configured with the clock relationships. Transactors on different clock domains must synchronise through the emulator-side BFM, not by assuming host time equals any one design clock.

> **Quick check:** A host UVM driver sends one single-beat transaction and waits for the response before sending the next. The testbench reports thousands of cycles of idle time between transactions and the regression is far slower than expected. Is the emulator clock wrong? **Answer:** Probably not. The bottleneck is host round-trip latency: each transaction waits for a host-to-emulator request and an emulator-to-host completion before the next begins. The fix is to pipeline or batch transactions (or use a burst sequence and a pipelined proxy/response handler) so the BFM can stay busy while responses return asynchronously.

### Speed bridges, in-circuit emulation and hybrid setups

A **speed bridge** translates a standard interface between the emulator and the outside world. For example, an Ethernet speed bridge can connect the emulated SoC's Ethernet MAC to a real network or a host-side packet generator; a PCIe bridge can expose the emulated SoC as a PCIe endpoint; a DDR bridge can attach a real memory module or a high-capacity memory subsystem. Speed bridges are essential when the design's value depends on real protocol partners or on transfer volumes too large for message-level transactors.

In **in-circuit emulation (ICE)**, the emulated design is connected to real hardware so that software and peripherals run as they would in the final system. Typical patterns include:

- A real processor board or host CPU talking to the emulated peripheral subsystem over PCIe or a custom bridge; this is useful when the CPU is already available or when software must run on a fast processor while the new peripheral logic is emulated.
- The emulated SoC's CPU running firmware and talking to real Ethernet, UART, USB, storage or sensor devices through speed bridges.
- A real device-under-test environment (for example a camera sensor or display panel) connected to the emulator so driver software can be developed against realistic traffic.

ICE introduces new failure sources: the bridge itself can have bugs, real devices have timing and behaviour that models do not, and the emulator's clock ratio must match the bridge's assumptions. Always validate the bridge with a known-good test pattern or loopback before blaming the DUT.

A **hybrid** setup combines an emulator with a software model — typically a virtual prototype or SystemC/TLM model of the rest of the system. The emulated RTL is wrapped in a transactor that converts pin-level activity to TLM transactions, and the virtual platform models CPUs, memories or peripherals that are either not yet available in RTL or run faster in software. Hybrid emulation is useful for early software bring-up when only part of the SoC exists, and for system-level performance exploration. Its accuracy is limited by the abstraction of the software model and the transactor conversion; results must be interpreted accordingly.

## Debug, visibility and observability

Emulation trades visibility for speed. In simulation every signal exists in memory and can be added to a waveform at any time. In emulation only signals deliberately made observable by the build or runtime can be captured, and every probe consumes routing resources, memory and potentially clock frequency. Debug must therefore be designed alongside the RTL and transactors.

### Probes, triggers and waveform capture

Most emulators provide an on-chip/debug subsystem with three ingredients:

- **Probes** select internal signals or expressions to observe. They are grouped, routed to capture logic and limited in number and bandwidth. Some platforms allow late or dynamic probe insertion without a full rebuild, while others require rebuilding the image; in either case extra probes cost capacity, speed or both. Plan the critical interfaces, state machines, error flags and interrupt lines up front.
- **Triggers** define when to start, stop or mark a capture. A trigger expression can combine probed signals and counters, such as "start capture when the DMA error flag rises", "capture the window before and after an interrupt is acknowledged", or "trigger on the fifth AXI read with a specific ID". Triggers let you run for billions of cycles and capture only the few thousand cycles around the event of interest.
- **Capture buffers and waveform memory** store a fixed depth of samples. A circular buffer keeps the most recent cycles and, on trigger, freezes a window before and after the event. Capture depth, sample width, trigger count and multiplexing all trade against emulation resources and speed. Capturing every probed signal for a million cycles is rarely possible; capturing 256–4096 cycles around a trigger is typical.

Because capture is limited, combine hardware triggers with **software markers**. A firmware write to a debug/progress register (a "breadcrumb" or "phase register") is easy to probe and creates a meaningful trigger event in a long boot. Similarly, a host transactor can log the transaction that immediately preceded a failure. The most effective debug plans capture both the transaction-level context from the host and a short, well-chosen cycle-level waveform from the emulator.

> **Quick check:** A firmware stress test hangs once in every few million cycles. You build the debug image with probes on the UART and on a software progress register, and you set a trigger to capture 1,000 cycles before and 1,000 cycles after the last progress update timeout. Why is a timeout trigger better than starting waveform capture at time zero? **Answer:** Capturing from time zero would overflow a small capture buffer long before the hang, and capturing continuously at depth slows or overloads the emulator. A timeout trigger uses a watchdog in the testbench/runtime to notice that progress stopped and then captures a window around the last known-good activity, which is exactly the region needed to see where execution stalled.

### Synthesizable checkers for always-on checking

Host-side UVM monitors only see transactions that pass through a transactor. Internal protocol violations, illegal signal combinations and rare state-machine lockups inside the emulated design are invisible unless checked on the emulator. Since most emulators support only a limited SVA subset, the robust approach is a **synthesizable checker**: plain RTL that monitors an interface, maintains error state and exposes counters or sticky flags that the host can read via a transactor, backdoor access or probe.

Here is a reusable checker for a valid/ready stream interface. It checks the rule that once \`valid\` is asserted while \`ready\` is low, \`valid\` remains asserted and \`data\` remains unchanged until the transfer is accepted.

~~~systemverilog
module stream_protocol_checker (
  input  logic        clk,
  input  logic        rst_n,
  input  logic        valid,
  input  logic        ready,
  input  logic [31:0] data,
  output logic        err_sticky,
  output logic [31:0] err_count
);
  logic        stalled_q;
  logic [31:0] data_q;

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      stalled_q  <= 1'b0;
      data_q     <= '0;
      err_sticky <= 1'b0;
      err_count  <= '0;
    end else begin
      stalled_q <= valid && !ready;
      data_q    <= data;
      if ((stalled_q && !valid) || (stalled_q && (data != data_q))) begin
        err_sticky <= 1'b1;
        if (err_count != 32'hFFFF_FFFF)
          err_count <= err_count + 32'd1;
      end
    end
  end
endmodule
~~~

This checker is deliberately written in synthesizable RTL: a one-bit history flag, one data register, a sticky error flag and a saturating counter. It uses no classes, queues, delays, SVA local variables or \`$error\` formatting, so it maps to emulation hardware like any other register-transfer logic. The host reads \`err_sticky\`/\`err_count\` through a status register or trigger connection; the sticky flag also serves as a trigger condition for waveform capture. In simulation, the equivalent SVA property is concise:

~~~systemverilog
// Simulation-side SVA equivalent of the same protocol rule
a_valid_hold: assert property (@(posedge clk) disable iff (!rst_n)
  valid && !ready |=> valid && $stable(data));
~~~

Both checks have value. Simulation gives readable assertion messages, full 4-state semantics, and coverage of the property; the emulation-side checker runs at megahertz across billions of cycles when full SVA is unavailable in hardware. Be careful to keep the two consistent so they do not disagree about reset behaviour or the first valid cycle after reset. Note that \`data != data_q\` is a 2-state comparison in emulation hardware; X-specific checks belong in simulation.

**AXI burst boundary checker example.** AXI4 INCR bursts must not cross a 4 KB address boundary. The following synthesizable checker flags a burst on the write-address channel whose byte range would cross one. It assumes INCR bursts (\`awburst == 2'b01\`); FIXED bursts keep a single address and WRAP bursts need their own container-boundary rule, so extend the checker accordingly if the master uses them.

~~~systemverilog
module axi4_incr_4k_checker (
  input  logic        clk,
  input  logic        rst_n,
  input  logic        awvalid,
  input  logic        awready,
  input  logic [31:0] awaddr,
  input  logic [7:0]  awlen,
  input  logic [2:0]  awsize,
  input  logic [1:0]  awburst,
  output logic        err_sticky,
  output logic [31:0] err_count
);
  logic [63:0] start_addr;
  logic [63:0] bytes;
  logic [63:0] end_addr;

  always_comb begin
    start_addr = {32'b0, awaddr};
    bytes      = (64'd1 << awsize) * ({56'b0, awlen} + 64'd1);
    end_addr   = start_addr + bytes - 64'd1;
  end

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      err_sticky <= 1'b0;
      err_count  <= '0;
    end else if (awvalid && awready && (awburst == 2'b01)) begin
      if (start_addr[63:12] != end_addr[63:12]) begin
        err_sticky <= 1'b1;
        if (err_count != 32'hFFFF_FFFF)
          err_count <= err_count + 32'd1;
      end
    end
  end
endmodule
~~~

A read-address counterpart for \`arvalid\`/\`arready\`/\`araddr\`/\`arlen\`/\`arsize\`/\`arburst\` follows the same pattern. For a DMA engine that supports wrap bursts, the wrap container is aligned to \`(awlen + 1) * 2^awsize\` bytes, and the checker must flag bursts whose container crosses 4 KB rather than simply comparing start and end addresses.

### Backdoor access and state inspection

Emulator runtimes expose backdoor APIs to read and write registers, memories, transactor queues and internal state while the design is paused. Backdoor access is invaluable for:

- loading firmware, boot ROM contents or test data without simulating a boot loader;
- reading a checker's error counter or a status register without going through a slow bus transaction;
- injecting errors or corrupting memory to test error handling;
- inspecting CPU register state and memory when software hangs;
- polling long-running status flags efficiently without consuming transactor bandwidth.

Backdoor semantics matter. A backdoor write bypasses bus logic, caches and side effects, so it can create impossible states: writing a cache's backing memory without invalidating the cache, changing a peripheral register without triggering its bus side effects, or modifying memory while a DMA engine is reading it. When you use backdoor operations for test setup, confirm the design's invariants are restored or saved from a coherent point. For debug reads, pause the design and understand that reading shared state can race with clocked activity if the design is running.

### Save/restore snapshots

A **snapshot** (save/restore) captures the complete emulation state — registers, memories, FIFOs and internal state — so a later run can resume from that exact point instead of replaying the full boot or stress sequence. This is one of emulation's most powerful features:

- Boot Linux or run a long initialisation once, save a snapshot, then restore it for each test that focuses on a driver or application.
- Reproduce a rare bug: when a trigger fires after billions of cycles, save the state and restore it repeatedly with probes enabled to explore the failure without rerunning the whole test.
- Binary-search a failure point or test an RTL workaround quickly from a late state.

Snapshots have important caveats:

1. **They belong to a specific image and configuration.** After RTL changes and a rebuild, the old snapshot is generally invalid because register and memory layouts or timing differ. Regenerate snapshots as part of the build baseline.
2. **They cover emulator state, not necessarily host state.** Restoring put the DUT back to time t, but the host-side UVM testbench, transactor queues, sequences and scoreboard may still be at time t + N. A restore must be paired with a host-side reset/resynchronisation plan, or the testbench must be designed to start from the snapshot point.
3. **External interface state matters.** Real peripherals connected by speed bridges, external memory contents or network peers may not be rewound. After restore, the DUT may see a partner device that is in a different state, causing spurious failures.
4. **Save and restore take time and storage.** Large memories make snapshots large; saving and loading can take seconds to minutes. Use them at stable quiescent points where possible.

> **Quick check:** A snapshot taken after Linux boots works for one test, but the second test that restores the same snapshot immediately fails with a UART protocol error on the host. What went wrong and how do you fix the testbench? **Answer:** The DUT was restored to the snapshot point, but the host-side UART transactor, driver/monitor queues and testbench state were left at the point from the end of the previous test. The host must be reset or resynchronised to the snapshot point (restart the relevant UVM test phase/agents and reopen transactors cleanly, or restore in a fresh simulation run) so both sides agree on time, queued data and protocol state.

### Debug workflow and failure triage

When an emulation run fails, the fast path is to classify the failure before staring at waveforms. The following triage table covers the common categories.

| Symptom | Likely causes | First checks |
|---|---|---|
| Host transactor times out on first access | Transactor not connected, wrong clock, wrong interface binding, emulator not running, clock-ratio mismatch | Check runtime logs, transactor binding, BFM clock, reset state; run a minimal loopback/ID read |
| DUT runs but produces no UART output | Reset held, boot ROM not loaded/incorrect boot vector, clock stopped, UART baud divisor wrong, watchdog resetting, CPU stuck on exception | Probe resets/clocks, backdoor-read PC and boot memory, check reset vector and UART init, step with JTAG or instruction trace |
| Results work at low speed but fail under stress | Testbench race, transactor queue overflow/backpressure, model latency, RTL bug that manifests after many cycles, power/reset irregularity | Check transactor FIFO status and host queue depth, run with probes disabled, replay failure in simulation with captured transactions |
| Works in simulation, fails in emulation | 2-state X difference, uninitialised register, unsynthesized construct behaving differently, clock/reset model difference, test-mode pin floating, blackbox model mismatch | Compare reset/init, run X-prop checks in simulation, inspect lint/build warnings, verify blackbox contracts and DFT tie-offs |
| Build passes in smoke, fails after RTL change | New unsupported construct, timing regression, partition pin/bandwidth change, memory overflow, new probe congestion | Read first compile/timing error, compare resource reports and partition map with baseline, rebuild one partition incrementally |
| Failure is not reproducible | Uninitialised state, asynchronous host/transactor timing, real I/O or external memory, missing snapshot/seed record | Capture seeds and transaction logs, fix initial state, use deterministic trigger conditions, snapshot before the suspected window |

A disciplined debug loop: reproduce the failure deterministically, capture the transaction log around it, trigger a waveform window on the event, use backdoor reads to inspect state, then form a hypothesis and test it with a targeted probe or simulation replay. If the failure involves 2-state/X behaviour or unsupported SVA, reproduce it in RTL simulation from reset using the software image or captured transaction stream, where full visibility and 4-state semantics are available. Do not make RTL changes based only on an emulation waveform without understanding whether the waveform reflects a modelling artefact or a real design bug.

## Software bring-up and system validation

### Why software teams live on emulators

For a modern SoC, software is a larger and later schedule risk than RTL. Firmware boots the chip, sets up clocks and power, trains memory, configures security, initialises caches and MMUs, probes devices and runs an operating system. Simulation cannot execute hundreds of millions of boot cycles in a practical time. An emulator lets firmware, drivers, bootloaders and OS bring-up start months before silicon, with much better visibility than an FPGA prototype and with the ability to snapshot and replay.

Software bring-up on an emulator typically follows stages:

| Stage | Goal | What to verify |
|---|---|---|
| Reset and boot fetch | CPU fetches the reset vector and runs the first instructions | Reset release order, boot ROM contents, clock frequencies, bus response to instruction fetch |
| Console and debug | Get early output and debug access working | UART baud/clock configuration, JTAG debug connection, memory-mapped debug registers |
| Memory initialisation | Bring up caches, MMU and external memory controller | DDR controller handshake with memory model/PHY model, memory size detection, basic read/write test, cache coherency |
| Drivers and OS boot | Boot bootloader and kernel/RTOS | Interrupt routing, timers, DMA, storage/network drivers, device-tree/ACPI tables, scheduler ticks |
| System stress | Exercise long-running workloads | Multi-core coherency, DMA stress, error recovery, suspend/resume, thermal/power-management software flows (where modelled) |
| Application validation | Run real software stacks and protocols | End-to-end use cases, protocol compliance at transaction level, performance software tuning |

Before booting software, run through a **software bring-up checklist**:

- The memory image is loaded at the correct addresses (boot ROM, firmware, device tree, root filesystem) and backdoor reads confirm the reset vector and vector table.
- Every clock domain runs at the intended frequency ratio; UART baud rates and timer counts match the software's assumptions.
- Every reset is released in the right order and for long enough; reset causes and boot-mode pins are strapped correctly.
- Interrupt lines are wired to the right interrupt-controller inputs and the CPU's interrupt input is enabled.
- Debug console (UART/JTAG/semihosting) is connected through a working transactor; a watchdog either is disabled or is serviced by software.
- Scan/test/debug mode pins are strapped to functional mode; DFT logic is not intercepting functional paths.
- Memory controllers and models agree on initialisation; cache and MMU configurations are coherent with physical memory.

### Performance measurement and its limits

Emulation gives cycle counts and throughput measurements for software and hardware interaction that simulation cannot reach. For algorithmic tuning, cache behaviour, interrupt latency in cycles and bus contention, cycle counts from emulation can be meaningful if the memory system and transactors model the relevant latencies. However:

- **Emulation wall-clock speed is not silicon speed.** A 1 MHz emulator running a 1 GHz design is not a performance predictor; you use emulated cycles as a proxy, not seconds.
- **Transactor latency distorts I/O-heavy workloads.** A UART or network transactor may be slower or faster relative to the CPU than real hardware. Use speed bridges or on-emulator BFMs for realistic throughput measurements.
- **Memory model latency matters.** A simplified DDR model or emulator memory board has different latency and bandwidth from real DDR. Cycle-accurate performance work needs a calibrated memory model and an understanding of its fidelity.
- **Analog and power-up effects are absent.** PLL lock times, voltage ramp, clock-tree skew, body bias and thermal effects are not modelled by digital emulation; software that depends on real-time analog delays must be validated differently.
- **Instrumentation changes timing.** Probes, triggers and host polling can slow the emulation and, in rare cases, interact with transactor scheduling. Measure performance on a minimally instrumented image.

### Long stress tests and regression

Emulation shines in long stress and error-recovery tests: millions of cycles of random DMA traffic, repeated suspend/resume, boot loops, network packet storms, storage error injection and multi-core coherency exercises. Good practice for emulation regressions:

- Make tests seed-deterministic at the transaction level and log seeds, software images, firmware builds and RTL revisions.
- Include frequent checkpoints (synthesizable error counters, host scoreboards, software assertions) so failures are detected close to where they occur rather than at the end of a multi-hour run.
- Use a small set of critical triggers and probes in regression images; keep full debug instrumentation for a separate debug image.
- Save snapshots at stable milestones (after boot, after driver init) to shorten subsequent tests, while ensuring host-side state is reset consistently.
- Run a fast smoke suite on every new image before launching overnight stress runs; a broken clock or transactor that wastes a whole night is expensive.
- Track coverage: functional coverage on the host from transactor transactions, plus code/assertion coverage where the emulator supports it. Coverage from emulation often needs merging with simulation coverage and may exclude non-synthesizable or blackboxed logic; plan how signoff coverage will be accounted for.

## Worked example: subsystem emulation from build to bug

Consider a modest SoC subsystem, \`soc_emu_top\`, used to validate firmware, DMA and peripheral integration before tape-out. It contains:

- a 32-bit CPU core with instruction and data caches and an interrupt controller;
- an AXI4 interconnect with a memory-mapped path to a DDR controller and an AXI4-Lite bridge for peripherals;
- a DMA engine mastering AXI4 memory-to-memory transfers;
- a boot ROM at \`0x0000_0000\`;
- DDR memory at \`0x8000_0000\`, accessed through a DDR controller with a PHY interface;
- peripherals at \`0x4000_0000\`: UART, timer, GPIO and watchdog (the watchdog is disabled in early bring-up);
- an AXI slave port into the interconnect for host-driven UVM register and memory tests.

The goal is to boot firmware from DDR, print a boot banner over UART, run AXI/DMA register tests from UVM, and stress DMA transfers and timer interrupts for 300 million cycles.

### Partitioning and build plan

There are two emulation devices and a memory board. The partition is chosen around bandwidth and locality:

- **Partition A (compute and memory):** CPU, caches, interrupt controller, AXI4 interconnect, DMA engine, DDR controller and boot ROM. The DDR controller's memory interface connects to the emulator memory board, keeping the widest, highest-bandwidth bus local to one device and the memory resources.
- **Partition B (peripherals):** UART, timer, GPIO and watchdog. The AXI4-Lite bridge is registered at the partition boundary; the bridge's request/response bus, eight interrupt lines and a few sideband signals cross between devices.
- **Cut accounting:** the registered boundary has about 158 logical signals crossing partitions. Each device link provides 96 physical pins. A TDM ratio of 2 gives 192 logical slots, enough for the 158 signals with 34 slots of headroom. Because the peripheral bridge is AXI4-Lite with low transaction frequency, the reduced per-signal bandwidth from TDM is acceptable. The DMA-to-DDR datapath stays inside Partition A, so no high-bandwidth bus crosses the device boundary.

The build is planned as follows:

1. **Readiness review.** Remove simulation delays from the RTL, replace a behavioural PLL with a digital lock model and blackbox the DDR PHY behind a wrapper that presents a simplified memory interface to the controller. Replace the hand-coded clock gate in the UART with a wrapper around a library ICG cell (or convert it to a clock enable). Tie off scan-enable/test-mode pins to functional mode. Ensure every memory uses the standard wrapper. Run emulation lint and fix two unsupported constructs and one unintended latch before compiling.
2. **Instrumentation.** Add probes on the AXI4-Lite bridge signals, the 8 interrupt lines, the DMA AXI4 master's write-address channel (\`awvalid\`, \`awready\`, \`awaddr\`, \`awlen\`, \`awsize\`, \`awburst\`), \`dma_done\`, \`dma_err\`, \`ddr_init_done\`, the boot-stage register and the UART TX/RX lines. Add synthesizable protocol checkers on the peripheral AXI4-Lite bridge, the DMA AXI4 master (including the 4 KB INCR boundary checker) and the UART stream. Plan three triggers: DMA error/4 KB violation, DDR initialisation timeout, and watchdog reset. Enable 2,048-cycle pre/post capture around DMA triggers with a reduced probe set in the smoke image.
3. **Transactors.** Build a host-side AXI master transactor proxy connected to the emulated AXI slave port for UVM register/memory tests, and a UART transactor proxy connected to the emulated UART for console I/O and firmware logs. Use a SCE-MI-style or vendor message channel with pipelined request/response paths so transactions are not serialised by host round trips.
4. **Build.** The initial full build completes in about four hours; place and route closes at 1.1 MHz, and the team runs at a conservative 1 MHz target. Smoke and debug images share the same RTL revision; the debug image includes all probes and triggers. Record the RTL revision, firmware binary, memory image, transactor build and runtime configuration in the run manifest.

### Bring-up and smoke tests

Bring-up proceeds in small steps, each with a clear pass condition:

1. Load the image, confirm clocks and resets, and verify no domain is held in reset.
2. From the host UVM AXI master, read the peripheral ID register at \`0x4000_0000\`; it returns \`0x534F4331\`. Write \`0xA5A5_5A5A\` to a scratch register and read it back. This validates the AXI4-Lite bridge, transactor path and peripheral partition clock.
3. Run a UART loopback/character test through the UART transactor and check the host monitor observes the transmitted bytes.
4. Backdoor-load firmware into DDR at \`0x8000_0000\`, verify the reset vector and a checksum of the first words, release the CPU from reset and capture UART output. Firmware initialises the timer, prints \`BOOT OK\`, then idles waiting for interrupts.
5. Run a host UVM smoke sequence with an AXI-DMA memory copy and timer interrupt. The scoreboard compares copied memory through the AXI transactor and checks the interrupt count. If this passes, the subsystem is ready for long stress.

At 1 MHz, a 300-million-cycle stress run takes about 5 minutes of pure emulation time (300 seconds), or roughly 8.3 minutes at an effective 0.6 MHz once debug instrumentation and transactor overhead are included. In simulation at an optimistic 200 Hz, the same run would take about 17.4 days, which is why this test only exists in emulation.

### Failure 1: a DMA protocol bug caught by checkers and a trigger

During stress, the host scoreboard reports a memory mismatch after a DMA transfer, and the synthesizable 4 KB checker on the DMA AXI4 master increments \`err_count\`. The debug image trigger is configured on \`err_sticky\`, capturing 2,000 cycles before and 500 cycles after the violation. The captured waveform shows a write burst with \`awaddr = 0x8000_0FF0\`, \`awlen = 5\` (six beats), \`awsize = 3\` (eight bytes per beat) and \`awburst = INCR\`. The burst starts at offset \`0xFF0\` in its 4 KB page and covers 48 bytes, ending at \`0x8000_101F\`; it crosses the 4 KB boundary, violating AXI4 rules. The downstream interconnect/slave responds with an error or truncates the transfer, which explains the memory mismatch.

The engineer classifies the failure: the host transactor and BFM are working because register tests and other DMA transfers pass; the monitor's transaction log shows the exact violating burst; the synthesizable checker and the waveform agree. This is an RTL bug in the DMA engine's burst-splitting logic: it computes burst length from remaining bytes but never checks the 4 KB boundary to split the transfer into two or more bursts. The fix updates the burst-length calculation to clamp each burst so it ends before the next 4 KB boundary, then continues with a new burst for the remaining bytes. A directed case with \`awaddr = 0x8000_0FF0\` and transfer size 64 bytes is added to the simulation regression, and the 4 KB synthesizable checker is retained for emulation. Because the snapshot from the failing run belongs to the old image, the team rebuilds the peripheral/DMA partition incrementally (about 45 minutes), regenerates the boot snapshot, and reruns the stress seed to confirm the mismatch and checker count are gone.

Lessons from this failure: the bug required a rare address alignment crossing, was missed by block simulation because the testbench never generated that alignment, was caught at emulation speed by a synthesizable checker, and was localised by a trigger-captured window. The UVM scoreboard told the team *what* failed; the emulator probes and snapshot told them *why*.

### Failure 2: a boot hang that is not an RTL bug

On a later build, firmware hangs before printing the boot banner, though the peripheral ID read still works. The elapsed run time exceeds the DDR initialisation timeout and the trigger captures no DMA activity. Triage proceeds through the checklist:

- Host transactor reads and writes on the peripheral bridge still pass, so the emulator clock, host channel and Partition B bridge are working.
- Backdoor reads show the CPU program counter near the boot ROM loop waiting on \`ddr_init_done\`.
- Probing the DDR controller interface shows the controller issuing a calibration/initialisation command but the DDR PHY model wrapper never asserts the expected completion signal.
- A diff of the RTL and build manifests shows that the previous day's DDR PHY wrapper model was replaced by a newer version whose initialisation handshake requires an extra acknowledge. The DDR controller RTL is unchanged. The integration mismatch is in the emulation model, not the DUT.

The wrapper model is corrected to match the documented PHY interface contract, the image is rebuilt, and boot proceeds. If the team had started by probing the CPU and UART for hours, they would have missed the model mismatch. Following the staged checklist — transactors first, then clocks/resets/memory, then CPU boot path, then peripheral interface models — found it quickly.

> **Quick check:** After the DMA RTL fix, an engineer tries to restore the old failing-run snapshot on the new image to avoid rerunning the 300-million-cycle stress test. The restore fails or behaves erratically. Why? **Answer:** Snapshots capture the state layout and contents of a particular emulation image. Changing RTL and rebuilding changes registers, state encoding, memory layout or routing/timing, so the old snapshot is not valid for the new image. The team must rebuild, regenerate the post-boot snapshot, and rerun the test; snapshots are valid only for the matching image and configuration.

## Strengths, limits and project planning

### Where emulation delivers the most value

- **Software bring-up before silicon.** Firmware, bootloaders, drivers, RTOS and OS boot on a realistic hardware model, years or months before first silicon, with console, JTAG and transaction-level checking.
- **Full-chip integration at scale.** CPUs, interconnect, DMA, memory controllers and peripherals that would simulate at fractions of a hertz run fast enough for real workloads, exposing integration bugs between blocks that block-level tests cannot see.
- **Long stress and error-recovery testing.** Billions of cycles of DMA, cache coherency, network/storage traffic and repeated suspend/resume reveal rare timing, arbitration and state-machine bugs that short simulation runs miss.
- **Debug visibility not available on silicon or prototypes.** Probes, triggers, waveform capture, backdoor state inspection and save/restore snapshots make rare failures reproducible and inspectable.
- **Cycle-count characterisation and performance exploration.** With calibrated memory and I/O models, emulation provides cycle-level performance data for software and architecture tuning earlier than silicon.
- **Reuse of UVM and software infrastructure.** Host-side UVM sequences, scoreboards, coverage and RAL remain reusable; software toolchains and debuggers connect through standard interfaces; formal/simulation tests can seed emulation scenarios.

### Where emulation is the wrong tool

- **Fast RTL block iteration and constrained-random closure.** Building an emulation image for a small block is wasteful; simulation gives faster compile/debug cycles, full SVA and coverage, 4-state semantics and dynamic testbench constructs.
- **X-propagation, reset and 4-state verification.** Emulation hardware is 2-state; X-related issues must be verified in simulation or with specialised X-propagation tools/modes.
- **Analog, mixed-signal, PHY electrical and timing validation.** Emulation models at digital boundaries cannot validate PLL jitter, SerDes eye diagrams, DDR electrical timing, signal integrity, ESD or power integrity. Silicon validation and analog simulation are required.
- **Static timing and physical signoff.** STA, power signoff physical, DRC/LVS and CDC/RDC structural tools own these questions; emulation does not replace them.
- **Real-time performance demonstrations.** FPGA prototypes or real silicon run at tens to hundreds of megahertz; emulators typically run at a few megahertz and use speed bridges, so they are unsuitable for demonstrations that demand real-time video/audio/network rates.
- **Small, one-off bug hunts on non-synthesizable models.** If the model uses SystemVerilog classes, real numbers or DPI in the DUT, emulation cannot compile it without major rewriting; simulation or formal is simpler.
- **Ultra-low-latency I/O workloads dominated by host round trips.** If every transaction requires a host-emulator round trip, the effective rate collapses and the emulator's raw clock rate is wasted; redesign the transactor/pipeline or use an on-emulator BFM/software-driven flow.

### Planning an emulation project

A successful emulation campaign starts with a plan that covers readiness, build, verification environment, software, debug and signoff:

1. **Define objectives and acceptance criteria.** Which software stacks, features, stress scenarios and cycle budgets must run? What results count as pass? Which tests stay in simulation? Write this down before booking emulator time.
2. **Plan the host/emulator split.** List every UVM component, BFM, memory model, transactor, speed bridge, probe, trigger, checker and software interface. Identify what must run on emulator hardware and what runs on the host.
3. **Emulation readiness review.** Run lint and synthesis subset checks, fix clocks/resets/DFT tie-offs, wrap memories and analog macros, and verify blackbox contracts. Give RTL owners a checklist and a target freeze date.
4. **Build early with a reduced configuration.** Get a minimal configuration booting and running a smoke test before the full SoC is ready. Early bring-up finds clock, reset, transactor and memory-model issues while the schedule still has room.
5. **Build debug infrastructure into the plan.** Allocate resources for probes, capture buffers and synthesized checkers; define triggers and snapshot points. Consider a smoke image and a debug image.
6. **Define software bring-up milestones.** Boot ROM, console, memory init, bootloader, OS, driver tests, stress. Each milestone has a pass test and an owner.
7. **Plan regression capacity and versioning.** Estimate image build time, emulation speed, test length and emulator availability; design the night regression to fit. Maintain manifests of RTL, images, firmware, transactors and scripts.
8. **Agree signoff evidence.** Decide how emulation results, coverage, protocol checker counts, software pass logs and open bug waivers are reported alongside simulation and formal results. Plan how emulation coverage merges with the rest of the verification plan.

> **Quick check:** A programme plans to tape out in six weeks and wants to start emulation now with the full SoC RTL. The full build is estimated at six hours, boot may take weeks to debug, and no software has run on the model yet. What would you recommend? **Answer:** Start with a reduced but representative configuration and staged bring-up (clocks/resets, transactors, memory, boot, UART) while the full configuration is being stabilised; involve the software team immediately with the reduced model; reserve emulator time for debug and long regressions; and keep block-level RTL iteration in simulation. Building the full SoC six hours at a time without a smoke test invites schedule disaster.

## Common beginner mistakes

1. **Treating emulation as "faster simulation".**
   - *What beginners do:* Drop the full UVM testbench, classes, queues, dynamic arrays, \`initial\` blocks and delays into the emulator build, expecting everything to compile and run.
   - *Why it breaks:* Emulation hardware implements a synthesizable subset; non-synthesizable constructs fail compile or are silently abstracted, and the boundary between host and emulator is ignored.
   - *Fix:* Keep UVM, dynamic testbench code and high-level software on the host; keep only synthesizable DUT, BFMs, checkers and memory wrappers on the emulator; plan transactors deliberately.

2. **Building before planning probes and triggers.**
   - *What beginners do:* Build the image first, run, hit a failure, then discover no internal signals are observable and every probe addition requires a multi-hour rebuild.
   - *Why it breaks:* Emulation has no free waveform access to every internal signal; probes, capture buffers and triggers consume resources and must be compiled in or configured.
   - *Fix:* Define the debug plan with the verification plan: probe the key buses, interrupts, error flags and state machines; create triggers for expected failure modes; separate smoke and debug images.

3. **Ignoring reset, clock and initial-state modelling.**
   - *What beginners do:* Rely on \`initial\` blocks, FPGA power-up values or unconnected resets; use combinational gated clocks and generated clocks without declaring them; assume hardware behaves like the simulator at time zero.
   - *Why it breaks:* Emulation hardware powers up in arbitrary/device-default states, 2-state hardware hides Xs, and undeclared or glitchy clocks map poorly. A register without proper reset causes unpredictable software or RTL behaviour.
   - *Fix:* Provide real resets with correct release order, use clock-enable style or wrappers for clock gating/ICGs, declare generated clocks and ratios, and validate clock/reset bring-up before debugging software.

4. **Forgetting DFT and test-mode tie-offs.**
   - *What beginners do:* Leave scan-enable, test-mode, memory-BIST or clock-test pins floating or tied through a wrapper that defaults to test mode.
   - *Why it breaks:* The emulated design can enter scan/test mode, bypass functional logic, gate clocks or corrupt memory during functional runs.
   - *Fix:* Force functional-mode tie-offs for DFT/test pins, blackbox or bypass scan/BIST logic, verify clock generation in functional mode, and make tie-offs part of the build checklist.

5. **Bad partitioning: cutting combinational cones and wide buses.**
   - *What beginners do:* Slice the design alphabetically or evenly by gate count, cutting wide AXI/DDR buses, long combinational paths and clock domains across devices, and ignoring pin/TDM bandwidth.
   - *Why it breaks:* Cross-device combinational paths fail timing; wide high-traffic buses saturate TDM links; clock/reset crossing adds complexity; place-and-route takes hours or fails.
   - *Fix:* Partition at registered boundaries, keep high-bandwidth clusters (CPU+cache+DDR, DMA+local buffer) together, account for pin count, TDM ratio and bandwidth, leave capacity headroom, and iterate floorplan with the partitioner.

6. **Underestimating build time and iterating RTL through full builds.**
   - *What beginners do:* Make frequent small RTL edits and launch full emulation builds each time, or wait until tape-out week to freeze RTL for emulation.
   - *Why it breaks:* Emulation builds take hours; a serial edit-build-debug loop destroys the schedule and wastes shared emulator capacity. Late unfrozen RTL invalidates snapshots and software tests.
   - *Fix:* Stabilise RTL in simulation first, freeze milestones, use incremental/partition builds, run reduced configurations early, and keep block debug in simulation.

7. **Serialising host transactions and using the wrong channel for the job.**
   - *What beginners do:* Send one host transaction and wait for its response before sending the next; wiggle pins cycle by cycle from the host; or use function-call DPI for high-throughput streams.
   - *Why it breaks:* Host-emulator round-trip latency dominates; the emulator sits idle between transactions; per-cycle interaction defeats emulation speed.
   - *Fix:* Use pipelined message channels with request/response IDs, batch/burst transactions, run high-rate protocol generation and monitoring in synthesizable emulator-side BFMs, and reserve host calls for transaction-level control/status.

8. **Checking only at the transaction boundary and missing internal protocol bugs.**
   - *What beginners do:* Rely solely on host UVM scoreboards that see transactions crossing a transactor; never add synthesizable checkers on internal interfaces.
   - *Why it breaks:* Internal bus violations, illegal handshakes, dropped beats and protocol errors may be hidden by bridges or only manifest as corrupted data much later.
   - *Fix:* Add synthesizable protocol checkers and error counters on critical internal interfaces (AXI, stream, DMA, peripherals), route their flags to probes/status registers, and use triggers on violations.

9. **Misusing save/restore snapshots.**
   - *What beginners do:* Restore a snapshot without resetting host UVM/transactor state; reuse a snapshot after RTL changes and rebuild; snapshot while real peripherals or asynchronous interfaces are active; assume a snapshot captures host software debugger state.
   - *Why it breaks:* The DUT and host/external world disagree on time and protocol state; old snapshots reference stale hardware layout; external peers cannot rewind; failures become confusing and non-reproducible.
   - *Fix:* Restore in a fresh host session or reset/synchronise testbench and agents, regenerate snapshots after every rebuild, quiesce external interfaces or design them to re-synchronise, and version snapshots with image manifests.

10. **Forgetting that emulation is 2-state.**
    - *What beginners do:* Debug X-related issues in emulation and conclude the RTL is fine because the emulated chip boots, or write checkers that compare against X values or rely on \`casex\`.
    - *Why it breaks:* FPGA/emulation hardware maps unknown values to 0/1; X-optimism/pessimism differences between simulation and hardware can hide real reset/initialisation bugs or create divergent behaviour.
    - *Fix:* Verify X-propagation, reset completeness and 4-state behaviour in simulation with dedicated checks; avoid X-dependent logic in RTL; treat emulation pass as functional evidence, not X verification.

11. **Mistaking emulated wall-clock speed for silicon performance.**
    - *What beginners do:* Report "this software runs at 2 MHz" or measure I/O throughput through a slow host transactor and treat it as hardware performance.
    - *Why it breaks:* Emulator clock rate is far below silicon and depends on design size, instrumentation and partitioning; transactors, memory models and clock ratios distort I/O timing.
    - *Fix:* Measure performance in design clock cycles using calibrated memory/IO models and minimal instrumentation; use speed bridges or prototype/silicon for real-time throughput and latency claims.

12. **Running long jobs without observability or exit criteria.**
    - *What beginners do:* Launch 24-hour stress runs with no internal error counters, no checkpoints, no coverage tracking and no automatic stop on hang; treat "no testbench error" as success.
    - *Why it breaks:* A hang looks like a long run; unmonitored internal errors and dropped transactions go unnoticed; coverage gaps and unreachable states remain unknown; wasted emulator time.
    - *Fix:* Add watchdogs/heartbeat timeouts, synthesizable error counters, transaction scoreboards, coverage logs and clear pass/fail criteria; checkpoint with snapshots at stable milestones and commit to a regression report.

## Practice exercises

Work through these without looking at the solutions first. They mirror the calculations and decisions emulation engineers make in planning and debug reviews.

### Exercise 1: Platform choice and cycle arithmetic

A verification team has four workloads:

- **A:** Block-level constrained-random test of a router block: 2,000 seeds, 40,000 cycles per seed, requires fast edit-compile-debug, full SVA and coverage closure.
- **B:** Full-chip Linux boot and ten driver smoke tests: 1.8 billion cycles total; engineers need waveform visibility and save/restore for driver failures.
- **C:** Nightly firmware regression for a subsystem: 40 seeds, 75 million cycles per seed, checked by UART output and host scoreboard; image build takes 3 hours; emulation runs at an effective 600 kHz.
- **D:** Customer demonstration of 1080p60 video output running Linux and real HDMI on an SoC prototype.

For each workload, choose simulation, emulation or FPGA prototyping, justify the choice, and for B and C compute wall-clock times using simulation at 300 Hz, emulation at 1 MHz, and prototyping at 50 MHz where relevant.

**Hint:** Simulate small blocks; emulate when billions of cycles, full-chip integration and debug/save-restore matter; prototype when real-time I/O and maximum speed matter. Convert cycles to seconds by dividing by cycles per second.

**Worked solution:**

- **A — simulation.** 2,000 seeds × 40,000 cycles is 80 million cycles total, which at even a modest block simulation speed of 5 kHz is 16,000 seconds (about 4.4 hours), and the real need is rapid compile-debug and full SVA/coverage; an emulation build would add hours before the first test. Keep it in simulation.
- **B — emulation.** Simulation at 300 Hz would take 1.8e9 / 300 = 6,000,000 seconds, about 69.4 days, which is impractical. Emulation at 1 MHz takes 1,800 seconds, about 30 minutes, and provides the waveform visibility and save/restore needed for driver debug. A prototype at 50 MHz would take 36 seconds, but would have less visibility and slower builds/turnaround for debugging; prototyping could complement later for performance demos.
- **C — emulation.** Simulation at 300 Hz per seed takes 75e6 / 300 = 250,000 seconds, about 2.9 days per seed, and 40 seeds would take about 115.7 days. Emulation at an effective 600 kHz takes 125 seconds per seed, and 40 seeds take 5,000 seconds, about 83 minutes, well within a nightly run once the 3-hour build is done. Total campaign time is dominated by the build; batch the regression after the image is built. A prototype is unnecessary for UART/scoreboard checking and would offer less debug.
- **D — FPGA prototyping.** The requirement is real-time 1080p60 video and real HDMI physical I/O. An emulator runs at a few megahertz and uses digital speed bridges, so it cannot satisfy real-time display rates or HDMI electrical/PHY behavior; a prototype (or real silicon) is the right platform.

### Exercise 2: Partitioning and TDM budget

A subsystem must be partitioned across two emulation devices, each with capacity 1.0 (utilisation units) and a 300-pin inter-device link supporting TDM ratios from 1 to 4. Design blocks and utilisation are:

| Block | Utilisation | High-bandwidth interfaces |
|---|---|---|
| CPU cluster (with cache and interrupt controller) | 0.55 | 128-bit AXI4 to DDR, 128-bit AXI4 to display, 64-bit AXI4 to DMA/crypto, 32-bit AXI4-Lite to peripherals |
| DDR controller + memory interface | 0.35 | 128-bit AXI4 from CPU, 128-bit AXI4 from DMA, 64-bit AXI4 from display |
| DMA + crypto engine | 0.25 | 64-bit AXI4 to CPU side, 128-bit AXI4 to DDR |
| Display controller + GPU | 0.30 | 128-bit AXI4 from CPU, 64-bit AXI4 to DDR |
| Peripheral cluster (UART/SPI/I2C/timer) | 0.15 | 32-bit AXI4-Lite from CPU |

(Assume each interface has both read and write directions and extra handshake/control signals; for this exercise count the listed data width as the dominant bandwidth cost and add roughly 80 control/handshake bits per AXI4 port.)

1. Propose a two-device partition that fits capacity and minimises high-bandwidth traffic crossing the device boundary.
2. For your partition, estimate logical crossing signals, decide whether TDM is needed with 300 pins, and discuss the bandwidth risk.
3. What would you probe and which debug/timing constraints would you set at the cut?

**Hint:** Enumerate the possible block groupings that fit under 1.0 per device, then count which high-bandwidth interfaces cross. Keep tightly coupled high-bandwidth pairs together. For crossing counts, a 128-bit AXI4 interface has five channels; approximate data+address+control as the data width plus roughly 80 bits of handshake/control per full AXI4 port, and count both directions conservatively.

**Worked solution:**

1. **Best grouping:** Device 1 = CPU cluster (0.55) + display/GPU (0.30) = 0.85. Device 2 = DDR controller (0.35) + DMA/crypto (0.25) + peripherals (0.15) = 0.75. Both fit with 0.15 and 0.25 headroom for probes and routing. Local interfaces are CPU-display (128-bit) and DDR-DMA (128-bit). Crossing interfaces are CPU-DDR (128-bit), CPU-DMA (64-bit), display-DDR (64-bit), CPU-peripherals (32-bit AXI4-Lite), plus interrupts and sideband signals. High-bandwidth crossing total is 128 + 64 + 64 = 256 bits, plus the small 32-bit peripheral link. Compare alternatives:
   - Device 1 = CPU + DDR (0.90), Device 2 = display + DMA + peripherals (0.70): crossings are CPU-display 128, CPU-DMA 64, DDR-display 64, DDR-DMA 128 and CPU-peripherals 32, for 384 high-bandwidth bits. Worse.
   - Device 1 = CPU + DMA + peripherals (0.95), Device 2 = DDR + display (0.65): crossings are CPU-DDR 128, CPU-display 128 and DMA-DDR 128, for 384 high-bandwidth bits. Worse.
   - Device 1 = CPU + peripherals + display (1.00 exactly), Device 2 = DDR + DMA (0.60): local CPU-display, DDR-DMA and CPU-peripherals; crossings are CPU-DDR 128, CPU-DMA 64 and display-DDR 64, giving the same 256 high-bandwidth bits, but Device 1 has no headroom for probes or routing. The first grouping is better because it has the same minimal high-bandwidth crossing and leaves utilisation headroom on both devices.
2. **Crossing signal count:** CPU-DDR 128-bit AXI4 (~128 + 80 = ~208 logical signals), CPU-DMA 64-bit AXI4 (~64 + 80 = ~144), display-DDR 64-bit AXI4 (~144), CPU-peripherals AXI4-Lite 32-bit (~32 + 40-60 = ~80), interrupts/sideband ~20. Total roughly 590 logical signals, exceeding 300 pins. TDM ratio 2 gives 600 logical slots, just enough, so ratio 2 is the minimum and has little headroom; ratio 3 gives 900 slots with more margin. However TDM shares physical pin bandwidth: 256 high-bandwidth data bits plus control at ratio 2 means the inter-device links are heavily loaded and may limit emulation clock frequency or stall AXI traffic. If the platform supports dedicated high-speed links for the 128-bit CPU-DDR path or unequal TDM ratios per interface, assign lower TDM to the 128-bit links and higher TDM to the 32-bit peripheral link. If all pins share one TDM constraint, flag this partition as bandwidth-risky and consider a larger platform, more pins, or moving a block; simulate with realistic traffic before committing.
3. **Debug at the cut:** probe the registered AXI handshake signals (valid/ready, address, length, response) on the highest-traffic crossing, the interrupt lines and any TDM/bridge status signals; add synthesizable protocol checkers on each cross-device AXI bridge and an error counter for TDM overflow/backpressure if exposed by the runtime; trigger on AXI error responses or timeout conditions. Timing constraints should treat the cut as a registered multi-cycle/inter-device path per the emulator's model, declare both partition clocks and their ratios, and avoid timing exceptions copied from silicon without verifying cycle semantics.

### Exercise 3: Host/emulator split and pipelining

Classify each item as host-side, emulator-side, or split across both, and explain the boundary:

1. A UVM sequence that issues 5,000 AXI writes and reads.
2. A UVM scoreboard with a SystemVerilog queue of expected AXI read data.
3. An AXI4 master BFM driving 128-bit bursts to DDR.
4. A synthesizable AXI 4 KB boundary checker.
5. \`assert property (@(posedge clk) req |-> s_eventually ack)\`.
6. A UVM driver that sends one transaction and waits for its response before sending the next.
7. A 2 MB boot ROM loaded with firmware.
8. UART firmware output captured by a host monitor.
9. A SystemVerilog \`real\`-based PLL lock-time model.
10. A functional coverage collector sampling completed AXI transactions.

**Hint:** Ask whether the code needs classes/queues/dynamic constructs or real arithmetic (host), whether it must observe or drive pins every cycle at full speed (emulator), or whether it is a transaction-level bridge between the two (split).

**Worked solution:**

| Item | Location | Reason |
|---|---|---|
| 1. UVM sequence | Host | UVM sequences and sequence items are dynamic class objects, not synthesizable; they run in the host simulator and send transactions through a transactor proxy |
| 2. UVM scoreboard with queue | Host | Queues, analysis ports and dynamic memory belong on the host; transaction-level checking handles the rates crossing the transactor |
| 3. AXI4 master BFM | Emulator-side (with host proxy for sequence items) | Must drive/sample 128-bit pins cycle by cycle at emulation speed; a synthesizable BFM is paired with a host driver proxy that converts sequence items to channel messages |
| 4. Synthesizable checker | Emulator-side | Monitors pins every cycle and accumulates error state in hardware; host reads flags/counters through a register/backdoor/probe |
| 5. \`s_eventually\` assertion | Host/simulation (or tool-supported subset, if any) | Unbounded liveness SVA with strong temporal semantics is not generally synthesizable; verify in simulation or replace with a bounded synthesizable liveness window if the specification permits |
| 6. Serial UVM driver proxy | Host-side, but design should be improved | Correct side of the boundary, but synchronous one-at-a-time round trips throttle throughput; pipeline requests with IDs and asynchronous responses or batch into bursts |
| 7. Boot ROM image | Emulator memory (loaded from host) | Contents live in ROM/RAM or an emulator memory model; loaded via build image or backdoor from the host and verified by checksum/readback |
| 8. UART output monitor | Split | UART character capture happens through an emulator BFM/transactor or speed bridge; host monitor converts received characters into transactions and checks firmware output |
| 9. Real PLL lock model | Host behavioural model or abstraction boundary | \`real\` arithmetic is not synthesizable; emulation uses a digital lock-time abstraction or speed bridge, with the limits documented |
| 10. Functional coverage collector | Host-side for transactor traffic; tool-dependent/synthesizable counters for internal events | Completed AXI transactions from the transactor are sampled on the host; internal event coverage may use supported synthesizable counters/emulation coverage features, merged with simulation coverage |

A good pipelined driver proxy separates request issuing from response collection: the sequence completes when a request is accepted into a channel queue or when the response arrives, depending on the UVM protocol; a response thread matches transaction IDs and calls \`item_done()\` appropriately; the BFM keeps multiple requests in flight to hide host latency.

### Exercise 4: Triage a boot failure

After an RTL change introduces a new clock-gating wrapper that is used for both the UART clock and the PLL reference clock, the firmware no longer prints its boot banner on the emulator. The host AXI transactor can still read the peripheral ID register and write/read a scratch register on the AXI4-Lite bridge, which runs on a separate always-on clock. A backdoor read of the CPU program counter shows it looping in the boot ROM waiting for \`pll_lock\`. A probe on the PLL lock signal always reads 0, and a probe on the UART clock shows no toggling. The previous image (before the clock-gating wrapper change) booted successfully.

List your triage steps, identify the most likely root cause category, and describe the fix and regression actions. Then describe how you would set up triggers and snapshots for a separate intermittent DMA data-corruption failure seen only after 100 million cycles.

**Hint:** Separate transactor issues from clock/reset issues and model issues. A working AXI peripheral access proves the host channel and partition clock are alive; the boot ROM waiting on \`pll_lock\` plus a dead UART clock points at clock generation or gating. For the intermittent DMA failure, think about synthesizable checkers, transaction logs, trigger windows and snapshots.

**Worked solution:**

1. **Triage steps:** (a) Confirm the host-transactor path still works: ID read and scratch register pass, so the host channel, AXI4-Lite bridge and the always-on bridge clock are alive. (b) Check resets: backdoor-read reset status or probe reset lines; the CPU is executing boot ROM code (PC in boot ROM), so the CPU clock and reset are working. (c) Inspect the PLL lock signal: it is always 0. Check whether the PLL model is waiting for an enable/configuration signal or whether its lock timer/PLL reference clock is running; compare the PLL wrapper/model and clock connections with the previous image. (d) Inspect the UART clock: it is not toggling. Since the new clock-gating wrapper now feeds both the UART clock and the PLL reference clock, check the wrapper's enable connection, polarity and clock-gating cell model; the most likely fault is that the wrapper's enable is tied off or inverted so both gated clocks stay permanently off, leaving the UART clock dead and the PLL reference/lock logic stuck. (e) Check whether the PLL lock model requires a reset release or configuration handshake in addition to its reference clock; fix the wrapper/clock/reset path, then re-verify boot and UART output.
2. **Most likely category:** Emulation integration and clock-gating bug introduced by the new wrapper, affecting both gated clock loads (UART and PLL reference). Either the ICG model/enable is wrong (clock never enabled or enable polarity inverted) or the wrapper's clock/reset connection is incomplete. This is not a host-transactor bug because register accesses on the always-on clock work, and not primarily a UART or PLL data-path bug because neither gated clock toggles. Verify with RTL simulation: if simulation also hangs with the new wrapper, it is an RTL/wrapper functional bug that must be fixed in RTL; if simulation boots and emulation does not, inspect the emulator-specific ICG library mapping, enable tie-off, reset release and DFT tie-offs.
3. **Fix and regression:** Correct the wrapper enable/ICG model or reset sequence, rerun RTL simulation with the wrapper and X checks, rebuild the affected partition incrementally, reload image, rerun smoke tests (ID, UART loopback, boot) and then the previous firmware boot test. Add a smoke check that verifies all functional clock domains toggle and all resets release at bring-up; add a clock/reset status probe or synthesizable checker.
4. **Intermittent DMA failure setup:** Add synthesizable checkers on the DMA AXI4 master (protocol rules, 4 KB boundary, response codes, data integrity via a small reference model or end-to-end memory compare through UVM scoreboard); probe the DMA AXI channels, interrupt/done/error flags, DDR controller status and software progress register; configure a trigger on any checker error or on a host-detected mismatch timestamp; log all host UVM DMA transactions with addresses, lengths, data checksums and seeds; take periodic snapshots at stable milestones (after boot and before each stress phase) so the failure can be restored and replayed; when the trigger fires, capture a window around it and save a snapshot at/just before the failure (if runtime supports trigger+snapshot) for repeated inspection. If the failure is time-dependent or involves 2-state/host races, replay the captured transaction stream in simulation from reset to confirm and localise.

### Exercise 5: Emulation readiness review and build strategy

The following block is proposed for emulation. Identify every emulation-readiness problem, rewrite it in emulation-friendly synthesizable style with the same priority-encoder behaviour (when \`en\` is high, highest-numbered active request wins; otherwise grant is zero), and list the build/regression strategy you would use if this block is one of several blocks on a partition that already has a passing smoke image.

~~~systemverilog
module bad_ctrl (
  input  logic       clk,
  input  logic       rst_n,
  input  logic       en,
  input  logic [3:0] req,
  output logic [3:0] gnt
);
  logic gclk;
  logic [3:0] hist [$];

  assign gclk = clk & en;

  initial gnt = 4'b0000;

  always @(posedge gclk or negedge rst_n) begin
    if (!rst_n) gnt <= 4'b0000;
    else begin
      #1;
      hist.push_back(req);
      casex (req)
        4'b1xxx: gnt <= 4'b1000;
        4'bx1xx: gnt <= 4'b0100;
        default: gnt <= 4'b0000;
      endcase
    end
  end
endmodule
~~~

**Hint:** Check clocking style, testbench constructs inside RTL, delays, initial blocks, X-dependent logic, queue use and incomplete priority coverage. Preserve the priority order: bit 3 highest, then bit 2, bit 1, bit 0, else zero. Use \`always_ff\` with the ungated clock and an enable condition.

**Worked solution:**

Problems in the original code:

- **Combinational gated clock:** \`assign gclk = clk & en\` creates a glitch-prone clock and maps poorly; use the ungated \`clk\` with an enable in the flip-flop.
- **Non-synthesizable queue:** \`logic [3:0] hist [$];\` and \`hist.push_back(req)\` are simulation-only dynamic queue operations; move history/debug capture to the host/testbench or remove it.
- **Initial block for functional state:** \`initial gnt = 4'b0000;\` is not a portable ASIC reset and conflicts with reset; rely on \`rst_n\` only.
- **Delay in RTL:** \`#1;\` is not synthesizable; delete it and rely on clock edges.
- **\`casex\` with X wildcards:** \`casex\` treats X/Z bits as wildcards, hiding real unknown conditions and producing different behaviour in 2-state hardware; replace with explicit priority logic on known request bits.
- **Latch/clock-gating hazard and lint style:** \`always @(...)\` should be \`always_ff\` for sequential logic; remove the gated clock and express \`en\` as an enable condition. Also, the original \`casex\` only covers patterns with bit 3 or bit 2 set and defaults to zero for \`4'b0011\` and \`4'b0001\`; the rewritten version must define all priority cases explicitly to preserve or clarify intended behaviour. Since the stated spec says highest-numbered active request wins whenever \`en\` is high, implement all four bits.

Rewritten block:

~~~systemverilog
module good_ctrl (
  input  logic       clk,
  input  logic       rst_n,
  input  logic       en,
  input  logic [3:0] req,
  output logic [3:0] gnt
);
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      gnt <= 4'b0000;
    end else if (en) begin
      if (req[3])      gnt <= 4'b1000;
      else if (req[2]) gnt <= 4'b0100;
      else if (req[1]) gnt <= 4'b0010;
      else if (req[0]) gnt <= 4'b0001;
      else             gnt <= 4'b0000;
    end else begin
      gnt <= 4'b0000;
    end
  end
endmodule
~~~

When \`en\` is low, \`gnt\` is forced to zero as the stated specification requires; the original \`casex\` defaulted to zero only for some request patterns, which did not match that specification.

**Build and regression strategy:** Verify the rewritten block with lint and RTL simulation, including a small directed test for all 16 request values with \`en\` high and low and an SVA assertion for one-hot/priority grant. Because the partition already has a passing smoke image, use an incremental or partition-level build if supported, keeping the last known-good image and manifest; if incremental build is not supported for this change, schedule a full build with a smoke test immediately after load. Add a synthesizable assertion/checker wrapper on \`gnt\` (at most one bit set) and a probe on \`gnt\` and \`en\` before building, then rerun the partition smoke test, the boot/software test and the regression seeds that exercise this block. Record the RTL revision, image version and test results; only after the smoke pass should long stress runs start.

## Summary

- **Emulation** maps synthesizable RTL onto dedicated hardware (emulation processors and/or large FPGAs) so full-chip designs run at hundreds of kHz to a few MHz — orders of magnitude faster than simulation for long workloads. It is complementary to simulation and formal, not a replacement.
- Simulation owns fast block iteration, full SystemVerilog/UVM and SVA, constrained-random coverage closure, 4-state/X semantics and waveform-level debug. Emulation owns full-chip integration, software bring-up, OS boot, long stress tests, save/restore debug and system-level validation. FPGA prototypes optimise maximum speed and real physical I/O; virtual prototypes are software models for early software and architecture work.
- An emulation build is a hardware flow: emulation-readiness checks, synthesis/mapping, partitioning across devices, TDM/pin planning, place and route, timing closure, image build and staged bring-up. Builds take hours, so RTL is stabilised in simulation first and incremental/partition builds, reduced configurations and RTL freezes manage turnaround.
- Emulation requires synthesizable RTL: no delays, classes, queues, dynamic arrays, DPI calls in the DUT, real arithmetic, testbench \`initial\` state or complex non-synthesizable SVA. Clocks should use enables or dedicated ICG wrappers; resets must be real and released in order; memories should use clean wrappers and explicit initialisation/loading; analog/PHY blocks are blackboxed, abstracted or connected via speed bridges; DFT/test modes must be tied to functional mode.
- Partitioning cuts the design across devices. Cut on registered boundaries, keep high-bandwidth clusters and clock domains together, balance logic/memory/DSP/pins and leave headroom for probes. TDM shares multiple logical signals over physical pins; it rescues pin-limited cuts but costs bandwidth and speed.
- In co-emulation, UVM classes, sequences, scoreboards, coverage and software run on the host, while the synthesizable DUT, BFMs, memory wrappers and synthesizable checkers run on emulator hardware. **Transactors** connect them: a host proxy converts sequence items to transactions, a message channel (such as SCE-MI-style or vendor APIs) carries them, and an emulator-side synthesizable BFM drives and samples the DUT pins. Pipeline and batch transactions; avoid serialised host round trips and per-cycle pin wiggling.
- Debug visibility must be designed in: probes, triggers, waveform capture buffers, backdoor access, synthesizable checkers/error counters and save/restore snapshots. Snapshots are tied to a specific image/configuration, cover emulator state rather than host state, and must be paired with host-side resynchronisation.
- Emulation is generally 2-state: X/Z semantics, reset completeness and X-propagation must be verified in simulation. Emulation does not model propagation delay, setup/hold, signal integrity, analog/PHY electrical behaviour or true clock-tree timing, and its wall-clock speed is not silicon performance; use cycle counts with calibrated models for performance work.
- Emulation failures are triaged by separating host/transactor issues, clock/reset problems, memory/model mismatches, partition/timing/build issues, 2-state X differences and real RTL or software bugs. Record RTL revision, images, firmware, transactor build, seeds and runtime scripts so runs are reproducible.

## Interview questions & answers

**Q1. How does an emulator differ from a simulator, and when would you choose each?**
**A:** A simulator executes the design as software on a host CPU, providing full SystemVerilog/UVM support, 4-state X semantics, complete visibility and fast edit-compile-debug, but at Hz-to-low-kHz speed on large designs. An emulator maps the synthesizable design onto dedicated hardware (custom emulation processors and/or large FPGAs) for hundreds of kHz to a few MHz with high capacity, hardware checkers, probes and snapshots, but requires a synthesizable subset, a multi-hour build and transactor-based host communication. Choose simulation for block-level verification, constrained-random coverage closure, X-propagation and SVA debug. Choose emulation for full-chip integration, firmware/OS bring-up, long stress and error-recovery tests that need millions to billions of cycles.

**Q2. How does an emulator differ from an FPGA prototype?**
**A:** Both map synthesizable RTL to FPGA-class hardware, but they optimise different goals. Emulators prioritise capacity, compile/debug visibility, instrumentation, save/restore, co-emulation transactors and multi-user sharing; they usually run at roughly a few MHz. FPGA prototypes prioritise maximum clock speed (tens to hundreds of MHz), real physical I/O and lower cost for small systems, making them ideal for early software, system demonstrations and performance exploration, but with less instrumentation and debug visibility and generally longer, less flexible builds. Many projects use both: emulation for debug and system validation, prototyping for speed and real interfaces.

**Q3. What is co-emulation and what is a transactor?**
**A:** Co-emulation is the cooperative execution of a host-side verification environment or software stack with the design running on emulator hardware. A transactor bridges the two: a host-side proxy (often replacing a UVM driver/monitor) converts high-level sequence items or API calls into messages on a channel, and an emulator-side synthesizable BFM receives those messages, drives and samples the DUT's pins cycle by cycle, and returns responses. This avoids trying to wiggle pins every cycle from the host across a high-latency link while keeping UVM checking, coverage and software on the host.

**Q4. What is SCE-MI and how does it relate to DPI?**
**A:** SCE-MI (Standard Co-Emulation Modeling Interface) is an Accellera standard for co-emulation modeling interfaces, defining how verification environments communicate with emulation/acceleration hardware through function-based or message-based channels, synchronisation and clock-ratio handling. DPI is the SystemVerilog Direct Programming Interface for calling C/C++ code from SystemVerilog; DPI-based co-emulation is sometimes used for low-rate control/status function calls, but per-call round trips are expensive. High-throughput transactors typically use SCE-MI-style message channels or vendor-specific shared-memory/message APIs to batch and pipeline transactions.

**Q5. Describe the emulation build flow and why it takes hours.**
**A:** The flow is: emulation-readiness checks and lint (synthesizable subset, clocks/resets, memories, DFT tie-offs), synthesis/mapping to device resources, partitioning across devices with pin/TDM constraints, place and route plus timing closure at the target emulation clock, image/bitstream generation with memory images and probe configuration, then bring-up. For a large SoC, synthesis, global partitioning and place-and-route across many devices are compute-intensive and can take hours. Incremental/partition builds, freezing RTL milestones, early reduced configurations and staged instrumentation reduce turnaround.

**Q6. What is TDM in emulation partitioning, and what is the trade-off?**
**A:** Time-division multiplexing (TDM) allows multiple logical signals crossing between devices (or to external memories) to share a smaller number of physical pins. The emulator runtime transfers them in scheduled time slots at a higher internal rate (a pin multiplier). It rescues pin-limited partitions, but high TDM ratios reduce effective bandwidth per signal, consume routing/runtime resources and can lower achievable design clock frequency. High-bandwidth buses should stay on one device or use dedicated high-speed links; TDM suits lower-bandwidth control/sideband crossings.

**Q7. How do you make RTL emulation-ready, especially clocks, resets and memories?**
**A:** Use only synthesizable constructs; remove delays, dynamic types/classes/queues, real arithmetic, DPI and behavioural initial state. Use clock enables or library ICG wrappers instead of hand-built gated clocks; avoid data-driven clocks and ripple clocks; declare generated clocks and ratios. Provide real reset trees with proper release ordering and synchronisers; do not rely on \`initial\` blocks or FPGA power-up values. Put memories in clean wrappers with supported port structures, plan how they map to device RAM/memory boards, and load contents via memory images/backdoor. Tie DFT/test pins to functional mode. Keep analog/PHY blocks behind wrappers with verified digital models or speed bridges.

**Q8. How do probes, triggers and waveform capture work on an emulator, and why plan them upfront?**
**A:** The emulator instruments selected signals and routes them to on-chip capture logic with limited sample depth. Probing every signal continuously is infeasible, so captures are triggered on conditions (error flags, protocol violations, timeouts, software progress markers) and store a window before/after the trigger in circular buffers. Instrumentation consumes logic/routing resources and can require rebuilding the image, so probe points, trigger conditions and capture windows are planned with the verification plan. Synthesizable checkers and error counters provide always-on detection and can drive triggers.

**Q9. What are save/restore snapshots, and what caveats apply?**
**A:** Save/restore captures the complete emulator state (registers, memories, internal queues/state) so a run can resume from that point. It helps skip long boot sequences, reproduce rare failures and explore a bug repeatedly. Caveats: snapshots are tied to the specific image/build and become invalid after RTL changes; they cover emulator state, not host UVM/transactor/software debugger state, so the host must be resynchronised or restarted; external devices connected via speed bridges cannot be rewound, so interfaces must be quiesced or resynchronised; and saving/restoring large memories takes time and storage.

**Q10. How does a UVM testbench work with an emulator? Which components stay on the host?**
**A:** UVM components (tests, environments, sequences, sequence items, drivers/monitors proxies, scoreboards, coverage collectors, register models) stay on the host because classes, dynamic constructs, randomisation and TLMs are not synthesizable. The DUT, synthesizable BFMs and synthesizable checkers run on the emulator. For each interface, the host proxy converts sequence items or monitor events to/from transactor messages; factory overrides or configuration switch the simulation driver/monitor for emulation proxies while sequences, scoreboards and coverage remain unchanged. Internal always-on checks are done with synthesizable checkers, with error flags read by the host.

**Q11. Why can an emulation pass still hide bugs, especially X-related ones?**
**A:** Emulation hardware is generally 2-state, so unknown X/Z values resolve to 0 or 1 rather than propagating as X. A design with missing resets, uninitialised state or \`casex\`/X-dependent logic may happen to boot on the emulator while simulation shows X-pessimism or X-optimism problems; conversely, a simulation X failure may disappear in hardware until a particular random state causes a failure. Emulation may also blackbox or abstract analog/PHY blocks and simplify memory models, and synthesis/2-state mapping can differ from simulation semantics. X-propagation, reset completeness and 4-state behaviour must be verified in simulation; emulation results apply to the modelled, 2-state hardware abstraction.

**Q12. What are the limitations of emulation, and what workloads should stay in simulation or on a prototype?**
**A:** Emulation runs at a few MHz, so real-time display/network/audio demonstrations and silicon-speed performance are out of scope; FPGA prototypes or silicon are needed. It does not model propagation delays, setup/hold, signal integrity, analog/mixed-signal behaviour or true clock-tree timing, so STA, AMS and silicon validation are still required. It requires synthesizable RTL, multi-hour builds and transactor infrastructure; small blocks, rapid RTL iteration, full SVA/UVM constrained-random closure and X verification stay in simulation. Wide/abstract SystemVerilog models using classes, real numbers or DPI in the DUT may be impractical to emulate without rewriting. Emulation evidence supplements, but does not replace, simulation, formal, static and silicon validation.

## References

- Accellera Systems Initiative, *Standard Co-Emulation Modeling Interface (SCE-MI) Standard*, https://www.accellera.org/downloads/standards/sce-mi — standard co-emulation modeling interface for transaction-level communication between verification environments and emulation/acceleration hardware.
- IEEE Std 1800-2017, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE — synthesizable language subset, DPI, assertions and the language features that distinguish simulation testbenches from hardware models.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User Guide*, 2014, https://www.accellera.org/downloads/standards/uvm — UVM components, sequences, drivers, monitors, scoreboards and coverage reused in emulation environments.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd ed., Springer, 2012 — verification architecture, synthesizable boundaries and testbench reuse.
- Janick Bergeron, *Writing Testbenches using SystemVerilog*, Springer, 2006 — verification methodology, layered testbenches and system-level verification concepts.
`,
    academic: {
      "prerequisites": [
        "uvm-agents-environment",
        "uvm-sequences",
        "verification-planning-signoff"
      ],
      "outcomes": [
        "Compare simulation, hardware emulation, FPGA prototyping, virtual prototypes and silicon across speed, capacity, visibility, build turnaround and primary use case",
        "Explain the emulation platform architecture and the complete build flow from RTL readiness through synthesis, partitioning, place and route, image build and bring-up",
        "Identify non-synthesizable constructs and prepare emulation-ready RTL including clocks, resets, memories, DFT tie-offs and analog block abstractions",
        "Design a multi-device partition that respects registered boundaries, device capacity, pin budgets, TDM ratios and cross-partition bandwidth",
        "Architect a co-emulation environment that splits host UVM and software from emulator-side DUT, BFMs and checkers and uses pipelined transactor communication",
        "Plan debug instrumentation including probes, triggers, capture windows, synthesizable checkers, backdoor access and save/restore snapshots",
        "Estimate cycle budgets and wall-clock times across simulation, emulation and prototyping and explain why emulation speed is not silicon performance",
        "Plan software bring-up and long stress regressions with staged milestones, bring-up checklists, watchdogs, coverage and reproducible manifests",
        "Triage emulation failures across transactor, clock/reset, memory model, build and partition, 2-state X, RTL and software categories",
        "Evaluate when emulation is inappropriate and justify using simulation, FPGA prototyping, formal or silicon validation instead"
      ],
      "glossary": [
        {
          "term": "Hardware emulation",
          "definition": "Mapping a synthesizable design onto dedicated emulation hardware such as emulation processors and/or large FPGAs so it executes at high cycle throughput for full-chip validation, software bring-up and long stress tests."
        },
        {
          "term": "Co-emulation",
          "definition": "Cooperative execution in which a host-side testbench or software stack exchanges transactions with the design running on emulator hardware through transactors or co-emulation channels."
        },
        {
          "term": "Transactor",
          "definition": "A pair of components consisting of a host-side proxy that converts sequence items or API calls into messages and an emulator-side synthesizable BFM that drives and samples DUT pins cycle by cycle."
        },
        {
          "term": "SCE-MI",
          "definition": "Standard Co-Emulation Modeling Interface, an Accellera standard defining function-based and message-based channels, synchronisation and clock-ratio handling between verification environments and emulation or acceleration hardware."
        },
        {
          "term": "Speed bridge",
          "definition": "Hardware and software that connect an emulator to real physical protocols, peripherals or memory such as Ethernet, PCIe, USB, HDMI or DDR, translating between the emulated DUT and the external interface."
        },
        {
          "term": "In-circuit emulation (ICE)",
          "definition": "An emulation configuration in which the emulated design connects to real physical hardware, peripherals or processor boards through speed bridges or adapters so software and interfaces run against realistic traffic."
        },
        {
          "term": "FPGA prototyping",
          "definition": "Mapping a design onto one or more FPGAs optimised for maximum clock speed and real physical interfaces; used for early software, system demonstrations and performance exploration with less instrumentation than an emulator."
        },
        {
          "term": "Virtual prototype",
          "definition": "A fast software model of a system, often SystemC/TLM based, used for early software development and architectural exploration; it can be combined with emulated RTL in a hybrid setup."
        },
        {
          "term": "Synthesizable subset",
          "definition": "The portion of SystemVerilog/Verilog that can be mapped to hardware, excluding delays, classes, queues, dynamic constructs, real arithmetic, DPI calls in the DUT and complex non-synthesizable assertions."
        },
        {
          "term": "Partitioning",
          "definition": "Splitting a design across multiple emulation devices while respecting logic and memory capacity, pins, clock domains, bandwidth and timing, preferably at registered boundaries."
        },
        {
          "term": "Time-division multiplexing (TDM)",
          "definition": "A technique that shares physical inter-device pins among multiple logical signals using scheduled time slots and a pin multiplier; it reduces pin pressure at the cost of per-signal bandwidth and potential speed impact."
        },
        {
          "term": "Emulation-ready RTL",
          "definition": "Synthesizable RTL prepared for emulation with clean clocks and resets, ICG or clock-enable wrappers, wrapped memories, DFT/test-mode tie-offs and explicit analog block abstractions."
        },
        {
          "term": "Synthesizable checker",
          "definition": "An always-on monitor written in plain synthesizable RTL, using state registers and error counters, that detects protocol violations and produces sticky flags or counters readable by the host."
        },
        {
          "term": "Snapshot (save/restore)",
          "definition": "A capture of the complete emulator state, including registers and memories, that lets a run resume from that point; valid only for the matching image and configuration and not for host-side state."
        },
        {
          "term": "Probe and trigger",
          "definition": "A probe selects internal signals or expressions to observe, while a trigger defines a condition that starts, stops or marks a waveform capture window around a cycle of interest."
        }
      ],
      "quiz": [
        {
          "id": "emulation-q1",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "Which statement best compares hardware emulation with FPGA prototyping?",
          "options": [
            "Emulation runs at a higher clock frequency than an FPGA prototype and therefore replaces it for real-time video demonstrations",
            "FPGA prototyping generally prioritises maximum speed and real physical I/O, while emulation prioritises capacity, debug instrumentation, save/restore and co-emulation",
            "Emulation supports UVM classes and queues inside the DUT while prototyping only supports synthesizable RTL",
            "Prototyping provides save/restore snapshots and multi-user co-emulation while emulation only runs software"
          ],
          "answer": 1,
          "explanation": "FPGA prototypes typically run faster and expose real physical interfaces, making them suited to early software, demonstrations and performance exploration. Emulators generally optimise capacity, build/debug visibility, save/restore, transactors and multi-user use, though both use FPGA-class hardware and both require a synthesizable subset."
        },
        {
          "id": "emulation-q2",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "What is the primary role of a transactor in co-emulation?",
          "options": [
            "Synthesising UVM classes and dynamic queues into FPGA logic",
            "Converting transaction-level requests between a host proxy and an emulator-side BFM that drives and samples DUT pins",
            "Replacing the emulator clock generator with a host-side clock",
            "Converting analog PHY signals into digital waveforms for the host"
          ],
          "answer": 1,
          "explanation": "A transactor bridges the host and emulator: the host-side proxy converts sequence items or API calls into channel messages, and the emulator-side synthesizable BFM executes the cycle-accurate protocol on the DUT pins and returns responses. UVM classes and queues remain on the host."
        },
        {
          "id": "emulation-q3",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "A two-device partition has 520 logical signals crossing the inter-device boundary. Each physical link provides 300 pins and supports TDM ratios up to 4. Which choice is valid and what is the main trade-off?",
          "options": [
            "TDM ratio 1 is sufficient because 520 signals fit in 300 pins without multiplexing; there is no bandwidth trade-off",
            "TDM ratio 2 gives 600 logical slots, so the 520 signals fit with 80 slots of headroom, but sharing pins reduces effective per-signal bandwidth and can constrain emulation speed",
            "TDM ratio 2 gives 150 logical slots, so the partition does not fit and must be redesigned",
            "TDM increases the physical pin count and has no effect on bandwidth or emulation speed"
          ],
          "answer": 1,
          "explanation": "TDM multiplexes multiple logical signals onto physical pins; a ratio of 2 on 300 pins provides 600 logical slots. That fits 520 signals with 80 slots of headroom, but each pin carries multiple signals over time, reducing per-signal bandwidth and potentially limiting the emulation clock, especially for high-bandwidth buses."
        },
        {
          "id": "emulation-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "Emulation hardware is typically 2-state, so X/Z propagation, reset completeness and 4-state behaviour should still be verified in simulation.",
          "answer": "True",
          "explanation": "FPGA and emulation hardware generally represents only 0 and 1. Unknown or high-impedance values resolve to one of those states, so uninitialised registers, missing resets and X-dependent logic may behave differently than in 4-state simulation. Dedicated X-propagation checks and reset verification belong in simulation."
        },
        {
          "id": "emulation-q5",
          "type": "short",
          "difficulty": "beginner",
          "question": "Give the acronym of the Accellera standard that defines co-emulation modeling interfaces between verification environments and emulation hardware.",
          "answer": "SCE-MI",
          "explanation": "SCE-MI stands for Standard Co-Emulation Modeling Interface. It defines function-based and message-based channels, synchronisation and clock-ratio handling for communication between verification environments and emulation or acceleration systems; vendors also provide proprietary higher-performance equivalents."
        }
      ],
      "labs": [
        {
          "id": "emulation-lab1",
          "title": "Emulation readiness review, partition plan and debug plan for a four-block subsystem",
          "prompt": "A subsystem contains four blocks with utilisation units: CPU cluster (0.55) with 128-bit AXI4 to a DDR controller and 64-bit AXI4 to DMA, plus 32-bit AXI4-Lite to peripherals; DDR controller (0.35) with 128-bit AXI4 from CPU, 128-bit AXI4 from DMA and 64-bit AXI4 from a display controller; DMA + crypto (0.25) with 128-bit AXI4 to DDR; display controller (0.30) with 128-bit AXI4 from CPU and 64-bit AXI4 to DDR; and peripherals (0.15) with 32-bit AXI4-Lite from CPU. You have two emulation devices of capacity 1.0 each, 300 physical pins per inter-device link with TDM ratios 1 to 4, a DDR memory board, and a host UVM environment. The RTL currently contains a hand-built gated clock, a behavioural PLL with no wrapper, an `initial` block resetting a CSR, a simulation-only queue used in a FIFO model, an unconnected scan-enable pin and one DPI call inside a peripheral. Produce: (1) an emulation-readiness findings list and the required RTL/wrapper fixes for clocks, resets, DFT, memories, analog and testbench boundaries; (2) a two-device partition with utilisation table, crossing-interface analysis, logical signal estimate and TDM ratio recommendation including bandwidth risk; (3) a host/emulator split table naming which UVM components and BFMs run where and how transactions cross; (4) a debug plan with probe list, synthesizable checkers, triggers, capture windows and snapshot policy; (5) a manifest and regression plan with build, smoke, boot and stress stages.",
          "expectedOutcome": "A complete design review document with: every readiness issue identified and corrected via explicit wrappers or tie-offs; a capacity-feasible two-device partition with minimal high-bandwidth crossing and justified TDM ratio with signal-count arithmetic; a clear host/emulator component split with pipelined transactor approach; a probe/trigger/checker/snapshot plan covering boot and DMA failures; and a manifest, smoke gate and nightly regression plan with realistic build and run estimates.",
          "solutionOutline": "Readiness: replace the combinational clock gate with a clock-enable style or library ICG wrapper; wrap the PLL in a digital lock model with documented contract; remove the initial block and rely on real reset; move the queue/FIFO model to host or replace with a synthesizable FIFO; tie scan-enable/test-mode pins to functional mode and bypass DFT logic; remove the DPI call from the DUT and move its function to the host or a transactor boundary. Partition: put CPU cluster + display controller on Device 1 (0.85) and DDR controller + DMA/crypto + peripherals on Device 2 (0.75); keep CPU-display and DDR-DMA local; crossings are CPU-DDR 128-bit, CPU-DMA 64-bit, display-DDR 64-bit and CPU-peripherals 32-bit AXI4-Lite plus interrupts. Estimate logical crossing signals (for example each 128-bit AXI4 port about 208 signals, 64-bit about 144, AXI4-Lite 32-bit plus control about 70, sideband about 20), then calculate TDM ratio needed; compare alternatives and note bandwidth risk of TDM on wide buses. Host/emulator split: host runs UVM tests, sequences, driver/monitor proxies, scoreboards, coverage and RAL; emulator runs DUT, synthesizable AXI/stream BFMs, memory wrappers, protocol checkers and firmware execution; transactors use pipelined message channels with IDs, not serialised DPI calls. Debug: probes on crossing AXI handshakes, DMA AXI master, interrupts, DDR init, UART and software progress register; synthesizable checkers on AXI4-Lite, DMA AXI4 (including 4 KB INCR boundary), UART stream; triggers on DMA checker error, DDR timeout, boot progress; snapshots after boot/driver init with host resync and image-version tagging. Manifest/regression: record RTL revision, image, firmware, transactor build, runtime config and seeds; smoke image vs debug image; run smoke after load, then boot, driver tests, nightly stress; estimate build hours and run time at target emulation clock with instrumentation overhead.",
          "rubric": [
            {
              "criterion": "Emulation-readiness findings complete and correct fixes proposed for clock, reset, DFT, memory, analog and testbench/DPI boundaries",
              "weight": 25
            },
            {
              "criterion": "Partition fits capacity, minimises high-bandwidth crossings and includes logical pin/TDM arithmetic with bandwidth risk discussion",
              "weight": 25
            },
            {
              "criterion": "Host/emulator split and transactor architecture clear, pipelined and consistent with synthesizable constraints",
              "weight": 20
            },
            {
              "criterion": "Debug plan with justified probes, synthesizable checkers, triggers, capture windows and snapshot caveats",
              "weight": 20
            },
            {
              "criterion": "Manifest, smoke gate and regression plan complete with realistic build/run estimates",
              "weight": 10
            }
          ],
          "tool": "Any text/spreadsheet tool; optional RTL lint, simulator or emulator for validating wrapper changes"
        },
        {
          "id": "emulation-lab2",
          "title": "Synthesizable protocol and AXI 4KB checkers with mutation tests and a pipelined UVM transactor plan",
          "prompt": "Implement the synthesizable stream protocol checker (valid/ready hold and data stability) and the AXI4 INCR 4 KB boundary checker from the lesson. Build a small SystemVerilog simulation testbench for each checker and verify: (a) no errors for legal traffic; (b) correct error flag and count when valid drops while stalled; (c) correct error when data changes while stalled; (d) correct error when an AXI4 INCR burst crosses a 4 KB boundary; (e) no false error for a burst that ends exactly at the 4 KB boundary, a FIXED burst, or an AXI4-Lite/single-beat transfer. If you have synthesis or formal tools, also lint/synthesise the checkers and confirm they use only synthesizable constructs. Then design (in code or detailed pseudocode) a pipelined host-side UVM AXI driver proxy that sends multiple requests with unique IDs, matches asynchronous responses, publishes monitor transactions to a scoreboard, and handles reset/timeout; explain how it avoids serial host round-trip stalls and how its error flags are read from the emulator by the host.",
          "expectedOutcome": "Both checkers compile and pass all directed and mutant tests with correct sticky/count behaviour; synthesis/lint confirms synthesizable RTL; the pipelined UVM proxy design clearly separates request submission and response matching, uses IDs and queues on the host, avoids blocking round trips, and documents how checker error flags/counters are exposed to the host through status registers, backdoor access or probe triggers.",
          "solutionOutline": "Write the stream checker with stalled_q and data_q registers plus saturating err_count and sticky flag, reset asynchronously or per design convention, and test legal transfers, a dropped-valid mutant and a data-change mutant. Write the AXI4 INCR checker with 64-bit byte arithmetic, start/end 4 KB page comparison and INCR-only gating, test crossing and exact-boundary cases, FIXED bursts and non-INCR traffic. Note the checker only covers AW; extend the same logic to AR and handle WRAP containers separately if required. Lint with a synthesis tool or simulator lint; avoid delays, queues and X-dependent logic. For the UVM proxy, define request and response objects with IDs, a request task that pushes to the channel and returns immediately (or when the channel accepts), a response loop that waits for completions and calls item_done on matching sequence items, a monitor proxy publishing observed transactions on an analysis port, timeouts per ID, and reset handling that drains stale IDs. Describe checker outputs mapped to a read-only status register or backdoor read and trigger connection; if huge transaction counts are expected, explain how host/emulator backpressure is handled.",
          "rubric": [
            {
              "criterion": "Stream checker correct for reset, legal transfers and both stall-violation mutations",
              "weight": 25
            },
            {
              "criterion": "AXI4 INCR 4KB boundary checker correct for crossing, exact-boundary, FIXED and single-beat cases",
              "weight": 20
            },
            {
              "criterion": "Directed and mutation simulation results complete with no false failures and correct error counts",
              "weight": 20
            },
            {
              "criterion": "Pipelined UVM proxy preserves UVM behavior and avoids serial round-trip throughput loss",
              "weight": 20
            },
            {
              "criterion": "Checker observability to host (status register/backdoor/probe trigger) and limitations clearly documented",
              "weight": 15
            }
          ],
          "tool": "Any IEEE 1800 SystemVerilog simulator; optional synthesis/lint tool and UVM 1.2 library for the proxy"
        }
      ],
      "examples": [
        {
          "id": "emulation-ex1",
          "title": "Emulation-ready stream protocol checker and AXI4 INCR 4 KB boundary checker",
          "language": "systemverilog",
          "compileWith": [
            "Xcelium",
            "Questa",
            "VCS",
            "Icarus Verilog (for subset checks)"
          ],
          "runWith": "Instantiate both modules in a small SystemVerilog testbench, drive legal and mutated transactions, read err_sticky and err_count; optionally lint or synthesise to confirm synthesizable RTL.",
          "expectedOutput": "Legal transfers leave err_sticky low and err_count at zero; dropping valid or changing data while stalled sets err_sticky and increments err_count; an AXI4 INCR burst whose start and end fall in different 4 KB pages sets err_sticky and increments err_count, while a burst ending exactly at a 4 KB boundary or using FIXED burst does not. Both modules synthesize as plain RTL.",
          "notes": "The stream checker uses 2-state comparison for emulation hardware; verify X-related rules in simulation SVA. The AXI4 checker covers the write-address channel for INCR bursts only; add a read-address counterpart and WRAP container handling if the design uses them. Connect error flags/counters to status registers, backdoor reads or probe triggers so the host can observe failures."
        }
      ],
      "references": [
        {
          "title": "Standard Co-Emulation Modeling Interface (SCE-MI) Standard",
          "authors": [
            "Accellera Systems Initiative"
          ],
          "publisher": "Accellera Systems Initiative",
          "kind": "standard",
          "url": "https://www.accellera.org/downloads/standards/sce-mi"
        },
        {
          "title": "IEEE Standard for SystemVerilog - Unified Hardware Design, Specification, and Verification Language",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2017,
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8299595"
        },
        {
          "title": "Universal Verification Methodology (UVM) 1.2 User Guide",
          "authors": [
            "Accellera"
          ],
          "publisher": "Accellera",
          "year": 2014,
          "kind": "standard",
          "url": "https://www.accellera.org/downloads/standards/uvm"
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
        },
        {
          "title": "Writing Testbenches using SystemVerilog",
          "authors": [
            "Janick Bergeron"
          ],
          "publisher": "Springer",
          "year": 2006,
          "kind": "book"
        }
      ],
      "sources": [
        {
          "url": "https://www.accellera.org/downloads/standards/sce-mi",
          "licence": "Accellera SCE-MI standard page (linked, cited only)",
          "accessed": "2026-12-29",
          "usage": "link"
        },
        {
          "url": "https://ieeexplore.ieee.org/document/8299595",
          "licence": "IEEE 1800-2017 standard (paraphrased, cited only)",
          "accessed": "2026-12-29",
          "usage": "paraphrase"
        },
        {
          "url": "https://www.accellera.org/downloads/standards/uvm",
          "licence": "Accellera UVM standard page (linked, cited only)",
          "accessed": "2026-12-29",
          "usage": "link"
        }
      ],
      "version": "1.0",
      "reviewStatus": "in-review",
      "lastReviewed": "2026-12-29",
      "reviewers": [
        "SiliconVerse DV Curriculum"
      ],
      "tags": [
        "emulation",
        "hardware-assisted-verification",
        "co-emulation",
        "transactor",
        "sce-mi",
        "uvm",
        "fpga-prototyping",
        "save-restore",
        "partitioning",
        "tdm",
        "software-bringup",
        "protocol-checker",
        "synthesizable-checker"
      ]
    }
  },
];
