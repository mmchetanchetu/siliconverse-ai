# SiliconVerse AI — Complete Deployment Guide

## 🎯 Overview

Complete production deployment guide for SiliconVerse AI — the world's largest free VLSI learning & interview platform.

**Architecture:** Next.js 14 + Supabase (PostgreSQL + Auth + Storage) + Groq (LLM) + Hugging Face (Embeddings) + Qdrant (Vector) + Upstash (Rate Limiting) + Vercel (Hosting)

**Cost: $0/month** — All services have generous free tiers.

---

## 📋 Pre-Deployment Checklist

Before starting, create accounts at:

| Service | URL | Purpose | Free Tier |
|---------|-----|---------|-----------|
| GitHub | github.com | Code hosting | Unlimited public repos |
| Vercel | vercel.com | Frontend hosting | 100 GB bandwidth/month |
| Supabase | supabase.com | Database + Auth + Storage | 500 MB DB, 50k MAU |
| Groq | console.groq.com | LLM (Llama 3.1) | ~14k requests/day |
| Hugging Face | huggingface.co | Embeddings | Free tier |
| Upstash | console.upstash.com | Redis (rate limiting) | 10k requests/day |
| Qdrant | cloud.qdrant.io | Vector DB (optional) | Free tier |

---

## 🚀 Step-by-Step Deployment

### Step 1: Create GitHub Repository

1. Go to https://github.com/new
2. Repository name: `siliconverse-ai`
3. **Do NOT** initialize with README
4. Click **Create repository**
5. Copy the repository URL

### Step 2: Initialize & Push Code

```bash
cd C:\Users\Chetan\siliconverse-ai-free

# Initialize git (if not already done)
git init
git add .
git commit -m "Initial SiliconVerse AI commit"
git branch -M master
git remote add origin https://github.com/YOUR_USERNAME/siliconverse-ai.git
git push -u origin master
```

### Step 3: Create Supabase Database

1. Go to https://supabase.com and create a free account
2. Click **New Project**
3. Choose a name: `siliconverse-ai`
4. Select region closest to you
5. Set a database password (save it!)
5. Wait ~2 minutes for project to be ready
6. Go to **SQL Editor**
7. Copy the ENTIRE contents of `scripts/init-supabase.sql`
8. Paste and click **Run**
9. Go to **Settings → Database**
10. Copy the **Connection String (URI)** — you'll need this for `.env.local`

### Step 4: Get API Keys

| Service | Where to Get | What to Copy |
|---------|-------------|--------------|
| Groq | https://console.groq.com | API Key (starts with `gsk_`) |
| Hugging Face | https://huggingface.co/settings/tokens | Access Token (starts with `hf_`) |
| Upstash | https://console.upstash.com | REST URL + REST Token |
| Qdrant (optional) | https://cloud.qdrant.io | URL + API Key |

### Step 5: Configure Environment Variables

Create `.env.local` in the project root:

```bash
cp .env.example .env.local
```

Edit `.env.local` with your actual values:

```env
DATABASE_URL="postgresql://postgres:password@db.xxx.supabase.co:5432/postgres"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="$(openssl rand -base64 32)"
GROQ_API_KEY="gsk_your_key_here"
HF_API_KEY="hf_your_key_here"
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your_anon_key"
UPSTASH_REDIS_REST_URL="https://your-db.upstash.io"
UPSTASH_REDIS_REST_TOKEN="your_token"
```

### Step 6: Initialize Database

```bash
cd C:\Users\Chetan\siliconverse-ai-free
npx prisma db push
npx prisma generate
```

This creates all tables in your Supabase database.

### Step 7: Deploy to Vercel

**Option A: Vercel CLI**
```bash
npm install -g vercel
vercel login
vercel
# Follow prompts:
# - Set up and deploy? Yes
# - Which scope? Your account
# - Link to existing project? No
# - Project name: siliconverse-ai
# - Directory: ./
# - Override settings? No
```

**Option B: Vercel Dashboard**
1. Go to https://vercel.com
2. Click **Add New Project**
3. Import `mmchetanchetu/siliconverse-ai` from GitHub
4. Click **Deploy**
5. Go to **Settings → Environment Variables**
6. Add each variable from your `.env.local`
7. Click **Redeploy** on the latest deployment

### Step 7: Verify Deployment

1. Visit your Vercel URL (e.g., `https://siliconverse-ai.vercel.app`)
2. Sign up with email/password
3. Go to **Learning Hub** → Select **Design Verification**
4. Click any topic to see AI-generated content
5. Go to **Interviews** → Create a mock interview
6. Go to **Layout** → Try the Layout Playground
7. Go to **Community** → Post a question
8. Go to **Admin** → Content gaps (requires enterprise tier)

---

## 🗄️ Database Schema Summary

| Table | Purpose |
|-------|---------|
| `profiles` | User profiles, XP, streaks |
| `domains` | VLSI domains (DV, RTL, PD, Analog, etc.) |
| `topics` | Topics within domains |
| `learning_content` | AI-generated educational content |
| `concepts` | Knowledge graph concepts with embeddings |
| `concept_relationships` | Concept relationships (prerequisite, related, etc.) |
| `roadmaps` | Adaptive learning paths |
| `roadmap_nodes` | Individual roadmap topics |
| `interviews` | Mock interview sessions |
| `interview_questions` | Questions within interviews |
| `question_bank` | Searchable question repository |
| `user_progress` | User learning progress |
| `skill_scores` | Skill scores per domain/topic |
| `community_posts` | Q&A, notes, interview experiences |
| `badges` | Achievement badges |
| `user_badges` | Earned badges |
| `certifications` | Platform certificates |
| `resumes` | Resume uploads & ATS analysis |
| `layout_submissions` | Layout playground submissions |
| `layout_challenges` | Layout challenge definitions |
| `search_queries` | Search analytics |
| `content_gaps` | AI-suggested content gaps |

---

## 🧪 Testing

### Run Unit Tests
```bash
npm test
```

### Run Locally
```bash
npm run dev
# Open http://localhost:3000
```

### Build for Production
```bash
npm run build
npm start
# Open http://localhost:3000
```

---

## 🔧 Troubleshooting

| Issue | Solution |
|-------|----------|
| Build fails | Check that all env vars are set in Vercel |
| Database connection fails | Verify `DATABASE_URL` is correct |
| AI questions fail | Check `GROQ_API_KEY` is valid |
| Voice recording fails | Check Supabase Storage bucket exists |
| Rate limiting too strict | Check `UPSTASH_REDIS_REST_URL` is set |
| Certificates not generating | Ensure `certifications` table exists |

---

## 📊 Performance Expectations

| Metric | Expected |
|--------|----------|
| Page load | < 2 seconds |
| AI response | 2-5 seconds |
| Database query | < 100ms |
| Concurrent users | 100+ (Vercel free tier) |
| Monthly cost | $0 |

---

## 🆘 Support

- **GitHub Issues:** https://github.com/mmchetanchetu/siliconverse-ai/issues
- **Documentation:** `README.md` in project root
- **Architecture:** `docs/free-stack-architecture.md`

---

## 🎉 You're Ready!

Your SiliconVerse AI platform is now live with:

- ✅ 10+ learning modules (DV, RTL, PD, Analog, STA, DFT, FPGA, etc.)
- **AI Learning Assistant** with beginner/intermediate/industry explanations
- **Voice-based interviews** with AI scoring
- **Mock company interviews** (NVIDIA, Intel, AMD, Qualcomm, etc.)
- **Layout playground** with DRC checking
- **Community Q&A** with reputation system
- **Resume ATS analysis**
- **Certification system**
- **Admin dashboard** with AI topic suggestions
- **Dark mode** with glassmorphism UI
- **Mobile-responsive** design

**Total cost: $0/month**

---
