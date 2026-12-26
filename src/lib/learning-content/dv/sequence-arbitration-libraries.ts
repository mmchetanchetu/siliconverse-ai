export const dvSequenceArbitrationLibrariesTopics: LearningTopic[] = [
  {
    slug: 'sequence-arbitration-libraries',
    name: 'Sequence Arbitration Libraries',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    summary: 'Master UVM sequence libraries, arbitration modes, and the grab/lock mechanisms for complex testbench stimulus generation.',
    keyConcepts: [
      'uvm_sequence_library and uvm_sequence_pkg',
      'Arbitration modes: round_robin, priority, fixed',
      'grab and lock primitives for sequence control',
      'Virtual sequencer and multi-agent arbitration',
      'Response handling and sequence item return',
      'Library reuse and versioning'
    ],
    body: `## Overview

UVM sequence arbitration libraries provide a structured way to manage complex stimulus generation across multiple sequences and agents. Libraries encapsulate reusable sequence patterns, arbitration policies, and virtual sequencer logic. This lesson covers the \`uvm_sequence_pkg\` library types, arbitration modes (\`round_robin\`, \`priority\`, \`fixed\`), and the \`grab\`/\`lock\` mechanisms for controlling sequence execution order.

## Learning objectives

- Explain the purpose and structure of \`uvm_sequence_library\`.
- Implement different arbitration modes: \`round_robin\`, \`priority\`, and \`fixed\`.
- Use \`grab\` and \`lock\` to control sequence execution and prevent concurrent access.
- Derive a virtual sequencer that arbitrates among multiple physical sequencers.
- Build a reusable sequence library for common testbench patterns (reset, idle, stimulus).
- Manage sequence item responses and return values across arbitrated sequences.

## Why Sequence Arbitration Libraries?

In complex verification environments, multiple sequences may compete to drive the sequencer. Without structured arbitration, race conditions, starvation, and non-deterministic stimulus result. Libraries provide:

- **Deterministic ordering**: Fixed priorities or round-robin ensure fair access.
- **Reusability**: Arbitration policies are encapsulated in libraries, not scattered across testbenches.
- **Virtual sequencer abstraction**: Multiple physical sequencers can be arbitrated by a virtual sequencer.
- **grab/lock semantics**: Temporarily seize control of the sequencer, useful for injecting exceptional stimulus or verifying error handling.

## uvm_sequence_pkg and Sequence Libraries

A \`uvm_sequence_library\` is a collection of sequences with associated arbitration modes. Sequences within a library can be selected by name, and the library handles arbitration according to its configured mode.

~~~verilog
class my_lib extends uvm_sequence_library #(my_txn);
  \`uvm_sequence_library_utils(my_lib)

  function new(string name = "lib");
    super.new(name);
    // Register sequences with arbitration modes
    add_sequence(my_reset_seq, UVM_ARB_RR);     // round-robin
    add_sequence(my_high_priority_seq, UVM_ARB_FIFO);  // FIFO order
    add_sequence(my_critical_seq, UVM_ARB_PRIORITY);  // priority-based
  endfunction
endclass
~~~

- \`uvm_sequence_library_utils(my_lib)\` is the class macro.
- \`add_sequence(seq, arbitration_mode)\` registers a sequence with a specific arbitration mode.
- Available arbitration modes:
  - \`UVM_ARB_RR\` (round-robin)
  - \`UVM_ARB_FIFO\` (first-in-first-out)
  - \`UVM_ARB_PRIORITY\` (priority-based)

### Arbitration Modes

#### Round-Robin (UVM_ARB_RR)

Sequences are executed in cyclic order. After a sequence finishes, the next sequence in the library gets control.

~~~verilog
class rr_env extends uvm_env;
  uvm_virtual_sequencer vseq;

  function new(string name = "env", uvm_component parent = null);
    super.new(name, parent);
  endfunction

  virtual function void build_phase(uvm_phase phase);
    vseq = uvm_virtual_sequencer::type_id::create("vseq", this);
  endfunction

  virtual task stimulus();
    // Arbitrate among sequences from the library
    forever begin
      my_seq seq;
      seq = my_lib::get_next_seq();  // Returns next sequence in round-robin order
      start_item(seq);
        // ... customize seq parameters
      finish_item(seq);
    end
  endtask
endclass
~~~

#### Priority Arbitration (UVM_ARB_PRIORITY)

Sequences have explicit priority levels (0–15, with 15 being highest). The highest-priority enabled sequence gets control.

~~~verilog
class priority_env extends uvm_env;
  // Sequences with priority 15 get served first, then 14, etc.
endclass
~~~

#### FIFO Arbitration (UVM_ARB_FIFO)

Sequences are served in the order they are requested. The first sequence to call \`start_item()\` gets control first.

### grab and lock Mechanisms

\`grab\` and \`lock\` are used to temporarily seize control of the sequencer, ensuring that a critical sequence runs without interference.

~~~verilog
class grab_lock_seq extends uvm_sequence #(my_txn);
  \`uvm_object_utils(grab_lock_seq)

  task body();
    // Lock the sequencer — no other sequence can start until unlock()
    \`uvm_grab_seqr(get_seqr(), get_full_name());
    try begin
      // Critical section: run stimulus that must not be interrupted
      repeat(10) begin
        \`uvm_do_with(my_txn, {is_write == 1; addr == 32'h1000; })
      end
    end
    finally begin
      \`uvm_unlock_seqr(get_seqr(), get_full_name());
    end
  endtask
endclass
~~~

- \`uvm_grab_seqr(seqr, name)\` locks the sequencer associated with \`seqr\`.
- \`uvm_unlock_seqr(seqr, name)\` releases the lock.
- While locked, no other sequence (from any virtual sequencer) can start execution.
- Useful for injecting exceptional stimulus, verifying error handling, or driving time-critical sequences.

### Virtual Sequencer and Multi-Agent Arbitration

When multiple agents drive a sequencer, a virtual sequencer arbitrates among them.

~~~verilog
class virtual_seq extends uvm_sequence #(my_txn);
  \`uvm_object_utils(virtual_seq)

  virtual task body();
    // The virtual sequencer arbitrates among physical sequencers
    foreach (agents[i]) begin
      if (should_start_on_agent[i]) begin
        \`uvm_do_on_with(my_txn, agents[i].seqr)
      end
    end
  endtask
endclass
~~~

### Sequence Library Reuse

Once a library is defined, it can be reused across projects and testbenches:

~~~verilog
// In a new testbench
class my_test extends uvm_test;
  \`uvm_component_utils(my_test)

  function void run_phase(uvm_phase phase);
    // Use the library's sequences directly
    my_reset_seq seq;
    seq = my_reset_seq::type_id::create("seq");
    start_item(seq);
    // ... customize
    finish_item(seq);
  endfunction
endclass
~~~

## Common Pitfalls

- **Forgetting to call \`add_sequence()\`** — sequences will not be available in the library without explicit registration.
- **Using the wrong arbitration mode** — choosing \`UVM_ARB_PRIORITY\` when round-robin is needed can starve low-priority sequences.
- **Not implementing \`grab\`/\`lock\` correctly** — forgetting to call \`uvm_unlock_seqr()\` results in a permanent lock, freezing the entire testbench.
- **Virtual sequencer misconfiguration** — if the virtual sequencer is not properly bound to physical sequencers, arbitration will not function as expected.
- **Overusing \`grab\`** — excessive use of \`grab\`/\`lock\` can deadlock the testbench; always use \`try_lock\` or ensure paired \`unlock\`.

## Interview questions & answers

**Q1. What is the difference between \`UVM_ARB_RR\`, \`UVM_ARB_FIFO\`, and \`UVM_ARB_PRIORITY\`?**

**A:** \`UVM_ARB_RR\` cycles through sequences in order (round-robin). \`UVM_ARB_FIFO\` serves sequences in the order they were requested (FIFO). \`UVM_ARB_PRIORITY\` gives control to the highest-priority sequence first (priority 15 > 14 > ... > 0).

**Q2. How do \`grab\` and \`lock\` work in UVM sequences?**

**A:** \`uvm_grab_seqr()\` locks the sequencer so no other sequence can start execution. \`uvm_unlock_seqr()\` releases the lock. The lock is re-entrant only if the same sequence calls it; other sequences are blocked until unlock.

**Q3. What is a virtual sequencer and when is it used?**

**A:** A virtual sequencer arbitrates among multiple physical sequencers driven by different agents. It is used in multi-agent environments where a top-level sequencer must coordinate stimulus from several subordinate agents.

**Q4. How do you register a sequence in a library?**

**A:** Use \`library.add_sequence(seq, arbitration_mode)\` where \`arbitration_mode\` is one of \`UVM_ARB_RR\`, \`UVM_ARB_FIFO\`, or \`UVM_ARB_PRIORITY\`.

**Q4. What happens if you call \`grab\` without eventually calling \`unlock\`?**

**A:** The sequencer remains locked indefinitely, causing a deadlock where no other sequence can start execution. Always pair \`grab\` with \`unlock\` in a \`try/finally\` block.

## Practice tasks

1. Create a \`my_lib\` library with three sequences: round-robin, FIFO, and priority-based. Register each with \`add_sequence()\` and verify they can be selected by name.
2. Implement a \`grab_lock_seq\` that locks the sequencer, executes a critical section (e.g., a register write), and unlocks the sequencer in a \`try/finally\` block.
3. Create a virtual sequencer that arbitrates among three physical sequencers (A, B, C) based on a configuration flag for each.

## References & further reading

- IEEE 1800-2017 / 1800-2023 SystemVerilog LRM — Chapter 16 (UVM Sequences and Program), Chapter 15 (TLM).
- UVM 1.2 User Guide — "Sequence Arbitration", "Virtual Sequencers".
- Verification Academy — "UVM Sequence Libraries" course.
- Original prose & examples only; no copyrighted LRM text reproduced.
`,
  },
];