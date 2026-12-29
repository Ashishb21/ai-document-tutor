#!/usr/bin/env python3

"""
Initialize a local SQLite database for development
"""

import os
import sys
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
import logging

# Override the database URL to use SQLite
os.environ.pop('DATABASE_URL', None)  # Remove any existing DATABASE_URL

# Now import our modules after clearing the environment
from models import Base, SubscriptionPlan

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def init_sqlite_database():
    """Initialize SQLite database with tables and basic data"""
    try:
        # Create SQLite database
        sqlite_path = os.path.join(os.path.dirname(__file__), "app.db")
        database_url = f"sqlite:///{sqlite_path}"
        
        logger.info(f"Initializing SQLite database: {sqlite_path}")
        
        # Create engine
        engine = create_engine(database_url, connect_args={"check_same_thread": False})
        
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
            
            logger.info("🎉 SQLite database initialization completed successfully!")
            logger.info(f"📁 Database file location: {sqlite_path}")
            
        finally:
            db.close()
            
    except Exception as e:
        logger.error(f"❌ Database initialization failed: {e}")
        raise

if __name__ == "__main__":
    init_sqlite_database()