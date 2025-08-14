#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Starting Full-Stack Development Servers${NC}"
echo -e "${YELLOW}=======================================${NC}"

# Function to cleanup background processes on script exit
cleanup() {
    echo -e "\n${YELLOW}🛑 Shutting down servers...${NC}"
    kill $(jobs -p) 2>/dev/null
    exit
}

# Trap cleanup function on script exit
trap cleanup SIGINT SIGTERM EXIT

# Check if backend virtual environment exists
if [ ! -d "backend/venv" ]; then
    echo -e "${YELLOW}📦 Setting up backend virtual environment...${NC}"
    cd backend
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    cd ..
    echo -e "${GREEN}✅ Backend environment setup complete${NC}"
fi

# Check if frontend node_modules exists
if [ ! -d "frontend/node_modules" ]; then
    echo -e "${YELLOW}📦 Installing frontend dependencies...${NC}"
    cd frontend
    npm install
    cd ..
    echo -e "${GREEN}✅ Frontend dependencies installed${NC}"
fi

echo -e "${BLUE}🔧 Starting Backend Server (FastAPI)...${NC}"
cd backend
source venv/bin/activate
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

echo -e "${BLUE}🔧 Starting Frontend Server (Next.js)...${NC}"
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

# Wait a moment for servers to start
sleep 3

echo -e "${GREEN}✅ Servers are starting up!${NC}"
echo -e "${YELLOW}=======================================${NC}"
echo -e "${GREEN}🌐 Frontend: ${BLUE}http://localhost:3000${NC}"
echo -e "${GREEN}🔧 Backend API: ${BLUE}http://localhost:8000${NC}"
echo -e "${GREEN}📚 API Docs: ${BLUE}http://localhost:8000/docs${NC}"
echo -e "${YELLOW}=======================================${NC}"
echo -e "${YELLOW}Press Ctrl+C to stop both servers${NC}"

# Wait for background processes
wait