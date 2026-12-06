<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Order;
use Illuminate\Support\Facades\DB;

class CancelOrder
{
    /**
     * Cancel only while the order is still pending_payment.
     * Uses a row lock so a concurrent MarkOrderPaid cannot be overwritten.
     */
    public function handle(Order $order): Order
    {
        return DB::transaction(function () use ($order) {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== OrderStatus::PendingPayment) {
                return $locked->load('tickets');
            }

            $updated = Order::query()
                ->whereKey($locked->id)
                ->where('status', OrderStatus::PendingPayment)
                ->update([
                    'status' => OrderStatus::Cancelled,
                    'cancelled_at' => now(),
                ]);

            if ($updated === 0) {
                return $locked->fresh(['tickets']) ?? $locked->load('tickets');
            }

            return $locked->fresh(['tickets']);
        });
    }
}
