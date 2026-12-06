<?php

namespace App\Models;

use Database\Factories\OrderTicketFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $order_id
 * @property string $name
 * @property string $email
 * @property string|null $code
 * @property string $status
 */
class OrderTicket extends Model
{
    /** @use HasFactory<OrderTicketFactory> */
    use HasFactory, HasUuids;

    protected $fillable = [
        'order_id',
        'name',
        'email',
        'code',
        'status',
    ];

    protected $attributes = [
        'status' => 'Menunggu pembayaran',
    ];

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function toFrontend(): array
    {
        return [
            'name' => $this->name,
            'email' => $this->email,
            'code' => $this->code,
            'status' => $this->status,
        ];
    }
}
