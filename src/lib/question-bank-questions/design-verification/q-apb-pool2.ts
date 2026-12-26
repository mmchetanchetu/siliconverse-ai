[
  {
    "id": "apb-q1",
    "domain": "Design Verification",
    "topic": "APB/AHB Verification",
    "difficulty": "beginner",
    "question_type": "mcq",
    "question_text": "What does PSEL signal do in APB?",
    "correct_answer": "Selects the peripheral address",
    "explanation": "PSEL (Peripheral Select) activates a specific slave device in the APB system, indicating that the master is accessing that peripheral's register space.",
    "ai_generated": false
  },
  {
    "id": "apb-q2",
    "domain": "Design Verification",
    "topic": "APB/AHB Verification",
    "difficulty": "intermediate",
    "question_type": "true-false",
    "question_text": "The PREADY signal indicates the slave has completed the transfer.",
    "correct_answer": "True",
    "explanation": "PREADY is asserted by the slave to indicate that the transfer is complete and the master can proceed to the next cycle.",
    "ai_generated": false
  },
  {
    "id": "apb-q3",
    "domain": "Design Verification",
    "topic": "APB/AHB Verification",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What does the PENCODE field encode in APB?",
    "correct_answer": "Transfer type code (00=normal, 01=first beat of read, 10=reserved, 11=last beat)",
    "explanation": "PENCODE encodes the type of APB transfer: 00=normal read/write, 01=first beat of a read sequence, 10=reserved, 11=last beat of a read sequence.",
    "ai_generated": false
  }
]