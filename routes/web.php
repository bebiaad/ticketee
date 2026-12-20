<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CheckInController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\DokuPaymentController;
use App\Http\Controllers\DokuWebhookController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\OrganizerTicketController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\TicketController;
use App\Models\Profile;
use App\Services\Dashboard\UserTicketData;
use App\Services\Events\PublicEventList;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', fn (PublicEventList $list) => Inertia::render('HomePage', [
    'publicEvents' => $list->all(),
]))->name('home');

Route::get('/dashboard', fn (Request $request, UserTicketData $data) => Inertia::render('DashboardPage', [
    'activities' => $request->user() instanceof Profile ? $data->activities($request->user()) : [],
    'ongoingEvents' => $request->user() instanceof Profile ? $data->ongoingEvents($request->user()) : [],
]))->name('dashboard');

Route::get('/events', fn (PublicEventList $list) => Inertia::render('ExploreEventPage', [
    'publicEvents' => $list->all(),
]))->name('events.index');

Route::inertia('/tiket-saya', 'TiketSayaPage')->name('tickets.index');

Route::get('/tiket-saya/{ticket}', fn (string $ticket) => Inertia::render('TicketDetailPage', [
    'ticketCode' => $ticket,
]))->name('tickets.show');

Route::inertia('/pengaturan', 'SettingsPage')->name('settings');

Route::inertia('/riwayat-pesanan', 'RiwayatPesananPage')->name('orders.index');

Route::inertia('/event-saya', 'EventSayaPage')->name('events.mine');

Route::middleware('guest')->group(function () {
    Route::inertia('/login', 'LoginPage')->name('login');
    Route::inertia('/register', 'RegisterPage')->name('register');

    Route::middleware('throttle:10,1')->group(function () {
        Route::post('/login', [AuthController::class, 'login'])->name('login.store');
        Route::post('/register', [AuthController::class, 'register'])->name('register.store');
    });
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::patch('/pengaturan/profil', [ProfileController::class, 'update'])->name('settings.profile.update');
    Route::put('/pengaturan/password', [ProfileController::class, 'updatePassword'])
        ->middleware('throttle:6,1')
        ->name('settings.password.update');

    Route::post('/event-saya', [EventController::class, 'store'])->name('events.store');
    Route::put('/event-saya/{event}', [EventController::class, 'update'])->whereUuid('event')->name('events.update');
    Route::delete('/event-saya/{event}', [EventController::class, 'destroy'])->whereUuid('event')->name('events.destroy');

    Route::post('/events/{event}/checkout', [CheckoutController::class, 'store'])
        ->whereUuid('event')
        ->middleware('throttle:20,1')
        ->name('events.checkout.store');

    Route::post('/events/{event}/checkout/cancel', [CheckoutController::class, 'cancel'])
        ->whereUuid('event')
        ->name('events.checkout.cancel');

    Route::post('/check-in', [CheckInController::class, 'store'])
        ->middleware('throttle:60,1')
        ->name('check-ins.store');

    Route::post('/orders/{order}/e-tiket/kirim-ulang', [CheckoutController::class, 'resendTickets'])
        ->whereUuid('order')
        ->middleware('throttle:3,10')
        ->name('orders.tickets.resend');

    // Throttled to once per minute per user inside the controller, so the
    // page can show a friendly message instead of a bare 429.
    Route::post('/tiket-saya/{ticket:ticket_code}/kirim-ulang', [TicketController::class, 'resend'])
        ->middleware('throttle:10,1')
        ->name('tickets.resend');

    // Organizer resends one participant's e-ticket from "Kelola Event". Limited
    // to once per minute per ticket inside the controller (friendly message).
    Route::post('/event-saya/{event}/tiket/{ticket}/kirim-ulang', [OrganizerTicketController::class, 'resend'])
        ->whereUuid(['event', 'ticket'])
        ->middleware('throttle:30,1')
        ->name('events.tickets.resend');

    Route::get('/orders/{order}/status', [CheckoutController::class, 'status'])
        ->whereUuid('order')
        ->name('orders.status');
});

Route::get('/events/{event}/checkout', [CheckoutController::class, 'show'])
    ->name('events.checkout');

Route::get('/events/{event}/checkout/payment', [CheckoutController::class, 'payment'])
    ->name('events.payment');

Route::get('/events/{event}/checkout/success', [CheckoutController::class, 'success'])
    ->name('events.success');

Route::get('/payments/doku/return', [DokuPaymentController::class, 'returning'])
    ->name('payments.doku.return');

Route::get('/payments/doku/cancel', [DokuPaymentController::class, 'cancelLanding'])
    ->name('payments.doku.cancel');

Route::post('/payments/doku/cancel', [DokuPaymentController::class, 'cancel'])
    ->middleware(['signed', 'throttle:20,1'])
    ->name('payments.doku.cancel.store');

Route::post('/webhooks/doku', DokuWebhookController::class)
    ->middleware('throttle:120,1')
    ->name('webhooks.doku');

Route::inertia('/event-saya/buat', 'EventFormPage')->name('events.create');

Route::get('/event-saya/{event}/edit', fn (string $event) => Inertia::render('EventFormPage', [
    'eventId' => $event,
]))->name('events.edit');

Route::get('/event-saya/{event}/kelola', fn (Request $request, string $event, UserTicketData $data) => Inertia::render('ManageEventPage', [
    'eventId' => $event,
    'participants' => $request->user() instanceof Profile ? $data->eventParticipants($request->user(), $event) : [],
]))->name('events.manage');

Route::get('/check-in', fn (Request $request) => Inertia::render('CheckInPage', [
    'eventId' => $request->query('event'),
]))->name('events.check-in');

Route::get('/events/{event}', fn (string $event, PublicEventList $list) => Inertia::render('EventDetailPage', [
    'event' => $event,
    'publicEvents' => $list->all(),
]))->name('events.show');
