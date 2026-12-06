<?php

namespace App\Services\Orders;

use App\Models\Order;
use App\Models\OrderTicket;

class IssueOrderTickets
{
    private const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public function handle(Order $order): void
    {
        $tickets = $order->tickets()->orderBy('created_at')->orderBy('id')->get();
        $codes = $this->generateTicketCodes($tickets->count());

        $tickets->each(function (OrderTicket $ticket, int $index) use ($codes) {
            if ($ticket->code) {
                $ticket->update(['status' => 'E-tiket terkirim']);

                return;
            }

            $ticket->update([
                'code' => $codes[$index] ?? $this->randomCode(),
                'status' => 'E-tiket terkirim',
            ]);
        });
    }

    /**
     * @return list<string>
     */
    private function generateTicketCodes(int $count): array
    {
        $base = $this->randomSegment(4);
        $prefix = $this->randomSegment(2);

        return array_map(
            function (int $index) use ($base, $prefix): string {
                $suffix = chr(65 + min($index, 25));

                return sprintf('TKT-%s-%s%s', $base, $prefix, $suffix);
            },
            range(0, max(0, $count - 1)),
        );
    }

    private function randomCode(): string
    {
        return 'TKT-'.$this->randomSegment(4).'-'.$this->randomSegment(3);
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
