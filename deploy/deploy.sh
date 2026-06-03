#!/bin/bash
# ERPflash Deployment Script
# Usage: bash deploy/deploy.sh

set -e

echo "=== ERPflash Deployment ==="

# 1. Install dependencies
echo "[1/5] Installing dependencies..."
npm ci --production=false

# 2. Build frontend
echo "[2/5] Building frontend..."
cd packages/web
npx vite build
cd ../..

# 3. Build server
echo "[3/5] Building server..."
cd packages/server
npx tsc
cd ../..

# 4. Run database migrations
echo "[4/5] Running database migrations..."
cd packages/server
npx knex migrate:latest --knexfile knexfile.ts
cd ../..

# 5. Restart server (PM2 recommended)
echo "[5/5] Starting server..."
if command -v pm2 &> /dev/null; then
  pm2 restart erpflash || pm2 start packages/server/dist/index.js --name erpflash
  pm2 save
else
  echo "PM2 not installed. Starting with Node directly..."
  echo "Install PM2 for production: npm install -g pm2"
  node packages/server/dist/index.js
fi

echo "=== Deployment Complete ==="
echo "Frontend: http://localhost (via Nginx)"
echo "API:      http://localhost:3000/api/health"
