<?php

namespace App\Services\Events;

use App\Models\Event;
use App\Services\Orders\EventTicketAvailability;

class PublicEventList
{
    /**
     * The `publicEvents` prop of the public pages (homepage, Jelajahi Event,
     * "Event lainnya"): no drafts, not even the viewer's own, and nothing
     * that is "Selesai". Search, filters and the count all work on this list.
     *
     * Every ongoing event has already started and every other listed event has
     * not, so ordering by start_at puts the ongoing ones first.
     *
     * @return list<array<string, mixed>>
     */
    public function all(): array
    {
        $events = Event::query()
            ->publiclyListed()
            ->orderBy('start_at')
            ->get();
        $held = EventTicketAvailability::heldSeatsByEvent($events->modelKeys());

        return $events
            ->map(fn (Event $event) => $event->toFrontend($held[$event->id] ?? 0))
            ->values()
            ->all();
    }
}
