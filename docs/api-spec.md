# SiliconVerse AI API Specification

## Base URL
```
https://api.siliconverse.ai/api
```

## Authentication

All mutating endpoints require a valid Supabase JWT in the `Authorization` header:
```
Authorization: Bearer <jwt_token>
```

## Endpoints

### Authentication

#### POST /api/auth/[...nextauth]
Authenticate user via NextAuth credentials provider.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "full_name": "John Doe" // optional, for signup
}
```

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "image": null
  }
}
```

---

### Domains

#### GET /api/domains
List all VLSI domains.

**Query Params:**
- `slug` (optional) - Filter by domain slug

**Response:**
```json
[
  {
    "id": "uuid",
    "name": "Design Verification",
    "slug": "design-verification",
    "color": "#38bdf8",
    "icon": "🔍",
    "description": "SystemVerilog, UVM, Assertions..."
  }
]
```

---

### AI Assistant

#### POST /api/ai/ask
Ask a VLSI question. Returns multi-level explanation.

**Request Body:**
```json
{
  "question": "What is a UVM sequencer?",
  "domain": "design-verification",
  "experience_level": "beginner",
  "include_diagram": true,
  "include_examples": true
}
```

**Response:**
```json
{
  "beginner_explanation": "...",
  "intermediate_explanation": "...",
  "industry_explanation": "...",
  "real_world_use_cases": ["..."],
  "example_code": "...",
  "diagram_svg": "<svg>...</svg>",
  "key_concepts": ["uvm_sequencer", "sequence_item", "driver"],
  "suggested_followups": ["..."],
  "learning_plan": ["..."]
}
```

---

### Interviews

#### POST /api/interviews
Create a new interview with AI-generated questions.

**Request Body:**
```json
{
  "domain": "design-verification",
  "experience_level": "intermediate",
  "company": "nvidia",
  "interview_type": "mixed",
  "topics": ["assertions", "uvm", "coverage"],
  "question_count": 10
}
```

**Response:**
```json
{
  "id": "uuid",
  "user_id": "uuid",
  "domain_id": "uuid",
  "experience_level": "intermediate",
  "company": "nvidia",
  "interview_type": "mixed",
  "status": "in_progress",
  "started_at": "2024-01-01T00:00:00Z"
}
```

#### POST /api/interviews/[id]/answers
Submit an answer to a question.

**Request Body:**
```json
{
  "question_id": "uuid",
  "answer_text": "...",
  "options_selected": ["a"]
}
```

#### POST /api/interviews/[id]/voice
Submit voice answer (multipart form data).
- `audio`: Audio file (WebM/WAV, max 5 min)
- `question_id`: Question ID

#### GET /api/interviews/[id]/result
Get interview results with scoring.

---

### Question Bank

#### GET /api/questions
List questions with filters.

**Query Params:**
- `domain` - Domain ID
- `topic` - Topic ID
- `difficulty` - beginner/intermediate/advanced
- `experience_level` - beginner/intermediate/senior/lead/architect
- `question_type` - mcq/descriptive/coding/debugging/scenario
- `company_tag` - Company tag
- `limit` - Default 20
- `offset` - Default 0

**Response:**
```json
[
  {
    "id": "uuid",
    "domain_id": "uuid",
    "topic_id": "uuid",
    "question_text": "...",
    "question_type": "mcq",
    "difficulty": "intermediate",
    "options": [...],
    "correct_answer": "...",
    "explanation": "...",
    "ai_generated": true,
    "company_tag": null,
    "usage_count": 0
  }
]
```

---

### Progress Analytics

#### GET /api/progress?type=dashboard
Get user dashboard stats.

**Response:**
```json
{
  "content_completed": 12,
  "total_content": 50,
  "total_interviews": 5,
  "avg_score": 84,
  "skill_scores": [
    {"domain": "Design Verification", "score": 85},
    {"domain": "RTL Design", "score": 72}
  ]
}
```

#### GET /api/progress?type=skill-scores
Get skill scores for radar chart.

#### GET /api/progress?type=streak
Get learning streak.

```json
{"streak": 7}
```

---

### Community

#### GET /api/community/posts
List community posts.

**Query Params:**
- `post_type` - question/answer/note/resource/interview_experience
- `domain` - Domain ID

#### POST /api/community/posts
Create a post.

**Request Body:**
```json
{
  "title": "Question about UVM RAL",
  "body": "How does backdoor access work?",
  "post_type": "question",
  "domain_id": "uuid"
}
```

---

### Certifications

#### GET /api/certifications
List user certifications.

#### POST /api/certifications
Issue a certificate.

**Request Body:**
```json
{
  "domain_id": "uuid",
  "certification_type": "learning"
}
```

#### GET /api/certifications/:id/verify
Public verification endpoint.

---

### Admin

#### GET /api/admin/[module]
Admin endpoints (enterprise tier required).

**Modules:**
- `users` - User list & engagement
- `metrics` - Engagement metrics
- `search-trends` - Most searched topics
- `content-gaps` - Content gap analysis
- `interview-analytics` - Performance analytics
- `ai-suggestions` - AI topic suggestions

#### POST /api/admin/content-generate
Generate AI content for domains.

**Request Body:**
```json
{
  "domainSlug": "design-verification",
  "generateAll": false
}
```

#### PATCH /api/admin/content-review
Review AI-generated content.

**Request Body:**
```json
{
  "contentId": "uuid",
  "status": "approved",
  "reviewNotes": "Good content"
}
```

---

### Interview Voice

#### POST /api/interviews/[id]/voice
Submit voice recording for STT + scoring.

**Content-Type:** multipart/form-data
- `question_id`: String
- `audio`: Audio file (WebM/WAV, max 5 min)

---

### Layout Interview

#### POST /api/layout/submit
Submit layout design for scoring.

**Request Body:**
```json
{
  "challengeId": "uuid",
  "layoutElements": [...],
  "timeSpent": 300
}
```

---

## Error Responses

All errors return:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Detailed error message"
  }
}
```

Common codes: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `RATE_LIMITED`, `AI_ERROR`, `STT_ERROR`

---

## Rate Limits

| Endpoint Tier | Limit |
|---------------|-------|
| AI generation | 20/min per user |
| Voice upload | 10/min per user |
| Search | 60/min per user |
| General reads | 300/min per user |
