[
  {
    "id": "uvm-q1",
    "domain": "Design Verification",
    "topic": "UVM RAL",
    "difficulty": "advanced",
    "question_type": "coding",
    "question_text": "Write a UVM RAL adapter that converts a uvm_reg::write to an APB PADDR transfer.",
    "correct_answer": "See explanation.",
    "explanation": "The adapter implements reg2bus method: assign PADDR = reg.get_address(), PWDATA = reg.get(), PWRITE = 1, and wait for PREADY. Then in bus2reg, read PRDATA back into the register mirror via reg.write() or direct poke. Use uvm_reg_predictor attached to the monitor's analysis port for consistency check.",
    "ai_generated": false
  },
  {
    "id": "uvm-q2",
    "domain": "Design Verification",
    "topic": "UVM RAL",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is the purpose of uvm_reg_predictor?",
    "options": [
      "To generate random register values",
      "To monitor the bus and update the register mirror automatically",
      "To drive the DUT with test sequences",
      "To collect code coverage"
    ],
    "correct_answer": "To monitor the bus and update the register mirror automatically",
    "explanation": "uvm_reg_predictor is a RAL model that automatically mirrors register accesses via the analysis port of a monitor, ensuring the local register model stays consistent with the DUT's actual state.",
    "ai_generated": false
  },
  {
    "id": "uvm-q3",
    "domain": "Design Verification",
    "topic": "UVM RAL",
    "difficulty": "beginner",
    "question_type": "true-false",
    "question_text": "The default access mode for RAL registers is read-write.",
    "correct_answer": "True",
    "explanation": "By default, RAL registers are read-write accessible via both frontdoor (via register model) and backdoor (direct memory access).",
    "ai_generated": false
  },
  {
    "id": "uvm-q4",
    "domain": "Design Verification",
    "topic": "UVM RAL",
    "difficulty": "advanced",
    "question_type": "descriptive",
    "question_text": "Describe the difference between frontdoor and backdoor access in UVM RAL.",
    "correct_answer": "Frontdoor access goes through the register model's model (using get()/set()/get_pred), while backdoor access directly pokes/pokes the register model's memory, bypassing the model logic.",
    "explanation": "Frontdoor access goes through the UVM RAL model (which may include predictors, coverage, etc.), while backdoor access directly modifies the register model's memory array, useful for checking model consistency or forcing specific states.",
    "ai_generated": false
  }
]