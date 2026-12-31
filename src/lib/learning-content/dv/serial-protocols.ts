import type { LearningTopic } from '../types';

export const dvSerialProtocolTopics: LearningTopic[] = [
  {
    slug: 'serial-protocol-verification',
    name: 'Serial Protocol Verification',
    difficulty: 'advanced',
    estimatedMinutes: 75,
    summary: 'Protocol-aware verification of UART, SPI, I2C and I3C serial links: wire-level monitors, framing and timing checkers, open-drain bus modeling, scoreboards, error injection, coverage closure and systematic debug.',
    keyConcepts: [
      'UART frame timing, oversampling, parity and framing errors, baud tolerance and flow control',
      'SPI CPOL and CPHA modes, chip-select framing, word length, bit order and full-duplex monitoring',
      'I2C open-drain wired-AND signaling, START/STOP, addresses, ACK/NACK, clock stretching and arbitration',
      'I3C mode-aware verification: push-pull phases, dynamic addresses, Common Command Codes and in-band interrupts',
      'Separating driver, monitor, protocol checker, scoreboard and coverage responsibilities',
      'Error injection with expected-error scoreboards and recovery checks',
      'Sampling discipline for asynchronous, synchronous and event-driven serial buses',
      'Coverage closure across modes, formats, errors, timing corners and cross coverage',
      'Debug triage from first wire-level violation to root cause',
    ],
    body: `## Overview

Serial protocols are everywhere in a system-on-chip: a UART console or debug link, an SPI flash or sensor interface, an I2C power-management or housekeeping bus, and increasingly an I3C sensor bus. Each uses only a handful of wires, which makes the hardware look simple and hides the verification problem. The protocol lives in timing, framing, bit ordering, handshakes and bus ownership, not in a wide parallel datapath. A one-bit sampling mistake, an inverted chip select or a missing clock-stretch wait can pass thousands of benign tests and fail on a real board.

Verification of a serial link has three layers. The **physical and timing layer** checks that the transmitter changes data at legal times and the receiver samples at the correct point inside each bit. The **frame layer** checks start bits, stop bits, address bytes, ACK bits, chip-select framing and bit order. The **transaction layer** checks that bytes and words come out in the right order, with the right data, without loss or duplication, and that error conditions are reported rather than silently swallowed.

This lesson builds protocol-aware verification for the four families verification engineers meet most often: UART, SPI, I2C and I3C. Each protocol gets a practical model of its frames and timing, monitors and checkers that observe the wires instead of trusting the testbench, a scoreboard pattern and a coverage plan. The examples use small, complete checkers and a few deliberately incomplete testbench helpers; the goal is to make the verification architecture obvious, not to hide it inside a giant VIP.

The running examples are three small blocks that are easy to simulate and reason about:

- \`uart_rx\`: an 8-N-1 receiver with 16x oversampling and framing, parity and overrun error flags.
- \`spi_master\`: a configurable SPI master supporting CPOL/CPHA modes 0 through 3, 8-bit and 16-bit words, and active-low chip select.
- \`i2c_target\`: a 7-bit addressed I2C target with a small register file, clock-stretch support on one status register and a configurable ACK/NACK response.

The three blocks share one verification philosophy: a monitor reconstructs what actually happened on the wire, a checker validates the protocol rules independently of the DUT's internal state, and a scoreboard compares transactions at the transaction level. The testbench can inject errors, but the checks do not assume the testbench was right.

> **Quick check:** A testbench drives a UART receiver with clean bytes, compares the received parallel data with the driven byte, and reports a pass. Name two classes of bug this check can miss. **Answer:** It misses wire-level framing and timing bugs that happen to produce the correct byte in this test (for example a start bit at the wrong position, a stop bit stretched or truncated, or a baud rate that is close enough for the current byte but wrong across back-to-back frames), and it misses protocol errors that never occur in clean traffic, such as parity errors, framing errors, overrun and break conditions. It also says nothing about whether the receiver accepts a new frame too early or falsely starts on a glitch.

## What you'll learn

By the end of this lesson you will be able to:

- Explain UART, SPI, I2C and I3C frame formats, timing rules and the error conditions each protocol defines.
- Build wire-level monitors that reconstruct frames and transactions from pin activity rather than from DUT-internal signals.
- Write protocol checkers and SystemVerilog assertions for UART, SPI and I2C, including open-drain and clock-stretch rules.
- Build a transaction-level scoreboard for a serial block and handle error transactions and aborted frames correctly.
- Choose between directed error injection and constrained-random traffic, and design coverage that measures protocol modes, error types and corner cases rather than raw toggle counts.
- Avoid the classic sampling races and false starts that make serial testbenches pass or fail for the wrong reason.
- Debug serial failures from the waveform up: find the first protocol violation, separate DUT bugs from testbench races, and reproduce board-level failures in simulation.
- Describe how I3C differs from I2C and what those differences mean for verification.

## Getting the most out of this lesson

The code in this lesson is written to be read alongside a waveform viewer. For each protocol, read the timing rules first, then the monitor, then the checker. Ask two questions about every check:

- **What signal actually proves the rule?** A rule about data stability while the clock is high must be checked against the clock and data wires, not against the DUT's transmit state machine.
- **What could make the check pass for the wrong reason?** A checker that samples at the same clock edge as the DUT, or that reads internal signals that the testbench also drives, can agree with the DUT while the pins are wrong.

The SystemVerilog examples are written for simulation and are intentionally independent of any vendor VIP. They use \`tri1\`, \`pullup\` and open-drain drivers for the I2C examples and simple synchronous logic for UART and SPI. Timing constants and parameters are in nanoseconds or bit times so you can change the baud rate or clock frequency without rewriting the checker. If you use real UVM sequences, the same monitors translate directly into a \`uvm_monitor\` that broadcasts analysis transactions; the protocol logic does not change.

Some code deliberately elides helper tasks such as register reads or data generation. Those helpers are not the point. The point is what the checkers observe and what the coverage measures. Run the examples, inject a timing error, and watch which layer detects it. The best way to learn serial verification is to break a frame on purpose.

## Why serial protocols need protocol-aware verification

### The three layers of a serial link

Every serial protocol can be checked at three levels, and a complete testbench checks all three.

| Layer | What it observes | Example checks | Typical bug caught |
|---|---|---|---|
| Timing and electrical model | Individual wire transitions and sampled levels | Data valid around the sampling edge, open-drain never driving high, clock idle level correct | Wrong CPOL/CPHA, receiver sampling at the edge, push-pull driver fighting the bus |
| Frame and protocol | Bit sequences, start and stop conditions, ACK bits, chip-select framing, address bytes | Start bit low, stop bit high, parity match, eight data bits per byte, ninth clock is ACK, no SDA change while SCL high except START/STOP | Off-by-one bit count, bad parity, missing ACK, false start on glitch, premature STOP |
| Transaction | Reconstructed bytes, words and register operations | Data matches expected byte stream in order, reads return written values, errors are reported, transactions are not duplicated or lost | Byte ordering bug (LSB vs MSB first), dropped byte, stale read data, error silently ignored |

A common mistake is to check only the transaction layer with a loopback testbench that drives the DUT and interprets its output with the same assumptions the DUT uses. Such a test often passes even when both transmitter and receiver agree on the wrong bit order, because the testbench performs the inverse mistake. Wire-level monitors and independent checkers break that symmetry: the monitor follows the protocol specification, not the DUT's internal state.

### Why serial timing is harder than parallel timing

Parallel interfaces usually give every bit its own wire and a clock that indicates when the whole word is valid. Serial interfaces multiplex data over one or two wires and rely on relative timing:

- **UART has no clock wire.** The receiver recovers timing from the falling edge of the start bit and must sample at the agreed baud rate for the rest of the frame. A baud error accumulates across the frame, so a receiver that works at eight bits can fail at the stop bit or across back-to-back frames. Asynchronous inputs also need synchronizers before they enter the local clock domain.
- **SPI has a clock wire but no data-valid signal.** The master chooses the clock polarity and which edge samples data. If master and slave disagree about mode, the slave often still produces some data, just sampled at the wrong edge. A loopback that connects the same mode to itself will not expose a wrong configuration; a protocol checker that compares the pin behavior with the configured mode will.
- **I2C is bidirectional and open-drain.** Both SDA and SCL can be held low by multiple devices. The bus is a wired-AND: a device can only drive low or release the line. START and STOP are defined by SDA transitions while SCL is high, which means the normal "data changes only while clock is low" rule has two deliberate exceptions. Clock stretching and arbitration add states where the clock or data is controlled by another device.
- **I3C keeps the two-wire bus and open-drain start but adds push-pull operation, dynamic addresses and in-band commands.** It is backward compatible with I2C in important ways but not a drop-in replacement, so verification must know which mode the bus is in at each moment.

These characteristics shape the checkers. You cannot write meaningful serial checkers without knowing exactly which edge samples data, which device is allowed to drive each wire, and what the legal exceptions are.

### A reference architecture for verification

A maintainable serial verification environment separates five responsibilities.

1. **Driver or agent.** Generates pin activity in response to transaction requests. It knows how to form frames, insert required gaps and inject errors on request. In a UVM environment this is typically a sequence item plus a driver.
2. **Monitor.** Passive. Reconstructs frames and transactions purely from pin-level activity and a protocol configuration (baud rate, SPI mode, address width). It publishes transactions with timestamps, data, parity/ACK status and any protocol violations it observed.
3. **Protocol checker.** Validates rules that are not naturally attached to a single transaction, or rules that should fire immediately at the wire level: stop bit timing, SCL/SDA stability, chip-select framing, no push-pull drive on an open-drain line. Checkers may be SVA modules bound to the pins or procedural monitors with immediate assertions.
4. **Scoreboard.** Predicts expected transactions, compares actual transactions, handles ordering, duplicates, drops and expected errors, and reports clear diagnostics. It should know the difference between a legal error response and a silent failure.
5. **Coverage collector.** Samples completed frames and transactions (and relevant errors) to show which modes, lengths, addresses and error combinations were exercised. Coverage samples the monitor's reconstruction, not the driver's intention.

This separation lets each piece be tested independently. A monitor can be tested by feeding it recorded waveforms or bus functional models; a checker can be tested by injecting a known bad frame; a scoreboard can be tested with random transactions without the DUT.

> **Quick check:** Why is a loopback test that connects a DUT transmitter directly to a DUT receiver insufficient to verify either block? **Answer:** Transmitter and receiver can share the same wrong assumption (for example the same baud rate error or the same inverted bit order) and still communicate correctly with each other while failing against a specification-compliant device. Loopback verifies end-to-end connectivity and some data integrity, but it does not independently check the pin-level protocol or timing. Pair loopback with an independent wire-level monitor and checker that follows the specification.

### Avoid the testbench mirror trap

A serial testbench must observe what the DUT is actually doing on the pins. It is tempting to compute expected values from the same internal signals the DUT uses:

~~~systemverilog
// Fragile: predicts UART output from the DUT's own baud tick and data register.
always @(posedge dut.baud_tick) begin
  if (dut.tx_start) expected_bits.push_back(dut.tx_data);
end
~~~

If the baud divider is wrong in a way that still produces a \`baud_tick\`, or if the DUT's serializer sends the wrong bit order, this testbench sees exactly what the DUT sees and reports success. A real monitor must decode the \`tx\` pin using the configured baud rate and bit order from the specification. The testbench may start from a transaction the driver sent, but the expected value comes from the transaction, and the actual value comes from independent pin reconstruction.

> **Quick check:** A scoreboard receives expected bytes from the driver and actual bytes from a monitor. What additional information should the monitor attach to an actual byte so the scoreboard can distinguish a legitimate error response from a corrupted byte? **Answer:** Frame-level status: whether the start bit was valid, whether the stop bit was high, whether parity matched, whether the frame was aborted or truncated, plus timestamps and any error type the protocol defines. With that metadata the scoreboard can match an expected error transaction (for example a NACKed address) to the actual error and reject a "successful" data byte that arrived with a framing error.

## UART: asynchronous framing and timing

### Frame format and timing rules

A UART link has two independent wires, TX and RX, with no shared clock. Both ends agree in advance on baud rate, data bits (usually 8), parity (none, even or odd) and stop bits (1, 1.5 or 2). The line idles high. A frame begins with a start bit (logic 0), followed by data bits least-significant bit first, an optional parity bit, and one or more stop bits (logic 1). A new frame may begin immediately after the stop bit, so the line can stay busy for many frames with no idle gap.

Because there is no clock wire, the receiver must recover bit timing from the start bit. Most UART receivers run an oversampling clock at 16 times the bit rate (some use 8 times). They detect the falling edge of the start bit, wait roughly half a bit time to the middle of the start bit, and verify it is still low. Then they sample data bits in the middle of each bit period. A common noise-rejection scheme takes three samples around the center of each bit and uses majority vote.

| Item | Rule | Verification consequence |
|---|---|---|
| Idle level | High (1) | A low level when no frame is active indicates a start or a break |
| Start bit | Low for one bit time | False-start rejection required for short glitches |
| Data order | LSB first | Scoreboard and monitor must reverse the order relative to how bytes are usually written |
| Parity | Optional, even or odd | Monitor must be configured with the same parity mode; cannot infer reliably from one frame |
| Stop bits | High; 1, 1.5 or 2 | Missing stop bit is a framing error; receiver may resynchronize on next start |
| Flow control | Optional RTS/CTS, typically active low | Check that transmitter honors CTS and receiver raises RTS with space available |
| Break | Line held low longer than a full frame | Usually reported as a framing error or break indication, not as valid data |

Baud-rate tolerance is the hidden risk. In an 8-N-1 frame the stop bit is sampled about 9.5 bit times after the start edge. If the receiver's bit period differs from the transmitter's by a fraction \`e\`, the sampling point drifts by about 9.5 times \`e\` bit periods by the end of the frame. For reliable sampling within half a bit, \`e\` must stay comfortably below about 5 percent even before allowing for start-edge quantization, clock jitter and oversampling granularity. Most UART specifications limit total clock mismatch to a few percent, often 2 to 3 percent. Longer frames or parity bits reduce the margin. That is why a UART that works at one baud rate or one frame format can still fail at another, and why verification must test both ends of the allowed clock tolerance.

### A wire-level UART monitor

The monitor below samples the serial line directly using time delays derived from the bit period. It validates the start bit, reconstructs the data bits LSB first, checks optional parity and checks the stop bit. It is a testbench checker, not synthesizable RTL, and it deliberately ignores the DUT's internal signals.

~~~systemverilog
module uart_frame_monitor #(
  parameter int BIT_TIME_NS      = 8680,          // 115200 baud, approximately
  parameter int SAMPLE_OFFSET_NS = BIT_TIME_NS/2,
  parameter bit PARITY_EN        = 1'b0,
  parameter bit PARITY_ODD       = 1'b0
)(
  input  logic       rx,
  output logic       frame_done,
  output logic       start_ok,
  output logic [7:0] frame_data,
  output logic       parity_ok,
  output logic       stop_ok
);
  logic [7:0] data;
  logic       parity_bit;

  initial begin
    frame_done = 1'b0;
    start_ok   = 1'b0;
    parity_ok  = 1'b0;
    stop_ok    = 1'b0;
    frame_data = 8'h00;
    wait (rx === 1'b1);                // wait for an idle line
    forever begin
      @(negedge rx);                   // candidate start bit
      #(SAMPLE_OFFSET_NS);             // move to mid-bit
      if (rx !== 1'b0) begin
        // Glitch: reject the false start and wait for the next falling edge.
        continue;
      end
      start_ok = 1'b1;
      data = 8'h00;
      for (int i = 0; i < 8; i++) begin
        #(BIT_TIME_NS);
        data[i] = rx;                  // LSB first
      end
      if (PARITY_EN) begin
        #(BIT_TIME_NS);
        parity_bit = rx;
        parity_ok = (((^data) ^ parity_bit) == (PARITY_ODD ? 1'b1 : 1'b0));
      end else begin
        parity_ok = 1'b1;
      end
      #(BIT_TIME_NS);
      stop_ok    = (rx === 1'b1);
      frame_data = data;
      frame_done = 1'b1;
      #1;
      frame_done = 1'b0;
    end
  end
endmodule
~~~

Several choices in this monitor are worth calling out.

- **The monitor starts from an idle-high wait.** If the test starts with the line low, the first frame may begin mid-stream and be misdecoded. Real UART testbenches drive idle for at least one bit time before the first frame.
- **It rejects a glitch after half a bit.** A short low pulse that returns high before the middle of the start bit is not a frame. If the pulse stays low through the middle of the start bit but returns high during data bits, the monitor will decode a frame with framing or data errors, which is the honest outcome.
- **Sampling happens at the bit center using delays.** It does not assume a clock exists in the DUT. If you change the baud rate, change \`BIT_TIME_NS\` to match the specification under test, not the DUT's actual divider setting. For a receiver that tolerates a percentage error, test the monitor at nominal and at the tolerance corners.
- **It has no majority vote.** A more robust production monitor samples three times around the bit center and takes the majority, which mirrors typical receiver behavior. For checking the transmitter's waveform, single center sampling is simpler and catches edge placement errors.
- **It reports status instead of calling \`$error\` directly.** A scoreboard can decide whether a framing or parity error was expected because the testbench injected it, or unexpected. A monitor that kills the test on the first bad frame cannot test error-handling paths.

A scoreboard coupled to this monitor keeps a queue of expected bytes. On every \`frame_done\`, it compares \`frame_data\` against the expected byte, consumes the queue entry, and checks \`parity_ok\` and \`stop_ok\` against the expected error status for that transaction. If the test intentionally sends a byte with bad parity, the expected item carries a \`parity_error\` flag; the scoreboard expects \`parity_ok == 0\` and does not treat the mismatch as a failure. Unexpected error flags fail the test and print the bit time, frame data and monitor configuration.

### Checking receiver outputs and flow control

Wire-level reconstruction proves what arrived on the pin. The receiver's parallel interface needs separate checks against its own contract. For an 8-N-1 receiver that asserts \`rx_valid\` with \`rx_data\` for one cycle on a good frame and asserts \`err_framing\`, \`err_parity\` or \`err_overrun\` on a bad one, typical checks include:

~~~systemverilog
module uart_rx_interface_checker (
  input logic       clk,
  input logic       rst_n,
  input logic       rx_valid,
  input logic [7:0] rx_data,
  input logic       err_framing,
  input logic       err_parity,
  input logic       err_overrun
);
  default clocking cb @(posedge clk); endclocking
  default disable iff (!rst_n);

  // A frame reported valid must not simultaneously carry an error flag.
  a_valid_not_error: assert property (
    rx_valid |-> !(err_framing || err_parity || err_overrun)
  );

  // Error flags are reported with no valid byte.
  a_error_no_valid: assert property (
    (err_framing || err_parity || err_overrun) |-> !rx_valid
  );

  // Error flags are single-cycle pulses. Remove or weaken this property if the
  // interface allows back-to-back error reports on consecutive cycles.
  a_error_is_pulse: assert property (
    (err_framing || err_parity || err_overrun) |=> !(err_framing || err_parity || err_overrun)
  );

  // If rx_valid is a level with a ready handshake, use this instead:
  // a_valid_held: assert property (rx_valid && !rx_ready |=> rx_valid);
endmodule
~~~

The comment matters. Different UART receivers use either a one-cycle valid pulse or a valid/ready handshake. The property must match the interface specification, not a guessed convention. If \`rx_valid\` is a level held until \`rx_ready\`, asserting that it is a one-cycle pulse will produce false failures.

For a transmitter with CTS flow control, check that a new byte is not started while CTS is deasserted, and that an already-started frame completes rather than being truncated. In SVA:

~~~systemverilog
property p_no_new_tx_frame_when_cts_off;
  @(posedge clk) disable iff (!rst_n)
    $rose(tx_start) |-> cts_n;
endproperty
a_no_frame_on_cts_off: assert property (p_no_new_tx_frame_when_cts_off);
~~~

This assumes \`tx_start\` is an active-high start-of-frame pulse in the transmitter's clock domain and \`cts_n\` is synchronized to that domain. Do not sample an asynchronous CTS pin directly with SVA on the local clock; synchronize it first, and remember that flow-control latency means the transmitter may legitimately finish one frame after CTS is deasserted.

> **Quick check:** A UART testbench drives 8-E-1 frames, but the monitor is configured for 8-N-1. What will the monitor report? **Answer:** The monitor samples the parity bit position as the stop bit. Because the parity bit can be 0 or 1, the monitor will often report a framing error and sometimes decode a wrong stop position, and its data bits are still correct but shifted in time. Always configure the monitor with the same frame format the driver is commanded to send, and include a test that changes format explicitly.

> **Quick check:** Why does an asynchronous UART input need a synchronizer even though the UART already oversamples at 16x? **Answer:** Oversampling improves sampling of the data at the bit level, but the raw RX pin transition is still asynchronous to the local clock. Without a synchronizer, the first flop that samples RX can become metastable, and different bits of a multi-bit synchronizer or state decoder can see inconsistent values. Standard practice is a two-flop synchronizer on a high-speed sampling clock, followed by oversampling and edge detection in the local clock domain.

## SPI: synchronous modes and framing

### CPOL, CPHA and the four modes

SPI is a synchronous serial link with four signals: SCLK, MOSI (master out, slave in), MISO (master in, slave out) and one or more active-low chip selects (CS or SS). The master generates SCLK and selects one slave at a time. Data is exchanged full duplex: every clock edge that shifts a bit out on MOSI also shifts a bit in on MISO.

Two configuration bits define the clock behavior:

- **CPOL** is the clock polarity when idle: 0 means SCLK idles low, 1 means SCLK idles high.
- **CPHA** selects the sampling phase: 0 means data is sampled on the leading edge of each clock pulse (the first transition away from the idle level), 1 means data is sampled on the trailing edge (the return to idle).

The four combinations are the four SPI modes:

| Mode | CPOL | CPHA | SCLK idle | Sampling edge | Data changes on | Typical use |
|---|---|---|---|---|---|---|
| 0 | 0 | 0 | Low | Rising (leading) | Falling (trailing) | Very common: flash, sensors, ADCs |
| 1 | 0 | 1 | Low | Falling (trailing) | Rising (leading) | Sensors, some display controllers |
| 2 | 1 | 0 | High | Falling (leading) | Rising (trailing) | Less common; check device datasheet |
| 3 | 1 | 1 | High | Rising (trailing) | Falling (leading) | Very common: flash, data converters |

Two details trip people up. First, CPHA=0 means the first data bit must be valid before the first clock edge, so chip select must be asserted and data driven with enough setup time before the first edge. CPHA=1 means the first clock edge launches the first bit; chip-select setup before that first edge still matters, but the data does not have to be valid until the sampling edge. Second, the mode is a property of both master and slave. A slave configured for mode 0 will usually still shift out something when driven in mode 1, producing corrupted but plausible-looking data. Protocol verification must check that the master generates the configured idle level and sampling edge, not just that bytes look reasonable in one mode.

### SPI frame rules

A single SPI transaction has these parts:

1. **Chip select setup.** Drive CS low for the selected slave. SCLK must already be at its idle level, and CS must be low for at least the device's setup time before the first clock edge.
2. **Word clocks.** Generate exactly \`WORD_BITS\` clock cycles per word. For a multiple-word transfer, CS can remain low across consecutive words or rise between words depending on the device. The DUT specification and the datasheet decide which is legal.
3. **Sampling and shifting.** On each sampling edge, both MOSI and MISO are sampled. On each shift edge, the transmitter updates its output.
4. **Chip select hold and release.** After the last sampling edge, CS stays low for the specified hold time, then returns high. SCLK returns to and stays at its idle level while CS is high.

There is no standard flow control in basic SPI: the slave cannot pause the master's clock. If a device needs time to prepare data, it needs a separate ready signal, a delayed response, or the master must respect a datasheet-defined command delay. Treat any undocumented wait as a specification gap to resolve before writing checkers.

### A mode-aware SPI monitor

The monitor below samples both MOSI and MISO on the correct edge for the configured mode, assembles words in the configured bit order, and reports incomplete words when CS rises. It is written as a testbench module with procedural state; it makes the sampling rule explicit.

~~~systemverilog
module spi_mode_monitor #(
  parameter bit CPOL       = 1'b0,
  parameter bit CPHA       = 1'b0,
  parameter int WORD_BITS  = 8,
  parameter bit MSB_FIRST  = 1'b1
)(
  input  logic sclk,
  input  logic cs_n,
  input  logic mosi,
  input  logic miso,
  output logic word_valid,
  output logic [WORD_BITS-1:0] mosi_word,
  output logic [WORD_BITS-1:0] miso_word
);
  logic [WORD_BITS-1:0] mosi_shift;
  logic [WORD_BITS-1:0] miso_shift;
  int bit_count;

  // The sampling level after an edge: leading edge goes to ~CPOL when CPHA=0,
  // trailing edge goes to CPOL when CPHA=1. The monitor samples on that level.
  function automatic bit is_sample_level(logic level);
    return (level === (CPHA ? CPOL : ~CPOL));
  endfunction

  initial begin
    word_valid = 1'b0;
    mosi_word  = '0;
    miso_word  = '0;
    mosi_shift = '0;
    miso_shift = '0;
    bit_count  = 0;
  end

  // Start a fresh word whenever chip select asserts.
  always @(negedge cs_n) begin
    bit_count  = 0;
    mosi_shift = '0;
    miso_shift = '0;
  end

  // Sample on clock edges in the middle of a selected frame.
  always @(sclk) begin
    if (!cs_n && is_sample_level(sclk)) begin
      if (MSB_FIRST) begin
        mosi_shift = {mosi_shift[WORD_BITS-2:0], mosi};
        miso_shift = {miso_shift[WORD_BITS-2:0], miso};
      end else begin
        mosi_shift = {mosi, mosi_shift[WORD_BITS-1:1]};
        miso_shift = {miso, miso_shift[WORD_BITS-1:1]};
      end
      bit_count++;
      if (bit_count == WORD_BITS) begin
        mosi_word  = mosi_shift;
        miso_word  = miso_shift;
        word_valid = 1'b1;
        bit_count  = 0;
        mosi_shift = '0;
        miso_shift = '0;
        #1;
        word_valid = 1'b0;
      end
    end
  end

  // Frame-level checks on chip select and clock idle behavior.
  always @(posedge cs_n) begin
    if (bit_count != 0) begin
      $error("SPI frame ended with %0d bits, not a multiple of %0d",
             bit_count, WORD_BITS);
    end
    if (sclk !== CPOL) begin
      $error("SPI SCLK is not at idle level %0b when CS rose", CPOL);
    end
  end

  always @(sclk) begin
    if (cs_n === 1'b1) begin
      a_sclk_idle_while_cs_high: assert (sclk === CPOL)
        else $error("SPI SCLK toggled while CS was high");
    end
  end
endmodule
~~~

The monitor has a subtle assumption: CS is stable around clock edges, and the clock idle check on \`posedge cs_n\` samples SCLK in the same time step that CS changes. In zero-delay RTL the last trailing edge of SCLK may occur on the same clock edge as CS deassertion, so the ordering between \`posedge cs_n\` and the SCLK transition can produce a delta-cycle race. Gate-level or board-level timing makes this explicit; in RTL, drive CS from the master at least half a clock period away from SCLK, or sample after a small \`#1\` settling delay in the checker. The assertion about SCLK while CS is high catches the steady-state rule; the CS-rising check catches the transition, and it should be tested with both CS-first and SCLK-first release if the device allows one of them.

A few more checks belong in the SPI checker layer:

- **Mode consistency.** Verify that SCLK idles at CPOL before CS asserts and after CS deasserts, and that data launches only on the non-sampling edge. If the master changes mode dynamically, assert that the change happens only while CS is high.
- **CS exclusivity.** In a multi-slave design, at most one active-low chip select is asserted at a time, and the master must not toggle SCLK while no slave is selected.
- **Word length.** Count clock edges per CS frame and compare with the configured word length times the number of words. A 16-bit transfer that clocks 15 or 17 edges is a common off-by-one bug; the monitor's \`bit_count\` check catches it at CS rising.
- **Data stability.** Data on MOSI and MISO must not change on the sampling edge. A procedural immediate assertion can check setup/hold windows around the sampling edge using small time delays if the interface model has delays; for RTL, checking that drivers update only on the shift edge is usually cleaner.

> **Quick check:** A mode-0 SPI master connects to a mode-3 slave. Chip select is active low and the slave's data changes on the falling edge. What does the slave see on MISO, and how would the monitor catch the problem? **Answer:** In mode 3 the slave idles SCLK high and samples on the rising (trailing) edge, while the mode-0 master idles low and samples on the rising (leading) edge. The slave may shift data on the falling edges it sees, which are the master's trailing edges, so the master samples data that is one edge late or shifted by one bit. A mode-aware monitor configured for mode 0 checks that SCLK idles low and samples MOSI/MISO on rising edges; when the slave drives data for mode 3 the captured words will be shifted or corrupted, and a checker that verifies SCLK idle level and sampling edge against the configured mode will flag the mismatch even before data comparison.

> **Quick check:** Why is a single loopback from MOSI to MISO not a complete SPI verification? **Answer:** Loopback proves the master's shifter receives what it transmits, but it does not verify that MOSI data is valid at the slave's sampling edge with sufficient setup/hold, that SCLK idles at the correct level before and after chip select, that chip select frames the exact word count, or that the master works with a slave that changes MISO on the correct shift edge. It also cannot detect a wrong mode if both output and input paths use the same wrong sampling edge.

## I2C: open-drain signaling and bus ownership

### Electrical model first

I2C uses two wires, SDA (data) and SCL (clock), both open-drain with pull-up resistors. Every device on the bus can only pull a line low or release it. The pull-up brings a released line high, and if any device pulls low while another releases, the line is low. This wired-AND behavior is not an implementation detail; it is the basis of ACK, clock stretching and multi-master arbitration.

A simple simulation model makes the electrical behavior explicit:

~~~systemverilog
// Bus wires are resolved nets with pull-ups.
tri1 sda;
tri1 scl;

// Each device contributes an open-drain driver: 0 when driving low, Z when released.
logic sda_drive_low;
logic scl_drive_low;
assign sda = sda_drive_low ? 1'b0 : 1'bz;
assign scl = scl_drive_low ? 1'b0 : 1'bz;
~~~

In a multi-device testbench, replace each scalar enable with a vector or a wired-AND reduction of all devices' drive-low enables. The key point is that no device ever drives logic 1. A device that drives a strong 1 while another device drives 0 creates an X and a short-circuit condition that does not exist on a real open-drain bus. Push-pull drives on SDA or SCL are therefore a checker target, not an inconvenience to be ignored.

The most important timing rule follows from open-drain signaling:

- **Data validity:** SDA must remain stable while SCL is high. SDA may change only while SCL is low.
- **START (S) condition:** SDA transitions from high to low while SCL is high.
- **STOP (P) condition:** SDA transitions from low to high while SCL is high.
- **Repeated START (Sr):** a START condition generated without a preceding STOP, used to change direction or continue a combined transaction.
- **Data format:** each byte is eight bits, most-significant bit first, followed by a ninth clock for the acknowledge bit. The transmitter releases SDA during the ninth clock; the receiver pulls SDA low for ACK and leaves it high for NACK.
- **Clock stretching:** a target may hold SCL low after a bit to pause the controller. The controller must wait until SCL is actually high before counting the bit or advancing its state machine.
- **Arbitration:** in a multi-controller system, controllers may begin transmitting simultaneously. A controller that releases SDA high but observes SDA low while SCL is high has lost arbitration and must stop driving the bus. Arbitration can only be lost while sending a high bit; the losing controller must not disturb the winning transaction.

Standard-mode I2C runs at up to 100 kbit/s, Fast-mode at up to 400 kbit/s, Fast-mode Plus at up to 1 Mbit/s and High-speed mode at up to 3.4 Mbit/s. Higher speed modes add different timing rules and, for High-speed mode, a controller-code preamble sequence. The verification environment must know which mode is active before applying timing checkers.

### Address and transaction structure

After a START, the first byte on the bus identifies the target and the direction. In 7-bit addressing, bits 7 through 1 carry the 7-bit address and bit 0 carries the read/write bit: 0 means controller writes to target, 1 means controller reads from target. The target acknowledges with ACK if it recognizes the address. Data bytes follow, each acknowledged by the receiver, until the controller issues a STOP or repeated START. During a read, the controller sends ACK after each byte it wants to receive and NACK after the final byte, then issues STOP.

A write transaction to a register looks like this at the transaction layer:

1. START.
2. Address byte with write bit (0), ACK from target.
3. Register address byte, ACK from target.
4. One or more data bytes, each ACKed by target.
5. STOP.

A read transaction with a register pointer often uses a repeated START:

1. START.
2. Address byte with write bit, ACK. Write the register pointer, ACK.
3. Repeated START.
4. Address byte with read bit (1), ACK. Read one or more data bytes. The controller ACKs all but the final byte and NACKs the final byte, then STOP.

10-bit addressing uses two address bytes: a first byte with the prefix \`11110\`, the top two address bits and the R/W bit, followed by the low eight address bits. General-call, START-byte, CBUS and High-speed controller-code addresses are reserved patterns with special rules. A monitor should emit raw bytes and flagged START/STOP events; a transaction-layer decoder that knows 7-bit versus 10-bit addressing can then parse them correctly.

### An I2C bus monitor

The monitor below reconstructs bytes and ACK bits from SDA and SCL without looking inside any device. It reports START, STOP and each completed byte with its ACK status. It is sensitivity-list code, so it is only as race-free as the bus waveform: a testbench should make SDA and SCL change at least one delta cycle apart, and a production monitor should sample with a clocking block or a small settling delay.

~~~systemverilog
module i2c_bus_monitor (
  input  wire       sda,
  input  wire       scl,
  output logic      start_seen,
  output logic      stop_seen,
  output logic      byte_valid,
  output logic [7:0] byte_data,
  output logic      byte_ack
);
  logic       in_frame;
  logic [7:0] shift;
  int         bit_idx;

  initial begin
    in_frame   = 1'b0;
    start_seen = 1'b0;
    stop_seen  = 1'b0;
    byte_valid = 1'b0;
    byte_data  = 8'h00;
    byte_ack   = 1'b0;
    shift      = 8'h00;
    bit_idx    = 0;
  end

  // START or repeated START: SDA falls while SCL is high.
  always @(negedge sda) begin
    if (scl === 1'b1) begin
      in_frame   = 1'b1;
      bit_idx    = 0;
      shift      = 8'h00;
      start_seen = 1'b1;
      #1;
      start_seen = 1'b0;
    end
  end

  // STOP: SDA rises while SCL is high.
  always @(posedge sda) begin
    if (scl === 1'b1 && in_frame) begin
      in_frame  = 1'b0;
      bit_idx   = 0;
      stop_seen = 1'b1;
      #1;
      stop_seen = 1'b0;
    end
  end

  // Data and ACK bits are sampled on the rising edge of SCL.
  always @(posedge scl) begin
    if (in_frame) begin
      if (bit_idx < 8) begin
        shift   = {shift[6:0], sda};
        bit_idx = bit_idx + 1;
      end else begin
        byte_data  = shift;
        byte_ack   = (sda === 1'b0);
        byte_valid = 1'b1;
        #1;
        byte_valid = 1'b0;
        bit_idx    = 0;
        shift      = 8'h00;
      end
    end
  end
endmodule
~~~

This monitor intentionally emits raw bytes. That is the right split: the wire-level monitor does not guess whether the first byte after START is a 7-bit address, the first half of a 10-bit address or a general-call byte. A transaction decoder above it consumes the START, byte and STOP events and produces high-level operations. Keeping protocol parsing above the monitor makes it easy to support both 7-bit and 10-bit addressing, repeated START and different devices on the same bus.

The monitor also does not assert that START and STOP are timely or that data is stable while SCL is high beyond what the event model implies. Those are separate checks. A good production monitor adds:

- A check that SDA does not change while SCL is high except when the new SDA value creates a legal START or STOP. In waveform terms, any SDA edge during SCL high must be classified as START or STOP after checking bus state; between START and STOP, a START is a repeated START and a STOP ends the frame.
- A check that SCL is high and SDA is stable around each sampling point, with timing parameters for setup and hold.
- A check that the bus is not left with SCL or SDA low for longer than the maximum allowed low period or stretch timeout.
- A check that the number of bits between START and STOP does not produce a partial byte at STOP, unless the protocol explicitly allows an aborted frame.

### Checking open-drain drivers and stretch timeouts

At the pin level, check that no I2C device ever drives a strong high. If \`sda_oe\` and \`scl_oe\` are active-high drive-low enables and \`sda_out\` and \`scl_out\` are the data values presented when enabled, then the following assertions catch push-pull drivers and unknown bus levels:

~~~systemverilog
module i2c_pin_checker (
  input logic clk,
  input logic rst_n,
  input logic sda_oe,
  input logic sda_out,
  input logic scl_oe,
  input logic scl_out,
  input wire  sda,
  input wire  scl
);
  default clocking cb @(posedge clk); endclocking
  default disable iff (!rst_n);

  // Open-drain drivers may only pull low; they never drive a strong high.
  a_sda_open_drain: assert property (sda_oe |-> sda_out == 1'b0);
  a_scl_open_drain: assert property (scl_oe |-> scl_out == 1'b0);

  // The resolved bus must be a known value after reset and pull-up settling.
  a_sda_known: assert property (!$isunknown(sda));
  a_scl_known: assert property (!$isunknown(scl));
endmodule
~~~

These assertions sample the driver controls on the local clock. They do not replace a gate-level or electrical check of the pad cell, but they catch the common RTL mistake of coding an open-drain pin as a normal push-pull output. A related check for the bus itself is that SDA can only be low if at least one driver is pulling low, and that the bus goes high within a bounded rise time after all drivers release. The pull-up strength and rise time are board-level concerns; in RTL simulation \`tri1\` resolves instantly.

Clock stretching needs a timeout check tied to the protocol's allowed maximum. Stretch is legal, but an indefinitely stretched SCL means a stuck target or a controller that did not release SCL. Implement a timeout in the monitor or in a protocol checker:

~~~systemverilog
// Procedural stretch timer in a clocked checker. MAX_STRETCH_CYCLES is a
// verification budget derived from the specified maximum stretch time.
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n) begin
    stretch_count <= 0;
  end else if (scl === 1'b0 && scl_oe == 1'b0) begin
    // SCL is low even though this controller is not driving it: someone is stretching.
    if (stretch_count < MAX_STRETCH_CYCLES)
      stretch_count <= stretch_count + 1;
    else
      $error("I2C clock stretch timeout exceeded");
  end else begin
    stretch_count <= 0;
  end
end
~~~

This snippet assumes a controller-side checker: \`scl_oe\` is this controller's drive-low enable, so \`!scl_oe && scl == 0\` indicates another device is holding SCL low. For a bus monitor with no single owner, simpler logic checks that SCL does not stay low longer than the maximum low period plus the maximum allowed stretch, and reports the offending timestamp. In either form, the timeout must come from the specification or device datasheet; a made-up timeout either masks a stuck bus or fails legal slow targets.

> **Quick check:** Why does an I2C controller need to sample the actual SCL line, not just drive its own clock enable, before advancing a bit counter? **Answer:** A target can stretch the clock by holding SCL low, and another controller can also affect SCL during arbitration. If the controller advances its bit counter based on its internal clock divider while SCL is actually low, it will sample SDA too early or count bits that have not occurred on the bus. It must wait until SCL is observed high before treating a bit as complete.

> **Quick check:** A testbench model of an I2C target drives \`sda = 1'b1\` during ACK to indicate NACK. Why is that wrong, and what should the model do instead? **Answer:** I2C is open-drain, so a device must never drive a strong high. To NACK, the receiver releases SDA and lets the pull-up take it high. Driving a strong 1 can fight another device pulling low, create X, and mask bus arbitration or ACK collisions. The model should drive \`1'b0\` for ACK and \`1'bz\` for NACK (or release its drive-low enable).

### Arbitration verification

Arbitration is one of the hardest I2C behaviors to test because it requires at least two controllers starting in the same bit time and diverging on a bit where one sends high and the other sends low. The controller sending high loses. A verification environment for a multi-master controller should include:

- **Arbitration loss during address.** Both controllers start together; one addresses a different target. The loser must release SDA and SCL and must not corrupt the winner's address or data. If the loser was addressed by the winner as a target, it should switch to target mode and respond.
- **Arbitration loss during data.** Two controllers write different data to the same target. The loser must stop at the bit where it released SDA high and observed low, and the winner's data must reach the target intact.
- **No loss when sending low.** A controller that drives low and sees low has not lost; it must continue. A checker that declares loss on any low bit would be wrong.
- **Bus-free and repeated START.** After losing arbitration, the controller must wait for a STOP condition before retrying. A retry before STOP is a protocol error.

At the transaction layer, the checker can track a controller's \`arb_lost\` flag and assert that after \`arb_lost\` is observed, the controller's SDA and SCL drive-low enables both deassert within the specified number of cycles and remain inactive until a STOP is observed on the bus. The scoreboard then expects the winning controller's transaction and, if the loser was addressed, a target response from the loser. Arbitration tests are naturally constrained-random: randomize start delays so two controllers collide on different address and data bits, and cover arbitration loss at each bit position.

> **Quick check:** During arbitration, controller A is sending a 0 bit and controller B is sending a 1 bit. Which controller loses, and what does each see on SDA? **Answer:** Controller B loses. Controller A drives SDA low, so the wired-AND bus is low; B releases SDA expecting high but observes low while SCL is high, which means B lost arbitration. A sees the low it expected and continues without knowing that a collision occurred.

## I3C: what changes and what it means for verification

I3C is a MIPI Alliance two-wire serial interface that reuses the I2C pin model for compatibility but changes the bus behavior substantially. It is designed for sensor and peripheral buses where many devices need higher speed, lower pin count and in-band management. You do not need to memorize the full specification to verify an I3C block well, but you must know which assumptions from I2C no longer hold.

Key differences that affect verification:

- **Open-drain start, push-pull data.** I3C transactions begin with open-drain signaling similar to I2C, then can switch to push-pull for higher throughput. A push-pull driver on SDA or SCL is legal in I3C in the appropriate phases, so the blanket open-drain assertion from an I2C checker cannot be reused unchanged. The checker must know the current bus mode and only enforce open-drain rules where the specification requires them.
- **Controller and target terminology.** The I3C specification uses controller and target rather than master and slave. Targets can request service through an in-band interrupt, and the controller arbitrates and services the request on the same two wires.
- **Dynamic addresses.** I3C supports dynamically assigned 7-bit addresses in addition to static addresses. A controller can assign addresses in-band after reset, so the address a target responds to may change during a test. Scoreboards and monitors must track address assignment events, not assume a fixed address from time zero.
- **Common Command Codes.** Management operations such as address assignment and bus discovery are carried as in-band commands, not as separate sideband wires. A verification environment needs a command decoder and coverage of command codes, broadcast versus direct commands and error responses.
- **Different acknowledge and error signaling.** I3C frames use a transition parity bit in place of the I2C ACK/NACK scheme for I3C traffic, while legacy I2C devices on the same bus still expect ACK/NACK. A monitor must distinguish legacy I2C traffic from native I3C traffic and apply the right parity/ACK rules.
- **In-band interrupts and hot-join.** Targets can join the bus after startup or request an interrupt, requiring bus arbitration and scheduling. These scenarios are a major source of corner cases: interrupt during a command, two targets requesting simultaneously, and a target joining while the controller is busy.
- **Backward compatibility.** An I3C controller can talk to I2C targets on the same bus at I2C timings and frame formats. Verification should cover mode switching between I2C frames and I3C frames without leaving the bus in an illegal state.

For testbench architecture, treat I3C as a mode-aware extension of the I2C infrastructure: the same pull-up and open-drain resolution model is reused, but the driver, monitor, parity checker and transaction layer need mode awareness. Do not copy an I2C checker and disable checks until it passes. Build a mode state machine that says, at each moment, whether the bus is idle, in an open-drain start phase, in a push-pull I3C phase, in a legacy I2C frame or in a controller/target arbitration phase, and have each checker condition on that state.

> **Quick check:** Why can you not simply reuse the I2C open-drain assertion \`sda_oe |-> sda_out == 0\` for all I3C SDA traffic? **Answer:** I3C permits push-pull data phases in which SDA and SCL are actively driven high as well as low. The open-drain rule applies to I2C frames and to the open-drain phases of I3C, but applying it unconditionally would either fail legal I3C transfers or force the design into open-drain-only behavior with the wrong timing. Gate the assertion with the bus mode tracked by the protocol monitor.

## Building a reusable serial verification environment

### Component boundaries

A reusable serial environment is built from small pieces that can be tested separately. The table below maps the pieces to SystemVerilog constructs and to their responsibilities.

| Component | Typical implementation | Inputs | Outputs | What must not leak in |
|---|---|---|---|---|
| Pin driver / bus functional model | Module, interface task or UVM driver | Transaction items and timing configuration | Pin-level transitions | Internal DUT state or testbench mirror variables |
| Wire monitor | Module or UVM monitor with protocol decode | Pin activity and protocol configuration | Reconstructed frames and transactions plus error status | DUT internal signals |
| Protocol checker | Bound SVA module, assertion interface or procedural checker | Pins and configuration | Pass/fail with timestamps and context | Assumptions copied from the DUT implementation |
| Scoreboard | Module or UVM scoreboard with queues or associative arrays | Expected items from driver or predictor, actual items from monitor | Match/mismatch reports, coverage of transaction outcomes | Hard-coded test sequences |
| Coverage collector | Covergroups and \`cover property\` | Sampled events from monitors and checkers | Coverage database | Driver intent flags when actual bus state is available |

For a small block, a module-based testbench is enough. For a system with several serial ports and multiple agents, a UVM agent per protocol keeps the driver, monitor and sequencer together while the protocol checker remains a passive module bound at the interface. The important rule is the same in both styles: monitors and checkers observe pins, and only the driver writes pins.

### A scoreboard that understands errors and aborts

Serial frames are not all successful transactions. Error injection is part of verification, so the scoreboard needs a notion of an expected outcome, not just expected data. A simple transaction item can carry:

- \`data\`: byte or word payload.
- \`kind\`: normal, parity error, framing error, NACK at address, NACK after data, stretch timeout, arbitration loss or abort.
- \`repeat_count\` or transaction ID for correlating expected and actual.
- \`timestamp\` and \`duration\` for timing diagnostics.

When the monitor publishes a frame, the scoreboard checks the actual \`kind\` against the expected \`kind\`. If the test sends a byte with bad parity, the monitor should report \`parity_ok == 0\`, and the scoreboard should consume the matching expected item with \`kind == parity_error\`. That proves the error was detected on the wire. It does not prove the DUT reported the error on its parallel interface; a separate monitor or interface checker should verify that the DUT's \`err_parity\` flag asserted at the right time and did not assert \`rx_valid\`. Both layers are needed.

For aborted frames, the scoreboard must know whether the frame is supposed to complete. A UART break, an SPI transfer where CS rises early, or an I2C STOP in the middle of a byte should be flagged by the monitor's frame-status fields. The scoreboard then either expects an error item (if the test injected the abort) or fails the test with the timestamp of the first malformed frame. Never let the monitor silently discard a partial frame; silent discards create a testbench that reports "no mismatches" while the DUT drops data.

### Clocking, sampling and delta-cycle races

Serial testbenches have three distinct timing environments, and each needs a different sampling discipline.

**Asynchronous lines (UART RX/TX).** The line can change at any time relative to the local clock. Use a synchronizer in RTL and a time-based monitor in the testbench. Do not connect an asynchronous pin directly to an SVA \`@(posedge clk)\` property without understanding that the sampled value is taken in the Preponed region of the clock edge and may not reflect a transition that occurs in the same time step. For checking frame timing at the pins, a monitor based on bit-time delays is clearer than a clocked SVA property. Once the signal is synchronized and decoded, use clocked SVA on the parallel interface.

**Synchronous serial clocks (SPI).** Monitor edges of SCLK directly, or sample at a clocking block synchronized to SCLK with the correct input skew. If the testbench drives MOSI with nonblocking assignments on the opposite edge from the sampling edge, the monitor sees stable data at the sampling edge. If both driver and monitor use the same edge and blocking assignments in the active region, simulation order can make the monitor see old or new data depending on scheduler order. This is a testbench race, not a DUT bug. Fix the driver's assignment style or add an explicit half-cycle offset, and verify with a waveform before blaming the RTL.

**Open-drain buses (I2C and I3C).** Synchronous to neither a single system clock nor a free-running pin clock. Events are edges on SDA and SCL, and START/STOP intentionally violate the data-valid rule. Drive SDA and SCL with nonblocking assignments separated in time, or use a bus functional model with explicit timing delays. A monitor that reacts to edges should classify every SDA transition while SCL is high as START or STOP according to bus state. In gate-level simulation, add a settling delay or sample at well-defined strobe points so delta-cycle glitches on the open-drain nets do not create phantom STARTs.

A useful rule for any serial VIP is: **sample where the specification defines the sampling point, not wherever the testbench happens to update the signal.** Document the sampling point in the monitor header, and test the monitor against a known-good waveform before connecting it to the DUT.

> **Quick check:** A SPI testbench drives MOSI with a blocking assignment on \`posedge sclk\` and samples MISO on the same \`posedge sclk\` in a monitor. Why might the scoreboard report random bit errors on a design that passes gate-level simulation? **Answer:** The driver and monitor are both triggered by the same clock edge in the active region, so the order in which they execute is nondeterministic. The monitor may sample the old MOSI value or the new one depending on process scheduling. The DUT, which samples on the same edge in the same simulation, may also see an inconsistent value. Real hardware has setup and hold around the edge; the testbench must drive on the opposite (shift) edge or use nonblocking assignments with a clocking block so data is stable before the sampling edge.

### Error injection that tests the right thing

Error injection is valuable only when the expected error path is specified and checked. Useful injections for the three protocols:

| Protocol | Injection | What it verifies | Caution |
|---|---|---|---|
| UART | Flip a data bit before transmit so parity fails | Receiver parity checker, error flag, no valid data publication | Keep a scoreboard entry expecting \`parity_error\`; do not treat the byte as valid data |
| UART | Drive stop bit low for one frame | Framing error detection and recovery on the next start bit | The receiver may need an idle gap to resynchronize; specify the gap |
| UART | Send a byte while the receiver's data register is still full | Overrun detection and behavior of dropped byte | Depends on whether hardware has a holding register or FIFO |
| UART | Hold line low for longer than a frame | Break detection, framing error, wake-up behavior if supported | Break detection thresholds vary; use the specified duration |
| UART | Shift baud rate by several percent | Tolerance at the specified limits and failure beyond them | Test both ends of the allowed tolerance, not only nominal |
| SPI | Configure slave for a different mode than master | Mode mismatch detection and clear failure | A slave model may still return data; check sampling edge and idle clock |
| SPI | Assert CS for a non-multiple of word length | Incomplete-word reporting and no false valid word | Ensure the monitor reports partial bit count at CS rise |
| SPI | Deassert CS in the middle of a word then restart | Abort handling and cleanup of shifter state | Check that no partial word is scored as valid |
| SPI | Hold CS low across multiple words | Multi-word framing and word count | Some devices require CS high between words; make it a configuration choice |
| I2C | NACK the address byte | Controller STOP or repeated START after NACK, error status | Controller must release SDA during ACK clock and must not treat NACK as valid data |
| I2C | NACK the last read byte | Controller terminates read with NACK then STOP | Check that controller stops reading after NACK |
| I2C | Target stretches SCL for N cycles | Controller waits for SCL high and samples data correctly | Include zero stretch, short stretch and maximum allowed stretch |
| I2C | Force STOP in the middle of a byte | Bus monitor flags abort; controller recovers on next START | Do not let monitor silently drop the partial byte |
| I2C | Two controllers collide on address or data bit | Arbitration loss at the right bit, loser releases bus, winner completes | Verify the loser does not retry before STOP |
| I3C | Legacy I2C target and I3C target on one bus | Mode-aware parsing, ACK versus parity handling, address assignment | Model both device types with explicit mode state |

Error injection should be a transaction-level feature of the driver or a controlled force from a test, not an accidental side effect of a race. Record the injection in the scoreboard before the frame begins so that the expected error can be matched even if the frame completes several cycles later.

> **Quick check:** A test injects a UART parity error and the DUT raises its parity error flag. The testbench reports a pass without checking the serial wire. What has been verified and what is still missing? **Answer:** The test verified the DUT's internal response to whatever stimulus reached its receiver. It did not verify that the stimulus on the wire actually had a bad parity bit, that the error flag coincided with the correct frame, or that the receiver did not also assert valid data for that bad frame. A wire-level monitor plus a scoreboard matching expected and actual error status covers those gaps.

## Coverage and test planning

### What to cover in a serial block

Coverage should answer "which protocol behaviors were exercised" rather than "how many cycles ran". Three levels are useful.

**Frame and mode coverage.** UART format (data bits, parity mode, stop bits), baud tolerance corners and back-to-back versus idle-gap frames. SPI mode (0 through 3), word length, bit order, single versus multi-word CS frames. I2C speed mode, 7-bit versus 10-bit addressing, read versus write, repeated START and clock-stretch buckets.

**Error and corner coverage.** Parity, framing and overrun errors; SPI partial frames and CS aborts; I2C address NACK, data NACK, stretch timeout, arbitration loss at different bit positions and STOP in the middle of a byte. Also cover recovery: after each error, a normal transaction must succeed, proving the block returns to a clean state.

**Cross coverage.** The interesting bugs live at intersections: SPI mode crossed with word length and bit order; UART parity mode crossed with data bits and baud corner; I2C direction crossed with address width and ACK/NACK; I2C stretch bucket crossed with direction and repeated START. Do not cross everything blindly. A cross of every error type with every data value produces huge bin counts and mostly meaningless holes. Choose crosses where the specification has interactions.

### A compact coverage model

The UART covergroup below samples completed frames from the monitor, not from the driver's intended mode. It covers frame format, special data patterns and error combinations, plus a cross of format with error type.

~~~systemverilog
typedef enum bit [1:0] {
  PARITY_NONE = 2'd0,
  PARITY_EVEN = 2'd1,
  PARITY_ODD  = 2'd2
} uart_parity_e;

covergroup cg_uart_frame with function sample(
  bit [7:0]    data,
  uart_parity_e parity_mode,
  int unsigned data_bits,
  bit          parity_err,
  bit          frame_err,
  bit          back_to_back
);
  option.per_instance = 1;

  cp_data: coverpoint data {
    bins zero       = {8'h00};
    bins all_ones   = {8'hFF};
    bins alternating[] = {8'h55, 8'hAA};
    bins walking_ones[] = {8'h01, 8'h02, 8'h04, 8'h08,
                           8'h10, 8'h20, 8'h40, 8'h80};
    bins others     = default;
  }

  cp_parity: coverpoint parity_mode {
    bins none = {PARITY_NONE};
    bins even = {PARITY_EVEN};
    bins odd  = {PARITY_ODD};
  }

  cp_data_bits: coverpoint data_bits {
    bins five  = {5};
    bins six   = {6};
    bins seven = {7};
    bins eight = {8};
  }

  cp_parity_err: coverpoint parity_err {
    bins clean = {1'b0};
    bins error = {1'b1};
  }

  cp_frame_err: coverpoint frame_err {
    bins clean = {1'b0};
    bins error = {1'b1};
  }

  cp_b2b: coverpoint back_to_back {
    bins idle_gap = {1'b0};
    bins back_to_back = {1'b1};
  }

  cx_parity_mode_err: cross cp_parity, cp_parity_err {
    // Parity error is impossible when parity is disabled.
    ignore_bins no_parity_cannot_error =
      binsof(cp_parity) intersect {PARITY_NONE} &&
      binsof(cp_parity_err) intersect {1'b1};
  }

  cx_data_patterns_errors: cross cp_data, cp_frame_err;
endgroup
~~~

The covergroup uses \`ignore_bins\` rather than deleting the cross so the report shows why that combination is impossible. If the design only supports 8-bit data, do not put 5-, 6- and 7-bit bins in a shared covergroup and then wonder why coverage never closes; either configure the covergroup per supported format or mark unsupported bins as excluded per configuration with a written reason. As with any covergroup, \`option.per_instance = 1\` keeps results separate when several UART instances run in one simulation, and the regression merge policy must be understood before reporting a merged number.

A minimal SPI covergroup is mostly about mode and framing:

~~~systemverilog
covergroup cg_spi_word with function sample(
  bit [1:0] mode,
  int unsigned word_bits,
  bit msb_first,
  bit multi_word_cs,
  bit aborted
);
  option.per_instance = 1;

  cp_mode: coverpoint mode {
    bins m0 = {2'd0};
    bins m1 = {2'd1};
    bins m2 = {2'd2};
    bins m3 = {2'd3};
  }

  cp_bits: coverpoint word_bits {
    bins eight  = {8};
    bins sixteen = {16};
    bins thirty_two = {32};
  }

  cp_order: coverpoint msb_first {
    bins lsb_first = {1'b0};
    bins msb_first = {1'b1};
  }

  cp_cs_style: coverpoint multi_word_cs {
    bins cs_per_word = {1'b0};
    bins cs_per_frame = {1'b1};
  }

  cp_abort: coverpoint aborted {
    bins complete = {1'b0};
    bins aborted  = {1'b1};
  }

  cx_mode_bits_order: cross cp_mode, cp_bits, cp_order;
  cx_cs_abort: cross cp_cs_style, cp_abort;
endgroup
~~~

For I2C, follow the same principle: state, transition and cross bins for bus states (idle, start, address, data, ACK, stop), plus transaction-level bins for addressing mode, direction, ACK/NACK placement, repeated START and stretch duration. Sample from the bus monitor and transaction decoder so a stuck controller cannot fake progress.

### A serial test plan

The table below is a starting point for a serial block verification plan. Each row should become one or more tests, and each check should be linked to the assertion, scoreboard check or coverage bin that proves it ran.

| Area | Scenario | Key checks | Coverage target |
|---|---|---|---|
| UART framing | All supported parity modes and stop-bit settings | Start/stop validation, parity match, data reconstruction | Each format and data bit count |
| UART throughput | Back-to-back frames at nominal baud | No bit slip, no dropped byte, correct byte order | Back-to-back bin, FIFO/holding register corner |
| UART tolerance | Baud mismatch near positive and negative limits, plus just outside | Error behavior at legal corners, clean failure beyond limit | Baud tolerance corners |
| UART errors | Parity, framing, overrun, break, false start glitch | Error flag, no valid publication, recovery after error | Error and recovery bins |
| SPI modes | Each mode 0 through 3 with single-word and multi-word frames | Sampling edge, idle level, word assembly | Cross of mode, word length, bit order |
| SPI timing | CS setup/hold, SCLK high/low time, data setup/hold at datasheet limits | Protocol checker and timing checks | CS styles and boundary timings |
| SPI errors | Partial word at CS rise, abort mid-word, mode mismatch | Monitor status, no false valid word, clean restart | Aborted and recovery bins |
| I2C basic | 7-bit write, 7-bit read, combined write-then-read with repeated START | Address/data/ACK reconstruction, read termination NACK | Address width, direction, repeated START |
| I2C stretch | Target stretches SCL at ACK and during data, short to maximum allowed | Controller waits for SCL high, no bit slip, timeout at limit | Stretch buckets crossed with direction |
| I2C errors | Address NACK, data NACK, STOP mid-byte, stuck bus | Error response, abort reporting, timeout and recovery | Error and recovery bins |
| I2C multi-controller | Arbitration loss on address and on data bits, loser addressed as target | Loser releases bus, winner completes, loser retries only after STOP | Arbitration bit position and role switch |
| I3C interoperability | Legacy I2C target and native I3C target on one bus, dynamic address assignment, in-band interrupt | Mode-aware parsing, parity versus ACK, address tracking, interrupt service | Address assignment, CCC, IBI arbitration, mode transitions |

The plan is not complete until it links to coverage. A test plan that lists "test arbitration" without saying which arbitration bit positions and outcomes must be covered will pass with one lucky collision at address bit 6 and no coverage of collisions in later data bits.

> **Quick check:** Why is "run one test per SPI mode and check that the received byte matches the transmitted byte" an incomplete plan? **Answer:** It checks data integrity in each mode but not the timing and framing rules: SCLK idle level, sampling edge, chip-select setup/hold, word count per CS frame, bit order and behavior on partial frames or aborts. A master that happens to work in loopback with a matching slave model can still fail against a real device with a different CS framing assumption. Cover mode crossed with word length, bit order and CS style, and check the protocol rules at the pins.

### Regression hygiene and closure

Serial regressions fail for environment reasons as often as for DUT reasons. Keep the following rules in the regression:

- **One monitor configuration per run.** If a test changes baud rate or SPI mode dynamically, the monitor must be reconfigured at the same point and reset its shifter and bit counters. A monitor with a stale configuration reports false errors after the change.
- **Seed and log the configuration.** Log baud rate, oversampling mode, SPI mode, word length, address width and I2C speed mode at test start. When a regression fails on seed 19234 and passes on seed 19235, the difference is often a randomized configuration or timing, so the log must show it.
- **Separate expected errors from failures.** Error injection tests should mark expected errors so that the regression report distinguishes an intentional NACK from an accidental protocol violation. A test that injects 100 errors and expects zero from the DUT should still fail if the monitor sees an unexpected error.
- **Close coverage on behavior, not on test count.** Track frame format, mode, error and cross coverage from the monitor. Track \`cover property\` for key temporal sequences, such as a repeated START without STOP in between, or an arbitration loss followed by retry after STOP.
- **Keep a known-good waveform or model.** When a checker fires, test the monitor/checker against a small known-good bus functional model or recorded waveform. If the checker fires there too, fix the checker before debug of the DUT.

> **Quick check:** A regression shows 100 percent SPI mode coverage but 0 percent aborted-frame coverage. Is that a pass? **Answer:** No. Mode coverage only shows that each mode completed normal words. Aborted frames are a required protocol corner for error handling and recovery; the missing coverage means the tests never asserted CS early or injected an abort. Add directed or constrained-random tests that truncate frames and verify the monitor reports the abort and the DUT recovers cleanly.

## Debugging serial failures

### Find the first violation, not the loudest one

Serial failures cascade. A UART receiver that samples the start bit one bit late produces a corrupted byte, then its error flag triggers a scoreboard mismatch, then a downstream FIFO overflows, and the test ends with dozens of errors. Debugging from the last error is hopeless. Start from the earliest protocol violation or earliest X on the wires.

A repeatable triage order:

1. **Check the configuration first.** Baud rate, oversampling factor, parity mode, stop bits, SPI mode, word length, bit order, I2C address width and speed mode must match between driver, monitor, checker and DUT. Most "DUT bugs" in bring-up are configuration mismatches between the testbench and the design.
2. **Look at the wire, not the parallel interface.** Decode the first failing frame from the pin waveform. For UART, mark the start edge, the nominal bit centers and the sampled values. For SPI, mark CS edges, SCLK edges and which edge samples. For I2C, mark START, the nine clock pulses of each byte and STOP.
3. **Check reset and idle state.** A line that starts low instead of idle high, an SPI clock that is not at its idle polarity before CS asserts, or an I2C bus with no pull-up and an X at reset will corrupt the first frame. Confirm idle levels before the first transaction.
4. **Compare the wire frame with the transaction the driver intended.** If the driver intended to send \`8'hA5\` LSB first, the wire should show start, then bits 1,0,1,0,0,1,0,1, then parity if enabled, then stop. A reversed bit order or an extra shift edge stands out immediately in a waveform.
5. **Classify the failure layer.** Is the waveform itself illegal (timing/electrical/framing), or is the waveform legal but the monitor decoded the wrong thing, or is the waveform and monitor correct but the DUT's parallel output wrong? The fix belongs to a different component in each case.
6. **Reproduce with the minimum stimulus.** A single frame or single I2C transaction run repeatedly with logging isolates timing bugs from transaction-order bugs. Only after the minimal case fails should you add traffic and error injection back.
7. **Check clock-domain and reset boundaries.** A UART or SPI block with an asynchronous status output, an interrupt, or a FIFO crossing into another clock domain can look fine at the serial pins but fail at the system interface. Confirm synchronizer structure and test with unrelated clocks and reset timing.

### Symptom table

| Symptom | Likely causes | First checks |
|---|---|---|
| UART bytes are consistently shifted by one bit | Monitor or receiver counting the start bit as data; wrong start detection; baud mismatch large enough to slip a bit | Mark start edge and bit centers on waveform; check driver bit order and monitor loop indexing |
| UART fails only on back-to-back frames | Stop bit too short; receiver not ready for next start; monitor waits for idle gap that does not exist | Check stop-bit duration and whether monitor waits for \`negedge rx\` after stop center; check receiver hold register/FIFO |
| UART parity errors on clean traffic | Parity mode mismatch between driver and monitor/DUT; data bits configured differently; parity computed over wrong bits | Check format configuration and parity calculation (even versus odd, XOR over all data bits) |
| SPI data looks shifted by one bit | CPHA misunderstanding; monitor samples on launch edge instead of sample edge; CS asserts one edge late | Check sampling edge against mode table; check setup of first data bit in CPHA=0 modes |
| SPI works in loopback but fails with slave model | Master and slave agree on wrong mode; CS setup or hold violated; word length/bit order mismatch | Run monitor on MOSI and MISO; check CS frame length and idle SCLK; compare mode configuration |
| SPI intermittent errors only after adding traffic | Testbench drive/sample race on same edge; insufficient setup/hold in gate-level model; monitor sees delta glitch | Check driver assignment style and edge; check clocking block skew; run with a known-good monitor model |
| I2C target never acknowledges a valid address | Address shifted wrong (7-bit in 8-bit field); R/W bit polarity; open-drain model driving high; pull-up missing | Decode first byte after START; verify 7-bit address plus R/W bit; check bus resolves to 1 when released |
| I2C read returns all ones or hangs | Controller does not terminate with NACK; target holds SDA; read command not issued; clock stretching not handled | Check 9th clock of last read byte; check controller waits for SCL high; inspect target model for release |
| I2C bus X or contention | Push-pull driver on SDA/SCL or testbench model driving strong 1; two devices driving opposite values | Check all drivers are open-drain (\`0\` or \`Z\`); inspect resolved net; find the driver that is not releasing |
| I2C clock stuck low | Target stretching forever; controller not releasing SCL; stuck FSM; missing timeout | Identify which device holds \`scl_oe\` or drives low; check stretch timeout counter and target state |
| Arbitration test never causes a loss | Controllers send identical data or start at different times so no bit collision occurs; checker detects loss at wrong bit | Check overlap of first START and first differing bit; randomize start offsets; cover loss position |
| I3C passes single-device tests but fails with mixed bus | Mode tracking wrong between I2C and I3C frames; push-pull legality checked with I2C rules; dynamic address not updated in scoreboard | Log bus mode per frame; verify parity versus ACK handling; track address assignment events |

### A worked debug example

Suppose a UART regression fails with the scoreboard reporting that received byte \`8'h5A\` was expected to be \`8'hA5\`. The waveform shows a clean start bit and ten bit cells. Reading the line at the center of each data bit gives 0,1,0,1,1,0,1,0, which is \`8'h5A\` when interpreted LSB first: bit 0 is 0, bit 1 is 1, bit 2 is 0, bit 3 is 1, bit 4 is 1, bit 5 is 0, bit 6 is 1, bit 7 is 0. That value is exactly the bit-reversal of \`8'hA5\`. The wire frame is legal; the mismatch is a bit-order convention somewhere.

Next check the driver: did it send the byte LSB first or did it shift out the MSB first? If the driver sends LSB first as required, the monitored value \`8'h5A\` means the driver's transaction item was already wrong or the testbench expected the wrong value. If the driver is shifting MSB first, fix the driver. If the driver is correct and the monitor assembled bits in the wrong order, fix the monitor. If both driver and monitor are correct and the DUT is supposed to invert or reorder data, check the DUT specification. The critical step is that the waveform told us which layer to inspect, instead of guessing from the scoreboard message.

Now suppose the waveform shows 9 data bits between start and stop instead of 8. That cannot be caused by bit order; it is a frame-length or sampling-offset bug. If the monitor's bit spacing implies 9 bits, check whether it started one bit late or whether the DUT transmitter actually inserted an extra clock. Count SCLK-equivalent bit cells on the waveform using time, not the monitor's labels, and compare with the configured baud period. A wrong baud period in the monitor or driver shifts every sample point gradually, so the first few bits may look correct and later bits drift. That signature points to configuration or clock accuracy; a uniform one-bit shift points to start detection or loop indexing.

### Testbench bug or DUT bug?

When an assertion fails, decide which side is wrong before changing the DUT. Ask:

- **Is the checker aligned with the specification?** Check the sampling edge, bit order, polarity, and active levels against the protocol specification and the device datasheet.
- **Is the stimulus legal?** Compare the waveform against timing requirements. A checker that enforces a rule tighter than the specification produces false failures.
- **Is the waveform race-free?** Look for signals updating in the same time step using blocking assignments. Re-run with nonblocking updates or added delays; if the failure moves or disappears, suspect a testbench race until proven otherwise.
- **Is the monitor configuration synchronized with the test?** If a test changes mode and the monitor changes a cycle late, the frame that spans the change may be decoded with mixed settings.
- **Does a known-good reference model pass?** Connect a small known-good driver or target model to the checker and run the same frame. If the checker fails on known-good traffic, fix the checker first.

A useful diagnostic is to log both the pin-level reconstruction and the parallel transaction from the DUT with timestamps. If the pin reconstruction shows a legal frame and the parallel output disagrees, the DUT (or its clock-domain crossing) is suspect. If the pin reconstruction itself is malformed, the driver, timing or DUT transmitter is suspect. If the pin reconstruction is legal but the checker reports failure, the checker is suspect.

> **Quick check:** A scoreboard failure says the wrong I2C read data was returned, but the waveform shows the target drove the expected bytes and the controller NACKed the last byte correctly. Where should you look next? **Answer:** Look at the path from the I2C pins to the parallel read data: the serial deserializer, any FIFO, the bus interface, and the read-data register. The wire protocol and target response are correct, so the mismatch is in the controller's receive path or in how the monitor or scoreboard decoded the bytes. Check the monitor's byte-to-transaction ordering and the DUT's receive FIFO or clock-domain crossing before changing the I2C timing.

> **Quick check:** Why can adding \`#1\` delays in a testbench hide a real DUT bug? **Answer:** A small delay can mask a race or a hold-time violation by moving the testbench's sample or drive away from the clock edge where the violation occurs. The test may then pass while the real hardware still fails. Delays are useful for diagnosis, but the final testbench should use proper clocking blocks or protocol-defined timing margins and must reproduce the failure conditions at the pins.

## Design vs verification responsibilities

Serial verification is most effective when design and verification responsibilities are explicit.

| Area | RTL designer owns | Verification engineer owns |
|---|---|---|
| Protocol engine | Correct state machines, bit ordering, FIFO and register interfaces, reset values | Functional tests, protocol assertions, scoreboards, coverage model, independent reference model |
| Clocking and reset | Synchronizers for asynchronous pins, clock-domain crossing, reset sequencing, glitch-free gating | Checker sampling discipline, asynchronous stimulus tests, reset-during-frame tests, CDC checks |
| Electrical behavior | Inferred or instantiated open-drain cells, tri-state enable polarity, pull-up assumptions documented | Bus model with wired-AND resolution, driver conflict checks, no-push-pull assertions, gate-level checks |
| Timing | Meeting the block's timing constraints and documenting setup/hold/baud requirements | Timing checkers at protocol boundaries, tolerance corner tests, baud drift and stretch tests |
| Error handling | Specified response to parity, framing, NACK, timeout, arbitration loss and break | Error injection, expected-error scoreboards, recovery tests, illegal-sequence tests |
| Integration | Interface parameters, interrupt and status wiring, system-level reset and power behavior | Integration tests with mixed devices and modes, system scoreboard, regression and coverage closure |

The designer is not expected to write the independent monitor, and the verification engineer is not expected to choose the protocol timing. The handshake between them is a written interface and protocol specification: frame format, supported modes, timing bounds, error responses and legal exceptional sequences. When a checker fails, that specification decides who is right. If the specification is silent, fix the specification before deciding the bug is in the DUT.

> **Quick check:** Who should own the decision that an I2C NACK on an address should cause a STOP rather than a repeated START, and why? **Answer:** The system or protocol specification, agreed by design and verification, must decide the legal response. The RTL designer implements it and the verification engineer checks it. If the verification engineer invents the expected behavior from the implementation, the test can never catch a wrong choice; if the designer leaves it undefined, different tests may expect different behavior.

## Common beginner mistakes

1. **Driving and sampling on the same clock edge with blocking assignments.** The testbench monitor may sample before or after the driver's update depending on scheduler order. **Fix:** drive on the opposite edge or use nonblocking assignments and clocking blocks; document the sampling point for each protocol.

2. **Reading DUT internal signals to predict pin behavior.** A mirror of the DUT's own state repeats its mistakes and hides pin-level bugs. **Fix:** reconstruct actual frames from pins using the specification, and only use internal signals for supplementary debug prints.

3. **Forgetting that UART is LSB first.** Writing \`shift = {shift, rx}\` or indexing data bits from bit 7 gives reversed bytes even when the waveform is correct. **Fix:** make bit order explicit in monitor and driver; add a test with \`8'h55\` and \`8'hA5\` and inspect the waveform.

4. **Configuring the monitor differently from the frame under test.** Parity disabled in the monitor while the driver sends parity shifts the stop-bit sample by one bit time. **Fix:** pass the exact frame format and baud configuration to the monitor at test start and log it; change both together when a test switches mode.

5. **Assuming a UART receiver can sample the asynchronous RX with a single system-clock flop.** This creates metastability and unreliable edge detection. **Fix:** use a synchronizer followed by oversampling or a dedicated UART clock; check the CDC path in design review.

6. **Ignoring the stop bit and declaring any byte with a start edge valid.** A framing error is a real error even if the eight data bits happen to look plausible. **Fix:** monitor and check start, data, parity and stop fields, and have the scoreboard require expected error status.

7. **Building only a loopback test.** Loopback hides wrong mode, wrong bit order shared by both ends, idle-level problems and timing violations that a real partner would see. **Fix:** pair loopback with an independent bus monitor and checker; test against a protocol model that follows the specification.

8. **Using a push-pull driver on I2C or driving a strong 1 for NACK.** I2C is open-drain; a strong high fights other devices and creates X or contention. **Fix:** drive \`0\` or \`Z\` or use a drive-low enable; model \`tri1\` wires or explicit wired-AND resolution; check with assertions.

9. **Advancing the I2C bit counter on the controller's internal clock instead of the observed SCL high.** Clock stretching and arbitration make the bus slower or change who owns SDA. **Fix:** sample and advance on the actual bus conditions; implement clock-stretch wait states and timeout checks.

10. **Checking SPI data only and forgetting framing.** A transfer can deliver the right byte with the wrong number of clock edges if CS framing is wrong, or produce a false valid word at CS deassertion. **Fix:** check SCLK idle level, exact edge count per CS frame, partial-word detection at CS rise and CS exclusivity.

11. **Taking coverage from the driver's mode variable.** A test can set \`mode = 3\` in the driver while the pins actually behave like mode 0, and coverage still records mode 3. **Fix:** sample covergroups from the monitor's protocol decode and sampled bus state; pair coverage with assertions that prove the pins match the mode.

12. **Testing only one nominal configuration.** A UART that works at nominal baud and 8-N-1, an SPI master tested only in mode 0, and an I2C controller tested only with no stretch and no contention leave most of the protocol unverified. **Fix:** build the test plan from the specification: all modes, word lengths, bit orders, error types, timing corners, back-to-back frames, stretch and arbitration, plus recovery after every error.

> **Quick check:** Which mistake is more dangerous: a testbench that fails falsely because of a same-edge race, or a testbench that passes falsely because the monitor samples DUT internal signals? **Answer:** The false pass is more dangerous because it hides real bugs and gives false confidence at signoff. A false failure costs debug time but is visible. Use clocking disciplines to eliminate races and pin-level monitors to eliminate false passes; treat both as testbench bugs to fix.

## Practice exercises

### Exercise 1: Decode a UART waveform and calculate baud margin

A UART uses 8 data bits, even parity and one stop bit. The line idles high. A logic analyzer samples the line at the center of the start bit and each following bit cell and reports the following sequence of cell values, in time order:

\`Start = 0\`, \`D0 = 1\`, \`D1 = 0\`, \`D2 = 1\`, \`D3 = 0\`, \`D4 = 0\`, \`D5 = 1\`, \`D6 = 0\`, \`D7 = 1\`, \`Parity = 1\`, \`Stop = 0\`.

(a) What byte was transmitted, assuming the cells were sampled correctly?
(b) Is the parity bit correct for even parity?
(c) Is the stop bit valid?
(d) What error indications should a receiver report for this frame, and what should it do with the received byte?
(e) A transmitter and receiver are nominally configured for 115200 baud, but the receiver's bit period is 3.5 percent shorter than the transmitter's. The receiver samples each bit at its center relative to the detected start edge. Approximately where in the frame is the receiver sampling error largest, and how many bit periods of error have accumulated at the center of the stop bit? Is the stop bit still inside the sampling margin?

**Hint:** For UART, data bits arrive least-significant bit first. Even parity means the total number of ones in the data bits plus the parity bit is even. For the margin, the stop-bit center is about 9.5 bit periods after the start-bit falling edge in a frame with one start bit, eight data bits, one parity bit and one stop bit (ten bit periods total, so the stop bit center is 9.5 bit periods after the start edge).

**Solution:**

(a) D0 through D7 are 1,0,1,0,0,1,0,1. Putting D7 as the most significant bit gives \`8'b1010_0101 = 8'hA5\`.

(b) \`8'hA5\` has four ones (bits 0, 2, 5 and 7). For even parity, the parity bit should be 0 so that the total number of ones is even. The observed parity bit is 1, which makes the total odd, so the parity bit is wrong for even parity. Equivalently, \`(^8'hA5) ^ 1'b1 = 0 ^ 1 = 1\`, which is not the required even-parity result of 0.

(c) The stop bit is 0, but a valid stop bit must be 1. This is a framing error.

(d) The receiver should report a parity error and a framing error for this frame. It should not publish the byte as valid data on its normal valid/data interface; depending on the design, it may place the byte in a status register flagged as bad, raise an interrupt, or discard it. The testbench scoreboard should expect both error indications if this frame was an error-injection test, and a following valid frame should be received cleanly after the line returns to idle high.

(e) The error accumulates linearly with time from the detected start edge. At the center of bit cell \`k\` (counting the start bit as cell 0, data bits as cells 1 through 8, parity as cell 9 and stop as cell 10), the sampling point is roughly \`k + 0.5\` bit periods after the start edge. The stop bit center is at \`9.5\` nominal bit periods. With a 3.5 percent bit-period mismatch, the accumulated timing error is about \`9.5 * 0.035 = 0.3325\` bit periods, or a bit more than a third of a bit. The stop bit is the last cell, so the error is largest there. The sampling point is still inside the stop bit as long as the accumulated error is less than half a bit period (0.5 bit), and 0.3325 is less than 0.5, so the stop bit is still inside the sampling margin, though the margin is reduced to about 0.1675 bit period. A 5.5 percent mismatch would give \`9.5 * 0.055 = 0.5225\` bit periods and would push the stop-bit sample past the bit boundary, which is why a few percent is a realistic upper limit for 8-N-1 UART links and why longer frames or multiple stop bits need even tighter clocks.

### Exercise 2: Identify the SPI mode and fix the monitor

A logic analyzer captures an SPI transfer with active-low CS. Before CS asserts, SCLK is high. On the first SCLK transition after CS asserts, SCLK goes low while MOSI changes to the first data bit. On the next SCLK transition, SCLK goes high and the slave samples MOSI. A monitor configured as mode 0 reports all bytes shifted by one bit.

(a) Which SPI mode is the master using? Justify using CPOL and CPHA.
(b) Why does the mode-0 monitor report shifted bytes?
(c) The master must instead operate in mode 2. Describe the required SCLK idle level, sampling edge, launch edge and when the first data bit must be driven relative to CS and the first SCLK edge. Does only changing the monitor to mode 2 fix the system? Explain.
(d) Write the condition, as a boolean expression of SCLK, CPOL and CPHA, that identifies a sampling edge in the monitor.

**Hint:** CPOL is the idle level. CPHA=0 samples on the leading edge and launches on the trailing edge; CPHA=1 launches on the leading edge and samples on the trailing edge.

**Solution:**

(a) SCLK idles high, so CPOL=1. Data changes on the first (leading) edge, which goes from high to low, and the slave samples on the second (trailing) edge, which goes from low to high. Launching on the leading edge and sampling on the trailing edge is CPHA=1. Therefore the mode is CPOL=1, CPHA=1, which is mode 3.

(b) A mode-0 monitor expects SCLK to idle low and samples on the rising edge (the leading edge for CPOL=0). In this waveform SCLK idles high and the rising edge is the trailing edge, which occurs one half-cycle after the master launches each bit. The mode-0 monitor therefore samples each new bit after it has changed, or equivalently samples the previous bit depending on event ordering and the initial edge; the captured word is shifted by one bit relative to the true sequence. The monitor must be configured with CPOL=1 and CPHA=1.

(c) For mode 2, SCLK must idle high (CPOL=1). CPHA=0 means sampling happens on the leading edge, which for CPOL=1 is the falling edge (high to low), and data changes on the trailing edge, which is the rising edge (low to high). For CPHA=0 the first data bit must be valid before the first leading (falling) sampling edge, so CS may need to assert and MOSI must be driven with setup time before that first falling edge. Simply changing the monitor configuration to mode 2 will make the monitor model mode 2, but it will not fix a master that is actually generating mode 3 waveforms. The master configuration or RTL must also be changed to mode 2; otherwise the checker is merely describing the wrong mode. After changing the master and monitor, re-run with a mode-2-compatible slave model and verify idle level, sampling edge and first-bit setup.

(d) A sampling edge for a given CPOL and CPHA occurs when the new SCLK level equals \`CPHA ? CPOL : ~CPOL\`. Checking the four cases: mode 0 (CPOL=0, CPHA=0) gives \`~0 = 1\` (rising, leading edge) as expected; mode 1 (0,1) gives \`CPOL = 0\` (falling, trailing edge); mode 2 (1,0) gives \`~1 = 0\` (falling, leading edge); mode 3 (1,1) gives \`CPOL = 1\` (rising, trailing edge). In SystemVerilog the expression is \`sclk == (CPHA ? CPOL : ~CPOL)\`.

### Exercise 3: Decode an I2C combined transaction

An I2C bus monitor observes the following sequence on a 7-bit addressed bus:

1. START.
2. Byte \`8'hA0\` with ACK (SDA low on the ninth clock).
3. Byte \`8'h10\` with ACK.
4. Repeated START.
5. Byte \`8'hA1\` with ACK.
6. Byte \`8'hAB\` with NACK (SDA high on the ninth clock).
7. STOP.

(a) Decode the transaction at the register-transfer level. What target address, operations and data are involved?
(b) Why is the ninth bit after the last read byte a NACK rather than an ACK? Who drives the NACK?
(c) Suppose the waveform instead shows byte \`8'hA1\` followed by the target holding SDA low for every read byte and the controller never sends a NACK; what bus condition would result, and how should the controller recover?
(d) A target holds SCL low for 30 microseconds after the ninth clock of the address byte. What should the controller do, and what check should the verification environment apply?

**Hint:** A 7-bit address appears in bits 7 through 1 of the first byte. Bit 0 is 0 for write and 1 for read. During a read, the controller is the receiver and therefore drives ACK/NACK; during a write, the target drives ACK/NACK.

**Solution:**

(a) \`8'hA0\` in binary is \`1010_0000\`. Bits 7 through 1 are \`101_0000\`, so the 7-bit address is \`7'h50\` (binary \`1010000\`), and bit 0 is 0, meaning a write. The controller writes the register pointer \`8'h10\` to target address \`0x50\`. After a repeated START, \`8'hA1\` has the same 7-bit address \`0x50\` and bit 0 equal to 1, so it is a read from target \`0x50\`. The target returns \`8'hAB\`, and the controller ends the read with NACK and then STOP. This is a classic register-pointer write followed by a repeated-START read.

(b) During a read, the target transmits data and the controller receives it. The receiver is responsible for ACK or NACK on the ninth clock: the controller pulls SDA low (ACK) after each byte it wants to continue reading and releases SDA high (NACK) after the last byte it wants. The NACK tells the target to stop driving further data so the controller can issue STOP without bus contention. The target releases SDA during the ninth clock and the pull-up makes it high when the controller also releases.

(c) If the target keeps driving SDA low for every read byte, it is sending ACK after each byte, which is valid for a target that has more data. If the controller never sends a NACK and then tries to issue STOP, the target may be driving the next data bit (possibly low) while SDA is high, or the controller cannot create a STOP because SDA is held low. The bus can hang or the STOP can be missed. The controller must ensure it sends NACK after the final byte it wants and then issues STOP; if the bus is stuck low, it should detect the condition with a timeout, release its own drivers, and report an error. Recovery at the system level may require a bus-clear sequence of up to nine SCL pulses followed by STOP if the target state machine is stuck driving low, but the verification environment should first model correct controller behavior and check the target releases SDA after NACK.

(d) The target is clock-stretching: it holds SCL low after the ninth clock while it prepares a response. The controller must wait until it observes SCL actually high before proceeding with the next bit or ACK sampling. It must not count internal clock cycles as if SCL toggled. The verification environment should check that the controller's bit counter and state machine do not advance while SCL is held low, that the controller resumes cleanly after the stretch and samples the next bit at the right time, and that a stretch exceeding the specified maximum triggers a timeout error rather than hanging the bus forever. Coverage should record the stretch duration bucket and the phase in which it occurred (address ACK versus data bit).

### Exercise 4: Close coverage holes honestly

A serial block regression completes with the following coverage report:

- UART format, parity and error coverage: 100 percent. Back-to-back frame coverage: 0 percent. Baud tolerance corners: 0 percent.
- SPI mode coverage: modes 0 and 3 hit; modes 1 and 2 at 0 percent. Word length crossed with mode closes only for 8-bit words. Aborted-frame coverage: 0 percent.
- I2C transaction coverage: 7-bit writes and reads hit; 10-bit addressing at 0 percent. Clock stretch bucket above 20 cycles at 0 percent. Arbitration loss is hit only at the first address bit.

(a) For each hole, say whether it is likely untested-but-reachable, unreachable in this design configuration, or a modeling problem, and describe the test or action you would take.
(b) Why is hitting arbitration loss only at the first address bit insufficient evidence that arbitration is verified?
(c) How would you change the regression report so these holes are visible before signoff?

**Hint:** Distinguish between stimulus that simply was never generated, configurations that make a behavior impossible, and coverage sampled from the wrong source. For arbitration, think about what changes when two controllers send identical address bits and diverge later on data.

**Solution:**

(a) **UART back-to-back frames** are reachable and untested: add a test that sends consecutive bytes with no idle gap between stop bit and next start bit, including at the fastest supported baud and with FIFO nearly full so overrun/backpressure paths are exercised. **UART baud tolerance corners** are reachable and untested: test transmitter and receiver clock combinations at the positive and negative allowed mismatch limits, plus a small margin beyond the limit to verify failure behavior; if the DUT generates the baud clock from a programmable divider, test the extreme divider values. **SPI modes 1 and 2** are likely untested unless the design genuinely ties the mode to a fixed value; add mode-specific tests with a slave model configured for each mode. **SPI 16/32-bit cross holes** need tests that actually run each mode with each supported word length; if only 8-bit words are supported in this configuration, document that as an exclusion for the configuration rather than claiming the cross closed. **SPI aborted frames** are reachable corner cases if the master can be reset or CS can be deasserted early by a test fault; add a directed abort test and verify no false valid word and clean recovery. **I2C 10-bit addressing** is unreachable if the block's address width is parameterized to 7 bits; if both are supported, add 10-bit read and write tests. **Long clock stretch** is reachable if the target model can stretch that long; add a test with maximum allowed stretch and beyond-limit timeout. **Arbitration only at the first address bit** is a stimulus gap in the random collision setup or a checker that only detects loss at one position; extend the collision test to force divergence at later address bits and data bits. If the DUT does not support multi-controller mode, arbitration bins are unreachable by configuration and should be excluded with that reason, not left ambiguous.

(b) Arbitration loss at the first address bit only exercises the earliest possible collision, where the loser has sent almost nothing. It does not prove the controller handles losing after it has already shifted part of an address or data byte, where it must immediately release SDA and SCL, stop driving the remainder of the frame, possibly switch to target mode if addressed, and avoid retrying until STOP. Bugs in state cleanup after partial transmission, or in the bit counter used to decide when to release the bus, will not be seen at bit 0. You need collisions at multiple bit positions across address and data phases.

(c) Report coverage by functional group with explicit reachable bin counts, exclusions and linked tests, not as a single total percent. For each unreachable bin, list the configuration reason and who approved the exclusion. Add a "holes and exclusions" section generated from the coverage database so that 100 percent on the total does not hide a 0 percent group. Include assertion \`cover property\` results alongside covergroup results, and require that every error-injection bin has a matching recovery test.

### Exercise 5: Debug a repeated-START failure at higher speed

An I2C controller passes all tests at 100 kbit/s with repeated-START reads. At 400 kbit/s, normal single writes pass, but some repeated-START reads fail: the monitor reports that after the repeated START, the first read byte has an unexpected value and the controller sometimes samples a NACK when the target meant ACK. The waveform shows that the target stretches SCL after the repeated START address while it prepares read data, and that the controller's internal bit counter advances during the stretch. The board also has a weak pull-up, so SCL rises slowly at 400 kbit/s.

(a) List three distinct issues visible in this description and assign each to the testbench, the DUT or the board model.
(b) What is the most likely root cause of the wrong read byte and bogus NACK, and what is the fix?
(c) What assertion or checker would catch the internal-counter advance even if the final data happened to match?
(d) How should the testbench model the weak pull-up and slow rise time without hiding real timing problems?

**Hint:** Separate the clock-stretch behavior from the rise-time behavior and from the monitor's sampling point. The testbench may need a more realistic electrical model, but the DUT must still wait for SCL to be high and sample at a legal point.

**Solution:**

(a) **DUT issue:** The controller advances its bit counter during clock stretching instead of waiting for SCL to be observed high, and/or samples data at an internal scheduled time rather than when SCL is actually high. **Testbench/monitor issue:** The monitor may assume a fixed SCL period or sample at a fixed delay after the controller's nominal clock instead of at the actual SCL rising edge; if the model drives ACK/NACK values in a way that depends on nominal timing, the monitor can misdecode the ninth bit. **Board or electrical model issue:** The weak pull-up makes SCL rise slowly; at 400 kbit/s the rise time eats into the SCL high period and may violate the timing requirements or cause the controller and monitor to see different effective clock timings. Also verify the target's SCL output release timing and whether the controller's clock-stretch detection is filtered.

(b) The most likely root cause of the wrong data and bogus NACK is the controller counting internal clock cycles during the target's stretch and sampling SDA before SCL is high or before the target has updated SDA. When the target finally releases SCL and drives the read data or ACK, the controller has already moved on, so it captures an old or changing bit and interprets the NACK incorrectly. The fix is in the controller: after releasing SCL (or after each bit), wait until the synchronized SCL input is high before advancing the bit state machine and sampling SDA; add a stretch timeout; and make sure the bit counter advances on actual bus conditions. Check that the target model stretches at the right phase and that the monitor samples on the real SCL rising edge after the stretch and after SDA settles.

(c) Add a checker that tracks the controller's bit counter or output enable and compares it with actual SCL rising edges. For example, assert that when the controller is in a bit-wait state and SCL has been observed low due to stretching, the bit counter does not increment until SCL is sampled high; assert that the first data sample after a stretch occurs only on a rising edge of SCL with SDA stable; and assert that the ACK sample only occurs on the ninth SCL rising edge. At the monitor level, track the time between SCL rising edges and assert that the controller's sample event (if exposed as a state) coincides with the observed rising edge. Even without internal visibility, a bus-level checker can verify that each byte has exactly nine SCL pulses and that ACK/NACK is constant while SCL is high.

(d) Model the weak pull-up with a rise-time delay on the released SCL/SDA net (for example a distributed RC or transport delay in a gate-level or analog mixed-signal model), not by adding arbitrary delays to only one test. Use the actual open-drain resolution plus a rise-time parameter so that both the controller and target see the same slow edges, and check the I2C timing requirements (minimum high time, rise time, setup/hold) against that model. Keep an ideal zero-delay model for functional debug so slow-edge failures are clearly separated from protocol logic. If the controller's input filter rejects slow edges or the SCL high time is too short, that is a real design or board issue, not something to mask by making the monitor sample later.

## Summary

- UART, SPI, I2C and I3C fail in different ways because their timing models differ: UART recovers timing from the start edge with oversampling; SPI has an explicit clock and four CPOL/CPHA modes; I2C is open-drain with START/STOP exceptions, clock stretching and arbitration; I3C adds mode switching, dynamic addressing, in-band commands and push-pull phases.
- Verify at three layers: timing/electrical, frame/protocol and transaction. A wire-level monitor reconstructs what actually happened from pins; a protocol checker enforces rules independently; a scoreboard compares expected and actual transactions including expected errors.
- In UART, check start, LSB-first data, optional parity and stop bits; sample at bit centers with a monitor configured for the exact frame format; remember baud tolerance accumulates across the frame; synchronize the asynchronous RX pin before RTL logic samples it.
- In SPI, check SCLK idle level against CPOL, sampling edge against CPHA, exact clock count per CS frame, CS setup/hold and bit order. Loopback can make a wrong mode or shared bit-order bug look correct; use an independent monitor and slave model.
- In I2C, model open-drain drivers and pull-ups so the bus is wired-AND. Never drive a strong high. Start/stop are SDA transitions while SCL is high; data must be stable while SCL is high; the ninth clock is ACK/NACK; controllers must wait for real SCL high during clock stretching and handle arbitration loss.
- I3C verification must be mode-aware: open-drain start and push-pull data, controller/target roles, dynamic address assignment, Common Command Codes, IBI/hot-join arbitration and parity-versus-ACK handling for mixed I2C/I3C buses.
- Error injection is useful only when the scoreboard expects the error and checks recovery. Cover expected error types, partial/aborted frames, timeouts and the return to normal operation.
- Sampling discipline matters: avoid same-edge drive/sample races in synchronous protocols and delta-cycle races on event-driven open-drain buses. Sample where the specification defines the sampling point and document it.
- Coverage should come from monitors' reconstruction of bus behavior: frame format, modes, word lengths, bit order, addresses, direction, errors, clock stretch, arbitration, repeated START and cross coverage of interacting features. Pair covergroups with assertion covers and avoid global exclusions that hide holes.
- Debug from the first protocol violation on the wire, check configuration and idle levels first, separate testbench/config issues from DUT issues with a known-good model, and reproduce with minimum stimulus before returning to full traffic.
- Design and verification share a written protocol contract: frame format, supported modes, timing bounds, error responses and legal exceptions. When a checker disagrees with the DUT, the specification decides which side is wrong.

## Interview questions & answers

**Q1. Compare UART, SPI, I2C and I3C in one paragraph each.**

**A:** UART is an asynchronous point-to-point link with no clock wire; the receiver recovers timing from the start bit and samples at an agreed baud rate, using framing, optional parity and stop bits. SPI is a synchronous master-driven link with SCLK, MOSI, MISO and chip select; CPOL and CPHA define the idle clock level and sampling edge, and data is exchanged full duplex with no standard flow control. I2C is a two-wire open-drain bus with pull-ups, wired-AND signaling, 7-bit or 10-bit addressing, ACK/NACK on the ninth clock, clock stretching, repeated START and multi-controller arbitration. I3C reuses the two-wire bus and I2C compatibility but adds push-pull phases, controller/target terminology, dynamic address assignment, in-band Common Command Codes and in-band interrupts.

**Q2. How does a UART receiver recover timing, and why does oversampling help?**

**A:** The receiver detects the falling edge of the start bit with a synchronized input, waits about half a bit time to verify the start bit at its center, and then samples each data, parity and stop bit at the bit center using an oversampling clock such as 16x the baud rate. Oversampling lets the receiver locate the start edge with sub-bit resolution and, with majority voting around the bit center, reject short noise glitches. It does not eliminate cumulative baud-rate error: the sample point still drifts across the frame if the transmitter and receiver bit periods differ.

**Q3. Why is a UART loopback test insufficient, and what would you add?**

**A:** Loopback connects the DUT transmitter to its receiver, so both sides can share the same wrong baud rate, bit order or timing assumption and still communicate. It also hides idle-level problems, start-bit glitches, and compliance with timing at the pins. Add an independent wire-level monitor configured from the specification that reconstructs start, data, parity and stop fields, plus checkers for frame timing and error flags, and test against a separate reference model or transmitter.

**Q4. Explain SPI CPOL and CPHA and list the sampling and launch edges for all four modes.**

**A:** CPOL is the idle level of SCLK: 0 for low, 1 for high. CPHA selects whether data is sampled on the leading edge (CPHA=0) or trailing edge (CPHA=1) of each clock pulse. Mode 0 (CPOL=0, CPHA=0) samples on rising, launches on falling. Mode 1 (0,1) launches on rising, samples on falling. Mode 2 (1,0) samples on falling (the leading edge when idling high), launches on rising. Mode 3 (1,1) launches on falling (leading), samples on rising (trailing).

**Q5. A SPI master and slave both appear to work in loopback but fail when connected to a real slave. What are the likely causes?**

**A:** Likely causes are a mode mismatch (both sides of the loopback were actually using the same wrong edge or idle level), different chip-select framing expectations, word length or bit-order mismatch, insufficient CS setup/hold or data setup/hold time at the real slave, or a monitor that samples on the launch edge instead of the sampling edge. Check SCLK idle level, first-bit setup, edge count per CS frame and data stability at the sampling edge with an independent monitor.

**Q6. Why is I2C described as wired-AND, and what does that imply for drivers and checkers?**

**A:** Every device can only pull SDA or SCL low or release it; pull-ups bring released lines high. The bus is low if any device pulls low, which is the wired-AND behavior. A device must never drive a strong high, because another device pulling low would cause contention and X. Checkers assert that open-drain enables only accompany a drive-low value, that bus models resolve wired-AND with pull-ups, and that NACK is signaled by releasing SDA rather than driving high.

**Q7. How does clock stretching work, and how do you verify a controller handles it?**

**A:** A target stretches the clock by holding SCL low after a bit or ACK until it is ready. The controller must release SCL, wait until it observes SCL actually high before sampling SDA or advancing its bit counter, and enforce a timeout for excessive stretch. Verify with a target model that stretches at different phases and durations, including zero, maximum allowed and beyond-limit timeout. Add checks that the controller does not sample early, does not miscount bits and recovers after the stretch; cover stretch duration buckets and phases.

**Q8. How does I2C arbitration work and how would you test it?**

**A:** Multiple controllers can start a transfer simultaneously. Each controller monitors SDA while sending; if it releases SDA for a high bit but observes SDA low while SCL is high, it has lost arbitration and must stop driving SDA and SCL, and must not retry until a STOP condition. The winner continues without knowing a collision happened. Test with two controller models starting together and diverging at different address bits and data bits, including the case where the loser is addressed as a target and must switch role. Assert that the loser releases both lines at the losing bit and retries only after STOP.

**Q9. What would a protocol monitor for I2C reconstruct, and what should be left to a transaction decoder?**

**A:** The wire monitor reconstructs START, repeated START, STOP, each eight-bit byte, the ACK/NACK bit and timing violations, producing raw byte events with timestamps. Address parsing, 7-bit versus 10-bit decoding, direction, register-pointer tracking and read/write transactions belong in a separate transaction decoder. That separation makes the monitor reusable across 7-bit and 10-bit devices and keeps wire-level race and timing logic independent from transaction semantics.

**Q10. What changes when moving from I2C to I3C verification?**

**A:** The bus is still two wires and remains compatible with I2C targets, but I3C adds open-drain start followed by push-pull phases, dynamic address assignment, Common Command Codes, controller/target roles, in-band interrupts, hot-join and parity (T-bit) handling for native I3C frames. Checks must be gated by bus mode: open-drain-only assertions cannot apply during push-pull phases, ACK/NACK rules apply to legacy I2C frames while native I3C frames use parity, and the scoreboard must track address assignment events rather than assuming fixed addresses.

**Q11. What is the most common serial testbench race, and how do you eliminate it?**

**A:** Driving and sampling on the same clock edge with blocking assignments. The monitor can sample before or after the driver's update depending on process scheduling, producing false failures or hiding bugs. Eliminate it by driving on the opposite edge, using nonblocking assignments, or using clocking blocks with explicit input and output skews. For I2C, ensure SDA and SCL transitions are separated in time and avoid delta-cycle races on the open-drain nets; document the sampling point for each monitor.

**Q12. How do you know a serial verification environment is ready for signoff?**

**A:** The protocol contract is specified, monitors and checkers are independent of DUT internals and validated against known-good models, tests cover all modes, formats, timing corners, error injections and recovery, arbitration/stretch and mixed-device scenarios, and coverage from the monitors closes with explicit unreachable-bin exclusions approved against the configuration. Assertions are exercised non-vacuously, known bugs injected into the DUT are detected by the expected check, and regression results are reproducible with logged configurations and seeds. Passing tests alone is not enough; the evidence is that both the stimulus and the checks covered the specified behaviors.

## References

- IEEE Std 1800-2017, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE, 2017. Clauses on interfaces and clocking blocks, assertions, functional coverage and the programming language. Available via IEEE Xplore at https://ieeexplore.ieee.org/document/8299595.
- NXP Semiconductors, *UM10204: I2C-bus specification and user manual*, Rev. 7.0, 2021. The normative reference for I2C terminology, START/STOP conditions, addressing, arbitration, clock stretching and timing modes. Available at https://www.nxp.com/docs/en/user-guide/UM10204.pdf.
- MIPI Alliance, *MIPI I3C Specification* (and I3C Basic), MIPI Alliance. The specification family for I3C bus behavior, dynamic address assignment, Common Command Codes and in-band interrupts. Specification information at https://www.mipi.org/specifications/i3c-sensor-specification.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd edition, Springer, 2012. Practical guidance on clocking blocks, monitors, scoreboards, assertions and coverage architecture.
- Jan Axelson, *Serial Port Complete: COM Ports, USB Virtual COM Ports, and Ports for Embedded Systems*, 2nd edition, Lakeview Research, 2007. Background on asynchronous serial framing, baud rates, flow control and practical UART links.
`,
    academic: {
      "prerequisites": [
        "interfaces-clocking-blocks",
        "assertions-sva",
        "coverage",
        "uvm-monitor"
      ],
      "outcomes": [
        "Explain UART, SPI, I2C and I3C frame formats, timing rules and error conditions",
        "Build wire-level monitors that reconstruct frames and transactions independently of DUT internals",
        "Write protocol checkers and assertions for UART, SPI and I2C including open-drain, clock-stretch and framing rules",
        "Design transaction-level scoreboards that handle expected errors, aborted frames and recovery",
        "Construct coverage and test plans for protocol modes, error injection, timing corners and cross coverage",
        "Debug serial failures systematically by separating testbench races and configuration mismatches from DUT bugs",
        "Describe I3C mode-aware verification requirements relative to I2C"
      ],
      "glossary": [
        {
          "term": "UART",
          "definition": "Universal Asynchronous Receiver/Transmitter: a point-to-point serial link with no shared clock, using a start bit, LSB-first data, optional parity and stop bits at an agreed baud rate."
        },
        {
          "term": "Baud rate",
          "definition": "The symbol rate of a serial link in bits per second; UART transmitter and receiver must agree closely enough that sampling at bit centers remains within each bit across the whole frame."
        },
        {
          "term": "Oversampling",
          "definition": "Sampling an asynchronous serial input at a multiple of the bit rate (commonly 16x) to locate the start edge and sample around the center of each bit; often paired with a synchronizer and majority vote."
        },
        {
          "term": "Framing error",
          "definition": "A UART error where the stop bit is not at the expected high level, usually caused by baud mismatch, a truncated frame, a break or noise."
        },
        {
          "term": "Parity",
          "definition": "An optional UART error-detection bit making the total number of ones in the data plus parity bit even (even parity) or odd (odd parity)."
        },
        {
          "term": "Overrun",
          "definition": "A UART receiver error where a new frame completes before the previously received data is consumed, causing data loss unless buffered."
        },
        {
          "term": "SPI",
          "definition": "Serial Peripheral Interface: a synchronous full-duplex master-driven link using SCLK, MOSI, MISO and one or more chip selects, with four clock modes defined by CPOL and CPHA."
        },
        {
          "term": "CPOL",
          "definition": "Clock polarity in SPI: the idle level of SCLK, 0 for low or 1 for high."
        },
        {
          "term": "CPHA",
          "definition": "Clock phase in SPI: 0 samples data on the leading clock edge and launches on the trailing edge; 1 launches on the leading edge and samples on the trailing edge."
        },
        {
          "term": "SPI mode",
          "definition": "One of the four combinations of CPOL and CPHA (modes 0 through 3); master and slave must use the same mode for correct sampling."
        },
        {
          "term": "Chip select",
          "definition": "An active-low (usually) SPI frame delimiter that selects one slave and defines the start and end of a transfer."
        },
        {
          "term": "I2C",
          "definition": "Inter-Integrated Circuit: a two-wire open-drain bus using SDA and SCL, with 7-bit or 10-bit addressing, ACK/NACK, START/STOP conditions, clock stretching and multi-controller arbitration."
        },
        {
          "term": "Open-drain",
          "definition": "An output stage that can only pull a line low or release it; a pull-up provides the high level, and multiple open-drain outputs form a wired-AND connection."
        },
        {
          "term": "Wired-AND",
          "definition": "The bus behavior of open-drain lines with pull-ups: the line is low if any device pulls it low and high only when all devices release it."
        },
        {
          "term": "START condition",
          "definition": "In I2C, a high-to-low transition of SDA while SCL is high; it begins a transaction and may be repeated without an intervening STOP."
        },
        {
          "term": "STOP condition",
          "definition": "In I2C, a low-to-high transition of SDA while SCL is high; it ends a transaction and returns the bus to idle."
        },
        {
          "term": "Repeated START",
          "definition": "An I2C START condition issued without a preceding STOP, commonly used to change from writing a register pointer to reading data from the same target."
        },
        {
          "term": "ACK and NACK",
          "definition": "The ninth clock in an I2C byte; the receiver pulls SDA low for ACK and leaves it released high for NACK. During reads the controller drives ACK/NACK; during writes the target does."
        },
        {
          "term": "Clock stretching",
          "definition": "A target holds SCL low to pause an I2C or I3C transfer; the controller must wait until SCL is actually observed high before sampling SDA and advancing its bit counter."
        },
        {
          "term": "Arbitration",
          "definition": "In multi-controller I2C/I3C, the process where controllers sending simultaneously compare the bus with their intended bits; a controller that releases SDA high but sees low while SCL is high loses and must stop driving the bus."
        },
        {
          "term": "General call",
          "definition": "The I2C address 0000000 with the write bit, used to address all listening devices simultaneously; special rules apply and devices may ignore it."
        },
        {
          "term": "I3C",
          "definition": "MIPI I3C: a two-wire bus compatible with I2C for start/open-drain phases but adding push-pull data, controller/target roles, dynamic addresses, Common Command Codes and in-band interrupts."
        },
        {
          "term": "Dynamic address",
          "definition": "An I3C address assigned in-band by the controller after bus initialization, as distinct from a static address; monitors and scoreboards must track assignment events."
        },
        {
          "term": "Common Command Code",
          "definition": "An in-band I3C command code used for bus management such as address assignment and discovery, sent by the controller and interpreted by targets."
        },
        {
          "term": "In-band interrupt",
          "definition": "An I3C mechanism where a target requests service over the same two-wire bus, requiring controller arbitration and scheduling."
        }
      ],
      "quiz": [
        {
          "id": "serial-protocol-q1",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "Which SPI mode has CPOL=1 and CPHA=0?",
          "options": [
            "Mode 0",
            "Mode 1",
            "Mode 2",
            "Mode 3"
          ],
          "answer": 2,
          "explanation": "CPOL=1 means SCLK idles high and CPHA=0 means data is sampled on the leading edge. For an idle-high clock, the leading edge is falling, which is mode 2."
        },
        {
          "id": "serial-protocol-q2",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "An I2C controller is reading the final byte of a transfer. What should it drive on SDA during the ninth clock, and why?",
          "options": [
            "ACK (SDA low), so the target continues sending more bytes",
            "NACK (release SDA high), so the target stops driving data before STOP",
            "Drive SDA strongly high to override the target's ACK",
            "Hold SDA low until the target releases SCL"
          ],
          "answer": 1,
          "explanation": "During a read the controller is the receiver, so it drives the ninth clock: ACK means continue, NACK means the current byte is the last. Releasing SDA for NACK lets the target stop driving so the controller can issue STOP without contention."
        },
        {
          "id": "serial-protocol-q3",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "Which sequence correctly describes an 8-N-1 UART frame after an idle-high line?",
          "options": [
            "Start bit 1, data bits MSB first, stop bit 0",
            "Start bit 0, data bits LSB first, stop bit 1",
            "Start bit 0, data bits MSB first, parity bit, stop bit 0",
            "Start bit 1, data bits LSB first, two stop bits"
          ],
          "answer": 1,
          "explanation": "UART idles high, starts with a low start bit, sends data least-significant bit first, and ends with one or more high stop bits. 8-N-1 means 8 data bits, no parity and one stop bit."
        },
        {
          "id": "serial-protocol-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "An I2C device must never drive SDA or SCL strongly high; it may only pull them low or release them.",
          "answer": "True",
          "explanation": "I2C uses open-drain drivers and pull-ups. Driving strongly high can contend with another device pulling low and create X or short-circuit current. NACK is signaled by releasing SDA, not by driving high."
        },
        {
          "id": "serial-protocol-q5",
          "type": "short",
          "difficulty": "beginner",
          "question": "Give the hyphenated term for the I2C electrical signaling scheme in which devices only pull lines low or release them.",
          "answer": "open-drain",
          "explanation": "Open-drain drivers, together with pull-up resistors, form the wired-AND bus behavior used by I2C (and by I3C open-drain phases)."
        }
      ],
      "labs": [
        {
          "id": "serial-protocol-lab1",
          "title": "Build and fault-inject UART and SPI protocol monitors",
          "prompt": "Create a small self-checking testbench for a UART receiver (8-N-1 or 8-E-1) and an SPI master supporting at least two modes, for example mode 0 and mode 3, with 8-bit words. Write an independent wire-level UART monitor that samples the RX line at bit centers and reports data, parity and stop status, plus a mode-aware SPI monitor that reconstructs MOSI and MISO words and checks CS framing. Connect each monitor to a scoreboard that accepts expected items with status (normal, parity error, framing error, partial SPI word). Run clean traffic first, including back-to-back UART frames and a multi-word SPI transfer. Then inject and verify detection of at least five faults: UART parity error, UART missing stop bit, UART baud mismatch at and beyond the allowed limit, SPI partial word when CS rises early, and SPI mode mismatch between master and slave model. Restore each fault before the next. Deliver the source, a results table with the first failing check and timestamp for each fault, and a short explanation of any testbench race you had to fix while bringing up the monitors.",
          "starter": "// uart_frame_monitor module with BIT_TIME_NS, PARITY_EN, PARITY_ODD\n// spi_mode_monitor module with CPOL, CPHA, WORD_BITS, MSB_FIRST\n// scoreboard queues for expected UART bytes and SPI words\n// testbench: clean UART/SPI traffic, then five fault injections",
          "expectedOutcome": "A compiling and running testbench where clean runs report zero mismatches and correct reconstructed data for all clean frames; every injected fault is detected by the expected monitor or scoreboard check; at least one back-to-back UART test and one multi-word SPI test are included; the results table identifies the failing check, first failure time and root cause for each fault; any false or missed detection is explained with a fix to the monitor, driver or stimulus.",
          "solutionOutline": "Implement the UART monitor from the lesson with an idle-high wait, mid-start validation, LSB-first sampling, optional parity and stop-bit checking. Implement the SPI monitor with the sampling-level function sclk == (CPHA ? CPOL : ~CPOL), MSB/LSB word assembly and a partial-bit error at posedge CS. Drive UART back-to-back frames with no idle gap and SPI frames of at least two words. For parity injection, flip a data bit so the parity bit no longer matches; the monitor should report parity_ok=0 and the scoreboard should see an expected parity item. For framing injection, drive the stop bit low; the monitor reports stop_ok=0 and the scoreboard consumes the expected framing-error item. For baud mismatch, sweep the driver bit period against the monitor's BIT_TIME_NS near the calculated tolerance and record where stop sampling fails. For SPI partial word, deassert CS after 5 clocks; the monitor's posedge CS check must report the partial count and emit no valid word. For mode mismatch, run the slave model in a different CPOL/CPHA and show the captured word is corrupted or shifted; if it happens to pass in one data pattern, use patterns such as 8'hA5 and 8'h3C to expose the edge error. Ensure the driver updates data on the shift edge with nonblocking assignments or a half-cycle offset, not blocking assignments on the sampling edge.",
          "rubric": [
            {
              "criterion": "UART and SPI monitors implement correct wire-level sampling, frame reconstruction and protocol status",
              "weight": 30
            },
            {
              "criterion": "Clean tests pass with independent monitor and scoreboard evidence, including back-to-back UART and multi-word SPI",
              "weight": 20
            },
            {
              "criterion": "All five fault injections are detected by the expected layer with specific evidence",
              "weight": 30
            },
            {
              "criterion": "Results table, failure timestamps and root-cause explanations are complete and honest about missed detections",
              "weight": 20
            }
          ],
          "tool": "Any SystemVerilog simulator (for example Questa, Xcelium or VCS) or an open-source simulator with support for the SystemVerilog subset used"
        },
        {
          "id": "serial-protocol-lab2",
          "title": "Verify an I2C target with open-drain bus, clock stretching, arbitration and coverage closure",
          "prompt": "Build an I2C bus model using open-drain drivers with pull-ups, one controller model and one 7-bit target model with a small register file. Implement the bus monitor from the lesson plus a transaction decoder that handles write, read, combined write-then-read with repeated START, and 10-bit addressing as an optional extension. Add a scoreboard that checks expected register contents and error outcomes. Verify at least: normal write/read, repeated-START register read, address NACK to an absent address, controller NACK after the last read byte, target clock stretching at ACK and during data with short and long durations, and a two-controller arbitration collision where one controller loses at an address or data bit and releases the bus. Add a covergroup with address width, direction, ACK/NACK, repeated START, stretch duration buckets and arbitration loss bit position, plus recovery bins. Close all reachable bins in a regression with at least four seeds, document any unreachable bins with a configuration reason, and list every bug found and the check that detected it.",
          "starter": "// tri1 sda, scl with pull-ups and open-drain drive-low enables\n// i2c_bus_monitor + transaction decoder\n// controller and target models with stretch and NACK injection\n// covergroup cg_i2c_xfer and self-checking testbench",
          "expectedOutcome": "A compiling, self-checking I2C environment that demonstrates open-drain resolution (no strong-high drives), passes clean write/read/repeated-START tests, correctly detects injected NACK, timeout and arbitration scenarios, proves the loser releases the bus and retries only after STOP, and produces a coverage report with all reachable bins closed and documented exclusions for any mode-specific holes. The debug log explains at least one testbench race or model fix made during bring-up.",
          "solutionOutline": "Model SDA and SCL as resolved nets with pull-ups; each device drives 0 or Z through a drive-low enable, and a checker asserts the enable never accompanies a strong high. Implement the monitor's START, STOP, byte and ACK event logic and a decoder that parses 7-bit address plus R/W, tracks register pointer, handles repeated START and read termination NACK. For 10-bit addressing, parse the 11110 prefix and second address byte. Use distinct expected-error items for address NACK, read completion NACK and timeout. For stretching, have the target hold SCL low for 0 cycles, short (1-4 cycles), medium and the specified maximum; check the controller does not advance its bit counter and samples only after observing SCL high. For arbitration, instantiate two controllers with staggered or simultaneous starts and differing address/data bytes so loss occurs at several bit positions; assert the loser releases SDA and SCL immediately and waits for STOP before retrying, and if addressed as target responds correctly. Add timeout checks for stretch beyond the maximum. For coverage, sample from the decoder and bus state: cp_addr_width, cp_dir, cp_ack, cp_rstart, cp_stretch, cp_arb_loss_bit and cp_recovery; cross address width with direction, and stretch with phase/direction. Run at least four seeds and directed tests, merge coverage, and for any unhit bin determine whether it is untested-but-reachable (add a test) or impossible in that configuration (document and exclude with reason). Report all bugs and the check that found each one.",
          "rubric": [
            {
              "criterion": "Open-drain bus model, monitor and decoder are correct and independent of DUT internals",
              "weight": 25
            },
            {
              "criterion": "Normal, NACK, repeated-START, clock-stretch and arbitration tests all pass with expected outcomes",
              "weight": 30
            },
            {
              "criterion": "Protocol, timeout and arbitration-loss checks catch the injected faults and verify recovery",
              "weight": 20
            },
            {
              "criterion": "Coverage model samples real bus transactions, closes reachable bins and documents exclusions honestly",
              "weight": 15
            },
            {
              "criterion": "Report includes bug list, detection evidence and at least one testbench race or model fix with root cause",
              "weight": 10
            }
          ],
          "tool": "Any SystemVerilog simulator with covergroup support; an open-source simulator may be used if the required SystemVerilog subset is supported"
        }
      ],
      "examples": [
        {
          "id": "serial-protocol-ex1",
          "title": "UART frame monitor and SPI mode monitor",
          "language": "systemverilog",
          "compileWith": [
            "Questa",
            "Xcelium",
            "VCS"
          ],
          "runWith": "Simulate a testbench that drives idle, clean and erroneous UART frames and SPI mode 0 and mode 3 transfers, then inspect monitor status, partial-frame errors and captured words.",
          "expectedOutput": "Clean UART frames report frame_done pulses with correct LSB-first data and stop_ok=1; parity/framing injections report the expected error flags. SPI monitors emit word_valid pulses with correct MOSI/MISO words in both modes and report an error when CS rises with a non-multiple of word bits.",
          "notes": "The UART monitor is time-based and assumes a known bit period; adjust BIT_TIME_NS for the baud rate under test. The SPI monitor's posedge CS check may need a settling delay in gate-level simulation where SCLK and CS transition close together."
        },
        {
          "id": "serial-protocol-ex2",
          "title": "I2C open-drain bus monitor and pin checker",
          "language": "systemverilog",
          "compileWith": [
            "Questa",
            "Xcelium",
            "VCS"
          ],
          "runWith": "Connect the bus monitor to an open-drain I2C bus model with pull-ups and run a 7-bit write, a repeated-START read and a NACK injection.",
          "expectedOutput": "The monitor emits START, raw bytes with ACK/NACK status and STOP in order; the pin checker remains silent for valid open-drain drivers and reports an error if SDA or SCL is driven strongly high or resolves to X.",
          "notes": "The monitor uses event-driven edge detection and emits raw bytes; address and register decoding belongs in a separate transaction decoder. Drive SDA and SCL with nonblocking assignments or explicit timing offsets so events do not occur in the same delta cycle."
        }
      ],
      "references": [
        {
          "title": "IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2017,
          "clause": "Interfaces and clocking blocks, assertions, functional coverage",
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8299595"
        },
        {
          "title": "UM10204: I2C-bus specification and user manual",
          "authors": [
            "NXP Semiconductors"
          ],
          "publisher": "NXP Semiconductors",
          "year": 2021,
          "edition": "Rev. 7.0",
          "kind": "standard",
          "url": "https://www.nxp.com/docs/en/user-guide/UM10204.pdf",
          "accessed": "2026-12-31"
        },
        {
          "title": "MIPI I3C Specification and I3C Basic",
          "authors": [
            "MIPI Alliance"
          ],
          "publisher": "MIPI Alliance",
          "kind": "standard",
          "url": "https://www.mipi.org/specifications/i3c-sensor-specification",
          "accessed": "2026-12-31"
        },
        {
          "title": "SystemVerilog for Verification: A Guide to Learning the Testbench Language Features",
          "authors": [
            "Chris Spear",
            "Greg Tumbush"
          ],
          "publisher": "Springer",
          "year": 2012,
          "edition": "3rd",
          "kind": "book"
        },
        {
          "title": "Serial Port Complete: COM Ports, USB Virtual COM Ports, and Ports for Embedded Systems",
          "authors": [
            "Jan Axelson"
          ],
          "publisher": "Lakeview Research",
          "year": 2007,
          "edition": "2nd",
          "kind": "book"
        }
      ],
      "sources": [
        {
          "url": "https://ieeexplore.ieee.org/document/8299595",
          "licence": "IEEE 1800-2017 SystemVerilog standard (paraphrased; cited, not reproduced)",
          "accessed": "2026-12-31",
          "usage": "paraphrase"
        },
        {
          "url": "https://www.nxp.com/docs/en/user-guide/UM10204.pdf",
          "licence": "NXP UM10204 I2C-bus specification and user manual (paraphrased; cited, not reproduced)",
          "accessed": "2026-12-31",
          "usage": "paraphrase"
        },
        {
          "url": "https://www.mipi.org/specifications/i3c-sensor-specification",
          "licence": "MIPI Alliance I3C specification page (linked, not quoted)",
          "accessed": "2026-12-31",
          "usage": "link"
        }
      ],
      "version": "1.0",
      "reviewStatus": "in-review",
      "lastReviewed": "2026-12-31",
      "reviewers": [
        "SiliconVerse DV Curriculum"
      ],
      "tags": [
        "serial-protocols",
        "uart",
        "spi",
        "i2c",
        "i3c",
        "protocol-verification",
        "assertions",
        "coverage",
        "scoreboard",
        "clock-stretching",
        "open-drain",
        "advanced"
      ]
    }
  },
];
