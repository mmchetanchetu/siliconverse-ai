import type { LearningTopic } from '../types';

export const dvFormalTopics: LearningTopic[] = [
  {
    slug: 'formal-verification',
    name: 'Formal Verification',
    difficulty: 'advanced',
    estimatedMinutes: 55,
    summary: 'Prove it for all inputs and all time: SVA in formal (assert, assume, cover, restrict), safety versus liveness and fairness, formal harnesses with reset and initial-state modelling, engines from BMC and k-induction to PDR/IC3, convergence techniques, counterexample triage and mutation testing, formal apps (connectivity, CSR, X-propagation, security) and signoff.',
    keyConcepts: [
      'assert / assume / cover / restrict in formal and simulation',
      'formal harness: free inputs, clock/reset modelling, f_past_valid, bind checkers',
      'safety, bounded response, liveness and fairness assumptions (s_eventually)',
      'vacuity, over-constraint and unreachable covers',
      'engines: BMC, k-induction, PDR/IC3, abstraction refinement, liveness and cover engines',
      'proof versus bounded versus inconclusive results and proof-stability regression',
      'convergence: helper invariants, case splitting, reference models, symbolic data, blackboxing',
      'counterexample triage and mutation testing of properties',
      'formal apps: connectivity, CSR, X-propagation, security, deadlock, sequential equivalence, formal coverage',
      'formal signoff: property list, assumption review, covers, waivers and exit criteria',
    ],
    body: `## Overview

Simulation answers a focused question: does this design behave correctly on the scenarios I ran, with the stimulus my tests generated? **Formal verification** asks a much broader question: is there *any* legal sequence of inputs, of *any* length, that makes this design violate this property? Instead of executing a sample of behaviours, a formal tool builds a mathematical model of the design's state and transitions, treats unconstrained inputs as free variables, and either **proves** the property for every allowed behaviour or returns a **counterexample** — a concrete trace that breaks it.

This shift from sampling to proof changes both what you write and how you debug. There is no testbench stimulus generator and no expected-output scoreboard in the usual sense; instead you write a **formal harness** around the design under test (DUT), state what legal environments look like with **assumptions**, state what the design must do with **assertions**, and state what must remain reachable with **covers**. The tool's engines then do the search. The price is that proofs are only as meaningful as the properties and assumptions you wrote: an over-constrained harness can "prove" everything while exploring almost nothing, and a sloppy property can be proven while the real specification is wrong. Learning formal verification is therefore mostly learning to write precise properties, model environments honestly, read engine results correctly, and converge hard proofs without cheating.

This lesson covers formal property verification (FPV) of RTL using SystemVerilog Assertions (SVA), plus the formal techniques every verification engineer meets in a modern flow: bounded model checking, k-induction, PDR/IC3, convergence engineering, counterexample triage, mutation testing of properties, formal apps such as connectivity and register verification, and how to report formal results honestly in a verification plan. The examples use small, self-contained RTL blocks — a round-robin arbiter, a FIFO, and a valid/ready handshake — so you can type them into any commercial formal tool or the open-source SymbiYosys flow and reproduce every result.

## What you'll learn

- Explain how formal verification differs from simulation, what model checking and equivalence checking each establish, and what a proof does and does not guarantee.
- Classify properties as safety, bounded response, liveness, reachability or fairness, and express each correctly in SVA.
- Use \`assert property\`, \`assume property\`, \`cover property\` and \`restrict property\` correctly, including their different behaviour in simulation and formal.
- Build a formal harness with free inputs, clock and reset modelling, initial-state constraints, reference models and \`bind\`-attached checkers.
- Identify vacuous proofs, over-constrained assumptions and unreachable covers, and explain how each one hides or fakes verification progress.
- Compare formal engines — BMC, k-induction, PDR/IC3, abstraction refinement, liveness and cover engines — and interpret proven, falsified, bounded, inconclusive, covered and unreachable results.
- Apply convergence techniques: parameter reduction, helper invariants, case splitting, abstraction and blackboxing, symbolic data, bounded liveness, assume-guarantee decomposition and engine selection.
- Triage counterexamples systematically into RTL bugs, missing assumptions, over-constraints, property bugs and harness bugs, and mutation-test properties to measure their bug-catching strength.
- Place formal work in the verification plan: property lists, assumption reviews, cover reachability, regression of proofs, waivers and signoff criteria.
- Recognise where formal apps (connectivity, CSR verification, X-propagation, security, deadlock, sequential equivalence, formal coverage) add value over hand-written assertions.

## Getting the most out of this lesson

Formal verification is learned by writing properties and watching what engines do with them, not by reading proofs. For every property in this lesson, ask three questions before you run anything: *What must always (or eventually) be true? What environment assumptions make that statement correct? What cover proves the property actually exercises the behaviour I care about?* If you cannot answer the third question, you do not yet know whether your proof is meaningful.

Set up at least one tool early. Any commercial formal platform works; the open-source path is SymbiYosys on top of Yosys, which is enough to run the arbiter example and most exercises. The SVA property syntax is portable across tools because it is standardised in IEEE 1800; the harness setup commands, engine names and clock/reset declarations differ by tool, so separate the **property code** (portable) from the **tool configuration** (tool-specific). Every code block in this lesson is labelled so you know which is which.

Read the sections in order the first time, but keep returning to the worked arbiter example while reading about engines and convergence — it is the running case study for assumptions, covers, proofs and mutants. The exercises at the end ask you to build a FIFO harness, triage counterexamples, and reason about proof results; do them in a real tool if at all possible. Bug injection (deliberately breaking the RTL) is used throughout because a property suite that has never caught a known bug is of unknown strength.

## Formal verification in the verification flow

### Three activities that share the name

"Formal" is used for three related activities that differ in what you give the tool and what it returns:

- **Formal property verification (FPV) / model checking.** You supply RTL, a harness and properties (typically SVA). The tool proves the properties for all legal inputs and all time, or returns counterexamples. This is the main subject of this lesson.
- **Formal equivalence checking.** You supply two models — for example, golden RTL and a synthesised gate netlist, or two RTL revisions — and the tool proves they produce identical observable behaviour on every cycle. Logic equivalence checking (LEC) handles combinational and simple sequential transformations; sequential equivalence checking (SEC) handles retiming, register merging, clock gating and other state re-encodings. Equivalence checking is not a substitute for FPV: it proves that two designs agree, not that either is correct with respect to the specification.
- **Formal apps.** These are packaged flows that target one well-defined question: connectivity of nets, reset values and access policies of registers, X-propagation, security/access control, deadlock freedom, or reachability of cover bins. The tool often generates properties from a specification file or a specialised input language rather than making you write every property by hand. They are covered later in this lesson.

All three are **static** verification: no simulation cycles are executed. Time is reasoned about symbolically, but it is still modelled cycle by cycle, so temporal behaviour remains central.

### Simulation vs formal

| Aspect | Simulation | Formal |
|---|---|---|
| Stimulus | Direct tests or constrained-random sequences | Free symbolic inputs constrained only by assumptions |
| Exploration | A finite sample of executions, one per seed | All executions allowed by the assumptions, up to unbounded depth |
| Evidence | Tests pass for the scenarios run | Proof for all legal traces or a single counterexample trace |
| Output on failure | Waveform around the failure | Counterexample trace from the initial state to the violation |
| Best at | Wide datapaths, system scenarios, throughput, software interaction | Control-dominated logic, corner cases, protocol rules, security and connectivity |
| Main cost | Building the testbench, tests and coverage closure | Writing precise properties and assumptions, then converging proofs |
| Main risk | Untested corner cases pass unnoticed | Vacuity, over-constraint, inconclusive engines and bounded-only results misread as proofs |
| Completeness measure | Coverage (code and functional) | Property list, proof status, reachability and unreachability of covers, assumption review |

The two techniques are complementary, not competitors. A formal proof says nothing about scenarios excluded by assumptions or blackboxes, and simulation on a datapath with 64-bit operands may need random stimulus and a reference model where formal engines struggle. Teams get the most value by putting formal where the state space is small and corner-case-rich, and simulation where the state space is large but a single pass gives lots of coverage.

### What a proof does and does not guarantee

A formal proof of property P means: *for every execution trace starting from the initial state that satisfies all assumptions, P holds at every clock where it is evaluated.* Several consequences follow immediately.

- **It is relative to the model.** If the harness clock, reset, reset values, parameter values or port connections are wrong, the proof applies to the model you built, not to the chip. Harness bugs are a real source of false confidence.
- **It is relative to the assumptions.** Assumptions exclude traces. If they are stronger than the real environment, the proof does not cover the real environment. Over-constraint is the most dangerous failure mode in formal because every property happily reports "proven".
- **It is relative to the property.** A proven property that misstates the specification is worse than no property, because it creates false confidence. Reviewing properties against the specification is a human activity the tool cannot do for you.
- **It is relative to the abstractions.** Blackboxed submodules, cut datapaths and reduced parameters leave parts of the behaviour unconstrained or simplified. A proof on an abstracted model is a proof about that abstraction.
- **Scalability grows with state.** Every state-holding bit roughly doubles the raw state space. Modern engines (PDR, k-induction, word-level solving) handle far more than naive state enumeration, but a 32-bit multiplier in a property about arithmetic results can still defeat an unbounded proof while a 4-bit version converges instantly.

> **Quick check:** A formal run reports that all safety assertions are proven, but every cover property in the harness is unreachable. What is the most likely explanation, and why should you not sign off yet? **Answer:** The assumptions almost certainly over-constrain the environment (or the covers are badly written), so the proofs are vacuous or explore only a sliver of legal behaviour. Unreachable covers signal that the assumptions exclude the scenarios you care about; fix or remove assumptions, or prove that the covers are genuinely impossible, before trusting the proofs.

## Safety, liveness, fairness and progress

Not every property plays the same role. Sorting a property list into types tells you which engine will be used, what a failure looks like, and what a proof actually contributes.

### Safety properties

A **safety property** says that nothing bad ever happens. It is falsified by a finite trace: you only need to reach one bad cycle, and you do not need to reason about the infinite future. In SVA, safety properties look like:

- invariants: a signal relationship holds at every clock — \`$onehot0(gnt)\`, \`!(full && empty)\`, \`count <= DEPTH\`;
- implications: a trigger is always followed by a requirement, either in the same cycle or after a fixed number of cycles — \`valid && !ready |=> valid && $stable(data)\`;
- bounded responses: a request is followed by an acknowledge within a fixed window — \`req |-> ##[1:4] ack\`;
- protocol rules: legal signal combinations, stable payload while stalled, no unknown control values — \`!$isunknown({valid, ready})\`.

Because safety violations are finite, safety properties are the easiest to refute and the most common output of formal engines. A bounded response property is still a safety property even though it talks about future cycles, because its time window is finite.

### Liveness properties

A **liveness property** says that something good eventually happens. It cannot be refuted by a finite prefix: no matter how long the system has been waiting without progress, the future might still bring the desired event. A counterexample to a liveness property is therefore an *infinite* behaviour, which tools represent as a **lasso**: a finite path from reset to a cycle, followed by a loop that repeats forever without the good event occurring. In SVA, liveness is written with \`s_eventually\`, e.g. \`req |-> s_eventually ack\`, or with strong unbounded sequences.

Liveness reasoning is where fairness assumptions become essential. Without an assumption that the environment eventually supplies whatever the design is waiting for, an infinite trace that withholds it is legal, and the liveness property is correctly falsified. In formal terms, liveness properties and fairness constraints are solved together, usually by dedicated engines or by reductions to safety with ranking functions.

### Fairness assumptions

A **fairness assumption** is an assumption about infinite behaviour rather than finite transitions. The standard SVA idiom is an \`s_eventually\` assumption evaluated at every clock:

~~~systemverilog
// Environment fairness: the downstream sink is ready infinitely often.
assume property (@(posedge clk) disable iff (!rst_n) s_eventually ready);
~~~

Why does this express fairness? The assumption is a property checked at every clock tick. At each tick it says "from here, there is a future tick where \`ready\` holds". That must hold at tick 0, tick 1, tick 2 and so on, so \`ready\` cannot stay low forever — it must occur infinitely often. Used with a DUT property like \`valid |-> s_eventually (valid && ready)\`, the fairness assumption removes the infinite trace where the sink never accepts.

Fairness is a tool for proving progress, not a place to hide problems. If the liveness result is more important than the local proof mechanics, assume only what the real system guarantees: a bus slave returns \`ready\` within its arbitration window, a credit-based link replenishes credits, a CPU eventually fetches instructions. If a fairness assumption is stronger than reality — for example, "the arbiter eventually grants all requests" — you might prove the designer's liveness property while the real system deadlocks.

### Strong and weak temporal operators

SVA distinguishes strong and weak forms of temporal operators. The distinction matters in two places: at the end of a finite simulation trace, and in formal where traces are infinite.

| Operator | Kind | Meaning |
|---|---|---|
| \`s_eventually p\` | strong | There exists a current or future clock tick where \`p\` holds; needs a real witness |
| \`eventually [lo:hi] p\` | weak, bounded only | \`p\` holds somewhere in the bounded window, or the trace ends before the window completes |
| \`s_always p\` | strong | \`p\` holds at every tick from now on, including at the end of a finite trace |
| \`s_until p q\`, \`s_nexttime p\` | strong | Unbounded strong variants that require a real witness when they depend on the infinite future |

In simulation, a strong property that has not found its witness by the end of the test fails when the trace ends; a weak property would pass vacuously because the required future ticks never arrived. In formal, traces are infinite, so weak and strong unbounded operators over infinite traces coincide in the sense that future ticks always exist — but for \`eventually\` the unbounded weak form is not allowed by the language, which is why liveness uses \`s_eventually\`. For bounded delays such as \`##[1:4]\`, no strong/weak distinction is needed because the window is finite. The practical rules are: use \`s_eventually\` for genuine liveness; prefer bounded windows (\`##[1:N]\`) whenever the specification gives a latency bound; and never write \`s_eventually\` and then assume the environment never provides the enable, because that turns the proof into a contradiction or vacuous exercise.

> **Quick check:** Why can a safety property be refuted with a finite counterexample while a liveness property cannot? **Answer:** A safety violation is a finite prefix ending in a bad state, so the trace up to that point is enough. A liveness violation says that the good event never occurs; every finite prefix could still be extended with the event, so refutation requires an infinite trace (represented as a lasso) that avoids the event forever.

> **Quick check:** The property \`(|req) |-> s_eventually (|gnt)\` fails with a counterexample whose loop has \`req == 0\` forever. Is that necessarily an RTL bug? **Answer:** Not necessarily. If \`req\` was high only once and then withdrawn, the DUT may legitimately never grant, and the environment is allowed to do that unless an assumption says requests stay asserted until granted. Add the protocol assumption (or fix the property to require a held request), then rerun; the new result tells you whether the DUT makes progress under a realistic environment.

## assert, assume, cover and restrict

Four concurrent assertion directives form the vocabulary of formal. They differ in what they mean to a formal engine and what they mean in simulation.

| Directive | In simulation | In formal | Typical use |
|---|---|---|---|
| \`assert property (p)\` | Checked at runtime; a failure is reported as an assertion failure | Proof obligation: every legal trace must satisfy \`p\`; the engine proves it or finds a counterexample | Design requirements, invariants, protocol guarantees and liveness |
| \`assume property (p)\` | Checked at runtime like an assertion; the testbench must respect it or it reports a failure | Constrains the environment: only traces satisfying \`p\` are considered; it is not a proof obligation | Protocol rules on inputs, clock/reset assumptions, fairness |
| \`cover property (p)\` | Records whether \`p\` was ever satisfied; never fails a test | Reachability query: is there a legal trace satisfying \`p\`? Tool returns a witness or reports it unreachable | Non-vacuity checks, scenario reachability, cover-bin analysis |
| \`restrict property (p)\` | Not checked; it has no effect in simulation and no action block | Same trace-filtering role as \`assume property\`, but declared as a constraint rather than a checked assumption | Tool-specific or formal-only constraints that should not fail in simulation |

The semantics of \`assume property\` in simulation are often forgotten: IEEE 1800 says an assumed property must be checked in simulation and reported if it fails, just like an assertion. That is useful — a test that violates a protocol assumption is flagged instead of silently producing misleading stimulus. \`restrict property\` exists precisely for constraints you do not want treated as runtime checks; it has no action block and is ignored by simulation.

~~~systemverilog
// Environment rule: once valid is offered, hold it and its payload until accepted.
env_valid_hold: assume property (@(posedge clk) disable iff (!rst_n)
  valid && !ready |=> valid && $stable(data));

// Formal-only configuration constraint: this block is tied to mode 0 in this proof.
cfg_mode_fixed: restrict property (@(posedge clk) mode == 2'b00);

// Design guarantee: never accept a transfer when the buffer is already full.
a_no_overwrite: assert property (@(posedge clk) disable iff (!rst_n)
  ready && out_valid |-> !buf_full);

// Reachability check: the buffer really can become full.
c_buf_full: cover property (@(posedge clk) disable iff (!rst_n) buf_full);
~~~

### The golden rule of assumptions

**Constrain the environment, never the DUT's internals.** An assumption on an input restricts which stimulus sequences are considered; that is exactly what an environment model does. An assumption on an internal DUT signal restricts the DUT's own reachable states, which means the engine is no longer proving anything about the real design: it ignores exactly the states where the internal signal disagrees with the assumption. This is the formal equivalent of "assuming the bug does not exist".

Assumptions legitimately belong on:

- primary inputs and interface signals (protocol handshakes, frame formats, legal opcodes);
- reset and clock behaviour (initial reset pulse, release timing, clock relationships);
- fairness and progress guarantees from the environment;
- blackboxed or abstracted block boundaries, where an explicit contract replaces missing logic;
- **proven lemmas**, used as helper invariants after you have proved them as assertions.

That last item is the only legitimate way to constrain internal state: first prove the invariant as an assertion (so the tool has established it holds in all reachable states), then use it as an assumption or lemma to help other properties converge. Some tools automatically assume proven assertions as lemmas within a run; others require an explicit \`assume\` after the proof succeeds. If you use the explicit form, record the dependency in your property list so nobody later assumes an unproven lemma or creates a circular proof.

### Over-constraint, under-constraint and inconsistency

Assumptions fail in three directions, and each has a distinct symptom:

- **Under-constrained environment.** The engine finds a counterexample that uses illegal input behaviour: \`req\` changes while stalled, \`valid\` drops before \`ready\`, reset is released mid-transaction, a FIFO is pushed when full although the protocol forbids it. The DUT may be fine; the harness is missing a protocol assumption. Fix the assumption, not the assertion.
- **Over-constrained environment.** Assumptions forbid legal behaviour, so covers go unreachable, properties become vacuously true, and a bug that requires the forbidden behaviour is never found. The proof is technically valid but meaningless for the real environment. Audit every assumption with a cover that demonstrates its non-assumed side is still reachable.
- **Inconsistent assumptions.** The assumptions contradict each other, so no trace satisfies all of them. Some tools report this directly as an assumption inconsistency; others just show every assertion proven and every cover unreachable. Treat "all proven, all covers unreachable" as a red flag until proven otherwise.

A disciplined formal setup treats assumptions as first-class reviewed artifacts: give each one an ID, a justification tied to the specification or interface contract, an owner, and at least one cover or scenario that would break if the assumption were too strong.

### Vacuity and non-vacuity

An implication \`a |-> b\` (or \`a |=> b\`) holds vacuously in any cycle where \`a\` does not occur. If the assumptions or the design make the antecedent unreachable, the assertion passes on every trace without ever checking \`b\`. That is **vacuous success**: formally a pass, practically no evidence. IEEE 1800 defines non-vacuous evaluation for implication properties in terms of a successful antecedent match and non-vacuous consequent evaluation; formal tools often report vacuity per assertion or per cover, and sophisticated regression flows track vacuous passes separately from real proofs.

Vacuity has three common causes and fixes:

- **An assumption blocks the antecedent.** Example: \`assume property (@(posedge clk) !mode)\` together with \`assert property (@(posedge clk) mode |-> ##[1:2] done)\`. The assertion is vacuous because \`mode\` is never 1. Fix: remove the assumption if it is wrong, or replace the property with one that describes the actual mode-0 behaviour, or explicitly document that mode 1 is tied off in this configuration.
- **The property antecedent is too strong.** Example: an antecedent that requires two mutually exclusive signals or a combination the design never generates. Fix: correct the antecedent or accept that the implication describes an impossible scenario and delete it.
- **A deep or rare condition is simply unreachable under the current assumptions.** Fix: try to reach it with a dedicated cover, relax assumptions that block it if the environment allows them, or prove it unreachable and record that as a finding.

The standard defence is one cover per non-trivial antecedent (or per key scenario) and a review step that reads the tool's vacuity report. A proof of an implication with an unreachable antecedent should never be counted as verification progress.

> **Quick check:** An assertion \`busy |-> ##[1:3] done\` is reported proven, and the cover \`busy\` is reported unreachable. What do you conclude and what should you do next? **Answer:** The proof is vacuous: the antecedent never occurs under the current assumptions, so the consequent was never tested. Investigate why \`busy\` is unreachable — an over-strong assumption, a harness connection error, or dead logic — fix that cause, and rerun until the cover is reached and the assertion is proven non-vacuously.

## Sequences, local variables and symbolic data in formal properties

If you have studied SVA for simulation, most of the syntax carries directly into formal. The emphasis shifts, though: formal rewards properties that are local, bounded and structurally simple, and punishes properties whose sequences wander across unbounded time.

### Sequence operators that matter most in formal

| Operator or function | What it means | Formal note |
|---|---|---|
| \`##n\`, \`##[m:n]\` | Fixed or bounded delay in clock ticks | Bounded delays are the friendliest constructs; they reduce to safety checks |
| \`##[m:$]\` | Delay with an open upper bound | Unbounded delay inside a property often requires liveness machinery; prefer a proven bound from the specification |
| \`[*n]\`, \`[*m:n]\` | Consecutive repetition | Keep repetition counts small; large counts multiply temporal depth |
| \`[->n]\`, \`[=n]\` | Non-consecutive and goto-style repetition | Useful for counting events; watch the total window if the end point is open |
| \`throughout\` | A condition holds at every tick of a sequence | Good for stability rules such as valid held throughout a stall |
| \`within\`, \`intersect\` | Sequence contained in or overlapping another sequence | Convenient for framing protocol phases; break complicated nests into named sequence objects |
| \`until\`, \`s_until\` | One property holds until another becomes true | The strong form \`s_until\` is a liveness-style operator and needs the second event to actually happen |
| \`first_match\` | Keeps only the earliest match of a sequence | Prevents extra attempts from later matches when the sequence is used as an antecedent |
| \`$past\`, \`$rose\`, \`$fell\`, \`$stable\`, \`$changed\` | Compare sampled value with a previous clock | Guard the first cycle with a past-valid flag; \`$past\` returns its default (X for four-state types) when there is not enough history |
| \`$onehot\`, \`$onehot0\`, \`$countones\`, \`$isunknown\` | Vector predicates on sampled values | Cheap, solver-friendly invariants that every arbiter, encoder and bus checker should have |

The two implication forms are the workhorses. \`a |-> b\` checks \`b\` in the same cycle in which \`a\` completes; \`a |=> b\` checks \`b\` one clock after \`a\` completes. For simple one-cycle antecedents, the difference is exactly one cycle of latency, and mixing them up is the most common property bug in the world. For multi-cycle sequences on the left, the consequent is evaluated relative to the clock tick where the sequence ends.

### Local variables capture symbolic values

A property can declare local variables, capture signal values during the antecedent, and compare against them later. This is how formal checks data integrity without enumerating data values:

~~~systemverilog
// Every accepted read returns the data that was captured when the request was issued
property p_read_data_matches;
  logic [DATA_W-1:0] expected;
  @(posedge clk) disable iff (!rst_n)
  (rd_req, expected = rd_data_q) |-> ##[1:LAT_MAX] (rd_valid && rd_data == expected);
endproperty

a_read_data_matches: assert property (p_read_data_matches);
~~~

The comma operator inside the antecedent samples \`rd_data_q\` into \`expected\` at the moment the request is issued. Every evaluation attempt gets its own copy of the local variable, and the engine proves the property for *all* data values at once because the inputs driving \`rd_data_q\` are free symbolic values. You do not write a loop over 256 or 2^64 values, and you do not need to.

Three practical rules for local variables:

- **Declare them at the top of a named \`property\`.** Inline declarations inside unnamed expressions are tool-dependent; naming the property keeps the code portable and gives the assertion a readable label.
- **Capture only what you compare.** Capturing a 128-bit bus when only a 3-bit error code matters inflates the cone of influence and can make proofs much slower.
- **Do not assign a local variable on a path that may not execute and then read it later.** Its value at the start of an attempt is the type default, and relying on that is a common source of confusing counterexamples other than the bug you wanted.

### Symbolic data versus enumerated constants

The most powerful habit in formal is to let data be arbitrary. Inputs are free each cycle, so unless assumptions restrict them, the engine considers every possible value of an operand. That means a property proven once with a local variable or a symbolic data path holds for all data patterns simultaneously. Enumerating constants — "if data is 0x00, 0x01, 0x02 …" — is a simulation habit that wastes formal capacity and still misses values.

Constraints on data should come from the specification, not from convenience. If the bus protocol says addresses are word-aligned, assume the low address bits are zero. If a length field is limited to 1 to 16 beats, assume that range. If the arithmetic unit is defined only for signed operands in a given range, assume the range. Do not constrain data merely because the proof is slow; first try to make the property local to the data bits it actually needs.

### Sequence constructs that hurt convergence

Formal engines can handle sequences, but they pay for temporal depth and for unbounded constructions:

- Open-ended ranges such as \`##[1:$]\` in the middle of a property turn a safety check into a liveness-flavoured one. If the specification says "within 16 cycles", write \`##[1:16]\`.
- Huge repetition counts (\`[*1:1000]\`) or huge delay windows force deep unrolling or complex ranking arguments. Ask whether the property can be decomposed into local invariants plus one bounded latency property.
- Nested sequences with many alternative branches and local variables multiply the solver's case analysis. Name and split them.

> **Quick check:** Why is \`req |-> ##[1:8] ack\` usually much easier to prove than \`req |-> s_eventually ack\`? **Answer:** The bounded version is a safety property: a violation appears in a finite window of at most nine cycles, and bounded or inductive engines handle it directly without fairness reasoning. The unbounded version is liveness; a failure is an infinite trace, so the engine needs fairness assumptions on the environment and liveness machinery such as ranking arguments or dedicated liveness engines.

## Building a formal harness

### What the formal tool assumes about your top module

A formal tool does not run your module the way a simulator does. When it elaborates your harness as the top-level design, it treats the model like this:

- **Primary inputs are free.** Every input can take any value permitted by its type at every clock tick. The tool picks values to try to prove the property or to break it. Nothing knows about your bus protocol unless you write assumptions.
- **Clocks are driven by the tool or by the harness.** A single \`input clk\` used as the only clock is the simplest case. Multiple clocks, gated clocks and generated clocks need explicit clock declarations or constraints in the tool so that it knows which edges are synchronous and which relationships hold.
- **Initial state is arbitrary unless constrained.** Registers do not start at a convenient value just because simulation initialised them. They start at any state consistent with initial-value declarations and reset/initial-state constraints you provide.
- **Only the elaborated RTL is analysed.** Testbench classes, initial blocks that run tests, delays, file I/O, DPI calls and dynamic data structures are outside the supported subset. Keep the formal harness a small, static, synthesizable wrapper around the DUT and its checkers.
- **Whitebox and blackbox are your choices.** Submodules can be analysed together with the parent, replaced by an abstraction, or blackboxed (their outputs become unconstrained) and given interface assumptions instead.

### A harness skeleton

The skeleton below shows the structure that all the examples follow: DUT instance, clock/reset model, environment assumptions, assertions and covers, all in one clocked module.

~~~systemverilog
module req_ack_formal #(
  parameter int LAT_MAX = 4
) (
  input logic clk
);
  logic       rst_n;
  logic       req;
  logic       ack;
  logic [7:0] tag;

  // The DUT has ports clk, rst_n, req, ack and tag (tag is an output here)
  req_ack dut (
    .clk   (clk),
    .rst_n (rst_n),
    .req   (req),
    .ack   (ack),
    .tag   (tag)
  );

  // Track whether at least one clock edge has occurred
  logic f_past_valid = 1'b0;
  always_ff @(posedge clk) f_past_valid <= 1'b1;

  // Reset model: low at the first edge, released and kept high afterwards
  assume property (@(posedge clk) !f_past_valid |-> !rst_n);
  assume property (@(posedge clk)  f_past_valid |->  rst_n);

  // Environment: a requester keeps req high until it is acknowledged
  assume property (@(posedge clk) disable iff (!rst_n)
    req && !ack |=> req);

  // Requirement: every request is acknowledged within LAT_MAX cycles
  a_bounded_ack: assert property (@(posedge clk) disable iff (!rst_n)
    req |-> ##[1:LAT_MAX] ack);

  // Covers: prove the assumptions still allow the interesting scenarios
  c_req_ack: cover property (@(posedge clk) disable iff (!rst_n)
    req && !ack ##1 ack);
  c_back_to_back: cover property (@(posedge clk) disable iff (!rst_n)
    (req && ack) ##1 (!req) ##1 (req && !ack));
endmodule
~~~

Read the skeleton from top to bottom as a checklist: the DUT is instantiated with explicit ports; \`f_past_valid\` gives the harness a safe notion of "after the first edge"; two reset assumptions describe a clean initial reset; one environment assumption encodes the request protocol; one assertion states the latency requirement; two covers confirm that request/acknowledge handshakes and a later second request are reachable. The module has no \`initial\` block that drives stimulus and no \`always\` block that generates inputs — \`clk\` is the only top-level input, and the tool drives everything else freely.

### Reset and initial-state modelling

Reset modelling is where formal harnesses most often go wrong. A design that simulates cleanly from time 0 can produce puzzling first-cycle counterexamples in formal because flip-flops start in arbitrary states. The reliable patterns are:

- **Describe the reset sequence you intend.** The \`f_past_valid\` pair above says: at the first sampled clock edge reset is asserted, and from the second edge onward it is released and never re-asserted. That matches many blocks whose specification assumes a power-on reset. If the block can also be reset in the middle of operation, widen the reset model (for example, allow reset to assert at any time and stay low for at least one cycle before releasing) and add covers for the mid-run reset scenario.
- **Do not rely on register initializers unless your flow supports them.** \`logic f_past_valid = 1'b0;\` is accepted by most formal tools as an initial-state constraint, and by synthesis flows that support variable initialisation. If your tool ignores declaration initialisers, use an explicit initial assumption such as \`initial assume (!f_past_valid);\` or the tool's reset/init command to force the initial state.
- **Use \`disable iff (!rst_n)\` on properties that describe functional operation.** Assertions do not belong during reset. Note that \`disable iff\` disables an attempt rather than failing it; a cover that fires only while reset is low is possible, but functional covers should include reset in their definitions if reset-time behaviour matters.
- **Guard past-value functions.** \`$past(expr)\` returns the default sampled value of the expression (X for four-state types) if there were fewer than the requested number of prior clock ticks. Properties that use \`$past\`, \`$rose\`, \`$fell\`, \`$stable\` or \`$changed\` should be guarded by \`f_past_valid\` or by an antecedent that implies valid history, otherwise they fail at the first edge for reasons that have nothing to do with the design.
- **Check what reset does not reset.** Registers that have no reset value start at arbitrary values and remain arbitrary until written. If the specification requires them to be initialised by software, prove the software-visible requirement with a property about when they become valid rather than assuming they start at zero.

> **Quick check:** In simulation your counter starts at 0 because the testbench applies reset before checking anything. In formal, a property \`count <= DEPTH\` fails at the very first clock with \`count\` equal to an out-of-range value. Is this an RTL bug? **Answer:** Not necessarily. Formal starts from an arbitrary initial state, and a property that is not guarded by reset discipline is being checked against states your simulation never visited. Decide whether the specification requires reset values for that register: if yes, constrain reset and guard the property with \`disable iff (!rst_n)\`; if no, the property needs to state when the counter is defined.

### Binding checkers to unmodified RTL

You often want assertions next to the RTL without editing the RTL itself. SystemVerilog \`bind\` attaches a checker module to a target module; every instance of the target gets a checker instance, and its ports connect into the target's scope. In formal this works exactly as it does in simulation, and it keeps the DUT file untouched.

~~~systemverilog
module arbiter_checker #(
  parameter int N = 4
) (
  input logic         clk,
  input logic         rst_n,
  input logic [N-1:0] req,
  input logic [N-1:0] gnt
);
  a_onehot0: assert property (@(posedge clk) disable iff (!rst_n) $onehot0(gnt));
  a_gnt_is_req: assert property (@(posedge clk) disable iff (!rst_n) (gnt & ~req) == '0);
endmodule

bind rr_arbiter arbiter_checker #(.N(4)) u_arbiter_checker (.*);
~~~

The \`.*\` connection matches checker ports to same-named signals in the target scope (\`clk\`, \`rst_n\`, \`req\`, \`gnt\`). For reusable checkers, parameterise the width and connect explicitly if names differ. Bound assertions are also excellent formal properties because they travel with the block into any harness, including formal harnesses for larger systems.

### Making RTL formal-friendly

Formal tools accept a synthesizable subset of SystemVerilog. The following guidelines prevent most tool import failures and most mysterious modelling mismatches:

- Keep the formal cone free of classes, dynamic arrays, queues, associative arrays, mailboxes, semaphores, events, randomisation, DPI calls, file I/O, \`real\` types, delays and \`initial\` blocks that perform testbench actions. These constructs are generally unsupported or abstracted in formal engines.
- Use static loops and static memory bounds. A loop whose bound depends on a free input can create unbounded state or an unsupported construct.
- Watch for inferred latches, incomplete \`case\` statements without \`default\`, and combinational loops. Formal engines happily produce counterexamples through latches that simulation never noticed.
- Treat X carefully. Most formal proofs run on two-state or carefully modelled four-state semantics depending on the engine and tool; X-optimism mismatches between simulation and formal are significant enough that dedicated X-verification apps exist.
- For multi-clock or multi-reset designs, declare clocks and resets explicitly to the tool and constrain their relationships. Do not assume the tool infers every generated clock correctly.
- When a submodule is irrelevant to the property, blackbox it or replace it with a small model and state the contract at its interface. Document every abstraction; an abstraction changes the proof.

## The formal run: engines and results

### How a model checker sees the design

Strip away the syntax and a synchronous RTL design is a transition system: a set of state bits (flip-flops and memories), a set of free inputs, a next-state function defining the value of each flop at the next clock tick in terms of current state and current inputs, and observable signals (outputs and internal nodes) that are functions of state and inputs. Properties are evaluated over traces: sequences of states and inputs starting from an initial state. A safety property is violated if any reachable state violates it; a liveness property is violated if some infinite trace avoids the good event forever. Model checking is the problem of deciding these questions without enumerating every trace.

### Engine families

| Engine family | Core idea | Good at | Watch-outs |
|---|---|---|---|
| Bounded model checking (BMC) | Unroll the transition relation up to depth k and ask a SAT/SMT solver whether a violation exists within k cycles | Finding shallow bugs quickly; regression smoke checks; generating counterexamples | A clean result is only bounded to k; deep bugs and liveness are out of reach |
| k-Induction | Combine a base case (no violation in the first k steps) with an inductive step showing that k consecutive clean states imply the next state is clean | Unbounded proofs of safety properties, especially with good invariants | The inductive step may fail on unreachable states until helper invariants are added |
| PDR / IC3 | Maintain a sequence of over-approximations (frames) of the states reachable in increasing numbers of steps; refine until an inductive invariant proves the property or a counterexample emerges | Unbounded safety proofs on control logic; often converges where k-induction stalls | Not a liveness engine by itself; can still be slow on wide arithmetic or deep sequential logic |
| Interpolation and abstraction refinement | Abstract parts of the design, analyse the abstraction, and refine when a spurious counterexample appears | Deep sequential behaviour where explicit invariants are hard to invent; model checking with datapath abstractions | Abstraction soundness must be maintained; spurious counterexamples add iterations |
| Word-level SMT engines | Reason about words and arithmetic directly rather than bit-blasting everything | Datapath properties, arithmetic identities, counters and comparators of moderate width | Word-level solvers can still blow up on multiplications, divisions or very wide operators |
| Liveness engines | Reduce liveness to safety via ranking functions, k-liveness or similar constructions; combine with fairness constraints | Proving eventual response, progress and deadlock freedom | Usually slower than safety; fairness assumptions must be modelled correctly |
| Cover and reachability engines | Search for a trace that satisfies a cover, bounded or unbounded; unbounded engines can also prove unreachability | Confirming non-vacuity; producing witness traces; proving cover bins unreachable | Failure to find a witness within a budget proves nothing; unreachability proofs may need deep engines |
| Portfolio | Run several engines and techniques concurrently or in sequence and report the first conclusive result | Getting proof or counterexample faster across different property shapes | You still must record which engine proved what and with which assumptions |

Tools expose these engines under different names and let you run several in parallel; the conceptual families above are what matter for interpreting results and choosing which to try next.

### Reading results correctly

| Result | What it means | What to do next |
|---|---|---|
| Proven | For every trace allowed by the assumptions, the property holds | Review assumptions and covers for vacuity; check property against the specification; record the proof |
| Falsified (counterexample) | A concrete legal trace violates the property | Triage: RTL bug, missing assumption, property bug, harness bug or over-constraint |
| Bounded to depth k | No violation exists within the first k cycles (or the requested unrolling depth) | Not a proof; increase depth or run unbounded engines; record the bound honestly if the block is waived |
| Inconclusive / unknown | The engine exhausted its time, memory or effort without deciding | Apply convergence techniques, split the property, try other engines, or report the bounded depth reached |
| Covered (witness) | A trace satisfying the cover exists | Inspect the witness to confirm the scenario is meaningful and exercises the intended state |
| Unreachable | An unbounded engine proved no trace satisfies the cover | Either dead logic or an over-constraint; fix the design, the assumptions or the cover |
| Vacuous | An implication passed without its antecedent ever matching (reported by vacuity analysis or shown by unreachable covers) | Do not count as verification evidence; fix assumptions, antecedents or covers |
| Inconsistent assumptions | No trace satisfies all assumptions simultaneously | Remove contradictory assumptions; investigate why all covers are unreachable |

The most important discipline in formal reporting is to never blur these categories. A property that is bounded to depth 12 is not proven; an assertion whose antecedent is unreachable is not verified; and a proof is only as meaningful as the assumptions and covers around it. Many formal flows attach a per-property status to the verification plan and simply refuse to sign off properties whose only evidence is a bounded result without an approved waiver.

> **Quick check:** BMC has run to depth 50 on a property with no counterexample. Can you mark the property proven in the verification plan? **Answer:** No. BMC to depth 50 shows there is no violation within the first 50 cycles from the initial state; a bug at cycle 51 or an infinite liveness failure would not appear. Mark it as bounded to depth 50 and keep working toward an unbounded proof, or record a justified waiver if unbounded proof is infeasible and the bound is accepted by the signoff criteria.

## Convergence techniques

A proof "converges" when the tool reaches a conclusive result — proven, unreachable or a definitive counterexample — within reasonable effort. When a property returns inconclusive or stays bounded, the job is to make the proof converge without weakening the property or cheating with assumptions. The following techniques are the everyday toolkit.

1. **Start small but stay representative.** Reduce widths, depths and counts to the smallest values that still contain the interesting logic. A FIFO with depth 4 and 8-bit data proves far faster than depth 64 with 64-bit data. Be careful to keep corner cases that expose bugs: a power-of-two depth can hide pointer-wrap problems that a depth of 3 or 5 reveals, and a 1-bit counter hides nothing but a 2-bit pointer might. Run more than one size if the parameters change the architecture.

2. **Prove helper invariants and lemmas.** Most convergence failures come from properties that are true but not inductive: the tool needs to know an invariant about reachable states. Prove the invariant as its own assertion first, then let the tool use it as a lemma. For a FIFO, typical lemmas are that occupancy equals the difference of write and read pointers, that occupancy never exceeds \`DEPTH\`, that the pointers stay within range, and that a full FIFO has equal pointers with the full flag set. Prove them in dependency order so each lemma only relies on already-proven facts.

3. **Decompose large properties.** A single assertion that says "data is never lost, order is preserved, flags are correct and latency is bounded" is four properties wearing one coat. Split it into one property per claim. Smaller properties have smaller cones of influence, converge faster, and localise counterexamples. Keep the umbrella property as a readable specification and prove the pieces.

4. **Case-split the state space.** Add implications that restrict each obligation to a region of the design, such as \`state == IDLE |-> ...\` or \`ptr == 0 |-> ...\`, while ensuring the cases cover the whole specification. Case splitting gives PDR and k-induction local problems with smaller inductive invariants. Be careful not to assume the case conditions as environment assumptions; they belong in property antecedents or as proven invariants.

5. **Abstract, cut or blackbox irrelevant logic.** If the property depends only on control signals, replace a wide datapath block (a multiplier, a CRC, an AES round) with a small abstraction or treat its outputs as free values constrained by interface assumptions. For properties that do depend on data, consider a reduced-width implementation or a data-independent formulation. Every blackbox must come with a documented contract; an unconstrained blackbox output makes proofs either trivial or false depending on how the property uses it.

6. **Use symbolic data and constrain only what the specification constrains.** Proof effort scales with data complexity only when the property actually examines data bits. Data-integrity properties written with symbolic inputs or local variables are usually easy to prove for any width, while a property that computes an arithmetic result may be hard even for 16 bits. Do not add data assumptions that the specification does not justify.

7. **Prefer bounded response to unbounded liveness.** If the specification states a latency bound, write \`req |-> ##[1:N] ack\`. That is a safety property handled by the fastest engines. Use \`s_eventually\` only when the specification genuinely has no bound, and add the fairness assumptions the environment really provides. Liveness proofs with unbounded latency are the most expensive and the most likely to be inconclusive.

8. **Use cut points and assume-guarantee decomposition.** A long pipeline or a multi-stage protocol can be broken into stages. Prove each stage's contract against its local interface, then use the upstream stage's proven contract as an assumption for the downstream stage. This avoids proving the product of all stages at once. The method is sound only if every assumed contract is itself proven and the dependencies are acyclic; record the dependency graph.

9. **Add a reference or ghost model in the harness.** Sometimes the easiest way to make a block's behaviour inductive is to add auxiliary state that tracks the expected relation. For a FIFO, a small shift-register reference memory in the harness can mirror the queue contents in the synthesizable subset; for an arbiter, a shadow pointer or last-grant register can express round-robin order simply. The harness model is driven by the same inputs as the DUT, and the assertion compares DUT outputs or state against the reference model. Keep the model small and static so it does not itself become the bottleneck.

10. **Remove irrelevant state.** Tie unused mode inputs via assumptions when the specification says the block is configured that way in this build; remove debug counters, scan chains and unrelated features from the formal cone; avoid carrying wide identifiers that no property checks. Less state means fewer reachable states and faster fixpoint computation.

11. **Use the right engine per property and give it the right cone.** Safety invariants often converge quickly with PDR; bounded responses benefit from BMC to debug then k-induction or PDR to prove; covers need reachability engines; liveness needs liveness engines and fairness assumptions. Some tools prove groups of properties together and share learning across the group, while others perform better with tightly scoped single-property runs. Try both when a run is slow.

12. **Never use an unproven assumption as a convergence shortcut.** It is tempting to assume the internal invariant you believe is true so the main property finally proves. That produces a proof of a stronger premise and tells you nothing about the RTL. Prove the invariant as an assertion, and only then reuse it as a lemma. Track which assumptions are environment facts and which are proven lemmas; mixing them up silently invalidates the proof.

> **Quick check:** A FIFO data-integrity property stays inconclusive after ten minutes, while \`count <= DEPTH\` proves instantly. Name three concrete convergence steps you would try before accepting a bounded result. **Answer:** Add and prove helper invariants about pointers and occupancy so the data-integrity proof can use them as lemmas; reduce the FIFO depth and data width to representative small values and use symbolic data/local variables so the proof does not enumerate values; decompose the data-integrity claim into a small reference-model property (for example, the head-of-queue relation) and split the proof by state (empty, partially full, full) rather than proving one monolithic end-to-end property.

## Debugging counterexamples and stubborn proofs

A counterexample is a gift: it is a witness that something in the triangle of design, property and environment is inconsistent. The skill is deciding which corner of the triangle is wrong. A stubborn proof is the opposite problem — no witness, no proof — and needs a different diagnostic approach.

### Counterexample triage workflow

1. **Save and replay the trace.** Open it in the tool's trace/waveform viewer and inspect inputs, state and outputs from reset to the failing cycle. Minimise the trace if the tool supports it; a three-cycle counterexample is far easier to understand than a thirty-cycle one.
2. **Check legality of the trace first.** Does the counterexample start from a legal reset sequence? Are the input behaviours legal according to the specification? Does it use uninitialised state or X values that the real environment would never present? Many "RTL bugs" turn out to be missing protocol assumptions.
3. **Check the harness.** Wrong port connections, a parameter mismatch between harness and DUT, the wrong clock edge, an assumption that should have been restricted with \`disable iff\`, or an initial-state constraint that is missing are all common harness bugs. Remember that a formal proof is only about the model you built.
4. **Check the property.** Look for \`|->\` versus \`|=>\` off-by-one errors, an antecedent that can occur during reset, a use of \`$past\` before valid history, a wrong signal bit or width, an implication that is stronger than the specification, or a consequent evaluated at the wrong cycle. Re-read the specification sentence the property claims to encode.
5. **Check the RTL.** If the trace is legal, starts from a legal state, the harness is right and the property matches the specification, you have found a real bug. Identify the earliest cycle where RTL behaviour diverges from intent; do not stop at the first visible symptom.
6. **Fix one thing, rerun everything.** After correcting the RTL, assumption or property, rerun the full property set and covers. A counterexample fix that turns covers unreachable or makes other assertions vacuous has exchanged one problem for another. Translate useful counterexamples into directed simulation tests as regression seeds.

### Classifying the root cause

| Root cause | Typical symptom | Fix |
|---|---|---|
| RTL bug | Legal trace from legal reset; property matches specification; waveform shows the wrong action | Fix the RTL at the earliest divergence; keep the trace as a directed test; rerun all properties |
| Missing environment assumption (under-constraint) | Trace drives inputs illegally: payload changes while stalled, request drops mid-handshake, reset released early, push when full | Add the protocol assumption that the real environment guarantees; add a cover showing legal behaviour still reachable |
| Over-constrained assumption | Covers unreachable; assertions vacuously pass; the "hard" proof finishes suspiciously fast | Remove or relax the assumption; prove or cover the excluded scenario; audit the assumption log |
| Property bug | Trace is legal and RTL looks correct; property timing, sampling or expression is wrong | Fix the property (overlapped versus non-overlapped implication, cycle alignment, sampling, \`disable iff\`, width); retest with a known-good and a mutated RTL |
| Harness or model bug | Trace starts in an impossible state, uses a wrong parameter, or violates the reset model | Fix harness wiring, parameter values, reset sequence or initial-state constraint |
| Abstraction or blackbox mismatch | Behaviour around an abstracted block differs from the real block; counterexample uses unconstrained blackbox outputs | Provide a contract at the block boundary or replace the blackbox with an accurate model; document the abstraction |

### Mutation testing: measuring property quality

A property suite is only as good as the bugs it can catch. Mutation testing (also called bug injection or property qualification) deliberately injects small faults into the RTL and checks that the property suite detects each one. The faults should be realistic: flip a comparator, drop a term from a grant condition, change a pointer increment, remove a reset branch, corrupt a field in a stored word, change an access policy. For each mutant:

- run the assertion and cover set;
- record whether at least one assertion fails and whether covers remain reachable, so the failure is for the right reason;
- if the mutant survives (all assertions still prove), your properties or covers are missing something.

This is also the cure for vacuous proofs. If a property mutates into an unreachable antecedent, no RTL bug behind that antecedent will ever be caught; adding the cover exposes it. In mature formal flows, mutation results are reported alongside proofs: "42 properties proven, 18 of 18 injected mutants killed, all 12 covers reached". A suite that proves everything but kills only half of the obvious mutants still has work to do.

> **Quick check:** You inject a bug that makes an arbiter grant two requesters at once, and your property suite still proves everything. The covers are reachable. What is the most likely explanation? **Answer:** The property suite lacks an exclusion (one-hot) invariant, or the grant-related assertions are written in a way that does not actually constrain the grant vector (for example, an antecedent that can never contain the two-grant condition). Add \`$onehot0(gnt)\` and check that every grant property mentions all bits of \`gnt\`; then rerun the mutant and confirm a counterexample appears.

### When a proof will not converge

When the engines return inconclusive or stay bounded, work through a diagnostic checklist instead of blindly increasing the timeout:

- **Is the property actually true?** Run BMC for a shallow depth first. Many "hard to prove" properties are false and BMC finds a short counterexample. If BMC finds nothing up to a sizeable depth, suspect inductive strengthening rather than a shallow bug.
- **Check the cone of influence.** Is the property reading a wide datapath, a deep counter or a large memory that is irrelevant to the claim? Recapture only the bits you need with a local variable or rewrite the property locally.
- **Look for missing invariants.** Can you write an internal assertion that links the state to the property so both become provable by induction? For a FIFO: pointer relation, occupancy bounds, count/flag consistency. Prove those first.
- **Check for unsupported constructs or unintended abstractions.** A blackbox that was never modelled, an unsupported queue that the front-end abstracted away, or an ignored clock can turn the design into something other than what you think.
- **Check the assumptions for strength.** Over-constrained assumptions can make a property vacuous and "inconclusive" disappear into a vacuous proof; under-constrained assumptions can make a false property impossible to prove. Covers are your instrument here.
- **Reduce and split.** Smaller parameters, smaller property, one case per proof. If a case is still inconclusive, try a different engine family on that single property.

## Worked example: a round-robin arbiter in formal

A round-robin arbiter is the perfect first formal target: small state (a pointer), pure control logic, rich corner cases, and a specification that is easy to state but hard to test exhaustively in simulation.

### The DUT

The arbiter rotates the request vector so that the current priority pointer sits at bit 0, grants the lowest-index request in the rotated vector, then rotates the grant back. The pointer advances to the slot after the winner. \`N\` is the number of requesters; keep it a power of two for this implementation.

~~~systemverilog
module rr_arbiter #(
  parameter int N = 4
) (
  input  logic         clk,
  input  logic         rst_n,
  input  logic [N-1:0] req,
  output logic [N-1:0] gnt
);
  localparam int PTR_W = $clog2(N);

  logic [PTR_W-1:0] ptr, ptr_next;
  logic [N-1:0]     rot_req, rot_gnt;

  // Rotate so the current priority pointer sits at bit 0
  assign rot_req = (req >> ptr) | (req << (N - ptr));

  always_comb begin
    rot_gnt  = '0;
    ptr_next = ptr;
    for (int k = N-1; k >= 0; k--) begin
      if (rot_req[k]) begin          // lowest k wins because later iterations override
        rot_gnt    = '0;
        rot_gnt[k] = 1'b1;
        ptr_next   = ptr + PTR_W'(k) + 1'b1;   // wraps modulo N
      end
    end
    gnt = (rot_gnt << ptr) | (rot_gnt >> (N - ptr));
  end

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) ptr <= '0;
    else        ptr <= ptr_next;
  end
endmodule
~~~

The design is combinational from \`req\` and \`ptr\` to \`gnt\`, with only \`ptr\` as state. Reset places the pointer at requester 0. Notice how compact the state space is: for \`N = 4\` there are just four pointer values, which means the formal engine can reason about every reachable state trivially. The difficulty in real arbiters appears when there are many requesters, registered grants, or protocol side effects; the specification style you learn here scales.

### The harness and property set

~~~systemverilog
module rr_arbiter_formal #(
  parameter int N = 4
) (
  input logic clk
);
  localparam int PTR_W = $clog2(N);

  logic         rst_n;
  logic [N-1:0] req;
  logic [N-1:0] gnt;

  rr_arbiter #(.N(N)) dut (
    .clk   (clk),
    .rst_n (rst_n),
    .req   (req),
    .gnt   (gnt)
  );

  // Behavioural specification: the first requester at or after ptr wins
  function automatic logic [N-1:0] expected_gnt(
    input logic [N-1:0]     r,
    input logic [PTR_W-1:0] p
  );
    logic [N-1:0] g;
    int idx;
    g = '0;
    for (int k = 0; k < N; k++) begin
      idx = (int'(p) + k) % N;
      if (r[idx] && g == '0) g[idx] = 1'b1;
    end
    return g;
  endfunction

  // ---- Reset model: low at the first edge, high from the next edge on ----
  logic f_past_valid = 1'b0;
  always_ff @(posedge clk) f_past_valid <= 1'b1;

  assume property (@(posedge clk) !f_past_valid |-> !rst_n);
  assume property (@(posedge clk)  f_past_valid |->  rst_n);

  // ---- Environment: requesters hold req until granted ----
  for (genvar i = 0; i < N; i++) begin : g_env
    assume property (@(posedge clk) disable iff (!rst_n)
      req[i] && !gnt[i] |=> req[i]);
  end

  // ---- Functional assertions ----
  a_spec_match: assert property (@(posedge clk) disable iff (!rst_n)
    gnt == expected_gnt(req, dut.ptr));

  a_onehot0: assert property (@(posedge clk) disable iff (!rst_n)
    $onehot0(gnt));
  a_gnt_is_req: assert property (@(posedge clk) disable iff (!rst_n)
    (gnt & ~req) == '0);
  a_work_conserving: assert property (@(posedge clk) disable iff (!rst_n)
    (req != '0) |-> (gnt != '0));
  a_idle_no_gnt: assert property (@(posedge clk) disable iff (!rst_n)
    (req == '0) |-> (gnt == '0));

  // The pointer moves to the slot after the winner
  for (genvar i = 0; i < N; i++) begin : g_ptr
    a_ptr_after_gnt: assert property (@(posedge clk) disable iff (!rst_n)
      gnt[i] |=> (dut.ptr == PTR_W'(i + 1)));
  end

  // Bounded fairness: a held request is served within N cycles
  for (genvar i = 0; i < N; i++) begin : g_fair
    a_gnt_within_n: assert property (@(posedge clk) disable iff (!rst_n)
      req[i] |-> ##[0:N-1] gnt[i]);
  end

  // ---- Covers: confirm the environment still allows the key scenarios ----
  c_all_req: cover property (@(posedge clk) disable iff (!rst_n)
    (req == {N{1'b1}}) && $onehot(gnt));
  c_ptr_wraps: cover property (@(posedge clk) disable iff (!rst_n)
    (dut.ptr == N-1) ##1 (dut.ptr == 0));
  c_grant_then_idle: cover property (@(posedge clk) disable iff (!rst_n)
    (|gnt) ##1 (req == '0));
endmodule
~~~

What each piece contributes:

- **Reference function \`expected_gnt\`.** Instead of ten small properties that each describe part of round-robin order, one behavioural function states the full specification: starting at the pointer and wrapping around, the first request wins. Formal proves this function equal to \`gnt\` for all \`req\` values and all four pointer states. The decomposed assertions (\`onehot0\`, grant only to requesters, work conserving, idle no grant) are kept as well because when a mutant or RTL bug breaks one rule, the smaller property's counterexample is easier to read.
- **Pointer property.** \`a_spec_match\` relates \`gnt\` to the *current* pointer, so it cannot catch a bug in how the pointer updates. \`a_ptr_after_gnt\` closes the loop: after a grant to slot \`i\`, the next pointer must be \`i + 1\` modulo \`N\`. Both properties together fully pin down the arbiter's visible behaviour and its internal update.
- **Bounded fairness.** Under the assumption that a requester holds its request until granted, every request must be granted within \`N\` cycles. The property is a safety property (a bounded window), so ordinary safety engines can prove it. Remove the environment assumption and this assertion will fail with a legal trace where a single-cycle request pulse disappears while another requester is being served — a good demonstration that fairness claims need environment assumptions to be meaningful.
- **Covers.** \`c_all_req\` shows full contention is reachable, \`c_ptr_wraps\` shows the pointer can wrap from the last slot to slot 0, and \`c_grant_then_idle\` shows grants and idle cycles both occur. If any cover is unreachable, assumptions have over-constrained the environment or the RTL is broken.

A note on white-box references: the harness reads \`dut.ptr\` hierarchically, which commercial formal tools generally support. If your tool or open-source flow does not support hierarchical references inside properties, expose \`ptr\` as a verification-only output port of the arbiter or move the pointer property into a checker bound inside \`rr_arbiter\`.

### Running it with an open-source flow

With SymbiYosys, a typical run configuration for the example is shown below. Tool versions differ in small details, so treat this as a starting point and check your installed documentation.

~~~text
[options]
mode prove
depth 10

[engines]
smtbmc z3

[script]
read -formal -sv rr_arbiter.sv
read -formal -sv rr_arbiter_formal.sv
prep -top rr_arbiter_formal

[files]
rr_arbiter.sv
rr_arbiter_formal.sv
~~~

Save it as \`rr_arbiter.sby\` and run \`sby -f rr_arbiter.sby\`. \`mode prove\` asks for an unbounded proof (k-induction with the \`smtbmc\` engine); \`mode bmc\` checks only up to the given depth; \`mode cover\` searches for witness traces for the cover properties. In the proof run, every assertion should report proven and each cover should report reached. If the tool reports bounded results instead of proofs, try a different engine (for example an ABC-based PDR engine in the same flow) or add the helper invariants described in the convergence section. The state space here — four pointer values and four request bits — is small enough that even bounded engines reach a full proof quickly.

| Property | Type | Expected result | Why it matters |
|---|---|---|---|
| \`a_spec_match\` | Safety (combinational equivalence with specification) | Proven | Pins down round-robin order against the reference function |
| \`a_onehot0\`, \`a_gnt_is_req\`, \`a_work_conserving\`, \`a_idle_no_gnt\` | Safety invariants | Proven | Local rules; produce readable counterexamples when a mutant breaks one |
| \`a_ptr_after_gnt\` | Safety (next-cycle state update) | Proven | Constrains pointer evolution, which \`a_spec_match\` alone does not |
| \`a_gnt_within_n\` | Bounded response (safety) | Proven under held-request assumption | Starvation freedom; fails without the environment assumption |
| \`c_all_req\`, \`c_ptr_wraps\`, \`c_grant_then_idle\` | Covers | Reached | Prove the assumptions do not exclude contention, wrap and idle |

### Mutating the arbiter

Inject three realistic bugs and predict which property catches each before you run the tool; then verify.

| Mutant | Change | What happens |
|---|---|---|
| Stuck pointer advance | In \`rr_arbiter\`, change \`ptr_next = ptr + PTR_W'(k) + 1'b1;\` to \`ptr_next = ptr + PTR_W'(k);\` | The pointer stops at the winner instead of the slot after it. \`a_spec_match\` still proves because grants still match the current pointer, but \`a_ptr_after_gnt\` fails, and under continuous contention \`a_gnt_within_n\` fails as the same requester keeps winning — a starvation bug demonstrated by the bounded fairness property |
| Pointer increments by one | Change the assignment to \`ptr_next = ptr + 1'b1;\` | The grant still matches the current pointer, so \`a_spec_match\` passes, but the pointer no longer jumps past the winner; \`a_ptr_after_gnt\` fails whenever the winner is not at the pointer |
| Drop a grant case | Change \`if (rot_req[k])\` to \`if (rot_req[k] && k != 0)\` | When the pointer's own requester is the only one requesting, no grant is issued. \`a_work_conserving\`, \`a_spec_match\` and \`a_gnt_within_n\` fail; \`c_ptr_wraps\` may become unreachable |

This is how formal verification earns its keep: each bug is a few characters changed in RTL, each is caught by a specific property with a short legal trace, and the surviving-mutant analysis tells you immediately which property is carrying which guarantee.

### A second pattern: handshake and FIFO properties

The same style applies to streaming and buffering blocks. For a valid/ready interface:

~~~systemverilog
// Once valid is offered, hold it and the payload until accepted
a_valid_hold: assert property (@(posedge clk) disable iff (!rst_n)
  valid && !ready |=> valid && $stable(data));

// Control signals must be known after reset
a_ctrl_known: assert property (@(posedge clk) disable iff (!rst_n)
  !$isunknown({valid, ready}));

// A transfer happens exactly when valid and ready coincide (meaningful with an environment assumption)
c_transfer: cover property (@(posedge clk) disable iff (!rst_n) valid && ready);
c_backpressure: cover property (@(posedge clk) disable iff (!rst_n)
  valid && !ready ##1 valid && !ready ##1 valid && ready);
~~~

For a synchronous FIFO with \`count\`, \`full\`, \`empty\`, \`push\` and \`pop\`:

~~~systemverilog
a_count_bounds: assert property (@(posedge clk) disable iff (!rst_n)
  count <= DEPTH);
a_flags_match_count: assert property (@(posedge clk) disable iff (!rst_n)
  (count == 0) == empty && (count == DEPTH) == full);

// Occupancy effects of legal operations (this DUT ignores illegal pushes and pops)
a_push_only: assert property (@(posedge clk) disable iff (!rst_n)
  (push && !full && !(pop && !empty)) |=> count == $past(count) + 1);
a_pop_only: assert property (@(posedge clk) disable iff (!rst_n)
  (!push && pop && !empty) |=> count == $past(count) - 1);
a_push_pop: assert property (@(posedge clk) disable iff (!rst_n)
  (push && !full && pop && !empty) |=> count == $past(count));
a_neither: assert property (@(posedge clk) disable iff (!rst_n)
  (!(push && !full) && !(pop && !empty)) |=> count == $past(count));

c_full_then_empty: cover property (@(posedge clk) disable iff (!rst_n)
  full ##[1:$] empty ##[1:$] full);
~~~

End-to-end data integrity — every word pushed comes out unchanged and in order — is best proved with a small reference model in the harness (a static shift-register array sized \`DEPTH\`, driven by the same accepted push and pop events) rather than a single clever sequence property. The reference model is written in the synthesizable subset, compared against \`dout\` whenever the FIFO is not empty, and its state stays small when \`DEPTH\` and \`DATA_W\` are modest. The first exercise asks you to build exactly this.

## Formal applications beyond hand-written assertions

Hand-written assertions are the core of formal, but a lot of formal value in production comes from applications that ask one specific question and generate or reason about the proof obligations themselves. You still need to understand assumptions, covers and result interpretation, because the same traps apply.

| Application | Question it answers | What you provide | Typical use |
|---|---|---|---|
| Formal property verification (FPV) | Do my SVA properties hold on every legal trace? | RTL, harness, assumptions, assertions, covers | Arbiters, FIFOs, protocol engines, state machines, control paths |
| Connectivity checking | Is every specified connection between ports, blocks and nets really present in the design? | A connectivity specification (often a table or spreadsheet) and the RTL or netlist | SoC integration, pin multiplexing, tie-offs, bus fabric wiring, top-level assembly |
| Register / CSR verification | Do control registers implement the specified reset values, access policies, address decode and lock bits? | A register description (for example IP-XACT, SystemRDL or a CSV table) and the RTL | Replacing thousands of directed register tests; proving no address alias or policy gap exists |
| X-propagation and reset verification | Can an unknown value reach control logic or outputs after reset? Are reset values and initialisation complete? | RTL, reset model and sometimes an X-initialisation specification | Finding reset omissions, X-optimism and initialisation bugs before silicon |
| Security and access control | Can an unprivileged master write a protected register, read secure memory, or escape a lock? | Access policy or security specification, bus and privilege model, RTL | Bus firewalls, debug locks, key registers, privilege escalation checks |
| Deadlock and liveness analysis | Can the system reach a state where it waits forever? Can every request eventually complete? | Harness, fairness assumptions and liveness properties | Interconnects, arbiters, caches, power and clock controllers |
| Sequential equivalence checking | Do two models behave identically on every cycle, including after state re-encoding? | Golden and revised models | ECO verification, retiming, clock gating, register merging, RTL versus netlist |
| Structural CDC and RDC checks | Are clock-domain crossings properly synchronised and resets safely distributed? | RTL, clock and reset definitions, synchroniser cells | Multi-clock signoff (often grouped with static structural verification) |
| Formal coverage / unreachability analysis | Which cover bins are reachable, and which can be proven impossible? | RTL, constraints and the cover set to analyse | Closing simulation coverage holes; justifying coverage exclusions with proof |

Each app trades generality for leverage. Connectivity checking scales to large designs because it is structural: it does not explore all sequential behaviours, it proves correspondence between the connectivity specification and the netlist. Register verification scales for the same reason: address decode, access permissions and reset values are mostly local and structural properties once the register model is correct. Security proofs may combine FPV on small access-control kernels with connectivity checks on the surrounding fabric. In a modern verification plan, FPV and formal apps sit side by side, and a block often uses both: FPV for its control logic, connectivity for its integration, and CSR verification for its configuration registers.

## Formal in the verification plan and signoff

Formal results are evidence, and like any evidence they need to be planned, tracked and reviewed. A formal plan that is not written down turns into "the formal guy ran some tools and said it was fine".

### Planning the formal scope

For each block or feature selected for formal, record in the verification plan:

- **Scope and intent.** Which block or feature, which mode or configuration, which parameters, and which specification sections are being verified. State explicitly what is out of scope (for example "datapath arithmetic is verified by simulation; formal covers control and handshakes").
- **Properties and apps.** The property list (see the template below) plus any formal apps such as connectivity, CSR or X-propagation. Each property should trace to a requirement, assertion or specification statement.
- **Environment assumptions.** Every assumption gets an ID, a description, and the specification or interface contract that justifies it. Assumptions are the formal equivalent of the verification environment, and they deserve the same review as a testbench scoreboard.
- **Covers.** Each property or scenario has a cover that proves it is exercised or reachable. Include covers for the major scenarios the block must support, not just property antecedents.
- **Signoff criteria and waiver policy.** Agree in advance what results count as done: unbounded proof for all assertions, all covers reached or proven unreachable, no unexpected vacuity, mutations killed, and an explicit process for accepting bounded or inconclusive results with justification.

### A property list template

Formal teams keep a property list (sometimes called a formal test plan or property register) that is the single source of truth for what is proven. A minimal version looks like this:

| ID | Property summary | Type | Assumptions | Covers | Engine | Result |
|---|---|---|---|---|---|---|
| ARB-01 | At most one grant is active | Safety invariant | ENV-01, ENV-02 | COV-01 | PDR | Proven |
| ARB-02 | Grant is a subset of request | Safety invariant | ENV-01, ENV-02 | COV-01 | PDR | Proven |
| ARB-03 | Pointer advances past the winner | Safety (next-cycle) | ENV-01, ENV-02 | COV-02 | PDR | Proven |
| ARB-04 | Held request granted within N cycles | Bounded response | ENV-01, ENV-02, ENV-03 | COV-03 | k-induction | Proven |
| ARB-05 | Full contention scenario is reachable | Cover | ENV-01, ENV-02 | itself | Reachability | Covered |
| ARB-06 | Pointer wrap scenario is reachable | Cover | ENV-01, ENV-02 | itself | Reachability | Covered |

Alongside the table, keep a result log with engine name, tool version, runtime, proof depth (for bounded results), the exact RTL revision, and the date. When the RTL changes, the property list is rerun and the results are compared.

### Exit criteria and waiver discipline

A defensible formal signoff for a block usually requires all of the following:

- Every assertion in the property list is **proven** (unbounded) under reviewed assumptions.
- Every cover is **reached** with a meaningful witness, or **proven unreachable** with a documented reason (dead feature, tied-off mode, specification restriction).
- Every implication has a reachable antecedent, or its vacuity is explained in the property list.
- Environment assumptions have been reviewed against the specification and interface contracts, with covers demonstrating they do not exclude required behaviours.
- Injected mutants for critical bugs are killed by the property suite (mutation score reported).
- Any bounded or inconclusive result has an approved, time-limited waiver that states the depth reached, why unbounded proof is impractical, and what compensating evidence (simulation tests, alternative engines, design review) exists.
- Results are reproducible in the regression flow from the recorded RTL revision and configuration.

Waivers are for results that cannot be closed, not for properties nobody had time to debug. "Proven" should never be recorded for a bounded result, and a vacuous proof should never be counted as coverage. When a block is revised, waivers are re-examined: an RTL change can turn an inconclusive property into a real failure or make an unreachable cover reachable (which is itself useful information).

### Regression of proofs

Formal proofs are usually rerun in nightly or per-commit regressions. Two things matter in regression beyond pass/fail: **proof stability** and **drift**. Proof stability means properties that were proven still prove within the runtime budget; drift means engines now need longer, deeper bounds or different settings because the design changed. Track per-property runtime and bound, and alert when a proof that used to converge starts returning inconclusive. A sudden loss of convergence after an RTL change can be the first warning of a newly introduced state-space explosion, a deadlock in a counter network, or an unreachable mode that indicates a design bug.

> **Quick check:** In the property table, ARB-04 was proven last release, but after an RTL update the regression shows it as "bounded to depth 20" with all covers reached. What do you do before signing off? **Answer:** Treat it as unproven: the bounded result is not a proof and the property may still fail beyond 20 cycles. Apply convergence techniques (add helper invariants, try other engines, check whether the RTL change added state), compare runtimes with the previous release, and only waive the result explicitly with a bound and compensating evidence if unbounded proof cannot be achieved. In parallel, check the RTL change itself for a new corner case that made the property harder to prove.

## Strengths, limits and when to choose formal

### Choose formal when

- The logic is control-dominated with many corner cases that are hard to hit in simulation: arbiters, FIFOs, credit counters, protocol converters, handshakes, state machines, token buckets, interrupt controllers.
- The state space is moderate or can be reduced to a representative size, and the specification can be expressed as local properties.
- Exhaustive guarantees matter for safety, security or protocol compliance: no dual grant, no starvation, no illegal access, no deadlock, no register policy violation.
- Integration connectivity and register maps need systematic checking across large hierarchies where directed tests would be huge and incomplete.
- Simulation coverage holes need proof of reachability (to seed tests) or unreachability (to close coverage honestly).
- A subtle bug has been found that requires a specific sequence of conditions; formal can prove the fix for all sequences rather than a single replay.

### Choose simulation (or emulation) when

- Wide datapath arithmetic dominates: multipliers, dividers, floating-point units, DSP pipelines, cryptography rounds. Formal can handle parts of these with word-level engines or abstractions, but simulation with reference models and constrained random stimulus is usually more productive.
- System-level scenarios involve software, multiple agents, operating systems, long boot flows or real-time peripherals.
- The design depends on large memories, external DRAM models, analog behaviour or real-number models.
- Throughput, latency under realistic traffic, power and performance need measurement, which simulation and emulation provide directly.
- Deadlines require coverage of a broad feature set where formal proof effort per property is high relative to a small directed test suite.

In practice, the best flows use formal for control proofs and corner cases, simulation for datapath and system scenarios, emulation for software bring-up, and equivalence checking for every RTL-to-netlist handoff. Formal proof coverage and simulation coverage should be reported together in signoff, with each stating what the other does not cover.

### Limits to state honestly

- **Assumption dependence.** Every proof is conditional on its assumptions; review them as carefully as RTL.
- **Property correctness.** Formal proves the property as written, not the property you meant.
- **Bounded evidence.** If a result is bounded, report the bound and never call it a proof in the verification plan.
- **Abstraction and blackboxes.** An abstraction changes the model; proofs on abstracted models cover the abstraction, not necessarily the full RTL.
- **Scalability.** State explosion still wins on large configurations, wide datapaths, deep pipelines and large memories; parameter reduction and decomposition are engineering work, not free.
- **X and four-state semantics.** Two-state proof engines and four-state simulation can disagree about X behaviour; use dedicated X-verification when X matters.
- **Undecidability and inconclusiveness.** Some runs will never conclude; the honest answer is "inconclusive" or "bounded to depth N", documented with next steps.

## Common beginner mistakes

1. **Assuming internal DUT signals to force convergence.** What people do: add \`assume property (dut.state != BAD)\` or assume an internal invariant that "must be true". Why it breaks: the assumption removes exactly the states where the design might violate the invariant, so the engine proves the property on a subset of an already-wrong design. Fix: assume only on environment signals, or prove the invariant as an assertion first and only then reuse it as a documented lemma.

2. **Forgetting reset and initial-state constraints.** What people do: let \`rst_n\` float free and write properties without \`disable iff\`, then wonder why every proof fails at cycle 0. Why it breaks: formal starts from arbitrary state and treats reset as a free input unless constrained; properties evaluate before reset has taken effect. Fix: model reset explicitly (initial reset pulse, release, optional mid-run resets), guard functional properties with \`disable iff (!rst_n)\`, and guard first-cycle history properly.

3. **Using \`$past\`, \`$rose\`, \`$stable\` or \`$changed\` before a valid history exists.** What people do: write \`$rose(valid) |-> ...\` at the first cycle and get spurious counterexamples. Why it breaks: \`$past\` returns the default value (X for four-state types) when there are not enough prior ticks, so the expression behaves unpredictably at time 0 and after reset. Fix: add an \`f_past_valid\` flag and guard properties with \`f_past_valid && ...\`, or arrange reset so properties are disabled until history exists.

4. **Over-constraining the environment until the design matches a toy world.** What people do: add assumption after assumption to silence counterexamples until every assertion proves in seconds. Why it breaks: each assumption removes legal behaviours; eventually covers go unreachable and the proofs say nothing about the real bus, software or subsystem. Fix: every assumption must trace to a protocol rule or interface contract; add covers that show legal stimulus still reaches meaningful states; review the assumption list with the designer.

5. **Using \`assume\` where \`assert\` is meant.** What people do: write \`assume property\` for a DUT output or for an internal design requirement because the proof goes through. Why it breaks: assumptions on DUT outputs or internals remove the obligation to verify them and can make the environment inconsistent with the real design. Fix: assume only environment conditions; every DUT guarantee must be an \`assert property\` (or a proven lemma).

6. **Ignoring covers and vacuity.** What people do: celebrate "all assertions proven" without checking that any antecedent or scenario was reached. Why it breaks: an implication whose antecedent never occurs is vacuously true; proofs can be vacuous because of over-constraint or dead logic. Fix: add covers for non-trivial antecedents and key scenarios, read the tool's vacuity report, and never count a vacuous proof as verification progress.

7. **Treating a bounded result as a proof.** What people do: run BMC to depth 20, see no counterexample, and mark the property "proven". Why it breaks: BMC only shows no bug within the bound; deeper bugs and liveness failures are invisible, and the next RTL change can shift the depth at which the bug appears. Fix: keep running unbounded engines, record the bound honestly, and use waivers only when justified.

8. **Mixing up overlapped and non-overlapped implication.** What people do: write \`req |-> ack\` when the protocol allows an acknowledge at least one cycle later, or \`req |=> ack\` when the acknowledge is allowed in the same cycle. Why it breaks: one cycle of off-by-one creates either false counterexamples or a property that silently checks the wrong cycle. Fix: draw the timing diagram, check with a known-good simulation trace, and for multi-cycle checks use explicit bounded delays such as \`##[1:4]\`.

9. **Writing unbounded liveness without fairness, or with fake fairness.** What people do: assert \`req |-> s_eventually ack\` with no environment assumptions, or assume "grant always happens" to make it pass. Why it breaks: without fairness the environment can withhold the enable forever (a legitimate lasso counterexample); with over-strong fairness the proof can hide a deadlock in the DUT. Fix: model the environment's real progress guarantees as fairness assumptions, prove progress relative to them, and cover the scenarios that show the environment is not artificially constrained.

10. **Putting simulation-only constructs in the formal cone.** What people do: instantiate a scoreboard class, dynamic queue, delay, DPI call or testbench agent inside the formal harness. Why it breaks: formal tools support a synthesizable subset; unsupported constructs cause compile errors or are abstracted silently, so the model is not what you think. Fix: keep the formal harness static and synthesizable, use fixed-size reference arrays, free inputs and assertions, and move testbench logic to simulation.

11. **Chasing engine settings instead of understanding the property.** What people do: cycle through engines, seeds and timeouts until one returns "proven", without reviewing assumptions or the cone of influence. Why it breaks: accidental proofs on over-constrained or abstracted models give false confidence, and the team never learns why a property was hard. Fix: understand the state space and the reason for inconclusiveness, add helper invariants or decompose, and record which engine proved what under which assumptions.

12. **Skipping mutation testing.** What people do: finish when the tool prints green, without ever checking whether the properties can catch bugs. Why it breaks: a suite can prove everything and still miss the real failure modes, especially when properties are vacuous or describe only easy cases. Fix: inject a handful of realistic mutations (including the bugs you care most about), confirm each is caught with covers still reachable, and strengthen the property suite where mutants survive.

## Practice exercises

Work these in a formal tool if you can; the value is in running the engines and reading the real results. Each exercise gives a hint before the worked solution.

### Exercise 1: A vacuous proof and a misleading cover

A colleague's harness contains the following three items:

~~~systemverilog
assume property (@(posedge clk) !mode);
assert property (@(posedge clk) mode |-> ##[1:2] done);
cover  property (@(posedge clk) done);
~~~

The tool reports the assertion as proven and the cover as reached. Answer: (a) What evidence does the proof provide about the design's behaviour when \`mode\` is 1? (b) Does the reached cover for \`done\` show that \`mode == 1\` is reachable? (c) Describe how you would investigate and what you would put in the property list for both outcomes (mode 1 is a real requirement versus mode 1 is tied off in this configuration).

**Hint:** Look for an antecedent that can never match and a cover that does not mention the missing antecedent.

**Worked solution:** (a) None. The assumption \`!mode\` holds at every clock, so the antecedent \`mode\` never matches and the implication passes vacuously for every trace. The assertion proves nothing about behaviour when \`mode\` is 1. (b) No. \`done\` can be reached through the \`mode == 0\` path; the cover does not demonstrate that the antecedent scenario is reachable. (c) Add a cover for the antecedent, for example \`cover property (@(posedge clk) mode && ##[1:2] done)\` or simply a cover of \`mode\`. If the cover is unreachable under the assumption, the assumption blocks the scenario. Then decide: if \`mode == 1\` is a real requirement, remove or relax the assumption (or drive the tied-off mode from a parameter) and rerun; the assertion may now fail with a trace showing \`mode\` high without \`done\` within two cycles, which is a genuine RTL bug or a real design gap. If \`mode\` is genuinely tied off in this configuration, record that restriction as a configuration note, delete the now meaningless \`mode\` implication, and replace it with properties of the behaviour that is actually implemented, plus a cover showing the implemented mode is exercised. In both cases the property list should show the vacuous proof was found and resolved, not counted as verification.

### Exercise 2: Valid/ready source and sink

A streaming source block has \`valid\`, \`ready\` and \`data[31:0]\` interfaces. The source specification says: once \`valid\` is asserted, keep \`valid\` and \`data\` unchanged until a cycle in which \`ready\` is high; a transfer occurs when \`valid && ready\`. The sink contract says: once \`valid\` is observed high, the sink asserts \`ready\` within eight cycles. Write the environment assumption, the source assertions, and two covers that prove both a normal transfer and a back-pressured transfer are reachable. State which properties are safety properties and whether any are fairness or liveness.

**Hint:** The source holds valid until accepted, so the sink's bounded-\`ready\` guarantee implies the acceptance property. Use \`$stable\` for the payload and a bounded delay for the eight-cycle guarantee.

**Worked solution:**

~~~systemverilog
// Environment contract: the sink accepts within 8 cycles of valid being high
env_sink_bounded: assume property (@(posedge clk) disable iff (!rst_n)
  valid |-> ##[1:8] ready);

// Source must hold valid while stalled
a_src_hold_valid: assert property (@(posedge clk) disable iff (!rst_n)
  valid && !ready |=> valid);

// Source must hold the payload stable while stalled
a_src_hold_data: assert property (@(posedge clk) disable iff (!rst_n)
  valid && !ready |=> $stable(data));

// Derived progress: an offered transfer is accepted within 8 cycles
a_transfer_within_8: assert property (@(posedge clk) disable iff (!rst_n)
  valid |-> ##[1:8] (valid && ready));

// Control signals never unknown after reset
a_ctrl_known: assert property (@(posedge clk) disable iff (!rst_n)
  !$isunknown({valid, ready}));

// Covers: normal transfer and a stalled transfer both occur
c_transfer: cover property (@(posedge clk) disable iff (!rst_n) valid && ready);
c_stall_then_accept: cover property (@(posedge clk) disable iff (!rst_n)
  valid && !ready ##1 valid && !ready ##1 valid && ready);
~~~

All four assertions and the environment assumption are bounded-window safety properties: every one has a finite window (\`|=>\` is one cycle, \`##[1:8]\` is eight cycles), so a violation appears in a finite trace and safety engines handle them. None is an unbounded liveness property, and no \`s_eventually\` fairness is needed because the sink contract itself supplies the bounded response. \`a_transfer_within_8\` follows from \`a_src_hold_valid\` and \`env_sink_bounded\`: if \`ready\` arrives within eight cycles, \`valid\` is still high then, so \`valid && ready\` holds in that cycle. \`c_stall_then_accept\` confirms the sink can legally withhold \`ready\` for two cycles and then accept, which shows the environment is not over-constrained to grant immediately.

### Exercise 3: Interpreting an engine report

A block's first formal run produces the following results:

| Item | Kind | Tool result |
|---|---|---|
| A | Assertion: at most one grant per cycle | Proven |
| B | Assertion: a request is granted within 8 cycles | Bounded to depth 30, no counterexample |
| C | Assertion: no write reaches a protected register when locked | Falsified, trace length 6 |
| D | Cover: two requesters active together | Reached |
| E | Cover: state encoding 3'b111 is visited | Unreachable (proven) |
| F | Assertion: a valid request is eventually acknowledged | Proven, flagged vacuous |
| G | Environment assumption: master holds request until acknowledged | No inconsistency warning |

For each item, state whether it can be signed off, debugged, or must be reworked, and describe the next concrete action.

**Hint:** Separate "proven", "bounded", "falsified", "reached", "unreachable" and "vacuous"; then check assumptions and covers before accepting anything.

**Worked solution:**

- **A (proven):** can be signed off only after confirming the property is non-vacuous and the assumptions are reviewed. It is not an implication with an unreachable antecedent (it is a pure invariant), and cover D confirms contention is reachable, so A is meaningful evidence. Record it.
- **B (bounded to 30):** cannot be signed off as proven. Next actions: try unbounded engines (PDR or k-induction) on the single property, check whether helper invariants (for example pointer or credit-count relations) make it inductive, verify the eight-cycle bound matches the specification, and if it remains bounded, record the bound and request a waiver with compensating evidence.
- **C (falsified at length 6):** triage the six-cycle counterexample. Check first whether the lock and write signals are legal under the assumptions (maybe the master can write during reset or while locked due to a missing environment rule), then whether the property samples the lock at the right cycle, and finally whether the RTL actually allows the write. If it is a real RTL bug, fix and rerun; keep the trace as a directed simulation test.
- **D (reached):** good news; inspect the witness to confirm it shows two legitimate concurrent requests and is not an artefact of illegal input values. Record it as non-vacuity evidence for the arbitration properties.
- **E (unreachable, proven):** investigate the FSM's legal encodings and the assumptions. If \`3'b111\` is an invalid encoding that the design never enters, proven unreachability is a useful result and can justify excluding it from simulation coverage. If the state should be reachable according to the specification, the unreachable proof reveals either an RTL bug (the transition into it is broken) or an over-constraint in the assumptions; find out which before closing.
- **F (vacuous):** not acceptable as evidence. The implication's antecedent never matches under the current assumptions (or the property is ill-formed). Restore the environment fairness or request-generation conditions needed to reach the antecedent, add a cover for the antecedent, and rerun until the proof is non-vacuous or the scenario is shown impossible and documented.
- **G (no inconsistency warning):** an absence of warnings only means the assumptions are not self-contradictory, not that they match reality. Review the assumption against the bus protocol specification, and make sure covers show that both held-request and granted scenarios occur.

### Exercise 4: Converging a hard FIFO proof

A 16-deep, 32-bit synchronous FIFO has count, flags and pointer logic. The \`count <= DEPTH\` and flag-consistency assertions prove instantly, but the end-to-end data-integrity assertion (pushed data appears in order at the output) runs inconclusive for 30 minutes. There are no helper invariants, no covers, and the run uses a single default engine. List six concrete actions in priority order, and explain what each is expected to achieve.

**Hint:** Think about state-space size, missing invariants, how data integrity is expressed, which scenarios you need to make reachable, and how engines differ.

**Worked solution:** A sensible priority order is:

1. **Add covers for the key scenarios and check vacuity.** Add covers for filling to full, draining to empty, simultaneous push and pop at full and at empty boundaries, pointer wrap, and at least one data-consuming sequence. If any cover is unreachable, the assumptions are over-constrained and data integrity may be vacuous or impossible to establish for the intended scenarios. Fixing assumptions comes first because it changes every later step.
2. **Reduce to representative parameters.** Run \`DEPTH = 4\` and \`DATA_W = 8\` first. Include a non-power-of-two depth if the architecture supports it (for example depth 3 or 5) to expose pointer-wrap and comparison bugs that power-of-two depths can hide. Small depths usually converge quickly; once the property and invariants are understood, try the next larger size.
3. **Prove helper invariants first.** Add assertions that relate pointers and occupancy (for example write pointer minus read pointer equals \`count\` modulo the pointer wrap, occupancy never exceeds \`DEPTH\`, full implies pointers equal and flag set, empty implies pointers equal and flag clear, and pointers stay in their legal range). Prove those before the data-integrity property and reuse them as lemmas.
4. **Add a small static reference model in the harness.** Drive a fixed-size shift-register array using the same accepted push and pop events (the synthesizable subset, no queues), and compare the DUT's output with the head of the reference model whenever the FIFO is not empty. This turns a monolithic end-to-end property into a local equivalence that inductive engines can converge on.
5. **Decompose and case-split the integrity obligation.** Prove the reference model matches \`dout\` for each occupancy region (empty, one entry, partially full, full) and for each push/pop combination, instead of a single property spanning arbitrary sequences. Smaller properties have smaller cones of influence and give readable counterexamples.
6. **Use the right engines and record bounded results honestly.** Run PDR and k-induction for the safety properties; use BMC to hunt for short counterexamples; give liveness or fairness properties their own run. If a property remains inconclusive, increase size only after the small configuration converges, and if a bounded result must be accepted temporarily, record the exact depth, configuration and compensating simulation evidence.

Two actions to avoid: adding internal assumptions about pointers or occupancy (that hides the very bugs you want to find), and constraining data to a few constants (it weakens data integrity to a handful of test values rather than a proof for all values).

### Exercise 5: A formal plan for a locked CSR block

An APB control/status register block has 64 32-bit registers. The specification requires: correct reset value for every field; access policies including RW, RO and W1C fields; a lock bit that, once set, blocks writes to a protected range until the next reset; unmapped addresses return an error response; and a \`ready\` response within a bounded number of cycles. List the formal properties and apps you would include, the assumptions you would need, the covers that show the plan is not vacuous, and which parts you would hand to simulation instead.

**Hint:** Think about what scales structurally (address decode, reset values, access policies, lock blocking) versus what needs sequential reasoning.

**Worked solution:** The plan combines a formal app with a small FPV harness.

- **Apps:** run register/CSR verification from the register description to generate checks for reset values, field access policies, address decode, alias detection between the 64 registers and unmapped address responses. Run connectivity checking between the APB interface and the register block ports if the integration adds wiring. X-propagation analysis on the reset and lock state is useful if the lock bit influences control paths.
- **FPV properties:** a lock assertion that while lock is set, no write to the protected range changes any protected register regardless of APB traffic (all addresses and all legal sequences); a lock persistence assertion (lock stays set until reset); a persistence/atomicity property for W1C fields (writing 0 leaves a set sticky bit set, writing 1 clears it); bounded response for APB access completion under the slave's specified latency; and protocol assertions on the APB interface.
- **Assumptions:** legal APB master behaviour (setup/access sequencing, stable address and control during the access phase, valid byte strobes), reset model (power-on reset, optional mid-run reset that releases the lock), and the address map configuration (which addresses are mapped, which are reserved). No assumptions about internal lock state or protected register contents.
- **Covers:** lock set at least once and a subsequent blocked write attempted; a W1C bit set and then cleared by writing 1; a write of 0 leaving it set; an unmapped address access producing an error; a mapped access reaching \`ready\`; and both locked and unlocked states observed. Covers confirm the lock scenario and error path are reachable rather than vacuous.
- **Simulation:** software-driven register programming sequences, interrupt generation and behaviour across multiple clock/reset scenarios, system-level bus fabric interactions with other masters, and stress traffic across the APB bridge if the block is integrated into a larger interconnect. Simulation also covers register sequences that depend on real firmware flows; formal proves the access-control and policy rules for all sequences instead.

## Summary

- Formal verification reasons mathematically over all legal input sequences and all time, either proving a property under stated assumptions or producing a counterexample trace; it is static and complementary to simulation.
- Safety properties are refuted by finite traces; liveness properties require infinite lasso counterexamples and rely on fairness assumptions; bounded response (\`##[1:N]\`) is a safety property and should be preferred when the specification gives a latency bound.
- \`assert property\` is a proof obligation, \`assume property\` constrains the environment (and is checked in simulation), \`cover property\` asks reachability, and \`restrict property\` constrains formal without being checked in simulation. Assume only on the environment, never on DUT internals unless the invariant was first proven as a lemma.
- A formal harness supplies free inputs, explicit clock and reset modelling, initial-state constraints, protocol assumptions, assertions and covers; \`f_past_valid\` guards \`$past\`/\`$rose\`/\`$stable\` at the start of time; \`bind\` attaches reusable checkers to unmodified RTL.
- Vacuity and over-constraint are the main ways formal "passes" while proving nothing. Every non-trivial antecedent needs a reachable cover, and every assumption needs a justification plus evidence that it does not exclude required behaviour.
- Engines differ: BMC finds bounded counterexamples, k-induction and PDR/IC3 deliver unbounded safety proofs, abstraction and word-level solving help with deeper or wider logic, and liveness and cover engines answer their own questions. Never report a bounded result as proven.
- Convergence is engineering: reduce parameters, prove helper invariants, decompose and case-split, add a small static reference model, use symbolic data, blackbox or abstract irrelevant logic, prefer bounded response, use cut points with proven contracts, and choose the right engine per property.
- Counterexample triage asks whether the trace is legal, the harness right, the property right and the RTL right; mutation testing (bug injection) measures whether the property suite actually catches realistic faults.
- Formal apps — connectivity, register/CSR verification, X-propagation, security/access control, deadlock analysis, sequential equivalence, structural CDC/RDC and formal coverage — deliver leverage on targeted questions and belong in the verification plan alongside FPV.
- Signoff needs unbounded proofs, reached or proven-unreachable covers, reviewed assumptions, killed mutants, honest handling of bounded and inconclusive results through explicit waivers, and regression tracking of proof stability.

## Interview questions & answers

**Q1. What is formal verification and how does it differ from simulation?** **A:** Formal verification uses mathematical models and reasoning to prove or disprove properties for all legal input sequences and all time, without executing stimulus. Simulation executes a finite sample of input sequences and checks runtime behaviour. A formal proof covers all traces allowed by its assumptions and model, but is only as good as those assumptions and properties; simulation scales to datapaths and system scenarios where formal struggles.

**Q2. What is the difference between \`assert property\`, \`assume property\`, \`cover property\` and \`restrict property\`?** **A:** \`assert property\` is a requirement that must hold on every trace; in formal the engine proves it or returns a counterexample, and in simulation it is checked at runtime. \`assume property\` constrains the environment; in formal it restricts considered traces and is not a proof obligation, while in simulation it is checked and a violation is reported. \`cover property\` asks whether the property can ever be satisfied; it records hits in simulation and performs reachability in formal, returning a witness or unreachable. \`restrict property\` has the same trace-filtering role as an assumption in formal but is not verified in simulation and has no action block.

**Q3. What is vacuous success in formal verification and how do you detect and prevent it?** **A:** An implication \`a |-> b\` or \`a |=> b\` is vacuously satisfied when the antecedent \`a\` never matches. The assertion passes without ever testing \`b\`, so a vacuous proof provides no evidence about the consequent behaviour. Tools detect it through vacuity analysis, and engineers detect it with cover properties on the antecedent and key scenarios. Prevent it by adding covers for every non-trivial antecedent, reviewing the vacuity report, and removing or fixing assumptions or antecedents that block the scenario. If an antecedent is genuinely unreachable by design, document it and replace the property with one that describes the behaviour actually implemented.

**Q4. Explain bounded model checking, k-induction and PDR/IC3. What does a bounded result mean?** **A:** BMC unrolls the transition relation up to depth k and uses a SAT/SMT solver to search for a violation within k cycles; a counterexample is definite, but no counterexample only means "no bug up to depth k". k-induction adds an inductive step: if the property holds for k consecutive states of an arbitrary trace, it must hold in the next state; when both the base case and the step hold, the property is proven for all reachable states. PDR/IC3 maintains over-approximations of reachable states in a sequence of frames and either finds a counterexample or converges on an inductive invariant that proves the safety property. A bounded result is not a proof; longer traces or liveness failures may still exist, so record the bound honestly and keep trying unbounded engines or waivers.

**Q5. Why is it dangerous to assume internal DUT signals, and when is using an internal signal as an assumption acceptable?** **A:** An assumption on an internal signal removes from consideration every trace where that signal differs from the assumption, including traces where the design is buggy; the engine then proves properties only on a restricted subset of an already-incorrect design. Assumptions belong on primary inputs, interface contracts, clocks, resets and fairness conditions. The acceptable use of an internal invariant as an assumption is when the invariant has first been proved as an assertion (a lemma) and is then reused to help other proofs converge; even then, document the dependency and avoid circular reasoning.

**Q6. How do you model reset and initial state in a formal harness?** **A:** Formal engines start from an arbitrary initial state unless constrained. The usual pattern is to track whether the first clock edge has occurred (\`f_past_valid\` initialised to 0 and set to 1 on the first posedge), assume reset is asserted at the first edge, assume it is released and stays high afterwards (or model mid-run resets if the specification allows them), and guard functional properties with \`disable iff (!rst_n)\`. Register initialisers or tool reset commands can constrain initial state where supported. Past-value functions such as \`$past\`, \`$rose\`, \`$stable\` and \`$fell\` return default values before enough history exists, so they need a past-valid guard or reset guards. Also remember that registers without reset values stay arbitrary until written.

**Q7. What is a fairness assumption, and when do you need one?** **A:** A fairness assumption constrains infinite behaviour: for example, \`assume property (@(posedge clk) s_eventually ready)\` evaluated at every clock requires \`ready\` to occur infinitely often, not just once. Fairness is needed for liveness properties such as \`req |-> s_eventually ack\`, because otherwise an infinite trace in which the environment withholds \`ready\` forever is legal and the liveness property is correctly falsified. Fairness assumptions must reflect guarantees the real environment provides; assumptions that are stronger than reality can hide deadlocks and starvation in the design. Bounded progress properties (\`##[1:N]\`) avoid unbounded fairness machinery when the specification supplies a latency bound.

**Q8. Walk through how you debug a counterexample.** **A:** Replay and minimise the trace. Check whether it starts from a legal reset and uses only input behaviour allowed by the specification; if not, a protocol assumption is missing (under-constraint). Check the harness for wiring, parameter, clock or reset mistakes. Check the property for timing errors such as overlapped versus non-overlapped implication, sampled-value issues, \`$past\` at time 0, wrong bits or missing \`disable iff\`. If all of those are right, compare the trace against the specification: the earliest cycle where RTL behaviour diverges is the real bug. Fix the root cause, rerun all assertions and covers to check for new vacuity or unreachability, and keep the trace as a directed simulation test.

**Q9. A proof will not converge. What techniques would you apply?** **A:** Confirm whether the property is true with a shallow BMC run; check the cone of influence and reduce it; reduce parameters (depth, data width, address width) while keeping representative corner cases; prove helper invariants (lemmas) in dependency order; decompose monolithic properties and case-split by state; add a small static reference or ghost model in the harness; use symbolic data instead of enumerating constants; replace unbounded liveness with bounded response if the specification allows; blackbox or abstract irrelevant datapath blocks with documented contracts; use cut points with proven assume-guarantee contracts; and try different engine families (PDR, k-induction, word-level solving). Never add unproven internal assumptions as a shortcut.

**Q10. What are formal apps, and how does sequential equivalence checking differ from FPV?** **A:** Formal apps are targeted flows that answer one well-defined question with little or no hand-written property effort: connectivity checking against a connection specification, register/CSR verification against a register description, X-propagation and reset verification, security/access-control proofs, deadlock and liveness analysis, formal coverage or unreachability analysis, and structural CDC/RDC checks. FPV proves properties of a design against its specification, so it can find functional bugs; you must write and review properties and assumptions. Sequential equivalence checking proves that two models (golden RTL and a revised RTL, or RTL and a gate-level netlist) produce identical observable behaviour on every cycle, including under retiming, clock gating or state re-encoding. SEC proves the two models agree, not that either is correct with respect to the specification.

**Q11. What evidence do you expect before signing off a block verified with formal?** **A:** A reviewed property list tracing properties to requirements; unbounded proofs for all assertions (or explicit, justified, time-limited waivers with bounds and compensating evidence); every cover reached with a meaningful witness or proven unreachable with a documented reason; no unexplained vacuous proofs; environment assumptions reviewed against protocol and interface contracts with covers showing they do not exclude required behaviour; mutation results showing realistic injected bugs are detected; and regression results from the exact RTL revision, recording engine, runtime, bound and tool version. Bounded results are labelled bounded, never proven, and proof stability is tracked across revisions.

**Q12. When would you not use formal, and what are formal's main limitations?** **A:** Formal is usually a poor fit for wide datapath arithmetic (multipliers, dividers, floating point, cryptography), large memories and deep pipelines, software-, firmware- and OS-driven system scenarios, analog or real-number behaviour, and performance or throughput validation; simulation, emulation and static structural tools are better there. Formal's main limitations are scalability (state explosion grows with state bits), dependence on assumptions (garbage assumptions produce meaningless proofs), dependence on the quality of properties (a proven wrong property is dangerous), difficulty of liveness proofs, X/four-state modelling differences between tools, and the possibility of inconclusive results. Formal complements simulation; it does not replace it.

## References

- IEEE Std 1800-2017, *IEEE Standard for SystemVerilog — Unified Hardware Design, Specification, and Verification Language*, Clause 16 (Assertions) — concurrently checked properties, sequences, local variables, \`assert\`, \`assume\`, \`cover\` and \`restrict\`, and sampled value functions.
- E. Seligman, T. Schubert and M. K. Kumar, *Formal Verification: An Essential Toolkit for Modern VLSI Design*, 2nd ed., Morgan Kaufmann — practical methodology for FPV, engines, convergence, formal apps and signoff with both commercial and open-source flows.
- B. Cohen, S. Venkataramanan, A. Kumari and L. Piper, *SystemVerilog Assertions Handbook ... for Dynamic and Formal Verification*, 3rd ed., VhdlCohen Publishing — SVA coding patterns for assertion-based and formal verification.
- SymbiYosys Documentation, YosysHQ — open-source formal front-end over Yosys with \`smtbmc\`, BMC, k-induction, PDR and cover modes; available at https://symbiyosys.readthedocs.io/.
- Verification Academy, Formal Verification courses and resources, https://verificationacademy.com/ — methodology-oriented training on formal property verification, formal apps and signoff.
`,
    academic: {
      "prerequisites": [
        "assertions-sva",
        "interfaces-clocking-blocks",
        "verification-planning-signoff"
      ],
      "outcomes": [
        "Explain how formal property verification differs from simulation, how model checking differs from equivalence checking, and what a proof guarantees relative to assumptions, properties and abstractions",
        "Build a formal harness with free inputs, clock and reset modelling, initial-state constraints, protocol assumptions, assertions and covers",
        "Classify properties as safety, bounded response, liveness or reachability and write each correctly in SVA including local variables and fairness assumptions",
        "Apply assert, assume, cover and restrict correctly and distinguish their behaviour in formal and in simulation",
        "Analyse vacuity, over-constraint and unreachable covers and repair harnesses where proofs pass without exercising the design",
        "Compare BMC, k-induction, PDR/IC3, abstraction refinement, word-level and liveness engines and interpret proven, falsified, bounded, inconclusive, covered and unreachable results",
        "Apply convergence techniques such as parameter reduction, helper invariants, case splitting, reference models, symbolic data, bounded response and assume-guarantee decomposition",
        "Debug counterexamples by triaging RTL bugs, missing assumptions, over-constraints, property errors and harness errors, and mutation-test properties with injected faults",
        "Integrate formal apps such as connectivity, CSR verification, X-propagation, security, deadlock analysis and sequential equivalence checking into a verification plan",
        "Evaluate formal evidence for signoff including proof status, cover reachability, assumption review, waivers and regression proof stability"
      ],
      "glossary": [
        {
          "term": "Formal property verification (FPV)",
          "definition": "The use of formal engines with an RTL model, a harness and SVA properties to prove properties for all legal traces or return counterexamples."
        },
        {
          "term": "Formal harness",
          "definition": "The static synthesizable top wrapper around the DUT that models clock and reset, exposes free inputs, states environment assumptions and contains or binds assertions and covers."
        },
        {
          "term": "Safety property",
          "definition": "A property that something bad never happens; it is falsified by a finite trace and forms the core of invariant and bounded-response checks."
        },
        {
          "term": "Liveness property",
          "definition": "A property that something good eventually happens; it requires infinite traces for refutation and depends on fairness assumptions about the environment."
        },
        {
          "term": "Fairness assumption",
          "definition": "An assumption about infinite behaviour, often written with s_eventually at every clock, guaranteeing that the environment provides required events infinitely often so liveness can be proved."
        },
        {
          "term": "Vacuity",
          "definition": "A vacuous success occurs when an implication property passes because its antecedent never matches; the proof checks nothing about the consequent and must not be counted as evidence."
        },
        {
          "term": "Over-constraint",
          "definition": "A harness condition in which assumptions forbid legal behaviours, making covers unreachable and proofs vacuous or irrelevant to the real environment."
        },
        {
          "term": "Counterexample",
          "definition": "A concrete trace from a legal initial state, allowed by the assumptions, that violates an assertion; liveness counterexamples are infinite traces shown as lassos."
        },
        {
          "term": "Bounded model checking (BMC)",
          "definition": "An engine technique that unrolls the design up to a depth k and searches for violations within k cycles; no violation is only a bounded result, not a proof."
        },
        {
          "term": "k-Induction",
          "definition": "A proof technique combining a base case (no violation within k steps) with an inductive step over k consecutive states; helper invariants are often needed to make it succeed."
        },
        {
          "term": "PDR / IC3",
          "definition": "Property-directed reachability, an engine family that maintains over-approximations of reachable states and either finds a counterexample or converges on an inductive invariant proving a safety property."
        },
        {
          "term": "Helper invariant",
          "definition": "An auxiliary property about reachable states, proved as its own assertion and then reused as a lemma to help k-induction or PDR converge on harder properties."
        },
        {
          "term": "Reference model",
          "definition": "A small static behavioral model in the formal harness, driven by the same accepted inputs as the DUT, against which DUT outputs are asserted, commonly used for FIFO data integrity."
        },
        {
          "term": "Restrict property",
          "definition": "A concurrent assertion directive that constrains formal analysis like an assumption but is not verified in simulation and has no action block."
        },
        {
          "term": "Mutation testing",
          "definition": "Injecting realistic faults into RTL to confirm that the property suite detects them; surviving mutants reveal gaps or vacuity in properties and covers."
        }
      ],
      "quiz": [
        {
          "id": "formal-verification-q1",
          "type": "mcq",
          "difficulty": "beginner",
          "question": "A formal engine reports a safety property as proven. Which statement best describes what that result establishes?",
          "options": [
            "The property holds for every possible environment, including environments excluded by the harness assumptions",
            "The property holds for every execution allowed by the harness model and its assumptions, which still need review for over-constraint and vacuity",
            "The property has been checked for a large number of simulated cycles without failure",
            "The DUT contains no bugs in any part of the design"
          ],
          "answer": 1,
          "explanation": "A proof is relative to the harness model, the assumptions and the property itself. It covers all traces allowed by those assumptions, so over-constraint, vacuity, property correctness and abstraction must still be reviewed."
        },
        {
          "id": "formal-verification-q2",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "A bounded model check at depth 20 reports no counterexample for an assertion. What has been established?",
          "options": [
            "The property is proven for all time",
            "No violation exists within the first 20 cycles from the initial state under the assumptions; deeper violations are still possible",
            "All cover properties are unreachable",
            "The property is vacuous"
          ],
          "answer": 1,
          "explanation": "BMC only searches traces up to the requested depth. A clean result at depth 20 is a bounded result, not an unbounded proof; a bug at cycle 21 or a liveness failure would not appear."
        },
        {
          "id": "formal-verification-q3",
          "type": "mcq",
          "difficulty": "intermediate",
          "question": "Which assumption is appropriate in a formal proof?",
          "options": [
            "Assume the DUT's internal FIFO occupancy never exceeds DEPTH to help convergence",
            "Assume the bus master keeps req asserted until ack as the protocol requires, and add a cover confirming requests still occur",
            "Assume the DUT error output is always zero so error properties prove",
            "Assume all DUT outputs equal their expected values"
          ],
          "answer": 1,
          "explanation": "Assumptions belong on the environment: protocol rules on inputs, clock/reset conditions and fairness. Assuming internal DUT state or DUT outputs removes the states or obligations that could reveal real bugs. Covers confirm the environment assumption does not exclude all interesting behaviour."
        },
        {
          "id": "formal-verification-q4",
          "type": "true-false",
          "difficulty": "beginner",
          "question": "In simulation, assume property is checked and a violation is reported, while in formal it acts as an environment constraint that is not itself proven.",
          "answer": "True",
          "explanation": "IEEE 1800 specifies that assumed properties are checked in simulation like assertions, whereas in formal analysis they constrain the environment and are hypotheses rather than proof obligations."
        },
        {
          "id": "formal-verification-q5",
          "type": "short",
          "difficulty": "intermediate",
          "question": "What term describes an implication property that is reported proven only because its antecedent never occurs in any legal trace?",
          "answer": "Vacuous success",
          "explanation": "An implication a |-> b is vacuously satisfied when a never matches, so b is never tested. Cover properties for antecedents and the tool's vacuity report are used to detect and prevent it."
        }
      ],
      "labs": [
        {
          "id": "formal-verification-lab1",
          "title": "Formal FIFO: invariants, reference model, covers and mutation testing",
          "prompt": "Write a synchronous FIFO with parameters DEPTH and DATA_W, ports clk, rst_n, push, pop, din, dout, full, empty and count, plus a formal harness. (1) Model reset with f_past_valid, keep inputs free, and add an environment assumption if you assume legal push/pop traffic (or state explicitly that illegal operations are ignored). (2) Prove count <= DEPTH, flag/count consistency, and occupancy update properties for push, pop and simultaneous push/pop. (3) Add and prove helper invariants relating write pointer, read pointer and count, and the full/empty pointer conditions. (4) Add a static shift-register reference model in the harness driven by accepted push/pop events and prove data integrity and ordering (dout equals the head of the reference model whenever not empty). (5) Add covers for full, empty, full-to-empty-to-full and simultaneous push and pop at boundaries. Run with DEPTH=4 and DATA_W=8, then with a non-power-of-two depth such as 3 or 5 if your architecture supports it. Record engine, result (proven or bounded depth) and bound for every assertion. (6) Inject three mutants (count increments on an illegal push when full, pointer advances without count updating, stored data corrupts one bit) and report which property catches each.",
          "expectedOutcome": "All assertions proven unbounded at the small configurations, or bounded results honestly recorded with the convergence steps attempted; all covers reached with witnesses; pointer and count helper invariants proven before the reference-model integrity property; each of the three mutants caught by at least one named assertion while covers remain reachable; a written result table listing property, type, engine, result and bound.",
          "solutionOutline": "Implement the FIFO with a small register file, pointers and an occupancy counter. Build the harness with a single clock input, rst_n constrained by the f_past_valid reset pair, free push/pop/din, and assume properties for legal traffic if used. Write and prove invariants in dependency order: pointer ranges, count equals modular pointer difference, occupancy bounds, flag definitions, and the push/pop updates. Instantiate a static reference array of depth DEPTH in the harness, shift on pop and insert on accepted push using the same count update rules, and assert dout equals the head entry when not empty. Add cover properties for the listed scenarios and confirm witnesses. Run with a PDR/k-induction-capable engine; if inconclusive, reduce DEPTH/DATA_W and re-run before increasing. Inject the mutants one at a time, rerun, and record the failing assertion and cover status for each.",
          "rubric": [
            {
              "criterion": "FIFO RTL and formal harness with reset model, free inputs, past-valid guards and explicit traffic assumptions",
              "weight": 20
            },
            {
              "criterion": "Occupancy, flag and pointer/count helper invariants proven in dependency order",
              "weight": 20
            },
            {
              "criterion": "Static reference model and data-integrity/ordering assertions proven with covers reached for full, empty, wrap and simultaneous push/pop",
              "weight": 25
            },
            {
              "criterion": "Honest per-property result table (proven or bounded, engine, bound) at representative configurations including a non-power-of-two depth if supported",
              "weight": 15
            },
            {
              "criterion": "Three mutants injected and each caught by a named assertion with covers still reachable",
              "weight": 20
            }
          ],
          "tool": "Any formal tool (SymbiYosys, VC Formal, JasperGold, Questa Formal)"
        },
        {
          "id": "formal-verification-lab2",
          "title": "Handshake liveness, fairness and counterexample triage",
          "prompt": "Model a valid/ready streaming source block with data[31:0]. The source must hold valid and data stable until accepted. The sink contract guarantees ready within 8 cycles of valid being asserted, and may delay longer when valid is low. Build a formal harness with a reset model. (1) Prove the source stability rules, non-unknown controls, and the bounded acceptance property valid |-> ##[1:8] (valid && ready) under the bounded-sink assumption. (2) Separately, replace the bounded sink contract with a fairness assumption s_eventually ready (evaluated at every clock) and prove the unbounded liveness property valid |-> s_eventually (valid && ready). Run a variant with the fairness assumption removed and obtain the lasso counterexample where ready stays low forever. (3) Create three broken setups and classify each as DUT bug, missing environment assumption, over-constraint or property bug, with a fix: (i) a mutant where valid drops while stalled and no source-hold assertion exists; (ii) a property written with overlapped implication instead of non-overlapped implication for a one-cycle-later stability check; (iii) an over-strong environment assumption that forces ready high every cycle, checked with a cover for a stalled cycle. (4) Produce a property list table with property IDs, type, assumptions, covers, engine and result, and note which results are proven, bounded, vacuous or falsified.",
          "expectedOutcome": "Bounded response proven under the bounded-sink assumption; unbounded liveness proven under fairness and falsified with a clear lasso counterexample when fairness is removed; each of the three broken setups correctly classified with a concrete fix and recorded trace or reasoning; property list complete and honest about proof status and cover reachability.",
          "solutionOutline": "Write a small streaming source or use a behaviourally correct model that holds valid/data until ready. Harness: input clk, rst_n reset pair with f_past_valid, free ready/data inputs, assumptions moving from bounded ready contract to fairness and back for the two experiments. Assert source hold properties and the bounded acceptance property; add covers for transfer, two-cycle stall then accept, and back-to-back transfers. For the liveness experiment, prove valid |-> s_eventually (valid && ready) with the fairness assumption, then remove it and inspect the lasso where ready is always zero. For the three broken setups: (i) regard a valid-drop mutant as an RTL bug caught by the hold assertion; if the setup lacked the assertion, the issue is a missing property, so add a_valid_hold and rerun; (ii) fix overlapped implication a |-> b to non-overlapped a |=> b and verify with a timing diagram; (iii) the ready-always-high assumption makes stall covers unreachable, so relax it to a bounded or fairness assumption and rerun covers. Fill the property table with actual tool output.",
          "rubric": [
            {
              "criterion": "Harness with reset model, free inputs and clearly separated protocol assumptions, bounded sink contract and fairness assumption",
              "weight": 20
            },
            {
              "criterion": "Stability, non-unknown and bounded acceptance properties proven with non-vacuous scene covers",
              "weight": 20
            },
            {
              "criterion": "Unbounded liveness proven with fairness and shown falsified by a lasso when fairness is removed",
              "weight": 25
            },
            {
              "criterion": "Three broken setups correctly classified and fixed with traces or reasoning recorded",
              "weight": 20
            },
            {
              "criterion": "Property list table complete with proof statuses, covers, engines and honest bounded notes",
              "weight": 15
            }
          ],
          "tool": "Any formal tool (SymbiYosys, VC Formal, JasperGold, Questa Formal)"
        }
      ],
      "examples": [
        {
          "id": "formal-verification-ex1",
          "title": "Round-robin arbiter formal harness with reference model, bounded fairness and covers",
          "language": "systemverilog",
          "compileWith": [
            "VC Formal",
            "JasperGold",
            "Questa Formal",
            "SymbiYosys"
          ],
          "runWith": "SymbiYosys sby (mode prove with smtbmc z3, plus mode bmc and mode cover for experiments); any formal tool that accepts SVA",
          "expectedOutput": "All assertions proven unbounded (a_spec_match, a_onehot0, a_gnt_is_req, a_work_conserving, a_idle_no_gnt, a_ptr_after_gnt, a_gnt_within_n) and all three covers reached; mutating the pointer update to stop at the winner makes a_ptr_after_gnt and a_gnt_within_n fail.",
          "notes": "Requires the rr_arbiter RTL from the lesson. The harness reads dut.ptr hierarchically; expose ptr as an output port if your tool does not support hierarchical references inside properties. The bounded fairness property depends on the held-request environment assumption; remove it to see a counterexample demonstrating why the assumption is needed."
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
          "clause": "Clause 16 (Assertions)",
          "kind": "standard"
        },
        {
          "title": "Formal Verification: An Essential Toolkit for Modern VLSI Design",
          "authors": [
            "Erik Seligman",
            "Tom Schubert",
            "M. K. Kumar"
          ],
          "publisher": "Morgan Kaufmann",
          "edition": "2nd",
          "kind": "book"
        },
        {
          "title": "SystemVerilog Assertions Handbook for Dynamic and Formal Verification",
          "authors": [
            "Ben Cohen",
            "Srinivasan Venkataramanan",
            "Ajeetha Kumari",
            "Lisa Piper"
          ],
          "publisher": "VhdlCohen Publishing",
          "edition": "3rd",
          "kind": "book"
        },
        {
          "title": "SymbiYosys Documentation",
          "authors": [
            "YosysHQ"
          ],
          "publisher": "YosysHQ",
          "kind": "tool-docs",
          "url": "https://symbiyosys.readthedocs.io/"
        },
        {
          "title": "Verification Academy - Formal Verification courses and resources",
          "publisher": "Siemens EDA",
          "kind": "course",
          "url": "https://verificationacademy.com/"
        }
      ],
      "sources": [
        {
          "url": "https://ieeexplore.ieee.org/document/8299595",
          "licence": "IEEE 1800-2017 standard (paraphrased, cited only)",
          "accessed": "2026-12-29",
          "usage": "paraphrase"
        },
        {
          "url": "https://symbiyosys.readthedocs.io/",
          "licence": "SymbiYosys documentation (cited only)",
          "accessed": "2026-12-29",
          "usage": "link"
        }
      ],
      "version": "1.0",
      "reviewStatus": "in-review",
      "lastReviewed": "2026-12-29",
      "reviewers": [
        "SiliconVerse DV Curriculum"
      ],
      "tags": [
        "formal-verification",
        "sva",
        "assertion",
        "assume",
        "cover",
        "restrict",
        "model-checking",
        "bounded-model-checking",
        "k-induction",
        "pdr",
        "vacuity",
        "counterexample",
        "formal-apps",
        "signoff"
      ]
    }
  },
];
