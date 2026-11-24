<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders ticket details with the selected ticket code', function () {
    $ticketCode = 'TKT-7Q2M-91XA';

    $this->get(route('tickets.show', ['ticket' => $ticketCode]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('TicketDetailPage')
            ->where('ticketCode', $ticketCode)
        );
});

test('renders account settings', function () {
    $this->get(route('settings'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('SettingsPage'));
});
