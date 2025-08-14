# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Full-stack application with separate **frontend** (Next.js 15) and **backend** (FastAPI) architecture:
- **Frontend**: Next.js 15 with React 19, TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend**: FastAPI with Python, configured for CORS with frontend

## Key Commands

### Quick Start (Recommended)
- `./start-server.sh` - Start both frontend and backend servers concurrently
  - Auto-sets up virtual environment and installs dependencies if needed
  - Frontend: http://localhost:3000
  - Backend API: http://localhost:8000
  - API Docs: http://localhost:8000/docs
  - Press Ctrl+C to stop both servers

### Frontend Development (in `/frontend/`)
- `npm run dev` - Start frontend server with Turbopack (http://localhost:3000)
- `npm run build` - Build production application
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npx shadcn@latest add [component]` - Add new UI components

### Backend Development (in `/backend/`)
- `python -m venv venv && source venv/bin/activate` - Setup virtual environment
- `pip install -r requirements.txt` - Install Python dependencies
- `uvicorn main:app --reload --port 8000` - Start FastAPI server (http://localhost:8000)
- Interactive API docs available at http://localhost:8000/docs

### Full-Stack Development
- Frontend runs on port 3000, backend on port 8000
- CORS configured to allow frontend-backend communication
- Use `./start-server.sh` for concurrent development of both services

## Architecture & Structure

### Root Level
- `/frontend/` - Next.js application
- `/backend/` - FastAPI application

### Frontend Structure (`/frontend/`)
- `/app/` - Next.js App Router pages and layouts
- `/components/ui/` - shadcn/ui components (auto-generated, avoid manual edits)
- `/components/` - Custom reusable components
- `/lib/` - Utility functions (includes `cn()` for className merging)
- `/hooks/` - Custom React hooks
- `/public/` - Static assets

### Backend Structure (`/backend/`)
- `main.py` - FastAPI application entry point
- `requirements.txt` - Python dependencies
- Basic FastAPI setup with CORS middleware configured

### Import Aliases (Frontend)
Configured in `frontend/tsconfig.json` and `frontend/components.json`:
- `@/components` - Components directory
- `@/lib` - Lib directory
- `@/hooks` - Hooks directory
- `@/components/ui` - UI components directory

### shadcn/ui Configuration
- **Style**: "new-york" variant
- **Base color**: neutral
- **CSS location**: `frontend/app/globals.css`
- **Icon library**: Lucide React
- Uses CSS variables for theming
- Components installed to `/frontend/components/ui/`

### Tech Stack Details

#### Frontend
- **Next.js 15 App Router** with TypeScript and strict mode
- **Tailwind CSS v4** with PostCSS configuration
- **React Hook Form** with Zod resolvers for form validation
- **Class Variance Authority** for component variant management
- **Radix UI** primitives for accessible UI components
- **Lucide React** for icons

#### Backend
- **FastAPI** for REST API
- **Uvicorn** ASGI server
- **Pydantic** for data validation
- **CORS middleware** configured for frontend communication

### Font Configuration
- Primary: Geist Sans (`--font-geist-sans`)
- Monospace: Geist Mono (`--font-geist-mono`)
- Configured in `frontend/app/layout.tsx`