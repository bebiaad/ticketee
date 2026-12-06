<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the explore page', function () {
    $this->get(route('events.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('ExploreEventPage'));
});

test('explore page accepts search and category query parameters', function () {
    $this->get(route('events.index', [
        'q' => 'seminar',
        'category' => 'Seminar',
        'period' => 'Bulan ini',
        'price' => 'Berbayar',
        'sort' => 'Harga terendah',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('ExploreEventPage')
            // Query string is part of the visit URL Inertia stores for history.
            ->where('errors', []));
});

test('home page renders successfully', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('HomePage'));
});
