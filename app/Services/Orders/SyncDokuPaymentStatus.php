<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\Doku\DokuCheckoutClient;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Updates a pending order from DOKU's Check Status API. This is the main way
 * payments are confirmed when the app runs on localhost, where DOKU's webhook
 * can never arrive (the webhook stays in place for a public deployment).
 *
 * - SUCCESS (with the expected amount) fulfills the order through the same
 *   MarkOrderPaid service the webhook uses.
 * - EXPIRED marks the order failed (releases its seats). A later SUCCESS
 *   would still be fulfilled by MarkOrderPaid.
 * - FAILED leaves the order pending: DOKU Checkout lets the buyer retry with
 *   another payment method in the same session.
 *
 * Double processing is impossible: MarkOrderPaid runs in a transaction, locks
 * the order row and returns early when it is already paid, so repeated checks,
 * the artisan command and a webhook fulfill an order exactly once.
 */
class SyncDokuPaymentStatus
{
    /** Polling hits this every 5 seconds; ask DOKU at most once per window. */
    public const THROTTLE_SECONDS = 4;

    public function __construct(
        private readonly DokuCheckoutClient $doku,
        private readonly MarkOrderPaid $markOrderPaid,
        private readonly CancelOrder $cancelOrder,
    ) {}

    public function handle(Order $order): Order
    {
        return $this->check($order)['order'];
    }

    /**
     * @param  bool  $force  skip the per-order throttle (used by doku:sync-pending)
     * @return array{order: Order, doku_status: string|null, checked: bool}
     */
    public function check(Order $order, bool $force = false): array
    {
        $unchanged = ['order' => $order, 'doku_status' => null, 'checked' => false];

        if ($order->status !== OrderStatus::Pending || $order->total_harga <= 0) {
            return $unchanged;
        }

        if (! $force && ! Cache::add("orders:{$order->id}:doku-status-check", true, self::THROTTLE_SECONDS)) {
            return $unchanged;
        }

        try {
            $result = $this->doku->checkStatus($order->invoice_number);
        } catch (Throwable $exception) {
            Log::warning('DOKU Check Status failed; the order stays pending.', [
                'invoice_number' => $order->invoice_number,
                'message' => $exception->getMessage(),
            ]);

            return $unchanged;
        }

        $status = $result['status'];
        $checked = ['doku_status' => $status, 'checked' => true];

        if ($status === 'EXPIRED') {
            return ['order' => $this->cancelOrder->handle($order), ...$checked];
        }

        if ($status !== 'SUCCESS') {
            return ['order' => $order, ...$checked];
        }

        if ($result['amount'] !== null && $result['amount'] !== (int) $order->total_harga) {
            Log::error('DOKU Check Status reported SUCCESS with a different amount; not fulfilling.', [
                'invoice_number' => $order->invoice_number,
                'expected' => $order->total_harga,
                'reported' => $result['amount'],
            ]);

            return ['order' => $order, ...$checked];
        }

        return ['order' => $this->markOrderPaid->handle($order), ...$checked];
    }
}
