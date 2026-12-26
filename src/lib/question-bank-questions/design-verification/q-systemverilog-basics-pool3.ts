[
  {
    "id": "sv-q4",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "Which of the following is NOT a 4-state data type?",
    "correct_answer": "bit",
    "explanation": "The bit type is a 2-state variable that can only hold values 0 or 1 (starting at 0, hiding X and Z). The 4-state types (logic, reg, wire) can hold 0, 1, X, and Z.",
    "ai_generated": false
  },
  {
    "id": "sv-q5",
    "domain": "Design Verification",
    "topic": "SystemVerilog Basics",
    "difficulty": "advanced",
    "question_type": "mcq",
    "question_text": "What is the purpose of the always_comb block in SystemVerilog?",
    "correct_answer": "It executes once at time zero and after any change in its sensitivity list, automatically handling incomplete sensitivity lists",
    "explanation": "The always_comb block executes at time zero and re-executes when any input changes, automatically handling incomplete sensitivity lists and avoiding latch inference issues.",
    "ai_generated": false
  }
]