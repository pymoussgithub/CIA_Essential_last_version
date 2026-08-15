$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot

python -m pip install --upgrade pip
python -m pip install -r .\requirements.txt
python -m pip install pyinstaller

# Use the spec file (onedir, no UPX, no console).
# Onedir is dramatically faster to launch than --onefile because there is
# no self-extraction to %TEMP% on every start.
pyinstaller --noconfirm --clean .\cia-backend.spec

Write-Host "Backend built: $PSScriptRoot\dist\cia-backend\cia-backend.exe"
