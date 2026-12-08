<?php

use Illuminate\Support\Str;
use App\Enums\OrderStatus;
use App\Models\DokuWebhookNotification;
use App\Models\Event;
use App\Models\Order;
use App\Services\Doku\DokuSignature;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    fakeSupabaseConfig();

    config([
        'doku.client_id' => 'MCH-TEST-CLIENT',
        'doku.secret_key' => 'test-secret-key',
    ]);
});

function signedWebhook(
    array $payload,
    string $requestId = 'req-1',
    string $path = '/webhooks/doku',
): array {
    $rawBody = json_encode($payload, JSON_UNESCAPED_SLASHES);
    $timestamp = '2020-08-11T08:45:42Z';
    $clientId = 'MCH-TEST-CLIENT';
    $signed = app(DokuSignature::class)->signRequest(
        $clientId,
        $requestId,
        $timestamp,
        $path,
        $rawBody,
        'test-secret-key',
    );

    return [
        'body' => $rawBody,
        'headers' => [
            'Client-Id' => $clientId,
            'Request-Id' => $requestId,
            'Request-Timestamp' => $timestamp,
            'Signature' => $signed['signature'],
            'Content-Type' => 'application/json',
        ],
    ];
}

function pendingOrderForWebhook(): Order
{
    $event = Event::create([
        'owner_id' => USER_ID,
        'status' => 'published',
        'detail' => ['nama_event' => 'Seminar Webhook'],
        'start_at' => '2026-12-20 01:00:00',
        'end_at' => '2026-12-20 04:00:00',
        'registration_close_at' => now()->addDay(),
        'harga_tiket' => 20000,
        'quota_tiket' => 10,
        'tiket_terjual' => 0,
        'published_at' => now(),
    ]);

    $order = Order::factory()->create([
        'user_id' => USER_ID,
        'event_id' => $event->id,
        'invoice_number' => 'ORD-2612-TEST',
        'total_harga' => 20000,
        'jumlah_tiket' => 1,
        'status' => OrderStatus::Pending,
    ]);

    $order->tickets()->create([
        'event_id' => $order->event_id,
        'ticket_code' => 'TKT-'.strtoupper(Str::random(6)),
        'peserta' => ['nama' => 'Aisyah Putri', 'email' => 'aisyah@kampus.ac.id'],
    ]);

    return $order;
}

test('a successful DOKU notification marks the order paid and issues tickets', function () {
    Http::fake();
    makeProfile();
    $order = pendingOrderForWebhook();

    $webhook = signedWebhook([
        'order' => [
            'invoice_number' => $order->invoice_number,
            'amount' => 20000,
        ],
        'transaction' => [
            'status' => 'SUCCESS',
            'date' => '2025-06-20T04:26:26Z',
        ],
        'channel' => [
            'id' => 'QRIS',
        ],
    ]);

    $this->call(
        'POST',
        route('webhooks.doku'),
        [],
        [],
        [],
        $this->transformHeadersToServerVars($webhook['headers']),
        $webhook['body'],
    )->assertOk();

    $order->refresh();

    expect($order->status)->toBe(OrderStatus::Paid)
        ->and($order->paid_at)->not->toBeNull()
        ->and($order->toFrontend()['tickets'][0]['code'])->not->toBeNull()
        ->and($order->event->fresh()->tiket_terjual)->toBe(1)
        ->and(DokuWebhookNotification::count())->toBe(1);
});

test('duplicate DOKU notifications are idempotent', function () {
    makeProfile();
    $order = pendingOrderForWebhook();

    $payload = [
        'order' => [
            'invoice_number' => $order->invoice_number,
            'amount' => 20000,
        ],
        'transaction' => [
            'status' => 'SUCCESS',
            'date' => '2025-06-20T04:26:26Z',
        ],
        'channel' => [
            'id' => 'QRIS',
        ],
    ];

    $first = signedWebhook($payload, 'same-request-id');
    $second = signedWebhook($payload, 'same-request-id');

    $this->call('POST', route('webhooks.doku'), [], [], [], $this->transformHeadersToServerVars($first['headers']), $first['body'])
        ->assertOk();
    $this->call('POST', route('webhooks.doku'), [], [], [], $this->transformHeadersToServerVars($second['headers']), $second['body'])
        ->assertOk();

    expect(DokuWebhookNotification::count())->toBe(1)
        ->and($order->fresh()->status)->toBe(OrderStatus::Paid)
        ->and($order->event->fresh()->tiket_terjual)->toBe(1);
});

test('FAILED checkout notifications do not mark the order paid', function () {
    makeProfile();
    $order = pendingOrderForWebhook();

    $webhook = signedWebhook([
        'order' => [
            'invoice_number' => $order->invoice_number,
            'amount' => 20000,
        ],
        'transaction' => [
            'status' => 'FAILED',
        ],
    ], 'failed-request');

    $this->call(
        'POST',
        route('webhooks.doku'),
        [],
        [],
        [],
        $this->transformHeadersToServerVars($webhook['headers']),
        $webhook['body'],
    )->assertOk();

    expect($order->fresh()->status)->toBe(OrderStatus::Pending)
        ->and($order->event->fresh()->tiket_terjual)->toBe(0)
        ->and(DokuWebhookNotification::count())->toBe(1);
});

test('invalid webhook signatures are rejected', function () {
    makeProfile();
    $order = pendingOrderForWebhook();

    $this->call(
        'POST',
        route('webhooks.doku'),
        [],
        [],
        [],
        $this->transformHeadersToServerVars([
            'Client-Id' => 'MCH-TEST-CLIENT',
            'Request-Id' => 'bad-sig',
            'Request-Timestamp' => '2020-08-11T08:45:42Z',
            'Signature' => 'HMACSHA256=invalid',
            'Content-Type' => 'application/json',
        ]),
        json_encode([
            'order' => ['invoice_number' => $order->invoice_number],
            'transaction' => ['status' => 'SUCCESS'],
        ]),
    )->assertUnauthorized();

    expect($order->fresh()->status)->toBe(OrderStatus::Pending)
        ->and(DokuWebhookNotification::count())->toBe(0);
});
