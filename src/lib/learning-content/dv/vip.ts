import type { LearningTopic } from '../types';

export const dvVipTopics: LearningTopic[] = [
  {
    slug: 'vip-architecture',
    name: 'Verification IP Architecture',
    difficulty: 'advanced',
    estimatedMinutes: 90,
    summary: 'Reusable verification IP architecture: layered components, active/passive/monitor-only modes, per-instance configuration, factory extension, checkers, coverage, system integration, qualification, versioning and release.',
    keyConcepts: [
      'What a VIP is versus a UVM agent, and why reuse requires architecture',
      'Reference VIP layers: signal interface, configuration, transaction, driver, monitor, checker, coverage, wrapper and self-tests',
      'Open-drain signal interfaces with drive-low controls, sampling and bus resolution',
      'Per-instance configuration objects, validation and safe defaults',
      'Active, passive and monitor-only modes from one codebase',
      'Factory overrides and extension points without forking',
      'Checkers and coverage sampled from observed bus behavior',
      'Layered protocol VIPs: physical, link, transaction and application boundaries',
      'Scoreboard/RAL integration, multi-instance scale and lifecycle',
      'VIP qualification: independent oracles, negative tests, mutation testing and release gates',
    ],
    body: `## Overview

A verification IP, or VIP, is more than a UVM agent that drives an interface. It is a reusable verification product: a protocol model, a set of checkers, a coverage model, a configuration API, a transaction API and documentation that let a verification team bring up a protocol quickly on a new project without rediscovering its corner cases. A good VIP lets an engineer connect a bus, configure the role and timing, start traffic and get trustworthy protocol checking within an afternoon. A bad VIP is a folder of copy-pasted sequences that only its original author can configure.

Architecture is what separates the two. The difference is not the number of classes or the amount of code; it is whether responsibilities are separated cleanly enough that the pieces can be reused independently. A block-level test might instantiate only the monitor and checker in passive mode; a subsystem test might need an active controller with error injection and performance counters; a system-level test might connect two VIP instances back-to-back or insert a protocol-aware scoreboard between them. All three uses should come from the same VIP with configuration changes, not from three forks of the code.

This lesson builds a reference architecture for a reusable VIP and applies it to a concrete \`i2c_vip\` with open-drain pins, multi-instance support, clock stretching, error injection, coverage and scoreboard integration. The same architecture scales to AMBA, PCIe, USB, Ethernet, serial peripheral or memory-protocol VIPs; the protocol-specific code changes, but the boundaries, configuration model and qualification process stay the same.

The running example is deliberately the I2C VIP rather than a huge high-speed protocol. I2C exposes all the architectural questions in a small codebase: it is bidirectional, open-drain, has no single free-running clock, supports multiple roles on the same pins, needs clock-stretch and arbitration handling, and must be configurable as controller, target, monitor-only or multi-instance. If the architecture handles those, it will handle a packet protocol with layered headers as well.

> **Quick check:** A project copies an AXI VIP's driver, monitor and sequences into its own repository, then fixes a protocol bug in the copy. Is that a reusable VIP architecture? **Answer:** No. A copy is a fork: bug fixes and new features do not propagate back, coverage models diverge, and the same protocol bug has to be found and fixed repeatedly. Reuse requires a single source of truth, clear versioning and a configuration/extension API that lets projects customize behavior without editing the VIP internals.

## What you'll learn

By the end of this lesson you will be able to:

- Explain what a verification IP is, how it differs from a UVM agent, and what belongs inside a VIP versus in the testbench.
- Design a layered VIP architecture: signal interface, configuration, transaction model, sequencer and driver, monitor, protocol checker, coverage, scoreboard/predictor and VIP wrapper.
- Model active, passive and monitor-only modes from one codebase, and support multiple instances with different roles and timing configurations.
- Build a configuration and factory strategy that lets projects customize protocol timing, capabilities and injection without forking the VIP.
- Integrate a VIP with sequences, virtual sequencers, a register model (RAL) predictor and a scoreboard.
- Expose a clean error-injection and performance-observation API that test writers can use without reaching into internal signals.
- Qualify and verify a VIP itself: self-tests, protocol compliance, mutation/fault injection, regression, versioning, release criteria and documentation.
- Recognize and avoid the common architectural mistakes that make VIPs hard to configure, slow, flaky or impossible to reuse.

## Getting the most out of this lesson

The code is written in SystemVerilog with UVM class conventions, but the architecture does not depend on a specific UVM version. Names such as \`uvm_analysis_port\`, \`uvm_config_db\` and \`uvm_sequencer\` are used because they are the common vocabulary in verification; if your project uses a different library or a lightweight class-based testbench, the same layering and ownership rules apply.

Read each section with a specific reuse question in mind: *Who configures this, who owns this state, and what can change between projects without editing this code?* For every class or module, identify its public API and its private implementation. A class that exposes internal counters, forces hierarchy paths or requires the user to modify its source to change timing is not yet a reusable component.

The I2C examples focus on architecture, not on re-teaching the I2C protocol bit by bit. If you have not seen START/STOP, ACK/NACK or clock stretching before, review a serial protocol lesson first; here those rules are the reason the VIP needs a checker, an error-injection API and an open-drain bus model. For a packet protocol, replace the wire details with framing, headers, credits and link states; the architecture remains.

Finally, pay attention to the qualification section. A VIP is verification code, and verification code has bugs. A VIP that has never been tested against a known-good design, a negative test suite and a fault-injection suite is a liability disguised as infrastructure. Treat the VIP itself as a product with requirements, tests, reviews and a release process.

## What is a VIP, and why architecture matters

### Definition and scope

A **verification IP** is a reusable component that models a protocol or interface for verification environments. It typically includes:

- A **pin-level interface and bus functional model (BFM)** that drives and samples signals according to the protocol timing.
- A **transaction model and sequence API** so tests can express operations at a useful level of abstraction.
- **Protocol checkers and assertions** that detect illegal bus behavior and explain why it is illegal.
- A **coverage model** that measures which protocol modes, transactions and corner cases the testbench exercised.
- **Configuration, error injection and observability hooks** so the same core works in different projects and test scenarios.
- **Documentation, examples, self-tests and versioning** so users can adopt and upgrade it safely.

A **UVM agent** is a packaging pattern for a protocol component: a sequencer, driver and monitor, usually wrapped in an agent with an active/passive configuration. A VIP may contain one or more agents, plus checkers, coverage, scoreboards, register models, protocol layers, performance monitors and a top-level wrapper. In everyday speech the terms overlap, but the distinction is useful: passing \`is_active == UVM_PASSIVE\` to a UVM agent does not by itself make a VIP. Reuse, configurability, verification of the checks and lifecycle support are what make it a VIP.

### Vertical and horizontal reuse

VIP architecture serves two kinds of reuse.

**Vertical reuse** moves up the design hierarchy. The same I2C VIP might be used:

- At block level, to verify an I2C target RTL block with an active controller VIP.
- At subsystem level, to connect the real controller RTL to the VIP target model while the rest of the subsystem runs.
- At SoC or software bring-up level, as a passive monitor and checker on a bus that is driven by real hardware or by firmware.

Each level needs a different combination of active models, passivity, timing, coverage and logging. If the VIP was designed only for block-level driving, it will be awkward or impossible to use passively at SoC level.

**Horizontal reuse** moves across projects, teams or products. One project uses I2C in standard mode at 100 kbit/s, another uses Fast-mode Plus at 1 Mbit/s with clock stretching, a third uses 10-bit addressing and multi-controller arbitration. The VIP must be parameterized or configured for all of these rather than hard-coded to the first project's needs. A protocol standard also evolves, so versioning and backward compatibility matter.

| Goal | Architectural property that enables it | Symptom when it is missing |
|---|---|---|
| Passive monitoring in SoC | Monitor, checker and coverage work without a driver or sequencer; configuration path does not require a driver | Passive mode still instantiates active drivers, or monitor depends on testbench variables |
| Multiple VIP instances | All per-instance state lives in objects owned by the instance, not in static or package globals | Two I2C instances interfere with each other; one configuration overwrites another |
| Different roles on the same VIP | Role selection is an explicit configuration choice with clean role-specific behavior | Separate forks for controller, target and monitor-only, each with different bugs |
| Timing variations across projects | Timing parameters live in a configuration object and are validated at build/start time | Timing constants scattered through driver source, requiring edits or code forks |
| Protocol error testing | Error injection is a documented API on the transaction or configuration with deterministic behavior | Tests force internal signals or use hierarchical paths that break on any refactor |
| Integration with RAL and scoreboards | Monitor publishes a stable transaction type with analysis ports; register adapter translates at the boundary | Each testbench writes its own parser or reaches into hierarchy to form transactions |
| Upgrades without breaking users | Public transaction and configuration API is versioned; internal classes are not exposed | Projects copy the VIP into their repository and never receive bug fixes |
| Debuggability | Transactions carry IDs, timestamps and causal context; logs link wire events to transaction events | Waveforms and logs cannot be correlated; transaction storms have no IDs |

> **Quick check:** Why should passive mode still build coverage and checker components in a VIP? **Answer:** Passive mode is used at SoC and system level where the DUT drives the bus and the VIP's job is to check and measure that traffic. If checkers and coverage are only constructed in active mode, passive users lose exactly the protocol checking and closure evidence they need. Active-only components are the driver and sequencer; monitor, checker, coverage and analysis ports are useful in every mode.

### What belongs inside the VIP and what belongs outside

One of the most consequential architecture decisions is the boundary between the VIP and the environment that instantiates it. A useful rule: the VIP owns everything that is specific to the protocol and reusable; the environment owns everything specific to the design under test.

| Belongs inside the VIP | Belongs in the testbench or environment |
|---|---|
| Pin interface and open-drain/clocking semantics | Which DUT instance and pins the interface connects to |
| Protocol timing rules, default timing configuration and timing validation | Board or package delays specific to a project, if not supplied through config |
| Transaction items, sequences and driver BFMs | Test-specific sequences, virtual sequences and stimulus scenarios |
| Protocol checkers and assertions | DUT-specific interface assertions not defined by the protocol |
| Protocol coverage model | System-level coverage crosses between protocol fields and DUT configuration |
| Error-injection and performance hooks defined by the protocol | Test-specific fault injection into DUT internals or sideband logic |
| Register-model adapter and predictor class templates | The project's register model instance, address map and RAL integration |
| Reference protocol model and self-tests for the VIP | DUT scoreboard policy: what data is expected for this design |

A VIP that tries to include the DUT's scoreboard or register map becomes specific to one project and loses reuse. An environment that reimplements the protocol monitor inside every testbench loses the benefit of a single checked implementation. Keep the boundary explicit in the API: the VIP publishes protocol transactions and status; the environment decides what those transactions mean for the DUT.

> **Quick check:** A team adds a scoreboard inside the VIP that predicts the DUT's register file values. What reuse problem does this create? **Answer:** The register map and expected values depend on the specific DUT, not on the protocol. The VIP can no longer be used with a different device that has a different register map or behavior. The VIP should provide the monitor/analysis port, an optional register adapter/predictor template and protocol coverage; the project environment should instantiate the scoreboard and supply the expected values for its DUT.

### The reference VIP architecture

The reference architecture below has ten cooperating pieces. The names are generic; the boundaries matter more than the names.

| Layer / component | Responsibility | Public interface | Must not do |
|---|---|---|---|
| Signal interface (\`i2c_if\`) | Resolve wires, hold pins, provide drive-low controls and sampling hooks | \`tri1\` SDA/SCL, drive enables, optional clocking block, assertions | Instantiate test sequences, store per-test expected data or depend on DUT hierarchy |
| Configuration object (\`i2c_cfg\`) | Hold all per-instance settings: role, active/passive, address, timing, error injection, coverage enable | Fields plus \`validate()\`/\`print()\` | Hold handles to DUT internals or mutate another instance's state |
| Transaction item (\`i2c_item\`) | Describe one high-level operation and its observed status: address, direction, data, ACK/NACK, stretch cycles, error kind | \`uvm_sequence_item\` fields, constraints, \`convert2string()\` | Drive pins directly or depend on the driver's internal state |
| Sequencer and driver | Accept items from sequences and convert them into legal pin transitions, including error injection | \`uvm_sequencer\`, \`seq_item_port\`, driver tasks/APIs | Decode transactions for the scoreboard or assert protocol rules against itself |
| Monitor | Observe pins independently and publish reconstructed transactions with status | \`uvm_analysis_port\` | Drive pins, rely on driver state or silently discard malformed frames |
| Protocol checker | Validate timing and framing rules, including illegal transitions, with clear messages and timestamps | SVA/checker module or checker object, error count/report | Use stimulus intent as truth; assume legal traffic |
| Coverage collector | Sample protocol behavior from monitor transactions and checker events | Covergroups and \`cover property\` | Sample driver mode variables or claim closure from test names |
| Scoreboard/predictor | Compare expected and actual transactions at the transaction layer, handle expected errors | Analysis exports/imports, expected queues | Live inside the protocol monitor; belong to a specific DUT's expected data |
| Agent / VIP wrapper | Assemble components according to configuration; expose analysis ports, sequencer and config | \`i2c_agent\`, \`i2c_vip\` with \`build_phase\`, \`connect_phase\` | Force every consumer to instantiate all components or touch internals |
| Self-test/qualification suite | Verify the VIP itself against reference models, negative tests and fault injection | Tests, reference models, regression scripts | Be shipped only as a demo example with no pass/fail criteria |

The data flow is deliberately one-directional for checking. Stimulus flows down from sequences through the driver to pins. Observation flows up from pins through the monitor to analysis ports, coverage and scoreboards. The checker sits beside the monitor and watches the same pins. There is no path from monitor to driver and no path from driver to checker. When a test needs to react to observed traffic, it uses a sequence or reactive sequence that receives monitor events through a sequencer or analysis port; the driver still only consumes sequence items.

That separation is the heart of VIP reliability. If the driver tells the monitor what it intended to send, the monitor can no longer find driver bugs. If the checker uses the driver's mode variable instead of the configured protocol mode, it can no longer find configuration bugs. If the scoreboard trusts driver intentions over monitor observations, it can no longer find pin-level corruption. Keep observation independent of stimulus.

> **Quick check:** Why is a one-way flow from pins to monitor to analysis ports important for passive mode? **Answer:** Passive mode has no driver or sequencer, but the monitor, checker, coverage and analysis ports still observe the real DUT-driven bus. If the monitor depended on driver state or stimulus items, it could not work when the DUT or another device drives the pins. A pin-to-analysis flow makes the same observation path valid in active, passive and multi-device scenarios.

## The signal interface and configuration model

### Interface: pins, resolution and sampling

The signal interface is the only part of the VIP that touches nets. Keep it small and protocol-faithful. For I2C, the interface must express open-drain behavior and provide a way for the driver and any other bus device to pull lines low or release them.

~~~systemverilog
interface i2c_if (input logic bus_clk);
  tri1 sda;
  tri1 scl;

  // Drive-low controls owned by this agent. 1 pulls the line low, 0 releases it.
  logic sda_drive_low;
  logic scl_drive_low;

  assign sda = sda_drive_low ? 1'b0 : 1'bz;
  assign scl = scl_drive_low ? 1'b0 : 1'bz;

  // Optional clocked view for reset/status sampling, not for protocol edges.
  clocking mon_cb @(posedge bus_clk);
    default input #1step;
    input sda, scl;
  endclocking
endinterface
~~~

Three details matter for reuse.

1. **The interface owns electrical semantics, not test behavior.** \`tri1\` gives a pulled-up resolved net so multiple open-drain drivers can share the bus. The interface has no expected data, no test name and no sequence handles. A SoC integrator can connect it to real pins or to a bus resolver without dragging testbench code along.
2. **The controls are drive-low enables, not logic values.** Writing \`sda_drive_low = 1'b1\` pulls low; writing 0 releases. There is no legal way for this interface to drive a strong high. A later bus integration can replace the scalar controls with a vector of per-device controls and a wired-AND reduction while keeping the driver's API unchanged.
3. **The optional clocking block is not the I2C protocol clock.** I2C has no free-running clock; START, STOP, data and ACK are defined by SDA/SCL edges and timing intervals. \`bus_clk\` is useful for bus reset synchronization or sideband status, but a monitor that samples I2C only on \`bus_clk\` will miss sub-cycle events and violate the protocol's edge definitions. Keep a clocking block only for signals that are actually synchronous to \`bus_clk\`, and use event-driven or timing-aware logic for the serial wires.

If a bus has multiple VIP agents, each agent must have its own drive-low controls that combine onto the same resolved wires. A common pattern is a small bus resolver or a top-level interface with an array of pull-low bits for each agent. Do not let two class instances write the same \`logic\` variable; the last procedural assignment wins and the collision disappears silently. The resolver model must express wired-AND, and the VIP driver should only ever write its own slot.

> **Quick check:** Why is \`clocking mon_cb @(posedge bus_clk)\` a poor place to sample I2C data and ACK bits? **Answer:** I2C has no free-running clock; data is defined relative to SCL edges, and clock stretching or a target holding SCL low can make a \`bus_clk\` sample miss a bit or sample while SCL is changing. START/STOP are also asynchronous transitions of SDA while SCL is high. Protocol sampling must follow SCL/SDA events or explicit I2C timing, not an unrelated \`bus_clk\`.

### Configuration object: one place for every knob

All per-instance behavior should come from a configuration object. The configuration object is part of the public API and should be documented, validated and easy to print.

~~~systemverilog
class i2c_cfg extends uvm_object;
  typedef enum {I2C_CONTROLLER, I2C_TARGET, I2C_MONITOR_ONLY} i2c_role_e;

  virtual i2c_if vif;

  rand i2c_role_e role = I2C_CONTROLLER;
  rand bit        addr_10bit;
  rand bit [9:0]  addr = 10'h050;

  // Timing in nanoseconds. Defaults are a starting point, not a compliance claim.
  int unsigned scl_low_ns     = 4700;
  int unsigned scl_high_ns    = 4000;
  int unsigned start_hold_ns  = 4000;
  int unsigned stop_setup_ns  = 4000;
  int unsigned data_setup_ns  = 250;
  int unsigned stretch_limit_ns = 25000;

  // Capability and policy switches.
  bit enable_stretch         = 1'b1;
  bit enable_protocol_check = 1'b1;
  bit enable_coverage        = 1'b1;
  bit enable_error_injection = 1'b1;
  int unsigned driver_id     = 0;

  \`uvm_object_utils(i2c_cfg)

  function new(string name = "i2c_cfg");
    super.new(name);
  endfunction

  function string convert2string();
    return $sformatf("role=%s addr=%0h addr_10bit=%0b low=%0d high=%0d stretch_lim=%0d id=%0d",
                     role.name(), addr, addr_10bit, scl_low_ns, scl_high_ns,
                     stretch_limit_ns, driver_id);
  endfunction

  function void validate();
    if (vif == null)
      \`uvm_fatal("I2C_CFG", "vif is null")
    if (scl_low_ns == 0 || scl_high_ns == 0)
      \`uvm_fatal("I2C_CFG", "SCL low and high times must be non-zero")
    if (data_setup_ns == 0 || start_hold_ns == 0)
      \`uvm_fatal("I2C_CFG", "setup and hold times must be non-zero")
    if (!addr_10bit && addr > 10'h07F)
      \`uvm_fatal("I2C_CFG", $sformatf("7-bit address %0h is out of range", addr))
    if (addr_10bit && addr > 10'h3FF)
      \`uvm_fatal("I2C_CFG", $sformatf("10-bit address %0h is out of range", addr))
    if (role == I2C_MONITOR_ONLY && enable_error_injection)
      \`uvm_info("I2C_CFG", "error injection disabled in monitor-only mode", UVM_MEDIUM)
  endfunction
endclass
~~~

The configuration object is where reuse is won or lost. A few guidelines keep it healthy:

- **Every per-instance difference must be a field or a factory override.** If two instances on the same chip need different addresses, timing or stretch policies, those differences cannot be baked into the driver source or a package-level \`parameter\`.
- **Defaults must be safe and documented.** Defaulting to a standard-mode I2C timing is fine; defaulting to an invalid address or an uninitialised \`vif\` should produce a clear fatal at build/start, not a mysterious hang later.
- **Validation belongs in the VIP.** \`validate()\` catches impossible combinations early and explains what to fix. The testbench should not have to know the VIP's internal timing rules.
- **Do not put project-specific policy in the config object.** CPU addresses, register offsets, scoreboard expectations, DUT hierarchy paths and test names do not belong in a reusable protocol config. Those are environment-level concerns.
- **Keep a printable snapshot.** The configuration should be printable at the start of simulation and carried into transaction logs. When a regression fails, the first question is often "which timing or role was this instance using?"

There is a tension between compile-time parameters and runtime configuration. Compile-time parameters are appropriate for structural properties that change the interface itself, such as the number of bus lanes, maximum payload width or presence of an optional sideband. Runtime configuration via \`i2c_cfg\` is appropriate for role, address, timing, policy switches and debug settings. If a project has to recompile the VIP to change an address or a clock period, the configuration boundary is in the wrong place.

> **Quick check:** A VIP has a package-level \`bit [6:0] TARGET_ADDR = 7'h50;\` and the driver reads it directly. Two target instances are needed on the same bus with different addresses. What architecture change is required? **Answer:** Move the address into the per-instance configuration object and pass it to each agent through \`uvm_config_db\` (or a wrapper config object). Package-level state is shared by all instances and cannot represent two different addresses; it also prevents per-instance coverage and error injection.

### Transaction item: the public contract

The transaction item is the most important API in the VIP because users write sequences against it and scoreboards consume it. It should be stable, documented and rich enough to express legal operations, observed status and error-injection intent.

~~~systemverilog
typedef enum bit {I2C_WRITE = 1'b0, I2C_READ = 1'b1} i2c_dir_e;

typedef enum {
  I2C_OK,
  I2C_ADDR_NACK,
  I2C_DATA_NACK,
  I2C_STRETCH_TIMEOUT,
  I2C_ARBITRATION_LOST,
  I2C_ABORTED
} i2c_status_e;

class i2c_item extends uvm_sequence_item;
  rand bit [9:0]   addr;
  rand bit         addr_10bit;
  rand i2c_dir_e   dir;
  rand bit [7:0]   data[];       // bytes to write, or bytes returned by a read

  // Error-injection intent. The driver checks whether the current role supports it.
  rand int unsigned inject_stretch_cycles;
  rand bit          inject_addr_nack;
  rand bit          inject_data_nack;

  // Observed result, filled by driver and monitor.
  i2c_status_e    status;
  int unsigned    stretch_cycles;
  int unsigned    txn_id;
  time             start_time;
  time             end_time;

  constraint c_data_len { data.size() inside {[0:8]}; }
  constraint c_stretch  { soft inject_stretch_cycles inside {[0:64]}; }

  \`uvm_object_utils_begin(i2c_item)
    \`uvm_field_int(addr, UVM_ALL_ON)
    \`uvm_field_int(addr_10bit, UVM_ALL_ON)
    \`uvm_field_enum(i2c_dir_e, dir, UVM_ALL_ON)
    \`uvm_field_array_int(data, UVM_ALL_ON)
    \`uvm_field_int(inject_stretch_cycles, UVM_ALL_ON)
    \`uvm_field_int(inject_addr_nack, UVM_ALL_ON)
    \`uvm_field_int(inject_data_nack, UVM_ALL_ON)
    \`uvm_field_enum(i2c_status_e, status, UVM_ALL_ON)
    \`uvm_field_int(stretch_cycles, UVM_ALL_ON)
    \`uvm_field_int(txn_id, UVM_ALL_ON)
  \`uvm_object_utils_end

  function new(string name = "i2c_item");
    super.new(name);
    status = I2C_OK;
  endfunction

  function string convert2string();
    return $sformatf("txn=%0d %s addr=%0h(%0d-bit) len=%0d status=%s stretch=%0d",
                     txn_id, dir.name(), addr, addr_10bit ? 10 : 7,
                     data.size(), status.name(), stretch_cycles);
  endfunction
endclass
~~~

Design choices in this item are worth examining.

- **One item type for request and observation.** The driver receives an item from a sequence, fills in observed status and timing, and completes it. The monitor publishes an item reconstructed from the pins. Using the same transaction type keeps analysis ports and scoreboards simple. If the driver mutates the request object after sending it, be careful that the monitor does not share the same handle; the monitor creates its own object. A common convention is to treat the driver's input item as a request and let the monitor publish independent objects.
- **Status is an enum, not a set of booleans.** \`I2C_ADDR_NACK\`, \`I2C_DATA_NACK\`, \`I2C_STRETCH_TIMEOUT\` and \`I2C_ARBITRATION_LOST\` are different outcomes with different expected behavior. A set of independent \`ack_error\`, \`stretch_error\` bits can represent impossible combinations and makes scoreboard matching messy. Enums also give readable logs and clean coverage bins.
- **Error-injection intent is explicit and constrained.** A test that wants a target to stretch the clock or NACK an address sets a field; it does not reach into the driver with a hierarchical path. The item carries soft constraints for default values so existing sequences remain valid when fields expand.
- **Transaction ID and timestamps are part of the contract.** They let scoreboard and debug logs correlate the sequence item, driver activity, monitor observation and coverage sample. The VIP can assign IDs centrally or leave a field for the environment to fill; either way, document the ownership.
- **\`convert2string()\` is mandatory in practice.** Every log message involving an item should be readable. A transaction printed as a list of raw bits is a debugging tax paid by every user of the VIP.

Do not make the transaction item a leaky abstraction. It should not expose raw pin drive enables, internal state machine enums or driver implementation classes. If a test needs a one-off pin wiggle that the protocol API cannot express, add a documented capability or a separate escape hatch, rather than encouraging users to manipulate the interface directly behind the driver's back.

> **Quick check:** Why should a driver not send the same transaction handle it received from a sequence directly to an analysis port as the "observed" transaction? **Answer:** The driver's handle represents intent, not observation. If it is modified or reused by the sequence, the observed stream can change retroactively. The monitor must independently reconstruct an object from pins and publish that object; the driver should not be the source of observed transactions. Separate handles and timestamps also make it clear whether an item describes what was requested or what actually happened on the bus.

## Driver, monitor and the observation boundary

### Driver responsibilities and role separation

A driver converts sequence items into legal pin activity. It is an active component and should be built only when the instance is active. Its core responsibilities are:

1. Accept items from the sequencer and hold the pin timing specified by the configuration.
2. Handle protocol details such as START, address, R/W, data bytes, ACK/NACK sampling, STOP and clock stretching.
3. Apply requested error injection only when the role and configuration permit it.
4. Fill observed status and timing on the request item and call \`item_done()\`.
5. Recover cleanly after aborts or errors so the next sequence item starts from a known bus state.

For I2C, controller and target roles behave very differently. A controller initiates transfers and drives SCL; a target watches the bus, matches its address, acknowledges, returns read data and may stretch SCL. Trying to put both behaviors in one large driver class with role \`if\` statements everywhere is a common source of bugs. A better architecture uses a common driver base class with role-specific derived classes selected by factory or by a small role wrapper. The agent builds the appropriate driver, or the wrapper chooses the driver type.

A simplified controller driver core looks like this:

~~~systemverilog
class i2c_controller_driver extends uvm_driver#(i2c_item);
  \`uvm_component_utils(i2c_controller_driver)

  i2c_cfg cfg;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(i2c_cfg)::get(this, "", "cfg", cfg))
      \`uvm_fatal("I2C_DRV", "cfg not set")
    cfg.validate();
  endfunction

  // Drive one bit as controller. value=1 releases SDA, value=0 pulls low.
  task automatic drive_bit(input bit value, output bit sampled);
    cfg.vif.sda_drive_low = ~value;
    #(cfg.data_setup_ns);
    cfg.vif.scl_drive_low = 1'b0;       // release SCL; a target may stretch it
    fork
      begin : wait_scl_high
        wait (cfg.vif.scl === 1'b1);
      end
      begin : stretch_timeout
        #(cfg.stretch_limit_ns);
        \`uvm_error("I2C_STRETCH", "SCL did not go high within stretch limit")
      end
    join_any
    disable fork;
    sampled = (cfg.vif.sda === 1'b1);
    #(cfg.scl_high_ns);
    cfg.vif.scl_drive_low = 1'b1;
    #(cfg.scl_low_ns);
  endtask

  task automatic drive_start();
    cfg.vif.sda_drive_low = 1'b0;
    #(cfg.scl_high_ns);
    cfg.vif.sda_drive_low = 1'b1;
    #(cfg.start_hold_ns);
    cfg.vif.scl_drive_low = 1'b1;
  endtask

  task automatic drive_stop();
    cfg.vif.sda_drive_low = 1'b1;
    #(cfg.scl_low_ns);
    cfg.vif.scl_drive_low = 1'b0;
    wait (cfg.vif.scl === 1'b1);
    #(cfg.data_setup_ns);
    cfg.vif.sda_drive_low = 1'b0;
    #(cfg.stop_setup_ns);
  endtask

  task run_phase(uvm_phase phase);
    i2c_item req;
    cfg.vif.sda_drive_low = 1'b0;
    cfg.vif.scl_drive_low = 1'b0;
    forever begin
      seq_item_port.get_next_item(req);
      req.start_time = $time;
      drive_controller_transfer(req);
      req.end_time = $time;
      \`uvm_info("I2C_DRV", {"completed ", req.convert2string()}, UVM_HIGH)
      seq_item_port.item_done();
    end
  endtask

  // The full transfer task drives address, data, ACK/NACK sampling and STOP.
  // It is omitted here because its structure mirrors the protocol sequence;
  // the important APIs are drive_bit, drive_start and drive_stop above.
  extern task drive_controller_transfer(i2c_item req);
endclass
~~~

The partial code highlights architectural choices rather than a complete driver:

- **Timing comes from \`cfg\`.** The driver does not hard-code delays. A project can change bus speed or add margin without editing the VIP.
- **Clock stretching is handled at the point where SCL is released.** The fork waits for SCL to actually go high or for the stretch timeout. Real code must cancel the timeout branch cleanly (as shown with \`join_any\` and \`disable fork\`) and report the timeout on the item. Be careful with \`disable fork\` in a task that may have other child threads; wrap it in a named block or use a more localized process control in production code.
- **The driver is in the active component.** It is constructed only for active roles and is not present in monitor-only builds.
- **The full transfer task is deliberately separated.** Keeping bit-level primitives in small tasks makes the controller sequence readable and testable. A single hundreds-of-lines \`run_phase\` task is unmaintainable.

A target driver has a different shape: it does not pull items from a sequencer to start bus traffic. It reacts to START, address and data events on the bus and uses configuration plus optional reactive sequences to decide ACK/NACK, stretch and read data. It can be a \`uvm_component\` listening to the monitor or a reactive driver attached to a sequencer. The architecture must make the distinction explicit: a controller sequence item means "start this transfer"; a target item means "configure how to respond" or a reactive response policy, not "start a transfer now". Conflating those two APIs is a frequent source of confusion in reusable VIPs.

### Monitor responsibilities and reconstruction

The monitor is the independent observer. It must work in every mode and must never trust the driver. For I2C, the monitor watches START/STOP conditions and SCL edges, reconstructs bytes and ACK status, detects repeated START, and publishes a transaction when the STOP or terminating condition is seen.

A monitor skeleton in UVM:

~~~systemverilog
class i2c_monitor extends uvm_monitor;
  \`uvm_component_utils(i2c_monitor)

  uvm_analysis_port #(i2c_item) ap;
  i2c_cfg cfg;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    ap = new("ap", this);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(i2c_cfg)::get(this, "", "cfg", cfg))
      \`uvm_fatal("I2C_MON", "cfg not set")
  endfunction

  task run_phase(uvm_phase phase);
    i2c_item tr;
    forever begin
      tr = i2c_item::type_id::create("tr");
      collect_one_transfer(tr);       // pin-level decode; fills addr, dir, data, status
      tr.end_time = $time;
      \`uvm_info("I2C_MON", {"observed ", tr.convert2string()}, UVM_HIGH)
      ap.write(tr);
    end
  endtask

  extern task collect_one_transfer(i2c_item tr);
endclass
~~~

Two boundary rules keep the monitor reusable:

- **The monitor publishes protocol transactions, not DUT register operations.** It knows address, direction, data bytes, ACK/NACK and stretch count because those are on the wires. It does not know that writing register \`0x10\` on device \`0x50\` configures the DUT's DMA engine; that interpretation belongs in the environment's predictor or scoreboard.
- **Malformed traffic must be published with error status, not dropped.** If a STOP arrives mid-byte or a byte is truncated, the monitor should publish a transaction with \`I2C_ABORTED\` or an appropriate status and the partial data, or raise a protocol error with context. Silent dropping makes a broken bus look like an idle bus.

For passive mode, the same monitor runs unchanged. For active mode, the agent builds both driver and monitor, and the environment receives observed items from the monitor, not from the driver. This is what lets a test compare "what I asked the driver to do" with "what actually appeared on the bus".

> **Quick check:** Should the monitor count clock-stretch cycles, or should the driver report them? **Answer:** The monitor should measure what happened on the bus: how long SCL was held low by another device or by the target, and in which phase. The driver can report how long it waited internally, but that is an implementation detail and can disagree with the pins. The monitor's observed stretch count is the right source for coverage and for checking that the controller waited long enough.

### Build and connect: assembling the VIP

The agent is a thin assembly layer. It should not contain protocol logic; it chooses components based on configuration and connects analysis ports.

~~~systemverilog
class i2c_agent extends uvm_agent;
  \`uvm_component_utils(i2c_agent)

  i2c_cfg cfg;
  i2c_controller_driver drv;
  i2c_monitor mon;
  uvm_sequencer #(i2c_item) sqr;
  uvm_analysis_port #(i2c_item) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    ap = new("ap", this);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(i2c_cfg)::get(this, "", "cfg", cfg))
      \`uvm_fatal("I2C_AGT", "cfg not set for agent")
    cfg.validate();
    uvm_config_db#(i2c_cfg)::set(this, "*", "cfg", cfg);
    mon = i2c_monitor::type_id::create("mon", this);
    if (cfg.role != i2c_cfg::I2C_MONITOR_ONLY) begin
      drv = i2c_controller_driver::type_id::create("drv", this);
      sqr = new("sqr", this);
    end
  endfunction

  function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    mon.ap.connect(ap);
    if (cfg.role != i2c_cfg::I2C_MONITOR_ONLY)
      drv.seq_item_port.connect(sqr.seq_item_export);
  endfunction
endclass
~~~

Notice the configuration flow: the environment sets \`cfg\` on the agent; the agent validates it and forwards it to children through \`uvm_config_db\`. The monitor's analysis port is re-exported at the agent so the environment connects to one stable port. The environment never needs to reach \`agent.mon.ap\` directly, which keeps internal hierarchy free to change.

In a real VIP with controller, target and monitor-only roles, the agent needs a factory or wrapper strategy for the driver type. One clean approach is a small \`i2c_driver\` wrapper component that contains either a controller BFM or target BFM selected at build time, and exposes a generic sequence interface only for controller role. Another is separate agent classes (\`i2c_controller_agent\`, \`i2c_target_agent\`, \`i2c_monitor_agent\`) sharing the same monitor, checker and coverage. Separate classes are easier to understand and test; a single agent with role switches everywhere is harder to verify. The VIP top-level \`i2c_vip\` can select the appropriate agent type based on the role configuration so users always instantiate one wrapper.

> **Quick check:** The agent re-exports the monitor's analysis port as its own \`ap\`. Why is this useful for VIP users and maintainers? **Answer:** Users connect scoreboards and coverage to a stable agent-level port instead of reaching into \`agent.mon.ap\`. Maintainers can refactor the monitor hierarchy, add a protocol decoder or split the port without breaking user code. It also lets the agent decide which transactions to publish in different modes without exposing internal monitor classes.

## Protocol checking and coverage inside the VIP

### Checkers are not the monitor and not the driver

A common design mistake is to let the driver check the protocol it is generating, or to let the monitor enforce protocol rules only after it has already decoded a frame. Both blur responsibilities. The driver knows what it intended to send; it cannot independently catch a bug in its own timing or output mapping. The monitor needs to decode even malformed traffic so it can report what happened; if it refuses to publish anything until the bus is protocol-legal, a broken bus looks idle.

The protocol checker is a third, independent observer. It watches pins and configuration, applies timing and framing rules, and reports violations with property names, timestamps and relevant signal context. It does not produce transactions for the scoreboard and it does not drive pins. In a UVM environment it can be a module bound to the interface, an assertion interface instantiated alongside the VIP, or a checker class using a virtual interface. The module/SVA form is preferred for pin-level timing rules because assertions are visible to formal and simulation tools, can be bound without editing RTL, and have standard failure semantics.

A small timing checker for I2C illustrates the style:

~~~systemverilog
module i2c_timing_checker #(
  parameter int MIN_SCL_LOW_NS  = 4700,
  parameter int MIN_SCL_HIGH_NS = 4000,
  parameter int MIN_START_HOLD_NS = 4000,
  parameter int MIN_STOP_SETUP_NS = 4000
)(
  input wire sda,
  input wire scl,
  output int unsigned errors
);
  time last_scl_fall = 0;
  time last_scl_rise = 0;
  time last_sda_fall = 0;
  time last_sda_rise = 0;
  bit  sda_fell_while_scl_high = 1'b0;
  bit  sda_rose_while_scl_high = 1'b0;

  initial errors = 0;

  always @(posedge scl) begin
    if (last_scl_fall != 0 && ($time - last_scl_fall) < MIN_SCL_LOW_NS) begin
      errors++;
      $error("I2C SCL low time %0t is below %0d ns", $time - last_scl_fall, MIN_SCL_LOW_NS);
    end
    last_scl_rise = $time;
  end

  always @(negedge scl) begin
    if (last_scl_rise != 0 && ($time - last_scl_rise) < MIN_SCL_HIGH_NS) begin
      errors++;
      $error("I2C SCL high time %0t is below %0d ns", $time - last_scl_rise, MIN_SCL_HIGH_NS);
    end
    last_scl_fall = $time;
  end

  // START: SDA falls while SCL is high. Check that SCL stays high for the hold time.
  always @(negedge sda) begin
    if (scl === 1'b1) begin
      last_sda_fall = $time;
      sda_fell_while_scl_high = 1'b1;
    end
  end

  // A small event-based checker can verify that SCL does not fall too soon after START.
  always @(negedge scl) begin
    if (sda_fell_while_scl_high) begin
      if (($time - last_sda_fall) < MIN_START_HOLD_NS) begin
        errors++;
        $error("I2C START hold time %0t is below %0d ns", $time - last_sda_fall, MIN_START_HOLD_NS);
      end
      sda_fell_while_scl_high = 1'b0;
    end
  end
endmodule
~~~

This checker is intentionally partial, but its architecture is right: it is passive, it watches the resolved bus, and it reports timing violations with useful numbers. Several practical notes:

- **Timing parameters are configuration, not constants in the checker.** The values above are standard-mode minimums; Fast-mode, Fast-mode Plus and High-speed have different minimums and additional rules. Pass them from the same configuration object that configures the VIP, and instantiate the checker with parameters or configure a checker object. A mode mismatch between driver and checker is itself a bug.
- **Separate timing violations from protocol violations.** SCL low time, SCL high time, setup/hold and bus-free time are timing checks. START/STOP structure, address ACK/NACK and bit count are framing checks. Keep them in separate named properties or checker groups so a regression report can say "timing violation on SCL high" rather than "I2C error".
- **Do not duplicate protocol logic in a way that can disagree with the monitor.** Both monitor and checker need to recognize START and STOP, but the checker's job is to enforce rules, not to publish transactions. Share low-level pin interface utilities if useful, but keep the checker's failure logic independent of the monitor's transaction decoder.
- **Count and report errors; do not only print.** A checker that calls \`$error\` on every violation can flood a log. In a UVM wrapper, assertion failures should route to the UVM report server or to a checker status object with an error count and first-failure time so the test can fail cleanly at the end and logs remain readable.

For packet protocols, checkers multiply by layer: physical/link framing checks, header and credit checks, ordering and virtual-channel rules, end-to-end transaction checks, and error-containment rules. A layered VIP should expose each layer's checker independently so a user can enable physical checks in one environment and full transaction checks in another.

> **Quick check:** Why should a protocol checker live beside the monitor rather than inside the driver? **Answer:** The driver generates stimulus, so it shares the same assumptions and implementation path as the behavior it would be checking; it cannot independently catch its own timing or output errors. The monitor and checker observe the resolved pins, so they see what other devices see, including bugs in the driver, DUT or bus model. The monitor publishes traffic, while the checker enforces rules without needing to decode the full transaction stream.

### Coverage sampled from observed transactions

Coverage in a VIP should be driven by monitor transactions and checker events, not by the driver's mode variable or the test name. The collector can be a \`uvm_subscriber\` that receives items from the agent's analysis port.

~~~systemverilog
class i2c_coverage extends uvm_subscriber #(i2c_item);
  \`uvm_component_utils(i2c_coverage)

  i2c_cfg cfg;

  covergroup cg_xfer;
    option.per_instance = 1;

    cp_addr_kind: coverpoint sampled_addr_10bit {
      bins seven_bit = {1'b0};
      bins ten_bit   = {1'b1};
    }

    cp_dir: coverpoint sampled_dir {
      bins write = {I2C_WRITE};
      bins read  = {I2C_READ};
    }

    cp_len: coverpoint sampled_len {
      bins zero = {0};
      bins one  = {1};
      bins short = {[2:4]};
      bins long  = {[5:8]};
    }

    cp_status: coverpoint sampled_status {
      bins ok           = {I2C_OK};
      bins addr_nack    = {I2C_ADDR_NACK};
      bins data_nack    = {I2C_DATA_NACK};
      bins stretch_to   = {I2C_STRETCH_TIMEOUT};
      bins arb_lost     = {I2C_ARBITRATION_LOST};
      bins aborted      = {I2C_ABORTED};
    }

    cp_stretch: coverpoint sampled_stretch {
      bins none   = {0};
      bins short  = {[1:4]};
      bins medium = {[5:20]};
      bins long   = {[21:64]};
      bins over   = {[65:$]};
    }

    cx_addr_dir: cross cp_addr_kind, cp_dir;
    cx_dir_status: cross cp_dir, cp_status;
    cx_dir_stretch: cross cp_dir, cp_stretch;
  endgroup

  bit          sampled_addr_10bit;
  i2c_dir_e    sampled_dir;
  int unsigned sampled_len;
  i2c_status_e sampled_status;
  int unsigned sampled_stretch;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    cg_xfer = new();
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(i2c_cfg)::get(this, "", "cfg", cfg))
      \`uvm_fatal("I2C_COV", "cfg not set")
  endfunction

  function void write(i2c_item t);
    sampled_addr_10bit = t.addr_10bit;
    sampled_dir        = t.dir;
    sampled_len        = t.data.size();
    sampled_status     = t.status;
    sampled_stretch    = t.stretch_cycles;
    cg_xfer.sample();
  endfunction
endclass
~~~

Some architectural rules for VIP coverage:

- **The coverage model is part of the public product.** Users need to know what is covered, what is excluded, and how to extend coverage for system-level crosses. Document the covergroups and avoid hiding all bins inside private classes with no way to add project-specific crosses. A common pattern is to expose the main covergroup types so an environment can instantiate them with additional system crosses or wrap them.
- **Keep protocol coverage separate from environment coverage.** The VIP covers protocol modes, directions, lengths, error outcomes, stretch, arbitration, repeated START and other protocol fields. Crosses with DUT state, power mode, cache state or software scenario belong in the environment's coverage, where the DUT-specific signals are known.
- **Bins must be meaningful and reachable.** A transaction length bin for zero-length address probes is meaningful only if the protocol supports them and the VIP model can generate them. Do not fill covergroups with every 8-bit value and create unclosable holes. Pair state/transition bins with rigorous illegal bins where the protocol defines illegal conditions, but do not use \`illegal_bins\` as the only assertion mechanism; keep the checker reporting separate.
- **Do not count the driver's intended role or mode.** Sample from monitor items. For a target that never got a START because the controller was stuck, coverage should show zero transactions, not a hundred intended ones. For stretch cycles, sample the observed \`stretch_cycles\` measured on the bus, not the requested delay in the driver.
- **Cover checks as well as transactions.** Add \`cover property\` for important temporal sequences, such as a repeated START without STOP, an ACK followed by STOP, a stretch ending with the controller sampling correctly, or an arbitration loss followed by a retry after STOP. Transaction covergroups show diversity of completed operations; assertion covers show that temporal sequences occurred.

> **Quick check:** The VIP's coverage collector samples \`t.addr_10bit\`, \`t.dir\` and \`t.status\` from monitor items. A test sets the driver's configuration to 10-bit addressing and runs 1000 writes, but the pins actually use 7-bit address bytes because of a driver bug. What will coverage report, and is it correct? **Answer:** If the monitor correctly decodes pins against the actual bus behavior, it will report 7-bit addresses, not 10-bit, so the 10-bit bins remain uncovered. That is correct coverage: the intended mode was not exercised. If coverage had sampled the driver's configuration field, it would falsely show 10-bit coverage. This is why coverage must come from observation.

### Layering: scaling the architecture to packet protocols

The I2C VIP has one protocol layer because a transfer is small: START, address, data bytes, ACK/NACK and STOP. High-speed and packet protocols have layers. The same architectural principles apply at each layer, but the boundaries change.

| Layer | Typical I2C analogue | What it owns | What it publishes upward | What it consumes downward |
|---|---|---|---|---|
| Physical / pin / PCS-PMA | Open-drain bus, pull-ups, SCL/SDA timing | Electrical resolution, symbol/bit sampling, lane alignment, clock recovery hooks | Raw symbols or bits with validity and error status | Pin transitions and line states |
| Link / framing | START, address byte, ACK/NACK | Framing, CRC/parity, flow control units, retry, idle/abort states | Frames or link-layer packets with status | Symbols, clock-enable and lane state |
| Transaction / transport | Read/write transfer with register pointer | Packet header decode, ordering, credits, virtual channels, split/combine | High-level transactions or packet events | Link-layer packets |
| Application / model | Register file or memory model | Device behavior, expected state, response policy | Transaction responses or analysis transactions | Transaction requests |

For a layered VIP, three architectural rules prevent chaos:

1. **Each layer has its own monitor and checker, connected by explicit analysis ports or internal queues.** Do not let the top-level driver directly wiggle physical pins and also decode packets from waveforms. Layer boundaries make it possible to reuse the link layer with a different physical model, or to use only the lower layers for a compliance test.
2. **Configuration propagates through layers explicitly.** Physical lane count, link credit policy, maximum packet size and transaction timeouts belong at their respective layers, but the top-level VIP wrapper should present a coherent configuration object that validates cross-layer constraints. Avoid a single giant config with hundreds of unrelated fields, and avoid hidden globals.
3. **Backpressure and timing boundaries are explicit.** A packet-level driver must handle link-layer credit waits, physical-layer clock gating and PHY ready signals without blocking the sequencer indefinitely. If the upper layer issues a request while the link is down, the VIP should either queue it according to policy or return an error status; document which one.

A layered VIP is more work up front, but it pays off when only one layer changes between protocols. For example, an Ethernet VIP might reuse upper transaction/scoreboard components across 1G and 10G while swapping PCS/PMA models, and a PCIe VIP might reuse transaction-layer sequence APIs while supporting different link widths and generations. Even a serial protocol like I2C benefits from the same split: the open-drain bus interface and timing checker are reusable across standard, Fast, Fast-mode Plus and High-speed modes, while the transaction decoder handles addressing and data semantics.

> **Quick check:** In a layered packet VIP, why should the top-level monitor not decode everything directly from pins? **Answer:** Direct pin-to-transaction decoding duplicates and entangles physical, link and transaction logic. It makes it impossible to reuse a layer with a different physical model, hard to test each layer independently, and easy for timing or alignment bugs to look like transaction errors. Layered monitors publish upward through explicit ports, so each layer can be checked, covered and reused on its own.

### Extending behavior without forking

Reusable VIPs need extension points. The two primary mechanisms are configuration and the UVM factory.

**Configuration** handles per-instance variation: role, address, timing, protocol mode, whether coverage is enabled, error injection policy, maximum outstanding transactions, performance logging. If a project needs a new timing value or address, it should set a config field, not edit the VIP.

**Factory overrides** handle behavioral specialization: a project needs a custom target driver that models a device-specific quirk, a monitor that publishes extra project metadata, or a scoreboard subclass with different matching rules. The VIP should create its components through the factory and expose clear extension points, such as a virtual \`predict_response()\` method on a target model or a \`post_process_item()\` hook on the monitor. If everything is constructed with \`new\` and marked \`local\`, factory overrides cannot work.

| Need | Preferred mechanism | Example |
|---|---|---|
| Different address, role, timing or mode for one instance | Per-instance configuration object | Two I2C targets at addresses 0x50 and 0x52 with different stretch limits |
| Project-specific behavior in a VIP component | Factory override of a documented subclassable component | Custom target driver that NACKs a reserved command |
| Extra analysis data or checks on every transaction | Subscriber or analysis port extension outside the VIP | Project scoreboard attached to agent analysis port |
| Additional protocol coverage | Extended coverage subscriber in the environment | Cross I2C transaction length with DUT power state |
| One-off illegal pin wiggle for a fault test | Documented error-injection API or testbench force with explicit policy | Force SDA low for a stuck-bus timeout test |
| Compile-time structural variant | Parameter or separate build configuration | 4-lane vs 8-lane link model, if the interface itself differs |

A factory override is only safe if the overridden class keeps the base class contract. Document which methods are virtual and intended for override, which fields are public API, and which internals may change between releases. In UVM, users can override a type globally with \`set_type_override_by_type(i2c_controller_driver::get_type(), my_driver::get_type())\`, or per instance with \`set_inst_override_by_type\`. The VIP should be tested with at least one factory override of its driver and monitor to prove the extension points work.

> **Quick check:** A project needs a target model that responds differently to one vendor-specific command, while the default VIP should remain unchanged for everyone else. Should the project edit the VIP target model, copy the file, or use a factory override? **Answer:** If the VIP provides a documented extension hook, use a factory override of the target model or driver/subclass to add the vendor-specific response, keeping the standard VIP untouched and upgradeable. If no hook exists, request or add a clean extension point to the VIP rather than forking. Copying the file creates a maintenance fork and prevents bug fixes from propagating.

## Integrating and scaling the VIP

### Wrapping the VIP for users

Users should instantiate one coherent VIP wrapper, not assemble every internal component by hand. The wrapper exposes configuration, analysis ports, sequencer handles and any top-level service API, while hiding the internal class hierarchy.

~~~systemverilog
class i2c_vip extends uvm_component;
  \`uvm_component_utils(i2c_vip)

  i2c_cfg cfg;
  i2c_agent agent;
  i2c_coverage cov;
  uvm_analysis_port #(i2c_item) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    ap = new("ap", this);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(i2c_cfg)::get(this, "", "cfg", cfg))
      \`uvm_fatal("I2C_VIP", "cfg not set")
    cfg.validate();
    uvm_config_db#(i2c_cfg)::set(this, "agent", "cfg", cfg);
    agent = i2c_agent::type_id::create("agent", this);
    if (cfg.enable_coverage) begin
      uvm_config_db#(i2c_cfg)::set(this, "cov", "cfg", cfg);
      cov = i2c_coverage::type_id::create("cov", this);
    end
  endfunction

  function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    agent.ap.connect(ap);
    if (cov != null)
      agent.ap.connect(cov.analysis_export);
  endfunction
endclass
~~~

With this wrapper, the environment configures one object, connects one analysis port, and can reach \`vip.agent.sqr\` for sequences in active mode. The wrapper should document which handles are public API and which are internal. A good rule is to expose a \`sequencer\` handle (or a \`get_sequencer()\` method) and the analysis port, but not internal driver fields or monitor state unless there is a documented service API.

For multiple instances, the environment creates a unique config object per instance and sets it at the correct UVM path:

~~~systemverilog
// In the environment build_phase, for vip_0 and vip_1:
i2c_cfg cfg0 = i2c_cfg::type_id::create("cfg0");
i2c_cfg cfg1 = i2c_cfg::type_id::create("cfg1");
cfg0.vif = vif0;
cfg0.role = i2c_cfg::I2C_CONTROLLER;
cfg0.addr = 10'h000;
cfg1.vif = vif1;
cfg1.role = i2c_cfg::I2C_MONITOR_ONLY;
uvm_config_db#(i2c_cfg)::set(this, "vip0", "cfg", cfg0);
uvm_config_db#(i2c_cfg)::set(this, "vip1", "cfg", cfg1);
vip0 = i2c_vip::type_id::create("vip0", this);
vip1 = i2c_vip::type_id::create("vip1", this);
~~~

Never use \`uvm_config_db::set(null, "*", "cfg", cfg)\` for a per-instance protocol config unless you truly intend a global default and every VIP instance overrides it explicitly. Wildcard config paths are a common source of "which config won?" bugs. Prefer setting config at the exact instance path, and print the resolved config at start of simulation.

### Virtual sequences and cross-VIP coordination

A virtual sequence coordinates multiple VIP sequencers. It runs on a virtual sequencer that holds handles to the relevant sequencers, not on any one protocol sequencer.

~~~systemverilog
class serial_vseq extends uvm_sequence;
  \`uvm_object_utils(serial_vseq)

  uvm_sequencer #(i2c_item) i2c_sqr;
  // Additional sequencer handles for other interfaces could be added here.

  function new(string name = "serial_vseq");
    super.new(name);
  endfunction

  task body();
    i2c_item wr, rd;
    wr = i2c_item::type_id::create("wr");
    start_item(wr, i2c_sqr);
    if (!wr.randomize() with { addr == 10'h050; addr_10bit == 1'b0;
                               dir == I2C_WRITE; data.size() == 2; })
      \`uvm_error("VSEQ", "randomize failed")
    finish_item(wr);

    rd = i2c_item::type_id::create("rd");
    start_item(rd, i2c_sqr);
    if (!rd.randomize() with { addr == 10'h050; addr_10bit == 1'b0;
                               dir == I2C_READ; data.size() == 2; })
      \`uvm_error("VSEQ", "randomize failed")
    finish_item(rd);
  endtask
endclass
~~~

Two architectural details are worth noting. First, the virtual sequence calls \`start_item\` and \`finish_item\` on the target sequencer explicitly, or uses a helper task on a virtual sequencer. It does not assume the single sequencer passed to \`start()\` is the I2C sequencer. Second, the sequence should not reach into the driver or monitor to wait for completion; \`finish_item\` completes when the driver calls \`item_done()\`. If the test needs to wait for the monitor to observe the transfer (for example, before changing a mux select), use a sequence handshake, an event from a scoreboard, or a \`uvm_event\` raised by the monitor subscriber. Mixing driver completion with observation completion through hierarchical signal waits is fragile.

For target/responder VIPs, reactive sequences require a sequencer that receives observed items from the monitor and produces responses. The architecture should make this data path explicit: monitor analysis port to a \`uvm_tlm_analysis_fifo\` or sequencer export, reactive sequence pulls the observed request and drives a response item to the driver. This is a different flow from a controller virtual sequence and should be documented separately. Do not overload the controller's sequence item semantics for responder traffic.

### Scoreboard and register-model integration

The VIP should make it easy to connect a scoreboard and a RAL predictor without prescribing the DUT's expected values. Two analysis connections are typical:

- **Monitor to scoreboard.** The environment's scoreboard receives observed items from the VIP analysis port. A register model predictor can also subscribe to observed bus items via an adapter that converts protocol items into register operations.
- **Sequences to scoreboard or predictor.** If the environment predicts from stimulus, it can send expected items from sequences or a virtual sequencer to a scoreboard. Better still, for a memory-mapped DUT, use a RAL predictor that updates on observed bus transactions so the predicted register state reflects what actually reached the DUT, not only what software intended.

A RAL adapter for this VIP translates \`i2c_item\` into \`uvm_reg_bus_op\` (and back for reads): address, data, read/write kind and status. The adapter should be part of the VIP or a small companion package because it depends on the transaction item API. The predictor and register model live in the environment because they depend on the DUT's address map. An adapter that assumes a particular register width or address map is a reuse bug waiting to happen; keep the translation protocol-level (bus address, data bytes, direction, error status) and let the environment map bus addresses to register offsets.

Scoreboards should handle expected errors explicitly. If a test injects an address NACK, the scoreboard should expect \`I2C_ADDR_NACK\` and not count it as an unexpected failure. If the monitor publishes an aborted transaction, the scoreboard should either match it to an expected abort or report it as a protocol error with the transaction ID. This requires status fields on the monitor item, which is why the transaction contract includes them.

### Scaling: multiple instances, performance and build isolation

As a VIP scales from one instance to many and from block to system level, three practical issues dominate.

**Instance isolation.** Every piece of mutable state must be per-instance or explicitly shared by design. Static variables, package-level counters, global coverage instances and package-level config variables break multi-instance use. Coverage with \`option.per_instance = 1\` keeps instances separate; decide explicitly whether regression merges them or keeps per-instance results. A coverage collector that is created once as a static singleton will mix transactions from different bus instances and make coverage meaningless.

**Simulation performance.** A VIP that polls or wakes every \`bus_clk\` edge for every instance can dominate simulation time at SoC scale. Event-driven monitors that wake only on SCL/SDA transitions or relevant transactions are much cheaper than clocked processes that spin on every cycle. Avoid unbounded queues, avoid \`uvm_info\` at high verbosity on every bit by default, and make transaction recording optional. Performance is part of the architecture: a VIP that is functionally correct but unusably slow will be disabled at SoC level, losing all its checking value.

**Build and packaging isolation.** Keep the VIP in its own package with well-defined imports and include files, separate from project-specific environment packages. A project should be able to compile the VIP once and link it into multiple testbenches. Avoid \`include\`-ing testbench files inside the VIP package, avoid referencing project-specific types from the VIP, and be careful with UVM macro \`include\` order. If source encryption or licensing is used, document which files and macros are part of the public compile surface. Version the package and provide a changelog for API changes.

| Scaling concern | Bad pattern | Good pattern |
|---|---|---|
| Many instances | Static config, static coverage, global event | Per-instance config object, per-instance coverage with \`per_instance\`, instance-local events |
| Simulation speed | Clocked process samples every cycle and logs every bit | Event-driven monitor/checker; verbosity-controlled logs; optional recording |
| Build reuse | VIP package includes test files or project types | Standalone VIP package, clean public API, separate self-test and examples |
| Runtime reconfiguration | Tests write hierarchy or modify package variables | Config object fields applied at defined control points; explicit reconfigure API where protocol allows |
| Coverage merge | One global covergroup shared by all instances | Per-instance coverage plus documented merge policy and exclusions |

> **Quick check:** Why is a per-instance configuration object essential for a VIP that will be instantiated ten times on an SoC? **Answer:** Each instance may have a different role, address, protocol mode, timing, coverage enable or error-injection policy. A per-instance config object carries that state with the instance and keeps monitors, drivers and coverage independent. Package-level or static configuration makes all ten instances share one setting, causing interference that is hard to reproduce and impossible to close coverage on per instance.

> **Quick check:** What is the risk of a VIP monitor that logs every edge with \`uvm_info(..., UVM_HIGH)\` and runs on every \`bus_clk\` edge at SoC scale? **Answer:** Even if high-verbosity logs are filtered, the process still wakes every clock for every instance, and if verbosity is raised the log volume can be enormous. At SoC scale this can dominate simulation time and disk usage. Use event-driven monitoring, guard expensive formatting with verbosity checks, and keep transaction recording optional.

## Qualifying and releasing a VIP

### The VIP is a product and needs its own verification

A VIP contains protocol logic, timing, state machines, error handling and checkers. Every one of those can have bugs. A buggy VIP is worse than no VIP in two ways: it consumes project schedule, and it can give false confidence by missing real DUT bugs or fail normal designs with false protocol errors. Teams therefore need a qualification plan for the VIP itself, separate from the DUT verification plan.

A useful qualification strategy tests the VIP at four levels:

1. **Unit level.** Test the transaction item, configuration validation, factory creation, protocol field packing and unpacking, address formatting, CRC or parity functions and error status mapping. These tests are fast and catch API-level mistakes before simulation.
2. **Protocol compliance level.** Drive the VIP against an independent reference model, a known-good RTL implementation or a proven third-party VIP. Check that every legal frame or transaction is generated and decoded correctly, and that timing rules are met across supported modes. The reference must be independent enough to catch symmetrical bugs; if the same team wrote both the VIP and its only scoreboard from the same assumptions, shared bugs can pass.
3. **Negative and fault-injection level.** Deliberately violate the protocol in every way the checker claims to detect: bit flips, bad parity or CRC, missing stop, wrong address, NACK on a required ACK, premature STOP, stretch timeout, arbitration violation, open-drain contention, illegal mode change. Verify that the right checker fires with a useful message, and that no unrelated checker fires first and hides the cause.
4. **System and scale level.** Instantiate multiple VIPs with different configurations, mix active and passive roles, run long random traffic with a scoreboard, check end-of-test drain and memory usage, and measure simulation performance. This is also where config path collisions, static state and multi-instance coverage merge problems appear.

For the I2C VIP, a minimal qualification matrix looks like this:

| Test area | Stimulus | Independent oracle | Expected detection |
|---|---|---|---|
| Clean write and read | 7-bit and 10-bit address, repeated START, 0 to 8 data bytes | Independent bus monitor or protocol decoder plus memory model | All good transactions pass; data and status match |
| Open-drain behavior | Release and pull-low on SDA/SCL, multiple pull-low contributors | Resolved bus model and assertion that no device drives strong high | No contention; bus goes high when all release |
| Clock stretching | Target stretches after ACK and during data, 0 to maximum cycles | Waveform check that controller waits for actual SCL high and samples correctly | No bit slip; stretch count observed equals injected count |
| Error injection | Address NACK, data NACK, stretch timeout, STOP mid-byte | Independent checker or testbench assertion on the pins | Driver reports expected status; monitor publishes error item; recovery works |
| Arbitration | Two controllers collide at different address/data bits | Bus resolver and independent arbitration checker | Loser releases bus at first lost bit; winner completes; retry only after STOP |
| Configuration | Active, passive, monitor-only, controller and target roles | Test that only expected components are built and analysis port publishes | Driver absent in passive mode; monitor/coverage still work |
| Multi-instance | Two VIPs with different addresses, timing and coverage enabled | Separate scoreboards and per-instance coverage | No cross-talk; configs and coverage remain separate |
| Fault injection | Mutate VIP internals or inject pin faults | Existing negative checks | Checker or scoreboard fails the test; no silent pass |

The most important row is the last one. **Mutation testing** asks whether the test suite would notice if the VIP were wrong. If someone changes the driver to send address bits in the wrong order, does any self-test fail? If the monitor drops the stop bit or ACKs the wrong byte, does the scoreboard catch it? If the protocol checker is disabled, do negative tests still pass when they should fail? A VIP with 100 percent functional coverage of its own covergroups can still be broken if the coverage is sampled from the wrong events or the checker never fires.

> **Quick check:** The VIP team writes both the VIP monitor and the only scoreboard used in VIP qualification, using the same byte-assembly code. Why is this weak qualification? **Answer:** A bug in the shared byte-assembly assumption can affect both monitor and scoreboard, so decoded data and expected data can be wrong in the same way and still match. Qualification needs an independent oracle, such as a separately written reference decoder, a known-good third-party model, or waveform vectors checked against the specification.

### Mutation testing the checker and monitor

Mutation testing for a VIP does not need exotic tooling. Add deliberate faults behind a test-only configuration or compile-time switch, run the qualification suite and check that the expected test fails. For example:

| Mutation | Bug it simulates | Expected failing check |
|---|---|---|
| Driver sends data LSB first instead of MSB first | Serializer bit-order bug | Independent monitor/scoreboard data mismatch |
| Driver changes SDA while SCL is high in the middle of a byte | I2C data-validity violation | Protocol checker data-stability failure |
| Driver releases SDA during ACK when it should drive NACK | Missing read termination | Checker expecting NACK during last read byte fails |
| Monitor skips start-bit validation and accepts a glitch as a byte | False frame acceptance | Negative test with start glitch should have no transaction; monitor test fails |
| Monitor drops a partial frame without publishing | Silent data loss | Scoreboard or test checking aborted-frame status fails |
| Checker disables timing checks in Fast-mode | Mode-specific timing gap | Fast-mode timing violation test must fail |
| Target model drives SDA high for NACK | Open-drain contention | Bus contention assertion fails |
| Coverage subscriber samples driver mode instead of observed mode | False coverage closure | Test that config mode is 10-bit but pins are 7-bit should show 7-bit coverage, not 10-bit |

Do not leave mutation switches enabled in production builds if they add overhead or confuse users. A common approach is a separate self-test configuration or compile-time define used only by the VIP qualification regression. The mutation suite should be part of the release gate: a new release is not qualified if a historical mutation is no longer detected.

### Versioning, documentation and release criteria

A VIP used by multiple projects needs versioning discipline. Semantic versioning is a useful convention: major version for incompatible API changes, minor version for backward-compatible features, patch version for bug fixes. The public API includes at least the configuration object fields and defaults, transaction item fields and semantics, analysis port transaction types, sequence item constraints, factory override points, error/status enum values and checker configuration. Internal class names and hierarchy paths should be documented as private, but in practice users may still depend on them; deprecate carefully.

Every release should include:

- **A changelog** describing behavior changes and any fixes that could make previously passing tests fail (for example, a checker that used to miss a violation now catches it).
- **A compatibility statement**: supported UVM/SystemVerilog versions, simulator versions tested and any known limitations.
- **User documentation**: a quick-start example, configuration reference, transaction API, error responses, coverage model, performance notes and how to enable/disable checkers and coverage.
- **Examples**: at least one active test, one passive integration and one error-injection/negative example.
- **Qualification evidence**: self-test regression result, negative-test results, mutation results, multi-instance test result and known open issues.
- **Packaging**: a clean file list, package include order, compile flags if any and licensing/encryption notes.

| Release gate | Evidence required before shipping |
|---|---|
| Functional correctness | Self-test regression passes on supported simulators with zero unexpected errors |
| Protocol checking | Negative tests trigger every checker category with clear messages and no crashes |
| Configuration matrix | Active, passive, target/controller roles, 7/10-bit address, standard/Fast/Fast-mode Plus modes tested as supported |
| Multi-instance | At least two instances with different configs run concurrently without state leakage |
| Performance | Instance scaling test meets agreed simulation-time budget; default logging is low noise |
| API stability | Public API diff reviewed; deprecations documented; changelog updated |
| Documentation | Quick-start and configuration reference compile against the released package |

> **Quick check:** A new VIP release fixes a monitor bug that previously failed to report a NACK on the last read byte. The changelog entry says "fixed NACK detection". Why is that a potentially breaking change for users? **Answer:** Existing tests and scoreboards may have been written against the old behavior, where a missing NACK was silently ignored or published as a successful transaction. After the fix, previously passing tests can fail because the DUT or driver actually had a bug that the VIP missed, or because test expectations encoded the old behavior. Users need to know so they can re-run regressions and update expected behavior, even though the API itself did not change.

### Performance qualification

VIPs are often used in large SoC simulations where one slow component can destroy turnaround time. Performance qualification should measure:

- **Idle cost.** How much simulation time does an idle VIP consume per clock or per time unit? An event-driven monitor should be nearly free when the bus is idle; a clocked process that wakes every cycle for every instance is not.
- **Transaction cost.** Time and memory per transaction at typical and peak rates. Look for per-transaction object creation in hot loops, string formatting even when logs are filtered, unbounded queues of expected transactions and covergroups with huge numbers of bins.
- **Scaling.** Simulation time with 1, 4, 8 and 16 instances. Static state or shared coverage can make behavior non-linear or incorrect; per-instance processes can also cause event storms.
- **Logging cost.** Default verbosity should be quiet enough for regressions. High verbosity should be opt-in per instance, not a compile-time switch that requires rebuilding the VIP.
- **End-of-test behavior.** The VIP should not prevent objection drop or hang waiting for transactions that will never arrive. Drivers and monitors need well-defined drain and shutdown behavior, and sequences should be able to abort cleanly.

> **Quick check:** A VIP monitor wakes on every \`bus_clk\` edge and calls \`$sformatf\` to build a log string before checking whether verbosity is high enough to print it. Why is this a performance problem even if logs are not printed? **Answer:** The process still executes every clock edge, and the string formatting still runs unconditionally, consuming simulation time and creating temporary objects. At SoC scale across many instances this can dominate runtime. Use an event-driven monitor and check the verbosity before constructing the string.

## Debugging and observability in a VIP

### Build the observability in, not on

When a VIP test fails, the user needs to answer three questions quickly: what did the test ask for, what happened on the pins and what rule was violated? A VIP should make those three views available with correlated timestamps and transaction IDs.

Useful observability features:

- **Transaction IDs** assigned once per sequence item or monitor transaction, printed in driver, monitor, scoreboard and checker logs. This is the single most effective debug feature in a multi-instance environment.
- **Structured, readable \`convert2string()\`** on every public transaction and configuration object. Raw bit dumps slow down debug.
- **Start-of-test configuration dump** per instance: role, address, timing parameters, active/passive, coverage enabled, checker enabled, version string. If a test has a config mismatch, this dump resolves it in seconds.
- **Protocol-aware waveform markers or transaction recording.** UVM transaction recording or simulator transaction stream integration lets a user see logical transactions aligned with waveform time. At minimum, log begin and end timestamps for every item and key protocol events such as START, address, ACK and STOP.
- **Error catalog with stable message IDs.** Checkers should include a short property ID, the offending values, the time and the configuration mode. Avoid generic messages like "protocol error"; include SCL/SDA state and expected versus observed timing.
- **Counters and statistics**: number of transactions, error outcomes by type, maximum observed stretch, arbitration losses, driver retries, checker failures, bytes transferred. These help detect a silent hang or a test that sends no traffic at all.
- **Safe verbosity levels.** High-level summaries at \`UVM_MEDIUM\`, per-transaction at \`UVM_HIGH\`, per-bit details only behind a debug flag or \`UVM_FULL\`. Keep the cost off when not needed.

A good failure log can look like this:

~~~text
[I2C_VIP] cfg vip0: role=I2C_TARGET addr=0x50 addr_10bit=0 low=4700 high=4000 stretch_lim=25000 version=1.2.0
[I2C_DRV] txn=41 start write addr=0x50 len=2 data=0x10 0xAB
[I2C_MON] txn=42 start write addr=0x50 len=2 data=0x10 0xAB status=I2C_DATA_NACK stretch=3
[I2C_CHK] ERROR I2C_DATA_VALID at 124500ns: SDA changed while SCL high (sda=1->0, scl=1)
[SCOREBOARD] txn=42 expected I2C_OK got I2C_DATA_NACK (expected 2 bytes, observed 2 bytes)
~~~

The log shows configuration, intent, observation, checker violation and scoreboard mismatch with IDs and times. Note that the checker and monitor may legitimately report the same underlying event at different layers; the goal is not to avoid all duplicate reports but to make the first cause obvious. If the first violation is a timing rule, the scoreboard's NACK is a consequence, not the root cause.

> **Quick check:** A test fails with a scoreboard timeout but no protocol checker errors and no monitor transactions. What are the first three things to check in the VIP configuration and logs? **Answer:** First, confirm the configuration dump shows the VIP is active and bound to the correct interface/instance; a monitor-only or misconnected VIP will never see predictions. Second, check whether the sequence actually started and the driver received items, using transaction IDs and driver logs. Third, check whether the monitor's analysis port is connected to the scoreboard and whether any transactions were observed but filtered by configuration (for example wrong address or disabled coverage). Disconnected analysis ports and wrong config paths are common causes of silent timeouts.

### Common integration failure modes

| Symptom | Common VIP-side cause | Common environment-side cause | First diagnostic |
|---|---|---|---|
| No transactions in scoreboard | Monitor not built or analysis port not connected | Scoreboard not connected, wrong export type or analysis FIFO not drained | Print connection topology and analysis port activity |
| Driver never drives | Passive role or driver not constructed | Config path mismatch; wildcard config set on wrong agent | Dump effective config per instance; check \`get_full_name()\` |
| Wrong address or mode | Config field not propagated to driver/checker | Environment sets config after build phase or overrides it with wildcard | Compare config dump with test intent and pin waveform |
| Two VIPs interfere | Static/shared coverage or package-level config | Both instances accidentally share one config handle or interface | Check handles and instance paths; run single-instance vs multi-instance test |
| Checker fires on legal traffic | Checker timing uses wrong mode or units; race in checker | Test drives illegal timing or violates spec without knowing | Compare waveform timing against configured limits; disable checker briefly to isolate |
| Test hangs at end | Driver stuck waiting for bus or ACK; unbounded timeout | Objection not dropped, sequence blocked on \`finish_item\` | Look for driver state at end; add bounded timeouts; check sequence and sequencer status |
| Coverage never closes | Coverage disabled or sampling from driver mode | Environment test plan missing modes; bins unreachable | Check coverage enabled in config, sampling source and hit counts per bin |
| Works in block, fails in SoC | VIP references project-specific paths, shared state or absolute timing | SoC clock/reset differs, passive mode not configured, multiple drivers on bus | Reproduce with SoC config in block test; check role and bus resolver |

> **Quick check:** A driver works at block level but the SoC integration sees no pin activity and no errors. The agent was configured as passive for another test and the config object is reused by reference across tests. What is the likely bug, and how would the VIP architecture prevent it? **Answer:** The reused config object still has passive role, so the agent does not build a driver/sequencer (or the factory builds a monitor-only agent). The environment sees silence rather than an error. A per-instance configuration created fresh for each test (or cloned before modification) and a printed config snapshot at start would expose the stale role immediately; treating config objects as mutable shared globals across tests is an architectural hazard.

## Design vs verification responsibilities for a VIP

A VIP sits between the protocol designers, the DUT designers and the verification team. Clear ownership prevents the VIP from becoming an unmaintained pile of exceptions.

| Role | Owns | Should not own |
|---|---|---|
| Protocol/VIP architect | Layering, public API, configuration model, extension points, versioning policy, qualification strategy | Project-specific DUT behavior or testbench policy |
| VIP implementer | Interface, transaction, driver, monitor, checker, coverage, self-tests, performance | Letting tests reach into internals for one-off fixes; hard-coding project addresses |
| VIP integrator / verification engineer | Per-instance configuration, connections to scoreboards/RAL, sequences, system-level coverage, regression triage | Editing VIP internals instead of using config/factory; adding hidden dependencies on DUT hierarchy inside VIP |
| DUT designer | Correct RTL protocol behavior, DUT-specific interface contracts and timing documentation | Writing the independent VIP monitor/checker or deciding what protocol-legal behavior is |
| Verification lead | Choosing VIP vs in-house model, qualification acceptance, version pinning, waiver policy for checker failures | Accepting a fork of the VIP without an owner or upgrade path |

Three working agreements make this practical:

- **The VIP public API is reviewed like RTL interface.** Changes to transaction fields, config defaults, status enums or checker semantics need a review and a changelog entry because they affect every user.
- **A checker waiver is a specification decision, not a convenience.** If a VIP checker fires on legal DUT traffic, the protocol specification or VIP checker is wrong (or the DUT is wrong). Someone must decide which, document the resolution and update the specification/checker/DUT. Disabling a checker locally without recording why is how real bugs escape.
- **Every project gets a VIP version pin and upgrade path.** "Latest from the shared drive" is not a versioning strategy. Pin a released version, test upgrades through the qualification regression, and keep the changelog visible.

> **Quick check:** A project integrates a VIP and disables its protocol checker because "the DUT is slightly non-compliant but works". What should happen architecturally? **Answer:** The non-compliance must be documented and reviewed against the protocol and system requirements. If the behavior is a legal optional mode, configure the checker for that mode; if the DUT is genuinely non-compliant and accepted as a known deviation, record a formal waiver with scope and rationale, and verify interoperability with real partners. Disabling the checker globally without a record hides compliance risk and affects every other test using that VIP instance.

## Common beginner mistakes

1. **Building a monolithic agent that drives, monitors, checks and scores in one class.** A single class that creates stimulus, decodes pins and decides whether the result is correct inevitably uses the same assumptions for stimulus and checking. When something fails, there is no independent view to tell whether the driver, monitor, checker or DUT is wrong. **Fix:** separate driver, monitor, checker, coverage and scoreboard responsibilities as in the reference architecture. The driver only drives; the monitor only observes; the checker only enforces rules; the scoreboard belongs to the environment and compares expected and observed transactions.

2. **Hard-coding project-specific addresses, register maps or scoreboard expectations inside the VIP.** The VIP then works only for the first DUT it was written for. Reusing it on a second project requires editing or forking the VIP, and upgrades become impossible. **Fix:** keep protocol-specific behavior in the VIP and project-specific policy in the environment. Expose address, role, timing and mode through the config object; keep expected data, register map and DUT-specific predictions in environment scoreboards, RAL models and sequences.

3. **Using package-level or static variables for configuration, coverage or events.** Two VIP instances interfere with each other: changing one address changes both, coverage merges unrelated buses, and an event from one instance wakes a sequence on another. These bugs often appear only at SoC integration, long after block tests pass. **Fix:** make all mutable state per-instance. Pass a configuration object per VIP/agent, set \`option.per_instance = 1\` on covergroups, and avoid static variables unless they are true compile-time constants. Test multi-instance operation as part of qualification.

4. **Sampling coverage from the driver's mode fields or the test name.** Coverage then measures intent, not bus behavior. A bug in mode selection or pin mapping can leave the actual bus in mode 0 while coverage claims mode 3 was tested. **Fix:** sample covergroups from monitor-reconstructed transactions and checker events. Assert or check the configured mode at the pins, and ensure config changes propagate to both driver and checkers.

5. **Letting the monitor depend on the driver or silently dropping malformed traffic.** A monitor that reads driver variables to know when a frame ends, or that waits for a well-formed frame before publishing anything, cannot work passively and cannot report corruption. A broken bus may appear idle, and the test can pass with no transactions. **Fix:** make the monitor a pure pin observer that publishes both valid and malformed transactions with status. It should not read driver state, sequencer items or DUT-internal signals. Partial or aborted frames should produce error-status items or explicit protocol errors.

6. **Hard-coding protocol timing in the driver and checker instead of configurably sharing it.** A change from standard-mode to Fast-mode or a slightly different clock period requires editing multiple source files, and the checker can end up enforcing a different mode than the driver generates. **Fix:** put timing, mode and supported capabilities in the config object, validate them at build/start, and configure both drivers and checkers from the same snapshot. Document which values are spec minimums and which are project margins.

7. **Not testing the checkers and error paths themselves.** Teams run clean traffic, see no errors, and assume the checker works. Negative tests and mutation tests reveal checkers that never fire, fire with the wrong property or are disabled by a default configuration. **Fix:** for every checker category, create a negative test that violates the rule and confirm the exact failure message and timestamp. Add mutation tests that break VIP internals and confirm the self-test catches them. Run these tests on every VIP release.

8. **Using an unrelated clock to sample serial or event-driven protocols.** Sampling I2C with \`bus_clk\` or checking UART edges directly on a slow system clock aliases events, misses sub-cycle glitches and violates the protocol's edge definitions. **Fix:** sample where the protocol defines sampling: event-driven for I2C START/STOP and SCL edges, oversampling or bit-time monitors for UART, the correct SCLK edge for SPI. Keep clocking blocks for genuinely synchronous signals and document the sampling point in the monitor.

9. **Creating driver/monitor races with blocking assignments on the same edge.** A driver that updates the bus on the sampling edge with blocking assignments can race with the monitor and DUT; tests become simulator-order dependent. **Fix:** use clocking blocks or nonblocking assignments, drive on the shift edge for synchronous protocols, and separate event times on open-drain buses. Validate the VIP with different simulators and with a gate-level model where timing is explicit.

10. **Ignoring timeouts, aborts and end-of-test cleanup.** The driver waits forever for SCL high or ACK, the monitor never publishes the incomplete frame, and the test hangs until the global watchdog kills it with no context. Or a \`disable fork\` kills unrelated child threads. **Fix:** bound every wait with a configurable timeout and report a status on the item; localize process control; ensure monitors publish aborted/partial transactions; make end-of-test drain and shutdown behavior explicit; test reset and bus-stuck scenarios.

11. **Making observability an afterthought.** Logs have neither transaction IDs nor timestamps, or the VIP prints thousands of lines per transaction at default verbosity, or \`convert2string()\` prints raw bits. Debug slows to a crawl and users start probing internals. **Fix:** include transaction IDs, start/end timestamps, readable transaction strings, configuration dumps, error IDs and statistics. Keep default verbosity quiet, guard expensive formatting, and link logical transactions to waveform time.

12. **Forking the VIP for every customization and never versioning releases.** One project adds a private \`ifdef\`, another patches the driver directly, and soon nobody knows which files are canonical. Bug fixes do not propagate, and upgrades break because the public API was never defined. **Fix:** define a public API, use configuration and factory overrides for legitimate variation, version releases with a changelog, and require a qualification regression before shipping. Treat internal hierarchy as changeable and document deprecations.

> **Quick check:** Which two mistakes most directly cause a VIP to pass a DUT bug silently? **Answer:** Letting the monitor depend on the driver or drop malformed traffic, and not testing the checkers/error paths with negative or mutation tests. The first makes the observation path inherit the stimulus's assumptions or hide failures; the second leaves checkers that never fire unnoticed until real silicon escapes. Both can produce zero errors in a regression that never actually checked the failing behavior.

> **Quick check:** A team needs a small timing change for one project. Which mechanism should they use, and what should they capture so the change is visible in debug? **Answer:** They should set the timing fields on that project's per-instance config object (or a subclass/factory-configured policy if the variation is structural), not edit driver source. The start-of-test configuration dump and transaction logs should print the effective timing so a debug session immediately shows that this project used non-default values.

## Practice exercises

### Exercise 1: Architecture review of a monolithic VIP

A team shows you their "reusable I2C VIP". It consists of one \`i2c_agent\` class containing a driver, a monitor and a scoreboard. Inside the driver task, after each transfer, the code calls \`scoreboard.compare(addr, data)\` directly. The monitor reads a package-level variable \`g_bus_busy\` set by the driver to decide when to start decoding and only publishes a transaction after it sees a valid ACK and STOP; malformed frames are ignored. Coverage is sampled in the driver using \`cfg.mode\` fields. The agent supports passive mode by skipping driver creation, but the monitor still waits for \`g_bus_busy\`, which is never set in passive mode. Configuration is stored in package-level variables \`g_addr\`, \`g_scl_period_ns\` and \`g_mode\`.

List six distinct architectural problems in this VIP and give the concrete fix for each.

**Hint:** Look at ownership, observation independence, passive mode, multi-instance state, coverage source and scoreboard placement.

**Solution:**

1. **Driver calls the scoreboard directly.** The driver is stimulus, not observation; it will compare against its own intent and cannot catch pin-level corruption, and it cannot work in passive mode. Fix: remove scoreboard logic from the driver; let the monitor publish transactions on an analysis port and put the scoreboard in the environment, connected to the VIP's observed transaction port.
2. **Monitor depends on driver state (\`g_bus_busy\`).** In passive mode the driver never sets it, so the monitor never produces transactions. The monitor also cannot detect driver bugs if it trusts driver state. Fix: make the monitor reconstruct transactions solely from pin activity (START/STOP/SCL edges) and configuration, with no dependency on driver variables.
3. **Monitor drops malformed frames.** Ignoring frames without valid ACK/STOP hides corruption and can make a broken bus look idle. Fix: publish observed transactions with status such as \`I2C_ABORTED\`, \`I2C_ADDR_NACK\` or partial data, and let the scoreboard or checker handle them. Add explicit checker events for framing violations.
4. **Package-level configuration (\`g_addr\`, \`g_scl_period_ns\`, \`g_mode\`).** All VIP instances share the same settings, making multi-instance use impossible and causing order-dependent bugs. Fix: move all per-instance settings into \`i2c_cfg\` objects, supply one per instance through \`uvm_config_db\` at exact instance paths, and validate/print each config.
5. **Coverage sampled from driver \`cfg.mode\` fields.** Coverage measures intent, not observed bus behavior, and cannot work passively. Fix: sample covergroups from monitor transactions and checker events, with \`option.per_instance = 1\`. Assert or check mode at pins where practical.
6. **Scoreboard is inside the agent and knows the DUT's expected data.** It makes the VIP project-specific and prevents reuse. Fix: keep the protocol agent/vIP generic and put the scoreboard, register model and DUT-specific expected values in the environment, connected via analysis ports.

Additional problems worth mentioning: monolithic class makes driver/monitor/checker untestable in isolation, and missing timeout/abort handling is likely present given the ignored malformed frames. A good refactor splits the agent into driver, monitor, sequencer, coverage and checker components as in the reference architecture, with the environment owning the scoreboard.

### Exercise 2: Fix multi-instance configuration

An environment has two I2C VIP instances, \`vip0\` (controller at address 0x00, standard-mode timing) and \`vip1\` (monitor-only on a different bus). The environment code is:

~~~systemverilog
i2c_cfg cfg = i2c_cfg::type_id::create("cfg");
cfg.vif = vif0;
cfg.role = i2c_cfg::I2C_CONTROLLER;
uvm_config_db#(i2c_cfg)::set(null, "*", "cfg", cfg);

// Later, after vip0 is built, the test changes the shared object for vip1:
cfg.vif = vif1;
cfg.role = i2c_cfg::I2C_MONITOR_ONLY;
~~~

When \`vip1\` is built, \`vip0\`'s monitor suddenly sees the wrong interface, \`vip0\` stops driving, and coverage reports transactions from both buses in one instance. Explain why each symptom occurs and rewrite the configuration setup correctly.

**Hint:** Think about handle sharing versus object copying, wildcard paths, build order, and what happens when a single cfg object is mutated after the agent has already stored the handle.

**Solution:**

- **Why \`vip0\` sees the wrong interface:** \`cfg\` is a class handle. Both \`vip0\` and \`vip1\` receive the same object. Changing \`cfg.vif\` after \`vip0\` is built mutates the object \`vip0\` is holding, so its monitor/driver now point at \`vif1\`. If \`vip0\` was built first, its build-time validation may have passed, but runtime uses the mutated handle. If \`vip1\` is built later, both are active on the same object.
- **Why \`vip0\` stops driving:** Changing \`cfg.role\` to \`I2C_MONITOR_ONLY\` mutates the shared config; any code that checks \`cfg.role\` at runtime or rebuilds components based on it now treats \`vip0\` as passive. If \`vip0\` was constructed while role was controller, its driver exists, but driver/monitor behavior that consults \`cfg.role\` can become inconsistent. Either way, the mutation is the bug.
- **Why coverage merges both buses:** If coverage is a single instance tied to the shared config or constructed as a singleton, both buses' monitor items feed the same covergroup. With \`option.per_instance = 1\`, each covergroup instance still needs one instance per VIP with its own monitor connection; sharing the same collector merges them.

Correct setup:

~~~systemverilog
// In the environment build_phase, create an independent config per VIP.
i2c_cfg cfg0 = i2c_cfg::type_id::create("cfg0");
i2c_cfg cfg1 = i2c_cfg::type_id::create("cfg1");

cfg0.vif = vif0;
cfg0.role = i2c_cfg::I2C_CONTROLLER;
cfg0.addr = 10'h000;
cfg0.scl_low_ns = 4700;
cfg0.scl_high_ns = 4000;

cfg1.vif = vif1;
cfg1.role = i2c_cfg::I2C_MONITOR_ONLY;

// Set each config at the exact instance path, not a single wildcard for all.
uvm_config_db#(i2c_cfg)::set(this, "vip0", "cfg", cfg0);
uvm_config_db#(i2c_cfg)::set(this, "vip1", "cfg", cfg1);

vip0 = i2c_vip::type_id::create("vip0", this);
vip1 = i2c_vip::type_id::create("vip1", this);
~~~

If a config must be derived from a template, use \`cfg1.copy(cfg0)\` after setting \`cfg0\`, or a dedicated clone helper, rather than assigning the same handle. Ensure each VIP has its own coverage collector connected to its own agent analysis port, or a documented merge step that keeps per-instance data distinguishable. Do not mutate any config object after its VIP is built unless the VIP provides a documented runtime reconfiguration API that safely quiesces and reconfigures components.

### Exercise 3: Make a VIP usable in passive SoC mode

You need to reuse the I2C VIP as a passive monitor/checker on an SoC bus driven by real hardware. The VIP currently always constructs \`i2c_controller_driver\` and \`uvm_sequencer#(i2c_item)\`, and the monitor only publishes items after a successful ACK from the target. The UVM environment has a scoreboard that expects observed transactions and a coverage collector with \`option.per_instance = 1\`.

(a) Describe the component construction changes needed in the agent, VIP wrapper and environment.
(b) What must the monitor do differently, and why is passive mode a strong test of monitor independence?
(c) What configuration validation should run at build time to catch a misconfigured passive VIP early?
(d) Name two checks you should run in passive qualification that active tests would not cover.

**Hint:** Passive mode should have no driver or sequencer, but still needs monitor, checker and coverage. The monitor cannot rely on any driver signal. The top-level environment still needs an analysis port connection to its scoreboard.

**Solution:**

(a) The agent should build only the monitor and (if enabled) coverage when \`cfg.role == I2C_MONITOR_ONLY\`; it must not create \`i2c_controller_driver\`, \`uvm_sequencer\` or any active BFM. The VIP wrapper should still expose the agent analysis port and instantiate the checker and coverage collector, and the environment connects its scoreboard to \`vip.ap\` as usual. No sequence should be started on a passive VIP, and no code path should assume \`agent.sqr\` is non-null. The environment configuration must set \`cfg.vif\` to the SoC interface and role to \`I2C_MONITOR_ONLY\` at the exact instance path before build.

(b) The monitor must reconstruct all transactions purely from pins: START, repeated START, address, direction, data bytes, ACK/NACK, STOP, aborts and stretch timing. It must publish transactions even when the ACK is a NACK or the frame is malformed, with the appropriate status. It cannot read \`g_bus_busy\`, driver fields, sequencer state or expected data. Passive mode is a strong test because there is no driver to set convenient variables or produce "known-good" stimulus; only the real DUT and bus behavior are present, so any hidden dependency on stimulus state shows up immediately as missing transactions or hangs.

(c) Validate at build/start that \`cfg.role == I2C_MONITOR_ONLY\` implies no sequencer/driver is needed, that \`cfg.vif\` is non-null, that timing/checker settings are valid and that the checker/coverage enable flags are consistent. The agent should fail with a clear fatal if someone tries to access a sequencer or start a sequence on a passive instance (returning null and documenting it or raising an error). Print the resolved role and interface path in the configuration dump so a passive VIP connected to the wrong interface is obvious.

(d) Passive qualification should include: (1) real DUT or independent BFM traffic with no VIP driver present, checking that the monitor reconstructs every transaction and publishes the same data/status as an independent reference decoder; (2) malformed and error traffic driven by another device or fault injection, checking that the monitor publishes error-status items and checkers fire without any active VIP involvement. Also test repeated START and monitor behavior across reset or bus idle, and verify that coverage is per-instance and receives traffic from the passive instance.

### Exercise 4: Build a VIP qualification and mutation plan

You are asked to qualify a new release of a UART VIP. The VIP includes a driver, monitor, protocol checker, coverage collector and scoreboard adapter. The current regression has 20 tests that all pass, all run in active mode at 115200 baud with 8-N-1 frames, and report 100 percent VIP code coverage. The team claims the VIP is ready.

(a) List five weaknesses in this qualification evidence.
(b) Propose at least six negative or mutation tests and the expected detection for each.
(c) What additional configuration modes and scenarios should be in the release regression?
(d) How would you report VIP quality to a project team without claiming more than the evidence supports?

**Hint:** Code coverage of testbench code is not the same as checking that the checkers detect bugs. Consider parity modes, baud corners, passive mode, error injection, back-to-back frames and multi-instance.

**Solution:**

(a) Weaknesses: (1) only 8-N-1 and one baud rate, so other parity modes, stop bits, data widths and tolerance corners are untested; (2) all tests active, so passive monitoring has no evidence; (3) no negative tests proving the protocol checker fires on malformed frames; (4) no mutation testing; 100 percent code coverage only shows code executed, not that errors were detected or that outputs are correct for diverse data; (5) likely no multi-instance, reset/abort, error-injection or performance/scale testing; (6) scoreboard is only the VIP's own adapter/scoreboard, so symmetric bugs between monitor and scoreboard may not be caught.

(b) Negative/mutation tests with expected detection: (1) flip a data bit relative to parity so parity is wrong; expect the protocol checker/receiver monitor to report parity error and scoreboard to flag unexpected error status. (2) Drive the stop bit low; expect framing-error checker and no valid frame publication. (3) Have the driver send 9 data bits or wrong bit order; expect independent monitor/scoreboard mismatch. (4) Drop the received byte before the monitor publishes; expect scoreboard timeout or missing transaction. (5) Disable the start-bit validation in the monitor and inject a start glitch; expect the test that asserts no transaction on a glitch to fail. (6) Break the checker so it never asserts on missing stop; the negative stop-bit test must fail, proving the checker is truly active. (7) Send two frames back-to-back with incompatible baud mismatch; expect failure at the tolerance boundary and clean behavior at the legal corner. (8) Make a passive monitor depend on a driver flag; passive regression must fail.

(c) Release regression should cover all supported data bits, parity modes, stop-bit settings and baud tolerance corners; back-to-back frames with minimum gap; break conditions; error injection and recovery; reset during a frame; flow control if supported; active, passive and monitor-only modes; two instances with different configs; coverage closure from monitor transactions; performance/scale measurement; and integration with a reference DUT or independent protocol model. Document unsupported modes explicitly.

(d) Report the exact matrix of tested configurations, self-test pass/fail, negative-test pass rates, mutation detection score (for example mutations detected divided by mutations injected), known gaps and open bugs, simulator versions and performance numbers. Do not say "VIP is correct" based on code coverage or passing happy-path tests; say "VIP qualification suite passed on these configurations and detected these injected faults; these configurations remain unverified." That gives project teams a clear basis for risk and adoption.

### Exercise 5: Layer a packet protocol VIP and choose extension mechanisms

A team is building a reusable Ethernet-style packet VIP with a physical coding sublayer (PCS) model, a link/MAC model, a packet monitor/decoder and a transaction/scoreboard layer. They have these requirements:

1. Two projects use different PCS/PMA models but the same MAC and transaction layer.
2. One project needs a MAC variant that inserts a vendor-specific tag.
3. A compliance test needs to inject a CRC error at the link layer and check that the link-layer checker detects it.
4. A system test needs to run the VIP passively with no MAC driver and connect packet transactions to a project scoreboard.
5. Another project needs a new coverage cross between packet length and VLAN priority.

For each requirement, state which layer/component should change or be configured, whether configuration or factory override is appropriate, and what public API or boundary makes it possible.

**Hint:** Physical/link/transaction layers each own their monitors, checkers and configuration. Project-specific crosses belong in the environment; protocol tags belong in the link/MAC model; error injection belongs at the layer that owns the error.

**Solution:**

1. **Different PCS/PMA models with same upper layers:** Keep PCS/PMA as a separate layer package/component with a defined interface to the link layer (symbols/frames). Projects select or subclass the PCS model and connect it through the same link-layer interface. Configuration selects the PCS variant if it is a runtime mode; a factory override or separate PCS class is appropriate if the physical model behavior differs structurally. The upper layer must not reach into PCS internals.
2. **Vendor-specific tag in MAC:** Implement a factory override/subclass of the MAC model or link-layer driver that adds the tag, preserving the base transaction API. If the tag insertion is a configurable policy of the standard MAC, a config field is preferable to a subclass. The VIP must create the MAC through the factory and document the virtual hook for tag insertion.
3. **CRC error injection:** The link-layer driver/model must expose an error-injection API or transaction field that corrupts the CRC at the right layer, and the link-layer checker must independently check CRC on observed frames. Do not inject by flipping an internal wire after the monitor has already decoded; that bypasses the architecture. The test enables the injection, and the checker reports a CRC error with frame context.
4. **Passive system mode:** Configure the VIP to passive/monitor-only so no MAC driver or sequencer is constructed; keep PCS receive path, link monitor/decoder, packet monitor, checkers and coverage active. Expose the transaction-layer analysis port through the top-level wrapper so the project scoreboard connects without accessing internal classes. Test the passive path with real hardware or an independent BFM.
5. **New coverage cross:** Do not modify the VIP's protocol coverage model for project-specific coverage. Attach a project coverage subscriber to the VIP's packet transaction analysis port and define the length-by-VLAN-priority cross in the environment, where DUT configuration and scoreboard knowledge exist. If packet fields are missing from the public transaction API, extend the API in a backward-compatible way rather than reaching into decoder internals.

Architectural boundary summary: physical/link/transaction layers communicate through explicit transactions or frame interfaces; each layer owns its checker, monitor and error injection; configuration selects runtime modes; factory overrides handle behavioral variants; and project-specific scoreboards and coverage live in the environment, connected through stable public analysis ports.

## Summary

- A verification IP is a reusable verification product: interface/BFM, transaction API, checkers, coverage, configuration, error injection, observability, documentation, self-tests and versioning. A UVM agent is a packaging pattern; a VIP is broader and must be reusable across projects and levels of hierarchy.
- Good VIP architecture separates stimulus, observation, checking and prediction. Drivers drive, monitors reconstruct from pins, checkers enforce protocol rules, coverage samples observed behavior, and environment scoreboards/predictors compare expected and observed transactions.
- The signal interface owns electrical and timing semantics, including open-drain resolution and sampling rules. Configuration objects hold all per-instance settings such as role, address, timing, mode, coverage and injection policy; validate and print them at start of test.
- The transaction item is the public contract. Use clear enums for status, explicit error-injection intent, IDs and timestamps, and a readable \`convert2string()\`. Keep project-specific register maps and expected data out of the VIP.
- Active, passive and monitor-only modes come from the same codebase. Passive mode requires monitor, checker, coverage and analysis ports without any dependency on driver state or stimulus intent; test it thoroughly.
- Checkers must be independent negative-tested components. Covergroups sample observed transactions and events, are per-instance, and distinguish protocol coverage from project-specific coverage. Avoid sampling driver mode fields.
- Layered VIPs split physical, link and transaction responsibilities with explicit interfaces and ports. Configuration flows through layers; each layer owns its monitor, checker and error injection, and layers can be reused independently.
- Extend VIPs through per-instance configuration for runtime variation and factory overrides/subclass hooks for behavioral specialization. Never fork the VIP or hard-code project specifics; keep a stable public API and a changelog.
- Qualification is mandatory: self-tests, independent reference oracles, negative tests for every checker, mutation tests proving the suite detects VIP bugs, multi-instance/scale tests and performance measurements. Code coverage of the VIP is not evidence that its checkers work.
- Observability should be built in: transaction IDs, timestamps, configuration dumps, readable transaction logs, waveform/transaction correlation, error IDs and counters, with low default log volume and bounded timeouts on every wait.
- A release is ready when the public API is documented and versioned, the qualification matrix is green on supported simulators, passive and multi-instance modes are verified, performance meets budget and the changelog explains behavior changes that could affect existing tests.

## Interview questions & answers

**Q1. What is the difference between a UVM agent and a verification IP?**

**A:** A UVM agent is a component packaging pattern: a sequencer, driver and monitor with an active/passive switch. A verification IP is a reusable verification product for a protocol that typically includes one or more agents, BFMs, transaction API, protocol checkers, coverage, configuration, error injection, observability, documentation, self-tests and a versioned release process. A VIP may contain agents, but simply calling an agent reusable does not make it a qualified VIP.

**Q2. Why should driver, monitor and checker be separate components?**

**A:** The driver creates stimulus and therefore shares assumptions with the behavior it generates; it cannot independently verify itself. The monitor observes pins without relying on driver state, so it works in passive mode and can catch driver or DUT bugs. The checker independently enforces protocol rules and reports violations with property-level context. Separating them gives an independent observation path, makes each component testable on its own and lets one monitor/checker serve active and passive integrations.

**Q3. How do you support active, passive and monitor-only use from one VIP codebase?**

**A:** Drive component construction from a per-instance configuration role. In active controller mode, build driver/sequencer, monitor, checker, coverage and analysis ports; in passive/monitor-only mode, build monitor, checker and coverage but no driver/sequencer. The agent/wrapper should expose the same analysis port and checker/coverage behavior regardless of mode, and the monitor must never depend on driver variables. Validate and print the role at start of test.

**Q4. What belongs in the VIP versus the environment?**

**A:** The VIP owns protocol-specific, reusable pieces: pin interface and electrical semantics, protocol timing, transaction item, driver/BFM, monitor, protocol checker, protocol coverage, error-injection hooks, adapter template and self-tests. The environment owns DUT-specific pieces: which pins/instances to connect, register maps, expected data, scoreboard policy, project-specific sequences, system-level cross coverage and test-specific fault injection. Keeping this boundary prevents the VIP from becoming tied to one project.

**Q5. How do you handle configuration for many VIP instances in a SoC?**

**A:** Create one independent config object per VIP instance, set it at the exact UVM instance path in \`uvm_config_db\` before build, validate it, and print the resolved config per instance. Avoid package-level/static config variables and broad wildcard sets that can accidentally apply to all instances. Never mutate a config object after its VIP has been built unless the VIP provides a safe runtime reconfiguration API. Test multi-instance behavior as part of qualification.

**Q6. Why is sampling coverage from driver mode fields dangerous?**

**A:** It measures what the testbench intended, not what the bus did. If the driver ignores a mode change, sends the wrong frame or never runs because the instance is passive, coverage can still record intended bins and claim closure. Sample coverage from monitor-reconstructed transactions and checker/assertion events, use per-instance covergroups, and assert or verify the configured mode at the pins where needed.

**Q7. What should be in the public transaction item API?**

**A:** Fields expressing the protocol operation and observed result: address, direction, payload, protocol mode/length as relevant, error-injection intent with constraints and observed status enum, transaction ID, timestamps and any measured values such as stretch cycles or latency. It should have a readable \`convert2string()\`, be easy to constrain in sequences and provide stable semantics across releases. It should not expose driver internals or pin drive enables.

**Q8. How do you provide error injection and observability without breaking encapsulation?**

**A:** Put error-injection controls on the transaction item or a documented configuration/API method at the layer that owns the error, constrain them, and have the driver validate whether the current role supports them. For observability, use transaction IDs, timestamps, configuration dumps, error IDs, counters and analysis ports or documented callbacks; do not force tests to force internal signals or read private fields. Test-only fault injection hooks should be clearly documented and disabled or excluded from production configuration.

**Q9. How would you architect a layered VIP for a packet protocol?**

**A:** Separate physical/PCS-PMA, link/MAC and transaction/transport layers, each with its own monitor, checker, configuration and error injection, connected by explicit frame/transaction interfaces or analysis ports. Upper layers consume lower-layer events, and lower layers are reusable with different upper-layer models. The top-level wrapper presents a coherent config and public analysis ports, validates cross-layer settings and allows passive use of selected layers. Avoid direct pin-to-transaction decoding or hidden dependencies between layers.

**Q10. How do you integrate a VIP with a scoreboard and a RAL model?**

**A:** Expose observed transactions through a stable analysis port. Connect it to the environment scoreboard and to a RAL adapter/predictor that converts protocol items into \`uvm_reg_bus_op\` operations; keep the adapter protocol-level and the register map/project prediction in the environment. For sequence-side prediction, send expected items separately. Ensure expected error statuses (NACK, timeout, abort) are represented on monitor items so the scoreboard can distinguish intended errors from unexpected failures.

**Q11. How do you debug a test where the VIP produces no transactions?**

**A:** Dump the resolved config per instance and verify role, interface handle and instance path; confirm the sequencer/driver exists and received items using transaction IDs and driver logs; check monitor analysis port connections and any FIFOs; verify the monitor is observing real pin activity and that its address/mode filters match the bus; check for multiple drivers or shared config handles; and look for an earlier checker fatal or timeout. Add counters and a connection topology print at start to make silent disconnection obvious.

**Q12. What does it take to release a reusable VIP?**

**A:** A documented and versioned public API, configuration reference and quick-start examples; passing self-tests against an independent reference or known-good model; negative tests proving every checker category fires with clear messages; mutation tests proving the qualification suite detects VIP bugs; passive, multi-instance, configuration-matrix and performance/scale tests; a regression on supported simulator versions; a changelog that flags behavior changes; and a declared set of supported modes, limitations and open issues. Only then is it reasonable to expect another project to adopt it without inheriting hidden risk.

## References

- IEEE Std 1800-2017, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, IEEE, 2017. Clauses on interfaces, clocking blocks, classes, assertions and functional coverage. Available via IEEE Xplore at https://ieeexplore.ieee.org/document/8299595.
- IEEE Std 1800.2-2020, *IEEE Standard for Universal Verification Methodology Language Reference Manual*, IEEE, 2020. The standardized UVM class library reference for agents, sequencers, analysis ports, configuration and phasing.
- Accellera Systems Initiative, *Universal Verification Methodology (UVM)*, standard downloads and user guide resources. Available at https://www.accellera.org/downloads/standards/uvm.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification: A Guide to Learning the Testbench Language Features*, 3rd edition, Springer, 2012. Practical guidance on UVM testbench architecture, drivers, monitors, scoreboards, sequences, configuration and coverage.
- Janick Bergeron, Eduard Cerny, Alan Hunter and Andrew Nightingale, *Verification Methodology Manual for SystemVerilog*, Springer, 2006. Foundational coverage of layered verification environments, reusable verification components, transactions, stimulus and checking architecture.
`,
    academic: {
      "prerequisites": [
        "uvm-agents-environment",
        "uvm-monitor",
        "uvm-scoreboard",
        "sequences-virtual-sequences"
      ],
      "outcomes": [
        "Explain what a verification IP is and how it differs from a UVM agent",
        "Design a layered reusable VIP architecture with clean boundaries between interface, configuration, transactions, driver, monitor, checker, coverage and scoreboard interfaces",
        "Support active, passive and monitor-only modes and multiple instances from one codebase",
        "Use configuration objects and factory overrides to extend VIP behavior without forking",
        "Integrate a VIP with sequences, virtual sequencers, scoreboards and register-model adapters",
        "Qualify a VIP with self-tests, negative tests, mutation testing, multi-instance and performance checks",
        "Debug VIP integration failures and explain release, versioning and observability practices"
      ],
      "glossary": [
        {
          "term": "Verification IP (VIP)",
          "definition": "A reusable, versioned verification component that models a protocol end to end: pin interface/BFM, transaction API, driver, monitor, checkers, coverage, configuration, error injection, observability and qualification evidence."
        },
        {
          "term": "UVM agent",
          "definition": "A UVM component that packages a sequencer, driver and monitor for one protocol interface, usually with an active/passive switch; a VIP may contain one or more agents plus checkers, coverage and other layers."
        },
        {
          "term": "Bus functional model (BFM)",
          "definition": "The component that converts abstract transactions into pin-level protocol activity (and often back), handling timing, framing and handshakes for an interface."
        },
        {
          "term": "Signal interface",
          "definition": "The SystemVerilog interface that owns the resolved nets, drive controls and sampling hooks for a protocol; it should express electrical and timing semantics without test-specific behavior."
        },
        {
          "term": "Configuration object",
          "definition": "A per-instance object holding role, address, timing, mode, coverage enable, error-injection policy and other knobs, validated and distributed through the UVM configuration database or equivalent."
        },
        {
          "term": "Transaction item",
          "definition": "The public object describing one high-level protocol operation and its observed result, including data, direction, status enum, timestamps and transaction ID."
        },
        {
          "term": "Sequencer",
          "definition": "The UVM component that arbitrates sequence items from one or more sequences and delivers them to the driver through the seq_item_port handshake."
        },
        {
          "term": "Driver",
          "definition": "The active VIP component that consumes sequence items and converts them into legal pin transitions; it reports status back on the item and must not act as the independent observer."
        },
        {
          "term": "Monitor",
          "definition": "The passive VIP component that reconstructs transactions from pins independently of the driver, publishing both valid and malformed operations with status through an analysis port."
        },
        {
          "term": "Protocol checker",
          "definition": "An independent passive component (often SVA/checker modules or procedural timing checks) that enforces protocol timing and framing rules and reports violations with context; it does not generate transactions or stimulus."
        },
        {
          "term": "Analysis port",
          "definition": "A UVM TLM broadcast port used by monitors and agents to publish observed transactions to any number of subscribers such as scoreboards, coverage collectors and predictors."
        },
        {
          "term": "Coverage collector",
          "definition": "A subscriber that samples protocol covergroups and assertion covers from observed transactions and events; it must not sample driver intent or test names."
        },
        {
          "term": "Scoreboard",
          "definition": "An environment component that compares expected and observed transactions, including expected error outcomes, and generally lives outside a reusable VIP because it depends on DUT-specific expectations."
        },
        {
          "term": "Predictor",
          "definition": "A component that updates an expected model or register mirror from observed or expected transactions; a RAL predictor is a common example."
        },
        {
          "term": "Active mode",
          "definition": "VIP configuration in which the VIP may drive the bus, so a driver and sequencer are constructed alongside the monitor, checker and coverage."
        },
        {
          "term": "Passive mode",
          "definition": "VIP configuration in which no driver or sequencer is built, but the monitor, checker, coverage and analysis ports remain active to observe bus traffic driven by the DUT or another device."
        },
        {
          "term": "Factory override",
          "definition": "A UVM mechanism that substitutes a subclass for a base component or transaction type at creation time, used to add project-specific behavior without editing the VIP."
        },
        {
          "term": "Virtual sequence",
          "definition": "A sequence that coordinates multiple sequencers or VIP instances, typically running on a virtual sequencer holding handles to the target sequencers."
        },
        {
          "term": "RAL adapter",
          "definition": "A translation component between a bus protocol transaction item and uvm_reg_bus_op operations so a register model and predictor can work with the VIP's monitor/sequence API."
        },
        {
          "term": "Layered VIP",
          "definition": "A VIP organized into physical, link and transaction layers with explicit interfaces/ports, separate monitors and checkers, and configuration that propagates across layers."
        },
        {
          "term": "Error injection",
          "definition": "A documented API or transaction/configuration field that deliberately introduces a protocol fault (bad CRC, NACK, timeout, malformed frame) at the layer that owns it, so error handling and checkers can be verified."
        },
        {
          "term": "Qualification regression",
          "definition": "The test suite that verifies the VIP itself: unit tests, protocol compliance against an independent oracle, negative tests, mutation tests, multi-instance/scale tests and performance checks."
        },
        {
          "term": "Mutation testing",
          "definition": "Deliberately introducing bugs into the VIP or its configuration and confirming that the qualification suite fails, proving the checks detect real faults rather than merely executing code."
        },
        {
          "term": "Observability",
          "definition": "Built-in debug support such as transaction IDs, timestamps, configuration dumps, readable transaction strings, error IDs, counters and optional transaction recording."
        },
        {
          "term": "Release gate",
          "definition": "The documented criteria a VIP version must satisfy before release, covering functional, negative, configuration, performance, API compatibility, documentation and changelog requirements."
        }
      ],
      "quiz": [
        {
          "id": "vip-architecture-q1",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "Which VIP component should publish observed transactions to the scoreboard and coverage collector?",
          "options": [
            "Driver",
            "Monitor",
            "Sequencer",
            "Configuration object"
          ],
          "answer": 1,
          "explanation": "The monitor independently reconstructs transactions from pin activity and publishes them through an analysis port. The driver produces stimulus, the sequencer arbitrates items and the configuration object holds settings."
        },
        {
          "id": "vip-architecture-q2",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "Two I2C VIP instances need different addresses, timing and active/passive roles in the same SoC testbench. What is the best mechanism?",
          "options": [
            "Package-level variables changed before each test",
            "A single shared config handle passed to both instances",
            "One per-instance configuration object per VIP, set at the exact instance path",
            "Hard-code the values in the driver source and compile two copies"
          ],
          "answer": 2,
          "explanation": "Per-instance configuration objects preserve independent role, address, timing and coverage settings. Package globals and shared handles cause cross-talk, and hard-coding/forks destroy reuse and upgradeability."
        },
        {
          "id": "vip-architecture-q3",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "In passive or monitor-only mode, which components should still be built and active?",
          "options": [
            "Only the driver and sequencer",
            "Only the pin interface",
            "Monitor, protocol checker, coverage and analysis ports, without driver or sequencer",
            "Nothing; passive mode disables the VIP completely"
          ],
          "answer": 2,
          "explanation": "Passive mode is used when the DUT or another device drives the bus. The VIP must still observe traffic, enforce protocol checks, collect coverage and publish transactions, so only active driving components are omitted."
        },
        {
          "id": "vip-architecture-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "Coverage in a VIP should be sampled from the driver's intended mode fields so it always reflects what the test asked for.",
          "answer": "False",
          "explanation": "Coverage must sample observed transactions and events from the monitor/checker, not driver intent. Sampling intent can claim coverage for behavior that never occurred on the pins and fails in passive mode."
        },
        {
          "id": "vip-architecture-q5",
          "type": "short",
          "difficulty": "beginner",
          "question": "Give the three-letter acronym for a reusable, versioned verification component that models a protocol and includes stimulus, checking, coverage and configuration.",
          "answer": "VIP",
          "explanation": "VIP stands for verification IP: a reusable product-like verification component with a public API, protocol models, checkers, coverage, qualification tests and release discipline."
        }
      ],
      "labs": [
        {
          "id": "vip-architecture-lab1",
          "title": "Build a reusable I2C VIP with active and passive modes",
          "prompt": "Implement a small I2C VIP using the reference architecture: an open-drain interface (tri1 with pull-ups and per-device drive-low controls such as a bus resolver or interface vector), a per-instance configuration object, a transaction item with address, direction, data, status and error-injection fields, a controller driver, a monitor, a protocol checker, a coverage subscriber, an agent and a top-level VIP wrapper. Support active controller mode and monitor-only mode from the same components; validate and print the configuration at start. Use a separate environment scoreboard connected to the VIP analysis port and a register model adapter that converts observed transactions. Run clean write/read/repeated-START traffic, then inject an address NACK, a data NACK and a clock stretch. Instantiate two VIPs with different configurations in one testbench and demonstrate no cross-talk in config, transactions or coverage. Deliver the source, a short architecture diagram in text/table form, and a log showing configuration dump, clean pass and error-status observations.",
          "starter": "// i2c_if with tri1 sda/scl and open-drain drive controls\\n// i2c_cfg, i2c_item, i2c_controller_driver, i2c_monitor, i2c_protocol_checker\\n// i2c_coverage, i2c_agent, i2c_vip wrapper\\n// environment scoreboard, RAL adapter and two-instance testbench",
          "expectedOutcome": "A compiling simulation with clean traffic passing against an independent monitor/scoreboard; configuration dump shows both VIP instances with distinct roles/interfaces; passive instance builds no driver/sequencer but publishes transactions and coverage; injected NACK and stretch produce expected statuses and coverage samples; modifying one instance's configuration does not affect the other; logs identify transactions with IDs and timestamps and errors are reported by the checker or scoreboard with context.",
          "solutionOutline": "Define the interface with tri1 nets and drive-low enables (or a per-driver vector reduced onto the bus) so no device can drive strong high. Implement i2c_cfg with role, address width, timing and enable flags; validate address ranges and non-zero timing; print it at start. Build transaction items with a status enum, error-injection fields and convert2string. Write the controller driver with drive_start, drive_bit, drive_stop and a transfer task that handles ACK/NACK sampling, repeated START and stretch timeout. Write the monitor using START/STOP/SCL edge detection to reconstruct bytes, ACK and transactions, publishing malformed frames with error status. Write a passive protocol checker for open-drain behavior, timing and framing rules with clear messages. Sample coverage from monitor transactions with option.per_instance=1. Build the agent conditionally: always monitor/checker/coverage; driver and sequencer only for active roles. Wrap with i2c_vip exposing cfg, agent analysis port and sequencer. In the environment create two config objects and set them at exact instance paths; connect each VIP to its own scoreboard/coverage. For error injection, have a target model or controller fault injection produce addr NACK, data NACK and stretch cycles, and check driver status/monitor item/coverage. Confirm passive instance has no driver and still publishes items. Verify no shared static state by changing one config after creation (or using different addresses/timing) and observing independent behavior.",
          "rubric": [
            {
              "criterion": "Interface, config and transaction item implement clean per-instance API with open-drain semantics and validation",
              "weight": 20
            },
            {
              "criterion": "Driver and monitor are independent, publish correct transactions, and handle clean traffic, NACK and clock stretching",
              "weight": 25
            },
            {
              "criterion": "Checker and coverage are passive, sample from observed behavior, and report errors with useful context",
              "weight": 20
            },
            {
              "criterion": "Active and monitor-only modes work from the same codebase; passive VIP builds no driver/sequencer and still publishes transactions",
              "weight": 15
            },
            {
              "criterion": "Two instances operate independently with distinct configs, scoreboards and per-instance coverage; evidence and architecture summary are complete",
              "weight": 20
            }
          ],
          "tool": "Any SystemVerilog/UVM-capable simulator; UVM 1.2 or IEEE 1800.2-compatible library"
        },
        {
          "id": "vip-architecture-lab2",
          "title": "Qualify a VIP with negative tests, mutation testing and a release report",
          "prompt": "Take the I2C VIP from Lab 1 (or an existing VIP available to you) and build a qualification suite. Include: (1) an independent reference decoder or protocol model that is not the VIP monitor; (2) positive tests covering supported address widths, roles, repeated START, stretch and timing modes; (3) negative tests that deliberately violate start/stop framing, ACK/NACK handling, data validity, clock-stretch timeout and open-drain drive rules, and verify the exact checker/property that fires; (4) at least six mutations of the VIP or its configuration (for example wrong bit order, monitor off-by-one, checker disabled, coverage sampled from driver mode, static config shared) run behind a test-only build option or controlled fault hook, with expected failing tests recorded; (5) a two-instance/scale and performance sanity run; (6) a release report with version, tested configurations, pass/fail table, mutation detection table, known limitations and changelog note. Also demonstrate one documented factory override (for example a custom target response or monitor hook) and show the base VIP still passes its regression without the override.",
          "starter": "// qualification testbench with independent reference decoder\\n// positive and negative test list\\n// mutation switches or patched copies for six faults\\n// performance and two-instance test\\n// release report template (version, matrix, results, limitations, changelog)",
          "expectedOutcome": "A qualification regression that passes clean tests against the independent oracle, fails each negative test with the expected checker and message, detects every injected mutation with the mapped test (or records an honest gap and fix), demonstrates independent multi-instance behavior and reports performance. The release report clearly separates verified configurations from untested ones and states the API version, tests run, mutation detection results and known limitations; the factory override works without modifying or breaking the base VIP regression.",
          "solutionOutline": "Write an independent reference decoder as a separate model or simple testbench process that parses pins without calling the VIP monitor, and scoreboard compare VIP observed items against it. List negative tests one per checker/property: drive SDA edge while SCL high during a data phase, drive push-pull high on SDA, omit STOP/truncate a byte, NACK an address when ACK expected, stretch beyond timeout, alter data setup/hold. For each, assert the expected checker ID/message fires and no earlier unrelated error masks it. Implement mutations behind test-only switches or patched compilation variants: swap MSB/LSB in driver, drop stop-bit check in monitor/model, disable checker, sample coverage from cfg mode instead of monitor, use a package-global config for both instances, and remove the NACK check on the last read byte. Run the qualification suite against each and record which test fails; if a mutation is missed, strengthen tests/checkers and repeat. Test factory override by subclassing a target model or monitor hook and using set_type_override_by_type or per-instance override; confirm base regression passes with override disabled and custom behavior works with it enabled. Run two VIP instances with different configs and measure simulation time and log volume at default verbosity. Assemble the release report with version, tested simulator/UVM versions, supported modes, pass/fail matrix, mutation table, performance observations, limitations and changelog. State explicitly what was not tested.",
          "rubric": [
            {
              "criterion": "Independent reference decoder/model is genuinely independent of the VIP monitor and used in qualification checks",
              "weight": 15
            },
            {
              "criterion": "Positive tests cover supported modes, roles and repeated START/stretch scenarios",
              "weight": 15
            },
            {
              "criterion": "Negative tests exercise each checker category and verify the exact expected failure with clear evidence",
              "weight": 20
            },
            {
              "criterion": "At least six mutations are executed with mapped detection results, missed mutations addressed honestly",
              "weight": 20
            },
            {
              "criterion": "Factory override, multi-instance/performance sanity and release report with limitations and API/version notes are complete",
              "weight": 30
            }
          ],
          "tool": "Any SystemVerilog/UVM-capable simulator plus scripting (for example Python or shell) to run the regression and collect results"
        }
      ],
      "examples": [
        {
          "id": "vip-architecture-ex1",
          "title": "I2C VIP interface, configuration, transaction and agent assembly",
          "language": "systemverilog",
          "compileWith": [
            "Questa",
            "Xcelium",
            "VCS"
          ],
          "runWith": "Build a UVM testbench that creates an i2c_vip, sets a per-instance i2c_cfg, connects a subscriber to the VIP analysis port and runs a clean write/read sequence with a target model.",
          "expectedOutput": "Configuration prints the resolved role, address, timing and version; active instance builds driver/sequencer; monitor publishes transaction items with IDs, timestamps and status; monitor-only configuration publishes transactions with no driver/sequencer.",
          "notes": "The code is an architecture skeleton: the full transfer task in the controller driver, monitor pin decoder and target model must be completed for a running VIP. The transaction item and configuration object are complete enough to serve as a public API template."
        },
        {
          "id": "vip-architecture-ex2",
          "title": "VIP coverage subscriber and observation-side sampling",
          "language": "systemverilog",
          "compileWith": [
            "Questa",
            "Xcelium",
            "VCS"
          ],
          "runWith": "Connect an i2c_coverage subscriber to the VIP analysis port and run transactions covering address widths, read/write directions, lengths, statuses and stretch durations.",
          "expectedOutput": "Coverage report shows per-instance covergroup hits for observed address kind, direction, length, status and stretch buckets, including cross bins; malformed or NACKed transactions sample error bins rather than being dropped.",
          "notes": "Sample covergroups only from monitor items. Keep system-level crosses in the environment's own subscriber. Ensure option.per_instance=1 and understand the regression merge policy when multiple VIP instances exist."
        }
      ],
      "references": [
        {
          "title": "IEEE Standard for SystemVerilog - Unified Hardware Design, Specification, and Verification Language",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2017,
          "clause": "Interfaces and clocking blocks, classes, assertions, functional coverage",
          "kind": "standard",
          "url": "https://ieeexplore.ieee.org/document/8299595"
        },
        {
          "title": "IEEE Standard for Universal Verification Methodology Language Reference Manual",
          "authors": [
            "IEEE"
          ],
          "publisher": "IEEE",
          "year": 2020,
          "kind": "standard"
        },
        {
          "title": "Universal Verification Methodology (UVM) Standard and User Guide Resources",
          "authors": [
            "Accellera Systems Initiative"
          ],
          "publisher": "Accellera Systems Initiative",
          "kind": "standard",
          "url": "https://www.accellera.org/downloads/standards/uvm",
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
          "title": "Verification Methodology Manual for SystemVerilog",
          "authors": [
            "Janick Bergeron",
            "Eduard Cerny",
            "Alan Hunter",
            "Andrew Nightingale"
          ],
          "publisher": "Springer",
          "year": 2006,
          "kind": "book"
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
          "url": "https://www.accellera.org/downloads/standards/uvm",
          "licence": "Accellera UVM standard resources page (linked, not quoted)",
          "accessed": "2026-12-31",
          "usage": "link"
        },
        {
          "url": "https://www.nxp.com/docs/en/user-guide/UM10204.pdf",
          "licence": "NXP UM10204 I2C-bus specification and user manual (paraphrased; cited, not reproduced)",
          "accessed": "2026-12-31",
          "usage": "paraphrase"
        }
      ],
      "version": "1.0",
      "reviewStatus": "in-review",
      "lastReviewed": "2026-12-31",
      "reviewers": [
        "SiliconVerse DV Curriculum"
      ],
      "tags": [
        "verification-ip",
        "vip",
        "uvm",
        "architecture",
        "reusability",
        "configuration",
        "factory-override",
        "monitor",
        "checker",
        "coverage",
        "qualification",
        "mutation-testing",
        "advanced"
      ]
    }
  },
];
