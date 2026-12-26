[
  {
    "id": "cb-q1",
    "domain": "Design Verification",
    "topic": "UVM Reporting & Callbacks",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "What is the purpose of uvm_report_catcher?",
    "options": [
      "To generate random stimulus",
      "To intercept and modify reports",
      "To drive the DUT",
      "To collect code coverage"
    ],
    "correct_answer": "To intercept and modify reports",
    "explanation": "uvm_report_catcher is used to intercept, modify, or suppress UVM reports. It can change the action of a report (e.g., change error to warning), suppress specific reports, or redirect reports to custom handlers.",
    "ai_generated": false
  },
  {
    "id": "cb-q2",
    "domain": "Design Verification",
    "topic": "UVM Reporting & Callbacks",
    "difficulty": "intermediate",
    "question_type": "true-false",
    "question_text": "The uvm_report_server manages verbosity and filtering for all registered catchers.",
    "correct_answer": "True",
    "explanation": "The uvm_report_server is the central registry that manages all registered catchers, verbosity settings, and report actions, ensuring consistent report handling across the testbench.",
    "ai_generated": false
  },
  {
    "id": "cb-q3",
    "domain": "Design Verification",
    "topic": "UVM Reporting & Callbacks",
    "difficulty": "intermediate",
    "question_type": "mcq",
    "question_text": "Which report action displays the message only once?",
    "correct_answer": "UVM_UNARY",
    "explanation": "UVM_UNARY displays the message only on the first occurrence; subsequent calls are silent.",
    "ai_generated": false
  }
]