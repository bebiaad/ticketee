<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class MarkOrderPaid
{
    public function __construct(private readonly IssueOrderTickets $issueOrderTickets) {}

    /**
     * Fulfill a DOKU SUCCESS notification.
     *
     * Product rule: DOKU SUCCESS is the source of truth. Local cancel / overdue
     * pending orders are still fulfilled when remaining seats allow after sold
     * tickets and other live pending_payment holds. If seats are insufficient,
     * log and mark failed without overselling (webhook still 200 — permanent).
     */
    public function handle(Order $order, ?string $method = null): Order
    {
        return DB::transaction(function () use ($order, $method) {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === OrderStatus::Paid) {
                return $locked->load('tickets');
            }

            if (! $this->canFulfillFromWebhook($locked)) {
                return $locked->load('tickets');
            }

            $event = Event::query()->whereKey($locked->event_id)->lockForUpdate()->firstOrFail();
            $remaining = EventTicketAvailability::remainingSeats($event, $locked->id);

            if ($locked->quantity > $remaining) {
                Log::error('DOKU SUCCESS received but remaining seats (after holds) are insufficient.', [
                    'order_id' => $locked->id,
                    'invoice_number' => $locked->invoice_number,
                    'quantity' => $locked->quantity,
                    'remaining' => $remaining,
                    'previous_status' => $locked->status->value,
                ]);

                $locked->update([
                    'status' => OrderStatus::Failed,
                    'method' => $method ?: ($locked->method ?: 'QRIS'),
                ]);

                return $locked->fresh(['tickets']);
            }

            $locked->update([
                'status' => OrderStatus::Paid,
                'paid_at' => now(),
                'cancelled_at' => null,
                'method' => $method ?: ($locked->method ?: 'QRIS'),
            ]);

            $this->issueOrderTickets->handle($locked);
            $event->increment('tiket_terjual', $locked->quantity);

            return $locked->fresh(['tickets']);
        });
    }

    private function canFulfillFromWebhook(Order $order): bool
    {
        return in_array($order->status, [
            OrderStatus::PendingPayment,
            OrderStatus::Cancelled,
            OrderStatus::Expired,
        ], true);
    }
}
