[
  {
    "id": "ral-q1",
    "domain": "Design Verification",
    "topic": "UVM RAL",
    "difficulty": "advanced",
    "question_type": "coding",
    "question_text": "Write a UVM RAL adapter that converts a uvm_reg::write to an APB PADDR transfer.",
    "correct_answer": "See explanation.",
    "explanation": "The adapter implements reg2bus method: assign PADDR = reg.get_address(), PWDATA = reg.get(), PWRITE = 1, and wait for PREADY. Then in bus2reg, read PRDATA back into the register mirror via reg.write() or direct poke.",
    "ai_generated": false
  },
  {
    "id": "ral-q2",
    "domain": "Design Verification",
    "topic": "UVM RAL",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is the purpose of uvm_reg_predictor?",
    "correct_answer": "To monitor the bus and update the register mirror automatically",
    "explanation": "uvm_reg_predictor is a RAL model that automatically mirrors register accesses via the analysis port of a monitor, ensuring the local register model stays consistent with the DUT's actual state.",
    "ai_generated": false
  }
]