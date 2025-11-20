#!/bin/bash

# Script untuk update semua image URLs dengan production URL
# Usage: bash update-urls.sh https://your-app.replit.app

if [ -z "$1" ]; then
  echo "❌ Error: Production URL diperlukan"
  echo "Usage: bash update-urls.sh https://your-app.replit.app"
  exit 1
fi

PROD_URL="$1"

# Hapus trailing slash
PROD_URL="${PROD_URL%/}"

echo "🔄 Updating URLs dengan: $PROD_URL"

# Backup file
cp client/index.html client/index.html.backup

# Replace semua /og-image.png dengan full URL
sed -i 's|"/og-image.png"|"'"$PROD_URL"'/og-image.png"|g' client/index.html
sed -i "s|'/og-image.png'|'$PROD_URL/og-image.png'|g" client/index.html

# Replace /favicon.png juga
sed -i 's|"/favicon.png"|"'"$PROD_URL"'/favicon.png"|g' client/index.html
sed -i "s|'/favicon.png'|'$PROD_URL/favicon.png'|g" client/index.html

echo "✅ URLs berhasil diupdate!"
echo "📋 Backup tersimpan di: client/index.html.backup"
echo ""
echo "Silakan check file client/index.html dan republish!"

