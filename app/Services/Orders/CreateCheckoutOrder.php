<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Services\Doku\DokuCheckoutClient;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class CreateCheckoutOrder
{
    private const MAX_TICKETS = 5;

    public function __construct(
        private readonly DokuCheckoutClient $doku,
        private readonly IssueOrderTickets $issueOrderTickets,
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

        if ($event->status !== 'published') {
            throw ValidationException::withMessages([
                'event' => 'Event tidak tersedia untuk dipesan.',
            ]);
        }

        if ($event->registration_close_at->isPast()) {
            throw ValidationException::withMessages([
                'event' => 'Registrasi untuk event ini sudah ditutup.',
            ]);
        }

        $amount = $event->harga_tiket * $quantity;
        $isFree = $amount === 0;

        return DB::transaction(function () use ($user, $event, $tickets, $quantity, $amount, $isFree) {
            $lockedEvent = Event::query()->whereKey($event->id)->lockForUpdate()->firstOrFail();
            $held = Order::query()
                ->where('event_id', $lockedEvent->id)
                ->where('status', OrderStatus::PendingPayment)
                ->where(function ($query) {
                    $query->whereNull('payment_due_at')
                        ->orWhere('payment_due_at', '>', now());
                })
                ->sum('quantity');

            $remaining = max(0, $lockedEvent->quota_tiket - $lockedEvent->tiket_terjual - (int) $held);

            if ($quantity > $remaining) {
                throw ValidationException::withMessages([
                    'tickets' => 'Jumlah tiket melebihi kuota yang tersedia.',
                ]);
            }

            $order = Order::create([
                'invoice_number' => $this->uniqueInvoiceNumber(),
                'return_token' => Str::random(64),
                'user_id' => $user->id,
                'event_id' => $lockedEvent->id,
                'status' => $isFree ? OrderStatus::Paid : OrderStatus::PendingPayment,
                'amount' => $amount,
                'quantity' => $quantity,
                'method' => $isFree ? 'Gratis' : null,
                'payment_due_at' => $isFree
                    ? null
                    : now()->addMinutes((int) config('doku.payment_due_minutes', 720)),
                'paid_at' => $isFree ? now() : null,
            ]);

            foreach ($tickets as $ticket) {
                $order->tickets()->create([
                    'name' => trim($ticket['name']),
                    'email' => trim($ticket['email']),
                    'status' => $isFree ? 'E-tiket terkirim' : 'Menunggu pembayaran',
                ]);
            }

            if ($isFree) {
                $this->issueOrderTickets->handle($order);
                $lockedEvent->increment('tiket_terjual', $quantity);

                return ['order' => $order->fresh(['tickets']), 'payment_url' => null];
            }

            $eventName = (string) ($lockedEvent->detail['nama_event'] ?? 'Tiket event');

            try {
                $session = $this->doku->createPayment($order, $user, $eventName);
            } catch (RuntimeException $exception) {
                $order->update([
                    'status' => OrderStatus::Failed,
                    'method' => 'QRIS',
                ]);

                throw ValidationException::withMessages([
                    'payment' => 'Gagal membuat sesi pembayaran DOKU. Coba lagi sebentar.',
                ]);
            }

            $order->update([
                'method' => 'QRIS',
                'doku_request_id' => $session['request_id'],
                'doku_token_id' => $session['token_id'],
                'doku_payment_url' => $session['payment_url'],
                'doku_expired_date' => $session['expired_date'],
                'doku_session' => $session['raw'],
            ]);

            return [
                'order' => $order->fresh(['tickets']),
                'payment_url' => $session['payment_url'],
            ];
        });
    }

    private function uniqueInvoiceNumber(): string
    {
        do {
            $invoice = sprintf(
                'ORD-%s-%s',
                now()->format('ym'),
                strtoupper(Str::random(4)),
            );
        } while (Order::query()->where('invoice_number', $invoice)->exists());

        return $invoice;
    }
}
