from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer
from sqlalchemy.orm import Session
from database import get_db
from models import User, UserCredit, SubscriptionPlan, UserSubscription
from schemas import UserCreate, UserLogin, User as UserSchema, Token, APIResponse
from auth import (
    authenticate_user, 
    create_access_token, 
    get_password_hash, 
    get_user_by_email,
    get_current_user,
    create_user_session
)
from session_auth import get_current_user_session
import uuid

router = APIRouter(prefix="/auth", tags=["authentication"])

@router.post("/register", response_model=APIResponse)
async def register(
    user_data: UserCreate,
    request: Request,
    db: Session = Depends(get_db)
):
    """Register a new user"""
    try:
        # Check if user already exists
        existing_user = get_user_by_email(db, user_data.email)
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )
        
        # Create new user
        hashed_password = get_password_hash(user_data.password)
        db_user = User(
            email=user_data.email,
            full_name=user_data.full_name,
            password_hash=hashed_password,
            is_active=True,
            is_verified=False  # You might want to implement email verification
        )
        
        db.add(db_user)
        db.commit()
        db.refresh(db_user)
        
        # Assign free plan by default
        free_plan = db.query(SubscriptionPlan).filter(
            SubscriptionPlan.name == "Free"
        ).first()
        
        if free_plan:
            # Create subscription
            subscription = UserSubscription(
                user_id=db_user.id,
                plan_id=free_plan.id,
                status="active",
                current_period_start=datetime.utcnow(),
                current_period_end=datetime.utcnow() + timedelta(days=30)  # Monthly
            )
            db.add(subscription)
            
            # Create initial credits
            user_credits = UserCredit(
                user_id=db_user.id,
                total_credits=free_plan.credits_per_month,
                used_credits=0,
                reset_at=datetime.utcnow() + timedelta(days=30)
            )
            db.add(user_credits)
            
            db.commit()
        
        return APIResponse(
            success=True,
            message="User registered successfully",
            data={"user_id": str(db_user.id)}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Registration failed: {str(e)}"
        )

@router.post("/login", response_model=Token)
async def login(
    user_credentials: UserLogin,
    request: Request,
    db: Session = Depends(get_db)
):
    """Authenticate user and return access token"""
    try:
        # Authenticate user
        user = authenticate_user(db, user_credentials.email, user_credentials.password)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        # Create access token
        access_token_expires = timedelta(minutes=30)
        access_token = create_access_token(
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
            token=access_token,
            expires_at=expires_at,
            ip_address=ip_address,
            user_agent=user_agent
        )
        
        # Update last login
        user.last_login = datetime.utcnow()
        db.commit()
        
        return Token(
            access_token=access_token,
            token_type="bearer",
            expires_in=1800,  # 30 minutes in seconds
            user=UserSchema.from_orm(user)
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Login failed: {str(e)}"
        )

@router.post("/logout", response_model=APIResponse)
async def logout(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Logout user and invalidate session"""
    try:
        # In a real application, you might want to blacklist the token
        # For now, we'll just return a success message
        return APIResponse(
            success=True,
            message="Logged out successfully"
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Logout failed: {str(e)}"
        )

@router.get("/me", response_model=UserSchema)
async def get_current_user_profile(
    request: Request,
    current_user: User = Depends(get_current_user_session)
):
    """Get current user profile (supports both JWT and session auth)"""
    return UserSchema.from_orm(current_user)

@router.get("/verify-token", response_model=APIResponse)
async def verify_token(
    current_user: User = Depends(get_current_user)
):
    """Verify if token is valid"""
    return APIResponse(
        success=True,
        message="Token is valid",
        data={"user_id": str(current_user.id)}
    )