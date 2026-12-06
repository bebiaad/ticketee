<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;

class EventTicketAvailability
{
    /**
     * Seats still available after sold tickets and live pending_payment holds.
     * Optionally exclude one order (the one being fulfilled) from the hold sum.
     */
    public static function remainingSeats(Event $event, ?string $excludeOrderId = null): int
    {
        $heldQuery = Order::query()
            ->where('event_id', $event->id)
            ->where('status', OrderStatus::PendingPayment)
            ->where(function ($query) {
                $query->whereNull('payment_due_at')
                    ->orWhere('payment_due_at', '>', now());
            });

        if ($excludeOrderId !== null) {
            $heldQuery->whereKeyNot($excludeOrderId);
        }

        $held = (int) $heldQuery->sum('quantity');

        return max(0, $event->quota_tiket - $event->tiket_terjual - $held);
    }
}
