[
  {
    "id": "extra3-1",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is the purpose of a localparam?",
    "correct_answer": "An immutable constant sized from other parameters",
    "explanation": "localparam is an immutable constant defined within a module, sized from parameters.",
    "ai_generated": false
  },
  {
    "id": "extra3-2",
    "domain": "Design Verification",
    "topic": "SystemVerilog OOP",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is a protected member?",
    "correct_answer": "Visible in the class and derived classes",
    "explanation": "protected members are visible in the class and its derived classes, hidden from external code.",
    "ai_generated": false
  },
  {
    "id": "extra3-3",
    "domain": "Design Verification",
    "topic": "UVM RAL",
    "difficulty": "advanced",
    "question_type": "mcq",
    "question_text": "What does uvm_reg_predictor do?",
    "correct_answer": "Auto-mirrors register accesses from the monitor analysis port",
    "explanation": "uvm_reg_predictor auto-mirrors register accesses from the monitor analysis port.",
    "ai_generated": false
  },
  {
    "id": "extra3-4",
    "domain": "Design Verification",
    "topic": "UVM Sequences",
    "difficulty": "beginner",
    "question_type": "true-false",
    "question_text": "finish_item sends the response back to the sequencer.",
    "correct_answer": "True",
    "explanation": "finish_item sends the response back to the sequencer and driver.",
    "ai_generated": false
  },
  {
    "id": "extra3-5",
    "domain": "Design Verification",
    "topic": "Formal Verification",
    "difficulty": "advanced",
    "question_type": "mcq",
    "question_text": "What is the purpose of a cover property?",
    "correct_answer": "Check that a scenario can occur (non-vacuity)",
    "explanation": "A cover property checks that a scenario can occur, used to detect vacuous proofs.",
    "ai_generated": false
  },
  {
    "id": "extra3-6",
    "domain": "Design Verification",
    "topic": "Formal Verification",
    "difficulty": "intermediate",
    "question_type": "true-false",
    "question_text": "BMC proves a property for all time.",
    "correct_answer": "False",
    "explanation": "BMC only checks up to a bound; k-induction is needed to prove for all time.",
    "ai_generated": false
  },
  {
    "id": "extra3-7",
    "domain": "Design Verification",
    "topic": "Coverage",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What does a covergroup bin measure?",
    "correct_answer": "Whether a specific condition was observed (hit)",
    "explanation": "A covergroup bin records whether a condition was observed (hit) during simulation.",
    "ai_generated": false
  },
  {
    "id": "extra3-8",
    "domain": "Design Verification",
    "topic": "Coverage",
    "difficulty": "advanced",
    "question_type": "mcq",
    "question_text": "What does solve ... before do in a constraint?",
    "correct_answer": "Forces variables to be solved in a specific order",
    "explanation": "solve ... before forces the solver to resolve the left-hand variables after the right-hand variables have been resolved.",
    "ai_generated": false
  },
  {
    "id": "extra3-9",
    "domain": "Design Verification",
    "topic": "Assertions (SVA)",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What does |=> mean in SVA?",
    "correct_answer": "Overlapping implication (next cycle with overlap)",
    "explanation": "|-> is non-overlapping; |=> is overlapping implication.",
    "ai_generated": false
  },
  {
    "id": "extra3-10",
    "domain": "Design Verification",
    "topic": "Assertions (SVA)",
    "difficulty": "beginner",
    "question_type": "true-false",
    "question_text": "Assertions can be used in both simulation and formal verification.",
    "correct_answer": "True",
    "explanation": "SVA assertions work in simulation and formal verification flows.",
    "ai_generated": false
  },
  {
    "id": "extra3-11",
    "domain": "Design Verification",
    "topic": "Emulation",
    "difficulty": "beginner",
    "question_type": "true-false",
    "question_text": "Emulation runs at near-real speed for full-system testing.",
    "correct_answer": "True",
    "explanation": "Hardware emulation runs at near-real speed for full-system tests.",
    "ai_generated": false
  },
  {
    "id": "extra3-12",
    "domain": "Design Verification",
    "topic": "UVM Phases",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "Why is build_phase top-down?",
    "correct_answer": "Parents must construct children before they exist",
    "explanation": "build_phase runs top-down because parents must create children before children can be configured.",
    "ai_generated": false
  }
]