import type { LearningTopic } from '../types';

export const dvUvmRalTopics: LearningTopic[] = [
  {
    slug: 'register-models-ral',
    name: 'Register Models (RAL)',
    difficulty: 'advanced',
    estimatedMinutes: 36,
    summary: 'Master the UVM Register Abstraction Layer: build register/field/block models, map them through adapters, predict mirrors via explicit or auto prediction, use frontdoor and backdoor access, and run built-in register test sequences.',
    keyConcepts: [
      'uvm_reg_block / uvm_reg / uvm_reg_field',
      'access policies (RW, RO, WO, W1C, WRC...)',
      'uvm_reg_map & address mapping',
      'uvm_reg_adapter (reg2bus / bus2reg)',
      'auto-predict vs explicit predictor',
      'frontdoor vs backdoor (peek/poke)',
      'mirror / update / reset',
      'built-in reg sequences (hw_reset, bit_bash)',
    ],
    body: `## Overview

Almost every real DUT is controlled and observed through **registers**: control registers to enable blocks, configuration registers for modes and addresses, status/interrupt registers to see what happened, and counters for statistics. Writing tests that poke raw bus addresses is error-prone — an address offset change breaks every test, and nothing checks that the mirror of what software wrote matches what the DUT holds.

The **UVM Register Abstraction Layer (RAL)** gives the testbench an object model of the DUT's registers:

- Tests call \`regmodel.ctrl.write(status, value)\` or \`regmodel.ctrl.enable.get()\` instead of computing bus addresses and bit masks.
- A **mirror** tracks the value the DUT register should hold, updated by writes or by the bus monitor, and can be checked against the DUT with \`mirror(status, UVM_CHECK)\`.
- An **adapter** translates abstract register accesses into bus transactions, so the same register model works over APB, AXI-Lite, Wishbone or any custom bus.
- Built-in **register test sequences** verify reset values, bit-bash RW fields and frontdoor/backdoor consistency automatically.

~~~text
        Test / sequences
              │  regmodel.ctrl.write(status, 32'h1)
              ▼
     ┌──────────────────┐  default_map   ┌──────────────┐  reg2bus   ┌──────────────────┐
     │   uvm_reg_block  │ ─────────────▶ │ uvm_reg_map  │ ─────────▶ │ uvm_reg_adapter  │
     │  uvm_reg / field │                │ addr + rights│            │  bus2reg         │
     └──────────────────┘                └──────────────┘            └────────┬─────────┘
              ▲ mirror updated by predictor                                     │ bus item
              │                                                                 ▼
     ┌────────┴─────────┐   bus_in      ┌──────────────────────┐         ┌──────────────┐
     │ uvm_reg_predictor│ ◀──────────── │ bus monitor analysis │         │ sequencer ▶  │
     └──────────────────┘               └──────────────────────┘         │ driver ▶ DUT │
~~~

## Learning objectives

- Explain the RAL architecture and the role of block, register, field, map, adapter and predictor.
- Build a register model (by hand or from generated code) with correct field access policies, reset values and address maps.
- Write a \`uvm_reg_adapter\` for a bus protocol and connect the model to the agent's sequencer and monitor.
- Perform frontdoor and backdoor reads/writes, mirror checks, updates and reset handling.
- Choose between auto-prediction and explicit prediction and understand volatile fields.
- Run built-in RAL sequences as part of register verification.
- Avoid the classic address-mapping, prediction and backdoor mistakes.

## The RAL class hierarchy

| Class | Represents | Key APIs |
|---|---|---|
| \`uvm_reg_field\` | A bit-field inside a register (width, position, access policy, reset value) | \`configure()\`, \`get()\`, \`set()\`, \`get_mirrored_value()\`, \`predict()\` |
| \`uvm_reg\` | A register containing fields | \`configure()\`, \`build()\`, \`write()\`, \`read()\`, \`mirror()\`, \`update()\`, \`reset()\`, \`poke()\`, \`peek()\` |
| \`uvm_reg_block\` | A hierarchy of registers and sub-blocks (the register map of an IP) | \`create_map()\`, \`default_map\`, \`add_reg()\`, \`add_submap()\`, \`build()\`, \`lock_model()\`, \`reset()\` |
| \`uvm_reg_map\` | Translates register accesses to addresses and bus operations | \`add_reg()\`, \`set_sequencer()\`, \`set_auto_predict()\`, \`set_check_on_read()\` |
| \`uvm_reg_adapter\` | Converts between register operations and bus items | \`reg2bus()\`, \`bus2reg()\`, \`provides_responses\` |
| \`uvm_reg_predictor\` | Updates the mirror from observed bus traffic | \`map\`, \`adapter\`, \`bus_in\` |

Models are usually **generated** from IP-XACT, SystemRDL, CSV or a register spreadsheet using the simulator's RAL generator (\`ralgen\` for Questa, \`rtg\`/IP-XACT tools for VCS/Xcelium, or open-source \`peakrdl\`), then checked in as regular SystemVerilog classes. Hand-editing generated files is fine for simple additions, but keep the generator source as the single source of truth when registers change.

## Building the register model

### A register with fields

~~~verilog
class ctrl_reg extends uvm_reg;
  \`uvm_object_utils(ctrl_reg)

  rand uvm_reg_field enable;
  rand uvm_reg_field mode;
  rand uvm_reg_field irq_en;
       uvm_reg_field status_busy;

  function new(string name = "ctrl_reg");
    super.new(name, 32, UVM_NO_COVERAGE);        // name, width in bits, coverage
  endfunction

  virtual function void build();
    // configure(parent, size, lsb_pos, access, volatile, reset, has_reset, is_rand, individually_accessible)
    enable       = uvm_reg_field::type_id::create("enable");
    enable.configure(this,      1, 0, "RW", 0, 1'b0, 1, 1, 0);

    mode         = uvm_reg_field::type_id::create("mode");
    mode.configure(this,        2, 1, "RW", 0, 2'b00, 1, 1, 0);

    irq_en       = uvm_reg_field::type_id::create("irq_en");
    irq_en.configure(this,      1, 3, "RW", 0, 1'b0, 1, 1, 0);

    status_busy  = uvm_reg_field::type_id::create("status_busy");
    status_busy.configure(this, 1, 4, "RO", 1, 1'b0, 1, 0, 0);   // volatile RO
  endfunction
endclass
~~~

The \`configure()\` arguments for \`uvm_reg_field\` are easy to mix up — memorise them:

| # | Argument | Meaning |
|---|---|---|
| 1 | \`parent\` | The \`uvm_reg\` that owns the field |
| 2 | \`size\` | Width of the field in bits |
| 3 | \`lsb_pos\` | Bit position of the field's LSB inside the register |
| 4 | \`access\` | Access policy string: \`"RW"\`, \`"RO"\`, \`"WO"\`, \`"W1C"\`, … |
| 5 | \`volatile\` | 1 if hardware may change the value on its own (status, counters, read-to-clear) |
| 6 | \`reset\` | Reset value (as a \`uvm_reg_data_t\`) |
| 7 | \`has_reset\` | 1 if the field has a defined reset value |
| 8 | \`is_rand\` | 1 if \`reg.randomize()\` should randomise this field |
| 9 | \`individually_accessible\` | 1 if the field can be written without side effects on other fields (byte enables / separate write strobes) |

### Field access policies

The access policy tells RAL how read/write operations affect the field and the mirror. The most common policies:

| Policy | Write effect | Read effect | Typical use |
|---|---|---|---|
| \`RW\` | Updates the field | Returns current value | Control/config registers |
| \`RO\` | Ignored (no change) | Returns current value | Status, version, capability |
| \`WO\` | Updates the field | Returns 0 (reads ignored) | Kick/trigger registers |
| \`W1C\` | Writing 1 clears the bit; 0 leaves it | Returns current value | Interrupt status (write-1-to-clear) |
| \`W1S\` | Writing 1 sets the bit; 0 leaves it | Returns current value | Sticky flags / set-only bits |
| \`W1T\` | Writing 1 toggles the bit; 0 leaves it | Returns current value | Toggle controls |
| \`W0C\` | Writing 0 clears the bit; 1 leaves it | Returns current value | Active-low clear bits |
| \`W0S\` | Writing 0 sets the bit; 1 leaves it | Returns current value | Active-low set bits |
| \`W0T\` | Writing 0 toggles the bit; 1 leaves it | Returns current value | Active-low toggle controls |
| \`WRC\` | Updates the field | Read clears the field | Counter read-clear |
| \`WRS\` | Updates the field | Read sets the field | Status read-set |
| \`WC\` | Writing any value clears all bits | Returns current value | Clear-all register |
| \`WS\` | Writing any value sets all bits | Returns current value | Set-all register |
| \`WCRS\` / \`WSRC\` | Write sets/clears and read clears/sets | | Combined side-effect registers |
| \`WO1\` | Writable exactly once after reset | Returns current value | Lock/unlock keys |

Rules of thumb:

- Mark fields **volatile = 1** if hardware modifies them autonomously (status bits, counters, interrupts set by logic, read-to-clear fields). RAL will not check volatile fields during \`mirror(UVM_CHECK)\` — checks on them are unreliable and would cause false failures.
- Set **\`is_rand = 1\`** on RW/control fields you want included when the test does \`regmodel.randomize()\`; keep RO/status fields \`is_rand = 0\`.
- Set **\`individually_accessible = 1\`** only when the bus supports byte enables or per-field write strobes; otherwise writing one field via RAL must read-modify-write the whole register (RAL handles this automatically, but backdoor/predict semantics differ).

### A register block with a map

~~~verilog
class dut_reg_block extends uvm_reg_block;
  \`uvm_object_utils(dut_reg_block)

  rand ctrl_reg   ctrl;
  rand status_reg status;
  rand data_reg   data;
  rand irq_reg    irq;

  function new(string name = "dut_reg_block");
    super.new(name, UVM_NO_COVERAGE);
  endfunction

  virtual function void build();
    // create_map(name, base_addr, n_bytes (bus width), endianness, byte_addressing)
    default_map = create_map("default_map", 'h0, 4, UVM_LITTLE_ENDIAN, 1);

    ctrl = ctrl_reg::type_id::create("ctrl");
    ctrl.configure(this, null, "ctrl_reg_inst");     // parent block, regfile (null), HDL path
    ctrl.build();
    default_map.add_reg(ctrl, 'h00, "RW");

    status = status_reg::type_id::create("status");
    status.configure(this, null, "status_reg_inst");
    status.build();
    default_map.add_reg(status, 'h04, "RO");

    data = data_reg::type_id::create("data");
    data.configure(this, null, "data_reg_inst");
    data.build();
    default_map.add_reg(data, 'h08, "RW");

    irq = irq_reg::type_id::create("irq");
    irq.configure(this, null, "irq_reg_inst");
    irq.build();
    default_map.add_reg(irq, 'h0C, "RW");

    // Needed for backdoor access: HDL path of the block instance in the DUT
    add_hdl_path("tb_top.dut");
    lock_model();                                   // freeze structure after building
  endfunction
endclass
~~~

- **\`super.new(name, UVM_NO_COVERAGE)\`** — the second argument selects the coverage model for the block. \`UVM_NO_COVERAGE\` disables built-in register coverage; use \`UVM_CVR_ALL\` or specific coverage bits if you want RAL's field coverage.
- **\`create_map(name, base_addr, n_bytes, endian, byte_addressing)\`**:
  - \`n_bytes\` is the **bus width in bytes** (4 for a 32-bit APB/AXI-Lite bus, 8 for 64-bit).
  - \`base_addr\` is the base address of this map (usually 0 for a block; the parent map \`add_submap\` supplies the offset).
  - \`byte_addressing = 1\` means register offsets are byte offsets (0x00, 0x04, 0x08…) — the normal case. If 0, offsets are address units of \`n_bytes\` bytes.
  - Endianness matters when a register wider than the bus spans multiple beats; \`UVM_LITTLE_ENDIAN\` is most common.
- **\`add_reg(reg, offset, rights)\`**: \`rights\` is the map-level access (\`"RW"\`, \`"RO"\`, \`"WO"\`). A register mapped \`"RO"\` in the map cannot be written even if its fields are RW — map rights gate access from this bus.
- **\`configure(this, null, "hdl_path")\`** on each register: pass the owner block, \`null\` for regfile, and the register's HDL path **relative to the block's HDL path** for backdoor access. Use \`""\` if you build the HDL path differently.
- **\`lock_model()\`** must be called after building the block (including all sub-blocks). It finalises address maps and is required before use.
- For larger designs, split registers into sub-blocks (\`uvm_reg_block\`) and attach them with \`default_map.add_submap(subblock.default_map, 'h1000)\`. A sub-block calls \`configure(parent_block, "sub_hdl_path")\` and \`build()\`, then the parent attaches it with \`default_map.add_submap(subblock.default_map, 'h1000)\`. The parent's \`lock_model()\` locks the whole tree.

### Generated model vs hand-written

Generated models look similar but include additional metadata, field coverage, and often a \`reg_block\` that is parameterised by bus width. Typical generated usage:

~~~verilog
regmodel = dut_reg_block::type_id::create("regmodel");
regmodel.configure(null, "tb_top.dut");
regmodel.build();
regmodel.lock_model();
regmodel.reset();                                   // initialise mirror to reset values
~~~

\`regmodel.reset()\` sets the mirrored value of every field to its reset value. Call it at the start of simulation and after every DUT reset event (or the mirror will be stale and \`mirror(UVM_CHECK)\` will fail after reset).

## The adapter: bridging RAL and your bus

A \`uvm_reg_adapter\` translates between RAL's generic register operations and the bus item class your agent's sequencer/driver uses. It must implement two methods:

~~~verilog
class apb_reg_adapter extends uvm_reg_adapter;
  \`uvm_object_utils(apb_reg_adapter)

  function new(string name = "apb_reg_adapter");
    super.new(name);
    supports_byte_enable = 0;       // set to 1 only if reg2bus/your driver support byte enables
    provides_responses  = 0;        // 1 if driver returns response items via seq_item_port
  endfunction

  // RAL wants a register access -> build a bus item
  virtual function uvm_sequence_item reg2bus(const ref uvm_reg_bus_op rw);
    apb_item item = apb_item::type_id::create("item");
    item.addr  = rw.addr;
    item.data  = rw.data;
    item.write = (rw.kind == UVM_WRITE);
    item.sel   = 1'b1;
    return item;
  endfunction

  // Bus item observed/completed -> tell RAL what happened
  virtual function void bus2reg(uvm_sequence_item bus_item, ref uvm_reg_bus_op rw);
    apb_item item;
    if (!$cast(item, bus_item)) begin
      \`uvm_fatal("ADAPTER", "bus_item is not an apb_item")
      return;
    end
    rw.kind   = item.write ? UVM_WRITE : UVM_READ;
    rw.addr   = item.addr;
    rw.data   = item.data;
    rw.n_bits = $bits(item.data) * 8;     // or the register width handled by the bus item
    rw.status = item.resp == 0 ? UVM_IS_OK : UVM_NOT_OK;
  endfunction
endclass
~~~

Key points:

- **\`reg2bus\`** receives a \`uvm_reg_bus_op\` with \`kind\` (\`UVM_READ\`/\`UVM_WRITE\`), \`addr\` (the absolute bus address computed by the map), \`data\` (write data or ignored for reads), \`n_bits\` and possibly \`byte_en\`. It returns a bus sequence item ready for the agent's sequencer/driver.
- **\`bus2reg\`** converts a completed bus item back into \`rw\`: \`kind\`, \`addr\`, \`data\` (for reads, the read data!), \`status\` (\`UVM_IS_OK\`, \`UVM_NOT_OK\`, \`UVM_HAS_X\`). This is what lets RAL return read data and know whether the access succeeded.
- **\`supports_byte_enable\`** — set to 1 only if both the adapter and the bus driver handle \`byte_en\`; for registers on APB-like buses it is usually 0 and RAL writes the full register width.
- **\`provides_responses\`** — if the driver sends responses via \`item_done(rsp)\` / \`put_response(rsp)\`, set to 1 so the register map's sequencer path obtains responses and passes them to \`bus2reg\`. If the driver completes silently (no response item), leave 0 and \`bus2reg\` is applied to the original request item after the driver completes it (the driver must update \`req.data\` with read data, or the bus monitor path is used with an explicit predictor).
- **\`n_bits\`** should reflect the number of valid data bits; tools use it to mask data. Set it from the bus item's data width or the operation.
- Register wide data spans multiple bus beats automatically if a register is wider than the bus width (e.g., a 64-bit register on a 32-bit bus) — RAL issues multiple bus operations and the adapter handles each beat.

### Connecting the model to the agent

In the environment's \`build_phase\` and \`connect_phase\`:

~~~verilog
class dut_env extends uvm_env;
  \`uvm_component_utils(dut_env)

  apb_agent       apb;
  bus_agent       bus;
  dut_reg_block   regmodel;
  apb_reg_adapter adapter;
  uvm_reg_predictor #(bus_item) predictor;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    apb = apb_agent::type_id::create("apb", this);
    bus = bus_agent::type_id::create("bus", this);

    regmodel = dut_reg_block::type_id::create("regmodel");
    regmodel.build();
    regmodel.lock_model();
    regmodel.reset();

    adapter   = apb_reg_adapter::type_id::create("adapter");
    predictor = uvm_reg_predictor #(bus_item)::type_id::create("predictor", this);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);

    // Route RAL register accesses through the APB agent's sequencer + adapter
    regmodel.default_map.set_sequencer(apb.sqr, adapter);
    regmodel.default_map.set_auto_predict(0);       // explicit prediction (recommended)

    // Explicit predictor: update the mirror from monitored bus transactions
    predictor.map     = regmodel.default_map;
    predictor.adapter = adapter;
    apb.mon.ap.connect(predictor.bus_in);
  endfunction
endclass
~~~

### Auto-predict vs explicit predictor

| Mode | How the mirror updates | When to use |
|---|---|---|
| **Auto-predict** (\`set_auto_predict(1)\`, default) | Whenever RAL itself performs a write/read, the mirror is updated from the access operation | Simple testbenches where only RAL accesses the registers |
| **Explicit predictor** (\`set_auto_predict(0)\` + \`uvm_reg_predictor\`) | The bus monitor's analysis port feeds the predictor, which calls \`bus2reg\` and updates the mirror for **all** bus traffic | Real environments: firmware/CPU model or other masters also write registers; DUT updates status registers; predictions reflect what actually happened on the bus |

- With **explicit prediction**, the mirror tracks transactions generated by any master on the bus (RAL sequences, CPU model, other agents), and a read from the bus updates the mirror with the actual returned value.
- With **auto-predict only**, register writes performed directly by another master (not through RAL) leave the mirror stale — \`mirror(UVM_CHECK)\` will falsely fail.
- When using explicit prediction, call \`set_auto_predict(0)\`; leaving both on can cause double prediction or warnings.
- The predictor's \`bus_in\` is an analysis imp (\`uvm_analysis_imp #(BUSTYPE, uvm_reg_predictor#(BUSTYPE))\`); connect the **monitor's** analysis port to it, not the driver.
- \`regmodel.default_map.set_check_on_read(1)\` makes reads compare the returned value against the mirror when appropriate; useful for read-only and non-volatile fields. Some testbenches prefer explicit \`mirror(UVM_CHECK)\` points instead.

## Using the register model

### Frontdoor access

~~~verilog
uvm_status_e   status;
uvm_reg_data_t value;

// Write a whole register by name
regmodel.ctrl.write(status, 32'h0000_000B);
if (status != UVM_IS_OK) \`uvm_error("RAL", "ctrl write failed")

// Read a whole register
regmodel.ctrl.read(status, value);
if (status == UVM_IS_OK) \`uvm_info("RAL", $sformatf("ctrl = 0x%08h", value), UVM_LOW)

// Read/write individual fields (uses the register's cached/mirrored value to
// build the full register value on write when fields are not independently accessible)
void'(regmodel.ctrl.mode.set(2'b10));
regmodel.ctrl.mode.write(status, 2'b10);            // field-level write via parent reg
uvm_reg_data_t mode_val = regmodel.ctrl.mode.get();

// Mirror: read the DUT and compare with the mirror (non-volatile fields)
regmodel.ctrl.mirror(status, UVM_CHECK);
if (status != UVM_IS_OK) \`uvm_error("RAL", "ctrl mirror check failed")

// Update: write the mirror value to the DUT only if it differs (dirty mirror)
regmodel.ctrl.update(status);
~~~

- **\`write(status, value, path, map, parent, prior, extension, fname, lineno)\`** — only the first two arguments are commonly passed; \`path\` defaults to \`UVM_FRONTDOOR\`.
- **\`read(status, value, ...)\`** returns \`status\` and fills \`value\`. Reads update the mirror for non-volatile fields when prediction is enabled.
- **Field helpers**: \`field.get()\` returns the field's **mirror** value; \`field.set(value)\` updates the mirror; \`field.get_mirrored_value()\`, \`field.get_reset()\`; \`field.predict(value)\`. On a register, \`reg.get()\`, \`reg.get_mirrored_value()\`, \`reg.predict(value)\`, \`reg.get_reset()\`.
  - **\`reg.write(status, value)\`** writes the DUT and updates the mirror (desired + mirrored).
  - **\`reg.set(value)\`** only changes the desired value; call **\`reg.update(status)\`** to write it to the DUT (writes only if desired ≠ mirrored if \`update\` is used appropriately).
  - **\`reg.mirror(status, UVM_CHECK)\`** reads the DUT and compares against the mirrored value; \`UVM_CHECK\` makes mismatches report an error. Use \`UVM_NO_CHECK\` to only refresh the mirror from the DUT.
- **Volatile fields** are excluded from \`mirror(UVM_CHECK)\` comparisons (no false failures from status bits/counters changing).
- All RAL access methods consume simulation time (they send bus items through the sequencer). They are \`task\`s and must be called from tasks, not functions. You can pass \`.parent(this)\` / \`.prior(...)\` to integrate with a sequence's arbitration.
- **\`regmodel.randomize()\`** randomises registers/fields with \`is_rand=1\`; then \`regmodel.update(status)\` writes all desired values to the DUT (a common \"random register configuration\" pattern).

### Backdoor access

Backdoor access reads/writes the register's flip-flops directly through the simulator's HDL path (VPI/DPI), without using the bus:

~~~verilog
// In the block build(): add_hdl_path("tb_top.dut");
// In the register configure(): configure(this, null, "ctrl_reg_inst");
// Optionally per-field slices if the register is split across signals:
//   field.add_hdl_path_slice("ctrl_reg_inst[3:1]", 0, 3);

// Backdoor write (poke) — sets the register value directly
regmodel.ctrl.write(status, 32'h0000_0001, .path(UVM_BACKDOOR));
// Equivalent convenience: regmodel.ctrl.poke(status, 32'h0000_0001);

// Backdoor read (peek) — reads the flip-flops directly
regmodel.ctrl.read(status, value, .path(UVM_BACKDOOR));
// Equivalent convenience: regmodel.ctrl.peek(status, value);

// Mirror with backdoor path
regmodel.ctrl.mirror(status, UVM_CHECK, UVM_BACKDOOR);
~~~

- **HDL path composition**: the full path is \`{block_hdl_path, ".", reg_hdl_path}\` (and optional field slices). For \`add_hdl_path("tb_top.dut")\` at the block and \`"ctrl_reg_inst"\` at the register, the simulator looks for \`tb_top.dut.ctrl_reg_inst\` (or the matching signal handle). For multi-signal fields use \`add_hdl_path_slice(name, offset, size)\` on the register or field.
- **Backdoor bypasses the bus protocol and DUT logic side effects**: writing via backdoor does not trigger write-one-to-clear logic, FIFOs, bus handshakes or clock-domain crossing. Reads do not cause read-to-clear side effects. It is fast and useful for initialisation, forcing error states, and checking storage, but it is **not** a substitute for frontdoor verification.
- **HDL visibility limits**: backdoor requires the target signal to be accessible via VPI/DPI (avoid optimised-away nets, memory arrays need \`add_hdl_path_slice\` per element or a supported path). Some simulators need \`-debug_access+all\` or equivalent compile options. In emulation or with encrypted IP, backdoor may be unavailable.
- **Backdoor mirror behaviour**: \`mirror(status, UVM_CHECK, UVM_BACKDOOR)\` peeks and compares against the mirror — good for checking that register contents are preserved across clock gating or power domains (retention) — but remember volatile fields are still skipped.
- **When the backdoor is wrong**: if the DUT register is split into multiple signals, a field has a different reset or access logic, or the HDL path points to a different hierarchy, backdoor silently reads/writes the wrong signal (or the tool reports a path error). Verify backdoor paths with a simple read after reset before relying on them.

### Reset handling

- Call \`regmodel.reset()\` at time 0 after \`build()\`, and whenever the DUT reset is asserted during simulation (e.g., a reset sequence watcher in the env/scoreboard). This restores both desired and mirrored values to reset values and clears \"dirty\" state.
- If using an explicit predictor and the bus monitor observes reset, ensure the predictor/mirror is also reset — monitor and RAL must agree on what happened.
- Note \`reset()\` does not drive the DUT; it only updates the model's mirror/desired values. The DUT itself resets through its reset pin.

## Built-in register sequences

UVM provides sequences that automatically exercise every register in a model:

~~~verilog
class reg_hw_reset_vseq extends uvm_sequence;
  \`uvm_object_utils(reg_hw_reset_vseq)
  \`uvm_declare_p_sequencer(virtual_sequencer)

  function new(string name = "reg_hw_reset_vseq"); super.new(name); endfunction

  virtual task body();
    uvm_reg_hw_reset_seq reset_seq;
    uvm_reg_bit_bash_seq bash_seq;
    uvm_reg_access_seq   access_seq;

    // 1. Hardware reset values: reads every register and checks reset values
    reset_seq = uvm_reg_hw_reset_seq::type_id::create("reset_seq");
    reset_seq.model = p_sequencer.regmodel;
    reset_seq.start(null);

    // 2. Bit bash: walking 1s/0s on every non-RO/non-volatile field
    bash_seq = uvm_reg_bit_bash_seq::type_id::create("bash_seq");
    bash_seq.model = p_sequencer.regmodel;
    bash_seq.start(null);

    // 3. Frontdoor vs backdoor consistency (needs working HDL paths)
    access_seq = uvm_reg_access_seq::type_id::create("access_seq");
    access_seq.model = p_sequencer.regmodel;
    access_seq.start(null);
  endtask
endclass
~~~

- **\`uvm_reg_hw_reset_seq\`** reads every register with a reset value and compares against the model's reset value. Requires reset values in the model to match the RTL (and the DUT to be in reset state when run).
- **\`uvm_reg_bit_bash_seq\`** writes walking-1 and walking-0 patterns to each field and reads back: verifies RW bits store values, RO bits ignore writes, and special policies behave as declared. Volatile and RO fields are skipped or handled according to policy; fields with side effects may fail unless marked volatile/set appropriately.
- **\`uvm_reg_access_seq\`** writes via frontdoor and reads via backdoor (and vice versa) to verify the HDL paths and register storage. Needs working backdoor paths (skip if backdoor is unavailable, e.g., emulation).
- All three sequences can be started with \`start(null)\` because they use the register model's maps directly; the model must have its map sequencer set (\`set_sequencer\`).
- These sequences are smoke checks, not a replacement for functional register tests (interrupt masks, FIFO pointers, read-to-clear behaviour, CDC of register writes, reset-during-access). Combine them with directed tests for register side effects.

## Worked example: end-to-end register test

~~~verilog
class reg_smoke_vseq extends uvm_sequence;
  \`uvm_object_utils(reg_smoke_vseq)
  \`uvm_declare_p_sequencer(virtual_sequencer)

  function new(string name = "reg_smoke_vseq"); super.new(name); endfunction

  virtual task body();
    uvm_status_e   status;
    uvm_reg_data_t value;
    uvm_reg_hw_reset_seq reset_seq;

    // 1. Verify reset values first (while DUT is in reset)
    reset_seq = uvm_reg_hw_reset_seq::type_id::create("reset_seq");
    reset_seq.model = p_sequencer.regmodel;
    reset_seq.start(null);

    // 2. Configure the DUT
    p_sequencer.regmodel.ctrl.write(status, 32'h0000_0001);   // enable=1
    if (status != UVM_IS_OK) \`uvm_fatal("REG", "ctrl write failed")

    // 3. Modify a field and update only if needed
    p_sequencer.regmodel.ctrl.mode.set(2'b10);
    p_sequencer.regmodel.ctrl.update(status);

    // 4. Check mirror against DUT (non-volatile fields)
    p_sequencer.regmodel.ctrl.mirror(status, UVM_CHECK);
    if (status != UVM_IS_OK) \`uvm_error("REG", "ctrl mirror mismatch")

    // 5. Turn on an interrupt and clear it via W1C
    p_sequencer.regmodel.irq.write(status, 32'h0000_0003);    // enable bits
    p_sequencer.regmodel.irq.mirror(status, UVM_NO_CHECK);    // refresh from DUT
    p_sequencer.regmodel.irq.write(status, 32'h0000_0001);    // W1C clears bit 0

    // 6. Read status and check non-volatile capability bits
    p_sequencer.regmodel.status.read(status, value);
    if (value[7:0] !== 8'hA5) \`uvm_error("REG", $sformatf("Unexpected ID 0x%02h", value[7:0]))

    // 7. Backdoor check of a register storage element
    p_sequencer.regmodel.ctrl.peek(status, value);
    \`uvm_info("REG", $sformatf("ctrl backdoor value = 0x%08h", value), UVM_LOW)
  endtask
endclass
~~~

Add \`regmodel\` to the virtual sequencer (or fetch it via \`uvm_config_db #(dut_reg_block)::get\`) so virtual sequences can reach it.

## Common pitfalls

- **Address mapping errors** — wrong \`create_map\` bus width or byte-addressing flag, or \`add_reg\` offsets in word units instead of byte offsets (or vice versa). Symptoms: accesses land on wrong registers or bus errors. Double-check \`n_bytes\` and \`byte_addressing\` against the bus protocol and the register spec.
- **Forgetting \`lock_model()\`** — maps are not finalised; addresses may be wrong or accesses fatal.
- **Not calling \`regmodel.reset()\`** at start and after DUT reset — mirror holds stale values and \`mirror(UVM_CHECK)\` fails.
- **Volatile fields checked in mirror** — status bits, counters, interrupts set by hardware or read-to-clear fields cause false mismatches; mark them \`volatile=1\` (and exclude them from \`uvm_reg_bit_bash_seq\` concerns by using the right access policy).
- **Using auto-predict when other masters write registers** — mirror goes stale; use an explicit predictor connected to the monitor.
- **Enabling both auto-predict and an explicit predictor** — double prediction or conflicts. Choose one: \`set_auto_predict(0)\` with predictor (recommended), or auto-predict with no predictor.
- **Wrong \`bus2reg\` implementation** — read data not copied into \`rw.data\`, \`rw.kind\` inverted, \`rw.status\` never set to \`UVM_IS_OK\`, or wrong \`n_bits\` — RAL sees X/zero read data or errors on every access. Unit-test the adapter standalone with a sequence item before debugging the whole model.
- **\`provides_responses\` mismatch with the driver** — if set to 1 but the driver never sends a response item, register accesses hang; if 0 but the driver returns responses whose read data is only in the response item, read data is lost. Align adapter, driver and bus item.
- **Backdoor on side-effect registers** — bypassing write-one-to-clear or read-to-clear logic gives values that don't match frontdoor behaviour; backdoor is for storage debug, not semantics verification.
- **Register configure() argument order** — passing \`volatile\` where \`reset\` belongs (or vice versa) silently breaks reset tests; double-check each positional argument.
- **Register model in every sequence created with \`new\`** — register the block/register/field classes with factory utils even when generated, so tests can override/configure via factory where needed.
- **Running built-in sequences with wrong state** — \`uvm_reg_hw_reset_seq\` must run while the DUT is in reset state, before functional writes change registers; \`uvm_reg_access_seq\` requires valid HDL paths.

## Interview questions & answers

**Q1. What is the UVM Register Abstraction Layer and why use it?** 
A: RAL is an object model of a DUT's registers (blocks, registers, fields), with maps that translate register accesses to bus addresses and adapters that convert them to bus transactions. It lets tests read/write registers by name, keeps a mirror of register values, enables automatic reset/bit-bash register tests, and decouples tests from raw addresses and bus protocols.

**Q2. What are the roles of \`reg2bus\` and \`bus2reg\` in the adapter?** 
A: \`reg2bus\` converts a generic register operation (\`uvm_reg_bus_op\` with kind, address, data) into the agent's bus sequence item for the driver. \`bus2reg\` converts a completed bus item back into \`uvm_reg_bus_op\` (kind, address, read data, status) so RAL can return read values and update the mirror.

**Q3. What is the difference between frontdoor and backdoor register access?** 
A: Frontdoor access goes through the register map, adapter and bus agent to reach the DUT over its real bus protocol (exercises the bus and DUT write/read logic). Backdoor access uses the simulator's HDL path (VPI/DPI) to directly read or poke the register's flip-flops, bypassing the bus and any side effects. Backdoor is fast and useful for debug/init/retention checks; frontdoor is how real software accesses registers.

**Q4. What does the register predictor do and when is it needed?** 
A: \`uvm_reg_predictor\` listens to the bus monitor's transactions via its \`bus_in\` analysis imp, converts them using the adapter's \`bus2reg\`, and updates the register mirror. It is needed when other masters (CPU model, another agent, hardware updates) can access the bus outside RAL, or when you want the mirror to reflect observed bus activity. Disable auto-predict when using it to avoid double updates.

**Q5. Why are volatile fields skipped by \`mirror(UVM_CHECK)\`?** 
A: Volatile fields can change due to hardware activity at any time (status bits, counters, interrupts), so the mirrored value is not expected to equal the current DUT value. Checking them would cause false failures; tests should verify volatile fields with functional checks/assertions instead.

**Q6. How do you check reset values of all registers?** 
A: Call \`regmodel.reset()\` to set mirrors to reset values, ensure the DUT is in reset state, then run \`uvm_reg_hw_reset_seq\` with \`model = regmodel\`. It reads each register and compares against the model's reset value. Also confirm fields are configured with the right \`reset\` and \`has_reset\` flags in the model.

**Q7. What are \`mirror()\` and \`update()\` used for?** 
A: \`mirror(status, UVM_CHECK)\` reads the register from the DUT and compares it with the mirror (or refreshes the mirror with \`UVM_NO_CHECK\`). \`update(status)\` writes the desired (mirrored) value to the DUT when it differs from the hardware value — the standard way to push random or field-level desired values to the DUT.

**Q8. What happens if a register is wider than the bus?** 
A: The register map splits the access into multiple bus operations (beats), using the map's bus width and endianness to order the data. The adapter handles each beat as a normal bus item. Byte addressing and endianness in \`create_map\` must match the bus and the register's byte order in the DUT.

**Q9. Why might a backdoor access fail or return wrong values?** 
A: Wrong HDL path (block path + register/field path mismatch), signal optimised away or not visible (needs debug access/VPI), register split across multiple signals without \`add_hdl_path_slice\`, encrypted IP/emulation without backdoor support, or accessing a side-effect register whose semantics differ from the storage element.

**Q10. How do you test register fields that have W1C or WRC access policies?** 
A: Write the appropriate values through the register model and read back: for W1C write 1 to clear bits and verify the cleared value; for WRC read the register and verify the read clears it (in a following read/peek). Model the field policy accurately and avoid backdoor for these checks because backdoor bypasses the side effects. Directed sequences are needed because built-in bit-bash tests focus on storage semantics and may skip or flag special-policy fields.

## Practice tasks

1. Build a \`dut_reg_block\` with three registers (control with RW fields, status with volatile RO fields, interrupt with W1C fields) and a 4-byte APB map at base 0. Call \`lock_model()\`, set the sequencer/adapter and write/read each register in a test.
2. Write an APB adapter (\`reg2bus\`/\`bus2reg\`) for the \`apb_agent\` from the previous lessons, connect it with an explicit \`uvm_reg_predictor\` to the monitor's analysis port, and verify that a direct APB sequence write updates the RAL mirror.
3. Run \`uvm_reg_hw_reset_seq\` and \`uvm_reg_bit_bash_seq\` on the model; deliberately break a reset value in the model to see the failure report, then fix it.
4. Add HDL paths and a backdoor \`peek\`/\`poke\` check; compare with frontdoor values.
5. Add a W1C interrupt test: set interrupt via DUT stimulus (or backdoor poke), then clear by writing 1 through RAL and verify with frontdoor read.

## References & further reading

- IEEE 1800.2-2020 UVM Standard — Register Layer (Chapter 7 in the standard): \`uvm_reg_block\`, \`uvm_reg\`, \`uvm_reg_field\`, \`uvm_reg_map\`, \`uvm_reg_adapter\`, \`uvm_reg_predictor\`.
- Accellera UVM 1.2 User Guide — Chapter 7 (Register Abstraction Layer), including generated code examples.
- *UVM Register Abstraction Layer (RAL) User Guide* — Synopsys/Mentor/Siemens application notes.
- Verification Academy — \"UVM Register Layer\" course (register model, adapters, prediction, built-in sequences).
- *The UVM Primer* (Ray Salemi) — RAL introduction chapter.
- PeakRDL / SystemRDL documentation — open-source register model generation flows.
`,
  },
];
