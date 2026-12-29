from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import User, SubscriptionPlan, UserSubscription, UserCredit
from schemas import (
    SubscriptionPlan as SubscriptionPlanSchema,
    UserSubscription as UserSubscriptionSchema,
    UserSubscriptionCreate,
    APIResponse
)
from auth import get_current_user
import uuid

router = APIRouter(prefix="/subscriptions", tags=["subscriptions"])

@router.get("/plans", response_model=List[SubscriptionPlanSchema])
async def get_subscription_plans(
    db: Session = Depends(get_db)
):
    """Get all available subscription plans"""
    try:
        plans = db.query(SubscriptionPlan).filter(
            SubscriptionPlan.is_active == True
        ).order_by(SubscriptionPlan.price_monthly).all()
        
        return [SubscriptionPlanSchema.from_orm(plan) for plan in plans]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch subscription plans: {str(e)}"
        )

@router.get("/current", response_model=Optional[UserSubscriptionSchema])
async def get_current_subscription(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get current user's subscription"""
    try:
        subscription = db.query(UserSubscription).filter(
            UserSubscription.user_id == current_user.id,
            UserSubscription.status == "active"
        ).first()
        
        if not subscription:
            return None
            
        return UserSubscriptionSchema.from_orm(subscription)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch current subscription: {str(e)}"
        )

@router.post("/subscribe", response_model=APIResponse)
async def subscribe_to_plan(
    subscription_data: UserSubscriptionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Subscribe user to a plan"""
    try:
        # Check if plan exists
        plan = db.query(SubscriptionPlan).filter(
            SubscriptionPlan.id == subscription_data.plan_id,
            SubscriptionPlan.is_active == True
        ).first()
        
        if not plan:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Subscription plan not found"
            )
        
        # Check if user already has an active subscription
        existing_subscription = db.query(UserSubscription).filter(
            UserSubscription.user_id == current_user.id,
            UserSubscription.status == "active"
        ).first()
        
        if existing_subscription:
            # Cancel current subscription
            existing_subscription.status = "cancelled"
            existing_subscription.cancel_at_period_end = True
        
        # Create new subscription
        new_subscription = UserSubscription(
            user_id=current_user.id,
            plan_id=plan.id,
            status="active",
            current_period_start=datetime.utcnow(),
            current_period_end=datetime.utcnow() + timedelta(days=30)
        )
        
        db.add(new_subscription)
        
        # Update user credits
        user_credits = db.query(UserCredit).filter(
            UserCredit.user_id == current_user.id
        ).first()
        
        if user_credits:
            user_credits.total_credits = plan.credits_per_month
            user_credits.used_credits = 0  # Reset used credits
            user_credits.reset_at = datetime.utcnow() + timedelta(days=30)
        else:
            user_credits = UserCredit(
                user_id=current_user.id,
                total_credits=plan.credits_per_month,
                used_credits=0,
                reset_at=datetime.utcnow() + timedelta(days=30)
            )
            db.add(user_credits)
        
        db.commit()
        
        return APIResponse(
            success=True,
            message=f"Successfully subscribed to {plan.name} plan",
            data={"subscription_id": str(new_subscription.id)}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Subscription failed: {str(e)}"
        )

@router.post("/cancel", response_model=APIResponse)
async def cancel_subscription(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Cancel current subscription"""
    try:
        subscription = db.query(UserSubscription).filter(
            UserSubscription.user_id == current_user.id,
            UserSubscription.status == "active"
        ).first()
        
        if not subscription:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active subscription found"
            )
        
        subscription.cancel_at_period_end = True
        db.commit()
        
        return APIResponse(
            success=True,
            message="Subscription will be cancelled at the end of current period"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Cancellation failed: {str(e)}"
        )

@router.post("/resume", response_model=APIResponse)
async def resume_subscription(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Resume a cancelled subscription"""
    try:
        subscription = db.query(UserSubscription).filter(
            UserSubscription.user_id == current_user.id,
            UserSubscription.status == "active",
            UserSubscription.cancel_at_period_end == True
        ).first()
        
        if not subscription:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No cancelled subscription found"
            )
        
        subscription.cancel_at_period_end = False
        db.commit()
        
        return APIResponse(
            success=True,
            message="Subscription resumed successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Resume failed: {str(e)}"
        )