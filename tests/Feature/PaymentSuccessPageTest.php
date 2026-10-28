<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the payment success page with the event and order id', function () {
    $eventId = 'ea9b3292-732d-488b-8bfb-dbf936de145f';

    $this->get(route('events.success', [
        'event' => $eventId,
        'order' => 'ORD-2610-0419',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('PaymentSuccessPage')
            ->where('event', $eventId)
            ->where('orderId', 'ORD-2610-0419')
        );
});
