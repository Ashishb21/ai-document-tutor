# AI Document Tutor Architecture Documentation

## Overview

AI Document Tutor is a full-stack web application built with a modern tech stack featuring a Next.js frontend and FastAPI backend. The application provides user authentication, subscription management, credit systems, and payment processing capabilities.

## Architecture Diagram

```
                               ┌─────────────────────────────────────┐
                               │             USER/BROWSER            │
                               └─────────────┬───────────────────────┘
                                             │ HTTP/HTTPS
                                             ▼
    ┌────────────────────────────────────────────────────────────────────────────────┐
    │                           FRONTEND (Next.js 15 - :3000)                        │
    ├────────────────────────────────────────────────────────────────────────────────┤
    │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                │
    │  │   Landing Page  │  │  Auth Pages     │  │   Dashboard     │                │
    │  │        /        │  │ /auth/login     │  │  /dashboard     │                │
    │  └─────────────────┘  │ /auth/register  │  └─────────────────┘                │
    │                       │ /auth/forgot    │                                       │
    │  ┌─────────────────┐  └─────────────────┘  ┌─────────────────┐                │
    │  │  Payment Pages  │                       │  Pricing Page   │                │
    │  │ /payment        │  ┌─────────────────┐  │   /pricing      │                │
    │  │ /payment/success│  │  Components     │  └─────────────────┘                │
    │  │ /payment/failed │  │ • shadcn/ui     │                                       │
    │  └─────────────────┘  │ • Custom Comps  │                                       │
    │                       │ • App Sidebar   │                                       │
    │                       │ • Payment Forms │                                       │
    │                       └─────────────────┘                                       │
    ├────────────────────────────────────────────────────────────────────────────────┤
    │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                │
    │  │   NextAuth.js   │  │  Auth Context   │  │   API Service   │                │
    │  │ Google OAuth    │  │   Provider      │  │     Layer       │                │
    │  └─────────────────┘  └─────────────────┘  └─────────────────┘                │
    │                                                                                 │
    │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                │
    │  │ Tailwind CSS v4 │  │ Utility Funcs   │  │ Razorpay SDK    │                │
    │  │   Styling       │  │ Custom Hooks    │  │   Payment       │                │
    │  └─────────────────┘  └─────────────────┘  └─────────────────┘                │
    └────────────────────────┬───────────────────────────────────────────────────────┘
                             │ HTTP API Calls + CORS
                             ▼
    ┌────────────────────────────────────────────────────────────────────────────────┐
    │                        BACKEND (FastAPI - :8000)                               │
    ├────────────────────────────────────────────────────────────────────────────────┤
    │                           FastAPI Application                                   │
    │                                                                                 │
    │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌───────────┐ │
    │  │    Auth     │ │Subscription │ │   Credits   │ │Google Auth  │ │ Payments  │ │
    │  │   Router    │ │   Router    │ │   Router    │ │   Router    │ │  Router   │ │
    │  │  /api/auth  │ │/api/subs    │ │/api/credits │ │/api/google  │ │/api/pay   │ │
    │  └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘ └───────────┘ │
    │                                                                                 │
    ├────────────────────────────────────────────────────────────────────────────────┤
    │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐              │
    │  │JWT Tokens   │ │Password     │ │Session      │ │Google OAuth │              │
    │  │Management   │ │Hashing      │ │Auth         │ │Integration  │              │
    │  └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘              │
    │                                                                                 │
    │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐              │
    │  │User         │ │Subscription │ │Credits      │ │Payment      │              │
    │  │Management   │ │Management   │ │Management   │ │Processing   │              │
    │  └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘              │
    └────────────────────┬─────────────────────┬─────────────────────────────────────┘
                         │                     │
                         ▼                     ▼
    ┌─────────────────────────────────┐ ┌─────────────────────────────────┐
    │      PostgreSQL DATABASE        │ │        REDIS CACHE              │
    │       (Supabase Hosted)         │ │     Sessions & Rate Limiting    │
    ├─────────────────────────────────┤ ├─────────────────────────────────┤
    │ ┌─────────────────────────────┐ │ │ ┌─────────────────────────────┐ │
    │ │          TABLES             │ │ │ │          CACHE              │ │
    │ │                             │ │ │ │                             │ │
    │ │ • users                     │ │ │ │ • session:*                 │ │
    │ │ • user_sessions             │ │ │ │ • cache:*                   │ │
    │ │ • subscription_plans        │ │ │ │ • rate_limit:*              │ │
    │ │ • user_subscriptions        │ │ │ │                             │ │
    │ │ • user_credits              │ │ │ └─────────────────────────────┘ │
    │ │ • credit_transactions       │ │ └─────────────────────────────────┘
    │ │ • payments                  │ │
    │ │                             │ │
    │ └─────────────────────────────┘ │
    └─────────────────────────────────┘

                             ┌─────────────────────────────────┐
                             │       EXTERNAL SERVICES         │
                             ├─────────────────────────────────┤
                             │ ┌─────────────────────────────┐ │
                             │ │      Google OAuth API       │ │
                             │ │    Authentication Service   │ │
                             │ └─────────────────────────────┘ │
                             │ ┌─────────────────────────────┐ │
                             │ │     Razorpay Gateway        │ │
                             │ │    Payment Processing       │ │
                             │ └─────────────────────────────┘ │
                             │ ┌─────────────────────────────┐ │
                             │ │      Supabase Cloud         │ │
                             │ │    Database Hosting         │ │
                             │ └─────────────────────────────┘ │
                             └─────────────────────────────────┘

                        ┌─────────────────────────────────────────┐
                        │          DEVELOPMENT SETUP              │
                        ├─────────────────────────────────────────┤
                        │                                         │
                        │   🚀 start-server.sh                   │
                        │   ├─ Frontend: npm run dev (:3000)     │
                        │   ├─ Backend: python main.py (:8000)   │
                        │   ├─ Auto dependency management        │
                        │   └─ Concurrent server startup         │
                        │                                         │
                        └─────────────────────────────────────────┘
```

## Technology Stack

### Frontend Stack
- **Framework**: Next.js 15 with App Router
- **Runtime**: React 19 with TypeScript
- **Styling**: Tailwind CSS v4 with PostCSS
- **UI Components**: shadcn/ui (Radix UI primitives)
- **Authentication**: NextAuth.js with Google OAuth
- **Form Handling**: React Hook Form with Zod validation
- **Icons**: Lucide React
- **Payment**: Razorpay SDK integration

### Backend Stack
- **Framework**: FastAPI with Python
- **Server**: Uvicorn ASGI server
- **Database ORM**: SQLAlchemy with Alembic migrations
- **Authentication**: JWT tokens with Python-Jose
- **Password Hashing**: Passlib with bcrypt
- **Caching**: Redis for sessions and rate limiting
- **Payment Processing**: Razorpay integration
- **OAuth**: Google Auth integration

### Database & Storage
- **Primary Database**: PostgreSQL (hosted on Supabase)
- **Cache & Sessions**: Redis
- **File Storage**: Not yet implemented

### External Services
- **Authentication**: Google OAuth 2.0
- **Payments**: Razorpay Payment Gateway
- **Database Hosting**: Supabase
- **Environment Management**: Python Decouple

## Project Structure

```
ai-document-tutor/
├── frontend/                    # Next.js frontend application
│   ├── app/                    # Next.js App Router pages
│   │   ├── auth/              # Authentication pages
│   │   ├── dashboard/         # User dashboard
│   │   ├── payment/           # Payment pages
│   │   └── pricing/           # Pricing page
│   ├── components/            # React components
│   │   ├── ui/               # shadcn/ui components
│   │   └── payment/          # Payment-specific components
│   ├── lib/                  # Utility functions and API layer
│   └── hooks/                # Custom React hooks
├── backend/                   # FastAPI backend application
│   ├── routers/              # API route handlers
│   │   ├── auth.py           # Authentication routes
│   │   ├── subscriptions.py  # Subscription management
│   │   ├── credits.py        # Credit system
│   │   ├── payments.py       # Payment processing
│   │   └── google_auth.py    # Google OAuth routes
│   ├── main.py               # FastAPI application entry point
│   ├── models.py             # SQLAlchemy database models
│   ├── schemas.py            # Pydantic schemas
│   ├── database.py           # Database configuration
│   ├── auth.py               # Authentication utilities
│   ├── redis_client.py       # Redis client and utilities
│   └── requirements.txt      # Python dependencies
├── start-server.sh           # Development server startup script
└── CLAUDE.md                 # Project documentation
```

## Core Features

### 🔐 Authentication System
- **User Registration**: Email/password with validation
- **Login System**: JWT-based authentication
- **Google OAuth**: Social login integration
- **Session Management**: Redis-based session storage
- **Password Security**: Bcrypt hashing

### 💳 Payment & Subscription System
- **Subscription Plans**: Flexible plan management
- **Payment Processing**: Razorpay integration
- **Credit System**: Usage-based billing
- **Payment History**: Transaction tracking

### 👥 User Management
- **User Profiles**: Complete user information
- **Account Verification**: Email verification system
- **Session Tracking**: Multiple session support
- **Security**: Rate limiting and session management

## Database Schema

### Core Tables

#### Users Table
```sql
users:
- id (UUID, Primary Key)
- email (String, Unique)
- password_hash (String)
- full_name (String)
- is_active (Boolean)
- is_verified (Boolean)
- google_id (String, Nullable)
- avatar_url (Text, Nullable)
- created_at, updated_at, last_login (Timestamps)
```

#### Subscription System
```sql
subscription_plans:
- id (UUID, Primary Key)
- name, description (String)
- price_monthly, price_yearly (Decimal)
- credits_per_month (Integer)
- features (JSONB)

user_subscriptions:
- id (UUID, Primary Key)
- user_id (FK to users)
- plan_id (FK to subscription_plans)
- status (Enum: active, cancelled, expired, suspended)
- current_period_start, current_period_end (Timestamps)
```

#### Credit System
```sql
user_credits:
- id (UUID, Primary Key)
- user_id (FK to users)
- total_credits, used_credits (Integer)
- reset_at (Timestamp)

credit_transactions:
- id (UUID, Primary Key)
- user_id (FK to users)
- transaction_type (Enum: grant, usage, refund, reset)
- amount (Integer)
- description, feature_used (String)
```

#### Payment System
```sql
payments:
- id (UUID, Primary Key)
- user_id (FK to users)
- subscription_id (FK to user_subscriptions, Optional)
- amount (Decimal)
- currency (String, default: INR)
- status (String)
- razorpay_order_id, razorpay_payment_id, razorpay_signature (String)
- method, receipt, notes (String)
- created_at, updated_at, paid_at (Timestamps)
```

## API Endpoints

### Authentication Endpoints
```
POST /api/auth/register          # User registration
POST /api/auth/login             # User login
GET  /api/auth/me                # Get current user
POST /api/auth/logout            # User logout
GET  /api/auth/verify-token      # Token verification
```

### Google OAuth Endpoints
```
GET  /api/auth/google/login      # Get Google OAuth URL
POST /api/auth/google/frontend-callback  # Handle OAuth callback
```

### Subscription Endpoints
```
GET  /api/subscriptions/plans         # Get all plans
GET  /api/subscriptions/current       # Get user's subscription
```

### Credit System Endpoints
```
GET  /api/credits/balance        # Get credit balance
GET  /api/credits/history        # Get credit transaction history
```

### Payment Endpoints
```
POST /api/payments/create-order  # Create Razorpay order
POST /api/payments/verify        # Verify payment
GET  /api/payments/history       # Get payment history
```

### Health Check
```
GET  /api/health                 # System health check
```

## Data Flow

### Authentication Flow
1. User registers/logs in via frontend
2. NextAuth.js handles session management
3. Backend validates credentials and issues JWT
4. Redis stores session data
5. Subsequent requests include JWT for authorization

### Payment Flow
1. User selects subscription plan
2. Frontend creates Razorpay order via backend
3. User completes payment on Razorpay
4. Backend verifies payment and updates subscription
5. Credits are allocated to user account

### Credit Usage Flow
1. User performs actions that consume credits
2. Backend checks available credits
3. Credits are deducted and transaction recorded
4. Credit balance is updated in real-time

## Security Features

### Authentication Security
- **JWT Tokens**: Secure token-based authentication
- **Password Hashing**: Bcrypt with salt
- **Session Management**: Redis-based session storage
- **Rate Limiting**: Request rate limiting via Redis

### API Security
- **CORS Configuration**: Proper cross-origin setup
- **Input Validation**: Pydantic schema validation
- **SQL Injection Protection**: SQLAlchemy ORM
- **Environment Variables**: Sensitive data protection

## Development Workflow

### Quick Start
```bash
# Start both frontend and backend servers
./start-server.sh
```

### Frontend Development
```bash
cd frontend
npm run dev          # Start development server (:3000)
npm run build        # Build for production
npm run lint         # Run ESLint
```

### Backend Development
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Environment Setup
The `start-server.sh` script automatically:
- Creates Python virtual environment if needed
- Installs backend dependencies
- Tests database connection
- Installs frontend dependencies
- Starts both servers concurrently

## Configuration

### Environment Variables
```bash
# Backend (.env)
DATABASE_URL=postgresql://user:pass@host:port/db
REDIS_URL=redis://localhost:6379
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
RAZORPAY_KEY_ID=your_razorpay_key
RAZORPAY_KEY_SECRET=your_razorpay_secret

# Frontend (.env.local)
NEXT_PUBLIC_API_URL=http://localhost:8000
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
NEXTAUTH_SECRET=your_nextauth_secret
```

### CORS Configuration
Frontend and backend are configured for cross-origin communication:
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`
- CORS allows all methods and headers for development

## Deployment Considerations

### Production Checklist
- [ ] Environment variables configured
- [ ] Database migrations run
- [ ] Redis server configured
- [ ] SSL certificates installed
- [ ] Domain names configured
- [ ] Payment gateway webhooks configured
- [ ] OAuth redirect URLs updated
- [ ] Error monitoring setup
- [ ] Backup strategy implemented

### Scaling Considerations
- **Database**: Consider read replicas for heavy read workloads
- **Redis**: Redis Cluster for high availability
- **Backend**: Horizontal scaling with load balancers
- **Frontend**: CDN integration for static assets
- **Monitoring**: Implement logging and metrics collection

## Troubleshooting

### Common Issues
1. **Database Connection**: Check DATABASE_URL format and credentials
2. **Redis Connection**: Ensure Redis server is running
3. **OAuth Setup**: Verify Google OAuth credentials and redirect URLs
4. **Payment Integration**: Confirm Razorpay credentials and webhook setup
5. **CORS Errors**: Check frontend/backend URL configuration

### Development Tips
- Use `./start-server.sh` for consistent development environment
- Check logs in both frontend and backend terminals
- Verify environment variables are loaded correctly
- Test API endpoints using `/docs` (FastAPI auto-docs)

## Future Enhancements

### Planned Features
- [ ] Email verification system
- [ ] Password reset functionality
- [ ] Admin dashboard
- [ ] Usage analytics
- [ ] Webhook handling for payments
- [ ] File upload/storage system
- [ ] API rate limiting per user
- [ ] Multi-tenancy support
- [ ] Advanced subscription features (trials, coupons)
- [ ] Mobile app API optimization

### Technical Improvements
- [ ] Automated testing (unit, integration, e2e)
- [ ] CI/CD pipeline setup
- [ ] Database migration management
- [ ] Performance monitoring
- [ ] Security auditing
- [ ] API documentation improvements
- [ ] Error handling standardization
- [ ] Logging and monitoring enhancement