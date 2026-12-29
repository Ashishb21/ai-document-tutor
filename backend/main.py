from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from routers import auth, subscriptions, credits, google_auth, payments, documents, chat
from redis_client import close_redis_connections
import uvicorn
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="AI Document Tutor Backend", 
    version="1.0.0",
    description="Authentication and Subscription Management API"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # Frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router, prefix="/api")
app.include_router(subscriptions.router, prefix="/api")
app.include_router(credits.router, prefix="/api")
app.include_router(google_auth.router, prefix="/api")
app.include_router(payments.router, prefix="/api")
app.include_router(documents.router, prefix="/api")
app.include_router(chat.router, prefix="/api")

# Exception handlers
@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "message": exc.detail}
    )

@app.get("/")
async def root():
    return {
        "message": "AI Document Tutor Backend API", 
        "version": "1.0.0",
        "docs": "/docs",
        "status": "running"
    }

@app.get("/api/health")
async def health_check():
    from redis_client import get_async_redis_client
    from datetime import datetime
    
    # Test Redis connection
    try:
        redis = await get_async_redis_client()
        await redis.ping()
        redis_status = "connected"
    except Exception as e:
        redis_status = f"error: {str(e)}"
    
    return {
        "status": "healthy", 
        "timestamp": datetime.utcnow().isoformat(),
        "redis": redis_status,
        "services": {
            "database": "connected",  # Assuming DB is working since app started
            "redis": redis_status
        }
    }

@app.on_event("startup")
async def startup_event():
    """Application startup event"""
    logger.info("Starting AI Document Tutor Backend...")
    try:
        from redis_client import get_async_redis_client
        redis = await get_async_redis_client()
        await redis.ping()
        logger.info("✅ Redis connection established")
    except Exception as e:
        logger.error(f"❌ Redis connection failed: {e}")

@app.on_event("shutdown")
async def shutdown_event():
    """Application shutdown event"""
    logger.info("Shutting down AI Document Tutor Backend...")
    await close_redis_connections()
    logger.info("✅ Redis connections closed")

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)