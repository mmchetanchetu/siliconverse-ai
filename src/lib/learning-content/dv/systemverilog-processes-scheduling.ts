import type { LearningTopic } from '../types';

export const dvProcessesSchedulingTopics: LearningTopic[] = [
  {
    slug: 'systemverilog-processes-scheduling',
    name: 'SystemVerilog Processes & Scheduling',
    difficulty: 'intermediate',
    estimatedMinutes: 60,
    summary: 'How a SystemVerilog simulation actually executes: the stratified event queue (Preponed, Active, Inactive, NBA, Observed, Reactive, Postponed), how processes are started, how fork...join variants work, and why nonblocking assignments eliminate the classic sequential race.',
    keyConcepts: [
      'Simulation time vs simulation time step',
      'Stratified event queue: Preponed, Active, Inactive, NBA, Observed, Reactive, Postponed',
      'Blocking vs nonblocking assignments and the shift-register proof',
      'Processes: initial, always, always_comb, always_ff, always_latch, final',
      'fork...join, join_any, join_none, wait fork, disable fork',
      'Delta cycles and #0 delays',
      'Race conditions and race-free coding guidelines',
      'Interprocess communication with events, semaphores and mailboxes'
    ],
    body: `## Overview

Every SystemVerilog simulation runs on an **event-driven scheduler**. Simulation time does not crawl forward continuously; it sits still while the simulator works through an ordered sequence of **regions** inside the current time step, and only moves to the next time value once every region is empty.

That region order is what makes the language predictable: it is why nonblocking assignments model flip-flops that update simultaneously, why concurrent assertions sample values from before an edge, why \`$strobe\` shows a different value than \`$display\`, and why a careless blocking assignment can turn a two-stage pipeline into a single duplicated stage.

This lesson builds the scheduler model from first principles, then shows how processes (initial, always) are created and controlled — including the \`fork...join\` family — and finishes with the race patterns that trip up even experienced engineers.

## What you'll learn

- Explain why one simulation time step is an ordered sequence of regions, not a single instant.
- Name the core scheduling regions in order and describe what executes in each one.
- Predict when a blocking assignment, a nonblocking assignment and a \`#0\` delay actually take effect.
- Use \`fork...join\`, \`join_any\`, \`join_none\`, \`wait fork\` and \`disable fork\` correctly.
- Recognise the classic blocking/nonblocking bugs and fix them.
- Synchronise concurrent processes with events, semaphores and mailboxes.
- Write race-free testbench and RTL code and debug scheduling problems with confidence.

## Getting the most out of this lesson

Scheduling is the one SystemVerilog topic where reading alone is not enough: you have to predict what code prints and what a waveform shows *before* you run it. For each region, ask two questions: **what value is being updated?** (Active vs NBA) and **when is it being sampled?** (Preponed for assertions and clocking blocks, Postponed for \`$strobe\`). Every code snippet below is small enough to paste into any simulator; run them, compare the output with your prediction, and only then move on.

## Simulation time is not a single instant

It is tempting to think that everything "happening at 10 ns" happens at the same moment. In SystemVerilog, a single time step contains an **ordered sequence of regions**, and every event — a blocking assignment, a nonblocking update, a \`$display\` call, a concurrent assertion check — is placed into a specific region. Within each region, events may execute in any order (the standard does not guarantee order among processes), but the regions themselves always run in a fixed order.

The core regions, in order, are:

| # | Region | What executes there |
|---|---|---|
| 1 | **Preponed** | Sampling for assertions and clocking blocks — nothing is updated |
| 2 | **Active** | Blocking assignments, right-hand side evaluation of nonblocking assignments, continuous assignments, \`$display\`, \`$finish\` |
| 3 | **Inactive** | Events scheduled by \`#0\` delays |
| 4 | **NBA** | Left-hand side updates of nonblocking assignments (\`<=\`) |
| 5 | **Observed** | Evaluation of concurrent assertions |
| 6 | **Reactive** | \`program\` blocks and assertion action blocks (pass/fail statements) |
| 7 | **Postponed** | \`$strobe\`, \`$monitor\` — read the fully settled values, no new events allowed |

> The IEEE 1800 standard also defines finer sub-regions around these clusters (pre-active, pre-NBA, post-NBA, pre-observed, post-observed, re-inactive, pre-postponed). You rarely need to name them, but knowing they exist explains odd simulator messages and the "iteration" behaviour described below.

Between regions 2 and 4 there is a crucial detail: **Active, Inactive and NBA form a loop**. If executing an event in Active schedules another Active event (for example, a blocking assignment that changes a signal another \`always\` block is sensitive to), the scheduler processes that new Active event before moving on. Only when Active is empty does it check Inactive; only when both are empty does it run NBA — and an NBA update that wakes a sensitive process feeds a fresh event back into Active. This loop repeats until all three regions are empty, and only then does the simulator move to Observed and the rest.

## Region-by-region

### Preponed — sampling before anything changes

Preponed runs once per time step, immediately after simulation time advances. Nothing is updated here; the region exists purely for **sampling**. Concurrent assertions and clocking blocks capture the values a signal had *going into* the edge. That is why an assertion sees the pre-edge value of a signal even when a nonblocking assignment at that same edge changes it a few regions later.

### Active — where most code runs

The Active region is where ordinary execution happens:

- Blocking assignments (\`a = b;\`) execute completely: the right-hand side is evaluated and the left-hand side is updated immediately, in place.
- The **right-hand side** of every nonblocking assignment (\`a <= b;\`) is evaluated here, using the values that exist at this point in the time step.
- Continuous assignments (\`assign\`) and gate primitives evaluate here.
- \`$display\`, \`$finish\`, \`$stop\` execute here.

Because Active can schedule more Active events, a chain of purely combinational logic can settle completely inside one time step. The catch: when several processes are sensitive to the same event (such as \`posedge clk\`), *the order in which they run is not defined by the language*. Code that depends on that order has a **race condition**.

> **Quick check:** Two \`always\` blocks both trigger on \`posedge clk\`; the first does \`x = x + 1;\` and the second does \`$display(x);\`. Is the printed value predictable? **Answer:** No — both statements run in Active and the LRM leaves the order of active events unspecified.

### Inactive — the home of \`#0\`

An event delayed by \`#0\` is scheduled into the **Inactive** region of the *same* time step. That means it runs after all currently-Active events have finished — for example:

~~~verilog
initial begin
  a = 1;      // Active: takes effect now
  #0 b = 2;   // Inactive: runs later in the same time step
end
~~~

Using \`#0\` to "fix" an ordering problem is a well-known anti-pattern: it only pushes a process to a different point in the queue, and the race usually reappears somewhere else. Model the real relationship instead (with nonblocking assignments or proper clocking), rather than papering over it with zero delays.

### NBA — where nonblocking assignments land

This is the region that makes \`always_ff\` safe. A nonblocking assignment \`c <= b;\`:

1. **Evaluates** its right-hand side immediately, in Active — reading \`b\` as it was *before* this time step's updates.
2. **Defers** the write to \`c\` into the NBA region, which runs only after Active and Inactive have completely finished.

Every nonblocking assignment in the whole design therefore reads the same pre-edge values and commits together in NBA — exactly how real flip-flops update on a clock edge.

### Observed — where concurrent assertions evaluate

The Observed region runs after the Active/Inactive/NBA loop has drained. Concurrent assertion expressions (\`assert property\`) are evaluated here, using the values sampled back in Preponed. This two-step split — sample in Preponed, evaluate in Observed — is why assertions are immune to the order in which processes ran during the time step.

### Reactive — program blocks and assertion actions

The Reactive region executes \`program\` blocks and the pass/fail action statements attached to concurrent assertions. Testbench code placed in a \`program\` runs here, deliberately later than the design's own Active/NBA activity, so testbench stimulus cannot race with RTL evaluation in the same time step.

### Postponed — reading the final value

\`$strobe\` and \`$monitor\` execute in Postponed — after every other region has finished. Whatever they print is guaranteed to be the fully settled value of the time step, no matter which order the Active processes ran in. \`$display\`, by contrast, runs in Active and may print a value that is about to change a few regions later.

## Processes in SystemVerilog

A **process** is a thread of execution. Every procedural block you write creates one:

| Process | When it runs | Notes |
|---|---|---|
| \`initial\` | Once, at time 0 | Classic testbench setup and stimulus |
| \`always\` | Repeatedly, forever | General-purpose; used with an explicit sensitivity list |
| \`always_comb\` | Whenever any input changes, plus once at time 0 | Combinational intent; tools check for latches |
| \`always_ff\` | On its single event control | Sequential intent; LHS variables cannot be driven elsewhere |
| \`always_latch\` | When the latch enable is active | Latch intent; tools check the inference |
| \`final\` | Once, at the end of simulation | Cannot consume time or schedule new events |

### Static vs automatic variables

Variables declared inside \`initial\` and \`always\` blocks are **static** by default: they are created once, before time 0, and keep their value across iterations. Variables inside automatic tasks and functions (and class methods) are **automatic** — recreated on every call. This matters at time 0: static variable initialisers execute in an arbitrary order relative to the initial blocks, so two \`initial\` blocks that read each other's variables at time 0 can race. Use a reset signal instead of relying on time-0 ordering.

### Spawning concurrent processes with fork

\`fork ... join\` starts several child processes that run concurrently:

- \`fork ... join\` — the parent waits until **all** children finish.
- \`fork ... join_any\` — the parent continues as soon as the **first** child finishes; the others keep running.
- \`fork ... join_none\` — the parent continues immediately; **children do not start until the parent suspends or terminates**.

~~~verilog
initial begin
  fork
    begin
      #5  $display("A finished at %0t", $time);
      #10 $display("B finished at %0t", $time);
    end
    #3 $display("timeout branch at %0t", $time);
  join_any
  $display("parent continues at %0t", $time);
end
~~~

The first branch finishes at 5 ns, the timeout branch at 3 ns, so \`join_any\` releases the parent at 3 ns while the other thread keeps running until 15 ns.

### wait fork and disable fork

- \`wait fork;\` blocks until **all** child processes of the calling process have completed.
- \`disable fork;\` terminates all unfinished child processes of the calling process.

The classic timeout pattern uses both \`join_any\` and \`disable fork\`:

~~~verilog
initial begin
  fork
    forever #5 $display("tick at %0t", $time);
    #20 disable fork;
  join_any
end
~~~

The forever loop prints at 5, 10 and 15 ns. At 20 ns the timeout thread runs \`disable fork\`, which kills the forever loop, and the parent resumes. Note the sharp edge: \`disable fork\` kills **all** children of the current process — if you are inside a reusable task or sequence, that may include threads you did not create. Isolate the fork inside a dedicated task, or use the \`process\` class to kill one specific process.

## Blocking vs nonblocking — the shift-register proof

Consider two flip-flops in series. Written with nonblocking assignments:

~~~verilog
always_ff @(posedge clk) begin
  b <= a;
  c <= b;
end
~~~

At each edge, both right-hand sides (\`a\` and \`b\`) are evaluated in Active using pre-edge values, and both left-hand sides commit in NBA. With \`a\` taking the values 1, 2, 3, 4 on successive edges:

| After edge | a | b | c |
|---|---|---|---|
| 1 | 1 | 0 | 0 |
| 2 | 2 | 1 | 0 |
| 3 | 3 | 2 | 1 |
| 4 | 4 | 3 | 2 |

\`c\` lags \`a\` by two cycles — exactly two stages of delay. Now write the same logic with blocking assignments:

~~~verilog
always @(posedge clk) begin
  b = a;
  c = b;   // reads the value b was JUST assigned
end
~~~

| After edge | a | b | c |
|---|---|---|---|
| 1 | 1 | 1 | 1 |
| 2 | 2 | 2 | 2 |
| 3 | 3 | 3 | 3 |
| 4 | 4 | 4 | 4 |

The pipeline has collapsed: \`c\` simply copies \`a\` on the same edge. Blocking assignment updates in place, so the second statement sees the first statement's brand-new value — something real flip-flops can never do.

The same principle fixes the classic swap: \`a <= b; b <= a;\` exchanges the two values correctly, while \`a = b; b = a;\` overwrites \`a\` before it is read, leaving both signals equal.

### Guidelines

- **Sequential logic** (flip-flops, registers): use nonblocking assignments (\`<=\`).
- **Combinational logic**: use blocking assignments (\`=\`).
- **Never mix** blocking and nonblocking assignments to the same variable.
- Keep one writer per variable: a signal driven from two \`always\` blocks is a race by construction.
- Use \`$strobe\` or \`$monitor\` when you need to display the settled value of a time step.
- Prefer \`always_comb\` and \`always_ff\` — they document intent and let tools flag mixed or multiple drivers.
- In testbenches, drive stimulus through clocking blocks or in the Reactive region (program blocks) to stay race-free.

## Delta cycles and \`#0\`

A **delta cycle** is one pass through the Active/Inactive/NBA loop that consumes no simulation time. When an event in Active wakes another process, the newly scheduled event is processed in the same time step — a new delta. This is why a combinational feedback chain can ripple through many deltas at a single timestamp, and why \`#0\` "works" at all: it parks a process in Inactive, letting everything currently in Active run first.

~~~verilog
initial begin
  a = 0;          // Active
  #0 b = a;       // Inactive: still sees a = 0, but runs after all Active work
end
~~~

Because the Inactive region runs in the same time step, \`#0\` does *not* advance simulation time — but it also does not make code "instant". It changes the relative order of processes, and any fix that depends on that ordering is fragile.

## Interprocess communication: events, semaphores and mailboxes

Processes often need to wait for each other or exchange data. SystemVerilog provides three built-in synchronisation primitives:

| Primitive | Purpose | Key operations |
|---|---|---|
| \`event\` | Lightweight notification (no data) | \`-> ev;\` triggers, \`@(ev);\` or \`wait(ev.triggered);\` waits |
| \`semaphore\` | Resource guard with a key count | \`new(n)\`, \`get(k)\`, \`put(k)\`, \`try_get(k)\` |
| \`mailbox\` | Thread-safe FIFO with optional bound | \`new(size)\`, \`put(item)\`, \`get(item)\`, \`try_put\`, \`try_get\`, \`num()\` |

~~~verilog
event start_ev;
initial begin
  #5 -> start_ev;                    // trigger
end
initial begin
  @(start_ev);                       // blocks until triggered
  $display("worker woke at %0t", $time);
end
~~~

~~~verilog
semaphore bus_lock = new(1);         // one key: a mutex
task automatic locked_access(int id);
  bus_lock.get(1);                   // blocks while no key is available
  $display("agent %0d owns the bus at %0t", id, $time);
  #10;
  bus_lock.put(1);                   // release the key
endtask
~~~

~~~verilog
mailbox #(int) mbox = new(4);        // bounded mailbox, capacity 4
initial begin
  fork
    begin mbox.put(42); $display("producer put 42"); end
    begin int v; mbox.get(v); $display("consumer got %0d", v); end
  join
end
~~~

> **Quick check:** An \`event\` is triggered at 10 ns before another process reaches \`@(ev);\`. Does that process wake up at 10 ns? **Answer:** No. \`@(ev)\` blocks for the *next* trigger; to detect an already-triggered event in the same time step, use \`wait(ev.triggered);\` (which only holds for the time step in which the trigger occurred).

## Common beginner mistakes and race conditions

### Read/write race between two clocked blocks

~~~verilog
always @(posedge clk) x = x + 1;   // process A: blocking write in Active
always @(posedge clk) y = x;       // process B: reads x in Active
~~~

Both processes trigger on the same edge, and the language does not define whether A or B runs first. If A runs first, \`y\` captures the incremented \`x\`; if B runs first, it captures the old value. The fix is to make the update nonblocking (\`x <= x + 1;\`) so that every read happens in Active and every write lands in NBA.

### Display race

~~~verilog
initial begin
  a = 0;
  #10;
  a <= 1;                                   // update lands in NBA
  $display("display: a=%0d at %0t", a, $time); // Active: prints 0
  $strobe ("strobe : a=%0d at %0t", a, $time); // Postponed: prints 1
  #10 $finish;
end
~~~

\`$display\` runs in Active before the NBA update, so it reports the old value; \`$strobe\` runs in Postponed and reports the final value \`1\`. Both are correct — they are answering different questions.

### Time-0 ordering race

~~~verilog
initial a = 1;
initial b = a;   // may run before or after the first block
~~~

The order of two \`initial\` blocks at time 0 is unspecified. Never initialise one block from another's variable; use a reset or put dependent setup in the same process.

## Practice exercises and labs

### Exercise 1 — Prove NBA vs blocking with a waveform

Write a module with two two-stage pipelines side by side: one using \`<=\`, one using \`=\`. Drive the input with a counter in an \`initial\` block and capture the outputs in a waveform. Measure the lag (in clock cycles) between input and each output.

### Exercise 2 — \`$display\` vs \`$strobe\`

Schedule a nonblocking update and call both \`$display\` and \`$strobe\` in the same time step, as in the example above. Record both outputs and explain why they differ. Then move the \`$display\` after a \`#1\` and confirm it agrees with \`$strobe\`.

### Exercise 3 — \`fork...join_any\` timeout with \`disable fork\`

Fork a \`forever #5\` ticker and a \`#20 disable fork\` timeout, joined with \`join_any\`. Count the ticks before the fork is disabled. Repeat the exercise with the timeout set to 17 ns and explain the count. Then wrap the fork in a task so that \`disable fork\` cannot affect unrelated processes.

### Hints and solutions

**Exercise 1 solution.** The nonblocking pipeline behaves as two real flip-flops: stage 1 captures \`a\` on each edge, stage 2 captures stage 1's previous value, so the output lags the input by two cycles. The blocking pipeline evaluates \`b = a; c = b;\` in order within the same Active region, so \`c\` receives the new \`a\` immediately — both outputs change on the same edge as the input (zero-cycle lag) and the pipeline depth disappears. (Hint: to see the difference in a waveform, print or plot \`a\`, \`b\`, \`c\` at every edge and tabulate them before trusting the viewer.)

**Exercise 2 solution.** \`$display\` runs in Active, before the nonblocking update commits, so it prints the old value (\`0\`); \`$strobe\` runs in Postponed, after NBA, so it prints the new value (\`1\`). After the \`#1\` delay the \`$display\` runs in a later time step, where the update has already happened, so both print \`1\`. (Hint: move the \`$strobe\` and \`$display\` lines around; the strobe result does not depend on statement order.)

**Exercise 3 solution.** With a 20 ns timeout, the ticker prints at 5, 10 and 15 ns (three ticks); at 20 ns the timeout executes \`disable fork\` and the remaining child is killed before it can print at 20 ns. With a 17 ns timeout, ticks print at 5, 10 and 15 ns and the timeout fires at 17 ns — still three ticks. To keep \`disable fork\` from killing unrelated child threads, start the fork inside an automatic task and call \`disable fork\` from a child of that task's fork, or keep handles from \`process::self()\` and call \`kill()\` on the exact process. (Hint: remember that \`disable fork\` targets all descendants of the calling process, not just the fork block syntactically next to it.)

## Interview questions & answers

**Q1. Why is a simulation time step not a single instant?**

**A:** One time step is an ordered sequence of regions (Preponed, Active, Inactive, NBA, Observed, Reactive, Postponed). Events are scheduled into a specific region, and regions execute in a fixed order; Active, Inactive and NBA may loop several times (delta cycles) before the time step completes.

**Q2. List the core scheduling regions in order and what runs in each.**

**A:** Preponed (sampling for assertions/clocking), Active (blocking assignments, RHS of nonblocking assignments, continuous assignments, \`$display\`), Inactive (\`#0\` delays), NBA (nonblocking updates), Observed (concurrent assertion evaluation), Reactive (\`program\` blocks and assertion action blocks), Postponed (\`$strobe\`, \`$monitor\`).

**Q3. Why do nonblocking assignments prevent the shift-register race?**

**A:** Every nonblocking right-hand side is evaluated in Active using pre-edge values; all left-hand side updates commit together in NBA. No assignment can see another assignment's new value in the same edge, which is exactly how real flip-flops behave.

**Q4. What does \`#0\` do?**

**A:** It schedules the following statement into the Inactive region of the same time step. It does not advance time and is not a reliable way to fix ordering; model the real dependency instead.

**Q5. What is the difference between \`fork...join\`, \`join_any\` and \`join_none\`?**

**A:** \`join\` waits for all children; \`join_any\` resumes when the first child finishes; \`join_none\` resumes immediately, and children do not start until the parent suspends or terminates.

**Q6. What is the difference between \`$display\` and \`$strobe\`?**

**A:** \`$display\` executes in the Active region and can print a value that is about to change later in the same time step. \`$strobe\` executes in the Postponed region and always prints the fully settled value.

**Q7. What does \`disable fork\` do, and what is its gotcha?**

**A:** It terminates all unfinished child processes of the calling process. The gotcha is that inside a reusable task it can kill threads the caller did not intend to kill — isolate forks in their own task or use the \`process\` class.

**Q8. What is a delta cycle?**

**A:** A zero-time iteration of the Active/Inactive/NBA loop within one time step, caused by events scheduling further events at the same simulation time.

## Summary

- A time step is an ordered sequence of regions; time advances only when all regions are empty.
- Preponed samples, Active executes blocking code and evaluates nonblocking right-hand sides, Inactive holds \`#0\`, NBA commits nonblocking updates, Observed evaluates concurrent assertions, Reactive runs program blocks and assertion actions, Postponed runs \`$strobe\`/\`$monitor\`.
- Nonblocking assignments model simultaneous flip-flop updates; blocking assignments in sequential code collapse pipelines and create races.
- \`fork...join\` variants control concurrency; \`join_none\` children start only when the parent blocks; \`disable fork\` kills all children of the calling process.
- Events notify without data, semaphores guard a counted resource, and mailboxes pass typed data between processes.
- Use \`$strobe\` for settled values and never rely on time-0 \`initial\` ordering.

## References

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Clause 4 (Scheduling semantics), Clause 9 (Processes), Clause 13 (Tasks and functions), Clause 15 (Interprocess synchronization).
- Doulos *SystemVerilog for Verification Engineers* — scheduling and event regions material.
- Verification Academy — "SystemVerilog Event Regions" and "Scheduling Semantics" articles.
- Original prose and examples only; no copyrighted LRM text reproduced.`,
    academic: {
      prerequisites: ['systemverilog-basics', 'oop-concepts'],
      outcomes: [
        'Explain why a single simulation time step is an ordered sequence of scheduling regions rather than one instant',
        'Predict the output of blocking and nonblocking assignments, $display and $strobe in a given time step',
        'Describe how the Active, Inactive and NBA regions iterate as delta cycles within one time step',
        'Use fork...join, join_any, join_none, wait fork and disable fork correctly, including scoping disable fork safely',
        'Synchronise processes with events, semaphores and mailboxes',
        'Identify and fix read/write races, display races and time-0 ordering races in RTL and testbench code'
      ],
      glossary: [
        { term: 'Stratified event queue', definition: 'The IEEE 1800 model in which a time step is divided into ordered regions; events are placed in a region and processed in region order.' },
        { term: 'Active region', definition: 'Region where blocking assignments, right-hand sides of nonblocking assignments, continuous assignments and $display execute.' },
        { term: 'NBA region', definition: 'Region where the left-hand-side updates of nonblocking assignments are applied, after Active and Inactive are empty.' },
        { term: 'Preponed region', definition: 'First region of a time step, used to sample values for concurrent assertions and clocking blocks before any signal updates.' },
        { term: 'Observed region', definition: 'Region in which concurrent assertion property expressions are evaluated using the values sampled in Preponed.' },
        { term: 'Reactive region', definition: 'Region where program blocks and pass/fail action blocks of concurrent assertions execute.' },
        { term: 'Postponed region', definition: 'Final region of a time step where $strobe and $monitor read fully settled values; no new events may be scheduled there.' },
        { term: 'Delta cycle', definition: 'A zero-simulation-time iteration of the Active/Inactive/NBA loop triggered by events that schedule further events at the same simulation time.' },
        { term: 'Race condition', definition: 'A situation where the result of a simulation depends on the unspecified execution order of concurrent processes in the same region.' }
      ],
      quiz: [
        {
          id: 'systemverilog-processes-scheduling-q1',
          type: 'mcq',
          difficulty: 'beginner',
          question: 'In which scheduling region are the left-hand-side updates of nonblocking assignments applied?',
          options: ['Active', 'Inactive', 'NBA', 'Observed'],
          answer: 2,
          explanation: 'Nonblocking assignment right-hand sides are evaluated in Active, but the left-hand-side updates are deferred to the NBA region.'
        },
        {
          id: 'systemverilog-processes-scheduling-q2',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'A testbench executes `a <= 1; $display("%0d", a); $strobe("%0d", a);` when `a` was 0. What is printed, in order?',
          options: ['0 then 1', '1 then 1', '0 then 0', '1 then 0'],
          answer: 0,
          explanation: '$display runs in Active before the NBA update, so it prints 0; $strobe runs in Postponed after the update, so it prints 1.'
        },
        {
          id: 'systemverilog-processes-scheduling-q3',
          type: 'mcq',
          difficulty: 'intermediate',
          question: 'Inside a fork...join_none, when do the spawned child processes begin executing?',
          options: ['Immediately, in parallel with the parent', 'Only after the parent suspends or terminates', 'After the first time step completes', 'In the Postponed region of the current time step'],
          answer: 1,
          explanation: 'join_none lets the parent continue without blocking; the children are scheduled but do not start until the parent thread suspends or terminates.'
        },
        {
          id: 'systemverilog-processes-scheduling-q4',
          type: 'true-false',
          difficulty: 'beginner',
          question: 'The `#0` delay advances simulation time to the next time step.',
          answer: 'False',
          explanation: '#0 schedules the following statement into the Inactive region of the same time step; simulation time does not advance.'
        },
        {
          id: 'systemverilog-processes-scheduling-q5',
          type: 'short',
          difficulty: 'advanced',
          question: 'Why do nonblocking assignments model flip-flops correctly in a shift register?',
          answer: 'All right-hand sides are evaluated in Active using pre-edge values, and all left-hand-side updates commit together in NBA, so no stage sees another stage\u2019s new value in the same edge.',
          explanation: 'Blocking assignments update in place, so a second stage would read the first stage\u2019s brand-new value and collapse the pipeline.'
        }
      ],
      labs: [
        {
          id: 'systemverilog-processes-scheduling-lab1',
          title: 'NBA vs blocking two-stage pipeline',
          prompt: 'Build a module containing two identical two-stage pipelines side by side: one coded with <= and one with =. Drive a counter into both on successive posedges of clk and print a, b and c each cycle for 6 cycles. Compare the lag between input and output for each pipeline.',
          expectedOutcome: 'The nonblocking pipeline output lags the input by two clock cycles; the blocking pipeline output changes on the same edge as the input (zero-cycle lag), demonstrating pipeline collapse.',
          solutionOutline: 'Use always_ff @(posedge clk) begin b <= a; c <= b; end for the NBA pipeline and always @(posedge clk) begin b2 = a; c2 = b2; end for the blocking pipeline. Print all signals in a single $strobe per cycle and tabulate the first four edges.',
          rubric: [
            { criterion: 'Both pipelines compile and produce distinct behaviours', weight: 40 },
            { criterion: 'Correct cycle-by-cycle table and explanation of why blocking collapses the pipeline', weight: 40 },
            { criterion: 'Uses $strobe or a settled sampling point for prints', weight: 20 }
          ],
          tool: 'Any SV simulator'
        },
        {
          id: 'systemverilog-processes-scheduling-lab2',
          title: 'Fork-join_any timeout with a scoped disable fork',
          prompt: 'Write a task that forks a forever ticker (#5 per tick) and a timeout thread that kills the fork at 20 ns, joined with join_any. Then change the timeout to 17 ns and run again. Finally wrap the fork in an automatic task so disable fork cannot kill unrelated sibling threads.',
          expectedOutcome: 'With 20 ns and 17 ns timeouts the ticker prints exactly three ticks (at 5, 10 and 15 ns) before being killed; the parent resumes when the timeout fires, and unrelated processes outside the task continue running.',
          solutionOutline: 'Inside an automatic task, fork the ticker and the timeout; the timeout thread executes #20 disable fork; then join_any. Explain that disable fork terminates all descendants of the calling process, which is why the fork is isolated in its own task. For finer control, capture process handles with process::self() and call kill().',
          rubric: [
            { criterion: 'Ticker and timeout produce the expected tick count for both timeouts', weight: 50 },
            { criterion: 'Correct explanation of disable fork scope and how task isolation prevents collateral kills', weight: 50 }
          ],
          tool: 'Any SV simulator'
        },
        {
          id: 'systemverilog-processes-scheduling-lab3',
          title: 'Semaphore and mailbox producer-consumer',
          prompt: 'Create two producer threads and one consumer sharing a bounded mailbox of depth 4 and a semaphore initialised with 2 keys. Each producer sends three tagged items after acquiring a key; the consumer receives all six, prints each, and releases a key. Verify no item is lost and at most two producers are active at once.',
          expectedOutcome: 'All six items are received exactly once; the printed output shows at most two producers holding keys concurrently, and the consumer never blocks indefinitely.',
          solutionOutline: 'Declare mailbox #(int) mbox = new(4); semaphore sem = new(2); in each producer call sem.get(1), put three items, then sem.put(1). The consumer calls mbox.get(v) six times. Join all threads with fork...join and check a count at the end.',
          rubric: [
            { criterion: 'All items transferred with no loss or duplication', weight: 50 },
            { criterion: 'Semaphore and mailbox used with correct blocking calls and capacities', weight: 30 },
            { criterion: 'Explanation of how get/put block when empty/full', weight: 20 }
          ],
          tool: 'Any SV simulator'
        }
      ],
      examples: [
        {
          id: 'systemverilog-processes-scheduling-ex1',
          title: 'Display vs strobe and NBA vs blocking',
          language: 'systemverilog',
          notes: 'Run the snippet from the Display race section to observe Active vs Postponed printing; run the shift-register snippet to observe two-stage lag vs collapse.',
          expectedOutput: 'display: a=0 ... then strobe : a=1 ... for the NBA update example.'
        }
      ],
      references: [
        { title: 'IEEE Standard for SystemVerilog (IEEE 1800-2017 / 1800-2023)', authors: ['IEEE'], publisher: 'IEEE', year: 2017, clause: 'Clause 4 Scheduling semantics; Clause 9 Processes; Clause 15 Interprocess synchronization', kind: 'standard' },
        { title: 'SystemVerilog for Verification', authors: ['Chris Spear', 'Greg Tumbush'], publisher: 'Springer', edition: '3rd', year: 2012, kind: 'book' },
        { title: 'Verification Academy — SystemVerilog Event Regions and Scheduling Semantics', publisher: 'Siemens EDA', kind: 'course', url: 'https://verificationacademy.com', accessed: '2026-12-26' }
      ],
      sources: [
        { url: 'https://standards.ieee.org/ieee/1800/7103/', licence: 'IEEE 1800 standard (purchase; cited only)', accessed: '2026-12-26', usage: 'paraphrase' }
      ],
      version: '1.0',
      reviewStatus: 'in-review',
      lastReviewed: '2026-12-26',
      reviewers: ['SiliconVerse DV Curriculum'],
      tags: ['systemverilog', 'scheduling', 'event-regions', 'fork-join', 'delta-cycle', 'race-conditions', 'semaphore', 'mailbox']
    }
  }
];
