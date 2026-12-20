<?php

use App\Enums\OrderStatus;
use App\Mail\ETicketMail;
use App\Models\Event;
use App\Models\Order;
use App\Services\Doku\DokuSignature;
use App\Services\Orders\SyncDokuPaymentStatus;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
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

test('an order DOKU reports as pending or failed (retryable) stays pending and shows the payment page', function (string $dokuStatus) {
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
})->with(['PENDING', 'FAILED']);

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

test('the status check endpoint marks a SUCCESS order paid and reports the DOKU status', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse('SUCCESS'))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))
        ->assertOk()
        ->assertJsonPath('order.status', 'sukses')
        ->assertJsonPath('doku_status', 'SUCCESS');

    $order->refresh();

    expect($order->status)->toBe(OrderStatus::Paid)
        ->and(Event::find($order->event_id)->tiket_terjual)->toBe(2)
        ->and($order->tickets->every(fn ($ticket) => $ticket->email_status['is_sent'] === true))->toBeTrue();

    Mail::assertSent(ETicketMail::class, 2);
});

test('the status check endpoint keeps a still-pending order pending', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse('PENDING'))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))
        ->assertOk()
        ->assertJsonPath('order.status', 'pending')
        ->assertJsonPath('doku_status', 'PENDING');

    expect($order->fresh()->status)->toBe(OrderStatus::Pending)
        ->and($order->fresh()->paid_at)->toBeNull()
        ->and(Event::find($order->event_id)->tiket_terjual)->toBe(0);

    Mail::assertNothingSent();
});

test('an order DOKU reports as EXPIRED is marked failed', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse('EXPIRED'))]);
    $profile = makeProfile();
    $order = fallbackOrder();

    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))
        ->assertJsonPath('order.status', 'gagal')
        ->assertJsonPath('doku_status', 'EXPIRED');

    expect($order->fresh()->status)->toBe(OrderStatus::Failed)
        ->and(Event::find($order->event_id)->tiket_terjual)->toBe(0);

    Mail::assertNothingSent();
});

test('checking a SUCCESS order twice processes the payment only once', function () {
    Http::fake([FALLBACK_STATUS_URL => Http::response(dokuStatusResponse('SUCCESS'))]);
    $profile = makeProfile();
    $order = fallbackOrder();
    $sync = app(SyncDokuPaymentStatus::class);

    // Two checks against the same (stale, still "pending") model, bypassing the
    // throttle: the second must see the locked, already-paid row and stop.
    $first = $sync->check($order, force: true);
    $paidAt = $first['order']->paid_at;
    $this->travel(1)->minute();
    $second = $sync->check($order, force: true);

    // And twice more through the HTTP endpoint (already paid: no DOKU call).
    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))->assertJsonPath('order.status', 'sukses');
    actingAsSupabaseUser($profile)->getJson(route('orders.status', $order))->assertJsonPath('order.status', 'sukses');

    expect($first['order']->status)->toBe(OrderStatus::Paid)
        ->and($second['order']->status)->toBe(OrderStatus::Paid)
        ->and($order->fresh()->paid_at->equalTo($paidAt))->toBeTrue()
        ->and(Event::find($order->event_id)->tiket_terjual)->toBe(2);

    Mail::assertSent(ETicketMail::class, 2);
    Http::assertSentCount(2);
});

/** A pending paid order with its own invoice, created $minutesAgo minutes ago. */
function syncPendingOrder(Event $event, string $invoice, int $minutesAgo = 5): Order
{
    $order = Order::factory()->create([
        'user_id' => USER_ID,
        'event_id' => $event->id,
        'invoice_number' => $invoice,
        'total_harga' => 20000,
        'jumlah_tiket' => 1,
        'status' => OrderStatus::Pending,
    ]);
    $order->forceFill(['created_at' => now()->subMinutes($minutesAgo)])->save();

    $order->tickets()->create([
        'event_id' => $event->id,
        'ticket_code' => 'TKT-'.strtoupper(Str::random(6)),
        'peserta' => ['nama' => 'Peserta', 'email' => strtolower($invoice).'@kampus.ac.id'],
    ]);

    return $order->fresh();
}

test('doku:sync-pending updates every pending unexpired order from DOKU', function () {
    makeProfile();
    $event = Event::create([
        'owner_id' => USER_ID,
        'status' => 'published',
        'detail' => ['nama_event' => 'Seminar Sync'],
        'start_at' => now()->addDays(5),
        'end_at' => now()->addDays(5)->addHours(2),
        'registration_close_at' => now()->addDays(4),
        'harga_tiket' => 20000,
        'quota_tiket' => 10,
        'tiket_terjual' => 0,
    ]);

    $paid = syncPendingOrder($event, 'ORD-2612-SYNCOK');
    $waiting = syncPendingOrder($event, 'ORD-2612-SYNCWT');
    $expiredAtDoku = syncPendingOrder($event, 'ORD-2612-SYNCEX');
    $pastDeadline = syncPendingOrder($event, 'ORD-2612-SYNCLT', Order::paymentWindowMinutes() + 5);
    $free = Order::factory()->create(['user_id' => USER_ID, 'event_id' => $event->id, 'total_harga' => 0]);

    $base = 'https://api-sandbox.doku.com/orders/v1/status/';
    Http::fake([
        $base.'ORD-2612-SYNCOK' => Http::response(['order' => ['amount' => 20000], 'transaction' => ['status' => 'SUCCESS']]),
        $base.'ORD-2612-SYNCWT' => Http::response(['order' => ['amount' => 20000], 'transaction' => ['status' => 'PENDING']]),
        $base.'ORD-2612-SYNCEX' => Http::response(['order' => ['amount' => 20000], 'transaction' => ['status' => 'EXPIRED']]),
        '*' => Http::response([], 500),
    ]);

    // Even a recent check from the payment page must not make the command skip it.
    Cache::add("orders:{$paid->id}:doku-status-check", true, 60);

    $this->artisan('doku:sync-pending')
        ->expectsOutputToContain('ORD-2612-SYNCOK: DOKU SUCCESS → sukses')
        ->expectsOutputToContain('ORD-2612-SYNCWT: DOKU PENDING → pending')
        ->expectsOutputToContain('ORD-2612-SYNCEX: DOKU EXPIRED → gagal')
        ->expectsOutputToContain('3 pesanan dicek: 1 sukses, 1 gagal/kedaluwarsa, 1 masih pending.')
        ->assertSuccessful();

    expect($paid->fresh()->status)->toBe(OrderStatus::Paid)
        ->and($waiting->fresh()->status)->toBe(OrderStatus::Pending)
        ->and($expiredAtDoku->fresh()->status)->toBe(OrderStatus::Failed)
        ->and($pastDeadline->fresh()->status)->toBe(OrderStatus::Pending)
        ->and($free->fresh()->status)->toBe(OrderStatus::Pending)
        ->and($event->fresh()->tiket_terjual)->toBe(1);

    Mail::assertSent(ETicketMail::class, 1);
    Http::assertSentCount(3);
    Http::assertNotSent(fn (Request $request) => str_contains($request->url(), 'ORD-2612-SYNCLT'));

    // Running it again does not process the paid order a second time.
    $this->artisan('doku:sync-pending')
        ->expectsOutputToContain('1 pesanan dicek: 0 sukses, 0 gagal/kedaluwarsa, 1 masih pending.')
        ->assertSuccessful();

    expect($event->fresh()->tiket_terjual)->toBe(1);
    Mail::assertSent(ETicketMail::class, 1);
});

test('doku:sync-pending reports when there is nothing to check', function () {
    Http::fake();

    $this->artisan('doku:sync-pending')
        ->expectsOutputToContain('Tidak ada pesanan pending yang perlu dicek.')
        ->assertSuccessful();

    Http::assertNothingSent();
});
