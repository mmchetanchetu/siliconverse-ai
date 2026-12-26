[
  {
    "id": "sv-q1",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "beginner",
    "question_type": "mcq",
    "question_text": "What is the difference between logic and reg in SystemVerilog?",
    "correct_answer": "They are synonymous 4-state variable types (reg is a legacy Verilog keyword)",
    "explanation": "In SystemVerilog, logic is the canonical 4-state variable data type and reg is retained as a synonym for logic for Verilog compatibility. Both can hold 0, 1, X and Z. The 2-state counterpart is bit.",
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
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is the difference between blocking (=) and non-blocking (<=) assignments?",
    "correct_answer": "Blocking assignments update immediately; non-blocking update at the end of the time step",
    "explanation": "Blocking assignments (=) execute sequentially within the same time step, while non-blocking assignments (<=) schedule updates at the NBA (non-blocking assignment) region, allowing all blocks to sample the old values simultaneously.",
    "ai_generated": false
  }
]