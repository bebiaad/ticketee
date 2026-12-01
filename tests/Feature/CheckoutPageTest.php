<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the checkout page with the event and quantity', function () {
    $eventId = 'ea9b3292-732d-488b-8bfb-dbf936de145f';

    $this->get(route('events.checkout', [
        'event' => $eventId,
        'quantity' => 2,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('EventCheckoutPage')
            ->where('event', $eventId)
            ->where('quantity', 2)
        );
});
