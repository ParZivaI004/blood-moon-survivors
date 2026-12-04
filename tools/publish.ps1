# Publishes an update: commits every change in the game folder and pushes it to GitHub.
# GitHub Pages then redeploys automatically (usually within 1-2 minutes).
# Usage:  powershell -ExecutionPolicy Bypass -File tools\publish.ps1 -Message "What changed"
# Requires: git, and a GitHub CLI login ("gh auth login").
# Tip: pass the commit message in ASCII when running from cmd.exe, otherwise non-ASCII
#      characters may be garbled by the console codepage.
# IMPORTANT: keep this file ASCII-only (see serve.ps1).
param([Parameter(Mandatory = $true)][string]$Message)
$root = Split-Path -Parent $PSScriptRoot
$ErrorActionPreference = 'Continue'

function Find-Tool([string]$name, [string]$fallback) {
  $c = Get-Command $name -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  if (Test-Path -LiteralPath $fallback) { return $fallback }
  Write-Host ($name + ' was not found. Install it first.') -ForegroundColor Red
  exit 1
}
$git = Find-Tool 'git' (Join-Path $env:ProgramFiles 'Git\cmd\git.exe')
$gh = Find-Tool 'gh' (Join-Path $env:LOCALAPPDATA 'Programs\gh\bin\gh.exe')

Set-Location $root
if (-not (Test-Path -LiteralPath (Join-Path $root '.git'))) { Write-Host 'Not a git repository.' -ForegroundColor Red; exit 1 }

& $git add -A
$status = @(& $git status --porcelain)
if ($status.Count -eq 0) { Write-Host 'Nothing to publish: no changes since the last release.' -ForegroundColor Yellow; exit 0 }
Write-Host ('Changed files (' + $status.Count + '):')
$status | ForEach-Object { Write-Host ('  ' + $_) }

& $git commit -q -m $Message
if ($LASTEXITCODE -ne 0) { Write-Host 'Commit failed.' -ForegroundColor Red; exit 1 }
Write-Host ('Committed: ' + (& $git log --oneline -n 1))

# Push with the GitHub CLI login (does not touch the global git config). github.com can be
# unreachable for a few seconds on some networks, so retry a few times.
$helper = 'credential.helper=!' + ($gh -replace '\\', '/') + ' auth git-credential'
$pushed = $false
for ($i = 1; $i -le 6 -and -not $pushed; $i++) {
  $out = (& $git -c 'credential.helper=' -c $helper push origin HEAD:main 2>&1) -join [Environment]::NewLine
  if ($LASTEXITCODE -eq 0) { $pushed = $true; Write-Host $out }
  else { Write-Host ('Push failed (attempt ' + $i + '): ' + $out) -ForegroundColor Yellow; Start-Sleep -Seconds 4 }
}
if (-not $pushed) { Write-Host 'Could not push. Check the network and try again.' -ForegroundColor Red; exit 1 }
Write-Host ''
Write-Host 'Pushed. GitHub Pages will pick up the change within about 1-2 minutes.' -ForegroundColor Green
