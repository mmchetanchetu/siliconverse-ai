import type { LearningTopic } from './types';

export const socTopics: LearningTopic[] = [
  {
    slug: 'interconnect-protocols',
    name: 'Interconnect Protocols',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'On-chip communication fabrics: AMBA AXI, AHB, APB, AXI-Stream, CHI and NoC basics, plus handshake and ordering rules.',
    keyConcepts: ['AXI channels and handshake', 'AXI vs AXI-Lite vs AXI-Stream', 'APB / AHB', 'ordering and IDs', 'NoC and coherency (CHI)'],
    body: `## Overview

A system-on-chip connects processors, DMA, memories and peripherals through an on-chip interconnect. AMBA defines the dominant protocol family: APB for low-bandwidth control, AHB for traditional MCU buses, AXI4 for high-performance memory-mapped traffic, and CHI for cache-coherent fabrics.

## AXI4 in one page

Five independent channels, each with a VALID/READY handshake:

| Channel | Payload |
|---|---|
| AW (write address) | AWADDR, AWLEN (burst beats), AWSIZE, AWBURST, AWID |
| W (write data) | WDATA, WSTRB, WLAST, WID (AXI3) |
| B (write response) | BRESP, BID |
| AR (read address) | ARADDR, ARLEN, ARSIZE, ARBURST, ARID |
| R (read data) | RDATA, RRESP, RLAST, RID |

- A transfer happens when **VALID and READY are both high** on a rising clock edge. Once VALID is asserted it must stay high with stable payload until READY.
- Bursts of up to 256 beats; 4 KB boundary must not be crossed.
- **IDs** allow multiple outstanding transactions; same-ID transactions complete in order, different IDs may be reordered. This is the basis of out-of-order completion in interconnects.
- **AXI4-Lite** — single-beat, no IDs, for control registers. **AXI4-Stream** — address-less continuous data with TVALID/TREADY/TLAST/TKEEP, used for DSP/video pipelines.

## APB and AHB

- **APB**: two-phase SETUP then ACCESS, PSEL/PENABLE/PREADY, single transfer; simple register access behind a bridge.
- **AHB**: pipelined address/data phases, HTRANS/HSIZE/HBURST, arbitration by an arbiter; common in Cortex-M microcontrollers.

## NoC and coherency

Large SoCs replace shared buses with a **Network-on-Chip** (routers, virtual channels, credit flow control). **CHI** (Coherent Hub Interface) carries request/response/data/SNP channels supporting MESI-like coherency, and protocols like ACE/ACE-Lite add coherency to AXI.

## Common pitfalls

- Assuming READY may wait arbitrarily long in a cycle with VALID — deadlock-free master/slave design requires careful VALID/READY dependencies.
- Ignoring outstanding transaction limits and ID width in interconnect configuration.
- Mixing up AXI4-Lite (no bursts, no IDs) and AXI4 signals in RTL.
- Forgetting barriers/fences when crossing from non-coherent DMA masters to cached CPUs.

## Interview check

- Describe the AXI write transaction from AW to B.
- Why are AXI channels independent and how do IDs enable out-of-order responses?
- What is the difference between AXI4, AXI4-Lite and AXI4-Stream?
`,
  },
  {
    slug: 'power-management',
    name: 'Power Management',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'SoC power architecture: clock and power gating, DVFS, power domains, retention and isolation, and the software/hardware coordination.',
    keyConcepts: ['clock gating vs power gating', 'DVFS and OPPs', 'power domains', 'retention and isolation', 'idle and suspend states'],
    body: `## Overview

Power management spans hardware and software. The goal is to spend energy only where needed: gate clocks, scale voltage/frequency with workload, and shut off whole power domains when idle — while preserving state and system correctness.

## Techniques

| Technique | What it saves | Cost / requirement |
|---|---|---|
| Clock gating (ICG) | Dynamic power of idle registers | Clock-tree enable timing |
| Multi-Vt cells | Leakage | Library support, timing trade-offs |
| DVFS | Dynamic power (∝ V²f) | Voltage regulator + PLL/clock control, OPP tables |
| Power gating (PG) | Leakage of idle domains | Isolation cells, retention flops, power switches, UPF spec |
| Retention | State while domain is off | Retention registers on always-on supply |

## Power domains and UPF

- The SoC is partitioned into **power domains** (PD_CPU, PD_GPU, PD_ALWAYS_ON, etc.) described in **UPF/CPF**.
- When a domain powers down: outputs must be clamped by **isolation cells**; state worth keeping is stored in **retention registers** (save/restore); power switches are sequenced by a **PMU (power management unit)** handshake.
- Always-on logic includes wake controllers, RTC, power sequencers.
- **Voltage domains** with level shifters when domains run at different supplies.

## Software view

- **Runtime PM**: devices suspend when idle and resume on demand.
- **Idle states (C-states)**: CPU enters WFI/WFE; deeper states gate clocks/power with longer exit latency.
- **DVFS / OPP**: OS governor picks frequency/voltage operating point; PSCI firmware calls handle suspend/power-down/reset on ARM systems.

## Common pitfalls

- Powering down a domain while a bus master still has outstanding transactions → hang or corruption.
- Missing isolation on domain outputs → floating signals propagate X into live logic.
- Ignoring save/restore time and energy for very short idle windows (break-even analysis).

## Interview check

- What is the difference between clock gating and power gating?
- Why are isolation cells needed at power-domain boundaries?
- How does DVFS affect timing signoff and software scheduling?
`,
  },
  {
    slug: 'soc-integration',
    name: 'SoC Integration',
    difficulty: 'advanced',
    estimatedMinutes: 20,
    summary: 'Putting IP blocks together: address maps, interrupts, clocks and resets, DFT hooks, top-level verification and bring-up.',
    keyConcepts: ['memory map and address decode', 'interrupt map / GIC', 'clock and reset architecture', 'pinmux and boot straps', 'top-level integration checks'],
    body: `## Overview

SoC integration assembles IP blocks (CPU cluster, interconnect, memory controllers, accelerators, peripherals, PMU) into a coherent chip. Most expensive bugs at this stage are connectivity, clock/reset and register-map mismatches rather than logic errors inside IPs.

## Integration checklist

1. **Address map** — every master/slave has a unique range; decode default slave catches holes and logs errors; alignment and security/permission attributes assigned.
2. **Interrupt map** — peripheral IRQ lines wired to GIC/PLIC with correct IDs, trigger types (level/edge) and wake-capable flags.
3. **Clocks and resets** — PLL/MMCM sources, dividers, generated clocks, reset synchronizers, per-domain reset and clock-gating controls; every block's clock requirements match integration.
4. **Power / UPF** — domains, isolation, retention, level shifters and switch sequencing consistent with the power intent.
5. **Pins and muxing** — pinmux, pull-ups, IO voltage domains, boot straps, JTAG/debug taps.
6. **DFT** — scan chains stitched or wrapped per block, MBIST controllers connected, test-mode muxes on clocks/resets, TAP chaining.
7. **Debug and trace** — timers, watchdogs, trace funnels/ETMs, error registers and interrupt status for software diagnostics.

## Verification at top level

- **Connectivity checks** (static/formal): RTL/netlist connectivity against spec tables; catch swapped wires, unconnected ports, address holes.
- **X-propagation** and reset checks: all flops reachable and resettable.
- **Directed boot flow**: boot ROM → firmware → DMA/accelerator traffic → interrupts → power states.
- **Regression with real firmware** (co-verification) and performance checks on interconnect/caches.

~~~text
Typical integration bug: DMA master address base offset wrong by 0x1000
-> works in unit test with simple memory model, corrupts neighbouring peripheral in SoC
-> caught by top-level connectivity + directed register test
~~~

## Common pitfalls

- Address map tables in RTL, firmware headers and verification sequences drifting out of sync — generate all from one source.
- Reset deassertion unsynchronised to local clocks (recovery/removal violations or metastability).
- Forgetting test-mode override for power-management-controlled resets/clocks in DFT.
- Undefined behaviour when software accesses unmapped addresses (no default slave → bus hang).

## Interview check

- What checks would you run on a new SoC top level before tape-out?
- How do you verify an interrupt map and address map efficiently?
- What are common clock/reset integration bugs?
`,
  },
];
