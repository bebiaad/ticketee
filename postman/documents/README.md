# Ticketee

A Laravel-powered event ticketing platform built with Inertia.js v3, React 19, TypeScript, and Tailwind CSS v4.

## Overview

Ticketee allows users to browse events, purchase tickets, and manage their orders. The application uses a server-side rendered SPA architecture via Inertia.js.

## Tech Stack

| Layer    | Technology            |
| -------- | --------------------- |
| Backend  | Laravel (PHP 8.5)     |
| Frontend | React 19 + TypeScript |
| Bridge   | Inertia.js v3         |
| Styling  | Tailwind CSS v4       |
| Routing  | Laravel Wayfinder     |

## Pages & Routes

| Route                                  | Name              | Description                           |
| -------------------------------------- | ----------------- | ------------------------------------- |
| `GET /`                                | `home`            | Landing / home page                   |
| `GET /dashboard`                       | `dashboard`       | User dashboard                        |
| `GET /events`                          | `events.index`    | Browse all events                     |
| `GET /login`                           | `login`           | Login page                            |
| `GET /register`                        | `register`        | Registration page                     |
| `GET /events/{event}`                  | `events.show`     | Event detail page                     |
| `GET /events/{event}/checkout`         | `events.checkout` | Checkout page (query: `quantity`)     |
| `GET /events/{event}/checkout/success` | `events.success`  | Payment success page (query: `order`) |

## Project Structure

```
app/
├── Http/
│   ├── Controllers/   # HTTP controllers
│   └── Middleware/    # HTTP middleware
├── Models/            # Eloquent models
└── Providers/         # Service providers

routes/
├── web.php            # Web routes (Inertia pages)
└── console.php        # Console commands

resources/js/
├── pages/             # Inertia page components
├── actions/           # Wayfinder-generated actions
├── routes/            # Wayfinder-generated route functions
├── components/        # Shared UI components
├── lib/               # Utilities
└── types/             # TypeScript types
```

## Getting Started

### Prerequisites

- PHP 8.5+
- Composer
- Node.js + pnpm

### Setup

```bash
composer install
pnpm install
cp .env.example .env
php artisan key:generate
php artisan migrate
```

### Development

```bash
composer run dev   # Starts Vite + Wayfinder watcher
```

### Testing

```bash
php artisan test --compact
```

### Production Build

```bash
npm run build
```

## Data Model

See ERD.md for the full entity relationship diagram.
