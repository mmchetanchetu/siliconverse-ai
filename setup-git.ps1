# SiliconVerse AI — Git Setup & Deploy Script
# Run this in PowerShell from the project folder:
#   cd C:\Users\Chetan\siliconverse-ai-free
#   .\setup-git.ps1

Write-Host "🚀 SiliconVerse AI — Git Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Check if git is installed
$git = Get-Command git -ErrorAction SilentlyContinue
if (-not $git) {
    Write-Host "❌ Git is not installed. Install from https://git-scm.com" -ForegroundColor Red
    exit 1
}
Write-Host "✅ Git found: $($git.Version)" -ForegroundColor Green

# Check if we're in the right folder
$current = Get-Location
Write-Host "📁 Current folder: $current" -ForegroundColor Yellow

# Initialize git repo
Write-Host "`n📦 Initializing git repository..." -ForegroundColor Cyan
git init
if ($LASTEXITCODE -ne 0) { Write-Host "❌ git init failed" -ForegroundColor Red; exit 1 }
Write-Host "✅ Git initialized" -ForegroundColor Green

# Check if .gitignore exists
if (-not (Test-Path ".gitignore")) {
    Write-Host "❌ .gitignore not found!" -ForegroundColor Red
    exit 1
}
Write-Host "✅ .gitignore present" -ForegroundColor Green

# Stage all files
Write-Host "`n📦 Staging files..." -ForegroundColor Cyan
git add .
$fileCount = (git status --porcelain | Measure-Object -Line).Count
Write-Host "✅ Staged $fileCount files" -ForegroundColor Green

# Commit
Write-Host "`n📦 Committing..." -ForegroundColor Cyan
git commit -m "Initial SiliconVerse AI - Free VLSI Learning Platform"
if ($LASTEXITCODE -ne 0) { Write-Host "❌ git commit failed" -ForegroundColor Red; exit 1 }
Write-Host "✅ Committed" -ForegroundColor Green

# Rename branch to main
git branch -M main
Write-Host "✅ Branch renamed to main" -ForegroundColor Green

# Prompt for GitHub repo URL
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "🔗 NEXT STEP: Connect to GitHub" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Go to https://github.com/new" -ForegroundColor Yellow
Write-Host "2. Create repository: siliconverse-ai" -ForegroundColor Yellow
Write-Host "3. DO NOT initialize with README" -ForegroundColor Yellow
Write-Host "4. Copy the repository URL (looks like: https://github.com/YOURNAME/siliconverse-ai.git)" -ForegroundColor Yellow
Write-Host ""
$repoUrl = Read-Host "Paste your GitHub repository URL here (or press Enter to skip)"

if ($repoUrl -and $repoUrl.Trim() -ne "") {
    Write-Host "`n📦 Adding remote origin..." -ForegroundColor Cyan
    git remote add origin $repoUrl.Trim()
    
    Write-Host "`n📦 Pushing to GitHub..." -ForegroundColor Cyan
    git push -u origin main
    if ($LASTEXITCODE -eq 0) {
        Write-Host "`n✅ SUCCESS! Code pushed to GitHub" -ForegroundColor Green
        Write-Host "`n🔗 Next: Connect this repo to Vercel at https://vercel.com" -ForegroundColor Cyan
        Write-Host "   Add these env vars in Vercel dashboard:" -ForegroundColor Yellow
        Write-Host "     DATABASE_URL, NEXTAUTH_URL, NEXTAUTH_SECRET, GROQ_API_KEY, HF_API_KEY" -ForegroundColor Yellow
    } else {
        Write-Host "❌ Push failed. Check your repo URL and try again." -ForegroundColor Red
    }
} else {
    Write-Host "`n⏭️  Skipped remote setup. Run these commands manually later:" -ForegroundColor Yellow
    Write-Host "   git remote add origin https://github.com/YOURNAME/siliconverse-ai.git" -ForegroundColor Yellow
    Write-Host "   git push -u origin main" -ForegroundColor Yellow
}

Write-Host "`n🎉 Setup complete!" -ForegroundColor Cyan
Write-Host "Read DEPLOY.md for full Vercel + Supabase setup instructions." -ForegroundColor Cyan
