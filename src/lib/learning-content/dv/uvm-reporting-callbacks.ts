export const dvUvmReportingCallbacksTopics: LearningTopic[] = [
  {
    slug: 'uvm-reporting-callbacks',
    name: 'UVM Reporting & Callbacks',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    summary: 'Master UVM reporting macros, verbosity control, report catcher/server, and callbacks — the mechanisms for flexible, configurable testbench diagnostics.',
    keyConcepts: [
      'uvm_report_info, uvm_report_warning, uvm_report_error, uvm_report_fatal',
      'uvm_report_catcher, uvm_report_server',
      'uvm_callback, uvm_callbacks, set_report_*_by_name',
      'verbosity levels and hierarchy override',
      'report suppression and max frequency',
      'custom report action: UVM_DISPLAY, UVM_LOG, UVM_COUNT, UVM_UNARY'
    ],
    body: `## Overview

UVM provides a comprehensive reporting system that allows testbench components to emit diagnostic messages with configurable severity, verbosity, and action. This system replaces plain display statements and gives the testbench architect fine-grained control over what messages are shown, logged, counted, or cause the simulation to stop. This lesson covers the four base report types, the report catcher/server hierarchy, callbacks, and verbosity control — the core of UVM diagnostics.

## Learning objectives

- Distinguish between \`uvm_report_info\`, \`uvm_report_warning\`, \`uvm_report_error\`, and \`uvm_report_fatal\`.
- Configure verbosity and hierarchy-based filtering with \`uvm_report_verbosity\` and \`set_report_*_by_name\`.
- Implement \`uvm_report_catcher\` and \`uvm_report_server\` to intercept, modify, or suppress reports.
- Derive a class from \`uvm_callback\` and register it with \`uvm_callbacks\` to extend report behaviour.
- Use \`constraint_mode()\`, \`report_verbosity\`, and \`report_max_freq\` to control report generation at runtime.
- Choose the appropriate report action (\`UVM_DISPLAY\`, \`UVM_LOG\`, \`UVM_COUNT\`, \`UVM_UNARY\`) for different diagnostic scenarios.

## Why UVM Reporting?

Plain display statements are unstructured, impossible to filter, and cannot be suppressed without commenting out code. The UVM reporting system provides:

- **Severity levels**: info, warning, error, fatal — each can trigger different actions.
- **Verbosity control**: show only messages at or above a certain severity level per hierarchy.
- **Hierarchy-based filtering**: \`set_report_verbosity()\` per component or globally.
- **Report actions**: \`UVM_DISPLAY\` (console), \`UVM_LOG\` (file), \`UVM_COUNT\` (count only), \`UVM_UNARY\` (single report then silence).
- **Catching and transforming** reports via \`uvm_report_catcher\` and \`uvm_report_server\`.
- **Callbacks** via \`uvm_callback\` and \`uvm_callbacks\` to extend or modify report behaviour without modifying the source component.

## The Four Base Report Types

Each report function takes a \`title\` string, an optional \`bits\` field, and an optional \`action\` enum.

~~~systemverilog
function void my_component::report_info(string title, uvm_bits bits = null, action_e action = UVM_DISPLAY);
  // ... defaults to UVM_DISPLAY if not overridden
endfunction

function void my_component::report_warning(string title, uvm_bits bits = null, action_e action = UVM_DISPLAY);
function void my_component::report_error(string title, uvm_bits bits = null, action_e action = UVM_DISPLAY);
function void my_component::report_fatal(string title, uvm_bits bits = null, action_e action = UVM_DISPLAY);
~~~

- **\`UVM_INFO\`** — Informational message; typically displayed; does not stop simulation.
- **\`UVM_WARNING\`** — Warning about a potential issue; displayed by default; simulation continues.
- **\`UVM_ERROR\`** — Error detected; displayed by default; simulation continues unless configured otherwise.
- **\`UVM_FATAL\`** — Fatal error; simulation stops (unless overridden via catcher/action).

### Report Actions

| Action | Behaviour |
|---|---|
| \`UVM_DISPLAY\` | Prints the message to the console (default for info/warning). |
| \`UVM_LOG\` | Writes the message to the log file (opened with \`uvm_test_utils_pkg::begin_dump_info\`). |
| \`UVM_COUNT\` | Increments a counter; the message is \`not\` displayed or logged. Useful for counting occurrences without flooding output. |
| \`UVM_UNARY\` | Display the message **once** (the first time); subsequent calls are silent. |

### Verbosity and Hierarchy Filtering

- **Global verbosity**: \`uvm_test_utils_pkg::set_report_verbosity_levels(UVM_LOW)\` or \`UVM_HIGH\`.
- **Per-component verbosity**: \`component.set_report_verbosity(UVM_MEDIUM)\`.
- **Title-specific verbosity**: \`set_report_verbosity_by_name("my_component::report_warning", UVM_HIGH)\` — only warnings with that title are shown for that component.
- **Inherit verbosity**: child components inherit the verbosity of their parent unless overridden.

~~~systemverilog
// Example: show only errors and higher severity globally
initial begin
  uvm_report_root::set_report_verbosity_levels(UVM_FATAL);
end

// Example: show warnings and above for this component only
my_monitor m;
initial begin
  m = my_monitor::type_id::create("m");
  m.set_report_verbosity(UVM_MEDIUM);  // UVM_LOW < UVM_MEDIUM < UVM_HIGH < UVM_FATAL
end
~~~

## uvm_report_catcher — Intercept and Transform

~~~systemverilog
class my_catcher extends uvm_report_catcher;
  virtual function action_e report_catch(
    uvm_report_catch_type_e type,
    uvm_report_e report,
    input string title,
    input uvm_bits bits,
    input action_e action,
    input string string,
    input string string
  );
    // Custom logic: change action, suppress, or modify
    if (type == UVM_CATCH_ERROR && report.get_action() == UVM_DISPLAY) begin
      // Change error to warning and log it
      return UVM_LOG;
    end
    return UVM_NONE;  // suppress the report entirely
  endfunction
endclass
~~~

- **\`uvm_report_catcher\` is registered per-test via \`uvm_report_catcher::add_catcher()\`.**
- The \`report_catch()\` method is called for every report; returning \`UVM_NONE\` suppresses it, returning another action changes its behaviour.
- Can be used to change \`fatal\` to \`error\`, \`error\` to \`warning\`, or completely silence specific messages.

## uvm_report_server — Centralised Report Management

~~~systemverilog
// The report server tracks all catchers and manages verbosity/filtering
// Typically no manual instantiation needed — the root handles it

// Example: add a catcher globally
initial begin
  uvm_report_catcher::add_catcher(my_catcher::type_id::create("my_catcher"));
end
~~~

- The \`uvm_report_server\` is the central registry for all catchers, verbosity settings, and report actions.
- It ensures that all report traffic funnels through a single point, enabling global configuration.
- Catchers are called in the order they were added; the first catcher to return a non-\`UVM_NONE\` action wins.

## uvm_callback and uvm_callbacks — Extend Report Behaviour

~~~systemverilog
// For non-report callbacks:
class my_scoreboard_cb extends uvm_callback;
  virtual function void post_report(string title, uvm_report_e report);
    // Called after every report
  endfunction
endclass

class my_env extends uvm_env;
  uvm_callbacks #(my_scoreboard_cb) cb;

  function new(string name = "env", uvm_component parent = null);
    super.new(name, parent);
    cb = new("cb", this);
  endfunction

  virtual function void some_check();
    // ...
    uvm_report_info("my_check", "check passed", UVM_MEDIUM);
    // The callback's post_report will be invoked after this
  endfunction
endclass
~~~

- **\`uvm_callback\` is the base class for hooks that can be triggered at various points in the testbench.**
- \`uvm_callbacks #(T)\` manages a list of callbacks of type \`T\`.
- Callbacks are registered per-component and invoked during specific phases or events.

## Common Pitfalls

- **Forgetting to register a catcher** — reports will use default behaviour (display) unless a catcher is added.
- **Overusing \`UVM_FATAL\`** — fatal stops simulation; use \`error\` with a catcher to transform into a warning or count instead.
- **Missing \`set_report_verbosity_by_name\`** — without title-specific verbosity, all messages at a given severity level are shown/hidden globally, which may be too broad.
- **Confusing \`uvm_report_catcher\` with \`uvm_callback\`** — catchers intercept and transform reports; callbacks are general-purpose hooks at specific phases/events.
- **Default action \`UVM_DISPLAY\`** — if you want logging or counting, explicitly set the action or use a catcher.

## Interview questions & answers

**Q1. What is the difference between \`uvm_report_info\`, \`uvm_report_warning\`, \`uvm_report_error\`, and \`uvm_report_fatal\`?**

**A:** \`UVM_INFO\` is informational (displayed by default). \`UVM_WARNING\` warns of a potential issue (displayed by default). \`UVM_ERROR\` is an error (displayed by default; simulation continues). \`UVM_FATAL\` is fatal (stops simulation by default). Each supports a custom \`action_e\` override.

**Q2. How do you suppress specific reports globally?**

**A:** Use \`uvm_report_catcher::add_catcher(catcher_instance)\` and implement \`report_catch()\` to return \`UVM_NONE\` for the reports you want to suppress. Alternatively, set verbosity levels low enough that the reports are filtered out.

**Q3. What is the difference between \`set_report_verbosity\` and \`set_report_verbosity_by_name\`?**

**A:** \`set_report_verbosity(verbosity)\` sets the verbosity level for an entire component and its children. \`set_report_verbosity_by_name(title, verbosity)\` sets verbosity only for reports with that specific title, regardless of hierarchy.

**Q4. How does \`uvm_report_catcher\` interact with \`uvm_report_server\`?**

**A:** \`uvm_report_catcher\` instances are registered with the \`uvm_report_server\`, which manages them and ensures they are called for every report. The first catcher to return a non-\`UVM_NONE\` action wins; subsequent catchers are skipped for that report.

## Practice tasks

1. Create a \`my_catcher\` class extending \`uvm_report_catcher\` that changes all \`UVM_ERROR\` reports to \`UVM_LOG\` and counts how many were caught.
2. Set global verbosity to \`UVM_MEDIUM\` and use \`set_report_verbosity_by_name\` to show only \`report_fatal\` messages from \`my_component\`.
3. Implement a \`my_cb\` class extending \`uvm_callback\` with a \`post_report()\` method that logs every report title to a file; register it with \`uvm_callbacks\`.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — UVM Reporting.
- UVM 1.2 User Guide — "Reporting System", "Catchers and Callbacks".
- Verification Academy — "UVM Reporting" course.
- Original prose & examples only; no copyrighted LRM text reproduced.
`,
  },
];
