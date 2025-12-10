#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   Stopping News App Docker Services   ${NC}"
echo -e "${BLUE}========================================${NC}"

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_DIR"

# Parse arguments
COMPOSE_FILE="docker-compose.dev.yml"
REMOVE_VOLUMES=""

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --prod|-p) COMPOSE_FILE="docker-compose.yml" ;;
        --volumes|-v) REMOVE_VOLUMES="-v" ;;
        --clean|-c) REMOVE_VOLUMES="-v --rmi local" ;;
        *) echo "Unknown parameter: $1"; exit 1 ;;
    esac
    shift
done

echo -e "${GREEN}Using compose file: ${COMPOSE_FILE}${NC}"

# Stop containers
echo -e "${YELLOW}Stopping containers...${NC}"
docker-compose -f "$COMPOSE_FILE" down $REMOVE_VOLUMES

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}   All services stopped!${NC}"
echo -e "${GREEN}========================================${NC}"

if [ -n "$REMOVE_VOLUMES" ]; then
    echo -e "${YELLOW}Volumes have been removed.${NC}"
fi
