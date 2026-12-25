@echo off
REM BillBook - remove files that no longer exist in this version.
REM Run from the frontend root (the folder that contains package.json).
if not exist package.json (
  echo Run this script from the frontend root folder.
  exit /b 1
)
if exist "src\components\dashboard\ClientDetails.tsx" del /f /q "src\components\dashboard\ClientDetails.tsx"
if exist "src\components\dashboard\ClientFormModal.tsx" del /f /q "src\components\dashboard\ClientFormModal.tsx"
if exist "src\components\dashboard\ClientOverviewTable.tsx" del /f /q "src\components\dashboard\ClientOverviewTable.tsx"
if exist "src\components\layout\ThemeToggle.tsx" del /f /q "src\components\layout\ThemeToggle.tsx"
if exist "src\lib\mock\bills.ts" del /f /q "src\lib\mock\bills.ts"
if exist "src\lib\mock\clients.ts" del /f /q "src\lib\mock\clients.ts"
if exist "src\lib\mock\masters.ts" del /f /q "src\lib\mock\masters.ts"
if exist "src\lib\mock\random.ts" del /f /q "src\lib\mock\random.ts"
if exist "src\lib\store\useClientStore.ts" del /f /q "src\lib\store\useClientStore.ts"
if exist "src\types\clients.ts" del /f /q "src\types\clients.ts"
if exist "src\lib\mock" rmdir /s /q "src\lib\mock"
if exist ".next" rmdir /s /q ".next"
echo Obsolete files removed. Now run: npm install
