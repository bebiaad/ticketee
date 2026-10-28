<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the dashboard page', function () {
    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('DashboardPage'));
});
