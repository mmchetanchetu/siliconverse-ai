import type { LearningTopic } from '../types';

export const dvUvmReportingCallbacksTopics: LearningTopic[] = [
  {
    slug: 'uvm-reporting-callbacks',
    name: 'UVM Reporting & Callbacks',
    difficulty: 'intermediate',
    estimatedMinutes: 60,
    summary: 'Use UVM\'s reporting system deliberately: severities, verbosity filtering, actions and per-component configuration, report catchers that demote or suppress messages, the report server and quit counts, and uvm_callback hooks for extending component behaviour without editing it.',
    keyConcepts: [
      'uvm_report_object, uvm_report_handler, uvm_report_server and uvm_report_message',
      'Report macros: `uvm_info, `uvm_warning, `uvm_error, `uvm_fatal',
      'Severities and the four default actions (DISPLAY, DISPLAY|COUNT, DISPLAY|EXIT)',
      'Verbosity levels UVM_NONE..UVM_DEBUG and verbosity filtering of info messages',
      'Action bitmask: UVM_DISPLAY, UVM_LOG, UVM_COUNT, UVM_EXIT, UVM_STOP, UVM_CALL_HOOK, UVM_RM_RECORD',
      'set_report_* configuration by severity, id and severity-id pair, plus _hier variants',
      'uvm_report_catcher: catch(), setters/getters, THROW vs CAUGHT, registration via uvm_report_cb::add',
      'uvm_report_server quit count, severity/id counts, report_summarize and message recording',
      'uvm_callback and uvm_callbacks#(T, CB): registration, add/delete, iteration and `uvm_do_callbacks'
    ],
    body: `## Overview

Every UVM testbench produces two kinds of output: the design's responses and the testbench's opinion of them. The second kind is what tells you a regression failed and why. UVM's reporting system exists so that opinion is structured, filterable, and configurable without editing the components that produce it.

A monitor that spots a protocol violation should not decide whether to print, log, count, or end the simulation. It reports an error with an id. The reporting machinery then applies configuration: which messages pass the verbosity filter, what action each message triggers, where it is written, and whether a test-level **report catcher** wants to demote or suppress it. Separately, **callbacks** let a test attach extra behaviour to a component (a driver, a scoreboard, a sequence) without subclassing or changing its source.

These two mechanisms are often mentioned together because both are extension points, but they solve different problems:

| Mechanism | Extends | Typical use |
|---|---|---|
| Reporting system (severities, ids, actions, catchers) | Every \`uvm_report_object\` message | Filtering, demoting, counting and suppressing diagnostics |
| \`uvm_callback\` / \`uvm_callbacks\` | Your own component or object classes at defined hook points | Injecting errors, delaying responses, attaching measurement without editing the component |

This lesson explains the reporting pipeline precisely, corrects several common API myths, and then shows how to build and register callbacks.

## What you'll learn

- Identify the four classes involved in a report — \`uvm_report_object\`, \`uvm_report_handler\`, \`uvm_report_message\` and \`uvm_report_server\` — and what each one does.
- Use the four reporting macros and the direct \`uvm_report_*\` functions correctly, including the exact default actions for each severity.
- Explain why info messages are filtered by verbosity while warning, error and fatal messages are not.
- Configure actions and output files by severity, id and severity-id pair, for one component or a whole hierarchy.
- Set and inspect the quit count with \`set_max_quit_count\`, and explain how \`UVM_COUNT\` and \`UVM_EXIT\` interact.
- Write a \`uvm_report_catcher\` that demotes, rewrites or suppresses messages, and register it globally or for one component.
- Explain when a catcher should return \`THROW\` and when \`CAUGHT\`, and how modifications propagate between catchers.
- Derive a \`uvm_callback\`, register it with \`uvm_callbacks#(T, CB)::add\`, invoke it with \`\` \`uvm_do_callbacks \`\`, and remove it when no longer needed.

## Getting the most out of this lesson

Follow a single message through the pipeline once and the configuration methods stop being a list to memorise. Whenever you see a \`set_report_*\` call, ask **what it changes** (verbosity, action or file) and **how specific the key is** (severity, id, or the severity-id pair). Whenever you see a catcher, ask **which way it returns** and **what it changed before returning**. For callbacks, ask **who calls the hook** — a callback only runs where the component's code explicitly invokes it.

## The reporting pipeline

A report passes through four objects before it becomes output:

| Stage | Class | Job |
|---|---|---|
| Issuer | \`uvm_report_object\` (base of \`uvm_component\` and \`uvm_object\`-hosted reporting) | Provides \`uvm_report_info/warning/error/fatal\` and owns a report handler |
| Policy | \`uvm_report_handler\` | Per-component configuration: verbosity thresholds, actions, files, overrides; creates the message and sets its action |
| Message | \`uvm_report_message\` | Carries severity, id, message text, verbosity, filename, line, context, action and server |
| Server | \`uvm_report_server\` (default: \`uvm_default_report_server\`) | Runs hooks and catchers, composes the line, executes DISPLAY/LOG/COUNT/EXIT/STOP/RECORD, counts severities and ids |

The typical call looks like this:

~~~systemverilog
\`uvm_info("CFG", $sformatf("configured %0d channels", n), UVM_MEDIUM)
\`uvm_warning("BUS", "response arrived with no outstanding request")
\`uvm_error("CHK", $sformatf("exp 0x%0h got 0x%0h", exp, act))
\`uvm_fatal("NOVIF", "virtual interface not set for agent")
~~~

The macros are thin wrappers around \`uvm_report_info(id, msg, verbosity, filename, line)\`, \`uvm_report_warning(...)\`, \`uvm_report_error(...)\` and \`uvm_report_fatal(...)\`, filling in the macro-call file and line. Using the macros is preferred because the filename and line number make every message traceable to its source. The direct functions are useful when you build a message programmatically or override reporting behaviour.

### Severities and their default actions

Severities are the \`uvm_severity\` enum, ordered by seriousness: \`UVM_INFO\`, \`UVM_WARNING\`, \`UVM_ERROR\`, \`UVM_FATAL\`. The four default actions in UVM are:

| Severity | Default action | What happens |
|---|---|---|
| \`UVM_INFO\` | \`UVM_DISPLAY\` | Printed if its verbosity passes the filter; counted; simulation continues |
| \`UVM_WARNING\` | \`UVM_DISPLAY\` | Printed; counted; simulation continues |
| \`UVM_ERROR\` | \`UVM_DISPLAY | UVM_COUNT\` | Printed, counted, and contributes to the quit count when a maximum is configured; simulation continues |
| \`UVM_FATAL\` | \`UVM_DISPLAY | UVM_EXIT\` | Printed and simulation ends through \`UVM_EXIT\` |

Note the word **default**. Errors do not stop a simulation by themselves. The quit count starts at zero with no maximum (\`set_max_quit_count(0)\`); only when a positive maximum is set does reaching it turn \`UVM_COUNT\` into simulation exit. This is why a regression can print hundreds of \`UVM_ERROR\` lines and still run to the end unless \`+UVM_MAX_QUIT_COUNT=n\` or \`set_max_quit_count(n)\` is in effect.

### Actions are a bitmask

A \`uvm_action\` is a bitmask combined with \`|\`. The meaningful bits are:

| Action | Effect |
|---|---|
| \`UVM_NO_ACTION\` | Do nothing; the message is discarded (useful to suppress in a catcher or config) |
| \`UVM_DISPLAY\` | Print the composed message to stdout |
| \`UVM_LOG\` | Write the message to the file handle associated with the message |
| \`UVM_COUNT\` | Count toward the quit count (only when a maximum quit count is set); severity and id counters are always incremented for processed messages |
| \`UVM_EXIT\` | End the simulation through UVM's exit path |
| \`UVM_STOP\` | Execute \`$stop\` (interactive breakpoint) |
| \`UVM_CALL_HOOK\` | Call the deprecated \`report_hook\` family on the report object before catchers |
| \`UVM_RM_RECORD\` | Record the report message in the transaction recording database |

There is no \`UVM_UNARY\` action in UVM, and \`UVM_COUNT\` does not mean "only count and stay silent" unless you configure it alone: with \`UVM_COUNT\` alone the message is neither printed nor logged, but it is still counted and can trigger exit when the quit count is reached.

> **Quick check:** A test prints three \`UVM_ERROR\` messages and then finishes normally. Is that consistent with UVM defaults? **Answer:** Yes. The default action for \`UVM_ERROR\` is \`UVM_DISPLAY | UVM_COUNT\`, and \`UVM_COUNT\` only ends the simulation once the quit count reaches a configured maximum. With the default maximum of 0 there is no limit, so the run continues. Adding \`+UVM_MAX_QUIT_COUNT=2\` would stop the run at the second counted error.

## Verbosity: filtering info messages

Every info message carries a verbosity chosen by the caller. UVM defines six levels as integers:

| Level | Value | Typical content |
|---|---|---|
| \`UVM_NONE\` | 0 | Always-print banner or result |
| \`UVM_LOW\` | 100 | Test start/end, major configuration, final status |
| \`UVM_MEDIUM\` | 200 | Per-test or per-phase events; the default global level |
| \`UVM_HIGH\` | 300 | Detailed per-transaction information |
| \`UVM_FULL\` | 400 | Very verbose debug trace |
| \`UVM_DEBUG\` | 500 | Internal or temporary diagnostics |

An info message is processed only if its verbosity is **less than or equal to** the effective threshold. With the default threshold \`UVM_MEDIUM\`, a message sent at \`UVM_HIGH\` or \`UVM_DEBUG\` is filtered out silently. A message with \`UVM_LOW\` or \`UVM_NONE\` passes.

Two subtleties matter:

1. **Warnings, errors and fatals are not filtered by verbosity.** The \`uvm_report\` function performs the verbosity check only for \`UVM_SEVERITY == UVM_INFO\`. A warning sent with a verbosity argument is still issued. (If a catcher demotes a warning or error to \`UVM_INFO\`, then the verbosity of the new info message does matter.)
2. **Thresholds are configured per component**, and global configuration is simply configuration of the root. The usual command-line controls are \`+UVM_VERBOSITY=UVM_HIGH\` (sets the global level) and \`+uvm_set_verbosity=...\` (sets a component or id level at runtime).

~~~systemverilog
class base_test extends uvm_test;
  \`uvm_component_utils(base_test)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void end_of_elaboration_phase(uvm_phase phase);
    super.end_of_elaboration_phase(phase);
    // This test and every component beneath it: show LOW and more severe verbosity
    set_report_verbosity_level_hier(UVM_LOW);
    // But keep one noisy scoreboard at MEDIUM
    env.sb.set_report_verbosity_level(UVM_MEDIUM);
    // And let only the BUS id in env.agt.mon print at HIGH
    env.agt.mon.set_report_id_verbosity("BUS", UVM_HIGH);
  endfunction
endclass
~~~

The configuration methods on \`uvm_report_object\` are keyed by what you want to match:

| Method | Key | Effect |
|---|---|---|
| \`set_report_verbosity_level(v)\` | Component | Threshold for info messages from this component |
| \`set_report_id_verbosity(id, v)\` | Component + id | Threshold for info messages with this id |
| \`set_report_severity_id_verbosity(sev, id, v)\` | Component + severity + id | Most specific threshold |
| \`set_report_severity_action(sev, a)\` | Component + severity | Action for all messages of that severity |
| \`set_report_id_action(id, a)\` | Component + id | Action for all messages with that id |
| \`set_report_severity_id_action(sev, id, a)\` | Component + severity + id | Most specific action |
| \`set_report_severity_file(sev, f)\` | Component + severity | File handle for that severity |
| \`set_report_id_file(id, f)\` | Component + id | File handle for that id |
| \`set_report_severity_id_file(sev, id, f)\` | Component + severity + id | File handle for that pair |
| \`set_report_severity_override(cur, new)\` | Message severity | Remap one severity to another |
| \`set_report_severity_id_override(cur, id, new)\` | Severity- id pair | Remap a specific id |

Precedence runs from most specific to least: severity-id pair, then id, then severity, then default. \`uvm_component\` adds \`_hier\` variants of the action, file, verbosity and override setters that apply the setting to that component and all its descendants (for example \`set_report_id_action_hier("BUS", UVM_DISPLAY | UVM_COUNT)\`).

> **Quick check:** A component sets \`set_report_severity_action(UVM_ERROR, UVM_DISPLAY)\` and \`set_report_id_action("TIMEOUT", UVM_DISPLAY | UVM_EXIT)\`. A message with severity \`UVM_ERROR\` and id \`"TIMEOUT"\` is issued. Which action applies? **Answer:** The id action \`UVM_DISPLAY | UVM_EXIT\`, because id is more specific than severity. Configuring a severity-id pair would override both.

### Typical configurations

~~~systemverilog
class bench_env extends uvm_env;
  \`uvm_component_utils(bench_env)

  // ... agents, scoreboard ...

  function void connect_phase(uvm_phase phase);
    super.connect_phase(phase);
    // Send all errors and fatals to a dedicated log file as well as counting them
    set_report_severity_action_hier(UVM_ERROR, UVM_DISPLAY | UVM_LOG | UVM_COUNT);
    set_report_severity_file_hier(UVM_ERROR, err_fd);
    // Silence the verbose per-cycle trace id everywhere below this env
    set_report_id_action_hier("TRACE", UVM_NO_ACTION);
  endfunction
endclass
~~~

## Report catchers: the message firewall

Configuration by severity and id is static: you decide in advance that all \`"TIMEOUT"\` errors exit or that \`"TRACE"\` info is silent. A **report catcher** is a callback that intercepts every message passing a given report object at the moment it is issued, so the decision can depend on the message content, the time, the test phase, or state kept by the catcher.

\`uvm_report_catcher\` extends \`uvm_callback\`, so catchers are registered and managed with the callback machinery. To write one, extend it and override \`catch()\`, which takes no arguments and returns an \`action_e\`: \`THROW\` or \`CAUGHT\`.

~~~systemverilog
class downgrade_catcher extends uvm_report_catcher;
  int caught_errors;

  function new(string name = "downgrade_catcher");
    super.new(name);
  endfunction

  virtual function action_e catch();
    // Read the message currently being processed
    if (get_severity() == UVM_ERROR && get_id() == "BUS_TIMEOUT") begin
      // Turn a known late-response error into a warning while collecting
      set_severity(UVM_WARNING);
      set_message({get_message(), " (demoted by downgrade_catcher)"});
      caught_errors++;
      return THROW;                  // let the modified message continue
    end

    // Suppress retry noise completely
    if (get_id() == "RETRY" && get_verbosity() == UVM_HIGH) begin
      set_action(UVM_NO_ACTION);
      return CAUGHT;                 // stop processing this message here
    end

    return THROW;                    // pass everything else through unchanged
  endfunction

  function void report_phase(uvm_phase phase);
    \`uvm_info("CATCHER", $sformatf("demoted %0d bus timeouts", caught_errors), UVM_LOW)
  endfunction
endclass
~~~

### Catcher API

Inside \`catch()\` you inspect and modify the current message through accessor methods:

| Getter | Setter | Purpose |
|---|---|---|
| \`get_severity()\` | \`set_severity(uvm_severity)\` | Read or change severity; demoting fatal to error or error to info is a common filter |
| \`get_id()\` | \`set_id(string)\` | Read or rename the message id |
| \`get_message()\` | \`set_message(string)\` | Read or rewrite the text |
| \`get_verbosity()\` | \`set_verbosity(int)\` | Read or change verbosity |
| \`get_action()\` | \`set_action(uvm_action)\` | Read or replace the action bitmask |
| \`get_fname()\`, \`get_line()\` | — | Source location of the report call |
| \`get_context()\` | \`set_context(string)\` | Report context (normally the component's full name) |
| \`get_client()\` | — | The \`uvm_report_object\` that issued the message |

The return value decides what happens next:

| Return | Meaning |
|---|---|
| \`THROW\` | Continue: the next registered catcher sees the message, with any changes made so far; if none suppresses it, the report server composes and executes the final action |
| \`CAUGHT\` | Stop: the message is not processed further (no display, no counting, no exit) |
| \`UVM_NO_ACTION\` on the action | The message is also discarded when thrown, because the server processes only non-\`UVM_NO_ACTION\` messages |
| \`UNKNOWN_ACTION\` | Invalid return; the catcher framework reports an error |

If you demote a severity without calling \`set_action\`, UVM updates the action to the default for the new severity (unless you explicitly set the action). That is why demoting \`UVM_FATAL\` to \`UVM_ERROR\` turns a simulation-ending message into a counted error automatically.

### Registering and ordering catchers

Catchers are registered on \`uvm_report_object\` instances using the \`uvm_report_cb\` typedef of \`uvm_callbacks #(uvm_report_object, uvm_report_catcher)\`:

~~~systemverilog
class filter_test extends uvm_test;
  \`uvm_component_utils(filter_test)

  downgrade_catcher cat;

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    cat = new("downgrade_catcher");
    // Global: applies to every report object in the testbench
    uvm_report_cb::add(null, cat);
    // Or only to one component: uvm_report_cb::add(env.agt.mon, cat);
  endfunction

  function void final_phase(uvm_phase phase);
    super.final_phase(phase);
    // Stop catching for the rest of a long test if needed
    uvm_report_cb::delete(null, cat);
  endfunction
endclass
~~~

Rules worth remembering:

- Catchers run **in registration order**. Each catcher returning \`THROW\` passes its possibly modified message to the next; the first to return \`CAUGHT\` ends the chain.
- A catcher registered with \`null\` as the client is **global** (type-wide for \`uvm_report_object\`); a catcher registered on a specific component applies only to reports issued through that component's handler.
- \`uvm_report_cb::delete(client, catcher)\` removes a catcher; \`catcher.callback_mode(0)\` disables it temporarily without removing it.
- \`uvm_report_catcher::summarize()\` is included in the end-of-test report summary and prints counts of caught and demoted fatals, errors and warnings.
- Catchers are functions and run in zero time. They must not consume time or issue new reports from inside \`catch()\` (doing so would recurse; UVM guards against re-entrancy but avoid it).

> **Quick check:** Catcher A (registered first) returns \`CAUGHT\` for id \`"NOISE"\`. Catcher B (registered second) demotes all \`"NOISE"\` errors to warnings. Does a \`"NOISE"\` error get printed as a warning? **Answer:** No. A's \`CAUGHT\` stops the chain before B runs and before the server processes the message. Order and return value together decide the result.

> **Quick check:** A test wants to ignore errors with id \`"KNOWN_ISSUE"\` only while running a specific sequence. Should the catcher's \`catch()\` always suppress them? **Answer:** No. Gate on testbench state, for example a bit the sequence sets around the region, or register the catcher with \`uvm_report_cb::add\` before the region and remove it with \`delete\` afterwards.

## The report server, quit counts and summary

The \`uvm_report_server\` is the single sink for processed messages. The default implementation is \`uvm_default_report_server\`, retrieved with \`uvm_report_server::get_server()\`. Components use catchers and handlers for filtering; the server is where global counting and termination happen.

~~~systemverilog
class base_test extends uvm_test;
  \`uvm_component_utils(base_test)

  function void build_phase(uvm_phase phase);
    uvm_report_server srv = uvm_report_server::get_server();
    super.build_phase(phase);
    srv.set_max_quit_count(25, 0);   // stop the run once 25 counted errors are reached
  endfunction

  function void report_phase(uvm_phase phase);
    uvm_report_server srv = uvm_report_server::get_server();
    super.report_phase(phase);
    \`uvm_info("TEST", $sformatf("throughput errors seen: %0d",
      srv.get_id_count("THROUGHPUT")), UVM_LOW)
  endfunction
endclass
~~~

Useful server methods and fields:

| API | Purpose |
|---|---|
| \`uvm_report_server::get_server()\` | Returns the active server |
| \`set_max_quit_count(n, overridable=1)\` / \`get_max_quit_count()\` | Configure the maximum number of counted errors before exit; 0 means no limit |
| \`get_quit_count()\` / \`set_quit_count(n)\` | Read or seed the quit counter |
| \`get_severity_count(sev)\` / \`get_id_count(id)\` | Read how many processed messages had that severity or id |
| \`set_server(custom_server)\` | Install a custom \`uvm_report_server\` subclass (copies existing counts) |
| \`report_summarize(file)\` | Print the report summary (called automatically at end of test) |
| \`uvm_default_report_server\` fields | \`show_verbosity\`, \`show_terminator\`, \`record_all_messages\`, \`enable_report_id_count_summary\` control formatting and recording |

The command-line plusarg \`+UVM_MAX_QUIT_COUNT=n\` sets the same limit without code changes. On the count of severity, note that messages suppressed by a catcher returning \`CAUGHT\` never reach the server and are therefore not counted; demoted messages are counted under their new severity.

The report summary printed at the end of \`run_test\` lists counts by severity, optional counts by id, catcher statistics (caught/demoted), and the quit count when a limit is set. A regression that parses UVM output usually reads this summary, so keeping ids stable and meaningful matters as much as the message text.

## Extending components with callbacks

Reports describe what a component observed. **Callbacks** change or extend what a component *does*. The callback pattern is how a testbench adds behaviour to a reusable component — injecting an error, delaying a driver, pausing a scoreboard check — without editing the component or creating a subclass for every variation.

UVM's callback types:

| Piece | Role |
|---|---|
| \`uvm_callback\` | Base class for a user callback; contains whatever hook methods the component will invoke |
| \`uvm_callbacks #(T, CB)\` | Static registry managing callback instances of type \`CB\` for objects of type \`T\` (or globally) |
| \`uvm_callbacks#(T, CB)::add(obj, cb)\` | Register callback \`cb\` on object \`obj\`; pass \`null\` for all instances of \`T\` |
| \`uvm_callbacks#(T, CB)::delete(obj, cb)\` | Remove a registered callback |
| \`\` \`uvm_do_callbacks(T, CB, METHOD)\` \` | Invoke \`METHOD\` on every callback registered for \`this\` |

### Defining and registering a callback

A reusable component declares hook points where callbacks may run. A test defines the callback class and registers an instance on the target component.

~~~systemverilog
// 1. Callback base class: hooks the component will call.
class bus_driver_cb extends uvm_callback;
  \`uvm_object_utils(bus_driver_cb)

  function new(string name = "bus_driver_cb");
    super.new(name);
  endfunction

  // Called before the driver starts a transfer. May modify txn.
  virtual function void pre_drive(bus_txn txn);
  endfunction

  // Called after the driver completes a transfer.
  virtual function void post_drive(bus_txn txn);
  endfunction
endclass

// 2. Component invokes the hooks at defined points.
class bus_driver extends uvm_driver #(bus_txn);
  \`uvm_component_utils(bus_driver)
  \`uvm_register_cb(bus_driver, bus_driver_cb)

  function new(string name, uvm_component parent);
    super.new(name, parent);
  endfunction

  task drive_txn(bus_txn txn);
    \`uvm_do_callbacks(bus_driver, bus_driver_cb, pre_drive(txn))
    // ... toggle signals per txn ...
    \`uvm_do_callbacks(bus_driver, bus_driver_cb, post_drive(txn))
  endtask
endclass

// 3. Test-side callback that injects a specific behaviour.
class corrupt_cb extends bus_driver_cb;
  \`uvm_object_utils(corrupt_cb)

  int corrupt_every;
  int count;

  function new(string name = "corrupt_cb");
    super.new(name);
  endfunction

  virtual function void pre_drive(bus_txn txn);
    count++;
    if (corrupt_every > 0 && (count % corrupt_every) == 0)
      txn.data = ~txn.data;          // flip data on every Nth transfer
  endfunction
endclass

// 4. Attach it in the test.
class corrupt_test extends uvm_test;
  \`uvm_component_utils(corrupt_test)

  bench_env       env;
  corrupt_cb      cb;

  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    env = bench_env::type_id::create("env", this);
    cb = corrupt_cb::type_id::create("cb");
    cb.corrupt_every = 7;
    uvm_callbacks#(bus_driver, bus_driver_cb)::add(env.agt.drv, cb);
  endfunction
endclass
~~~

Points to note:

- \`\` \`uvm_register_cb(bus_driver, bus_driver_cb) \`\` inside the component declares the callback pair for the class. Keep it next to \`uvm_component_utils\`.
- \`\` \`uvm_do_callbacks(T, CB, METHOD) \`\` expands to a loop over all callbacks of type \`CB\` registered on \`this\` (treated as \`T\`) and calls \`METHOD\` on each.
- Adding the callback to a specific instance (\`env.agt.drv\`) limits its effect to that driver. Passing \`null\` as the object registers it type-wide for every \`bus_driver\` instance created afterward, which is convenient for global error injection but harder to reason about.
- A component that never calls \`\` \`uvm_do_callbacks \`\` for a hook will never run it — there is no automatic interception of arbitrary method names.

### When a hook needs the component or return value

\`\` \`uvm_do_callbacks \`\` passes only the arguments written in the macro call. If a hook must read state from the component or return a value (for example, a callback that decides whether the driver should skip a transfer), iterate the callbacks explicitly instead:

~~~systemverilog
class bus_driver extends uvm_driver #(bus_txn);
  \`uvm_component_utils(bus_driver)

  function bit ask_callbacks_skip(bus_txn txn);
    uvm_callbacks#(bus_driver, bus_driver_cb) cbs;
    bus_driver_cb cb;
    bit skip = 0;
    cbs = uvm_callbacks#(bus_driver, bus_driver_cb)::get(null, this);
    cb  = cbs.get_first();
    while (cb != null) begin
      if (cb.callback_mode()) begin
        if (cb.should_skip(this, txn)) skip = 1;
      end
      cb = cbs.get_next();
    end
    return skip;
  endfunction
endclass
~~~

For more complex cases you can write a typed iterator with \`uvm_callback_iter #(T, CB)\` (\`iter.first()\`, \`iter.next()\`). Callbacks also have \`callback_mode(bit on)\` to enable or disable an instance without deleting it.

### Callback requirements and limits

| Requirement | Explanation |
|---|---|
| Callback class extends \`uvm_callback\` | Provides the \`uvm_object\` registration, callback mode and ordering hooks |
| Target class registers the pair | \`\` \`uvm_register_cb(T, CB) \`\` in \`T\` |
| Target class invokes the hook | Explicit \`\` \`uvm_do_callbacks \`\` or iterator at the wanted point |
| Registration is per instance or type-wide | \`add(obj, cb)\` for one object; \`add(null, cb)\` for the type |
| Callbacks are not factory overrides | The factory replaces a whole class; callbacks patch specific objects and can be stacked and removed at runtime |

> **Quick check:** A test registers a callback on \`env.agt.drv\`, but the driver never calls \`\` \`uvm_do_callbacks \`\` in \`run_phase\`. What happens? **Answer:** Nothing. Registration alone does not intercept anything; the component's code must invoke each hook at the desired point, after which registered callbacks run in order.

## Reporting, catchers and callbacks compared

| Question | Reporting configuration | Report catcher | \`uvm_callback\` |
|---|---|---|---|
| What it affects | Messages from a component or hierarchy | Messages passing a report object | Any behaviour the component exposes as a hook |
| When it acts | Configuration read when a message is issued | At message issue, just before the server executes it | Wherever the component calls the hook |
| Dynamic decision from message content | No (only severity/id keys) | Yes (\`get_id()\`, \`get_severity()\`, state) | Yes (hook arguments and state) |
| Demote, suppress, count or exit | Action bits and verbosity | Modify severity/action/message, or return \`CAUGHT\` | N/A — callbacks are not report filters unless they issue/modify reports |
| Scope | Component, id or severity | Global (\`null\`) or a specific report object | One instance or all instances of type T |
| Typical use | Quiet noisy ids, log errors to a file, set max quit count | Ignore known issues, demote late-response errors to warnings | Error injection, latency injection, coverage tap, protocol tweak |

## Common beginner mistakes

1. **Believing \`UVM_ERROR\` stops the simulation by default.** The default action is \`UVM_DISPLAY | UVM_COUNT\`, and with no maximum quit count set (\`0\`), counting never exits. Set \`set_max_quit_count(n)\` or \`+UVM_MAX_QUIT_COUNT=n\` to make errors stop the run.
2. **Using \`UVM_INFO\`, \`UVM_WARNING\` etc. as reporting functions.** They are severity enum values. Issue messages with the macros \`\` \`uvm_info \`\`, \`\` \`uvm_warning \`\`, \`\` \`uvm_error \`\`, \`\` \`uvm_fatal \`\` or the \`uvm_report_*\` functions.
3. **Confusing \`ID\` and verbosity in the macro arguments.** \`\` \`uvm_info("BUS", "msg", UVM_HIGH) \`\` takes the id first and verbosity third; \`\` \`uvm_error("BUS", "msg") \`\` takes no verbosity argument at all.
4. **Expecting verbosity to hide warnings or errors.** Only info messages are filtered by verbosity (and demoted messages that became info). Use action configuration or a catcher to suppress warnings or errors.
5. **Writing \`set_report_verbosity\` or keying by title.** The methods are \`set_report_verbosity_level\`, \`set_report_id_verbosity\` and \`set_report_severity_id_verbosity\`; the key is the message id, not the message text or "title".
6. **Using \`UVM_UNARY\` or treating \`UVM_COUNT\` as "silent".** No \`UVM_UNARY\` action exists; \`UVM_COUNT\` alone means count without display or log, not display-once.
7. **Registering a catcher with the wrong client.** \`uvm_report_cb::add(null, catcher)\` applies globally; passing a component applies only to reports from that component's handler. A catcher added after messages have already been emitted does not retroactively catch them.
8. **Returning the wrong value from \`catch()\`.** Return \`THROW\`, \`CAUGHT\` (not \`UVM_NONE\` or an action constant). Returning \`CAUGHT\` before a later catcher means the later catcher never sees the message.
9. **Issuing reports from inside \`catch()\` or consuming time.** Catchers are zero-time functions; to log a decision, store state and report it later (for example in \`report_phase\`).
10. **Creating a catcher with the factory and calling \`add_catcher\`.** Register catchers with \`uvm_report_cb::add(client, catcher)\` and, if using the factory, \`new\`/create first; there is no \`uvm_report_catcher::add_catcher\` API.
11. **Expecting a \`uvm_callback\` to run automatically.** Hooks run only where the component invokes them; a component with no \`\` \`uvm_do_callbacks \`\` call is not extended by registering a callback.
12. **Registering the callback on the class name.** \`uvm_callbacks#(T, CB)::add(obj, cb)\` takes an object instance (or \`null\` for type-wide), not the type name.

## Practice exercises

### Exercise 1 — Tame a noisy monitor

A monitor in \`env.agt.mon\` emits a \`UVM_HIGH\` info with id \`"BEAT"\` on every clock and a \`UVM_LOW\` summary with id \`"DONE"\`. The environment should show \`"DONE"\` for the monitor but keep \`"BEAT"\` hidden, while every other component runs at \`UVM_MEDIUM\`.

**Hint:** configure a per-monitor verbosity threshold and an id-specific threshold — do not lower the whole environment.

**Solution:** In \`connect_phase\` of the environment:

~~~systemverilog
env.agt.mon.set_report_verbosity_level(UVM_LOW);       // DONE passes, BEAT filtered
env.agt.mon.set_report_id_verbosity("BEAT", UVM_HIGH); // override for BEAT only
~~~

Now \`"BEAT"\` passes at \`UVM_HIGH\` (threshold equals verbosity) and \`"DONE"\` at \`UVM_LOW\` passes under the \`UVM_LOW\` default for the monitor. To hide \`"BEAT"\` while keeping the rest of the monitor at higher verbosity, set the id threshold to \`UVM_NONE\` only if the message verbosity is above it; for anything at \`UVM_NONE\` use a catcher or an action override.

### Exercise 2 — Demote and count a known error

A legacy block raises \`\` \`uvm_error("ALIGN", "...") \`\` during a known alignment quirk, but the team wants to track how often it happens without failing regressions, and wants the summary to show it as a warning. Write a catcher that demotes \`"ALIGN"\` errors to warnings, appends \`(demoted)\` to the message, and counts them.

**Hint:** use \`set_severity(UVM_WARNING)\`, \`set_message(...)\` and return \`THROW\` so the message is still displayed and counted under the new severity.

**Solution:** In \`catch()\`:

~~~systemverilog
if (get_severity() == UVM_ERROR && get_id() == "ALIGN") begin
  set_severity(UVM_WARNING);
  set_message({get_message(), " (demoted)"});
  demoted_count++;
  return THROW;
end
return THROW;
~~~

Register in \`build_phase\` with \`uvm_report_cb::add(null, catcher)\`. Report \`demoted_count\` in \`report_phase\`. The end-of-test summary counts the message as \`UVM_WARNING\`, and \`uvm_report_catcher::summarize()\` reports one demoted error.

### Exercise 3 — Fatal only in the final test phase

A scoreboard emits \`\` \`uvm_fatal("MISMATCH", ...) \`\` on data mismatches. In the smoke test it should stop the run, but in a stress test it should be reported as an error and the run should continue until the end-of-test summary.

**Hint:** the catcher can inspect the severity, or you can keep the same catcher and change the action of \`UVM_FATAL\` to \`UVM_DISPLAY | UVM_COUNT\` for the stress test with a severity-id action.

**Solution:** Either approach works. With configuration only: in the stress test's \`build_phase\`, call \`env.sb.set_report_severity_id_action(UVM_FATAL, "MISMATCH", UVM_DISPLAY | UVM_COUNT)\`. With a catcher: demote \`UVM_FATAL\` with id \`"MISMATCH"\` to \`UVM_ERROR\` and return \`THROW\`. In both cases enable a quit count (\`set_max_quit_count(50)\`) so the stress test still ends if mismatches explode.

### Exercise 4 — Inject an error with a callback

A driver transfers items on every request. Build a callback that flips the data of every 5th transfer, register it on only one driver instance, and later remove it when the test enters a clean phase.

**Hint:** define \`corrupt_cb extends bus_driver_cb\`, override \`pre_drive\`, attach with \`uvm_callbacks#(bus_driver, bus_driver_cb)::add(env.agt.drv, cb)\`, and remove with \`uvm_callbacks#(bus_driver, bus_driver_cb)::delete(env.agt.drv, cb)\`.

**Solution:** Use the code pattern from the lesson with \`corrupt_every = 5\`. The driver must call \`pre_drive(txn)\` through \`\` \`uvm_do_callbacks(bus_driver, bus_driver_cb, pre_drive(txn)) \`\` before sending each item. In the test, a sequence or phase toggle determines the clean phase and calls \`delete\` at that point. Confirm that only \`env.agt.drv\` is affected and the other driver instances still transfer unmodified data.

## Summary

- Reporting flows \`uvm_report_object\` → \`uvm_report_handler\` → \`uvm_report_message\` → \`uvm_report_server\`: the component issues, the handler applies configuration, the server runs catchers and executes actions.
- Use \`\` \`uvm_info(id, msg, verbosity) \`\`, \`\` \`uvm_warning(id, msg) \`\`, \`\` \`uvm_error(id, msg) \`\`, \`\` \`uvm_fatal(id, msg) \`\` so file and line are captured.
- Default actions: INFO → DISPLAY, WARNING → DISPLAY, ERROR → DISPLAY|COUNT, FATAL → DISPLAY|EXIT. Errors only stop the run when the quit count reaches a configured maximum (\`set_max_quit_count\` or \`+UVM_MAX_QUIT_COUNT=n\`).
- Info messages are filtered by verbosity (\`UVM_NONE\` 0 to \`UVM_DEBUG\` 500; default global \`UVM_MEDIUM\`); warnings, errors and fatals are not filtered by verbosity.
- Actions are bitmasks: \`UVM_DISPLAY\`, \`UVM_LOG\`, \`UVM_COUNT\`, \`UVM_EXIT\`, \`UVM_STOP\`, \`UVM_CALL_HOOK\`, \`UVM_RM_RECORD\`, and \`UVM_NO_ACTION\`. There is no \`UVM_UNARY\`.
- Configure verbosity, actions and files with \`set_report_severity_*\`, \`set_report_id_*\` and \`set_report_severity_id_*\` methods; the severity-id pair beats id, which beats severity. \`_hier\` variants apply to the whole subtree.
- A \`uvm_report_catcher\` overrides \`catch()\`, inspects with \`get_severity/get_id/get_message/get_action/get_verbosity\`, modifies with \`set_*\`, and returns \`THROW\` (continue, changes kept) or \`CAUGHT\` (stop). Register with \`uvm_report_cb::add(client, catcher)\` — \`null\` for global — and remove with \`uvm_report_cb::delete\`.
- Catchers that demote severity cause UVM to update the action to the new severity's default unless you set the action explicitly.
- \`uvm_report_server::get_server()\` exposes quit counts, severity/id counts, \`report_summarize\` and \`set_server\`; \`uvm_default_report_server\` exposes formatting and recording switches.
- Callbacks: extend \`uvm_callback\`, register the pair with \`\` \`uvm_register_cb(T, CB) \`\`, invoke hooks with \`\` \`uvm_do_callbacks(T, CB, METHOD) \`\` or a \`uvm_callback_iter\`, and add instances with \`uvm_callbacks#(T, CB)::add(obj, cb)\` (\`null\` for type-wide) or remove them with \`delete\`.

## Interview questions & answers

**Q1. What are the default actions for \`UVM_ERROR\` and \`UVM_FATAL\`, and how do you make errors stop the simulation?**

**A:** \`UVM_ERROR\` defaults to \`UVM_DISPLAY | UVM_COUNT\` and \`UVM_FATAL\` to \`UVM_DISPLAY | UVM_EXIT\`. Errors by themselves do not end the run because the default maximum quit count is 0. Set a limit with \`uvm_report_server::get_server().set_max_quit_count(n)\` or \`+UVM_MAX_QUIT_COUNT=n\`; once \`UVM_COUNT\` messages reach \`n\`, UVM exits. Alternatively configure \`UVM_EXIT\` in the error action.

**Q2. Why is my \`UVM_HIGH\` info message not printed even though I raised verbosity on the component?**

**A:** Check which component the message is actually issued from and whether a more specific id threshold overrides the component threshold. Precedence is severity-id, then id, then severity/component. Also confirm the verbosity value passed to \`\` \`uvm_info \`\` is \`UVM_HIGH\` and not a lower constant, and that no catcher suppresses it.

**Q3. How does a report catcher differ from setting an action to \`UVM_NO_ACTION\`?**

**A:** Action configuration is static and keyed only by severity, id or their pair; a catcher runs per message and can inspect message text, time and testbench state, then demote severity, rewrite the message, change the action, or suppress the message by returning \`CAUGHT\`. Configuration is simpler and cheaper; catchers are for conditional and content-dependent filtering.

**Q4. What happens to a message after a catcher calls \`set_severity(UVM_WARNING)\` and returns \`THROW\`?**

**A:** The next catcher sees the warning. If no catcher stops it, the server processes the warning; if the action had not been explicitly set, UVM replaces the old severity's default action with the new severity's default action. The message is counted as \`UVM_WARNING\`, so it no longer contributes to the error quit count, and the catcher summary counts one demoted error.

**Q5. How do you suppress only one component's messages without affecting the rest of the testbench?**

**A:** Either configure that component or its id with \`set_report_id_action\`, \`set_report_severity_action\` or the \`_hier\` versions, or register a catcher on that specific report object with \`uvm_report_cb::add(component, catcher)\`. Registering with \`null\` instead affects every report object.

**Q6. In what order do catchers run, and what does each return value mean?**

**A:** In registration order. \`THROW\` passes the message (with any modifications) to the next catcher and eventually the server. \`CAUGHT\` stops the chain and discards the message. A catcher that returns \`THROW\` after setting the action to \`UVM_NO_ACTION\` also results in the server discarding it.

**Q7. Describe the callback pattern and its required pieces.**

**A:** Define a callback class extending \`uvm_callback\` with hook methods; in the target component call \`\` \`uvm_register_cb(T, CB) \`\` and invoke hooks at chosen points using \`\` \`uvm_do_callbacks(T, CB, hook(args)) \`\` or an explicit iterator; in a test, create a callback subclass and register it with \`uvm_callbacks#(T, CB)::add(obj, cb)\` for one instance or \`null\` for the type. Remove with \`delete\`.

**Q8. How do you read the number of processed warnings and the number of errors with a specific id at the end of test?**

**A:** Use \`uvm_report_server srv = uvm_report_server::get_server();\`, then \`srv.get_severity_count(UVM_WARNING)\` and \`srv.get_id_count("MY_ID")\`. Messages suppressed by a catcher returning \`CAUGHT\` are not counted; the end-of-test summary prints these counts for you.

**Q9. Why doesn't my registered callback do anything?**

**A:** Registration only stores the callback. The target component must explicitly invoke the hook via \`\` \`uvm_do_callbacks \`\` or an iterator; if the component has no hook call at the point you expect, or the callback was added to a different object instance than the one running, nothing executes. Also verify \`callback_mode()\` is enabled.

**Q10. When would you replace the report server rather than write a catcher?**

**A:** When you need to change global behaviour that catchers do not cover: custom message composition/formatting, a different output sink, or additional accounting across all messages. Subclass \`uvm_report_server\` (or \`uvm_default_report_server\`), override \`compose_report_message\` or \`execute_report_message\`, and install it with \`uvm_report_server::set_server\`.

## References

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — classes, parameterised classes and covergroups used in the examples.
- IEEE 1800.2-2020 UVM Class Reference — Clause 6.3 \`uvm_report_object\`, Clause 6.5 \`uvm_report_server\`, Clause 6.6 \`uvm_report_catcher\`, and the callback classes in Annex D.
- Accellera UVM 1.2 reference implementation — \`src/base/uvm_report_object.svh\`, \`src/base/uvm_report_catcher.svh\`, \`src/base/uvm_report_server.svh\`, \`src/base/uvm_globals.svh\`.
- Accellera UVM User Guide — Reporting, catchers and callbacks chapters.
- Original prose and examples only; no copyrighted LRM or UVM source text reproduced.`,
    academic: {
      prerequisites: ['oop-concepts', 'uvm-phases', 'uvm-driver', 'systemverilog-basics'],
      outcomes: [
        'Trace a UVM report from uvm_report_object through handler and message to the report server',
        'Use the reporting macros and predict the default actions for info, warning, error and fatal',
        'Configure verbosity thresholds, actions and files by severity, id and severity-id pair, including _hier variants',
        'Explain how UVM_COUNT and UVM_EXIT interact with set_max_quit_count and command-line plusargs',
        'Write, register and remove a uvm_report_catcher that demotes, rewrites or suppresses messages',
        'Explain THROW versus CAUGHT and catcher ordering and modification propagation',
        'Inspect report server severity and id counts and explain the end-of-test report summary',
        'Define a uvm_callback, register the pair in a component, invoke hooks with `uvm_do_callbacks or an iterator, and add/delete instances with uvm_callbacks'
      ],
      glossary: [
        { term: 'uvm_report_object', definition: 'Base class providing uvm_report_info/warning/error/fatal issue methods and owning a per-component uvm_report_handler.' },
        { term: 'uvm_report_handler', definition: 'Per-component reporting configuration holding verbosity thresholds, actions, files and overrides and determining whether and how a report is processed.' },
        { term: 'uvm_report_message', definition: 'Object representing one report: severity, id, message, verbosity, filename, line, context, action, report object and server.' },
        { term: 'uvm_report_server', definition: 'Global sink for processed messages; executes actions, counts severities and ids, tracks the quit count and prints the summary.' },
        { term: 'Verbosity filtering', definition: 'Info messages are processed only when their verbosity is less than or equal to the configured threshold; warnings, errors and fatals are not filtered by verbosity.' },
        { term: 'uvm_action', definition: 'Bitmask controlling what happens to a report: UVM_DISPLAY, UVM_LOG, UVM_COUNT, UVM_EXIT, UVM_STOP, UVM_CALL_HOOK, UVM_RM_RECORD or UVM_NO_ACTION.' },
        { term: 'Max quit count', definition: 'Configured limit on UVM_COUNT messages; when the quit count reaches it, UVM adds UVM_EXIT and ends the simulation. Default 0 means no limit.' },
        { term: 'uvm_report_catcher', definition: 'uvm_callback subclass overriding catch() to inspect and modify a message and return THROW to continue or CAUGHT to suppress it.' },
        { term: 'uvm_report_cb', definition: 'Typedef of uvm_callbacks#(uvm_report_object, uvm_report_catcher) used to add, delete and order report catchers globally (null) or per report object.' },
        { term: 'uvm_callback', definition: 'Base class for user-defined hooks a component calls at defined points to extend its behaviour without subclassing.' },
        { term: 'uvm_callbacks#(T, CB)', definition: 'Static registry that associates callback instances of type CB with objects of type T (or all instances when added with null).' }
      ],
      quiz: [
        {
          id: 'uvm-reporting-callbacks-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'What is the default action for a UVM_ERROR report?',
          options: ['UVM_DISPLAY | UVM_EXIT', 'UVM_DISPLAY | UVM_COUNT', 'UVM_NO_ACTION', 'UVM_LOG | UVM_STOP'],
          answer: 1,
          explanation: 'UVM_ERROR defaults to UVM_DISPLAY | UVM_COUNT. Counting contributes to the quit count, which only ends the run when a maximum quit count is configured; UVM_FATAL is the severity with default UVM_DISPLAY | UVM_EXIT.'
        },
        {
          id: 'uvm-reporting-callbacks-q2',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'A component at default settings emits `uvm_info("DBG", "tick", UVM_HIGH). What appears?',
          options: [
            'The message is printed because info messages ignore verbosity',
            'Nothing, because the default threshold is UVM_MEDIUM and UVM_HIGH exceeds it',
            'The message is printed once and then suppressed',
            'The message becomes a warning'
          ],
          answer: 1,
          explanation: 'Info messages are filtered by verbosity. The default global threshold is UVM_MEDIUM (200); UVM_HIGH (300) is above it, so the message is silently dropped until the threshold is raised.'
        },
        {
          id: 'uvm-reporting-callbacks-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A catcher registered first returns CAUGHT for id "BUS" errors. A second catcher registered later is written to demote those errors to warnings. What is the outcome?',
          options: [
            'The second catcher sees the message and it is printed as a warning',
            'The second catcher never runs for that message and the message is suppressed',
            'Both catchers run and the message is printed as an error',
            'UVM raises a duplicate-catcher error'
          ],
          answer: 1,
          explanation: 'Catchers run in registration order and CAUGHT stops the chain immediately. The second catcher is not reached and the message is not displayed, counted or exited.'
        },
        {
          id: 'uvm-reporting-callbacks-q4',
          type: 'true-false',
          difficulty: 'intermediate',
          question: 'Registering a uvm_callback instance on a component is enough for its hook methods to be called automatically.',
          answer: 'False',
          explanation: 'Callbacks only execute where the component explicitly invokes them, for example with `uvm_do_callbacks(T, CB, hook(args)) or a uvm_callback_iter. Registration stores the callback; it does not intercept arbitrary methods.'
        },
        {
          id: 'uvm-reporting-callbacks-q5',
          type: 'short',
          difficulty: 'intermediate',
          question: 'What is the difference between returning THROW and CAUGHT from uvm_report_catcher::catch(), and what API registers a catcher globally?',
          answer: 'THROW continues processing with any modifications made (next catcher, then the report server); CAUGHT stops processing so the message is discarded. Register globally with uvm_report_cb::add(null, catcher); uvm_report_cb::delete(null, catcher) removes it.',
          explanation: 'A catcher that demotes a severity and returns THROW changes how the message is counted and printed; one that returns CAUGHT prevents it reaching the server at all.'
        }
      ],
      labs: [
        {
          id: 'uvm-reporting-callbacks-lab1',
          title: 'Configure verbosity, actions and quit count',
          prompt: 'Build a small component hierarchy with two components that emit UVM_LOW, UVM_MEDIUM and UVM_HIGH info messages plus one warning id. Configure verbosity with +UVM_VERBOSITY and per-component set_report_* calls, direct errors to a log file, and compare the outcome with max quit count 0 and 2.',
          expectedOutcome: 'Only messages at or below each component threshold appear; warnings remain visible regardless of verbosity; setting max quit count to 2 ends the run at the second UVM_COUNT message and report_summarize shows the counts and "Quit count reached!".',
          solutionOutline: 'Use a test that creates two child components. Raise the global verbosity with the plusarg and override one child with set_report_id_verbosity. Issue three UVM_ERRORs and watch the run finish with max quit count 0; rerun with the plusarg UVM_MAX_QUIT_COUNT=2 and observe early exit.',
          rubric: [
            { criterion: 'Verbosity thresholds behave as documented for info messages', weight: 30 },
            { criterion: 'Warnings remain visible at low verbosity', weight: 20 },
            { criterion: 'Quit count behaviour verified for 0 and 2 with log file output', weight: 50 }
          ],
          tool: 'Any UVM-capable SV simulator'
        },
        {
          id: 'uvm-reporting-callbacks-lab2',
          title: 'Catcher chain: demote, rewrite, suppress',
          prompt: 'Register two catchers globally. The first rewrites the message of id "ALIGN" and demotes its errors to warnings; the second returns CAUGHT for id "RETRY" and passes everything else. Demonstrate each path and print the catcher summary.',
          expectedOutcome: 'ALIGN errors are displayed as warnings with the appended text and counted under UVM_WARNING, RETRY messages disappear and are not counted, and the end-of-test summary reports the caught and demoted counts.',
          solutionOutline: 'Use uvm_report_cb::add(null, first) and uvm_report_cb::add(null, second) in build_phase in that order. In the second catcher test reordering to show that a CAUGHT before a demoting catcher prevents the demotion.',
          rubric: [
            { criterion: 'ALIGN messages are demoted, rewritten and counted as warnings', weight: 40 },
            { criterion: 'RETRY messages are suppressed by CAUGHT and absent from counts', weight: 30 },
            { criterion: 'Ordering effect demonstrated by swapping registration order', weight: 30 }
          ],
          tool: 'Any UVM-capable SV simulator'
        },
        {
          id: 'uvm-reporting-callbacks-lab3',
          title: 'Add and remove a driver callback at runtime',
          prompt: 'A driver calls pre_drive and post_drive hooks. Create a callback that flips data on every third transfer and one that logs timing. Attach the corrupting callback to one driver instance only, run transfers, delete it, and run clean transfers. Compare results for two driver instances.',
          expectedOutcome: 'Only the targeted driver shows every third transfer corrupted while the callback is registered; after delete all transfers are clean; the second driver instance is never affected.',
          solutionOutline: 'Register the pair with `uvm_register_cb, invoke via `uvm_do_callbacks, add with uvm_callbacks#(bus_driver, bus_driver_cb)::add(env.agt.drv, cb), and remove with delete. Use a scoreboard or driver log to identify transferred data per instance.',
          rubric: [
            { criterion: 'Callback hooks are invoked and corrupt every third transfer on the target instance', weight: 35 },
            { criterion: 'delete removes the behaviour cleanly for later transfers', weight: 25 },
            { criterion: 'Other driver instance is confirmed unaffected', weight: 20 },
            { criterion: 'Use of the documented uvm_callbacks APIs and callback_mode demonstrated', weight: 20 }
          ],
          tool: 'Any UVM-capable SV simulator'
        }
      ],
      examples: [
        {
          id: 'uvm-reporting-callbacks-ex1',
          title: 'Reporting macros, verbosity and action configuration, catcher and callback snippets',
          language: 'uvm',
          notes: 'All snippets compile against UVM 1.2 style APIs: report macros with id and verbosity, set_report_*_hier configuration, uvm_report_cb::add registration and uvm_callbacks#(T, CB)::add/delete.',
          compileWith: ['Xcelium', 'Questa', 'VCS'],
          expectedOutput: 'Test logs show filtered info messages, demoted warnings with catcher summary counts, and driver data altered only while the corrupting callback is registered.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017 / 1800-2023)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clauses 8 and 19: classes and covergroups', kind: 'standard' },
        { title: 'IEEE 1800.2-2020 Universal Verification Methodology (UVM) Class Reference', authors: ['IEEE'], publisher: 'IEEE', year: 2020, clause: 'Clauses 6.3-6.6 and Annex D: reporting, catchers, callbacks', kind: 'standard' },
        { title: 'Accellera UVM 1.2 Class Reference and reference implementation', authors: ['Accellera Systems Initiative'], publisher: 'Accellera', year: 2014, url: 'https://www.accellera.org/downloads/standards/uvm', kind: 'standard' }
      ],
      sources: [
        { url: 'https://raw.githubusercontent.com/accellera-official/uvm-core/main/src/base/uvm_report_object.svh', licence: 'Apache-2.0', accessed: '2026-12-27', usage: 'semantic reference for report API' },
        { url: 'https://raw.githubusercontent.com/accellera-official/uvm-core/main/src/base/uvm_report_catcher.svh', licence: 'Apache-2.0', accessed: '2026-12-27', usage: 'semantic reference for catcher API' },
        { url: 'https://raw.githubusercontent.com/accellera-official/uvm-core/main/src/base/uvm_report_server.svh', licence: 'Apache-2.0', accessed: '2026-12-27', usage: 'semantic reference for server and action behaviour' },
        { url: 'https://raw.githubusercontent.com/accellera-official/uvm-core/main/src/base/uvm_globals.svh', licence: 'Apache-2.0', accessed: '2026-12-27', usage: 'semantic reference for verbosity and action names' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-27',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['uvm', 'reporting', 'verbosity', 'report-catcher', 'report-server', 'callbacks', 'uvm-callback']
    }
  }
];
