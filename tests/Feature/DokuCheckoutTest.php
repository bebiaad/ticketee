<?php

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;
use App\Services\Orders\EventTicketAvailability;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    fakeSupabaseConfig();

    config([
        'doku.env' => 'sandbox',
        'doku.client_id' => 'MCH-TEST-CLIENT',
        'doku.secret_key' => 'test-secret-key',
        'doku.api_base_url' => 'https://api-sandbox.doku.com',
        'doku.checkout_path' => '/checkout/v1/payment',
        'doku.notification_url' => 'https://example.test/webhooks/doku',
        'doku.return_url' => 'https://example.test/payments/doku/return',
        'doku.cancel_url' => 'https://example.test/payments/doku/cancel',
        'doku.payment_due_minutes' => 720,
        'doku.auto_redirect' => true,
        'doku.payment_method_types' => ['QRIS'],
    ]);
});

function makePaidEvent(array $overrides = []): Event
{
    return Event::create([
        'owner_id' => USER_ID,
        'status' => 'published',
        'detail' => ['nama_event' => 'Seminar DOKU'],
        'start_at' => now()->addDays(2),
        'end_at' => now()->addDays(2)->addHours(3),
        'registration_close_at' => now()->addDay(),
        'harga_tiket' => 35000,
        'quota_tiket' => 50,
        'tiket_terjual' => 0,
        'published_at' => now(),
        ...$overrides,
    ]);
}

test('creating a paid checkout order redirects to the DOKU payment url', function () {
    Http::fake([
        'https://api-sandbox.doku.com/checkout/v1/payment' => Http::response([
            'message' => ['SUCCESS'],
            'response' => [
                'payment' => [
                    'url' => 'https://sandbox.doku.com/checkout-link-v2/token-123',
                    'token_id' => 'token-123',
                    'expired_date' => '20261206120000',
                ],
            ],
        ]),
    ]);

    $event = makePaidEvent();
    $profile = makeProfile();

    actingAsSupabaseUser($profile)
        ->withHeaders([
            'X-Inertia' => 'true',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->post(route('events.checkout.store', $event), [
            'tickets' => [
                ['name' => 'Aisyah Putri', 'email' => 'aisyah@kampus.ac.id'],
            ],
        ])
        ->assertStatus(409)
        ->assertHeader('X-Inertia-Location', 'https://sandbox.doku.com/checkout-link-v2/token-123');

    $order = Order::query()->sole();

    expect($order->status)->toBe(OrderStatus::Pending)
        ->and($order->total_harga)->toBe(35000)
        ->and($order->jumlah_tiket)->toBe(1)
        ->and($order->method())->toBe('DOKU Checkout')
        ->and($order->event_snapshot['nama_event'])->toBe('Seminar DOKU')
        ->and($order->paymentSession()['payment_url'])->toBe('https://sandbox.doku.com/checkout-link-v2/token-123')
        ->and($order->tickets)->toHaveCount(1)
        ->and($order->tickets->first()->peserta)->toBe(['nama' => 'Aisyah Putri', 'email' => 'aisyah@kampus.ac.id'])
        ->and($order->tickets->first()->event_id)->toBe($event->id)
        ->and($order->toFrontend()['tickets'][0]['code'])->toBeNull();

    Http::assertSent(function (Request $request) use ($order) {
        return $request->url() === 'https://api-sandbox.doku.com/checkout/v1/payment'
            && $request->hasHeader('Client-Id', 'MCH-TEST-CLIENT')
            && $request->hasHeader('Signature')
            && $request['order']['invoice_number'] === $order->invoice_number
            && $request['order']['amount'] === 35000
            && $request['payment']['payment_method_types'] === ['QRIS'];
    });

    $params = ['invoice' => $order->invoice_number, 'token' => $order->return_token];

    Http::assertSent(function (Request $request) use ($params) {
        $urls = [
            $request['order']['callback_url'],
            $request['order']['callback_url_result'],
            $request['order']['callback_url_cancel'],
        ];

        foreach ($urls as $url) {
            if (strlen($url) > 255 || str_contains($url, 'signature=') || str_contains($url, 'event=')) {
                return false;
            }
        }

        return $request['order']['callback_url'] === route('payments.doku.return', $params)
            && $request['order']['callback_url_cancel'] === route('payments.doku.cancel', $params);
    });
});

test('DOKU connection failures mark the order failed and release the quota hold', function () {
    Http::fake([
        'https://api-sandbox.doku.com/checkout/v1/payment' => Http::failedConnection(),
    ]);

    $event = makePaidEvent(['quota_tiket' => 1]);
    $profile = makeProfile();

    actingAsSupabaseUser($profile)
        ->from(route('events.checkout', $event))
        ->post(route('events.checkout.store', $event), [
            'tickets' => [
                ['name' => 'Aisyah Putri', 'email' => 'aisyah@kampus.ac.id'],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHasErrors('payment');

    $order = Order::query()->sole();

    expect($order->status)->toBe(OrderStatus::Failed)
        ->and($order->paymentSession())->toBe([])
        ->and(EventTicketAvailability::remainingSeats($event->fresh()))->toBe(1);
});

test('free events are paid immediately without calling DOKU', function () {
    Http::fake();

    $event = makePaidEvent(['harga_tiket' => 0]);
    $profile = makeProfile();

    actingAsSupabaseUser($profile)
        ->post(route('events.checkout.store', $event), [
            'tickets' => [
                ['name' => 'Aisyah Putri', 'email' => 'aisyah@kampus.ac.id'],
                ['name' => 'Budi', 'email' => 'budi@kampus.ac.id'],
            ],
        ])
        ->assertRedirect();

    $order = Order::query()->sole();

    expect($order->status)->toBe(OrderStatus::Paid)
        ->and($order->method())->toBe('Gratis')
        ->and(collect($order->toFrontend()['tickets'])->pluck('code')->filter()->count())->toBe(2)
        ->and($event->fresh()->tiket_terjual)->toBe(2);

    Http::assertNothingSent();
});

test('guests cannot create checkout orders', function () {
    $event = makePaidEvent();

    $this->post(route('events.checkout.store', $event), [
        'tickets' => [
            ['name' => 'Guest', 'email' => 'guest@kampus.ac.id'],
        ],
    ])->assertRedirect(route('login'));

    expect(Order::count())->toBe(0);
});

test('payment and success pages receive the server order when available', function () {
    $profile = makeProfile();
    $event = makePaidEvent();
    $order = Order::factory()->paid()->create([
        'user_id' => $profile->id,
        'event_id' => $event->id,
        'total_harga' => 35000,
        'jumlah_tiket' => 1,
    ]);
    $order->tickets()->create([
        'event_id' => $order->event_id,
        'ticket_code' => 'TKT-TEST-A',
        'peserta' => ['nama' => 'Aisyah Putri', 'email' => 'aisyah@kampus.ac.id'],
    ]);

    actingAsSupabaseUser($profile)
        ->get(route('events.success', [
            'event' => $event->id,
            'order' => $order->invoice_number,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('PaymentSuccessPage')
            ->where('orderId', $order->invoice_number)
            ->where('order.status', 'sukses')
            ->where('order.payment_status', 'sukses')
            ->where('order.tickets.0.code', 'TKT-TEST-A')
            ->where('order.tickets.0.name', 'Aisyah Putri')
        );
});
