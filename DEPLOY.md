# SiliconVerse AI — Free Deployment Guide

Push to GitHub → Auto-deploy to Vercel (100% free)

---

## Step 1: Create GitHub Repository

1. Go to https://github.com/new
2. Repository name: `siliconverse-ai`
3. Public (free) or Private (free)
4. **Do NOT** initialize with README (we already have one)
5. Click **Create repository**

---

## Step 2: Initialize Git & Push

Open PowerShell in `C:\Users\Chetan\siliconverse-ai-free` and run:

```powershell
git init
git add .
git commit -m "Initial SiliconVerse AI commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/siliconverse-ai.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username.

---

## Step 3: Set Up Supabase (Free Database)

1. Go to https://supabase.com and create a free account
2. Create a new project → wait for it to be ready
3. Go to **Settings → Database** → copy the **Connection String** (URI)
4. Go to **SQL Editor** → paste and run `prisma/schema.prisma` contents, or run locally:
   ```powershell
   npx prisma db push
   ```

---

## Step 4: Get Free API Keys

| Service | Where | What to copy |
|---------|-------|--------------|
| Groq | https://console.groq.com | API Key |
| Hugging Face | https://huggingface.co/settings/tokens | Access Token |

---

## Step 5: Connect to Vercel

### Option A: GitHub Actions (Auto-deploy on push)

1. Go to https://vercel.com and sign up with GitHub
2. Add your project → Import `siliconverse-ai` from GitHub
3. In Vercel dashboard → **Settings → Environment Variables**, add:
   - `DATABASE_URL` = your Supabase connection string
   - `NEXTAUTH_URL` = `https://your-app.vercel.app`
   - `NEXTAUTH_SECRET` = any random string (e.g., `openssl rand -base64 32`)
   - `GROQ_API_KEY` = your Groq key
   - `HF_API_KEY` = your Hugging Face token
4. Get **VERCEL_TOKEN**, **VERCEL_ORG_ID**, **VERCEL_PROJECT_ID** from Vercel account settings
5. In GitHub repo → **Settings → Secrets and variables → Actions**, add:
   - `VERCEL_TOKEN`
   - `VERCEL_ORG_ID`
   - `VERCEL_PROJECT_ID`
   - `DATABASE_URL`
   - `NEXTAUTH_URL`
   - `NEXTAUTH_SECRET`
   - `GROQ_API_KEY`
   - `HF_API_KEY`

### Option B: Vercel CLI (Manual)

```powershell
npm install -g vercel
vercel login
vercel
# Follow prompts, then add env vars in Vercel dashboard
```

---

## Step 6: Auto-Deploy on Every Push

Once GitHub Actions secrets are set, every `git push` to `main` will:
1. Install dependencies
2. Generate Prisma client
3. Build Next.js app
4. Deploy to Vercel production

---

## Git Commands Cheat Sheet

```powershell
# Check status
git status

# Stage all changes
git add .

# Commit
git commit -m "Your message"

# Push to GitHub (triggers auto-deploy)
git push
```

---

## Cost: $0 Forever

| Service | Free Tier |
|---------|-----------|
| GitHub | Free |
| Vercel | Free (Hobby) |
| Supabase | Free (500 MB DB) |
| Groq | Free (~14k requests/day) |
| Hugging Face | Free |
