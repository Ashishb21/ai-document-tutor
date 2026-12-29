from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from database import get_db
from models import User, Payment, UserSubscription
from schemas import APIResponse
from session_auth import get_current_user_session, get_optional_current_user_session
from razorpay_client import razorpay_manager, create_payment_order
from typing import Optional, Dict, Any
import logging
import json

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/payments", tags=["payments"])

# Pydantic schemas for requests
from pydantic import BaseModel

class CreateOrderRequest(BaseModel):
    amount: float  # Amount in rupees
    currency: str = "INR"
    receipt: Optional[str] = None
    notes: Optional[Dict[str, str]] = None

class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str

class SubscriptionRequest(BaseModel):
    plan_id: str
    total_count: Optional[int] = None
    notes: Optional[Dict[str, str]] = None

@router.get("/health")
async def payment_health_check():
    """Check payment service health"""
    try:
        connection_test = await razorpay_manager.test_connection()
        return {
            "status": "healthy" if connection_test else "unhealthy",
            "razorpay": "connected" if connection_test else "disconnected",
            "timestamp": datetime.utcnow().isoformat()
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "razorpay": f"error: {str(e)}",
            "timestamp": datetime.utcnow().isoformat()
        }

@router.post("/orders/create")
async def create_order(
    request: CreateOrderRequest,
    current_user: User = Depends(get_current_user_session),
    db: Session = Depends(get_db)
):
    """Create a payment order"""
    try:
        # Create order with Razorpay
        # Generate short receipt (max 40 chars): "ord_123_1234567890"
        timestamp = int(datetime.utcnow().timestamp())
        short_receipt = f"ord_{current_user.id}_{timestamp}"[:40]
        
        order = await create_payment_order(
            amount_in_rupees=request.amount,
            receipt=request.receipt or short_receipt,
            notes={
                "user_id": str(current_user.id),
                "user_email": current_user.email,
                **(request.notes or {})
            }
        )
        
        # Store order in database
        db_payment = Payment(
            user_id=current_user.id,
            razorpay_order_id=order["id"],
            amount=razorpay_manager.convert_amount_to_rupees(order["amount"]),
            currency=order["currency"],
            status="created",
            receipt=order["receipt"],
            notes=json.dumps(order.get("notes", {}))
        )
        db.add(db_payment)
        db.commit()
        db.refresh(db_payment)
        
        logger.info(f"Created order {order['id']} for user {current_user.id}")
        
        return {
            "success": True,
            "order_id": order["id"],
            "amount": request.amount,
            "currency": request.currency,
            "key_id": razorpay_manager.client.auth[0],  # Public key for frontend
            "order": order
        }
        
    except Exception as e:
        logger.error(f"Failed to create order: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create order: {str(e)}"
        )

@router.post("/orders/verify")
async def verify_payment(
    request: VerifyPaymentRequest,
    current_user: User = Depends(get_current_user_session),
    db: Session = Depends(get_db)
):
    """Verify payment after completion"""
    try:
        # Verify payment with Razorpay
        import hmac
        import hashlib
        
        # Create signature string
        signature_string = f"{request.razorpay_order_id}|{request.razorpay_payment_id}"
        
        # Generate expected signature
        expected_signature = hmac.new(
            razorpay_manager.client.auth[1].encode('utf-8'),  # Secret key
            signature_string.encode('utf-8'),
            hashlib.sha256
        ).hexdigest()
        
        # Verify signature
        if not hmac.compare_digest(expected_signature, request.razorpay_signature):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid payment signature"
            )
        
        # Fetch payment details from Razorpay
        payment = await razorpay_manager.fetch_payment(request.razorpay_payment_id)
        
        # Update payment in database
        db_payment = db.query(Payment).filter(
            Payment.user_id == current_user.id,
            Payment.razorpay_order_id == request.razorpay_order_id
        ).first()
        
        if not db_payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment record not found"
            )
        
        db_payment.razorpay_payment_id = request.razorpay_payment_id
        db_payment.status = payment["status"]
        db_payment.method = payment.get("method")
        db_payment.paid_at = datetime.utcnow() if payment["status"] == "captured" else None
        
        db.commit()
        db.refresh(db_payment)
        
        logger.info(f"Verified payment {request.razorpay_payment_id} for user {current_user.id}")
        
        return {
            "success": True,
            "payment_id": request.razorpay_payment_id,
            "status": payment["status"],
            "amount": razorpay_manager.convert_amount_to_rupees(payment["amount"]),
            "method": payment.get("method")
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to verify payment: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to verify payment: {str(e)}"
        )

@router.get("/orders/{order_id}")
async def get_order(
    order_id: str,
    current_user: User = Depends(get_current_user_session),
    db: Session = Depends(get_db)
):
    """Get order details"""
    try:
        # Check if user owns this order
        db_payment = db.query(Payment).filter(
            Payment.user_id == current_user.id,
            Payment.razorpay_order_id == order_id
        ).first()
        
        if not db_payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order not found"
            )
        
        # Fetch order from Razorpay
        order = await razorpay_manager.fetch_order(order_id)
        
        return {
            "success": True,
            "order": order,
            "db_record": {
                "id": db_payment.id,
                "status": db_payment.status,
                "created_at": db_payment.created_at,
                "paid_at": db_payment.paid_at
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch order: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch order: {str(e)}"
        )

@router.get("/history")
async def get_payment_history(
    limit: int = 10,
    offset: int = 0,
    current_user: User = Depends(get_current_user_session),
    db: Session = Depends(get_db)
):
    """Get user's payment history"""
    try:
        payments = db.query(Payment).filter(
            Payment.user_id == current_user.id
        ).order_by(Payment.created_at.desc()).offset(offset).limit(limit).all()
        
        total_count = db.query(Payment).filter(Payment.user_id == current_user.id).count()
        
        return {
            "success": True,
            "payments": [
                {
                    "id": payment.id,
                    "razorpay_order_id": payment.razorpay_order_id,
                    "razorpay_payment_id": payment.razorpay_payment_id,
                    "amount": payment.amount,
                    "currency": payment.currency,
                    "status": payment.status,
                    "method": payment.method,
                    "receipt": payment.receipt,
                    "created_at": payment.created_at,
                    "paid_at": payment.paid_at
                }
                for payment in payments
            ],
            "total_count": total_count,
            "has_more": (offset + limit) < total_count
        }
        
    except Exception as e:
        logger.error(f"Failed to fetch payment history: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch payment history: {str(e)}"
        )

# Subscription endpoints will be added next
@router.post("/subscriptions/create")
async def create_subscription(
    request: SubscriptionRequest,
    current_user: User = Depends(get_current_user_session),
    db: Session = Depends(get_db)
):
    """Create a subscription (placeholder for now)"""
    return {
        "success": False,
        "message": "Subscription functionality coming soon"
    }

@router.get("/test-order")
async def create_test_order():
    """Create a test order for testing (no authentication required)"""
    try:
        # Generate short receipt for test order (max 40 chars)
        timestamp = int(datetime.utcnow().timestamp())
        test_receipt = f"test_{timestamp}"[:40]
        
        order = await create_payment_order(
            amount_in_rupees=1.0,  # ₹1 test order
            receipt=test_receipt,
            notes={"test": "true", "environment": "development"}
        )
        
        return {
            "success": True,
            "message": "Test order created successfully",
            "order_id": order["id"],
            "amount": 1.0,
            "currency": "INR",
            "key_id": razorpay_manager.client.auth[0],
            "order": order
        }
        
    except Exception as e:
        logger.error(f"Failed to create test order: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create test order: {str(e)}"
        )