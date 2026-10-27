<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'HomePage')->name('home');

Route::inertia('/events', 'ExploreEventPage')->name('events.index');

Route::inertia('/login', 'LoginPage')->name('login');

Route::inertia('/register', 'RegisterPage')->name('register');

Route::get('/events/{event}', fn (string $event) => Inertia::render('EventDetailPage', [
    'event' => $event,
]))->name('events.show');
