<?php

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    fakeSupabaseConfig();
});

function makeCallbackEvent(): Event
{
    return Event::create([
        'owner_id' => USER_ID,
        'status' => 'published',
        'detail' => ['nama_event' => 'Seminar Keamanan'],
        'start_at' => '2026-12-20 01:00:00',
        'end_at' => '2026-12-20 04:00:00',
        'registration_close_at' => now()->addDay(),
        'harga_tiket' => 25000,
        'quota_tiket' => 20,
        'tiket_terjual' => 0,
        'published_at' => now(),
    ]);
}

function makeCallbackOrder(Event $event, string $userId = USER_ID): Order
{
    $order = Order::factory()->create([
        'user_id' => $userId,
        'event_id' => $event->id,
        'amount' => 25000,
        'quantity' => 1,
        'status' => OrderStatus::PendingPayment,
        'method' => 'QRIS',
    ]);

    $order->tickets()->create([
        'name' => 'Aisyah Putri',
        'email' => 'aisyah@kampus.ac.id',
        'status' => 'Menunggu pembayaran',
    ]);

    return $order->fresh('tickets');
}

function signedReturnUrl(Order $order): string
{
    return URL::temporarySignedRoute('payments.doku.return', now()->addHour(), [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
        'event' => $order->event_id,
    ]);
}

function signedCancelLandingUrl(Order $order): string
{
    return URL::temporarySignedRoute('payments.doku.cancel', now()->addHour(), [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
        'event' => $order->event_id,
    ]);
}

function signedCancelStoreUrl(Order $order): string
{
    return URL::temporarySignedRoute('payments.doku.cancel.store', now()->addHour(), [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
        'event' => $order->event_id,
    ]);
}

test('unsigned return requests are rejected', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->get(route('payments.doku.return', [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
        'event' => $order->event_id,
    ]))->assertForbidden();
});

test('signed return with a wrong invoice token pair is not found', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $url = URL::temporarySignedRoute('payments.doku.return', now()->addHour(), [
        'invoice' => $order->invoice_number,
        'token' => 'wrong-token-value-that-does-not-match-db',
        'event' => $order->event_id,
    ]);

    $this->get($url)->assertNotFound();
});

test('guests with a valid signed return see a limited pending payload without PII', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->get(signedReturnUrl($order))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('PaymentPage')
            ->where('requiresLogin', true)
            ->where('order.id', $order->invoice_number)
            ->where('order.total', 25000)
            ->missing('order.tickets')
            ->missing('order.doku_payment_url')
            ->missing('order.id_user')
            ->where('pollUrl', null)
        );
});

test('the order owner with a valid signed return receives the full pending order', function () {
    $profile = makeProfile();
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);
    $order->update(['doku_payment_url' => 'https://sandbox.doku.com/checkout-link-v2/abc']);

    actingAsSupabaseUser($profile)
        ->get(signedReturnUrl($order->fresh()))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('PaymentPage')
            ->where('order.id', $order->invoice_number)
            ->where('order.doku_payment_url', 'https://sandbox.doku.com/checkout-link-v2/abc')
            ->has('order.tickets', 1)
            ->where('pendingPayment', true)
        );
});

test('GET cancel does not change order state', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->get(signedCancelLandingUrl($order))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('DokuCancelConfirmPage')
            ->where('orderId', $order->invoice_number)
            ->missing('order.tickets')
        );

    expect($order->fresh()->status)->toBe(OrderStatus::PendingPayment);
});

test('unsigned or invoice-only cancel cannot void a pending order', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->post(route('payments.doku.cancel.store', [
        'invoice' => $order->invoice_number,
        'event' => $order->event_id,
    ]))->assertForbidden();

    $this->get(route('payments.doku.cancel', [
        'invoice' => $order->invoice_number,
        'event' => $order->event_id,
    ]))->assertForbidden();

    expect($order->fresh()->status)->toBe(OrderStatus::PendingPayment);
});

test('signed POST cancel voids the pending order', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->post(signedCancelStoreUrl($order))
        ->assertRedirect(route('events.show', $order->event_id));

    expect($order->fresh()->status)->toBe(OrderStatus::Cancelled)
        ->and($order->fresh()->cancelled_at)->not->toBeNull();
});
