<?php

namespace App\Jobs;

use App\Enums\OrderStatus;
use App\Mail\ETicketMail;
use App\Models\Order;
use App\Models\Ticket;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Emails each ticket of a paid order to its participant and records the
 * result in tickets.email_status ({is_sent, sent_at}).
 *
 * A failed email never undoes the order: it is logged, the ticket stays
 * "belum terkirim", and the buyer can resend from the success page.
 */
class SendOrderETickets implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly string $orderId,
        public readonly bool $resend = false,
        /** Only this ticket of the order (organizer "kirim ulang" per ticket). */
        public readonly ?string $ticketId = null,
    ) {}

    public function handle(): void
    {
        $order = Order::query()->with('tickets')->find($this->orderId);

        if ($order === null || $order->status !== OrderStatus::Paid) {
            return;
        }

        $order->tickets
            ->when($this->ticketId !== null, fn ($tickets) => $tickets->where('id', $this->ticketId))
            ->sortBy('ticket_code')
            ->each(function (Ticket $ticket) use ($order) {
                if (! $this->resend && ($ticket->email_status['is_sent'] ?? false)) {
                    return;
                }

                $email = $ticket->peserta['email'] ?? '';

                try {
                    Mail::to($email, $ticket->peserta['nama'] ?? null)
                        ->send(new ETicketMail($ticket, $order));
                } catch (Throwable $exception) {
                    Log::warning('E-ticket email could not be sent.', [
                        'order_id' => $order->id,
                        'ticket_id' => $ticket->id,
                        'message' => $exception->getMessage(),
                    ]);

                    return;
                }

                $ticket->update([
                    'email_status' => [
                        'is_sent' => true,
                        'sent_at' => now()->toIso8601String(),
                    ],
                ]);
            });
    }
}
