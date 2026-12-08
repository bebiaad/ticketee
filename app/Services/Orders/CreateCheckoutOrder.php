<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Jobs\SendOrderETickets;
use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Services\Doku\DokuCheckoutClient;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class CreateCheckoutOrder
{
    private const MAX_TICKETS = 5;

    public function __construct(
        private readonly DokuCheckoutClient $doku,
        private readonly TicketCodeGenerator $ticketCodes,
    ) {}

    /**
     * @param  list<array{name: string, email: string}>  $tickets
     * @return array{order: Order, payment_url: string|null}
     */
    public function handle(Profile $user, Event $event, array $tickets): array
    {
        $quantity = count($tickets);

        if ($quantity < 1 || $quantity > self::MAX_TICKETS) {
            throw ValidationException::withMessages([
                'tickets' => 'Jumlah tiket harus antara 1 dan '.self::MAX_TICKETS.'.',
            ]);
        }

        $order = DB::transaction(function () use ($user, $event, $tickets, $quantity) {
            // Re-read under lock so status, schedule and quota are current.
            $lockedEvent = Event::query()->whereKey($event->id)->lockForUpdate()->firstOrFail();

            self::ensureOpenForOrders($lockedEvent);

            if ($quantity > EventTicketAvailability::remainingSeats($lockedEvent)) {
                throw ValidationException::withMessages([
                    'tickets' => 'Jumlah tiket melebihi kuota yang tersedia.',
                ]);
            }

            $amount = $lockedEvent->harga_tiket * $quantity;
            $isFree = $amount === 0;

            $created = Order::create([
                'invoice_number' => $this->uniqueInvoiceNumber(),
                'return_token' => Str::random(64),
                'user_id' => $user->id,
                'event_id' => $lockedEvent->id,
                'status' => $isFree ? OrderStatus::Paid : OrderStatus::Pending,
                'jumlah_tiket' => $quantity,
                'total_harga' => $amount,
                'event_snapshot' => $lockedEvent->snapshot(),
                'paid_at' => $isFree ? now() : null,
            ]);

            $codes = $this->ticketCodes->generate($quantity);

            foreach (array_values($tickets) as $index => $ticket) {
                $created->tickets()->create([
                    'event_id' => $lockedEvent->id,
                    'ticket_code' => $codes[$index],
                    'peserta' => [
                        'nama' => trim($ticket['name']),
                        'email' => trim($ticket['email']),
                    ],
                ]);
            }

            if ($isFree) {
                $lockedEvent->increment('tiket_terjual', $quantity);
            }

            return $created->fresh(['tickets']);
        });

        if ($order->status === OrderStatus::Paid) {
            SendOrderETickets::dispatch($order->id)->afterCommit();

            return ['order' => $order->fresh(['tickets']), 'payment_url' => null];
        }

        $eventName = (string) ($event->detail['nama_event'] ?? 'Tiket event');

        try {
            $session = $this->doku->createPayment($order, $user, $eventName);
        } catch (Throwable $exception) {
            if ($exception instanceof ValidationException) {
                throw $exception;
            }

            // Releases the seat hold: only pending orders count as holds.
            $order->update(['status' => OrderStatus::Failed]);

            throw ValidationException::withMessages([
                'payment' => 'Gagal membuat sesi pembayaran DOKU. Coba lagi sebentar.',
            ]);
        }

        $order->rememberPaymentSession([
            'request_id' => $session['request_id'],
            'token_id' => $session['token_id'],
            'payment_url' => $session['payment_url'],
            'expired_date' => $session['expired_date'],
        ]);

        return [
            'order' => $order->fresh(['tickets']),
            'payment_url' => $session['payment_url'],
        ];
    }

    /**
     * Backend guard for the "Pesan Tiket" button: finished events and events
     * whose registration has closed cannot be ordered.
     */
    public static function ensureOpenForOrders(Event $event): void
    {
        if ($event->status !== 'published') {
            throw ValidationException::withMessages([
                'event' => 'Event tidak tersedia untuk dipesan.',
            ]);
        }

        if ($event->isFinished()) {
            throw ValidationException::withMessages([
                'event' => 'Event sudah selesai.',
            ]);
        }

        if ($event->registration_close_at->isPast()) {
            throw ValidationException::withMessages([
                'event' => 'Registrasi untuk event ini sudah ditutup.',
            ]);
        }
    }

    private function uniqueInvoiceNumber(): string
    {
        do {
            $invoice = sprintf(
                'ORD-%s-%s',
                now()->format('ym'),
                strtoupper(Str::random(6)),
            );
        } while (Order::query()->where('invoice_number', $invoice)->exists());

        return $invoice;
    }
}
