from pydantic import BaseModel, EmailStr
from typing import Optional, Dict, Any, List
from datetime import datetime
from decimal import Decimal
from models import SubscriptionStatus, TransactionType, PaymentStatus, DocumentStatus
import uuid

# Base schemas
class UserBase(BaseModel):
    email: EmailStr
    full_name: str

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None

class User(UserBase):
    id: uuid.UUID
    is_active: bool
    is_verified: bool
    created_at: datetime
    last_login: Optional[datetime] = None
    avatar_url: Optional[str] = None
    
    class Config:
        from_attributes = True

# Authentication schemas
class Token(BaseModel):
    access_token: str
    token_type: str
    expires_in: int
    user: User

class TokenData(BaseModel):
    user_id: Optional[str] = None

# Subscription Plan schemas
class SubscriptionPlanBase(BaseModel):
    name: str
    description: Optional[str] = None
    price_monthly: Decimal
    price_yearly: Optional[Decimal] = None
    credits_per_month: int
    features: Optional[Dict[str, Any]] = None

class SubscriptionPlan(SubscriptionPlanBase):
    id: uuid.UUID
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

# User Subscription schemas
class UserSubscriptionBase(BaseModel):
    plan_id: uuid.UUID

class UserSubscriptionCreate(UserSubscriptionBase):
    pass

class UserSubscription(UserSubscriptionBase):
    id: uuid.UUID
    user_id: uuid.UUID
    status: SubscriptionStatus
    current_period_start: datetime
    current_period_end: datetime
    cancel_at_period_end: bool
    created_at: datetime
    plan: SubscriptionPlan
    
    class Config:
        from_attributes = True

# Credit schemas
class UserCreditBase(BaseModel):
    total_credits: int
    used_credits: int

class UserCredit(UserCreditBase):
    id: uuid.UUID
    user_id: uuid.UUID
    reset_at: datetime
    created_at: datetime
    available_credits: int
    
    class Config:
        from_attributes = True

class CreditTransactionBase(BaseModel):
    transaction_type: TransactionType
    amount: int
    description: Optional[str] = None
    feature_used: Optional[str] = None

class CreditTransactionCreate(CreditTransactionBase):
    pass

class CreditTransaction(CreditTransactionBase):
    id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime
    
    class Config:
        from_attributes = True

# Payment schemas
class PaymentBase(BaseModel):
    amount: Decimal
    currency: str = "USD"

class Payment(PaymentBase):
    id: uuid.UUID
    user_id: uuid.UUID
    subscription_id: uuid.UUID
    status: PaymentStatus
    payment_method: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

# Response schemas
class APIResponse(BaseModel):
    success: bool
    message: str
    data: Optional[Any] = None

class CreditBalance(BaseModel):
    total_credits: int
    used_credits: int
    available_credits: int
    reset_at: datetime

class UserProfile(BaseModel):
    user: User
    subscription: Optional[UserSubscription] = None
    credits: Optional[CreditBalance] = None

# Password reset schemas
class PasswordResetRequest(BaseModel):
    email: EmailStr

class PasswordReset(BaseModel):
    token: str
    new_password: str

# Subscription management schemas
class SubscriptionUpdate(BaseModel):
    plan_id: Optional[uuid.UUID] = None
    cancel_at_period_end: Optional[bool] = None

# Document schemas
class DocumentBase(BaseModel):
    original_filename: str
    file_size: int
    mime_type: str = "application/pdf"

class DocumentCreate(DocumentBase):
    filename: str
    file_path: str

class DocumentUpdate(BaseModel):
    page_count: Optional[int] = None
    status: Optional[DocumentStatus] = None
    processed_at: Optional[datetime] = None

class Document(DocumentBase):
    id: uuid.UUID
    user_id: uuid.UUID
    filename: str
    file_path: str
    page_count: Optional[int] = None
    status: DocumentStatus
    created_at: datetime
    updated_at: datetime
    processed_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

class DocumentUploadResponse(BaseModel):
    success: bool
    message: str
    document: Optional[Document] = None