[
  {
    "id": "risc-v-q4",
    "domain": "Design Verification",
    "topic": "RISC-V Core Verification",
    "difficulty": "advanced",
    "question_type": "descriptive",
    "question_text": "Describe the RISC-V privilege mode transitions for an ecall from User mode.",
    "correct_answer": "ecall causes the processor to switch to Supervisor mode, save the PC to sepc, save the status to sstatus, and vector to the trap handler at address stored in stvec.",
    "explanation": "When an ecall is executed in User mode, the processor switches to Supervisor mode, saves the current PC to the sepc register, saves the sstatus register state, and vectors to the trap handler at the address stored in the stvec register.",
    "ai_generated": false
  }
]