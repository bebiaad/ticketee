<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Jobs\SendOrderETickets;
use App\Models\Order;
use Illuminate\Validation\ValidationException;

/**
 * "Kirim ulang e-tiket": emails every ticket of a paid order again and
 * returns the message shown to the buyer. Shared by the payment success
 * page and the ticket detail page. Callers must check ownership first.
 */
class ResendOrderETickets
{
    /**
     * @throws ValidationException when the order is not paid yet
     */
    public function handle(Order $order): string
    {
        if ($order->status !== OrderStatus::Paid) {
            throw ValidationException::withMessages([
                'order' => 'E-tiket hanya bisa dikirim untuk pesanan yang sudah lunas.',
            ]);
        }

        SendOrderETickets::dispatch($order->id, resend: true);

        $sent = $order->tickets()->get()
            ->filter(fn ($ticket) => $ticket->email_status['is_sent'] ?? false)
            ->count();

        return $sent === $order->jumlah_tiket
            ? 'E-tiket sudah dikirim ulang ke email peserta.'
            : 'Sebagian e-tiket gagal dikirim. Coba lagi beberapa saat lagi.';
    }
}
