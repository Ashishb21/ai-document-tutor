from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from database import get_db
from models import User, UserCredit, SubscriptionPlan, UserSubscription
from schemas import Token, User as UserSchema
from auth import create_access_token, create_user_session, get_password_hash
from session_auth import SessionAuth
from decouple import config
import httpx
import secrets
import uuid

router = APIRouter(prefix="/auth/google", tags=["google-oauth"])

# Google OAuth configuration
GOOGLE_CLIENT_ID = config("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = config("GOOGLE_CLIENT_SECRET") 
GOOGLE_REDIRECT_URI = config("GOOGLE_REDIRECT_URI", default="http://localhost:8000/api/auth/google/callback")

# Google OAuth URLs
GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"

@router.get("/login")
async def google_login():
    """Initiate Google OAuth login"""
    # Generate state parameter for security
    state = secrets.token_urlsafe(32)
    
    # Build Google OAuth URL
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "scope": "openid email profile",
        "response_type": "code",
        "state": state,
        "access_type": "offline",
        "prompt": "select_account"
    }
    
    # Build query string
    query_string = "&".join([f"{key}={value}" for key, value in params.items()])
    auth_url = f"{GOOGLE_AUTH_URL}?{query_string}"
    
    return {"auth_url": auth_url, "state": state}

@router.get("/callback")
async def google_callback(
    code: str,
    state: str,
    request: Request,
    db: Session = Depends(get_db)
):
    """Handle Google OAuth callback"""
    try:
        # Exchange authorization code for access token
        token_data = {
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "code": code,
            "grant_type": "authorization_code",
            "redirect_uri": GOOGLE_REDIRECT_URI,
        }
        
        async with httpx.AsyncClient() as client:
            # Get access token
            token_response = await client.post(GOOGLE_TOKEN_URL, data=token_data)
            token_response.raise_for_status()
            tokens = token_response.json()
            
            access_token = tokens.get("access_token")
            if not access_token:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Failed to get access token from Google"
                )
            
            # Get user info from Google
            headers = {"Authorization": f"Bearer {access_token}"}
            user_response = await client.get(GOOGLE_USERINFO_URL, headers=headers)
            user_response.raise_for_status()
            google_user = user_response.json()
        
        # Extract user information
        google_id = google_user.get("id")
        email = google_user.get("email")
        name = google_user.get("name", "")
        avatar_url = google_user.get("picture", "")
        
        if not google_id or not email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to get user information from Google"
            )
        
        # Check if user exists by Google ID
        existing_user = db.query(User).filter(User.google_id == google_id).first()
        
        if existing_user:
            # User exists, log them in
            user = existing_user
        else:
            # Check if user exists by email
            existing_email_user = db.query(User).filter(User.email == email).first()
            
            if existing_email_user:
                # Link Google account to existing user
                existing_email_user.google_id = google_id
                if avatar_url:
                    existing_email_user.avatar_url = avatar_url
                user = existing_email_user
            else:
                # Create new user
                user = User(
                    email=email,
                    full_name=name,
                    google_id=google_id,
                    avatar_url=avatar_url,
                    password_hash=get_password_hash(secrets.token_urlsafe(32)),  # Random password
                    is_active=True,
                    is_verified=True  # Google accounts are pre-verified
                )
                db.add(user)
                db.flush()  # Get user ID
                
                # Assign free plan by default
                free_plan = db.query(SubscriptionPlan).filter(
                    SubscriptionPlan.name == "Free"
                ).first()
                
                if free_plan:
                    # Create subscription
                    subscription = UserSubscription(
                        user_id=user.id,
                        plan_id=free_plan.id,
                        status="active",
                        current_period_start=datetime.utcnow(),
                        current_period_end=datetime.utcnow() + timedelta(days=30)
                    )
                    db.add(subscription)
                    
                    # Create initial credits
                    user_credits = UserCredit(
                        user_id=user.id,
                        total_credits=free_plan.credits_per_month,
                        used_credits=0,
                        reset_at=datetime.utcnow() + timedelta(days=30)
                    )
                    db.add(user_credits)
        
        # Update last login
        user.last_login = datetime.utcnow()
        db.commit()
        
        # Create JWT token
        access_token_expires = timedelta(minutes=30)
        jwt_token = create_access_token(
            data={"sub": str(user.id)},
            expires_delta=access_token_expires
        )
        
        # Create user session
        expires_at = datetime.utcnow() + access_token_expires
        ip_address = request.client.host if request.client else None
        user_agent = request.headers.get("user-agent")
        
        create_user_session(
            db=db,
            user_id=user.id,
            token=jwt_token,
            expires_at=expires_at,
            ip_address=ip_address,
            user_agent=user_agent
        )
        
        # Create Redis session instead of URL parameters
        ip_address = request.client.host if request.client else None
        user_agent = request.headers.get("user-agent")
        
        # Create session in Redis
        session_id = await SessionAuth.create_user_session(
            str(user.id),
            ip_address=ip_address,
            user_agent=user_agent,
            remember_me=True  # Google OAuth users typically want to stay logged in
        )
        
        # Redirect to frontend with session cookie and JWT token
        import urllib.parse
        frontend_callback_url = f"http://localhost:3000/auth/google/callback?success=true&token={urllib.parse.quote(jwt_token)}"
        response = RedirectResponse(url=frontend_callback_url)
        
        # Set secure session cookie
        response.set_cookie(
            key="session_token",
            value=session_id,
            max_age=3600 * 24 * 7,  # 7 days
            httponly=True,  # Prevent XSS
            secure=False,  # Set to True in production with HTTPS
            samesite="lax",  # CSRF protection
            domain="localhost"  # Set to your domain in production
        )
        
        # Also set user info cookie for immediate frontend access
        user_info = {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "avatar_url": user.avatar_url or "",
            "is_verified": user.is_verified
        }
        
        import json
        import urllib.parse
        
        # Convert to JSON and URL encode to handle special characters
        user_info_json = json.dumps(user_info, separators=(',', ':'))  # Compact JSON
        user_info_encoded = urllib.parse.quote(user_info_json, safe='')
        
        response.set_cookie(
            key="user_info",
            value=user_info_encoded,
            max_age=3600 * 24 * 7,
            httponly=False,  # Frontend needs to read this
            secure=False,
            samesite="lax",
            domain="localhost",
            path="/"
        )
        
        return response
        
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Google OAuth error: {e.response.text}"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Google OAuth failed: {str(e)}"
        )

@router.post("/frontend-callback")
async def google_frontend_callback(
    request: Request,
    db: Session = Depends(get_db)
):
    """Handle Google OAuth for frontend (when using Google's JavaScript SDK)"""
    try:
        body = await request.json()
        google_token = body.get("access_token")
        
        if not google_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Google access token is required"
            )
        
        # Verify token with Google
        async with httpx.AsyncClient() as client:
            headers = {"Authorization": f"Bearer {google_token}"}
            user_response = await client.get(GOOGLE_USERINFO_URL, headers=headers)
            
            if user_response.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid Google token"
                )
            
            google_user = user_response.json()
        
        # Extract user information
        google_id = google_user.get("id")
        email = google_user.get("email")
        name = google_user.get("name", "")
        avatar_url = google_user.get("picture", "")
        
        if not google_id or not email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to get user information from Google"
            )
        
        # Check if user exists by Google ID
        existing_user = db.query(User).filter(User.google_id == google_id).first()
        
        if existing_user:
            user = existing_user
        else:
            # Check if user exists by email
            existing_email_user = db.query(User).filter(User.email == email).first()
            
            if existing_email_user:
                # Link Google account to existing user
                existing_email_user.google_id = google_id
                if avatar_url:
                    existing_email_user.avatar_url = avatar_url
                user = existing_email_user
            else:
                # Create new user
                user = User(
                    email=email,
                    full_name=name,
                    google_id=google_id,
                    avatar_url=avatar_url,
                    password_hash=get_password_hash(secrets.token_urlsafe(32)),
                    is_active=True,
                    is_verified=True
                )
                db.add(user)
                db.flush()
                
                # Assign free plan
                free_plan = db.query(SubscriptionPlan).filter(
                    SubscriptionPlan.name == "Free"
                ).first()
                
                if free_plan:
                    subscription = UserSubscription(
                        user_id=user.id,
                        plan_id=free_plan.id,
                        status="active",
                        current_period_start=datetime.utcnow(),
                        current_period_end=datetime.utcnow() + timedelta(days=30)
                    )
                    db.add(subscription)
                    
                    user_credits = UserCredit(
                        user_id=user.id,
                        total_credits=free_plan.credits_per_month,
                        used_credits=0,
                        reset_at=datetime.utcnow() + timedelta(days=30)
                    )
                    db.add(user_credits)
        
        user.last_login = datetime.utcnow()
        db.commit()
        
        # Create JWT token
        access_token_expires = timedelta(minutes=30)
        jwt_token = create_access_token(
            data={"sub": str(user.id)},
            expires_delta=access_token_expires
        )
        
        # Create user session
        expires_at = datetime.utcnow() + access_token_expires
        ip_address = request.client.host if request.client else None
        user_agent = request.headers.get("user-agent")
        
        create_user_session(
            db=db,
            user_id=user.id,
            token=jwt_token,
            expires_at=expires_at,
            ip_address=ip_address,
            user_agent=user_agent
        )
        
        return Token(
            access_token=jwt_token,
            token_type="bearer",
            expires_in=1800,
            user=UserSchema.from_orm(user)
        )
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Google authentication failed: {str(e)}"
        )