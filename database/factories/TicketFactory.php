<?php

namespace Database\Factories;

use App\Models\Order;
use App\Models\Ticket;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Ticket>
 */
class TicketFactory extends Factory
{
    protected $model = Ticket::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'order_id' => Order::factory(),
            'event_id' => (string) Str::uuid(),
            'ticket_code' => 'TKT-'.strtoupper(Str::random(4)).'-'.strtoupper(Str::random(3)),
            'peserta' => ['nama' => fake()->name(), 'email' => fake()->safeEmail()],
        ];
    }
}
