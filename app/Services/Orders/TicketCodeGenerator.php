<?php

namespace App\Services\Orders;

use App\Models\Ticket;

class TicketCodeGenerator
{
    private const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    /**
     * Codes for one order share a prefix (TKT-ABCD-XYA, TKT-ABCD-XYB, ...).
     *
     * @return list<string>
     */
    public function generate(int $count): array
    {
        do {
            $base = 'TKT-'.$this->randomSegment(4).'-'.$this->randomSegment(2);
            $codes = array_map(
                fn (int $index): string => $base.chr(65 + min($index, 25)),
                range(0, max(0, $count - 1)),
            );
        } while (Ticket::query()->whereIn('ticket_code', $codes)->exists());

        return $codes;
    }

    private function randomSegment(int $length): string
    {
        $alphabet = self::CODE_ALPHABET;
        $max = strlen($alphabet) - 1;
        $segment = '';

        for ($i = 0; $i < $length; $i++) {
            $segment .= $alphabet[random_int(0, $max)];
        }

        return $segment;
    }
}
