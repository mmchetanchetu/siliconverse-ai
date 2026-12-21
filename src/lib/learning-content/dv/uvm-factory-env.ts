import type { LearningTopic } from '../types';

export const dvUvmFactoryEnvTopics: LearningTopic[] = [
  {
    slug: 'factory-configuration',
    name: 'Factory & Configuration',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    summary: 'Customise a testbench without editing it: UVM factory registration, type and instance overrides, create-by-name, and flexible configuration with uvm_config_db and config objects.',
    keyConcepts: [
      'uvm_component_utils / uvm_object_utils',
      'type_id::create vs new()',
      'type override & instance override',
      'override precedence & paths',
      'uvm_config_db set/get & wildcards',
      'config objects',
      'factory/config debugging',
    ],
    body: `## Overview

Reusable verification components must be customisable **without modifying their source code**. Two UVM mechanisms make that possible:

- **Factory** — decides *which class* gets instantiated when a component or object is created. A test can replace a driver, monitor, sequence item or sequence with a derived class for one test, one instance, or the entire regression.
- **Configuration database (\`uvm_config_db\`)** — passes settings (virtual interfaces, active/passive mode, knobs, config objects) down the component hierarchy before anything is built.

~~~text
   Test build_phase
     │
     ├─ factory:  bus_driver  ──replace──▶  error_inject_driver   (type override)
     │            env.agent.drv ──replace──▶  fast_driver         (instance override)
     │
     └─ config_db: set(this, "env.agent", "cfg", agent_cfg)
                        │
                        ▼
                 agent build_phase: get(this, "", "cfg", cfg) ──▶ is_active, knobs
~~~

## Learning objectives

- Explain what the UVM factory is and how \`type_id::create()\` differs from \`new()\`.
- Register components, objects, and parameterised classes with the correct utility macros.
- Apply type overrides and instance overrides by type and by name, including wildcard paths.
- Use \`uvm_config_db\` correctly for virtual interfaces, enums, scalars and config objects.
- Apply configuration from the test in \`build_phase\` and resolve precedence/wildcard questions confidently.
- Debug factory overrides (\`print()\` / topology) and config_db lookups (tracing, missing-type failures).

## Factory fundamentals

### Registration macros

Every class created through the factory must be registered:

| Macro | Use for | Provides |
|---|---|---|
| \`uvm_component_utils(T)\` | \`uvm_component\` subclasses (drivers, monitors, agents, envs, tests) | \`type_id\`, \`get_type()\`, \`get_type_name()\`, \`create()\` |
| \`uvm_object_utils(T)\` | \`uvm_object\` subclasses (items, sequences, config objects) | \`type_id\`, \`get_type()\`, \`get_type_name()\`, \`create()\` |
| \`uvm_component_utils_begin(T)\` … \`uvm_component_utils_end\` | Components needing field automation | same + \`uvm_field_*\` registration |
| \`uvm_object_utils_begin(T)\` … \`uvm_object_utils_end\` | Objects needing field automation | same + \`uvm_field_*\` registration |
| \`uvm_component_param_utils(T#(...))\` / \`uvm_object_param_utils(T#(...))\` | Parameterised classes | registration under a generated name |

~~~verilog
class bus_driver extends uvm_driver #(bus_item);
  \`uvm_component_utils(bus_driver)      // registers "bus_driver" with the factory
  ...
endclass

class bus_item extends uvm_sequence_item;
  \`uvm_object_utils(bus_item)           // objects: no parent argument in create()
  ...
endclass
~~~

- Registration must happen **inside the package** that declares the class (or in a package that imports it), so that name-based lookups (\`set_type_override_by_name\`, \`create_object_by_name\`) can find the wrapper.
- \`uvm_component_utils(T)\` also implements \`get_type_name()\` returning \`"T"\` — useful in logs and override calls.

### \`type_id::create()\` vs \`new()\`

~~~verilog
// Correct: goes through the factory, honours overrides
bus_driver drv = bus_driver::type_id::create("drv", this);
bus_item   it  = bus_item::type_id::create("it");

// Wrong for reusable code: bypasses the factory completely
bus_driver drv_bad = new("drv", this);
bus_item   it_bad  = new("it");
~~~

- \`type_id\` is a typedef to \`uvm_component_registry#(T, "T")\` (components) or \`uvm_object_registry#(T, "T")\` (objects) inserted by the registration macro.
- \`create()\` consults the factory for overrides each time it is called, then constructs the winning type.
- **Component creation takes the parent** (\`create("name", this)\`); **object creation does not** (\`create("name")\`).
- The string name passed to \`create()\` becomes the instance leaf name — this is what instance overrides and wildcard config paths match.

### Getting wrappers and type names

~~~verilog
uvm_object_wrapper drv_type = bus_driver::get_type();      // factory wrapper for type overrides
uvm_object_wrapper item_type = bus_item::get_type();
string name = drv.get_type_name();                         // "bus_driver" or overridden type name
uvm_object_wrapper actual = it.get_object_type();          // runtime type of an object
~~~

\`get_type()\` is a static method returning the registration wrapper; \`get_object_type()\` is a virtual method on an instance returning its actual class's wrapper — the two differ when an object was created via an override or through a base-class handle.

### Dynamic creation by name

When the class name is only known at runtime (plusargs, configuration files, scripted tests), the factory can create by name:

~~~verilog
uvm_object   obj;
bus_item     item;
uvm_component comp;

if (!uvm_factory::get().create_object_by_name("bus_item", "", "it", obj))
  \`uvm_fatal("FACTORY", "Unknown object type 'bus_item'")
if (!$cast(item, obj)) \`uvm_fatal("FACTORY", "bus_item is not a bus_item?!")

comp = uvm_factory::get().create_component_by_name("bus_agent", "uvm_test_top.env", "agent", env);
if (comp == null) \`uvm_fatal("FACTORY", "Unknown component type 'bus_agent'")
~~~

- The requested name is resolved through any active **type override**: asking for \`"bus_driver"\` after an override returns an instance of the override class.
- For components, pass the parent instance and parent instance path (\`parent.get_full_name()\`).

## Factory overrides

Overrides replace one type with another type that must be assignment-compatible (normally a subclass). There are two dimensions:

- **Type override** — replaces every instance of the original type created through the factory.
- **Instance override** — replaces only the instance(s) whose **full hierarchical path** matches a pattern.

### Type overrides

~~~verilog
class error_driver extends bus_driver;
  \`uvm_component_utils(error_driver)
  ...
  virtual task drive_item(bus_item req);
    if (req.is_error) inject_error(req);
    else super.drive_item(req);
  endtask
endclass

class error_test extends base_test;
  \`uvm_component_utils(error_test)

  function new(string name, uvm_component parent); super.new(name, parent); endfunction

  virtual function void build_phase(uvm_phase phase);
    // Register the override BEFORE super.build_phase creates the environment
    bus_driver::type_id::set_type_override(error_driver::get_type());
    super.build_phase(phase);
  endfunction
endclass
~~~

- \`T::type_id::set_type_override(override_type)\` is shorthand for \`uvm_factory::get().set_type_override_by_type(T::get_type(), override_type)\`.
- There is also a name-based form: \`uvm_factory::get().set_type_override_by_name("bus_driver", "error_driver")\` — handy when the class name comes from a script or plusarg.
- Every subsequent \`bus_driver::type_id::create(...)\` (in any test path) now produces an \`error_driver\`.
- **Order matters:** the override must be registered **before** the creation call. In the test, register in \`build_phase\` **before** calling \`super.build_phase(phase)\` (the base test creates \`env\`, whose build creates the agent and driver). Registering after \`super.build_phase\` is too late.
- **The overridden class must have a compatible constructor.** Components: \`function new(string name, uvm_component parent)\`. Objects: \`function new(string name = "...")\`. A different constructor breaks \`create()\` at compile time inside the registry.

### Instance overrides

Replace only one specific instance while other instances keep the original type:

~~~verilog
class top_test extends base_test;
  \`uvm_component_utils(top_test)

  function new(string name, uvm_component parent); super.new(name, parent); endfunction

  virtual function void build_phase(uvm_phase phase);
    // Path relative to this component (the test): uvm_test_top.env.agent.drv
    set_inst_override_by_type("env.agent.drv", bus_driver::get_type(), fast_driver::get_type());

    // Or with absolute path via the factory (wildcards allowed)
    uvm_factory::get().set_inst_override_by_type(
      bus_driver::get_type(),
      slow_driver::get_type(),
      "uvm_test_top.env.other_agent.*");

    super.build_phase(phase);
  endfunction
endclass
~~~

- \`uvm_component::set_inst_override_by_type(relative_inst_path, original_type, override_type)\` prefixes the path with the calling component's full name. The example targets \`uvm_test_top.env.agent.drv\`.
- \`uvm_factory::get().set_inst_override_by_type(original_type, override_type, full_inst_path)\` uses an absolute path. Patterns are supported (glob-style \`*\`, \`?\`) — e.g., \`"*.drv"\` or \`"uvm_test_top.env.*.drv"\`, though full explicit paths are easier to reason about.
- Name-based equivalents exist: \`set_inst_override_by_name(original_type_name, override_type_name, ...)\` on the factory and component.
- **Instance overrides take priority over type overrides** for a matching path. This lets a base test set a global override and a derived test further specialise one instance.
- \`"uvm_test_top"\` is the root test instance name (the \`run_test()\` argument or \`+UVM_TESTNAME\`). The path of a component is \`get_full_name()\` — log it with \`uvm_info("PATH", get_full_name(), UVM_LOW)\` when unsure.
- Overrides only apply to **factory creations**, never to direct \`new()\` calls and never to existing objects.

### Overriding objects and sequences

The same mechanism applies to objects and sequences:

~~~verilog
// Make every sequence that creates a "bus_item" actually create an error_item
\`uvm_factory::get().set_type_override_by_type(bus_item::get_type(), error_bus_item::get_type());
~~~

Because sequences should create items with \`type_id::create("req")\` (not \`new\`), a test-level override changes the item type for all sequences without touching them. This is the standard way to inject protocol errors, extend transaction fields or replace a base sequence in a sequence library.

### Factory debug and verification

- \`uvm_factory::get().print()\` (or \`print(1)\` for overrides detail) prints registered types and active overrides at the point of call.
- \`uvm_top.print_topology()\` (usually in \`end_of_elaboration_phase\`) shows the actual instantiated types in the hierarchy — confirm the overridden driver/monitor appears.
- \`+UVM_CONFIG_DB_TRACE\` prints every \`uvm_config_db::set\` and \`get\` call, including successes and failures — the fastest way to debug configuration.
- Calling \`create_object_by_name\` with a misspelled or unregistered class name returns null; always check and report the requested name.

## Configuration with \`uvm_config_db\`

\`uvm_config_db#(T)\` is a type-safe, scoped key-value store used to pass data down the hierarchy before build time.

~~~verilog
// Signature
//   set(uvm_component cntxt, string inst_name, string field_name, T value)
//   get(uvm_component cntxt, string inst_name, string field_name, ref T value) -> bit
~~~

### Setting and getting

~~~verilog
// 1. Test sets configuration on a child path. "this" is uvm_test_top.
uvm_config_db #(bus_agent_cfg)::set(this, "env.agent", "cfg", agent_cfg);

// 2. Agent retrieves it in build_phase. "" means "this component".
bus_agent_cfg cfg;
if (!uvm_config_db #(bus_agent_cfg)::get(this, "", "cfg", cfg))
  \`uvm_fatal("NOCFG", "bus_agent_cfg not set for this agent")
~~~

Path rules:

- \`set(this, "env.agent", ...)\` from the test targets \`uvm_test_top.env.agent\`. \`this\`'s full name is used as the prefix.
- \`set(null, "tb_top.u_interface", ...)\` with a null context treats the path as absolute (used in top modules before \`run_test\`).
- In \`get(this, "", "cfg", cfg)\`, the empty instance name refers to \`this.get_full_name()\`. \`get(this, "agent", ...)\` would look for a resource scoped at \`this.get_full_name() + ".agent"\`.
- Wildcards: \`set(null, "uvm_test_top.env.*", "vif", vif)\` or \`set(this, "*", "is_active", UVM_PASSIVE)\` broadcast a value to all matching components. Use wildcards sparingly; explicit paths are easier to audit.
- **\`get\` returns a bit** — 1 on success, 0 if no matching entry of the requested type exists. The output variable is unchanged on failure, so always check and fatal/error with a helpful message. A silent default hides typos and missing \`set\` calls.

### Types must match exactly

\`set\` and \`get\` are parameterised on the value type. Setting an \`int\` and getting an \`int unsigned\`, or setting \`uvm_active_passive_enum\` and getting \`bit\`, fails silently (returns 0) — a very common bug. Match the exact type on both sides:

~~~verilog
// Both sides use the same typedef or parameterised type
typedef virtual stream_if #(8) stream_vif_t;
uvm_config_db #(stream_vif_t)::set(null, "uvm_test_top.env.agent*", "vif", sif);
// driver/monitor:
stream_vif_t vif;
if (!uvm_config_db #(stream_vif_t)::get(this, "", "vif", vif)) \`uvm_fatal("NOVIF", "vif missing")
~~~

### Precedence

When several \`set\` calls could match a component's \`get\`, UVM resolves them by context hierarchy and registration order:

- A setting made from a **higher-level component** (closer to the test) overrides a setting made from a component deeper in the hierarchy (e.g., the test's setting wins over the agent's own default).
- Settings from the same context: the one made **later** wins.
- Instance overrides and wildcard paths do not change the rule; if you layer configuration from test, environment and agent, document who owns which key.

To avoid depending on subtle precedence rules, follow the common convention: **the test (or top module for interfaces) sets; everything below gets.** Components may supply defaults when \`get\` fails, but they should not overwrite keys set by higher levels unless explicitly documented.

### Typical keys and patterns

| Key | Type | Set by | Used by |
|---|---|---|---|
| \`"vif"\` | \`virtual if_type\` | \`tb_top\` / test | driver, monitor |
| \`"is_active"\` | \`uvm_active_passive_enum\` | test | agent |
| \`"cfg"\` | config object class | test | env, agent, scoreboard |
| \`"regmodel"\` | \`uvm_reg_block\` | env | sequences, tests |
| \`"count"\` / \`"max_burst"\` | \`int unsigned\` | test | any component |

## Config objects: the scalable pattern

For more than one or two knobs, bundle settings into a **configuration object** (\`uvm_object\`) that can be randomised, copied, printed and handed down as one handle:

~~~verilog
class bus_agent_cfg extends uvm_object;
  rand uvm_active_passive_enum is_active = UVM_ACTIVE;
  rand int unsigned max_burst_len = 16;
  rand int unsigned ready_stall_pct = 20;
  bit has_coverage = 1;

  \`uvm_object_utils_begin(bus_agent_cfg)
    \`uvm_field_enum(uvm_active_passive_enum, is_active, UVM_ALL_ON)
    \`uvm_field_int(max_burst_len, UVM_ALL_ON)
    \`uvm_field_int(ready_stall_pct, UVM_ALL_ON)
    \`uvm_field_int(has_coverage, UVM_ALL_ON)
  \`uvm_object_utils_end

  constraint c_legal {
    max_burst_len inside {[1:256]};
    ready_stall_pct inside {[0:90]};
  }

  function new(string name = "bus_agent_cfg");
    super.new(name);
  endfunction
endclass

class bus_agent extends uvm_agent;
  \`uvm_component_utils(bus_agent)

  bus_agent_cfg cfg;
  bus_sequencer sqr;
  bus_driver    drv;
  bus_monitor   mon;

  function new(string name, uvm_component parent); super.new(name, parent); endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    if (!uvm_config_db #(bus_agent_cfg)::get(this, "", "cfg", cfg)) begin
      cfg = bus_agent_cfg::type_id::create("cfg");       // default configuration
      \`uvm_info("AGENT", "No cfg provided; using defaults", UVM_MEDIUM)
    end

    mon = bus_monitor::type_id::create("mon", this);
    if (cfg.is_active == UVM_ACTIVE) begin
      sqr = bus_sequencer::type_id::create("sqr", this);
      drv = bus_driver::type_id::create("drv", this);
    end
    // Forward cfg and virtual interface to children
    uvm_config_db #(bus_agent_cfg)::set(this, "*", "cfg", cfg);
  endfunction
endclass
~~~

In the test:

~~~verilog
class stream_base_test extends uvm_test;
  \`uvm_component_utils(stream_base_test)
  stream_env env;
  bus_agent_cfg agent_cfg;

  function new(string name, uvm_component parent); super.new(name, parent); endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    // (Optional) factory override before creating anything
    // bus_driver::type_id::set_type_override(error_driver::get_type());

    agent_cfg = bus_agent_cfg::type_id::create("agent_cfg");
    if (!agent_cfg.randomize() with { max_burst_len == 64; ready_stall_pct == 50; })
      \`uvm_fatal("TEST", "agent_cfg randomize failed")

    uvm_config_db #(bus_agent_cfg)::set(this, "env.agent", "cfg", agent_cfg);
    env = stream_env::type_id::create("env", this);
  endfunction
endclass
~~~

Derived tests reuse the same environment and simply hand different config objects or factory overrides. The cleanest way to let derived tests customise the configuration is a virtual hook that runs after the base test creates the config object but before it is published:

~~~verilog
class stream_base_test extends uvm_test;
  ...
  virtual function void configure_test();
    if (!agent_cfg.randomize() with { max_burst_len == 64; ready_stall_pct == 50; })
      \`uvm_fatal("TEST", "agent_cfg randomize failed")
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    agent_cfg = bus_agent_cfg::type_id::create("agent_cfg");
    configure_test();                                   // hook for derived tests
    uvm_config_db #(bus_agent_cfg)::set(this, "env.agent", "cfg", agent_cfg);
    env = stream_env::type_id::create("env", this);
  endfunction
endclass

class passive_observer_test extends stream_base_test;
  \`uvm_component_utils(passive_observer_test)

  function new(string name, uvm_component parent); super.new(name, parent); endfunction

  virtual function void configure_test();
    super.configure_test();
    agent_cfg.is_active = UVM_PASSIVE;                  // set after randomisation
    agent_cfg.ready_stall_pct = 0;
  endfunction
endclass
~~~

Why the hook works: the test's \`build_phase\` runs **top-down**, so it completes entirely before the environment's and agent's \`build_phase\` begin. The config_db \`set\` in the base test's \`build_phase\` therefore happens before the agent ever calls \`get\`. If you prefer not to add a hook, a derived test can also call \`super.build_phase(phase)\` and then modify \`agent_cfg\` and call \`set\` again with the same context and key before returning — build is top-down, so the later \`set\` wins and the agent has not built yet. The hook makes the intent explicit and avoids depending on that ordering subtlety.

## Debugging checklist

- **Override not taking effect?** Check: (1) was the target created with \`type_id::create\` (not \`new\`)? (2) was the override registered before creation (before \`super.build_phase\`)? (3) does the instance path exactly match \`get_full_name()\`? (4) is the original type the one being requested (base handle type may differ from the created type)? Use \`uvm_factory::get().print(1)\` and \`uvm_top.print_topology()\`.
- **\`config_db::get\` fails?** Check exact type match between set and get, correct field name, correct relative path (\`""\` for this component, \`"agent"\` for child), and whether \`set\` ran before the component's \`build_phase\`. Run with \`+UVM_CONFIG_DB_TRACE\`.
- **Wrong value used?** Multiple \`set\` calls for the same key — higher-level context wins; add a trace to see which setting the \`get\` matched.
- **Virtual interface null?** The top module must call \`uvm_config_db::set\` **before** \`run_test()\` (or the test sets it in \`build_phase\` for children).

## Common pitfalls

- **Using \`new()\` for components/items in reusable code** — factory overrides are silently bypassed.
- **Registering overrides after \`super.build_phase()\`** — children were already created with the original type. Register before calling super or before creating children.
- **Wrong path in instance override** — override never matches. Use \`get_full_name()\` / \`print_topology()\` to verify; remember the test root is \`uvm_test_top\`.
- **Overriding with an incompatible class or mismatched constructor** — compile/runtime errors; derived classes must keep the constructor signature.
- **Forgetting to register classes declared outside packages** — name-based factory lookups can't find them; always keep \`uvm_*_utils\` inside the package.
- **Type mismatch in \`config_db\` set/get** (e.g., \`int\` vs \`int unsigned\`, base vif vs parameterised vif, \`uvm_active_passive_enum\` vs \`bit\`) — \`get\` returns 0 silently.
- **Ignoring the return value of \`get\`** — component runs with uninitialised fields or null vif; always check and fatal with a descriptive message.
- **Setting config inside a child's build_phase for itself** — too late for that same build_phase's earlier reads; set from above or before the read.
- **Using \`uvm_config_db\` to pass runtime data between components** (transactions, results) — that's what TLM analysis ports are for; config_db is for configuration.
- **Parameterised classes registered with non-param macros** — \`uvm_component_utils(my_class#(8))\` generates duplicate/invalid registration; use \`uvm_component_param_utils\` / \`uvm_object_param_utils\`.

## Interview questions & answers

**Q1. What is the UVM factory and why use it?** 
A: A registry that creates objects/components by type through \`type_id::create\`. It lets tests replace any class with a derived subclass (type or instance override) without editing environment code, enabling reuse, error injection and test-specific customisation.

**Q2. Difference between \`type_id::create()\` and \`new()\`?** 
A: \`type_id::create()\` queries the factory for overrides and constructs the winning type; \`new()\` always constructs the statically referenced class and bypasses all overrides. Reusable UVM code always uses \`create()\`.

**Q3. Difference between a type override and an instance override?** 
A: A type override replaces all factory creations of the original type with the override type. An instance override replaces only creations whose full instance path matches a pattern, and it takes priority over type overrides for that path.

**Q4. How do you override a driver only in one agent of a multi-agent environment?** 
A: Use an instance override targeting that agent's driver path, e.g. \`set_inst_override_by_type("env.agent_a.drv", bus_driver::get_type(), custom_driver::get_type())\` from the test, or \`uvm_factory::get().set_inst_override_by_type(bus_driver::get_type(), custom_driver::get_type(), "uvm_test_top.env.agent_a.drv")\`. Register it before \`super.build_phase()\`/before the agent is built.

**Q5. What are the rules for overriding a sequence item?** 
A: The item must be a factory-registered subclass with a compatible constructor, and sequences must create items with \`type_id::create()\`. Then a test-level type override of the base item with the extended item applies to every sequence creating that base type.

**Q6. How does \`uvm_config_db\` differ from a global variable?** 
A: It is type-safe and scoped to the component hierarchy and specific fields (\`field_name\`), resolved during build, with wildcard targeting and precedence by context. Global variables have no type or scope control, create hidden coupling and make components non-reusable.

**Q7. Why does \`uvm_config_db::get\` return 0 even though I set the value?** 
A: Most often a type mismatch between \`set\` and \`get\` (e.g., \`int\` vs \`int unsigned\`, \`bit\` vs enum, differently parameterised virtual interface), wrong field name, wrong instance path, or the \`set\` happened after the component's \`build_phase\`. Use \`+UVM_CONFIG_DB_TRACE\` to see the actual lookups.

**Q8. When should you use a config object instead of individual scalar keys?** 
A: When a component needs several related settings, or tests need to randomise/constrain configuration, or the same bundle is shared by several components. A config object is a single registered \`uvm_object\` with \`rand\` fields and constraints; it is far easier to pass, print and evolve than a dozen separate keys.

## Practice tasks

1. Create a \`base_driver\` and an \`error_driver extends base_driver\`; apply a type override in a test's \`build_phase\` and verify with \`uvm_top.print_topology()\` that the agent now contains \`error_driver\`.
2. Add a second agent and apply an instance override only to its driver. Confirm the other agent still uses \`base_driver\`.
3. Build a \`bus_agent_cfg\` object with \`rand\` fields (active/passive, burst length, stall percentage) and configure two agents differently from the test. Use \`uvm_config_db#(bus_agent_cfg)\` to deliver them.
4. Intentionally set an \`int\` and get an \`int unsigned\` to see the silent failure, then fix it and run with \`+UVM_CONFIG_DB_TRACE\` to observe the lookups.
5. Override a \`base_item\` type with a \`extended_item\` using a type override and verify that sequences creating \`base_item\` via \`type_id::create\` receive the extended type.

## References & further reading

- IEEE 1800.2-2020 UVM Standard — \`uvm_factory\`, \`uvm_object_registry\`, \`uvm_component_registry\`, \`uvm_config_db\`.
- Accellera UVM 1.2 User Guide — Chapter 8 (Factory), Chapter 9 (Configuration and the resource database).
- *The UVM Primer* (Ray Salemi) — factory and configuration chapters.
- Verification Academy — \"UVM Factory\" and \"uvm_config_db\" sessions.
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapter 12 (Advanced UVM).
`,
  },
  {
    slug: 'uvm-agents-environment',
    name: 'UVM Agents & Environment',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    summary: 'Assemble a reusable UVM testbench architecture: active/passive agents with forwarded analysis ports, an environment that wires monitor, scoreboard, coverage, reference model and virtual sequencer, and a base-test pattern with the top-level module.',
    keyConcepts: [
      'agent: sequencer + driver + monitor',
      'active vs passive agents',
      'analysis port forwarding',
      'environment composition & TLM wiring',
      'virtual sequencer in env',
      'base test & derived tests',
      'tb_top: interfaces, config_db, run_test',
      'reuse guidelines (no hierarchical refs)',
    ],
    body: `## Overview

A UVM testbench is a hierarchy of reusable components. The **agent** packages everything needed to work with one interface/protocol; the **environment** composes agents with checking and stimulus-coordination components; the **test** selects configuration, overrides and stimulus; the **top-level module** instantiates the DUT and interfaces and starts UVM.

~~~text
tb_top (module)
 ├─ clock / reset generation
 ├─ interface instances (stream_if, apb_if)
 ├─ DUT instantiation
 └─ run_test() + uvm_config_db set(vif)
        │
uvm_test_top (test)
 └─ env (uvm_env)
     ├─ apb_agent (uvm_agent)
     │    ├─ sqr (uvm_sequencer) [active only]
     │    ├─ drv (uvm_driver)    [active only]
     │    └─ mon (uvm_monitor)
     ├─ stream_agent (uvm_agent)
     │    ├─ sqr / drv [active only]
     │    └─ mon
     ├─ ref_model (uvm_component) ──ap──▶ scoreboard
     ├─ scoreboard (uvm_scoreboard)
     ├─ coverage (uvm_subscriber)
     └─ vsqr (virtual_sequencer) — handles to agent sequencers
~~~

This architecture lets the same environment run with active agents in block-level simulation, with some agents passive in subsystem simulation, and with different tests applying factory overrides and config objects — all without editing the environment.

## Learning objectives

- Build a self-contained agent with monitor, optional driver/sequencer, config object and forwarded analysis port.
- Configure active vs passive mode from the test without editing the agent.
- Compose an environment with agents, scoreboard, coverage, reference model and virtual sequencer; wire all TLM connections in \`connect_phase\`.
- Write a base test that builds and configures the environment, and derived tests that customize via config objects and factory overrides.
- Write the top-level module: clock/reset, interfaces, DUT, \`uvm_config_db\` for virtual interfaces, and \`run_test()\`.
- Explain the reuse rules that keep agents and environments portable.

## The agent

An agent groups the components for one interface/protocol:

| Component | Present when | Role |
|---|---|---|
| \`uvm_monitor\` | always (active **and** passive) | observes pins, publishes transactions on its analysis port |
| \`uvm_sequencer\` | active only | routes sequence items to the driver |
| \`uvm_driver\` | active only | drives pins from sequence items |
| analysis port (forwarded) | always | agent-level broadcast point for the environment |

### Agent configuration

The agent needs two things from outside: the **virtual interface** and the **active/passive mode**. Both arrive via \`uvm_config_db\` in \`build_phase\`:

~~~verilog
class stream_agent extends uvm_agent;
  \`uvm_component_utils(stream_agent)

  stream_agent_cfg cfg;
  stream_sequencer sqr;
  stream_driver    drv;
  stream_monitor   mon;

  // Agent-level analysis port that forwards the monitor's transactions
  uvm_analysis_port #(stream_item) ap;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    // 1. Configuration — fall back to defaults if not provided
    if (!uvm_config_db #(stream_agent_cfg)::get(this, "", "cfg", cfg)) begin
      cfg = stream_agent_cfg::type_id::create("cfg");
      \`uvm_info("AGENT", "No stream_agent_cfg found; using defaults (active)", UVM_MEDIUM)
    end

    // 2. Always build the monitor
    mon = stream_monitor::type_id::create("mon", this);

    // 3. Active mode only: sequencer + driver
    if (cfg.is_active == UVM_ACTIVE) begin
      sqr = stream_sequencer::type_id::create("sqr", this);
      drv = stream_driver::type_id::create("drv", this);
    end

    // 4. Agent-level analysis port and forwarding of config to children
    ap = new("ap", this);
    uvm_config_db #(stream_agent_cfg)::set(this, "mon", "cfg", cfg);
    if (cfg.is_active == UVM_ACTIVE)
      uvm_config_db #(stream_agent_cfg)::set(this, "drv", "cfg", cfg);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);

    // Driver pulls from sequencer (only in active mode)
    if (cfg.is_active == UVM_ACTIVE)
      drv.seq_item_port.connect(sqr.seq_item_export);

    // Forward monitor transactions to the agent's port
    mon.ap.connect(ap);
  endfunction
endclass
~~~

Why forward the monitor's analysis port through an agent-level \`ap\`?

- The environment connects to \`agent.ap\` without knowing whether the monitor is named \`mon\`, has one port or several. The agent's internals stay encapsulated, so it can be refactored without breaking the environment.
- In passive mode the agent still exposes the same \`ap\`, so the environment code is identical in both modes.
- Note the connection direction: \`mon.ap.connect(ap)\` — connecting a child analysis port to a parent analysis port makes every \`write()\` on the monitor's port propagate to subscribers of the agent's port. \`ap\` is a port, not an imp, but UVM allows port-to-port hierarchical connections.

### Active vs passive configuration from the test

Two common styles:

~~~verilog
// Style A: config object (recommended when the agent has several knobs)
stream_agent_cfg cfg = stream_agent_cfg::type_id::create("stream_cfg");
cfg.is_active = UVM_ACTIVE;
uvm_config_db #(stream_agent_cfg)::set(this, "env.stream_agent", "cfg", cfg);

// Style B: direct enum key (simple agents)
uvm_config_db #(uvm_active_passive_enum)::set(this, "env.apb_agent", "is_active", UVM_PASSIVE);
~~~

If you use Style B, the agent reads it in \`build_phase\`:

~~~verilog
uvm_active_passive_enum is_active = UVM_ACTIVE;
void'(uvm_config_db #(uvm_active_passive_enum)::get(this, "", "is_active", is_active));
~~~

Pick one style per agent and document it. **Never make the active/passive decision inside the agent** based on hard-coded parameters — the same agent must work in both modes across projects.

## The environment

\`uvm_env\` is a container that composes the agents and checking components:

~~~verilog
class stream_env extends uvm_env;
  \`uvm_component_utils(stream_env)

  stream_agent      agent;
  stream_ref_model  ref_model;
  stream_scoreboard sb;
  stream_coverage   cov;
  virtual_sequencer vsqr;
  stream_env_cfg    cfg;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    if (!uvm_config_db #(stream_env_cfg)::get(this, "", "cfg", cfg)) begin
      cfg = stream_env_cfg::type_id::create("cfg");
      \`uvm_info("ENV", "No stream_env_cfg found; using defaults", UVM_MEDIUM)
    end

    // Configure the agent before creating it (top-down build means the
    // agent's build_phase runs after this env build_phase finishes).
    uvm_config_db #(stream_agent_cfg)::set(this, "agent", "cfg", cfg.agent_cfg);

    agent     = stream_agent::type_id::create("agent", this);
    ref_model = stream_ref_model::type_id::create("ref_model", this);
    sb        = stream_scoreboard::type_id::create("sb", this);
    if (cfg.has_coverage)
      cov = stream_coverage::type_id::create("cov", this);
    vsqr      = virtual_sequencer::type_id::create("vsqr", this);
  endfunction

  virtual function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);

    // Input stream ▶ reference model ▶ scoreboard expected side
    agent.ap.connect(ref_model.in_imp);
    ref_model.ap.connect(sb.exp_imp);

    // Observed output stream ▶ scoreboard actual side
    agent.ap.connect(sb.act_imp);

    // Coverage subscriber
    if (cov != null)
      agent.ap.connect(cov.analysis_export);

    // Virtual sequencer sees the real agent sequencer
    vsqr.stream_sqr = agent.sqr;
    vsqr.cfg        = cfg;
  endfunction
endclass
~~~

Key points:

- **\`build_phase\` creates children; \`connect_phase\` wires them.** The environment sets config for the agent before the agent's \`build_phase\` runs, because build is top-down (\`test → env → agent → children\`).
- **The environment does not touch pins.** All pin interaction is inside the agent (driver/monitor with the virtual interface). The env works at transaction level via analysis ports.
- **Optional components** (coverage, reference model, virtual sequencer) are checked for null before connecting/dereferencing.
- **The environment is also factory-registered** so tests can override the whole env or its members.
- **No hierarchical references inside components** (no \`tb_top.dut.signal\`): the only references to the interface are virtual interfaces delivered via config_db; everything else flows through ports and config objects.

### A note on the example wiring

The snippet above connects \`agent.ap\` to both \`ref_model.in_imp\` and \`sb.act_imp\` for illustration of port fan-out. In a real design the reference model should subscribe to the **input-side** agent's monitor and the scoreboard's actual side to the **output-side** monitor (often two different agents or two analysis ports: \`ap_req\` and \`ap_rsp\`). Decide the streams from the DUT's interfaces, and never connect the same stream to both expected and actual inputs of the scoreboard — that makes every transaction compare against itself.

## The test

The test is the top of the UVM component hierarchy (\`uvm_test_top\`). It builds the environment, applies configuration and factory overrides, and owns the stimulus and objections.

~~~verilog
class stream_base_test extends uvm_test;
  \`uvm_component_utils(stream_base_test)

  stream_env     env;
  stream_env_cfg cfg;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  // Hook for derived tests to adjust configuration before env is built
  virtual function void configure_test();
    if (!cfg.randomize() with {
      agent_cfg.is_active == UVM_ACTIVE;
      has_coverage == 1;
    }) \`uvm_fatal("TEST", "Failed to randomize stream_env_cfg")
  endfunction

  virtual function void build_phase(uvm_phase phase);
    super.build_phase(phase);

    // Factory overrides MUST be registered before super.build_phase / env creation:
    // stream_driver::type_id::set_type_override(error_driver::get_type());

    cfg = stream_env_cfg::type_id::create("cfg");
    configure_test();
    uvm_config_db #(stream_env_cfg)::set(this, "env", "cfg", cfg);

    env = stream_env::type_id::create("env", this);
  endfunction

  virtual function void end_of_elaboration_phase(uvm_phase phase);
    super.end_of_elaboration_phase(phase);
    if (uvm_report_enabled(UVM_HIGH)) uvm_top.print_topology();
  endfunction

  virtual task main_phase(uvm_phase phase);
    phase.raise_objection(this, "Running smoke sequence");
    begin
      stream_smoke_vseq vseq = stream_smoke_vseq::type_id::create("vseq");
      vseq.start(env.vsqr);
    end
    phase.get_objection().set_drain_time(this, 200ns);
    phase.drop_objection(this, "Smoke sequence done");
  endtask
endclass

class burst_stream_test extends stream_base_test;
  \`uvm_component_utils(burst_stream_test)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  virtual function void configure_test();
    super.configure_test();
    cfg.agent_cfg.max_burst_len = 32;
  endfunction

  virtual task main_phase(uvm_phase phase);
    phase.raise_objection(this);
    begin
      burst_vseq vseq = burst_vseq::type_id::create("vseq");
      vseq.start(env.vsqr);
    end
    phase.get_objection().set_drain_time(this, 200ns);
    phase.drop_objection(this);
  endtask
endclass
~~~

Running a specific test:

~~~verilog
initial run_test("burst_stream_test");       // hard-coded default
// or from the command line:  +UVM_TESTNAME=burst_stream_test
~~~

- **\`configure_test()\` hook** lets derived tests modify \`cfg\` after\`super\` setup but before \`config_db::set\` — cleaner than relying on post-super modifications.
- **Derived tests** typically only override \`configure_test()\`, \`build_phase()\` (for factory overrides before super) and \`main_phase()\` (for a different virtual sequence).
- **The base test raises/drops objections** around the virtual sequence and sets drain time so late DUT responses reach the scoreboard before \`check_phase\`.
- **No test should print pass/fail manually** — \`uvm_error\` counts and the UVM report summary determine pass/fail; print useful summaries in \`report_phase\`.

## The top-level module

The top module is the only place that knows the DUT hierarchy and interface instances:

~~~verilog
module tb_top;
  import uvm_pkg::*;
  import stream_pkg::*;

  // ---- Clock and reset generation ----
  logic clk = 0;
  logic rst_n = 0;
  always #5 clk = ~clk;                      // 100 MHz

  initial begin
    rst_n = 0;
    repeat (10) @(posedge clk);
    rst_n = 1;
  end

  // ---- Interfaces ----
  stream_if #(8) sif (.clk(clk), .rst_n(rst_n));

  // ---- DUT ----
  stream_dut dut (
    .clk   (clk),
    .rst_n (rst_n),
    .s     (sif.slave)
  );

  // ---- UVM startup ----
  initial begin
    // Publish the virtual interface before run_test() builds the test.
    uvm_config_db #(virtual stream_if #(8))::set(null, "uvm_test_top.env.agent*", "vif", sif);
    run_test();                             // test selected via +UVM_TESTNAME or run_test("name")
  end
endmodule
~~~

- **Interfaces are instantiated in \`tb_top\`**, never inside a UVM class. Only \`virtual interface\` handles live in classes.
- **\`uvm_config_db::set\` for vifs** happens in \`initial\` before \`run_test()\` (or you can set from the test's \`build_phase\` using the interface handles if the test is parameterised? No — tests are objects and cannot instantiate interfaces; the top must set them).
- The wildcard path \`"uvm_test_top.env.agent*"\` covers the agent and its children (\`uvm_test_top.env.agent\`, \`...agent.drv\`, \`...agent.mon\`). Alternatively set specific paths: \`"uvm_test_top.env.agent.drv"\` and \`"uvm_test_top.env.agent.mon"\`.
- **\`run_test()\`** constructs the test named by \`+UVM_TESTNAME\` (if present) or the argument to \`run_test("...") \`, then starts phasing: \`build → connect → ... → run\`.
- For multiple interfaces, instantiate all of them in \`tb_top\` and set each virtual interface with its own config_db type/path. Agents get their own vif keys or paths.

## Putting it together: hierarchy and TLM flow

~~~text
uvm_test_top : burst_stream_test
  env : stream_env
    agent : stream_agent (ACTIVE)
      sqr : stream_sequencer ◀── seq_item_port ── drv : stream_driver ──▶ sif (virtual)
      mon : stream_monitor ── ap ──▶ agent.ap
    ref_model : stream_ref_model   in_imp ◀── agent.ap (input side)
                                   ap ──▶ sb.exp_imp
    sb : stream_scoreboard         act_imp ◀── output monitor ap
    cov : stream_coverage          analysis_export ◀── agent.ap
    vsqr : virtual_sequencer       stream_sqr ──▶ agent.sqr
~~~

Refresh the phases with this hierarchy in mind:

1. \`tb_top\` \`initial\`: set vif in config_db, call \`run_test()\`.
2. \`build_phase\` (top-down): test creates \`cfg\`, sets it for env; env gets cfg, sets agent cfg, creates agent/ref_model/sb/cov/vsqr; agent gets cfg, creates monitor (and sequencer/driver if active).
3. \`connect_phase\` (bottom-up): agent connects driver ↔ sequencer and monitor → agent.ap; env connects agent.ap → ref_model/sb/cov, ref_model → sb, vsqr handles.
4. \`run_phase\` / runtime phases: drivers and monitors run; test raises objection, starts virtual sequence(s) on \`vsqr\`; sequences send items; monitors publish; scoreboard compares; coverage samples.
5. \`extract/check/report/final\`: scoreboard checks leftovers, report prints summary.

## Reuse guidelines

- **No hierarchical references** to DUT or testbench signals outside \`tb_top\`. Components receive virtual interfaces via config_db and communicate via TLM ports; a module reaching into \`uvm_test_top\` or a class reaching into \`tb_top.dut.sig\` breaks portability.
- **Agents are protocol-complete**: everything needed for the protocol lives inside; the environment only sees the analysis port, the sequencer handle (if active) and the config object.
- **Expose analysis ports at the agent boundary** (forwarding pattern) so internals can change without breaking the environment.
- **Pass configuration as objects**, not dozens of scalar keys; give components safe defaults and fatal errors only for mandatory items (like \`vif\` for an active driver).
- **One responsibility per component**: drivers drive, monitors observe, reference models predict, scoreboards compare, coverage collects. Avoid an all-in-one component that is impossible to reuse or debug.
- **Parameterise item types** with \`uvm_component_param_utils\` when an agent must work for multiple widths/types; or rely on a single item class with a \`width\`/payload field if the protocol framing is identical.
- **Log with \`uvm_info\`/\`uvm_error\`** using component context (\`get_full_name()\` is added automatically by \`uvm_info\`), not \`$display\` — verbosity control and report counting matter in regressions.
- **Test only builds/configures/stimulates** — no checking logic in tests; checking lives in scoreboards and assertions so it works for every test using the environment.

## Common pitfalls

- **Creating the sequencer/driver in passive mode** (or omitting them in active mode) — always branch both creation *and* TLM connection on the same active/passive flag.
- **Dereferencing \`agent.sqr\` in the environment when the agent can be passive** — guard with \`if (agent.get_is_active() == UVM_ACTIVE)\` or check for null.
- **Setting agent config after the agent's \`build_phase\` has run** — config must be set from the test/env before the agent builds (test setup before \`super.build_phase\`, or env build sets it before creating the agent).
- **Connecting the same monitor stream to both expected and actual scoreboard imps** — compares each transaction against itself and passes vacuous checks; wire input-side and output-side monitors separately.
- **Wildcard vif path typo in \`tb_top\`** — \`"uvm_test_top.env.agent*"\` vs \`"uvm_test_top.env"\`; run with \`+UVM_CONFIG_DB_TRACE\` or fatal on missing vif in the driver/monitor to catch it immediately.
- **Virtual sequencer handles left null** — \`vsqr.stream_sqr\` never assigned in env \`connect_phase\` → null handle error when a virtual sequence calls \`.start(p_sequencer.stream_sqr)\`.
- **Test hard-coding a hierarchical path** like \`uvm_test_top.env.agent.drv\` — breaks when env/agent are renamed or overridden; use config_db or virtual sequences.
- **Forgetting \`import uvm_pkg::*\` and \`include "uvm_macros.svh"\`** in files/packages — macros like \`uvm_component_utils\` undefined.
- **Not calling \`super.build_phase\` / \`super.connect_phase\`** — base test/env setup (config fetching, field automation) is skipped.

## Interview questions & answers

**Q1. What is a UVM agent and what does it contain?** 
A: A component that packages everything needed for one interface/protocol: always a monitor, and in active mode also a sequencer and driver. It gets its virtual interface and configuration from config_db and forwards monitor transactions through an agent-level analysis port. Passive agents contain only the monitor.

**Q2. How do you configure an agent as active or passive?** 
A: The test (or env) sets a config object field (\`is_active = UVM_PASSIVE\`) or \`uvm_config_db#(uvm_active_passive_enum)\` before the agent builds; the agent reads it in \`build_phase\` and creates the sequencer/driver only when \`UVM_ACTIVE\`.

**Q3. Why forward the monitor's analysis port to an agent-level analysis port?** 
A: It encapsulates the agent's internal structure: the environment connects to one stable port regardless of how many monitors or which internal names exist, and the same connection works in active and passive mode.

**Q4. What is a UVM environment and how does it differ from a test?** 
A: An environment (\`uvm_env\`) is a reusable container composing agents, scoreboards, reference models, coverage and virtual sequencers, with all TLM wiring. A test (\`uvm_test\`) instantiates and configures the environment, applies factory overrides and config objects, and runs stimulus with objections. The same env is reused by many tests; tests are not reused as components of other tests.

**Q5. What goes in \`tb_top\` vs UVM classes?** 
A: \`tb_top\` contains the clock/reset generation, interface instances, DUT instantiation, and the initial block that sets virtual interfaces in config_db and calls \`run_test()\`. UVM classes are dynamic objects that never instantiate interfaces or reference DUT hierarchy directly; they use virtual interfaces and TLM.

**Q6. In what order are test, env, agent and child \`build_phase\` and \`connect_phase\` executed?** 
A: \`build_phase\` is top-down: test → env → agent → monitor/driver/sequencer. \`connect_phase\` is bottom-up: monitor/driver first, then agent, then env, then test. This is why the test can set config for the agent before the agent builds, and the env can connect child ports after all children have built them.

**Q7. Where should factory overrides be placed in a test?** 
A: In the test's \`build_phase\` **before** \`super.build_phase(phase)\` (or at least before the environment and agents are created), because overrides only affect subsequent \`type_id::create()\` calls. Placing them after \`super.build_phase\` may be too late if the base test already created the env.

**Q8. How does a virtual sequence get access to agent sequencers?** 
A: The environment exposes a virtual sequencer holding handles to each active agent's sequencer, assigned in the env's \`connect_phase\`. Virtual sequences declare \`uvm_declare_p_sequencer(virtual_sequencer)\`, are started on \`env.vsqr\`, and start their sub-sequences on \`p_sequencer.<agent>_sqr\`.

## Practice tasks

1. Build a complete mini environment for the \`stream_if\` interface: \`stream_item\`, \`stream_agent\` (active/passive), \`stream_env\` (agent + scoreboard + coverage + virtual sequencer), \`stream_base_test\` and \`tb_top\`.
2. Add a \`stream_env_cfg\` object with an \`agent_cfg\` field and a \`has_coverage\` bit; write two derived tests — one active with coverage, one passive without coverage — and observe the topology with \`print_topology()\`.
3. Wire an input-side monitor and output-side monitor through a reference model into the scoreboard and run a loopback DUT test.
4. Apply an instance override that replaces only the agent's monitor with a derived monitor, and confirm the agent-level analysis port still forwards transactions.

## References & further reading

- IEEE 1800.2-2020 UVM Standard — \`uvm_agent\`, \`uvm_env\`, \`uvm_test\`, \`uvm_analysis_port\`.
- Accellera UVM 1.2 User Guide — Chapter 4 (Testbench architecture: agents, environments, tests), Chapter 9 (Configuration).
- *The UVM Primer* (Ray Salemi) — building the environment step by step.
- C. Spear & G. Tumbush, *SystemVerilog for Verification* (3rd ed.), chapter 11–12 (UVM environment architecture).
- Verification Academy — \"UVM Testbench Architecture\" and \"Agents and Environments\" sessions.
`,
  },
];
