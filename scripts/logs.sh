#!/bin/bash

# Colors for output
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_DIR"

# Parse arguments
COMPOSE_FILE="docker-compose.dev.yml"
SERVICE=""

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --prod|-p) COMPOSE_FILE="docker-compose.yml" ;;
        --app|-a) SERVICE="app" ;;
        --mysql|-m) SERVICE="mysql" ;;
        --redis|-r) SERVICE="redis" ;;
        *) SERVICE="$1" ;;
    esac
    shift
done

echo -e "${BLUE}Showing logs (Ctrl+C to exit)...${NC}"
echo ""

docker-compose -f "$COMPOSE_FILE" logs -f $SERVICE
