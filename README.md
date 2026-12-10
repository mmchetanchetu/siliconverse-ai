# SiliconVerse AI — 100% Free Stack

Fully free VLSI learning & interview platform. **No server to manage. No Docker. No credit card required.**

## 🛠 Free Services Used

| Layer | Service | Free Tier | Get Started |
|-------|---------|-----------|-------------|
| Frontend + API | **Vercel** (Hobby) | 100 GB bandwidth, serverless functions | https://vercel.com |
| Database + Auth | **Supabase** (Free) | 500 MB DB, 50k monthly active users | https://supabase.com |
| LLM (chat) | **Groq** | 14k requests/day (llama-3.1-8b-instant) | https://console.groq.com |
| Embeddings | **Hugging Face** (Inference API) | Free tier, rate-limited | https://huggingface.co/settings/tokens |
| Vector DB | **Qdrant Cloud** (Free) or skip | ~10k vectors free | https://cloud.qdrant.io |
| File Storage | **Supabase Storage** (Free) | 1 GB | included with Supabase |

## 🚀 Quick Start (100% Free)

```bash
# 1. Install dependencies
cd C:\Users\Chetan\siliconverse-ai-free
npm install

# 2. Configure environment
cp .env.example .env.local
# Edit .env.local and add your free API keys:
#   - GROQ_API_KEY from https://console.groq.com
#   - HF_API_KEY from https://huggingface.co/settings/tokens
#   - DATABASE_URL from your Supabase project
#   - NEXTAUTH_SECRET (any random string)

# 3. Setup database (Supabase free tier)
npx prisma db push
npx prisma generate

# 4. Run locally
npm run dev
# Open http://localhost:3000
```

## ☁️ Deploy to Vercel (Free)

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel

# Add environment variables in Vercel dashboard:
#   DATABASE_URL, NEXTAUTH_URL, NEXTAUTH_SECRET,
#   GROQ_API_KEY, HF_API_KEY
```

## 📁 Structure

```
siliconverse-ai-free/
├── prisma/schema.prisma        # Database schema (15 models)
├── .env.example                # Environment variables
├── package.json                # Free dependencies only (no Docker)
├── next.config.js
├── tailwind.config.js
├── src/
│   ├── lib/
│   │   ├── db.ts               # Prisma client (Supabase)
│   │   ├── auth.ts             # NextAuth config
│   │   ├── llm.ts              # FREE: Groq chat + HF embeddings
│   │   ├── actions.ts          # Server actions
│   │   └── utils.ts            # cn() helper
│   ├── app/
│   │   ├── api/                # 15+ route handlers
│   │   ├── auth/[...nextauth]/ # NextAuth
│   │   ├── dashboard, learning-hub, ai-assistant
│   │   ├── interviews (+answers, +voice, +result)
│   │   ├── question-bank, progress, community
│   │   ├── resume, certifications, roadmaps
│   │   └── admin/[module]
│   └── components/             # Navigation, GlassCard, SkillRadar, VoiceRecorder
└── README.md
```

## 💰 Cost: $0 Forever

| Service | Monthly Cost |
|---------|-------------|
| Vercel Hobby | $0 |
| Supabase Free | $0 |
| Groq Free Tier | $0 |
| Hugging Face Inference | $0 |
| **Total** | **$0** |

## 🔑 API Keys You Need

1. **Groq API Key** — https://console.groq.com (free, no credit card)
2. **Hugging Face Token** — https://huggingface.co/settings/tokens (free)
3. **Supabase** — https://supabase.com (free project, includes DB + Auth + Storage)
4. **Qdrant Cloud** — https://cloud.qdrant.io (optional free vector cluster)

## 📝 Notes

- **Voice interviews:** The free stack saves audio to the local `uploads/` folder. On Vercel serverless, the filesystem is ephemeral, so for production use **Supabase Storage** instead.
- **STT (Speech-to-Text):** Groq does not offer STT yet. For free STT, use Hugging Face's automatic-speech-recognition models, or run Whisper locally.
- **Offline mode:** If you don't add API keys, the app runs in offline mode with placeholder AI responses so you can still test the UI.
