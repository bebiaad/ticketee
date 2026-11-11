<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the tickets page', function () {
    $this->get(route('tickets.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('TiketSayaPage'));
});
