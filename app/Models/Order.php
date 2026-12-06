<?php

namespace App\Models;

use App\Enums\OrderStatus;
use Database\Factories\OrderFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $invoice_number
 * @property string|null $return_token
 * @property string $user_id
 * @property string $event_id
 * @property OrderStatus $status
 * @property int $amount
 * @property int $quantity
 * @property string|null $method
 * @property Carbon|null $payment_due_at
 * @property Carbon|null $paid_at
 * @property Carbon|null $cancelled_at
 * @property string|null $doku_request_id
 * @property string|null $doku_token_id
 * @property string|null $doku_payment_url
 * @property string|null $doku_expired_date
 * @property array<string, mixed>|null $doku_session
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
        'amount',
        'quantity',
        'method',
        'payment_due_at',
        'paid_at',
        'cancelled_at',
        'doku_request_id',
        'doku_token_id',
        'doku_payment_url',
        'doku_expired_date',
        'doku_session',
    ];

    protected $attributes = [
        'status' => 'pending_payment',
    ];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'amount' => 'integer',
            'quantity' => 'integer',
            'payment_due_at' => 'datetime',
            'paid_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'doku_session' => 'array',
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

    /** @return HasMany<OrderTicket, $this> */
    public function tickets(): HasMany
    {
        return $this->hasMany(OrderTicket::class);
    }

    public function isExpired(): bool
    {
        return $this->status === OrderStatus::PendingPayment
            && $this->payment_due_at !== null
            && $this->payment_due_at->isPast();
    }

    /**
     * Shape expected by existing checkout/payment React pages (owner only).
     *
     * @return array<string, mixed>
     */
    public function toFrontend(): array
    {
        return [
            'id' => $this->invoice_number,
            'uuid' => $this->id,
            'id_user' => $this->user_id,
            'event_id' => $this->event_id,
            'status' => $this->status->uiLabel(),
            'payment_status' => $this->status->value,
            'created_at' => $this->created_at?->toIso8601String(),
            'payment_due_at' => $this->payment_due_at?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'quantity' => $this->quantity,
            'total' => $this->amount,
            'method' => $this->method,
            'doku_payment_url' => $this->doku_payment_url,
            'tickets' => $this->tickets
                ->map(fn (OrderTicket $ticket) => $ticket->toFrontend())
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
            'status' => $this->status->uiLabel(),
            'payment_status' => $this->status->value,
            'payment_due_at' => $this->payment_due_at?->toIso8601String(),
            'quantity' => $this->quantity,
            'total' => $this->amount,
            'method' => $this->method,
        ];
    }
}
