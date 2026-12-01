<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the login page', function () {
    $this->get(route('login'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('LoginPage'));
});

test('renders the register page', function () {
    $this->get(route('register'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('RegisterPage'));
});
