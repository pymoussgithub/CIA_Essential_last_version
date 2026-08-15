<#
.SYNOPSIS
    Compile l'application Cia Essentiel de bout en bout.

.DESCRIPTION
    1. Compile le backend Python (FastAPI) en .exe via PyInstaller (onedir).
    2. Installe les dépendances Node si nécessaire.
    3. Compile le frontend (Vite) puis package l'application Electron en
       version portable Windows. Le backend compilé est embarqué automatiquement
       via le champ `extraResources` du package.json.

.PARAMETER SkipBackend
    Saute la compilation du backend (utile si elle a déjà été faite).

.PARAMETER SkipFrontend
    Saute la compilation du frontend.

.PARAMETER Run
    Lance le .exe généré une fois la compilation terminée.

.EXAMPLE
    .\build_all.ps1
    .\build_all.ps1 -SkipBackend
    .\build_all.ps1 -Run
#>

[CmdletBinding()]
param(
    [switch]$SkipBackend,
    [switch]$SkipFrontend,
    [switch]$Run
)

$ErrorActionPreference = "Stop"
$startTime = Get-Date

# Always run from the script's directory so paths are predictable.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

function Write-Section($title) {
    Write-Host ""
    Write-Host ("=" * 70) -ForegroundColor Cyan
    Write-Host "  $title" -ForegroundColor Cyan
    Write-Host ("=" * 70) -ForegroundColor Cyan
}

function Get-PythonCmd {
    foreach ($candidate in @("py -3", "python", "python3")) {
        $parts = $candidate -split " ", 2
        $exe = $parts[0]
        try {
            & $exe @($parts[1..($parts.Length - 1)]) --version *> $null
            if ($LASTEXITCODE -eq 0) { return $candidate }
        } catch {
            # try next
        }
    }
    throw "Python n'est pas installé ou pas dans le PATH (essayé: py, python, python3)."
}

function Invoke-Native($description, [scriptblock]$block) {
    & $block
    if ($LASTEXITCODE -ne 0) {
        throw "Échec: $description (code $LASTEXITCODE)"
    }
}

# ---------------------------------------------------------------------------
# Sanity checks
# ---------------------------------------------------------------------------
Write-Section "Vérification des prérequis"

$pythonCmd = Get-PythonCmd
Write-Host "Python: $pythonCmd" -ForegroundColor Green

$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $npmCmd) {
    throw "npm n'est pas installé ou pas dans le PATH (Node.js requis)."
}
Write-Host "npm:    $($npmCmd.Source)" -ForegroundColor Green

# ---------------------------------------------------------------------------
# 1. Backend (PyInstaller -> backend/dist/cia-backend/cia-backend.exe)
# ---------------------------------------------------------------------------
if (-not $SkipBackend) {
    Write-Section "1/2  Compilation du backend (PyInstaller)"

    Push-Location (Join-Path $root "backend")
    try {
        # Clean previous build artifacts to avoid stale files.
        if (Test-Path "build") { Remove-Item "build" -Recurse -Force }
        if (Test-Path "dist")  { Remove-Item "dist"  -Recurse -Force }

        Invoke-Native "pip upgrade" {
            $parts = $pythonCmd -split " "
            & $parts[0] @($parts[1..($parts.Length - 1)]) -m pip install --upgrade pip
        }
        Invoke-Native "pip install requirements.txt" {
            $parts = $pythonCmd -split " "
            & $parts[0] @($parts[1..($parts.Length - 1)]) -m pip install -r requirements.txt
        }
        Invoke-Native "pip install pyinstaller" {
            $parts = $pythonCmd -split " "
            & $parts[0] @($parts[1..($parts.Length - 1)]) -m pip install pyinstaller
        }
        Invoke-Native "pyinstaller" {
            $parts = $pythonCmd -split " "
            & $parts[0] @($parts[1..($parts.Length - 1)]) -m PyInstaller --noconfirm --clean .\cia-backend.spec
        }
    } finally {
        Pop-Location
    }

    $backendExe = Join-Path $root "backend\dist\cia-backend\cia-backend.exe"
    if (-not (Test-Path $backendExe)) {
        throw "Le backend n'a pas été généré: $backendExe introuvable."
    }
    Write-Host "Backend OK -> $backendExe" -ForegroundColor Green
} else {
    Write-Section "1/2  Backend SAUTÉ (-SkipBackend)"
}

# ---------------------------------------------------------------------------
# 2. Frontend + packaging Electron (.exe portable)
# ---------------------------------------------------------------------------
if (-not $SkipFrontend) {
    Write-Section "2/2  Compilation du frontend + packaging Electron"

    Push-Location (Join-Path $root "frontend")
    try {
        if (-not (Test-Path "node_modules")) {
            Write-Host "Installation des dépendances npm..." -ForegroundColor Yellow
            Invoke-Native "npm install" { npm install }
        } else {
            Write-Host "node_modules déjà présent (skip npm install)." -ForegroundColor DarkGray
        }

        # `dist:win` = vite build + electron-builder --win nsis
        Invoke-Native "npm run dist:win" { npm run dist:win }
    } finally {
        Pop-Location
    }
} else {
    Write-Section "2/2  Frontend SAUTÉ (-SkipFrontend)"
}

# ---------------------------------------------------------------------------
# Locate the produced .exe
# ---------------------------------------------------------------------------
Write-Section "Résultat"

# electron-builder peut écrire dans plusieurs endroits selon la config.
# On cherche d'abord un .exe contenant "Portable" (artifactName configuré dans package.json),
# en excluant les .exe internes (win-unpacked = dossier décompressé pour debug).
$searchRoots = @(
    (Join-Path $root "frontend\dist-electron"),
    (Join-Path $root "frontend\dist"),
    (Join-Path $root "dist-electron")
) | Where-Object { Test-Path $_ }

$portableExe = $null
foreach ($r in $searchRoots) {
    $candidate = Get-ChildItem -Path $r -Filter "*.exe" -Recurse -ErrorAction SilentlyContinue `
        | Where-Object { $_.FullName -notmatch "win-unpacked" -and $_.Name -match "Setup" } `
        | Select-Object -First 1
    if ($candidate) { $portableExe = $candidate; break }
}
if (-not $portableExe) {
    foreach ($r in $searchRoots) {
        $candidate = Get-ChildItem -Path $r -Filter "*.exe" -Recurse -ErrorAction SilentlyContinue `
            | Where-Object { $_.FullName -notmatch "win-unpacked" } `
            | Sort-Object Length -Descending `
            | Select-Object -First 1
        if ($candidate) { $portableExe = $candidate; break }
    }
}

if ($portableExe) {
    Write-Host "Application générée :" -ForegroundColor Green
    Write-Host "  $($portableExe.FullName)" -ForegroundColor Green
} else {
    Write-Host "Aucun .exe trouvé. Vérifie frontend\dist-electron\ ou frontend\dist\." -ForegroundColor Yellow
}

$elapsed = (Get-Date) - $startTime
Write-Host ""
Write-Host ("Terminé en {0:mm\:ss}." -f $elapsed) -ForegroundColor Cyan

# ---------------------------------------------------------------------------
# Optionally launch the .exe
# ---------------------------------------------------------------------------
if ($Run -and $portableExe) {
    Write-Host ""
    Write-Host "Lancement de l'application..." -ForegroundColor Cyan
    Start-Process -FilePath $portableExe.FullName
}
