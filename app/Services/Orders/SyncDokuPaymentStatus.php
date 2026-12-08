<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\Doku\DokuCheckoutClient;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Fallback for when DOKU's webhook cannot reach the app (e.g. localhost):
 * ask DOKU's Check Status API about a pending order and, on SUCCESS, fulfill it
 * through the same MarkOrderPaid service the webhook uses.
 *
 * Double processing is impossible: MarkOrderPaid locks the order row and returns
 * early when it is already paid, so a webhook arriving before, during or after
 * this check fulfills the order (tiket_terjual, e-tickets) exactly once.
 */
class SyncDokuPaymentStatus
{
    /** Polling hits this every few seconds; ask DOKU at most once per window. */
    public const THROTTLE_SECONDS = 15;

    public function __construct(
        private readonly DokuCheckoutClient $doku,
        private readonly MarkOrderPaid $markOrderPaid,
    ) {}

    public function handle(Order $order): Order
    {
        if ($order->status !== OrderStatus::Pending || $order->total_harga <= 0) {
            return $order;
        }

        if (! Cache::add("orders:{$order->id}:doku-status-check", true, self::THROTTLE_SECONDS)) {
            return $order;
        }

        try {
            $result = $this->doku->checkStatus($order->invoice_number);
        } catch (Throwable $exception) {
            Log::warning('DOKU Check Status failed; waiting for the webhook instead.', [
                'invoice_number' => $order->invoice_number,
                'message' => $exception->getMessage(),
            ]);

            return $order;
        }

        if ($result['status'] !== 'SUCCESS') {
            return $order;
        }

        if ($result['amount'] !== null && $result['amount'] !== (int) $order->total_harga) {
            Log::error('DOKU Check Status reported SUCCESS with a different amount; not fulfilling.', [
                'invoice_number' => $order->invoice_number,
                'expected' => $order->total_harga,
                'reported' => $result['amount'],
            ]);

            return $order;
        }

        return $this->markOrderPaid->handle($order);
    }
}
