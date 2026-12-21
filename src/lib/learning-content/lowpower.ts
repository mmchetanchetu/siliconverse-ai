import type { LearningTopic } from './types';

export const lowpowerTopics: LearningTopic[] = [
  {
    slug: 'upf-basics',
    name: 'UPF Basics',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Unified Power Format: describing power domains, supply ports/nets, power switches, isolation and retention as Tcl-based power intent.',
    keyConcepts: ['power intent vs RTL', 'supply nets and ports', 'power domains', 'power switches', 'isolation and retention strategies'],
    body: `## Overview

**UPF (Unified Power Format, IEEE 1801)** captures low-power intent separately from RTL so the same design can be simulated, synthesized, placed and verified with different power strategies. The RTL stays functional; UPF tells tools which domains exist, how they are supplied and what protection low-power states require.

## Core UPF objects

- **Supply ports / nets** — \`create_supply_port\`, \`create_supply_net\` (e.g., VDD, VDD_AON, VSS) and \`connect_supply_net\`.
- **Power domains** — \`create_power_domain PD_GPU -elements {u_gpu}\`.
- **Power switches** — \`create_power_switch sw_gpu -domain PD_GPU -input_supply_port ... -control_port ... -output_supply_port ...\`, plus \`set_power_switch\` control logic (always-on, daisy-chained).
- **Isolation** — \`set_isolation iso_gpu -domain PD_GPU -clamp_value 0 -applies_to outputs\` (or inputs) with an isolation cell strategy or library cell.
- **Retention** — \`set_retention ret_gpu -domain PD_GPU -retention_power_net VDD_AON -elements {...}\` for specified registers.
- **State** — \`add_power_state\` / \`set_domain_supply_net\` describe active/off states (and newer UPF 2.x/3.0 supply-state tables).
- **Always-on** — \`set_design_attributes -elements {.} -attribute is_always_on true\` scopes.

~~~tcl
create_power_domain PD_TOP
create_power_domain PD_GPU -elements {u_gpu}
create_supply_net VDD
create_supply_net VDD_AON
create_supply_net VSS
set_domain_supply_net PD_GPU -primary_power_net VDD_GPU -primary_ground_net VSS

set_isolation iso_gpu -domain PD_GPU -clamp_value 0 -applies_to outputs
set_retention ret_gpu -domain PD_GPU -retention_power_net VDD_AON
~~~

## How UPF is used

- **Simulation**: power-aware simulators (VCS-NLP, Xcelium, Questa) switch domain states per testbench commands and check isolation/retention behaviour.
- **Synthesis / P&R**: tools insert isolation, retention and level-shifter cells and power switches based on UPF.
- **Signoff**: static low-power checks (UPF consistency, missing isolation, conflicting drivers) and power-aware formal/verification.

## Common pitfalls

- Missing isolation strategy on the boundary of a switchable domain (X leaks into always-on logic).
- Multiple UPF files with conflicting supply net definitions or scope mismatches.
- Forgetting reset/clock isolation or the always-on control logic for power switches.
- Naming power nets differently between UPF and testbench supplies.

## Interview check

- Why keep power intent in UPF instead of inside the RTL?
- What is the difference between an isolation cell and a retention register?
- What happens in simulation when a domain is powered off without an isolation strategy?
`,
  },
  {
    slug: 'power-domains',
    name: 'Power Domains',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Partitioning a design into switchable supply regions, power switches and switch sequencing, always-on logic and level shifters.',
    keyConcepts: ['domain partitioning', 'power switches (header/footer)', 'switch sequencing and inrush', 'always-on domains', 'level shifters'],
    body: `## Overview

A **power domain** is a group of instances sharing the same primary supply that can be switched on and off together. Good partitioning balances leakage savings against the cost of switches, isolation, retention and wake-up latency.

## Partitioning guidelines

- Put a block in a switchable domain if it has meaningful idle time (GPU, DSP, accelerators, radios, unused peripherals).
- Keep the **always-on (AON)** domain minimal: wake controller, PMU, RTC, power sequencer, retention and isolation controls.
- Minimise boundary crossings between domains — every signal crossing needs isolation (and possibly level shifting), adding area and delay.
- Consider **level shifters** when two domains run at different voltages (up/down shifters supported by the library).

## Power switches and sequencing

- **Header switch** (PMOS between VDD and virtual VDD) vs **footer switch** (NMOS to VSS); header switches are more common.
- One switch or a chain of switches driven by the PMU via an always-on control chain (**daisy chain** distributes control and limits inrush current).
- Switch **on**: enable chain → wait for supply to settle (inrush) → release isolation (in correct order) → restore retention → release reset.
- Switch **off**: assert isolation → save retention → wait → disable switches. Order matters!

~~~text
Power-up sequence:  power switches ON -> wait settle -> isolation release -> retention restore -> reset release -> clock enable
Power-down:         block idle -> clock gate -> isolation assert -> retention save -> switches OFF
~~~

## Always-on considerations

- Control signals crossing from AON to a switchable domain need careful handling during off (clamps hold safe values).
- Retention registers require a secondary always-on supply pin.
- IEEE 1801 UPF describes which domain owns each element and which protection applies.

## Common pitfalls

- Combining a domain that must stay awake (wake logic) with switchable blocks.
- Releasing isolation before the supply has ramped (glitch/X propagation).
- Power switch IR drop/electromigration — distribute switches and check the power grid.
- Forgetting isolation on analog/clock/reset signals at the boundary.

## Interview check

- What is the difference between a header and footer power switch?
- List the power-down and power-up sequence steps for a switchable domain.
- When do you need level shifters between domains?
`,
  },
  {
    slug: 'isolation-retention',
    name: 'Isolation & Retention',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Preventing X propagation with clamp isolation cells and preserving register state across power-down with retention registers.',
    keyConcepts: ['isolation cells and clamp values', 'isolation enable timing', 'retention registers (save/restore)', 'retention types', 'verification of low-power states'],
    body: `## Overview

When a power domain is switched off, its outputs float and its flops lose state. Two structures protect the rest of the chip:

- **Isolation cells** clamp signals leaving (or entering) an off domain to known values (0, 1, or latched).
- **Retention registers** keep selected flop states alive in a small always-on shadow latch while the main supply is off.

## Isolation cells

- Placed on domain boundary signals per \`set_isolation\` rules (\`-applies_to outputs|inputs|both\`, \`-clamp_value 0|1|latch\`).
- Controlled by an **isolation enable** driven from always-on logic; the enable must be asserted **before** the domain powers down and kept until **after** it is fully powered up.
- Clamp values must be functionally safe: e.g., valid/ready handshake signals should clamp to 0 to avoid spurious transactions, resets should clamp inactive.
- Isolation cells can be library cells (with enable pin) or implemented with AND/OR gates or latch-based isolation.

## Retention registers

| Type | Behaviour |
|---|---|
| Retention flop with shadow latch | Main flop + always-on retention latch; save/restore controlled by RET pin |
| Always-on retention flop | Flop itself stays powered by AON supply |

- **Save** occurs before power-down; **restore** after power-up and before the domain resumes functional clocking.
- \`set_retention\` selects which registers are retained and the control signals (often \`ret_save\`, \`ret_restore\` from the PMU).
- Not every register needs retention — only architectural state that must survive (config registers, essential pipeline/FSM state); others can be reset.

## Verification

- Low-power simulation: power down the domain, verify clamped outputs and absence of X, power up, restore and continue tests.
- Static checks (UPF lint): every crossing from a switchable domain to another domain has isolation; retention control nets are in always-on; isolation enables not driven from switchable logic.
- Formal low-power checks for save/restore correctness.

## Common pitfalls

- Isolation enable generated inside the same domain it protects (turns off before clamping).
- Wrong clamp value on handshake/reset signals causing spurious transactions or unwanted reset.
- Retention registers removed/duplicated by synthesis without proper UPF retention attributes.
- Forgetting to save/restore state in testbench low-power sequences, leading to false failures.

## Interview check

- Why must isolation enable come from always-on logic?
- What is the difference between isolation and retention?
- How would you verify the power-down and power-up sequence in simulation?
`,
  },
  {
    slug: 'power-aware-verification',
    name: 'Power-Aware Verification',
    difficulty: 'advanced',
    estimatedMinutes: 18,
    summary: 'Verifying low-power behaviour: UPF-aware simulation, low-power testbench sequences, static checks and coverage of power states.',
    keyConcepts: ['power-aware simulation', 'power state sequences', 'isolation/retention checks', 'UPF static lint', 'power-state coverage'],
    body: `## Overview

Low-power bugs escape normal RTL simulation because normal tests never power domains down. Power-aware verification combines UPF-aware simulation, low-power sequences, static checks and coverage of power states and transitions.

## Power-aware simulation flow

1. Compile RTL with the design UPF (and simulation-only UPF for supply modelling/testbench).
2. Drive supply states from the testbench (e.g., \`supply_on\`, \`power_down\`, \`set_domain_state\` commands) in sync with functional stimulus.
3. Use power-aware models for isolation, retention and switches, or let the simulator insert them based on UPF.
4. Check for X on live signals, correct clamping, retention save/restore, correct reset values after power-up.

## Typical verification scenarios

- **Entry/exit to every power state** (on, off, retention, idle) for each domain, including transitions back-to-back.
- **Sequencing checks** — isolation asserted before off, retention saved/restored in order, switch settling time respected.
- **Boundary interactions** — traffic/clock/reset crossing domains during power transitions; interrupts waking a domain; AON logic keeping the PMU alive.
- **Corner cases** — wake-up while request in flight, nested power-down, retention restore with corrupted state, warm reset vs power-on reset.
- **Abuse/illegal sequences** — software accesses a powered-off domain (bus error or error response?).

## Static and formal checks

- **UPF lint / static low-power checks** catch missing isolation, conflicting drivers, wrong domain membership, retention without AON supply.
- **Formal** can prove isolation/clamp behaviour and retention equivalence for the retained state.
- **Low-power structural checks**: no combinational feedthrough across off boundaries, isolation cells present, switches properly controlled.

## Coverage

- Functional coverage on **power-state transitions** (state × domain), isolation enable assertion windows, wake sources, retention save/restore events, and switch on/off sequences.
- Regression runs should include at least one long stress test with repeated power cycling under random traffic.

## Common pitfalls

- Power-aware simulation where supplies are ideal (never actually X) masking missing isolation cells.
- Forgetting to model switch inrush/settling and checking signals too early.
- Testing power-down only while the domain is idle — real bugs occur with in-flight transactions.
- Power-state coverage not collected, so sequences are never actually hit.

## Interview check

- How do you verify isolation during simulation and which X-checks do you add?
- What scenarios would you include in a low-power regression for a GPU domain?
- What is the difference between static UPF checks and power-aware simulation?
`,
  },
];
