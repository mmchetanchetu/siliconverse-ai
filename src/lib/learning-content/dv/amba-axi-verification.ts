import type { LearningTopic } from '../types';

export const dvAxiVerificationTopics: LearningTopic[] = [
  {
    slug: 'amba-axi-verification',
    name: 'AXI4 & AXI4-Lite Verification',
    difficulty: 'advanced',
    estimatedMinutes: 60,
    summary: 'Verify AMBA AXI4 and AXI4-Lite from first principles: the five independent channels, VALID/READY handshake and dependency rules, burst length/size/type encoding including WRAP arithmetic and the 4KB boundary, transaction ordering by ID, write response rules, exclusive access responses, AXI4-Lite restrictions, an AXI4-Lite register slave, protocol assertions, transaction-reconstructing monitors, a scoreboard with a reference model and functional coverage.',
    keyConcepts: [
      'AXI4 channels: AW (write address), W (write data), B (write response), AR (read address), R (read data) - there is no C channel',
      'VALID/READY handshake rules and dependency rules that prevent deadlock',
      'AxLEN is beats minus one: INCR 1-256 beats, FIXED and WRAP 1-16 beats, WRAP lengths only 2/4/8/16',
      'AxSIZE encodes bytes per beat as 2^AxSIZE; no burst crosses a 4KB address boundary',
      'AxBURST encodings (FIXED, INCR, WRAP), WRAP address arithmetic, FIXED uses and restrictions',
      'Ordering rules: same-ID transactions are ordered, different-ID transactions can complete out of order',
      'Write response rules: one BRESP per write burst, BVALID only after AW, WVALID/WREADY and WLAST; read data carries RRESP per beat',
      'Responses: OKAY, EXOKAY (exclusive success), SLVERR, DECERR; failed exclusive access returns OKAY',
      'AXI4-Lite: single-beat only, no IDs or exclusive access, 32-bit or 64-bit data bus, WSTRB supported',
      'Protocol SVA, transaction-reconstructing monitor, outstanding tracker, reference-model scoreboard and covergroups'
    ],
    body: `## Overview

AXI (Advanced eXtensible Interface) is the dominant on-chip bus in Arm-based SoCs, used between processors, DMA engines, interconnect fabrics, memory controllers and high-bandwidth peripherals. It is a **point-to-point, multi-channel, burst-capable** protocol with separate address and data phases and full-duplex read and write paths. AXI4-Lite is its small sibling for control registers, with single-beat transfers and a much smaller signal set.

AXI is easy to summarise and surprisingly hard to verify properly. The specification defines dozens of rules about when a \`VALID\` may be asserted, when a \`READY\` may depend on another channel, how burst addresses wrap, when a \`WLAST\` is legal, when a response may be returned, and in which order transactions with the same or different IDs must complete. A testbench that ignores those rules will either miss real protocol bugs in the DUT or, worse, generate illegal stimulus that causes false failures.

This lesson builds AXI verification from the protocol upward. You will learn the exact channels and signals, the handshake dependency rules, transfer and burst semantics, ordering and response rules, and the AXI4-Lite subset. Then you will turn each rule into working verification code: a synthesizable AXI4-Lite slave, a clocking-block master BFM, SVA protocol assertions, a monitor that reconstructs bursts from beats, a reference-model scoreboard and a coverage model that closes on burst type, size, length, response, wait states and IDs.

## What you'll learn

- List the five AXI4 channels, their signals and which side (master or slave) drives each signal.
- Explain the VALID/READY handshake, the stability requirement on payload signals and the dependency rules that prevent deadlock on every channel pair.
- Decode \`AxLEN\`, \`AxSIZE\` and \`AxBURST\`, and compute burst lengths, transfer sizes, aligned and wrapped addresses and 4KB boundary limits.
- Trace complete write and read bursts cycle by cycle, including wait states, write data arriving before the write address, and \`WLAST\` qualification.
- Explain transaction ordering by ID, outstanding transactions and how a slave returns out-of-order responses safely.
- Describe the four response codes (\`OKAY\`, \`EXOKAY\`, \`SLVERR\`, \`DECERR\`), what \`EXOKAY\` and a failed exclusive access return, and when a write response may be asserted.
- Contrast AXI4-Lite with AXI4: single beat, no IDs, no bursts, no exclusive access, fixed 32-bit or 64-bit data bus, \`WSTRB\` retained.
- Implement a synthesizable AXI4-Lite register slave and a clocking-block master BFM.
- Write SVA properties for handshake stability, channel dependency, \`WLAST\`, burst legality, the 4KB boundary and response timing.
- Build a monitor that reconstructs write and read bursts, tracks outstanding transactions by ID and hands completed transactions to a scoreboard and coverage collector.
- Build a reference-model scoreboard that checks read data, byte strobes and response codes, and a covergroup that drives coverage closure.

## Getting the most out of this lesson

AXI has five channels and many rules, so study it as **two layers**. The first layer is per-channel handshaking: every channel transfers one "beat" whenever \`VALID\` and \`READY\` are both high at a rising clock edge, and the source must hold all payload signals stable while \`VALID\` is high and \`READY\` is low. The second layer is transaction semantics across channels: a write is an AW beat, one or more W beats ending in \`WLAST\`, and one B beat; a read is an AR beat followed by one or more R beats ending in \`RLAST\`.

Keep a small table beside you while reading: for each channel, write down who drives \`VALID\` (master or slave), who drives \`READY\`, which payload signals travel with it, and what event marks its last beat. Almost every verification mistake in AXI comes from confusing one of those four facts, for example thinking the slave can assert \`BVALID\` before \`WLAST\`, or forgetting that \`RLAST\` comes from the slave on the read data channel.

## The five AXI4 channels

AXI4 has **five independent channels**. There is no C (write data completion) channel; earlier drafts and some beginner summaries mention one, but the standard interface consists of these five:

| Channel | Direction | Purpose | Handshake signals |
|---|---|---|---|
| AW (write address) | Master to slave | Start a write burst: address, length, size, burst type, ID, attributes | \`AWVALID\`, \`AWREADY\` |
| W (write data) | Master to slave | Write data beats, one per transfer, with byte strobes and \`WLAST\` on the final beat | \`WVALID\`, \`WREADY\` |
| B (write response) | Slave to master | Single response for the whole write burst | \`BVALID\`, \`BREADY\` |
| AR (read address) | Master to slave | Start a read burst: address, length, size, burst type, ID, attributes | \`ARVALID\`, \`ARREADY\` |
| R (read data) | Slave to master | Read data beats, one per transfer, with a response per beat and \`RLAST\` on the final beat | \`RVALID\`, \`RREADY\` |

### Signal reference

Write address channel:

- \`AWID\`: transaction ID, used for ordering and response matching. Width is implementation-defined (often 1-8 bits).
- \`AWADDR\`: start byte address of the burst.
- \`AWLEN\`: burst length in beats **minus one**. \`AWLEN = 0\` means one beat; \`AWLEN = 255\` means 256 beats.
- \`AWSIZE\`: transfer size per beat as a power of two: bytes per beat = 2^AWSIZE. \`3'b010\` is 4 bytes, \`3'b011\` is 8 bytes.
- \`AWBURST\`: burst type: \`2'b00\` FIXED, \`2'b01\` INCR, \`2'b10\` WRAP, \`2'b11\` Reserved.
- \`AWLOCK\`: 1-bit lock: \`0\` normal access, \`1\` exclusive access. (AXI4 removed the old two-bit locked-transaction encoding and write data interleaving.)
- \`AWCACHE\`: memory attributes; bits indicate bufferable, modifiable, read-allocate and write-allocate behaviour.
- \`AWPROT\`: protection attributes: bit 0 privileged, bit 1 non-secure, bit 2 instruction access.
- \`AWQOS\`: quality-of-service identifier; \`AWREGION\`: region identifier for address decoding; optional \`AWUSER\` for user-defined sideband.
- \`AWVALID\`/\`AWREADY\`: handshake; master drives \`AWVALID\` and payload, slave drives \`AWREADY\`.

Write data channel:

- \`WDATA\`: write data, bus width bits per beat (8, 16, 32, 64, 128, 256, 512 or 1024 in AXI4).
- \`WSTRB\`: one write strobe per byte lane; \`WSTRB[n]\` high means byte lane n of \`WDATA\` is valid and must be written. Only byte lanes that belong to the addressed transfer should be asserted.
- \`WLAST\`: high on the final beat of the burst; the number of W beats must equal \`AWLEN + 1\`.
- \`WVALID\`/\`WREADY\`, optional \`WUSER\`. There is **no \`WID\`** in AXI4: W beats carry no ID because AXI4 does not interleave write data from different transactions.

Write response channel:

- \`BID\`: must match the \`AWID\` of the write being acknowledged.
- \`BRESP\`: \`2'b00\` OKAY, \`2'b01\` EXOKAY, \`2'b10\` SLVERR, \`2'b11\` DECERR.
- \`BUSER\` optional; \`BVALID\` driven by the slave, \`BREADY\` driven by the master.

Read address channel: \`ARID\`, \`ARADDR\`, \`ARLEN\`, \`ARSIZE\`, \`ARBURST\`, \`ARLOCK\`, \`ARCACHE\`, \`ARPROT\`, \`ARQOS\`, \`ARREGION\`, optional \`ARUSER\`, plus \`ARVALID\` (master) and \`ARREADY\` (slave).

Read data channel: \`RID\` (matches \`ARID\` of the read), \`RDATA\`, \`RRESP\` (one response **per beat**), \`RLAST\` (high on the final beat of the burst), optional \`RUSER\`, plus \`RVALID\` (slave) and \`RREADY\` (master).

> **Quick check:** Which side drives \`RLAST\`, and how many responses does a four-beat read burst return? **Answer:** The slave (read data channel source) drives \`RLAST\` high on the fourth beat. \`RRESP\` is valid on every beat, so a four-beat burst carries four responses; by contrast a write burst of any length returns exactly one \`BRESP\`.

## Handshakes, dependencies and ordering

### The VALID/READY handshake

Every one of the five channels uses the same handshake. A beat transfers at a rising clock edge when \`VALID\` and \`READY\` are both high. Three rules follow:

1. **The source must not wait for \`READY\` before asserting \`VALID\`.** Once \`VALID\` is asserted it must stay high with all payload signals (address, control, data, strobes, \`WLAST\`, response) stable until the edge where \`READY\` is high.
2. **The destination may wait for \`VALID\` before asserting \`READY\`**, or may assert \`READY\` earlier (for example, a slave with a free buffer that is always ready).
3. **There must be no combinational path between inputs and outputs across an interface.** A master's \`*VALID\` must not be combinationally derived from the slave's \`*READY\`, and the slave's \`*READY\`/\`*VALID\` must not be combinationally derived from the master's \`*VALID\`/\`*READY\`. Registered outputs are the safe pattern.

A transfer with a wait state is simply a cycle where the source has \`VALID = 1\` and the destination has \`READY = 0\`. Nothing transfers on that edge; both sides hold their state and try again on the next edge.

### Dependency rules that prevent deadlock

Because the channels are independent, a naive implementation can deadlock by making each channel wait for another. The AXI4 dependency rules define what each side may wait for:

- The master must not wait for \`AWREADY\` or \`WREADY\` before asserting \`AWVALID\` or \`WVALID\`. Write data can legitimately be presented before the write address.
- The slave may wait for \`AWVALID\`, \`WVALID\`, or both before asserting \`AWREADY\` or \`WREADY\`. A slave is also allowed to accept W beats before accepting the AW beat, as long as the write data stays in order.
- The slave must wait for both the AW handshake and the final W beat handshake (including \`WLAST\`) before asserting \`BVALID\`. \`BVALID\` must not depend on \`BREADY\`.
- The master may wait for \`BVALID\` before asserting \`BREADY\`.
- The master must not wait for \`ARREADY\` before asserting \`ARVALID\`; the slave must not wait for \`RREADY\` before asserting \`RVALID\`; the master may wait for \`RVALID\` before asserting \`RREADY\`.

These rules explain a very common bug: a master that holds \`AWVALID\` low until it sees \`AWREADY\` high. That creates a combinational or sequential circular dependency with a slave that waits for \`AWVALID\` before raising \`AWREADY\`, and the bus hangs. Assertion checks and constrained-random tests both need to look for this.

### Stability assertion pattern

The payload-stability rule translates directly into a small family of SVA properties, one per channel. For the write address channel:

~~~systemverilog
property p_aw_stable;
  @(posedge aclk) disable iff (!aresetn)
  awvalid && !awready |=> awvalid && $stable({awaddr, awlen, awsize, awburst, awid, awlock, awcache, awprot});
endproperty

a_aw_stable: assert property (p_aw_stable);
~~~

The same shape applies to AW, W, B, AR and R. For W the payload includes \`WDATA\`, \`WSTRB\` and \`WLAST\`; for B it includes \`BRESP\` and \`BID\`; for R it includes \`RDATA\`, \`RRESP\`, \`RID\` and \`RLAST\`.

### Transaction ordering and outstanding transactions

AXI4 allows a master to issue multiple addresses before earlier transactions complete; those are **outstanding transactions**. Each transaction carries an ID:

- Transactions with the **same ID** must complete in the order they were issued. A slave must return read data for the same \`ARID\` in order, and write responses for the same \`AWID\` in order.
- Transactions with **different IDs** may complete out of order relative to each other. A memory controller can let a read that hits an open DRAM page overtake an older read with a different ID.
- Write data for different transactions is never interleaved in AXI4: the W beats for the first outstanding write address appear first, then the W beats for the next write address, in AW order. Since AXI4 has no \`WID\`, the slave consumes W beats strictly in the order the AW addresses were accepted.
- The master must not reuse an ID for a new transaction in a way that breaks completion ordering, and a slave must not return a response with an ID that does not correspond to an outstanding transaction.

A tracker in the monitor or checker keeps a queue per ID for reads and for writes, plus a count of total outstanding transactions. It checks that responses match an issued address, that ordering per ID is preserved, and that the scoreboard receives each transaction once.

> **Quick check:** A master issues read A with \`ARID = 2\` then read B with \`ARID = 5\`. Can the slave return all of B's data before any of A's data? **Answer:** Yes. Different IDs may complete out of order. If both read addresses had \`ARID = 2\`, the slave would have to return all of A's beats before B's beats begin.

## Write and read transactions step by step

### A write burst

A write burst involves three channels and completes on the B channel:

1. The master asserts \`AWVALID\` with \`AWADDR\`, \`AWLEN\`, \`AWSIZE\`, \`AWBURST\`, \`AWID\` and attributes. If the slave's \`AWREADY\` is low, the master holds all of those signals stable until a rising edge where both are high.
2. The master drives \`WVALID\` with the beat's \`WDATA\`, \`WSTRB\` and \`WLAST\`. Each beat transfers on an edge where \`WVALID && WREADY\`. \`WLAST\` is high only on beat number \`AWLEN + 1\` (the last beat). W beats may begin before the AW handshake completes, but the slave cannot know where the data belongs until it has the AW beat, so a simple slave accepts data into a small buffer in the meantime.
3. After the final W beat has handshaken and the AW beat has handshaken, the slave asserts \`BVALID\` with \`BID = AWID\` and \`BRESP\`. It must not wait for \`BREADY\` before asserting \`BVALID\`. The master accepts the response on an edge where \`BVALID && BREADY\`; one B beat acknowledges the entire burst.

A timing table for a two-beat INCR write with one wait state on the second data beat and one wait state on the response:

| Cycle | AW | W | B |
|---|---|---|---|
| 1 | \`AWVALID=1, AWREADY=1\` -> address accepted | idle | idle |
| 2 | idle | \`WVALID=1, WREADY=1, WLAST=0\` -> beat 0 accepted | idle |
| 3 | idle | \`WVALID=1, WREADY=0, WLAST=1\` -> stalled, hold | idle |
| 4 | idle | \`WVALID=1, WREADY=1, WLAST=1\` -> beat 1 (last) accepted | idle |
| 5 | idle | idle | \`BVALID=1, BREADY=0\` -> slave waits |
| 6 | idle | idle | \`BVALID=1, BREADY=1\` -> response accepted |

Beats 2 and 3 illustrate the stability rule: during cycle 3 the master cannot change \`WDATA\`, \`WSTRB\` or \`WLAST\`, and \`WVALID\` must remain high.

### A read burst

A read burst uses two channels:

1. The master asserts \`ARVALID\` with \`ARADDR\`, \`ARLEN\`, \`ARSIZE\`, \`ARBURST\`, \`ARID\` and attributes. The address is accepted on an edge where \`ARVALID && ARREADY\`.
2. The slave returns \`ARLEN + 1\` beats on the R channel. Each beat carries \`RID\` (equal to \`ARID\`), \`RDATA\`, \`RRESP\` for that beat, and \`RLAST\` on the final beat. Each beat needs its own \`RVALID && RREADY\` handshake; the slave may insert gaps between beats.

### Byte lanes and strobes

On a 32-bit data bus with a 4-byte transfer, the byte lanes are fixed by address bits \`[1:0]\`: address \`0x1000\` uses lanes 0-3, \`0x1001\` uses the same lanes with the data shifted so byte 1 of \`WDATA\` becomes address \`0x1001\`, and so on. For sub-word writes, \`WSTRB\` marks exactly which byte lanes hold valid data. For example, a single-byte write to address \`0x1002\` on a 32-bit bus places the data on \`WDATA[23:16]\` with \`WSTRB = 4'b0100\`.

A correct slave writes only the bytes whose strobe bits are high, and a correct master never asserts a strobe bit for a lane outside the transfer's aligned byte window. Unaligned transfers are legal in AXI4 for INCR bursts: the start address can be offset from the transfer-size alignment, and the first beat's strobes cover only the bytes from the start address up to the next size boundary. Verification should check that the strobes exist within the lanes that the address and size permit, and should check data integrity per byte lane in the scoreboard.

## Bursts, sizes, alignment and the 4KB boundary

### Encoding rules

| Field | Width | Meaning | Legal values and limits |
|---|---|---|---|
| \`AxLEN\` | 8 bits in AXI4 | Number of beats minus one | INCR: 0-255 (1-256 beats). FIXED and WRAP: 0-15 (1-16 beats); WRAP lengths must be 2, 4, 8 or 16 |
| \`AxSIZE\` | 3 bits | Bytes per beat = 2^AxSIZE | 1, 2, 4, 8, 16, 32, 64 or 128 bytes; transfer size must not exceed the data bus width of either agent |
| \`AxBURST\` | 2 bits | \`00\` FIXED, \`01\` INCR, \`10\` WRAP | \`11\` is reserved and illegal |

AXI3 used a 4-bit \`AxLEN\`, so it could encode at most 16 beats. AXI4 widened \`AxLEN\` to 8 bits, enabling INCR bursts up to 256 beats. AXI4 also removed write data interleaving and \`WID\`, replaced the old two-bit lock encoding with a single-bit exclusive \`AxLOCK\`, and removed locked transactions.

### Address progression

The address of beat n (n starting at 0) for each burst type:

- **FIXED** (\`2'b00\`): every beat uses the same start address. This is used for repeated accesses to a FIFO data port or a single peripheral register. FIXED bursts are limited to 16 beats. Masters should not mix FIXED with large sizes unless that is what the slave expects.
- **INCR** (\`2'b01\`): each beat advances the address by the transfer size (2^\`AxSIZE\`). With a start address aligned to the transfer size, beat n's address is \`start + n * 2^AxSIZE\`. AXI4 permits unaligned start addresses for INCR, with the first beat covering the bytes from the start address to the next aligned boundary.
- **WRAP** (\`2'b10\`): the address advances like INCR but wraps back to the start of the enclosing aligned block when it reaches the block's upper boundary. The block size is \`number_of_beats * 2^AxSIZE\` bytes, and the start address must be aligned to the transfer size. WRAP lengths are restricted to 2, 4, 8 or 16 beats.

Worked WRAP example: an 8-beat WRAP burst with \`AxSIZE = 3\` (8 bytes per beat) and start address \`0x1018\`. The block size is 8 beats x 8 bytes = 64 bytes (\`0x40\`). The enclosing aligned block starts at \`0x1000\` and ends at \`0x103F\`. The beat addresses are:

| Beat | Address | Why |
|---|---|---|
| 0 | \`0x1018\` | start address |
| 1 | \`0x1020\` | +8 |
| 2 | \`0x1028\` | +8 |
| 3 | \`0x1030\` | +8 |
| 4 | \`0x1038\` | +8, last beat before the block boundary |
| 5 | \`0x1000\` | wrapped: \`0x1040\` modulo 64-byte block |
| 6 | \`0x1008\` | +8 |
| 7 | \`0x1010\` | +8, final beat (\`WLAST\`/\`RLAST\`) |

A common bug in BFMs and slave models is wrapping to the start address instead of to the block base, or computing the wrap point from the start address plus burst size rather than the aligned block boundary. For an aligned start address both give the same answer; for \`0x1018\` they differ, and the example above catches the bug.

### The 4KB boundary rule

No burst may cross a 4KB (\`0x1000\`) address boundary. The rule applies to all burst types in AXI4: a burst's start address and its end address must fall in the same 4KB page. A 256-beat INCR burst of 16-byte transfers covers exactly 4KB and is legal only if it starts at an address aligned to \`0x1000\`. If a master needs to move more data, it must split the request into multiple bursts, each staying inside one 4KB page.

Why the rule exists: interconnect slaves and memory controllers often decode only upper address bits and assume a burst never leaves the decoded page. Breaking the rule can cause an access to the wrong slave. Verification must therefore check **both** that generated stimulus never crosses 4KB and that a slave or interconnect correctly handles a legal burst that ends exactly at a page boundary (\`(start & 0xFFF) + length_in_bytes <= 0x1000\`).

### Attributes: \`AxPROT\`, \`AxCACHE\`, \`AxLOCK\`

- \`AxPROT[0]\` distinguishes privileged from unprivileged access, \`AxPROT[1]\` distinguishes secure from non-secure access, and \`AxPROT[2]\` marks instruction versus data access. A peripheral slave that only accepts privileged data accesses in a secure domain must check these bits and return \`SLVERR\` or ignore illegal accesses as its specification requires.
- \`AxCACHE\` gives memory-system hints: bufferable, modifiable, read-allocate and write-allocate. A slave model may ignore them, but a monitor should record them and a cache-aware interconnect must honour them.
- \`AxLOCK = 1\` marks an exclusive access. The master performs an exclusive read, then later tries an exclusive write to the same address. If no other master wrote the location in between, the slave (or interconnect) completes the exclusive write and returns \`EXOKAY\`; otherwise it must fail the exclusive write and return \`OKAY\`. For the exclusive read, \`EXOKAY\` means the slave supports exclusive access and has marked the location; \`OKAY\` means exclusive access is not supported or the read could not be marked. A monitor for exclusive accesses checks that the pair of addresses and sizes match and that \`EXOKAY\` is only returned on legitimate exclusive transactions.

## Responses and error handling

| \`BRESP\`/\`RRESP\` | Encoding | Meaning |
|---|---|---|
| \`OKAY\` | \`2'b00\` | Normal access success. For an exclusive write, OKAY means the exclusive access **failed** (the master must not assume the write succeeded atomically) |
| \`EXOKAY\` | \`2'b01\` | Exclusive access success: the exclusive read was marked, or the exclusive write succeeded |
| \`SLVERR\` | \`2'b10\` | Slave error: the slave detected an unexpected condition, for example an unmapped register, a protection violation or a write to a read-only location |
| \`DECERR\` | \`2'b11\` | Decode error: typically generated by an interconnect when no slave is mapped at the address |

Key facts to verify:

- A write burst returns **one** \`BRESP\` in the B channel, regardless of the burst length. A read burst returns \`RRESP\` **on every beat**, so a burst can partially fail: the first beat may be OKAY and the third SLVERR.
- A slave may signal an error on a write only in the B response; on a read the response travels with the data beat, so an erroring beat still consumes its \`RVALID\`/\`RREADY\` handshake and still counts toward \`RLAST\`.
- A slave must not assert \`BVALID\` early. It must wait until it has accepted both the AW beat and the last W beat (\`WLAST\`), and it must not wait for \`BREADY\`. A response that appears before \`WLAST\` is a protocol violation and a common RTL bug.
- An attempted exclusive access to a slave without exclusive support returns \`OKAY\`; returning \`EXOKAY\` for a normal (\`AxLOCK = 0\`) transaction is also wrong.

> **Quick check:** A master issues a 4-beat INCR read to an unmapped address that a decoder answers with \`DECERR\`. How many R beats are returned, and what are \`RLAST\` and \`RRESP\`? **Answer:** Four R beats, each with \`RRESP = DECERR\`; \`RLAST\` is high only on the fourth beat. The burst length is fixed by \`ARLEN\`, and error responses do not shorten a burst.

## AXI4-Lite

AXI4-Lite is designed for simple control and status registers. It keeps the five-channel structure and the handshake rules, but drops everything that complicates a small peripheral:

| Feature | AXI4 | AXI4-Lite |
|---|---|---|
| Burst support | Bursts of 1-256 beats (INCR) and 1-16 (FIXED/WRAP) | Single beat only: every transaction has one data beat |
| Data bus width | 8-1024 bits, power of two | Fixed at 32 bits or 64 bits |
| Address width | Implementation-defined | Implementation-defined |
| IDs | \`AWID\`, \`ARID\`, \`BID\`, \`RID\` | None: no ID signals |
| Burst fields | \`AxLEN\`, \`AxSIZE\`, \`AxBURST\` | None: these fields are not present |
| Lock / exclusive access | \`AxLOCK\` with \`EXOKAY\` | No exclusive access; \`EXOKAY\` is not used |
| Cache/QoS/region | \`AxCACHE\`, \`AxQOS\`, \`AxREGION\`, \`AxPROT\` | \`AWPROT\`/\`ARPROT\` retained; no cache, QoS or region fields |
| Write strobes | \`WSTRB\` | \`WSTRB\` retained (one bit per byte lane) |
| Response codes | OKAY, EXOKAY, SLVERR, DECERR | OKAY, SLVERR, DECERR |

The AXI4-Lite signal list is therefore: \`AWADDR\`, \`AWPROT\`, \`AWVALID\`, \`AWREADY\`; \`WDATA\`, \`WSTRB\`, \`WVALID\`, \`WREADY\`; \`BRESP\`, \`BVALID\`, \`BREADY\`; \`ARADDR\`, \`ARPROT\`, \`ARVALID\`, \`ARREADY\`; \`RDATA\`, \`RRESP\`, \`RVALID\`, \`RREADY\`. Note that \`WLAST\` is not part of AXI4-Lite because there is only one beat; a slave simply expects exactly one W handshake per AW handshake. AXI4-Lite slaves ignore \`AxADDR[1:0]\` for 32-bit words and \`AxADDR[2:0]\` for 64-bit words (or check alignment and return SLVERR), and use \`WSTRB\` to implement partial-word register writes.

AXI4-Lite is still allowed to have outstanding writes (the master can issue a second AW before the first B returns) and the slave must return responses in order because there are no IDs. Many simple peripherals nevertheless accept only one transaction at a time by holding \`AWREADY\` and \`ARREADY\` low until the previous response completes; that is legal as long as no dependency rule is broken.

### A synthesizable AXI4-Lite register slave

The following 32-bit AXI4-Lite slave has four word-addressed registers: \`CTRL\` at \`0x00\`, \`STATUS\` at \`0x04\`, \`DATA\` at \`0x08\` (read-only), and \`SCRATCH\` at \`0x0C\` (read/write). Writes to \`STATUS\` and \`DATA\` and reads from unmapped addresses return \`SLVERR\`. \`WSTRB\` selects bytes, and \`AWPROT\` does not block accesses in this simplified model.

~~~systemverilog
module axi_lite_regs (
  input  logic        aclk,
  input  logic        aresetn,
  // Write address
  input  logic [31:0] awaddr,
  input  logic [2:0]  awprot,
  input  logic        awvalid,
  output logic        awready,
  // Write data
  input  logic [31:0] wdata,
  input  logic [3:0]  wstrb,
  input  logic        wvalid,
  output logic        wready,
  // Write response
  output logic [1:0]  bresp,
  output logic        bvalid,
  input  logic        bready,
  // Read address
  input  logic [31:0] araddr,
  input  logic [2:0]  arprot,
  input  logic        arvalid,
  output logic        arready,
  // Read data
  output logic [31:0] rdata,
  output logic [1:0]  rresp,
  output logic        rvalid,
  input  logic        rready
);
  localparam logic [1:0] OKAY   = 2'b00;
  localparam logic [1:0] SLVERR = 2'b10;

  logic [31:0] ctrl, status, data_reg, scratch;

  assign status = {30'b0, ctrl[1:0]};

  // Accept one write address, one write data beat, then respond.
  typedef enum logic [1:0] {W_IDLE, W_WAIT_DATA, W_RESP} wstate_t;
  wstate_t wstate;
  logic [31:0] waddr_q;
  logic [31:0] wdata_q;
  logic [3:0]  wstrb_q;

  assign awready = (wstate == W_IDLE);
  assign wready  = (wstate == W_WAIT_DATA);
  assign bvalid  = (wstate == W_RESP);
  assign bresp   = (waddr_q[11:0] inside {12'h000, 12'h00C}) ? OKAY : SLVERR;

  always_ff @(posedge aclk or negedge aresetn) begin
    if (!aresetn) begin
      wstate  <= W_IDLE;
      waddr_q <= '0;
      wdata_q <= '0;
      wstrb_q <= '0;
      ctrl    <= '0;
      data_reg <= 32'hCAFE_0000;
      scratch <= '0;
    end else begin
      case (wstate)
        W_IDLE: begin
          if (awvalid) begin
            waddr_q <= awaddr;
            wstate  <= W_WAIT_DATA;
          end
        end
        W_WAIT_DATA: begin
          if (wvalid) begin
            wdata_q <= wdata;
            wstrb_q <= wstrb;
            wstate  <= W_RESP;
            case (awaddr_q[11:0])
              12'h000: ctrl    <= merge_bytes(ctrl,    wdata, wstrb);
              12'h00C: scratch <= merge_bytes(scratch, wdata, wstrb);
              default: ; // STATUS and DATA are read-only; BRESP reports SLVERR
            endcase
          end
        end
        W_RESP: begin
          if (bready) wstate <= W_IDLE;
        end
        default: wstate <= W_IDLE;
      endcase
    end
  end

  // Read channel: one-cycle latency, unmapped reads return SLVERR.
  logic        rvalid_q;
  logic [31:0] rdata_q;
  logic [1:0]  rresp_q;

  assign arready = !rvalid_q;
  assign rvalid  = rvalid_q;
  assign rdata   = rdata_q;
  assign rresp   = rresp_q;

  always_ff @(posedge aclk or negedge aresetn) begin
    if (!aresetn) begin
      rvalid_q <= 1'b0;
      rdata_q  <= '0;
      rresp_q  <= OKAY;
    end else begin
      if (arvalid && arready) begin
        rvalid_q <= 1'b1;
        case (araddr[11:0])
          12'h000: begin rdata_q <= ctrl;      rresp_q <= OKAY;   end
          12'h004: begin rdata_q <= status;    rresp_q <= OKAY;   end
          12'h008: begin rdata_q <= data_reg;  rresp_q <= OKAY;   end
          12'h00C: begin rdata_q <= scratch;   rresp_q <= OKAY;   end
          default: begin rdata_q <= 32'h0;     rresp_q <= SLVERR; end
        endcase
      end else if (rvalid_q && rready) begin
        rvalid_q <= 1'b0;
      end
    end
  end

  function automatic logic [31:0] merge_bytes(
    input logic [31:0] old_val,
    input logic [31:0] new_val,
    input logic [3:0]  strb
  );
    logic [31:0] result;
    result = old_val;
    for (int i = 0; i < 4; i++)
      if (strb[i]) result[8*i +: 8] = new_val[8*i +: 8];
    return result;
  endfunction
endmodule
~~~

This slave is deliberately conservative: it accepts AW, then W, then B, one transaction at a time. It obeys both dependency rules because \`awready\` and \`wready\` do not depend on any other channel's \`READY\`, and \`bvalid\` happens only after both handshakes have occurred. On the read side, \`rvalid\` is registered; \`arready = !rvalid_q\` is a combinational ready that depends only on internal state, which is legal.

> **Quick check:** In the slave above, the master drives \`WVALID\` and its single data beat before \`AWVALID\`. What happens? **Answer:** \`awready\` is high in \`W_IDLE\`, so the AW beat is accepted; the slave moves to \`W_WAIT_DATA\` and raises \`wready\` on the next cycle. The master is still holding \`WVALID\` and the data (stability rule), so the W beat transfers then, followed by the B response. AXI4-Lite and AXI4 masters are allowed to present W before AW, so the slave handles it as long as the master holds W stable.

## An AXI4-Lite interface and master BFM

For testbench stimulus, put the signals in an interface and give each side a clocking block. The clocking block's input skew samples the value from just before the clock edge (\`#1step\`), and the output skew drives after the edge (\`#0\`), so the BFM never has a race with the DUT's flip-flops and never samples a value that changed on the same edge.

~~~systemverilog
interface axi_lite_if (input logic aclk, input logic aresetn);
  logic [31:0] awaddr;  logic [2:0] awprot; logic awvalid; logic awready;
  logic [31:0] wdata;   logic [3:0] wstrb;  logic wvalid;  logic wready;
  logic [1:0]  bresp;   logic bvalid;        logic bready;
  logic [31:0] araddr;  logic [2:0] arprot; logic arvalid; logic arready;
  logic [31:0] rdata;   logic [1:0] rresp;  logic rvalid;  logic rready;

  clocking mcb @(posedge aclk);
    default input #1step output #0;
    output awaddr, awprot, awvalid, wdata, wstrb, wvalid, bready;
    input  awready, bresp, bvalid;
    output araddr, arprot, arvalid, rready;
    input  arready, rdata, rresp, rvalid;
  endclocking

  clocking scb @(posedge aclk);
    default input #1step output #0;
    input  awaddr, awprot, awvalid, wdata, wstrb, wvalid, bready;
    output awready, bresp, bvalid;
    input  araddr, arprot, arvalid, rready;
    output arready, rdata, rresp, rvalid;
  endclocking
endinterface
~~~

A master BFM task that performs one write uses the clocking block's cycle delay \`##1\` and waits for the handshake in each phase:

~~~systemverilog
class axi_lite_master_bfm;
  virtual axi_lite_if vif;

  function new(virtual axi_lite_if vif);
    this.vif = vif;
  endfunction

  task automatic write(input logic [31:0] addr, input logic [31:0] data,
                       input logic [3:0] strb, output logic [1:0] resp);
    // Present the write address and wait for its handshake
    vif.mcb.awaddr  <= addr;
    vif.mcb.awprot  <= 3'b000;
    vif.mcb.awvalid <= 1'b1;
    do @(vif.mcb); while (!vif.mcb.awready);
    vif.mcb.awvalid <= 1'b0;

    // Present write data and wait for its handshake
    vif.mcb.wdata  <= data;
    vif.mcb.wstrb  <= strb;
    vif.mcb.wvalid <= 1'b1;
    do @(vif.mcb); while (!vif.mcb.wready);
    vif.mcb.wvalid <= 1'b0;

    // Wait for the response
    vif.mcb.bready <= 1'b1;
    do @(vif.mcb); while (!vif.mcb.bvalid);
    resp = vif.mcb.bresp;
    vif.mcb.bready <= 1'b0;
  endtask

  task automatic read(input logic [31:0] addr, output logic [31:0] data,
                      output logic [1:0] resp);
    vif.mcb.araddr  <= addr;
    vif.mcb.arprot  <= 3'b000;
    vif.mcb.arvalid <= 1'b1;
    do @(vif.mcb); while (!vif.mcb.arready);
    vif.mcb.arvalid <= 1'b0;

    vif.mcb.rready <= 1'b1;
    do @(vif.mcb); while (!vif.mcb.rvalid);
    data = vif.mcb.rdata;
    resp = vif.mcb.rresp;
    vif.mcb.rready <= 1'b0;
  endtask
endclass
~~~

Three details matter in this BFM. First, \`awvalid\` is asserted before waiting for \`awready\`, which obeys the dependency rule. Second, the address is held until \`awready\` is observed high at a clocking event, which matches the DUT sampling at that same edge. Third, the data phase starts only after the address handshake in this simple BFM; a higher-throughput master would pipeline AW and W and overlapping transactions, and a constrained-random sequence should be used to exercise that.

## Protocol assertions for AXI4

The assertions below capture the core protocol rules. Bind them to the interface with \`bind\` or instantiate the checker module next to the interface signals.

~~~systemverilog
module axi4_protocol_checker #(
  parameter int ADDR_W = 32, ID_W = 4
)(
  input logic aclk, aresetn,
  input logic [ID_W-1:0]   awid,    input logic [ADDR_W-1:0] awaddr,
  input logic [7:0]        awlen,   input logic [2:0] awsize,
  input logic [1:0]        awburst, input logic awlock,
  input logic awvalid, awready,
  input logic [31:0] wdata, input logic [3:0] wstrb,
  input logic wlast, wvalid, wready,
  input logic [ID_W-1:0] bid, input logic [1:0] bresp,
  input logic bvalid, bready,
  input logic [ID_W-1:0] arid, input logic [ADDR_W-1:0] araddr,
  input logic [7:0] arlen, input logic [2:0] arsize,
  input logic [1:0] arburst, input logic arlock,
  input logic arvalid, arready,
  input logic [ID_W-1:0] rid, input logic [1:0] rresp,
  input logic rlast, rvalid, rready
);
  // 1. Payload stability while VALID is high and READY is low
  property p_aw_stable;
    @(posedge aclk) disable iff (!aresetn)
    awvalid && !awready |=> awvalid && $stable({awaddr, awlen, awsize, awburst, awid, awlock});
  endproperty
  property p_w_stable;
    @(posedge aclk) disable iff (!aresetn)
    wvalid && !wready |=> wvalid && $stable({wdata, wstrb, wlast});
  endproperty
  property p_ar_stable;
    @(posedge aclk) disable iff (!aresetn)
    arvalid && !arready |=> arvalid && $stable({araddr, arlen, arsize, arburst, arid, arlock});
  endproperty
  property p_b_stable;
    @(posedge aclk) disable iff (!aresetn)
    bvalid && !bready |=> bvalid && $stable({bid, bresp});
  endproperty
  property p_r_stable;
    @(posedge aclk) disable iff (!aresetn)
    rvalid && !rready |=> rvalid && $stable({rid, rdata, rresp, rlast});
  endproperty

  // 2. Burst encoding and limits
  function automatic logic burst_legal(input logic [7:0] len, input logic [2:0] size,
                                       input logic [1:0] burst);
    logic [8:0] beats;
    beats = {1'b0, len} + 9'd1;
    case (burst)
      2'b00:   return (beats <= 9'd16);                       // FIXED: 1..16
      2'b01:   return 1'b1;                                   // INCR: 1..256
      2'b10:   return (beats == 9'd2 || beats == 9'd4 ||
                       beats == 9'd8 || beats == 9'd16);      // WRAP: 2,4,8,16
      default: return 1'b0;                                   // Reserved
    endcase
  endfunction

  property p_aw_burst_legal;
    @(posedge aclk) disable iff (!aresetn)
    awvalid && awready |-> burst_legal(awlen, awsize, awburst);
  endproperty
  property p_ar_burst_legal;
    @(posedge aclk) disable iff (!aresetn)
    arvalid && arready |-> burst_legal(arlen, arsize, arburst);
  endproperty

  // 3. No burst crosses a 4KB boundary
  function automatic logic inside_4kb(input logic [ADDR_W-1:0] addr,
                                      input logic [7:0] len, input logic [2:0] size);
    logic [31:0] bytes;
    bytes = ({24'b0, len} + 32'd1) << size;
    return (({1'b0, addr[11:0]} + bytes) <= 33'h1000);
  endfunction

  property p_aw_4kb;
    @(posedge aclk) disable iff (!aresetn)
    awvalid && awready |-> inside_4kb(awaddr, awlen, awsize);
  endproperty
  property p_ar_4kb;
    @(posedge aclk) disable iff (!aresetn)
    arvalid && arready |-> inside_4kb(araddr, arlen, arsize);
  endproperty

  // 4. WLAST must fall exactly on the final beat of the burst.
  //    A counter tracks beats accepted for each outstanding AW; with
  //    outstanding writes, W beats follow AW order in AXI4.
  logic [7:0] aw_beats_q [$];
  logic [8:0] w_beat_cnt;
  always_ff @(posedge aclk or negedge aresetn) begin
    if (!aresetn) begin
      aw_beats_q.delete();
      w_beat_cnt <= '0;
    end else begin
      if (awvalid && awready) aw_beats_q.push_back(awlen);
      if (wvalid && wready) begin
        if (w_beat_cnt == {1'b0, aw_beats_q[0]}) begin
          w_beat_cnt <= '0;
          void'(aw_beats_q.pop_front());
        end else begin
          w_beat_cnt <= w_beat_cnt + 9'd1;
        end
      end
    end
  end

  property p_wlast_last;
    @(posedge aclk) disable iff (!aresetn)
    wvalid && wready && aw_beats_q.size() > 0 |->
      (wlast == (w_beat_cnt == {1'b0, aw_beats_q[0]}));
  endproperty
  property p_w_no_aw;
    @(posedge aclk) disable iff (!aresetn)
    wvalid && wready |-> aw_beats_q.size() > 0;
  endproperty

  // 5. B only after AW and the final W beat, never waiting for BREADY
  logic b_pending;
  always_ff @(posedge aclk or negedge aresetn) begin
    if (!aresetn) b_pending <= 1'b0;
    else if (awvalid && awready && wvalid && wready && wlast) b_pending <= 1'b1;
    else if (bvalid && bready) b_pending <= 1'b0;
  end
  property p_b_legal;
    @(posedge aclk) disable iff (!aresetn)
    bvalid |-> b_pending && (bid == awid);
  endproperty

  // 6. RLAST on the final read beat
  logic [8:0] r_beat_cnt;
  logic       r_active;
  logic [7:0] r_len_q;
  always_ff @(posedge aclk or negedge aresetn) begin
    if (!aresetn) begin
      r_beat_cnt <= '0; r_active <= 1'b0; r_len_q <= '0;
    end else begin
      if (arvalid && arready) begin
        r_len_q <= arlen; r_beat_cnt <= '0; r_active <= 1'b1;
      end
      if (rvalid && rready) begin
        if (rlast) begin r_beat_cnt <= '0; r_active <= 1'b0; end
        else r_beat_cnt <= r_beat_cnt + 9'd1;
      end
    end
  end
  property p_rlast_last;
    @(posedge aclk) disable iff (!aresetn)
    rvalid && rready |-> (rlast == (r_beat_cnt == {1'b0, r_len_q}));
  endproperty

  a_aw_stable:    assert property (p_aw_stable);
  a_w_stable:     assert property (p_w_stable);
  a_ar_stable:    assert property (p_ar_stable);
  a_b_stable:     assert property (p_b_stable);
  a_r_stable:     assert property (p_r_stable);
  a_aw_burst:     assert property (p_aw_burst_legal);
  a_ar_burst:     assert property (p_ar_burst_legal);
  a_aw_4kb:       assert property (p_aw_4kb);
  a_ar_4kb:       assert property (p_ar_4kb);
  a_wlast_last:   assert property (p_wlast_last);
  a_w_no_aw:      assert property (p_w_no_aw);
  a_b_legal:      assert property (p_b_legal);
  a_rlast_last:   assert property (p_rlast_last);
endmodule
~~~

These assertions are a starting point, not a complete protocol checker. The simplified \`p_b_legal\` tracks one pending B (it flags a response in the same cycle as AW/W if your slave responds combinationally, and it assumes one outstanding write at a time); a production checker keeps a FIFO of outstanding AW IDs and compares \`BID\` against the head. The \`p_rlast_last\` check also assumes one outstanding read. The \`p_w_no_aw\` property is deliberately strict: AXI4 allows W beats before the AW handshake, so for a master that can do that, relax the property to "W beats accepted while no AW is pending must not exceed what the next AW declares for \`AWLEN\`".

For an **AXI4-Lite** checker the burst properties and 4KB properties do not apply (there are no length/size/burst fields), and you add checks that \`WDATA\` is one beat per AW, that \`WSTRB\` has one bit per byte lane, and that no burst-like behaviour occurs. A useful AXI4-only property that catches a classic B-channel bug is:

~~~systemverilog
// A slave must not wait for BREADY before asserting BVALID:
// once the final W beat is accepted, BVALID must follow within a bounded
// number of cycles if the slave has completed the write.
property p_bvalid_independent_of_bready;
  @(posedge aclk) disable iff (!aresetn)
  (bvalid && !bready) |=> bvalid;
endproperty
a_bvalid_stays: assert property (p_bvalid_independent_of_bready);
~~~

The stability property \`p_b_stable\` already proves \`BVALID\` stays high while \`BREADY\` is low; the deadlock assertion you need is on the slave side's implementation: \`bvalid\` must not be combinationally gated by \`bready\`. Lint and structural checks can inspect the RTL expression, while simulation tests with a master that delays \`BREADY\` for several cycles after \`BVALID\` will expose a slave that waits for it.

## Monitors: reconstructing AXI transactions

A monitor observes pins only. For AXI it needs one process per channel (or one clocked process that watches all handshakes) and state to stitch the beats into transactions:

- **Write monitor.** On \`AWVALID && AWREADY\`, start a pending write record with the AW fields and push it into a queue (write addresses are accepted in order and W data follows AW order). On \`WVALID && WREADY\`, append the data beat to the head record; when \`WLAST\` is high, mark the data phase complete. On \`BVALID && BREADY\`, pop the head record (or match by BID against a queue per ID), attach \`BRESP\`, and publish a completed write transaction to the analysis port.
- **Read monitor.** On \`ARVALID && ARREADY\`, create a read record in a queue. On \`RVALID && RREADY\`, append \`RDATA\` and \`RRESP\` to the record matching \`RID\` (the head record for that ID). When \`RLAST\` is high, publish the completed read transaction.
- **Ordering check.** The monitor can assert that completed per-ID order matches issue order and that no response has an unknown ID.

~~~systemverilog
class axi_txn extends uvm_sequence_item;
  rand bit        is_write;
  rand bit [31:0] addr;
  rand bit [7:0]  len;
  rand bit [2:0]  size;
  rand bit [1:0]  burst;
  rand bit [3:0]  id;
  bit [31:0]      data[$];
  bit [3:0]       strb[$];
  bit [1:0]       resp[$];   // one BRESP for writes, one per beat for reads

  \`uvm_object_utils_begin(axi_txn)
    \`uvm_field_int(is_write, UVM_ALL_ON)
    \`uvm_field_int(addr, UVM_ALL_ON)
    \`uvm_field_int(len, UVM_ALL_ON)
    \`uvm_field_int(size, UVM_ALL_ON)
    \`uvm_field_int(burst, UVM_ALL_ON)
    \`uvm_field_int(id, UVM_ALL_ON)
  \`uvm_object_utils_end

  function new(string name = "axi_txn");
    super.new(name);
  endfunction
endclass

class axi_monitor extends uvm_monitor;
  \`uvm_component_utils(axi_monitor)
  virtual axi4_if vif;
  uvm_analysis_port #(axi_txn) ap;

  typedef struct {
    bit [31:0] addr; bit [7:0] len; bit [2:0] size; bit [1:0] burst; bit [3:0] id;
    bit        aw_done;
    bit [31:0] data[$]; bit [3:0] strb[$];
  } wr_rec_t;

  wr_rec_t wr_q[$];       // writes in AW order
  axi_txn  rd_q[bit [3:0]][$]; // reads per ID, in AR order

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    ap = new("ap", this);
    if (!uvm_config_db#(virtual axi4_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", "axi4_if not set for monitor")
  endfunction

  task run_phase(uvm_phase phase);
    fork
      monitor_aw();
      monitor_w();
      monitor_b();
      monitor_ar();
      monitor_r();
    join
  endtask

  task monitor_aw();
    forever begin
      @(posedge vif.aclk);
      if (vif.aresetn && vif.awvalid && vif.awready) begin
        wr_rec_t r;
        r.addr = vif.awaddr; r.len = vif.awlen; r.size = vif.awsize;
        r.burst = vif.awburst; r.id = vif.awid; r.aw_done = 1'b1;
        wr_q.push_back(r);
      end
    end
  endtask

  task monitor_w();
    forever begin
      @(posedge vif.aclk);
      if (vif.aresetn && vif.wvalid && vif.wready) begin
        if (wr_q.size() == 0)
          \`uvm_error("AXI_MON", "W beat with no outstanding write address")
        else begin
          wr_q[0].data.push_back(vif.wdata);
          wr_q[0].strb.push_back(vif.wstrb);
        end
      end
    end
  endtask

  task monitor_b();
    forever begin
      @(posedge vif.aclk);
      if (vif.aresetn && vif.bvalid && vif.bready) begin
        if (wr_q.size() == 0)
          \`uvm_error("AXI_MON", "B response with no outstanding write")
        else begin
          // With multiple outstanding writes, match BID to the oldest record
          // carrying that ID rather than blindly popping the head.
          int idx = -1;
          foreach (wr_q[i]) if (wr_q[i].id == vif.bid) begin idx = i; break; end
          if (idx < 0)
            \`uvm_error("AXI_MON", $sformatf("BID %0d has no outstanding write", vif.bid))
          else begin
            axi_txn t = axi_txn::type_id::create("wr_txn");
            wr_rec_t r = wr_q[idx];
            wr_q.delete(idx);
            t.is_write = 1; t.addr = r.addr; t.len = r.len;
            t.size = r.size; t.burst = r.burst; t.id = r.id;
            t.data = r.data; t.strb = r.strb; t.resp.push_back(vif.bresp);
            ap.write(t);
          end
        end
      end
    end
  endtask

  task monitor_ar();
    forever begin
      @(posedge vif.aclk);
      if (vif.aresetn && vif.arvalid && vif.arready) begin
        axi_txn t = axi_txn::type_id::create("rd_txn");
        t.is_write = 0; t.addr = vif.araddr; t.len = vif.arlen;
        t.size = vif.arsize; t.burst = vif.arburst; t.id = vif.arid;
        rd_q[t.id].push_back(t);
      end
    end
  endtask

  task monitor_r();
    forever begin
      @(posedge vif.aclk);
      if (vif.aresetn && vif.rvalid && vif.rready) begin
        if (!rd_q.exists(vif.rid) || rd_q[vif.rid].size() == 0)
          \`uvm_error("AXI_MON", $sformatf("R beat with no outstanding read for ID %0d", vif.rid))
        else begin
          axi_txn t = rd_q[vif.rid][0];
          if (t.id != vif.rid)
            \`uvm_error("AXI_MON", "RID mismatch on read data")
          t.data.push_back(vif.rdata);
          t.resp.push_back(vif.rresp);
          if (vif.rlast) begin
            void'(rd_q[vif.rid].pop_front());
            ap.write(t);
          end
        end
      end
    end
  endtask
endclass
~~~

Several points in this monitor are worth highlighting. It mirrors AXI4's rule that W beats belong to write addresses in AW order (no interleaving), while B responses are matched by \`BID\` to the oldest write with that ID, because a slave may return responses for different IDs out of order. For reads, per-ID queues preserve same-ID ordering and allow different-ID interleaving of R beats. The monitor publishes a transaction only after the last piece arrives (\`WLAST\` plus B, or \`RLAST\`), so downstream components never see partial transactions. It uses \`@(posedge vif.aclk)\` with the raw signals; in a real testbench you would sample through a clocking block (\`@(vif.mcb)\`) or add a \`#1step\` input skew so that assertion and monitor sampling see pre-edge values consistently.

## Scoreboard with a reference model

A protocol monitor proves that the bus obeyed the rules. It does not prove that the DUT computed the right answer. That is the scoreboard's job: compare every completed transaction against a reference model of what the DUT is supposed to do.

For an AXI memory or AXI4-Lite register block, the reference model is a sparse byte-addressed memory:

~~~systemverilog
class axi_mem_model;
  byte unsigned mem[bit [31:0]];

  function byte unsigned read_byte(bit [31:0] addr);
    if (mem.exists(addr)) return mem[addr];
    return 8'h00; // reset value for uninitialised storage
  endfunction

  function void write_byte(bit [31:0] addr, byte unsigned data);
    mem[addr] = data;
  endfunction

  function bit [31:0] read_word(bit [31:0] addr);
    return {read_byte(addr+3), read_byte(addr+2), read_byte(addr+1), read_byte(addr)};
  endfunction
endclass
~~~

The scoreboard subscribes to the monitor's analysis port. On a completed write it predicts the result, applies the byte strobes to the reference model, and compares the expected response with \`BRESP\`. On a completed read it predicts each beat's data and response from the model and compares against \`RDATA\` and \`RRESP\` per beat. Byte strobes are applied per byte lane exactly as a real memory would:

~~~systemverilog
class axi_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(axi_scoreboard)
  uvm_analysis_imp #(axi_txn, axi_scoreboard) analysis_export;
  axi_mem_model model = new();
  int unsigned  n_checks, n_errors;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    analysis_export = new("analysis_export", this);
  endfunction

  function void write(axi_txn t);
    if (t.is_write) check_write(t);
    else            check_read(t);
  endfunction

  function void check_write(axi_txn t);
    int unsigned beats = t.len + 1;
    int unsigned bytes = 1 << t.size;
    bit [31:0]   beat_addr = t.addr;
    if (t.data.size() != beats)
      \`uvm_error("AXI_SB", $sformatf("Write at %0h: expected %0d beats, got %0d",
                                      t.addr, beats, t.data.size()))
    for (int b = 0; b < t.data.size(); b++) begin
      for (int lane = 0; lane < bytes; lane++) begin
        bit [31:0] a = aligned_addr(beat_addr, t.size) + lane;
        if (t.strb[b][lane]) model.write_byte(a, t.data[b][8*lane +: 8]);
      end
      beat_addr = next_beat_addr(beat_addr, t.size, t.burst, t.len + 1);
      n_checks++;
    end
    // For a normal write the expected response is OKAY unless the model
    // was configured with error regions (unmapped, read-only).
    if (t.resp[0] !== expected_write_resp(t))
      \`uvm_error("AXI_SB", $sformatf("BRESP mismatch at %0h: exp %0b got %0b",
                                      t.addr, expected_write_resp(t), t.resp[0]))
  endfunction

  function void check_read(axi_txn t);
    int unsigned beats = t.len + 1;
    int unsigned bytes = 1 << t.size;
    bit [31:0]   beat_addr = t.addr;
    if (t.data.size() != beats)
      \`uvm_error("AXI_SB", $sformatf("Read at %0h: expected %0d beats, got %0d",
                                      t.addr, beats, t.data.size()))
    for (int b = 0; b < t.data.size(); b++) begin
      bit [31:0] base = aligned_addr(beat_addr, t.size);
      bit [31:0] exp_data;
      bit [1:0]  exp_resp = expected_read_resp(t, base);
      for (int lane = 0; lane < bytes; lane++)
        exp_data[8*lane +: 8] = model.read_byte(base + lane);
      // Only the active byte lanes are compared for sub-word accesses
      bit [31:0] mask = (bytes == 4) ? 32'hFFFF_FFFF : ((32'h1 << (8*bytes)) - 1);
      if (((t.data[b] ^ exp_data) & mask) !== 32'h0 || t.resp[b] !== exp_resp)
        \`uvm_error("AXI_SB", $sformatf("READ mismatch at %0h: exp %0h/%0b got %0h/%0b",
                                        beat_addr, exp_data, exp_resp, t.data[b], t.resp[b]))
      beat_addr = next_beat_addr(beat_addr, t.size, t.burst, t.len + 1);
      n_checks++;
    end
  endfunction

  function bit [31:0] aligned_addr(bit [31:0] addr, bit [2:0] size);
    bit [31:0] mask = (32'h1 << size) - 1;
    return addr & ~mask;
  endfunction

  // Address progression for INCR and WRAP; FIXED keeps the same address.
  function bit [31:0] next_beat_addr(bit [31:0] addr, bit [2:0] size,
                                     bit [1:0] burst, int unsigned beats);
    int unsigned bytes = 1 << size;
    bit [31:0] nxt = (addr & ~(bytes - 1)) + bytes;
    if (burst == 2'b00) return addr; // FIXED
    if (burst == 2'b10) begin        // WRAP
      int unsigned block = bytes * beats;
      bit [31:0] base = (addr / block) * block;
      if (nxt >= base + block) nxt = base + ((nxt - base) % block);
    end
    return nxt;
  endfunction

  // Override these in a derived class to model unmapped/read-only regions.
  virtual function bit [1:0] expected_write_resp(axi_txn t); return 2'b00; endfunction
  virtual function bit [1:0] expected_read_resp(axi_txn t, bit [31:0] base); return 2'b00; endfunction

  function void check_phase(uvm_phase phase);
    super.check_phase(phase);
    \`uvm_info("AXI_SB", $sformatf("Scoreboard completed %0d beat checks", n_checks), UVM_LOW)
  endfunction
endclass
~~~

The details to get right in a scoreboard like this are the byte-lane rules and address progression. For a read of a 4-byte word on a 32-bit bus, the beat data is the aligned 32-bit word at \`addr & ~3\`; the scoreboard rebuilds the expected word from the byte-addressed model. For a sub-word read the valid data sits on the byte lanes selected by the address and size, so compare only those lanes (either mask like the example, or shift the expected data to the correct lane position). For a write, apply \`WSTRB\` to individual model bytes so that partial writes and byte-granular transfers update only the intended bytes. For a WRAP burst, the first beat may start in the middle of the wrap block, so the expected read data for each beat comes from the wrapped beat address, not from a linear increment.

The response model should also be overridable. A realistic AXI matrix has address regions with different behaviour: mapped RAM returns OKAY; an unmapped region returns DECERR from the interconnect or SLVERR from a peripheral; read-only registers return SLVERR on writes; exclusive writes can return OKAY or EXOKAY depending on whether another master touched the location. Deriving the scoreboard's expected-response functions per DUT keeps the comparison logic in one place.

Do not forget **end-of-test checks** in \`check_phase\`: all outstanding transactions must have completed (queues empty), the expected number of transactions must equal the observed count, and no unexpected errors should have been logged. A test that ends with an outstanding read or write has either a DUT hang or a testbench hang, and both must fail the run.

> **Quick check:** Why does the scoreboard align the address before reading the reference model, but use the original beat address for progression? **Answer:** The data for a beat occupies the byte lanes of the aligned transfer-size window that contains the address: a halfword read at \`0x1002\` returns the 16 bits at \`0x1002\` and \`0x1003\`, which for checking is the aligned halfword at \`0x1002\` (aligned to 2 bytes). Progression to the next beat still follows the burst rules from the current beat address (INCR advances by the transfer size, WRAP wraps at the block boundary).

## Functional coverage for AXI

Coverage should measure the *stimulus* your tests actually produced, sampled on completed transactions. Good AXI coverage crosses the dimensions that interact in real bugs:

- Direction (read/write), burst type (FIXED, INCR, WRAP), burst length buckets (1, 2-4, 5-8, 9-16, 17-256), transfer size (1, 2, 4, 8, ... bytes).
- Response per transaction (for writes, the single BRESP; for reads, an aggregated worst-case response across beats: any error, and which kind).
- Wait states on each channel: cycles with \`VALID\` high and \`READY\` low before a handshake, for AW, W, B, AR and R.
- Address alignment and 4KB page position: aligned/unaligned, near a 4KB boundary, exactly ending on a boundary.
- Byte strobes for partial writes: none, all, individual byte lanes, sparse combinations.
- IDs: same-ID back-to-back, different-ID interleaving, maximum outstanding depth.
- Burst boundary values: 1-beat, 16-beat, 256-beat INCR; every legal WRAP length; FIXED multi-beat.

~~~systemverilog
covergroup axi_cg with function sample(axi_txn t, int unsigned aw_wait,
                                       int unsigned w_wait, int unsigned resp_wait,
                                       int unsigned ar_wait, int unsigned r_wait);
  option.per_instance = 1;

  cp_dir: coverpoint t.is_write { bins rd = {0}; bins wr = {1}; }

  cp_burst: coverpoint t.burst {
    bins fixed = {2'b00};
    bins incr  = {2'b01};
    bins wrap  = {2'b10};
  }

  cp_len: coverpoint t.len {
    bins one     = {0};
    bins short   = {[1:3]};
    bins medium  = {[4:15]};
    bins long    = {[16:63]};
    bins max     = {255};
  }

  cp_size: coverpoint t.size {
    bins b1 = {0}; bins b2 = {1}; bins b4 = {2};
    bins b8 = {3}; bins b16 = {4};
  }

  cp_write_resp: coverpoint t.resp[0] iff (t.is_write) {
    bins okay = {2'b00};
    bins exokay = {2'b01};
    bins slverr = {2'b10};
    bins decerr = {2'b11};
  }

  cp_w_wait: coverpoint w_wait {
    bins none = {0}; bins one = {1}; bins some = {[2:7]}; bins many = {[8:$]};
  }
  cp_b_wait: coverpoint resp_wait {
    bins none = {0}; bins one = {1}; bins some = {[2:7]}; bins many = {[8:$]};
  }

  // Legal combinations of burst type and length
  x_burst_len: cross cp_burst, cp_len {
    ignore_bins fixed_long = binsof(cp_burst.fixed) && (binsof(cp_len.long) || binsof(cp_len.max));
    ignore_bins wrap_odd   = binsof(cp_burst.wrap) &&
                             (binsof(cp_len.short) || binsof(cp_len.medium));
  }

  // Direction crossed with transfer size
  x_dir_size: cross cp_dir, cp_size;

  // Writes crossed with response
  x_wr_resp: cross cp_dir, cp_write_resp {
    ignore_bins rd_resp = binsof(cp_dir.rd);
  }
endgroup
~~~

A few notes on this covergroup:

- **Legal cross bins only.** FIXED and WRAP bursts cannot be longer than 16 beats, and WRAP lengths can only be 2, 4, 8 or 16. In the \`x_burst_len\` cross, explicit ignore bins remove those impossible combinations so that coverage can actually reach 100%. Auto-generated cross bins for illegal combinations are the single most common reason an AXI covergroup never closes. If you need exact WRAP length coverage (2, 4, 8, 16), add a separate coverpoint on \`t.len\` with \`iff (t.burst == 2'b10) \` bins \`{1, 3, 7, 15}\` (length minus one).
- **Wait states are sampled per channel.** The monitor counts cycles where \`VALID\` was high and \`READY\` low for each handshake and passes those counts to \`sample\`. A full checker also samples maximum outstanding depth and the ID relationships.
- **Responses for reads.** A read burst can have different \`RRESP\` per beat, so before sampling, compute the worst response across the read's beats (or add separate coverpoints for "any beat had an error", "all beats OKAY"). Keep the written-response bins in their own coverpoint so EXOKAY is only expected on exclusive writes.

## Common beginner mistakes

1. **Listing a "C channel" or "write data completion channel" in AXI4.** AXI4 has exactly five channels: AW, W, B, AR and R. Write bursts are acknowledged on the B channel; there is no separate C channel.
2. **Confusing \`AxLEN\` with the number of beats.** \`AxLEN\` is the number of beats minus one. A 256-beat INCR burst uses \`AxLEN = 255\`; treating \`AxLEN\` as a count produces off-by-one bursts and \`WLAST\`/\`RLAST\` on the wrong beat.
3. **Decoding \`AxSIZE\` as bytes.** \`AxSIZE\` is a log2 encoding: bytes per beat = 2^AxSIZE. \`AxSIZE = 2\` is 4 bytes, not 2 bytes.
4. **Forgetting the WRAP length restriction and 4KB rule.** WRAP bursts only have 2, 4, 8 or 16 beats, and no burst may cross a 4KB address boundary. A checker that accepts 3-beat WRAP bursts or 256-beat bursts crossing \`0x1000\` misses legal-limit bugs.
5. **Wrapping to the start address instead of the block base.** For a WRAP burst starting at \`0x1018\` with an 8-beat 8-byte block, the address wraps to \`0x1000\`, not back to \`0x1018\`. Compute the boundary from the aligned block size (\`beats * bytes\`).
6. **Retiring an address before the data phase completes.** A monitor that pops the AW record at the W handshake without \`WLAST\`, or a scoreboard that updates the model at AW acceptance, breaks when data arrives late or before the address. Sync on the final beat and the response.
7. **Asserting \`BVALID\` too early or waiting for \`BREADY\`.** The slave must wait for the AW handshake and the final W beat (\`WLAST\`), must not wait for \`BREADY\`, and must not return a write response in the same cycle as \`WLAST\` unless the channel timing allows it (the response must be in a later cycle after both handshakes have occurred). Assertions catch both directions.
8. **Assuming all AXI transactions complete in order.** Same-ID transactions are ordered; different-ID transactions can complete out of order. Checkers and monitors must match BID/RID to outstanding IDs and compare read data per ID, not globally. At the same time, write data on W has no ID in AXI4 and must follow the AW order.
9. **Treating a failed exclusive write as \`SLVERR\`.** A failed exclusive access returns \`OKAY\` on the write response; \`EXOKAY\` signals success. Conversely, returning \`EXOKAY\` for an \`AxLOCK = 0\` transfer is illegal.
10. **Describing AXI4-Lite incorrectly.** AXI4-Lite has no IDs, no bursts, no exclusive access, a fixed 32-bit or 64-bit data bus, and it keeps \`WSTRB\`. Its address width is implementation-defined, not "fixed 32-bit". It also still allows outstanding transactions (returned in order because there are no IDs).
11. **Sampling \`RRESP\` once per read burst.** \`RRESP\` is per beat; a read burst can fail partway through. Store one response per beat and compute coverage and scoreboard expectations per beat.
12. **Generating cross bins for illegal combinations.** A cross of burst type and burst length auto-generates bins for FIXED 256-beat and 3-beat WRAP bursts that can never legally occur. Add \`ignore_bins\` for impossible combinations before chasing coverage closure.

## Practice exercises

### Exercise 1: AXI-Lite register slave testbench

Using the \`axi_lite_regs\` slave from the lesson and the clocking-block BFM, write a test that does the following and checks each result automatically:

1. Read \`STATUS\` and \`DATA\` after reset and verify their reset values.
2. Write \`0xDEAD_BEEF\` to \`CTRL\` with \`WSTRB = 4'b1111\` and read it back.
3. Write \`0x1234_5678\` to \`CTRL\` with \`WSTRB = 4'b0101\` and read it back; only bytes 0 and 2 should change.
4. Write to \`STATUS\` and \`DATA\` and verify \`BRESP = SLVERR\` and that the registers are unchanged.
5. Read an unmapped address and verify \`RRESP = SLVERR\`.
6. Issue a write where \`WVALID\` is asserted before \`AWVALID\` and verify the slave still completes with the correct response and data.

Hint: keep a local expected copy of the register file in the test and compute the \`merge_bytes\` result in the scoreboard. For step 6, write the address and data phases with two separate clocking-block tasks so you can control their order.

**Worked solution outline:** Instantiate \`axi_lite_if\` and \`axi_lite_regs\` in a \`tb_top\`; connect the \`mcb\` clocking block to the slave through the interface's signals (declare the interface signals driven by the DUT with \`wire\` or drive them from the BFM clocking block). Create the BFM, run the six operations, and compare each read with the expected register model. For step 6, drive \`wvalid = 1\` and the data first, wait one clock, then assert \`awvalid\`; the slave asserts \`awready\`, moves to \`W_WAIT_DATA\`, and asserts \`wready\` (because the master's \`wvalid\` is still high, the next edge transfers the data). Check that \`BRESP\` is OKAY and the register holds the written data. Run with assertions enabled and confirm none fire.

### Exercise 2: Protocol checker bug injection

Take the \`axi4_protocol_checker\` and write four directed tests against a simple AXI4 memory slave, each injecting one bug through a buggy master mode: (a) dropping \`AWVALID\` or changing \`AWADDR\` while \`AWREADY\` is low; (b) asserting \`WLAST\` one beat early on a 4-beat INCR burst; (c) issuing a 256-beat 16-byte INCR burst that starts at \`0x1F80\` so it crosses a 4KB boundary; (d) asserting \`RLAST\` one beat late on a read burst. The clean run must report zero assertion failures; each bug must trigger the specific assertion.

Hint: the checker's \`p_wlast_last\` property compares \`wlast\` with the tracked beat count against the \`AWLEN\` captured on the AW handshake. For (c) compute the end address: \`0x1F80 + 256*16 = 0x1F80 + 0x1000 = 0x2F80\`, which is outside the page that begins at \`0x1000\`, so \`inside_4kb\` returns false.

**Worked solution outline:** Build an AXI4 slave model that always accepts AW after one cycle, accepts W beats with no wait states, and returns B after the last W beat. Add a \`master_bug\` enum to the BFM driver. For (a) hold \`awvalid\` for one cycle, then deassert it while \`awready\` is low (the slave can be configured with two wait states). For (b) set \`wlast\` when the beat counter equals \`len - 1\`. For (c) drive \`awaddr = 32'h0000_1F80\`, \`awlen = 8'd255\`, \`awsize = 4\`, \`awburst = INCR\`. For (d) adjust the slave's read FSM to mark \`rlast\` after \`len + 1\` beats. Check the simulator assertion report for the exact property name and that no other assertion fires unexpectedly.

### Exercise 3: Scoreboard, virtual inline sequence and coverage closure

Extend the AXI4 memory environment to a constrained-random test. Write a \`uvm_sequence_item\` for AXI4 transactions, a sequence that randomises direction, address (within a 64KB memory region), burst type, length, size and ID with constraints enforcing the protocol rules (aligned transfers, WRAP lengths 2/4/8/16, bursts not crossing 4KB, transfer size not exceeding 4 bytes), and a virtual sequence that runs 500 writes followed by 500 reads, including reads of addresses just written and exclusive pairs. Connect the monitor to the reference-model scoreboard and the covergroup, and run until functional coverage reaches 100% or every hole is explained.

Hint: write the constraints as \`constraint c_align { addr % (1 << size) == 0; }\`, \`constraint c_burst_len { burst == WRAP -> len inside {1, 3, 7, 15}; burst inside {FIXED, WRAP} -> len <= 15; }\`, and \`constraint c_4kb { (addr[11:0] + ((len + 1) << size)) <= 12'h1000; }\`. Watch out: the expression \`(len + 1) << size\` must be evaluated in wide enough arithmetic; in SystemVerilog, cast to \`int\` or use \`int'(len) + 1\` to avoid 8-bit truncation.

**Worked solution outline:** Create the sequence item with \`rand\` fields and the constraints above plus a \`dist\` for burst type that weights INCR highest and WRAP moderately. The driver sends AW and W (honouring the 4KB-split rule and computing WSTRB for partial transfers), then waits for B. The sequence's \`body\` creates items, randomises them, and uses \`start_item\`/\`finish_item\` on the sequencer. The scoreboard's model is preloaded with known data; for reads, the expected data comes from the model after all earlier writes have been applied in order. Close coverage holes by adding directed tests for rare bins (FIXED bursts, 16-beat WRAP, 256-beat INCR at a page-aligned address, SLVERR/DECERR regions, long wait states) and by adjusting weights in the \`dist\`. Log the random seed for every regression run.

## Summary

- AXI4 has five independent channels: AW, W, B, AR and R. A write is AW plus W beats ending in \`WLAST\` plus one B response; a read is AR plus R beats ending in \`RLAST\`.
- A beat transfers on a rising edge where \`VALID\` and \`READY\` are both high; the source must assert \`VALID\` without waiting for \`READY\` and hold the payload stable until the handshake.
- Dependency rules prevent deadlock: the slave cannot assert \`BVALID\` before the AW handshake and the final W beat, must not wait for \`BREADY\` to assert \`BVALID\`, and the master must not wait for \`ARREADY\` to assert \`ARVALID\`.
- \`AxLEN\` is beats minus one: INCR supports 1-256 beats, FIXED and WRAP support 1-16 beats, and WRAP lengths are only 2, 4, 8 or 16. \`AxSIZE\` gives 2^AxSIZE bytes per beat. \`AxBURST\` is FIXED (00), INCR (01), WRAP (10), with 11 reserved.
- No burst may cross a 4KB boundary. WRAP bursts wrap at the boundary of the aligned \`beats x bytes\` block, not necessarily to the start address.
- Same-ID transactions complete in order; different-ID transactions may complete out of order. AXI4 write data is never interleaved and has no \`WID\`; W beats follow AW order.
- Responses are OKAY, EXOKAY (exclusive success), SLVERR and DECERR. Writes return one \`BRESP\` per burst; reads return one \`RRESP\` per beat. A failed exclusive write returns OKAY.
- AXI4-Lite keeps the five channel structure and handshake rules but is single-beat only, has no IDs, bursts or exclusive access, uses a fixed 32-bit or 64-bit data bus, and keeps \`WSTRB\` and \`AxPROT\`.
- Protocol assertions catch handshake, burst, 4KB, \`WLAST\`/\`RLAST\` and response-timing bugs; a monitor reconstructs completed transactions, a byte-addressed reference model checks data and strobes, and a covergroup with legal cross bins drives closure.

## Interview questions & answers

**Q1. How many channels does AXI4 have, and what does each carry?**

**A:** Five. AW carries write address and control, W carries write data beats with strobes and \`WLAST\`, B carries the single write response, AR carries read address and control, and R carries read data beats with per-beat \`RRESP\` and \`RLAST\`. There is no C channel; older AXI3 had a \`WID\` signal for write data interleaving that AXI4 removed.

**Q2. What is the VALID/READY handshake rule, and what may the source and destination each wait for?**

**A:** A transfer occurs when \`VALID\` and \`READY\` are both high at a rising edge. The source must not wait for \`READY\` before asserting \`VALID\`, and once \`VALID\` is high it must hold it and the payload stable until the handshake. The destination may wait for \`VALID\` before asserting \`READY\`, or assert \`READY\` first. There must be no combinational path between \`VALID\` and \`READY\` across the interface.

**Q3. What does \`AWLEN = 8'd3\` mean, and what address does the fourth beat of an INCR burst use?**

**A:** It is a 4-beat burst (\`AWLEN\` is beats minus one). For an INCR burst with aligned start address \`A\` and size \`S\` (bytes = 2^S), the fourth beat (index 3) is at \`A + 3 * 2^S\`.

**Q4. What burst lengths are legal for each burst type, and what is the 4KB boundary rule?**

**A:** INCR supports 1 to 256 beats; FIXED and WRAP support 1 to 16 beats; WRAP bursts must have 2, 4, 8 or 16 beats; \`AxBURST = 2'b11\` is reserved. No burst may cross a 4KB boundary: the start address and every beat, including the last, must stay within the same 4KB page.

**Q5. Explain a WRAP burst with an example.**

**A:** A WRAP burst increments like INCR but wraps at the end of the aligned block whose size is \`beats x bytes_per_beat\`. Example: 8 beats, \`AxSIZE = 3\` (8 bytes), start \`0x1018\`. The block is 64 bytes starting at \`0x1000\`; addresses are \`0x1018, 0x1020, 0x1028, 0x1030, 0x1038, 0x1000, 0x1008, 0x1010\`.

**Q6. When may a slave assert \`BVALID\`, and which handshake events must it wait for?**

**A:** After both the AW handshake and the final W beat handshake (the beat with \`WLAST\` high) have occurred. It must not wait for \`BREADY\` before asserting \`BVALID\`. The response \`BID\` matches \`AWID\`, and the single \`BRESP\` acknowledges the whole burst.

**Q7. How many responses does a write burst and a read burst return, and what do EXOKAY and OKAY mean on an exclusive write?**

**A:** A write burst returns one \`BRESP\`; a read burst returns one \`RRESP\` per beat. \`EXOKAY\` means exclusive access success (the write completed atomically with no other access in between); \`OKAY\` on an exclusive write means the exclusive access failed, and the master must treat the write as not performed. Normal accesses should never receive \`EXOKAY\`.

**Q8. Can AXI4 transactions complete out of order? What about write data?**

**A:** Yes for transactions with different IDs: the slave may return read data and write responses in a different order than issued, as long as same-ID transactions complete in order. Write data beats on the W channel carry no ID in AXI4 and must not be interleaved; they arrive in the same order as the AW addresses.

**Q9. What are the main differences between AXI4 and AXI4-Lite?**

**A:** AXI4-Lite is single-beat with no bursts, has no ID signals, no exclusive access, and a fixed 32-bit or 64-bit data bus; it has no \`AxLEN\`, \`AxSIZE\`, \`AxBURST\`, \`AxCACHE\`, \`AxQOS\` or \`AxREGION\` signals. It keeps the five-channel structure with \`WSTRB\` and \`AxPROT\`, returns OKAY, SLVERR or DECERR (no EXOKAY), and can still have outstanding transactions that complete in order.

**Q10. How would you verify the 4KB crossing rule and burst limits with assertions?**

**A:** On every AW and AR handshake, assert that the burst is legal for its type (INCR any \`len\`, FIXED/WRAP \`len <= 15\`, WRAP \`len\` in \`{1,3,7,15}\`, burst not 11), that \`2^size\` does not exceed the bus width, and that \`addr[11:0] + ((len + 1) << size) <= 4096\` using wide enough arithmetic to avoid overflow. Also assert that the number of W beats between an AW and \`WLAST\` equals \`len + 1\` and that \`RLAST\` appears on beat \`len + 1\`.

**Q11. What checks belong in an AXI monitor and scoreboard beyond protocol assertions?**

**A:** The monitor must pair AW with its W beats and B response (matching \`BID\` to the oldest outstanding write with that ID), pair AR with R beats per ID until \`RLAST\`, and publish only complete transactions. The scoreboard applies byte strobes to a byte-addressed reference model for writes, predicts read data per beat and response code, checks each beat's active byte lanes, and in \`check_phase\` confirms no transactions are still outstanding. Exclusive access pairing, error regions and reset behaviour should also be checked.

**Q12. Why does an AXI covergroup often fail to close, and how do you fix it?**

**A:** Crosses between burst type and burst length auto-generate bins for illegal combinations (for example 256-beat FIXED or 16-beat WRAP with a length not in 2/4/8/16, or 3-beat WRAP). Those bins can never be hit by legal stimulus. Fix by adding \`ignore_bins\` for impossible combinations, splitting WRAP length into its own coverpoint, weighting random constraints towards rare legal cases (FIXED bursts, max-length INCR aligned at a 4KB page, long wait states, each response type), and adding directed tests for any remaining holes.

## References

- Arm, *AMBA AXI and ACE Protocol Specification* (ARM IHI 0022) - AXI4 channels, handshake and dependency rules, burst encoding, 4KB boundary, ordering, responses and exclusive access; Part B defines AXI4-Lite.
- Arm, *AMBA AXI4-Lite Interface Specification* (part of ARM IHI 0022) - single-beat AXI4-Lite signal list, 32-bit/64-bit data bus and response rules.
- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM - Clause 16 (assertions) and Clause 19 (covergroups) for the SVA and coverage examples.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - clocking blocks, monitors, scoreboards and coverage methodology.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Class Reference* - \`uvm_sequence_item\`, \`uvm_monitor\`, \`uvm_scoreboard\`, analysis ports and factory macros used in the testbench examples.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['interfaces-clocking-blocks', 'assertions-sva', 'coverage', 'amba-apb-ahb-verification'],
      outcomes: [
        'List the five AXI4 channels, their signals and driver directions, and explain why there is no C channel',
        'Apply the VALID/READY handshake and dependency rules to identify deadlock and stability violations on each channel',
        'Decode AxLEN, AxSIZE and AxBURST and compute burst lengths, WRAP addresses and 4KB boundary legality',
        'Trace complete write and read bursts including wait states, WLAST/RLAST qualification and write response timing',
        'Explain ID-based ordering, outstanding transactions, exclusive access semantics and the four response codes',
        'Contrast AXI4-Lite restrictions with AXI4 and build a synthesizable AXI4-Lite register slave with strobes and errors',
        'Write SVA properties, a transaction-reconstructing monitor, a reference-model scoreboard and a covergroup for AXI4',
        'Close functional coverage using legal cross bins and directed or constrained-random stimulus'
      ],
      glossary: [
        { term: 'AXI4 channel', definition: 'One of the five independent VALID/READY interfaces: AW, W, B, AR and R. There is no C channel in AXI4.' },
        { term: 'AxLEN', definition: 'Burst length field encoded as the number of beats minus one; 8 bits in AXI4, allowing 1 to 256 beats for INCR and 1 to 16 for FIXED and WRAP.' },
        { term: 'AxSIZE', definition: 'Transfer size field: bytes per beat equal 2^AxSIZE, and the size must not exceed the data bus width of either agent.' },
        { term: 'AxBURST', definition: 'Burst type field: 00 FIXED, 01 INCR, 10 WRAP, 11 reserved.' },
        { term: 'WLAST', definition: 'Write data signal asserted on the final beat of a write burst; the beat count must equal AWLEN plus one.' },
        { term: 'RLAST', definition: 'Read data signal asserted by the slave on the final beat of a read burst.' },
        { term: '4KB boundary', definition: 'Rule that no AXI burst may cross a 4096-byte address boundary, so all beats fall in the same 4KB page.' },
        { term: 'WRAP burst', definition: 'Burst whose address increments by the transfer size and wraps at the boundary of the aligned block of burst_length x transfer_size bytes; lengths are only 2, 4, 8 or 16.' },
        { term: 'EXOKAY', definition: 'Response code 2b01 indicating exclusive access success; a failed exclusive write returns OKAY, not an error response.' },
        { term: 'Outstanding transaction', definition: 'An issued address whose data phase or response has not yet completed; multiple may be active and different IDs may complete out of order.' },
        { term: 'BRESP', definition: 'Single write response for a write burst, driven with BVALID; BVALID must wait for AW and WLAST handshakes and must not wait for BREADY.' },
        { term: 'AXI4-Lite', definition: 'Single-beat subset of AXI4 with no IDs, bursts or exclusive access, a fixed 32-bit or 64-bit data bus, and retained WSTRB and AxPROT.' }
      ],
      quiz: [
        {
          id: 'amba-axi-verification-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'A master issues an INCR write with AWLEN = 8\'d7 and AWSIZE = 3\'b010. How many beats and how many bytes per beat does the burst carry?',
          options: [
            '7 beats of 2 bytes each',
            '8 beats of 4 bytes each',
            '7 beats of 4 bytes each',
            '8 beats of 8 bytes each'
          ],
          answer: 1,
          explanation: 'AXI4 encodes burst length as beats minus one, so AWLEN = 7 means 8 beats. AWSIZE is a log2 encoding: AWSIZE = 2 means 2^2 = 4 bytes per beat.'
        },
        {
          id: 'amba-axi-verification-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'An 8-beat WRAP burst has ARSIZE = 3\'b011 (8 bytes per beat) and start address 0x1018. Which is the beat address sequence?',
          options: [
            '0x1018, 0x1020, 0x1028, 0x1030, 0x1038, 0x1040, 0x1048, 0x1050',
            '0x1018, 0x1020, 0x1028, 0x1030, 0x1038, 0x1000, 0x1008, 0x1010',
            '0x1018, 0x1020, 0x1028, 0x1030, 0x1038, 0x1018, 0x1020, 0x1028',
            '0x1018, 0x1019, 0x101A, 0x101B, 0x101C, 0x101D, 0x101E, 0x101F'
          ],
          answer: 1,
          explanation: 'The wrap block is 8 beats x 8 bytes = 64 bytes, covering 0x1000-0x103F. After 0x1038 the next address would be 0x1040, which wraps to the block base 0x1000, then 0x1008 and 0x1010. Option A ignores wrapping, C wraps to the start address rather than the block base, and D uses 1-byte increments.'
        },
        {
          id: 'amba-axi-verification-q3',
          type: 'mcq',
          difficulty: 'advanced',
          question: 'A slave completes the AW handshake and the W handshake with WLAST high in cycle N. It has not yet seen BREADY high. What must it do?',
          options: [
            'Keep BVALID low until BREADY is asserted high',
            'Assert BVALID in a later cycle regardless of BREADY, with the matching BID and BRESP',
            'Assert BVALID in the same cycle as WLAST and wait for BREADY before deasserting it only if the master requests',
            'Return one B response for every W beat'
          ],
          answer: 1,
          explanation: 'BVALID must wait for both the AW handshake and the final W beat handshake (WLAST), and it must not wait for BREADY; BVALID must remain high with stable BID and BRESP until the B handshake occurs. A write burst returns exactly one BRESP.'
        },
        {
          id: 'amba-axi-verification-q4',
          type: 'true-false',
          difficulty: 'intermediate',
          question: 'An AXI4 burst with AWLEN = 8\'d255, AWSIZE = 3\'b100 (16 bytes) and start address 0x1000 is legal because its 4096 bytes fit exactly inside the 4KB page 0x1000-0x1FFF.',
          answer: 'True',
          explanation: 'INCR supports up to 256 beats (AWLEN = 255), the transfer size does not exceed the bus width assumed here, and 256 x 16 = 4096 bytes starting at 0x1000 ends exactly at the 0x1FFF page boundary, so it does not cross the 4KB boundary. Starting at 0x1001 it would be illegal.'
        },
        {
          id: 'amba-axi-verification-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain the differences between AXI4 and AXI4-Lite and list the rules a slave must follow before asserting BVALID on either interface.',
          answer: 'AXI4 supports multi-beat bursts (INCR 1-256 beats, FIXED/WRAP 1-16, WRAP lengths 2/4/8/16), IDs for out-of-order completion, exclusive access with AxLOCK/EXOKAY, 8-1024-bit data buses, and cache/QoS/region attributes. AXI4-Lite is single-beat only, has no IDs, bursts or exclusive access, a fixed 32-bit or 64-bit data bus, and keeps WSTRB and AxPROT; it returns OKAY, SLVERR or DECERR. On both, the slave waits for the AW handshake and the W beat handshake (the single W beat on AXI4-Lite, the WLAST beat on AXI4), then asserts BVALID with matching BID (AXI4) and BRESP in a later cycle, and must not wait for BREADY to assert BVALID; BVALID and BRESP stay stable until BREADY is high.',
          explanation: 'The AXI4-Lite comparison follows the AXI4-Lite specification: no AxLEN/AxSIZE/AxBURST, no ID signals, no exclusive access, fixed 32- or 64-bit data bus, retained WSTRB. The BVALID dependency rule is identical in the shared handshake rules: wait for AW and WLAST/data handshake, never for BREADY.'
        }
      ],
      labs: [
        {
          id: 'amba-axi-verification-lab1',
          title: 'AXI4-Lite register slave and master BFM tests',
          prompt: 'Implement the axi_lite_regs slave and the axi_lite_if interface with master clocking block. Write a self-checking testbench covering: reset reads of STATUS and DATA, full-word write/read of CTRL, partial-strobe writes to CTRL, writes to read-only registers returning SLVERR with no register change, reads of unmapped addresses returning SLVERR, back-to-back writes, and a write whose W beat is presented before its AW beat. Run with the AXI4-Lite checks enabled and report zero assertion failures.',
          expectedOutcome: 'All reads match a byte-accurate register model, partial strobes update only enabled bytes, read-only and unmapped accesses return SLVERR with the correct response placement, and the W-before-AW write completes with OKAY and correct stored data.',
          solutionOutline: 'Create tb_top with aclk/aresetn generation, interface instance connected to the DUT, and a test program or class that calls the BFM write/read tasks. Keep a local model of the four registers and merge bytes with the same strobe logic. For the W-before-AW test, drive WVALID/WDATA first, wait one clock, then drive AWVALID and complete both handshakes. For unmapped writes drive an address outside 0x000-0x00C and check BRESP = SLVERR while the register model stays unchanged.',
          rubric: [
            { criterion: 'Slave compiles, implements AXI-Lite handshakes correctly and respects WSTRB byte lanes', weight: 25 },
            { criterion: 'BFM obeys VALID/READY dependency and stability rules', weight: 20 },
            { criterion: 'SLVERR placement and non-modification of read-only/unmapped registers are verified', weight: 20 },
            { criterion: 'W-before-AW and back-to-back transactions work with zero assertion failures', weight: 20 },
            { criterion: 'Testbench performs automatic self-checking and reports pass/fail', weight: 15 }
          ],
          tool: 'Any SV simulator with SVA support'
        },
        {
          id: 'amba-axi-verification-lab2',
          title: 'AXI4 protocol assertions and bug injection',
          prompt: 'Attach the axi4_protocol_checker to a simple AXI4 slave model and master BFM. Run legal traffic (INCR, FIXED and WRAP bursts of all legal sizes) with zero assertion failures, then inject one bug at a time through a master/slave bug-mode switch: (a) changing AWADDR or dropping AWVALID while AWREADY is low; (b) early WLAST; (c) a 256-beat 16-byte INCR burst starting at 0x1F80; (d) a WRAP burst with a 3-beat length; (e) a slave returning BVALID in the same cycle as WLAST before the AW handshake has completed. Show each bug triggers the intended assertion and write down which property caught it.',
          expectedOutcome: 'Clean traffic produces zero assertion failures; each injected bug produces a failure of the specific property intended (p_aw_stable, p_wlast_last, p_aw_4kb, p_aw_burst_legal, p_b_legal) within the expected cycle.',
          solutionOutline: 'Implement a memory slave with configurable AW/W wait states and B delay. Build the BFM with explicit beat counters: address = start + beat*2^size for INCR, block wrap for WRAP, constant for FIXED. For each bug toggle a bit that alters one drive path or slave FSM branch. Check the simulator assertion log for the property name; ensure assertions are not disabled by reset ordering and that disable iff only suppresses during reset.',
          rubric: [
            { criterion: 'Clean legal traffic passes with zero assertion failures', weight: 20 },
            { criterion: 'Stability and WLAST/RLAST bug injections are detected by the right properties', weight: 25 },
            { criterion: '4KB crossing and illegal WRAP length are detected at the address handshake', weight: 25 },
            { criterion: 'BVALID dependency/timing bug is detected and the checker limitation for multiple outstanding writes is documented', weight: 20 },
            { criterion: 'Test harness reports pass/fail automatically per injected bug', weight: 10 }
          ],
          tool: 'Any SV simulator with SVA support'
        },
        {
          id: 'amba-axi-verification-lab3',
          title: 'AXI4 monitor, scoreboard and coverage closure',
          prompt: 'Build a UVM environment for the AXI4 memory slave containing: the axi_monitor from the lesson (transaction reconstruction, WLAST/RLAST handling, BID/RID matching), a reference-model scoreboard with byte strobes and WRAP/INCR/FIXED address progression, and the axi_cg covergroup with illegal cross bins ignored. Write a constrained-random sequence of at least 2000 transactions over a 64KB memory (including partial writes, unaligned start addresses for INCR bursts, all burst types, 4KB page boundary cases, and long wait states), run regression with logged seeds, and reach 100% functional coverage or justify every remaining hole.',
          expectedOutcome: 'All transactions pass the scoreboard, per-ID ordering checks hold, no outstanding transactions remain at end of test, assertion failures are zero, functional coverage closes with no illegal auto bins in the report, and coverage holes (if any) are explained with evidence they are unreachable under the DUT specification.',
          solutionOutline: 'Reuse the interface/clocking block, create the slave as a module controlled by the test, and connect the monitor analysis port to the scoreboard and a coverage subscriber. Constrain random items so WRAP lengths are 2/4/8/16, transfers do not exceed the bus width, and the 4KB constraint uses wide arithmetic. Split long requests at 4KB boundaries in the driver. To close holes, add directed tests for FIXED bursts, 16-beat WRAP, 256-beat INCR starting at a page-aligned address, error responses and maximum wait states. Use the simulator coverage report to list uncovered bins and iterate.',
          rubric: [
            { criterion: 'Monitor reconstructs complete write and read transactions with correct BID/RID matching and ordering checks', weight: 25 },
            { criterion: 'Scoreboard reference model checks data per byte lane, strobes, responses and end-of-test outstanding state', weight: 25 },
            { criterion: 'Covergroup has legal cross bins, samples on completed transactions and reports meaningful wait-state coverage', weight: 20 },
            { criterion: 'Constrained-random sequence respects all burst/size/alignment/4KB rules', weight: 15 },
            { criterion: 'Regression log includes seeds, scoreboard counts and coverage report; holes closed or justified', weight: 15 }
          ],
          tool: 'Any SV/UVM simulator with SVA and coverage support'
        }
      ],
      examples: [
        {
          id: 'amba-axi-verification-ex1',
          title: 'AXI4-Lite register slave, clocking-block BFM, AXI4 protocol checker, UVM monitor and reference-model scoreboard',
          language: 'systemverilog',
          notes: 'The Verilog modules are written against IEEE 1800-2017; the UVM classes assume a UVM 1.2-compatible library and a virtual interface named axi4_if exposing the AXI4 signals. The monitor samples raw signals on posedge aclk; replace with a clocking block in your environment for race-free sampling.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'AXI4-Lite reads and writes pass self-checking tests with correct SLVERR and strobe behaviour; protocol checker reports zero failures on legal traffic and flags each injected bug; monitor publishes complete write and read transactions; scoreboard reports zero mismatches and no outstanding transactions.'
        }
      ],
      references: [
        { title: 'AMBA AXI and ACE Protocol Specification (AXI4 and AXI4-Lite)', authors: ['Arm'], publisher: 'Arm', edition: 'ARM IHI 0022', kind: 'standard', url: 'https://developer.arm.com/architectures/system-architectures/amba' },
        { title: 'AMBA AXI4-Lite Interface Specification', authors: ['Arm'], publisher: 'Arm', kind: 'standard', url: 'https://developer.arm.com/architectures/system-architectures/amba' },
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017 / 1800-2023)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 16 Assertions; Clause 19 Functional coverage', kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Class Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' }
      ],
      sources: [
        { url: 'https://developer.arm.com/architectures/system-architectures/amba', licence: 'Arm AMBA specification overview page (cited only)', accessed: '2026-12-28', usage: 'link' },
        { url: 'https://standards.ieee.org/ieee/1800/7103/', licence: 'IEEE 1800 standard (purchase; cited only)', accessed: '2026-12-28', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['amba', 'axi', 'axi4', 'axi4-lite', 'protocol-verification', 'sva', 'coverage', 'monitor', 'scoreboard', 'bursts', 'handshake']
    }
  },
];

