from sqlalchemy import text
from database import engine, Base
from models import User, UserSession, SubscriptionPlan, UserSubscription, UserCredit, CreditTransaction, Payment
import asyncio

def create_tables():
    """Create all database tables"""
    print("Creating database tables...")
    
    try:
        # Create all tables
        Base.metadata.create_all(bind=engine)
        print("✅ All tables created successfully!")
        
        # Create indexes
        with engine.connect() as conn:
            print("Creating indexes...")
            
            # Create indexes for better performance
            indexes = [
                "CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);",
                "CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(session_token);",
                "CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user_status ON user_subscriptions(user_id, status);",
                "CREATE INDEX IF NOT EXISTS idx_user_credits_user_id ON user_credits(user_id);",
                "CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_created ON credit_transactions(user_id, created_at);",
                "CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);",
                "CREATE INDEX IF NOT EXISTS idx_payments_razorpay_order_id ON payments(razorpay_order_id);",
                "CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);",
                "CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments(created_at);"
            ]
            
            for index_sql in indexes:
                try:
                    conn.execute(text(index_sql))
                    print(f"✅ Created index: {index_sql.split('idx_')[1].split(' ')[0]}")
                except Exception as e:
                    print(f"⚠️ Index might already exist: {e}")
            
            conn.commit()
        
        print("🎉 Database setup completed successfully!")
        
    except Exception as e:
        print(f"❌ Error creating tables: {e}")
        raise e

def insert_sample_data():
    """Insert sample subscription plans"""
    from sqlalchemy.orm import sessionmaker
    from datetime import datetime
    
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = SessionLocal()
    
    try:
        print("Inserting sample subscription plans...")
        
        # Check if plans already exist
        existing_plans = db.query(SubscriptionPlan).count()
        if existing_plans > 0:
            print("⚠️ Subscription plans already exist, skipping...")
            return
        
        # Sample subscription plans
        plans = [
            SubscriptionPlan(
                name="Free",
                description="Basic features with limited credits",
                price_monthly=0.00,
                price_yearly=0.00,
                credits_per_month=100,
                features={
                    "api_calls": True,
                    "basic_reports": True,
                    "email_support": False,
                    "priority_support": False,
                    "advanced_analytics": False
                }
            ),
            SubscriptionPlan(
                name="Basic",
                description="Perfect for individuals and small teams",
                price_monthly=9.99,
                price_yearly=99.99,
                credits_per_month=1000,
                features={
                    "api_calls": True,
                    "basic_reports": True,
                    "email_support": True,
                    "priority_support": False,
                    "advanced_analytics": False
                }
            ),
            SubscriptionPlan(
                name="Pro",
                description="Advanced features for growing businesses",
                price_monthly=29.99,
                price_yearly=299.99,
                credits_per_month=5000,
                features={
                    "api_calls": True,
                    "basic_reports": True,
                    "advanced_reports": True,
                    "email_support": True,
                    "priority_support": True,
                    "advanced_analytics": True
                }
            ),
            SubscriptionPlan(
                name="Enterprise",
                description="Unlimited access for large organizations",
                price_monthly=99.99,
                price_yearly=999.99,
                credits_per_month=50000,
                features={
                    "api_calls": True,
                    "basic_reports": True,
                    "advanced_reports": True,
                    "custom_reports": True,
                    "email_support": True,
                    "priority_support": True,
                    "phone_support": True,
                    "advanced_analytics": True,
                    "custom_integrations": True
                }
            )
        ]
        
        for plan in plans:
            db.add(plan)
        
        db.commit()
        print("✅ Sample subscription plans inserted successfully!")
        
        # Display inserted plans
        all_plans = db.query(SubscriptionPlan).all()
        print("\n📋 Inserted Plans:")
        for plan in all_plans:
            print(f"  - {plan.name}: ${plan.price_monthly}/month, {plan.credits_per_month} credits")
            
    except Exception as e:
        print(f"❌ Error inserting sample data: {e}")
        db.rollback()
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    print("🚀 Setting up database...")
    create_tables()
    insert_sample_data()
    print("✨ Database setup complete!")