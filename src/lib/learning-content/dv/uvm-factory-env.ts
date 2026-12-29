import type { LearningTopic } from '../types';

export const dvUvmFactoryEnvTopics: LearningTopic[] = [
  {
    slug: 'factory-configuration',
    name: 'Factory & Configuration',
    difficulty: 'intermediate',
    estimatedMinutes: 40,
    summary: 'Customise a UVM testbench without editing reusable code: factory registration, type and instance overrides by type and by name, create-by-name, and flexible configuration with uvm_config_db, wildcards, precedence rules and configuration objects.',
    keyConcepts: [
      'Why the factory and configuration database exist: customising tests without editing reusable components',
      'Registration macros for components, objects and parameterised classes; what type_id and get_type() provide',
      'type_id::create() versus new() and what happens when tests bypass the factory',
      'Type overrides, instance overrides, wildcard paths, replace semantics and override precedence/lookup order',
      'Creating objects and components by name and handling unknown-type failures',
      'uvm_config_db set/get mechanics: context, relative paths, exact field names and exact type parameters',
      'Build-phase precedence by hierarchy depth, same-level last-write-wins and runtime updates',
      'Passing virtual interfaces from modules and passing configuration objects between test, env and agents',
      'Debugging overrides and configuration lookups with factory print, topology print and config DB tracing'
    ],
    body: `## Overview

A reusable UVM testbench must be customisable **without editing the reusable code**. Two mechanisms make that possible:

- **The factory** decides *which class* is constructed when a component or object is created. A test can replace a driver, monitor, transaction, sequence or env with a derived class for one test, one instance, or an entire regression.
- **The configuration database (\`uvm_config_db\`)** passes settings to components that do not yet exist when the test starts: virtual interfaces, active/passive mode, configuration knobs and configuration objects. Components pull their settings in \`build_phase\` before creating children.

Think of every reusable component as answering two questions during construction: *what class am I actually building?* (factory) and *what settings should I use?* (config DB). Keeping both external to the component is what lets the same agent run active in one environment, passive in another, with error injection in a third test, without a single edit to the agent source.

~~~text
   test build_phase
     |
     +-- factory:  bus_driver ----replace----> error_driver      (instance override)
     |             bus_monitor ---replace----> trace_monitor     (type override)
     |
     +-- config_db: set(this, "env.agent*", "cfg", agent_cfg)
                          |
                          v
                  agent build_phase: get(this, "", "cfg", cfg) -> is_active, has_coverage
                  top module set:    get(this, "", "vif", vif) -> virtual interface
~~~

## What you'll learn

- Register \`uvm_component\`, \`uvm_object\` and parameterised classes with the factory and explain what \`type_id::create()\` does differently from \`new()\`.
- Apply type overrides and instance overrides by type and by name, including wildcard instance paths, and predict which override wins.
- Create objects and components by name at runtime and handle unknown-type failures safely.
- Use \`uvm_config_db\` correctly for virtual interfaces, enums, scalars, strings and configuration object handles.
- Reason precisely about configuration precedence and timing: build-phase hierarchy depth, last-write-wins at the same level and runtime updates.
- Pass virtual interfaces from a top-level module and configuration objects from a test down to agents and sub-components.
- Debug factory overrides and missing configuration with \`print()\`, \`print_topology()\` and configuration tracing.

## Getting the most out of this lesson

Keep two mental models separate and both become simple:

1. **Factory = substitution.** Every \`create()\` call passes a requested type, an instance name and a parent path. The factory looks up whether an instance override or a type override matches and constructs the winning type. If you use \`new\`, none of this happens.
2. **Config DB = a scoped read-only-looking bag of typed values.** A setting has a scope pattern, an exact field name and a type. A getter supplies its own full instance path and asks for the same field name and type; the highest-precedence match wins.

Most bugs in these areas are simple mismatches: a path that does not match because the top prefix (\`uvm_test_top\`) was forgotten, a type parameter that differs between set and get, a field name typo, or an override registered after the component was already created. Print the actual full path (\`get_full_name()\`), print the factory, and turn on configuration tracing before guessing.

## Factory fundamentals

### Registration macros

Only classes registered with the factory can participate in overrides and name-based creation. The macros insert a registry type and static helpers inside the class body:

| Macro | Use for | Key facilities |
|---|---|---|
| \`uvm_component_utils(T)\` | \`uvm_component\` subclasses (tests, envs, agents, drivers, monitors, sequencers) | \`type_id\`, \`get_type()\`, \`get_type_name()\`, \`create()\` |
| \`uvm_object_utils(T)\` | \`uvm_object\` subclasses (items, sequences, config objects, subscribers) | same facilities; created without a parent |
| \`uvm_component_utils_begin(T)\` ... \`uvm_component_utils_end\` | Components that also want field automation | macros plus \`uvm_field_*\` registrations |
| \`uvm_object_utils_begin(T)\` ... \`uvm_object_utils_end\` | Objects that also want field automation | macros plus \`uvm_field_*\` registrations |
| \`uvm_component_param_utils(T#(...))\` / \`uvm_object_param_utils(T#(...))\` | Parameterised classes | registration for a specific specialisation |

~~~systemverilog
package my_pkg;
  import uvm_pkg::*;
  \`include "uvm_macros.svh"

  class bus_item extends uvm_sequence_item;
    rand bit [31:0] addr;
    rand bit [31:0] data;
    rand bit        write;
    bit [1:0]       resp;

    \`uvm_object_utils_begin(bus_item)
      \`uvm_field_int(addr,  UVM_ALL_ON)
      \`uvm_field_int(data,  UVM_ALL_ON)
      \`uvm_field_int(write, UVM_ALL_ON)
      \`uvm_field_int(resp,  UVM_ALL_ON)
    \`uvm_object_utils_end

    function new(string name = "bus_item");
      super.new(name);
    endfunction
  endclass

  class bus_driver extends uvm_driver #(bus_item);
    \`uvm_component_utils(bus_driver)

    function new(string name, uvm_component parent);
      super.new(name, parent);
    endfunction

    virtual task run_phase(uvm_phase phase);
      bus_item req;
      forever begin
        seq_item_port.get_next_item(req);
        // Drive req onto the bus through the virtual interface...
        seq_item_port.item_done();
      end
    endtask
  endclass
endpackage
~~~

Registration requirements that matter in practice:

- Put the macro **inside the class body**, after the class header and before the endclass. The macro defines \`type_id\`, \`get_type()\`, \`get_type_name()\` and the factory creation hooks for that class.
- Define reusable classes **inside packages** that import \`uvm_pkg\`, and compile those packages before any module or test that uses them. Name-based factory lookups only work for types whose declarations have been elaborated and registered before the lookup runs.
- Registered names default to the class name; if \`get_type_name()\` returns an empty string, name-based lookup for that wrapper is effectively disabled. Registration by type (wrappers) always works without names.
- Field macros are optional. They automate \`copy\`, \`print\`, \`compare\`, \`pack\` and \`record\` for simple fields; many teams implement explicit \`do_copy\`/\`convert2string\` instead for performance and control over deep copies.

### \`type_id::create()\` versus \`new()\`

~~~systemverilog
// Correct for reusable components and objects: goes through the factory
bus_driver drv;
bus_item   item;
drv  = bus_driver::type_id::create("drv", this);   // components: name + parent
item = bus_item::type_id::create("item");           // objects: name only

// Bypasses the factory: overrides can never affect these instances
bus_driver drv2 = new("drv2", this);
bus_item   it2  = new("item2");
~~~

- \`type_id\` is a typedef to \`uvm_component_registry#(T, "T")\` or \`uvm_object_registry#(T, "T")\` inserted by the registration macro.
- \`type_id::create(...)\` forwards to \`uvm_factory::create_component_by_type(...)\` or \`create_object_by_type(...)\` with the wrapper, the requested name and the parent context. The factory checks overrides first and constructs the winning type.
- **Component creation takes the parent** (\`create("name", this)\`); object creation does not.
- The string passed to \`create\` becomes the instance leaf name. Together with the parent's full name it forms the instance path that instance overrides and config DB patterns match.
- Inside the constructor nothing can override the type anymore: once \`new\` runs, the object is that class. This is why overrides must be registered before the \`create()\` that should see them.

### Wrapper handles, type names and runtime type identity

~~~systemverilog
uvm_object_wrapper drv_type  = bus_driver::get_type();  // static: declares the wrapper
uvm_object_wrapper item_type = bus_item::get_type();
string declared = drv.get_type_name();                  // name of runtime type
uvm_object_wrapper actual = item.get_object_type();     // runtime wrapper of an object
~~~

- \`get_type()\` is a static method that returns the registered wrapper for the class; use it when registering overrides by type.
- \`get_object_type()\` is a virtual method that returns the wrapper of the object's actual runtime type. For a base-class handle holding a derived object, \`get_object_type()\` reports the derived wrapper while \`get_type()\` called via the base class reports the base wrapper.
- \`get_type_name()\` is virtual and returns the runtime type's name, which is what logs, factory print output and \`print_topology()\` show.

### Type and instance overrides

The factory supports four registration styles:

| API | Meaning |
|---|---|
| \`set_type_override_by_type(orig, over, replace=1)\` | Every request for wrapper \`orig\` constructs \`over\` |
| \`set_type_override_by_name("orig", "over", replace=1)\` | Same, using registered type names |
| \`set_inst_override_by_type(orig, over, full_inst_path)\` | Only requests matching the instance path construct \`over\` |
| \`set_inst_override_by_name("orig", "over", full_inst_path)\` | Same, using registered type names |

~~~systemverilog
class error_driver extends bus_driver;
  \`uvm_component_utils(error_driver)
  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
  // ... inject errors based on a config knob
endclass

class fast_driver extends bus_driver;
  \`uvm_component_utils(fast_driver)
  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
  // ... shorter turnaround
endclass

class override_test extends base_test;
  \`uvm_component_utils(override_test)

  function new(string name = "override_test", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    // 1) Type override: every bus_driver request becomes fast_driver
    uvm_factory::get().set_type_override_by_type(
        bus_driver::get_type(), fast_driver::get_type(), 1);

    // 2) Instance override: one specific driver becomes error_driver
    uvm_factory::get().set_inst_override_by_type(
        bus_driver::get_type(), error_driver::get_type(),
        "uvm_test_top.env.agent.drv");

    // 3) Same idea using type names
    uvm_factory::get().set_type_override_by_name("bus_monitor", "trace_monitor", 1);

    super.build_phase(phase);   // base_test creates env here, after overrides are set
  endfunction
endclass
~~~

Override rules, as implemented by UVM's default factory:

- **Instance overrides take precedence over type overrides.** For a creation request the factory first checks instance overrides using the request's instance path; only if none match does it consult type overrides.
- **Instance override paths match the full instance path** formed from the parent instance path, a dot and the instance name, for example \`uvm_test_top.env.agent.drv\`. The pattern may contain \`*\` (zero or more characters) and \`?\` (any single character). A pattern of \`"*"\` matches every context and therefore acts like a type override.
- **First registered matching instance override wins.** The instance override queue is searched in registration order and the first match prevails, so register the most specific path first and more general wildcard paths afterwards.
- **Type overrides use \`replace\` with default 1.** With \`replace=1\` a new type override replaces the previous override for the same original type. With \`replace=0\` an existing override remains and the new call has no effect (a warning is issued in UVM 1.2). There is no \`replace\` argument on instance override registration.
- **Overrides chain recursively.** If \`bar\` overrides \`foo\` and \`xyz\` overrides \`bar\`, a request for \`foo\` constructs \`xyz\`: the factory repeatedly applies overrides until no further override exists. Loops are detected and reported as errors.
- **Overrides only affect factory creation.** A class constructed with \`new\`, or a component created before the override was registered, keeps its original type.
- **Register overrides early.** In a test, register overrides at the very beginning of \`build_phase\` before calling \`super.build_phase(phase)\` (or before any direct \`create\` calls). A test's \`build_phase\` runs before its env's \`build_phase\`, which is exactly when overrides need to be in place.

UVM 1.2 also provides convenience wrappers on \`uvm_component\`: a static \`set_type_override_by_type(...)\`, an instance method \`set_inst_override_by_type(relative_inst_path, orig, over)\` that prepends \`get_full_name()\` to the relative path, and name-based \`set_type_override\` / \`set_inst_override\`. The instance-method form is convenient inside a component because the path is relative to that component; the global \`uvm_factory::get()\` form always takes the complete path from the root.

> **Quick check:** A test calls \`set_type_override_by_type(bus_driver::get_type(), fast_driver::get_type(), 1)\` and then registers an instance override mapping \`uvm_test_top.env.agent.drv\` to \`error_driver\`. The env builds one agent named \`agent\` with one driver \`drv\`. Which driver class is constructed? **Answer:** \`error_driver\` for \`uvm_test_top.env.agent.drv\` because the matching instance override takes precedence over the type override. Any other \`bus_driver\` in the testbench (for example a second agent's driver) is built as \`fast_driver\` through the type override.

### Creating objects and components by name

When the requested type is only known at runtime (plusargs, configuration files, scripted tests), the factory can create by registered name:

~~~systemverilog
uvm_object    obj;
uvm_component comp;
bus_item      item;

// Objects: returns null if the type name is unknown (and prints an error)
obj = uvm_factory::get().create_object_by_name("bus_item", "", "item0");
if (obj == null)
  \`uvm_fatal("FACTORY", "Unknown object type bus_item")
if (!$cast(item, obj))
  \`uvm_fatal("FACTORY", "Created object is not a bus_item")

// Components: parent_inst_path is the parent's full path
comp = uvm_factory::get().create_component_by_name(
           "bus_agent", "uvm_test_top.env", "agent", env);
if (comp == null)
  \`uvm_fatal("FACTORY", "Unknown component type bus_agent")
~~~

- By-name creation produces a factory error and returns \`null\` if the requested name was never registered. By-type creation takes a wrapper and returns \`null\` (with error) if the wrapper is null.
- Overrides apply to name-based creation too: the requested name is looked up, then the winning overridden type is constructed, so the returned handle may refer to a derived object. Use \`$cast\` when you need a derived handle.
- After creation, \`obj.get_type_name()\` reports what was actually built, which is the quickest way to confirm an override took effect.

### Factory debugging and introspection

~~~systemverilog
function void start_of_simulation_phase(uvm_phase phase);
  uvm_top.print_topology();               // hierarchy, instance names, actual types
  uvm_factory::get().print(0);            // overrides only
  uvm_factory::get().print(1);            // overrides + all registered types
endfunction
~~~

- \`uvm_top.print_topology()\` (from \`uvm_root\`) prints the component tree with each component's instance name and actual type. If an override did not fire, check here whether the component was created with the expected path and whether its actual type is the overridden one.
- \`uvm_factory::get().print(0)\` lists the registered instance and type overrides. \`print(1)\` additionally lists all registered type names. Compare the path spelling and order with the paths shown by \`print_topology()\`.
- Common reasons an override "does not work": the component was constructed with \`new\` instead of \`type_id::create\`; the override was registered after the component was created; an earlier instance override matched first; the path lacks the \`uvm_test_top\` prefix; the requested type differs from the type you registered the override for (for example overriding a derived type when the component was requested as the base type).

## Configuration database (\`uvm_config_db\`)

### Why a configuration database

When the test's \`build_phase\` runs, the env and its agents **do not exist yet** - the test is about to create them. The test therefore cannot assign fields on agent objects directly. Configuration values are written into a scoped database before children are built; each component reads its own values from the database in its \`build_phase\`, before creating its children.

Typical items passed through \`uvm_config_db\`:

| Value | Type parameter | Set in | Get in |
|---|---|---|---|
| Virtual interface | \`virtual bus_if\` | top module \`initial\` block | driver, monitor, agent |
| Agent configuration object | \`agent_cfg\` (class handle) | test \`build_phase\` | agent \`build_phase\` |
| Env configuration object | \`env_cfg\` | test \`build_phase\` | env \`build_phase\` |
| Active/passive mode | \`uvm_active_passive_enum\` or a field in cfg | test / env | agent |
| Scalar knobs and limits | \`int\`, \`bit\`, \`string\` | test | any component |
| Sequences or factories | class handles | test | env / virtual sequencer |

### set and get mechanics

~~~systemverilog
// Signatures (UVM 1.2)
// uvm_config_db#(T)::set(uvm_component cntxt, string inst_name, string field_name, T value)
// uvm_config_db#(T)::get(uvm_component cntxt, string inst_name, string field_name, inout T value)

// From the test named "uvm_test_top": scope becomes "uvm_test_top.env.agent"
uvm_config_db#(agent_cfg)::set(this, "env.agent", "cfg", agent_cfg_h);

// From the test: scope becomes "uvm_test_top.env.agent*" (glob pattern)
uvm_config_db#(int)::set(this, "env.agent*", "max_burst", 8);

// Inside a component: empty inst_name means "my own full name"
if (!uvm_config_db#(agent_cfg)::get(this, "", "cfg", cfg))
  \`uvm_fatal("CFG", $sformatf("agent_cfg missing at %s", get_full_name()))

// Inside a component: non-empty inst_name is appended after my full name
uvm_config_db#(int)::get(this, "sub", "max_burst", max_burst)
~~~

How UVM resolves the scope string:

- If \`cntxt\` is null, it becomes \`uvm_root\` (the top). If \`inst_name\` is empty, it becomes the context component's full name; otherwise, when the context has a non-empty full name, UVM concatenates \`{cntxt.get_full_name(), ".", inst_name}\`.
- Therefore \`set(this, "env.agent", ...)\` inside a test becomes \`uvm_test_top.env.agent\`, while \`set(null, "uvm_test_top.env.agent", ...)\` is already absolute and unchanged.
- \`get(this, "", ...)\` resolves to the caller's full name. \`get(this, "drv", ...)\` resolves to the caller's full name plus \`.drv\`.
- **The type parameter \`T\` must match exactly between set and get.** \`uvm_config_db#(int)\` and \`uvm_config_db#(uvm_bitstream_t)\` are different resource types; \`uvm_config_db#(agent_cfg)\` and \`uvm_config_db#(uvm_object)\` are different resource types; \`uvm_config_db#(int)\` and \`uvm_config_db#(my_enum)\` are different resource types. A getter asking for the wrong T does not fail to compile - it simply returns 0 (not found).
- **The field name must match exactly.** The database keys resources by field name; it must be spelled identically in set and get.
- \`get\` returns 1 when a matching resource was found and writes the value into the output argument; it returns 0 when nothing matched and leaves the argument unchanged. Always check the return value (or preload a default and treat 0 as a warning/fatal depending on importance).

### Scope patterns and wildcards

- The \`inst_name\` passed to \`set\` is stored as a scope pattern. UVM translates glob characters (\`*\` matches zero or more characters, \`?\` matches one character) into an internal regular expression and matches it against the full instance path of the component calling \`get\`. Regular-expression style patterns are also accepted by the underlying resource scope matching.
- This means a wildcard applies to *whichever component asks*: \`set(this, "env.agent*", "max_burst", 8)\` is visible to \`uvm_test_top.env.agent\`, \`uvm_test_top.env.agent.drv\`, \`uvm_test_top.env.agent.mon\` and \`uvm_test_top.env.agent2\` if it exists, because each getter's own full name is matched against the pattern.
- A top-level module typically broadcasts a virtual interface with \`uvm_config_db#(virtual bus_if)::set(null, "*", "vif", bus_if_inst)\` or scopes it to \`"uvm_test_top.env.agent*"\`. Module code cannot pass \`this\` as a component context; pass \`null\` and include the \`uvm_test_top\` path (or a wildcard) explicitly.
- Wildcards are convenient but can over-apply. When several components need different settings, set them with distinct field names or set per-instance scopes rather than relying on one broad pattern.

### Precedence and timing rules

Configuration precedence is one of the most frequently misremembered parts of UVM, so state it precisely:

1. **During the build phase**, the precedence of a setting is \`default_precedence - cntxt.get_depth()\`. Higher in the component hierarchy (smaller depth) means higher precedence. A setting made by the test (depth 1 for \`uvm_test_top\`) therefore beats a setting for the same field and scope made by the env (depth 2) or by an agent (depth 3), independent of which set call happened first; \`null\` context (the root) has the highest precedence of all.
2. **At the same hierarchy level**, the last setting wins. Calling set twice from the test for the same field and scope means the second value is used.
3. **After the build phase** (for example in \`connect_phase\`, \`run_phase\` or later), every setting uses the default precedence, so last write wins regardless of hierarchy level. A runtime set can therefore update a value that was previously set during build.
4. **Timing matters more than precedence.** A component reads its configuration in its own \`build_phase\`. A set call made after that component's \`build_phase\` has already read the value has no effect on the earlier read, even if the database now holds a higher-precedence entry. Set configuration in the parent's \`build_phase\` before creating the child (or in the top module before \`run_test()\`).

~~~systemverilog
// test build_phase sets both for the same target
uvm_config_db#(int)::set(this, "env.agent", "max_burst", 8);   // depth 1 -> higher precedence
// ... even if env later sets max_burst to 16 for its agent, the agent reads 8,
// because the test (higher hierarchy) outranks the env during build.
~~~

> **Quick check:** A top module calls \`uvm_config_db#(int)::set(null, "*", "timeout", 100)\` at time zero. The test calls \`uvm_config_db#(int)::set(this, "*", "timeout", 50)\` in its build phase. An agent reads \`timeout\` in its build phase. Which value does it see? **Answer:** 100. The null context resolves to the root (depth 0) and has higher build-phase precedence than the test (depth 1). If both set calls were from the test, the later one would win; if the root value was set after build, the last write would win because runtime settings all share default precedence.

### Passing virtual interfaces

A virtual interface is a handle to an interface instance that class-based UVM code can use to drive and sample signals. The interface instance lives in a module; the class gets it through \`uvm_config_db\`:

~~~systemverilog
interface bus_if(input logic clk, input logic rst_n);
  logic [31:0] addr;
  logic [31:0] data;
  logic        valid;
  logic        ready;
  logic        write;
  modport drv (output addr, data, valid, write, input ready, clk, rst_n);
  modport mon (input addr, data, valid, ready, write, clk, rst_n);
endinterface

module tb_top;
  import uvm_pkg::*;
  import my_pkg::*;

  logic clk = 0;
  logic rst_n = 0;
  always #5 clk = ~clk;

  bus_if bus_if_inst(.clk(clk), .rst_n(rst_n));

  initial begin
    // Broadcast the interface handle to any component asking for a bus_if
    uvm_config_db#(virtual bus_if)::set(null, "*", "vif", bus_if_inst);
    run_test();
  end
endmodule

class bus_driver extends uvm_driver #(bus_item);
  \`uvm_component_utils(bus_driver)
  virtual bus_if vif;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("VIF", $sformatf("virtual bus_if missing at %s", get_full_name()))
  endfunction

  virtual task run_phase(uvm_phase phase);
    bus_item req;
    forever begin
      seq_item_port.get_next_item(req);
      @(posedge vif.clk);
      vif.addr  <= req.addr;
      vif.data  <= req.data;
      vif.write <= req.write;
      vif.valid <= 1'b1;
      do @(posedge vif.clk); while (!vif.ready);
      vif.valid <= 1'b0;
      seq_item_port.item_done();
    end
  endtask
endclass
~~~

Key points:

- Set the interface with the exact virtual interface type: \`uvm_config_db#(virtual bus_if)::set(...)\`. If the getter asks for \`virtual bus_if\` it matches; asking for a different interface type or for \`uvm_object\` does not.
- Do it before \`run_test()\` so the setting exists before any component's build phase.
- A component can use modport-qualified virtual interfaces (\`virtual bus_if.drv\`) if the setter used the matching type; mixing plain and modport-qualified virtual interface types is a type mismatch.

### Configuration objects

For anything beyond a single scalar, pass a dedicated configuration class. Configuration objects group related knobs, can carry rand fields and constraints, can be cloned and printed, and let you add a knob later without changing set/get calls everywhere.

~~~systemverilog
class agent_cfg extends uvm_object;
  rand uvm_active_passive_enum is_active = UVM_ACTIVE;
  rand bit        has_coverage = 1'b1;
  rand bit [3:0]  max_burst    = 4;
  rand int unsigned timeout    = 100;

  \`uvm_object_utils_begin(agent_cfg)
    \`uvm_field_enum(uvm_active_passive_enum, is_active, UVM_ALL_ON)
    \`uvm_field_int(has_coverage, UVM_ALL_ON)
    \`uvm_field_int(max_burst, UVM_ALL_ON)
    \`uvm_field_int(timeout, UVM_ALL_ON)
  \`uvm_object_utils_end

  function new(string name = "agent_cfg");
    super.new(name);
  endfunction
endclass

class env_cfg extends uvm_object;
  agent_cfg       agent;
  bit             has_scoreboard = 1'b1;
  virtual bus_if  vif;
  \`uvm_object_utils(env_cfg)

  function new(string name = "env_cfg");
    super.new(name);
    agent = agent_cfg::type_id::create("agent");
  endfunction
endclass
~~~

Typical flow:

~~~systemverilog
class base_test extends uvm_test;
  \`uvm_component_utils(base_test)
  env     e;
  env_cfg cfg;

  function new(string name = "base_test", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    cfg = env_cfg::type_id::create("cfg");
    cfg.agent.is_active   = UVM_ACTIVE;
    cfg.agent.max_burst   = 8;
    cfg.agent.has_coverage = 1'b0;

    // Hand an env config object to env, and the agent config handle to the agent
    uvm_config_db#(env_cfg)::set(this, "env", "cfg", cfg);
    uvm_config_db#(agent_cfg)::set(this, "env.agent", "cfg", cfg.agent);

    e = env::type_id::create("env", this);
  endfunction
endclass

class bus_agent extends uvm_agent;
  \`uvm_component_utils(bus_agent)
  agent_cfg        cfg;
  virtual bus_if   vif;
  bus_driver       drv;
  bus_sequencer    sqr;
  bus_monitor      mon;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(agent_cfg)::get(this, "", "cfg", cfg))
      \`uvm_fatal("CFG", $sformatf("agent_cfg missing at %s", get_full_name()))
    if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("VIF", $sformatf("virtual bus_if missing at %s", get_full_name()))
    if (cfg.is_active == UVM_ACTIVE) begin
      drv = bus_driver::type_id::create("drv", this);
      sqr = bus_sequencer::type_id::create("sqr", this);
    end
    mon = bus_monitor::type_id::create("mon", this);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    if (cfg.is_active == UVM_ACTIVE)
      drv.seq_item_port.connect(sqr.seq_item_export);
  endfunction
endclass
~~~

Good practice with configuration objects:

- **Create config objects with the factory** (\`type_id::create\`) if they might be overridden or need factory printing; plain \`new\` is also legal for simple config classes.
- **Set config fields before the child is created**, ideally in the parent's build phase before \`create\`. Mutating a shared config object after children have read it creates races in understanding (some components cached values, others hold the handle).
- **Each instance that needs different values needs its own config object.** If you reuse one handle for several agents, every agent sees later mutations to the same object. Clone the config (\`cfg.clone()\` or a copy method) before customising per-instance values.
- **Prefer a config class over many loose scalars** once more than two or three knobs travel together; a single \`uvm_config_db#(agent_cfg)\` lookup replaces a pile of int/string lookups and documents the settings in one place.
- **Keep the exact class handle type** on both sides: set \`uvm_config_db#(agent_cfg)::set(...)\` and get \`uvm_config_db#(agent_cfg)::get(...)\`. If a team stores configs as \`uvm_config_db#(uvm_object)\`, both sides must use \`uvm_object\` and cast, which gives up compile-time type checking.

### Runtime configuration updates

Although most configuration is done in build, the database also supports updates and notifications:

~~~systemverilog
// Later in run_phase: last write wins because all runtime settings use default precedence
uvm_config_db#(int)::set(this, "env.agent*", "timeout", 200);

// A component that must react to updates can wait for a change
uvm_config_db#(int)::wait_modified(this, "", "timeout");
if (!uvm_config_db#(int)::get(this, "", "timeout", timeout))
  \`uvm_error("CFG", "timeout disappeared after modification")
~~~

- \`wait_modified(cntxt, inst_name, field_name)\` blocks until a set call matches the scope and field (it returns immediately if a resource already exists? In UVM 1.2 it waits for the next matching set/update). Treat runtime configuration as a notification mechanism, not as a replacement for TLM communication between components.
- Changing a config object's fields directly is not a database update and triggers no notification; components holding a handle may or may not see the change depending on when they read fields. Prefer explicit messages/TLM for transaction-time control and config DB for start-of-test configuration.

### Debugging configuration problems

- **Enable tracing:** call \`uvm_config_db_options::turn_on_tracing();\` early (or run with \`+UVM_CONFIG_DB_TRACE\`). UVM logs each set and get, including the resolved instance scope, field and context, which immediately shows whether the scope strings and types line up.
- **Print the full path:** always include \`get_full_name()\` in the fatal message when a get fails. It prints the actual path the getter resolved, and comparing it with the setter's scope pattern usually reveals a missing \`uvm_test_top\` segment, a wrong agent instance name or a wildcard that does not extend far enough.
- **Check the return value and type:** \`if (!uvm_config_db#(agent_cfg)::get(...))\` catches wrong T, wrong field name and wrong path. Logging the value returned on success confirms the intended setting won.
- **Use \`exists\` sparingly:** \`uvm_config_db#(T)::exists(cntxt, inst_name, field_name)\` checks whether a resource exists for that scope; remember that it is not a substitute for getting the value into a typed variable.
- **Legacy API trap:** the old \`set_config_int\` / \`get_config_int\` methods map to \`uvm_config_db#(uvm_bitstream_t)\`. Mixing legacy setters with \`uvm_config_db#(int)::get\` (or vice versa) fails type matching. Use \`uvm_config_db\` consistently on both sides.

## Factory and configuration working together

A complete reusable pattern combines both mechanisms in a fixed order during build:

1. **Module time zero:** top module creates interfaces and broadcasts virtual interface handles with \`uvm_config_db#(virtual if_t)::set(null, "*", "vif", inst)\` before \`run_test()\`.
2. **Test build phase:** create configuration objects, populate them, publish them with \`uvm_config_db\` for env and agent scopes, register factory type/instance overrides, then call \`super.build_phase(phase)\` or create the env. Overrides and config must be in place before the env's \`create()\`.
3. **Env build phase:** fetch its config, create agents, scoreboard, coverage and virtual sequencer. Forward or let agents fetch their own config and virtual interfaces.
4. **Agent build phase:** fetch config and virtual interface; create driver/sequencer only when active, always create the monitor; publish monitor items on an analysis port.
5. **Connect phase:** connect TLM ports (sequencer-driver, monitor-analysis ports to scoreboard/coverage), assign sequencer handles to the virtual sequencer.
6. **Run phase:** tests start sequences on the virtual sequencer or a physical sequencer; factory overrides have already decided which driver/monitor/transaction classes are in play.

This separation gives you three independent axes of reuse: swap classes (factory), tune settings (config objects), and write new stimulus and checking (sequences, scoreboard). A new test usually only changes config and overrides in its build phase and starts different sequences.

## Common beginner mistakes

1. **Constructing components with \`new\` instead of \`type_id::create\`.** Overrides registered in the test cannot affect objects created with \`new\`; always use the factory for reusable components and transactions.
2. **Registering overrides too late.** Overrides registered after a component was created (or after \`super.build_phase\` created the env) have no effect on that instance. Register them at the top of the test's \`build_phase\` before creating children.
3. **Forgetting the \`uvm_test_top\` prefix in global instance override paths.** \`set_inst_override_by_type(..., "env.agent.drv")\` with the global factory API does not match \`uvm_test_top.env.agent.drv\` unless you use a wildcard or the component instance-method form that prepends the component's full name.
4. **Expecting the last matching instance override to win.** The first registered matching instance override prevails; register specific paths before wildcard ones.
5. **Confusing \`replace=1\` semantics for type overrides.** With \`replace=0\`, an existing type override sticks and the new one is ignored; with the default \`replace=1\` the new override replaces the old one. Instance override registration has no \`replace\` argument.
6. **Assuming a derived handle can be assigned without \`$cast\`.** Creation by name or factory returns base handles (\`uvm_object\`, \`uvm_component\`); use \`$cast\` to obtain the derived handle and check the result.
7. **Type mismatches between \`uvm_config_db\` set and get.** \`uvm_config_db#(int)\` is not \`uvm_config_db#(uvm_bitstream_t)\`; \`uvm_config_db#(my_enum)\` is not \`uvm_config_db#(int)\`; a concrete config class is not \`uvm_object\`; a modport-qualified virtual interface is not the plain virtual interface type. A wrong T returns 0 from get, not a compile error.
8. **Not checking the return value of \`get\`.** A missing setting silently leaves the output variable at its default (often null or zero), causing confusing failures later. Fatal or error immediately with \`get_full_name()\` and the field name.
9. **Wrong scope construction.** \`set(this, "env.agent", ...)\` from the test creates \`uvm_test_top.env.agent\`; \`get(this, "", ...)\` inside the agent reads \`uvm_test_top.env.agent\`. Adding an extra parent name while already inside an agent, or using an empty inst_name in a test while expecting the child to read it, usually misaligns the path.
10. **Setting configuration after the child has already built.** The child reads its config in its own build phase; a set call later in env's build phase or in connect/run does not retroactively change what the child read. Set before creating the child (for config DB workflows) or use runtime update semantics deliberately.
11. **Assuming a higher hierarchy always wins at runtime.** Build-phase depth precedence applies only during build. After build, all settings have equal precedence and the last write wins, so a runtime set from a lower-level component can override a test-level setting.
12. **Sharing one mutable config object across components with different needs.** All components holding the same handle see later mutations, and components that already read scalar fields do not. Clone per instance or finalise the config before building children.
13. **Passing virtual interfaces from module code with \`this\`.** Modules are not \`uvm_component\` instances; use \`uvm_config_db#(virtual if_t)::set(null, "*", "vif", inst)\` (or the explicit \`uvm_test_top...\` path) before \`run_test()\`.
14. **Mixing legacy \`set_config_*\` with \`uvm_config_db#(T)\`.** Legacy integer methods use \`uvm_bitstream_t\`, which will not match a typed get such as \`uvm_config_db#(int)::get\`. Standardise on \`uvm_config_db\`.

## Practice exercises

### Exercise 1: Factory override playground and precedence

Create a small testbench with an interface, a base driver class \`bus_driver\` (registered), a derived \`fast_driver\`, a derived \`error_driver\`, and a test that builds an agent with one driver named \`drv\`. Write four tests (or one test with plusarg-selected modes):

(a) type override only: every \`bus_driver\` becomes \`fast_driver\`;
(b) type override plus instance override on \`uvm_test_top.env.agent.drv\` to \`error_driver\`;
(c) register a wildcard instance override \`"*agent.drv"\` mapping to \`error_driver\` and then a specific instance override for the same path mapping to \`fast_driver\`; observe which wins, then reverse the registration order and observe again;
(d) call \`set_type_override_by_type(..., replace=0)\` after an earlier type override and confirm the original override remains.

In each mode print \`uvm_top.print_topology()\`, \`uvm_factory::get().print(0)\` and the driver's \`get_type_name()\`.

Hint: to compare actual types inside the test, use \`$cast\` or compare \`get_type_name()\` strings. Use two agents (one named \`agent\` and one \`agent2\`) in mode (a) to show a type override affects all instances while an instance override affects one.

**Worked solution outline:** Expected results: mode (a) both drivers report fast; mode (b) agent.drv reports error, agent2.drv reports fast; mode (c) first registered matching instance override wins, so wildcard-first gives error and specific-first gives fast; mode (d) with replace=0 the first type override remains and UVM prints a warning that the override was not replaced. Topology output shows the actual class names, and factory print lists instance overrides before type overrides with their paths, confirming (or refuting) each expectation.

### Exercise 2: Config object propagation, virtual interface and build precedence

Build \`bus_if\` with clock/reset ports and a top module that broadcasts the virtual interface as \`"vif"\`. Create \`agent_cfg\` (is_active, max_burst, timeout) and \`env_cfg\` (an agent_cfg handle). In the test's build_phase, create \`env_cfg\`, set fields, publish \`env_cfg\` to \`"env"\` and the agent config handle to \`"env.agent"\`, set \`max_burst=8\` to \`"env.agent"\` and also test a second setting from the env via \`uvm_config_db#(int)::set(this, "agent", "max_burst", 16)\` in env's build_phase. The agent must fatal if \`agent_cfg\` or \`vif\` is missing, read \`max_burst\` as an int and print the value it sees, and create driver/sequencer only when \`cfg.is_active == UVM_ACTIVE\`. Run once with active and once with passive configuration and confirm the agent builds no driver when passive.

Hint: set the int field in the test before creating env, and let env set its competing value during env's build_phase (which runs before agent's build_phase). Watch which value the agent prints and connect it to the build-phase hierarchy precedence rule (test depth 1 outranks env depth 2). For passive mode, set the config field before the test creates env.

**Worked solution outline:** Agent prints \`max_burst=8\` because the test-level setting has higher build-phase precedence despite env's set occurring later in wall-clock time. If both sets were made from the test level, the later set would win. In passive mode, \`drv\` and \`sqr\` are null and \`mon\` exists; in active mode all three exist and connect properly. Changing the agent's get type to \`uvm_config_db#(uvm_bitstream_t)::get\` for the int field makes the lookup fail, demonstrating exact type matching.

### Exercise 3: Debug a broken configuration and broken override

Start from a testbench where: the top module calls \`uvm_config_db#(virtual bus_if)::set(null, "uvm_test_top.agent", "vif", bus_if_inst)\` (note the missing \`env.\` in the path); the test calls \`set(this, "env.agent", "cfg", cfg)\` but the agent calls \`uvm_config_db#(agent_cfg)::get(this, "agent", "cfg", cfg)\` (extra path segment); and a test registers an instance override for \`"uvm_test_top.env.agent.drv"\` after calling \`super.build_phase(phase)\` (so env was already built). The simulation currently fails with fatal messages and the wrong driver type. Enable config DB tracing, print topology and factory contents, identify each root cause, fix all three, and verify with a clean run that the agent gets the interface and config and the driver is overridden. Then demonstrate the effect of replacing an override target in a derived test without editing the env or agent.

Hint: the trace shows the exact resolved scope of each set and get. Remember \`get(this, "agent", ...)\` from inside the agent resolves to \`uvm_test_top.env.agent.agent\`. Register overrides before \`super.build_phase\` so they exist before env creates the driver.

**Worked solution outline:** Fix 1: change the top-level set scope to \`"*"\` or \`"uvm_test_top.env.agent*"\` (or pass null and absolute path \`"uvm_test_top.env.agent"\`). Fix 2: either set scope \`"env.agent.agent"\` or, correctly, have the agent call \`get(this, "", ...)\` so it resolves its own full name. Fix 3: move the override registration before the env creation (top of build_phase or before \`super.build_phase\`). With tracing on, confirm SET/GET scopes line up and the value is found; topology/factory print shows the overridden driver type. A derived test can then register a different override for the same type/path without touching env or agent code, proving reuse works.

## Summary

- The UVM factory decouples testbench topology from concrete classes. Register reusable classes with \`uvm_component_utils\`/\`uvm_object_utils\` (or param variants) and always construct them via \`type_id::create\`; \`new\` bypasses the factory.
- Type overrides replace a class everywhere; instance overrides replace it only for matching full instance paths and support \`*\`/\`?\` wildcards. Instance overrides take precedence over type overrides, the first matching instance override in registration order wins, and \`set_type_override_by_name\` uses \`replace\` (default 1) to decide whether an earlier type override is kept.
- By-name creation returns base handles or \`null\` on unknown types; apply overrides and \`$cast\` when a derived handle is needed.
- \`uvm_config_db#(T)::set/get\` stores typed values under a scope pattern, exact field name and exact type T. Scope resolution concatenates the context's full path with the relative inst_name; get with an empty inst_name reads the caller's own path; the type parameter and field name must match exactly or get returns 0.
- During build, precedence is determined by hierarchy depth (higher level wins; same level last write wins; null/root context highest). After build, all sets use default precedence and last write wins. Timing of reads in build_phase is as important as precedence.
- Pass virtual interfaces from top modules with \`uvm_config_db#(virtual if_t)::set(null, "*", "vif", inst)\` before \`run_test()\`. Pass configuration objects (created with the factory) via typed \`uvm_config_db\` handles; clone per instance when values differ; set fields before children are created.
- Debug with \`uvm_top.print_topology()\`, \`uvm_factory::get().print(0/1)\` and \`uvm_config_db_options::turn_on_tracing()\` (or \`+UVM_CONFIG_DB_TRACE\`), and always check \`get\` return values with \`get_full_name()\` in failure messages.

## Interview questions & answers

**Q1. What is the UVM factory and why does it matter?** **A:** The factory is a central registry and object/component creator. Reusable classes register with it through macros; tests request instances with \`type_id::create\`. Because creation goes through the factory, a test can override a requested type with a derived type for the whole test or a specific instance path without editing the reusable component. This enables reuse, error injection, extended transactions and test-specific customisation.

**Q2. What is the difference between \`type_id::create()\` and \`new()\`?** **A:** \`type_id::create()\` calls the factory with the class's registered wrapper, instance name and parent context (for components); the factory checks instance and type overrides and constructs the winning type. \`new()\` directly invokes the class constructor, bypassing the factory, so overrides never affect that object. Components and transactions intended for reuse or override must be created with \`type_id::create\`.

**Q3. Explain type override versus instance override and which wins.** **A:** A type override replaces every factory request for a given type with the override type. An instance override applies only when the creation request's full instance path matches a path pattern (which may include \`*\` and \`?\` wildcards). When both could apply, the factory checks instance overrides first; if any instance override matches, it wins. Among multiple matching instance overrides, the first one registered wins, so specific paths should be registered before general wildcards.

**Q4. What happens when you call \`set_type_override_by_type\` twice with replace=1 and with replace=0?** **A:** With \`replace=1\` (the default), the second call replaces the previous type override for that original type. With \`replace=0\`, an existing override for that original type remains in effect and the new override is not installed (UVM 1.2 prints a warning). There is no replace argument for instance override registration.

**Q5. How does the factory resolve chains of overrides?** **A:** After finding an override for the requested type (instance first, then type), the factory recursively applies overrides to the override type as well, continuing until it reaches a type with no further override. So if A is overridden by B and B by C, a request for A creates C. UVM detects cycles and reports an error, returning the type where the loop was detected.

**Q6. How do you create an object whose type is specified only by a string at runtime?** **A:** Use \`uvm_factory::get().create_object_by_name(type_name, parent_inst_path, name)\` for objects or \`create_component_by_name(type_name, parent_inst_path, name, parent)\` for components. The type name must have been registered earlier; otherwise UVM reports an error and returns null, so check for null and \`$cast\` the result to the expected class handle. Overrides apply to named creation as well.

**Q7. What is \`uvm_config_db\` and why is it needed?** **A:** \`uvm_config_db#(T)\` is a typed, scoped configuration database built on UVM resources. It is needed because tests need to pass virtual interfaces, mode settings and configuration objects to components that do not exist when the test starts; the test writes settings to a scope before children build, and each component reads its own settings during its build phase. It also supports wildcard scoping and runtime updates.

**Q8. How are scope strings resolved for \`uvm_config_db::set\` and \`get\`?** **A:** A null context becomes the root; an empty inst_name becomes the context's full name; otherwise the context's full name (if non-empty) is prefixed with a dot to inst_name. For example, \`set(this, "env.agent", ...)\` from the test \`uvm_test_top\` becomes \`uvm_test_top.env.agent\`; \`get(this, "", ...)\` inside that agent resolves its own full name; \`set(null, "uvm_test_top.env.agent", ...)\` is absolute.

**Q9. Why does a \`uvm_config_db\` get return 0 even though you are sure you set the value?** **A:** The most common causes are: a different type parameter T (for example set as \`uvm_config_db#(int)\` but get as \`uvm_config_db#(uvm_bitstream_t)\` or \`#(my_enum)\`, or set as a concrete config class but get as \`uvm_object\`), a field-name spelling mismatch (field names are matched exactly), a scope mismatch where the getter's full instance path does not match the setter's pattern (often a missing \`uvm_test_top\` prefix or an extra path segment), or the set happened after the getter already ran (for example too late in build).

**Q10. Explain precedence rules for \`uvm_config_db\` during and after the build phase.** **A:** During build phase, each setting's precedence is \`default_precedence - cntxt.get_depth()\`, so settings made higher in the hierarchy win over lower ones (root/null has highest), and within the same hierarchy level the last setting wins. After build phase, all settings use the default precedence, so the last write wins regardless of hierarchy. Separately, the timing of the get matters: a component only sees settings that existed when it executed its build phase.

**Q11. How do you pass a virtual interface to a UVM driver?** **A:** The top-level module creates the interface instance and calls \`uvm_config_db#(virtual bus_if)::set(null, "*", "vif", bus_if_inst)\` (or a scoped path) before \`run_test()\`. The driver (or agent) declares a \`virtual bus_if vif\` field and in \`build_phase\` calls \`uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif)\`, treating a 0 return as a fatal error. The getter's type must be the same virtual interface type (including modport qualification if used).

**Q12. What are best practices for configuration objects?** **A:** Group related knobs into a class derived from \`uvm_object\` (often created with the factory), publish it with a typed \`uvm_config_db\` call before creating the components that read it, always check the get return value, and clone the object per instance when different components need different values. Avoid mutating a shared config object after children have read it; keep start-of-test configuration via config DB and transaction-time control via TLM.

**Q13. How do you debug factory and configuration problems?** **A:** For the factory: print \`uvm_top.print_topology()\` to see actual component types and paths, and \`uvm_factory::get().print(0)\` to see registered overrides; verify \`type_id::create\` is used and overrides are registered before creation. For config DB: enable tracing with \`uvm_config_db_options::turn_on_tracing()\` or \`+UVM_CONFIG_DB_TRACE\` to log every set/get with resolved scope and type, check \`get\` return values, print \`get_full_name()\` in failure messages, and verify the exact type parameter and field name match.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide*, 2014 - factory registration, overrides, configuration database usage and testbench architecture.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference Implementation* - \`uvm_factory\`, \`uvm_default_factory\`, \`uvm_config_db\`, \`uvm_resource_db\` and registration macros.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Class Reference* - \`uvm_component\` override helpers, \`uvm_config_db#(T)::set/get/exists/wait_modified\` and \`uvm_config_db_options\`.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - object-oriented testbench patterns, factory-based customisation and configuration management.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['oop-concepts', 'uvm-phases'],
      outcomes: [
        'Register components, objects and parameterised classes with the factory and create them via type_id::create so overrides can take effect',
        'Register type and instance overrides by type and by name, including wildcard paths, and predict the winning class using UVM precedence rules',
        'Create objects and components by name safely, handling unknown types and casting results',
        'Use uvm_config_db set/get correctly with matching scope patterns, exact field names and exact type parameters',
        'Reason about build-phase hierarchy precedence, last-write-wins semantics and runtime configuration updates',
        'Pass virtual interfaces from top modules and configuration objects from tests to agents and sub-components',
        'Debug factory and configuration issues using factory print, topology print and configuration tracing'
      ],
      glossary: [
        { term: 'UVM factory', definition: 'A central registry and creator for objects and components that allows requested types to be replaced by overrides at creation time.' },
        { term: 'type_id::create', definition: 'Factory-based creation method generated by UVM registration macros that honours instance and type overrides, unlike new().' },
        { term: 'Registration wrapper', definition: 'A lightweight proxy object (uvm_object_wrapper) created by registration macros and used by the factory to identify and construct a type.' },
        { term: 'Type override', definition: 'A factory rule that replaces every request for one type with another type, subject to replace semantics and higher-priority instance overrides.' },
        { term: 'Instance override', definition: 'A factory rule that replaces a type only for creation requests whose full instance path matches a pattern; first registered match wins.' },
        { term: 'uvm_config_db', definition: 'A typed, scoped configuration database for passing virtual interfaces, knobs and configuration objects to components before they build.' },
        { term: 'Configuration object', definition: 'A uvm_object-derived class grouping related configuration fields that is passed by handle through uvm_config_db.' },
        { term: 'Build-phase precedence', definition: 'During build, settings made higher in the component hierarchy (smaller depth) take precedence, with last-write-wins at the same level.' },
        { term: 'Configuration trace', definition: 'Diagnostic logging of every config DB set and get with resolved scope, field and type, enabled by +UVM_CONFIG_DB_TRACE or turn_on_tracing().' }
      ],
      quiz: [
        {
          id: 'factory-configuration-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'A test registers a type override from bus_driver to fast_driver. Which of the following component creations will NOT be affected by that override?',
          options: [
            'bus_driver::type_id::create("drv", this)',
            'A bus_driver object returned by create_component_by_name("bus_driver", ...)',
            'A driver declared as bus_driver and constructed with new("drv", this)',
            'A driver created inside an agent via bus_driver::type_id::create("drv", this)'
          ],
          answer: 2,
          explanation: 'new() bypasses the factory entirely, so no override is consulted. All factory creation paths (type_id::create, create by name, create by type) apply overrides.'
        },
        {
          id: 'factory-configuration-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A test registers instance override A for "uvm_test_top.env.agent*" then instance override B for "uvm_test_top.env.agent.drv", both mapping bus_driver to different derived drivers. The driver is created with parent path "uvm_test_top.env.agent" and name "drv". Which override is applied?',
          options: [
            'B, because the more specific path always wins',
            'A, because the first registered matching instance override prevails',
            'Neither; the type override is used because two instance overrides conflict',
            'Both are applied in sequence and the last one created wins'
          ],
          answer: 1,
          explanation: 'Instance override queues are searched in registration order and the first match prevails, so specific paths must be registered before broader wildcard paths. Here A is registered first and matches.'
        },
        {
          id: 'factory-configuration-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'During the build phase the top module calls uvm_config_db#(int)::set(null, "*", "timeout", 100) and the test calls uvm_config_db#(int)::set(this, "*", "timeout", 50). An agent reads timeout in its build phase. Which value is returned?',
          options: ['50, because test settings override top-level settings', '100, because the null context resolves to root depth which has higher build-phase precedence', 'The value is undefined because two wildcard scopes conflict', 'Neither; the agent gets 0 because wildcard scopes do not apply during build'],
          answer: 1,
          explanation: 'During build, precedence is default_precedence minus context depth; the null context is the root (depth 0), outranking the test (depth 1). After build, last write would win instead.'
        },
        {
          id: 'factory-configuration-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A uvm_config_db get with the wrong type parameter (for example set as uvm_config_db#(int) and get as uvm_config_db#(uvm_bitstream_t)) returns 0 rather than a compile error.',
          answer: 'True',
          explanation: 'Different type parameters create different resource types, so lookup simply finds no match and returns 0, leaving the output argument unchanged. Always check the return value and use matching types.'
        },
        {
          id: 'factory-configuration-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Describe the steps to pass a virtual interface from a top-level module and a configuration object from the test to an agent, including the checks you should perform and how you would debug a missing-configuration fatal.',
          answer: 'In the top-level module, create the interface instance and call uvm_config_db#(virtual bus_if)::set(null, "*", "vif", bus_if_inst) (or a scoped pattern) before run_test(). For the configuration object, define a class derived from uvm_object (for example agent_cfg), create it with type_id::create in the test build_phase, set its fields, and publish it with uvm_config_db#(agent_cfg)::set(this, "env.agent", "cfg", cfg) before creating env/agent. In the agent build_phase, call uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif) and uvm_config_db#(agent_cfg)::get(this, "", "cfg", cfg); if either returns 0, issue a uvm_fatal containing get_full_name() and the field name. For missing-configuration fatals, enable uvm_config_db_options::turn_on_tracing() or run with +UVM_CONFIG_DB_TRACE to see every set/get with resolved scope and type, verify the exact type parameters and field names match, check the getter path (often uvm_test_top is missing or an extra segment was added), and confirm the set happened before the agent build_phase.',
          explanation: 'Covers top-module virtual interface set, typed config object set/get, return-value checks, and tracing/path/type debugging.'
        }
      ],
      labs: [
        {
          id: 'factory-configuration-lab1',
          title: 'Factory override playground with precedence and ordering experiments',
          prompt: 'Build a small testbench containing bus_if, bus_item, bus_driver and derived fast_driver and error_driver classes plus an env with two agents. Implement tests demonstrating: type override affecting both agents; an instance override on uvm_test_top.env.agent.drv taking precedence over the type override; wildcard versus specific instance override registration order (both orders); and set_type_override_by_type with replace=0. For each mode print the factory overrides, the component topology and each driver get_type_name().',
          expectedOutcome: 'Mode outputs show fast_driver for both drivers under type override; error_driver only on agent.drv when instance override added; first registered matching instance override wins in both registration orders; replace=0 leaves the earlier type override unchanged with a UVM warning; topology and factory print agree with observed types.',
          solutionOutline: 'Define package with item/driver classes registered with macros; env/agent create drivers with type_id::create so overrides apply. In each test build_phase register overrides before super.build_phase, then in start_of_simulation_phase print uvm_top.print_topology() and uvm_factory::get().print(0); also print each driver handle get_type_name() or inspect via env.agent.drv handle. For ordering test, run once registering wildcard *agent.drv to error then specific agent.drv to fast (first match wins -> error), then reverse (specific first -> fast). For replace test, register type override to fast with replace=1 then type override to error with replace=0 and observe fast remains with warning.',
          rubric: [
            { criterion: 'Component and object classes registered and created only through factory', weight: 20 },
            { criterion: 'Type override and instance override precedence demonstrated correctly', weight: 25 },
            { criterion: 'Instance override registration-order experiment run in both orders and explained', weight: 25 },
            { criterion: 'replace=0 behaviour observed and documented with warning', weight: 20 },
            { criterion: 'Topology/factory print outputs included and consistent with explanation', weight: 10 }
          ],
          tool: 'Any IEEE 1800-2017 simulator with UVM 1.2 library'
        },
        {
          id: 'factory-configuration-lab2',
          title: 'Config object propagation with virtual interface, precedence and active/passive mode',
          prompt: 'Create bus_if, agent_cfg (is_active, max_burst, timeout), env_cfg holding an agent_cfg, an env, and an agent that requires both virtual interface and agent_cfg. The top module broadcasts vif. The test publishes env_cfg to env and agent_cfg to env.agent before creating env. Have env also try to set max_burst=16 for its agent while the test sets max_burst=8; have the agent read an int max_burst and agent_cfg, fatal with get_full_name() if missing, and instantiate driver/sequencer only when active. Run active and passive configurations. Then deliberately change one get to a mismatched type (uvm_bitstream_t instead of int) and use +UVM_CONFIG_DB_TRACE to observe the failed lookup.',
          expectedOutcome: 'Agent reads max_burst=8 (test level outranks env level during build); active run creates driver, sequencer and monitor with proper connection; passive run creates only monitor; mismatched-type lookup returns 0 and trace shows GET with no match while other settings resolve.',
          solutionOutline: 'Define interfaces/classes as described. Top module initial sets uvm_config_db#(virtual bus_if)::set(null, "*", "vif", inst) then run_test(). base_test build_phase creates env_cfg, sets fields, sets env_cfg to "env" and cfg.agent to "env.agent", sets max_burst=8 for "env.agent", then creates env; env build_phase fetches env_cfg, creates agent, and attempts set(this, "agent", "max_burst", 16). Agent build_phase gets cfg and vif (fatal on failure with get_full_name()), gets int max_burst and prints it, creates drv/sqr conditionally on is_active and always mon; connect_phase connects seq_item_port to seq_item_export when active. Run with cfg.agent.is_active=UVM_ACTIVE and UVM_PASSIVE. For mismatch experiment, change int get to uvm_config_db#(uvm_bitstream_t)::get and run with +UVM_CONFIG_DB_TRACE to show return 0 and trace lines.',
          rubric: [
            { criterion: 'Virtual interface broadcast and retrieval works with typed config_db calls', weight: 20 },
            { criterion: 'Configuration objects created, published and retrieved with checked return values', weight: 20 },
            { criterion: 'Build-phase precedence prediction (max_burst=8) demonstrated and explained', weight: 20 },
            { criterion: 'Active and passive agent configurations both verified with correct component structure', weight: 25 },
            { criterion: 'Type-mismatch experiment and trace output analysed', weight: 15 }
          ],
          tool: 'Any IEEE 1800-2017 simulator with UVM 1.2 library'
        }
      ],
      examples: [
        {
          id: 'factory-configuration-ex1',
          title: 'UVM test with factory overrides, config object publication, virtual interface broadcast and active/passive agent',
          language: 'uvm',
          notes: 'Illustrates the combined factory plus config DB pattern. Compile the interface, package with item/driver/sequencer/monitor/agent/env/test classes, and a top module that sets the virtual interface before run_test().',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Topology shows overridden driver type for the targeted instance; agents print received cfg and virtual interface confirmation; active agent creates and connects driver/sequencer/monitor, passive agent creates monitor only; uvm_config_db tracing resolves all published scopes.'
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
      tags: ['uvm', 'factory', 'overrides', 'configuration', 'uvm_config_db', 'virtual-interface', 'config-object', 'precedence']
    }
  },
  {
    slug: 'uvm-agents-environment',
    name: 'UVM Agents & Environment',
    difficulty: 'intermediate',
    estimatedMinutes: 42,
    summary: 'Assemble a reusable UVM testbench architecture: active and passive agents with forwarded analysis ports, monitors and drivers, an environment that wires agents, reference model, scoreboard and coverage subscriber, a virtual sequencer for multi-interface sequences, and a base-test pattern for configuration, objections and stimulus.',
    keyConcepts: [
      'UVM component hierarchy: uvm_test creates env, env creates agents and checking components',
      'Agent anatomy: driver, sequencer, monitor, analysis port and configuration; active versus passive mode',
      'Monitor best practices: handshake-qualified sampling, fresh items or cloning, single monitor per interface',
      'Forwarding analysis ports from monitor through agent to env-level subscribers',
      'Environment composition: agents, reference model, scoreboard, coverage and virtual sequencer',
      'Analysis imp declarations for multiple streams; expected versus actual queues and cloning in scoreboards',
      'Coverage subscribers using uvm_subscriber with embedded covergroups',
      'Virtual sequencer and virtual sequences for coordinating stimulus across interfaces',
      'Base test pattern: build, config, overrides, run_phase objections and sequence starting',
      'Reuse and scaling from block-level to subsystem or chip-level environments'
    ],
    body: `## Overview

A UVM testbench is a **tree of components** with a protocol-focused agent as its reusable unit and an environment as the integration layer. The test sits at the top: it configures the environment, applies factory overrides, starts sequences and controls when the run phase ends. The environment instantiates and connects agents, scoreboard, reference model, coverage and a virtual sequencer. Each agent wraps the verification components for one interface and can operate **actively** (driving and monitoring) or **passively** (monitoring only).

This separation is what makes UVM environments scale from a block-level IP testbench to a chip-level subsystem where some interfaces are driven by the DUT's neighbours and therefore only need passive monitoring. Getting the architecture right - what each component owns, which phase does the wiring, how transactions flow from pins to scoreboard - is the difference between a testbench that is pleasant to extend and one where every new test edits five components.

~~~text
uvm_test_top (uvm_test)
 |
 +-- env (uvm_env)
       |
       +-- agent (bus_agent, active or passive)
       |     +-- drv (bus_driver)            [active only]
       |     +-- sqr (bus_sequencer)          [active only]
       |     +-- mon (bus_monitor)
       |     +-- ap  (uvm_analysis_port)  <-- mon.ap
       |
       +-- model (bus_model)  ------------> expected items
       +-- scb   (bus_scoreboard)  <-------- expected + actual items
       +-- cov   (bus_coverage, uvm_subscriber)  <-- monitor items
       +-- vseqr (virtual_sequencer) --------> handles to agent.sqr (when active)
~~~

## What you'll learn

- Describe the UVM component hierarchy and the role of test, env, agent, driver, sequencer, monitor, scoreboard, coverage subscriber, reference model and virtual sequencer.
- Build an agent that switches between active and passive modes using configuration, creates the right children and forwards monitor transactions through its analysis port.
- Write a monitor that samples only on valid handshakes, creates fresh transaction objects and publishes them on an analysis port.
- Compose an environment that wires multiple agents, a reference model, a scoreboard with multiple analysis imps, a coverage subscriber and a virtual sequencer.
- Implement a scoreboard that handles expected and actual streams, clones transactions, compares in order or by key and reports leftovers and mismatches.
- Write a virtual sequencer and virtual sequence that coordinates stimulus across several physical sequencers.
- Implement a base-test pattern with configuration, factory overrides, run-phase objections and sequence starting, and extend it for new tests without editing the environment.
- Explain reuse and scaling considerations from block-level testbenches to subsystem and chip-level environments.

## Getting the most out of this lesson

Follow the **ownership rule**: each component owns exactly one concern and exposes only the ports needed to connect it.

- **Test:** chooses configuration and overrides, starts stimulus, controls objections. It does not drive pins or check data itself.
- **Environment:** builds and connects components. It does not generate stimulus or contain protocol knowledge beyond wiring.
- **Agent:** knows one protocol's pins and transactions. It does not know what tests intend to do with transactions.
- **Driver / monitor:** translate between transactions and pin-level timing. They never call scoreboard methods directly.
- **Scoreboard / coverage / model:** consume transactions through analysis ports. They never reach into drivers or sequencers to pull data.

When you draw a data-flow diagram with arrows for analysis writes (monitor to subscribers) and connect arrows for sequencer-driver and sequence handles, most wiring bugs become visible before you run a simulation. Remember the phase rule: **build phase creates ports and children, connect phase joins them** - analysis port connections belong in connect_phase, after the entire tree has been built.

## The UVM component hierarchy

\`run_test()\` creates the test class named by \`+UVM_TESTNAME\` as an instance named \`uvm_test_top\` under the UVM root (\`uvm_top\`). From there the hierarchy grows through parent-child creation:

- Every \`uvm_component\` constructor takes \`(string name, uvm_component parent)\` and calls \`super.new(name, parent)\`.
- The parent creates children in its \`build_phase\` using \`type_id::create("child_name", this)\`.
- Each component's full name is its parent's full name plus a dot plus its own name, for example \`uvm_test_top.env.agent.mon\`. Names of sibling components under the same parent must be unique.
- \`build_phase\` runs top-down (test first, then env, then agent, then leaf components), which is why test-level configuration and factory overrides are in place before children are constructed.
- \`connect_phase\` runs bottom-up (leaves first, then parents), after all components exist and all ports/exports/imps were created in build. Connect TLM ports, sequencer-driver links and virtual sequencer handles here.
- \`run_phase\` runs stimulus and monitoring concurrently in all components that define it, until objections drop.

A typical top module just creates the interface instances, broadcasts them via \`uvm_config_db\`, and calls \`run_test()\`. The test class is the only place that knows the test name, config values and which sequences to run.

## Agents: the reusable protocol unit

An **agent** packages everything needed to verify one interface: driver, sequencer, monitor, configuration retrieval and an analysis port for downstream consumers. Design an agent to be instantiated many times with different names and configuration; never hard-code instance paths or assume it is the only agent.

### Active versus passive mode

| Mode | Children created | Used when |
|---|---|---|
| Active (\`UVM_ACTIVE\`) | Driver, sequencer and monitor | The testbench drives the interface (block-level DUT input, master agent) |
| Passive (\`UVM_PASSIVE\`) | Monitor only | Another component or the DUT drives the interface, and the testbench only needs to observe (chip-level integration, slave side observed) |

\`uvm_agent\` itself declares an \`is_active\` property (type \`uvm_active_passive_enum\`, default \`UVM_ACTIVE\`) and a virtual \`get_is_active()\` method. Many teams also carry \`is_active\` in an agent configuration object and use that value to decide which children to create. Whichever source you choose, make it explicit and consistent:

~~~systemverilog
class agent_cfg extends uvm_object;
  uvm_active_passive_enum is_active = UVM_ACTIVE;
  bit                     has_coverage = 1'b1;
  int unsigned            max_burst = 4;
  \`uvm_object_utils_begin(agent_cfg)
    \`uvm_field_enum(uvm_active_passive_enum, is_active, UVM_ALL_ON)
    \`uvm_field_int(has_coverage, UVM_ALL_ON)
    \`uvm_field_int(max_burst, UVM_ALL_ON)
  \`uvm_object_utils_end

  function new(string name = "agent_cfg");
    super.new(name);
  endfunction
endclass
~~~

### Agent structure and implementation

~~~systemverilog
class bus_agent extends uvm_agent;
  \`uvm_component_utils(bus_agent)

  agent_cfg        cfg;
  virtual bus_if   vif;

  bus_driver       drv;
  bus_sequencer    sqr;
  bus_monitor      mon;

  // Forwarding analysis port exposed to the environment
  uvm_analysis_port #(bus_item) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    if (!uvm_config_db#(agent_cfg)::get(this, "", "cfg", cfg))
      \`uvm_fatal("CFG", $sformatf("agent_cfg missing at %s", get_full_name()))
    if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("VIF", $sformatf("virtual bus_if missing at %s", get_full_name()))

    // Keep the base-class flag in sync if anything queries get_is_active()
    is_active = cfg.is_active;

    ap = new("ap", this);

    // Monitor always exists
    mon = bus_monitor::type_id::create("mon", this);

    // Driver and sequencer exist only in active mode
    if (cfg.is_active == UVM_ACTIVE) begin
      drv = bus_driver::type_id::create("drv", this);
      sqr = bus_sequencer::type_id::create("sqr", this);
    end
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);

    // Monitor publishes on its own port; agent relays it through ap
    mon.ap.connect(ap);

    if (cfg.is_active == UVM_ACTIVE)
      drv.seq_item_port.connect(sqr.seq_item_export);
  endfunction
endclass
~~~

Why this structure works:

- **Monitor always exists.** Even a passive agent can feed scoreboards, coverage and reference models, so downstream wiring never needs to know whether the agent drives the bus.
- **Driver/sequencer pairing only in active mode.** Creating a driver in a passive agent would put a second driver on the interface (contention) and a sequencer with no purpose; guards in build and connect keep both missing in passive mode.
- **Analysis forwarding through the agent.** \`mon.ap.connect(ap)\` connects the monitor's analysis port to the agent's analysis port. Port-to-port connection is legal in UVM's analysis port hierarchy: when the monitor calls \`mon.ap.write(t)\`, the item propagates through the agent's \`ap\` to every subscriber connected to \`agent.ap\` (scoreboard, coverage, model). The environment connects only to \`agent.ap\`, so the internal monitor name is encapsulated.
- **No hard-coded paths inside the agent.** Config and virtual interface come from \`uvm_config_db\` using relative lookups (\`get(this, "", ...)\`), so the agent works under any parent and any instance name.
- **One virtual interface lookup.** Agent fetches the virtual interface once and may pass the handle down to driver/monitor via \`vif\` property assignment before they are created (set the child's \`vif\` field after create) or let each child fetch it with its own \`uvm_config_db\` call. Both patterns are common; fetching in the agent and assigning avoids duplicated lookups and keeps the config source single.

> **Quick check:** An environment connects \`agent.ap.connect(scb.actual_imp)\` and sets \`agent.cfg.is_active = UVM_PASSIVE\`. Will the scoreboard still receive items? **Answer:** Yes. The monitor and agent analysis port exist in both modes; only the driver and sequencer are omitted in passive mode. The scoreboard continues to see observed bus transactions.

### The monitor: pins to transactions

The monitor observes pin activity and reconstructs transactions. It must not drive signals, and it must not know about scoreboards or tests.

~~~systemverilog
class bus_monitor extends uvm_monitor;
  \`uvm_component_utils(bus_monitor)

  virtual bus_if vif;
  uvm_analysis_port #(bus_item) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    ap = new("ap", this);
    if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("VIF", $sformatf("virtual bus_if missing at %s", get_full_name()))
  endfunction

  virtual task run_phase(uvm_phase phase);
    bus_item item;
    forever begin
      @(posedge vif.clk);
      if (!vif.rst_n) continue;

      // Sample only on a completed valid/ready handshake
      if (vif.valid && vif.ready) begin
        item = bus_item::type_id::create("item");
        item.addr  = vif.addr;
        item.data  = vif.data;
        item.write = vif.write;
        ap.write(item);
        item = null;
      end
    end
  endtask
endclass
~~~

Monitor rules that prevent subtle testbench bugs:

- **Qualify sampling with protocol conditions.** Here a transfer occurs when \`valid && ready\` at a clock edge; sampling every clock would publish idle cycles as transactions. For multi-beat protocols, collect beats until the last indicator, then publish one transaction.
- **Never reuse a published object handle.** Publishing the same \`bus_item\` object every cycle means every subscriber's queue ends up pointing at one mutated object. Either create a fresh item per transaction (\`type_id::create\` above) or \`clone()\` before publishing if internal state must be reused.
- **Avoid races with the driver.** Sample using a clocking block (\`vif.mon_cb.valid\`, etc.) or after \`#1step\`/input skew so the monitor sees stable pre-edge values rather than values changing in the same time step. The interfaces and clocking blocks lesson covers input skew semantics in detail.
- **One monitor per interface.** Two monitors on the same bus produce duplicate transactions and double count in scoreboards and coverage.
- **Monitors may also sample timing or construct sub-transactions** (for example per-beat items plus an assembled burst item on separate analysis ports), but keep ports clearly named and typed.

### The driver and sequencer link

A driver pulls sequence items from its sequencer, translates them into pin-level activity through the virtual interface, and reports completion. The sequencer is a parameterised component that arbitrates between sequences and forwards items to the driver.

~~~systemverilog
class bus_driver extends uvm_driver #(bus_item);
  \`uvm_component_utils(bus_driver)

  virtual bus_if vif;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
      \`uvm_fatal("VIF", $sformatf("virtual bus_if missing at %s", get_full_name()))
  endfunction

  virtual task run_phase(uvm_phase phase);
    bus_item req;
    bus_item rsp;
    forever begin
      seq_item_port.get_next_item(req);

      @(posedge vif.clk);
      vif.valid <= 1'b1;
      vif.write <= req.write;
      vif.addr  <= req.addr;
      vif.data  <= req.data;

      do @(posedge vif.clk); while (!vif.ready);
      vif.valid <= 1'b0;

      // Optional response back to the originating sequence
      rsp = bus_item::type_id::create("rsp");
      rsp.set_id_info(req);
      rsp.addr  = req.addr;
      rsp.data  = req.data;
      rsp.write = req.write;
      rsp.resp  = 2'b00;
      seq_item_port.item_done();
      rsp_port.write(rsp);
    end
  endtask
endclass
~~~

- The driver is connected to the sequencer in the agent's connect phase: \`drv.seq_item_port.connect(sqr.seq_item_export)\`.
- \`get_next_item(req)\` blocks until a sequence item is available; \`item_done()\` tells the sequencer the item was consumed so the sequence can proceed. For the response path, \`rsp.set_id_info(req)\` copies sequence and transaction IDs so \`get_response\` can match the response to the request.
- The driver is parameterised by the transaction type (\`uvm_driver#(bus_item)\`) just like the sequencer (\`uvm_sequencer#(bus_item)\`) so ports are type-checked at compile time.

## The environment: assembling and wiring components

An environment (\`uvm_env\`) is the integration layer for one design block. It creates the agents, reference model, scoreboard, coverage subscriber and virtual sequencer, retrieves its configuration and connects everything in \`connect_phase\`.

| Component | Base class | Responsibility | Connects via |
|---|---|---|---|
| Driver | \`uvm_driver#(REQ, RSP)\` | Convert transactions into pin wiggles | \`seq_item_port\` to sequencer, virtual interface to pins |
| Sequencer | \`uvm_sequencer#(REQ, RSP)\` | Arbitrate sequences and deliver items | \`seq_item_export\` to driver; sequence start target |
| Monitor | \`uvm_monitor\` | Sample pins into transactions | \`uvm_analysis_port\` to subscribers |
| Agent | \`uvm_agent\` | Group protocol components, active/passive | Forwards analysis port; exposes sequencer when active |
| Reference model | \`uvm_component\` or pure class | Predict expected behaviour | Analysis imp(s) in, analysis port(s) out |
| Scoreboard | \`uvm_scoreboard\` | Compare expected versus actual transactions | One or more \`uvm_analysis_imp\` ports |
| Coverage | \`uvm_subscriber#(T)\` | Sample transactions into covergroups | \`analysis_export\` (built-in imp) |
| Virtual sequencer | \`uvm_sequencer\` | Hold handles to physical sequencers | Handles assigned in env connect phase |
| Environment | \`uvm_env\` | Build, configure and wire everything | Analysis and sequencer connections |
| Test | \`uvm_test\` | Configuration, overrides, sequences, objections | Starts virtual or physical sequences |

~~~systemverilog
class env extends uvm_env;
  \`uvm_component_utils(env)

  env_cfg               cfg;
  bus_agent             agent;
  bus_model             model;
  bus_scoreboard        scb;
  bus_coverage          cov;
  bus_virtual_sequencer vseqr;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    if (!uvm_config_db#(env_cfg)::get(this, "", "cfg", cfg))
      \`uvm_fatal("CFG", $sformatf("env_cfg missing at %s", get_full_name()))

    // Forward the agent configuration handle to the agent under this env
    uvm_config_db#(agent_cfg)::set(this, "agent", "cfg", cfg.agent);

    agent = bus_agent::type_id::create("agent", this);
    model = bus_model::type_id::create("model", this);
    scb   = bus_scoreboard::type_id::create("scb", this);
    if (cfg.enable_coverage)
      cov = bus_coverage::type_id::create("cov", this);
    vseqr = bus_virtual_sequencer::type_id::create("vseqr", this);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);

    // Actual observations: monitor -> agent.ap -> scoreboard actual stream
    agent.ap.connect(scb.actual_imp);

    // Reference model: input transactions in, expected transactions out
    agent.ap.connect(model.analysis_export);
    model.ap.connect(scb.expected_imp);

    // Coverage subscriber (optional per configuration)
    if (cov != null)
      agent.ap.connect(cov.analysis_export);

    // Virtual sequencer reach: physical sequencer handles, active agents only
    if (agent.sqr != null)
      vseqr.bus_sqr = agent.sqr;
  endfunction
endclass
~~~

Points to notice in the wiring:

- **Analysis ports fan out.** \`agent.ap\` connects to the scoreboard's actual imp, the model's input export and the coverage subscriber. Each \`write\` call invokes subscribers in connection order. Subscribers must treat items as read-only or clone them before storing; the monitor created a fresh item and never touches it again after publishing, so all subscribers see a stable snapshot.
- **Model-driven expected stream.** The reference model receives actual transactions (or, in other designs, stimulus predictions from a predictor), computes expected results and publishes them on \`model.ap\`, which connects to the scoreboard's expected imp. Another common pattern is for the scoreboard to embed the reference model; both are valid as long as expected and actual streams reach the comparison point with enough information to match them.
- **Optional components.** The coverage subscriber is created only when \`cfg.enable_coverage\` is set, and the connect code checks \`cov != null\` before connecting. This keeps a smoke test fast without editing the environment.
- **Forwarding configuration.** The test sets \`env_cfg\` on the env; the env forwards \`cfg.agent\` to the agent with a relative scope \`"agent"\` (which resolves to \`uvm_test_top.env.agent\` because env calls \`set(this, "agent", ...)\`). Alternatively the test sets \`cfg \` on both env and agent paths; forwarding in env keeps the test's config_db calls minimal and works for sub-environments.
- **Connections only in connect_phase.** All ports, imps and exports are created during build (in constructors for \`uvm_subscriber\` and \`uvm_analysis_imp\`, or in build_phase for analysis ports). Connecting in connect_phase guarantees the other endpoint exists.

### Multiple analysis streams in a scoreboard

A scoreboard often receives more than one stream. UVM's \`uvm_analysis_imp\` class implements the \`write\` method for one stream; to have several imps in one component, declare suffixed imp classes with the \`uvm_analysis_imp_decl\` macro at package scope:

~~~systemverilog
// At package scope, outside any class
\`uvm_analysis_imp_decl(_expected)
\`uvm_analysis_imp_decl(_actual)

class bus_scoreboard extends uvm_scoreboard;
  \`uvm_component_utils(bus_scoreboard)

  uvm_analysis_imp_expected #(bus_item, bus_scoreboard) expected_imp;
  uvm_analysis_imp_actual   #(bus_item, bus_scoreboard) actual_imp;

  bus_item exp_q[$];
  bus_item act_q[$];

  int unsigned match_count;
  int unsigned mismatch_count;

  function new(string name, uvm_component parent);
    super.new(name, parent);
    expected_imp = new("expected_imp", this);
    actual_imp   = new("actual_imp", this);
  endfunction

  // Called when the reference model publishes an expected item
  function void write_expected(bus_item t);
    bus_item c;
    $cast(c, t.clone());
    exp_q.push_back(c);
    try_compare();
  endfunction

  // Called when the monitor publishes an observed item
  function void write_actual(bus_item t);
    bus_item c;
    $cast(c, t.clone());
    act_q.push_back(c);
    try_compare();
  endfunction

  // Compare whenever both sides have at least one item
  function void try_compare();
    bus_item e, a;
    while (exp_q.size() > 0 && act_q.size() > 0) begin
      e = exp_q.pop_front();
      a = act_q.pop_front();
      if (e.compare(a)) begin
        match_count++;
      end else begin
        mismatch_count++;
        \`uvm_error("SCB", $sformatf("Mismatch exp=%s act=%s", e.convert2string(), a.convert2string()))
      end
    end
  endfunction

  virtual function void check_phase(uvm_phase phase);
    super.check_phase(phase);
    if (exp_q.size() != 0 || act_q.size() != 0)
      \`uvm_error("SCB", $sformatf("Unmatched items: expected=%0d actual=%0d", exp_q.size(), act_q.size()))
  endfunction

  virtual function void report_phase(uvm_phase phase);
    \`uvm_info("SCB", $sformatf("Scoreboard finished: matches=%0d mismatches=%0d", match_count, mismatch_count), UVM_NONE)
  endfunction
endclass
~~~

Why the two-queue design is safer than comparing inside \`write_actual\` alone:

- **Arrival order independence.** The model may publish expected before the monitor publishes actual, or the other way round depending on wiring order and processing latency. Comparing only when both queues are non-empty makes the scoreboard insensitive to which stream arrives first.
- **Cloning protects against aliasing.** \`t.clone()\` creates an independent copy before queuing, so later reuse or mutation by the publisher cannot corrupt queued entries. \`t.clone()\` returns a \`uvm_object\` handle; \`$cast\` restores the typed handle.
- **Residual checking in check_phase.** Items that never found a match are reported as errors rather than silently ignored. \`check_phase\` runs after the run phase before \`report_phase\`, making it the right place for end-of-test invariants.
- **Ordered versus reordered comparison.** The two-queue code compares in order. If a protocol allows out-of-order completions, key each item by ID/address using associative arrays (\`bus_item exp_by_id[int]\`) and erase matched keys; report any remaining keys at the end.
- **Comparison semantics.** \`uvm_object::compare\` uses field automation if registered, otherwise \`do_compare\`; define \`do_compare\` or a custom \`compare_fields\` when some fields (timestamps, internal IDs) should be ignored.

### Coverage subscriber

Functional coverage is usually collected in a subscriber connected to the same monitor analysis stream. \`uvm_subscriber#(T)\` already contains an analysis imp named \`analysis_export\` and requires you to implement \`write(T t)\`:

~~~systemverilog
class bus_coverage extends uvm_subscriber #(bus_item);
  \`uvm_component_utils(bus_coverage)

  covergroup cg with function sample(bus_item t);
    option.per_instance = 1;
    cp_write: coverpoint t.write {
      bins rd = {1'b0};
      bins wr = {1'b1};
    }
    cp_addr_region: coverpoint t.addr[11:8] {
      bins low  = {4'h0, 4'h1};
      bins mid  = {[4'h2:4'hE]};
      bins high = {4'hF};
    }
    cp_size: coverpoint t.size {
      bins b1 = {3'd1};
      bins b2 = {3'd2};
      bins b4 = {3'd4};
      bins b8 = {3'd0};   // encoded value if 3'd0 represents 8 bytes in your protocol
    }
    x_write_addr: cross cp_write, cp_addr_region;
  endgroup

  function new(string name, uvm_component parent);
    super.new(name, parent);
    cg = new();
  endfunction

  virtual function void write(bus_item t);
    cg.sample(t);
  endfunction
endclass
~~~

- The subscriber is connected in env connect_phase with \`agent.ap.connect(cov.analysis_export)\`.
- Using \`covergroup ... with function sample(...)\` lets the covergroup sample fields directly from the transaction argument without copying them into component variables first.
- Keep coverage sampling passive: no state changes to the transaction, no blocking waits in \`write\` (it is a function and must execute in zero time). Coverage subscribers should be fast; complex checks belong in the scoreboard or assertions.

## Virtual sequencer and virtual sequences

A **virtual sequencer** is a sequencer that is not connected to any driver. Its job is to hold handles to the physical sequencers in the environment so a **virtual sequence** running on it can start sub-sequences on several interfaces and coordinate them:

~~~systemverilog
class bus_virtual_sequencer extends uvm_sequencer;
  \`uvm_component_utils(bus_virtual_sequencer)

  bus_sequencer   bus_sqr;
  cfg_sequencer   cfg_sqr;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction
endclass

class base_vseq extends uvm_sequence;
  \`uvm_object_utils(base_vseq)
  \`uvm_declare_p_sequencer(bus_virtual_sequencer)

  function new(string name = "base_vseq");
    super.new(name);
  endfunction
endclass

class smoke_vseq extends base_vseq;
  \`uvm_object_utils(smoke_vseq)

  function new(string name = "smoke_vseq");
    super.new(name);
  endfunction

  virtual task body();
    cfg_write_seq  cfg_seq;
    bus_write_seq  wr_seq;
    bus_read_seq   rd_seq;

    if (p_sequencer.cfg_sqr != null) begin
      cfg_seq = cfg_write_seq::type_id::create("cfg_seq");
      cfg_seq.start(p_sequencer.cfg_sqr);
    end

    repeat (4) begin
      wr_seq = bus_write_seq::type_id::create("wr_seq");
      wr_seq.start(p_sequencer.bus_sqr);

      rd_seq = bus_read_seq::type_id::create("rd_seq");
      rd_seq.start(p_sequencer.bus_sqr);
    end
  endtask
endclass
~~~

- \`uvm_declare_p_sequencer(bus_virtual_sequencer)\` declares a typed handle \`p_sequencer\` and casts \`m_sequencer\` to it automatically, so the sequence can access \`p_sequencer.bus_sqr\` with type checking. Without it, you would have to cast manually.
- The env assigns the physical sequencer handles in its connect phase (after agents built their sequencers) as shown earlier. Guard sequences against null handles for optional or passive agents.
- Virtual sequences are the natural home for multi-interface scenarios: configure then stream data, interleave reads and writes, wait for interrupts, retry on errors. They should use the standard sequence APIs (\`start\`, \`start_item\`/\`finish_item\` inside leaf sequences) rather than driving virtual interfaces directly.
- A virtual sequence can also contain only coordination logic (timing, waits on events from scoreboards/monitors) while all pin-level stimulus lives in leaf sequences targeted at physical sequencers.

## The base-test pattern

Tests are lightweight: they choose configuration and overrides, start sequences and control objections. Put the common setup in a \`base_test\` and let each test override only what differs.

~~~systemverilog
class base_test extends uvm_test;
  \`uvm_component_utils(base_test)

  env      e;
  env_cfg  cfg;

  function new(string name = "base_test", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    // Derived tests may have created/configured cfg before calling super.build_phase
    if (cfg == null)
      cfg = env_cfg::type_id::create("cfg");

    uvm_config_db#(env_cfg)::set(this, "env", "cfg", cfg);
    e = env::type_id::create("env", this);
  endfunction

  virtual function void start_of_simulation_phase(uvm_phase phase);
    super.start_of_simulation_phase(phase);
    uvm_top.print_topology();
  endfunction
endclass

class smoke_test extends base_test;
  \`uvm_component_utils(smoke_test)

  function new(string name = "smoke_test", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    // Configure before base_test publishes cfg and creates env
    cfg = env_cfg::type_id::create("cfg");
    cfg.agent.is_active = UVM_ACTIVE;
    cfg.enable_coverage = 1'b1;
    super.build_phase(phase);

    // Optional factory override: replace the default item/driver in this test only
    // uvm_factory::get().set_type_override_by_type(bus_item::get_type(), err_bus_item::get_type(), 1);
  endfunction

  virtual task run_phase(uvm_phase phase);
    smoke_vseq vseq;
    phase.raise_objection(this);

    vseq = smoke_vseq::type_id::create("vseq");
    vseq.start(e.vseqr);

    // Let remaining bus activity and scoreboard checks observe the final items
    #200ns;
    phase.drop_objection(this);
  endtask

  virtual function void report_phase(uvm_phase phase);
    uvm_report_server srv = uvm_report_server::get_server();
    \`uvm_info("TEST", $sformatf("UVM_ERROR=%0d UVM_FATAL=%0d", srv.get_severity_count(UVM_ERROR), srv.get_severity_count(UVM_FATAL)), UVM_NONE)
  endfunction
endclass
~~~

Test pattern rules:

- **Raise the objection before starting sequences** and drop it only after the sequence completes and any trailing bus/scoreboard latency has drained (here a fixed delay; alternatively a monitor-driven event or drain time). With no objection raised during run_phase, UVM ends the run phase immediately and no stimulus happens.
- **Configure in derived tests before \`super.build_phase\`** when the base class publishes configuration and creates the env in its build_phase. Any change made after \`super.build_phase\` is too late for components that already built.
- **Start virtual sequences on the virtual sequencer**, physical sequences on the right physical sequencer. A test that starts all sequences on the virtual sequencer without handles simply does nothing or hangs.
- **Check test results through standard reporting.** Counting \`UVM_ERROR\` / \`UVM_FATAL\` with \`uvm_report_server\` gives a single summary line; CI can grep the standard UVM report summary at the end of simulation as well.
- **Keep tests thin.** A test that contains long stimulus code is a sign that a sequence or virtual sequence should exist instead; tests should be easy to diff and understand.

## Reuse from block to subsystem to chip

The architecture above scales by composition:

- **Block-level env:** active agent drives the DUT input interface, passive agent monitors the DUT output interface (or both active if the DUT is a slave on one side). Scoreboard and coverage are fully enabled.
- **Subsystem env:** instantiates several block-level environments or agents, each configured active or passive according to whether the DUT (a subsystem) sits between them or drives them. Sub-env virtual sequencers are composed: the subsystem virtual sequencer holds handles to child virtual sequencers or their physical sequencers, and a top-level virtual sequence coordinates cross-block scenarios.
- **Chip-level env:** most agents around the DUT are passive (the DUT drives those interfaces); active agents remain only on interfaces the testbench must drive (for example a host configuration bus or a debug port). The same agent classes, scoreboards and coverage subscribers are reused unchanged because active/passive mode is configuration, not a different class.
- **Factory overrides at any level:** tests swap transaction types, drivers, monitors or virtual sequences through the factory; the env code stays untouched. Use overrides sparingly and document them, because too many overrides make the actual topology hard to trace; \`print_topology()\` in start_of_simulation is your debugging aid.
- **Interfaces, configs and glue at each level:** keep configuration objects hierarchical (top env cfg holds child env/agent cfgs) so one test can adjust any knob by walking a clear object graph, and let each level publish only what its children need.

## Common beginner mistakes

1. **Creating driver and sequencer in passive agents.** A passive agent must only instantiate its monitor (and analysis port). An extra driver drives contention on the interface and an unused sequencer wastes resources and confuses virtual sequence wiring.
2. **Connecting analysis ports in build_phase.** Analysis ports/imps may not exist yet when a parent builds before a child. Create ports in build (or constructors) and make all \`connect()\` calls in \`connect_phase\`.
3. **Forgetting \`super.build_phase(phase)\` or \`super.connect_phase(phase)\`.** Base-class build handles field automation/config settings and base connect runs legacy hooks; skipping super is a classic source of silent UVM misbehaviour.
4. **Reusing the same transaction handle for every monitor sample.** Storing the handle in scoreboard queues without cloning makes every queued entry point to the same mutated object. Create a new item per transfer or clone before publishing/queueing.
5. **Declaring multiple imps without \`uvm_analysis_imp_decl\`.** Two \`uvm_analysis_imp\` members in one component both expect \`write\`, causing a conflict; use suffixed macro declarations (\`_expected\`, \`_actual\`) and implement \`write_expected\` / \`write_actual\`.
6. **Comparing when only one stream has arrived.** A scoreboard that assumes expected always arrives before actual (or vice versa) fails under different wiring or processing latency. Use dual queues and compare when both are non-empty, or compare in check_phase with explicit ordering rules.
7. **Not reporting leftover items.** Transactions still queued at end of test indicate missing responses or dropped items; check queues in \`check_phase\` and fail the test.
8. **Sharing one mutable config object across agents with different settings.** Mutating a shared handle affects all holders; clone configs per instance or finalise values before building children.
9. **Forgetting to forward configuration to children.** The env/tests must publish each child's config handle on the child's scope (or the child fetches it from the correct path); otherwise the child reads default/null config and either fatals or silently misbehaves (for example an agent defaults to active when passive was intended).
10. **Null virtual sequencer handles.** Assigning \`vseqr.bus_sqr = agent.sqr\` unconditionally when the agent is passive leaves a null handle; a virtual sequence that calls \`start\` on it crashes. Guard assignments and sequence usage.
11. **No objection or objection dropped too early.** Without raising an objection in run_phase, the phase ends immediately; dropping right after \`seq.start\` without waiting for outstanding responses/traffic can truncate the test. Wait for completion signals or add a deliberate drain delay.
12. **Starting physical sequences on the virtual sequencer.** A virtual sequencer has no driver attached, so item handshakes never complete. Start leaf sequences on the physical sequencer handles (\`p_sequencer.bus_sqr\` or direct handle).
13. **Sampling every clock instead of on handshakes.** Publishing idle cycles or duplicated beats causes scoreboard mismatch floods and meaningless coverage. Qualify monitor sampling with protocol valid/ready/last conditions and use clocking blocks to avoid races.
14. **Letting the environment generate stimulus.** Env code that starts sequences or drives signals mixes integration with test intent and makes reuse impossible. Keep stimulus in sequences/virtual sequences started by tests.
15. **Instantiating components with \`new\` instead of \`type_id::create\`.** Bypassing the factory prevents test-specific overrides of drivers, monitors or items. Use factory creation for every component and object that a test might customise.

## Practice exercises

### Exercise 1: Active and passive agent with forwarded analysis port

Build a complete \`bus_agent\` containing \`bus_driver\`, \`bus_sequencer\`, \`bus_monitor\` and a forwarding \`ap\`, configured by an \`agent_cfg\` with \`is_active\`. Write a minimal bus interface where the test can also toggle a simple request/acknowledge handshake (or use a loopback responder in the interface/module so an active driver completes transfers). Connect \`agent.ap\` to a small collector subscriber that stores received items and prints a count. Run two tests: active mode where a sequence issues 8 transactions and the collector must see 8 items; passive mode where the agent has no driver/sequencer and the collector sees completed handshakes when the test's responder logic generates 5 transactions on the interface. Print the component topology in both runs and confirm the passive topology has no follower/sequencer children under the agent.

Hint: in passive mode, ensure the interface handshake still completes - the driver is missing, so either the top-level module or a friend responder must generate valid/ready activity for the monitor to observe. Check \`agent.sqr == null\` in env connect before assigning virtual sequencer handles.

**Worked solution outline:** Agent build gets cfg/vif, creates mon, ap and (if active) drv/sqr, connect links mon.ap to ap and drv.seq_item_port to sqr.seq_item_export. Collector is a uvm_subscriber#(bus_item) storing a queue in write. Active test starts a sequence on the agent sequencer, driver drives each item through the interface with valid/ready, monitor creates a fresh item on valid&&ready and publishes via mon.ap -> agent.ap -> collector; count is 8. Passive test uses responder logic and no sequence; count is 5; print_topology shows only mon under agent and env connect guards null sqr. Collector queue shows distinct items (verify no aliasing by printing first and last IDs or values).

### Exercise 2: Environment with reference model, scoreboard, coverage and optional subscriber

Extend Exercise 1 into an environment with the agent, a simple reference model that predicts expected responses from observed write/read transactions (for example reads return the last written data for the same address, maintaining an associative array memory), a scoreboard with \`_expected\` and \`_actual\` imps using dual queues, and an optional coverage subscriber enabled by config. Wire \`agent.ap\` to the model input and coverage subscriber, \`model.ap\` to the scoreboard expected imp, and \`agent.ap\` to the scoreboard actual imp. Run 50 random writes and reads through a sequence; confirm scoreboard matches equals the number of completed reads (plus writes if the model also predicts write responses) and no mismatches/leftovers; disable coverage in config and confirm topology still runs cleanly without the subscriber.

Hint: clone items both when the model stores them and when the scoreboard queues them. Compare on both queues becoming non-empty. Use an associative array keyed by address in the model to predict read data. For coverage, sample write, address region and response fields in a covergroup with a cross.

**Worked solution outline:** Model extends uvm_component with uvm_analysis_imp#(bus_item, bus_model) (or macro-suffixed imp) and uvm_analysis_port#(bus_item) ap; in write(t), if write stores mem[t.addr]=t.data, else emits expected read item with data=mem.exists(addr)?mem[addr]:default; post_randomize on read data? Sequence generates writes before reads for defined addresses or model handles unknowns. Scoreboard dual queues compare clones and check_phase reports leftovers. Coverage subscriber samples items; env creates it conditionally and connects conditionally. Run shows matches_count equal expected items, mismatches 0, leftovers 0; with coverage disabled topology lacks cov and simulation still passes.

### Exercise 3: Virtual sequencer coordinating configuration and bus traffic

Add a second simple interface/agent (for example a configuration register interface with a \`cfg_sequencer\`) and a virtual sequencer holding \`bus_sqr\` and \`cfg_sqr\`. Write a virtual sequence that first runs a configuration sequence on \`cfg_sqr\` (for example three register writes), then performs four write/read pairs on \`bus_sqr\` using leaf sequences. Start the virtual sequence from a test's \`run_phase\` with an objection and have the scoreboard/model verify all resulting bus transactions. Then change the test to instantiate the bus agent in passive mode with a module-level responder and modify the virtual sequence to skip \`bus_sqr\` when its handle is null while still running configuration writes; verify the test still compiles and the guarded path does not crash.

Hint: env connect assigns \`vseqr.bus_sqr = agent.sqr\` only when active and assigns the cfg sequencer handle always; virtual sequence uses \`uvm_declare_p_sequencer(virtual_sequencer)\` and checks handles before starting sub-sequences. Make leaf sequences obtain their sequencer through the \`start(sequencer)\` argument rather than hard-coded paths.

**Worked solution outline:** second interface/agent/sequencer similar to bus agent (could be a simple req/ack register interface). Virtual sequencer class declares both sequencer handles; env creates it in build, assigns handles in connect with null guard for bus. Virtual sequence extends uvm_sequence with uvm_declare_p_sequencer, body starts cfg_write_seq on p_sequencer.cfg_sqr, then loops creating bus write/read sequences and starting them on p_sequencer.bus_sqr. Test raises objection, creates and starts vseq on e.vseqr, waits, drops objection. Active run completes config + 8 bus transfers with scoreboard matches; passive variant with responder exercises guard and still passes config portion.

## Summary

- A UVM testbench is a component tree built during build_phase (top-down), connected in connect_phase (bottom-up) and executed in run_phase under objection control. The test is top-level; the environment is the integration layer; agents are the reusable protocol units.
- An agent contains a monitor always, and a driver plus sequencer only in active mode; an agent configuration object (is_active, knobs, has_coverage) and virtual interface are obtained via uvm_config_db. The agent forwards monitor transactions through its own analysis port.
- The monitor samples only on protocol handshakes (ideally with clocking blocks), creates fresh transactions or clones before publishing, and publishes on a uvm_analysis_port. The driver pulls items via seq_item_port and completes with item_done(), optionally returning a response via rsp_port.
- The environment instantiates agents, reference model, scoreboard, coverage subscriber and virtual sequencer; connects agent.ap to the scoreboard/model/coverage, model.ap to the scoreboard expected stream, and assigns physical sequencer handles to the virtual sequencer for active agents.
- Scoreboards with multiple input streams declare suffixed imps with uvm_analysis_imp_decl, clone incoming items, compare when both queues have data (or keyed by ID for out-of-order), and check leftovers in check_phase. Coverage subscribers extend uvm_subscriber#(T), implement write(T), and sample covergroups declared with sample arguments.
- Virtual sequencers hold physical sequencer handles; virtual sequences use uvm_declare_p_sequencer and start leaf sequences on those handles to coordinate multi-interface scenarios. Guard against null handles for passive agents.
- Base tests publish config, create the env, start virtual sequences in run_phase with objections and report UVM_ERROR/UVM_FATAL counts. Derived tests configure cfg and register factory overrides before super.build_phase, keeping stimulus in sequences and leaving env/agents unchanged.
- Reuse across block, subsystem and chip levels is achieved by configuring agents active or passive, composing envs and virtual sequencers, and applying factory overrides at the test level.

## Interview questions & answers

**Q1. What is the difference between an agent, an environment and a test in UVM?** **A:** An agent is the reusable protocol unit for one interface, containing driver, sequencer and monitor (or only monitor when passive) plus configuration and analysis port. An environment is the integration layer for a design block: it instantiates agents, reference model, scoreboard, coverage subscriber and virtual sequencer, and connects them. A test is the scenario layer: it chooses configuration and factory overrides, creates the env, starts sequences during run_phase with objections, and reports results. Tests should not contain wiring or protocol driving; environments should not generate stimulus.

**Q2. How do you make an agent active or passive, and what changes?** **A:** Provide an agent configuration object with an is_active field of type uvm_active_passive_enum (UVM_ACTIVE or UVM_PASSIVE), set via uvm_config_db before the agent is built (typically by the test through env forwarding, or directly in the test's build_phase). In active mode the agent creates driver, sequencer and monitor and connects seq_item_port to seq_item_export; in passive mode it creates only the monitor (and its analysis port) so it still publishes observed transactions to the env. uvm_agent also has its own is_active field and get_is_active().

**Q3. Why does an agent expose an analysis port instead of letting the env connect directly to the monitor?** **A:** Encapsulation and reuse. The environment connects to agent.ap regardless of agent internals; the agent forwards monitor items to its analysis port with mon.ap.connect(ap). If the monitor implementation or internal structure changes, env wiring does not. The agent port is also a convenient single connection point for fan-out to scoreboard, model and coverage.

**Q4. How should a monitor sample transactions, and what mistakes cause duplicate or corrupt items?** **A:** Sample only on completed protocol handshakes (for example valid && ready at a clock edge, or after assembling all beats of a burst until last), using clocking blocks or stable pre-edge signals to avoid races with the driver. Create a fresh transaction object for each published item (or clone before publishing) because subscribers store handles; reusing one object corrupts all queued items. Use exactly one monitor per interface; sampling every clock or adding a second monitor creates duplicates.

**Q5. Explain the role of build_phase and connect_phase in a UVM environment.** **A:** build_phase runs top-down: the test publishes configuration and overrides, env retrieves its config and creates agents/scoreboard/model/coverage/virtual sequencer, and agents create their children based on active mode. Ports, exports, imps and analysis ports are created here (or in constructors). connect_phase runs bottom-up after all components exist: it connects analysis ports to subscriber imps, driver seq_item_port to sequencer seq_item_export, and assigns virtual sequencer handles. Connecting in build_phase risks connecting to ports that the other component has not created yet.

**Q6. What is uvm_analysis_imp_decl used for?** **A:** A uvm_analysis_imp#(T, IMPL) implements the write method for one analysis stream, so multiple default imps in one component would conflict. uvm_analysis_imp_decl(_suffix) (declared at package scope) generates a class uvm_analysis_imp_suffix#(T, IMPL) whose write method calls write_suffix(T t) on the implementing component. A scoreboard receiving expected and actual streams declares uvm_analysis_imp_decl(_expected) and uvm_analysis_imp_decl(_actual), instantiates both imps, and implements write_expected and write_actual.

**Q7. How does a scoreboard handle expected and actual transactions reliably?** **A:** Clone incoming items (via clone plus cast) before storing, put expected and actual streams into separate queues (or associative arrays keyed by ID/address for out-of-order protocols), and compare whenever both sides have data so arrival order does not matter. Report mismatches with uvm_error, and in check_phase fail or report any leftover expected/actual items. For in-order protocols pop queues head-to-head; for reordered protocols match by key and erase entries. Define compare/do_compare fields deliberately, ignoring timestamps or internal IDs when appropriate.

**Q8. How do you collect functional coverage in a UVM environment?** **A:** Create a coverage component extending uvm_subscriber#(T) that declares one or more covergroups (often with function sample of the transaction type), samples in the virtual write(T t) function, and is connected to the monitor/agent analysis port via cov.analysis_export in env connect_phase. Subscriber write is a zero-time function, so keep it non-blocking and passive. Optionally instantiate the coverage component conditionally from config.

**Q9. What is a virtual sequencer and why is it useful?** **A:** A virtual sequencer is a uvm_sequencer (usually not parameterised with a protocol item and not connected to any driver) that holds handles to physical sequencers in the environment. A virtual sequence running on it uses uvm_declare_p_sequencer to access those handles and coordinates sub-sequences across interfaces, for example configuring a DUT then streaming data or interleaving traffic from several agents. It centralises multi-interface scenarios and scenario-level synchronisation.

**Q10. How does a test start stimulus and control when simulation ends?** **A:** In run_phase (or main_phase etc.) the test calls phase.raise_objection(this), creates and starts its sequences or virtual sequences on the appropriate sequencer, waits for them to complete and for any outstanding bus/scoreboard activity to drain, then calls phase.drop_objection(this). UVM ends the run phase when all objections are dropped (subject to drain time). Starting sequences without an objection means the phase ends immediately; dropping too early truncates the test.

**Q11. What is the base-test pattern and how do derived tests customise it?** **A:** base_test contains shared build-phase setup: create or accept a configuration object, publish it via uvm_config_db, create the environment, optionally print topology and report error counts. Derived tests extend base_test, create and configure cfg and register factory overrides before calling super.build_phase(phase), and implement run_phase to start scenario-specific sequences with objections. This keeps environment and agents untouched while each test changes configuration, overrides and sequence selection only.

**Q12. How does the same agent work at block level actively and at chip level passively?** **A:** Active/passive is purely configuration: agent_cfg.is_active drives whether driver and sequencer are created in build and connected in connect. At block level the test configures active agents to drive DUT inputs; at chip level interfaces driven by the DUT or its neighbours use passive agents that create only the monitor and analysis port. Because the monitor, agent analysis port, scoreboards and coverage subscribers are identical in both modes, the environment reuses the same classes with different configuration objects.

**Q13. Why should the environment not generate stimulus?** **A:** The environment represents reusable infrastructure: creating components, publishing/forwarding configuration and wiring ports. Stimulus encodes test intent and varies between tests, so it belongs in sequences and virtual sequences started by tests. Keeping stimulus out of the environment lets different tests reuse the env unchanged, keeps environments composable into subsystem/chip envs, and makes test failures easier to localise.

## References

- Accellera, *Universal Verification Methodology (UVM) 1.2 User's Guide*, 2014 - agent, driver, sequencer, monitor, scoreboard, subscriber, virtual sequencer and testbench architecture chapters.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Reference Implementation* - \`uvm_agent\`, \`uvm_env\`, \`uvm_monitor\`, \`uvm_driver\`, \`uvm_sequencer\`, \`uvm_scoreboard\`, \`uvm_subscriber\` and analysis port classes.
- Accellera, *Universal Verification Methodology (UVM) 1.2 Class Reference* - \`uvm_analysis_port\`, \`uvm_analysis_imp_decl\`, \`uvm_sequence\`, \`uvm_declare_p_sequencer\` and phase APIs.
- Chris Spear and Greg Tumbush, *SystemVerilog for Verification*, 3rd edition, Springer, 2012 - layered testbench architecture, reusable agents and scoreboard/coverage patterns.

Original prose and examples only; no copyrighted specification text is reproduced.`,
    academic: {
      prerequisites: ['factory-configuration', 'uvm-phases', 'uvm-monitor', 'uvm-scoreboard', 'uvm-sequencer', 'uvm-driver'],
      outcomes: [
        'Design a reusable UVM agent containing driver, sequencer, monitor and forwarding analysis port, with active/passive mode controlled by configuration',
        'Write monitors that sample on protocol handshakes, publish fresh or cloned transactions and avoid aliasing and race bugs',
        'Compose a UVM environment that instantiates and wires agents, reference model, scoreboard, coverage subscriber and virtual sequencer in the correct phases',
        'Build scoreboards with multiple suffixed analysis imps, cloned expected/actual queues, keyed or ordered comparison and leftover checking',
        'Collect functional coverage with uvm_subscriber and covergroups using sample arguments',
        'Implement virtual sequencer and virtual sequences with p_sequencer handles to coordinate traffic across multiple interfaces',
        'Implement a base-test pattern with configuration, overrides, run-phase objections and clean reporting, and extend it for new tests'
      ],
      glossary: [
        { term: 'Agent', definition: 'A reusable UVM component grouping the driver, sequencer and monitor for one protocol interface, with an active or passive mode and a forwarding analysis port.' },
        { term: 'Passive agent', definition: 'An agent configured with UVM_PASSIVE that instantiates only its monitor and analysis port, observing an interface that is driven by another component.' },
        { term: 'Environment (env)', definition: 'A uvm_env component that instantiates agents, scoreboard, reference model, coverage subscriber and virtual sequencer and wires them together in connect_phase.' },
        { term: 'Analysis port fan-out', definition: 'Connecting one analysis port to multiple subscribers (scoreboard, model, coverage) so every published transaction is delivered to each in connection order.' },
        { term: 'uvm_analysis_imp_decl', definition: 'A macro declared at package scope that creates an analysis imp class with a suffixed write callback, enabling multiple input streams in one component.' },
        { term: 'Reference model', definition: 'A component or model that predicts expected DUT behaviour from observed stimulus and publishes expected transactions to a scoreboard.' },
        { term: 'Subscriber', definition: 'A uvm_subscriber#(T) component with a built-in analysis_export and a write(T) function, commonly used for functional coverage.' },
        { term: 'Virtual sequencer', definition: 'A sequencer not connected to a driver that holds handles to physical sequencers, used by virtual sequences to coordinate multi-interface scenarios.' },
        { term: 'Virtual sequence', definition: 'A sequence running on a virtual sequencer that starts leaf sequences on physical sequencers, typically using uvm_declare_p_sequencer for typed access.' },
        { term: 'Base test', definition: 'A uvm_test superclass holding shared build-phase setup (configuration, env creation) that concrete tests extend to add overrides, config and sequences.' }
      ],
      quiz: [
        {
          id: 'uvm-agents-environment-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'Which set of children does a UVM agent create when configured as passive (UVM_PASSIVE)?',
          options: [
            'Driver, sequencer and monitor',
            'Driver and monitor only',
            'Monitor only (plus its analysis port)',
            'No children at all'
          ],
          answer: 2,
          explanation: 'A passive agent observes the interface and therefore creates its monitor and analysis port only; driver and sequencer are created only for an active agent.'
        },
        {
          id: 'uvm-agents-environment-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'In which phase should an environment connect agent.ap to scoreboard imps and assign virtual sequencer handles?',
          options: [
            'build_phase, because everything is created there',
            'connect_phase, because all components and ports have been created and ports are valid only after build completes',
            'run_phase, just before starting sequences',
            'new(), inside the environment constructor'
          ],
          answer: 1,
          explanation: 'Ports, exports and imps are created during build (or constructors) and connect_phase runs bottom-up after all build_phase executions, so all connection targets exist. Connecting in build can reference ports not yet created.'
        },
        {
          id: 'uvm-agents-environment-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A scoreboard must receive expected items from a reference model and actual items from a monitor. What is the standard UVM mechanism to implement two imp ports with distinct callbacks in the same scoreboard class?',
          options: [
            'Declare two uvm_analysis_imp members with the same name and let the last one win',
            'Use uvm_analysis_imp_decl(_expected) and uvm_analysis_imp_decl(_actual) at package scope, instantiate both imps and implement write_expected and write_actual',
            'Connect both ports to a single uvm_analysis_imp and inspect the caller in write',
            'Use uvm_blocking_get_port for both streams'
          ],
          answer: 1,
          explanation: 'uvm_analysis_imp_decl generates a suffixed imp class whose write method calls write_suffix in the component. Separate suffixes give the scoreboard distinct write_expected and write_actual callbacks for the two streams.'
        },
        {
          id: 'uvm-agents-environment-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'A UVM environment should generate transactions and drive them directly; sequences are optional and mainly used for tests that need extra stimulus.',
          answer: 'False',
          explanation: 'Stimulus generation belongs in sequences and virtual sequences started by tests. The environment should only instantiate, configure and connect components so it stays reusable across tests and across block/subsystem/chip levels.'
        },
        {
          id: 'uvm-agents-environment-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'Describe the structure and wiring of a UVM environment containing an active bus agent, a reference model, a scoreboard and a coverage subscriber. Include the role of each component, how transaction flow is wired through analysis ports, and when connections are made.',
          answer: 'The environment (uvm_env) retrieves its env_cfg in build_phase, forwards the agent_cfg handle to the agent scope (or lets the test set it), and creates the agent, reference model, scoreboard, coverage subscriber and virtual sequencer using the factory. The active agent creates driver, sequencer and monitor plus an analysis port ap; in its connect_phase it connects mon.ap to ap and drv.seq_item_port to sqr.seq_item_export. In the env connect_phase, agent.ap connects to the scoreboard actual imp, to the reference model input (analysis export/imp) and to the coverage subscriber analysis_export. The model processes observed traffic and publishes expected items on model.ap, which connects to the scoreboard expected imp. The scoreboard declares suffixed imps via uvm_analysis_imp_decl(_expected/_actual), clones incoming items into expected and actual queues, compares when both sides have items, and checks leftovers in check_phase. The coverage subscriber (uvm_subscriber#(bus_item)) implements write to sample a covergroup. Connections are made in connect_phase after all build_phase executions so all ports and imps exist; the virtual sequencer receives physical sequencer handles in env connect_phase only when the agent is active.',
          explanation: 'Covers component roles, build vs connect timing, analysis port fan-out, model/scoreboard flow, multiple imps and coverage subscriber.'
        }
      ],
      labs: [
        {
          id: 'uvm-agents-environment-lab1',
          title: 'Active/passive agent with forwarded analysis port and collector subscriber',
          prompt: 'Implement bus_if, bus_item (addr, data, write), bus_driver, bus_sequencer, bus_monitor, bus_agent with forwarding ap, and agent_cfg with is_active. Implement a collector subscriber extending uvm_subscriber#(bus_item) that stores received items and prints a count. Write two tests: active mode where a simple sequence issues 8 items and the driver completes handshakes on the interface (use a module-level ready generator or loopback responder), and passive mode where the agent creates no driver/sequencer and interface handshakes are generated by testbench responder logic, with the monitor observing 5 transactions. Print topology in each run and verify distinct stored items in the collector.',
          expectedOutcome: 'Active run: agent contains drv, sqr, mon; collector receives 8 distinct items matching sequence transactions; topology shows driver and sequencer. Passive run: agent contains mon only; agent.sqr is null; collector receives 5 observed items; topology shows no driver/sequencer under agent. No item aliasing (all stored entries distinct).',
          solutionOutline: 'Define interface with clk, rst_n, valid, ready, addr, data, write. Driver drives valid/addr/data/write on posedge and waits for ready; create task run_phase get_next_item loop with item_done. Monitor on posedge when rst_n && valid && ready creates a fresh bus_item via type_id::create, copies fields and calls ap.write. Agent build gets cfg/vif via config_db, creates ap and mon, creates drv/sqr only if cfg.is_active == UVM_ACTIVE; connect links mon.ap to ap and drv.seq_item_port to sqr.seq_item_export. Collector subscriber stores t.clone() in a queue and counts. Tests configure cfg.is_active before super.build_phase; active test starts a sequence of 8 items on e.agent.sqr inside run_phase with objection; passive test toggles responder signals from module or test through vif to create 5 handshakes and runs long enough to monitor them. Print uvm_top.print_topology() in start_of_simulation_phase.',
          rubric: [
            { criterion: 'Agent builds active children conditionally and monitor always; passive agent has no driver/sequencer', weight: 25 },
            { criterion: 'Monitor samples only on valid&&ready handshakes and publishes fresh items through mon.ap to agent.ap', weight: 25 },
            { criterion: 'Active test completes 8 transactions with matching collector observations', weight: 20 },
            { criterion: 'Passive test observes 5 handshakes with no driver/sequencer and guarded null sequencer handling', weight: 20 },
            { criterion: 'Topology output and item distinctness verification included', weight: 10 }
          ],
          tool: 'Any IEEE 1800-2017 simulator with UVM 1.2 library'
        },
        {
          id: 'uvm-agents-environment-lab2',
          title: 'Full environment with model, scoreboard, coverage and virtual sequencer',
          prompt: 'Extend the bus agent into an environment containing a reference memory model, a scoreboard with expected/actual imps, an optional coverage subscriber and a virtual sequencer. The model predicts read data from previous writes using an associative array and publishes expected read transactions. The scoreboard uses suffixed imps, clones items into two queues and compares when both sides have items, checking leftovers in check_phase. Coverage samples write, address region and response. Add a second simple cfg interface/agent with its own sequencer; write a virtual sequencer holding both physical sequencer handles and a virtual sequence that first performs 3 configuration writes then 4 write/read pairs on the bus. Run the test and verify scoreboard matches and coverage sampling; disable coverage via config and confirm clean run.',
          expectedOutcome: 'Virtual sequence completes configuration and bus traffic; model publishes expected read items; scoreboard matches all expected/actual pairs with zero mismatches and zero leftovers; coverage subscriber samples items (or is absent when disabled without errors); topology shows env, agent, model, scb, cov (conditional), vseqr; passive/virtual sequence null-guard path demonstrated if tried.',
          solutionOutline: 'Define env_cfg with agent_cfg handle, enable_coverage, and cfg interface config; test creates cfg, sets fields and publishes to env in build before creating env via super.build_phase. Model implements uvm_analysis_imp#(bus_item, bus_model) and uvm_analysis_port#(bus_item) ap, with associative array mem indexed by addr; on write store data, on read emit expected item with data=mem[addr] (default if absent). Env build creates agent, model, scb, cov if enabled, vseqr (plus cfg agent if used); connect agent.ap to scb.actual_imp, model input export, cov.analysis_export; model.ap to scb.expected_imp; assign vseqr.bus_sqr = agent.sqr if not null and cfg_sqr = cfg_agent.sqr. Scoreboard with `uvm_analysis_imp_decl(_expected)/(_actual) clones and queues, compares on both non-empty, reports leftovers in check_phase and counts in report_phase. Virtual sequence uses `uvm_declare_p_sequencer, starts cfg writes on cfg_sqr, then loop of write_seq then read_seq on bus_sqr. Test run_phase raises objection, starts vseq on e.vseqr, waits drain time, drops objection. Coverage subscriber samples covergroup with function sample in write. Re-run with enable_coverage=0 and confirm cov null and clean pass.',
          rubric: [
            { criterion: 'Environment builds and connects agents, model, scoreboard, coverage subscriber and virtual sequencer in correct phases', weight: 20 },
            { criterion: 'Reference model predicts expected items and publishes them on its analysis port', weight: 15 },
            { criterion: 'Scoreboard uses suffixed analysis imps, clones items, compares robustly and checks leftovers in check_phase', weight: 25 },
            { criterion: 'Virtual sequencer and virtual sequence coordinate configuration and bus traffic across two interfaces with guarded handles', weight: 25 },
            { criterion: 'Coverage subscriber samples transactions and optional disabling via config runs cleanly', weight: 15 }
          ],
          tool: 'Any IEEE 1800-2017 simulator with UVM 1.2 library'
        }
      ],
      examples: [
        {
          id: 'uvm-agents-environment-ex1',
          title: 'Reusable active/passive agent, env wiring, dual-imp scoreboard, coverage subscriber and virtual sequence skeleton',
          language: 'uvm',
          notes: 'Illustrates the architecture described in the lesson. Combine with interface and top module that broadcast the virtual interface via uvm_config_db before run_test().',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Agent builds active or passive children according to config; monitor transactions fan out to scoreboard, model and coverage; expected and actual streams compare with zero mismatches/leftovers in a clean run; virtual sequence runs configuration and bus traffic in order; topology matches the configured hierarchy.'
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
      tags: ['uvm', 'agent', 'environment', 'active-passive', 'monitor', 'scoreboard', 'coverage', 'subscriber', 'virtual-sequencer', 'testbench-architecture']
    }
  },
];
