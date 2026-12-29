import redis
from typing import Optional
from decouple import config
import json
import logging
import asyncio
from functools import wraps

logger = logging.getLogger(__name__)

# Redis configuration
REDIS_URL = config("REDIS_URL", default="redis://localhost:6379")

# Synchronous Redis client
redis_client: Optional[redis.Redis] = None

def get_redis_client() -> redis.Redis:
    """Get synchronous Redis client"""
    global redis_client
    if redis_client is None:
        try:
            redis_client = redis.from_url(REDIS_URL, decode_responses=True)
            # Test connection
            redis_client.ping()
            logger.info("Redis connection established successfully")
        except Exception as e:
            logger.error(f"Failed to connect to Redis: {e}")
            raise
    return redis_client

def run_async_redis_operation(func):
    """Decorator to run Redis operations in thread pool for async compatibility"""
    @wraps(func)
    async def wrapper(*args, **kwargs):
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, func, *args, **kwargs)
    return wrapper

# Async wrapper for Redis operations
class AsyncRedisWrapper:
    def __init__(self):
        self.client = None
    
    def _get_client(self):
        if self.client is None:
            self.client = get_redis_client()
        return self.client
    
    @run_async_redis_operation
    def ping(self):
        return self._get_client().ping()
    
    @run_async_redis_operation
    def set(self, key, value, ex=None):
        return self._get_client().set(key, value, ex=ex)
    
    @run_async_redis_operation
    def setex(self, key, time, value):
        return self._get_client().setex(key, time, value)
    
    @run_async_redis_operation
    def get(self, key):
        return self._get_client().get(key)
    
    @run_async_redis_operation
    def delete(self, key):
        return self._get_client().delete(key)
    
    @run_async_redis_operation
    def exists(self, key):
        return self._get_client().exists(key)
    
    @run_async_redis_operation
    def expire(self, key, time):
        return self._get_client().expire(key, time)
    
    @run_async_redis_operation
    def ttl(self, key):
        return self._get_client().ttl(key)
    
    @run_async_redis_operation
    def zremrangebyscore(self, key, min_score, max_score):
        return self._get_client().zremrangebyscore(key, min_score, max_score)
    
    @run_async_redis_operation
    def zcard(self, key):
        return self._get_client().zcard(key)
    
    @run_async_redis_operation
    def zadd(self, key, mapping):
        return self._get_client().zadd(key, mapping)

# Global async Redis client
async_redis_client = AsyncRedisWrapper()

async def get_async_redis_client():
    """Get async Redis client"""
    return async_redis_client

async def close_redis_connections():
    """Close Redis connections"""
    global redis_client
    if redis_client:
        redis_client.close()
        redis_client = None

# Session management functions
class RedisSessionManager:
    """Redis-based session management"""
    
    def __init__(self):
        self.prefix = "session:"
        self.default_ttl = 3600 * 24 * 7  # 7 days
    
    async def create_session(self, user_id: str, session_data: dict, ttl: Optional[int] = None) -> str:
        """Create a new session"""
        import secrets
        session_id = secrets.token_urlsafe(32)
        session_key = f"{self.prefix}{session_id}"
        
        session_payload = {
            "user_id": user_id,
            "created_at": str(datetime.utcnow()),
            **session_data
        }
        
        redis_client = await get_async_redis_client()
        await redis_client.setex(
            session_key, 
            ttl or self.default_ttl, 
            json.dumps(session_payload)
        )
        
        return session_id
    
    async def get_session(self, session_id: str) -> Optional[dict]:
        """Get session data"""
        session_key = f"{self.prefix}{session_id}"
        redis_client = await get_async_redis_client()
        
        session_data = await redis_client.get(session_key)
        if session_data:
            return json.loads(session_data)
        return None
    
    async def update_session(self, session_id: str, data: dict) -> bool:
        """Update session data"""
        session_key = f"{self.prefix}{session_id}"
        redis_client = await get_async_redis_client()
        
        # Get current session
        current_session = await self.get_session(session_id)
        if not current_session:
            return False
        
        # Update data
        current_session.update(data)
        
        # Get remaining TTL
        ttl = await redis_client.ttl(session_key)
        if ttl > 0:
            await redis_client.setex(session_key, ttl, json.dumps(current_session))
            return True
        return False
    
    async def delete_session(self, session_id: str) -> bool:
        """Delete session"""
        session_key = f"{self.prefix}{session_id}"
        redis_client = await get_async_redis_client()
        result = await redis_client.delete(session_key)
        return result > 0
    
    async def extend_session(self, session_id: str, ttl: Optional[int] = None) -> bool:
        """Extend session TTL"""
        session_key = f"{self.prefix}{session_id}"
        redis_client = await get_async_redis_client()
        result = await redis_client.expire(session_key, ttl or self.default_ttl)
        return result

# Cache management functions
class RedisCacheManager:
    """Redis-based caching"""
    
    def __init__(self):
        self.prefix = "cache:"
        self.default_ttl = 3600  # 1 hour
    
    async def set(self, key: str, value: any, ttl: Optional[int] = None) -> bool:
        """Set cache value"""
        cache_key = f"{self.prefix}{key}"
        redis_client = await get_async_redis_client()
        
        if isinstance(value, (dict, list)):
            value = json.dumps(value)
        
        result = await redis_client.setex(cache_key, ttl or self.default_ttl, str(value))
        return result
    
    async def get(self, key: str) -> Optional[str]:
        """Get cache value"""
        cache_key = f"{self.prefix}{key}"
        redis_client = await get_async_redis_client()
        return await redis_client.get(cache_key)
    
    async def get_json(self, key: str) -> Optional[dict]:
        """Get cache value as JSON"""
        value = await self.get(key)
        if value:
            try:
                return json.loads(value)
            except json.JSONDecodeError:
                return None
        return None
    
    async def delete(self, key: str) -> bool:
        """Delete cache value"""
        cache_key = f"{self.prefix}{key}"
        redis_client = await get_async_redis_client()
        result = await redis_client.delete(cache_key)
        return result > 0
    
    async def exists(self, key: str) -> bool:
        """Check if cache key exists"""
        cache_key = f"{self.prefix}{key}"
        redis_client = await get_async_redis_client()
        result = await redis_client.exists(cache_key)
        return result > 0

# Rate limiting functions
class RedisRateLimiter:
    """Redis-based rate limiting"""
    
    def __init__(self):
        self.prefix = "rate_limit:"
    
    async def is_allowed(self, key: str, limit: int, window: int) -> tuple[bool, dict]:
        """
        Check if request is allowed based on rate limit
        
        Args:
            key: Unique identifier (user_id, ip_address, etc.)
            limit: Maximum number of requests
            window: Time window in seconds
        
        Returns:
            (is_allowed, info_dict)
        """
        rate_key = f"{self.prefix}{key}"
        redis_client = await get_async_redis_client()
        
        current_time = int(time.time())
        pipe = redis_client.pipeline()
        
        # Remove old entries outside the window
        pipe.zremrangebyscore(rate_key, 0, current_time - window)
        
        # Count current requests
        pipe.zcard(rate_key)
        
        # Add current request
        pipe.zadd(rate_key, {str(current_time): current_time})
        
        # Set expiry
        pipe.expire(rate_key, window)
        
        results = await pipe.execute()
        current_requests = results[1]
        
        is_allowed = current_requests < limit
        
        return is_allowed, {
            "limit": limit,
            "remaining": max(0, limit - current_requests - 1),
            "reset_time": current_time + window,
            "current_requests": current_requests + 1
        }

# Initialize managers
session_manager = RedisSessionManager()
cache_manager = RedisCacheManager()
rate_limiter = RedisRateLimiter()

# Import datetime at the top
from datetime import datetime
import time