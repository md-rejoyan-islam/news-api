#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   Running Database Migrations${NC}"
echo -e "${BLUE}========================================${NC}"

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_DIR"

# Parse arguments
COMPOSE_FILE="docker-compose.dev.yml"

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --prod|-p) COMPOSE_FILE="docker-compose.yml" ;;
        *) echo "Unknown parameter: $1"; exit 1 ;;
    esac
    shift
done

# Check if containers are running
if ! docker-compose -f "$COMPOSE_FILE" ps | grep -q "app"; then
    echo -e "${YELLOW}App container is not running. Start it first with ./scripts/start.sh${NC}"
    exit 1
fi

echo -e "${GREEN}Running migrations...${NC}"
docker-compose -f "$COMPOSE_FILE" exec app pnpm migration

echo ""
echo -e "${GREEN}Migrations completed!${NC}"
