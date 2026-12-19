"""
Test MongoDB Connection
Run this script to verify your MongoDB connection string is working.
"""

from dotenv import load_dotenv
import os
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError

# Load environment variables
load_dotenv()

# Get connection settings
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "cvision_db")

print("=" * 60)
print("MongoDB Connection Test")
print("=" * 60)
import re
# Mask the password so it never ends up in a terminal log or screenshot
print(f"\nConnection String: {re.sub(r'://([^:/@]+):[^@]+@', r'://\1:****@', MONGODB_URI)}")
print(f"Database Name: {DATABASE_NAME}")
print("\nAttempting to connect...\n")

try:
    # Try to connect
    client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
    
    # Test the connection
    client.admin.command('ping')
    
    print("[SUCCESS] Connected to MongoDB!")
    print(f"[SUCCESS] Server Info: {client.server_info()['version']}")
    
    # List databases
    db_list = client.list_database_names()
    print(f"[SUCCESS] Available databases: {', '.join(db_list)}")
    
    # Test database access
    db = client[DATABASE_NAME]
    collections = db.list_collection_names()
    print(f"[SUCCESS] Database '{DATABASE_NAME}' is accessible")
    print(f"[SUCCESS] Collections in database: {collections if collections else 'None (empty database)'}")
    
    # Close connection
    client.close()
    print("\n[SUCCESS] Connection test completed successfully!")
    
except ServerSelectionTimeoutError:
    print("[ERROR] Could not connect to MongoDB server!")
    print("   - Check if MongoDB is running")
    print("   - Verify your connection string is correct")
    print("   - If using MongoDB Atlas, check your IP whitelist")
    
except ConnectionFailure as e:
    print(f"[ERROR] Connection failed!")
    print(f"   Details: {str(e)}")
    
except Exception as e:
    print(f"[ERROR] {type(e).__name__}")
    print(f"   Details: {str(e)}")
    print("\nTroubleshooting Tips:")
    print("   1. Verify username/password in MongoDB Atlas")
    print("   2. Check Database Access permissions in Atlas")
    print("   3. Ensure your IP is whitelisted in Network Access")
    print("   4. Try adding database name to connection string:")
    print(f"      mongodb+srv://USERNAME:PASSWORD@<your-cluster>.mongodb.net/{DATABASE_NAME}?retryWrites=true&w=majority")

print("\n" + "=" * 60)

