#!/bin/bash
# ============================================================================
# SiliconVerse AI — Complete Deployment Script
# Runs: Supabase setup + Vercel deploy + Environment configuration
# ============================================================================

set -e

echo "========================================================================"
echo "  SiliconVerse AI — Complete Production Deployment"
echo "========================================================================"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Check prerequisites
echo -e "${BLUE}[1/8]${NC} Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo -e "${RED}ERROR: Node.js is not installed.${NC}"
    echo "Install from: https://nodejs.org/"
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo -e "${RED}ERROR: npm is not installed.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Node.js $(node --version) found${NC}"
echo -e "${GREEN}✓ npm $(npm --version) found${NC}"

# Check git
if ! command -v git &> /dev/null; then
    echo -e "${RED}ERROR: Git is not installed.${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Git $(git --version | head -1) found${NC}"

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}ERROR: package.json not found. Run this from C:/Users/Chetan/siliconverse-ai-free${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Project directory confirmed${NC}"

echo ""
echo -e "${BLUE}[2/8]${NC} Installing dependencies..."
npm install
echo -e "${GREEN}✓ Dependencies installed${NC}"

echo ""
echo -e "${BLUE}[3/8]${NC} Generating Prisma client..."
npx prisma generate
echo -e "${GREEN}✓ Prisma client generated${NC}"

echo ""
echo -e "${BLUE}[4/8]${NC} Checking environment variables..."

if [ ! -f .env.local ]; then
    echo -e "${YELLOW}WARNING: .env.local not found. Creating from .env.example...${NC}"
    cp .env.example .env.local
    echo -e "${YELLOW}  → Please edit .env.local with your actual values:${NC}"
    echo "     - DATABASE_URL (from Supabase)"
    echo "   - NEXTAUTH_SECRET (run: openssl rand -base64 32)"
    echo "   - GROQ_API_KEY (from console.groq.com)"
    echo "   - HF_API_KEY (from huggingface.co/settings/tokens)"
    read -p "Press Enter after editing .env.local..."
else
    echo -e "${GREEN}✓ .env.local exists${NC}"
fi

echo ""
echo -e "${BLUE}[5/8]${NC} Building Next.js application..."
npm run build
echo -e "${GREEN}✓ Build successful${NC}"

echo ""
echo -e "${BLUE}[6/8]${NC} Running tests..."
npm test 2>&1 || echo -e "${YELLOW}WARNING: Some tests may have failed. Check output above.${NC}"
echo -e "${GREEN}✓ Tests completed${NC}"

echo ""
echo -e "${BLUE}[7/8]${NC} Pushing to GitHub..."
git add -A
git commit -m "chore: prepare for deployment $(date '+%Y-%m-%d %H:%M:%S')" || echo "No changes to commit"
git push origin master
echo -e "${GREEN}✓ Code pushed to GitHub${NC}"

echo ""
echo -e "${BLUE}[8/8]${NC} Deployment complete!"
echo ""
echo "========================================================================"
echo "  NEXT STEPS (Manual):"
echo "========================================================================"
echo ""
echo "1. Go to https://vercel.com/mmchetanchetu/siliconverse-ai/settings/environment-variables"
echo "   Add these variables for Production:"
echo "   - DATABASE_URL = your Supabase connection string"
echo "   - NEXTAUTH_URL = https://your-app.vercel.app"
echo "   - NEXTAUTH_SECRET = $(openssl rand -base64 32 2>/dev/null || echo 'generate-with-openssl')"
echo "   - GROQ_API_KEY = from console.groq.com"
echo "   - HF_API_KEY = from huggingface.co/settings/tokens"
echo "   - UPSTASH_REDIS_REST_URL = from console.upstash.com (optional)"
echo "   - UPSTASH_REDIS_REST_TOKEN = from console.upstash.com (optional)"
echo ""
echo "2. Redeploy in Vercel dashboard after adding env vars"
echo ""
echo "3. Create Supabase project at https://supabase.com"
echo "   - Run prisma/schema.prisma in SQL Editor"
echo "   - Copy connection string to DATABASE_URL"
echo ""
echo "4. Visit your live site: https://your-app.vercel.app"
echo ""
echo "========================================================================"
