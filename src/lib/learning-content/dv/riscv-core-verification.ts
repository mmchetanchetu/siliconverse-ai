export const dvRiscvCoreVerificationTopics: LearningTopic[] = [
  {
    slug: 'riscv-core-verification',
    name: 'RISC-V Core Verification',
    difficulty: 'advanced',
    estimatedMinutes: 36,
    summary: 'Verify a RISC-V core: ISA compliance, constrained-random test generation, privilege levels, and integration with custom peripherals.',
    keyConcepts: [
      'RISC-V ISA base integer instruction set',
      'Privilege levels: User, Supervisor, Machine',
      'Constrained-random test generation with systemverilog-random',
      'Trap handling and exception vectors',
      'Custom extension points and peripherals',
      'Integration with UVM testbenches'
    ],
    body: `## Overview

RISC-V is an open-source instruction set architecture (ISA) that has gained significant traction in both academic and industrial verification environments. This lesson covers the verification of a RISC-V core, focusing on ISA compliance, constrained-random test generation, privilege-level handling, and integration with UVM testbenches for comprehensive coverage.

## Learning objectives

- Model the RISC-V base integer ISA (integer arithmetic, loads/stores, atomics, compressed extensions).
- Generate constrained-random tests using \`randc\`, \`rand\`, and \`assert\` coverage.
- Model privilege-level transitions (User $\rightarrow$ Supervisor $\rightarrow$ Machine).
- Implement trap handling and vectored exception processing.
- Integrate a RISC-V core with a UVM testbench for functional coverage collection.
- Verify custom extensions (e.g., custom instructions, perfmon, debug).

## Why RISC-V Verification?

RISC-V's open nature means verification environments are often built from scratch, unlike proprietary ISAs with pre-verified testbenches. A comprehensive verification suite must cover the base ISA, privilege architecture, and common extensions. Key verification objectives include:

- Ensuring deterministic execution of base ISA instructions.
- Generating diverse test inputs that exercise edge cases (misaligned access, overflow, traps).
- Modeling privilege transitions securely (e.g., supervisor calls, interrupts).
- Verifying that custom extensions do not break base ISA compliance.

## RISC-V ISA Base Integer Model

### Integer Registers

- **x0**: Hardwired to zero (\`writes are ignored, reads return zero\`).
- **x1-x31**: General-purpose registers (\`x1\` = \`ra\`, return address; \`x5\`-\`x8\` = \`t0\`-\`t3\`, call scratch registers; \`x10\`-\`x11\` = \`s0\`-\`s1\`, saved registers).
- **Register naming**: \`xn\` is the conventional name; \`xlen\`-bit width (commonly 32 or 64).

### Instruction Formats

| Format | Bits | Fields |
|---|---|---|
| \`I-type\` | 32 | \`rd\`, \`funct3\`, \`rs1\`, \`imm[31:0]\` |
| \`R-type\` | 32 | \`rd\`, \`funct3\`, \`rs1\`, \`rs2\`, \`funct7\` |
| \`S-type\` | 32 | \`rd\`, \`funct3\`, \`rs1\`, \`rs2\`, \`imm[11:0]\` |
| \`B-type\` | 32 | \`funct3\`, \`rs1\`, \`rs2\`, \`imm[12|10:5|4:0]\` |
| \`U-type\` | 32 | \`rd\`, \`imm[31:12]\` |
| \`J-type\` | 32 | \`rd\`, \`imm[20|10:1|11|19:12]\` |

### Base Instructions

| Instruction | Mnemonic | Operation |
|---|---|---|
| \`add\` | \`rd = rs1 + rs2\` | Signed addition |
| \`sub\` | \`rd = rs1 - rs2\` | Signed subtraction |
| \`slli\` | \`rd = rs1 << imm\` | Shift left logical immediate |
| \`lw\` | \`rd = mem[rs1 + imm]\` | Load word |
| \`sw\` | \`mem[rs1 + imm] = rs2\` | Store word |
| \`beq\` | \`if (rs1 == rs2) pc += imm\` | Branch if equal |
| \`bne\` | \`if (rs1 != rs2) pc += imm\` | Branch if not equal |
| \`lui\` | \`rd = imm[31:12] << 12\` | Load upper immediate |
| \`auipc\` | \`rd = pc + (imm[31:12] << 12)\` | Add upper immediate to PC |

### Compressed Instruction Extensions (\`c\`)

- \`c.addi16sp\`: Add immediate to stack pointer
- \`c.li\`: Load immediate
- \`c.addi\`: Add immediate
- \`c.jr\`: Jump register
- \`c.fsd\`: Store doubleword (if \`d\` extension present)

## Privilege Architecture

### Three Privilege Levels

- **User (U)**: Application-level code; restricted instructions cause illegal instruction exceptions.
- **Supervisor (S)**: OS-level code; handles traps, interrupts, and memory protection.
- **Machine (M)**: Privileged firmware/BIOS level; full control of the platform.

### Privilege Mode Transitions

- **\`envcall\` (\`ecall\`)**: Switch from current privilege to Machine mode (supervisor/firmware call).
- **\`trap\`**: Asynchronous exception (interrupt, page fault) vectored to \`stvec\`.
- **\`mret\`**: Return from Machine mode to previous privilege level.
- **\`sret\`**: Return from Supervisor mode to User mode.

### Trap Handling Workflow

1. **Exception detected** (e.g., illegal instruction, alignment fault, supervisor call).
2. **Program counter saved** to \`mepc\` (Machine exception program counter) or \`sepc\` (Supervisor).
3. **Cause recorded** in \`mcause\`/\`scause\` (exception code and interrupt/trap flag).
4. **Stack pointer saved** to \`msp\`/\`sp\` (Supervisor).
5. **Vector jumped** to \`stvec\`/\`scvec\` (address determined by exception type).
6. **Handler executes** (e.g., \`ecall\` handler, interrupt handler).
7. **\`mret\`/\`sret\`** restores state and returns to original privilege level.

## Constrained-Random Test Generation

### SystemVerilog Randomization for RISC-V

~~~verilog
class riscv_test;
  rand bit [31:0] pc;
  rand bit [31:0] instr;
  rand bit [4:0]  rd;
  rand bit [4:0]  rs1;
  rand bit [4:0]  rs2;
  rand bit [2:0]  funct3;
  rand bit [6:0]  funct7;

  // Constraint: valid RISC-V instruction encoding
  constraint c_instr {
    // I-type: opcode = 0010011 (ADD, SUB, SLL, etc.)
    instr[6:0] == 7'h33;
    // Constraint: rd ≠ x0 (don't write to x0)
    rd ≠ 0;
    // funct7 and funct3 must form a valid instruction
    // add: funct7=0x00, funct3=0x00
    // sub: funct7=0x20, funct3=0x00
    // slli: funct7=0x00, funct3=0x01
  }
endclass
~~~

### Coverage Collection

~~~verilog
covergroup riscv_cover @(posedge clk) {
  // Instruction type coverage
  itype: coverpoint instr[6:0] {
    bins = OP_ADD, OP_SUB, OP_LW, OP_SW, OP_BEQ, OP_JAL;
  }
  // Rd field coverage
  rd_type: coverpoint instr[11:7] {
    // Track which registers were written
  }
  // Funct3 coverage
  funct3_type: coverpoint instr[14:12] {
    bins = ADD, SUB, SLL, SLT, SLLI;
  }
  // JAL/R type
  jal: coverpoint instr[6:0] {
    bins = JAL, JALR;
  }
}
endgroup
~~~

## Integration with UVM Testbenches

### RISC-V Testbench Components

- **\`riscv_core\`**: The core under test (CPU + register file + memory interface).
- **\`riscv_mem\`**: Memory model (instruction + data memory).
- **\`riscv_env\`**: UVM environment (sequences, drivers, monitors).
- **\`riscv_scoreboard\`**: Checks architectural state against expected values.

~~~verilog
class riscv_env extends uvm_env;
  riscv_core     core;
  riscv_mem      mem;
  riscv_scoreboard sc;

  function new(string name = "env", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    core  = riscv_core::type_id::create("core", this);
    mem   = riscv_mem::type_id::create("mem", this);
    sc    = riscv_scoreboard::type_id::create("sc", this);
  endfunction
endclass
~~~

### Trap and Exception Testing

~~~verilog
// Test: ecall from User mode triggers Supervisor handler
initial begin
  // Set up trap handler at address 0x8000_0000
  // Switch to User mode
  // Execute ecall
  // Verify trap handler was invoked
  // Return to User mode
end
~~~

## Custom Extensions

RISC-V's modular design allows custom extensions:

- **\`d\` extension**: Double-precision floating-point.
- **\`a\` extension**: Atomics (\`amoswap.w\`, \`amomax.w\`).
- **\`f\` extension**: Single-precision floating-point.
- **\`c\` extension**: Compressed instructions (16-bit).
- **Custom extensions**: Add custom instructions via \`funct3\`/\`funct7\` encoding.

## Common Pitfalls

- **Not modeling \`x0\` correctly** — writes are ignored, reads return zero; critical for correctness.
- **Forgetting \`envcall\` side effects** — \`ecall\` changes privilege mode and may modify \`status\` register.
- **Not handling misaligned access** — RISC-V may cause an exception for unaligned access unless \`a\` extension is enabled.
- **Incorrect \`mret\`/\`sret\` sequence** — must restore \`status\` register and \`pc\` correctly.
- **Overlooking \`tval\`/\`scause\`** — these registers capture the trap value and cause; essential for debugging.

## References & further reading

- RISC-V Specification Version 2024.01.
- RISC-V Privileged Architecture Specification.
- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapters on constrained random and coverage.
- Verification Academy — "RISC-V Verification" course.
- Original prose & examples only; no copyrighted specification text reproduced.
`,
  },
];