import type { LearningDomainMeta } from './types';

export const DEFAULT_DOMAIN = 'design-verification';

/**
 * Domain metadata only — safe to import from pages that just need the catalog
 * navigation (the full lesson bodies live in the per-domain modules).
 */
export const DOMAIN_METAS: LearningDomainMeta[] = [
  {
    slug: 'design-verification',
    name: 'Design Verification',
    icon: '🔍',
    color: '#38bdf8',
    description: 'SystemVerilog, UVM, assertions, coverage, formal and emulation.',
  },
  {
    slug: 'rtl-design',
    name: 'RTL Design',
    icon: '⚡',
    color: '#f97316',
    description: 'Synthesizable RTL, FSMs, CDC, pipelining, low power and constraints.',
  },
  {
    slug: 'physical-design',
    name: 'Physical Design',
    icon: '📐',
    color: '#4ade80',
    description: 'Floorplanning, placement, CTS, routing and timing signoff.',
  },
  {
    slug: 'analog-layout',
    name: 'Analog Layout',
    icon: '🔌',
    color: '#a855f7',
    description: 'Matching, common centroid, guard rings, DRC/LVS and extraction.',
  },
  {
    slug: 'analog-design',
    name: 'Analog Design',
    icon: '📈',
    color: '#ec4899',
    description: 'MOSFETs, current mirrors, amplifier stages and bandgap references.',
  },
  {
    slug: 'digital-design',
    name: 'Digital Design',
    icon: '🧮',
    color: '#06b6d4',
    description: 'Boolean logic, combinational and sequential circuits, counters and FSMs.',
  },
  {
    slug: 'sta',
    name: 'STA',
    icon: '⏱️',
    color: '#eab308',
    description: 'Setup/hold, clock skew and uncertainty, OCV and ECOs.',
  },
  {
    slug: 'dft',
    name: 'DFT',
    icon: '🧪',
    color: '#22c55e',
    description: 'Scan chains, ATPG, BIST and boundary scan (JTAG).',
  },
  {
    slug: 'fpga',
    name: 'FPGA',
    icon: '🧩',
    color: '#3b82f6',
    description: 'Architecture, implementation flow, timing closure and IP integration.',
  },
  {
    slug: 'embedded',
    name: 'Embedded Systems',
    icon: '🔧',
    color: '#f43f5e',
    description: 'Cortex-M, RTOS, bare-metal firmware and peripherals.',
  },
  {
    slug: 'architecture',
    name: 'Computer Architecture',
    icon: '🏛️',
    color: '#8b5cf6',
    description: 'Pipelining, memory hierarchy, cache coherency and branch prediction.',
  },
  {
    slug: 'soc',
    name: 'SoC Design',
    icon: '🧠',
    color: '#14b8a6',
    description: 'Interconnect protocols, power management and SoC integration.',
  },
  {
    slug: 'lowpower',
    name: 'Low Power Verification',
    icon: '🔋',
    color: '#84cc16',
    description: 'UPF, power domains, isolation/retention and power-aware verification.',
  },
  {
    slug: 'emulation',
    name: 'Emulation & Prototyping',
    icon: '🖥️',
    color: '#6366f1',
    description: 'Emulator architecture, FPGA prototyping and debug visibility.',
  },
  {
    slug: 'linux',
    name: 'Linux & Scripting for VLSI',
    icon: '🐧',
    color: '#f59e0b',
    description: 'Bash, Tcl for EDA, Perl, Makefiles and regression flows.',
  },
  {
    slug: 'python',
    name: 'Python Automation for VLSI',
    icon: '🐍',
    color: '#0ea5e9',
    description: 'Python basics, regression automation and data analysis.',
  },
  {
    slug: 'ai-semiconductor',
    name: 'AI for Semiconductor Engineering',
    icon: '🤖',
    color: '#d946ef',
    description: 'ML for EDA, AI-driven verification, LLMs and ML accelerators.',
  },
];
