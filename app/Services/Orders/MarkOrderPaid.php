<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;
use Illuminate\Support\Facades\DB;

class MarkOrderPaid
{
    public function __construct(private readonly IssueOrderTickets $issueOrderTickets) {}

    /**
     * Mark a pending order as paid, issue ticket codes, and increment sold count.
     * Idempotent when the order is already paid.
     */
    public function handle(Order $order, ?string $method = null): Order
    {
        return DB::transaction(function () use ($order, $method) {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === OrderStatus::Paid) {
                return $locked->load('tickets');
            }

            if ($locked->status !== OrderStatus::PendingPayment) {
                return $locked->load('tickets');
            }

            $event = Event::query()->whereKey($locked->event_id)->lockForUpdate()->firstOrFail();

            $locked->update([
                'status' => OrderStatus::Paid,
                'paid_at' => now(),
                'method' => $method ?: ($locked->method ?: 'QRIS'),
            ]);

            $this->issueOrderTickets->handle($locked);
            $event->increment('tiket_terjual', $locked->quantity);

            return $locked->fresh(['tickets']);
        });
    }
}
