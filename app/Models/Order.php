<?php

namespace App\Models;

use App\Enums\OrderStatus;
use Carbon\CarbonInterface;
use Database\Factories\OrderFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

/**
 * Supabase table `public.orders`.
 *
 * DOKU session details (payment URL, token) are not columns of this table;
 * they are kept in the cache until the payment deadline (see paymentSession()).
 *
 * @property string $id
 * @property string $user_id
 * @property string $event_id
 * @property string $invoice_number
 * @property string|null $return_token
 * @property int $jumlah_tiket
 * @property int $total_harga
 * @property OrderStatus $status
 * @property array<string, mixed> $event_snapshot
 * @property Carbon|null $paid_at
 * @property Carbon|null $created_at
 */
class Order extends Model
{
    /** @use HasFactory<OrderFactory> */
    use HasFactory, HasUuids;

    protected $fillable = [
        'invoice_number',
        'return_token',
        'user_id',
        'event_id',
        'status',
        'jumlah_tiket',
        'total_harga',
        'event_snapshot',
        'paid_at',
    ];

    protected $attributes = [
        'status' => 'pending',
    ];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'jumlah_tiket' => 'integer',
            'total_harga' => 'integer',
            'event_snapshot' => 'array',
            'paid_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Profile, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'user_id');
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return HasMany<Ticket, $this> */
    public function tickets(): HasMany
    {
        return $this->hasMany(Ticket::class);
    }

    public static function paymentWindowMinutes(): int
    {
        return (int) config('doku.payment_due_minutes', 720);
    }

    /**
     * Pending orders that still hold seats (their payment deadline is ahead).
     *
     * @param  Builder<Order>  $query
     */
    public function scopeHoldingSeats(Builder $query): void
    {
        $query->where('status', OrderStatus::Pending)
            ->where('created_at', '>', now()->subMinutes(self::paymentWindowMinutes()));
    }

    public function paymentDueAt(): ?CarbonInterface
    {
        if ($this->total_harga === 0 || $this->created_at === null) {
            return null;
        }

        return $this->created_at->copy()->addMinutes(self::paymentWindowMinutes());
    }

    public function isExpired(): bool
    {
        return $this->status === OrderStatus::Pending
            && $this->paymentDueAt()?->isPast() === true;
    }

    public function method(): string
    {
        return $this->total_harga === 0 ? 'Gratis' : 'DOKU Checkout';
    }

    /**
     * @return array{payment_url?: string, token_id?: string|null, expired_date?: string|null, request_id?: string}
     */
    public function paymentSession(): array
    {
        return Cache::get($this->paymentSessionKey(), []);
    }

    /** @param  array<string, mixed>  $session */
    public function rememberPaymentSession(array $session): void
    {
        $expiresAt = ($this->paymentDueAt() ?? now()->addMinutes(self::paymentWindowMinutes()))->copy()->addHour();

        Cache::put($this->paymentSessionKey(), $session, $expiresAt);
    }

    public function forgetPaymentSession(): void
    {
        Cache::forget($this->paymentSessionKey());
    }

    private function paymentSessionKey(): string
    {
        return "orders:{$this->id}:doku-session";
    }

    /**
     * Shape expected by the React pages (owner only).
     *
     * @return array<string, mixed>
     */
    public function toFrontend(): array
    {
        $isPaid = $this->status === OrderStatus::Paid;

        return [
            'id' => $this->invoice_number,
            'uuid' => $this->id,
            'id_user' => $this->user_id,
            'event_id' => $this->event_id,
            'event_snapshot' => $this->event_snapshot,
            'status' => $this->isExpired() ? 'gagal' : $this->status->uiLabel(),
            'payment_status' => $this->status->value,
            'created_at' => $this->created_at?->toIso8601String(),
            'payment_due_at' => $this->paymentDueAt()?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'quantity' => $this->jumlah_tiket,
            'total' => $this->total_harga,
            'method' => $this->method(),
            'doku_payment_url' => $this->status === OrderStatus::Pending
                ? ($this->paymentSession()['payment_url'] ?? null)
                : null,
            'tickets' => $this->tickets
                ->sortBy('ticket_code')
                ->map(fn (Ticket $ticket) => $ticket->toFrontend($isPaid))
                ->values()
                ->all(),
        ];
    }

    /**
     * Limited payload safe for unauthenticated signed-return / cancel landing.
     *
     * @return array<string, mixed>
     */
    public function toPublicFrontend(): array
    {
        return [
            'id' => $this->invoice_number,
            'event_id' => $this->event_id,
            'status' => $this->isExpired() ? 'gagal' : $this->status->uiLabel(),
            'payment_status' => $this->status->value,
            'payment_due_at' => $this->paymentDueAt()?->toIso8601String(),
            'quantity' => $this->jumlah_tiket,
            'total' => $this->total_harga,
            'method' => $this->method(),
        ];
    }
}
