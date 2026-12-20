<?php

namespace App\Models;

use Database\Factories\TicketFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Supabase table `public.tickets`. One row per participant.
 *
 * The code is generated when the order is created (the column is NOT NULL)
 * but is only shown and accepted for check-in once the order is `sukses`.
 *
 * @property string $id
 * @property string $order_id
 * @property string $event_id
 * @property string $ticket_code
 * @property array{nama: string, email: string} $peserta
 * @property array{is_sent: bool, sent_at: string|null} $email_status
 * @property array{at: string, by: string, by_name: string}|null $check_in
 */
class Ticket extends Model
{
    /** @use HasFactory<TicketFactory> */
    use HasFactory, HasUuids;

    protected $fillable = [
        'order_id',
        'event_id',
        'ticket_code',
        'peserta',
        'email_status',
        'check_in',
    ];

    protected $attributes = [
        'email_status' => '{"is_sent":false,"sent_at":null}',
    ];

    protected function casts(): array
    {
        return [
            'peserta' => 'array',
            'email_status' => 'array',
            'check_in' => 'array',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function etiketLabel(bool $orderPaid): string
    {
        if (! $orderPaid) {
            return 'Menunggu pembayaran';
        }

        return ($this->email_status['is_sent'] ?? false) ? 'E-tiket terkirim' : 'E-tiket terbit';
    }

    /**
     * @return array<string, mixed>
     */
    public function toFrontend(bool $orderPaid): array
    {
        return [
            'name' => $this->peserta['nama'] ?? '',
            'email' => $this->peserta['email'] ?? '',
            // Codes of unpaid orders are not valid yet, so never expose them.
            'code' => $orderPaid ? $this->ticket_code : null,
            'status' => $this->etiketLabel($orderPaid),
            'checked_in_at' => $this->check_in['at'] ?? null,
        ];
    }
}
