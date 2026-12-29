#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Starting Full-Stack Development Servers${NC}"
echo -e "${YELLOW}=======================================${NC}"

# Check if Python 3 is available
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}❌ Python 3 is not installed or not in PATH${NC}"
    exit 1
fi

# Check if Node.js is available
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed or not in PATH${NC}"
    exit 1
fi

# Check if Docker is available
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed or not in PATH${NC}"
    echo -e "${YELLOW}Please install Docker Desktop and try again${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Prerequisites check passed${NC}"

# ─────────────────────────────────────────
# Docker: Start PostgreSQL + Redis
# ─────────────────────────────────────────
echo -e "${YELLOW}🐳 Starting Docker services (PostgreSQL + Redis)...${NC}"

if ! docker info &> /dev/null; then
    echo -e "${RED}❌ Docker daemon is not running. Please start Docker Desktop.${NC}"
    exit 1
fi

docker compose up -d postgres redis

# Wait for PostgreSQL to be healthy
echo -e "${YELLOW}⏳ Waiting for PostgreSQL to be ready...${NC}"
for i in {1..30}; do
    if docker compose exec -T postgres pg_isready -U postgres -d mynewapp &> /dev/null; then
        echo -e "${GREEN}✅ PostgreSQL is ready${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${RED}❌ PostgreSQL did not become ready in time${NC}"
        exit 1
    fi
    sleep 1
done

# Wait for Redis to be healthy
echo -e "${YELLOW}⏳ Waiting for Redis to be ready...${NC}"
for i in {1..15}; do
    if docker compose exec -T redis redis-cli ping &> /dev/null; then
        echo -e "${GREEN}✅ Redis is ready${NC}"
        break
    fi
    if [ $i -eq 15 ]; then
        echo -e "${RED}❌ Redis did not become ready in time${NC}"
        exit 1
    fi
    sleep 1
done

# ─────────────────────────────────────────
# Function to cleanup on script exit
# ─────────────────────────────────────────
cleanup() {
    echo -e "\n${YELLOW}🛑 Shutting down servers...${NC}"
    kill $(jobs -p) 2>/dev/null

    if [[ "$VIRTUAL_ENV" != "" ]]; then
        deactivate 2>/dev/null || true
    fi

    echo -e "${YELLOW}🐳 Stopping Docker services...${NC}"
    docker compose stop postgres redis

    echo -e "${GREEN}✅ All services stopped${NC}"
    exit
}

trap cleanup SIGINT SIGTERM EXIT

# ─────────────────────────────────────────
# Backend setup
# ─────────────────────────────────────────
if [ ! -d "backend/venv" ]; then
    echo -e "${YELLOW}📦 Creating backend virtual environment...${NC}"
    cd backend
    python3 -m venv venv
    echo -e "${GREEN}✅ Virtual environment created${NC}"
    cd ..
fi

echo -e "${YELLOW}📦 Setting up backend dependencies...${NC}"
cd backend
source venv/bin/activate

if ! python -c "import fastapi, sqlalchemy, psycopg2, redis" 2>/dev/null; then
    echo -e "${YELLOW}Installing backend dependencies...${NC}"
    pip install --upgrade pip -q
    pip install -r requirements.txt -q
    echo -e "${GREEN}✅ Dependencies installed${NC}"
else
    echo -e "${GREEN}✅ Dependencies already installed${NC}"
fi

# Run database init (creates tables + seed data if needed)
echo -e "${YELLOW}🗄️  Initialising database schema...${NC}"
if python init_database.py 2>/dev/null; then
    echo -e "${GREEN}✅ Database schema ready${NC}"
else
    echo -e "${RED}❌ Database init failed — check logs above${NC}"
fi

# Test database connection
echo -e "${YELLOW}🔗 Testing database connection...${NC}"
if python -c "from database import engine; engine.connect().close()" 2>/dev/null; then
    echo -e "${GREEN}✅ Database connection successful${NC}"
else
    echo -e "${RED}❌ Database connection failed. Check your .env file${NC}"
fi

deactivate
cd ..
echo -e "${GREEN}✅ Backend setup complete${NC}"

# ─────────────────────────────────────────
# Frontend setup
# ─────────────────────────────────────────
if [ ! -d "frontend/node_modules" ]; then
    echo -e "${YELLOW}📦 Installing frontend dependencies...${NC}"
    cd frontend && npm install && cd ..
    echo -e "${GREEN}✅ Frontend dependencies installed${NC}"
fi

# ─────────────────────────────────────────
# Start servers
# ─────────────────────────────────────────
echo -e "${BLUE}🔧 Starting Backend Server (FastAPI)...${NC}"
cd backend
source venv/bin/activate
python main.py &
BACKEND_PID=$!
cd ..

echo -e "${BLUE}🔧 Starting Frontend Server (Next.js)...${NC}"
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

echo -e "${YELLOW}⏳ Waiting for servers to start...${NC}"
sleep 5

BACKEND_READY=false
for i in {1..10}; do
    if curl -s http://localhost:8000/api/health >/dev/null 2>&1; then
        BACKEND_READY=true
        break
    fi
    sleep 1
done

echo -e "${GREEN}✅ Servers are ready!${NC}"
echo -e "${YELLOW}=======================================${NC}"
if [ "$BACKEND_READY" = true ]; then
    echo -e "${GREEN}🔧 Backend API:   ${BLUE}http://localhost:8000 ✅${NC}"
    echo -e "${GREEN}📚 API Docs:      ${BLUE}http://localhost:8000/docs${NC}"
    echo -e "${GREEN}🏥 Health Check:  ${BLUE}http://localhost:8000/api/health${NC}"
else
    echo -e "${RED}🔧 Backend API:   ${BLUE}http://localhost:8000 ❌ (still starting...)${NC}"
fi
echo -e "${GREEN}🌐 Frontend:      ${BLUE}http://localhost:3000${NC}"
echo -e "${GREEN}🐳 PostgreSQL:    ${BLUE}localhost:5432  (db: mynewapp, user: postgres)${NC}"
echo -e "${GREEN}🐳 Redis:         ${BLUE}localhost:6379${NC}"
echo -e "${YELLOW}=======================================${NC}"
echo -e "${YELLOW}Press Ctrl+C to stop all servers + Docker services${NC}"

wait
