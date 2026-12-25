#!/bin/sh
# BillBook - remove files that no longer exist in this version. Run from the frontend root.
[ -f package.json ] || { echo "Run this script from the frontend root folder."; exit 1; }
rm -f "src/components/dashboard/ClientDetails.tsx"
rm -f "src/components/dashboard/ClientFormModal.tsx"
rm -f "src/components/dashboard/ClientOverviewTable.tsx"
rm -f "src/components/layout/ThemeToggle.tsx"
rm -f "src/lib/mock/bills.ts"
rm -f "src/lib/mock/clients.ts"
rm -f "src/lib/mock/masters.ts"
rm -f "src/lib/mock/random.ts"
rm -f "src/lib/store/useClientStore.ts"
rm -f "src/types/clients.ts"
rmdir src/lib/mock 2>/dev/null || true
rm -rf .next
echo "Obsolete files removed. Now run: npm install"
