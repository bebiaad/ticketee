<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the payment page in the selected layout', function (bool $dashboard) {
    $this->get(route('events.payment', [
        'event' => 'event-1',
        'order' => 'ORD-2610-0419',
        'dashboard' => $dashboard ? 1 : 0,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('PaymentPage')
            ->where('eventId', 'event-1')
            ->where('orderId', 'ORD-2610-0419')
            ->where('dashboard', $dashboard)
        );
})->with([false, true]);
