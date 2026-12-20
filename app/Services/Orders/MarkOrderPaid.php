<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Jobs\SendOrderETickets;
use App\Models\Event;
use App\Models\Order;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class MarkOrderPaid
{
    /**
     * Fulfill a DOKU SUCCESS notification.
     *
     * Product rule: DOKU SUCCESS is the source of truth. Locally cancelled
     * (failed) or overdue pending orders are still fulfilled when remaining
     * seats allow after sold tickets and other live pending holds. If seats
     * are insufficient, log and mark failed without overselling (webhook
     * still 200 — permanent).
     */
    public function handle(Order $order): Order
    {
        return DB::transaction(function () use ($order) {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === OrderStatus::Paid) {
                return $locked->load('tickets');
            }

            $event = Event::query()->whereKey($locked->event_id)->lockForUpdate()->firstOrFail();
            $remaining = EventTicketAvailability::remainingSeats($event, $locked->id);

            if ($locked->jumlah_tiket > $remaining) {
                Log::error('DOKU SUCCESS received but remaining seats (after holds) are insufficient.', [
                    'order_id' => $locked->id,
                    'invoice_number' => $locked->invoice_number,
                    'quantity' => $locked->jumlah_tiket,
                    'remaining' => $remaining,
                    'previous_status' => $locked->status->value,
                ]);

                $locked->update(['status' => OrderStatus::Failed]);

                return $locked->fresh(['tickets']);
            }

            $locked->update([
                'status' => OrderStatus::Paid,
                'paid_at' => now(),
            ]);

            $event->increment('tiket_terjual', $locked->jumlah_tiket);
            $locked->forgetPaymentSession();

            // Sent once the surrounding transaction (incl. the webhook's) commits.
            SendOrderETickets::dispatch($locked->id)->afterCommit();

            return $locked->fresh(['tickets']);
        });
    }
}
