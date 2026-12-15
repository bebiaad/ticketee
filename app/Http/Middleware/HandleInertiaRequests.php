<?php

namespace App\Http\Middleware;

use App\Models\Event;
use App\Models\Profile;
use App\Services\Dashboard\UserTicketData;
use App\Services\Orders\EventTicketAvailability;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user()?->toFrontend(),
            ],
            // Published/closed events plus the viewer's own drafts, from Supabase.
            // Read by getEvents() in resources/js/lib/organizer-events.js.
            'events' => function () use ($request) {
                $events = Event::query()
                    ->visibleTo($request->user()?->getAuthIdentifier())
                    ->orderBy('start_at')
                    ->get();
                $eventIds = [];
                foreach ($events as $event) {
                    $eventIds[] = $event->id;
                }
                $held = EventTicketAvailability::heldSeatsByEvent($eventIds);

                return $events->map(fn (Event $event) => $event->toFrontend($held[$event->id] ?? 0));
            },
            // The viewer's orders/tickets and the participants of the events they
            // organize, from Supabase (read by resources/js/lib/order.js & check-in.js).
            'myOrders' => fn () => $request->user() instanceof Profile
                ? app(UserTicketData::class)->orders($request->user())
                : [],
            'organizerTickets' => fn () => $request->user() instanceof Profile
                ? app(UserTicketData::class)->organizerTickets($request->user())
                : [],
            'flash' => [
                'status' => fn () => $request->session()->get('status'),
                'checkIn' => fn () => $request->session()->get('checkIn'),
            ],
        ];
    }
}
