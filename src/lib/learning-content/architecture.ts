import type { LearningTopic } from './types';

export const architectureTopics: LearningTopic[] = [
  {
    slug: 'pipelining',
    name: 'Pipelining',
    difficulty: 'beginner',
    estimatedMinutes: 18,
    summary: 'Classic RISC pipeline stages, hazards, forwarding and stall logic, and how CPI and clock period trade off.',
    keyConcepts: ['IF/ID/EX/MEM/WB stages', 'data and control hazards', 'forwarding (bypass)', 'branch penalty', 'CPI and clock period'],
    body: `## Overview

Pipelining overlaps execution of multiple instructions by splitting the datapath into stages separated by registers. Ideally one instruction completes every clock cycle (**CPI = 1**) while each instruction still takes N cycles of latency.

## Classic 5-stage RISC pipeline

| Stage | Work |
|---|---|
| IF | Fetch instruction at PC, PC+4 |
| ID | Decode, read register file |
| EX | ALU operation / address calculation / branch target |
| MEM | Data memory load/store |
| WB | Write result to register file |

- **Ideal speedup** = number of stages, limited by the slowest stage + pipeline register overhead.
- **Throughput** = 1 instruction/cycle; **latency** = 5 cycles.

## Hazards

1. **Structural** — two instructions need the same hardware resource (e.g., single memory port for instruction fetch and data access → split I-cache/D-cache or stall).
2. **Data** — RAW (read-after-write) is the common case: \`add r1, r2, r3\` followed by \`sub r4, r1, r5\`. Solved with **forwarding** from EX/MEM or MEM/WB to EX, plus load-use stalls (load data is only available after MEM).
3. **Control** — branch outcome is known in EX (or later). Options: stall/flush (branch penalty), move branch resolution earlier, branch prediction, or delayed branch slots.

~~~text
add  r1, r2, r3     IF  ID  EX  MEM WB
sub  r4, r1, r5         IF  ID  EX  MEM WB
lw   r6, 0(r1)              IF  ID  EX  MEM WB
add  r7, r6, r1                 IF  IF  ID  EX  MEM WB   (load-use bubble)
~~~

## Performance

\`CPU time = Instruction count × CPI × Clock period\`. Deeper pipelines allow higher clocks (less logic per stage) but increase hazard penalties and power; modern superscalar OoO cores hide latency with speculation and multiple issue.

## Common pitfalls

- Forwarding paths missing for store data or for the MEM→EX data (load-use still needs a stall).
- Branch resolved too late — most of the pipeline must be flushed on taken branches.
- Forgetting that pipeline registers add setup time, limiting how deep pipelining stays useful.

## Interview check

- Explain a load-use hazard and how many stall cycles it needs on a classic 5-stage RISC.
- How does forwarding resolve a RAW hazard?
- How does deeper pipelining change clock frequency, CPI and latency?
`,
  },
  {
    slug: 'memory-hierarchy',
    name: 'Memory Hierarchy',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Registers, caches, main memory and storage: locality, cache organisation, miss types and average access time.',
    keyConcepts: ['temporal and spatial locality', 'cache line and set associativity', 'write-through vs write-back', 'AMAT', '3C miss model'],
    body: `## Overview

Processors are much faster than DRAM. The memory hierarchy bridges the gap with small, fast levels (registers, L1/L2/L3 caches) backed by large, slow levels (DRAM, flash). Performance depends on **locality**: programs tend to reuse recently accessed data (temporal) and nearby data (spatial).

## Cache organisation

- **Line/block size** — the unit moved between levels (typically 64 bytes). Larger lines exploit spatial locality but increase miss penalty and conflict.
- **Associativity** — direct-mapped (1 way), set-associative (N ways), fully associative. Higher associativity reduces conflict misses at the cost of area, power and access time.
- **Address split** — \`[ tag | set index | block offset ]\`.
- **Replacement** — LRU, pseudo-LRU, random, or RRIP approximations.
- **Writes** — write-through (update next level immediately) vs write-back (dirty bit, write on eviction); write-allocate vs no-write-allocate.

## Performance metrics

\`AMAT = Hit time + Miss rate × Miss penalty\`

**3C miss model**: Compulsory (first access), Capacity (working set exceeds cache), Conflict (multiple addresses map to the same set). Modern extensions add coherence and prefetch-related misses.

Multi-level caches: L1 small (~32–64 KB) with low hit time, L2 larger, LLC shared across cores. Coherence protocols (MESI/MOESI) keep private caches consistent in multicore systems.

## Common pitfalls

- Optimising hit rate while ignoring hit time — bigger L1 can slow the clock.
- Ignoring write-back dirty eviction cost (adds to miss penalty).
- Confusing cache line size with word size when calculating set index bits.

## Interview check

- A 32 KB 4-way cache with 64 B lines — how many sets?
- Compare write-through and write-back caches.
- What are the three C's of cache misses and how does each get addressed?
`,
  },
  {
    slug: 'cache-coherency',
    name: 'Cache Coherency',
    difficulty: 'advanced',
    estimatedMinutes: 20,
    summary: 'Keeping per-core caches consistent: MESI states, snooping vs directory protocols, store buffers, memory ordering and false sharing.',
    keyConcepts: ['coherence vs consistency', 'MESI / MOESI states', 'snooping vs directory', 'memory ordering', 'false sharing'],
    body: `## Overview

In a multicore system each core has a private cache. **Cache coherence** ensures that a write by one core is eventually visible to all cores reading the same location (single-location consistency). **Memory consistency** defines the ordering of accesses to different locations.

## MESI states

| State | Meaning | Other caches have it? | Memory is current? |
|---|---|---|---|
| M (Modified) | Dirty, only copy | No | No (memory stale) |
| E (Exclusive) | Clean, only copy | No | Yes |
| S (Shared) | Clean, may be in other caches | Yes / maybe | Yes |
| I (Invalid) | Not valid | — | — |

- A read miss places a line in E (if no sharers) or S; a write to a shared line invalidates other copies (invalidation-based protocols) or updates them (write-update).
- **MOESI** adds Owned: shared dirty line that owns responsibility to write back, avoiding an immediate memory write.

## Protocol organisations

- **Snooping** — every cache monitors a shared bus and responds to invalidations; simple but bus bandwidth limits scalability.
- **Directory-based** — a home directory tracks sharers per block and sends targeted invalidations; scales to many cores and mesh interconnects.
- **Store buffers** and weak memory models (x86 TSO, ARM weak) reorder writes for performance; programmer uses fences/atomics for ordering.

~~~c
// False sharing: x and y on the same cache line ping-pong between cores
struct { int x; int y; } shared;
// Fix: align/pad each hot variable to its own 64-byte line
struct { alignas(64) int x; alignas(64) int y; } shared_padded;
~~~

## Common pitfalls

- Confusing coherence (same address, all cores see the writes) with consistency (ordering across addresses).
- Forgetting fences around lock-free structures on weakly ordered CPUs.
- False sharing wrecking parallel scaling even when threads use different variables.

## Interview check

- What are the MESI states and transitions on a local write to a Shared line?
- Snooping vs directory coherence — which scales better and why?
- What is false sharing and how do you avoid it?
`,
  },
  {
    slug: 'branch-prediction',
    name: 'Branch Prediction',
    difficulty: 'advanced',
    estimatedMinutes: 18,
    summary: 'Why branches are expensive in pipelines, static vs dynamic prediction, 2-bit saturating counters, local/global history and the misprediction cost.',
    keyConcepts: ['control hazard cost', '2-bit predictor', 'correlating (gshare) predictors', 'branch target buffer', 'misprediction penalty'],
    body: `## Overview

Deep, wide pipelines speculate past branches. Each misprediction flushes fetched work, costing \`pipeline depth × issue width\` cycles/energy. Branch prediction guesses direction (taken/not taken) and target address before the branch executes.

## Static prediction

- **Predict not taken** (simple; good for loops with many iterations? loops mispredict once at exit).
- **Backward taken, forward not taken** (BTFNT) — loops marked by negative offsets are predicted taken; decent and cheap.
- Compiler hints or delayed branches in older ISAs.

## Dynamic prediction

- **1-bit predictor** — remember last outcome. Fails twice per loop (entry and exit).
- **2-bit saturating counter** — needs two wrong guesses in a row to change prediction; much better on loops. Indexed by PC in a pattern-history table (PHT/BHT) often with a **branch target buffer (BTB)** caching target addresses.
- **Correlating predictors** — use global history of recent branches shifted into the index (gshare: PC XOR global history) to capture correlation between branches.
- **Tournament predictors** — select between local and global predictors per branch.
- **TAGE** — tagged geometric history predictors dominate modern high-performance CPUs; hardware **neural/temporal** predictors appear in newer designs.

## Handling the misprediction

~~~text
Predict T at fetch -> continue fetching/executing speculatively
Resolve at EX/MEM -> if actual != predicted:
   flush wrong-path instructions, restore register state (ROB / checkpoint)
   redirect fetch to correct PC (target or fall-through)
~~~

- Speculative execution must not modify architectural state until retirement (register renaming + reorder buffer).
- Indirect branches (virtual calls, switch statements) need target prediction; return stack buffers predict function returns.

## Common pitfalls

- Confusing prediction accuracy with speed: a 98% accurate predictor still mispredicts 2 in 100 branches.
- Forgetting BTB misses — a taken branch with unknown target also stalls.
- Assuming branchless code is always faster; CMOV can lengthen the dependency chain.

## Interview check

- Why does a 2-bit counter outperform a 1-bit predictor on loops?
- What is the difference between direction prediction and target prediction?
- How do gshare and tournament predictors differ?
`,
  },
];
