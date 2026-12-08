<?php

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Models\Ticket;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

const BUYER_ID = '22222222-3333-4444-5555-666666666666';

beforeEach(function () {
    fakeSupabaseConfig();
    Http::fake();
});

function flowEvent(array $overrides = []): Event
{
    return Event::create([
        'owner_id' => USER_ID,
        'status' => 'published',
        'detail' => ['nama_event' => 'Workshop Gratis', 'lokasi' => 'Aula'],
        'start_at' => now()->addDays(3),
        'end_at' => now()->addDays(3)->addHours(3),
        'registration_close_at' => now()->addDays(2),
        'harga_tiket' => 0,
        'quota_tiket' => 10,
        ...$overrides,
    ]);
}

function orderTickets(Event $event, int $count = 1): void
{
    actingAsSupabaseUser(makeProfile(['nama' => 'Budi'], BUYER_ID))
        ->post(route('events.checkout.store', $event), [
            'tickets' => array_fill(0, $count, ['name' => 'Budi', 'email' => 'budi@kampus.ac.id']),
        ]);
}

test('ordering saves the order and tickets and increments tiket_terjual', function () {
    makeProfile();
    $event = flowEvent();

    orderTickets($event, 2);

    $order = Order::query()->sole();

    expect($order->status)->toBe(OrderStatus::Paid)
        ->and($order->jumlah_tiket)->toBe(2)
        ->and($order->event_snapshot['nama_event'])->toBe('Workshop Gratis')
        ->and(Ticket::query()->where('order_id', $order->id)->count())->toBe(2)
        ->and($event->fresh()->tiket_terjual)->toBe(2);
});

test('events whose registration closed cannot be ordered', function () {
    makeProfile();
    $event = flowEvent(['registration_close_at' => now()->subHour()]);

    orderTickets($event);

    expect(Order::count())->toBe(0)
        ->and($event->fresh()->tiket_terjual)->toBe(0);
});

test('finished events cannot be ordered', function () {
    makeProfile();
    $event = flowEvent([
        'start_at' => now()->subDays(2),
        'end_at' => now()->subDay(),
        'registration_close_at' => now()->subDays(3),
    ]);

    actingAsSupabaseUser(makeProfile(['nama' => 'Budi'], BUYER_ID))
        ->post(route('events.checkout.store', $event), [
            'tickets' => [['name' => 'Budi', 'email' => 'budi@kampus.ac.id']],
        ])
        ->assertSessionHasErrors(['event' => 'Event sudah selesai.']);

    expect(Order::count())->toBe(0);
});

test('the organizer checks a participant in once and it is saved to tickets.check_in', function () {
    $organizer = makeProfile();
    $event = flowEvent();
    orderTickets($event);
    $code = Ticket::query()->sole()->ticket_code;

    actingAsSupabaseUser($organizer)
        ->post(route('check-ins.store'), ['event' => $event->id, 'code' => strtolower($code)])
        ->assertSessionHasNoErrors()
        ->assertSessionHas('checkIn.code', $code);

    $ticket = Ticket::query()->sole();
    expect($ticket->check_in['by'])->toBe(USER_ID)
        ->and($ticket->check_in['at'])->not->toBeNull();

    actingAsSupabaseUser($organizer)
        ->post(route('check-ins.store'), ['event' => $event->id, 'code' => $code])
        ->assertSessionHasErrors(['code' => 'Tiket ini sudah digunakan untuk check-in.']);
});

test('only the organizer can check in, and unpaid tickets are rejected', function () {
    $organizer = makeProfile();
    $event = flowEvent();
    $order = Order::factory()->create(['user_id' => BUYER_ID, 'event_id' => $event->id]);
    $order->tickets()->create([
        'event_id' => $event->id,
        'ticket_code' => 'TKT-UNPAID-A',
        'peserta' => ['nama' => 'Budi', 'email' => 'budi@kampus.ac.id'],
    ]);

    actingAsSupabaseUser($organizer)
        ->post(route('check-ins.store'), ['event' => $event->id, 'code' => 'TKT-UNPAID-A'])
        ->assertSessionHasErrors(['code' => 'Kode tiket tidak ditemukan untuk event ini.']);

    actingAsSupabaseUser(makeProfile(['nama' => 'Budi'], BUYER_ID))
        ->post(route('check-ins.store'), ['event' => $event->id, 'code' => 'TKT-UNPAID-A'])
        ->assertSessionHasErrors(['code' => 'Check-in tidak tersedia untuk event ini.']);

    expect(Ticket::query()->sole()->check_in)->toBeNull();
});

test('shared props expose the buyer orders and the organizer participants', function () {
    $organizer = makeProfile();
    $event = flowEvent();
    orderTickets($event, 2);
    $code = Ticket::query()->orderBy('ticket_code')->first()->ticket_code;
    $this->travel(5)->minutes();
    actingAsSupabaseUser($organizer)
        ->post(route('check-ins.store'), ['event' => $event->id, 'code' => $code]);

    actingAsSupabaseUser(Profile::findOrFail(BUYER_ID))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('myOrders', 1)
            ->where('myOrders.0.status', 'sukses')
            ->has('myOrders.0.tickets', 2)
            ->where('organizerTickets', [])
            ->where('events.0.tiket_terjual', 2)
            ->where('events.0.sisa_tiket', 8)
            ->where('activities.0.aktivitas', 'Check-in')
        );

    actingAsSupabaseUser($organizer)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('organizerTickets', 2)
            ->where('organizerTickets.0.kode_tiket', $code)
            ->whereNot('organizerTickets.0.check_in', null)
            ->where('activities.0.aktivitas', 'Check-in peserta')
            ->where('activities.0.sebagai', 'Panitia')
        );
});

test('pending orders hold seats in sisa_tiket', function () {
    makeProfile();
    $event = flowEvent(['harga_tiket' => 25000]);
    Order::factory()->create([
        'user_id' => USER_ID,
        'event_id' => $event->id,
        'jumlah_tiket' => 3,
        'total_harga' => 75000,
    ]);

    $this->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('events.0.tiket_terjual', 0)
            ->where('events.0.sisa_tiket', 7)
        );
});
