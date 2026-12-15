<?php

use App\Mail\ETicketMail;
use App\Models\Event;
use App\Models\Order;
use App\Models\Ticket;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;

const STATUS_BUYER_ID = '55555555-6666-7777-8888-999999999999';

beforeEach(function () {
    fakeSupabaseConfig();
    Http::fake();
    Mail::fake();
    $this->travelTo(Carbon::parse('2026-12-15 10:00:00'));
});

/**
 * An event of USER_ID. Offsets are hours from "now" (2026-12-15 10:00).
 */
function statusEvent(string $status = 'published', int $registrationClose = 24, int $start = 48, int $end = 51): Event
{
    return Event::create([
        'owner_id' => USER_ID,
        'status' => $status,
        'detail' => ['nama_event' => 'Seminar Status', 'lokasi' => 'Aula'],
        'registration_close_at' => now()->addHours($registrationClose),
        'start_at' => now()->addHours($start),
        'end_at' => now()->addHours($end),
        'harga_tiket' => 0,
        'quota_tiket' => 10,
    ]);
}

/** A paid order with one ticket for the event. */
function statusTicket(Event $event, string $code = 'TKT-STAT-AAA'): Ticket
{
    $order = Order::factory()->paid()->create([
        'user_id' => STATUS_BUYER_ID,
        'event_id' => $event->id,
        'event_snapshot' => $event->snapshot(),
    ]);

    return $order->tickets()->create([
        'event_id' => $event->id,
        'ticket_code' => $code,
        'peserta' => ['nama' => 'Sari', 'email' => 'sari@peserta.test'],
    ]);
}

// --- display_status ------------------------------------------------------

test('display_status follows one rule for every situation', function (string $status, array $hours, string $expected) {
    $event = statusEvent($status, ...$hours);

    expect($event->display_status)->toBe($expected)
        ->and($event->displayStatus())->toBe($expected)
        ->and($event->toFrontend()['display_status'])->toBe($expected);
})->with([
    'draft' => ['draft', [24, 48, 51], 'Draft'],
    'draft that already ended stays Draft' => ['draft', [-50, -48, -45], 'Draft'],
    'published, registration open' => ['published', [24, 48, 51], 'Published'],
    'registration closed, not started' => ['published', [-1, 5, 8], 'Registrasi ditutup'],
    'started, not ended' => ['published', [-5, -1, 2], 'Berlangsung'],
    'end_at passed (not closed yet)' => ['published', [-50, -48, -45], 'Selesai'],
    'end_at exactly now' => ['published', [-10, -3, 0], 'Selesai'],
    'closed in the database after end_at' => ['closed', [-50, -48, -45], 'Selesai'],
    // closed is only bookkeeping: a future end_at still follows the schedule.
    'closed with end_at still ahead follows dates' => ['closed', [24, 48, 51], 'Published'],
]);

test('only Published events are open for orders', function () {
    expect(statusEvent('published', 24, 48, 51)->isOpenForOrders())->toBeTrue()
        ->and(statusEvent('published', -1, 5, 8)->isOpenForOrders())->toBeFalse()
        ->and(statusEvent('published', -5, -1, 2)->isOpenForOrders())->toBeFalse()
        ->and(statusEvent('closed', 24, 48, 51)->isOpenForOrders())->toBeTrue()
        ->and(statusEvent('closed', -50, -48, -45)->isOpenForOrders())->toBeFalse()
        ->and(statusEvent('draft', 24, 48, 51)->isOpenForOrders())->toBeFalse();
});

test('deletable means draft or finished, using the same definition', function () {
    expect(statusEvent('draft')->isDeletable())->toBeTrue()
        ->and(statusEvent('closed', -50, -48, -45)->isDeletable())->toBeTrue()
        ->and(statusEvent('closed', 24, 48, 51)->isDeletable())->toBeFalse()
        ->and(statusEvent('published', -50, -48, -45)->isDeletable())->toBeTrue()
        ->and(statusEvent('published', -5, -1, 2)->isDeletable())->toBeFalse()
        ->and(statusEvent('published')->isDeletable())->toBeFalse();
});

test('organizers can delete a closed event without orders', function () {
    $event = statusEvent('closed', -50, -48, -45);

    actingAsSupabaseUser(makeProfile())
        ->delete(route('events.destroy', $event))
        ->assertSessionHasNoErrors();

    expect(Event::find($event->id))->toBeNull();
});

// --- events:close-finished ----------------------------------------------

test('events:close-finished closes published events that ended and nothing else', function () {
    $ended = statusEvent('published', -50, -48, -45);
    $endsNow = statusEvent('published', -10, -3, 0);
    $draftEnded = statusEvent('draft', -50, -48, -45);
    $ongoing = statusEvent('published', -5, -1, 2);
    $upcoming = statusEvent('published', 24, 48, 51);

    $this->artisan('events:close-finished')
        ->expectsOutput('2 event ditutup.')
        ->assertSuccessful();

    expect($ended->fresh()->status)->toBe('closed')
        ->and($endsNow->fresh()->status)->toBe('closed')
        ->and($draftEnded->fresh()->status)->toBe('draft')
        ->and($ongoing->fresh()->status)->toBe('published')
        ->and($upcoming->fresh()->status)->toBe('published');

    // Display does not change: it was already "Selesai" before the command ran.
    expect($ended->fresh()->display_status)->toBe('Selesai');
});

test('events:close-finished is scheduled every ten minutes', function () {
    $event = collect(app(Schedule::class)->events())
        ->first(fn ($event) => str_contains($event->command ?? '', 'events:close-finished'));

    expect($event)->not->toBeNull()
        ->and($event->expression)->toBe('*/10 * * * *');
});

// --- rules that must keep working for closed events ---------------------

test('closed events past end_at cannot be ordered', function () {
    makeProfile();
    $event = statusEvent('closed', -50, -48, -45);

    actingAsSupabaseUser(makeProfile(['nama' => 'Budi'], STATUS_BUYER_ID))
        ->post(route('events.checkout.store', $event), [
            'tickets' => [['name' => 'Budi', 'email' => 'budi@kampus.ac.id']],
        ])
        ->assertSessionHasErrors(['event' => 'Event sudah selesai.']);

    expect(Order::count())->toBe(0)
        ->and($event->fresh()->tiket_terjual)->toBe(0);
});

test('publishing a closed event with a later schedule reopens it', function () {
    $event = statusEvent('closed', -50, -48, -45);

    actingAsSupabaseUser(makeProfile())
        ->put(route('events.update', $event), [
            'intent' => 'publish',
            'nama_event' => 'Seminar Status',
            'organisasi' => 'Hima',
            'kategori_event' => 'Seminar',
            'deskripsi_event' => 'Dijadwalkan ulang.',
            'lokasi' => 'Aula',
            'start_at' => now()->addHours(48)->toIso8601String(),
            'end_at' => now()->addHours(51)->toIso8601String(),
            'registration_close_at' => now()->addHours(24)->toIso8601String(),
            'harga_tiket' => 0,
            'quota_tiket' => 10,
        ])
        ->assertSessionHasNoErrors();

    $event->refresh();

    expect($event->status)->toBe('published')
        ->and($event->display_status)->toBe('Published')
        ->and($event->isOpenForOrders())->toBeTrue();
});

test('participants of a closed event can still be checked in', function () {
    $event = statusEvent('closed', -5, -1, 2);
    $ticket = statusTicket($event);

    actingAsSupabaseUser(makeProfile())
        ->post(route('check-ins.store'), ['event' => $event->id, 'code' => $ticket->ticket_code])
        ->assertSessionHasNoErrors();

    expect($ticket->fresh()->check_in)->not->toBeNull();
});

test('e-tickets of a closed event can still be resent by the organizer', function () {
    $event = statusEvent('closed', -50, -48, -45);
    $ticket = statusTicket($event);

    actingAsSupabaseUser(makeProfile())
        ->post(route('events.tickets.resend', ['event' => $event->id, 'ticket' => $ticket->id]))
        ->assertSessionHasNoErrors();

    Mail::assertSent(ETicketMail::class, fn (ETicketMail $mail) => $mail->hasTo('sari@peserta.test'));
});

test('closed events stay in the organizer dashboard data', function () {
    $event = statusEvent('closed', -50, -48, -45);
    statusTicket($event);

    actingAsSupabaseUser(makeProfile())
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('events.0.id', $event->id)
            ->where('events.0.display_status', 'Selesai')
            ->has('organizerTickets', 1));
});

// --- dashboard "Event yang Sedang Berlangsung" ----------------------------

test('the dashboard section lists only events that are not Selesai, nearest first', function () {
    $open = statusEvent('published', 24, 48, 51);
    $draft = statusEvent('draft', 24, 72, 75);
    $ongoing = statusEvent('published', -5, -1, 2);
    $registrationClosed = statusEvent('published', -1, 5, 8);
    $ended = statusEvent('published', -50, -48, -45);
    // Closed with a future end_at follows the schedule (reschedule case).
    $closedRescheduled = statusEvent('closed', 24, 30, 33);
    $closedFinished = statusEvent('closed', -50, -48, -45);

    actingAsSupabaseUser(makeProfile())
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('ongoingEvents', 5)
            // Ongoing first, then by nearest start_at.
            ->where('ongoingEvents.0.id', $ongoing->id)
            ->where('ongoingEvents.0.display_status', 'Berlangsung')
            ->where('ongoingEvents.1.id', $registrationClosed->id)
            ->where('ongoingEvents.1.display_status', 'Registrasi ditutup')
            ->where('ongoingEvents.2.id', $closedRescheduled->id)
            ->where('ongoingEvents.2.display_status', 'Published')
            ->where('ongoingEvents.3.id', $open->id)
            ->where('ongoingEvents.3.display_status', 'Published')
            ->where('ongoingEvents.4.id', $draft->id)
            ->where('ongoingEvents.4.display_status', 'Draft')
            // Finished events still count for the statistics / Event Saya.
            ->has('events', 7));

    expect([$ended->display_status, $closedFinished->display_status])->toBe(['Selesai', 'Selesai']);
});

test('the notFinished query matches display_status exactly', function () {
    $events = collect([
        statusEvent('published', 24, 48, 51),
        statusEvent('published', -1, 5, 8),
        statusEvent('published', -5, -1, 2),
        statusEvent('published', -10, -3, 0),
        statusEvent('published', -50, -48, -45),
        statusEvent('closed', 24, 48, 51),
        statusEvent('closed', -50, -48, -45),
        statusEvent('draft', 24, 48, 51),
        statusEvent('draft', -50, -48, -45),
    ]);

    $expected = $events->reject(fn (Event $event) => $event->display_status === 'Selesai')
        ->pluck('id')->sort()->values()->all();

    expect(Event::query()->notFinished()->pluck('id')->sort()->values()->all())->toBe($expected);
});

test('other organizers\' events never show in the section', function () {
    statusEvent('published', 24, 48, 51);

    actingAsSupabaseUser(makeProfile(['nama' => 'Orang Lain'], STATUS_BUYER_ID))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page->where('ongoingEvents', []));
});
