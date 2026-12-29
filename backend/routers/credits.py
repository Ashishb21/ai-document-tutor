from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import User, UserCredit, CreditTransaction, TransactionType
from schemas import (
    UserCredit as UserCreditSchema,
    CreditTransaction as CreditTransactionSchema,
    CreditTransactionCreate,
    CreditBalance,
    APIResponse
)
from auth import get_current_user

router = APIRouter(prefix="/credits", tags=["credits"])

@router.get("/balance", response_model=CreditBalance)
async def get_credit_balance(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get user's current credit balance"""
    try:
        user_credits = db.query(UserCredit).filter(
            UserCredit.user_id == current_user.id
        ).first()
        
        if not user_credits:
            # Create default credit record if none exists
            user_credits = UserCredit(
                user_id=current_user.id,
                total_credits=0,
                used_credits=0,
                reset_at=datetime.utcnow()
            )
            db.add(user_credits)
            db.commit()
            db.refresh(user_credits)
        
        return CreditBalance(
            total_credits=user_credits.total_credits,
            used_credits=user_credits.used_credits,
            available_credits=user_credits.available_credits,
            reset_at=user_credits.reset_at
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch credit balance: {str(e)}"
        )

@router.get("/history", response_model=List[CreditTransactionSchema])
async def get_credit_history(
    limit: int = 50,
    offset: int = 0,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get user's credit transaction history"""
    try:
        transactions = db.query(CreditTransaction).filter(
            CreditTransaction.user_id == current_user.id
        ).order_by(
            CreditTransaction.created_at.desc()
        ).offset(offset).limit(limit).all()
        
        return [CreditTransactionSchema.from_orm(transaction) for transaction in transactions]
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch credit history: {str(e)}"
        )

@router.post("/usage", response_model=APIResponse)
async def record_credit_usage(
    usage_data: CreditTransactionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Record credit usage (internal endpoint)"""
    try:
        # Get user credits
        user_credits = db.query(UserCredit).filter(
            UserCredit.user_id == current_user.id
        ).first()
        
        if not user_credits:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User credits not found"
            )
        
        # Check if user has enough credits
        if usage_data.transaction_type == TransactionType.usage:
            if user_credits.available_credits < usage_data.amount:
                raise HTTPException(
                    status_code=status.HTTP_402_PAYMENT_REQUIRED,
                    detail="Insufficient credits"
                )
            
            # Deduct credits
            user_credits.used_credits += usage_data.amount
        
        elif usage_data.transaction_type == TransactionType.grant:
            # Add credits
            user_credits.total_credits += usage_data.amount
            
        elif usage_data.transaction_type == TransactionType.refund:
            # Refund credits (reduce used credits)
            user_credits.used_credits = max(0, user_credits.used_credits - usage_data.amount)
        
        # Create transaction record
        transaction = CreditTransaction(
            user_id=current_user.id,
            transaction_type=usage_data.transaction_type,
            amount=usage_data.amount,
            description=usage_data.description,
            feature_used=usage_data.feature_used
        )
        
        db.add(transaction)
        db.commit()
        
        return APIResponse(
            success=True,
            message=f"Credit {usage_data.transaction_type.value} recorded successfully",
            data={
                "available_credits": user_credits.available_credits,
                "transaction_id": str(transaction.id)
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record credit usage: {str(e)}"
        )

@router.get("/limits", response_model=APIResponse)
async def get_credit_limits(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get user's credit limits and usage information"""
    try:
        # Get user credits
        user_credits = db.query(UserCredit).filter(
            UserCredit.user_id == current_user.id
        ).first()
        
        if not user_credits:
            return APIResponse(
                success=True,
                message="No credit information found",
                data={
                    "total_credits": 0,
                    "used_credits": 0,
                    "available_credits": 0,
                    "usage_percentage": 0,
                    "reset_at": None
                }
            )
        
        usage_percentage = (user_credits.used_credits / user_credits.total_credits * 100) if user_credits.total_credits > 0 else 0
        
        return APIResponse(
            success=True,
            message="Credit limits retrieved successfully",
            data={
                "total_credits": user_credits.total_credits,
                "used_credits": user_credits.used_credits,
                "available_credits": user_credits.available_credits,
                "usage_percentage": round(usage_percentage, 2),
                "reset_at": user_credits.reset_at.isoformat(),
                "is_exhausted": user_credits.available_credits <= 0
            }
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch credit limits: {str(e)}"
        )

# Middleware function to check credits before API calls
async def check_credits_middleware(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    required_credits: int = 1
):
    """Middleware to check if user has sufficient credits"""
    try:
        user_credits = db.query(UserCredit).filter(
            UserCredit.user_id == current_user.id
        ).first()
        
        if not user_credits or user_credits.available_credits < required_credits:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Insufficient credits. Please upgrade your plan."
            )
        
        return user_credits
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to check credits: {str(e)}"
        )