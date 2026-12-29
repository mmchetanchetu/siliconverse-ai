import type { LearningTopic } from '../types';

export const dvApbAhvVerificationTopics: LearningTopic[] = [
  {
    slug: 'amba-apb-ahb-verification',
    name: 'APB/AHB Verification',
    difficulty: 'intermediate',
    estimatedMinutes: 55,
    summary: 'Verify AMBA APB4 and AHB-Lite from the protocol up: exact signals and phases, APB setup/access handshakes with PREADY and PSLVERR, AHB-Lite pipelined transfers, HTRANS and HBURST bursts, wait-state and two-cycle error rules, protocol assertions, pipelined monitors and functional coverage.',
    keyConcepts: [
      'APB4 signals: PCLK, PRESETn, PSEL, PENABLE, PWRITE, PADDR, PWDATA, PSTRB, PPROT, PREADY, PRDATA, PSLVERR',
      'APB setup phase and access phase, wait states via PREADY, error response via PSLVERR, back-to-back transfers',
      'APB4 partial writes with PSTRB and protection attributes with PPROT',
      'AHB-Lite signals: HCLK, HRESETn, HADDR, HTRANS, HWRITE, HSIZE, HBURST, HPROT, HWDATA, HRDATA, HSEL, HREADY, HREADYOUT, HRESP',
      'AHB-Lite pipelined address and data phases, wait states via HREADY, two-cycle ERROR response',
      'HTRANS values (IDLE, BUSY, NONSEQ, SEQ) and burst types (SINGLE, INCR, INCR4/8/16, WRAP4/8/16)',
      'Protocol assertions (SVA) for APB and AHB-Lite rules',
      'Pipelined AHB monitor, APB monitor, protocol scores and functional coverage that closes on responses, strobes, bursts and wait states'
    ],
    body: `## Overview

APB (Advanced Peripheral Bus) and AHB (Advanced High-performance Bus) are two AMBA protocols that appear in almost every Arm-based SoC. APB is the low-complexity, non-pipelined bus for control registers in timers, UARTs, GPIOs and other peripherals. AHB-Lite is the single-master, pipelined bus for memory and high-throughput peripherals, and full AHB adds arbitration for multiple masters.

Verifying either bus is not about memorising a waveform. It is about turning the protocol rules into three things a testbench can run: a correct **master/slave model** (or bus functional model), **assertions** that catch illegal cycles the moment they occur, and a **monitor plus coverage** that rebuilds completed transactions and measures which kinds of transfers were actually exercised. This lesson covers APB4 and AHB-Lite signal by signal, with synthesizable slave logic, testbench components, SVA checks and coverage models.

## What you'll learn

- List every APB4 signal and classify it by direction, phase and purpose.
- Trace an APB transfer through the setup phase and access phase, including wait states, back-to-back transfers and \`PSLVERR\` error completion.
- Implement a synthesizable APB4 register slave that handles reads, writes, byte strobes (\`PSTRB\`), protection attributes (\`PPROT\`) and unmapped-address errors.
- Write an APB master BFM with a clocking block, and a monitor that samples transfers only in the completing access cycle.
- Write SVA properties for APB phase, stability-during-wait, \`PSLVERR\` qualification and read-strobe rules.
- List the AHB-Lite signals and explain the address phase and data phase, including how \`HREADY\` extends a transfer and stalls the pipelined address phase.
- Decode \`HTRANS\` (IDLE, BUSY, NONSEQ, SEQ) and \`HBURST\` (SINGLE, INCR, INCR4/8/16, WRAP4/8/16), and explain burst address progression, wrapping and the 1KB boundary rule.
- Explain the AHB-Lite two-cycle ERROR response and write properties that detect illegal waits and responses.
- Build a pipelined AHB-Lite monitor that pairs each accepted address phase with its data phase and response.
- Model APB and AHB coverage for direction, response, wait states, strobes, sizes, bursts and crosses, and use the holes to direct more stimulus.
- Compare APB, AHB-Lite and full AHB, and choose assertions and checks appropriate to each.

## Getting the most out of this lesson

Read each protocol in two passes. First pass: draw the bus cycles for one read and one write with zero wait states, then with one wait state, then with an error. Second pass: write the same transfers as assertions and as monitor code. If you cannot express a rule as a property or a check, you probably have not understood it yet.

APB and AHB reward attention to **when a signal is sampled**. Both protocols are synchronous to a rising clock edge, but they sample different phases: APB completes a transfer only on an edge where \`PSEL\`, \`PENABLE\` and \`PREADY\` are high; AHB-Lite accepts an address phase and later completes its data phase at edges where \`HREADY\` is high. Keep a cycle table beside every code example in this lesson and mark which edge each value is valid for.

## Where APB and AHB fit in an SoC

A typical Arm SoC connects processor and DMA traffic on AXI or AHB interconnect and attaches low-bandwidth peripherals through an APB bridge:

~~~text
     CPU / DMA cluster                 High-bandwidth fabric                    Peripherals
   +------------------+           +---------------------+              +----------------------+
   |  Cortex-M / AXI  |<--------->|  AHB-Lite or AXI    |<--- bridge --|  APB4                |
   |  master ports    |           |  interconnect       |              |  UART, timer, GPIO,  |
   +------------------+           +---------------------+              |  I2C, PWM, watchdog  |
                                                                      +----------------------+
~~~

APB's low gate count keeps peripheral interfaces simple and low-power, at the cost of no bursts, no pipelining and one transfer every two cycles at best. AHB-Lite adds pipelining (one transfer per cycle in steady state) and bursts for memory-like slaves while staying single-master. Full AHB adds arbitration for multiple masters and retry/split responses, which AHB-Lite deliberately omits.

| Feature | APB4 | AHB-Lite | Full AHB |
|---|---|---|---|
| Masters | One (typically a bridge) | One | Multiple, with arbiter |
| Address/data timing | Non-pipelined: setup then access | Pipelined: next address overlaps current data phase | Pipelined |
| Best throughput without waits | One transfer per 2 cycles | One transfer per cycle in a burst | One transfer per cycle per granted master |
| Bursts | None | SINGLE, INCR, INCR4/8/16, WRAP4/8/16 | Same as AHB-Lite |
| Wait states | \`PREADY\` low | \`HREADY\` low | \`HREADY\` low |
| Error response | \`PSLVERR\` high in final access cycle | \`HRESP\` high with two-cycle response | 2-bit \`HRESP\`: OKAY, ERROR, RETRY, SPLIT |
| Extra transfers | None | None | Retry and split |
| Locking | None on APB | Not in AHB-Lite | Locked transfers supported |

## APB protocol mechanics

### APB4 signals

APB uses a single clock, an active-low asynchronous reset and a small set of master-to-slave and slave-to-master signals. APB4 is the version most new peripherals implement; it added \`PPROT\` and \`PSTRB\` to APB3 (which had introduced \`PREADY\` and \`PSLVERR\`).

| Signal | Width | Driven by | Purpose |
|---|---|---|---|
| \`PCLK\` | 1 | Clock source | Rising-edge clock for all APB logic |
| \`PRESETn\` | 1 | Reset source | Active-low reset; deassertion is typically synchronised to \`PCLK\` |
| \`PSEL\` | 1 | Master / decoder | Selects one slave; stays high for setup and access phases |
| \`PENABLE\` | 1 | Master | Low during setup, high during access and wait states |
| \`PWRITE\` | 1 | Master | 1 = write, 0 = read |
| \`PADDR\` | up to 32 | Master | Byte address of the register |
| \`PWDATA\` | up to 32 | Master | Write data, valid from setup through completion |
| \`PSTRB\` | DATA_WIDTH/8 | Master (APB4) | Write byte strobes; \`PSTRB[n]\` enables \`PWDATA[8n+7:8n]\`; must be 0 on reads |
| \`PPROT\` | 3 | Master (APB4) | Protection: [0] 1 = privileged, [1] 1 = non-secure, [2] 1 = instruction |
| \`PREADY\` | 1 | Slave | High when the slave can complete the transfer; low inserts wait states |
| \`PRDATA\` | up to 32 | Slave | Read data, valid when the read completes |
| \`PSLVERR\` | 1 | Slave | Error response, qualified by the final access cycle |

There is no \`PENCODE\` signal in APB. Direction is carried by \`PWRITE\`, selection by \`PSEL\`, and phase by \`PENABLE\`. There is also no \`PENABLE\`-encoded burst or beat type: every APB transfer is a single read or write beat.

### The two APB phases

An APB transfer has two phases that always occur in order:

1. **Setup phase** - one clock cycle. The master asserts \`PSEL\`, deasserts \`PENABLE\`, and drives a stable \`PADDR\`, \`PWRITE\`, \`PWDATA\` (for writes), \`PSTRB\` and \`PPROT\`. Slaves decode the address and prepare for the access.
2. **Access phase** - starts on the next cycle when the master asserts \`PENABLE\` while keeping \`PSEL\` high. The transfer completes on the first rising clock edge at the end of an access cycle where \`PREADY\` is high. During this completing cycle, a read slave must present valid \`PRDATA\` (unless it signals an error) and both reads and writes must present a valid \`PSLVERR\`.

~~~text
Cycle           T0 (setup)     T1 (access)     T2 (access)     T3 (access)      T4
PCLK            __|--|__|--|__|--|__|--|__|--|__|--|__|--|__|--|__
PSEL            _________________________/""""""""""""""""""""""""\_______
PENABLE         _____________________________________/""""""""""""""\_______
PADDR/PWRITE    ========== valid and stable =============================
PWDATA (write)  ========== valid and stable =============================
PREADY          _________________________/"""\_____________/""""""""""""\
                                         ^ sample: wait     ^ sample: complete
PRDATA (read)   .............................................============
PSLVERR         _____________________________________________====(if err)====
                  ^ T0->T1 always setup->access
                            T1: PREADY low => wait state
                                   T2: PREADY low => another wait state
                                                 T3: PREADY high => transfer completes
~~~

In the figure, the setup phase is T0, access begins at T1, \`PREADY\` is low for two access cycles (T1, T2) and high in T3. The master must hold \`PSEL\`, \`PENABLE\`, \`PADDR\`, \`PWRITE\`, \`PWDATA\`, \`PSTRB\` and \`PPROT\` stable from setup through completion. The slave must keep \`PREADY\` low while it needs more time and may assert \`PSLVERR\` only in the completing cycle.

> **Quick check:** A master asserts \`PENABLE\` in the same cycle as \`PSEL\` and raises \`PREADY\` immediately. Is that a legal APB transfer? **Answer:** No. \`PENABLE\` must be low for the one-cycle setup phase and may only be high in the following access phase. Asserting both in the same cycle violates the protocol even if the data looks correct.

### ADDRESS stability and back-to-back transfers

After the completing edge, the master has two choices: return to idle (\`PSEL\` = 0, \`PENABLE\` = 0), or start the next transfer by keeping \`PSEL\` high (possibly to the same slave) and driving \`PENABLE\` low for the new one-cycle setup phase. There is never a transfer with \`PENABLE\` staying high across the boundary between two transfers: \`PENABLE\` must fall for the next setup phase, so a single slave cannot accept back-to-back APB transfers in consecutive cycles.

~~~text
Cycle              T0         T1         T2         T3         T4
PSEL               ___/""""""""""""""""""""""""""""""""""""""""""\___
PENABLE            ___________/""""""""""\_________/""""""""""\_______
Transfer A                    setup | access |  (done)
Transfer B                                      setup | access |  (done)
~~~

A master that starts transfer B immediately after transfer A therefore spends one cycle in the new setup phase before raising \`PENABLE\` again. This behaviour is a frequent source of scoreboard or monitor bugs: a monitor must sample only on completing access edges, not once per time \`PSEL\` is high.

### PREADY wait states and PSLVERR errors

\`PREADY\` is sampled only during the access phase. If it is low in an access cycle, that cycle is a wait state: the master keeps every other signal stable and stays in the access phase for the next cycle. If \`PREADY\` is high when \`PSEL\` and \`PENABLE\` are high at a rising clock edge, the transfer completes at that edge. A slave may tie \`PREADY\` high for zero-wait-state behaviour, or drive it from a counter or state machine for a fixed or variable number of waits.

\`PSLVERR\` is also sampled only in the completing cycle. When high at that edge, the transfer ended with an error: for a read, \`PRDATA\` is not valid; for a write, the master cannot assume the write completed as intended. A slave must never let \`PSLVERR\` change the protocol state machine; an error is still a completed access, not an abort with \`PREADY\` stuck low. Typical causes of \`PSLVERR\` are an unmapped address, an unaligned access to a register block, a write to a read-only register, or a protection violation reported by a peripheral.

~~~systemverilog
// Slave-side combinational error indication: only valid in the final access cycle.
assign pslverr = psel && penable && pready && addr_unmapped;
~~~

Because \`PREADY\` may be low for several cycles, a combinational \`pslverr\` expression should include \`pready\` so that the error is only signalled when the transfer actually completes.

### APB4 PSTRB and PPROT

\`PSTRB\` turns APB4 into a byte-lane bus: on a write, \`PSTRB[n]\` = 1 updates byte \`PWDATA[8n+7:8n]\` and \`PSTRB[n]\` = 0 leaves that byte in the addressed register unchanged. On reads, the master must drive \`PSTRB\` to zero. Partial-word writes (one byte or a halfword) are covered by the same mechanism: assert only the strobes for the bytes you intend to change.

\`PPROT\` carries access attributes from the master to the slave. The three bits distinguish privileged from normal accesses, non-secure from secure accesses, and instruction fetches from data accesses. Slaves that implement security or privilege checks use \`PPROT\` to decide whether to complete the access normally or respond with \`PSLVERR\`; in the testbench you must cover the protected combinations, not only \`3'b000\`.

> **Quick check:** On a write with \`PSTRB = 4'b0011\`, which bytes of a 32-bit register may the slave update? **Answer:** Bytes 0 and 1 (\`PWDATA[7:0]\` and \`PWDATA[15:8]\`); bytes 2 and 3 must remain unchanged.

## An APB4 register slave

The following synthesizable slave implements four 32-bit registers with word-aligned decoding, byte strobes, an unmapped-address error and zero wait states. Read the timing carefully: the write updates registers at the rising edge that ends the completing access cycle, which is exactly the edge where \`PSEL\`, \`PENABLE\` and \`PREADY\` are all high.

~~~systemverilog
module apb_regs #(
  parameter int NREGS = 4
) (
  input  logic        pclk,
  input  logic        presetn,
  input  logic        psel,
  input  logic        penable,
  input  logic        pwrite,
  input  logic [5:0]  paddr,
  input  logic [31:0] pwdata,
  input  logic [3:0]  pstrb,
  output logic [31:0] prdata,
  output logic        pready,
  output logic        pslverr
);
  localparam int AW = $clog2(NREGS);
  logic [31:0] regs [NREGS];

  logic         access;
  logic         mapped;
  logic [AW-1:0] idx;

  assign access  = psel && penable;
  assign mapped  = (paddr[5:2] < NREGS) && (paddr[1:0] == 2'b00);
  assign idx     = paddr[AW+1:2];
  assign pready  = 1'b1;                      // zero wait states; replace with state for waits
  assign pslverr = access && pready && !mapped;

  always_comb begin
    prdata = 32'h0;
    if (access && !pwrite && mapped)
      prdata = regs[idx];
  end

  always_ff @(posedge pclk or negedge presetn) begin
    if (!presetn) begin
      for (int i = 0; i < NREGS; i++) regs[i] <= 32'h0;
    end else if (access && pwrite && mapped) begin
      if (pstrb[0]) regs[idx][7:0]   <= pwdata[7:0];
      if (pstrb[1]) regs[idx][15:8]  <= pwdata[15:8];
      if (pstrb[2]) regs[idx][23:16] <= pwdata[23:16];
      if (pstrb[3]) regs[idx][31:24] <= pwdata[31:24];
    end
  end
endmodule
~~~

Points worth copying into your own testbench plan:

- **Decode once, use everywhere.** \`mapped\` combines range and alignment checks; a write to an unmapped address does not modify any register and returns \`PSLVERR\` on both reads and writes.
- **Writes only on completion.** The \`always_ff\` condition includes \`access\` (which already includes \`penable\`) and \`mapped\`; with \`pready\` tied high the completing edge is the first access edge. If you add wait states, include \`pready\` in the write-enable condition so the write happens only on the completing edge.
- **Read data only when addressed.** \`prdata\` is zero outside valid reads; during the setup phase it is not required, and it is sampled only in the completing access cycle.
- **Error is not an abort.** \`pslverr\` asserts alongside \`pready\`; the master sees a completed transfer with error status.

To add wait states, register a small counter loaded during setup and have \`pready\` high when the counter reaches zero. Do not drive \`pready\` high for one access cycle and low on the next unless the protocol allows another transfer to start - \`PREADY\` is only sampled in access, and the master is not allowed to complete based on a guess.

## An APB master BFM and monitor

A reusable APB master should drive on clocking-block outputs and sample on clocking-block inputs. This interface separates master and slave views and keeps race-free timing:

~~~systemverilog
interface apb_if (input logic pclk, input logic presetn);
  logic [31:0] paddr, pwdata, prdata;
  logic        psel, penable, pwrite, pready, pslverr;
  logic [3:0]  pstrb;
  logic [2:0]  pprot;

  clocking mcb @(posedge pclk);
    default input #1step output #1;
    output paddr, pwdata, psel, penable, pwrite, pstrb, pprot;
    input  prdata, pready, pslverr;
  endclocking

  modport master (clocking mcb, input presetn);
  modport slave  (input pclk, presetn, psel, penable, pwrite, paddr, pwdata, pstrb, pprot,
                  output prdata, pready, pslverr);
endinterface
~~~

### Master write task

~~~systemverilog
class apb_master;
  virtual apb_if vif;

  function new(virtual apb_if vif);
    this.vif = vif;
  endfunction

  // Write with byte strobes; returns the sampled PSLVERR from the completing edge.
  task automatic write(
    input  bit [31:0] addr,
    input  bit [31:0] data,
    input  bit [3:0]  strb,
    input  bit [2:0]  prot,
    output bit        slverr
  );
    @(vif.mcb);                             // setup phase begins
    vif.mcb.psel    <= 1'b1;
    vif.mcb.penable <= 1'b0;
    vif.mcb.pwrite  <= 1'b1;
    vif.mcb.paddr   <= addr;
    vif.mcb.pwdata  <= data;
    vif.mcb.pstrb   <= strb;
    vif.mcb.pprot   <= prot;

    @(vif.mcb);                             // access phase begins
    vif.mcb.penable <= 1'b1;

    do @(vif.mcb); while (!vif.mcb.pready); // wait states extend this loop
    slverr = vif.mcb.pslverr;

    vif.mcb.psel    <= 1'b0;                // return to idle (or start next setup phase)
    vif.mcb.penable <= 1'b0;
    vif.mcb.pwrite  <= 1'b0;
    vif.mcb.pstrb   <= 4'h0;
  endtask

  task automatic read(
    input  bit [31:0] addr,
    output bit [31:0] data,
    output bit        slverr
  );
    @(vif.mcb);
    vif.mcb.psel    <= 1'b1;
    vif.mcb.penable <= 1'b0;
    vif.mcb.pwrite  <= 1'b0;
    vif.mcb.paddr   <= addr;
    vif.mcb.pstrb   <= 4'h0;                // must be zero for reads
    vif.mcb.pprot   <= 3'b000;

    @(vif.mcb);
    vif.mcb.penable <= 1'b1;

    do @(vif.mcb); while (!vif.mcb.pready);
    data   = vif.mcb.prdata;
    slverr = vif.mcb.pslverr;

    vif.mcb.psel    <= 1'b0;
    vif.mcb.penable <= 1'b0;
  endtask
endclass
~~~

With a zero-wait slave, each task takes two clock edges after it starts: one edge to launch the setup phase and one to launch the access phase, then the following edge samples \`PREADY\` high and completes. Do not deassert \`psel\` before the completing edge; doing so turns the transfer into an aborted access and a checker should flag it.

### Sampling completed APB transfers

The monitor below samples only in the completing access cycle and builds one transaction per completed transfer. It is deliberately independent of the master BFM so that it can check any DUT master.

~~~systemverilog
class apb_txn extends uvm_sequence_item;
  rand bit [31:0] addr;
  rand bit [31:0] wdata;
  rand bit [31:0] rdata;
  rand bit        write;
  rand bit [3:0]  strb;
  rand bit [2:0]  prot;
  rand bit        slverr;
  \`uvm_object_utils_begin(apb_txn)
    \`uvm_field_int(addr, UVM_ALL_ON)
    \`uvm_field_int(wdata, UVM_ALL_ON)
    \`uvm_field_int(rdata, UVM_ALL_ON)
    \`uvm_field_int(write, UVM_ALL_ON)
    \`uvm_field_int(strb, UVM_ALL_ON)
    \`uvm_field_int(prot, UVM_ALL_ON)
    \`uvm_field_int(slverr, UVM_ALL_ON)
  \`uvm_object_utils_end
  function new(string name = "apb_txn"); super.new(name); endfunction
endclass

module apb_monitor (apb_if vif, uvm_analysis_port #(apb_txn) ap);
  // Count wait states in the current access phase for coverage and timeout checks.
  int unsigned waits;

  always @(posedge vif.pclk) begin
    if (!vif.presetn) begin
      waits <= 0;
    end else if (vif.psel && vif.penable) begin
      if (!vif.pready) begin
        waits <= waits + 1;
      end else begin
        apb_txn t = new();
        t.addr   = vif.paddr;
        t.write  = vif.pwrite;
        t.wdata  = vif.pwdata;
        t.rdata  = vif.prdata;
        t.strb   = vif.pstrb;
        t.prot   = vif.pprot;
        t.slverr = vif.pslverr;
        ap.write(t);
        waits <= 0;
      end
    end else begin
      waits <= 0;
    end
  end
endmodule
~~~

This monitor samples raw interface signals in the Active region of the clock edge. Because the master drives through clocking-block outputs with a #1 skew and the slave updates only at clock edges, the values read here are the stable values from the cycle that just ended - the same values the protocol samples at this edge.

## APB protocol assertions

Assertions turn the protocol rules into failures at the exact cycle of a violation. The properties below live in an interface (or a bind file) and are disabled during reset:

~~~systemverilog
property p_apb_setup_then_access;
  @(posedge pclk) disable iff (!presetn)
  psel && !penable |=> psel && penable;
endproperty

property p_apb_enable_requires_select;
  @(posedge pclk) disable iff (!presetn)
  penable |-> psel;
endproperty

property p_apb_enable_rise_after_setup;
  @(posedge pclk) disable iff (!presetn)
  $rose(penable) |-> $past(psel && !penable);
endproperty

property p_apb_stable_until_complete;
  @(posedge pclk) disable iff (!presetn)
  psel && penable && !pready |=> $stable({psel, penable, paddr, pwrite, pwdata, pstrb, pprot});
endproperty

property p_apb_pslverr_last_cycle;
  @(posedge pclk) disable iff (!presetn)
  pslverr |-> (psel && penable && pready);
endproperty

property p_apb_pstrb_zero_on_read;
  @(posedge pclk) disable iff (!presetn)
  psel && penable && !pwrite |-> (pstrb == 4'h0);
endproperty

a_apb_setup_then_access:   assert property (p_apb_setup_then_access);
a_apb_enable_requires_sel: assert property (p_apb_enable_requires_select);
a_apb_enable_after_setup:  assert property (p_apb_enable_rise_after_setup);
a_apb_stable_while_wait:   assert property (p_apb_stable_until_complete);
a_apb_pslverr_last_cycle:  assert property (p_apb_pslverr_last_cycle);
a_apb_pstrb_read_zero:     assert property (p_apb_pstrb_zero_on_read);
~~~

Notes on these properties:

- \`p_apb_setup_then_access\` captures APB's mandatory one-cycle setup: once a slave is selected without \`PENABLE\`, the next cycle must be an access phase for the same transfer. A master that asserts \`PSEL\` and then drops it without ever asserting \`PENABLE\` is non-compliant.
- \`p_apb_stable_until_complete\` is the wait-state stability rule. The antecedent is true when an access cycle ends with \`PREADY\` low; the next cycle must keep all request signals unchanged. When the final wait state resolves, the antecedent is false and the property stops constraining the following setup phase.
- \`p_apb_pslverr_last_cycle\` enforces the recommended slave practice that \`PSLVERR\` is low except in the completing cycle. A slave that drives \`PSLVERR\` as X or 1 outside the final access cycle will trip this property; the protocol samples \`PSLVERR\` only in the completing cycle, so driving it low elsewhere is the clean implementation.
- \`p_apb_pstrb_zero_on_read\` enforces the APB4 read-strobe rule. If your design does not implement APB4 strobes, disable or skip this property with a parameter.

> **Quick check:** Which signal should a property use to qualify a \`PSLVERR\` check so that a wait state cannot cause a false pass or false fail? **Answer:** Only the completing access cycle: \`PSEL && PENABLE && PREADY\` high. Checking \`PSLVERR\` while \`PREADY\` is low would sample a response the protocol ignores.

## AHB-Lite protocol mechanics

AHB-Lite (AMBA 3 AHB-Lite) is a single-master subset of AHB. Removing arbitration and multi-master response types leaves a compact pipelined bus that is still widely used for microcontrollers, boot ROMs, SRAM controllers and low-to-mid-end subsystems.

### AHB-Lite signals

| Signal | Width | Driven by | Purpose |
|---|---|---|---|
| \`HCLK\` | 1 | Clock source | Rising-edge clock |
| \`HRESETn\` | 1 | Reset source | Active-low reset |
| \`HADDR\` | up to 32 | Master | Byte address of the transfer being addressed |
| \`HTRANS\` | 2 | Master | Transfer type: IDLE (00), BUSY (01), NONSEQ (10), SEQ (11) |
| \`HWRITE\` | 1 | Master | 1 = write, 0 = read |
| \`HSIZE\` | 3 | Master | Transfer size: 000 byte, 001 halfword, 010 word, 011 doubleword, ... up to bus width |
| \`HBURST\` | 3 | Master | Burst type: SINGLE, INCR, WRAP4, INCR4, WRAP8, INCR8, WRAP16, INCR16 |
| \`HPROT\` | 4 | Master | Protection: [0] opcode fetch, [1] privileged, [2] bufferable, [3] cacheable |
| \`HSELx\` | 1 per slave | Address decoder | Selects slave x during the address phase; at most one slave is selected |
| \`HWDATA\` | bus width | Master | Write data, driven during the data phase |
| \`HRDATA\` | bus width | Slave | Read data, driven during the data phase |
| \`HREADYOUT\` | 1 | Each slave | Slave ready: high when the slave's data phase is complete |
| \`HREADY\` | 1 | Interconnect | Global ready: the selected slave's \`HREADYOUT\` (or default-slave ready) |
| \`HRESP\` | 1 | Slave | 1 = ERROR, 0 = OKAY in AHB-Lite |

Watch for the details that differ from AXI: AHB-Lite \`HRESP\` is one bit (not two), \`HSIZE\` is three bits, and reset is \`HRESETn\` (active-low), not \`HREADY\` or \`HRESET\`. AHB \`HPROT\` bit order is also different from AXI \`AxPROT\`: HPROT bit 0 is opcode fetch and bit 1 is privileged, whereas AxPROT bit 0 is privileged.

### Address phase and data phase: pipelining

Every AHB-Lite transfer has an **address phase** of one cycle and a **data phase** of one or more cycles. The key feature is that the address phase of the next transfer is issued during the data phase of the current transfer:

~~~text
Cycle             T0             T1             T2             T3
Transfer A        address        data
Transfer B                       address        data (waited)   data (done)
HADDR             0x1000         A: (held)      B: 0x2000      B: 0x2000 (held)
HTRANS            NONSEQ         IDLE/next...   NONSEQ         NONSEQ (held)
HREADY            high           low            low            high
HWDATA/HRDATA     (A read)       A data valid   A data held    A data valid -> completes
~~~

In a zero-wait-state bus, a write proceeds as follows:

1. **Address phase (T0):** the master drives \`HADDR\`, \`HTRANS = NONSEQ\`, \`HWRITE = 1\`, \`HSIZE\`, \`HBURST\` and \`HPROT\`; the decoder asserts \`HSELx\` for the addressed slave. \`HREADY\` is high at the rising edge, so the address is accepted at the end of T0.
2. **Data phase (T1):** the master drives \`HWDATA\` for the write. The slave completes when \`HREADY\` is high at the rising edge at the end of the data phase. Meanwhile, if another transfer is waiting, the master already drives its address on the bus during T1 as well.

For a read, the address phase is identical except \`HWRITE = 0\`; the slave presents \`HRDATA\` during the data phase and the master samples it at the completing edge (\`HREADY\` high). A single transfer with no wait states takes two cycles total (address cycle plus data cycle), but a stream of transfers with no wait states takes one cycle per transfer after the first because each data phase overlaps the next address phase. That is the throughput advantage over APB.

### HTRANS and wait states

| \`HTRANS\` | Encoding | Meaning |
|---|---|---|
| \`IDLE\` | 2'b00 | No transfer requested; slaves ignore the address phase |
| \`BUSY\` | 2'b01 | Burst is in progress but this beat cannot complete; slaves give a zero-wait OKAY response and no data transfer happens |
| \`NONSEQ\` | 2'b10 | First beat of a burst, or a single transfer |
| \`SEQ\` | 2'b11 | Continuation beat of a burst |

When a slave cannot complete a data phase, it drives \`HREADYOUT\` low. Through the interconnect this appears as \`HREADY\` low, which inserts a wait state in the current data phase. Because the next address phase is already on the bus, \`HREADY\` low also freezes that next address phase:

- The slave must keep \`HRESP\` at OKAY (or the first cycle of ERROR) and hold any read data rules for the extended cycle.
- The master must keep the next transfer's address and control signals (\`HADDR\`, \`HTRANS\`, \`HWRITE\`, \`HSIZE\`, \`HBURST\`, \`HPROT\`) stable, and must keep \`HWDATA\` stable if the extended data phase is a write.
- When \`HREADY\` finally returns high, the extended data phase completes and the next address phase on the bus is accepted at the same rising edge.

\`BUSY\` is often confused with \`IDLE\`. \`IDLE\` means no transfer; \`BUSY\` keeps the current burst alive while inserting a gap between beats (for example while a FIFO refills), and the master must still present the next address of the burst with \`HTRANS = BUSY\`. A slave responds to \`BUSY\` with a zero-wait OKAY and does not write or read data for that cycle.

### Bursts

\`HBURST\` describes how the address progresses across the beats of a burst:

| \`HBURST\` | Encoding | Meaning |
|---|---|---|
| \`SINGLE\` | 3'b000 | One beat |
| \`INCR\` | 3'b001 | Incrementing burst of undefined length; ends with a NONSEQ or IDLE |
| \`WRAP4\` | 3'b010 | 4-beat burst that wraps at a 4-beat boundary |
| \`INCR4\` | 3'b011 | 4-beat incrementing burst |
| \`WRAP8\` | 3'b100 | 8-beat wrapping burst |
| \`INCR8\` | 3'b101 | 8-beat incrementing burst |
| \`WRAP16\` | 3'b110 | 16-beat wrapping burst |
| \`INCR16\` | 3'b111 | 16-beat incrementing burst |

Rules that verification must check:

- **First beat is NONSEQ; subsequent beats are SEQ.** The master signals continuation with \`SEQ\`, possibly inserting \`BUSY\` cycles between beats. Fixed-length bursts (4, 8 or 16 beats) must deliver exactly that many beats.
- **Address increment is the transfer size.** For a word-sized transfer (\`HSIZE = 3'b010\`), each beat advances the address by 4 bytes: \`0x1000, 0x1004, 0x1008, 0x100C\`. The address must be aligned to the transfer size.
- **WRAP bursts wrap within an aligned block.** For a WRAP4 word burst, the wrap block is 4 × 4 = 16 bytes. Starting at \`0x1004\`, the beats are \`0x1004, 0x1008, 0x100C, 0x1000\`: the address wraps at the \`0x1010\` boundary back to \`0x1000\`. Starting at \`0x1000\` would produce \`0x1000, 0x1004, 0x1008, 0x100C\`.
- **Incrementing bursts must not cross a 1KB boundary.** A burst that starts near the end of a 1KB block must be shortened, split, or switched to a non-burst transfer by the master. This rule exists so a slave can decode the burst within one 1KB page.
- **Burst attributes stay constant.** \`HSIZE\`, \`HBURST\`, \`HWRITE\` and \`HPROT\` do not change in the middle of a burst; only \`HADDR\` advances and \`HTRANS\` follows the beat sequence.
- **\`HSIZE\` must not exceed the data bus width.** A 32-bit bus cannot carry a word-longer than 32 bits; a 64-bit transfer on a 32-bit AHB-Lite bus is a protocol error.

> **Quick check:** A WRAP8 burst with \`HSIZE = 3'b010\` (4 bytes) starts at address \`0x2018\`. What are the beat addresses? **Answer:** The wrap block is 8 × 4 = 32 bytes, aligned at \`0x2000\` / \`0x2020\`. Starting at \`0x2018\`, the eight beats are \`0x2018, 0x201C, 0x2000, 0x2004, 0x2008, 0x200C, 0x2010, 0x2014\`.

### ERROR response: the two-cycle rule

AHB-Lite uses a two-cycle ERROR response so that the master has time to cancel or adjust the pipelined next transfer before the error completes:

1. **First error cycle:** the slave drives \`HRESP = 1\` and \`HREADYOUT = 0\`. The current data phase is extended, and the address phase of the next transfer is not accepted at the end of this cycle.
2. **Second error cycle:** the slave drives \`HRESP = 1\` and \`HREADYOUT = 1\`. The error completes at the end of this cycle. Because \`HREADY\` was low in the previous cycle, the master may drive \`HTRANS = IDLE\` for the next address so that the failed operation's follow-on transfer is cancelled.

A slave must not complete an error in a single cycle with \`HRESP = 1\` and \`HREADY = 1\` without a preceding cycle of \`HRESP = 1\`, \`HREADY = 0\`. A master/checker should also flag a slave that drives \`HRESP = 1\` for more than two cycles or drops \`HRESP\` between the two cycles.

~~~systemverilog
// Slave-side two-cycle ERROR response, sketched as two registered states.
// error_start (first cycle): HRESP=1, HREADYOUT=0
// error_end   (second cycle): HRESP=1, HREADYOUT=1
logic error_start, error_end;
always_ff @(posedge hclk or negedge hresetn) begin
  if (!hresetn) begin
    error_start <= 1'b0;
    error_end   <= 1'b0;
  end else begin
    error_end   <= error_start && hready;      // second cycle ends at the next accepted edge
    error_start <= error_end;                  // placeholder: replace with your error condition
  end
end
~~~

The sketch is intentionally structural: the exact condition that triggers the error comes from the slave (unmapped address, write to read-only register, illegal size, and so on). The important protocol behaviour is the pair of cycles: \`HRESP\` stays high for both cycles, \`HREADY\` is low in the first and high in the second.

## AHB-Lite monitor and assertions

### A pipelined monitor

Because the address phase and data phase belong to different transfers, the AHB-Lite monitor must keep one pending transaction and pair it with the data and response from the following phase. It must sample only at rising edges where \`HREADY\` is high: those are the edges where a data phase completes and the next address phase is accepted.

~~~systemverilog
class ahb_txn extends uvm_sequence_item;
  rand bit [31:0] addr;
  rand bit [31:0] data;
  rand bit        write;
  rand bit [2:0]  size;
  rand bit [2:0]  burst;
  rand bit [1:0]  trans;
  rand bit        error;
  \`uvm_object_utils(ahb_txn)
  function new(string name = "ahb_txn"); super.new(name); endfunction
endclass

module ahb_lite_monitor (
  input logic hclk, hresetn,
  input logic [31:0] haddr, hrdata, hwdata,
  input logic [1:0] htrans,
  input logic hwrite, hready, hresp,
  input logic [2:0] hsize, hburst,
  uvm_analysis_port #(ahb_txn) ap
);
  ahb_txn pending;
  bit     has_pending;

  always @(posedge hclk) begin
    if (!hresetn) begin
      has_pending <= 1'b0;
    end else if (hready) begin
      // 1. The data phase that just ended completes at this edge.
      if (has_pending) begin
        pending.data  = pending.write ? hwdata : hrdata;
        pending.error = hresp;
        ap.write(pending);
        has_pending = 1'b0;
      end
      // 2. At the same edge, the address phase now on the bus is accepted.
      if (htrans == 2'b10 || htrans == 2'b11) begin   // NONSEQ or SEQ
        pending        = new();
        pending.addr   = haddr;
        pending.write  = hwrite;
        pending.size   = hsize;
        pending.burst  = hburst;
        pending.trans  = htrans;
        pending.data   = 32'h0;
        pending.error  = 1'b0;
        has_pending    = 1'b1;
      end
    end
  end
endmodule
~~~

Three things to notice:

- **Order matters.** At an edge where \`HREADY\` is high and a new transfer is being pipelined in, the old data phase completes and the new address phase is accepted at the *same* edge. The monitor completes \`pending\` using \`HWDATA\`/\`HRDATA\` from the cycle that just ended and then captures the new \`HADDR\`/\`HTRANS\`/\`HWRITE\` for the next cycle. Reversing the two steps would pair data with the wrong address.
- **Wait states do nothing.** When \`HREADY\` is low, neither a data phase completes nor an address phase is accepted, so the \`else if (hready)\` branch is skipped and \`pending\` is held. This matches the protocol exactly.
- **ERROR completion still produces a transaction.** When the second error cycle ends with \`HREADY\` high and \`HRESP\` high, \`pending\` completes with \`error = 1\` and \`data\` ignored. The scoreboard can then decide whether an error was expected.

### AHB-Lite protocol assertions

~~~systemverilog
property p_ahb_addr_control_stable_during_wait;
  @(posedge hclk) disable iff (!hresetn)
  !hready |=> $stable({haddr, htrans, hwrite, hsize, hburst, hprot});
endproperty

property p_ahb_error_two_cycle;
  @(posedge hclk) disable iff (!hresetn)
  hresp && !hready |=> hresp && hready;
endproperty

property p_ahb_no_error_without_cycle;
  @(posedge hclk) disable iff (!hresetn)
  hresp && hready |-> $past(hresp && !hready);
endproperty

property p_ahb_seq_continues_burst;
  @(posedge hclk) disable iff (!hresetn)
  htrans == 2'b11 |-> $past(htrans inside {2'b10, 2'b11, 2'b01});
endproperty

property p_ahb_busy_gives_okay;
  @(posedge hclk) disable iff (!hresetn)
  htrans == 2'b01 && hready |-> (hresp == 1'b0);
endproperty

a_ahb_stable_wait:    assert property (p_ahb_addr_control_stable_during_wait);
a_ahb_error_two_cycle: assert property (p_ahb_error_two_cycle);
a_ahb_error_second:   assert property (p_ahb_no_error_without_cycle);
a_ahb_seq_after_beat: assert property (p_ahb_seq_continues_burst);
a_ahb_busy_okay:      assert property (p_ahb_busy_gives_okay);
~~~

A few cautions on these properties:

- \`p_ahb_addr_control_stable_during_wait\` assumes the standard AHB rule that the master holds the next address and control stable while \`HREADY\` is low. If your master model has a documented exception (for example, deliberately cancelling a next transfer during an ERROR cycle), refine the antecedent with \`!hresp\` or a protocol-state condition rather than deleting the property.
- \`p_ahb_error_two_cycle\` and \`p_ahb_no_error_without_cycle\` together encode the two-cycle ERROR response. They also catch a stuck-high \`HRESP\` beyond the two cycles because \`hresp && !hready\` after a completing error cycle has no valid successor under the first property? Actually a third error cycle with \`hresp && hready\` would violate \`p_ahb_no_error_without_cycle\` only if its past was not \`hresp && !hready\`; add a dedicated "error must be last cycle" check if your slave can produce back-to-back errors.
- \`p_ahb_seq_continues_burst\` is a simplified burst-continuity check: \`SEQ\` must follow a valid part of a burst, not an \`IDLE\`. Full AHB checkers also track \`HBURST\` beat counts (4/8/16) and \`HWRITE\`/\`HSIZE\`/\`HBURST\` stability across the burst.
- \`p_ahb_busy_gives_okay\` checks that a \`BUSY\` beat does not receive an error; depending on the exact AHB-Lite revision and slave, this is a useful invariant for zero-wait slaves.
- Byte-lane data checks belong in the scoreboard, not in protocol assertions: \`HWDATA\` on a write must equal the expected bytes for the addressed lanes during the data phase, and read data must match the reference model.

> **Quick check:** In the monitor above, at a rising edge where \`HREADY\` is high and \`HTRANS\` on the bus is \`SEQ\`, which transfer's data is being sampled: the one whose address was accepted last time, or the one whose address is on the bus now? **Answer:** The data on the bus belongs to the transfer whose address was accepted at the previous \`HREADY\`-high edge. The \`SEQ\` address on the bus now is accepted at this edge for its own data phase in the following cycle.

## Functional coverage for APB and AHB-Lite

Protocol assertions catch illegal cycles; coverage proves you exercised the legal ones you care about. Sample coverage at the same points where the monitor creates completed transactions so that bins reflect real protocol transfers, not idle clocks.

### APB4 covergroup

~~~systemverilog
covergroup apb_cg with function sample(
  bit write, bit [3:0] strb, bit [2:0] prot,
  int unsigned waits, bit slverr, bit [1:0] wait_bucket
);
  option.per_instance = 1;

  cp_dir: coverpoint write { bins rd = {0}; bins wr = {1}; }

  cp_resp: coverpoint slverr { bins okay = {0}; bins error = {1}; }

  cp_wait: coverpoint waits {
    bins zero  = {0};
    bins one   = {1};
    bins short = {[2:3]};
    bins long  = {[4:$]};
  }

  cp_strb: coverpoint strb iff (write) {
    bins full   = {4'hF};
    bins byte0  = {4'h1};
    bins byte1  = {4'h2};
    bins byte2  = {4'h4};
    bins byte3  = {4'h8};
    bins low16  = {4'h3};
    bins high16 = {4'hC};
    bins zero   = {4'h0};
  }

  cp_prot: coverpoint prot {
    bins normal_data    = {3'b000};
    bins priv_data      = {3'b001};
    bins nonsec_data    = {3'b010};
    bins nonsec_priv    = {3'b011};
    bins instr_fetch    = {3'b100};
    bins other          = default;
  }

  x_dir_resp:  cross cp_dir, cp_resp;
  x_dir_wait:  cross cp_dir, cp_wait;
  x_wr_strb:   cross cp_dir, cp_strb;
endgroup
~~~

A few notes on the APB covergroup:

- **Sample once per completed transfer.** In the monitor's completing-cycle branch, compute \`waits\` as the number of access cycles with \`PREADY\` low in that transfer and call \`apb_cg.sample(...)\` there.
- Each explicit bin must cover a distinct value set: \`normal_data\` is \`3'b000\` (PPROT[1] = 0 means secure, so do not label that bit pattern "non-secure"), \`priv_data\` is \`3'b001\`, \`nonsec_data\` is \`3'b010\`, and so on. Every value belongs to exactly one explicit or default bin. Adjust the list to the attribute combinations your DUT implements.
- Crosses matter. Hitting \`read\` and \`error\` separately does not prove the DUT handled a read error; \`x_dir_resp\` does. Likewise, \`x_wr_strb\` forces byte-strobe coverage for every direction combination that is legal, and \`x_dir_wait\` forces wait states in both reads and writes.
- Keep the number of wait-state bins small (0, 1, 2-3, 4+) so the bins close quickly; add a separate bin or an assertion for the maximum wait count your slave is specified to support.

### AHB-Lite covergroup

~~~systemverilog
covergroup ahb_cg with function sample(
  bit write, bit [2:0] size, bit [2:0] burst, bit [1:0] trans,
  int unsigned waits, bit error
);
  option.per_instance = 1;

  cp_dir:   coverpoint write { bins rd = {0}; bins wr = {1}; }
  cp_size:  coverpoint size {
    bins byte_w = {3'b000};
    bins half_w = {3'b001};
    bins word_w = {3'b010};
  }
  cp_burst: coverpoint burst {
    bins single = {3'b000};
    bins incr   = {3'b001};
    bins wrap4  = {3'b010};
    bins incr4  = {3'b011};
    bins wrap8  = {3'b100};
    bins incr8  = {3'b101};
    bins wrap16 = {3'b110};
    bins incr16 = {3'b111};
  }
  cp_trans: coverpoint trans { bins nonseq = {2'b10}; bins seq = {2'b11}; }
  cp_wait:  coverpoint waits {
    bins none = {0};
    bins one  = {1};
    bins few  = {[2:3]};
    bins many = {[4:$]};
  }
  cp_resp:  coverpoint error { bins okay = {0}; bins error = {1}; }

  x_dir_size:  cross cp_dir, cp_size;
  x_dir_resp:  cross cp_dir, cp_resp;
  x_dir_burst: cross cp_dir, cp_burst {
    ignore_bins wrap_reads = binsof(cp_dir.rd) && binsof(cp_burst) intersect {3'b010, 3'b100, 3'b110};
  }
endgroup
~~~

Design the AHB covergroup around what the slave or master must handle. For an SRAM-like slave, burst coverage (all INCR and WRAP lengths for reads and writes, including wrapping and the 1KB boundary) matters more than protection combinations. For a bus bridge, cross the error response with direction and burst type. The \`waits\` counter is the number of data-phase cycles with \`HREADY\` low before the completing edge; collect it per transfer in the monitor, not per address phase.

Coverage closure is directed by holes: if \`x_dir_resp\` shows write errors were never generated, add a test that writes to an unmapped address; if \`wrap8\` never hits with halfword size, constrain the master BFM to issue that combination; if \`cp_wait.long\` is empty, add a slave mode that stalls for many cycles until the maximum allowed is reached.

## Common beginner mistakes

1. **Inventing a \`PENCODE\` or \`PENABLE\`-encoded transfer type for APB.** APB has no \`PENCODE\`; use \`PWRITE\` for direction and the \`PSEL\`/\`PENABLE\` phases for timing. There are no bursts or beats to encode.
2. **Asserting \`PENABLE\` in the setup cycle.** A transfer started with \`PSEL = 1\` and \`PENABLE = 1\` in the same cycle skips the mandatory setup phase and is a protocol violation. Always drive \`PENABLE = 0\` for one cycle, then \`PENABLE = 1\`.
3. **Changing \`PADDR\` or \`PWDATA\` during wait states.** When \`PREADY\` is low, the master must hold the request stable. Use a stability assertion such as \`p_apb_stable_until_complete\`; the bug usually appears when a BFM advances its transaction queue on every clock instead of waiting for \`PREADY\`.
4. **Sampling \`PSLVERR\` or \`PRDATA\` without \`PREADY\`.** The error response and read data are only meaningful in the completing access cycle. A slave that asserts \`PSLVERR\` early or a master that samples it on a wait cycle gets the wrong result.
5. **Reading the AHB-Lite \`HRESP\` as two bits or ignoring its two-cycle rule.** AHB-Lite \`HRESP\` is one bit in the standard single-master subset; ERROR is signalled over two cycles (first \`HRESP = 1, HREADY = 0\`, then \`HRESP = 1, HREADY = 1\`). Confusing this with AXI \`RRESP\`/\`BRESP\` or with full AHB's 2-bit response produces wrong checkers and missed errors.
6. **Treating \`HREADY\` as a signal that only affects the data phase.** \`HREADY\` low extends the data phase and stalls acceptance of the pipelined next address. Monitors that capture a new address on every rising edge regardless of \`HREADY\` will duplicate or mis-pair transactions during wait states.
7. **Forgetting that AHB write data belongs to the data phase while the address is already on the bus during that same cycle.** The address for transfer N is driven in the cycle before its data phase; if you drive \`HWDATA\` with the address in the address phase, you are one cycle early and will corrupt the previous transfer's write data.
8. **Breaking burst rules: changing \`HSIZE\` or \`HWRITE\` mid-burst, forgetting WRAP address wrap, or letting an INCR burst cross a 1KB boundary.** Generate bursts in the BFM with explicit beat counters and a wrap calculation; write checkers that compare each \`SEQ\` beat's address with the expected progression.
9. **Using \`IDLE\` inside a burst where \`BUSY\` is required.** \`IDLE\` terminates a burst; \`BUSY\` preserves it while inserting a gap. A master that wants to pause mid-burst must drive \`BUSY\` with the next beat's address.
10. **Letting the monitor sample APB transfers on setup cycles or on every \`PSEL\` cycle.** Only the completing access edge (\`PSEL && PENABLE && PREADY\`) represents one transfer. Sampling earlier creates phantom transactions and breaks scoreboards and coverage counts.

## Practice exercises

### Exercise 1 - APB4 register slave with wait states

Extend the \`apb_regs\` slave so that each access can take 0, 1 or 2 wait states, selectable by a 2-bit input \`wait_sel\` (sampled when the setup phase is seen). Write a directed test that performs a write of \`32'hA5A5_5A5A\` with \`PSTRB = 4'b0101\`, reads the register back, and checks both the byte-enable result and the number of wait states observed. Confirm that the write updates the register only in the completing access cycle.

**Hint:** Use a 2-bit counter loaded during setup (\`psel && !penable\`) and decrement it while \`psel && penable && !pready\`; gate the write enable with \`psel && penable && pready\`.

**Solution:** Keep a state flop \`waiting\` and a counter \`cnt\`. During setup, load \`cnt <= wait_sel\` and clear the "done" state. During access, \`pready\` is high when the counter is zero; while it is non-zero drive \`pready = 0\` and decrement on each access edge. Crucially, the register-write condition includes \`pready\`, so the first write happens when the transfer actually completes:

~~~systemverilog
module apb_regs_ws #(parameter int NREGS = 4) (
  input  logic        pclk, presetn,
  input  logic        psel, penable, pwrite,
  input  logic [5:0]  paddr,
  input  logic [31:0] pwdata,
  input  logic [3:0]  pstrb,
  input  logic [1:0]  wait_sel,
  output logic [31:0] prdata,
  output logic        pready, pslverr
);
  localparam int AW = $clog2(NREGS);
  logic [31:0] regs [NREGS];
  logic [1:0]  wait_cnt;
  logic        in_wait;

  logic access, mapped;
  assign access = psel && penable;
  assign mapped = (paddr[5:2] < NREGS) && (paddr[1:0] == 2'b00);
  assign pready  = access && (wait_cnt == 2'd0);
  assign pslverr = pready && !mapped;

  always_comb begin
    prdata = 32'h0;
    if (access && !pwrite && mapped)
      prdata = regs[paddr[AW+1:2]];
  end

  always_ff @(posedge pclk or negedge presetn) begin
    if (!presetn) begin
      for (int i = 0; i < NREGS; i++) regs[i] <= 32'h0;
      wait_cnt <= 2'd0;
    end else begin
      if (psel && !penable)                 // setup phase: latch the wait count
        wait_cnt <= wait_sel;
      else if (access && (wait_cnt != 2'd0))
        wait_cnt <= wait_cnt - 2'd1;
      if (pready && pwrite && mapped) begin
        if (pstrb[0]) regs[paddr[AW+1:2]][7:0]   <= pwdata[7:0];
        if (pstrb[1]) regs[paddr[AW+1:2]][15:8]  <= pwdata[15:8];
        if (pstrb[2]) regs[paddr[AW+1:2]][23:16] <= pwdata[23:16];
        if (pstrb[3]) regs[paddr[AW+1:2]][31:24] <= pwdata[31:24];
      end
    end
  end
endmodule
~~~

In the testbench, issue the partial write with \`apb_master::write(addr, 32'hA5A5_5A5A, 4'b0101, 3'b000, err)\`, set \`wait_sel\` to 0, 1 and 2 across separate transfers, and read back with \`read\`. The expected register value after the partial write is \`32'h00A5_005A\` from a reset value of 0 (bytes 0 and 2 updated). The monitor should report 0, 1 and 2 wait cycles respectively, and the assertion that \`PSLVERR\` is only high on a completing cycle should stay quiet.

### Exercise 2 - Catch three APB master bugs with assertions

A testbench BFM is suspected of three bugs: (a) raising \`PENABLE\` in the same cycle as \`PSEL\` on every other transfer; (b) changing \`PADDR\` while \`PREADY\` is low; (c) driving non-zero \`PSTRB\` during reads. Bind the APB assertion interface to the bus and prove that each bug produces at least one assertion failure.

**Hint:** Bind the SVA properties from the lesson to \`apb_if\` and run a tiny test per bug with assertion failures counted (most simulators print a failure message; you can also add \`else $error("...");\` to each assertion).

**Solution outline:** Add \`else $error("APB protocol violation: ...");\` to each assert. For (a), a driving sequence that sets \`psel <= 1; penable <= 1;\` in the same setup edge should trip \`a_apb_enable_after_setup\` (\`$rose(penable)\` without \`$past(psel && !penable)\`). For (b), with \`pready\` held low for two access cycles, increment \`paddr\` on the second access edge; then \`a_apb_stable_while_wait\` fails because \`paddr\` is not stable. For (c), issue a read with \`pstrb = 4'b0001\`; \`a_apb_pstrb_read_zero\` fails. Each bug should produce a failure at the first cycle after the offending behaviour, not several cycles later.

### Exercise 3 - AHB-Lite pipelined monitor and scoreboard

Using the pipelined monitor from the lesson, add a scoreboard that predicts the expected data for a small AHB-Lite memory slave. Issue a write to \`0x1000\`, a read from \`0x1000\`, and a WRAP4 write starting at \`0x1004\` with word size. Force one wait state on the read data phase. Check that the monitor outputs exactly four completed transfers with the correct addresses, data and \`error = 0\`, and that the pipelined read returns the value written.

**Hint:** The memory slave updates \`mem[haddr]\` at completing edges (\`HREADY\` high, write data phase), and reads return \`mem[haddr]\` when the address was captured one cycle earlier. Track \`has_pending\` and wait-state counts in the monitor and print each completed transaction.

**Solution outline:** The transactions completed should be: write \`0x1000\` with the data, read \`0x1000\` returning that data, then the four WRAP4 writes at \`0x1004, 0x1008, 0x100C, 0x1000\`. The last WRAP4 beat overwrites \`0x1000\`, so a follow-up read checks the wrap effect. During the read's wait state, \`HREADY\` is low for one cycle: the monitor must not complete the read or accept the next address at that edge. Verify that the address of the next transfer remains stable and that exactly one read transaction is emitted. Also verify that \`a_ahb_error_two_cycle\` stays quiet because no error was generated.

### Exercise 4 - Close the APB and AHB coverage holes

Add the APB and AHB covergroups to a testbench with one APB slave and one AHB-Lite memory slave. Write three tests: (1) APB read/write sweep with all strobe patterns and both wait-state settings; (2) AHB-Lite burst sweep across all four INCR lengths and all three WRAP lengths for reads and writes; (3) error injection on both buses (unmapped APB access, unmapped AHB access). Print the coverage report, identify the remaining holes, and add directed stimulus or constraints to close them.

**Hint:** For the APB slave, remember that \`wait_sel\` is sampled at setup; change it only between transfers. For AHB, a burst generator should compute each beat address with the INCR/WRAP rule and keep \`HSIZE\` constant for the burst. For AHB errors, the slave must produce two-cycle ERROR responses.

**Solution outline:** Sample the APB covergroup in the APB monitor's completing branch, passing \`waits\` and \`slverr\`. Sample the AHB covergroup when \`pending\` completes, passing the collected wait count and \`hresp\`. Typical remaining holes after the first pass: APB read errors, APB long waits, byte-strobe writes in the high16/low16 combinations, AHB error crosses with reads/writes, and 16-beat INCR/WRAP bursts. Add directed tests for unmapped APB reads (\`PSLVERR\` with \`PREADY = 1\`), a \`wait_sel = 2'd3\`-style long-wait mode if supported, each \`PSTRB\` value, and AHB bursts of length 4, 8 and 16 in both directions. Report the final coverage percentage only after checking that holes are closed with meaningful transfers, not by adding unreachable or ignored bins.

## Summary

- APB4 is a non-pipelined, single-master bus with \`PSEL\`, \`PENABLE\`, \`PWRITE\`, \`PADDR\`, \`PWDATA\`, \`PSTRB\`, \`PPROT\`, \`PREADY\`, \`PRDATA\` and \`PSLVERR\`; there is no \`PENCODE\` signal.
- Every APB transfer has a one-cycle setup phase (\`PSEL = 1\`, \`PENABLE = 0\`) followed by an access phase (\`PSEL = 1\`, \`PENABLE = 1\`) that completes on the first edge where \`PREADY = 1\`.
- During wait states (\`PREADY = 0\`), the master holds the request stable; \`PRDATA\` and \`PSLVERR\` are only meaningful in the completing access cycle; \`PSLVERR\` signals a completed transfer with error.
- APB4 adds byte strobes \`PSTRB\` (zero on reads) and protection attributes \`PPROT\` (privileged, non-secure, instruction).
- A correct APB monitor samples only when \`PSEL && PENABLE && PREADY\`; APB assertions check setup-to-access sequencing, enable qualification, request stability during waits, error qualification and read strobes.
- AHB-Lite is a pipelined single-master bus: each transfer has an address phase (\`HADDR\`, \`HTRANS\`, \`HWRITE\`, \`HSIZE\`, \`HBURST\`, \`HPROT\`, \`HSELx\`) followed by a data phase (\`HWDATA\`/\`HRDATA\`, \`HRESP\`, \`HREADY\`).
- \`HTRANS\` encodes IDLE, BUSY, NONSEQ and SEQ; \`HBURST\` encodes SINGLE, INCR, INCR4/8/16 and WRAP4/8/16; bursts obey size alignment, WRAP boundary wrapping, constant attributes and the 1KB boundary rule.
- \`HREADY\` low extends the data phase and freezes acceptance of the next address phase; the master must hold the next address/control (and write data) stable.
- AHB-Lite \`HRESP\` is one bit; ERROR uses two cycles (first \`HRESP = 1, HREADY = 0\`; second \`HRESP = 1, HREADY = 1\`).
- An AHB-Lite monitor pairs the pending address phase with the data and response completing on a \`HREADY\`-high edge, then captures the next address phase from the same edge.
- Coverage should sample completed transactions and cross direction with response, wait-state buckets, strobes/sizes and burst types so holes drive the next round of stimulus.

## Interview questions & answers

**Q1. What are the APB phases and how many clock cycles does a transfer take with and without wait states?**

**A:** A transfer has a one-cycle setup phase (\`PSEL = 1\`, \`PENABLE = 0\`) and an access phase (\`PSEL = 1\`, \`PENABLE = 1\`). Without wait states (\`PREADY = 1\` during access), it takes two cycles. Each additional cycle with \`PREADY = 0\` in the access phase adds one wait state. Back-to-back transfers still need a new setup cycle between them.

**Q2. What is the difference between APB3 and APB4?**

**A:** APB3 added \`PREADY\` and \`PSLVERR\` to APB2, enabling wait states and error responses. APB4 added \`PSTRB\` for byte-lane write strobes and \`PPROT\` for protection attributes (privileged, non-secure, instruction); APB4 reads require \`PSTRB = 0\`.

**Q3. When is \`PSLVERR\` valid, and how should a slave and master treat an errored write?**

**A:** \`PSLVERR\` is valid only in the last cycle of a transfer, when \`PSEL\`, \`PENABLE\` and \`PREADY\` are all high. For a read, \`PRDATA\` is not valid when \`PSLVERR\` is asserted; for a write, the master cannot assume the write completed correctly and may retry or report an error depending on system policy. The transfer is still a completed access.

**Q4. Why can't an APB slave accept a new transfer in the cycle immediately after completing one without a setup phase?**

**A:** \`PENABLE\` must go low for one cycle (the setup phase) before going high again in the access phase. Keeping \`PENABLE\` high across transfers is a protocol violation, so APB needs at least two cycles per transfer.

**Q5. List the AHB-Lite signals that differ from APB and explain the address and data phases.**

**A:** AHB-Lite adds \`HTRANS\`, \`HSIZE\`, \`HBURST\`, \`HPROT\`, \`HSELx\`, \`HREADY\`/\`HREADYOUT\`, \`HRESP\`, \`HWDATA\`/\`HRDATA\` and pipelining. In the address phase the master presents \`HADDR\`, \`HTRANS\`, \`HWRITE\`, \`HSIZE\`, \`HBURST\` and \`HPROT\`; when \`HREADY\` is high at the edge, the address is accepted. In the following data phase, write data is driven by the master or read data by the slave, and the transfer completes on an edge where \`HREADY\` is high. The next transfer's address phase overlaps the current data phase.

**Q6. What do the four \`HTRANS\` values mean?**

**A:** \`IDLE\` (00) means no transfer; \`BUSY\` (01) keeps a burst in progress while inserting a gap; \`NONSEQ\` (10) starts a burst or a single transfer; \`SEQ\` (11) continues a burst. \`SEQ\` must follow a valid part of the burst, and \`IDLE\` terminates an undefined-length INCR burst.

**Q7. How do AHB-Lite bursts work, and what are the key rules verification must check?**

**A:** The master issues a burst with first beat \`NONSEQ\` and later beats \`SEQ\`; \`HBURST\` selects SINGLE, INCR (undefined length), or fixed 4-, 8- or 16-beat INCR/WRAP bursts. Addresses advance by the transfer size; WRAP bursts wrap at the aligned block boundary; all incrementing bursts must not cross a 1KB boundary; \`HSIZE\` must not exceed the bus width; and \`HSIZE\`, \`HBURST\`, \`HWRITE\`, \`HPROT\` stay constant through the burst. Verification checks beat count, address progression, wrap addresses, alignment, 1KB boundary and attribute stability.

**Q8. What happens when a slave inserts a wait state in AHB-Lite, and what is the master's responsibility?**

**A:** The slave drives \`HREADYOUT\` low (affecting \`HREADY\`), extending the current data phase. The master must hold \`HWDATA\` stable for the extended write data phase and must hold the pipelined next address/control (\`HADDR\`, \`HTRANS\`, \`HWRITE\`, \`HSIZE\`, \`HBURST\`, \`HPROT\`) stable until \`HREADY\` returns high. The monitor must not sample data or accept the next address while \`HREADY\` is low.

**Q9. Describe the AHB-Lite ERROR response and why it is two cycles.**

**A:** In the first cycle the slave drives \`HRESP = 1\` and \`HREADY = 0\`; in the second cycle it drives \`HRESP = 1\` and \`HREADY = 1\`, and the transfer completes with error. The first low-ready cycle gives the master time to cancel or adjust the pipelined next transfer (for example drive \`HTRANS = IDLE\`). A single-cycle error without the first cycle is a protocol violation.

**Q10. How does the AHB-Lite monitor pair addresses with data, and why can't it sample like an APB monitor?**

**A:** AHB-Lite is pipelined: the address accepted at one \`HREADY\`-high edge produces its data phase in the next cycle(s). The monitor keeps one pending transaction, completes it with \`HWDATA\`/\`HRDATA\`/\`HRESP\` at the next \`HREADY\`-high edge, and at that same edge accepts the new address phase on the bus. An APB-style monitor that samples per phase would pair data with the wrong address or create phantom transactions during wait states.

**Q11. How do you verify APB and AHB-Lite beyond protocol assertions?**

**A:** Use a reference model or register model scoreboard to check read/write data, byte strobes and error responses; track completed transactions with monitors; and collect functional coverage for direction, response, wait-state buckets, strobes, sizes, burst types and crosses (with realistic ignore bins). Exercise edge cases: APB partial writes, unmapped accesses and long waits; AHB WRAP bursts, every burst length, 1KB-boundary splits, wait states during different beats and two-cycle errors. Close coverage holes with directed or constrained-random stimulus and rerun with logged seeds.

**Q12. What is the difference between AHB-Lite and full AHB?**

**A:** AHB-Lite is a single-master subset: no bus request/grant arbitration, no split or retry response types, one-bit \`HRESP\`. Full AHB supports multiple masters with an arbiter, 2-bit \`HRESP\` including RETRY and SPLIT, and associated arbitration signals. The address/data phase handshake and burst/size semantics are otherwise the same family of rules.

## References

- Arm, *AMBA APB Protocol Specification* (ARM IHI 0024, covering APB2, APB3 and APB4) - signals, setup/access phases, \`PSTRB\`, \`PPROT\`, \`PREADY\` and \`PSLVERR\` rules.
- Arm, *AMBA 3 AHB-Lite Protocol Specification* (ARM IHI 0033) - AHB-Lite signals, \`HTRANS\`, \`HBURST\`, pipelined transfers, wait states and two-cycle ERROR response.
- Arm, *AMBA 3 AHB Protocol Specification* (ARM IHI 0011) and *AMBA AXI and ACE Protocol Specification* (for comparison with AHB/AXI burst rules).
- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM - Clause 16 (assertions) and Clause 19 (covergroups) for the SVA and coverage examples.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - verification testbenches, monitors and coverage methodology.

Original prose and examples only; no copyrighted specification text is reproduced.`
    ,
    academic: {
      prerequisites: ['systemverilog-basics', 'interfaces-clocking-blocks', 'assertions-sva', 'coverage'],
      outcomes: [
        'List all APB4 signals and trace setup, access, wait states, back-to-back transfers and PSLVERR error completion',
        'Implement and verify a synthesizable APB4 register slave with PSTRB byte strobes and mapped/unmapped error handling',
        'Build a clocking-block APB master BFM and a monitor that samples only completing access cycles',
        'Write SVA properties for APB phase sequencing, wait-state stability, PSLVERR qualification and read strobes',
        'Explain AHB-Lite address and data phase pipelining and the effect of HREADY low on both phases',
        'Decode HTRANS and HBURST values and verify burst address progression, WRAP wrapping and the 1KB boundary rule',
        'Verify the AHB-Lite two-cycle ERROR response and write pipelined monitor and assertion code for it',
        'Build APB and AHB-Lite covergroups with crosses and close coverage holes with directed stimulus'
      ],
      glossary: [
        { term: 'APB setup phase', definition: 'First cycle of an APB transfer where PSEL is high and PENABLE is low, with address, direction, write data and attributes valid and stable.' },
        { term: 'APB access phase', definition: 'Cycle(s) where PSEL and PENABLE are high; the transfer completes at the first rising edge where PREADY is high.' },
        { term: 'PREADY', definition: 'Slave-driven APB signal that extends the access phase with wait states while low and allows transfer completion when high.' },
        { term: 'PSLVERR', definition: 'Slave-driven APB error response, valid only in the completing access cycle when PSEL, PENABLE and PREADY are high.' },
        { term: 'PSTRB', definition: 'APB4 write byte-strobe bus; PSTRB[n] enables PWDATA[8n+7:8n] and must be zero during reads.' },
        { term: 'PPROT', definition: 'APB4 protection attribute bus: privileged, non-secure and instruction/data attributes.' },
        { term: 'HTRANS', definition: 'AHB-Lite transfer type: IDLE (00), BUSY (01), NONSEQ (10) or SEQ (11).' },
        { term: 'HBURST', definition: 'AHB-Lite burst encoding: SINGLE, INCR, WRAP4/INCR4, WRAP8/INCR8, WRAP16/INCR16.' },
        { term: 'HREADY', definition: 'AHB-Lite global ready signal; when low it extends the current data phase and stalls acceptance of the next address phase; high completes the data phase.' },
        { term: 'AHB ERROR response', definition: 'Two-cycle error response: first HRESP=1 with HREADY=0, then HRESP=1 with HREADY=1; other wait-state cycles are not part of the two-cycle sequence.' },
        { term: 'Pipelined monitor', definition: 'AHB-Lite verification component that stores the accepted address phase and pairs it with data and response at the next HREADY-high edge.' },
        { term: '1KB boundary rule', definition: 'AHB requirement that an incrementing burst must not cross a 1KB address boundary, allowing slaves to decode the burst within a page.' }
      ],
      quiz: [
        {
          id: 'amba-apb-ahb-verification-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'In which cycle is an APB transfer considered complete?',
          options: [
            'The first cycle where PSEL is high',
            'The first access cycle where PSEL, PENABLE and PREADY are all high at a rising PCLK edge',
            'Any access cycle where PENABLE is high',
            'The cycle where PSLVERR is high'
          ],
          answer: 1,
          explanation: 'APB completes a transfer at the rising edge of PCLK in an access cycle where PSEL, PENABLE and PREADY are all high. PSEL alone marks only the setup phase, and PSLVERR is sampled only on that completing edge.'
        },
        {
          id: 'amba-apb-ahb-verification-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'An APB4 master reads a register with PSTRB = 4\x27b0001 and PENABLE/PREADY handshake as usual. Which statement is correct?',
          options: [
            'The read updates byte 0 of the register',
            'PSTRB applies only to writes, and the master violates APB4 because PSTRB must be zero during reads',
            'The slave must respond with PSLVERR',
            'PSTRB replaces PRDATA for reads'
          ],
          answer: 1,
          explanation: 'PSTRB is a write byte-strobe bus. APB4 requires the master to drive PSTRB to zero during read transfers; non-zero PSTRB on a read is a protocol violation checked by assertion, not a write operation.'
        },
        {
          id: 'amba-apb-ahb-verification-q3',
          type: 'mcq',
          difficulty: 'advanced',
          question: 'A slave responds on AHB-Lite with HRESP = 1 and HREADY = 1 in a single cycle, with HREADY high in the previous cycle. Why is this wrong?',
          options: [
            'It is legal; AHB-Lite error responses take one cycle',
            'HRESP is 2 bits in AHB-Lite, so a value of 1 only means OKAY',
            'AHB-Lite ERROR takes two cycles: first HRESP = 1 with HREADY = 0, then HRESP = 1 with HREADY = 1',
            'HREADY must be low for three cycles before an error'
          ],
          answer: 2,
          explanation: 'The AHB-Lite ERROR response is two cycles: the first cycle signals error with HREADY low (extending the transfer and giving the master a chance to cancel the next pipelined transfer), and the second cycle asserts HRESP with HREADY high to complete the error.'
        },
        {
          id: 'amba-apb-ahb-verification-q4',
          type: 'true-false',
          difficulty: 'intermediate',
          question: 'During an AHB-Lite wait state (HREADY low), the master must hold the pipelined next address and control signals stable until HREADY returns high.',
          answer: 'True',
          explanation: 'While HREADY is low, the current data phase is extended and the next address phase is not accepted. The master therefore keeps HADDR, HTRANS, HWRITE, HSIZE, HBURST and HPROT stable until HREADY is high, and holds HWDATA stable for an extended write data phase.'
        },
        {
          id: 'amba-apb-ahb-verification-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain how an AHB-Lite monitor pairs an address phase with its data and why HREADY matters. Also name the four HTRANS encodings.',
          answer: 'At a rising edge with HREADY high, the monitor completes the pending data phase using HWDATA/HRDATA and HRESP from the cycle that just ended, then captures the new address phase (HADDR, HTRANS, HWRITE, HSIZE, HBURST) present on the bus at that same edge. When HREADY is low, nothing completes and no new address is accepted, so the monitor waits. HTRANS encodings: IDLE = 00, BUSY = 01, NONSEQ = 10, SEQ = 11.',
          explanation: 'The address accepted at one HREADY-high edge produces its data phase at a later HREADY-high edge (possibly extended by wait states). Reversing completion and capture, or sampling while HREADY is low, mis-pairs pipelined transfers.'
        }
      ],
      labs: [
        {
          id: 'amba-apb-ahb-verification-lab1',
          title: 'Build and verify an APB4 register slave with wait states',
          prompt: 'Implement the APB4 register slave from the lesson with configurable 0-2 wait states, byte strobes, mapped/unmapped decoding and PSLVERR. Write a master BFM using a clocking block and tests covering: full-word write/read, partial-strobe write/read, back-to-back transfers to two addresses, unmapped read and write error responses, and wait states in access. Assert PREADY stays low for the expected number of cycles and the write only takes effect at the completing edge.',
          expectedOutcome: 'All tests pass; only bytes enabled by PSTRB change; unmapped accesses complete with PSLVERR high only in the final access cycle; back-to-back transfers include a new setup cycle; the write-on-completion check confirms no register change during wait cycles.',
          solutionOutline: 'Use the apb_regs_ws module from the exercise, the apb_if interface with mcb clocking block, and the apb_master write/read tasks. Connect a monitor that samples on psel && penable && pready and count waits per transfer. Check expected data after each read and check the stored register value before and after each wait cycle for the write-on-completion check.',
          rubric: [
            { criterion: 'APB4 slave compiles and correctly implements reads, writes and PSTRB byte lanes', weight: 25 },
            { criterion: 'Wait states extend the access phase and writes occur only at the completing edge', weight: 20 },
            { criterion: 'Mapped/unmapped, aligned/unaligned cases produce correct PRDATA and PSLVERR', weight: 20 },
            { criterion: 'Back-to-back transfers use a proper new setup cycle and are sampled as separate transactions', weight: 15 },
            { criterion: 'Testbench checks all required tests automatically and reports pass/fail', weight: 20 }
          ],
          tool: 'Any SV simulator'
        },
        {
          id: 'amba-apb-ahb-verification-lab2',
          title: 'Bind APB protocol assertions and catch injected master bugs',
          prompt: 'Put the APB SVA properties in an interface or checker module and bind it to your APB interface. Create a buggy master mode that can inject, one at a time: (a) PENABLE asserted in the setup cycle, (b) PADDR, PWDATA or PENABLE changing while PREADY is low, and (c) non-zero PSTRB on a read. Also add a testbench-side error check that samples PSLVERR unconditionally on every clock and show that it produces a false failure during a wait state, then fix it by qualifying with PREADY.',
          expectedOutcome: 'The clean run has zero assertion failures. Each injected master bug produces a failure naming the violated property within one cycle of the illegal behaviour, and the test fails rather than silently passing. The naive PSLVERR check fails on a legal wait state; the qualified check passes.',
          solutionOutline: 'Add else $error(...) to each assert. In the master BFM, add a bug_mode enum or bit vector that alters the drive for one transfer: set penable in the first setup cycle; change paddr on an access cycle where pready is low; drive pstrb=4\x27h1 on reads. Run each bug separately and capture the assertion messages. Separately, add a testbench check that flags pslverr during any access cycle without checking pready; run it against a slave that drives PSLVERR low on non-final cycles but has a pending error (or an X phase), and compare with the properly qualified check psel && penable && pready && pslverr.',
          rubric: [
            { criterion: 'Clean APB traffic produces zero assertion failures', weight: 20 },
            { criterion: 'Bug (a) PENABLE-on-setup is detected by the setup/access assertion', weight: 20 },
            { criterion: 'Bug (b) signal instability during wait is detected', weight: 25 },
            { criterion: 'Bug (c) read strobe violation is detected and the naive error-sampling check is shown to fail on a wait state', weight: 20 },
            { criterion: 'Assertion failures identify the property and relevant signal values', weight: 15 }
          ],
          tool: 'Any SV simulator with SVA support'
        },
        {
          id: 'amba-apb-ahb-verification-lab3',
          title: 'AHB-Lite pipelined monitor, two-cycle error and coverage closure',
          prompt: 'Build a small AHB-Lite memory slave (supports word/halfword/byte reads and writes, wait states and a two-cycle ERROR response for unmapped addresses) and a master BFM that issues single, INCR, INCR4/8/16 and WRAP4/8/16 bursts. Connect the pipelined monitor from the lesson, check address wrap and 1KB boundary, verify wait states, and drive the AHB covergroup to full legal coverage.',
          expectedOutcome: 'The monitor emits one transaction per accepted address phase with correctly paired data and response; wrap beats match the expected wrapped addresses; no burst crosses 1KB; errors complete after exactly two cycles; the AHB covergroup reaches 100% on the defined bins (or every remaining hole is documented).',
          solutionOutline: 'Generate bursts with a beat counter: first beat HTRANS=NONSEQ, middle beats SEQ, optional BUSY; compute addresses using size-increment for INCR and wrap-block modulo for WRAP. The slave captures address/control on HREADY-high edges, returns data or inserts waits, and on unmapped addresses enters the two-cycle error state. In the monitor, collect wait cycles per pending transfer and sample the covergroup on completion.',
          rubric: [
            { criterion: 'AHB-Lite memory slave handles all burst types, sizes, wait states and mapped accesses', weight: 25 },
            { criterion: 'Monitor pairs address and data correctly through pipelining and wait states', weight: 25 },
            { criterion: 'WRAP address arithmetic and the 1KB boundary rule are checked for every burst', weight: 20 },
            { criterion: 'Unmapped accesses produce legal two-cycle ERROR responses and assertions pass', weight: 15 },
            { criterion: 'Functional coverage is collected, holes are closed or documented, and seeds are logged', weight: 15 }
          ],
          tool: 'Any SV simulator with SVA and coverage support'
        }
      ],
      examples: [
        {
          id: 'amba-apb-ahb-verification-ex1',
          title: 'APB4 slave, master BFM, monitor, SVA and AHB-Lite pipelined monitor and assertions',
          language: 'systemverilog',
          notes: 'Interfaces and classes are written to compile against IEEE 1800-2017 and a standard UVM library. The AHB error-state sketch is structural; replace the placeholder condition with your slave error logic.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'APB register reads/writes pass with strobes, waits and PSLVERR; assertion checker reports zero violations on legal traffic and one violation per injected bug; AHB-Lite monitor completes pipelined transfers with paired data and two-cycle error handling.'
        }
      ],
      references: [
        { title: 'AMBA APB Protocol Specification (APB4, APB3, APB2)', authors: ['Arm'], publisher: 'Arm', edition: 'ARM IHI 0024', kind: 'standard', url: 'https://developer.arm.com/architectures/system-architectures/amba' },
        { title: 'AMBA 3 AHB-Lite Protocol Specification', authors: ['Arm'], publisher: 'Arm', edition: 'ARM IHI 0033', kind: 'standard', url: 'https://developer.arm.com/architectures/system-architectures/amba' },
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017 / 1800-2023)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 16 Assertions; Clause 19 Functional coverage', kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' }
      ],
      sources: [
        { url: 'https://developer.arm.com/architectures/system-architectures/amba', licence: 'Arm AMBA specification overview page (cited only)', accessed: '2026-12-27', usage: 'link' },
        { url: 'https://standards.ieee.org/ieee/1800/7103/', licence: 'IEEE 1800 standard (purchase; cited only)', accessed: '2026-12-27', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-27',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['amba', 'apb', 'apb4', 'ahb', 'ahb-lite', 'protocol-verification', 'sva', 'coverage', 'monitor', 'assertions']
    }
  },
];
