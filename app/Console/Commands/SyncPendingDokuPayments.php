<?php

namespace App\Console\Commands;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\Orders\SyncDokuPaymentStatus;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * Backup for local demos (no webhook on localhost): asks DOKU's Check Status
 * API about every pending paid order that has not expired yet.
 */
#[Signature('doku:sync-pending')]
#[Description('Check every pending, unexpired DOKU order with the Check Status API and update it')]
class SyncPendingDokuPayments extends Command
{
    public function handle(SyncDokuPaymentStatus $syncPayment): int
    {
        $orders = Order::query()
            ->holdingSeats()
            ->where('total_harga', '>', 0)
            ->oldest()
            ->get();

        if ($orders->isEmpty()) {
            $this->info('Tidak ada pesanan pending yang perlu dicek.');

            return self::SUCCESS;
        }

        $counts = ['sukses' => 0, 'gagal' => 0, 'pending' => 0];

        foreach ($orders as $order) {
            $result = $syncPayment->check($order, force: true);
            $status = $result['order']->status;

            $outcome = match ($status) {
                OrderStatus::Paid => 'sukses',
                OrderStatus::Failed => 'gagal',
                default => 'pending',
            };
            $counts[$outcome]++;

            $this->line(sprintf(
                '%s: DOKU %s → %s',
                $order->invoice_number,
                $result['checked'] ? ($result['doku_status'] ?? 'belum ada transaksi') : 'tidak dapat dihubungi',
                $outcome,
            ));
        }

        $this->info(sprintf(
            '%d pesanan dicek: %d sukses, %d gagal/kedaluwarsa, %d masih pending.',
            $orders->count(),
            $counts['sukses'],
            $counts['gagal'],
            $counts['pending'],
        ));

        return self::SUCCESS;
    }
}
