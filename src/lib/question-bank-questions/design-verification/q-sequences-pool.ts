[
  {
    "id": "seq-q1",
    "domain": "Design Verification",
    "topic": "Sequences",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is the difference between start_item and finish_item in UVM sequences?",
    "correct_answer": "start_item acquires the sequencer; finish_item releases it and records the response",
    "explanation": "start_item is called by the sequence at the beginning of each iteration to acquire a sequence item from the sequencer. finish_item is called at the end to send the response back to the sequencer and driver.",
    "ai_generated": false
  },
  {
    "id": "seq-q2",
    "domain": "Design Verification",
    "topic": "Sequences",
    "difficulty": "beginner",
    "question_type": "true-false",
    "question_text": "UVM sequences always run in the run_phase.",
    "correct_answer": "False",
    "explanation": "UVM sequences run in the run_phase, but can also be called from other phases like reset_phase or setup_phase depending on the test methodology.",
    "ai_generated": false
  },
  {
    "id": "seq-q3",
    "domain": "Design Verification",
    "topic": "Sequences",
    "difficulty": "advanced",
    "question_type": "descriptive",
    "question_text": "Describe the purpose of a virtual sequencer and how it arbitrates among physical sequencers.",
    "correct_answer": "A virtual sequencer arbitrates among multiple physical sequencers driven by different agents, providing centralized control and arbitration policies (round-robin, priority, etc.).",
    "explanation": "The virtual sequencer sits above physical sequencers and manages their arbitration, enabling coordinated stimulus generation across multiple agents in a testbench.",
    "ai_generated": false
  }
]