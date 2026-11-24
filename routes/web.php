<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'HomePage')->name('home');

Route::inertia('/dashboard', 'DashboardPage')->name('dashboard');

Route::inertia('/events', 'ExploreEventPage')->name('events.index');

Route::inertia('/tiket-saya', 'TiketSayaPage')->name('tickets.index');

Route::get('/tiket-saya/{ticket}', fn (string $ticket) => Inertia::render('TicketDetailPage', [
    'ticketCode' => $ticket,
]))->name('tickets.show');

Route::inertia('/pengaturan', 'SettingsPage')->name('settings');

Route::inertia('/riwayat-pesanan', 'RiwayatPesananPage')->name('orders.index');

Route::inertia('/event-saya', 'EventSayaPage')->name('events.mine');

Route::inertia('/login', 'LoginPage')->name('login');

Route::inertia('/register', 'RegisterPage')->name('register');

Route::get('/events/{event}/checkout', fn (Request $request, string $event) => Inertia::render('EventCheckoutPage', [
    'event' => $event,
    'quantity' => max(1, (int) $request->query('quantity', 1)),
]))->name('events.checkout');

Route::get('/events/{event}/checkout/payment', fn (Request $request, string $event) => Inertia::render('PaymentPage', [
    'eventId' => $event,
    'orderId' => $request->query('order'),
    'dashboard' => $request->boolean('dashboard'),
]))->name('events.payment');

Route::get('/events/{event}/checkout/success', fn (Request $request, string $event) => Inertia::render('PaymentSuccessPage', [
    'event' => $event,
    'orderId' => $request->query('order'),
    'dashboard' => $request->boolean('dashboard'),
]))->name('events.success');

Route::inertia('/event-saya/buat', 'EventFormPage')->name('events.create');

Route::get('/event-saya/{event}/edit', fn (string $event) => Inertia::render('EventFormPage', [
    'eventId' => $event,
]))->name('events.edit');

Route::get('/event-saya/{event}/kelola', fn (string $event) => Inertia::render('ManageEventPage', [
    'eventId' => $event,
]))->name('events.manage');

Route::get('/check-in', fn (Request $request) => Inertia::render('CheckInPage', [
    'eventId' => $request->query('event'),
]))->name('events.check-in');

Route::get('/events/{event}', fn (string $event) => Inertia::render('EventDetailPage', [
    'event' => $event,
]))->name('events.show');
