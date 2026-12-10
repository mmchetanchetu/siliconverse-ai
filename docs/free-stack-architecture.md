# SiliconVerse AI — 100% Free Stack Architecture

Zero-cost, fully serverless. **No Docker. No Ollama. No server to manage.**

## Infrastructure (Free Cloud Services)

| Service | Purpose | Free Tier |
|---------|---------|-----------|
| **Vercel** | Frontend + API hosting | 100 GB bandwidth/month |
| **Supabase** | PostgreSQL + Auth + Storage | 500 MB DB, 50k MAU |
| **Groq** | LLM chat (llama-3.1-8b-instant) | ~14k requests/day |
| **Hugging Face** | Embeddings (all-MiniLM-L6-v2) | Free inference API |
| **Qdrant Cloud** | Vector DB (optional) | ~10k vectors free |

## How to run (100% Free)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# Add your free API keys:
#   - GROQ_API_KEY from https://console.groq.com
#   - HF_API_KEY from https://huggingface.co/settings/tokens
#   - DATABASE_URL from your Supabase project

# 3. Setup database
npx prisma db push
npx prisma generate

# 4. Run locally
npm run dev
# Open http://localhost:3000
```

## Deploy to Vercel (Free)

```bash
npm install -g vercel
vercel
# Add all env vars in Vercel dashboard
```

## LLM Flow (Free)

```
User Question → Groq API (llama-3.1-8b-instant) → Original VLSI explanation
User Text     → Hugging Face API → Embedding (384-dim) → Qdrant Cloud → Semantic search
Audio         → Browser recorder → Vercel API → Groq scoring → Score /100
```

## Cost: $0

No server to rent. No Docker. No credit card required.
