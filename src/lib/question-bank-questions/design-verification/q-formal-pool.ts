[
  {
    "id": "formal-q1",
    "domain": "Design Verification",
    "topic": "Formal Verification",
    "difficulty": "advanced",
    "question_type": "mcq",
    "question_text": "What is the key difference between BMC and k-induction as formal verification methods?",
    "correct_answer": "BMC checks a fixed depth; k-induction proves the property for all time if the base case and inductive step succeed",
    "explanation": "Bounded Model Checking (BMC) unrolls the design for N cycles and checks for a counterexample up to that depth. k-induction adds a base case (true for k cycles) and an inductive step (if true for N..N+k, then true for all N). If both hold, the property is proven for all time.",
    "ai_generated": false
  },
  {
    "id": "formal-q2",
    "domain": "Design Verification",
    "topic": "Formal Verification",
    "difficulty": "intermediate",
    "question_type": "true-false",
    "question_text": "A covergroup bins are automatically weighted by the simulator to prioritize under-covered values.",
    "correct_answer": "False",
    "explanation": "Bins are not weighted by default. To prioritize under-covered values, you must use the weight option inside the bin definition or use bins with options { binsextrapolation := 1; }.",
    "ai_generated": false
  },
  {
    "id": "formal-q3",
    "domain": "Design Verification",
    "topic": "Formal Verification",
    "difficulty": "advanced",
    "question_type": "descriptive",
    "question_text": "What is the purpose of a conjecture in formal verification?",
    "correct_answer": "A conjecture is an unproven assertion that, if true, would imply the property being verified. Conjectures are used to help automated provers by providing hints about where to focus proof efforts.",
    "explanation": "Conjectures guide automated theorem provers by suggesting lemmas or proof strategies. If a conjecture is later proven, it becomes a theorem. If disproven, it indicates a potential counterexample to the original property.",
    "ai_generated": false
  }
]