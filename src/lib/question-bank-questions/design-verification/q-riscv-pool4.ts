[
  {
    "id": "risc-v-q1",
    "domain": "Design Verification",
    "topic": "RISC-V Core Verification",
    "difficulty": "advanced",
    "question_type": "mcq",
    "question_text": "What does the ecall instruction do?",
    "correct_answer": "Triggers a supervisor-mode exception",
    "explanation": "The ecall instruction triggers an exception that vectors to the supervisor-mode handler, typically used for system calls or console I/O operations.",
    "ai_generated": false
  },
  {
    "id": "risc-v-q2",
    "domain": "Design Verification",
    "topic": "RISC-V Core Verification",
    "difficulty": "beginner",
    "question_type": "mcq",
    "question_text": "Which register is hardwired to zero in RISC-V?",
    "correct_answer": "x0",
    "explanation": "The register x0 is hardwired to return zero on reads, and writes to x0 are ignored. This is conventional in ISAs to provide a zero constant.",
    "ai_generated": false
  },
  {
    "id": "risc-v-q3",
    "domain": "Design Verification",
    "topic": "RISC-V Core Verification",
    "difficulty": "intermediate",
    "question_type": "true-false",
    "question_text": "The sret instruction returns from Supervisor mode to User mode.",
    "correct_answer": "True",
    "explanation": "The sret instruction causes the processor to return from Supervisor mode to the mode that was active before the last trap, updating the PC to the return address stored in sepc.",
    "ai_generated": false
  }
]