[
  {
    "id": "sv-q1",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "beginner",
    "question_type": "mcq",
    "question_text": "What is the difference between logic and reg in SystemVerilog?",
    "options": [
      "logic is 4-state and reg is 2-state",
      "They are synonymous 4-state variable types (reg is a legacy Verilog keyword)",
      "logic is 2-state and reg is 4-state",
      "logic can only be used inside classes"
    ],
    "correct_answer": "They are synonymous 4-state variable types (reg is a legacy Verilog keyword)",
    "explanation": "In SystemVerilog, logic is the canonical 4-state variable data type and reg is retained as a synonym for logic for Verilog compatibility. Both can hold 0, 1, X and Z. The 2-state counterpart is bit (and integer types such as int and byte are also 2-state).",
    "ai_generated": false
  },
  {
    "id": "sv-q2",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "beginner",
    "question_type": "true-false",
    "question_text": "A wire can be driven by multiple continuous assignments.",
    "correct_answer": "True",
    "explanation": "A wire is a net type that supports continuous assignment and multi-driver connections, including tri-state buses and bidirectional inout ports.",
    "ai_generated": false
  },
  {
    "id": "sv-q3",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "beginner",
    "question_type": "mcq",
    "question_text": "What does the initial block do in SystemVerilog?",
    "correct_answer": "Executes once at time zero and then completes",
    "explanation": "The initial block executes exactly once at time 0 in a simulation, making it ideal for testbench setup, initialization, and one-time stimulus generation.",
    "ai_generated": false
  },
  {
    "id": "sv-q4",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "intermediate",
    "question_text": "What is the difference between blocking (=) and non-blocking (<=) assignments?",
    "correct_answer": "Blocking assignments update immediately; non-blocking update at the end of the time step",
    "explanation": "Blocking assignments (=) execute sequentially within the same time step, while non-blocking assignments (<=) schedule updates at the NBA (non-blocking assignment) region, allowing all blocks to sample the old values simultaneously.",
    "ai_generated": false
  },
  {
    "id": "sv-q5",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "intermediate",
    "question_text": "Which of the following is NOT a 4-state data type?",
    "correct_answer": "bit",
    "explanation": "The bit type is a 2-state variable that can only hold values 0 or 1 (starting at 0, hiding X and Z). The 4-state types (logic, reg, wire) can hold 0, 1, X, and Z.",
    "ai_generated": false
  },
  {
    "id": "sv-prac-1",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "beginner",
    "question_type": "practice",
    "question_text": "Write a parameterized up/down counter with synchronous load and saturating limits using only always_ff + always_comb.",
    "correct_answer": "See explanation.",
    "explanation": "Write an always_ff block with enable and load signals, using non-blocking assignments. Implement saturating arithmetic: increment with limit check, decrement with floor at 0. Include a testbench that verifies the counter reaches the limits correctly.",
    "ai_generated": false
  }
]