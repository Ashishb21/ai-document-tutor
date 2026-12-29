#!/usr/bin/env python3

"""
Initialize the database with tables and basic data
"""

from sqlalchemy import create_engine, text
from database import engine, DATABASE_URL
from models import Base, SubscriptionPlan, User, UserCredit, UserSubscription
from sqlalchemy.orm import sessionmaker
from datetime import datetime, timedelta
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def init_database():
    """Initialize database with tables and basic data"""
    try:
        logger.info(f"Initializing database: {DATABASE_URL}")
        
        # Create all tables
        Base.metadata.create_all(bind=engine)
        logger.info("✅ All tables created successfully!")
        
        # Create session
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
        db = SessionLocal()
        
        try:
            # Check if subscription plans already exist
            existing_plans = db.query(SubscriptionPlan).count()
            
            if existing_plans == 0:
                logger.info("Creating default subscription plans...")
                
                # Create default subscription plans
                free_plan = SubscriptionPlan(
                    name="Free",
                    description="Free plan with basic features",
                    price_monthly=0.00,
                    price_yearly=0.00,
                    credits_per_month=100,
                    features={
                        "document_uploads": 5,
                        "ai_interactions": 100,
                        "storage_gb": 1
                    }
                )
                
                basic_plan = SubscriptionPlan(
                    name="Basic",
                    description="Basic plan for individual users",
                    price_monthly=9.99,
                    price_yearly=99.99,
                    credits_per_month=1000,
                    features={
                        "document_uploads": 50,
                        "ai_interactions": 1000,
                        "storage_gb": 10
                    }
                )
                
                pro_plan = SubscriptionPlan(
                    name="Pro",
                    description="Professional plan for power users",
                    price_monthly=19.99,
                    price_yearly=199.99,
                    credits_per_month=5000,
                    features={
                        "document_uploads": 200,
                        "ai_interactions": 5000,
                        "storage_gb": 50
                    }
                )
                
                db.add(free_plan)
                db.add(basic_plan)
                db.add(pro_plan)
                db.commit()
                
                logger.info("✅ Default subscription plans created!")
            else:
                logger.info(f"✅ Subscription plans already exist ({existing_plans} plans found)")

            # Seed demo user
            demo_email = "admin@example.com"
            demo_user = db.query(User).filter(User.email == demo_email).first()
            if not demo_user:
                logger.info("Creating demo user...")
                from auth import get_password_hash
                demo_user = User(
                    email=demo_email,
                    full_name="Admin Demo",
                    password_hash=get_password_hash("password123"),
                    is_active=True,
                    is_verified=True,
                )
                db.add(demo_user)
                db.flush()  # get demo_user.id without committing yet

                free_plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.name == "Free").first()
                if free_plan:
                    db.add(UserSubscription(
                        user_id=demo_user.id,
                        plan_id=free_plan.id,
                        status="active",
                        current_period_start=datetime.utcnow(),
                        current_period_end=datetime.utcnow() + timedelta(days=30),
                    ))
                    db.add(UserCredit(
                        user_id=demo_user.id,
                        total_credits=free_plan.credits_per_month,
                        used_credits=0,
                        reset_at=datetime.utcnow() + timedelta(days=30),
                    ))
                db.commit()
                logger.info(f"✅ Demo user created: {demo_email} / password123")
            else:
                logger.info(f"✅ Demo user already exists: {demo_email}")

            # Verify tables exist
            with engine.connect() as conn:
                # Check key tables
                tables_to_check = ['users', 'subscription_plans', 'documents']
                for table in tables_to_check:
                    try:
                        result = conn.execute(text(f"SELECT COUNT(*) FROM {table}"))
                        count = result.scalar()
                        logger.info(f"✅ Table '{table}' exists with {count} records")
                    except Exception as e:
                        logger.error(f"❌ Table '{table}' check failed: {e}")
            
            logger.info("🎉 Database initialization completed successfully!")
            
        finally:
            db.close()
            
    except Exception as e:
        logger.error(f"❌ Database initialization failed: {e}")
        raise

if __name__ == "__main__":
    init_database()