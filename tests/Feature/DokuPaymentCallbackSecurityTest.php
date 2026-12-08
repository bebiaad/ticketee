<?php

use Illuminate\Support\Str;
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
        'total_harga' => 25000,
        'jumlah_tiket' => 1,
        'status' => OrderStatus::Pending,
    ]);

    $order->tickets()->create([
        'event_id' => $order->event_id,
        'ticket_code' => 'TKT-'.strtoupper(Str::random(6)),
        'peserta' => ['nama' => 'Aisyah Putri', 'email' => 'aisyah@kampus.ac.id'],
    ]);

    return $order->fresh('tickets');
}

function signedReturnUrl(Order $order): string
{
    return route('payments.doku.return', [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
    ]);
}

function signedCancelLandingUrl(Order $order): string
{
    return route('payments.doku.cancel', [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
    ]);
}

function signedCancelStoreUrl(Order $order): string
{
    return URL::temporarySignedRoute('payments.doku.cancel.store', now()->addHour(), [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
    ]);
}

test('return requests without a token are forbidden', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->get(route('payments.doku.return', [
        'invoice' => $order->invoice_number,
    ]))->assertForbidden();
});

test('return with a wrong invoice token pair is forbidden', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->get(route('payments.doku.return', [
        'invoice' => $order->invoice_number,
        'token' => 'wrong-token-value-that-does-not-match-db',
    ]))->assertForbidden();

    $this->get(route('payments.doku.cancel', [
        'invoice' => 'INV-DOES-NOT-EXIST',
        'token' => $order->return_token,
    ]))->assertForbidden();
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
    $order->rememberPaymentSession(['payment_url' => 'https://sandbox.doku.com/checkout-link-v2/abc']);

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

    expect($order->fresh()->status)->toBe(OrderStatus::Pending);
});

test('unsigned or invoice-only cancel cannot void a pending order', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->post(route('payments.doku.cancel.store', [
        'invoice' => $order->invoice_number,
        'token' => $order->return_token,
    ]))->assertForbidden();

    $this->get(route('payments.doku.cancel', [
        'invoice' => $order->invoice_number,
    ]))->assertForbidden();

    expect($order->fresh()->status)->toBe(OrderStatus::Pending);
});

test('signed POST cancel voids the pending order', function () {
    $event = makeCallbackEvent();
    $order = makeCallbackOrder($event);

    $this->post(signedCancelStoreUrl($order))
        ->assertRedirect(route('events.show', $order->event_id));

    expect($order->fresh()->status)->toBe(OrderStatus::Failed);
});
