# Start BenefitPulse Backend (FastAPI)
Set-Location -Path "$PSScriptRoot\backend"
Write-Host "Starting BenefitPulse Backend on http://localhost:8000 ..."
Write-Host "API Docs available at: http://localhost:8000/docs"
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
