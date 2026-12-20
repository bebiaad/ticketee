<?php

use App\Models\Event;
use App\Models\Order;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    fakeSupabaseConfig();
    Http::fake();
    $this->travelTo(Carbon::parse('2026-12-15 10:00:00'));
});

/** An event of USER_ID. Offsets are hours from "now" (2026-12-15 10:00). */
function listedEvent(string $name, string $status, int $registrationClose, int $start, int $end): Event
{
    return Event::create([
        'owner_id' => USER_ID,
        'status' => $status,
        'detail' => ['nama_event' => $name, 'kategori_event' => 'Seminar', 'lokasi' => 'Aula'],
        'registration_close_at' => now()->addHours($registrationClose),
        'start_at' => now()->addHours($start),
        'end_at' => now()->addHours($end),
        'harga_tiket' => 0,
        'quota_tiket' => 10,
    ]);
}

/** One event per situation, created out of order on purpose. */
function seedPublicList(): void
{
    listedEvent('Seminar Dibuka', 'published', 24, 48, 51);
    listedEvent('Seminar Lewat', 'published', -50, -48, -45);
    listedEvent('Seminar Berakhir Sekarang', 'published', -10, -3, 0);
    listedEvent('Seminar Closed', 'closed', -50, -48, -45);
    listedEvent('Seminar Closed Lebih Awal', 'closed', 24, 30, 33);
    listedEvent('Seminar Draft', 'draft', 24, 48, 51);
    listedEvent('Seminar Draft Lewat', 'draft', -50, -48, -45);
    listedEvent('Seminar Registrasi Ditutup', 'published', -1, 5, 8);
    listedEvent('Seminar Berlangsung', 'published', -5, -1, 2);
}

dataset('public lists', [
    'homepage' => ['home', []],
    'explore' => ['events.index', []],
    'search results' => ['events.index', ['q' => 'seminar', 'category' => 'Seminar']],
]);

test('public lists hold only listed events, ongoing first then nearest start_at', function (string $route, array $query) {
    seedPublicList();

    $this->get(route($route, $query))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('publicEvents', 4)
            ->where('publicEvents.0.nama_event', 'Seminar Berlangsung')
            ->where('publicEvents.0.display_status', 'Berlangsung')
            ->where('publicEvents.1.nama_event', 'Seminar Registrasi Ditutup')
            ->where('publicEvents.1.display_status', 'Registrasi ditutup')
            ->where('publicEvents.2.nama_event', 'Seminar Closed Lebih Awal')
            ->where('publicEvents.2.display_status', 'Published')
            ->where('publicEvents.3.nama_event', 'Seminar Dibuka')
            ->where('publicEvents.3.display_status', 'Published'));
})->with('public lists');

test('organizers do not see their own drafts or finished events in public lists', function (string $route, array $query) {
    seedPublicList();

    actingAsSupabaseUser(makeProfile())
        ->get(route($route, $query))
        ->assertInertia(fn (Assert $page) => $page->has('publicEvents', 4));
})->with('public lists');

test('an event leaves the public list once end_at passes, without the scheduler', function () {
    listedEvent('Seminar Berlangsung', 'published', -5, -1, 2);

    $this->get(route('events.index'))
        ->assertInertia(fn (Assert $page) => $page->has('publicEvents', 1));

    $this->travel(2)->hours();

    $this->get(route('events.index'))
        ->assertInertia(fn (Assert $page) => $page->where('publicEvents', []));
});

test('seats held by pending orders still count in the public list', function () {
    $event = listedEvent('Seminar Dibuka', 'published', 24, 48, 51);
    $order = Order::factory()->create([
        'event_id' => $event->id,
        'event_snapshot' => $event->snapshot(),
    ]);

    $this->get(route('events.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('publicEvents.0.sisa_tiket', 10 - $order->jumlah_tiket));
});

test('the page of a finished event still opens from a direct link', function (string $status) {
    $event = listedEvent('Seminar Lewat', $status, -50, -48, -45);
    $open = listedEvent('Seminar Dibuka', 'published', 24, 48, 51);

    $this->get(route('events.show', $event))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('EventDetailPage')
            ->where('event', $event->id)
            // The page reads the event from `events`; "Selesai" gives the
            // "Event sudah selesai" label and disables the order button.
            ->where('events.0.id', $event->id)
            ->where('events.0.display_status', 'Selesai')
            // "Event lainnya" is a public list too.
            ->has('publicEvents', 1)
            ->where('publicEvents.0.id', $open->id));
})->with(['published', 'closed']);

test('finished events stay available to the organizer in Event Saya and Kelola Event', function () {
    $event = listedEvent('Seminar Closed', 'closed', -50, -48, -45);
    $profile = makeProfile();

    foreach ([route('events.mine'), route('events.manage', $event)] as $url) {
        actingAsSupabaseUser($profile)
            ->get($url)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('events.0.id', $event->id)
                ->where('events.0.display_status', 'Selesai'));
    }
});
