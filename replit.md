# replit.md

## Overview

This is a full-stack web application for a Discord bot management platform called "Pro Core." It provides a landing page showcasing bot features and a dashboard for managing orders (creating, listing, and updating order statuses). The app uses a dark-mode gaming/hacker aesthetic with smooth animations and micro-interactions like confetti on order completion.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript, bundled via Vite
- **Routing**: Wouter (lightweight client-side router) with two main routes: `/` (Home landing page) and `/dashboard` (Order management)
- **State Management**: TanStack React Query for server state (fetching, caching, mutations)
- **UI Components**: shadcn/ui component library (new-york style) built on Radix UI primitives with Tailwind CSS
- **Styling**: Tailwind CSS with CSS variables for theming, dark-mode only design. Custom fonts: Space Grotesk (display) and Inter (body)
- **Animations**: Framer Motion for page transitions and scroll reveals
- **Path Aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

### Backend
- **Framework**: Express.js running on Node.js with TypeScript (compiled via tsx)
- **API Design**: RESTful JSON API mounted at `/api/orders`. Routes are defined in a shared contract (`shared/routes.ts`) with Zod schemas for input validation and response typing
- **Storage Layer**: `DatabaseStorage` class implementing an `IStorage` interface in `server/storage.ts`, using Drizzle ORM for all database operations
- **Development**: Vite dev server runs as middleware in Express during development, with HMR support
- **Production**: Client is built to `dist/public/`, server is bundled with esbuild to `dist/index.cjs`

### Shared Code
- `shared/schema.ts` — Drizzle ORM table definitions and Zod schemas (source of truth for types)
- `shared/routes.ts` — API route contracts with paths, methods, input schemas, and response schemas. Used by both client hooks and server route handlers

### Database
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Connection**: `node-postgres` (pg) Pool, configured via `DATABASE_URL` environment variable
- **Schema**: Single `orders` table with columns: `id` (serial PK), `order_id` (text), `customer` (text), `text` (text), `status` (text, default "pending"), `created_at` (timestamp)
- **Migrations**: Drizzle Kit with `drizzle-kit push` for schema synchronization (`db:push` script)
- **Session Store**: `connect-pg-simple` is installed (for potential session support)

### API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/orders` | List all orders |
| POST | `/api/orders` | Create a new order (requires orderId, customer, text) |
| PATCH | `/api/orders/:id/status` | Update order status (e.g., to "completed") |

### Key Design Decisions
1. **Shared route contracts**: Both frontend and backend import from `shared/routes.ts`, ensuring type safety across the stack without code generation
2. **Storage interface pattern**: The `IStorage` interface in the server allows swapping implementations (though currently only `DatabaseStorage` exists)
3. **Dark-mode only**: The app is designed exclusively for dark mode with a purple/indigo accent color scheme
4. **No authentication**: Currently no auth layer — all endpoints are open

## External Dependencies

### Database
- **PostgreSQL** — Required. Connection string must be provided via `DATABASE_URL` environment variable

### Key NPM Packages
- **drizzle-orm** + **drizzle-kit** — ORM and migration tooling for PostgreSQL
- **express** — HTTP server framework
- **@tanstack/react-query** — Async state management for the frontend
- **framer-motion** — Animation library
- **canvas-confetti** — Confetti effect on order completion
- **zod** + **drizzle-zod** — Runtime validation and schema generation
- **wouter** — Lightweight React router
- **shadcn/ui** components (Radix UI + Tailwind CSS)
- **date-fns** — Date formatting utilities
- **lucide-react** — Icon library

### Replit-Specific
- `@replit/vite-plugin-runtime-error-modal` — Error overlay in development
- `@replit/vite-plugin-cartographer` — Dev tooling (dev only)
- `@replit/vite-plugin-dev-banner` — Dev banner (dev only)