[
  {
    "id": "seq-q1",
    "domain": "Design Verification",
    "topic": "Sequences",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is the purpose of the grab mechanism in UVM sequences?",
    "correct_answer": "To acquire the sequencer for exclusive access",
    "explanation": "The grab mechanism acquires the sequencer, preventing other sequences from starting until release.",
    "ai_generated": false
  },
  {
    "id": "seq-q2",
    "domain": "Design Verification",
    "topic": "Sequences",
    "difficulty": "advanced",
    "question_type": "descriptive",
    "question_text": "Describe the difference between UVM_ARB_RR and UVM_ARB_PRIORITY arbitration modes.",
    "correct_answer": "RR cycles through sequences in order; RR serves sequences based on priority levels",
    "explanation": "RR (round-robin) cycles through sequences in order; RR (priority) serves sequences based on priority levels (higher number = higher priority)",
    "ai_generated": false
  },
  {
    "id": "seq-q3",
    "domain": "Design Verification",
    "topic": "Sequences",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is the difference between start_item and finish_item?",
    "correct_answer": "start_item acquires the sequencer; finish_item releases it and records the response",
    "explanation": "start_item is called by the sequence at the beginning of each iteration to acquire a sequence item from the sequencer. finish_item is called at the end to send the response back to the sequencer and driver.",
    "ai_generated": false
  }
]