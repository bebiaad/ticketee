<?php

namespace App\Services\Orders;

use App\Models\Event;
use App\Models\Order;

class EventTicketAvailability
{
    /**
     * Seats still available after sold tickets and live pending holds.
     * Optionally exclude one order (the one being fulfilled) from the hold sum.
     */
    public static function remainingSeats(Event $event, ?string $excludeOrderId = null): int
    {
        $heldQuery = Order::query()
            ->where('event_id', $event->id)
            ->holdingSeats();

        if ($excludeOrderId !== null) {
            $heldQuery->whereKeyNot($excludeOrderId);
        }

        $held = (int) $heldQuery->sum('jumlah_tiket');

        return max(0, $event->quota_tiket - $event->tiket_terjual - $held);
    }

    /**
     * Seats held by live pending orders, keyed by event id (one query).
     *
     * @param  list<string>  $eventIds
     * @return array<string, int>
     */
    public static function heldSeatsByEvent(array $eventIds): array
    {
        if ($eventIds === []) {
            return [];
        }

        return Order::query()
            ->whereIn('event_id', $eventIds)
            ->holdingSeats()
            ->groupBy('event_id')
            ->selectRaw('event_id, SUM(jumlah_tiket) as held')
            ->pluck('held', 'event_id')
            ->map(fn ($held) => (int) $held)
            ->all();
    }
}
