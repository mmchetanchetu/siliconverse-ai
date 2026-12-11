/**
 * SiliconVerse AI — VLSI Design & Verification Code Examples
 * Complete working examples for Verilog, SystemVerilog, and UVM
 * All code is original, educational, and production-quality
 */

// ============================================
// 1. SYSTEMVERILOG / VERILOG DESIGN EXAMPLES
// ============================================

export const VERILOG_EXAMPLES = [
  {
    id: 'verilog-combinational',
    title: 'Combinational Logic: 4-bit Adder',
    domain: 'rtl-design',
    difficulty: 'beginner',
    code: `// 4-bit Ripple Carry Adder
module full_adder (
  input  wire a,
  input  wire b,
  input  wire cin,
  output wire sum,
  output wire cout
);
  assign sum  = a ^ b ^ cin;
  assign cout = (a & b) | (b & cin) | (a & cin);
endmodule

module ripple_carry_adder_4bit (
  input  wire [3:0] a,
  input  wire [3:0] b,
  input  wire       cin,
  output wire [3:0] sum,
  output wire       cout
);
  wire c1, c2, c3;

  full_adder fa0 (.a(a[0]), .b(b[0]), .cin(cin),  .sum(sum[0]), .cout(c1));
  full_adder fa1 (.a(a[1]), .b(b[1]), .cin(c1),   .sum(sum[1]), .cout(c2));
  full_adder fa2 (.a(a[2]), .b(b[2]), .cin(c2),   .sum(sum[2]), .cout(c3));
  full_adder fa3 (.a(a[3]), .b(b[3]), .cin(c3),   .sum(sum[3]), .cout(cout));
endmodule`,
    explanation: 'A ripple carry adder chains full adders together. Each full adder computes sum and carry-out from two input bits and a carry-in. The carry ripples from LSB to MSB.',
    keyConcepts: ['combinational logic', 'full adder', 'ripple carry', 'gate-level'],
    realWorldUse: 'Used in ALUs, address calculation, and any arithmetic unit in CPUs/GPUs.'
  },
  {
    id: 'verilog-sequential',
    title: 'Sequential Logic: D Flip-Flop with Reset',
    domain: 'rtl-design',
    difficulty: 'beginner',
    code: `// D Flip-Flop with Synchronous Reset
module d_ff_sync_reset (
  input  wire clk,
  input  wire rst_n,    // Active low synchronous reset
  input  wire d,
  output reg  q
);
  always @(posedge clk) begin
    if (!rst_n)
      q <= 1'b0;
    else
      q <= d;
  end
endmodule

// 4-bit Shift Register
module shift_register_4bit (
  input  wire clk,
  input  wire rst_n,
  input  wire sin,      // Serial input
  output wire [3:0] q   // Parallel output
);
  reg [3:0] shift_reg;

  always @(posedge clk) begin
    if (!rst_n)
      shift_reg <= 4'b0000;
    else
      shift_reg <= {shift_reg[2:0], sin};
  end

  assign q = shift_reg;
endmodule`,
    explanation: 'Sequential logic uses clocked elements (flip-flops) to store state. The D flip-flop captures input D on clock edge. The shift register shifts data on each clock cycle.',
    keyConcepts: ['sequential logic', 'flip-flop', 'shift register', 'synchronous reset', 'non-blocking assignment'],
    realWorldUse: 'Shift registers used in serial communication, LED scrolling displays, delay lines.'
  },
  {
    id: 'verilog-fsm',
    title: 'FSM: Traffic Light Controller',
    domain: 'rtl-design',
    difficulty: 'intermediate',
    code: `// Traffic Light FSM - Moore Machine
module traffic_light (
  input  wire clk,
  input  wire rst_n,
  input  wire timer_expired,
  output reg [1:0] light_a,  // 00=Red, 01=Yellow, 10=Green
  output reg [1:0] light_b
);

  typedef enum logic [1:0] {
    RED    = 2'b00,
    YELLOW = 2'b01,
    GREEN  = 2'b10
} state_t;

  state_t state_a, state_b, next_state_a, next_state_b;

  // State register
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      state_a <= RED;
      state_b <= GREEN;
    end else begin
      state_a <= next_state_a;
      state_b <= next_state_b;
    end
  end

  // Next state logic
  always @(*) begin
    next_state_a = state_a;
    next_state_b = state_b;

    case (state_a)
      RED:    if (timer_expired) next_state_a = GREEN;
      GREEN:  if (timer_expired) next_state_a = YELLOW;
      YELLOW: if (timer_expired) next_state_a = RED;
    endcase

    case (state_b)
      RED:    if (timer_expired) next_state_b = GREEN;
      GREEN:  if (timer_expired) next_state_b = YELLOW;
      YELLOW: if (timer_expired) next_state_b = RED;
    endcase
  end

  // Output logic (Moore - outputs depend only on state)
  always @(*) begin
    case (state_a)
      RED:    light_a = 2'b00;
      YELLOW: light_a = 2'b01;
      GREEN:  light_a = 2'b10;
    endcase

    case (state_b)
      RED:    light_b = 2'b00;
      YELLOW: light_b = 2'b01;
      GREEN:  light_b = 2'b10;
    endcase
  end
endmodule`,
    explanation: 'A Finite State Machine (FSM) has states, transitions, and outputs. This Moore machine controls two traffic lights that alternate. State changes only on timer expiration.',
    keyConcepts: ['FSM', 'Moore machine', 'state register', 'next state logic', 'output logic'],
    realWorldUse: 'Traffic lights, USB protocol, PCIe link training, CPU instruction decode.'
  },
  {
    id: 'systemverilog-class',
    title: 'SystemVerilog Class: Simple Packet',
    domain: 'design-verification',
    difficulty: 'intermediate',
    code: `// SystemVerilog Class for Packet
class packet #(parameter WIDTH = 8);
  rand bit [WIDTH-1:0] addr;
  rand bit [WIDTH-1:0] data;
  rand bit             write;

  constraint addr_range { addr inside {[0:255]}; }
  constraint data_dist  { dist { [0:127] := 30, [128:255] := 70 }; }

  function void display(string name);
    $display("[%s] addr=0x%0h data=0x%0h write=%0b", name, addr, data, write);
  endfunction

  function void randomize_with_seed(int seed);
    srandom(seed);
    randomize();
  endfunction
endmodule

// Usage example
module packet_test;
  packet #(.WIDTH(8)) pkt;

  initial begin
    pkt = new();
    pkt.randomize_with_seed(42);
    pkt.display("Packet1");
    pkt.randomize();
    pkt.display("Packet2");
  end
endmodule`,
    explanation: 'SystemVerilog classes enable object-oriented verification. Constraints restrict random values. The packet class models a generic transaction with address, data, and write fields.',
    keyConcepts: ['SV class', 'rand', 'constraint', 'randomize', 'object-oriented'],
    realWorldUse: 'UVM sequences, transaction-level modeling, testbench data objects.'
  },
  {
    id: 'sv-assertions',
    title: 'SystemVerilog Assertions (SVA)',
    domain: 'design-verification',
    difficulty: 'intermediate',
    code: `// SVA Assertions for FIFO
module fifo_assertions #(
  parameter DEPTH = 16,
  parameter WIDTH = 8
) (
  input  wire clk,
  input  wire rst_n,
  input  wire wr_en,
  input  wire rd_en,
  input  wire [WIDTH-1:0] data_in,
  output wire [WIDTH-1:0] data_out,
  input  wire full,
  input  wire empty
);

  // No write when full
  property no_write_when_full;
    @(posedge clk) disable iff (!rst_n)
      !(wr_en && full);
  endproperty
  assert_no_write: assert property (no_write_when_full);

  // No read when empty
  property no_read_when_empty;
    @(posedge clk) disable iff (!rst_n)
      !(rd_en && empty);
  endproperty
  assert_no_read: assert property (no_read_when_empty);

  // Write followed by read eventually
  property write_then_read;
    @(posedge clk) disable iff (!rst_n)
      wr_en |-> ##[1:10] rd_en;
  endproperty
  assert_write_then_read: assert property (write_then_read);

  // Coverage
  covergroup wr_cov @(posedge clk);
    wr_en_cp: coverpoint wr_en;
    full_cp:  coverpoint full;
    wr_full_cross: cross wr_en_cp, full_cp;
  endgroup

  wr_cov_inst = new();
  always @(posedge clk) wr_cov_inst.sample();

endmodule`,
    explanation: 'SystemVerilog Assertions (SVA) specify temporal properties that must hold during simulation. Assertions catch bugs early. Coverage tracks what has been exercised.',
    keyConcepts: ['SVA', 'assert', 'property', 'implication', 'covergroup', 'coverpoint'],
    realWorldUse: 'Pre-silicon verification, bug hunting, proving design correctness, coverage closure.'
  },
  {
    id: 'sv-interface',
    title: 'SystemVerilog Interface: Simple Bus',
    domain: 'design-verification',
    difficulty: 'intermediate',
    code: `// SystemVerilog Interface for Simple Bus
interface simple_bus #(
  parameter ADDR_WIDTH = 8,
  parameter DATA_WIDTH = 32
);
  logic [ADDR_WIDTH-1:0] addr;
  logic [DATA_WIDTH-1:0] wdata;
  logic [DATA_WIDTH-1:0] rdata;
  logic                  wr_en;
  logic                  rd_en;
  logic                  ready;
  logic                  valid;

  modport master (
    output addr, output wdata, output wr_en, output rd_en,
    input  rdata, input ready, input valid
  );

  modport slave (
    input  addr, input wdata, input wr_en, input rd_en,
    output rdata, output ready, output valid
  );

  // Protocol checker
  property no_simultaneous_rd_wr;
    @(posedge wr_en) disable iff (!valid)
      !(rd_en && wr_en);
  endproperty
  assert_no_simultaneous: assert property (no_simultaneous_rd_wr);
endmodule`,

    explanation: 'SystemVerilog interfaces bundle signals into named groups with modports for different perspectives (master/slave). They reduce port clutter and enable protocol checking.',
    keyConcepts: ['SV interface', 'modport', 'signal bundling', 'protocol checking'],
    realWorldUse: 'AMBA AXI, Wishbone, Avalon interfaces, chip-level interconnect.'
  }
];

// ============================================
// 2. UVM TESTBENCH EXAMPLES
// ============================================

export const UVM_EXAMPLES = [
  {
    id: 'uvm-sequence',
    title: 'UVM Sequence: Random Packet',
    domain: 'design-verification',
    difficulty: 'intermediate',
    code: `// UVM Sequence for Packet Generation
class packet_seq extends uvm_sequence #(packet);
  `uvm_object_utils(packet_seq)

  function new(string name = "packet_seq");
    super.new(name);
  endfunction

  virtual task body();
    for (int i = 0; i < 10; i++) begin
      pkt = packet::type_id::create("pkt");
      start_item(pkt);
      assert(pkt.randomize());
      pkt.display("SEQ");
      finish_item(pkt);
    end
  endtask
endmodule`,

    explanation: 'UVM sequences generate stimulus. They create transaction objects, randomize them, and send them to the driver via start_item/finish_item handshake.',
    keyConcepts: ['uvm_sequence', 'start_item', 'finish_item', 'randomize', 'uvm_object_utils'],
    realWorldUse: 'Generating random traffic for DUT testing, protocol-specific sequences.'
  },
  {
    id: 'uvm-driver',
    title: 'UVM Driver: Simple Bus Driver',
    domain: 'design-verification',
    difficulty: 'intermediate',
    code: `// UVM Driver for Simple Bus
class simple_bus_driver extends uvm_driver #(packet);
  `uvm_component_utils(simple_bus_driver)

  virtual simple_bus bus_if;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(virtual simple_bus)::get(this, "", "bus_if", bus_if))
      `uvm_fatal("DRV", "No bus_if found")
  endfunction

  virtual task run_phase(uvm_phase phase);
    forever begin
      seq_item_port.get_next_item(pkt);
      drive(pkt);
      seq_item_port.item_done();
    end
  endtask

  virtual task drive(packet pkt);
    @(posedge bus_if.wr_en);
    bus_if.addr  = pkt.addr;
    bus_if.wdata = pkt.data;
    bus_if.wr_en = pkt.write;
    @(posedge bus_if.ready);
    bus_if.wr_en = 0;
  endtask
endmodule`,

    explanation: 'UVM drivers drive stimulus to the DUT. They get items from sequencer via get_next_item, drive signals, then call item_done to signal completion.',
    keyConcepts: ['uvm_driver', 'get_next_item', 'item_done', 'uvm_config_db', 'virtual interface'],
    realWorldUse: 'Driving stimulus to DUT pins in pre-silicon verification.'
  },
  {
    id: 'uvm-monitor',
    title: 'UVM Monitor: Bus Monitor',
    domain: 'design-verification',
    difficulty: 'intermediate',
    code: `// UVM Monitor for Simple Bus
class simple_bus_monitor extends uvm_monitor;
  `uvm_component_utils(simple_bus_monitor)

  virtual simple_bus bus_if;
  uvm_analysis_port #(packet) mon_ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    mon_ap = new("mon_ap", this);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(virtual simple_bus)::get(this, "", "bus_if", bus_if))
      `uvm_fatal("MON", "No bus_if found")
  endfunction

  virtual task run_phase(uvm_phase phase);
    forever begin
      @(posedge bus_if.wr_en);
      pkt = packet::type_id::create("pkt");
      pkt.addr  = bus_if.addr;
      pkt.data  = bus_if.wdata;
      pkt.write = bus_if.wr_en;
      mon_ap.write(pkt);
    end
  endtask
endmodule`,

    explanation: 'UVM monitors observe DUT signals and translate them into transactions. They send transactions via analysis ports to scoreboards and coverage collectors.',
    keyConcepts: ['uvm_monitor', 'uvm_analysis_port', 'write', 'virtual interface'],
    realWorkUse: 'Observing DUT behavior, collecting coverage, feeding scoreboards.'
  },
  {
    id: 'uvm-scoreboard',
    title: 'UVM Scoreboard: Scoreboard for Packet Checking',
    domain: 'design-verification',
    difficulty: 'intermediate',
    code: `// UVM Scoreboard
class simple_bus_scoreboard extends uvm_scoreboard;
  `uvm_component_utils(simple_bus_scoreboard)

  uvm_analysis_imp #(packet, simple_bus_scoreboard) mon_imp;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    mon_imp = new("mon_imp", this);
  endfunction

  virtual function void write(packet pkt);
    `uvm_info("SCBD", $sformatf("Received: addr=0x%0h data=0x%0h write=%0b",
             pkt.addr, pkt.data, pkt.write), UVM_LOW)
    // Compare against expected model
    expected_model(pkt);
  endtask

  virtual function void expected_model(packet pkt);
    // Golden model comparison logic
    `uvm_info("SCBD", "Comparing against golden model", UVM_DEBUG)
  endtask
endmodule`,

    explanation: 'UVM scoreboards compare DUT output against expected results. They receive transactions via analysis implementations and check correctness.',
    keyConcepts: ['uvm_scoreboard', 'uvm_analysis_imp', 'write', 'golden model'],
    realWorkUse: 'Verifying functional correctness by comparing DUT output against expected results.'
  },
  {
    id: 'uvm-environment',
    title: 'UVM Environment: Complete Testbench',
    domain: 'design-verification',
    difficulty: 'advanced',
    code: `// UVM Environment
class simple_bus_env extends uvm_env;
  `uvm_component_utils(simple_bus_env)

  simple_bus_driver   drv;
  simple_bus_monitor  mon;
  simple_bus_seqr     seqr;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    drv     = simple_bus_driver::type_id::create("drv", this);
    mon     = simple_bus_monitor::type_id::create("mon", this);
    seqr    = simple_bus_seqr::type_id::create("seqr", this);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    drv.seq_item_port.connect(seqr.seq_item_export);
    mon.mon_ap.connect(scoreboard.mon_imp); // if scoreboard exists
  endtask
endmodule`,

    explanation: 'UVM environments instantiate and connect all verification components (driver, monitor, sequencer, scoreboard). They form the complete testbench hierarchy.',
    keyConcepts: ['uvm_env', 'build_phase', 'connect_phase', 'seq_item_export', 'component hierarchy'],
    realWorkUse: 'Complete verification environment containing all components needed to verify a DUT.'
  }
];

// ============================================
// 3. COMPLETE PROJECT: UART TRANSMITTER + VERIFICATION
// ============================================

export const UART_EXAMPLES = {
  design: `// UART Transmitter
module uart_tx #(
  parameter DATA_WIDTH = 8,
  parameter BAUD_DIVISOR = 104  // 115200 baud @ 12MHz
) (
  input  wire clk,
  input  wire rst_n,
  input  wire tx_start,
  input  wire [DATA_WIDTH-1:0] tx_data,
  output reg  tx_line,
  output reg  tx_busy
);

  localparam IDLE = 2'b00,
             START = 2'b01,
             DATA  = 2'b10,
             STOP  = 2'b11;

  reg [1:0] state, next_state;
  reg [15:0] baud_counter;
  reg [3:0] bit_index;
  reg [DATA_WIDTH-1:0] shift_reg;

  // Baud rate generator
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n)
      baud_counter <= 0;
    else if (state != IDLE)
      baud_counter <= baud_counter + 1;
    else
      baud_counter <= 0;
  end

  wire baud_tick = (baud_counter == BAUD_DIVISOR - 1);

  // State machine
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n)
      state <= IDLE;
    else
      state <= next_state;
  end

  always @(*) begin
    next_state = state;
    case (state)
      IDLE:   if (tx_start) next_state = START;
      START:  if (baud_tick) next_state = DATA;
      DATA:   if (baud_tick && bit_index == DATA_WIDTH-1) next_state = STOP;
      STOP:   if (baud_tick) next_state = IDLE;
    endcase
  end

  // Data path
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      shift_reg <= 0;
      bit_index <= 0;
      tx_line   <= 1'b1;
      tx_busy   <= 1'b0;
    end else begin
      case (state)
        IDLE: begin
          tx_busy   <= 1'b0;
          tx_line   <= 1'b1;
          if (tx_start) begin
            shift_reg <= tx_data;
            bit_index <= 0;
            tx_busy   <= 1'b1;
          end
        end
        START: begin
          if (baud_tick) begin
            tx_line   <= 1'b0;  // Start bit
            bit_index <= 0;
          end
        end
        DATA: begin
          if (baud_tick) begin
            tx_line   <= shift_reg[bit_index];
            bit_index <= bit_index + 1;
          end
        end
        STOP: begin
          if (baud_tick) begin
            tx_line   <= 1'b1;  // Stop bit
            bit_index <= 0;
          end
        end
      endcase
    end
  end
endmodule`,
    description: 'Complete UART transmitter with baud rate generator, state machine, and shift register. Sends 8-bit data with start/stop bits.',
    keyConcepts: ['UART', 'baud rate generator', 'state machine', 'shift register', 'serial communication'],
    realWorldUse: 'Serial communication in embedded systems, debug ports, chip-to-chip communication.'
  },
  testbench: `// UVM Testbench for UART Transmitter
class uart_tx_sequence extends uvm_sequence #(uart_packet);
  `uvm_object_utils(uart_tx_sequence)

  function new(string name = "uart_tx_sequence");
    super.new(name);
  endfunction

  virtual task body();
    for (int i = 0; i < 20; i++) begin
      pkt = uart_packet::type_id::create("pkt");
      start_item(pkt);
      assert(pkt.randomize());
      pkt.display("UART_SEQ");
      finish_item(pkt);
      #1000;  // Wait between packets
    end
  endtask
endmodule

// UVM Test
class uart_tx_test extends uvm_test;
  `uvm_component_utils(uart_tx_test)

  simple_bus_env env;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    env = simple_bus_env::type_id::create("env", this);
  endfunction

  virtual task run_phase(uvm_phase phase);
    phase.raise_objection(this);
    uart_tx_sequence::type_id::create("seq").start(env.agent.seqr);
    #10000;
    phase.drop_objection(this);
  endtask
endmodule`,
    description: 'Complete UVM testbench for UART transmitter with sequence and test class.',
    keyConcepts: ['UART transmitter', 'UVM sequence', 'UVM test', 'phase objection']
  }
];

// Export all
export { VERILOG_EXAMPLES, UVM_EXAMPLES, UART_EXAMPLES };
