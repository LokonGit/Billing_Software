# BillBook - remove files that no longer exist in this version.
# Run from the frontend root (the folder that contains package.json):  powershell -ExecutionPolicy Bypass -File .\delete-obsolete.ps1
if (-not (Test-Path package.json)) { Write-Error "Run this script from the frontend root folder."; exit 1 }
$files = @(
  "src/components/dashboard/ClientDetails.tsx",
  "src/components/dashboard/ClientFormModal.tsx",
  "src/components/dashboard/ClientOverviewTable.tsx",
  "src/components/layout/ThemeToggle.tsx",
  "src/lib/mock/bills.ts",
  "src/lib/mock/clients.ts",
  "src/lib/mock/masters.ts",
  "src/lib/mock/random.ts",
  "src/lib/store/useClientStore.ts",
  "src/types/clients.ts"
)
foreach ($f in $files) { if (Test-Path $f) { Remove-Item -Force $f; Write-Host "deleted $f" } }
if (Test-Path src/lib/mock) { Remove-Item -Recurse -Force src/lib/mock }
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
Write-Host "Obsolete files removed. Now run: npm install"
