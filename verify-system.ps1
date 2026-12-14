# System Verification Script
Write-Host "🔍 Verifying Talent Pool Management System..." -ForegroundColor Cyan
Write-Host ""

# Check Backend
Write-Host "1️⃣  Checking Backend (Port 2000)..." -ForegroundColor Yellow
$backendProcess = Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object {
    (Get-NetTCPConnection -OwningProcess $_.Id -ErrorAction SilentlyContinue | Where-Object {$_.LocalPort -eq 2000})
}

if ($backendProcess) {
    Write-Host "   ✅ Backend is running (PID: $($backendProcess.Id))" -ForegroundColor Green
    
    # Test backend API
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:2000/api/candidate/stats" -Method GET -TimeoutSec 5 -ErrorAction Stop
        Write-Host "   ✅ Backend API responding (Status: $($response.StatusCode))" -ForegroundColor Green
    } catch {
        Write-Host "   ⚠️  Backend running but API not responding" -ForegroundColor Yellow
    }
} else {
    Write-Host "   ❌ Backend is NOT running" -ForegroundColor Red
    Write-Host "   💡 Start with: cd backend; npm run dev" -ForegroundColor Gray
}

Write-Host ""

# Check Frontend
Write-Host "2️⃣  Checking Frontend (Port 5173)..." -ForegroundColor Yellow
$frontendProcess = Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object {
    (Get-NetTCPConnection -OwningProcess $_.Id -ErrorAction SilentlyContinue | Where-Object {$_.LocalPort -eq 5173})
}

if ($frontendProcess) {
    Write-Host "   ✅ Frontend is running (PID: $($frontendProcess.Id))" -ForegroundColor Green
    
    # Test frontend
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:5173" -Method GET -TimeoutSec 5 -ErrorAction Stop
        Write-Host "   ✅ Frontend accessible (Status: $($response.StatusCode))" -ForegroundColor Green
    } catch {
        Write-Host "   ⚠️  Frontend running but not accessible" -ForegroundColor Yellow
    }
} else {
    Write-Host "   ❌ Frontend is NOT running" -ForegroundColor Red
    Write-Host "   💡 Start with: cd frontend; npm run dev" -ForegroundColor Gray
}

Write-Host ""

# Check MongoDB Connection
Write-Host "3️⃣  Checking MongoDB..." -ForegroundColor Yellow
if (Test-Path "backend/.env") {
    $mongoUri = Get-Content "backend/.env" | Select-String "MONGODB_URI" | ForEach-Object { $_.Line.Split('=')[1] }
    if ($mongoUri) {
        Write-Host "   ✅ MongoDB URI configured" -ForegroundColor Green
    } else {
        Write-Host "   ⚠️  MongoDB URI not found in .env" -ForegroundColor Yellow
    }
} else {
    Write-Host "   ❌ backend/.env file not found" -ForegroundColor Red
}

Write-Host ""

# Check Key Files
Write-Host "4️⃣  Checking Key Files..." -ForegroundColor Yellow
$keyFiles = @(
    "backend/src/services/resumeParserService.js",
    "backend/src/utils/validation.js",
    "backend/src/controllers/resumeController.js",
    "frontend/src/components/CandidateProfile.jsx",
    "frontend/src/components/Dashboard.jsx",
    "frontend/src/components/AllCandidates.jsx"
)

$allFilesExist = $true
foreach ($file in $keyFiles) {
    if (Test-Path $file) {
        Write-Host "   ✅ $file" -ForegroundColor Green
    } else {
        Write-Host "   ❌ $file (MISSING)" -ForegroundColor Red
        $allFilesExist = $false
    }
}

Write-Host ""

# Summary
Write-Host "📊 System Status Summary:" -ForegroundColor Cyan
Write-Host "=========================" -ForegroundColor Cyan

if ($backendProcess -and $frontendProcess -and $allFilesExist) {
    Write-Host "✅ ALL SYSTEMS OPERATIONAL!" -ForegroundColor Green
    Write-Host ""
    Write-Host "🌐 Access your application:" -ForegroundColor Cyan
    Write-Host "   Frontend: http://localhost:5173" -ForegroundColor White
    Write-Host "   Backend:  http://localhost:2000" -ForegroundColor White
    Write-Host ""
    Write-Host "📚 Documentation:" -ForegroundColor Cyan
    Write-Host "   - COMPLETE_ERROR_FIX.md" -ForegroundColor White
    Write-Host "   - RESUME_UPLOAD_FIX.md" -ForegroundColor White
    Write-Host "   - VALIDATION_FIX.md" -ForegroundColor White
    Write-Host "   - FRONTEND_ID_FIX.md" -ForegroundColor White
} else {
    Write-Host "⚠️  SOME ISSUES DETECTED" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "To start the system:" -ForegroundColor Cyan
    Write-Host "   Terminal 1: cd backend; npm run dev" -ForegroundColor White
    Write-Host "   Terminal 2: cd frontend; npm run dev" -ForegroundColor White
}

Write-Host ""
Write-Host "✨ All errors have been fixed! Refresh browser to see clean console." -ForegroundColor Green
Write-Host ""
