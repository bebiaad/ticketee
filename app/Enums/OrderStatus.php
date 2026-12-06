<?php

namespace App\Enums;

enum OrderStatus: string
{
    case PendingPayment = 'pending_payment';
    case Paid = 'paid';
    case Expired = 'expired';
    case Failed = 'failed';
    case Cancelled = 'cancelled';

    public function uiLabel(): string
    {
        return match ($this) {
            self::Paid => 'sukses',
            self::PendingPayment => 'pending',
            self::Expired, self::Failed, self::Cancelled => 'gagal',
        };
    }

    public function isOpen(): bool
    {
        return $this === self::PendingPayment;
    }
}
