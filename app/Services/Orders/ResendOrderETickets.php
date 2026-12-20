<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Jobs\SendOrderETickets;
use App\Models\Order;
use App\Models\Ticket;
use Illuminate\Validation\ValidationException;

/**
 * "Kirim ulang e-tiket": emails every ticket of a paid order again (or only
 * one of its tickets) and returns the message shown to the user. Shared by
 * the payment success page, the ticket detail page and the organizer's
 * "Kelola Event" page. Callers must check ownership first.
 */
class ResendOrderETickets
{
    /**
     * @throws ValidationException when the order is not paid yet, or when the
     *                             single requested ticket could not be emailed
     */
    public function handle(Order $order, ?Ticket $ticket = null): string
    {
        if ($order->status !== OrderStatus::Paid) {
            throw ValidationException::withMessages([
                'order' => 'E-tiket hanya bisa dikirim untuk pesanan yang sudah lunas.',
            ]);
        }

        $previousSentAt = $ticket?->email_status['sent_at'] ?? null;

        SendOrderETickets::dispatch($order->id, resend: true, ticketId: $ticket?->id);

        if ($ticket !== null) {
            // A failed send leaves email_status untouched, so a ticket sent
            // earlier still reads is_sent: only a new sent_at means success.
            $status = $ticket->refresh()->email_status ?? [];

            if (! ($status['is_sent'] ?? false) || ($status['sent_at'] ?? null) === $previousSentAt) {
                throw ValidationException::withMessages([
                    'ticket' => 'E-tiket gagal dikirim. Coba lagi beberapa saat lagi.',
                ]);
            }

            return 'E-tiket sudah dikirim ulang ke '.($ticket->peserta['email'] ?? 'email peserta').'.';
        }

        $sent = $order->tickets()->get()
            ->filter(fn ($ticket) => $ticket->email_status['is_sent'] ?? false)
            ->count();

        return $sent === $order->jumlah_tiket
            ? 'E-tiket sudah dikirim ulang ke email peserta.'
            : 'Sebagian e-tiket gagal dikirim. Coba lagi beberapa saat lagi.';
    }
}
