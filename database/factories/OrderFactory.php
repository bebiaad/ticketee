<?php

namespace Database\Factories;

use App\Enums\OrderStatus;
use App\Models\Order;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Order>
 */
class OrderFactory extends Factory
{
    protected $model = Order::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'invoice_number' => sprintf('ORD-%s-%s', now()->format('ym'), strtoupper(Str::random(4))),
            'return_token' => Str::random(64),
            'user_id' => (string) Str::uuid(),
            'event_id' => (string) Str::uuid(),
            'status' => OrderStatus::PendingPayment,
            'amount' => 35000,
            'quantity' => 1,
            'method' => 'QRIS',
            'payment_due_at' => now()->addHours(12),
        ];
    }

    public function paid(): static
    {
        return $this->state(fn (): array => [
            'status' => OrderStatus::Paid,
            'paid_at' => now(),
            'payment_due_at' => null,
        ]);
    }
}
