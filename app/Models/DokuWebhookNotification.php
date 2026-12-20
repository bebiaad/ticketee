<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $request_id
 * @property string|null $invoice_number
 * @property string|null $transaction_status
 * @property array<string, mixed> $payload
 * @property Carbon|null $processed_at
 */
class DokuWebhookNotification extends Model
{
    use HasUuids;

    protected $fillable = [
        'request_id',
        'invoice_number',
        'transaction_status',
        'payload',
        'processed_at',
    ];

    protected function casts(): array
    {
        return [
            'payload' => 'array',
            'processed_at' => 'datetime',
        ];
    }
}
