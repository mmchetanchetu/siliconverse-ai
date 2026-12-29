import type { LearningTopic } from '../types';

export const dvConnectivityTopics: LearningTopic[] = [
  {
    slug: 'interfaces-clocking-blocks',
    name: 'Interfaces & Clocking Blocks',
    difficulty: 'beginner',
    estimatedMinutes: 36,
    summary: 'Connectivity building blocks in SystemVerilog: interfaces that bundle signals, modports that define directions per role, clocking blocks that eliminate sampling and driving races, and virtual interfaces that let classes drive and observe real hardware signals.',
    keyConcepts: [
      'Interfaces group signals, clocks, resets and protocol tasks into one reusable port type',
      'Modports define direction and access per connected module (master, slave, monitor)',
      'Interface parameters and typedefs make a protocol block reusable across widths and instances',
      'Clocking blocks: clocking event, default input/output skew, input #1step sampling and output #0 driving semantics',
      'Synchronous drive and sample through clocking block handles; avoiding races with DUT flops',
      'Virtual interfaces: declaration, passing via uvm_config_db, null checks',
      'Using interfaces in class-based testbenches; interface tasks as simple BFMs',
      'Common mistakes: modport direction clashes, clocking a signal you also read raw, missing virtual interface or wrong clocking block skew'
    ],
    body: `## Overview

A testbench communicates with a design through signals. In plain Verilog you would repeat long port lists on every module, connect each signal by hand at every level, and time every drive and sample by hand. SystemVerilog gives you three linked constructs that make that work manageable: the **interface** (a named bundle of signals, tasks and assertions), the **modport** (a per-port view that gives each connected module the signal directions and operations appropriate to its role), and the **clocking block** (a cycle-accurate sampling and driving abstraction that eliminates races).

The fourth piece, the **virtual interface**, connects this hardware view to class-based testbenches. A class cannot contain a hierarchical reference to an interface instance, but it can hold a handle of type \`virtual my_if\` that points at one. That handle is how UVM drivers drive pins and monitors sample them.

This lesson builds a complete valid/ready interface from scratch, explains modports and clocking blocks in timing detail, and shows how a UVM-style class uses a virtual interface safely.

## What you'll learn

- Declare a parameterised interface that bundles signals, clocking blocks, modports and helper tasks.
- Explain what each modport allows a connected module to drive or read, and why wrong directions cause compile errors.
- Draw the timing of a clocking block with input skew \`#1step\` and output skew \`#0\`, distinguishing what the DUT samples on a clock edge from what the driver changes after it.
- Drive and sample signals through a clocking block handle in a module or interface task.
- Pass a virtual interface into a class through \`uvm_config_db\` and verify that the handle is not null before use.
- Recognise and fix the classic interface, modport and clocking-block bugs, including double driving and clocking-block misuse.

## Getting the most out of this lesson

Think of an interface as a **cable with a connector standard**. The signals are the wires; the modports are the pinouts for each role (master plug, slave socket, monitor probe); the clocking block is the timing specification that says when a signal is valid on that cable.

When writing your first interface, keep it small: one clock, one reset, one handshake and one data bus. Compile it with two simple modules (a driver and a responder) before adding clocking blocks, then add the clocking block and watch the difference in the waveform at a clock edge. Hands-on observation of the sampling point is the fastest way to internalise why clocking blocks exist.

## Interfaces: bundling a protocol

An interface is declared like a module but instantiated inside the testbench and passed around as a port type:

~~~systemverilog
interface valid_ready_if #(
  parameter int DATA_W = 32,
  parameter int TAG_W  = 4
) (
  input logic clk,
  input logic rst_n
);
  logic              valid;
  logic              ready;
  logic [DATA_W-1:0] data;
  logic [TAG_W-1:0]  tag;
  logic              last;
  logic [1:0]        resp;

  // Helper task usable by a simple BFM or by modules via this interface
  task automatic drive_idle();
    valid <= 1'b0;
    data  <= '0;
    tag   <= '0;
    last  <= 1'b0;
  endtask
endinterface
~~~

Key design choices:

- **Parameters for widths.** A parameterised interface lets the same protocol block serve 32-bit and 64-bit buses without duplicating declarations. Testbench code that needs the width can use the interface's parameter or derive it from the signal.
- **Clock and reset as inputs.** In most styles the clock and reset are generated at the top level and passed *into* the interface as input ports, so the interface itself contains no clock generator. They remain accessible inside the interface for clocking blocks and assertions.
- **Helper tasks.** Small tasks such as \`drive_idle\` or assertion helpers can live in the interface. They are optional; many teams keep all driving in a UVM driver class and keep the interface purely structural.
- **Avoid initial blocks that drive DUT-like behaviour** in a general-purpose interface. Put stimulus generation in the driver, or in a clearly named BFM interface for simple directed testbenches.

### Instantiating an interface

~~~systemverilog
module tb_top;
  import uvm_pkg::*;
  \`include "uvm_macros.svh"

  logic clk = 1'b0;
  logic rst_n;
  always #5 clk = ~clk;

  valid_ready_if #(.DATA_W(32), .TAG_W(4)) vif (.clk(clk), .rst_n(rst_n));

  initial begin
    rst_n = 1'b0;
    repeat (5) @(posedge clk);
    rst_n = 1'b1;
  end

  initial begin
    uvm_config_db#(virtual valid_ready_if)::set(null, "*", "vif", vif);
  end

  initial run_test();
endmodule
~~~

The instance name \`vif\` in \`tb_top\` is a real interface instance. The class-side variable also called \`vif\` (in a driver or monitor) is a *virtual interface handle* pointing at it. They are different things: the instance exists in the hardware hierarchy, the handle exists in the class and points to the instance.

> **Quick check:** Can a \`class\` declare a member of type \`valid_ready_if\` directly, without \`virtual\`? **Answer:** No. Interface names are not data types for variables in classes; the class member must be \`virtual valid_ready_if vif;\`. The virtual keyword makes the variable a handle that can point to any instance of that interface type (and supports parameterised interfaces when the class knows the parameters).

## Modports: who may drive what

In a real bus, the master drives valid and data, the slave drives ready and response, and a monitor only reads everything. Without modports, a connected module could accidentally drive a signal the other module also drives, causing multi-driven X values at compile/elaboration or simulation. A modport describes one role's view of the interface:

~~~systemverilog
interface valid_ready_if #(parameter int DATA_W = 32, parameter int TAG_W = 4) (
  input logic clk,
  input logic rst_n
);
  logic              valid;
  logic              ready;
  logic [DATA_W-1:0] data;
  logic [TAG_W-1:0]  tag;
  logic              last;
  logic [1:0]        resp;

  clocking mcb @(posedge clk);
    default input #1step output #0;
    output valid, data, tag, last;
    input  ready, resp;
  endclocking

  clocking mon_cb @(posedge clk);
    default input #1step;
    input valid, ready, data, tag, last, resp;
  endclocking

  modport master (clocking mcb, input clk, rst_n, ready, resp);
  modport slave  (clocking mcb, input clk, rst_n, valid, data, tag, last,
                  output ready, resp);
  modport monitor (clocking mon_cb, input clk, rst_n, valid, ready, data, tag, last, resp);
endinterface
~~~

Using modports on module ports:

~~~systemverilog
module bus_master (
  input  logic clk,
  input  logic rst_n,
  valid_ready_if.master m
);
  // m.valid, m.data, m.tag, m.last are outputs from this module's perspective
  // m.ready, m.resp are inputs
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      m.valid <= 1'b0;
      m.data  <= '0;
      m.tag   <= '0;
      m.last  <= 1'b0;
    end else begin
      // protocol logic driving m.valid etc.
    end
  end
endmodule

module bus_slave (
  input  logic clk,
  input  logic rst_n,
  valid_ready_if.slave s
);
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      s.ready <= 1'b0;
      s.resp  <= 2'b00;
    end else begin
      // respond to s.valid and drive s.ready / s.resp
    end
  end
endmodule
~~~

Rules to remember:

- A modport entry without \`input\` or \`output\` (such as \`clocking mcb\`) makes the clocking block available through that modport. Clocking block signals carry their own directions (output for \`valid\`, input for \`ready\`), so module code using a modport writes \`m.mcb.valid <= 1'b1;\` rather than touching raw signals.
- A modport that lists \`input clk\` lets the connected module read the clock. Listing raw signals as inputs alongside a clocking block is fine; the raw input gives access inside \`always_ff\` sensitivity lists while the clocking block controls race-free access.
- Modports are not enforced across hierarchical references or through a virtual interface unless you declare the virtual interface with the modport type. They are enforced through module ports and (optionally) virtual interface modport types.
- Direction mistakes surface at compile time: attempting to drive a signal marked input in a modport produces an error. That is exactly what you want.

> **Quick check:** A monitor is connected through \`valid_ready_if.monitor\`. Its code tries \`mon.valid <= 1'b0;\`. What happens? **Answer:** \`valid\` is not an output of the monitor modport, so the compiler rejects the assignment (or the modport has no drive capability for it). Monitors must be strictly passive; modports can help enforce that discipline.

## Clocking blocks: race-free sampling and driving

The classic SystemVerilog race is:

~~~systemverilog
// Racy module-style driving
always @(posedge clk)
  if (valid && ready) data_q <= data;   // DUT samples data on the edge
always @(posedge clk)
  data <= next_data;                    // testbench also changes data on the same edge
~~~

Both processes trigger on the same edge. Depending on event ordering, the DUT may sample the old or new \`data\`. In RTL simulation the order may happen to work, then change when code is recompiled or when the testbench runs in a different simulator, and in gate-level simulation with real clock delays the race becomes real.

A **clocking block** solves this by separating the sampling point from the driving point:

~~~systemverilog
clocking mcb @(posedge clk);
  default input #1step output #0;
  output valid, data, tag, last;
  input  ready, resp;
endclocking
~~~

- **Clocking event:** \`@(posedge clk)\` (or a named event). Every timing reference in the block is relative to this event.
- **Input skew \`#1step\`:** the value of an input signal is sampled one time step before the clock event. For the testbench, this is the value that existed just before the edge — the same value the DUT's flip-flops saw. Reads like \`mcb.ready\` return that sampled value.
- **Output skew \`#0\`:** a value assigned with the clocking drive operator \`<=\` (for example \`vif.mcb.valid <= 1'b1;\`) is driven in the Re-NBA region of the current time step, after the DUT's active/NBA logic has executed for the edge. The DUT sees the new value on the *next* edge, not the current one.
- **Default skews:** \`default input #1step output #0;\` applies to all inputs and outputs in the block that don't override it. Using different skews (for example \`input #2ns\`) is legal but rarely needed for synchronous RTL interfaces; \`#1step\` and \`#0\` are the standard choices for testbenches.

### The valid/ready timing picture

Suppose the driver wants to send one beat with \`data = 0xAA\`. Using the clocking block:

~~~systemverilog
task automatic send_beat(input logic [31:0] d);
  vif.mcb.valid <= 1'b1;
  vif.mcb.data  <= d;
  do @(vif.mcb); while (vif.mcb.ready !== 1'b1);
  vif.mcb.valid <= 1'b0;
endtask
~~~

Trace the edges:

| Edge | Driver action at/after edge | DUT samples at edge | Comment |
|---|---|---|---|
| Edge 0 | \`valid <= 1\`, \`data <= 0xAA\` driven after edge 0 | sees previous valid=0 | initial idle edge |
| Edge 1 | loop \`@(vif.mcb)\` wakes, reads pre-edge \`ready\` (say 0) | sees valid=1, data=0xAA, ready=0 | stall; driver leaves valid/data unchanged |
| Edge 2 | wakes, reads pre-edge \`ready\` (say 1) | sees valid=1, data=0xAA, ready=1 | transfer happens at edge 2 |
| After edge 2 | loop exits; \`valid <= 0\` driven after edge 2 | — | DUT will sample valid=0 at edge 3 |

The driver always reads \`ready\` as the DUT saw it just before the edge (\`#1step\` sampling) and always changes \`valid\`/\`data\` after the edge (\`#0\` output drive). No process ordering can change this, which is why the pattern is portable across simulators.

If the driver instead used \`@(posedge vif.clk); vif.valid <= 1;\` with raw non-blocking assignments, the assignment happens in the NBA region of the *current* edge, so on the next edge the DUT sees it — the same effect in ideal RTL. The difference appears when code reads outputs at the same edge, mixes blocking assignments, has clock skew or gate delays, or inadvertently writes raw signals in one place and clocking outputs in another. Using the clocking block consistently makes the intended timing explicit.

### Accessing clocking signals

Inside a module connected through a modport, reference the clocking block: \`m.mcb.valid\`. Inside a class with a virtual interface: \`vif.mcb.valid\`. Inside the interface itself: \`mcb.valid\`. The clocking block is both an object for drive/sample operators and an event: \`@(vif.mcb)\` waits for the next clocking event.

Synchronous drives use \`<=\` on a clocking block signal: \`vif.mcb.valid <= 1'b1;\`. A blocking assignment or a raw write (\`vif.valid = 1\`) bypasses the skew and reintroduces races.

## Virtual interfaces in classes

A class cannot contain hierarchical paths, so it receives a handle:

~~~systemverilog
class my_driver extends uvm_driver #(my_item);
  \`uvm_component_utils(my_driver)

  virtual valid_ready_if vif;   // handle to the interface instance

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(virtual valid_ready_if)::get(this, "", "vif", vif))
      \`uvm_fatal("NOVIF", $sformatf("valid_ready_if not set for %s", get_full_name()))
  endfunction

  task run_phase(uvm_phase phase);
    wait (vif.rst_n === 1'b1);
    forever begin
      my_item req;
      seq_item_port.get_next_item(req);
      vif.mcb.valid <= 1'b1;
      vif.mcb.data  <= req.data;
      do @(vif.mcb); while (vif.mcb.ready !== 1'b1);
      vif.mcb.valid <= 1'b0;
      seq_item_port.item_done();
    end
  endtask
endclass
~~~

The testbench sets the handle in \`tb_top\` with \`uvm_config_db#(virtual valid_ready_if)::set(null, "*", "vif", vif);\`. The path argument \`"*"\` matches every component; in a larger testbench you would scope it to the agent or driver path (\`"uvm_test_top.env.agent.drv"\`) to avoid ambiguity.

### Modport-qualified virtual interfaces

If you want the class to see only a role, declare a modport-qualified virtual interface:

~~~systemverilog
virtual valid_ready_if.master vif_m;
virtual valid_ready_if.monitor vif_mon;
~~~

Assignment requires the interface instance to be compatible: a virtual modport handle can be assigned from a full interface instance or a matching modport. The modport-qualified handle enforces directions: a monitor class with \`virtual valid_ready_if.monitor\` cannot drive outputs, catching mistakes at compile time.

### Passing interface configuration

Only scalar config values that are truly static (address widths, timeouts) should be passed as separate fields. The virtual interface itself is the cleanest way for classes to reach signals and their clocking blocks. Never pass individual signal values through config_db; pass the interface handle once in \`build_phase\` and use it throughout.

## Common beginner mistakes

1. **Driving a signal from two modules because the modport was omitted.** A testbench module and a BFM both drive \`valid\`; the signal becomes X and the DUT misbehaves. Define modports that give ownership of each signal to one role, and connect ports with those modports.
2. **Forgetting \`virtual\` when declaring an interface handle in a class.** \`valid_ready_if vif;\` in a class does not compile or does not behave as a handle; class members that reference an interface instance must be \`virtual valid_ready_if\`.
3. **Null virtual interface.** The \`uvm_config_db::get\` returned 0 (wrong path, wrong key, wrong type, or set after build) and the handle stays null; the first \`vif.mcb...\` access crashes or does nothing. Always check the return value and call \`uvm_fatal\` (or at least \`uvm_error\` and return) before use.
4. **Mixing raw writes and clocking-block writes to the same signal.** One code path uses \`vif.valid <= 1\` and another uses \`vif.mcb.valid <= 1\`; the raw write bypasses the output skew and causes exactly the race the clocking block was meant to prevent. Drive each signal from one place and one mechanism.
5. **Reading an input through the raw signal at the clock edge.** \`@(posedge clk); if (vif.ready) ...\` reads \`ready\` after the edge in the active region, potentially seeing post-edge values. Use the clocking block input (\`vif.mcb.ready\`) which has \`#1step\` sampling.
6. **Clocking block declared with the wrong event or wrong signals.** For example putting \`ready\` in the driver's output list when the driver should sample it, or omitting the clocking event. Check each signal's direction from the perspective of the code that uses the block.
7. **Using a blocking assignment on a clocking signal.** \`vif.mcb.valid = 1\` bypasses the clocking drive semantics (the drive should use \`<=\`). Use the clocking drive operator.
8. **Putting initial stimulus inside a reusable interface.** When the interface is instantiated twice, both instances drive stimulus at time zero and fight each other or double the traffic. Keep stimulus in the test or driver; keep the interface structural (plus helper tasks/BFMs if intended).
9. **Parameter mismatch between interface instance and virtual interface type.** A \`virtual valid_ready_if\` (default DATA_W=32) handle cannot cleanly point to a \`valid_ready_if #(.DATA_W(64))\` instance without matching the parameterised type. Declare the virtual interface with the same parameters or use a typedef you apply consistently.
10. **Assuming a clocking block delays raw reads.** The skew applies when you access through the clocking block (\`mcb.sig\`) and when you drive through it with \`<=\`. Reading \`vif.ready\` (raw) still reads the current raw value. Clocking-block benefits apply only where you use the block.

## Practice exercises

### Exercise 1: Build a two-module valid/ready link with three modports

Create \`valid_ready_if\` with \`master\`, \`slave\` and \`monitor\` modports. Write a simple \`bus_master\` module that sends five beats (data = 1..5) with valid/ready handshake, a \`bus_slave\` module that asserts \`ready\` after a pseudo-random 0-3 cycle delay and returns \`resp = 2'b00\`, and a \`bus_monitor\` module that counts completed beats and prints data on each. Connect all three through the modports in \`tb_top\` and check the monitor prints exactly five beats in order.

Hint: drive \`valid\` in the master only after reset; in the slave, a small LFSR or \`$urandom_range(0,3)\` decides the ready delay per beat. The monitor condition is \`valid && ready\` on the rising edge, sampled before NBA updates.

**Worked solution outline:** Declare the interface with all signals and three modports. Master: FSM that asserts valid with data counter, waits for ready at the clock edge, increments counter, deasserts valid after 5th beat. Slave: when valid && !ready, countdown a random delay then assert ready for one cycle; clear on handshake. Monitor: increment a counter on each edge where valid && ready and \`$display\` the data. Simulation ends when the master finishes and monitor count == 5. Compile errors if any module tries to drive through an input modport confirm the modports are wired correctly.

### Exercise 2: Convert racy stimulus to a clocking block and compare waveforms

Write a small synchronous FIFO or shift register DUT and a testbench that drives its inputs using raw \`@(posedge clk) data <= ...\` assignments. Add an SVA or procedural check that fails if data changes at the clock edge in a way that makes the DUT sample the wrong value. Then rewrite the testbench to declare a clocking block with \`default input #1step output #0\`, drive through \`cb.data <= ...\`, and sample DUT outputs through \`cb.dout\`. Compare the waveform and the sampled values at each edge. Document in one paragraph why the clocking block version cannot race.

Hint: put the clocking block inside the interface, instantiate the interface in \`tb_top\`, and use the interface handle in the testbench module. For the DUT, check \`dout\` on the clocking event after driving inputs in previous cycles.

**Worked solution outline:** The racy version may pass in one simulator or ordering but the check on \`data\` stability around the edge reveals the risk. The clocking version: every drive schedules output after the edge; every read of \`cb.dout\` returns the value sampled just before the edge. Feed a known sequence 0xA5, 0x5A, 0x3C through the DUT and compare with expected shift register outputs sampled through \`cb\`. No signal changes in the active region of the clock edge from the testbench side.

### Exercise 3: Virtual interface delivery with modport checks and null protection

Wrap the valid/ready link in a UVM-style testbench: a driver class with \`virtual valid_ready_if.master vif\`, a monitor class with \`virtual valid_ready_if.monitor vif_mon\`, each retrieving its handle in \`build_phase\` via \`uvm_config_db\`. Set both handles in \`tb_top\`. Then deliberately misconfigure the driver path so \`get\` fails, and verify your code reports a clear \`uvm_fatal\` with the component path and key instead of crashing on a null handle. Restore the configuration and run a short sequence of ten items through a slave BFM.

Hint: remember that a modport-qualified virtual interface can still be assigned from the full interface instance; the set type must exactly match the get type (\`virtual valid_ready_if.master\` vs \`virtual valid_ready_if.monitor\` are different config_db types).

**Worked solution outline:** \`tb_top\` sets \`uvm_config_db#(virtual valid_ready_if.master)::set(null, "uvm_test_top.env.agent.drv", "vif", vif)\` and similarly for the monitor with the monitor type and path. Driver and monitor check \`get\` return values and fatal if zero. With a wrong key or path, the fatal message names the component and missing key. With correct setup, the driver toggles valid/data through the clocking block and the monitor counts ten handshakes and compares data order with the sequence.

## Summary

- An interface bundles signals, parameters, clocking blocks, modports and optional helper tasks into a reusable protocol port type; instantiate it in \`tb_top\` and connect modules or BFMs to it.
- Modports define directions and clocking-block access per role, preventing multiple drivers and letting the compiler reject illegal accesses.
- A clocking block fixes sampling and driving instants relative to a clock event: input skew \`#1step\` samples just before the edge (what the DUT sees), output skew \`#0\` drives after the edge.
- Always drive clocking signals with \`<=\` and read them through the clocking block; mixing raw accesses with clocking accesses defeats the race protection.
- Classes reach interfaces through virtual interface handles retrieved in \`build_phase\` from \`uvm_config_db\`, with explicit null checks and optional modport qualification.
- Keep testbench stimulus out of reusable interfaces; keep the interface structural and let drivers/tests control activity.

## Interview questions & answers

**Q1. What is a SystemVerilog interface and why is it useful?** **A:** It is a named bundle of signals, clocking blocks, modports, tasks and assertions that can be instantiated and passed as a port. It replaces long repeated port lists, keeps protocol-related declarations in one place, enables reusable BFMs and VIPs, and provides a clean type for virtual interfaces used by classes.

**Q2. What is a modport and what happens if you drive a signal declared as an input in a modport?** **A:** A modport is a view of an interface that specifies signal directions and available tasks/clocking blocks for a particular role. A module connected through that modport cannot drive an input signal; the compiler reports an error. This enforces ownership and prevents multi-driven nets.

**Q3. Explain clocking block input skew #1step and output skew #0.** **A:** Input skew \`#1step\` samples the signal one time step before the clocking event, giving the value present just before the edge (what DUT flops sampled). Output skew \`#0\` drives the new value in the Re-NBA region of the current time step, after the DUT has sampled the edge, so the DUT sees the new value on the next clock edge. Together they remove races between testbench and DUT.

**Q4. Why can't a class use an interface instance directly, and what is a virtual interface?** **A:** A class has no hierarchical location in the module instance tree, so it cannot reference signals by hierarchical path. A virtual interface is a variable type (\`virtual my_if\`) that holds a handle to an actual interface instance; the instance is created in \`tb_top\`, and the handle is passed to the class (typically via \`uvm_config_db\`).

**Q5. How do you pass a virtual interface to a UVM component, and what checks should you perform?** **A:** In \`tb_top\`, call \`uvm_config_db#(virtual my_if)::set(null, "uvm_test_top.env.agent.drv", "vif", vif)\` (or a wildcard path) before \`run_test()\` starts. In the component's \`build_phase\`, call \`uvm_config_db#(virtual my_if)::get(this, "", "vif", vif)\` and check the return value; if zero, report \`uvm_fatal\` with component name and key so a missing configuration fails immediately instead of causing a null-handle crash.

**Q6. What is the difference between a full virtual interface and a modport-qualified one?** **A:** \`virtual my_if\` exposes every signal, task and clocking block of the interface. \`virtual my_if.monitor\` restricts access according to the monitor modport, so driving an output signal is a compile error. The qualified type is safer for monitors and passive components; note the config_db set/get types must match exactly.

**Q7. Can a clocking block have different skews per signal?** **A:** Yes. A \`default\` skew line sets defaults, and individual signals can override with their own skew, for example \`input #2ns ready;\` or \`output #5ns data;\`. For synchronous RTL interfaces the default \`input #1step output #0\` is standard; custom skews are used to model interface timing in gate-level or board-level testbenches.

**Q8. What does @(vif.mcb) wait for, and how does it differ from @(posedge vif.clk)?** **A:** \`@(vif.mcb)\` waits for the clocking block's clocking event (here a rising edge of the clock as defined in the block) and, when the process resumes, clocking-block inputs have been sampled with the configured input skew. \`@(posedge vif.clk)\` resumes in the active region of the clock edge before all sampling/driving semantics of the clocking block apply, so reading signals then can race. The clocking-block wait also follows the interface's clocking definition if it changes (for example to a different clock).

**Q9. How can an interface include reusable protocol checking or BFM tasks?** **A:** You can declare SVA properties/assertions, coverage, and named tasks/functions inside the interface. Modules and virtual interfaces can call the tasks. For parameterised, configurable VIPs, teams often put assertions and simple bus-functional tasks in the interface and keep class-based stimulus/driving in UVM components that use the virtual interface.

**Q10. How do you avoid multiple drivers on an interface?** **A:** Define modports with explicit directions and connect each module through its role modport. Keep all stimulus in one driver component (or one BFM), never in multiple initial blocks, and use virtual interface modport types for classes to catch illegal drive attempts. Compile with lint or simulation checkers that flag multiple drivers.

## References

- IEEE 1800-2017 SystemVerilog LRM - Clause 3 (interfaces and modports), Clause 14 (clocking blocks), Clause 8 (classes and virtual interfaces).
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - interfaces, clocking blocks and virtual interfaces.
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - connecting virtual interfaces to UVM components.
- Stuart Sutherland, *SystemVerilog for Design*, 2nd edition, Springer, 2006 - interface and modport design guidelines.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['systemverilog-basics', 'oop-concepts'],
      outcomes: [
        'Declare and instantiate a parameterised SystemVerilog interface for a valid/ready protocol',
        'Define master, slave and monitor modports and explain compiler enforcement of directions',
        'Apply clocking blocks with input #1step and output #0 to eliminate sampling and driving races',
        'Pass virtual interfaces (including modport-qualified ones) into classes via uvm_config_db with null checks',
        'Diagnose and fix common interface, modport and clocking mistakes such as multiple drivers and raw/clocking mix-ups'
      ],
      glossary: [
        { term: 'Interface', definition: 'A named SystemVerilog construct bundling signals, modports, clocking blocks, tasks and assertions that can be passed as a module port or referenced by a virtual interface.' },
        { term: 'Modport', definition: 'A per-role view of an interface that declares directions of signals and available clocking blocks/tasks for connected modules.' },
        { term: 'Clocking block', definition: 'A construct inside an interface or module that defines a clocking event and input/output skews for race-free sampling and driving.' },
        { term: 'Input skew #1step', definition: 'Sampling offset that captures an input value one time step before the clocking event, matching what DUT flip-flops sample.' },
        { term: 'Output skew #0', definition: 'Driving offset that applies a clocking-block drive in the Re-NBA region of the current time step, after the DUT has sampled the edge.' },
        { term: 'Virtual interface', definition: 'A handle type (virtual my_if) allowing class objects to reference an actual interface instance created in the module hierarchy.' },
        { term: 'Clocking event', definition: 'The event expression of a clocking block (often @(posedge clk)) that defines when its inputs are sampled and outputs driven; @(cb) waits on it.' },
        { term: 'BFM', definition: 'Bus Functional Model: a module or interface task set that drives and samples a bus according to protocol for testbench use.' }
      ],
      quiz: [
        {
          id: 'interfaces-clocking-blocks-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which declaration correctly declares a class member that references an instance of interface my_if?',
          options: ['my_if vif;', 'virtual my_if vif;', 'interface my_if vif;', 'modport my_if vif;'],
          answer: 1,
          explanation: 'Class members referring to interface instances must be declared as virtual interface handles: virtual my_if vif;'
        },
        {
          id: 'interfaces-clocking-blocks-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A clocking block declares default input #1step output #0. At clock edge N, what value does vif.mcb.ready return and when does a drive vif.mcb.valid <= 1 take effect?',
          options: [
            'ready value sampled after edge N; valid driven before edge N',
            'ready value sampled just before edge N (what DUT saw); valid driven after edge N in the Re-NBA region so DUT sees it at edge N+1',
            'Both sampled and driven exactly at the active region of edge N',
            'ready is the raw value at edge N+1; valid is driven one clock cycle later'
          ],
          answer: 1,
          explanation: 'Input #1step samples just before the clocking event and output #0 drives after the edge in Re-NBA, so the DUT samples the new valid at the following edge.'
        },
        {
          id: 'interfaces-clocking-blocks-q3',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Why define a monitor modport with all signals as inputs?',
          options: [
            'To make simulation faster',
            'To let the compiler reject any attempt by the monitor module to drive signals',
            'Because monitors must drive signals during reset',
            'To allow the monitor to instantiate the interface'
          ],
          answer: 1,
          explanation: 'Modports describe directions per role; a monitor modport with inputs enforces passive behaviour so illegal drives become compile errors.'
        },
        {
          id: 'interfaces-clocking-blocks-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'Reading vif.ready (the raw signal) inside a process woken by @(vif.mcb) gives the same sampled value as reading vif.mcb.ready.',
          answer: 'False',
          explanation: 'The clocking block input applies the #1step sampling skew and stores the sampled value; reading the raw signal reads the current value, which may already have changed at the edge.'
        },
        {
          id: 'interfaces-clocking-blocks-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Describe how to pass an interface instance into a UVM driver class and drive a valid/ready beat race-free through a clocking block.',
          answer: 'Instantiate the interface in tb_top and call uvm_config_db#(virtual my_if)::set(null, "uvm_test_top.env.agent.drv", "vif", vif) before run_test. In the driver build_phase call uvm_config_db#(virtual my_if)::get(this, "", "vif", vif) and uvm_fatal if it returns 0. In run_phase, assign vif.mcb.valid <= 1 and vif.mcb.data <= req.data (output #0 drives after the current edge), then loop do @(vif.mcb); while (vif.mcb.ready !== 1) checking the sampled pre-edge ready. When ready is sampled 1, the transfer completed on that edge; deassert valid after the edge. Because inputs sample #1step and drives happen after the edge, there is no race with DUT flip-flops.',
          explanation: 'Covers config_db set/get with null check, clocking output drive with <=, looping on clocking event, #1step sampled ready, and post-edge deassertion.'
        }
      ],
      labs: [
        {
          id: 'interfaces-clocking-blocks-lab1',
          title: 'Valid/ready interface with master, slave and monitor modports',
          prompt: 'Build valid_ready_if with data/tag widths parameterised and modports master, slave and monitor. Write master and slave modules and a passive monitor module connected via these modports. The master sends 20 beats with incrementing data; the slave inserts pseudo-random 0-3 cycle wait states before asserting ready for one cycle and always returns resp=00. The monitor prints and counts each completed beat. Verify exactly 20 beats are observed in order and no compile errors arise from modport direction rules.',
          expectedOutcome: 'All 20 beats transferred with correct data order; monitor count equals 20; no multi-driver warnings; deleting a modport and driving ready from the master produces a clear compile error (test for this).',
          solutionOutline: 'Declare interface with clk/rst_n inputs, signals, clocking blocks and modports. Master FSM: after reset asserts valid, holds data, waits for ready at clock edge, advances data and drops valid at end. Slave: pseudo-random delay counter triggers ready for one cycle per beat. Monitor: on each posedge where valid&&ready increment count and display data. tb_top generates clock/reset and instantiates modules with modports.',
          rubric: [
            { criterion: 'Interface declares signals, parameters, clocking blocks and three correct modports', weight: 20 },
            { criterion: 'Master and slave implement correct valid/ready handshake with stable payload during stalls', weight: 25 },
            { criterion: 'Monitor passively counts and verifies exactly 20 ordered beats', weight: 20 },
            { criterion: 'Modport direction enforcement demonstrated and explained', weight: 20 },
            { criterion: 'Clean compilation and deterministic test completion', weight: 15 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator'
        },
        {
          id: 'interfaces-clocking-blocks-lab2',
          title: 'Virtual interfaces, clocking-block driver and null-handle protection',
          prompt: 'Convert the valid/ready testbench to classes: a UVM-style driver with virtual valid_ready_if.master vif, a monitor with virtual valid_ready_if.monitor vif_mon, and a test that passes both handles via uvm_config_db from tb_top. Add a slave BFM module. Run 10 items through the driver and verify monitor count and data order. Then deliberately break the driver config path to confirm the driver reports uvm_fatal naming component and key. Finally compare a raw-drive variant of the driver on a short waveform and explain the race risk.',
          expectedOutcome: 'Driver and monitor receive handles, drive/sample through clocking blocks, and complete 10 items with correct data. Misconfigured run terminates with a clear uvm_fatal instead of a null pointer crash. Waveform comparison shows clocking-block signals changing after the clock edge while sampled inputs reflect pre-edge values.',
          solutionOutline: 'tb_top sets two typed config_db entries (modport-qualified types) before run_test. Driver build_phase gets vif with return check; run_phase pulls req from sequencer, asserts valid via vif.mcb, loops on @(vif.mcb) until ready===1, returns response and calls item_done. Monitor build_phase gets vif_mon, loops on @(vif_mon.mon_cb), counts valid&&ready. Sequence sends 10 items. For failure case, change key/path and observe uvm_fatal message.',
          rubric: [
            { criterion: 'Classes use correctly typed virtual interfaces and retrieve them in build_phase with null protection', weight: 25 },
            { criterion: 'Driver and monitor use clocking blocks with correct skew semantics', weight: 25 },
            { criterion: 'Ten-item test passes with monitor count/order verification', weight: 20 },
            { criterion: 'Misconfiguration produces uvm_fatal with component path and key', weight: 15 },
            { criterion: 'Race explanation is accurate and supported by waveform observation', weight: 15 }
          ],
          tool: 'Any UVM 1.2-compatible simulator'
        }
      ],
      examples: [
        {
          id: 'interfaces-clocking-blocks-ex1',
          title: 'Parameterised valid_ready_if with mcb/mon_cb clocking blocks, modports and a UVM driver using a virtual interface',
          language: 'systemverilog',
          notes: 'Requires IEEE 1800-2017 simulator. The UVM driver extends uvm_driver#(my_item) and assumes my_item is a registered uvm_sequence_item with at least data and tag fields.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'The driver waits for reset, then for each item drives a beat through mcb and waits for sampled ready; the monitor counts handshakes through mon_cb; simulation ends after the sequence and objection complete.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'SystemVerilog for Design', authors: ['Stuart Sutherland', 'Simon Davidmann', 'Peter Flake'], publisher: 'Springer', edition: '2nd', year: 2006, kind: 'book' },
        { title: 'Universal Verification Methodology (UVM) 1.2 User\'s Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' }
      ],
      sources: [
        { url: 'https://ieeexplore.ieee.org/document/8299595', licence: 'IEEE 1800-2017 standard (paraphrased, cited only)', accessed: '2026-12-28', usage: 'paraphrase' },
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['systemverilog', 'interface', 'modport', 'clocking-block', 'virtual-interface', 'sampling', 'uvm']
    }
  },
  {
    slug: 'assertions-sva',
    name: 'Assertions (SVA)',
    difficulty: 'intermediate',
    estimatedMinutes: 42,
    summary: 'SystemVerilog assertions in verification practice: immediate assertions for zero-time checks, concurrent SVA properties with clocking, implication, temporal sequences, repetitions, local variables and sampled-value functions, plus action blocks, bind files, vacuity and formal-friendly property style.',
    keyConcepts: [
      'Immediate assertions execute like procedural if statements; concurrent assertions evaluate over clock ticks',
      'assert, assume and cover directives; property and sequence declarations',
      'Clock specification: @(posedge clk), disable iff (reset), and sampled-value semantics',
      'Implication operators |-> (overlapping) and |=> (non-overlapping) and the antecedent/consequent model',
      'Sequence operators: ##delay, repetition [*n], [*m:n], [->n], [=n], throughout, within, and/or/intersect',
      'Sampled-value functions: $past, $rose, $fell, $stable, $changed, $onehot, $onehot0, $countones',
      'Local variables in sequences/properties and their flow rules',
      'Action blocks: pass/fail statements, else branches, severity system tasks, $error/$fatal',
      'Vacuous success and why |-> with a false antecedent passes silently',
      'Binding assertions into RTL with bind without modifying the design',
      'Writing properties that are formal-friendly: no unsupported constructs, no X optimism, bounded forms'
    ],
    body: `## Overview

Assertions turn the specification into executable checks that run on every simulation, every formal proof and every emulation run. Instead of hoping a waveform review or a late test catches a bug, an assertion states *what must always be true* about a signal or protocol and fails the moment the design violates it, with the exact time and signal context.

SystemVerilog has two assertion families. **Immediate assertions** are procedural statements evaluated at the instant they execute, much like an \`if\` with built-in reporting. **Concurrent assertions** are clocked properties evaluated over time: they can express relationships across cycles such as \"if a request is accepted, a response must arrive within 16 cycles\". Concurrent assertions are the foundation of SVA-based protocols, formal verification and coverage.

This lesson covers the syntax and semantics you need to write reliable assertions, the subtle rules that trip people up (vacuous success, sampled values, disable clauses), binding assertions to designs, and how to keep properties friendly to formal tools.

## What you'll learn

- Write immediate assertions and choose appropriate severity/action blocks.
- Declare clocked properties and assertions with \`property\`, \`assert property\`, \`assume property\` and \`cover property\`.
- Use sampled values and temporal operators: \`|->\`, \`|=>\`, \`##n\`, repetition, \`$past\`, \`$rose\`, \`$stable\`, \`$onehot\` and local variables.
- Use \`disable iff\` correctly for resets and explain why it is preferred to hand-written reset terms.
- Explain vacuous success and how to write assertions that catch missing responses as well as wrong data.
- Bind assertions to RTL modules with \`bind\` using a separate checker module.
- Identify the common mistakes that make assertions dead, misleading or non-portable to formal.

## Getting the most out of this lesson

Write every assertion from a one-sentence specification: \"When X happens at a clock edge, Y must happen at that edge or within N edges.\" The sentence maps directly onto an implication: antecedent before \`|->\` or \`|=>\`, consequent after it. If you cannot state the rule in one sentence with a clear trigger and a clear obligation, the property is not ready.

Then ask two questions of every assertion: **When does it fire?** (sampled values and clocking) and **Could it pass for the wrong reason?** (vacuous success, wrong antecedent, missing disable). A small assertion that fires at the right time and cannot be fooled is worth more than a page of loosely written properties.

## Immediate assertions

An immediate assertion is a procedural statement. It evaluates its expression in the current simulation time (using the values present when executed) and reports or executes an action:

~~~systemverilog
always_comb begin
  if (start && busy)
    $error("Protocol violation: start asserted while busy at %0t", $time);

  // Immediate assertion forms
  assert (count <= DEPTH)
    else $error("FIFO count %0d exceeds depth %0d", count, DEPTH);

  assert (onehot0(grant))
    else $fatal(1, "Grant is not onehot0: %b", grant);
end
~~~

Use immediate assertions when the check is truly instantaneous and procedural: checking a decoded value, an illegal state encoding, an invariant inside a function, or an assumption inside a class. They are common inside tasks and functions, in \`always_comb\` and \`always_ff\` blocks and in UVM components (where an assertion failure can call \`$error\` and also count as a UVM error if you integrate it with the report server).

Key points:

- Without an \`else\`, a failed immediate assertion calls the simulator's default assertion-failure action (typically a tool-defined \`$error\`-like message). Writing an explicit \`else\` lets you include signal values and choose \`$error\`, \`$warning\`, \`$fatal\` or a custom action.
- \`if (...) assert (...) else ...\` uses the \`assert\` form; do not confuse the procedural \`else\` with the assertion action block. Writing \`if (cond) assert (expr);\` is a conditional assertion: when \`cond\` is false, the assertion is not evaluated.
- Immediate assertions do not have clocks, delays or temporal operators. If your check mentions \"next cycle\" or \"within N clocks\", you need a concurrent assertion.
- In 4-state simulation, an assertion expression that evaluates to X or Z is treated as unknown/failing for assertion purposes; this is a feature that catches uninitialised signals. Avoid writing expressions that intentionally produce X and rely on that.

## Concurrent assertions and properties

A concurrent assertion is evaluated on a clock and reasons over sampled values at clock ticks. The basic building blocks:

- **Sequence**: a pattern over one or more clock ticks, for example \`req ##1 grant\`.
- **Property**: a temporal statement built from sequences and logical/temporal operators, for example \`req |=> grant\`.
- **Assertion directive**: \`assert property (p) action_block;\`, or \`assume property\` (constrain inputs in formal/simulation), or \`cover property\` (record that the pattern occurred).

~~~systemverilog
property p_req_grant;
  @(posedge clk) disable iff (!rst_n)
  req |=> grant;
endproperty

a_req_grant: assert property (p_req_grant)
  else $error("req at %0t was not followed by grant", $time);

c_req_grant: cover property (p_req_grant);
~~~

Reading the property:

1. At every \`posedge clk\` where \`disable iff\` is false (reset inactive), sample the signals.
2. If \`req\` is true at this edge (the antecedent), then because of \`|=>\` (non-overlapping implication), \`grant\` must be true at the *next* clock edge (the consequent). If \`req\` is false, the property holds vacuously (no obligation).
3. If the obligation fails, the \`else\` action runs, printing the error at the time of failure.

### Overlapping vs non-overlapping implication

| Operator | Meaning | Example |
|---|---|---|
| \`a \\|-> b\` | If \`a\` holds at tick T, \`b\` must hold at tick T (overlapping) | \`valid && ready \\|-> data !== $past(data) ...\` or \`req \\|-> !busy\` |
| \`a \\|=> b\` | If \`a\` holds at tick T, \`b\` must hold at tick T+1 (non-overlapping) | \`req \\|=> grant\` |

The antecedent and consequent can be sequences with delays, not just single-cycle expressions. For example, \`req ##1 !req |=> grant\` means: a request followed by its deassertion one cycle later implies a grant two cycles after the request.

### Clocking and sampling

In \`@(posedge clk)\`, the signals in the property are evaluated using their sampled (pre-edge) values, the same values DUT flip-flops see. This is why SVA properties are race-free even without clocking blocks. Hidden sampling variables are captured in the Preponed region of the time step; the assertion then evaluates on the clock tick. The practical consequences:

- Do not write properties on signals driven by blocking assignments at the same edge; the sampled value is the pre-edge value. If a testbench drives with clocking blocks, properties on the interface see consistent values.
- \`$past(sig)\` returns the sampled value of \`sig\` from N clocks ago (default N=1): \`$past(data, 2) === data\`.
- \`$rose(sig)\` is true when the sampled value was 0/X/Z previously and is 1 now; \`$fell\` is 1 to 0. \`$stable(sig)\` means sampled value unchanged from the previous tick.
- \`$sampled(expr)\` returns the value sampled at the current tick inside a procedural context; in concurrent assertions the clock tick's sampled value is already what expressions use.

**Multiple clocks and clocking blocks:** \`@(posedge clk)\` is the common form. You can also use a clocking block event \`@(mon_cb)\`; the property then samples the clocking block inputs (with their skew) at the clocking event, which is convenient when assertions live in the interface alongside the clocking block. Do not mix clocking domains inside a single simple property unless you use multiclock sequences \`@(posedge clk1) a ##1 @(posedge clk2) b\`; multiclock properties have restrictions and are best avoided unless truly needed.

> **Quick check:** \`valid && ready |=> resp == 2'b00\` — what happens on a cycle where \`ready\` is 0 (a wait state)? **Answer:** The antecedent \`valid && ready\` is false, so the property succeeds vacuously for that cycle; there is no obligation on \`resp\` at the next edge. The obligation only starts on an edge where both are 1, which is exactly the handshake that should produce a response next cycle.

## Sequences and temporal operators

### Delay and repetition

| Syntax | Meaning |
|---|---|
| \`a ##1 b\` | \`a\` at tick T, \`b\` at tick T+1 |
| \`a ##2 b\` | \`a\` at tick T, \`b\` at tick T+2 |
| \`a ##[1:4] b\` | \`a\` at tick T, \`b\` at any tick from T+1 to T+4 (range delay) |
| \`a [*3]\` | \`a\` true at three consecutive ticks (T, T+1, T+2) |
| \`a [*2:5]\` | \`a\` true consecutively for 2 to 5 ticks |
| \`a [->2]\` | Two non-consecutive occurrences of \`a\` (goto repetition), last at end of sequence |
| \`a [=2]\` | Two occurrences of \`a\` (non-consecutive), ends when count reached; allows trailing idle cycles |
| \`a throughout b\` | \`b\` holds on every tick of the sequence while \`a\` holds on all ticks |
| \`a within b\` | \`a\` occurs as a subsequence inside \`b\`'s span |
| \`a and b\` | Both sequences start at same tick and succeed (their end times may differ) |
| \`a intersect b\` | Both start at same tick and must end at the same tick |

Examples:

~~~systemverilog
// After req, a single-cycle grant must occur in the next 1..16 cycles
property p_grant_within_16;
  @(posedge clk) disable iff (!rst_n)
  req |-> ##[1:16] grant;
endproperty

// Once a burst starts (start high), ready must stay low until last completes
property p_no_ready_during_burst;
  @(posedge clk) disable iff (!rst_n)
  (start && !last_active) |=> !ready[*1:$] ##1 last_done;
endproperty

// Response must follow request with exactly two cycles gap and correct tag
property p_rsp_tag;
  @(posedge clk) disable iff (!rst_n)
  (req && tag == $past(tag)) |=> ##1 rsp && rsp_tag == $past(tag, 2);
endproperty
~~~

Two important restrictions: unbounded ranges such as \`[*1:$]\` or \`##[1:$]\` in the antecedent or in a consequent without a bound make formal proofs difficult or impossible (tools must reason about arbitrary time). Prefer bounded ranges in properties that you expect formal to prove; unbounded properties are usable in simulation but can produce many outstanding evaluation threads or poor formal convergence.

### Local variables

Properties may declare local variables, set them at one point in a sequence and use them later to compare data across cycles:

~~~systemverilog
property p_read_returns_data;
  logic [31:0] addr_saved;
  @(posedge clk) disable iff (!rst_n)
  (read_req, addr_saved = addr) |=> ##[1:8] (read_rsp && rsp_addr == addr_saved);
endproperty
~~~

The local variable is assigned when the sequence reaches that point (the comma operator \`(expr, var = expr) ===\` executes the expression and the assignment), and its value is carried to the consequent. Local variables must be assigned before use; using a variable that was not assigned on a path yields X or a tool error. Keep local variables simple (bit vectors or integers) for portability; some complex types are unsupported in formal and some simulators.

### Sampled-value and helper functions

- \`$past(expr, n = 1, gating_expr)\` — sampled value n ticks earlier; useful for stability checks.
- \`$rose(expr)\`, \`$fell(expr)\`, \`$stable(expr)\`, \`$changed(expr)\` — transition checks; useful for edge or change detection in properties.
- \`$onehot(expr)\`, \`$onehot0(expr)\`, \`$countones(expr)\` — bit-vector checks (one bit set, at most one, count of ones).
- \`$isunknown(expr)\` — true if any bit is X/Z; use in safety properties like \`!$isunknown(resp)\` after reset.
- \`$bits\`, \`$size\` — elaboration-time helpers in properties (typically in generates or parameter calculations rather than temporal checks).

### disable iff

\`disable iff (condition)\` is an asynchronous-abort clause: if the reset condition becomes true at any time, any in-flight evaluation threads of the property are aborted and treated as not failing (disabled). Always use it for reset:

~~~systemverilog
property p_no_grant_without_req;
  @(posedge clk) disable iff (!rst_n)
  grant |-> req || $past(req);
endproperty
~~~

Prefer \`disable iff\` to writing \`rst_n && (...)\` in the antecedent. A hand-written reset term makes the property vacuously pass whenever reset is asserted but still leaves already-started sequences' obligations alive, which can cause spurious failures after reset deasserts or hide bugs when an in-flight check should have been aborted. \`disable iff\` clears the threads cleanly. Note that \`disable iff\` is asynchronous while the property clock is synchronous; avoid complex combinational expressions in the disable condition to keep formal/synthesis tools happy.

## Action blocks and assertion control

An assertion directive can have an action block:

~~~systemverilog
a_bad_state: assert property (@(posedge clk) !(state inside {2'b11}))
  $info("state legal at %0t", $time);   // pass action
  else begin
    $error("Illegal state reached at %0t", $time);
    // Optional: $fatal, or increment a coverage/error counter
  end
~~~

- The pass action executes every clock tick the property succeeds (could be very frequent; avoid expensive prints in pass actions).
- The fail action executes on each failure. Use \`$error\` for assertions that should not stop simulation, \`$fatal\` only when continuing is pointless (corrupted state).
- Action blocks can call \`$display\`, \`$sformatf\`, or tasks; they execute in the Reactive region (for concurrent assertions), so they cannot contain waits.
- \`assert final\` and \`assert #0\` are deferred immediate assertions: they evaluate their expression later in the time step (Observed/Reactive), avoiding false failures caused by transient glitches in combinational logic. Use \`assert final\` for zero-time combinational checks where glitches are expected; use regular immediate assertions for procedural checks on stable values.
- Use named assertions (\`a_name: assert property (...)\`) so messages and coverage reports identify them. Enable/disable with \`$assertoff\`/\`$asserton\` or tool flags; cover directives can be queried with \`$assertcontrol\` in some tools.

### Bounded vs unbounded properties and liveness

A **safety** property says \"nothing bad ever happens\" (for example, one-hot grant, payload stable during a stall). A **liveness** property says \"something good eventually happens\" (for example, every request eventually gets a response). In simulation, liveness properties with unbounded ranges rely on the simulation ending and are often never reported as failing until end-of-test; in formal they are the core of proofs but may require fairness assumptions. Write bounded liveness where the specification gives a bound (\`req |-> ##[1:16] grant\`); if the specification truly allows unbounded time, pair an unbounded response property with a bound assumption or use a separate watchdog.

### Vacuous success and failure reporting

A property with a false antecedent passes vacuously. That is usually desirable for implications, but it can fool you:

- If the antecedent never happens (because of a bug in your logic or a wrong signal), the assertion never actually checks anything and never fails. Add a cover property on the antecedent (or the full pattern) to confirm the scenario occurs: \`cover property (@(posedge clk) req);\`.
- If you want to assert a state must always hold (not conditional), write it without implication: \`assert property (@(posedge clk) disable iff (!rst_n) count <= DEPTH);\`. An unconditional boolean property fails whenever false.
- For properties with a fixed delay and a fail at time T, the error message prints the time of the failure; include antecedent time with a local variable if you need to know when the request started.

## Binding assertions to RTL

You can place assertions inside the RTL module, inside the interface, or in a separate checker module attached with \`bind\`. The bind approach keeps verification code out of synthesizable RTL and lets the same checker attach to multiple instances:

~~~systemverilog
// File: valid_ready_checker.sv
module valid_ready_checker #(parameter int DATA_W = 32) (
  input logic              clk,
  input logic              rst_n,
  input logic              valid,
  input logic              ready,
  input logic [DATA_W-1:0] data,
  input logic              last
);
  // Stability: once valid is high without ready, payload must stay stable and valid must remain high
  property p_stable_while_stalled;
    @(posedge clk) disable iff (!rst_n)
    (valid && !ready) |=> valid && $stable(data) && $stable(last);
  endproperty
  a_stable_while_stalled: assert property (p_stable_while_stalled);

  // Cover a back-to-back transfer to make sure the scenario is exercised
  c_back_to_back: cover property (@(posedge clk) disable iff (!rst_n)
    (valid && ready) ##1 (valid && ready));
endmodule

// File: bind_top.sv
bind valid_ready_dut valid_ready_checker #(.DATA_W(DATA_W)) u_checker (
  .clk   (clk),
  .rst_n (rst_n),
  .valid (valid),
  .ready (ready),
  .data  (data),
  .last  (last)
);
~~~

Bind rules:

- \`bind target_module checker_module instance_name (port connections);\` instantiates the checker inside every instance of the target module (or a specific instance using a hierarchical target). Ports can connect by name or position; use explicit names for clarity.
- Bind is elaboration-time; it does not need the RTL module to declare any checker ports. The checker sees the target's internal signals by name.
- Checkers should be pure verification code: assertions, covers, assumptions, helper logic. Do not put synthesizable design logic or drivers in a checker bound to RTL.
- For interfaces, put protocol assertions directly in the interface so any module using the interface automatically gets them, or bind a checker to the interface type.

## Formal-friendly property style

Assertions are shared between simulation and formal. Properties that work well in formal tend to work well everywhere:

- Prefer simple, bounded, deterministic properties; bounded delay ranges and explicit end points let formal tools prove or find counterexamples quickly.
- Avoid \`[*1:$]\`, unbounded \`s_eventually\`, and complex local variable types unless the formal tool supports them; check tool documentation for the supported subset.
- Avoid using unsynthesizable or X-optimistic constructs in antecedents. Assertions over X are treated pessimistically in simulation (X fails), but formal is typically 2-state; a property that relies on X detection should use \`$isunknown\` explicitly or be verified in simulation for that aspect.
- State assumptions explicitly with \`assume property\` for environment constraints (for example \`assume property (@(posedge clk) !(wr_en && full && protocol_forbids_overflow));\`). In formal, assumptions constrain the input space and must be justified as true environment behaviour; in simulation they are checked as assertions, which is a useful sanity check on your testbench.
- Use \`disable iff\` consistently for reset; formal tools understand reset and may otherwise find spurious counterexamples through reset sequences.
- Keep each property single-purpose and named. When a proof fails, the name tells you which rule was violated; when a cover is unreachable, the cover name tells you which scenario is impossible (and often reveals over-constraining assumptions).

> **Quick check:** Why can a simulation finish with zero assertion failures even though a property with antecedent \`err_flag == 1\` was supposed to check something? **Answer:** Because \`err_flag\` never became 1, so the implication succeeded vacuously on every clock. A cover property on \`err_flag == 1\` would show the antecedent never occurred, telling you the check was never exercised.

## Common beginner mistakes

1. **Using an implication when you meant an unconditional check.** \`bad_state |-> error\` passes vacuously whenever \`bad_state\` is 0. If the rule is \"this must never happen\", write \`assert property (@(posedge clk) disable iff (!rst_n) !bad_state);\` or put the forbidden condition in the antecedent with a false consequent: \`bad_state |-> 1'b0\`.
2. **Forgetting \`disable iff\`.** In-flight sequences started before reset fire failures after reset, or checks pass while reset values are illegal. Always disable properties during reset unless the check is specifically about reset behaviour.
3. **Writing a hand-rolled reset term in the antecedent.** \`rst_n && req |=> grant\` stops new threads during reset but does not abort in-flight threads; \`disable iff (!rst_n)\` handles both.
4. **Mixing \`|->\` and \`|=>\` by accident.** \`req |-> grant\` requires grant in the *same* cycle; \`req |=> grant\` requires grant in the *next* cycle. Off-by-one implication errors are the most common assertion bug; trace a two-edge timing diagram before finalising.
5. **Sampling with the wrong edge or raw procedural values.** A property clocked \`@(posedge clk)\` samples pre-edge values. Reading a signal driven by a blocking assignment at the same edge, or checking a value after \`#1\` inside an assertion-adjacent block, can produce inconsistent views. Keep stimulus in clocking blocks and write properties on stable synchronous signals.
6. **Expecting X to fail \`==\` comparisons inside properties.** Write comparisons with 4-state operators (\`===\`, \`!==\`) when X detection matters; in simulation an X in a boolean expression of a property generally causes failure, but inside sub-expressions like \`data == expected\` the result X behaves contextually. Explicit 4-state compares make intent clear.
7. **Using local variables without initialising them on every path.** A sequence with branches (\`or\`) where a local variable is assigned on only one branch produces X or tool errors in the other branch. Assign before the branch or use separate properties.
8. **Unbounded repetition in antecedents or consequents sent to formal.** \`[*1:$]\` causes non-convergence or tool rejection. Bound the range or restructure as a safety check plus a bounded liveness check.
9. **Putting side effects or delays in assertion action blocks.** Action blocks run in the Reactive region and must not consume time; printing and counters are fine. A delay or blocking wait inside an action block is illegal.
10. **Writing assertions whose antecedent can never occur.** Signal naming mistakes, a bit width mismatch or an over-constrained assume make the assertion vacuously pass forever. Pair every important implication with a cover of its antecedent and review cover results in regression reports.
11. **Assertions only in simulation and never bound into formal or gate-level.** SVA that stays in a testbench module checks only that testbench; binding the same checker to RTL and formal gives consistent checks across all verification engines.
12. **Too many noisy failures.** An assertion that fires thousands of times melts logs and hides the first real failure. Make the check specific (trigger once per event) and cap or disable pass-action prints.

## Practice exercises

### Exercise 1: Valid/ready protocol checker with bind

Write a checker module \`valid_ready_checker\` with SVA properties for a valid/ready bus: (a) once valid is high and ready is low, valid stays high and data/last stay stable next cycle; (b) a handshake occurs only when valid and ready are both high (this is definitional, so demonstrate instead a check that data is never X when valid is high); (c) cover properties for a single beat and for two back-to-back handshakes. Bind it to a small DUT that implements a valid/ready source and sink. Run a test with random stalls and verify that assertions pass, covers hit, and deliberately corrupting the driver to drop valid during a stall triggers property (a).

Hint: sample through a clocking block or direct signals in the checker; the stability property is \`(valid && !ready) |=> valid && $stable({data, last})\`. Use \`disable iff (!rst_n)\`.

**Worked solution outline:** Checker module with input ports for clk, rst_n, valid, ready, data, last. Property p_stable_while_stalled as above with assert property; property p_data_known: \`valid |-> !$isunknown(data)\`. Covers: \`valid && ready\` and \`(valid && ready) ##1 (valid && ready)\`. Bind statement in tb_top binds the checker to the DUT instance. Run test; inject a buggy driver that deasserts valid while stalled; observe assertion failure with timestamp. Fix and confirm zero failures and cover counts non-zero in coverage report.

### Exercise 2: Request-response latency and data integrity properties

For a request/response interface with \`req, req_tag, req_addr, req_write, req_wdata\` and \`rsp, rsp_tag, rsp_resp, rsp_rdata, rsp_ready\`, write properties: (a) every accepted request (req && req_ready) gets a response with matching tag within 1..8 cycles; (b) read responses return the data predicted by a simple 1-cycle memory model; (c) an illegal response (no outstanding request with that tag) is reported; (d) cover out-of-order responses. Simulate a testbench responder that returns responses in random order across tags and random latency 1-8 cycles, and demonstrate that each property is exercised.

Hint: use local variables to capture the request fields at acceptance; for tag matching \`(req && req_ready, tag_q = req_tag) |=> ##[1:8] (rsp && rsp_ready && rsp_tag == tag_q)\` would only allow one outstanding request; for multiple outstanding requests, a scoreboard-like checker in a small module or interface using queues is more suitable than SVA local variables. Use SVA for per-response checks and procedural checker logic for per-tag bookkeeping.

**Worked solution outline:** Property (a) with a single outstanding request at a time for simplicity, using a local variable for the tag. Property (b): model memory in a small checker with an array and procedural update on accepted write; on accepted read response compare rsp_rdata with saved expected data from request time (store by tag/slot). Property (c): procedural protocol monitor reports unexpected tag. Wait-state handling: qualify request with req && req_ready; only accepted requests create obligations. Test returns responses out of order for different tags and random latencies; print assertion/cover summary showing all covers hit and zero errors.

### Exercise 3: Immediate and deferred assertions in a FIFO

Add immediate assertions to a FIFO module: count never exceeds DEPTH, count never goes negative, full and empty are mutually exclusive, and \`full == (count == DEPTH)\`. Use \`assert final\` for combinational flag checks to avoid glitches, and regular assertions inside the sequential update for state invariants. Then write concurrent properties for the same conditions, bind them, and compare coverage and failure messages under a random test that includes push-when-full and pop-when-empty. Explain when to use immediate versus concurrent assertions.

Hint: place immediate assertions inside \`always_ff\` after updating state variables, or in \`always_comb\` with \`assert final\`. Concurrent properties need \`@(posedge clk) disable iff (!rst_n)\`.

**Worked solution outline:** Immediate assertions in always_ff check count bounds and full/empty flags after each update; assert final in always_comb checks combinational flag definitions. Concurrent assertions in checker cover same invariants plus a stability property that full/empty don't glitch within a cycle (not expressible with clocked assertions; deferred immediate assertions help). Document: immediate assertions are good for local procedural invariants and zero-time combinational checks; concurrent assertions are good for cycle-level protocol rules, temporal obligations and formal.

## Summary

- Immediate assertions are procedural zero-time checks; concurrent assertions are clocked properties evaluated over time, and they form the basis of SVA protocol checkers and formal verification.
- A concurrent assertion uses \`assert property\`, \`assume property\` or \`cover property\` with a property and clock; \`disable iff\` aborts in-flight evaluations during reset.
- Implication \`|->\` requires the consequent in the same cycle, while \`|=>\` requires it one cycle later; a false antecedent makes the property pass vacuously.
- Sequences support delays \`##n\` and ranges, repetition, goto/non-consecutive repetition, throughout/within and logical combination; keep ranges bounded for formal.
- Sampled-value functions (\`$past\`, \`$rose\`, \`$fell\`, \`$stable\`, \`$onehot\`, \`$isunknown\`) and local variables express data- and time-dependent rules.
- Bind checker modules to RTL or interfaces so assertions live separately from synthesizable logic and apply everywhere the module is used.
- Pair implications with cover properties to prove antecedents occur; use 4-state comparisons and explicit X checks where unknown values matter.
- Avoid the classic traps: no disable clause, wrong implication, hand-written reset terms, uninitialised local variables, unbounded repetition in formal and assertions whose antecedent can never fire.

## Interview questions & answers

**Q1. What is the difference between immediate and concurrent assertions?** **A:** Immediate assertions evaluate in the current simulation time as procedural statements, with optional else action; they do not involve clocks or temporal logic. Concurrent assertions are evaluated on clock ticks using sampled values and can express multi-cycle temporal relationships via sequences, implication and delay operators; they can also be used for formal verification and coverage.

**Q2. Explain the difference between |-> and |=>.** **A:** \`|->\` is overlapping implication: if the antecedent holds at clock tick T, the consequent must hold at the same tick T. \`|=>\` is non-overlapping: the consequent must hold one tick later (T+1). The consequent can itself be a sequence that starts at the implied start point.

**Q3. What does vacuous success mean, and how do you detect it?** **A:** If the antecedent of an implication is false at a clock tick, the implication holds without checking its consequent. To detect that a property never actually checks anything, add cover property directives for the antecedent or the full pattern and verify the cover hits during regression/formal analysis.

**Q4. Why use disable iff (!rst_n) instead of putting rst_n in the antecedent?** **A:** \`disable iff\` asynchronously aborts all active evaluation threads of the property when reset is asserted and prevents new ones from starting during reset. Putting \`rst_n &&\` in the antecedent only stops new obligations; already-started sequences that span reset still have obligations and can cause spurious failures after reset.

**Q5. How are signal values sampled in a concurrent assertion clocked at posedge clk?** **A:** The simulator samples the expressions' signal values in the Preponed region just before the clock edge, then evaluates the property using these sampled values. This matches the values DUT flip-flops see and avoids races with testbench or RTL updates at the same edge. Functions like \`$past\` return earlier sampled values.

**Q6. Write a property that checks data is stable while valid is high and ready is low.** **A:** \`property p_stable; @(posedge clk) disable iff (!rst_n) (valid && !ready) |=> valid && $stable(data); endproperty\`. If at an edge valid was high and ready low, the next edge must still have valid high and data unchanged.

**Q7. What is a local variable in an SVA sequence and what rules apply?** **A:** Local variables are declared in a property/sequence, assigned on one element of a sequence (often using the comma operator), and remain available for later elements, enabling comparisons across cycles. They must be assigned before being read on every path (branches need assignments on both sides), and complex types may not be supported by all simulators/formal tools.

**Q8. Why are unbounded repetition ranges problematic in formal?** **A:** Ranges like \`[*1:$]\` create unbounded numbers of evaluation threads or obligations; formal tools may reject them, fail to converge, or require liveness reasoning and fairness assumptions to prove them. Bounded ranges give finite proof obligations and better tool support, and unbounded liveness is often handled with dedicated liveness property forms or separate proofs.

**Q9. What is the difference between assert, assume and cover?** **A:** \`assert\` checks that a property holds and reports failure. \`assume\` constrains the environment in formal (and is checked like an assertion in simulation), restricting inputs to legal behaviours. \`cover\` records whether a property/sequence occurred, used for coverage and for verifying scenarios and antecedents are reachable.

**Q10. How do you attach an SVA checker to an RTL module without editing it?** **A:** Use a \`bind\` statement: \`bind target_module checker_type instance_name (port_connections);\` in a separate file compiled with the design. The checker is instantiated inside the target at elaboration time and observes its signals through ports. Checker modules contain only verification code (assertions, covers, assumptions, helper logic).

**Q11. What is assert final and when would you use it?** **A:** It is a deferred immediate assertion whose expression is evaluated later in the time step (at the end of the current time slot for \`assert final\`), after combinational logic has settled. It avoids false failures from transient glitches in combinational logic that occur earlier in the delta cycle sequence. Regular immediate assertions evaluate when executed, which can catch glitches intentionally but may produce false positives on combinational outputs.

**Q12. How do you handle reset while a multi-cycle property is in flight?** **A:** Use \`disable iff (!rst_n)\` in the property. When reset is asserted, any in-flight evaluation threads are aborted and not considered failures; after reset deasserts and the disable condition is false again, new evaluations start from fresh sampled values. This models the design's reset semantics and prevents stale obligations from crossing reset.

## References

- IEEE 1800-2017 SystemVerilog LRM - Clause 16 (Assertions), Clause 17 (Checkers), Clause 20 (Utility system tasks and functions including sampled value functions).
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - integrating SVA into UVM testbenches and checkers.
- Srikanth Vijayaraghavan and Meyyappan Ramanathan, *A Practical Guide for SystemVerilog Assertions*, Springer, 2005 - SVA syntax and usage patterns.
- Ben Cohen, Srinivasan Venkataramanan and Ajeetha Kumari, *SystemVerilog Assertions Handbook*, 4th edition, 2015 - temporal operators, vacuity, formal-friendly coding.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['interfaces-clocking-blocks', 'systemverilog-basics'],
      outcomes: [
        'Write immediate and concurrent assertions with correct clocking, action blocks and reset disabling',
        'Express temporal protocol rules using implication, delays, repetition, local variables and sampled-value functions',
        'Detect and avoid vacuous success using cover properties and unconditional safety checks',
        'Bind checker modules into RTL or interfaces and keep verification logic separate from design code',
        'Identify formal-unfriendly constructs and rewrite properties for bounded, tool-compatible verification'
      ],
      glossary: [
        { term: 'Immediate assertion', definition: 'A procedural assertion evaluated at the time it executes, without clock or temporal operators.' },
        { term: 'Concurrent assertion', definition: 'A clocked property evaluated over time using sampled values, supporting temporal operators and coverage/formal use.' },
        { term: 'Antecedent and consequent', definition: 'The two parts of an implication: if the antecedent holds, the consequent obligation must be satisfied; a false antecedent yields vacuous success.' },
        { term: 'disable iff', definition: 'A property clause that asynchronously aborts active evaluations and prevents new obligations while its condition is true, typically used with reset.' },
        { term: 'Sampled value', definition: 'The value of a signal in the Preponed region just before the assertion clock edge, as seen by DUT flip-flops.' },
        { term: 'Vacuous success', definition: 'A property pass that occurs because the antecedent was false, so the consequent was never checked.' },
        { term: 'Local variable', definition: 'A variable declared inside an SVA property or sequence to capture values at one temporal point and compare them later.' },
        { term: 'bind', definition: 'An elaboration-time statement that instantiates a checker module inside a target module or interface without editing the target source.' },
        { term: 'assume property', definition: 'A property directive that constrains the environment in formal and is checked like an assertion in simulation.' }
      ],
      quiz: [
        {
          id: 'assertions-sva-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which property correctly requires that if req is high at a clock edge, grant is high exactly at the next clock edge?',
          options: ['req |-> grant', 'req |=> grant', 'req ##1 grant', 'req and grant'],
          answer: 1,
          explanation: '|=> is non-overlapping implication: the consequent is evaluated one clock tick after the antecedent. |-> would require grant in the same cycle.'
        },
        {
          id: 'assertions-sva-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'What does a property req |-> ##[1:4] grant evaluate to on a clock edge where req is 0?',
          options: ['It fails', 'It succeeds vacuously without checking grant', 'It waits until req becomes 1', 'It is a compile error'],
          answer: 1,
          explanation: 'With implication, a false antecedent means no obligation is created; the property succeeds vacuously for that evaluation.'
        },
        {
          id: 'assertions-sva-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Why is disable iff (!rst_n) preferred over writing rst_n && req |=> grant?',
          options: [
            'disable iff is faster to simulate',
            'disable iff aborts in-flight property evaluations when reset asserts, while the hand-written term only prevents new antecedents during reset',
            'disable iff allows unbounded repetition',
            'There is no difference; both are equivalent'
          ],
          answer: 1,
          explanation: 'disable iff aborts active threads and blocks new ones during reset. The hand-written reset gating only affects new evaluations; obligations already started before reset remain and can fail spuriously after reset.'
        },
        {
          id: 'assertions-sva-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'Adding a cover property for an assertion antecedent helps confirm the assertion actually checks scenarios rather than passing vacuously forever.',
          answer: 'True',
          explanation: 'A cover property records whether the antecedent or full pattern occurred; if it never hits, the implication was only ever vacuously true.'
        },
        {
          id: 'assertions-sva-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Write and explain a bound SVA checker for a valid/ready interface that checks stability during a stall and covers back-to-back transfers.',
          answer: 'A checker module with ports for clk, rst_n, valid, ready, data, last contains: property p_stable; @(posedge clk) disable iff (!rst_n) (valid && !ready) |=> valid && $stable(data) && $stable(last); endproperty; a_stable: assert property (p_stable); and cover property (@(posedge clk) disable iff (!rst_n) (valid && ready) ##1 (valid && ready)); The property samples pre-edge values; if valid is high while ready is low, the next edge must show valid still high and data/last unchanged. The cover records two consecutive accepted handshakes. A bind statement in the testbench attaches the checker to the DUT instance, keeping verification code separate from RTL.',
          explanation: 'Demonstrates clocked property, disable iff, implication, $stable, cover property and bind.'
        }
      ],
      labs: [
        {
          id: 'assertions-sva-lab1',
          title: 'Bind a valid/ready protocol checker and verify failure detection with bug injection',
          prompt: 'Create a small valid/ready source DUT and a stimulus testbench. Write valid_ready_checker with SVA properties for stall stability (valid stays high and data/last stable when valid && !ready), known data when valid ($isunknown check), and cover properties for single and back-to-back handshakes. Bind the checker to the DUT. Run random traffic with wait states and confirm zero assertion errors and covers hit. Then inject a driver bug that drops valid during a stall and confirm the stability assertion fails with time, then restore.',
          expectedOutcome: 'Clean run reports zero assertion failures and both covers count at least one hit. Bug-injected run triggers the stability assertion failure at the correct edge and is reported with time and signals. Bound checker works without modifying DUT source.',
          solutionOutline: 'DUT: valid/data/last output state machine under ready control. Checker module with properties and covers; bind statement in tb_top or separate file compiled with design. Test drives ready randomly and records directed back-to-back cases. For bug injection, modify DUT (or force) so valid deasserts while ready low for one cycle; observe assertion error. Use $error in action block to include time and data.',
          rubric: [
            { criterion: 'Checker module properties are syntactically correct and use clock, disable iff and implication properly', weight: 25 },
            { criterion: 'Bind attaches checker to DUT without RTL edits', weight: 15 },
            { criterion: 'Clean simulation has zero assertion failures and covers hit', weight: 20 },
            { criterion: 'Bug injection triggers the expected assertion at the correct cycle with diagnostic message', weight: 25 },
            { criterion: 'Testbench and checker code are clean and reusable', weight: 15 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator with SVA support'
        },
        {
          id: 'assertions-sva-lab2',
          title: 'Request-response SVA with local variables, ranges, vacuity covers and instantaneous checks',
          prompt: 'For a request/response interface with tags and a simple memory responder, write SVA properties: (a) an accepted read request must receive a response with matching tag and read data within 1 to 8 cycles (local variable captures tag/data); (b) a response must never occur without an outstanding request (write as an unconditional safety property with procedural tracking if needed); (c) cover a response returning out of order relative to requests; (d) cover the antecedent of property (a). Simulate a responder with random latency 1-8 and random response ordering; also add immediate assertions in a FIFO model for count bounds and onehot flags. Report pass/fail counts and cover hits.',
          expectedOutcome: 'All legal traffic passes (a), cover (c) and (d) hit, immediate assertions report no failures. A directed test with a dropped response triggers property (a) timeout failure after 8 cycles and the error reports tag/captured values. A stray response triggers the unexpected-response check. Removing all requests shows cover (d) never hits, demonstrating vacuity detection.',
          solutionOutline: 'Single-outstanding-request variant for property (a): (req && req_ready, tag_q = req_tag) |=> ##[1:8] (rsp && rsp_ready && rsp_tag == tag_q). For data predict, model memory in checker: update array on accepted write; on read request compute expected data from array (if write same address earlier). Store expected data in local variable or array by tag. Cover out-of-order by tracking previous tags in helper logic. Immediate assertions inside FIFO always_ff for count <= DEPTH and onehot0(flags). Test sequences exercise all cases; a run without requests confirms antecedent cover zero.',
          rubric: [
            { criterion: 'Temporal property (a) with local variable and bounded delay range implemented correctly', weight: 25 },
            { criterion: 'Unconditional safety checks and unexpected-response detection work', weight: 20 },
            { criterion: 'Cover properties for antecedent and out-of-order scenario hit on legal traffic', weight: 20 },
            { criterion: 'Failure cases (dropped response, stray response) produce clear diagnostics', weight: 20 },
            { criterion: 'Immediate assertions demonstrate deferred/combinational usage and vacuity insight explained', weight: 15 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator with SVA support'
        }
      ],
      examples: [
        {
          id: 'assertions-sva-ex1',
          title: 'Bound valid/ready checker with stall stability property, cover properties and immediate FIFO assertions',
          language: 'systemverilog',
          notes: 'Requires an IEEE 1800-2017 simulator with SVA support. The bind statement targets valid_ready_dut and connects ports by name.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Legal valid/ready traffic produces zero assertion failures and hits both cover properties; a deliberate stall violation triggers the named stability assertion with an error message and timestamp.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, kind: 'standard' },
        { title: 'A Practical Guide for SystemVerilog Assertions', authors: ['Srikanth Vijayaraghavan', 'Meyyappan Ramanathan'], publisher: 'Springer', year: 2005, kind: 'book' },
        { title: 'SystemVerilog Assertions Handbook', authors: ['Ben Cohen', 'Srinivasan Venkataramanan', 'Ajeetha Kumari'], publisher: 'CreateSpace', edition: '4th', year: 2015, kind: 'book' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' }
      ],
      sources: [
        { url: 'https://ieeexplore.ieee.org/document/8299595', licence: 'IEEE 1800-2017 standard (paraphrased, cited only)', accessed: '2026-12-28', usage: 'paraphrase' },
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['sva', 'assertions', 'properties', 'sequences', 'bind', 'formal', 'coverage', 'vacuity', 'disable-iff']
    }
  },
  {
    slug: 'coverage',
    name: 'Coverage',
    difficulty: 'intermediate',
    estimatedMinutes: 42,
    summary: 'Measuring what a testbench actually exercised: functional coverage with covergroups, coverpoints, bins, transitions and crosses; sampling strategies and options; assertion and code coverage metrics; coverage databases, merging and exclusions; and using coverage to drive closure and signoff honestly.',
    keyConcepts: [
      'Verification completeness: assertions prove nothing illegal happened, coverage shows the intended scenarios happened',
      'covergroup, coverpoint, bins, bin ranges/arrays, ignore_bins, illegal_bins, wildcard bins',
      'Explicit bins vs automatic bins and how values are distributed',
      'Transitions bins (a => b), consecutive repetition, and ranges in transition bins',
      'Cross coverage, automatic cross bins, user-defined cross bins, cross exclusions (ignore/illegal binsof intersects)',
      'Covergroup options: per_instance, name, comment, at_least; type vs instance options',
      'Sampling: covergroup @(event), sample() calls, embedded covergroups in classes, start/stop',
      'Coverage queries: get_coverage, get_inst_coverage, $get_coverage, option.goal',
      'Code coverage: line/statement, branch, condition/expression, toggle, FSM; assertion coverage and cover directives',
      'Coverage database flow: save, merge across seeds, report, exclusion files and coverage closure criteria'
    ],
    body: `## Overview

Verification has two complementary questions. **Did anything forbidden happen?** Assertions, scoreboards and protocol checkers answer this: they fail when the design does something wrong. **Did everything required happen?** Coverage answers this: it records which values, transitions, transactions, cross-combinations and code structures were actually exercised by the tests.

A testbench can run thousands of transactions with zero failures and still leave critical modes untested: a FIFO that never went full, a state machine that never took the error branch, an arbitrator that never saw two simultaneous requests, or a bus that never issued a wrap burst. Functional and code coverage expose those holes. Coverage closure is the systematic process of finding holes, adding tests or constraints to hit them, and justifying (with exclusions) the ones that are unreachable or irrelevant.

This lesson covers SystemVerilog functional coverage in depth (covergroups, bins, transitions, crosses, sampling and options), how coverage integrates with classes and UVM, code coverage metrics and their limits, and the practical flow from coverage collection to merging, reporting and signoff.

## What you'll learn

- Explain the difference between functional coverage, code coverage, assertion coverage and test/requirement traceability.
- Define covergroups with coverpoints, explicit bins, arrays/ranges, transition bins, ignore/illegal bins and crosses.
- Sample covergroups correctly: event-clocked covergroups, explicit \`sample()\` calls, embedded covergroups in classes, and start/stop control.
- Configure covergroup options such as \`per_instance\`, \`at_least\`, \`goal\` and naming, and query coverage with \`get_coverage\`/\`get_inst_coverage\`.
- Interpret code coverage metrics (line, branch, condition/expression, toggle, FSM) and their blind spots.
- Write exclusions that are legitimate and reviewable, and merge coverage across seeds and tests.
- Recognise common functional-coverage mistakes that create fake closure or false confidence.

## Getting the most out of this lesson

Coverage is a **specification mirror**. Before writing covergroups, list the features and the interesting stimulus dimensions from the verification plan: transaction types, address regions, burst lengths, response types, error injections, boundary conditions, orderings and combinations. Each interesting value or transition becomes a bin; each meaningful interaction becomes a cross.

Write covergroups alongside the stimulus and constraints, not at the end. When you add a constraint, add the bins that prove the constraint's target values occurred. When you find a bug, add a bin or cross for the scenario that would have caught it earlier. Use \`get_inst_coverage\` during runs to print coverage of each agent or environment so holes appear in everyday logs, not only in the final signoff report.

## Functional coverage building blocks

### Covergroup, coverpoint and bins

A covergroup is a user-defined type containing one or more coverpoints (and optionally crosses). A coverpoint names a variable or expression and a set of bins describing the values of interest.

~~~systemverilog
covergroup bus_cfg_cg @(posedge clk);
  option.per_instance = 1;
  option.name = "bus_cfg";
  option.comment = "Bus configuration and transaction shape coverage";

  cp_burst: coverpoint burst_len iff (cmd_valid && cmd_ready) {
    bins single   = {1};
    bins short_b  = {[2:4]};
    bins medium   = {[5:8]};
    bins long     = {[9:15]};
    bins max_burst = {16};          // AXI4 INCR bursts can be up to 16 beats per AxLEN encoding
    illegal_bins zero = {0};        // burst length 0 is not legal on this bus
  }

  cp_size: coverpoint size iff (cmd_valid && cmd_ready) {
    bins one_byte = {1};
    bins two_byte = {2};
    bins four_byte = {4};
    bins eight_byte = {8};
    ignore_bins others = default;   // other sizes not used by this DUT
  }

  cp_addr_region: coverpoint addr[31:16] iff (cmd_valid && cmd_ready) {
    bins low_ram  = {16'h0000};
    bins mid_ram  = {[16'h0001:16'h00FF]};
    bins high_ram = {[16'h0100:16'hFFFE]};
    bins top_io   = {16'hFFFF};
  }
endgroup
~~~

The covergroup is a type; it must be instantiated with \`new\` before sampling:

~~~systemverilog
bus_cfg_cg cfg_cov;
initial begin
  cfg_cov = new();
  // ... run traffic; sampling occurs automatically at each posedge clk
  $display("bus_cfg coverage = %0.2f%%", cfg_cov.get_inst_coverage());
end
~~~

Key rules and features:

- **Explicit bins.** Writing bins names the values of interest. If no bins are specified in a coverpoint, an automatic bin is created for each value (for a 32-bit signal this is infeasible and some simulators cap/err); for wide expressions always define explicit bins. A single bin with a range counts as one bin hit regardless of which value inside the range occurs.
- **Bin arrays.** \`bins low[N] = {[0:N-1]};\` creates N bins, one per value: \`low[0]\` for 0, \`low[1]\` for 1, etc. Bin arrays are handy for per-ID coverage.
- **iff guard.** \`iff (condition)\` on a coverpoint restricts sampling to cycles where \`condition\` holds; it is essential when covergroups are sampled on every clock (otherwise idle cycles flood lower-value bins as hits, or values during reset count).
- **ignore_bins.** Values in ignore_bins are excluded from coverage calculation and do not cause errors. Use them for unused encodings that are legal but irrelevant. \`ignore_bins others = default;\` excludes all values not covered by other explicit bins.
- **illegal_bins.** If a sampled value falls into an illegal bin, simulation records an error (simulator-dependent severity/action). Use illegal_bins for encodings that indicate a design or stimulus bug, not for \"don't care\" values.
- **wildcard bins.** \`wildcard bins low_nibble = {4'b????};\` (with \`wildcard bins\`) matches using X/Z/? as don't-care bits in the bin specification; useful for masked fields.
- **Coverpoint on an expression.** The coverpoint expression can compute a derived value, for example \`addr[3:0]\` to bin low address bits or \`$countones(data)\'s count. Keep expressions simple and stable; coverage tools need to track them across runs.

### Transitions

Transition bins capture sequences on the same coverpoint across consecutive samples:

~~~systemverilog
cp_state: coverpoint state iff (rst_n) {
  bins idle      = {IDLE};
  bins setup     = {SETUP};
  bins access    = {ACCESS};
  bins resp      = {RESP};

  bins idle_to_setup  = (IDLE => SETUP);
  bins setup_to_access = (SETUP => ACCESS);
  bins access_to_resp  = (ACCESS => RESP);
  bins back_to_idle    = (RESP => IDLE);

  // Repeated values and ranges
  bins two_idles       = (IDLE [* 2]);
  bins long_idle       = (IDLE [* 3:6]);
  bins any_to_error    = (([IDLE:RESP]) => ERROR);
}
~~~

Transition semantics to remember:

- \`a => b\` requires value a at one sample and value b at the **next consecutive sample** of the coverpoint.
- A range \`a => b => c\` specifies three consecutive samples; \`a => [b:c]\` matches a then any value in the range; a comma-separated list on one side allows alternatives.
- \`[* n]\` repetition inside a transition (for example \`IDLE [* 2]\`) means the value must be held for n consecutive samples.
- Multiple transitions in one bins entry (comma separated) are ORed into the same bin: hit if any of those transitions occurs. Define separate bins when you need to know which transition happened.
- Transitions are counted only when the covergroup is sampled at consecutive sample points; if you sample only when a transaction completes, \"transition\" means consecutive transactions, not clock cycles. That is often what you want (state sequence across transactions); be explicit in comments and coverage names.

### Cross coverage

Cross coverage measures combinations of two or more coverpoints:

~~~systemverilog
cp_is_write: coverpoint is_write iff (cmd_valid && cmd_ready) {
  bins read  = {0};
  bins write = {1};
}

cp_burst_class: coverpoint burst_len iff (cmd_valid && cmd_ready) {
  bins one   = {1};
  bins few   = {[2:4]};
  bins many  = {[5:16]};
}

cp_resp: coverpoint resp iff (rsp_valid && rsp_ready) {
  bins okay   = {2'b00};
  bins exokay = {2'b01};
  bins slverr = {2'b10};
  bins decerr = {2'b11};
}

x_rw_burst: cross cp_is_write, cp_burst_class;

x_rw_burst_resp: cross cp_is_write, cp_burst_class, cp_resp {
  // Illegal/unused combinations: single-beat writes returning EXOKAY never happen on this DUT
  ignore_bins no_exokay_single = binsof(cp_is_write.write) &&
                                 binsof(cp_burst_class.one) &&
                                 binsof(cp_resp.exokay);
  illegal_bins write_decerr = binsof(cp_is_write.write) && binsof(cp_resp.decerr);
}
~~~

Cross facts:

- By default, a cross creates one automatic bin for every combination of bins of its constituent coverpoints, except combinations excluded by ignore/illegal bins. With three coverpoints of 5, 4 and 4 bins that is 80 cross bins.
- Cross bins are calculated from the bins of each coverpoint **as sampled together**; a cross only counts when all its constituent coverpoints are sampled at the same sample event and each hits a defined bin. If one coverpoint has \`iff\` that was false, no cross bin is hit.
- \`binsof(cp.binname)\` selects the values in that bin; \`intersect {ranges}\` further restricts by value ranges: \`binsof(cp_addr) intersect {[0:1023]}\`. Cross bin selection uses boolean operators \`&&\`, \`||\`, \`!\` over binsof expressions.
- \`ignore_bins\` under a cross removes combinations from the coverage denominator (they don't lower the score and cannot be hit). \`illegal_bins\` under a cross produce an error if observed.
- User-defined cross bins can name specific combinations and replace automatic cross coverage for clarity: \`bins write_one_okay = binsof(cp_is_write.write) && binsof(cp_burst_class.one);\` (if not under a named cross, use cross with user-defined bins inside).
- Keep crosses purposeful. A cross with 500 combinations that are mostly irrelevant produces a low score and a lot of exclusions; often two or three smaller, semantically meaningful crosses are better.

### Covergroup options

Options control sampling limits, reporting and hierarchy:

| Option | Where | Meaning |
|---|---|---|
| \`option.per_instance\` | covergroup or coverpoint | When 1, coverage is reported per covergroup instance rather than merged across all instances of the same type. |
| \`option.name\` / \`option.comment\` | covergroup | Instance display name and descriptive comment in reports. |
| \`option.at_least\` | covergroup or coverpoint | Number of hits required for a bin to count as covered (default 1). Setting 2 or more requires repeated hits, useful for transitions or random-stability bins. |
| \`option.goal\` | covergroup | Target coverage percentage reported/used in some tools (default 100). |
| \`option.weight\` | coverpoint/cross | Relative weight within the covergroup's coverage calculation. |
| \`type_option.merge_instances\` | covergroup | Controls whether multiple instances are merged in reporting (tool-dependent defaults). |

\`option.*\` set inside a covergroup applies to that covergroup type or instance depending on context; \`type_option.*\` applies across all instances of the type. When in doubt, use \`option.per_instance = 1;\` for class-embedded covergroups so each agent instance reports separately.

### Sampling strategies

A covergroup can be sampled in several ways:

1. **Event-clocked covergroup.** Declaring \`covergroup cg @(posedge clk);\` makes every instance sample automatically on the event. Guard coverpoints with \`iff\` conditions (or disable sampling when idle) so only meaningful events count.
2. **Explicit sample().** Declaring \`covergroup cg;\` without an event requires calling \`cg.sample()\` (or \`cg.sample(args)\`) at the moment of interest. This is ideal for transaction-level coverage: call \`sample()\` once per completed transaction so every bin reflects a transaction rather than a clock cycle.
3. **With sample arguments.** \`covergroup cg with function sample(my_item t); ... endgroup\` lets you pass the transaction to the covergroup and refer to its fields inside coverpoints. This is the cleanest pattern in UVM monitors and scoreboards.
4. **Embedded covergroup in a class.** A covergroup declared inside a class can reference the class's properties and be constructed in the class constructor. Each object instance gets its own coverage instance; use \`option.per_instance = 1\` and \`get_inst_coverage()\`.
5. **start()/stop().** Covergroups have built-in \`start()\` and \`stop()\` methods. Calling \`cg.stop()\` stops collecting coverage for that instance until \`cg.start()\` is called again. Use it to exclude reset or an initialisation phase.

~~~systemverilog
class bus_cfg_cov;
  covergroup cg with function sample(bit is_write, int unsigned burst_len, bit [1:0] resp);
    option.per_instance = 1;
    cp_rw: coverpoint is_write { bins rd = {0}; bins wr = {1}; }
    cp_len: coverpoint burst_len {
      bins one = {1}; bins short_b = {[2:4]}; bins long_b = {[5:16]};
    }
    cp_resp: coverpoint resp {
      bins okay = {2'b00}; bins exokay = {2'b01};
      bins slverr = {2'b10}; bins decerr = {2'b11};
    }
    x_all: cross cp_rw, cp_len, cp_resp;
  endgroup

  function new();
    cg = new();
    cg.option.name = "bus_cfg_agent0";
  endfunction

  function void sample_item(bit is_write, int unsigned burst_len, bit [1:0] resp);
    cg.sample(is_write, burst_len, resp);
  endfunction
endclass
~~~

Calling \`cg.sample(...)\` once per completed transaction (from a monitor's analysis callback) gives transaction-level coverage with no idle-cycle noise. Call it per beat when beat-level attributes vary within a transaction.

> **Quick check:** A coverpoint \`cp_burst\` is sampled on every \`posedge clk\` with no \`iff\` guard, while \`burst_len\` holds its last command value for 20 cycles until the next command. Each new burst length gets counted many times. What problem does that cause, and how do you fix it? **Answer:** Repeated sampling inflates hits on bins (especially if \`at_least > 1\` is used) and makes the coverage model reflect clock cycles, not transactions. Fix it by gating the coverpoint with \`iff (cmd_valid && cmd_ready)\`, or by using a transaction-level covergroup sampled once via \`sample()\` per command. Crosses with another coverpoint that only updates on handshakes would otherwise also combine idle values inconsistently.

## Code coverage, assertion coverage and other metrics

Functional coverage tells you whether your *intended* scenarios occurred. Code coverage tells you which parts of the *implementation* were exercised by simulation. They are complementary: high code coverage with low functional coverage means tests wandered through code without checking features; high functional coverage with low code coverage suggests untested implementation paths (error handling, rare FSM states, redundant logic).

| Code coverage metric | What it measures | Typical blind spot |
|---|---|---|
| Line / statement | Whether each procedural statement executed | Expressions with multiple sub-conditions counted as one line; continuous assigns and some declarations excluded |
| Branch | Whether each arm of if/else, case item, ternary and loop body was taken | Does not check condition combinations; \`default\` branches can be missed |
| Condition / expression | Whether each sub-expression in a condition evaluated true and false and affected outcomes | Tool-dependent definitions (MC/DC vs focused expression); may not cover all boolean combinations |
| Toggle | Whether every bit of a signal/register toggled 0->1 and 1->0 | Wide buses take long; constants or unused upper bits create permanent holes; does not prove functional use |
| FSM state and transition | Whether every state was visited and every legal arc traversed | Extracted FSMs may miss encoded states or include illegal arcs; need exclusions for unreachable arcs |
| Assertion coverage | Whether assertions succeeded (non-vacuously), failed, or covers hit | Depends on assertions being present and bound; vacuous success hides holes |

Coverage of Verilog/SystemVerilog code is collected by the simulator when instructed (compile/runtime options such as \`-cm line+cond+tgl+fsm+branch\` in common tools, with per-tool syntax). The database is written at end of simulation (for example a \`.vdb\` directory) and merged across tests and seeds. Always check your simulator's documentation for exact flags; the concepts are universal even when option names differ.

**Assertion coverage and cover directives** sit between functional and code coverage. Cover directives (\`cover property\`, \`cover sequence\`, \`covergroup\`) record that specific temporal patterns or values occurred. Assertion pass/fail statistics are also collected; a cover property with zero hits may indicate either an unreachable scenario or an over-constrained assumption.

**Test and requirement traceability.** Coverage numbers alone do not prove signoff. A verification plan maps each feature/requirement to the tests and covergroups/assertions that verify it. Coverage closure reviews each uncovered item against that plan: either add stimulus/constraints/tests to hit it, or record a justified exclusion.

## Coverage closure and exclusions

### The closure loop

1. **Define goals up front.** In the verification plan, list covergroups and target percentages (for example 100% of defined bins, or 100% with reviewed exclusions). Define crosses only for meaningful combinations.
2. **Run regressions with multiple seeds.** Save coverage databases per test/seed. Use constrained-random stimulus so different seeds explore different bins.
3. **Merge and report.** Merge all databases into one report. Inspect by covergroup instance, coverpoint, cross bin and code module.
4. **Triage holes.** Classify each uncovered item: missing stimulus (add constraints/test), unreachable (prove and exclude with justification), or missing coverage model (the bin definition is wrong or sampled at the wrong time; fix the model).
5. **Add directed or constrained tests for stubborn holes** and re-merge. For rare cross combinations, add targeted constraints or a directed sequence, not just more random seeds.
6. **Record exclusions and signoff evidence.** Exclusions must be written, reviewed and version-controlled; the final report shows covered plus justified excluded bins.

### Legitimate exclusions

- **Unreachable combinations by specification.** Example: a DUT that never generates DECERR responses; an illegal_bins or ignore_bins for DECERR in the response cross if the environment cannot legally produce it. First confirm the DUT truly cannot produce it; if it should be able to, that is a missing test, not an exclusion.
- **Unreachable code.** Reset-only branches that cannot be exercised after power-on, defensive \`default\` branches in fully specified case statements (if the tool's FSM extraction finds them), or generic IP configuration branches disabled by parameters. Prove unreachability (formal, structural argument) before excluding.
- **Unreachable FSM transitions.** The tool may extract arcs for illegal states; exclude them with justification from the design's state encoding legality.
- **Testbench or library code.** Coverage collected from VIP or memory models inside the DUT wrapper may be excluded if the VIP is verified separately.

Never exclude a hole simply to hit a percentage. An unexplained exclusion is a hidden risk. Each exclusion entry should name the item, the reason, and the evidence/reference.

### Merging across seeds

Constrained-random tests rarely hit all cross bins in a single seed. Run N seeds, each writing its own coverage database, then merge them with the simulator's coverage merge utility (for example \`urg\` or \`imc\`/\`vcover\` depending on vendor). Merging computes the union of hit bins, so 20 seeds each hitting 40% of a cross may together reach 95%. Bins requiring multiple hits with \`at_least > 1\` are counted across merged runs up to the requirement; confirm your tool's merge semantics for at_least and ignore/illegal bins.

> **Quick check:** After merging 50 random seeds, functional coverage is 100% in a covergroup, but an assertion cover for error responses never hit and code coverage of the error-recovery FSM is 30%. What does this indicate? **Answer:** The functional covergroup probably did not include error responses or the error path was excluded; the DUT exercised normal traffic thoroughly, but error injection and recovery were barely tested. Add error-injection tests and bins covering error responses, and investigate why the cover never hit rather than declaring closure.

## Integrating coverage with UVM

- **Where to sample.** Sample functional coverage in monitors (transaction-level bins for protocol fields), in scoreboards (end-to-end scenarios, matched/mismatched cases), and in sequences/tests (sequence-level configurations and injected errors) where the information is naturally available. Avoid sampling DUT internals from multiple components inconsistently.
- **Embedded covergroups in components.** Declare a covergroup inside the monitor or a dedicated coverage collector component so each agent instance has its own instance. Call \`sample()\` from the monitor's analysis write (or from the transaction loop) once per completed transaction.
- **Print coverage at report phase.** Call \`get_inst_coverage()\` in \`report_phase\` or \`check_phase\` and log it with \`uvm_info\`. This makes every regression log self-describing and helps spot an agent that saw no traffic.
- **Coverage subscriber pattern.** A separate component extending \`uvm_subscriber#(T)\` with embedded covergroups connected to the monitor's analysis port keeps coverage code apart from protocol observation and makes it easy to enable/disable coverage per environment. The cost is one extra TLM connection per monitored stream.
- **Separate coverage from checking.** Coverage models record what happened; they do not fail tests for holes (except illegal_bins, which do report errors). Keep tests passing cleanly while coverage accumulates; closure is a regression-level analysis, not a per-test pass/fail criterion.

## Common beginner mistakes

1. **Sampling a clocked covergroup without iff guards.** Idle cycles, reset values and repeated held values flood bins, making coverage look high before the real scenarios are tested (or creating distorted hit counts with \`at_least\`). Gate coverpoints with the validation condition (\`iff (valid && ready)\`) or use transaction-level \`sample()\`.
2. **Forgetting to construct the covergroup.** A covergroup declared as a class property is only a handle until \`new()\` is called (often in the component constructor or build_phase). Sampling a null handle causes a fatal runtime error; forgetting to sample altogether yields 0% silently.
3. **Crossing everything.** Building a cross of six coverpoints creates thousands of bins, most meaningless or unreachable, and the project drowns in exclusions. Cross only coverpoints whose interaction matters, and use \`ignore_bins\` with \`binsof...intersect\` for plausible but irrelevant combinations.
4. **Using ignore_bins to hide holes that are actually reachable.** Excluding difficult bins to reach 100% defeats the purpose. Every ignore_bins must be justified by the specification or proven unreachability.
5. **Confusing explicit single bins with ranges.** \`bins low = {[0:100]};\` is one bin that counts as hit if any value in the range occurs. If you need coverage of each value or subrange, define \`bins low[N] = {[0:N-1]};\` or separate ranges. Thinking a range bin proves every value was hit is a classic false-closure error.
6. **Wrong transition semantics.** Expecting \`(A => B)\` to count if A then B occurs several cycles later with other values in between. Transition bins require consecutive samples; if other values intervene, use a sequence cover property or longer transition expression.
7. **Coverpoint on an expression whose value is never sampled due to sample timing.** For example sampling only on response events while the coverpoint measures request fields already overwritten. Sample at the point where all measured values are meaningful, or use explicit \`sample(args)\`.
8. **Mixing up option.per_instance and type coverage.** Without \`option.per_instance = 1\`, coverage of multiple instances of a covergroup type may be merged in reports, hiding that one agent/channel was never exercised. Set per_instance and inspect individual instances.
9. **Treating code coverage percentage as verification completeness.** 100% line coverage can be achieved with tests that check nothing; 100% toggle coverage says nothing about functional combinations. Use code coverage to find unhit implementation, functional coverage to prove required scenarios, assertions to prove correctness criteria, and plan traceability for completeness.
10. **No multi-seed merge or no exclusion review.** Single-seed coverage underestimates achievable coverage; ad-hoc exclusions hide risk. Standardise running multiple seeds, merging, and reviewing exclusions.
11. **Ignoring illegal_bins errors or suppressing them globally.** An illegal_bins hit is a strong signal of a design or stimulus bug (or a wrong bin definition). Investigate; do not blanket-disable.
12. **Placing coverage in the scoreboard's zero-time write function causing performance issues.** Elaborate object creation or heavy string formatting per transaction slows large regressions. Keep \`sample()\` call cheap; defer heavy reporting to report phase.

## Practice exercises

### Exercise 1: Bus transaction covergroup with bins, transitions and crosses

For a simple bus with signals \`cmd_valid, cmd_ready, cmd_is_write, cmd_len[4:0], cmd_size[2:0], cmd_addr[31:0]\` and response signals \`rsp_valid, rsp_resp[1:0]\`, write a covergroup (clocked with \`iff\` guards or transaction-sampled) with: burst length bins (1, 2-4, 5-8, 9-16, illegal 0, ignore >16), size bins (1,2,4,8 bytes, ignore others), address region bins (low/mid/high/top with ranges), a read/write coverpoint, a transition on consecutive response types (OKAY->SLVERR, SLVERR->OKAY), and a cross of read/write x burst class x response. Run a random testbench stimulus for 10,000 cycles with a responder returning random responses. Print instance coverage at the end and list the lowest-coverage bins.

Hint: use \`iff (cmd_valid && cmd_ready)\` on command coverpoints and \`iff (rsp_valid)\` on response coverpoint; for the response transition use a separate coverpoint sampled on \`rsp_valid\` event or gate with iff so only valid responses create transitions. Exclude DECERR for single-beat writes with ignore_bins if the DUT cannot produce it.

**Worked solution outline:** Declare covergroup with coverpoints as listed. Instantiate in initial block, run stimulus from a clocked driver process. Response fields must be stable when \`rsp_valid\` occurs and only valid response cycles should be sampled: use \`iff (rsp_valid && rsp_ready)\` if handshaked, or sample on \`@(posedge clk) iff (rsp_valid)\` style by gating coverpoint. Print \`cg.get_inst_coverage(covered, total)\`? (Optional: many simulators support output args or report files; simplest is \`get_inst_coverage()\` plus tool coverage report.) Review the generated report to identify cold bins (for example SLVERR->OKAY transitions may be rare) and add focused stimulus.

### Exercise 2: Class-embedded transaction coverage and per-instance reporting

Wrap the covergroup from Exercise 1 in a coverage collector class with a \`sample(...)\` method taking the fields of a completed transaction. Instantiate two collectors (for two channels/agents) with different names and different traffic profiles: channel A mostly short reads/writes with OKAY, channel B long bursts with occasional SLVERR and DECERR responses. Print per-instance coverage in a final block and show that merged type coverage (without per_instance) would hide channel A's lack of long bursts.

Hint: set \`option.per_instance = 1\` and \`option.name\` in the constructor; use \`cg.sample(...)\` once per transaction. Covergroup fields can reference sample arguments directly inside coverpoints.

**Worked solution outline:** Class with embedded covergroup \`cg with function sample(bit wr, int unsigned len, int unsigned size, bit [31:0] addr, bit [1:0] resp)\`. Constructor calls \`cg = new();\` and sets name. Sample method calls \`cg.sample(...)\`. Testbench creates two collectors, calls the appropriate one per transaction, then prints each \`get_inst_coverage()\`. Compare instance reports: channel A long-burst bins at 0%, channel B mostly covered. Add a third mixed-traffic channel or increase A's length range to see coverage growth.

### Exercise 3: Code coverage and closure analysis

Compile a small FIFO-plus-FSM design with code coverage enabled (line, branch, condition, toggle, FSM per simulator options). Run two tests: Test 1 does only normal push/pop; Test 2 adds full/empty boundary cases and a mid-operation reset. Generate a coverage report for each test and for the merged run. Identify uncovered branches/states/toggles in Test 1, explain which Test 2 cases hit them, and list any remaining holes with a justified action (add test, fix coverage model, or justified exclusion). Also add a cover property for the full-to-empty state and check its hit count.

Hint: keep the DUT small (parameterised depth 4) so reports are readable. Run with and without reset-only branches to see exclusions. Toggle coverage on wide data buses will be low unless you drive walking patterns; explain why.

**Worked solution outline:** Enable line/branch/cond/toggle/fsm coverage at compile and runtime, save a database per test (for example \`simv -cm ... -cm_name test1\`), merge (for example \`urg -dir simv.vdb -dbname merged...\` or vendor equivalent). Compare Test 1 report: full/empty branches unhit, FSM overflow state unhit, reset-in-middle arcs unhit. Test 2 hits them. Toggle holes on unused upper address bits are justified excluded; data bus walking-one test raises toggle coverage. Cover property for full->empty reports hit count via assertion coverage report.

## Summary

- Functional coverage records whether intended scenarios, values, transitions and combinations occurred; code coverage shows which implementation structures were exercised; assertions verify nothing forbidden happened. All three are needed for signoff.
- Covergroups contain coverpoints with explicit bins, bin arrays, ranges, wildcard bins, ignore_bins and illegal_bins, plus transitions and crosses; guard clocked coverpoints with \`iff\` or sample transaction-level with \`sample()\`.
- Options such as \`per_instance\`, \`name\`, \`comment\`, \`at_least\` and \`goal\` control reporting and hit requirements; use per_instance in class-embedded covergroups.
- Sampling strategies include event-clocked covergroups, explicit \`sample()\` (optionally with arguments via \`with function sample(...)\`), embedded covergroups in classes and \`stop()\`/\`start()\` for phase gating.
- Cross coverage creates automatic combination bins by default; use \`ignore_bins\`/\`illegal_bins\` with \`binsof\` and \`intersect\` to remove irrelevant combinations and flag forbidden ones. Avoid giant crosses.
- Code coverage metrics - line, branch, condition/expression, toggle, FSM and assertion coverage - each have blind spots; use them to find untested implementation, not as proof of functional completeness.
- Closure is a loop: plan covergroups from requirements, run many seeds, merge databases, triage holes (add stimulus or justify exclusion), re-run, and record reviewed exclusions and signoff evidence.

## Interview questions & answers

**Q1. What is functional coverage and how does it differ from code coverage?** **A:** Functional coverage is user-defined: covergroups and bins record whether specified values, transitions and combinations of transactions/fields occurred, derived from the verification plan. Code coverage is tool-derived from the design source: line, branch, condition, toggle and FSM coverage record which implementation structures simulation executed. Functional coverage proves intended scenarios happened; code coverage finds unused/untested RTL; neither replaces the other.

**Q2. What is the difference between explicit bins and automatic bins?** **A:** If a coverpoint declares no bins, the tool creates automatic bins based on expression values (impractical for wide signals). Explicit bins let you choose meaningful ranges, individual values, arrays and names; ranges count as one bin regardless of how many values inside are hit. Always define explicit bins for wide expressions.

**Q3. Explain ignore_bins vs illegal_bins.** **A:** ignore_bins exclude values or cross combinations from coverage computation (no hits count, no penalty, no error); they are for legal but irrelevant values. illegal_bins flag observed values/combinations as errors (simulator reports an illegal bin hit); they are for values that must never occur, indicating design or testbench bugs. Both can use default, binsof/intersect in crosses.

**Q4. What is a transition bin and what does consecutive mean?** **A:** A transition bin such as (A => B) is hit when the coverpoint samples A at one sample point and B at the very next sample point with no other value in between. In clocked covergroups the sample points are clock events satisfying the iff guard; in transaction-sampled covergroups they are consecutive sample() calls. Other syntaxes allow repeated holds ([*n]) and sequences of values.

**Q5. How do you sample coverage only for completed transactions in a UVM monitor?** **A:** Declare a covergroup with \`with function sample(txn fields)\` (or embed it as a class covergroup with sample arguments), construct it in the component constructor/build_phase, and call cg.sample(...) once per completed transaction (for example after the monitor has collected the full burst from valid/ready handshakes). This produces transaction-level coverage without idle-cycle noise and keeps cross-sampling consistent.

**Q6. Why must coverpoints in a clocked covergroup usually have iff guards?** **A:** A clocked covergroup samples every clock; without conditioning, signals hold values across idle cycles and bins are hit repeatedly for reasons unrelated to transactions (and values during reset/idle may be counted). Gating with \`iff (valid && ready)\` or sampling on completion keeps coverage meaningful.

**Q7. What does option.per_instance do and why does it matter?** **A:** It makes coverage reported per covergroup instance rather than merged across all instances of the covergroup type. For class-embedded covergroups used by multiple agents/channels, per-instance reporting reveals if one instance never saw certain scenarios, which averaged type coverage would hide.

**Q8. What are the code coverage metrics and what does each miss?** **A:** Line/statement coverage misses sub-expression behavior and functional combinations; branch coverage misses condition combinations; condition/expression coverage (definition tool-dependent) checks sub-expression outcomes but not temporal sequences; toggle coverage checks bit transitions but not correct values/usage; FSM coverage checks states/arcs but relies on tool extraction and may include illegal arcs. All can be 100% with zero functional checking, so they must be combined with functional coverage, assertions and plan traceability.

**Q9. How do you close coverage holes?** **A:** First merge all regression seeds. Classify each hole: missing stimulus (add constraints, directed tests or error injection), missing coverage model (fix bins/sampling point), or unreachable/irrelevant (prove and exclude via reviewed ignore_bins or coverage exclusion files). Re-run and re-merge. Document exclusions with justification; never exclude reachable holes merely to reach the target percentage.

**Q10. Why merge coverage across multiple seeds and tests?** **A:** Constrained-random stimulus with different seeds explores different corners; a single run rarely hits all cross combinations or rare transitions. Merging coverage databases takes the union of hit bins/structures across runs, giving a representative picture of what the regression achieved. Bins with at_least > 1 count hits cumulatively up to the requirement (check tool merge semantics).

**Q11. What is a cross and what happens when one of its coverpoints is not sampled?** **A:** A cross creates bins for combinations of the bins of two or more coverpoints, sampled together at the same sampling event. If a constituent coverpoint's iff condition is false (or the values don't fall into any defined bin) at that event, no cross bin is hit. Interactive crosses need all members valid and hitting defined bins simultaneously.

**Q12. How does coverage integrate with assertions?** **A:** Cover directives (cover property, cover sequence) record whether temporal patterns or assertion antecedents occurred, validating that assertions actually check scenarios and that interesting sequences happen. Assertion coverage/statistics report pass/fail and vacuity information; a cover with zero hits exposes unreachable or untriggered properties. Illegal_bins in covergroups flag forbidden transactions similarly to assertion failures.

## References

- IEEE 1800-2017 SystemVerilog LRM - Clause 19 (Coverage), Clause 16 (Assertions and cover directives).
- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide* - coverage collection in UVM testbenches.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - functional coverage, covergroups, bins, crosses and coverage-driven verification.
- Andrew Piziali, *Functional Verification Coverage Measurement and Analysis*, Springer, 2004 - coverage methodology, closure and signoff criteria.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['systemverilog-basics', 'assertions-sva'],
      outcomes: [
        'Define covergroups with explicit bins, transition bins, crosses and appropriate ignore/illegal bins',
        'Sample covergroups correctly using iff guards, sample() calls and class-embedded covergroups',
        'Configure covergroup options and query per-instance coverage for meaningful reporting',
        'Interpret line, branch, condition, toggle, FSM and assertion coverage and their blind spots',
        'Run a multi-seed coverage merge, triage holes and document justified exclusions for closure'
      ],
      glossary: [
        { term: 'Covergroup', definition: 'A SystemVerilog type containing coverpoints and crosses that records functional coverage when constructed and sampled.' },
        { term: 'Coverpoint', definition: 'A covergroup element that names an expression and the bins used to categorize its sampled values.' },
        { term: 'Bin', definition: 'A named category of values or transitions within a coverpoint (or cross) that counts hits for coverage scoring.' },
        { term: 'Transition bin', definition: 'A bin matching a sequence of consecutive values on a coverpoint, specified with => and optional repetition.' },
        { term: 'Cross coverage', definition: 'Coverage over combinations of bins from two or more coverpoints sampled together, optionally restricted by cross bins and ignore/illegal bins.' },
        { term: 'ignore_bins', definition: 'Values or cross combinations excluded from coverage scoring and hit accounting because they are irrelevant or unreachable.' },
        { term: 'illegal_bins', definition: 'Values or cross combinations that must never occur; sampling one triggers a simulator error.' },
        { term: 'Code coverage', definition: 'Tool-derived metrics (line, branch, condition, toggle, FSM) recording which design structures simulation exercised.' },
        { term: 'Coverage closure', definition: 'The process of merging coverage, triaging uncovered items, adding tests or justified exclusions, and reaching approved targets.' }
      ],
      quiz: [
        {
          id: 'coverage-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which statement about bins low = {[0:15]}; is correct?',
          options: [
            'It creates 16 bins, one per value',
            'It creates one bin that is hit if any value 0..15 is sampled',
            'It is a transition bin over 16 samples',
            'It is an ignore_bins directive'
          ],
          answer: 1,
          explanation: 'A single range bin counts as one bin; hitting any value in the range hits that bin. To get one bin per value use an array like bins low[16] = {[0:15]}; or separate bins.'
        },
        {
          id: 'coverage-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A clocked covergroup samples on every posedge clk and has a coverpoint on burst_len without an iff guard. burst_len holds the last command value between transactions. What is the main consequence?',
          options: [
            'Coverage compilation fails without iff',
            'Held and idle values are sampled repeatedly, distorting hit counts and making coverage reflect clock cycles rather than transactions',
            'The covergroup will never sample',
            'illegal_bins cannot be used'
          ],
          answer: 1,
          explanation: 'Without gating, each clock samples whatever value is present, including held values and reset/idle values. Use iff (cmd_valid && cmd_ready) or transaction-level sample() to count once per transaction.'
        },
        {
          id: 'coverage-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Which option ensures each instance of a class-embedded covergroup reports its own coverage rather than merging with other instances in reports?',
          options: ['option.goal = 100', 'option.per_instance = 1', 'option.at_least = 1', 'option.weight = 1'],
          answer: 1,
          explanation: 'option.per_instance = 1 makes coverage reported per instance so multiple agents/channels do not hide each other\'s holes in merged type-level reports.'
        },
        {
          id: 'coverage-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A transition bin (A => B) is hit only if A is sampled and then B is sampled at the very next sample point.',
          answer: 'True',
          explanation: 'Transition bins match consecutive samples; any intervening value breaks the match for that transition.'
        },
        {
          id: 'coverage-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Explain how you would sample transaction-level functional coverage in a UVM monitor and why this is preferable to a clocked covergroup for a burst protocol.',
          answer: 'Declare a covergroup in a coverage component or inside the monitor, using with function sample(...) arguments for the transaction fields (or covergroup referencing the class fields with explicit sample()). Construct it in the constructor/build_phase. When the monitor completes a transaction (after collecting all beats until last and any response), call cg.sample(fields...) once. This counts each transaction once with consistent fields and crosses, whereas a covergroup clocked on every clock would sample held or partial values during bursts, wait states and idle cycles, distorting hits and making cross combinations meaningless.',
          explanation: 'Emphasises sample() once per completed transaction with arguments, constructed covergroup, consistency across coverpoints/crosses, and why clocked sampling distorts counts.'
        }
      ],
      labs: [
        {
          id: 'coverage-lab1',
          title: 'Transaction covergroup for a burst bus with bins, transitions and crosses',
          prompt: 'Build a simple burst bus testbench with a driver generating random read/write transactions of varying burst length, size, address region and a responder returning OKAY/EXOKAY/SLVERR/DECERR responses. Write a covergroup with burst-length bins (1, 2-4, 5-8, 9-16, illegal 0, ignore >16), size bins (1,2,4,8 bytes, ignore others), address region bins, read/write coverpoint, response transition bins (OKAY->SLVERR, SLVERR->OKAY), and a cross of read/write x burst class x response with an ignore_bins for combinations forbidden by the DUT spec. Run 20 seeds, dump coverage reports, merge them, and list remaining cold bins with a plan to hit them.',
          expectedOutcome: 'Coverage report shows command bins and crosses with meaningful hit counts; some cross combinations remain cold after merging, and the student identifies targeted constraints/tests to hit them (for example force SLVERR responses on long writes). Illegal-burst zero encoding never occurs; ignore bins are excluded from score.',
          solutionOutline: 'Declare covergroup with iff guards on command/response handshakes. Instantiate and drive random traffic with a simple driver and responder. Save per-seed coverage databases, merge with simulator utility, inspect report by coverpoint and cross. Add targeted sequences for cold combinations (for example a sequence that always injects SLVERR on long bursts) and re-merge to show closure.',
          rubric: [
            { criterion: 'Covergroup bins, transitions, ignore/illegal bins and cross defined correctly', weight: 25 },
            { criterion: 'Sampling is gated so only completed transactions/handshakes count', weight: 20 },
            { criterion: 'Multi-seed merge performed and report interpreted accurately', weight: 20 },
            { criterion: 'Cold bins identified with concrete targeted stimulus plan', weight: 20 },
            { criterion: 'Testbench runs cleanly and illegal bins never triggered', weight: 15 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator with functional coverage support'
        },
        {
          id: 'coverage-lab2',
          title: 'Embedded class coverage, per-instance reporting, code coverage review and closure exclusions',
          prompt: 'Build a small parameterised FIFO (depth 4) plus a 4-state FSM controller and a class-based coverage collector with an embedded covergroup sampled per push/pop transaction. Run Test 1 (normal push/pop only) and Test 2 (adds full/empty boundaries, simultaneous push+pop, and mid-operation reset). Enable code coverage (line, branch, condition, toggle, FSM) and a cover property for full-to-empty drain. For each test and merged, produce reports; list uncovered items in Test 1 and which ones Test 2 closes; identify any genuinely unreachable items (for example illegal FSM encodings) and write justified exclusions; explain remaining toggle holes on unused upper bits.',
          expectedOutcome: 'Test 1 report shows unhit boundary/reset branches and FSM arcs; merged Test 1+2 report closes them; coverage collector reports per-instance percentages and (if two collectors are exercised with different traffic) reveals different coverage per instance; justified exclusion list is documented; full-to-empty cover property hits.',
          solutionOutline: 'Write FIFO RTL with full/empty/count logic and a small FSM. Create collector class with embedded covergroup (option.per_instance=1, option.name) and sample() called per transaction. Compile with code coverage flags, run both tests saving databases, merge and generate reports. Compare branch/FSM/toggle sections. Add an assertion cover property for full->empty. Write exclusion entries with rationale (unreachable default branch if proven, unused address bits).',
          rubric: [
            { criterion: 'FIFO and FSM testbench functions correctly in both tests', weight: 15 },
            { criterion: 'Embedded covergroup sampled per transaction with per_instance reporting demonstrated', weight: 20 },
            { criterion: 'Code coverage reports compared and Test 2 closure of Test 1 holes documented', weight: 25 },
            { criterion: 'Justified exclusions written with evidence rather than hiding reachable holes', weight: 20 },
            { criterion: 'Cover property hit and toggle-hole explanation accurate', weight: 20 }
          ],
          tool: 'Any IEEE 1800-compliant SystemVerilog simulator with code coverage support'
        }
      ],
      examples: [
        {
          id: 'coverage-ex1',
          title: 'Bus configuration covergroup with iff guards, bins, transition bins and a restricted cross',
          language: 'systemverilog',
          notes: 'Requires an IEEE 1800-2017 simulator with functional coverage. Signals cmd_valid, cmd_ready, burst_len, size, addr, is_write, rsp_valid and resp are driven by the testbench.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'After traffic, get_inst_coverage() prints a non-zero percentage; coverage report lists per-bin hit counts, cold cross combinations and zero hits for illegal bins.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 19 Coverage', kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'Functional Verification Coverage Measurement and Analysis', authors: ['Andrew Piziali'], publisher: 'Springer', year: 2004, kind: 'book' },
        { title: 'Universal Verification Methodology (UVM) 1.2 User\'s Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' }
      ],
      sources: [
        { url: 'https://ieeexplore.ieee.org/document/8299595', licence: 'IEEE 1800-2017 standard (paraphrased, cited only)', accessed: '2026-12-28', usage: 'paraphrase' },
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-28', usage: 'link' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-28',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['coverage', 'functional-coverage', 'covergroup', 'coverpoint', 'cross', 'code-coverage', 'closure', 'signoff']
    }
  },
];
