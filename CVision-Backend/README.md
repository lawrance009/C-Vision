# CVision Backend

## Setup Instructions

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Environment Variables
Create a `.env` file in the `CVision-Backend` directory:

```env
# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017
DATABASE_NAME=cvision_db

# OpenAI API Key
OPENAI_API_KEY=your_openai_api_key_here

# JWT Secret Key (CHANGE THIS IN PRODUCTION!)
SECRET_KEY=your-super-secret-jwt-key-change-this-in-production

# Server Configuration
HOST=0.0.0.0
PORT=8000
```

### 3. Start MongoDB
Make sure MongoDB is running on your system:
```bash
# Windows (if installed as service, it should auto-start)
# Or use MongoDB Compass

# Linux/Mac
sudo systemctl start mongod
# or
mongod
```

### 4. Run the Server
```bash
python main.py
```

The API will be available at `http://localhost:8000`

### 5. API Documentation
Once running, visit:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Create new user account
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user (requires authentication)

## Next Steps
- Resume upload endpoints
- Analysis endpoints
- CV builder endpoints

