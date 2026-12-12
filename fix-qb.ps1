$p = 'C:\Users\Chetan\siliconverse-ai-free/src/app/question-bank/page.tsx'
$c = Get-Content $p -Raw
$c = $c -replace '\)\)\)\r?\n', '))}\r\n'
Set-Content $p $c
Write-Host "Fixed question-bank"
