export const dvApbAhvVerificationTopics: LearningTopic[] = [
  {
    slug: 'amba-apb-ahb-verification',
    name: 'APB/AHB Verification',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    summary: 'Verify APB and AHB protocol compliance: handshake mechanisms, slave logic, master logic, and coverage models for on-chip bus verification.',
    keyConcepts: [
      'APB protocol: PADDR, PWDATA, PWRITE, PSEL, PENCODE, PREADY, PRDATA',
      'AHB protocol: HADDR, HWDATA, HRDATA, HWRITE, HSIZE, HRESET, HREADY',
      'APB master/slave logic and handshake timing',
      'AHB master/arbiter logic and burst handling',
      'APB vs AHB comparison and use cases',
      'Coverage: APB transaction responses, AHB error responses'
    ],
    body: `## Overview

APB (Advanced Peripheral Bus) and AHB (Advanced High-performance Bus) are two of the most widely used on-chip interconnect protocols in ASIC and FPGA designs. APB is a simple, low-power protocol for peripheral access, while AHB is a high-performance bus for core connectivity. This lesson covers the protocol mechanics, master/slave logic, and verification coverage for both protocols.

## Learning objectives

- Model the APB protocol handshake (PADDR, PWDATA, PWRITE, PSEL, PENCODE, PREADY, PRDATA).
- Model the AHB protocol handshake (HADDR, HWDATA, HRDATA, HWRITE, HSIZE, HRESET, HREADY).
- Distinguish between APB and AHB use cases (peripheral vs. core connectivity).
- Implement APB slave logic that responds to read/write transactions.
- Implement AHB master logic that generates transactions with proper burst handling.
- Implement AHB arbiter logic that grants access to multiple masters.
- Collect coverage for APB transaction responses and AHB error conditions.

## Why APB/AHB Verification?

APB and AHB remain fundamental on-chip protocols despite the rise of AXI. Many ASIC and FPGA designs still rely on these buses for peripheral connectivity, debug interfaces, and integration with older IP blocks. A verification environment must model the exact protocol timing and error conditions to catch subtle bugs that bring-up failures often expose.

## APB Protocol Mechanics

### APB Signals

| Signal | Direction | Description |
|---|---|---|
| \`PADDR\` | Master → Slave | Address bus (32-bit typical). |
| \`PWDATA\` | Master → Slave | Write data bus (32-bit typical). |
| \`PWRITE\` | Master → Slave | Write enable: \`1\` = write, \`0\` = read. |
| \`PSEL\` | Master → Slave | Peripheral select: activates a specific slave. |
| \`PENCODE\` | Master → Slave | Transfer type code (00 = normal, 01 = first beat of read, 10 = reserved, 11 = last beat). |
| \`PREADY\` | Slave → Master | Indicates the slave can complete the transfer. |
| \`PRDATA\` | Slave → Master | Read data bus (32-bit typical). |

### APB Transfer Phases

1. **Address Phase**: Master asserts \`PADDR\`, \`PWRITE\`, \`PSEL\`, and \`PENCODE\`. Slave latches these signals.
2. **Response Phase**: Slave asserts \`PREADY\` to indicate the transfer is complete. Master latches \`PRDATA\` (for reads).

### APB Slave Logic

~~~verilog
module apb_slave (
  input  logic        clk,
  input  logic        presetn,
  input  logic [31:0] paddr,
  input  logic        pwrite,
  input  logic        psel,
  input  logic [3:0]  penable,
  input  logic [3:0]  pstrb,
  input  logic [31:0] pwdata,
  output logic [31:0] prdata,
  output logic        pready
);

  logic [31:0] reg_file [0:256];  // 1024-byte address space

  always_ff @(posedge clk or negatedge presetn) begin
    if (!presetn) begin
      pready <= 1'b0;
    end else begin
      if (psel) begin
        // Latch address in address phase
        if (pwrite) begin
          // Write transfer
          reg_file[paddr] <= pwdata;
          pready <= 1'b1;
        end else begin
          // Read transfer
          prdata <= reg_file[paddr];
          pready <= 1'b1;
        end
      end else begin
        pready <= 1'b0;
      end
    end
  end

endmodule
~~~

## AHB Protocol Mechanics

### AHB Signals

| Signal | Direction | Description |
|---|---|---|
| \`HADDR\` | Master → Slave | Address bus. |
| \`HWDATA\` | Master → Slave | Write data bus. |
| \`HRDATA\` | Slave → Master | Read data bus. |
| \`HWRITE\` | Master → Slave | Write transfer indicator (\`1\` = write, \`0\` = read). |
| \`HSIZE\` | Master → Slave | Transfer size (1 = 32-bit, 2 = 16-bit, 3 = 8-bit). |
| \`HRESET\` | Global | Active-low reset. |
| \`HREADY\` | Slave → Master | Transfer ready indicator. |
| \`HMASTER\` | — | Master ID. |
| \`HRESP\` | Slave → Master | Transfer response (\`OKAY\`, \`ERROR\`). |

### AHB Transfer Rules

- **Non-blocking transfers**: A new transfer can begin while a previous transfer is in progress, as long as \`HREADY\` is asserted.
- **Split transfers**: If \`HREADY\` is not asserted, the master must insert wait states.
- **Locked transfers**: Using \`HLOCK\`, a master can lock the bus for atomic operations.
- **Burst transfers**: AHB supports single, incrementing, and wrap bursts.

### AHB Master Logic

~~~verilog
module ahb_master (
  input  logic        clk,
  input  logic        presetn,
  output logic [31:0] haddr,
  output logic [31:0] hwdata,
  input  logic [31:0] hrdata,
  output logic        hwrite,
  output logic [2:0]  hsize,
  output logic        hreset,
  output logic        hready,
  output logic [3:0]  hresp
);

  logic [31:0] mem [0:1023];  // 4KB memory

  always_ff @(posedge clk or negatedge presetn) begin
    if (!presetn) begin
      hresp <= 2'b00;  // OKAY
    end else begin
      if (hready) begin
        if (hwrite) begin
          mem[haddr] <= hwdata;
          hresp <= 2'b00;  // OKAY
        end else begin
          hrdata <= mem[haddr];
          hresp <= 2'b00;  // OKAY
        end
      end
    end
  end

endmodule
~~~

## APB vs AHB Comparison

| Feature | APB | AHB |
|---|---|---|
| **Complexity** | Simple, low-power | Higher performance, more signals |
| **Master Count** | Typically 1 master | Multiple masters supported |
| **Burst Support** | No burst support | Supports single, incrementing, wrap bursts |
| **Lock Support** | No lock support | Supports locked transfers (\`HLOCK\`) |
| **Transfer Type** | Only read/write | Additional types (exclusive, privileged) |
| **Typical Use** | Peripheral registers, debug interfaces | Core connectivity, bus interconnect |

## Coverage Models

### APB Coverage

- **Transaction type coverage**: Number of reads vs. writes.
- **Address coverage**: Range of addresses accessed.
- **Response coverage**: Distribution of \`PRDATA\` values for reads.

### AHB Coverage

- **Transfer type coverage**: Single, incrementing, wrap bursts.
- **Error response coverage**: Distribution of \`HRESP\` values (\`OKAY\`, \`ERROR\`).
- **Outstanding transaction coverage**: Number of concurrent transfers vs. limit.
- **Master arbitration coverage**: Coverage of which master was granted access.

## Common Pitfalls

- **Forgetting \`PENCODE\` in APB** — \`PENCODE\` encodes the transfer type; not checking it can miss read/write boundary errors.
- **Not asserting \`HRESET\` properly** — AHB masters and slaves must handle reset correctly to avoid metastability.
- **Not checking \`HRESP\`** — Not checking the response can miss slave errors (e.g., \`DECERR\` for invalid addresses).
- **Ignoring \`HREADY\` interleaving** — AHB masters must handle \`HREADY\` de-assertion (wait states) correctly.
- **Confusing APB and AHB signal semantics** — APB uses \`PSEL\` to select a slave; AHB uses \`HMASTER\` to identify the master.

## Interview questions & answers

**Q1. What is the key difference between APB and AHB?**

**A:** APB is a simple, single-master protocol for peripheral connectivity, while AHB supports multiple masters and higher performance with burst and lock capabilities.

**Q2. What does \`PENCODE\` encode in APB?**

**A:** \`PENCODE\` encodes the transfer type: \`00\` = normal read/write, \`01\` = first beat of read, \`10\` = reserved, \`11\` = last beat of read.

**Q3. How does AHB handle locked transfers?**

**A:** Using \`HLOCK\`, a master can lock the bus for atomic operations. While locked, no other master can gain control of the bus until \`HLOCK\` is de-asserted.

**Q4. What must a master do if \`HREADY\` is not asserted?**

**A:** The master must insert wait states by continuing to assert \`HADDR\` and \`HWRITE\`/\`HRDATA\` until \`HREADY\` is returned.

**Q5. What are the possible values of \`HRESP\`?**

**A:** \`OKAY\` (normal completion), \`ERROR\` (transfer error).

## Practice tasks

1. Create an \`apb_slave\` class that handles read/write transactions with address decoding and \`PREADY\` generation.
2. Create an \`ahb_master\` class that generates read/write transactions with proper \`HSIZE\` and \`HRESET\` handling.
3. Implement a coverage model that tracks read/write transaction counts, address ranges, and \`HRESP\` distribution.

## References & further reading

- ARM® AMBA® Protocol Specification (APB and AHB).
- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — AMBA interface.
- Verification Academy — "APB/AHB Verification" course.
- Original prose & examples only; no copyrighted specification text reproduced.
`,
  },
];