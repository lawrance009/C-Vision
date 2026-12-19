"""
Database Connection Module
Handles MongoDB connection and database operations.
"""

import logging
import os

from dotenv import load_dotenv
from pymongo import MongoClient
from pymongo.database import Database

load_dotenv()
log = logging.getLogger("cvision.db")

# MongoDB connection settings
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "cvision_db")

# Global client instance (singleton pattern)
_client: MongoClient = None
_database: Database = None


def get_database() -> Database:
    """
    Get or create MongoDB database connection.
    Uses singleton pattern to reuse the same connection.
    
    Returns:
        Database: MongoDB database instance
    """
    global _database, _client
    
    if _database is None:
        # Fail in seconds, not 30, when the database is unreachable.
        _client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=8000)
        _database = _client[DATABASE_NAME]
        log.info("db.client_created", extra={"ctx": {"database": DATABASE_NAME}})
    
    return _database


def close_database():
    """Close MongoDB connection"""
    global _client
    if _client:
        _client.close()
        log.info("db.closed")

