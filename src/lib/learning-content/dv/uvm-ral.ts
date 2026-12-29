import type { LearningTopic } from '../types';

export const dvUvmRalTopics: LearningTopic[] = [
  {
    slug: 'register-models-ral',
    name: 'Register Models (RAL)',
    difficulty: 'advanced',
    estimatedMinutes: 45,
    summary: 'Build and use the UVM Register Abstraction Layer: model registers, fields and blocks with access policies and address maps, connect the model to any bus through an adapter, keep the mirror accurate with auto-prediction or an explicit predictor, use frontdoor and backdoor register operations, and run built-in register test sequences.',
    keyConcepts: [
      'Why RAL exists: a bus-independent, executable specification of the DUT register map',
      'RAL class hierarchy: uvm_reg_block, uvm_reg, uvm_reg_field, uvm_mem, uvm_reg_map, adapter, predictor',
      'Field configuration: width, LSB position, access policy, volatility, reset value, randomness and individual accessibility',
      'Block construction: configure, build, create_map, add_reg, add_submap and lock_model',
      'Desired value, mirrored value and hardware value: what set/get, write/read, mirror, update, predict and reset each change',
      'Register adapter: reg2bus and bus2reg, byte enables, response handling and multi-beat transfers',
      'Mapping the model to a sequencer; auto-prediction versus explicit prediction from a bus monitor',
      'Frontdoor versus backdoor access and HDL paths',
      'Built-in register sequences: hardware reset, bit bash and access tests',
      'Debugging address mismatches, stale mirrors, volatile fields and predictor wiring problems'
    ],
    body: `## Overview

Almost every digital block is controlled and observed through registers: control bits that enable datapaths, configuration fields that set modes and thresholds, status fields that report state, interrupt bits that software clears, counters and scratch registers. Verification needs to do three things with those registers reliably:

1. **Generate stimulus** that writes and reads registers over the real bus protocol, in the right order and with correct addresses and field positions.
2. **Predict and check** what values the registers should hold, including reset values, read-only status, write-one-to-clear behaviour, volatile fields and reserved bits.
3. **Reuse the same register knowledge** when the block moves from its native bus to another bus in a subsystem, and when tests are written by different engineers.

Hard-coding addresses and bit masks into every sequence achieves none of these goals well. The **UVM Register Abstraction Layer (RAL)** turns the register map into a set of classes and objects. A *register model* describes registers, fields, access policies, reset values and how they are laid out in address maps. A small **adapter** translates generic register operations into the transactions of whatever bus the DUT uses. With that in place, a test can write a field by name:

~~~systemverilog
regmodel.ctrl.enable.set(1'b1);
regmodel.ctrl.update(status);
regmodel.status.read(status, value);
~~~

The register model knows that \`enable\` is bit 0 of the control register at some offset in a map, that \`status\` is read-only and volatile, and which bus transaction carries the operation. When the register map changes, the model is regenerated or updated once and the tests continue to work.

~~~text
                    +------------------------------+
                    |          test / sequence     |
                    |  regmodel.ctrl.write(...)    |
                    +--------------+---------------+
                                   |
                                   v
                 +-----------------------------------+
                 |           register model          |
                 |  uvm_reg_block                    |
                 |   +-- uvm_reg (ctrl)             |
                 |   |    +-- uvm_reg_field enable   |
                 |   |    +-- uvm_reg_field mode     |
                 |   +-- uvm_reg (status)           |
                 |   +-- uvm_reg_map (addresses,    |
                 |          bus width, endianness)  |
                 +------+---------------------+------+
                        |                     |
                 frontdoor (bus)        backdoor (HDL)
                        |                     |
                        v                     v
               uvm_reg_adapter         hdl_path / peek / poke
                        |
                        v
             sequencer + driver + DUT registers
                        |
                        v
                 bus monitor ---> uvm_reg_predictor ---> mirror update
~~~

The register model is a **shadow copy** of the DUT registers, not the registers themselves. Every abstraction eventually becomes a bus transfer or an HDL access. Understanding the three values involved - the *desired* value in the model, the *mirrored* value in the model and the real hardware value in the DUT - is the single most important idea in this lesson. Most RAL bugs are really mismatches between those three.

## What you'll learn

- Explain the RAL class hierarchy and how blocks, registers, fields, memories, maps, adapters and predictors fit together.
- Declare registers and fields with correct widths, bit positions, access policies, volatility, reset values and randomness settings.
- Build a register block with one or more address maps, add registers and sub-blocks, and validate the model with \`lock_model()\`.
- Distinguish desired, mirrored and hardware values, and use \`set/get\`, \`write/read\`, \`mirror\`, \`update\`, \`predict\` and \`reset\` appropriately.
- Write a register adapter with \`reg2bus\` and \`bus2reg\` and map it to a sequencer with \`set_sequencer()\`.
- Choose between auto-prediction and explicit prediction, and wire a \`uvm_reg_predictor\` to a bus monitor so that all bus traffic updates the mirror.
- Perform frontdoor and backdoor accesses and configure HDL paths where the simulator supports them.
- Use \`uvm_reg_sequence\` helpers and built-in sequences for hardware reset, bit-bash and access testing.
- Diagnose common RAL failures: wrong addresses, wrong bus width or endianness, missing prediction, volatile compare confusion and adapter mistakes.

## Getting the most out of this lesson

Keep three layers separate in your head and in your code:

| Layer | Question it answers | Main classes / files |
|---|---|---|
| **Model** | What registers and fields exist, at what offsets, with what access policies and reset values? | \`uvm_reg_block\`, \`uvm_reg\`, \`uvm_reg_field\`, \`uvm_reg_map\` (often generated) |
| **Bus integration** | How does a register operation become a bus transaction, and which sequencer sends it? | Your \`uvm_reg_adapter\`, \`set_sequencer()\` |
| **Mirror tracking** | How does the model learn what the DUT actually contains? | \`set_auto_predict(1)\` or \`uvm_reg_predictor\` connected to the monitor |

Beginners often try to make one test class do all three jobs and then wonder why tests cannot be reused. The clean pattern is:

- Put register classes and block in a package, usually generated by a tool from IP-XACT, SystemRDL, CSV or a spreadsheet.
- Put the adapter in the environment package; it knows the bus transaction type and how to interpret its response.
- Build the model and adapter in the environment (or base test); configure the map's sequencer and predictor in \`connect_phase\`.
- Tests use the model by name; they never write raw addresses unless they are deliberately testing unmapped space or bus behaviour.

Print early. Calling \`regmodel.print()\` walks the block tree and prints registers, fields, access policies and current field values (initialised from reset values), while \`regmodel.default_map.print()\` prints the map, its endianness, sequencer and register addresses and \`regmodel.default_map.convert2string()\` returns a readable layout listing of maps and registers. If an address or field position is disputed, the printed map is the source of truth for what the bus will actually carry.

## RAL class hierarchy

### Core classes

| Class | Role | Key facts |
|---|---|---|
| \`uvm_reg_block\` | Container for registers, memories, sub-blocks and maps | Root model is a block; contains one or more \`uvm_reg_map\` objects; must be locked before use |
| \`uvm_reg\` | One register: a collection of fields at one address | Has width in bits, fields, coverage setting, HDL path; supports write/read/mirror/update/poke/peek |
| \`uvm_reg_field\` | A contiguous bit slice of a register with one access policy | Configured with size, LSB, access, volatility, reset, has_reset, is_rand, individually_accessible |
| \`uvm_mem\` | A memory array addressable by offset | Has width, depth, access, map placement; supports write/read/poke/peek |
| \`uvm_reg_map\` | Address map for a bus protocol | Has base address, bus width in bytes, endianness, byte addressing, sequencer and adapter |
| \`uvm_reg_adapter\` | Converts between \`uvm_reg_bus_op\` and your bus sequence item | Must implement \`reg2bus\` and \`bus2reg\` |
| \`uvm_reg_predictor\` | Observes bus transactions and updates the mirror | Parameterised by bus transaction type; configured with a map and adapter |
| \`uvm_reg_item\` | Internal/abstract register operation object | Represents a requested read/write; useful for custom frontdoors and callbacks |
| \`uvm_reg_sequence\` | Base sequence with convenience register tasks | Provides \`write_reg\`, \`read_reg\`, \`mirror_reg\`, \`update_reg\`, \`poke_reg\`, \`peek_reg\` |

### Composition rules

- A \`uvm_reg_block\` contains zero or more \`uvm_reg\`, \`uvm_mem\` and child \`uvm_reg_block\` instances. A block can have multiple maps (for example an APB map and an AHB map for the same registers), and a child block's map can be added to a parent's map with an offset.
- A \`uvm_reg\` contains one or more \`uvm_reg_field\` objects. Fields do not have independent addresses inside a register map; they share the register's address and are positioned by their LSB and size. Reserved bits are simply not modelled (leave gaps between fields), and reads of those bits are ignored by field operations.
- A \`uvm_reg_map\` binds registers to offsets within a bus address space. Adding a register to a map gives it an offset and optional rights; adding a child map to a parent map with an offset places the whole child address range inside the parent. The map also stores the bus width, endianness and byte-addressing mode that determine how a wide register is split into bus transfers.
- The adapter and predictor are **not** part of the generated register model. They are testbench components/objects you write because only you know your bus protocol. Keeping them separate lets the same register model be reused with APB, AHB, AXI-Lite or a custom bus.

### Address calculation

The absolute address of a register is derived from the root map base address, any submap offsets along the path, the register's offset within its map, and the bus addressing rules. After \`lock_model()\`, UVM computes and caches address information. You can query the result:

~~~systemverilog
uvm_reg_addr_t a = regmodel.default_map.get_reg_by_offset('h04).get_address();
uvm_reg_addr_t ctrl_addr = regmodel.ctrl.get_address(regmodel.default_map);
~~~

The map's \`get_reg_by_offset(offset, read)\` is what a predictor uses to turn a bus address back into the register object. It returns \`null\` if no register is mapped at that offset, which is why address mismatches make prediction silently do nothing.

## Building the register model

Register models are usually generated from a machine-readable description, but you must understand the generated code to review it, fix it and write adapters. The examples below build a small model by hand.

### A register with fields

~~~systemverilog
class ctrl_reg extends uvm_reg;
  \`uvm_object_utils(ctrl_reg)

  rand uvm_reg_field enable;
  rand uvm_reg_field mode;
  rand uvm_reg_field irq_en;
  rand uvm_reg_field soft_reset;

  function new(string name = "ctrl_reg");
    super.new(name, 32, UVM_NO_COVERAGE);
  endfunction

  virtual function void build();
    enable = uvm_reg_field::type_id::create("enable");
    enable.configure(this, 1, 0, "RW", 0, 1'b0, 1, 1, 0);

    mode = uvm_reg_field::type_id::create("mode");
    mode.configure(this, 2, 1, "RW", 0, 2'b00, 1, 1, 0);

    irq_en = uvm_reg_field::type_id::create("irq_en");
    irq_en.configure(this, 1, 3, "RW", 0, 1'b0, 1, 1, 0);

    soft_reset = uvm_reg_field::type_id::create("soft_reset");
    soft_reset.configure(this, 1, 4, "RW", 0, 1'b0, 1, 1, 0);
  endfunction
endclass
~~~

### uvm_reg_field::configure arguments

The signature is:

~~~systemverilog
function void configure(uvm_reg parent,
                        int unsigned size,
                        int unsigned lsb_pos,
                        string access,
                        bit volatile,
                        uvm_reg_data_t reset,
                        bit has_reset,
                        bit is_rand,
                        bit individually_accessible);
~~~

| Argument | Meaning | Common mistakes |
|---|---|---|
| \`parent\` | Register that owns this field | Passing null or the block; field must belong to its register |
| \`size\` | Field width in bits | Wider than the register or overlapping the next field |
| \`lsb_pos\` | Position of the field's least significant bit inside the register | Off-by-one bit positions against the specification |
| \`access\` | Access policy string such as \`"RW"\`, \`"RO"\`, \`"WO"\`, \`"W1C"\`, \`"RC"\` | Using a policy that does not match RTL; the model then predicts wrong values |
| \`volatile\` | 1 if hardware can change the field independently of software writes | Forgetting to mark status/counter/interrupt fields volatile causes false compare failures |
| \`reset\` | Reset value of the field, right-aligned in \`size\` bits | Supplying a value wider than the field or a full-register value for a narrow field |
| \`has_reset\` | 1 if the field has a defined reset value | Setting has_reset=0 for fields that do reset, so hw_reset tests skip them |
| \`is_rand\` | 1 if the field participates when the register is randomized | Leaving rand on fields that must not be randomized, or off for random config tests |
| \`individually_accessible\` | 1 if the field can be written alone without affecting sibling fields (for example via byte enables) | Setting 1 when only full-register writes are possible |

### Access policies

The access string tells the model how reads and writes affect the field. Frequently used policies:

| Policy | Read behaviour | Write behaviour | Notes |
|---|---|---|---|
| \`RW\` | Returns value | Updates field | Normal read/write storage |
| \`RO\` | Returns value | Ignored by hardware | Writing does not change the field; model should not predict a change |
| \`WO\` | Reads undefined / zero depending on spec | Updates field | Write-only control such as command triggers |
| \`W1C\` | Returns value | Writing 1 clears bits; writing 0 leaves them | Classic interrupt status clear |
| \`W1S\` | Returns value | Writing 1 sets bits; writing 0 leaves them | Software-settable flags |
| \`W0C\` | Returns value | Writing 0 clears bits; writing 1 leaves them | Active-low clear style |
| \`RC\` | Returns value then clears field | Ignored | Read-to-clear status/counter |
| \`RS\` | Returns value then sets field | Ignored | Read-to-set flag |

UVM defines the full set in the standard (including write-zero-set, write-one-toggle, write-set/clear combinations and \`NOACCESS\`). Use exactly the policy the RTL implements. A mismatch does not usually break the bus, but it makes the model's mirror diverge from hardware, producing either missed checks or a flood of false mismatches. If a field is not implemented in the DUT, model it as \`RO\` with reset 0 or omit it; do not invent access behaviours.

### Reset, randomization and coverage

- The \`reset\` and \`has_reset\` arguments of \`uvm_reg_field::configure(...)\` determine the value that \`regmodel.reset()\` and the hardware reset sequence expect. When \`has_reset\` is 0, UVM stores no reset value for the field and automatically registers a field-level \`NO_REG_HW_RESET_TEST\` exclusion; the model does not automatically observe reset pins, so call \`reset()\` when the DUT resets (or use a reset-aware testbench) or the mirror stays stale.
- \`is_rand = 1\` lets a register-level \`randomize()\` randomize that field, which is useful for random configuration sequences. UVM ignores \`is_rand\` for fields with non-writable access policies (RO, RC, W1C and similar), and volatile fields generally should not be randomized as stimulus; set \`is_rand = 0\` unless the field is a writable configuration input.
- \`UVM_NO_COVERAGE\` in the register constructor disables built-in register coverage for that register. If you use UVM register coverage, pass a coverage model and call the coverage build/sample hooks; many teams collect coverage separately in their own covergroups and keep register coverage off. Either way be deliberate, because coverage-enabled models require the coverage callbacks to be invoked.

### Register class constructor and build

- \`super.new(name, n_bits, has_coverage)\` sets the register width and coverage mode.
- \`build()\` is where fields are created and configured. It is not a UVM phase callback; the containing block calls it explicitly after \`reg.configure(this)\`. Generated models follow this pattern, and some tools put field configuration in the register constructor instead. Choose one convention and keep it consistent.
- Registers are \`uvm_object\`s, not components: no parent component, no phases, created with \`type_id::create("name")\`.

### Block, fields and map

~~~systemverilog
class status_reg extends uvm_reg;
  \`uvm_object_utils(status_reg)

  uvm_reg_field busy;
  uvm_reg_field error;
  uvm_reg_field count;

  function new(string name = "status_reg");
    super.new(name, 32, UVM_NO_COVERAGE);
  endfunction

  virtual function void build();
    busy = uvm_reg_field::type_id::create("busy");
    busy.configure(this, 1, 0, "RO", 1, 1'b0, 1, 0, 0);

    error = uvm_reg_field::type_id::create("error");
    error.configure(this, 1, 1, "W1C", 1, 1'b0, 1, 0, 0);

    count = uvm_reg_field::type_id::create("count");
    count.configure(this, 16, 8, "RO", 1, 16'h0000, 1, 0, 0);
  endfunction
endclass

class dut_reg_block extends uvm_reg_block;
  \`uvm_object_utils(dut_reg_block)

  rand ctrl_reg   ctrl;
  rand status_reg status;

  function new(string name = "dut_reg_block");
    super.new(name, UVM_NO_COVERAGE);
  endfunction

  virtual function void build();
    // 1. Create and build each register
    ctrl = ctrl_reg::type_id::create("ctrl");
    ctrl.configure(this);
    ctrl.build();

    status = status_reg::type_id::create("status");
    status.configure(this);
    status.build();

    // 2. Create the bus map: 32-bit little-endian bus, byte addressing on
    default_map = create_map("default_map", 'h0, 4, UVM_LITTLE_ENDIAN, 1);

    // 3. Place registers at offsets within the map
    default_map.add_reg(ctrl,   'h00, "RW");
    // Map rights must permit writes so the W1C error field can be cleared;
    // field policies (RO/W1C) still control each individual bit's behaviour.
    default_map.add_reg(status, 'h04, "RW");

    // 4. Lock the model: builds address map, required before use
    lock_model();
  endfunction
endclass
~~~

### create_map and address rules

\`create_map(name, base_addr, n_bytes, endian, byte_addressing = 1)\` describes the bus view:

- \`base_addr\` is the base address of this map in the parent address space (or the system address space for a root map).
- \`n_bytes\` is the bus width in **bytes** (4 for a 32-bit bus, 8 for 64-bit). It determines how a register wider than the bus is split into multiple bus operations and how addresses advance between beats.
- \`endian\` is \`UVM_LITTLE_ENDIAN\`, \`UVM_BIG_ENDIAN\`, \`UVM_LITTLE_FIFO\`, \`UVM_BIG_FIFO\` or \`UVM_NO_ENDIAN\`; it determines how a register wider than the bus is split into beats (little or big order, or all beats at the same address for the FIFO variants). \`UVM_NO_ENDIAN\` is only safe for registers that fit in one bus beat, because UVM reports an error when it must split a multi-beat access on a map with no endianness.
- \`byte_addressing = 1\` means address increments are byte-based (the norm for APB/AHB/AXI): on a 4-byte bus, consecutive memory locations and consecutive beats of a wide register are 4 apart. With \`byte_addressing = 0\`, the increment is per bus word (multiplier 1), so those addresses differ by 1. A 32-bit register offset passed to \`add_reg\` is used directly in either mode, so the multiplier matters for memory strides, multi-beat wide registers and address arithmetic around submaps; getting it wrong misplaces memory entries or the upper beats of wide registers.

\`add_reg(rg, offset, rights = "RW", unmapped = 0, frontdoor = null)\` places a register at \`offset\` in the map with optional map-level access rights. Map rights restrict the effective access policy of every field in the map: with \`rights = "RO"\`, UVM 1.2 reduces writable and W1C field policies to read-only, so writes such as interrupt clears never reach the DUT; keep \`"RW"\` on any map that must write a register and let the individual field policies describe read-only or W1C bits. \`add_submap(child_map, offset)\` places a child block's map at an offset inside the parent map. When a model contains sub-blocks, each sub-block is built and locked through the root's \`lock_model()\`, which recursively locks children and resolves addresses.

> **Quick check:** A 64-bit register sits at offset \`'h10\` on a 4-byte little-endian bus with map base address \`'h1000\`. What two bus addresses carry its beats when \`byte_addressing = 1\`, and what changes when \`byte_addressing = 0\`? What about a 32-bit register at the same offset? **Answer:** With byte addressing the 64-bit register beats are at byte addresses \`'h1010\` and \`'h1014\`. With word addressing the increment is one bus word per beat, so the addresses are \`'h1010\` and \`'h1011\`. The 32-bit register is at \`'h1010\` in both modes because its offset is used directly; \`byte_addressing\` changes the spacing of consecutive beats and memory locations, not the register's own offset.

### Model validation and introspection

After \`build()\` and \`lock_model()\`, check the model before running tests:

~~~systemverilog
// In a base test or environment build/end_of_elaboration
if (!regmodel.is_locked())
  \`uvm_fatal("RAL", "Register model was not locked")

\`uvm_info("RAL", $sformatf("CTRL  @ 0x%08h", regmodel.ctrl.get_address(regmodel.default_map)), UVM_LOW)
\`uvm_info("RAL", $sformatf("STATUS@ 0x%08h", regmodel.status.get_address(regmodel.default_map)), UVM_MEDIUM)
regmodel.print();                       // register tree: fields, access policies and values
regmodel.default_map.print();           // map endianness, sequencer and register addresses
\`uvm_info("RAL", regmodel.default_map.convert2string(), UVM_LOW)  // readable map summary
~~~

- \`lock_model()\` must be called after all registers, memories, sub-blocks and map entries have been added. Adding to a locked model produces UVM errors. After locking, the address map is final and address queries work.
- \`get_address(map)\` returns the register's absolute address in that map; \`get_offset(map)\` returns its offset within the map.
- \`get_registers(regs)\`, \`get_fields(fields)\`, \`get_blocks(blocks)\` (block-level helpers) let you iterate the model for custom checks, documentation or coverage. Built-in sequences use these internals to walk registers and fields.
- \`get_rights(map)\` and field \`get_access(map)\` report map rights and access policies, useful when debugging generated models.

## Connecting the model to a bus

### The adapter: reg2bus and bus2reg

The register model has no idea what an APB, AHB, AXI-Lite or custom bus transaction looks like. That translation is the **adapter**, a class extending \`uvm_reg_adapter\`. It contains two pure virtual methods and two configuration bits:

~~~systemverilog
class bus_reg_adapter extends uvm_reg_adapter;
  \`uvm_object_utils(bus_reg_adapter)

  function new(string name = "bus_reg_adapter");
    super.new(name);
    supports_byte_enable = 0;   // set to 1 only if your bus sequence item has byte enables
    provides_responses   = 0;   // set to 1 if driver returns a separate response item
  endfunction

  // Translate a generic register bus operation into our bus_item
  virtual function uvm_sequence_item reg2bus(const ref uvm_reg_bus_op rw);
    bus_item item = bus_item::type_id::create("item");
    item.write = (rw.kind == UVM_WRITE);
    item.addr  = rw.addr[31:0];
    item.data  = rw.data[31:0];
    item.size  = 3'd4;
    return item;
  endfunction

  // Translate the completed bus item back into a generic register bus operation
  virtual function void bus2reg(uvm_sequence_item bus_item, ref uvm_reg_bus_op rw);
    bus_item item;
    if (!$cast(item, bus_item)) begin
      \`uvm_fatal("ADAPTER", "bus2reg received an item that is not a bus_item")
      return;
    end
    rw.kind   = item.write ? UVM_WRITE : UVM_READ;
    rw.addr   = item.addr;
    rw.data   = item.data;
    rw.status = (item.resp == 2'b00) ? UVM_IS_OK : UVM_NOT_OK;
  endfunction
endclass
~~~

Key fields of \`uvm_reg_bus_op\`:

| Field | Direction | Meaning |
|---|---|---|
| \`kind\` | both | \`UVM_READ\` or \`UVM_WRITE\` |
| \`addr\` | both | Bus address of this beat (already includes map base and offsets) |
| \`data\` | both | Data for this beat; for reads the adapter must place the read data here |
| \`n_bits\` | both | Number of bits participating in this operation; relevant for wide registers and partial accesses |
| \`byte_en\` | both | Byte enables, meaningful when \`supports_byte_enable\` is 1 |
| \`status\` | bus2reg / output | \`UVM_IS_OK\`, \`UVM_NOT_OK\` or \`UVM_HAS_X\`; propagated to the caller of reg.write/read |

Adapter rules that prevent subtle failures:

- **\`reg2bus\` creates a fresh item** each call. Do not reuse a static handle across operations; the sequencer and monitor may still reference earlier items.
- **\`bus2reg\` must always fill \`kind\`, \`addr\` and \`data\`** (and \`status\` when errors are possible). The predictor also calls \`bus2reg\` on monitor transactions to learn what happened on the bus; if read data or address is missing there, prediction breaks even though model-driven writes seem to work.
- **Status propagation.** If the bus returns an error response, set \`rw.status = UVM_NOT_OK\` in \`bus2reg\`; register operations then return that status to the caller, letting tests check for failed transfers. Leaving status at \`UVM_NOT_OK\` or always marking OK hides bus errors.
- **Byte enables and partial writes.** Set \`supports_byte_enable = 1\` only if your driver and bus item actually honour \`rw.byte_en\`; otherwise set it to 0 and let UVM perform full-width writes. Incorrect byte-enable handling corrupts sibling fields when a single field is written.
- **Responses.** If the driver returns read data or status in a separate response item (for example \`item_done(rsp)\` or \`put_response(rsp)\`), set \`provides_responses = 1\`; the map then fetches the response and calls your \`bus2reg\` with that response item. With single-item completion (the driver updates \`req.data\` and the request's completion fields before calling \`item_done()\`), leave \`provides_responses = 0\` so the map calls \`bus2reg\` with the request item. Set \`parent_sequence\` as well if your driver requires bus items to be created by a particular sequence base class.
- **Multi-beat registers.** When a register is wider than the map's bus width, UVM splits the operation into multiple \`uvm_reg_bus_op\` calls at increasing (or decreasing, depending on endianness) addresses. Your adapter simply translates each beat; do not try to merge beats inside \`reg2bus\`.

### Mapping the adapter to a sequencer

Register operations need a sequencer to carry the bus items. Attach the sequencer and adapter to the map:

~~~systemverilog
class dut_env extends uvm_env;
  \`uvm_component_utils(dut_env)

  bus_agent                  agent;
  dut_reg_block              regmodel;
  bus_reg_adapter            adapter;
  uvm_reg_predictor #(bus_item) predictor;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    agent = bus_agent::type_id::create("agent", this);

    regmodel = dut_reg_block::type_id::create("regmodel");
    regmodel.build();
    // build() calls lock_model(); if it does not, lock it here explicitly

    adapter = bus_reg_adapter::type_id::create("adapter");

    predictor = uvm_reg_predictor#(bus_item)::type_id::create("predictor", this);
    predictor.map     = regmodel.default_map;
    predictor.adapter = adapter;
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);

    // Register model operations are sent through the bus agent's sequencer
    regmodel.default_map.set_sequencer(agent.sqr, adapter);

    // Explicit prediction: mirror follows what the monitor actually observes
    regmodel.default_map.set_auto_predict(0);
    agent.mon.ap.connect(predictor.bus_in);
  endfunction
endclass
~~~

- \`set_sequencer(sequencer, adapter)\` tells the map which sequencer executes register bus operations and which adapter translates them. Call it before any register access; configure it during the environment's connect phase or in the test before starting sequences. For a multi-map block, set sequencer and adapter on each map that is accessed.
- The predictor is a \`uvm_component\` (parameterised by the bus item type) with an analysis imp \`bus_in\`, and \`map\` and \`adapter\` handles. Its \`write(BUSTYPE tr)\` method runs \`adapter.bus2reg(tr, rw)\`, looks up the register with \`map.get_reg_by_offset(rw.addr)\` and calls the register's prediction method to update the mirror.
- The monitor must publish complete bus observations with the same fields the adapter expects: address, read/write kind, data (including read data) and status. For reads, the monitor must publish after the read data phase has completed, not at address phase with stale data.

### Auto-prediction versus explicit prediction

| Aspect | Auto-prediction (\`set_auto_predict(1)\`) | Explicit predictor (\`uvm_reg_predictor\`) |
|---|---|---|
| Who updates the mirror | The map immediately when a register operation initiated through the model completes | The predictor when the monitor observes the bus transaction |
| Sees bus accesses made outside the model (other masters, raw bus sequences, DMA) | No | Yes |
| Requires a monitor and predictor wired to the map and adapter | No | Yes |
| Default in UVM | Off | N/A |
| Best for | Simple block tests where every register access goes through the model and there is no other master | Real environments, multiple masters, DMA, bridges and any test where the bus is the source of truth |

With explicit prediction the mirror reflects what actually appeared on the bus, including writes from other agents, raw sequences that bypass the register model, and error responses. The cost is more wiring and the requirement that the monitor publishes accurate transactions. Do not enable auto-prediction at the same time as you connect a predictor: both mechanisms would try to update the mirror for model-generated accesses.

> **Quick check:** A test uses the model to write \`ctrl.enable = 1\`, but the RTL never sees the write because the sequence was sent through the wrong bus address. With auto-prediction enabled, what does the mirror show? What if an explicit predictor is connected instead? **Answer:** Auto-prediction marks the model mirror as updated as soon as the model's operation completes, regardless of whether the DUT register changed; the stale mirror hides the bug until a later check. With an explicit predictor, the mirror only updates from what the monitor observes. If the write went to the wrong address, the predictor either sees no mapped register at that address and does not update \`ctrl\`, or updates a different register; a subsequent mirror check on \`ctrl\` exposes the mismatch.

## Working with registers and fields

### The three values

| Value | Where it lives | Changed by |
|---|---|---|
| **Hardware value** | Actual DUT register | Bus writes, RTL activity, reset |
| **Desired value** | Register model field \`m_desired\` | \`field.set()\`, register \`set()\`, predictor/model operations, randomized register, reset |
| **Mirrored value** | Register model field \`m_mirrored\` | Prediction after writes/reads (auto or predictor), \`predict()\`, \`mirror()\`, \`reset()\` |

- \`get()\` returns the **desired** value; \`get_mirrored_value()\` returns the **mirrored** value. Beginners often call \`get()\` after a write and expect the mirror; both may be equal after a successful predicted write, but they mean different things, especially between \`set()\` and \`update()\`.
- \`set(value)\` changes only the desired value; it sends no bus traffic. \`update()\` compares desired versus mirrored and writes only the fields that differ, then prediction updates the mirror to match. This two-step pattern is useful for read-modify-write style configuration where multiple fields are changed before one bus write.
- \`write(value)\` sends a bus write and (through prediction) updates the model mirror according to the field policies. For a register with reserved bits, the model drives only modelled fields and usually leaves reserved bits at their defined reset; check generated register behaviour if reserved bits must be driven to specific values.
- \`read(value)\` sends a bus read, returns the read value and (with prediction) updates the mirrored value of fields according to their access policies. \`RC\` fields clear in the mirror after the read, matching the hardware side effect.
- \`mirror(status, check)\` performs a read and optionally compares the returned value against the current mirror. With \`UVM_CHECK\`, mismatches are reported as errors; with \`UVM_NO_CHECK\`, it simply reads and updates the mirror. Fields marked volatile or with compare disabled are excluded from checking.
- \`reset(kind)\` resets desired and mirrored values of all fields to their configured reset values (kind defaults to \`"HARD"\`). Call it when the DUT comes out of reset so the mirror matches hardware again.

### Register-level operations

~~~systemverilog
uvm_status_e   status;
uvm_reg_data_t value;

// Write full register through the bus (frontdoor default path)
regmodel.ctrl.write(status, 32'h0000_000F);
if (status != UVM_IS_OK)
  \`uvm_error("REG", "CTRL write failed")

// Read full register
regmodel.status.read(status, value);
if (status == UVM_IS_OK)
  \`uvm_info("REG", $sformatf("STATUS = 0x%08h", value), UVM_LOW)

// Read and compare against mirror, excluding volatile/compare-disabled fields
regmodel.ctrl.mirror(status, UVM_CHECK);

// Desired-value then update: writes only fields whose desired != mirrored
regmodel.ctrl.mode.set(2'b10);
regmodel.ctrl.irq_en.set(1'b1);
regmodel.ctrl.update(status);
~~~

- **Default path** is frontdoor unless the block's default path or the call's \`path\` argument says otherwise.
- **Map argument** selects which map to use when a block has several maps; zero/null uses the register's default/local map. Use the explicit map when a register is visible in more than one map.
- **Parent sequence argument** can be passed for sequencer arbitration priority and ownership; when called from a sequence, passing \`this\` lets arbitration see the calling sequence. Top-level test calls usually leave it null.
- **Prior argument** sets arbitration priority for the generated bus sequence; useful when register accesses must pre-empt other traffic.
- **Extension argument** passes a user object (for example a custom \`uvm_reg_item\` or callback context) to custom frontdoors.
- **Status** should always be checked. \`UVM_IS_OK\` means the bus operation succeeded; \`UVM_NOT_OK\` indicates a failed transfer; \`UVM_HAS_X\` indicates unknown bits were read or written.

### Field-level operations

You can read or write a field by name directly. If the field is individually accessible (byte-enable capable bus and \`individually_accessible = 1\`), UVM uses byte enables to touch only that field's bytes. Otherwise it falls back to a whole-register write: the target field receives the new value, sibling fields with RO/RC/W1C/W1S-type policies are driven with their neutral values (typically 0), normal writable siblings are driven with their mirrored values, and siblings with unconditional side-effect policies such as \`WC\` or \`WS\` raise a warning because they may be triggered accidentally. Byte enables or individual accessibility avoid those side effects.

~~~systemverilog
uvm_status_e   st;
uvm_reg_data_t rd;

regmodel.ctrl.mode.write(st, 2'b01);      // individual write or full-register fallback
regmodel.ctrl.mode.read(st, rd);          // reads and updates this field's mirror

// Desired/mirror values without bus traffic
regmodel.ctrl.mode.set(2'b11);
\`uvm_info("REG", $sformatf("desired=%0d mirrored=%0d",
          regmodel.ctrl.mode.get(), regmodel.ctrl.mode.get_mirrored_value()), UVM_LOW)
~~~

- Field writes may trigger a register read-modify-write or a byte-enabled write depending on bus capabilities and individual accessibility; the bus monitor or waveform shows exactly what went out.
- Field-level \`read()\` returns the field's value and updates the mirror for that field. For \`RC\` fields, reading clears the hardware field and the model mirror.
- Field-level \`predict(value, be, kind, path, map)\` manually updates the mirror (and desired, depending on kind) without a bus operation. Use it only when an external mechanism has changed hardware and cannot be observed through the bus, or in custom callbacks. Overusing \`predict\` hides real bus bugs.
- Register-level \`predict(value)\` does the same for all modelled fields of a register.

### Backdoor access and HDL paths

Frontdoor access goes through the bus protocol, driver and DUT bus interface; it verifies the address decode and bus logic along with the register. Backdoor access reads or writes the register directly in the RTL hierarchy, bypassing the bus. It is faster and works when clocks are stopped or the bus is broken, but it bypasses everything between the bus pins and the register.

- **HDL paths** are set with \`add_hdl_path(path, kind)\` on a block or register (or \`set_hdl_path_root(path, kind)\` on the top block) and can be overridden with \`set_hdl_path\`/\`clear_hdl_path\`. The full path combines block and register paths; the simulator's HDL backdoor access (for example VPI/DPI access or simulator-specific deposit/peek) must be supported and enabled.
- **\`poke(status, value)\` and \`peek(status, value)\`** are direct backdoor deposit/sample operations on a register or field. They do not require a map path or adapter. \`peek\` returns the value read from hardware; \`poke\` forces a value into hardware. Neither verifies bus operation, so use them for test setup, restoring state after destructive tests, or checking state when the bus is intentionally unavailable.
- **\`write(..., UVM_BACKDOOR)\` / \`read(..., UVM_BACKDOOR)\`** use the HDL path and the normal prediction flow so the mirror is updated consistently. Comparing a frontdoor write with a backdoor read (or vice versa) is a powerful register test and is what \`uvm_reg_access_seq\` automates.

~~~systemverilog
// Simple backdoor peek/poke usage (requires HDL path and simulator support)
regmodel.status.poke(status, 32'h0000_0001);
regmodel.status.peek(status, value);
~~~

- Keep backdoor usage visibly separate from frontdoor tests. A test that sets up everything with backdoor pokes and never exercises the bus cannot catch address decode, bus protocol, byte-enable or WAIT/error bugs.
- Backdoor operations are time-zero or delta operations unless your simulator's access adds timing; do not use them as a substitute for bus timing checks.

### Volatile fields, compare and check-on-read

Hardware can change volatile fields at any time: status bits, FIFOs, free-running counters, interrupt flags set by the DUT. Because the mirror cannot know when hardware changes those values, UVM treats compare specially:

- A field configured with \`volatile = 1\` defaults to compare disabled (\`UVM_NO_CHECK\`). It is still read and updated by read/mirror operations, but \`mirror(UVM_CHECK)\` does not flag a difference against the previous mirror.
- You can override compare explicitly with \`field.set_compare(UVM_CHECK)\` or \`UVM_NO_CHECK\`, and query it with \`get_compare()\`. Use \`UVM_CHECK\` on a volatile field only when the test knows the expected value at the exact sample time (for example just after clearing an interrupt).
- \`map.set_check_on_read(1)\` makes ordinary \`reg.read()\` calls automatically compare read data against the mirrored value, combining read and mirror check in one operation. It is convenient for passive register checking, but it reports mismatches on every volatile field whose mirror is stale unless compare is disabled there. Use it selectively and understand which fields are checked.

### Handling reset in the model

The model does not watch the DUT reset pin automatically. After any DUT reset - power-on, warm reset, watchdog reset - call:

~~~systemverilog
regmodel.reset();    // resets desired and mirrored values to configured "HARD" reset values
~~~

If your reset sequence is started at time zero before any register access, calling \`reset()\` once after building the model is fine because fields initialise to reset values on construction. The critical case is a mid-test reset: if hardware resets but the model mirror still holds pre-reset values, every later mirror check fails. Integrate reset awareness into your reset sequence or scoreboard callback so hardware and mirror reset together.

## Built-in register sequences and helpers

### uvm_reg_sequence convenience tasks

Sequences that manipulate registers can extend \`uvm_reg_sequence\` (a \`uvm_sequence #(uvm_reg_item)\`) instead of plain \`uvm_sequence\`. It provides tasks that wrap register operations with standard arguments and naming, including:

- \`write_reg(rg, status, value, path, map, prior, extension, fname, lineno)\`
- \`read_reg(rg, status, value, path, map, prior, extension, fname, lineno)\`
- \`mirror_reg(rg, status, check, path, map, prior, extension, fname, lineno)\`
- \`update_reg(rg, status, path, map, prior, extension, fname, lineno)\`
- \`poke_reg(rg, status, value, kind, extension, fname, lineno)\` and \`peek_reg(rg, status, value, kind, extension, fname, lineno)\`

These are thin wrappers that call the corresponding method on the register object while automatically passing \`this\` as the parent sequence (so register bus operations participate in this sequence's arbitration priority and ownership); every task also accepts optional \`extension\`, \`fname\` and \`lineno\` arguments. They are convenient inside sequences, especially when you want consistent logging, but calling \`reg.write(...)\` directly is equally valid. The class also declares a \`model\` handle, which is why the built-in register test sequences can be configured simply by assigning \`.model\`.

### Built-in sequences

UVM ships three families of register sequences that can be started against any locked model:

| Sequence | Purpose | Requirements / notes |
|---|---|---|
| \`uvm_reg_hw_reset_seq\` | After reset, reads every register through every map and compares against configured reset values | Registers/fields must have proper \`has_reset\` and reset values; volatile fields are not compared by default; blocks or registers marked \`NO_REG_TESTS\` or \`NO_REG_HW_RESET_TEST\` are skipped |
| \`uvm_reg_bit_bash_seq\` | Exercises each register by walking 1s and 0s through writable bits, checking readback and that unaffected bits do not change | Needs a working frontdoor bus; skips read-only/no-access bits; verifies access policies and field isolation |
| \`uvm_reg_access_seq\` | Checks that frontdoor and backdoor accesses agree (writes/reads via bus versus HDL paths) | Requires valid HDL backdoor paths and simulator support; useful only if both paths are implemented |
| \`uvm_mem_walk_seq\`, \`uvm_mem_access_seq\` | Memory equivalents for walking patterns and frontdoor/backdoor consistency | For \`uvm_mem\` memories in the model |

Typical use in a test:

~~~systemverilog
class reg_reset_test extends base_test;
  \`uvm_component_utils(reg_reset_test)

  function new(string name = "reg_reset_test", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual task run_phase(uvm_phase phase);
    uvm_reg_hw_reset_seq reset_seq;
    uvm_reg_bit_bash_seq bash_seq;
    uvm_report_server     svr;
    int unsigned          errors_before;

    phase.raise_objection(this);
    svr = uvm_report_server::get_server();

    // DUT has been reset by the testbench; the reset sequence also calls
    // model.reset() itself, but resetting here keeps the mirror aligned first
    env.regmodel.reset();

    errors_before = svr.get_severity_count(UVM_ERROR);
    reset_seq = uvm_reg_hw_reset_seq::type_id::create("reset_seq");
    reset_seq.model = env.regmodel;
    reset_seq.start(null);
    if (svr.get_severity_count(UVM_ERROR) != errors_before)
      \`uvm_error("REG", "Hardware reset value check reported failures")

    errors_before = svr.get_severity_count(UVM_ERROR);
    bash_seq = uvm_reg_bit_bash_seq::type_id::create("bash_seq");
    bash_seq.model = env.regmodel;
    bash_seq.start(null);
    if (svr.get_severity_count(UVM_ERROR) != errors_before)
      \`uvm_error("REG", "Bit bash check reported failures")

    phase.drop_objection(this);
  endtask
endclass
~~~

- The built-in sequences use the model's configured maps, sequencers and adapters; there is no need to pass a sequencer to \`start(null)\` for them when the map is properly configured. The hardware reset sequence calls its \`reset_blk()\` hook (empty by default; override it if you want the sequence to reset your DUT) and \`model.reset()\` before it mirrors registers, then reads every register through each map and compares non-volatile fields against reset values.
- They do **not** expose an operation \`status\` member like \`uvm_reg::read/write\` do. Failures are reported as UVM errors while the sequence body runs, so a sequence can return normally with errors already counted. Capture \`uvm_report_server::get_server().get_severity_count(UVM_ERROR)\` before and after each run (as above) or rely on the UVM report summary and check that the error count is zero.
- Exclude test-only or destructive registers (for example a register that triggers a chip-wide reset, clock-gate control or a self-clearing command register) through UVM resources in the \`REG::\` namespace: \`uvm_resource_db#(bit)::set({"REG::", reg.get_full_name()}, "NO_REG_TESTS", 1, this)\` excludes a register from all built-in tests, while \`NO_REG_HW_RESET_TEST\`, \`NO_REG_BIT_BASH_TEST\` and \`NO_REG_ACCESS_TEST\` exclude it from one specific test only. Memory equivalents use \`NO_MEM_TESTS\`, \`NO_MEM_WALK_TEST\` and \`NO_MEM_ACCESS_TEST\`. Without such exclusions a bit-bash can write arbitrary patterns to a reset-control register and reboot the DUT mid-test.
- Run these sequences early in bring-up: they quickly validate the model against RTL, catch wrong offsets, wrong access policies and missing HDL paths before complex scenarios obscure the cause.

## Worked example: model, adapter, predictor and a test sequence

The following fragments tie the pieces together for a small timer block with a control register, a period register and a status register.

~~~systemverilog
// ---- Register definitions (fields configured in build, omitted for brevity) ----
// ctrl_reg:    enable[0] RW, irq_en[1] RW, mode[2] RW, soft_reset[3] WO
// period_reg:  value[15:0] RW, prescale[23:16] RW
// status_reg:  count[15:0] RO volatile, running[16] RO volatile, irq[17] W1C volatile

class timer_reg_block extends uvm_reg_block;
  \`uvm_object_utils(timer_reg_block)
  rand ctrl_reg   ctrl;
  rand period_reg period;
  rand status_reg status;

  function new(string name = "timer_reg_block");
    super.new(name, UVM_NO_COVERAGE);
  endfunction

  virtual function void build();
    ctrl   = ctrl_reg::type_id::create("ctrl");     ctrl.configure(this);   ctrl.build();
    period = period_reg::type_id::create("period"); period.configure(this); period.build();
    status = status_reg::type_id::create("status"); status.configure(this); status.build();

    default_map = create_map("default_map", 'h4000_0000, 4, UVM_LITTLE_ENDIAN, 1);
    default_map.add_reg(ctrl,   'h00, "RW");
    default_map.add_reg(period, 'h04, "RW");
    // Keep map rights "RW": writes must reach the W1C irq bit to clear it;
    // the RO field policies on count/running still make those bits read-only
    default_map.add_reg(status, 'h08, "RW");
    lock_model();
  endfunction
endclass

// ---- A virtual sequence using the model by field name ----
class timer_basic_vseq extends uvm_sequence;
  \`uvm_object_utils(timer_basic_vseq)
  timer_reg_block regmodel;      // set by the test before start

  function new(string name = "timer_basic_vseq");
    super.new(name);
  endfunction

  virtual task body();
    uvm_status_e   st;
    uvm_reg_data_t val;

    if (regmodel == null)
      \`uvm_fatal("VSEQ", "regmodel handle not set")

    // Program period and prescaler using desired values, then one update write
    regmodel.period.value.set(16'd999);
    regmodel.period.prescale.set(8'd3);
    regmodel.period.update(st);
    if (st != UVM_IS_OK) \`uvm_error("VSEQ", "period update failed")

    // Enable the timer and interrupts
    regmodel.ctrl.enable.set(1'b1);
    regmodel.ctrl.irq_en.set(1'b1);
    regmodel.ctrl.mode.set(1'b0);
    regmodel.ctrl.update(st);
    if (st != UVM_IS_OK) \`uvm_error("VSEQ", "ctrl update failed")

    // Wait for the timer to run, then read status
    #50us;
    regmodel.status.read(st, val);
    if (st == UVM_IS_OK)
      \`uvm_info("VSEQ", $sformatf("status=0x%08h count=%0d running=%0b irq=%0b",
                val, regmodel.status.count.get(), regmodel.status.running.get(),
                regmodel.status.irq.get()), UVM_LOW)

    // Clear interrupt if set (W1C field: writing 1 clears)
    if (regmodel.status.irq.get_mirrored_value())
      regmodel.status.irq.write(st, 1'b1);

    // Final mirror check on configured registers
    regmodel.period.mirror(st, UVM_CHECK);
    regmodel.ctrl.mirror(st, UVM_CHECK);
  endtask
endclass

// ---- Test wiring ----
class timer_smoke_test extends uvm_test;
  \`uvm_component_utils(timer_smoke_test)
  timer_env env;

  function new(string name = "timer_smoke_test", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    env = timer_env::type_id::create("env", this);   // creates agent, regmodel, adapter, predictor
  endfunction

  virtual task run_phase(uvm_phase phase);
    timer_basic_vseq vseq;
    phase.raise_objection(this);
    vseq = timer_basic_vseq::type_id::create("vseq");
    vseq.regmodel = env.regmodel;
    vseq.start(null);
    #5us;
    phase.drop_objection(this);
  endtask
endclass
~~~

Why this example is structured this way:

- **The virtual sequence takes the model as a handle** rather than reaching into a global. It can be reused with any environment that exposes a compatible block, and tests can pass a model with a factory-overridden register block if needed.
- **Multiple field updates are coalesced with \`update()\`.** Setting fields changes desired values only; one \`update()\` writes them in a single bus operation where the map permits, reducing bus traffic and avoiding intermediate illegal configurations.
- **Reads update the mirror through the predictor.** After \`status.read\`, calling \`get()\` on count/running/irq returns the latest mirrored values. Because status fields are volatile, a later \`mirror(UVM_CHECK)\` on status would not flag legitimate hardware changes, while checks on \`period\` and \`ctrl\` remain meaningful.
- **The interrupt is cleared using the field's policy.** \`status.irq\` is W1C; writing 1 clears it in hardware and the model predicts the cleared value, whereas writing 0 would leave it set.
- **The predictor sees every bus read/write** because the monitor publishes the completed items into \`predictor.bus_in\`, keeping the mirror synchronised with what the DUT actually received.

## Common beginner mistakes

1. **Forgetting \`lock_model()\`.** Without locking, the block is not finalised and address maps may not be fully built; later attempts to add registers or sub-blocks after locking produce errors. Call \`lock_model()\` as the last step of the top-level block's \`build()\`, after all children, registers and map entries exist.
2. **Not calling \`reg.configure(this)\` or \`reg.build()\`.** A register created with the factory but never configured has no parent block; if \`build()\` is never called, its fields are null and accesses crash. Follow the create, configure, build sequence for every register and child block.
3. **Wrong field positions, widths or reset values.** An off-by-one LSB, a field one bit too wide or a reset value wider than the field causes overlapping fields, wrong predictions and confusing readbacks. Cross-check generated field configuration against the register specification and inspect \`regmodel.print()\`.
4. **Wrong map bus width, endianness or byte addressing.** These settings change how wide registers are split into beats and how addresses translate. A 32-bit bus declared with \`n_bytes = 1\` or word addressing mistaken for byte addressing shifts every register or reads the wrong bytes. Match \`create_map\` arguments to the actual bus protocol and interconnect decode.
5. **Not calling \`set_sequencer()\` on the correct map.** Register operations fail or hang if the map has no sequencer/adapter; in multi-map blocks each accessed map needs its own configuration. Configure it in connect_phase before tests start any register sequence.
6. **Adapter \`bus2reg\` omits fields needed by prediction.** Model-driven writes may appear to work through auto-prediction, but an explicit predictor calls \`bus2reg\` on monitor transactions. If \`addr\`, \`kind\` or \`data\` (especially read data) are not populated, prediction silently updates nothing or the wrong register.
7. **Wrong status handling in the adapter.** Leaving \`rw.status\` at a non-OK value or ignoring error responses makes every register operation look successful or failed regardless of the bus. Map bus error responses to \`UVM_NOT_OK\` and check status in sequences.
8. **Enabling auto-prediction together with a predictor.** Both mechanisms update the mirror for the same bus accesses, which can cause double prediction or unexpected mirror values. Choose auto-prediction for simple closed tests or explicit prediction when the monitor is the source of truth, not both.
9. **Confusing desired, mirrored and hardware values.** \`set()\` does not touch the bus or the mirror; \`get()\` returns desired, not mirrored; \`get_mirrored_value()\` is the model's belief about hardware, not a live read. Use \`update()\` to write desired changes, \`read()\`/\`mirror()\` to observe hardware, and \`write()\` when you want an immediate bus write and mirror update.
10. **Expecting the model to notice DUT reset automatically.** The model has no connection to the reset pin; after a mid-test reset its mirror still holds old values. Call \`regmodel.reset()\` (or field/register \`reset()\`) whenever the DUT resets.
11. **Treating volatile fields as checkable mirrors.** Hardware changes status, counters and interrupt flags independently; \`mirror(UVM_CHECK)\` on these fields will report false mismatches unless they are configured volatile (which defaults to no compare) or explicitly excluded. Do not mark truly variable hardware fields as stable just to make a check pass.
12. **Forgetting \`volatile = 1\` on status fields.** The opposite mistake: a hardware-updated field marked non-volatile keeps compare enabled, so every mirror check fails once hardware changes it.
13. **Misusing W1C/W1S policies or writing the wrong value to clear.** For a W1C interrupt bit, writing 1 clears and writing 0 leaves it set. Sequences that write 0 and expect a clear fight the hardware; the model prediction exposes this if the policy is modelled correctly. Verify the spec for every non-RW field.
14. **Setting \`is_rand = 1\` on read-only or volatile fields.** Randomized register operations may then try to randomize fields that are not stimulus inputs, producing illegal configurations or meaningless values. Enable \`is_rand\` only on writable configuration fields.
15. **Assuming field-level writes work without individual accessibility.** On a bus without byte enables or a field configured \`individually_accessible = 0\`, field writes may require a read-modify-write of the whole register. Ensure \`supports_byte_enable\` and the field flag match the hardware capability, and check whether a field write actually writes the full register.
16. **Using backdoor accesses to replace all frontdoor testing.** \`poke\`/\`peek\` bypass address decode, bus protocol, wait states and error responses. Tests built only from backdoor accesses can pass while the bus interface is completely broken. Reserve backdoor for setup, recovery or explicit frontdoor/backdoor consistency checks.
17. **Missing or wrong HDL paths.** \`poke\`/\`peek\` and \`uvm_reg_access_seq\` fail or skip registers if \`add_hdl_path\`/\`set_hdl_path_root\` do not resolve to the actual RTL hierarchy, or if the simulator's backdoor access is not enabled. Verify paths against the elaborated hierarchy; paths differ across simulation and synthesis.
18. **Running generic reset or bit-bash sequences on destructive registers.** Writing walking patterns to a soft-reset, PLL-control, clock-gate or self-clearing command register can reset or hang the DUT mid-sequence. Exclude such registers from generic sequences or customise the sequence to skip them.
19. **Leaving the model unlocked after adding a late register.** All model construction and map additions must finish before \`lock_model()\`. Adding a register or map entry to a locked block produces errors and leaves the model inconsistent.
20. **Ignoring UVM errors from built-in sequences.** A built-in sequence has no operation \`status\` member like \`uvm_reg::read/write\`; it may complete normally while having issued \`uvm_error\` messages on individual registers. Capture the UVM error count before and after the sequence (or inspect the report summary) and treat any new error as a failure.

## Practice exercises

### Exercise 1: Build a GPIO register block and adapter

Define a GPIO block with three registers: \`GPIO_CTRL\` at offset 0x00 (fields: \`enable\` bit 0 RW reset 0, \`direction\` bits [7:1] RW reset 0, \`irq_en\` bit 8 RW reset 0), \`GPIO_DATA\` at offset 0x04 (\`out\` bits [15:0] RW reset 0, \`in\` bits [31:16] RO volatile reset 0), and \`GPIO_IRQ\` at offset 0x08 (\`pending\` bits [7:0] W1C volatile reset 0). Create a 32-bit APB-like bus item already used in your testbench, write \`gpio_reg_adapter\` with \`reg2bus\` and \`bus2reg\` (mapping \`pslverr\` to status), map the block at base 0x5000_0000 on a 4-byte little-endian byte-addressed map, and print the model with \`regmodel.print()\` and the map layout with \`default_map.convert2string()\`. Then write a virtual sequence that enables the GPIO, configures direction and writes 0xA5A5 to \`out\`, using desired-value updates where multiple fields change together. Verify in simulation that the bus monitor shows the expected addresses and data.

Hint: configure every field inside each register's \`build()\` and call \`reg.configure(this); reg.build();\` in the block. Use \`get_address(default_map)\` after \`lock_model()\` to confirm offsets 0x5000_0000, 0x5000_0004 and 0x5000_0008. Remember to call \`set_sequencer(agent.sqr, adapter)\` on the map before starting the virtual sequence.

**Worked solution outline:** Each register class extends \`uvm_reg\`, calls \`super.new(name, 32, UVM_NO_COVERAGE)\` and configures fields with correct lsb, size, access, volatile, reset, has_reset, is_rand and individually_accessible values. The block creates registers, configures and builds each, calls \`create_map("default_map", 'h5000_0000, 4, UVM_LITTLE_ENDIAN, 1)\`, adds the three registers at offsets 0x00, 0x04 and 0x08, then \`lock_model()\`. The adapter reg2bus sets write from \`rw.kind == UVM_WRITE\`, copies addr and data, and sets PSLVERR-free defaults; bus2reg casts the item, sets kind/addr/data and sets status = pslverr ? UVM_NOT_OK : UVM_IS_OK. The virtual sequence sets enable, direction and irq_en, calls ctrl.update(st), sets data.out and calls data.update(st) (or write 0xA5A5 through the full register). Monitor output shows 32-bit writes to 0x5000_0000 and 0x5000_0004 with expected data; status reads at 0x5000_0008 are optional. Printed model confirms field positions and offsets.

### Exercise 2: Explicit predictor and out-of-band bus traffic

Extend Exercise 1 by adding a \`uvm_reg_predictor #(bus_item)\` in the environment. Disable auto-prediction on the map, set predictor map and adapter, and connect the bus monitor's analysis port to \`predictor.bus_in\`. In a base virtual sequence, write 0x00FF to \`GPIO_DATA.out\`, then send a raw bus write of 0x1234 to address 0x5000_0004 directly through the agent's sequencer without using the register model (a deliberately out-of-band write). Wait for the monitor to publish, then compare \`gpio.data.out.get_mirrored_value()\` before and after. Next, read \`GPIO_DATA\` through the model and check the returned value. Finally, repeat the experiment with \`set_auto_predict(1)\` and no predictor (or with predictor disconnected) and explain the difference in the mirror.

Hint: the monitor must publish completed write transactions with address, write/read direction and data. The predictor calls the adapter's \`bus2reg\` and then \`map.get_reg_by_offset\`. Confirm the raw bus item reaches the monitor by printing it in the subscriber if the mirror does not change.

**Worked solution outline:** The environment creates the predictor, sets map and adapter before connect, and connects \`agent.mon.ap.connect(predictor.bus_in)\`; auto-predict is explicitly off on the map. The model-driven write of 0x00FF updates the mirror via the predictor after the monitor observes the bus write. The raw sequence creates a bus_item with addr 0x5000_0004, write=1, data=0x1234 and starts it on the agent sequencer; no register model call is involved, but the monitor still publishes it, the predictor converts it with bus2reg, finds the GPIO_DATA register by offset and predicts out=0x1234, so the mirrored value changes to 0x1234. A subsequent model read returns 0x1234 and matches the mirror. With auto-prediction and no predictor, the model-driven write updates the mirror, but the raw bus write is invisible to the model; the mirror remains 0x00FF while hardware holds 0x1234, and a later mirror check or read exposes the discrepancy. This demonstrates why explicit prediction is preferred when other masters or raw sequences can touch registers.

### Exercise 3: Mirror, update, W1C and built-in sequences

Using the GPIO block (or a timer block with a self-clearing command register), write a test that: (a) resets the model and runs \`uvm_reg_hw_reset_seq\` to verify reset values against RTL; (b) uses \`set()\` on \`ctrl.enable\`, \`ctrl.direction\`, and \`ctrl.irq_en\` followed by a single \`update()\`, counting bus writes in the monitor to confirm one write occurred; (c) forces an interrupt pending bit with a backdoor poke (if HDL paths are available) or observes hardware setting it, then reads \`GPIO_IRQ\` and confirms the W1C bit is set in the mirror, writes 1 to clear it, reads again and confirms it is cleared (and that the model mirror follows); (d) runs \`uvm_reg_bit_bash_seq\` on the non-destructive registers and reports pass/fail. If backdoor paths are unavailable, skip the poke and explain how \`uvm_reg_access_seq\` would behave without HDL paths.

Hint: before the reset sequence, call \`regmodel.reset()\` to align the mirror with DUT reset. Exclude any self-clearing or destructive register by using a custom sequence or a block that contains only the registers you want to test. For W1C, writing 1 via the field or register updates hardware and (through prediction) clears the mirror bit; writing 0 leaves it set. Count monitor-published write transactions around the update call.

**Worked solution outline:** Reset test: after the testbench asserts and releases reset, call \`regmodel.reset()\`, record the UVM error count, create \`uvm_reg_hw_reset_seq\`, set \`.model = regmodel\` and start it on null, then confirm no new UVM errors were reported (the sequence has no status member; failures arrive as \`uvm_error\` messages); any mismatch points to wrong reset configuration or wrong field policy. Update test: record monitor write count, set all three ctrl fields, call \`ctrl.update(st)\`, then check the write count increased by exactly one for the same register address (since update coalesces differing fields into one write); verify mirror equals desired. W1C test: poke or observe \`irq.pending\` set, read GPIO_IRQ (mirror pending bits become 1), write 1 to the pending field/register, read again or check predicted mirror cleared; writing 0 on a still-set bit would leave it set, demonstrating the policy. Bit-bash: configure a block that excludes destructive registers through \`NO_REG_TESTS\` or \`NO_REG_BIT_BASH_TEST\` resources (or customise the sequence), run \`uvm_reg_bit_bash_seq\`, and compare the UVM error count before and after (plus the report summary); if HDL path is missing, explain that \`uvm_reg_access_seq\` would report skipped registers or errors for backdoor access and should only be run when paths and simulator access are verified.

## Summary

- **RAL purpose:** describe the DUT register map as reusable, bus-independent classes and let a small adapter translate abstract register operations to any bus protocol.
- **Structure:** a \`uvm_reg_block\` contains \`uvm_reg\`, \`uvm_mem\` and sub-blocks; registers contain \`uvm_reg_field\`s configured with size, LSB, access policy, volatility, reset, has_reset, is_rand and individual accessibility; \`uvm_reg_map\` binds registers to offsets, bus width, endianness, byte addressing and holds the sequencer/adapter.
- **Construction:** create registers, call \`configure(this)\` and \`build()\` for each; create maps with \`create_map(name, base_addr, n_bytes, endian, byte_addressing)\`; add registers with \`add_reg(rg, offset, rights)\` and submaps with \`add_submap\`; finish with \`lock_model()\` and verify with \`print()\`, \`convert2string()\` and address queries. Map rights of \`"RW"\` let field policies decide bit behaviour; \`"RO"\` masks even W1C fields to read-only.
- **Adapter:** extends \`uvm_reg_adapter\`; \`reg2bus\` creates a fresh bus item from \`uvm_reg_bus_op\`, \`bus2reg\` fills kind/addr/data/status from a completed bus item for both model completion and prediction. Handle byte enables and responses explicitly with \`supports_byte_enable\` and \`provides_responses\`, and map the adapter to the map's sequencer with \`set_sequencer(sqr, adapter)\`.
- **Prediction:** auto-prediction updates the mirror from model-initiated operations only and is off by default. An explicit \`uvm_reg_predictor #(BUSTYPE)\` connected to the bus monitor's analysis port calls the adapter's \`bus2reg\`, looks up the register by offset and updates the mirror for all bus traffic, including other masters and raw sequences. Do not enable both.
- **Values and operations:** desired (\`set/get\`), mirrored (\`get_mirrored_value\`, prediction) and hardware are distinct. \`write/read\` perform bus transactions; \`update\` writes only fields whose desired differs from mirrored; \`mirror(status, UVM_CHECK)\` reads and checks non-volatile/non-excluded fields; \`reset\` brings the model in sync with a DUT reset; \`predict\` manually updates the mirror when necessary.
- **Volatility and compare:** volatile fields default to compare disabled; use \`set_compare\` and map \`set_check_on_read\` deliberately. Never mark changing hardware fields non-volatile just to force checks.
- **Backdoor:** \`poke/peek\` and \`UVM_BACKDOOR\` path accesses bypass the bus via HDL paths; use them for setup, recovery or explicit frontdoor/backdoor consistency tests, not as a replacement for bus verification.
- **Built-in sequences:** \`uvm_reg_hw_reset_seq\`, \`uvm_reg_bit_bash_seq\`, \`uvm_reg_access_seq\` and memory equivalents automate standard register health checks; set \`.model\`, start on null, check for new UVM errors (there is no status member), and exclude destructive registers with \`NO_REG_TESTS\` or the test-specific resource names. \`uvm_reg_sequence\` provides convenient write/read/mirror/update/poke/peek tasks and a \`model\` handle.
- **Debugging:** print the model and map, check \`is_locked()\`, confirm address/offset and field configuration against spec, enable config/bus tracing, verify adapter \`bus2reg\` fields and predictor wiring, and keep desired/mirrored/hardware and reset state clear.

## Interview questions & answers

**Q1. What problem does the UVM register model solve?** **A:** It provides a bus-independent, executable description of the DUT's register map: registers, fields, bit positions, access policies, reset values and address maps. Tests write/read registers and fields by name; an adapter translates those operations to whatever bus protocol the DUT uses. This removes hard-coded addresses and bit masks, enables reuse across bus protocols and projects, supports automatic mirror tracking and checking, and allows generated models to stay in sync with the hardware specification.

**Q2. Explain the main RAL classes and their relationships.** **A:** \`uvm_reg_block\` is a container for registers, memories, sub-blocks and address maps. \`uvm_reg\` represents one register containing one or more \`uvm_reg_field\` objects; fields define bit positions, width, access policy, volatility and reset values. \`uvm_reg_map\` describes addresses, bus width, endianness and byte addressing, and stores the sequencer/adapter. \`uvm_mem\` models memories. \`uvm_reg_adapter\` converts between \`uvm_reg_bus_op\` and bus sequence items. \`uvm_reg_predictor\` observes bus transactions and updates the register mirror.

**Q3. What are the three values associated with a register field in RAL?** **A:** The hardware value in the DUT; the desired value in the model, changed by \`set()\` and read by \`get()\`; and the mirrored value in the model, representing what the model believes hardware holds, read by \`get_mirrored_value()\` and updated by prediction from writes/reads/mirror/predict/reset. \`update()\` compares desired to mirrored and writes only differing fields; \`mirror(UVM_CHECK)\` reads hardware and compares against the mirror excluding fields configured not to compare.

**Q4. What does \`uvm_reg_field::configure\` take and why does each argument matter?** **A:** Arguments are parent register, size, lsb_pos, access policy, volatile, reset value, has_reset, is_rand and individually_accessible. Size and lsb determine the field's bit slice; access determines read/write semantics and prediction (for example RW, RO, W1C, RC); volatile marks hardware-updated fields and defaults compare to disabled; reset and has_reset define expected reset values used by reset and hw_reset sequences; is_rand controls randomization of the field; individually_accessible indicates whether byte enables allow writing the field without affecting siblings.

**Q5. Why is \`lock_model()\` required and when should it be called?** **A:** Locking finalises the block after all registers, memories, sub-blocks and map entries have been added; it computes the address map and prevents later structural modification, which would make cached addresses inconsistent. Call it as the last step of the top-level block's \`build()\`, after all children are configured, built and added to maps. \`is_locked()\` checks the state; adding to a locked model raises UVM errors.

**Q6. How do you attach a register model to a bus?** **A:** Write a \`uvm_reg_adapter\` subclass implementing \`reg2bus\` (create a bus item from \`uvm_reg_bus_op\` kind/addr/data) and \`bus2reg\` (cast the completed bus item and fill kind/addr/data/status for the model and predictor), set \`supports_byte_enable\` and \`provides_responses\` appropriately, then call \`regmodel.default_map.set_sequencer(env.agent.sqr, adapter)\` in the environment's connect phase. For sub-maps or multiple maps, configure each map's sequencer/adapter as needed.

**Q7. Compare auto-prediction and explicit prediction.** **A:** Auto-prediction (\`set_auto_predict(1)\`, off by default) updates the mirror when operations are issued through the register model, regardless of what actually happens on the bus, and it cannot see bus traffic from raw sequences or other masters. Explicit prediction uses \`uvm_reg_predictor #(BUSTYPE)\` connected to the bus monitor's analysis port; it converts each observed transaction with the adapter's \`bus2reg\`, looks up the register by offset and updates the mirror, capturing all bus activity including out-of-band writes and errors. Explicit prediction is preferred in environments with multiple masters or raw bus traffic; do not enable both simultaneously.

**Q8. What must the adapter's \`bus2reg\` do for the predictor to work?** **A:** It must cast the bus item to the correct bus type and populate \`rw.kind\` (read/write), \`rw.addr\`, \`rw.data\` (including read data), and \`rw.status\` (UVM_IS_OK / UVM_NOT_OK / UVM_HAS_X). The predictor uses the address and kind to find the register via \`map.get_reg_by_offset\`, and data/status to predict and propagate errors. Missing address or read data causes prediction to update nothing or the wrong value even though model-issued writes may appear to work.

**Q9. Explain \`write()\`, \`update()\`, \`mirror()\`, \`set()\` and \`reset()\`.** **A:** \`set(value)\` changes only the desired value, no bus traffic. \`update(status)\` writes the register only if desired differs from mirrored, updating the bus and mirror. \`write(status, value)\` performs a bus write immediately and updates mirror through prediction. \`mirror(status, check)\` reads the register, updates the mirror and, with \`UVM_CHECK\`, compares the read value against the previous mirror excluding no-check fields. \`reset()\` sets desired and mirrored field values back to configured reset values, used to synchronise the model after a DUT reset.

**Q10. What are volatile fields and how do they affect checking?** **A:** Volatile fields are those hardware can change independently of software writes, such as status bits, counters, free-running timers and hardware-set interrupt flags. In UVM a field configured with volatile=1 defaults to compare disabled (\`UVM_NO_CHECK\`), because comparing a stale mirror against a value that hardware may legitimately have changed causes false failures. Volatile fields are still read and mirrored during reads; \`set_compare\` can override compare per field when a test knows the value at sample time. Forgetting to mark a changing field volatile causes false mismatches; marking a stable field volatile hides real bugs.

**Q11. What is the difference between frontdoor and backdoor access?** **A:** Frontdoor access performs register operations through the real bus protocol: the model's map uses the sequencer and adapter to send bus items to the driver, exercising address decode, bus handshakes, byte enables, wait states and error responses. Backdoor access reads or writes the register directly via HDL paths using \`poke/peek\` or \`UVM_BACKDOOR\` paths, bypassing the bus, which is faster and works when clocks are stopped but does not verify bus behaviour. Use backdoor for setup, recovery or explicit frontdoor/backdoor consistency tests (such as \`uvm_reg_access_seq\`).

**Q12. What do the built-in sequences \`uvm_reg_hw_reset_seq\`, \`uvm_reg_bit_bash_seq\` and \`uvm_reg_access_seq\` check?** **A:** \`uvm_reg_hw_reset_seq\` calls \`reset_blk()\` and \`model.reset()\`, reads every register through every map and compares non-volatile fields against configured reset values (volatile fields are not compared by default; blocks/registers marked \`NO_REG_TESTS\` or \`NO_REG_HW_RESET_TEST\` are skipped). \`uvm_reg_bit_bash_seq\` writes walking ones/zeros through writable fields and checks readback and isolation from other bits, validating access policies (excludable with \`NO_REG_BIT_BASH_TEST\`). \`uvm_reg_access_seq\` compares frontdoor and backdoor accesses using HDL paths, verifying both paths agree and are accessible; it requires valid HDL paths and simulator support and honours \`NO_REG_ACCESS_TEST\`. None of them exposes an operation status member: failures are reported as UVM errors, so compare the UVM error count before and after each sequence.

**Q13. How do you handle a reset that happens in the middle of a test?** **A:** The register model does not observe the DUT reset pin, so its mirror and desired values remain stale after a mid-test reset. When reset is applied and released, call \`regmodel.reset()\` (or register/field \`reset()\`) so both desired and mirrored values return to configured reset values. Ideally the testbench reset sequence or a reset callback triggers this automatically, and the predictor should not be fed stale pre-reset transactions; run a hardware reset check or explicit reads after reset to confirm alignment.

**Q14. How would you debug a register read returning wrong data or a mirror mismatch?** **A:** First print the model and map (\`regmodel.print()\`, \`default_map.convert2string()\`, \`get_address()\`) and compare field positions, offsets, map base, bus width, endianness and byte addressing against the spec. Enable bus/sequence tracing to see the actual addr/data/kind on the bus; check the adapter's \`reg2bus\`/\`bus2reg\` field mapping, byte enables and response handling. Verify sequencer/adapter setup with \`set_sequencer\` and which map is used. Check whether auto-prediction or predictor is updating the mirror and whether the monitor publishes completed transactions, especially read data. Inspect access policies and volatility/compare settings, confirm reset synchronization, and check status. Differentiate address/bus errors (wrong value on bus) from prediction errors (right data on bus, wrong mirror) by comparing monitor logs with model mirror values.

**Q15. What should be considered when a register has multiple address maps or the block contains sub-blocks?** **A:** Create each map with its own base, bus width, endianness and byte addressing, and \`add_reg\` entries to each map the register appears in. For sub-blocks, build the child block, create its map, add registers to it, then attach the child map to the parent map with \`add_submap(child_map, offset)\`; \`lock_model()\` on the root recursively locks the hierarchy and resolves addresses through submap offsets. Configure sequencer and adapter on each map actually used for access, and pass the desired map explicitly to register operations when a register is mapped more than once. Ensure sub-block register names and map offsets do not overlap unintentionally.

**Q16. What are the risks of using backdoor \`poke/peek\` heavily in tests?** **A:** Backdoor accesses bypass the bus, address decode, protocol handshakes, byte enables and error responses, so a test built mostly from pokes/peeks can pass while the DUT's bus interface, register address decoding or write semantics are broken. Backdoor paths also depend on elaborated HDL hierarchy names, which can change with synthesis, optimisations or simulator backdoor support. Use poke/peek for test setup, restoring state after destructive operations, injecting hardware-only conditions or deliberate frontdoor/backdoor comparison, and keep bus-facing verification in frontdoor tests.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide*, 2014 - register abstraction layer concepts, register model construction, adapters, prediction, frontdoor/backdoor access and built-in sequences.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference Implementation* - \`uvm_reg_block\`, \`uvm_reg\`, \`uvm_reg_field\`, \`uvm_reg_map\`, \`uvm_reg_adapter\`, \`uvm_reg_predictor\`, \`uvm_reg_sequence\` and register sequence sources.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Class Reference* - method signatures and semantics for register read/write/update/mirror/predict/poke/peek, field configure/access policies and map configuration.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - register modelling, stimulus reuse and verification architecture context.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['factory-configuration', 'uvm-agents-environment', 'uvm-sequences', 'tlm-analysis-communication'],
      outcomes: [
        'Explain the RAL class hierarchy and how register models separate register definitions, bus translation and mirror prediction',
        'Configure register fields accurately with size, LSB, access policy, volatility, reset, randomness and accessibility',
        'Build a register block with maps, registers, submaps and correct locking, and validate the model by printing and address queries',
        'Implement a register adapter with reg2bus and bus2reg, handling status, byte enables, responses and multi-beat transfers',
        'Connect the model to a sequencer and choose between auto-prediction and explicit predictor wiring from the bus monitor',
        'Distinguish desired, mirrored and hardware values and correctly use set/get, write/read, update, mirror, reset, predict, poke and peek',
        'Explain volatile field and compare semantics and use check-on-read appropriately',
        'Use built-in register sequences and uvm_reg_sequence helpers for reset, bit-bash and access checks while excluding destructive registers',
        'Diagnose common RAL issues including address mismatches, adapter mapping faults, stale mirrors and prediction wiring errors'
      ],
      glossary: [
        { term: 'Register model (RAL)', definition: 'A UVM object model describing registers, fields, access policies, reset values and address maps independently of the bus protocol.' },
        { term: 'uvm_reg_block', definition: 'A container for registers, memories, sub-blocks and maps; the root register model that is built and locked before use.' },
        { term: 'uvm_reg_field', definition: 'A contiguous bit field within a register configured with width, LSB, access policy, volatility, reset value, randomness and individual accessibility.' },
        { term: 'uvm_reg_map', definition: 'An address map object defining base address, bus width, endianness and byte addressing, and binding registers to offsets along with sequencer and adapter.' },
        { term: 'Register adapter', definition: 'A uvm_reg_adapter subclass translating uvm_reg_bus_op operations to bus sequence items (reg2bus) and converting completed bus items back (bus2reg).' },
        { term: 'Desired value', definition: 'The value software wants a field to hold in the model, modified by set() and returned by get(); it is not automatically written to hardware.' },
        { term: 'Mirrored value', definition: 'The model’s belief about the hardware field value, updated by prediction from bus operations, mirror/read, predict or reset, and read with get_mirrored_value().' },
        { term: 'Auto-prediction', definition: 'A map mode (off by default) where the model updates the mirror immediately when register operations are issued through the model, without observing the bus.' },
        { term: 'uvm_reg_predictor', definition: 'A component connected to the bus monitor that converts observed bus transactions with the adapter and updates the register model mirror for all bus traffic.' },
        { term: 'Frontdoor access', definition: 'Register read/write operations performed through the bus protocol using the map sequencer and adapter, exercising the DUT bus interface.' },
        { term: 'Backdoor access', definition: 'Direct HDL-path access to register storage via poke/peek or UVM_BACKDOOR paths, bypassing the bus for speed or recovery.' },
        { term: 'Volatile field', definition: 'A field hardware can change independently of software writes; it defaults to compare disabled so mirror checks do not report false mismatches.' },
        { term: 'W1C field', definition: 'A write-one-to-clear field: writing 1 clears the bit and writing 0 leaves it unchanged, commonly used for interrupt status.' }
      ],
      quiz: [
        {
          id: 'register-models-ral-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which method finalises a register block after all registers, sub-blocks and map entries have been added, computing the address map and making it ready for use?',
          options: ['build()', 'configure()', 'lock_model()', 'set_sequencer()'],
          answer: 2,
          explanation: 'lock_model() recursively locks the block hierarchy and finalises the address map. build() constructs registers and maps, configure() attaches an object to its parent, and set_sequencer() associates a map with a bus sequencer and adapter.'
        },
        {
          id: 'register-models-ral-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A register field currently has desired value 1 and mirrored value 0. Which operation writes the field to hardware and brings the mirror to 1, while writing nothing if desired already equals mirrored?',
          options: ['set(1)', 'update(status)', 'get_mirrored_value()', 'reset()'],
          answer: 1,
          explanation: 'update() compares each field’s desired value with its mirrored value, writes only fields that differ, and updates the mirror through prediction. set() changes only the desired value; get_mirrored_value() reads the mirror; reset() restores reset values.'
        },
        {
          id: 'register-models-ral-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A testbench needs the register mirror to stay accurate when a DMA engine and raw bus sequences write DUT registers without using the register model. Which configuration achieves this?',
          options: [
            'Enable set_auto_predict(1) on the map; auto-prediction observes all bus traffic including other masters',
            'Disable auto-prediction and connect a uvm_reg_predictor to the bus monitor analysis port, configured with the map and adapter',
            'Call regmodel.reset() after every register access',
            'Use backdoor poke/peek operations for all register writes'
          ],
          answer: 1,
          explanation: 'Auto-prediction only updates the mirror for operations initiated through the register model and cannot see other bus traffic. An explicit predictor connected to the monitor observes all completed bus transactions, converts them with the adapter and updates the mirror by address lookup. Do not combine both mechanisms.'
        },
        {
          id: 'register-models-ral-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A field configured with volatile = 1 defaults to compare disabled (UVM_NO_CHECK), so mirror(UVM_CHECK) does not report mismatches on it unless compare is explicitly overridden.',
          answer: 'True',
          explanation: 'Volatile fields can change independently in hardware, so UVM disables compare by default for them to avoid false failures. The field is still read and updated by read/mirror operations; set_compare(UVM_CHECK) can override the behaviour when appropriate.'
        },
        {
          id: 'register-models-ral-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Describe how to build a register block, connect it to a bus with an adapter and predictor, and use it in a test to configure two fields and check a readback. Include the key methods and explain the difference between frontdoor and backdoor access.',
          answer: 'Build each register class extending uvm_reg with fields created and configured in build() using uvm_reg_field::configure(parent, size, lsb, access, volatile, reset, has_reset, is_rand, individually_accessible). In the block build(), create each register, call reg.configure(this) and reg.build(), create the map with create_map(name, base, n_bytes, endian, byte_addressing), add registers with default_map.add_reg(reg, offset, rights), and finish with lock_model(). Write a bus adapter extending uvm_reg_adapter implementing reg2bus to create bus items from rw.kind/addr/data and bus2reg to populate kind/addr/data/status from completed items; set supports_byte_enable and provides_responses as needed. In the environment connect_phase call regmodel.default_map.set_sequencer(agent.sqr, adapter); for explicit prediction set_auto_predict(0), create uvm_reg_predictor#(bus_item), set predictor.map=default_map and predictor.adapter=adapter, and connect agent.mon.ap to predictor.bus_in. In a test or virtual sequence, set fields with reg.field.set(value) and call reg.update(status) (or reg.write(status, value)), read with reg.read(status, value) or reg.mirror(status, UVM_CHECK), and check status/UVM errors. Frontdoor accesses go through the map’s sequencer, adapter, driver and bus protocol and verify bus behaviour; backdoor accesses use poke/peek or UVM_BACKDOOR with HDL paths to access register storage directly, bypassing the bus, useful for setup/recovery or frontdoor/backdoor consistency checks such as uvm_reg_access_seq.',
          explanation: 'Covers block/field construction, lock_model, map creation and add_reg, adapter reg2bus/bus2reg, set_sequencer, explicit predictor wiring, register operations and frontdoor/backdoor distinction.'
        }
      ],
      labs: [
        {
          id: 'register-models-ral-lab1',
          title: 'GPIO register block, adapter, predictor and register smoke sequence',
          prompt: 'Define a 32-bit GPIO block with GPIO_CTRL at offset 0x00 (enable bit 0 RW reset 0, direction bits [7:1] RW reset 0, irq_en bit 8 RW reset 0), GPIO_DATA at 0x04 (out [15:0] RW reset 0, in [31:16] RO volatile reset 0), and GPIO_IRQ at 0x08 (pending [7:0] W1C volatile reset 0). Build the block with a 4-byte little-endian byte-addressed map based at 0x5000_0000 and lock it. Implement bus_reg_adapter for the existing bus_item and wire the map to a bus agent sequencer. Add a uvm_reg_predictor#(bus_item) connected to the monitor with auto-prediction disabled. Write a virtual sequence that sets enable, direction and irq_en with desired values and a single ctrl.update(), writes data.out, reads data and irq, prints addresses from get_address() and finishes with mirror checks on ctrl and data.out. Verify bus addresses/data in logs and show the printed model/map.',
          expectedOutcome: 'Model prints correct field policies, reset values and offsets; ctrl.update generates one 32-bit bus write to 0x5000_0000 with correct field values; data update/write targets 0x5000_0004; monitor shows expected items; predictor updates mirror for every observed transaction; mirror checks on non-volatile configured fields pass; read of data returns in/out values with read data accounted correctly in bus2reg.',
          solutionOutline: 'Create ctrl_reg, data_reg and irq_reg classes with fields configured in build(); create gpio_reg_block that creates/configures/builds registers, creates default_map with base 0x5000_0000 and n_bytes=4, adds registers at 0x00/0x04/0x08, calls lock_model(). Adapter reg2bus maps kind to write, copies addr/data, sets size; bus2reg casts to bus_item, sets kind/addr/data and status from response. Env builds agent, model, adapter and predictor, sets predictor.map/adapter, and in connect calls set_sequencer(agent.sqr, adapter), set_auto_predict(0), and connects monitor ap to predictor.bus_in. Sequence sets ctrl fields and calls update, writes 0xA5A5 to data.out via set/update or write, reads data/irq, and calls mirror on ctrl/data.out (data.in is volatile so not compared). Print model and map in test build/start_of_simulation.',
          rubric: [
            { criterion: 'Registers and fields correctly configured with widths, LSBs, access policies, volatility and reset values', weight: 20 },
            { criterion: 'Block built and locked with correct map parameters and register offsets', weight: 15 },
            { criterion: 'Adapter reg2bus and bus2reg correctly handle kind, addr, data, status and item creation', weight: 20 },
            { criterion: 'Map sequencer/adapter and explicit predictor wired correctly with auto-predict disabled', weight: 20 },
            { criterion: 'Sequence performs field updates, reads, mirror checks and prints addresses/model; results correct', weight: 25 }
          ],
          tool: 'Any IEEE 1800-2017 simulator with UVM 1.2 library'
        },
        {
          id: 'register-models-ral-lab2',
          title: 'Out-of-band traffic, mirror/update semantics, W1C and built-in register sequences',
          prompt: 'Using the GPIO block from Lab 1, build a test that verifies: (a) uvm_reg_hw_reset_seq against DUT reset values after calling regmodel.reset(); (b) set() versus update() by changing multiple ctrl fields and confirming one update write occurs; (c) out-of-band write of 0x1234 to 0x5000_0004 through a raw bus sequence bypassing the model, then showing the predictor mirror changes while an auto-prediction-only variant misses it; (d) mirror(UVM_CHECK) on a field after forcing a hardware change versus volatile field compare behaviour; (e) W1C clearing via GPIO_IRQ.pending by writing 1, and that writing 0 leaves a set bit set; (f) uvm_reg_bit_bash_seq on a non-destructive block or with destructive registers excluded. If HDL backdoor paths are available, also run uvm_reg_access_seq or poke/peek checks; otherwise describe the skip/error behaviour.',
          expectedOutcome: 'Reset sequence reports pass with no errors; update coalesces multiple field changes into one bus write; explicit predictor mirror follows the raw out-of-band write (0x1234) while auto-prediction does not; volatile status/data.in fields do not cause false mirror failures; W1C write-1 clears mirror/hardware pending bits and write-0 leaves them set; bit-bash reports no new UVM errors for accessible non-destructive registers and is appropriately skipped/excluded otherwise; UVM error counts captured before and after each built-in sequence are inspected.',
          solutionOutline: 'Run simulation with reset deassertion, call regmodel.reset(), capture UVM error count, create uvm_reg_hw_reset_seq, set model, start(null), and verify the error count did not increase (built-in sequences report failures through uvm_error, not a status member); log the report summary. Count monitor-published writes, set three ctrl fields with set(), call update(), confirm count increments by one and mirror equals desired. For out-of-band test create a raw bus_item with addr 0x5000_0004, write=1, data=0x1234 and start it via a simple sequence on agent.sqr; wait for monitor/predictor to process, inspect data.out.get_mirrored_value(); run the same scenario with predictor disconnected and auto-predict enabled to show mirror stays stale. For W1C, set pending via poke (if available) or hardware mechanism, read GPIO_IRQ to sync, write pending=1 and read/check cleared; test writing 0 on a set pending bit leaves it set. For bit-bash, use a block excluding any destructive regs (NO_REG_TESTS or NO_REG_BIT_BASH_TEST resources) or customise the sequence, set model, start(null), and compare the UVM error count before and after. Backdoor access sequence requires valid HDL paths; absent paths will report errors/skips explaining the requirement.',
          rubric: [
            { criterion: 'Reset sequence and regmodel.reset() alignment verified with UVM error-count checks before and after the run', weight: 15 },
            { criterion: 'set/update desired-versus-mirrored semantics demonstrated with single bus write evidence', weight: 15 },
            { criterion: 'Explicit predictor versus auto-prediction demonstrated using raw out-of-band bus write', weight: 20 },
            { criterion: 'Volatile field compare behaviour and W1C write-1/write-0 semantics verified', weight: 20 },
            { criterion: 'Bit-bash (and optional access/frontdoor-backdoor) sequence run with destructive register handling and result inspection', weight: 20 },
            { criterion: 'Printed model/map and logs clearly explain observed mirror and bus behaviour', weight: 10 }
          ],
          tool: 'Any IEEE 1800-2017 simulator with UVM 1.2 library'
        }
      ],
      examples: [
        {
          id: 'register-models-ral-ex1',
          title: 'Complete RAL integration: block, adapter, explicit predictor and virtual sequence using field updates and mirror checks',
          language: 'uvm',
          notes: 'Illustrates a timer register block with ctrl, period and status registers, a bus adapter translating to a bus_item, environment wiring of set_sequencer and uvm_reg_predictor, and a sequence that programs fields with update(), reads status, clears W1C interrupt and mirrors configured registers. Compile with the interface, bus agent, driver and top module that sets the virtual interface before run_test().',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Model and map print offsets 0x4000_0000/0x04/0x08; period and ctrl update writes appear on the bus with correct addresses/data; status read returns hardware values and updates mirror via predictor; W1C irq clears on write of 1; final mirror checks on period and ctrl pass with zero mismatches and expected UVM summary.'
        }
      ],
      references: [
        { title: 'Universal Verification Methodology (UVM) 1.2 User Guide', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Reference Implementation', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'Universal Verification Methodology (UVM) 1.2 Class Reference', authors: ['Accellera'], publisher: 'Accellera', year: 2014, kind: 'standard', url: 'https://www.accellera.org/downloads/standards/uvm' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' }
      ],
      sources: [
        { url: 'https://www.accellera.org/downloads/standards/uvm', licence: 'Accellera UVM standard download page (cited only)', accessed: '2026-12-29', usage: 'link' },
        { url: 'https://ieeexplore.ieee.org/document/8299595', licence: 'IEEE 1800-2017 standard (paraphrased, cited only)', accessed: '2026-12-29', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-29',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['uvm', 'ral', 'register-model', 'uvm_reg_block', 'uvm_reg', 'uvm_reg_field', 'uvm_reg_map', 'adapter', 'predictor', 'mirror', 'backdoor']
    }
  },
];
