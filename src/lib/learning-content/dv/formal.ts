import type { LearningTopic } from '../types';

export const dvFormalTopics: LearningTopic[] = [
  {
    slug: 'formal-verification',
    name: 'Formal Verification',
    difficulty: 'advanced',
    estimatedMinutes: 36,
    summary: 'Prove properties for all inputs and all time: SVA properties, assumptions and covers, the formal harness, BMC vs unbounded proofs, convergence techniques, formal apps and debugging counterexamples.',
    keyConcepts: [
      'assert / assume / cover',
      'formal harness & symbolic inputs',
      'bounded vs unbounded proofs (BMC, k-induction, PDR)',
      'counterexamples & vacuity',
      'liveness & fairness (s_eventually)',
      'invariants & helper lemmas',
      'abstraction & blackboxing',
      'formal apps: connectivity, X-prop, register, security',
    ],
    body: `## Overview

Simulation checks one input sequence from one seed at a time: no matter how many tests you run, you have only sampled a tiny fraction of the possible behaviours. **Formal verification** instead explores **all legal inputs across all time** mathematically. You describe the design's intended behaviour as properties (usually SVA), state what legal environments look like as assumptions, and a formal engine either:

- **proves** the property holds for every reachable state and input sequence (unbounded proof), or
- **refutes** it with a **counterexample** — a concrete trace of inputs from reset that violates the property, which you can replay in a waveform viewer.

If no proof or counterexample is found within the effort limit, the result is **inconclusive** (or a **bounded** result: no failure up to depth N). Formal is strongest on control-dominated logic with subtle corner cases — arbiters, FSMs, FIFOs, protocol handshakes, cache coherency, security/access control and connectivity — and complements simulation, which remains essential for datapaths, software and system-level scenarios.

## Learning objectives

- Explain how formal exploration differs from simulation and when to choose each.
- Write properties with \`assert\`, \`assume\` and \`cover\` and build a formal harness with legal clock/reset constraints.
- Interpret bounded proof, unbounded proof, counterexample and vacuous pass results.
- Write safety and liveness properties using SVA sequences, local variables and \`s_eventually\`.
- Debug counterexamples systematically: DUT bug, missing assumption, wrong property, or over-constraint.
- Apply convergence techniques: helper invariants, case splitting, abstraction, blackboxing and parameter reduction.
- Recognise typical formal applications beyond full proofs: connectivity, X-propagation, register checks and security.

## Simulation vs formal

| Aspect | Simulation | Formal |
|---|---|---|
| Coverage of input space | Sampled (seeds, tests) | **Exhaustive** over all legal inputs |
| Time horizon | Whatever the test runs | All time (unbounded) or bounded depth N |
| Stimulus | Sequences / testbench | Symbolic free inputs constrained by assumptions |
| Evidence | Test passes | Mathematical proof or counterexample trace |
| Effort | Testbench + tests + coverage closure | Properties + assumptions + convergence engineering |
| Hard cases | Long rare sequences, data values | Large datapaths, multipliers, memories, software |
| Debug output | Waveform of failure | Counterexample trace (minimal length) |

A passing simulation proves nothing about untested behaviour; a formal proof proves exactly the property stated on the modelled design — **not** that the property captures the whole spec correctly. Formal and simulation are complementary: formal for corner cases and exhaustive control proofs, simulation for system scenarios, data throughput and software interaction.

## The formal flow

~~~text
   ┌────────────────────────────────────────────────────────────┐
   │ Formal harness / verification top                          │
   │                                                            │
   │  free inputs (symbolic, any value every cycle)             │
   │        │                                                   │
   │        ▼                                                   │
   │     ┌──────┐   outputs    ┌─────────────────────────────┐  │
   │     │ DUT  │ ───────────▶ │ assert  properties (prove)  │  │
   │     └──────┘              │ cover   scenarios (reach?)  │  │
   │        ▲                  │ assume  environment (legal) │  │
   │        │                  └─────────────────────────────┘  │
   │   assumptions on inputs only                               │
   └────────────────────────────────────────────────────────────┘
~~~

1. **Build a harness** — a top module (or \`bind\` files) that instantiates the DUT, connects its inputs to unconstrained signals (the formal tool drives them freely), and supplies the clock/reset model.
2. **Write assumptions** that describe legal inputs and reset behaviour (protocol rules, stability requirements, fairness).
3. **Write assertions** that state what must always hold (safety) and what must eventually happen (liveness).
4. **Write covers** to confirm interesting scenarios are reachable and assumptions are not vacuous.
5. **Run engines** iteratively: look for counterexamples first (BMC), prove (unbounded), close inconclusive results by refining properties/assumptions/abstractions.
6. **Review results**: every proof is accompanied by checked covers; every counterexample is classified (RTL bug, missing assumption, property bug).

## assert, assume, cover

| Directive | Meaning in formal | Meaning in simulation |
|---|---|---|
| \`assert property (p)\` | Must hold in every reachable state — engine proves or returns counterexample | Checked at runtime; failures reported |
| \`assume property (p)\` | Constrains the environment: only traces where \`p\` holds are considered | Treated as an assertion (checked) |
| \`cover property (p)\` | Is there any legal trace where \`p\` is satisfied? | Records hit count |

**The golden rule of assumptions: constrain the environment, never the DUT's internals.** An assumption on an internal DUT signal restricts the DUT's own state space — the engine then only explores states where that signal obeys the assumption, which can mask real bugs and produce vacuous proofs. Assumptions belong on the DUT's **inputs** (and reset/clock conditions). If you need to assume an internal invariant to help convergence, first **prove it as an assertion**, then use it carefully as an assumption (or as a lemma) with a comment linking the proof.

**Vacuity:** \`a |-> b\` succeeds when \`a\` is false. If your assumptions or logic make \`a\` unreachable, the assertion passes without ever testing \`b\`. Formal tools report vacuity for implications; always write a \`cover property\` for each antecedent (or rely on tool vacuity reports) and check covers are reached. Unreachable covers also detect over-constraining assumptions.

## Writing properties

### Safety properties (always hold)

~~~verilog
// One-hot grant
a_gnt_onehot: assert property (@(posedge clk) disable iff (!rst_n) $onehot0(gnt));

// Grant only to a requesting client
a_gnt_req: assert property (@(posedge clk) disable iff (!rst_n)
  gnt[i] |-> req[i]);

// Once valid is asserted it stays high and data stable until ready
a_valid_sticky: assert property (@(posedge clk) disable iff (!rst_n)
  valid && !ready |=> valid && $stable(data));

// Never both full and empty (unless DEPTH == 0)
a_not_full_and_empty: assert property (@(posedge clk) disable iff (!rst_n)
  !(full && empty));
~~~

### Liveness properties (eventually happen)

Liveness properties need a bounded form (\"within N cycles\") whenever possible — they are easier to prove and correspond to real latency requirements:

~~~verilog
// Bounded liveness: a request is granted within 4 cycles
a_gnt_within_4: assert property (@(posedge clk) disable iff (!rst_n)
  req[i] |-> ##[1:4] gnt[i]);

// Unbounded liveness: every request is eventually granted (needs fairness on environment)
a_gnt_eventually: assert property (@(posedge clk) disable iff (!rst_n)
  req[i] |-> s_eventually gnt[i]);
~~~

Unbounded \`s_eventually\` properties require **fairness assumptions** — otherwise a legal environment could hold \`ready\` low forever and the liveness property would (correctly) fail. Example fairness assumption: \`assume property (@(posedge clk) s_eventually ready)\` or \"if valid is held, ready is asserted infinitely often\". Use strong fairness (\`s_eventually\`) for liveness; check that fairness assumptions do not over-constrain safety proofs.

### Sequences and local variables

Sequences describe multi-cycle patterns; local variables capture values and compare them later (formal supports these fully):

~~~verilog
// Data integrity through a FIFO-style pipeline: capture written data and check on read
property p_data_ordering;
  logic [DATA_W-1:0] d;
  @(posedge clk) disable iff (!rst_n)
  (push && !full, d = din) |=> ##[1:$] (pop && !empty && dout == d);
endproperty

// Request-response with captured ID
property p_rsp_matches_req;
  logic [ID_W-1:0] id;
  @(posedge clk) disable iff (!rst_n)
  (req_valid, id = req_id) |-> ##[1:8] (rsp_valid && rsp_id == id);
endproperty
~~~

- Unbounded delays (\`##[1:$]\`) and \`s_eventually\` make proofs harder; prefer bounded windows whenever the specification gives a latency bound.
- Avoid data-width explosion: capture only the bits you compare, or prove data integrity with symbolic data using **local variables** (as above) rather than enumerating values. Formal engines handle symbolic data efficiently when data is only stored and compared, not used as addresses or loop bounds.

## The formal harness

~~~verilog
module arbiter_formal #(parameter int N = 4) (
  input logic clk
);
  logic rst_n;
  logic [N-1:0] req;
  logic [N-1:0] gnt;

  // Free symbolic inputs: the formal tool chooses any value for req each cycle.
  // rst_n is also free unless constrained below.

  arbiter #(.N(N)) dut (
    .clk   (clk),
    .rst_n (rst_n),
    .req   (req),
    .gnt   (gnt)
  );

  // ---- Reset discipline ----
  // rst_n is low at the first clock edge, then released and kept high.
  logic f_past_valid = 0;
  always_ff @(posedge clk) f_past_valid <= 1'b1;

  assume property (@(posedge clk) !f_past_valid |-> !rst_n);
  assume property (@(posedge clk)  f_past_valid |->  rst_n);

  // ---- Environment assumptions (inputs only) ----
  // Example protocol rule: a requester holds req until granted.
  for (genvar i = 0; i < N; i++) begin : g_env
    assume property (@(posedge clk) disable iff (!rst_n)
      req[i] && !gnt[i] |=> req[i]);
  end

  // ---- Safety assertions ----
  a_onehot: assert property (@(posedge clk) disable iff (!rst_n) $onehot0(gnt));
  a_gnt_req: assert property (@(posedge clk) disable iff (!rst_n) (gnt & ~req) == '0);
  a_work_conserving: assert property (@(posedge clk) disable iff (!rst_n)
    (|req) |-> (|gnt));

  // ---- Bounded liveness ----
  a_gnt_bounded: assert property (@(posedge clk) disable iff (!rst_n)
    (|req) |-> ##[1:N] (|gnt));

  // ---- Covers: confirm the assumptions allow interesting scenarios ----
  c_all_req: cover property (@(posedge clk) disable iff (!rst_n) &req);
  c_gnt_after_req: cover property (@(posedge clk) disable iff (!rst_n) !(|gnt) ##1 (|gnt));
endmodule
~~~

- **Clocks**: the formal tool generates the clock or drives the harness clock; always model it explicitly in the harness (\`input clk\` or a generated clock with constraints). Multiple clocks need tool clock declarations.
- **Reset**: model an initial reset and ensure properties use \`disable iff (!rst_n)\` so they don't fire during reset. Common formal reset assumptions: start with \`rst_n == 0\`, hold it for N cycles, then release it and keep it high (or allow later resets if the spec includes them).
- **Past validity**: SVA operators like \`$past\`, \`$rose\`, \`$stable\` are undefined at time 0 (or treat past as X). Guard with a \`f_past_valid\` flag as above to avoid spurious time-0 counterexamples.
- **Initial state**: most engines start from an arbitrary initial state unless constrained; add assumptions that all state is reset when \`!rst_n\` (or start from reset and let the design's reset values propagate) so proofs cover all reachable states.
- **Bind**: for RTL you cannot edit, keep assertions in separate checker modules and attach with \`bind dut arbiter_sva #(.N(N)) u_sva (.*);\`. The formal harness instantiates the DUT; the bound checker comes along automatically.

## Formal engines and result types

| Engine / technique | What it does | Result |
|---|---|---|
| **BMC** (Bounded Model Checking) | Unrolls the design N cycles and searches for a property violation within depth N | Counterexample (depth ≤ N) or \"no failure up to N\" (not a proof) |
| **k-Induction** | Base case (BMC) + inductive step to generalise to all time | Unbounded proof if induction succeeds; otherwise BMC/unknown |
| **PDR / IC3** | Symbolic fixpoint over state sets; learns invariants | Unbounded proof or counterexample |
| **Abstraction / CEGAR** | Abstract hard parts (e.g., replace datapath with free values), refine on spurious counterexamples | Proof/counterexample on abstraction, soundness carefully managed |
| **Cover / reachability** | Searches for a trace satisfying the cover | Witness trace (bounded or unbounded) or proof of unreachability (with unbounded engines) |

Result interpretation:

- **Proven** — the assertion holds for all inputs and all time (under the given assumptions). Review assumptions and check covers to make sure the proof isn't vacuous/over-constrained.
- **Falsified** — a concrete counterexample trace exists. It is real for the modelled assumptions; classify whether the RTL or the property/assumption is wrong.
- **Bounded (depth N)** — no bug found up to N cycles. Useful evidence but not exhaustive; try to close with unbounded engines or report the bound honestly.
- **Inconclusive / unknown** — engine ran out of time/effort. Use convergence techniques or smaller abstractions.
- **Cover unreachable (proven)** — a scenario is impossible under the assumptions; either a design restriction or an over-constraint.

## Debugging counterexamples

1. **Read the trace**: inspect inputs and key internal signals from reset to the failure cycle; identify the first cycle where design behaviour deviates from intent.
2. **Classify the failure**:
   - **RTL bug** — design really violates the spec; report with the trace (save the counterexample waveform/VCD as evidence).
   - **Missing/weak assumption** — the environment drove inputs illegally (e.g., changed \`req\` while stalled, violated a protocol stability rule, reset released too early). Add a precise assumption and re-run.
   - **Wrong property** — property misstates the spec (off-by-one latency, wrong implication style, missing \`disable iff\`), or uses an uninitialised past value at time 0.
   - **Over-constraint discovered via unreachable cover** — an assumption blocks legal behaviour; remove or relax it.
3. **Check vacuity/unreachability after fixes**: ensure antecedents/covers are reachable; a proof that suddenly passes because the antecedent became unreachable is a regression in the formal setup.
4. **Minimise traces**: use the tool's trace-minimisation options; a 3-cycle counterexample is much easier to understand (and report) than a 30-cycle one.

## Convergence techniques

When a proof does not converge (inconclusive), or BMC finds deep bugs slowly, apply these techniques:

- **Reduce parameters** to small values where bugs live: e.g., \`N=4\` requesters, \`DEPTH=4\` FIFO, \`ADDR_W=4\`. Bugs in control logic usually appear at small sizes; but do not reduce so far that wraparound disappears (e.g., a 2-bit pointer with depth 4 wraps correctly; depth 8 with 2-bit pointer truncates).
- **Bounded liveness**: turn unbounded \"eventually\" into \`##[1:N]\` where N is the spec latency bound.
- **Helper invariants / lemmas**: prove key internal invariants as assertions (e.g., \"pointer difference equals count\", \"one-hot state\", \"if full then memory occupancy is DEPTH\"). Once proven, the tool can use them in induction (many tools automatically use proven assertions as lemmas; otherwise an explicit assumption of the proven invariant helps other proofs — document the dependency).
- **Case splitting**: split a complex property into cases (e.g., \`req[i]\` for each i, or by state), and add assumptions like \"in state IDLE, ...\" only when they are proven invariants.
- **Abstraction / blackboxing**: replace hard datapath blocks (multipliers, large memories, CRC) with free/abstract models that preserve the property-relevant behaviour. For data integrity, use symbolic data (local variables) rather than enumerating data values. Blackbox the parts whose internal behaviour is irrelevant to the property, but only when their interface assumptions are clear.
- **Cut points**: break long sequential chains by proving each stage's contract separately and assuming the upstream contract at the downstream stage (assume-guarantee). Each contract must be proven as an assertion; never assume a contract that isn't proven.
- **Eliminate dead logic** and over-wide counters that cause state explosion; constrain unused mode inputs if the spec says they are tied off in this configuration.
- **Engine portfolio**: different engines excel at safety (PDR), liveness, covers and deep bugs; let the tool run multiple engines, and run covers with deep engines separately.

## Worked example: FIFO properties

For a synchronous FIFO (\`push\`, \`pop\`, \`full\`, \`empty\`, \`count\`, \`din\`, \`dout\`, parameter \`DEPTH=4\`, \`DATA_W=8\`):

~~~verilog
module fifo_formal #(parameter int DEPTH = 4, DATA_W = 8) (input logic clk);
  logic rst_n, push, pop;
  logic [DATA_W-1:0] din, dout;
  logic full, empty;
  logic [$clog2(DEPTH+1)-1:0] count;

  fifo #(.DEPTH(DEPTH), .DATA_W(DATA_W)) dut (.*);

  // Reset: low at the first clock edge, then released and kept high
  logic init_done = 0;
  always_ff @(posedge clk) init_done <= 1'b1;
  assume property (@(posedge clk) !init_done |-> !rst_n);
  assume property (@(posedge clk)  init_done |->  rst_n);

  // Environment: never push when full or pop when empty (protocol of this FIFO)
  // (Comment out to let the DUT be exercised with illegal inputs and check it handles them.)
  assume property (@(posedge clk) disable iff (!rst_n) push |-> !full);
  assume property (@(posedge clk) disable iff (!rst_n) pop  |-> !empty);

  // Count consistency
  a_count_matches_flags: assert property (@(posedge clk) disable iff (!rst_n)
    (count == 0) == empty && (count == DEPTH) == full);
  a_count_bounds: assert property (@(posedge clk) disable iff (!rst_n)
    count <= DEPTH);

  // Push/pop update count correctly
  a_push_only: assert property (@(posedge clk) disable iff (!rst_n)
    push && !pop |=> count == $past(count) + 1);
  a_pop_only: assert property (@(posedge clk) disable iff (!rst_n)
    pop && !push |=> count == $past(count) - 1);
  a_push_pop: assert property (@(posedge clk) disable iff (!rst_n)
    push && pop |=> count == $past(count));
  a_no_op: assert property (@(posedge clk) disable iff (!rst_n)
    !push && !pop |=> count == $past(count));

  // Reference model: fixed-size shift array (synthesizable subset) mirroring the FIFO.
  // Avoid dynamic queues in formal harnesses: most formal tools do not support them.
  logic [DATA_W-1:0] ref_mem [0:DEPTH-1];
  wire do_push = push && !full;
  wire do_pop  = pop  && !empty;

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      for (int i = 0; i < DEPTH; i++) ref_mem[i] <= '0;
    end else begin
      if (do_pop) begin
        for (int i = 0; i < DEPTH-1; i++) ref_mem[i] <= ref_mem[i+1];
        ref_mem[DEPTH-1] <= '0;
      end
      if (do_push) begin
        if (do_pop) ref_mem[count-1] <= din;   // tail index after the shift
        else        ref_mem[count]   <= din;
      end
    end
  end

  // Data output equals the head of the reference model whenever not empty
  a_data_integrity: assert property (@(posedge clk) disable iff (!rst_n)
    !empty |-> dout == ref_mem[0]);

  // Covers
  c_full:  cover property (@(posedge clk) disable iff (!rst_n) full);
  c_empty: cover property (@(posedge clk) disable iff (!rst_n) empty);
  c_wrap:  cover property (@(posedge clk) disable iff (!rst_n) full ##[1:$] empty ##[1:$] full);
endmodule
~~~

Notes:

- The harness reference model (here a fixed-size shift array in the synthesizable subset) is a common formal technique for data integrity — it is driven only by the same inputs as the DUT and compared with the DUT's output. Avoid dynamic queues in formal harnesses: most formal engines do not support them. For large depths or data widths, add constraints or use symbolic data so state stays manageable.
- The environment assumes legal push/pop; if the spec requires the DUT to ignore illegal push-when-full, remove those assumptions and add assertions that the DUT ignores them safely.
- The cover \`c_wrap\` confirms the FIFO can fill, drain and fill again under the assumptions — a useful non-vacuity check.

## Formal applications

Beyond proving all properties of a block, formal tools ship specialised **apps** that are often the fastest way to get value:

| App | What it proves | Typical use |
|---|---|---|
| **FPV** (Formal Property Verification) | General SVA assertions under assumptions | Control blocks, arbiters, protocols |
| **Connectivity** | Every register/port/pin is connected as specified in a connectivity spec (CSV/spreadsheet) | Top-level integration signoff; catches swapped/tied/missing nets |
| **X-propagation / X-verification** | No X reaches control logic or outputs after reset; X optimism/skepticism issues | Reset/initialisation verification, simulation/synthesis mismatch from X |
| **Register verification** | Reset values, access policies (RW/RO/W1C), address decode, lock bits | Automated CSR tests across large register maps |
| **Security / access control** | Protected registers/memories cannot be written by unprivileged masters; lock bits work | Security IP, fuses, debug access |
| **Deadlock / reachability** | Locks cannot deadlock; specified states are unreachable/reachable | Interconnects, caches, power controllers |
| **Clock-domain crossing (structural)** | Structural CDC/RDC rules (with static tools/formal structural checks) | Multi-clock designs signoff |
| **Formal coverage** | Which cover bins are reachable, and proving unreachable bins | Coverage closure and stimulus adequacy |

Connectivity and register apps require a specification file (connectivity table, IP-XACT/CSV) and scale to full chips better than hand-written properties.

## Strengths, limits and when to choose formal

**Choose formal when:**

- Control logic has many corner cases that are hard to hit in simulation (arbiters, FIFOs, credit counters, state machines, protocol converters).
- The state space is moderate (small-to-medium FSMs, small counters, handshake protocols).
- You need exhaustive guarantees for safety/security (no unprivileged access, no deadlock, no overflow).
- Connectivity or register maps need systematic verification across large hierarchies.
- Coverage holes need proof of unreachability to justify exclusions.

**Choose simulation when:**

- Datapath arithmetic dominates (multipliers, dividers, floating point, DSP pipelines) — formal struggles with wide arithmetic; use simulation + formal on control around it.
- System-level scenarios involve software, multiple agents and long latencies (boot flows, OS, drivers).
- The design depends on memories/DRAM models or analog/real-number behaviour.
- You need performance/throughput measurements on realistic traffic.

**Limits to acknowledge in signoff:** a formal proof is only as good as its assumptions and properties. Vacuity, over-constrained environments, blackboxed logic and bounded-only results reduce coverage. Review formal results with the same rigour as simulation coverage: list properties, assumptions, cover reachability and engine status.

## Common pitfalls

- **Assuming internal signals to force convergence** — hides real bugs; assume inputs only, or prove invariants first and document any lemma assumptions.
- **Forgetting reset assumptions or \`disable iff\`** — properties fail at time 0 or during reset with spurious counterexamples.
- **Unbounded liveness without fairness** — \`s_eventually\` fails because the environment can withhold the needed input forever; add fairness assumptions describing realistic environments.
- **Vacuity** — proving implications whose antecedents are unreachable; always add covers and check vacuity reports.
- **Using \`$past\`/\`$rose\`/\`$stable\` before the first valid clock** — guard with a past-valid flag or start properties after reset.
- **Wrong implication style** — \`|=>\` vs \`|->\` off-by-one errors; check the property against a timing diagram and a known-good trace.
- **Over-constraining the environment** to make proofs pass quickly — covers become unreachable; remove assumptions that block legal behaviour.
- **Property misstates the spec** — a proof of the wrong property is worse than no proof; review properties against the specification and write negative tests (inject a known bug and confirm the property catches it — mutation testing of properties).
- **Ignoring inconclusive results** — treating \"no counterexample in 10 minutes\" as proof; report engine status (proven / bounded N / inconclusive) honestly.
- **Modelling errors in the harness** (wrong parameter, missing clock/reset connection, blackboxed logic with wrong interface assumptions) — the proof applies to the modelled design, not necessarily the real one.

## Interview questions & answers

**Q1. What is the difference between formal verification and simulation?** 
A: Simulation executes one input sequence (per seed) and checks runtime behaviour; it samples the input space. Formal explores all legal input sequences symbolically and either proves a property for all time or produces a concrete counterexample. Formal is exhaustive for the properties stated and assumptions given; simulation remains needed for datapaths, software and system scenarios.

**Q2. What is the difference between \`assert\`, \`assume\` and \`cover\`?** 
A: \`assert\` specifies a property that must always hold on the DUT — formal tries to prove it or returns a counterexample. \`assume\` constrains the environment (legal inputs/behaviour) so the proof only considers allowed traces. \`cover\` asks whether a scenario is reachable under the assumptions — it never fails, but unreachable covers reveal over-constraints or dead logic.

**Q3. What is vacuous success and how do you detect it?** 
A: An implication \`a |-> b\` is vacuously true when antecedent \`a\` never occurs. It can make assertions pass without checking anything. Detect it with cover properties on the antecedent or the tool's vacuity report; review any vacuous assertions.

**Q4. What is the difference between bounded and unbounded proofs?** 
A: A bounded proof (BMC) shows no violation exists up to N cycles — useful but not exhaustive. An unbounded proof (k-induction, PDR/IC3) shows the property holds for all time from reset. Always report which one you achieved.

**Q5. What is a counterexample and how do you debug it?** 
A: A concrete trace of inputs/state from reset to the property violation. Debug by inspecting the first cycle where behaviour deviates from spec, then classify: RTL bug, missing/incorrect assumption (environment drove illegal inputs), or property bug (wrong timing/expression). Fix the root cause and rerun; check vacuity/covers after changes.

**Q6. Why is it dangerous to put assumptions on internal DUT signals?** 
A: Assumptions restrict the traces considered; assuming an internal signal's value prunes states where that signal differs, potentially excluding the exact states where bugs occur. Assume only on inputs/environment. If an internal invariant is needed for convergence, prove it as an assertion first and use it as a documented lemma.

**Q7. List techniques to make a hard formal proof converge.** 
A: Reduce parameters to small but representative sizes; bound liveness latency; prove helper invariants/lemmas; case split; abstract or blackbox irrelevant datapath blocks; use symbolic data instead of enumerating values; cut long pipelines into assume-guarantee stages; remove dead logic; run a portfolio of engines (BMC, PDR, k-induction, interpolation).

**Q8. When would you use formal instead of simulation, and vice versa?** 
A: Formal for control-dominated logic with subtle corner cases (arbiters, FIFOs, FSMs, protocol handshakes, security/access control, connectivity, register maps) where exhaustive exploration is valuable. Simulation for wide datapaths/arithmetic, software-driven system scenarios, memories/analog, and performance validation.

**Q9. What are formal apps? Name a few and what they do.** 
A: Specialised formal flows: connectivity checking (verifies every net/port/register connection against a spec), X-propagation verification (ensures no X reaches control/output after reset), register verification (reset values, access policies, address decode), security/access-control proofs, deadlock/reachability analysis and formal coverage (reachability of cover bins).

**Q10. What is the relationship between formal and coverage closure?** 
A: Formal can prove cover bins are reachable (providing witness traces to seed simulation tests) or unreachable (justifying exclusions with proof rather than guessing). It also checks properties that don't map to covergroups, adding exhaustive assurance where simulation coverage is weak.

## Practice tasks

1. Write a formal harness and properties for a 4-input round-robin arbiter (one-hot grant, grant only on request, bounded grant latency, fairness across requesters with covers). Inject a bug (e.g., two grants at once) and confirm the counterexample.
2. Prove the FIFO properties above for \`DEPTH=4\`; then change the RTL so \`count\` increments on push when full and observe which assertion catches it.
3. Write a liveness property for a request/acknowledge handshake (\`req |-> s_eventually ack\`) with a fairness assumption on the environment; demonstrate what happens without fairness.
4. Add a vacuous assertion (\`a -> b\` with unreachable \`a\`) and use a cover to detect it.
5. Try proving a 16×16 multiplier commutativity property formally and observe the difficulty; discuss why this is simulation territory.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 16 (Assertions).
- E. Seligman, T. Schubert, M. K. Kumar, *Formal Verification: An Essential Toolkit for Modern VLSI Design* (2nd ed.).
- E. Cerny et al., *SVA: The Power of Assertions in SystemVerilog*.
- Verification Academy — \"Formal Verification\" courses and \"Formal Apps\" sessions.
- Synopsys VC Formal, Cadence JasperGold, Siemens Questa Formal user guides (engine types, property workflows, trace analysis).
- SymbiYosys documentation (open-source formal flow with Yosys/SMTBMC).
`,
  },
];
