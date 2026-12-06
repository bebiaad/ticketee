<?php

namespace Database\Factories;

use App\Models\Order;
use App\Models\OrderTicket;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrderTicket>
 */
class OrderTicketFactory extends Factory
{
    protected $model = OrderTicket::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'order_id' => Order::factory(),
            'name' => fake()->name(),
            'email' => fake()->safeEmail(),
            'code' => null,
            'status' => 'Menunggu pembayaran',
        ];
    }
}
