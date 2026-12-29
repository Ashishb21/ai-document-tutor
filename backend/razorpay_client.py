import razorpay
from typing import Optional, Dict, Any
from decouple import config
import logging
import hmac
import hashlib

logger = logging.getLogger(__name__)

# Razorpay configuration
RAZORPAY_KEY_ID = config("RAZORPAY_KEY_ID")
RAZORPAY_KEY_SECRET = config("RAZORPAY_KEY_SECRET")
RAZORPAY_WEBHOOK_SECRET = config("RAZORPAY_WEBHOOK_SECRET", default="")

# Initialize Razorpay client
razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))

class RazorpayManager:
    """Razorpay payment management"""
    
    def __init__(self):
        self.client = razorpay_client
    
    # Order Management
    async def create_order(self, amount: int, currency: str = "INR", receipt: Optional[str] = None, notes: Optional[Dict] = None) -> Dict[str, Any]:
        """
        Create a Razorpay order
        
        Args:
            amount: Amount in smallest currency unit (paise for INR)
            currency: Currency code (default: INR)
            receipt: Unique receipt ID
            notes: Additional notes
        """
        try:
            # Ensure receipt is max 40 characters as per Razorpay requirement
            default_receipt = f"order_{amount}_{currency}"[:40]
            order_data = {
                "amount": amount,  # Amount in paise
                "currency": currency,
                "receipt": (receipt or default_receipt)[:40],
                "notes": notes or {}
            }
            
            order = self.client.order.create(data=order_data)
            logger.info(f"Created Razorpay order: {order['id']}")
            return order
            
        except Exception as e:
            logger.error(f"Failed to create Razorpay order: {e}")
            raise
    
    async def fetch_order(self, order_id: str) -> Dict[str, Any]:
        """Fetch order details"""
        try:
            order = self.client.order.fetch(order_id)
            return order
        except Exception as e:
            logger.error(f"Failed to fetch order {order_id}: {e}")
            raise
    
    # Payment Management
    async def fetch_payment(self, payment_id: str) -> Dict[str, Any]:
        """Fetch payment details"""
        try:
            payment = self.client.payment.fetch(payment_id)
            return payment
        except Exception as e:
            logger.error(f"Failed to fetch payment {payment_id}: {e}")
            raise
    
    async def capture_payment(self, payment_id: str, amount: int) -> Dict[str, Any]:
        """Capture a payment"""
        try:
            payment = self.client.payment.capture(payment_id, amount)
            logger.info(f"Captured payment: {payment_id}")
            return payment
        except Exception as e:
            logger.error(f"Failed to capture payment {payment_id}: {e}")
            raise
    
    # Subscription Management
    async def create_plan(self, period: str, interval: int, amount: int, currency: str = "INR", notes: Optional[Dict] = None) -> Dict[str, Any]:
        """
        Create a subscription plan
        
        Args:
            period: 'daily', 'weekly', 'monthly', 'yearly'
            interval: Billing interval (e.g., 1 for every month)
            amount: Amount in smallest currency unit
            currency: Currency code
            notes: Additional notes
        """
        try:
            plan_data = {
                "period": period,
                "interval": interval,
                "item": {
                    "name": f"Subscription Plan - {period.title()}",
                    "amount": amount,
                    "currency": currency,
                    "description": f"Subscription plan with {period} billing"
                },
                "notes": notes or {}
            }
            
            plan = self.client.plan.create(data=plan_data)
            logger.info(f"Created subscription plan: {plan['id']}")
            return plan
            
        except Exception as e:
            logger.error(f"Failed to create subscription plan: {e}")
            raise
    
    async def create_subscription(self, plan_id: str, customer_notify: bool = True, total_count: Optional[int] = None, notes: Optional[Dict] = None) -> Dict[str, Any]:
        """
        Create a subscription
        
        Args:
            plan_id: Razorpay plan ID
            customer_notify: Whether to notify customer
            total_count: Total number of billing cycles (None for unlimited)
            notes: Additional notes
        """
        try:
            subscription_data = {
                "plan_id": plan_id,
                "customer_notify": customer_notify,
                "notes": notes or {}
            }
            
            if total_count:
                subscription_data["total_count"] = total_count
            
            subscription = self.client.subscription.create(data=subscription_data)
            logger.info(f"Created subscription: {subscription['id']}")
            return subscription
            
        except Exception as e:
            logger.error(f"Failed to create subscription: {e}")
            raise
    
    async def fetch_subscription(self, subscription_id: str) -> Dict[str, Any]:
        """Fetch subscription details"""
        try:
            subscription = self.client.subscription.fetch(subscription_id)
            return subscription
        except Exception as e:
            logger.error(f"Failed to fetch subscription {subscription_id}: {e}")
            raise
    
    async def cancel_subscription(self, subscription_id: str, cancel_at_cycle_end: bool = True) -> Dict[str, Any]:
        """Cancel a subscription"""
        try:
            subscription = self.client.subscription.cancel(subscription_id, {"cancel_at_cycle_end": cancel_at_cycle_end})
            logger.info(f"Cancelled subscription: {subscription_id}")
            return subscription
        except Exception as e:
            logger.error(f"Failed to cancel subscription {subscription_id}: {e}")
            raise
    
    # Customer Management
    async def create_customer(self, name: str, email: str, contact: Optional[str] = None, notes: Optional[Dict] = None) -> Dict[str, Any]:
        """Create a customer"""
        try:
            customer_data = {
                "name": name,
                "email": email,
                "notes": notes or {}
            }
            
            if contact:
                customer_data["contact"] = contact
            
            customer = self.client.customer.create(data=customer_data)
            logger.info(f"Created customer: {customer['id']}")
            return customer
            
        except Exception as e:
            logger.error(f"Failed to create customer: {e}")
            raise
    
    async def fetch_customer(self, customer_id: str) -> Dict[str, Any]:
        """Fetch customer details"""
        try:
            customer = self.client.customer.fetch(customer_id)
            return customer
        except Exception as e:
            logger.error(f"Failed to fetch customer {customer_id}: {e}")
            raise
    
    # Webhook Verification
    def verify_webhook_signature(self, body: str, signature: str, secret: Optional[str] = None) -> bool:
        """
        Verify webhook signature
        
        Args:
            body: Request body as string
            signature: X-Razorpay-Signature header
            secret: Webhook secret (uses env var if not provided)
        """
        try:
            webhook_secret = secret or RAZORPAY_WEBHOOK_SECRET
            if not webhook_secret:
                logger.error("Webhook secret not configured")
                return False
            
            # Generate expected signature
            expected_signature = hmac.new(
                webhook_secret.encode('utf-8'),
                body.encode('utf-8'),
                hashlib.sha256
            ).hexdigest()
            
            # Compare signatures
            return hmac.compare_digest(signature, expected_signature)
            
        except Exception as e:
            logger.error(f"Failed to verify webhook signature: {e}")
            return False
    
    # Utility Methods
    def convert_amount_to_paise(self, amount: float) -> int:
        """Convert amount in rupees to paise"""
        return int(amount * 100)
    
    def convert_amount_to_rupees(self, amount: int) -> float:
        """Convert amount in paise to rupees"""
        return amount / 100
    
    # Test Connection
    async def test_connection(self) -> bool:
        """Test Razorpay API connection"""
        try:
            # Try to fetch orders (this will work even if no orders exist)
            self.client.order.all({"count": 1})
            logger.info("Razorpay connection test successful")
            return True
        except Exception as e:
            logger.error(f"Razorpay connection test failed: {e}")
            return False

# Initialize manager
razorpay_manager = RazorpayManager()

# Convenience functions
async def create_payment_order(amount_in_rupees: float, receipt: Optional[str] = None, notes: Optional[Dict] = None) -> Dict[str, Any]:
    """Create a payment order with amount in rupees"""
    amount_in_paise = razorpay_manager.convert_amount_to_paise(amount_in_rupees)
    return await razorpay_manager.create_order(amount_in_paise, receipt=receipt, notes=notes)

async def test_razorpay_connection() -> bool:
    """Test Razorpay API connection"""
    return await razorpay_manager.test_connection()