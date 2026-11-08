# Deploy Supabase Edge Function

Write-Host "=== DEPLOY SUPABASE EDGE FUNCTION ===" -ForegroundColor Cyan
Write-Host ""

# Check if supabase CLI is installed
if (!(Get-Command supabase -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Supabase CLI not found!" -ForegroundColor Red
    Write-Host "Install: npm install -g supabase" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Supabase CLI found" -ForegroundColor Green

# Check if logged in
Write-Host "Checking login status..." -ForegroundColor Yellow
$loginCheck = supabase projects list 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Not logged in to Supabase" -ForegroundColor Red
    Write-Host "Run: supabase login" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Logged in to Supabase" -ForegroundColor Green

# Link project
Write-Host "Linking project..." -ForegroundColor Yellow
supabase link --project-ref gyttsftsqxapggejnnel

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to link project" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Project linked" -ForegroundColor Green

# Deploy function
Write-Host "Deploying create-user function..." -ForegroundColor Yellow
supabase functions deploy create-user

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to deploy function" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "🎉 Function deployed successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "Function URL:" -ForegroundColor Cyan
Write-Host "https://gyttsftsqxapggejnnel.supabase.co/functions/v1/create-user" -ForegroundColor White
Write-Host ""
Write-Host "✅ Now you can add employees directly from the web app!" -ForegroundColor Green
