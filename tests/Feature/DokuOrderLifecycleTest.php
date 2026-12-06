<?php

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;
use App\Services\Doku\DokuSignature;
use App\Services\Orders\CancelOrder;
use App\Services\Orders\MarkOrderPaid;
use Illuminate\Support\Facades\URL;

beforeEach(function () {
    fakeSupabaseConfig();

    config([
        'doku.client_id' => 'MCH-TEST-CLIENT',
        'doku.secret_key' => 'test-secret-key',
    ]);
});

function lifecycleEvent(array $overrides = []): Event
{
    return Event::create([
        'owner_id' => USER_ID,
        'status' => 'published',
        'detail' => ['nama_event' => 'Seminar Lifecycle'],
        'start_at' => '2026-12-20 01:00:00',
        'end_at' => '2026-12-20 04:00:00',
        'registration_close_at' => now()->addDay(),
        'harga_tiket' => 20000,
        'quota_tiket' => 2,
        'tiket_terjual' => 0,
        'published_at' => now(),
        ...$overrides,
    ]);
}

function lifecycleOrder(Event $event, array $overrides = []): Order
{
    $order = Order::factory()->create([
        'user_id' => USER_ID,
        'event_id' => $event->id,
        'amount' => 20000,
        'quantity' => 1,
        'status' => OrderStatus::PendingPayment,
        'method' => 'QRIS',
        'payment_due_at' => now()->addHour(),
        ...$overrides,
    ]);

    $order->tickets()->create([
        'name' => 'Aisyah Putri',
        'email' => 'aisyah@kampus.ac.id',
        'status' => 'Menunggu pembayaran',
    ]);

    return $order->fresh('tickets');
}

function postLifecycleWebhook(Order $order, string $requestId = 'lifecycle-1'): void
{
    $payload = [
        'order' => [
            'invoice_number' => $order->invoice_number,
            'amount' => $order->amount,
        ],
        'transaction' => [
            'status' => 'SUCCESS',
            'date' => now()->utc()->toIso8601String(),
        ],
        'channel' => [
            'id' => 'QRIS',
        ],
    ];

    $rawBody = json_encode($payload, JSON_UNESCAPED_SLASHES);
    $timestamp = '2020-08-11T08:45:42Z';
    $signed = app(DokuSignature::class)->signRequest(
        'MCH-TEST-CLIENT',
        $requestId,
        $timestamp,
        '/webhooks/doku',
        $rawBody,
        'test-secret-key',
    );

    test()->call(
        'POST',
        route('webhooks.doku'),
        [],
        [],
        [],
        test()->transformHeadersToServerVars([
            'Client-Id' => 'MCH-TEST-CLIENT',
            'Request-Id' => $requestId,
            'Request-Timestamp' => $timestamp,
            'Signature' => $signed['signature'],
            'Content-Type' => 'application/json',
        ]),
        $rawBody,
    )->assertOk();
}

test('cancel does not overwrite an order that was paid concurrently', function () {
    makeProfile();
    $event = lifecycleEvent();
    $order = lifecycleOrder($event);

    app(MarkOrderPaid::class)->handle($order, 'QRIS');
    expect($order->fresh()->status)->toBe(OrderStatus::Paid);

    app(CancelOrder::class)->handle($order->fresh());

    expect($order->fresh()->status)->toBe(OrderStatus::Paid)
        ->and($event->fresh()->tiket_terjual)->toBe(1);
});

test('DOKU SUCCESS after local cancel still fulfills when quota allows', function () {
    makeProfile();
    $event = lifecycleEvent();
    $order = lifecycleOrder($event);

    app(CancelOrder::class)->handle($order);
    expect($order->fresh()->status)->toBe(OrderStatus::Cancelled);

    postLifecycleWebhook($order->fresh(), 'after-cancel');

    expect($order->fresh()->status)->toBe(OrderStatus::Paid)
        ->and($order->fresh()->cancelled_at)->toBeNull()
        ->and($order->tickets()->whereNotNull('code')->count())->toBe(1)
        ->and($event->fresh()->tiket_terjual)->toBe(1);
});

test('late DOKU SUCCESS fulfills when quota remains', function () {
    makeProfile();
    $event = lifecycleEvent(['quota_tiket' => 5]);
    $order = lifecycleOrder($event, [
        'payment_due_at' => now()->subHour(),
    ]);

    postLifecycleWebhook($order, 'late-ok');

    expect($order->fresh()->status)->toBe(OrderStatus::Paid)
        ->and($event->fresh()->tiket_terjual)->toBe(1);
});

test('DOKU SUCCESS fails safely without overselling when quota is gone', function () {
    makeProfile();
    $event = lifecycleEvent(['quota_tiket' => 1]);
    $event->forceFill(['tiket_terjual' => 1])->save();

    $order = lifecycleOrder($event, [
        'payment_due_at' => now()->subHour(),
        'status' => OrderStatus::Cancelled,
        'cancelled_at' => now()->subMinutes(5),
    ]);

    postLifecycleWebhook($order, 'oversell');

    expect($order->fresh()->status)->toBe(OrderStatus::Failed)
        ->and($event->fresh()->tiket_terjual)->toBe(1)
        ->and($order->tickets()->whereNotNull('code')->count())->toBe(0);
});

test('cancelled SUCCESS does not steal seats from other live pending holds', function () {
    makeProfile();
    $event = lifecycleEvent(['quota_tiket' => 1]);

    $activeHold = lifecycleOrder($event, [
        'invoice_number' => 'ORD-2612-HOLD',
        'payment_due_at' => now()->addHour(),
        'status' => OrderStatus::PendingPayment,
    ]);

    $cancelled = lifecycleOrder($event, [
        'invoice_number' => 'ORD-2612-CANC',
        'payment_due_at' => now()->subHour(),
        'status' => OrderStatus::Cancelled,
        'cancelled_at' => now()->subMinutes(5),
    ]);

    postLifecycleWebhook($cancelled, 'steal-hold');

    expect($cancelled->fresh()->status)->toBe(OrderStatus::Failed)
        ->and($activeHold->fresh()->status)->toBe(OrderStatus::PendingPayment)
        ->and($event->fresh()->tiket_terjual)->toBe(0)
        ->and($cancelled->tickets()->whereNotNull('code')->count())->toBe(0);
});

test('owned checkout cancel uses conditional pending_payment update', function () {
    $profile = makeProfile();
    $event = lifecycleEvent();
    $order = lifecycleOrder($event);

    actingAsSupabaseUser($profile)
        ->post(route('events.checkout.cancel', [
            'event' => $event->id,
            'order' => $order->invoice_number,
        ]))
        ->assertRedirect(route('events.show', $event));

    expect($order->fresh()->status)->toBe(OrderStatus::Cancelled);

    actingAsSupabaseUser($profile)
        ->post(route('events.checkout.cancel', [
            'event' => $event->id,
            'order' => $order->invoice_number,
        ]))
        ->assertRedirect(route('events.show', $event));

    expect($order->fresh()->status)->toBe(OrderStatus::Cancelled);
});

test('signed doku cancel posts do not downgrade a paid order', function () {
    makeProfile();
    $event = lifecycleEvent();
    $order = lifecycleOrder($event);
    app(MarkOrderPaid::class)->handle($order, 'QRIS');

    $url = URL::temporarySignedRoute('payments.doku.cancel.store', now()->addHour(), [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
        'event' => $order->event_id,
    ]);

    $this->post($url)->assertRedirect(route('events.show', $order->event_id));

    expect($order->fresh()->status)->toBe(OrderStatus::Paid);
});
