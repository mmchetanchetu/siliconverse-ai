import type { LearningTopic } from '../types';

export const dvRiscvCoreVerificationTopics: LearningTopic[] = [
  {
    slug: 'riscv-core-verification',
    name: 'RISC-V Core Verification',
    difficulty: 'advanced',
    estimatedMinutes: 75,
    summary: 'Verify a RISC-V core from the ISA up: RV32I/RV64I instruction semantics, M/S/U privilege levels and traps, CSR behaviour, standard extensions, constrained-random instruction streams checked against a reference model, functional coverage and UVM/formal integration.',
    keyConcepts: [
      'RV32I/RV64I programmers model: registers, x0, instruction formats and base instruction groups',
      'Loads, stores, branches, jumps, atomics, compressed instructions and misaligned accesses',
      'Privilege levels M/S/U and the CSRs that control and record traps',
      'Trap entry/return: mepc, mcause, mtval, mtvec, mstatus, mret/sret and delegation',
      'Lockstep verification against a reference ISS and retire-trace scoreboarding',
      'Constrained-random instruction generation and functional coverage of the ISA',
      'Directed corner cases, illegal instructions, interrupts and custom extensions',
      'Formal verification with RVFI-style core interfaces'
    ],
    body: `## Overview

RISC-V is an open, modular instruction set architecture. That openness is a gift to verification: you can read the specification, build your own reference model, and generate instruction streams freely. It is also a trap for the unprepared: "RISC-V" is not one fixed core. A design implements a base ISA (RV32I or RV64I), some subset of standard extensions (M, A, F, D, C, Zicsr, Zifencei and others) and a set of privilege modes (M-only, M+S+U, and optional features), plus implementation-defined choices such as reset vector, memory map, CSR reset values and supported misaligned accesses.

Verifying a core therefore means answering two separate questions. First, **compliance**: does the core execute the instructions it claims to implement exactly as the specification defines? Second, **implementation correctness**: does this particular pipeline, cache and interconnect deliver architecturally correct results under every hazard, stall, flush and interrupt? This lesson builds the architectural knowledge you need to answer both, then shows how to organise instruction-stream stimulus, a reference model, scoreboarding and coverage in a UVM environment.

## What you'll learn

- Describe the RV32I/RV64I programmers model: x0 to x31, PC, instruction formats and the base instruction groups.
- Predict the architectural effect of loads, stores, branches, jumps, \`ecall\`, \`ebreak\` and \`fence\` instructions.
- Explain privilege levels M, S and U and which CSRs are involved in trap entry, handling and return.
- Trace a trap from cause to handler and back: \`mepc\`, \`mcause\`, \`mtval\`, \`mtvec\`, \`mstatus\`, delegation and \`mret\`/\`sret\`.
- Build a self-checking environment that compares the RTL retire trace against a golden instruction-set simulator (ISS).
- Write constrained-random instruction generators and functional coverage that exercise opcodes, operands, hazards, privilege transitions and traps.
- Recognise common RISC-V verification bugs: x0 writes, WARL CSRs, misaligned accesses, mret privilege restoration and extension gaps.
- Use formal verification with a RISC-V formal interface (RVFI) to prove core properties.

## Getting the most out of this lesson

Study a RISC-V core as three layers: the **ISA contract** (what each instruction must do to registers, memory and CSRs), the **privilege machine** (who is allowed to execute what, and what happens when someone is not), and the **microarchitecture** (how the core implements the contract through pipelines, caches and speculation). Verification only needs the first two as a golden model; the third is where bugs hide. For every instruction you read about, write down the exact register, memory and CSR writes it makes. That habit is exactly what your reference model will automate.

## The RISC-V base ISA: RV32I and RV64I

A RISC-V hart (hardware thread) has 32 integer registers \`x0\`–\`x31\`, each XLEN bits wide (32 for RV32I, 64 for RV64I), and a program counter (\`pc\`). \`x0\` is hard-wired to zero: reads always return 0 and writes are discarded. That single rule simplifies both hardware and verification — instructions with \`rd = x0\` become no-operations on the destination, a common idiom for compares and stores of immediates.

The ABI assigns names to registers for software convenience: \`ra\` (x1), \`sp\` (x2), \`gp\` (x3), \`tp\` (x4), \`t0\`–\`t2\` (x5–x7), \`s0\`/\`fp\` (x8), \`s1\` (x9), \`a0\`–\`a7\` (x10–x17), \`s2\`–\`s11\` (x18–x27), \`t3\`–\`t6\` (x28–x31). These names are software convention, not verification requirements — a core does not know \`sp\` from \`x2\`, so a test must not assume a stack protocol the software did not set up.

### Instruction formats

Every 32-bit instruction is built from the same field positions, which makes decoding and random generation regular:

| Format | Fields (MSB to LSB) | Typical instructions |
|---|---|---|
| R | funct7, rs2, rs1, funct3, rd, opcode | \`add\`, \`sub\`, \`sll\`, \`slt\`, \`xor\`, \`srl\`, \`or\`, \`and\` |
| I | imm[11:0], rs1, funct3, rd, opcode | \`addi\`, \`lw\`, \`jalr\`, \`csrrw\` |
| S | imm[11:5], rs2, rs1, funct3, imm[4:0], opcode | \`sb\`, \`sh\`, \`sw\`, \`sd\` |
| B | imm[12|10:5], rs2, rs1, funct3, imm[4:1|11], opcode | \`beq\`, \`bne\`, \`blt\`, \`bge\`, \`bltu\`, \`bgeu\` |
| U | imm[31:12], rd, opcode | \`lui\`, \`auipc\` |
| J | imm[20|10:1|11|19:12], rd, opcode | \`jal\` |

The scrambled immediate fields of the B and J formats exist so that immediates can be assembled with less multiplexing in hardware. In software tools they are simply sign-extended constants. Verification consequence: random instruction generation must produce **legal encodings**, not merely random 32-bit words — or illegal words must be generated deliberately and checked for the illegal-instruction exception.

### Base instruction groups

| Group | Instructions | Architectural effect |
|---|---|---|
| Integer register-immediate | \`addi\`, \`slti\`, \`sltiu\`, \`xori\`, \`ori\`, \`andi\`, \`slli\`, \`srli\`, \`srai\` | \`rd = rs1 op sext(imm)\` (shift amount uses the low 5 bits for RV32I; \`srai\` is arithmetic) |
| Integer register-register | \`add\`, \`sub\`, \`sll\`, \`slt\`, \`sltu\`, \`xor\`, \`srl\`, \`sra\`, \`or\`, \`and\` | \`rd = rs1 op rs2\`; \`sub\` and \`sra\` are distinguished by \`funct7\` |
| Loads | \`lb\`, \`lh\`, \`lw\`, \`lbu\`, \`lhu\` (\`lwu\`, \`ld\` on RV64I) | Sign- or zero-extend the fetched value from \`rs1 + sext(imm)\` into \`rd\` |
| Stores | \`sb\`, \`sh\`, \`sw\` (\`sd\` on RV64I) | Write the low 8/16/32/64 bits of \`rs2\` to \`rs1 + sext(imm)\` |
| Branches | \`beq\`, \`bne\`, \`blt\`, \`bge\`, \`bltu\`, \`bgeu\` | If the comparison holds, \`pc += sext(imm)\`; \`blt\`/\`bge\` are signed, \`bltu\`/\`bgeu\` unsigned |
| Jumps | \`jal\`, \`jalr\` | \`jal\` writes \`pc + 4\` to \`rd\` and jumps; \`jalr\` uses \`(rs1 + sext(imm)) & ~1\` as target |
| Upper immediates | \`lui\`, \`auipc\` | Load or add a 20-bit immediate placed in bits 31:12 |
| System | \`ecall\`, \`ebreak\`, \`mret\`, \`sret\`, \`wfi\`, \`fence\`, \`fence.i\`, CSR instructions | Request environment services, return from traps, order memory accesses, access CSRs |

Two rules are verified constantly because they are easy to implement wrongly. First, **\`jalr\` clears the least-significant bit of the target address** before setting the PC. Second, **shift amounts use only the low bits of the register operand** (5 bits on RV32I, 6 bits on RV64I) — a register shift by 32 is not a shift by 32; on RV32I it is a shift by 0.

### Alignment and endianness

The base ISA is little-endian. Naturally aligned loads and stores within a cache line are required to work, and misaligned loads, stores, instruction fetches and target addresses raise **address-misaligned exceptions** on implementations that do not support misaligned accesses. The specification permits a core to handle misaligned data accesses in hardware, but it is an implementation choice. A verification plan therefore tests three things: aligned accesses work, misaligned accesses either complete correctly or raise the specified exception, and the exception is raised for the right instruction with the right \`mtval\`.

> **Quick check:** What does \`addi x0, x5, 1\` do to \`x0\` and to the PC? **Answer:** \`x0\` remains 0 because writes to \`x0\` are discarded; the PC advances by 4. The instruction reads \`x5\`, computes a value, and discards it.

## Privilege architecture and traps

### Levels and modes

RISC-V defines three privilege levels: **Machine (M)** is mandatory and runs firmware with full platform access; **Supervisor (S)** runs an operating system kernel; **User (U)** runs applications. A hart is in one level at a time, recorded in the \`mstatus\` (or \`sstatus\`) register. M-only cores are common in tiny microcontrollers; application-class cores implement M, S and U.

The privilege level governs which instructions and CSRs are accessible. Executing \`mret\`, \`sret\`, \`wfi\` or an M-mode \`csrrw\`/CSR read while below M raises an **illegal-instruction exception**. Every trap either stays in the current privilege level (if it is already M and not delegated) or is taken in a higher level as described below.

### The CSRs you must model

| CSR | Role |
|---|---|
| \`mstatus\` / \`sstatus\` | Global interrupt enable (\`MIE\`/\`SIE\`), previous privilege (\`MPP\`/\`SPP\`), previous interrupt enable (\`MPIE\`/\`SPIE\`), and the \`SUM\`/\`MXR\` memory-protection bits |
| \`misia\` / \`misa\` | \`misa\` advertises the ISA extensions and widths the hart supports |
| \`mtvec\` / \`stvec\` | Trap vector base address and mode (direct or vectored for interrupts) |
| \`mepc\` / \`sepc\` | PC of the instruction that was interrupted or trapped (the handler must add 4 before returning for synchronous exceptions that should resume after the instruction) |
| \`mcause\` / \`scause\` | Interrupt bit and exception code |
| \`mtval\` / \`stval\` | Additional trap value: faulting address for access faults/alignment, instruction word for illegal instruction |
| \`mie\`, \`mip\` / \`sie\`, \`sip\` | Interrupt enables and pending bits for software/timer/external interrupts |
| \`medeleg\`, \`mideleg\` | Delegation masks: exceptions and interrupts that M-mode hands to S-mode |
| \`mscratch\` / \`sscratch\` | Scratch registers for trap handlers |
| \`satp\` / \`menvcfg\` / \`pmpcfg\`, \`pmpaddr\` | Virtual memory, envcfg and physical memory protection |

A surprising number of verification failures come from CSRs rather than datapath logic. Many fields are **WARL** (write any values, read legal values): software may write any value, but the hart must only retain legal ones. For example, writing an unsupported privilege mode to \`mstatus.MPP\` must read back a supported encoding. CSR access checks (read-only, privilege level, invalid CSR address) must raise illegal-instruction exceptions.

### Trap entry and return

When a synchronous exception or enabled interrupt is taken, the hart performs a defined sequence:

1. **Record the PC** of the trapping instruction (or the next instruction for interrupts) in \`mepc\`/\`sepc\`.
2. **Record the cause** in \`mcause\`/\`scause\`: bit 31 (XLEN-1) is 1 for interrupts and 0 for exceptions, and the low bits hold the cause code (for example 11 is environment call from M-mode, 8 is environment call from U-mode, 2 is illegal instruction, 4 is load address misaligned).
3. **Record the trap value** in \`mtval\`/\`stval\` where the cause defines one.
4. **Update \`mstatus\`**: copy the current interrupt-enable bit into the previous-enable field, save the current privilege level into \`MPP\`/\`SPP\`, disable interrupts, and switch the privilege level to M.
5. **Set the PC** to the trap vector base in \`mtvec\` (direct mode: base; vectored mode: base + 4 × cause code for interrupts; synchronous exceptions always go to base).

Trap delegation via \`medeleg\`/[\`mideleg\`] decides whether a trap raised in S or U mode is handled by M or S. By default all exceptions are handled in M; an OS typically sets \`medeleg\` bits so that page faults and \`ecall\` from U mode go straight to S-mode.

\`mret\` reverses trap entry for M-mode: it restores \`MIE\` from \`MPIE\`, sets \`MPIE\` to 1, restores the privilege level from \`MPP\` (which is lowered to the least-privileged supported mode if it held an unsupported value), and sets the PC to \`mepc\`. \`sret\` does the same using \`sstatus\`, \`SPP\` and \`sepc\`. \`ecall\` is not a "privilege switch instruction" in the sense that it enters a handler; it raises an environment-call exception, and depending on privilege and delegation the handler runs in the appropriate mode. The handler returns by advancing \`mepc\` past the \`ecall\` and executing \`mret\` or \`sret\`.

> **Quick check:** A U-mode program executes \`ecall\` on a core that has M and U modes but no S mode. Which level handles the trap? **Answer:** M-mode, because the trap is not delegated (no S mode exists to delegate to). \`mcause\` records "environment call from U-mode" (cause 8) and \`mepc\` points at the \`ecall\` instruction.

## Extensions and implementation choices

| Extension | Adds | Verification focus |
|---|---|---|
| M | \`mul\`, \`mulh\`, \`mulhsu\`, \`mulhu\`, \`div\`, \`divu\`, \`rem\`, \`remu\` | Division by zero returns all ones for \`div\`/\`divu\` and the dividend for \`rem\`; signed overflow (\`INT_MIN / -1\`) must not trap and has defined results |
| A | Load-reserved/store-conditional pairs and atomic memory operations | Reservation ordering, \`lr\`/\`sc\` success/failure, forward progress |
| F, D | 32 floating-point registers, rounding modes, \`NaN\`/exception flags | IEEE 754 corner cases, \`fcsr\`, rounding mode control, canonical NaN |
| C | 16-bit compressed instructions expanding to their 32-bit equivalents | Every compressed instruction must be **architecturally identical** to its expansion; illegal encodings must trap |
| Zicsr, Zifencei | CSR access instructions and instruction-fetch fence | Privilege checks on CSR access, ordering after \`fence.i\` |
| Custom | Implementation-defined opcodes (custom-0/1/2 spaces) | Must not collide with standard encodings; documented instruction-fetch and trap behaviour |

RISC-V also includes **Z\-style** modular extension names (for example \`Zba\`, \`Zbb\`, \`Zbc\` for bit manipulation) and profiles that package extensions for a target class. When you verify a core, the first document you need is the exact list of extensions it claims and the values its \`misa\` advertises. A compliance test suite that assumes C or F will immediately produce spurious results on a core that implements neither.

## How to verify a RISC-V core

### Split the problem into compliance, implementation and integration

| Verification layer | Question answered | Typical technique |
|---|---|---|
| ISA compliance | Does each instruction match the spec for every legal operand? | Directed tests, architecture compliance test suites, reference ISS comparison |
| Core implementation | Does this pipeline/cache deliver the architectural state under hazard, flush, interrupts and speculation? | Constrained-random instruction streams checked against an ISS, formal properties, lockstep co-simulation |
| Integration | Does the core work with this memory system, peripheral set, interrupt controller and debug block? | Firmware-driven tests in the SoC UVM/emulation environment, software bring-up tests |

### The retire-trace + ISS scoreboard

The dominant pattern for core verification is **retire-trace checking**. A monitor inside the core interface (or the core's own architectural retire port) publishes one record per retired instruction:

~~~verilog
class riscv_retire_item extends uvm_sequence_item;
  \`uvm_object_utils(riscv_retire_item)

  logic [63:0] pc;
  logic [31:0] instr;
  logic [4:0]  rd;
  logic [63:0] rd_value;
  logic [4:0]  rs1, rs2;
  logic [63:0] rs1_value, rs2_value;
  logic        mem_read, mem_write;
  logic [63:0] mem_addr, mem_wdata, mem_rdata;
  logic [1:0]  priv;
  logic        trap;
  logic [63:0] trap_value;   // mcause etc. at trap

  function new(string name = "riscv_retire_item");
    super.new(name);
  endfunction
endclass
~~~

A **reference model** (a golden ISS wrapped as a UVM component) receives each retired instruction, executes it on an architectural model initialised to the same reset state, and returns the expected architectural effects. The scoreboard then compares actual versus expected \`rd\`, \`rd_value\`, \`pc\`, \`trap\`, cause and memory writes. The comparison must include the case where the core writes to \`x0\`: the retire trace may show \`rd = x0\` but the architectural value of \`x0\` stays 0.

~~~verilog
class riscv_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(riscv_scoreboard)

  uvm_analysis_imp #(riscv_retire_item, riscv_scoreboard) retire_imp;
  iss_model iss;
  longint unsigned checked;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    retire_imp = new("retire_imp", this);
  endfunction

  function void write(riscv_retire_item actual);
    iss_step expected;
    iss.set_state(iss_snapshot_at(actual.pc)) ; // or configure the ISS in lockstep
    expected = iss.execute(actual.instr);
    checked++;

    if (expected.trap !== actual.trap) begin
      \`uvm_error("TRAP", $sformatf("pc=%0h instr=%0h expected trap=%0b got %0b",
                                   actual.pc, actual.instr, expected.trap, actual.trap))
      return;
    end
    if (!expected.trap && expected.rd != 0 &&
        (expected.rd !== actual.rd || expected.rd_value !== actual.rd_value)) begin
      \`uvm_error("RD", $sformatf("pc=%0h instr=%0h rd=x%0d exp=%0h act=%0h",
                                 actual.pc, actual.instr, expected.rd,
                                 expected.rd_value, actual.rd_value))
    end
  endfunction

  function void report_phase(uvm_phase phase);
    \`uvm_info("SCOREBOARD", $sformatf("Checked %0d retired instructions", checked), UVM_LOW)
  endfunction
endclass
~~~

The ISS API above is illustrative: production environments either run the ISS as a DPI-C model (for example Spike or Sail) or implement a small behavioural RV32I/RV64I model in SystemVerilog. What matters is the discipline: **compare the architectural state at the instruction boundary**, and include reset values, CSR state, memory writes and traps. Bugs in forwarding, bypassing, scoreboards and branch prediction are then caught automatically because their first observable symptom is a wrong retired result.

> **Quick check:** A random stream retires \`addi x0, x1, 5\` and the RTL trace reports \`rd = x0, rd_value = 0x0\` while the ISS says "no write to x0". Is this a mismatch? **Answer:** No — writes to \`x0\` are discarded, so the architectural state agrees. A good scoreboard compares architectural state (not raw internal pipeline signals) and treats \`x0\` as permanently zero.

### Constrained-random instruction generation

Random instruction streams are the strongest practical tool for pipelined cores because they combine instructions in accidental ways that humans miss, while constraints keep them legal and interesting. A useful instruction item has fields for the instruction word (or decoded fields), operands and memory accesses, and constraints that bias toward corner cases:

~~~verilog
class riscv_instr_item extends uvm_sequence_item;
  \`uvm_object_utils(riscv_instr_item)

  rand bit [6:0]  opcode;
  rand bit [4:0]  rd;
  rand bit [4:0]  rs1;
  rand bit [4:0]  rs2;
  rand bit [2:0]  funct3;
  rand bit [6:0]  funct7;
  rand bit [31:0] imm;

  constraint c_legal_opcode {
    opcode inside {7'h33, 7'h13, 7'h03, 7'h23, 7'h63, 7'h6f, 7'h67, 7'h37, 7'h17};
  }
  constraint c_rd { rd dist {0 := 5, [1:31] := 95}; }   // exercise x0 writes occasionally
  constraint c_rs { rs1 dist {0 := 5, [1:31] := 95};
                    rs2 dist {0 := 5, [1:31] := 95}; }
  constraint c_shift_only_5_bits { opcode == 7'h13 -> imm[31:5] == 0; }

  function new(string name = "riscv_instr_item");
    super.new(name);
  endfunction
endclass
~~~

Three points make a random generator effective:

- **Register correlation:** pure uniform random operands rarely create back-to-back data hazards between consecutive instructions. Add a constraint (or a generator policy) that reuses a recent destination as the next instruction's source, and another that separates dependent instructions by 0, 1, 2 or 3 instructions.
- **Control flow:** random branches and jumps must remain in valid code regions. Either constrain targets to a bounded instruction window, or let a software harness redirect illegal control flow back to the stream. Excursions into unmapped memory should be trapped and recovered by the handler.
- **Memory safety:** constrained-random streams need a mapped scratch memory and a handler that can skip faulting instructions, otherwise the first bad address turns the rest of the test into trap-handler traffic.

### Functional coverage of the ISA

A coverage collector sampled on every retired instruction shows which parts of the ISA were actually exercised. Build it from the retire trace so it measures real executed behaviour, not generator intent.

~~~verilog
covergroup riscv_retire_cg with function sample(riscv_retire_item tr);
  option.per_instance = 1;

  cp_opcode: coverpoint tr.instr[6:0] {
    bins op     = {7'h33};   // R-type ALU
    bins op_imm = {7'h13};   // I-type ALU
    bins load   = {7'h03};
    bins store  = {7'h23};
    bins branch = {7'h63};
    bins jal    = {7'h6f};
    bins jalr   = {7'h67};
    bins lui    = {7'h37};
    bins auipc  = {7'h17};
  }
  cp_rd: coverpoint tr.rd {
    bins zero = {0};
    bins ra   = {1};
    bins sp   = {2};
    bins low  = {[3:15]};
    bins high = {[16:31]};
  }
  cp_funct3: coverpoint tr.instr[14:12] {
    bins f3[] = {[0:7]};
  }
  cp_priv: coverpoint tr.priv {
    bins u_mode = {2'b00};
    bins s_mode = {2'b01};
    bins m_mode = {2'b11};
  }
  cp_trap: coverpoint tr.trap {
    bins normal = {0};
    bins trapped = {1};
  }
  // Crosses expose gaps hidden by single coverpoints
  op_x_rd: cross cp_opcode, cp_rd {
    ignore_bins store_no_rd = binsof(cp_opcode.store) && !binsof(cp_rd.zero);
  }
  op_x_funct3: cross cp_opcode, cp_funct3 {
    ignore_bins irrelevant = binsof(cp_opcode.branch) && binsof(cp_funct3) intersect {2, 4};
  }
endgroup
~~~

Good RISC-V coverage usually includes **instruction × operand register**, **hazard distance** between dependent instructions, **branch taken versus not-taken** per branch type, **aligned and misaligned** data addresses, **privilege transitions** (U→S, S→M, M→U), **trap cause codes** and **CSR access patterns** (read, write, set, clear, read-only, illegal). Toggle coverage on pipeline control signals is useful for microarchitectural confidence, but it does not replace instruction-level functional coverage.

## Directed corner cases you must not leave to random

Random will eventually hit these, but a directed test with a readable name makes failures obvious:

| Case | What to check |
|---|---|
| \`x0\` as destination | Instruction retires normally; \`x0\` reads 0 on the next instruction |
| Shift by register value ≥ XLEN | Only the low 5 (RV32) or 6 (RV64) bits are used |
| \`jalr\` target with bit 0 set | Jump target clears bit 0 before updating the PC |
| Signed overflow and \`sltiu\` sign-extension | Immediate sign-extended before unsigned comparison |
| Division corner cases (M) | Divide by zero, \`INT_MIN / -1\`, remainder semantics |
| Misaligned load/store and fetch | Correct exception cause, \`mtval\`, \`mepc\`, and instruction skipped or completed |
| Illegal instruction | \`mcause\` = 2, \`mtval\` holds the instruction word |
| \`WARL\` CSR fields | Write illegal encodings and read back legal values |
| Trap and return with interrupts pending | Correct \`MIE\`/\`MPIE\` stacking, no lost interrupt |
| \`ecall\` from each privilege level | Correct cause code and handler privilege |

## Formal verification with a formal interface

Formal tools catch the bugs simulation rarely reaches: a missing CSRRW privilege check, a hazard that only occurs when a specific pipeline stage stalls for three cycles, or a trap return that restores the wrong \`MPP\`. Many RISC-V cores use **RVFI** (RISC-V Formal Interface), a standard pair of monitor interfaces that expose the retired instruction stream (PC, instruction, register addresses and values, memory addresses and data). With RVFI, properties such as "only one instruction retires per cycle", "a retired write to \`x0\` never changes \`x0\`", "\`mepc\` is set to the faulting PC on trap", and "the trap vector is reached with the correct privilege" become small SVA assertions that a property checker can prove, while cover properties ensure the proof is not vacuous.

## Common beginner mistakes

1. **Assuming "RISC-V" means one fixed ISA.** The core's extension list, XLEN, privilege modes and supported misaligned accesses differ between designs; tests and reference models must be parameterised by that list, not hardcoded to RV32IMAC or RV64GC.
2. **Comparing internal pipeline signals to the ISS.** The architectural contract is at instruction retirement. Checking decoded signals or intermediate register-file reads against a model produces false mismatches during speculation and flushes.
3. **Forgetting that writes to \`x0\` are discarded.** Generators that never generate \`rd = x0\` miss a classic bug class, while scoreboards that expect a write to \`x0\` to stick will flag false failures.
4. **Mixing up \`ecall\` with a mode-switch instruction or assuming it always goes to S-mode.** \`ecall\` raises an exception whose cause code depends on the current privilege level, and the trap is taken in M unless delegated.
5. **Skipping \`mepc\` advancement in the trap handler.** For synchronous exceptions the handler must advance \`mepc\` by 4 (or emulate the length of the trapped instruction) before \`mret\`; otherwise the core returns to the same faulting instruction forever.
6. **Ignoring WARL CSR behaviour.** Writing arbitrary values to \`mstatus\`, \`mtvec\` or \`misa\` and then comparing the read-back against the written value produces constant failures on correct implementations, which legalise those bits.
7. **Treating misaligned accesses as errors without checking the spec.** Either behaviour may be legal depending on the core; what must be verified is that the chosen behaviour is consistent and that the exception case reports the right cause and value.
8. **Leaving the testbench without its own trap handler.** One unexpected illegal instruction or misaligned access from random stimulus can halt progress for every later test unless the software harness has a recovery path.

## Practice exercises

### Exercise 1 — Trace the trap

A core in U-mode executes \`ecall\` at \`pc = 0x8000_1040\`. M-mode firmware has set \`mtvec = 0x8000_0100\` (direct mode), \`medeleg = 0\`, and \`mstatus.MIE = 1\`, \`MPIE = 0\`, \`MPP = U\`. List the values of \`mepc\`, \`mcause\`, \`mstatus.MIE\`, \`mstatus.MPIE\`, \`mstatus.MPP\` and the new \`pc\` immediately after the trap is taken. **Hint:** the interrupt-enable bit is copied to the previous-enable field, and the privilege moves to the handler's level.

**Solution:** \`mepc = 0x8000_1040\`; \`mcause = 8\` (environment call from U-mode, interrupt bit clear); \`mstatus.MPIE = 1\` (previous MIE); \`mstatus.MIE = 0\`; \`mstatus.MPP = U (00)\` (previous privilege); new \`pc = 0x8000_0100\` (mtvec base). When the handler finishes it advances \`mepc\` by 4 to \`0x8000_1044\`, executes \`mret\`, which sets \`MIE = MPIE = 1\`, \`MPIE = 1\`, restores privilege to U from \`MPP\`, and sets \`pc = 0x8000_1044\`.

### Exercise 2 — Write a lockstep scoreboard check for a branch

The RTL reports a retired \`beq x5, x6, -8\` at \`pc = 0x1000\` with \`x5 = 0xffff_ffff\`, \`x6 = 0xffff_ffff\`. The ISS model predicts the next PC. What must the testbench check, and what common coverage point does this retire event hit? **Hint:** \`beq\` compares all bits, and the result is a taken branch to a backward target.

**Solution:** The scoreboard must verify the instruction retires with no register write, \`rd\` is not applicable for a branch, and the next retired PC equals \`0x1000 + (-8) = 0xff8\` (sign-extended B-immediate). It should also check that a trap did not occur. Coverage: \`cp_opcode\` = branch, \`cp_funct3\` = \`beq\` encoding (000), taken-branch bin for \`beq\`, and a backward branch-target bin if defined.

### Exercise 3 — Find the illegal instruction

Your random generator excludes all opcodes except RV32I base instructions, yet the core keeps trapping with \`mcause = 2\`. The trap log shows \`mtval = 0x0000_1073\`. Decode the instruction and explain the trap. **Hint:** opcode \`0x73\` is the SYSTEM major opcode.

**Solution:** \`instr[6:0] = 0x73\` (SYSTEM), \`funct3 = 001\`, \`rd = x0\`, \`rs1 = x0\`, \`imm = 0\` — this is \`csrrw x0, 0x000, x0\`, a CSR read/write to CSR address 0, which is not a valid implemented CSR. The core correctly raises an illegal-instruction exception with \`mtval\` containing the instruction word. Either restrict the generator to no CSR accesses or have the test expect traps for invalid CSR addresses.

## Summary

- RISC-V is a family of ISAs: verify against the exact base ISA (RV32I/RV64I), extension set and privilege modes a core claims.
- The base programmers model has 32 registers with hard-wired-zero \`x0\`, a PC, six regular instruction formats and defined load/store, branch, jump, system and upper-immediate instructions.
- Privilege levels M, S and U are managed through CSRs; traps save the PC, cause and value, update \`mstatus\` and jump to \`mtvec\`/\`stvec\`, and \`mret\`/\`sret\` reverse the sequence.
- Verification separates ISA compliance, implementation correctness and SoC integration; the core pattern is retire-trace comparison against a golden ISS.
- Constrained-random instruction streams with hazard, control-flow and memory constraints find microarchitectural bugs that directed tests miss.
- Functional coverage should measure executed instructions, operands, hazards, privilege modes, traps and CSRs — not just generated intent.
- Formal verification with an RVFI-style interface proves core properties and complements simulation.

## Interview questions & answers

**Q1. Why is x0 special in RISC-V?**

**A:** \`x0\` is hard-wired to zero: reads return 0 and writes are ignored. It provides a source of zero for arithmetic and loads and a sink for compare results without using a register.

**Q2. What is the difference between \`ecall\` and \`mret\`?**

**A:** \`ecall\` requests a system service and raises an environment-call exception that traps to M or S depending on privilege and delegation. \`mret\` is a privileged instruction executed by a trap handler to return from machine mode, restoring \`MIE\`/\`MPP\` from \`mstatus\` and jumping to \`mepc\`.

**Q3. How does a core decide whether an exception is handled by M-mode or S-mode?**

**A:** The \`medeleg\` CSR has one bit per exception code; if the bit for the raised cause is set and S-mode is implemented, the trap goes to S-mode, otherwise it is handled in M-mode. Interrupts are delegated through \`mideleg\`.

**Q4. What is a WARL CSR field and why does it matter in verification?**

**A:** WARL means "write any value, read legal values". Hardware only stores legal encodings for the field, so reading back a written illegal value may legally differ. Verification must check that the read-back is legal and that no unsupported value is retained, not compare raw written values.

**Q5. Describe a retire-trace + ISS verification flow.**

**A:** A monitor on the core publishes a record per retired instruction (PC, instruction, register/memory effects, privilege and trap state). A golden ISS executes the same instruction on a matching architectural state and predicts the effects. The scoreboard compares the actual and expected architectural state, flagging mismatches in register writes, PC, memory writes or traps.

**Q6. Why are misaligned accesses a tricky verification area?**

**A:** The base ISA raises an address-misaligned exception on naturally misaligned accesses, but implementations may choose to support some misaligned loads and stores in hardware. Verification must confirm that whichever behaviour the core implements is consistent — completing correctly or trapping with the correct cause and value — and must not assume the other behaviour is wrong.

**Q7. How do you verify the C (compressed) extension?**

**A:** Treat each 16-bit compressed instruction as architecturally equivalent to its 32-bit expansion. Run every compressed instruction in a retire-trace environment where the ISS expands it to the base instruction and compare register, memory and PC effects; also verify that reserved encodings raise illegal-instruction exceptions and that instruction fetch works at 2-byte boundaries.

**Q8. Where does formal verification fit into RISC-V core verification?**

**A:** Formal is strong for control-heavy properties (trap entry/return state, CSR access checks, privilege escalation prevention, \`x0\` invariance, one-instruction-per-retire ordering) and can prove them for all inputs when an interface such as RVFI exposes the retired instruction trace. It complements simulation, which covers full software stacks, performance features and large memory maps.

## References

- The RISC-V Instruction Set Manual, Volume I: Unprivileged ISA (RISC-V International, ratified specification).
- The RISC-V Instruction Set Manual, Volume II: Privileged Architecture (RISC-V International).
- RISC-V Formal Interface (RVFI) specification and riscv-formal toolset.
- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — constrained randomization, covergroups and assertions.
- Original prose and examples only; no copyrighted specification text reproduced.`,
    academic: {
      prerequisites: ['systemverilog-basics', 'oop-concepts', 'assertions-sva', 'coverage', 'uvm-scoreboard'],
      outcomes: [
        'Describe the RV32I/RV64I registers, instruction formats and base instruction semantics',
        'Trace trap entry, delegation and return through mstatus, mepc, mcause, mtval, mtvec and mret/sret',
        'Explain M, S and U privilege levels and WARL CSR behaviour',
        'Build a retire-trace scoreboard that compares a core against a golden ISS',
        'Write constrained-random instruction items and functional coverage for an ISA',
        'Select directed tests for x0, shifts, jalr, division, misaligned and illegal instruction cases',
        'Explain how RVFI-style formal verification complements simulation'
      ],
      glossary: [
        { term: 'RV32I / RV64I', definition: 'The 32-bit and 64-bit base integer instruction set architectures of RISC-V.' },
        { term: 'x0', definition: 'The first integer register, hard-wired to zero: reads return zero and writes are ignored.' },
        { term: 'WARL', definition: 'Write Any values, Read Legal values: a CSR field rule where hardware retains only supported encodings.' },
        { term: 'mtvec / stvec', definition: 'Machine-mode and supervisor-mode trap vector CSRs holding the trap handler base address and mode.' },
        { term: 'mepc / sepc', definition: 'CSRs that save the PC of the instruction that trapped so a handler can return to it.' },
        { term: 'mcause / scause', definition: 'CSRs recording the trap cause; the interrupt bit distinguishes interrupts from exceptions.' },
        { term: 'medeleg', definition: 'Machine-mode exception delegation register deciding which exceptions are handled in supervisor mode.' },
        { term: 'mret / sret', definition: 'Privileged instructions that return from a machine- or supervisor-mode trap, restoring interrupt enable and privilege state and jumping to the saved PC.' },
        { term: 'RVFI', definition: 'RISC-V Formal Interface, a pair of monitor interfaces that expose the retired instruction trace for formal verification.' },
        { term: 'ISS', definition: 'Instruction-set simulator, a software model of the ISA used as the golden reference in scoreboards.' }
      ],
      quiz: [
        {
          id: 'riscv-core-verification-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'What happens when an instruction has rd = x0?',
          options: ['The core raises an illegal instruction exception', 'The result is written to x1 instead', 'The write is discarded because x0 is hard-wired to zero', 'The instruction is treated as a NOP only on RV64I'],
          answer: 2,
          explanation: 'Reads of x0 always return 0 and writes to x0 are ignored on every RISC-V implementation; the instruction still otherwise executes and advances the PC.'
        },
        {
          id: 'riscv-core-verification-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which instruction clears the least-significant bit of a computed jump target before setting the PC?',
          options: ['jal', 'jalr', 'auipc', 'bgeu'],
          answer: 1,
          explanation: 'jalr sets the target to (rs1 + sext(imm)) with bit 0 cleared; jal computes a PC-relative target directly.'
        },
        {
          id: 'riscv-core-verification-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A U-mode program executes ecall on a core with M and U modes and medeleg = 0. Which cause code is recorded in mcause?',
          options: ['2 (illegal instruction)', '8 (environment call from U-mode)', '9 (environment call from S-mode)', '11 (environment call from M-mode)'],
          answer: 1,
          explanation: 'Environment calls record a cause that identifies the privilege level they came from: 8 for U-mode, 9 for S-mode and 11 for M-mode; with no delegation the trap is handled in M-mode.'
        },
        {
          id: 'riscv-core-verification-q4',
          type: 'true-false',
          difficulty: 'intermediate',
          question: 'A verification scoreboard should compare the ISS against internal pipeline signals on every clock edge to catch bugs earlier.',
          answer: 'False',
          explanation: 'The architectural contract is defined at instruction retirement. Comparing internal speculative signals produces false mismatches; compare architectural effects (registers, memory, PC, traps) at retire boundaries.'
        },
        {
          id: 'riscv-core-verification-q5',
          type: 'short',
          difficulty: 'advanced',
          question: 'Explain what a WARL field means and give one verification check for a WARL field such as mstatus.MPP.',
          answer: 'WARL means software can write any value but hardware only retains legal encodings. Verification should write illegal encodings (for example an unsupported privilege value) and check that the read-back is a legal value and that the hart behaves consistently.',
          explanation: 'WARL fields cannot be verified by simple write/readback equality; the checker must know the set of legal encodings.'
        }
      ],
      labs: [
        {
          id: 'riscv-core-verification-lab1',
          title: 'Retire-trace scoreboard for RV32I arithmetic',
          prompt: 'Connect a small RV32I core (or a behavioural model of one) to a UVM monitor that publishes retired instructions. Implement an ISS-like reference function for add, sub, andi, ori, slli, srli, srai, lui, auipc and compare rd values and next PC for a directed stream that includes x0 destinations and large immediates.',
          expectedOutcome: 'Scoreboard reports zero mismatches for the directed stream; forced bugs in a mutant core (for example unmasked shift amounts or wrong sign extension of andi) produce specific error messages with PC and instruction word.',
          solutionOutline: 'Decode opcode and funct3/funct7 in the reference function, sign-extend I-type immediates, mask shift amounts to 5 bits, discard writes to x0 and compute the next PC. Compare rd, rd_value and next PC for every retired item.',
          rubric: [
            { criterion: 'Reference function correctly implements RV32I arithmetic semantics', weight: 40 },
            { criterion: 'Scoreboard flags mismatches with PC and instruction context', weight: 30 },
            { criterion: 'Directed stream includes x0, shift amount >= 32 and signed/unsigned corner cases', weight: 30 }
          ],
          tool: 'Any SV simulator'
        },
        {
          id: 'riscv-core-verification-lab2',
          title: 'Trap entry and return test with ecall and mret',
          prompt: 'Write a machine-mode test program that sets mtvec to a handler, drops to U-mode (via mret with MPP=U), executes ecall, and has the handler log mepc, mcause and mstatus, advance mepc by 4 and return with mret. Check the logged values against the expected trap state.',
          expectedOutcome: 'mcause reads 8, mepc equals the address of the ecall instruction, mstatus.MPIE holds the previous MIE, MPP holds the previous privilege (U), and after mret execution resumes at the instruction after ecall in U-mode.',
          solutionOutline: 'Build the trap handler in assembly, store the CSRs to a scratch memory region readable by the testbench monitor, and compare each value in a scoreboard. Add a second case where medeleg delegates the ecall to S-mode and verify the handler runs in S-mode.',
          rubric: [
            { criterion: 'Trap entry records correct mepc, mcause and mstatus fields', weight: 45 },
            { criterion: 'mret restores privilege and PC correctly', weight: 35 },
            { criterion: 'Delegated case (medeleg) routes trap to S-mode', weight: 20 }
          ],
          tool: 'Any SV simulator'
        },
        {
          id: 'riscv-core-verification-lab3',
          title: 'Constrained-random stream with ISA coverage',
          prompt: 'Generate 5,000 constrained-random RV32I instructions into a mapped scratch memory, run them through the core and ISS scoreboard, and collect the riscv_retire_cg covergroup from the lesson. Report the covergroup score and close at least two crosses that stay below 80% by adjusting generator constraints or adding directed tests.',
          expectedOutcome: 'All 5,000 instructions are checked with no scoreboard errors, covergroup coverage for opcode and funct3 is high, and previously uncovered cross bins are hit after adding hazard-reuse constraints or directed cases.',
          solutionOutline: 'Use the instruction item constraints from the lesson, memory-map a scratch region, add a trap handler that skips faulting instructions, and attach the covergroup to the retire monitor. Inspect uncovered bins and adjust constraints rather than removing bins.',
          rubric: [
            { criterion: 'Random stream runs to completion with no false scoreboard failures', weight: 30 },
            { criterion: 'Functional coverage collected from retired instructions', weight: 30 },
            { criterion: 'At least two coverage gaps closed with justified stimulus changes', weight: 40 }
          ],
          tool: 'Any SV simulator'
        }
      ],
      examples: [
        {
          id: 'riscv-core-verification-ex1',
          title: 'Retire item, scoreboard, constrained instruction and covergroup examples',
          language: 'systemverilog',
          notes: 'The snippets show the three building blocks of an ISA verification environment: retire trace item and monitor, ISS-based scoreboard, and constrained-random instruction item plus functional coverage.',
          expectedOutput: 'Scoreboard prints "Checked N retired instructions" with no UVM errors; covergroup report shows opcode/rd/funct3 and cross coverage.'
        }
      ],
      references: [
        { title: 'The RISC-V Instruction Set Manual, Volume I: Unprivileged ISA', authors: ['RISC-V International'], publisher: 'RISC-V International', kind: 'standard' },
        { title: 'The RISC-V Instruction Set Manual, Volume II: Privileged Architecture', authors: ['RISC-V International'], publisher: 'RISC-V International', kind: 'standard' },
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017 / 1800-2023)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, kind: 'standard' },
        { title: 'RISC-V Formal Interface (RVFI) and riscv-formal', publisher: 'SymbiYosys / YosysHQ', kind: 'repo', url: 'https://github.com/YosysHQ/riscv-formal' }
      ],
      sources: [
        { url: 'https://riscv.org/technical/specifications/', licence: 'RISC-V specifications (public; cited only)', accessed: '2026-12-26', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-26',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['riscv', 'cpu-verification', 'isa', 'privilege', 'csr', 'scoreboard', 'formal', 'coverage']
    }
  }
];
