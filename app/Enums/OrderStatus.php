<?php

namespace App\Enums;

/**
 * Values allowed by the Supabase check constraint `orders_status_check`.
 * Expiry is not stored: a pending order whose payment deadline has passed is
 * treated as expired (see Order::isExpired()). Cancelled orders become failed.
 */
enum OrderStatus: string
{
    case Pending = 'pending';
    case Paid = 'sukses';
    case Failed = 'failed';

    public function uiLabel(): string
    {
        return match ($this) {
            self::Paid => 'sukses',
            self::Pending => 'pending',
            self::Failed => 'gagal',
        };
    }
}
