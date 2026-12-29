#!/usr/bin/env python3

"""
Create documents table migration
Run this script to add the documents table to the database
"""

from sqlalchemy import create_engine, text
from database import DATABASE_URL, engine
from models import Base, Document
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def create_documents_table():
    """Create the documents table"""
    try:
        logger.info("Creating documents table...")
        
        # Create all tables (this will only create missing tables)
        Base.metadata.create_all(bind=engine)
        
        logger.info("✅ Documents table created successfully!")
        
        # Verify the table was created
        with engine.connect() as conn:
            result = conn.execute(text("SELECT COUNT(*) FROM documents"))
            count = result.scalar()
            logger.info(f"✅ Documents table is ready. Current record count: {count}")
            
    except Exception as e:
        logger.error(f"❌ Failed to create documents table: {e}")
        raise

if __name__ == "__main__":
    create_documents_table()