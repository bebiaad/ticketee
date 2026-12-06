# Ticketee

Something like that

## Stack

- Laravel (PHP) + Inertia.js v3 + React 19 + TypeScript
- Tailwind CSS v4
- Laravel Wayfinder for typed route functions

## Project Structure

### Back-end (Laravel)

```
app/
├── Http/
│   ├── Controllers/   # Controllers (use php artisan make:controller)
│   └── Middleware/    # HTTP middleware (e.g. HandleInertiaRequests)
├── Models/            # Eloquent models
└── Providers/         # Service providers

routes/
├── web.php            # Web routes (Inertia pages)
└── console.php        # Console commands
```

### Front-end (React/Inertia)

```
resources/js/
├── app.tsx            # Inertia app entry point
├── pages/             # Inertia pages (one per route, e.g. welcome.tsx)
├── actions/           # Wayfinder-generated controller actions
├── routes/            # Wayfinder-generated route functions
├── lib/               # Shared utilities (e.g. utils.ts)
└── types/             # TypeScript types
```

- Page components live in `resources/js/pages`. The page name passed to `Inertia::render()` or `Route::inertia()` maps to a file there (e.g. `'welcome'` → `pages/welcome.tsx`).
- Types shared with Inertia props go in `resources/js/types`.

## Routing Workflow

1. Define the route in `routes/web.php`:

    ```php
    use Illuminate\Support\Facades\Route;

    Route::inertia('/', 'welcome')->name('home');
    ```

    Or via a controller:

    ```php
    use App\Http\Controllers\EventController;

    Route::get('/events', [EventController::class, 'index'])->name('events.index');
    ```

2. Create the page component in `resources/js/pages/` (e.g. `events/index.tsx`). The string used server-side maps to the file path — `'events/index'` → `resources/js/pages/events/index.tsx`.

3. Wayfinder auto-generates typed TypeScript functions for the route in `resources/js/routes/` (and controller actions in `resources/js/actions/`). Use them in React instead of hardcoding URLs:

    ```tsx
    import { route } from '@/routes'; // or import from '@/routes/events'
    ```

## Adding a New Route

1. Generate a controller if needed: `php artisan make:controller EventController`
2. Add the route in `routes/web.php` with a `name()`.
3. Create the matching page component in `resources/js/pages/`.
4. Run `npm run dev` (or `composer run dev`) so Wayfinder regenerates the typed route/action functions.
5. Link to it in React using the generated route function (from `@/routes` or `@/actions`) rather than a hardcoded URL.

## Useful Commands

- `php artisan route:list` — list all registered routes
- `npm run dev` / `composer run dev` — start the dev server (Vite + Wayfinder)
- `npm run build` — production build
- `php artisan test --compact` — run the test suite
