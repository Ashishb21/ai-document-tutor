# MyNewApp - AI Document Tutor Boilerplate

A full-stack boilerplate with authentication, PDF uploads, a local AI tutor chat, subscriptions, and credit tracking.

## Demo

[![Walkthrough: sign in, upload a PDF, and chat with the AI tutor](docs/media/demo.gif)](docs/media/demo.mp4)

Sign in, upload a PDF, ask the AI tutor a question, and browse page thumbnails. Click the animation for the [full-quality video](docs/media/demo.mp4).

## Screenshots

### Dashboard: PDF viewer and AI tutor chat
![Dashboard with a PDF open next to the AI tutor chat](docs/media/dashboard.png)

| Upload a PDF | Page thumbnails |
| --- | --- |
| ![Upload PDF dialog](docs/media/upload.png) | ![PDF viewer with the page thumbnail panel open](docs/media/thumbnails.png) |

| Sign in | Create account |
| --- | --- |
| ![Sign in page](docs/media/login.png) | ![Create account page](docs/media/register.png) |

| Pricing | API docs |
| --- | --- |
| ![Pricing page with Free, Pro and Team plans](docs/media/pricing.png) | ![Interactive FastAPI documentation](docs/media/api-docs.png) |

## Architecture

- **Frontend**: Next.js 15 with React 19, TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend**: FastAPI with Python
- **Data**: PostgreSQL 16 and Redis 7, run locally with Docker Compose
- **AI chat**: [Ollama](https://ollama.com) running locally, `llama3.2` by default
- **Payments**: Razorpay

## Quick Start

### Prerequisites
- Python 3.8+
- Node.js 18+
- Docker (for PostgreSQL and Redis)
- Ollama (for the AI chat)
- Git

### Running the Application

1. **Clone and navigate to the project:**
   ```bash
   git clone https://github.com/Ashishb21/ai-document-tutor.git
   cd ai-document-tutor
   ```

2. **Create the environment files** and fill in your own values:
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```

3. **Download the chat model:**
   ```bash
   ollama pull llama3.2
   ```

4. **Start everything (recommended):**
   ```bash
   ./start-server.sh
   ```
   This will:
   - Start PostgreSQL and Redis in Docker
   - Create a Python virtual environment in `backend/venv`
   - Install all backend dependencies
   - Install frontend dependencies
   - Create the database tables and demo user
   - Start both servers concurrently

5. **Access the applications:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Documentation: http://localhost:8000/docs

## Manual Setup

### Backend Only
```bash
docker compose up -d postgres redis
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python init_database.py
python main.py
```

### Frontend Only
```bash
cd frontend
npm install
npm run dev
```

## Features

### Authentication
- User registration and login
- JWT token-based authentication
- Google OAuth integration (configured)
- Forgot-password page (UI only; no reset email is sent yet)

### Documents and AI Tutor
- PDF upload (up to 50 MB) and download
- Viewer with zoom, rotation, page navigation and thumbnails
- Chat with streamed replies from a local Ollama model

**Known issue:** text selected in a newly uploaded PDF is not passed to the chat as context yet. The tutor does not read the PDF by itself, so paste the passage into your question.

### Subscription Management
- Multiple subscription plans (Free, Basic, Pro)
- Automatic plan assignment
- Subscription lifecycle management
- Plan upgrades/downgrades
- Razorpay checkout

### Credit System
- Credit balance tracking
- Usage monitoring
- Automatic credit allocation
- Transaction history

### API Endpoints

#### Authentication (`/api/auth/`)
- `POST /register` - User registration
- `POST /login` - User login
- `GET /me` - Get current user
- `POST /logout` - Logout user
- `GET /google/login` - Start Google sign-in

#### Documents (`/api/documents/`)
- `POST /upload` - Upload a PDF
- `GET /` - List your documents
- `GET /{document_id}` - Get document details
- `GET /{document_id}/download` - Download a document
- `DELETE /{document_id}` - Delete a document

#### Chat (`/api/chat/`)
- `POST /stream` - Stream a chat reply
- `GET /models` - List local Ollama models

#### Payments (`/api/payments/`)
- `POST /orders/create` - Create a Razorpay order
- `POST /orders/verify` - Verify a payment
- `GET /history` - Payment history

#### Subscriptions (`/api/subscriptions/`)
- `GET /plans` - List subscription plans
- `GET /current` - Get current subscription
- `POST /subscribe` - Subscribe to plan
- `POST /cancel` - Cancel subscription

#### Credits (`/api/credits/`)
- `GET /balance` - Get credit balance
- `GET /history` - Credit transaction history
- `POST /usage` - Record credit usage

## Database Schema

The application uses the following main tables:
- `users` - User accounts
- `user_sessions` - JWT sessions
- `subscription_plans` - Available plans
- `user_subscriptions` - User subscriptions
- `user_credits` - Credit balances
- `credit_transactions` - Usage history
- `payments` - Payment records
- `documents` - Uploaded PDFs

## Environment Configuration

### Backend (.env)
```env
DATABASE_URL=postgresql://postgres:postgres_dev@localhost:5432/mynewapp
REDIS_URL=redis://localhost:6379
JWT_SECRET_KEY=your-jwt-secret
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:8000/api/auth/google/callback

RAZORPAY_KEY_ID=your-razorpay-key-id
RAZORPAY_KEY_SECRET=your-razorpay-key-secret
RAZORPAY_WEBHOOK_SECRET=your-webhook-secret

# Optional
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

### Frontend (.env.local)
```env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_RAZORPAY_KEY_ID=your-razorpay-key-id
```

## Development

### Backend Development
```bash
cd backend
source venv/bin/activate
python main.py
```

### Frontend Development
```bash
cd frontend
npm run dev
```

### Database Management
```bash
cd backend
python init_database.py  # Create tables, plans and the demo user
```

## Testing

### Test Backend API
```bash
cd backend
python test_api.py
```

### Demo Credentials
Local development only:
- Email: `admin@example.com`
- Password: `password123`

## Project Structure

```
mynewApp1/
├── frontend/           # Next.js frontend
│   ├── app/           # App router pages
│   ├── components/    # React components
│   └── lib/          # Utilities
├── backend/           # FastAPI backend
│   ├── routers/      # API endpoints
│   ├── models.py     # Database models
│   ├── schemas.py    # Pydantic schemas
│   └── auth.py       # Authentication utilities
├── docs/media/       # README screenshots and video
├── docker-compose.yml # PostgreSQL and Redis
├── start-server.sh   # Development startup script
└── README.md
```

## License

MIT License
