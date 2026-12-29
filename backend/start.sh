#!/bin/bash

echo "🚀 Starting Backend Server..."
echo "=================================="

# Check if dependencies are installed
if ! python -c "import fastapi, sqlalchemy, psycopg2" 2>/dev/null; then
    echo "❌ Missing dependencies. Installing..."
    pip install -r requirements.txt
fi

# Check database connection
echo "🔗 Testing database connection..."
python -c "from database import engine; engine.connect().close(); print('✅ Database connection successful')" || {
    echo "❌ Database connection failed. Check your .env file"
    exit 1
}

echo ""
echo "🌟 Backend server starting on http://localhost:8000"
echo "📖 API Documentation: http://localhost:8000/docs"
echo "🏥 Health Check: http://localhost:8000/api/health"
echo ""
echo "Press Ctrl+C to stop the server"
echo "=================================="

# Start the server
python main.py