<?php

use App\Enums\OrderStatus;
use App\Mail\ETicketMail;
use App\Models\Event;
use App\Models\Order;
use App\Services\Doku\DokuSignature;
use App\Services\Orders\SyncDokuPaymentStatus;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

const FALLBACK_STATUS_URL = 'https://api-sandbox.doku.com/orders/v1/status/ORD-2612-FALLBK';

beforeEach(function () {
    fakeSupabaseConfig();
    Mail::fake();

    config([
        'doku.client_id' => 'MCH-TEST-CLIENT',
        'doku.secret_key' => 'test-secret-key',
        'doku.api_base_url' => 'https://api-sandbox.doku.com',
        'doku.status_path' => '/orders/v1/status/{invoice}',
    ]);
});

function fallbackOrder(int $quantity = 2): Order
{
    $event = Event::create([
        'owner_id' => USER_ID,
        'status' => 'published',
        'detail' => ['nama_event' => 'Seminar Fallback'],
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
        'invoice_number' => 'ORD-2612-FALLBK',
        'total_harga' => 20000 * $quantity,
        'jumlah_tiket' => $quantity,
        'status' => OrderStatus::Pending,
    ]);

    foreach (range(1, $quantity) as $i) {
        $order->tickets()->create([
            'event_id' => $order->event_id,
            'ticket_code' => 'TKT-'.strtoupper(Str::random(6)),
            'peserta' => ['nama' => "Peserta {$i}", 'email' => "peserta{$i}@kampus.ac.id"],
        ]);
    }

    return $order->fresh();
}

function dokuStatusResponse(string $status, int $amount = 40000): array
{
    return [
        'order' => ['invoice_number' => 'ORD-2612-FALLBK', 'amount' => $amount],
        'transaction' => ['status' => $status, 'date' => '2026-12-08T10:00:00Z'],
    ];
}

function paymentPageUrl(Order $order): string
{
    return route('events.payment', ['event' => $order->event_id, 'order' => $order->invoice_number]);
}

function fallbackSuccessWebhook(Order $order, string $requestId = 'webhook-after-fallback'): array
{
    $rawBody = json_encode([
        'order' => ['invoice_number' => $order->invoice_number, 'amount' => $order->total_harga],
        'transaction' => ['status' => 'SUCCESS'],
    ], JSON_UNESCAPED_SLASHES);
    $timestamp = '2026-12-08T10:00:05Z';
    $signed = app(DokuSignature::class)->signRequest(
        'MCH-TEST-CLIENT', $requestId, $timestamp, '/webhooks/doku', $rawBody, 'test-secret-key',
    );

    return [$rawBody, [
        'Client-Id' => 'MCH-TEST-CLIENT',
        'Request-Id' => $requestId,
        'Request-Timestamp' => $timestamp,
        'Signature' => $signed['signature'],
        'Content-Type' => 'application/json',
    ]];
}

test('returning to the payment page fulfills a pending order that DOKU reports as SUCCESS', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse('SUCCESS'))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)
        ->get(paymentPageUrl($order))
        ->assertRedirect(route('events.success', ['event' => $order->event_id, 'order' => $order->invoice_number]));

    $order->refresh();

    expect($order->status)->toBe(OrderStatus::Paid)
        ->and($order->paid_at)->not->toBeNull()
        ->and(Event::find($order->event_id)->tiket_terjual)->toBe(2)
        ->and($order->tickets->every(fn ($ticket) => $ticket->email_status['is_sent'] === true))->toBeTrue();

    Mail::assertSent(ETicketMail::class, 2);

    Http::assertSent(function (Request $request) {
        $expected = app(DokuSignature::class)->sign(
            app(DokuSignature::class)->componentString(
                'MCH-TEST-CLIENT',
                $request->header('Request-Id')[0],
                $request->header('Request-Timestamp')[0],
                '/orders/v1/status/ORD-2612-FALLBK',
            ),
            'test-secret-key',
        );

        return $request->method() === 'GET'
            && $request->url() === FALLBACK_STATUS_URL
            && $request->hasHeader('Client-Id', 'MCH-TEST-CLIENT')
            && $request->hasHeader('Signature', $expected);
    });
});

test('an order DOKU still reports as pending stays pending and shows the payment page', function (string $dokuStatus) {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse($dokuStatus))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)
        ->get(paymentPageUrl($order))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('PaymentPage')
            ->where('pendingPayment', true)
        );

    expect($order->fresh()->status)->toBe(OrderStatus::Pending)
        ->and(Event::find($order->event_id)->tiket_terjual)->toBe(0);

    Mail::assertNothingSent();
})->with(['PENDING', 'FAILED', 'EXPIRED']);

test('DOKU errors or an unknown invoice never break the payment page', function (int $httpStatus) {
    Http::fake([FALLBACK_STATUS_URL => Http::response(['error' => 'nope'], $httpStatus)]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)
        ->get(paymentPageUrl($order))
        ->assertOk();

    expect($order->fresh()->status)->toBe(OrderStatus::Pending);
})->with([404, 500]);

test('a SUCCESS with a different amount is not fulfilled', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse('SUCCESS', amount: 1000))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)->get(paymentPageUrl($order))->assertOk();

    expect($order->fresh()->status)->toBe(OrderStatus::Pending);
});

test('the status poll endpoint fulfills via DOKU and asks DOKU at most once per throttle window', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::sequence()
        ->push(dokuStatusResponse('PENDING'))
        ->push(dokuStatusResponse('SUCCESS'))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))
        ->assertJsonPath('order.status', 'pending');
    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))
        ->assertJsonPath('order.status', 'pending');

    Http::assertSentCount(1);

    $this->travel(SyncDokuPaymentStatus::THROTTLE_SECONDS + 1)->seconds();

    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))
        ->assertJsonPath('order.status', 'sukses');

    Http::assertSentCount(2);
});

test('the DOKU return URL also runs the fallback', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse('SUCCESS'))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)
        ->get(route('payments.doku.return', ['invoice' => $order->invoice_number, 'token' => $order->return_token]))
        ->assertRedirect(route('events.success', ['event' => $order->event_id, 'order' => $order->invoice_number]));

    expect($order->fresh()->status)->toBe(OrderStatus::Paid);
});

test('a webhook arriving after the fallback does not process the order twice', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse('SUCCESS'))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)->get(paymentPageUrl($order))->assertRedirect();

    [$body, $headers] = fallbackSuccessWebhook($order);
    $this->call('POST', '/webhooks/doku', [], [], [], $this->transformHeadersToServerVars($headers), $body)
        ->assertOk();

    expect(Event::find($order->event_id)->tiket_terjual)->toBe(2)
        ->and($order->fresh()->status)->toBe(OrderStatus::Paid);

    Mail::assertSent(ETicketMail::class, 2);
});

test('once the webhook has paid the order the fallback does not call DOKU', function () {
    Http::fake();
    $profile = makeProfile();
    $order = fallbackOrder();

    [$body, $headers] = fallbackSuccessWebhook($order, 'webhook-first');
    $this->call('POST', '/webhooks/doku', [], [], [], $this->transformHeadersToServerVars($headers), $body)
        ->assertOk();

    actingAsSupabaseUser($profile)->get(paymentPageUrl($order))->assertRedirect();
    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))->assertJsonPath('order.status', 'sukses');

    Http::assertNothingSent();

    expect(Event::find($order->event_id)->tiket_terjual)->toBe(2);
    Mail::assertSent(ETicketMail::class, 2);
});
