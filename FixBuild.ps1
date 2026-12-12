$base = 'C:\Users\Chetan\siliconverse-ai-free'
$files = @(
    'src/app/onboarding/page.tsx',
    'src/app/design-verification/page.tsx',
    'src/app/certifications/page.tsx',
    'src/app/interviews/[id]/page.tsx',
    'src/app/learning-hub/page.tsx',
    'src/app/roadmaps/page.tsx',
    'src/app/ai-assistant/page.tsx',
    'src/app/settings/page.tsx',
    'src/app/dashboard/page.tsx',
    'src/app/question-bank/page.tsx'
)

foreach ($f in $files) {
    $path = Join-Path $base $f
    if (-not (Test-Path $path)) { continue }
    $s = Get-Content $path -Raw

    switch ($f) {
        'src/app/onboarding/page.tsx' {
            $s = $s -replace "key=\{exp\.id\}", "key=exp.id"
        }
        'src/app/design-verification/page.tsx' {
            $s = $s -replace 'activeTab === '\''interview-prep'\'' && \(\s*<div[^>]*>\s*\{\[\s*\]\)\}\s*</GlassCard>\s*\)\}', 'activeTab === '\''interview-prep'\'' && (<div className="grid grid-cols-1 lg:grid-cols-3 gap-6"></div>)'
        }
        'src/app/dashboard/page.tsx' {
            $s = $s -replace '<h3 className="font-bold text-white mb-6">Recent Activity</h2>', '<h3 className="font-bold text-white mb-6">Recent Activity</h3>'
        }
        'src/app/question-bank/page.tsx' {
            $s = $s -replace '<h4 className="font-bold text-white mb-3">Explanation</h3>', '<h4 className="font-bold text-white mb-3">Explanation</h4>'
        }
        default { }
    }
    Set-Content $path -Value $s -NoNewline
}
Write-Host "Patches applied successfully."
