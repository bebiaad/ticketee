<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Order;
use Illuminate\Support\Facades\DB;

class CancelOrder
{
    /**
     * Cancel (mark failed) only while the order is still pending.
     * Uses a row lock so a concurrent MarkOrderPaid cannot be overwritten.
     */
    public function handle(Order $order): Order
    {
        return DB::transaction(function () use ($order) {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === OrderStatus::Pending) {
                Order::query()
                    ->whereKey($locked->id)
                    ->where('status', OrderStatus::Pending)
                    ->update(['status' => OrderStatus::Failed]);
            }

            return $locked->fresh(['tickets']);
        });
    }
}
