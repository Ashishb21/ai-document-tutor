from datetime import datetime, timedelta
from typing import Optional
from fastapi import Depends, HTTPException, status, Request, Cookie
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from database import get_db
from models import User
from redis_client import session_manager, cache_manager
from auth import get_user_by_id, verify_token
import uuid
import secrets
import logging

logger = logging.getLogger(__name__)

# Enhanced security scheme that supports both JWT and Session tokens
security = HTTPBearer(auto_error=False)

class SessionAuth:
    """Enhanced authentication with Redis sessions"""
    
    @staticmethod
    async def create_user_session(
        user_id: str, 
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        remember_me: bool = False
    ) -> str:
        """Create a new user session in Redis"""
        session_data = {
            "user_id": user_id,
            "ip_address": ip_address,
            "user_agent": user_agent,
            "created_at": datetime.utcnow().isoformat(),
            "last_accessed": datetime.utcnow().isoformat(),
            "remember_me": remember_me
        }
        
        # Session TTL: 7 days for remember_me, 24 hours for regular
        ttl = 3600 * 24 * 7 if remember_me else 3600 * 24
        
        session_id = await session_manager.create_session(user_id, session_data, ttl)
        logger.info(f"Created session {session_id} for user {user_id}")
        return session_id
    
    @staticmethod
    async def get_session_user(session_id: str, db: Session) -> Optional[User]:
        """Get user from session ID"""
        if not session_id:
            return None
        
        try:
            session_data = await session_manager.get_session(session_id)
            if not session_data:
                return None
            
            user_id = session_data.get("user_id")
            if not user_id:
                return None
            
            # Check cache first
            cached_user = await cache_manager.get_json(f"user:{user_id}")
            if cached_user:
                # Convert cached data back to User object
                user = User(**cached_user)
                # Update session last accessed
                await session_manager.update_session(session_id, {
                    "last_accessed": datetime.utcnow().isoformat()
                })
                return user
            
            # Get from database
            user = get_user_by_id(db, user_id)
            if user and user.is_active:
                # Cache user data for 30 minutes
                user_data = {
                    "id": str(user.id),
                    "email": user.email,
                    "full_name": user.full_name,
                    "is_active": user.is_active,
                    "is_verified": user.is_verified,
                    "avatar_url": user.avatar_url,
                    "google_id": user.google_id,
                    "created_at": user.created_at.isoformat() if user.created_at else None,
                    "last_login": user.last_login.isoformat() if user.last_login else None
                }
                await cache_manager.set(f"user:{user_id}", user_data, ttl=1800)
                
                # Update session last accessed
                await session_manager.update_session(session_id, {
                    "last_accessed": datetime.utcnow().isoformat()
                })
                
                return user
            
            # User not found or inactive, delete session
            await session_manager.delete_session(session_id)
            return None
            
        except Exception as e:
            logger.error(f"Error getting session user: {e}")
            return None
    
    @staticmethod
    async def delete_session(session_id: str) -> bool:
        """Delete user session"""
        if not session_id:
            return False
        
        result = await session_manager.delete_session(session_id)
        logger.info(f"Deleted session {session_id}")
        return result
    
    @staticmethod
    async def delete_user_sessions(user_id: str) -> int:
        """Delete all sessions for a user (logout from all devices)"""
        # This would require storing user_id -> session_id mapping
        # For now, we'll implement a simpler version
        # In production, you'd want to maintain a reverse index
        logger.info(f"Requested deletion of all sessions for user {user_id}")
        return 0  # TODO: Implement reverse session lookup

# Enhanced authentication dependency
async def get_current_user_session(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    session_token: Optional[str] = Cookie(default=None, alias="session_token"),
    db: Session = Depends(get_db)
) -> User:
    """
    Get current authenticated user with support for both JWT and session tokens
    Priority: Session token -> JWT token
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    user = None
    
    # Try session token first (more secure for web apps)
    if session_token:
        user = await SessionAuth.get_session_user(session_token, db)
        if user:
            return user
    
    # Fallback to JWT token (for API access)
    if credentials:
        token = credentials.credentials
        token_data = verify_token(token)
        
        if token_data:
            user = get_user_by_id(db, token_data.user_id)
            if user and user.is_active:
                return user
    
    raise credentials_exception

# Optional user dependency (doesn't require authentication)
async def get_optional_current_user_session(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False)),
    session_token: Optional[str] = Cookie(default=None, alias="session_token"),
    db: Session = Depends(get_db)
) -> Optional[User]:
    """Get current user if authenticated, otherwise None"""
    try:
        return await get_current_user_session(request, credentials, session_token, db)
    except HTTPException:
        return None

# Legacy JWT-only dependency for backward compatibility
def get_current_user_jwt_only(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    """Legacy JWT-only authentication (for backward compatibility)"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    token = credentials.credentials
    token_data = verify_token(token)
    
    if token_data is None:
        raise credentials_exception
    
    user = get_user_by_id(db, token_data.user_id)
    if user is None or not user.is_active:
        raise credentials_exception
    
    return user

# Session management endpoints helpers
class SessionManager:
    """Helper class for session management endpoints"""
    
    @staticmethod
    async def create_login_session(
        user: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        remember_me: bool = False
    ) -> str:
        """Create session for successful login"""
        return await SessionAuth.create_user_session(
            str(user.id),
            ip_address,
            user_agent,
            remember_me
        )
    
    @staticmethod
    async def logout_session(session_id: str) -> bool:
        """Logout specific session"""
        return await SessionAuth.delete_session(session_id)
    
    @staticmethod
    async def get_user_sessions(user_id: str) -> list:
        """Get all active sessions for user"""
        # TODO: Implement session listing
        # This would require maintaining a user_id -> [session_ids] mapping
        return []

# Rate limiting decorator
def rate_limit(max_requests: int = 100, window: int = 3600):
    """Rate limiting decorator"""
    def decorator(func):
        async def wrapper(*args, **kwargs):
            # This will be implemented when we add rate limiting routes
            return await func(*args, **kwargs)
        return wrapper
    return decorator