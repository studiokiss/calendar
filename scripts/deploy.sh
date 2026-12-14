#!/bin/bash
# =============================================================================
# Calendar - Deployment Script
# =============================================================================
# Usage:
#   ./scripts/deploy.sh
#
# Requirements:
#   - Node.js 20+
#   - PM2 (npm install -g pm2)
#   - sqlite3

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
APP_DIR="${APP_DIR:-$(pwd)}"
BACKUP_BEFORE_DEPLOY="${BACKUP_BEFORE_DEPLOY:-true}"
ENV_FILE="${ENV_FILE:-.env}"

echo -e "${GREEN}=== Calendar Deployment ===${NC}"
echo ""

# Check we're in the right directory
if [ ! -f "$APP_DIR/package.json" ]; then
    echo -e "${RED}Error: package.json not found. Run this script from the project root.${NC}"
    exit 1
fi

cd "$APP_DIR"

# Check environment file
if [ ! -f "$ENV_FILE" ]; then
    echo -e "${YELLOW}Warning: $ENV_FILE not found. Using environment variables.${NC}"
fi

# 1. Backup database: un échec stoppe le déploiement (set -e).
# Désactivable explicitement avec BACKUP_BEFORE_DEPLOY=false (premier déploiement).
if [ "$BACKUP_BEFORE_DEPLOY" = true ]; then
    echo -e "${YELLOW}>> Creating database backup...${NC}"
    npm run db:backup
else
    echo -e "${YELLOW}Backup disabled (BACKUP_BEFORE_DEPLOY=${BACKUP_BEFORE_DEPLOY})${NC}"
fi

# 2. Pull latest code (if git repo)
if [ -d ".git" ]; then
    echo -e "${YELLOW}>> Pulling latest code...${NC}"
    git pull origin main || git pull origin master || echo "Git pull skipped"
fi

# 3. Install dependencies
echo -e "${YELLOW}>> Installing dependencies...${NC}"
npm ci

# 4. Build application
echo -e "${YELLOW}>> Building application...${NC}"
npm run build

# 5. Run database migrations
echo -e "${YELLOW}>> Running database migrations...${NC}"
npm run db:migrate

# 6. Restart application with PM2
echo -e "${YELLOW}>> Restarting application...${NC}"
if command -v pm2 &> /dev/null; then
    if pm2 list | grep -q "calendar"; then
        pm2 restart calendar
    else
        pm2 start ecosystem.config.cjs --env production
    fi
    pm2 save
else
    echo -e "${YELLOW}PM2 not found. Starting with node...${NC}"
    npm run start:prod &
fi

# 7. Wait for startup
echo -e "${YELLOW}>> Waiting for application startup...${NC}"
sleep 3

# 8. Health check
echo -e "${YELLOW}>> Running health check...${NC}"
HEALTH_URL="http://localhost:${PORT:-3000}/health"
if curl -sf "$HEALTH_URL" > /dev/null; then
    echo -e "${GREEN}Health check passed!${NC}"
else
    echo -e "${RED}Health check failed! Check logs.${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}=== Deployment complete ===${NC}"
echo ""
echo "Application is running at: http://localhost:${PORT:-3000}"
echo "Health endpoint: $HEALTH_URL"
