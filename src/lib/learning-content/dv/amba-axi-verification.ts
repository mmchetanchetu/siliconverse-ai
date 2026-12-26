export const dvAxiVerificationTopics: LearningTopic[] = [
  {
    slug: 'amba-axi-verification',
    name: 'AXI Verification',
    difficulty: 'advanced',
    estimatedMinutes: 36,
    summary: 'Comprehensive AXI4/AXI4-Lite verification: channel protocols, valid/ready handshaking, outstanding transactions, burst handling, and coverage models.',
    keyConcepts: [
      'AXI4 channels: AW, W, B, AR, R, C, AW',
      'AXI4-Lite single-master/slave',
      'valid/ready handshaking and out-of-order execution',
      'burst types: INCR, FIXED, WRAP',
      'outstanding transaction tracking',
      'BRESP/RRESP error responses',
      'AXI coverage: coverage for valid, ready, response, and error conditions'
    ],
    body: `## Overview

AXI (Advanced eXtensible Interface) is the dominant on-chip interconnect protocol in modern SoC designs. This lesson provides comprehensive coverage of AXI4 and AXI4-Lite verification, focusing on the handshake protocols, burst handling, outstanding transaction tracking, and error response mechanisms. A verification environment must model the AXI specification accurately to catch timing violations, protocol errors, and coverage gaps.

## Learning objectives

- Model the AXI4 write and read address channels (AW, AR) and data channels (W, R).
- Implement valid/ready handshaking with proper protocol checking for out-of-order execution.
- Model burst types (INCR, FIXED, WRAP) and calculate burst lengths.
- Track outstanding transactions and enforce AXI's maximum outstanding limit.
- Model BRESP/RRESP responses (OKAY, EXOKAY, SLVERR, DECERR).
- Implement AXI coverage models for protocol compliance and functional coverage.

## Why AXI Verification?

AXI is the de facto interconnect standard for ARM-based SoCs and many other designs. A verification environment that does not accurately model the AXI protocol risks missing critical protocol violations that can cause silicon bring-up failures. Key verification objectives include:

- Ensuring masters observe correct \`ready\` responses before proceeding.
- Detecting protocol violations such as premature \`valid\` asserts, missing \`ready\` asserts, or incorrect \`resp\` codes.
- Modeling out-of-order execution, where write data can arrive before the address acknowledgment.
- Verifying that the slave does not exceed its maximum outstanding transaction limit.

## AXI4 Channel Protocols

### Write Address Channel (AW)

- **AWVALID**: Master asserts to indicate a write address is valid.
- **AWREADY**: Slave asserts to accept the address.
- **AWADDR**: Address of the write transaction.
- **AWLEN**: Beat length (number of beats - 1).
- **AWSIZE**: Transfer size (power of 2, in bytes).
- **AWBURST**: Burst type (INCR, FIXED, WRAP).
- **AWLOCK**: Lock type (for atomic accesses).
- **AWCACHE**: Cache policy.
- **AWPROT**: Protection type (privileged/unprivised, data/instruction).
- **AWID**: Master ID (for out-of-order tracking).
- **AWQOS**: Quality of service hint.

### Write Data Channel (W)

- **WVALID**: Master asserts to indicate data is valid.
- **WREADY**: Slave asserts to accept the data.
- **WDATA**: Write data payload.
- **WSTRB**: Byte enables for write data.
- **WLAST**: Last beat indicator (asserted on the final beat).

### Write Response Channel (B)

- **BVALID**: Slave asserts to indicate the write response is valid.
- **BREADY**: Master asserts to accept the response.
- **BRESP**: Write response status:
  - \`OKAY\`: Successful completion.
  - \`EXOKAY\`: Deferred completion.
  - \`SLVERR\`: Slave error.
  - \`DECERR\`: Decoder error.

### Read Address Channel (AR)

- **ARVALID**: Master asserts to indicate a read address is valid.
- **ARREADY**: Slave asserts to accept the address.
- **ARADDR**: Read address.
- **ARLEN**: Beat length (number of beats - 1).
- **ARSIZE**: Transfer size.
- **ARBURST**: Burst type.
- **ARLOCK**: Lock type.
- **ARCACHE**: Cache policy.
- **ARPROT**: Protection type.
- **ARID**: Master ID.
- **ARQOS**: Quality of service.

### Read Data Channel (R)

- **RVALID**: Slave asserts to indicate read data is valid.
- **RREADY**: Master asserts to accept the data.
- **RDATA**: Read data payload.
- **RRESP**: Read response status (OKAY, EXOKAY, SLVERR, DECERR).
- **RLAST**: Last beat indicator.

### Valid/Ready Handshaking and Out-of-Order Execution

The core of AXI is the valid/ready handshaking protocol. Both master and slave must independently assert \`valid\` and \`ready\` before a transfer occurs. This allows out-of-order execution:

- A master can submit multiple write addresses without waiting for acknowledgment.
- The slave must track outstanding transactions and return responses in any order.
- The master must match responses to their originating transactions using \`AWID\` / \`ARID\`.

~~~verilog
// Example: Master waiting for slave ready on write address
always begin
  awvalid <= 1'b1;
  awaddr <= 32'h1000;
  awlen <= 4;  // 5 beats
  awsze <= 2;  // 32-byte transfers
  forever begin
    wait (awready);  // Wait for slave acknowledgment
    // Data transfer occurred
    // Now write data
    forever begin
      wait (wready);  // Wait for slave ready on data
      wdata <= 32'hAA;
      wstrb <= 4'hF;
      wlast <= 1'b1;
      @(posedge clk);
    end
  end
end
~~~

### Burst Types

- **INCR**: Incrementing address (address automatically increments by \`size\` each beat).
- **FIXED**: Address stays constant; only \`WDATA\`/\`WSTRB\` change.
- **WRAP**: Address wraps around after reaching the end of a buffer (address modulo buffer size).

### Outstanding Transaction Tracking

A master must not exceed the slave's maximum outstanding transactions. A typical tracker:

~~~verilog
// Track outstanding AXI transactions
typedef struct struct packed {
  logic [3:0] id;       // Master ID
  logic [2:0] size;     // Transfer size
  logic       write;    // 1 = write, 0 = read
  logic       addrvalid; // Address valid, not yet accepted
  logic       datavalid; // Data valid, not yet accepted
} axio_tracker_t;

axio_tracker_t tracker[$];  // Dynamic array of outstanding transactions

// When a write address is issued:
begin
  tracker.push_back'({awid, awsze, 1'b1, 1'b1});
end

// When write address is accepted:
always begin
  forever begin
    wait (awready);
    // Remove the oldest transaction
    tracker.delete(tracker.find with (item) item.addrvalid && !item.datavalid);
end
end
~~~

### Response Codes

- **OKAY**: Normal completion.
- **EXOKAY**: Deferred completion (used when the slave cannot immediately determine the response).
- **SLVERR**: Slave error (bus error, protection violation).
- **DECERR**: Decoder error (invalid address).

### AXI Coverage

AXI coverage tracks protocol compliance and stimulus thoroughness:

- **Valid coverage**: Percentage of legal \`valid\` assertions.
- **Ready coverage**: Percentage of slave \`ready\` asserts.
- **Response coverage**: Distribution of \`BRESP\`/\`RRESP\` values.
- **Outstanding coverage**: Number of outstanding transactions vs. maximum allowed.
- **Burst coverage**: Coverage of each burst type (INCR, FIXED, WRAP) and length combinations.

~~~verilog
// Example: AXI coverage collection
covergroup axi_cg @(posedge clk) {
  option.at(posedge clk);
  // Valid/ready coverage
  a_valid: coverpoint awvalid && awready {
    bins = bins1;
  }
  w_valid: coverpoint wvalid && wready {
    bins = bins2;
  }
  // Response coverage
  rresp: coverpoint bresp {
    bins = OKAY, EXOKAY, SLVERR, DECERR;
  }
  // Burst type coverage
  burst_type: coverpoint awburst {
    bins = INCR, FIXED, WRAP;
  }
}
endgroup
~~~

## Common Pitfalls

- **Forgetting \`WLAST\`** — the final beat of a write data transfer must have \`wlast\` asserted; otherwise, the slave may not correctly track the burst.
- **Missing \`BRESP\`/\`RRESP\` checks** — not checking response codes can miss error conditions that cause silicon bring-up failures.
- **Not tracking outstanding transactions** — exceeding the slave's maximum outstanding limit causes protocol violations and potential deadlock.
- **Assuming in-order response** — AXI allows out-of-order responses; the master must match responses using \`AWID\`/\`ARID\`.
- **Incorrect \`AXI4-Lite\` address range** — \`AXI4-Lite\` has a fixed 32-bit address space; using 64-bit addresses in \`AXI4-Lite\` mode causes protocol errors.

## Interview questions & answers

**Q1. What are the AXI4 channels and their purposes?**

**A:** AXI4 has five independent channels: AW (write address), W (write data), B (write response), AR (read address), and R (read data). Each channel has its own valid/ready handshaking and protocol semantics.

**Q2. What is the difference between AXI4 and AXI4-Lite?**

**A:** \`AXI4\` supports full-featured transactions with out-of-order execution, burst types, and quality of service. \`AXI4-Lite\` is a simplified subset for control-register access, with simpler handshaking, no burst types, and no out-of-order execution.

**Q3. How does AXI handle out-of-order response?**

**A:** AXI uses \`AWID\`/\`ARID\` to tag transactions. The master must match each \`BRESP\`/\`RRESP\` to its originating transaction using the ID field. The slave can return responses in any order.

**Q4. What does \`WLAST\` signify?**

**A:** \`WLAST\` indicates the last beat of a write data transfer. It must be asserted on the final beat of a burst; otherwise, the slave may miscalculate the burst boundaries.

**Q5. How do you model AXI response tracking in a testbench?**

**A:** Track each transaction with a unique ID (\`AWID\`/\`ARID\`). When a response arrives, match it to the tracked transaction using the ID field and update the tracker (remove from outstanding list, collect coverage).

## Practice tasks

1. Create an \`axi_tracker\` class that tracks outstanding write and read transactions, enforces a maximum limit, and matches responses using \`AWID\`/\`ARID\`.
2. Implement a coverage group that covers valid/ready assertions, response codes (OKAY/EXOKAY/SLVERR/DECERR), and burst types (INCR/FIXED/WRAP).
3. Write a test that generates 100 AXI4 write transactions with random burst lengths and verifies that no more than the maximum outstanding transactions are active at any time.

## References & further reading

- ARM® AXI™ Protocol Specification.
- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter on AXI.
- Verification Academy — "AXI Verification" course.
- Original prose & examples only; no copyrighted specification text reproduced.
`,
  },
];