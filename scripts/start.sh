#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   Starting News App Docker Services   ${NC}"
echo -e "${BLUE}========================================${NC}"

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${YELLOW}Docker is not running. Please start Docker first.${NC}"
    exit 1
fi

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_DIR"

# Check for .env file
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}Warning: .env file not found!${NC}"
fi

# Parse arguments
BUILD_FLAG=""
DETACH_FLAG="-d"
COMPOSE_FILE="docker-compose.dev.yml"

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --build|-b) BUILD_FLAG="--build" ;;
        --attach|-a) DETACH_FLAG="" ;;
        --prod|-p) COMPOSE_FILE="docker-compose.yml" ;;
        *) echo "Unknown parameter: $1"; exit 1 ;;
    esac
    shift
done

echo -e "${GREEN}Using compose file: ${COMPOSE_FILE}${NC}"

# Start containers
echo -e "${GREEN}Starting containers...${NC}"
docker-compose -f "$COMPOSE_FILE" up $BUILD_FLAG $DETACH_FLAG

if [ -n "$DETACH_FLAG" ]; then
    echo ""
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}   Services are running!${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo -e "${BLUE}Available URLs:${NC}"
    echo -e "  API Server:      http://localhost:5000"
    echo -e "  phpMyAdmin:      http://localhost:8080"
    echo -e "  Redis Commander: http://localhost:8081"
    echo ""
    echo -e "${YELLOW}Commands:${NC}"
    echo -e "  View logs:       docker-compose -f $COMPOSE_FILE logs -f"
    echo -e "  Stop services:   ./scripts/stop.sh"
    echo -e "  Run migrations:  docker-compose -f $COMPOSE_FILE exec app pnpm migration"
    echo ""
fi
