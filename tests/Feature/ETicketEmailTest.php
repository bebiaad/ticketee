<?php

use App\Enums\OrderStatus;
use App\Jobs\SendOrderETickets;
use App\Mail\ETicketMail;
use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Models\Ticket;
use App\Services\Orders\MarkOrderPaid;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

const ETICKET_BUYER_ID = '33333333-4444-5555-6666-777777777777';

beforeEach(function () {
    fakeSupabaseConfig();
    Http::fake();
    Mail::fake();
});

function eticketEvent(array $overrides = []): Event
{
    return Event::create([
        'owner_id' => USER_ID,
        'status' => 'published',
        'detail' => ['nama_event' => 'Konser Kampus', 'lokasi' => 'Aula Utama'],
        'start_at' => now()->addDays(3),
        'end_at' => now()->addDays(3)->addHours(3),
        'registration_close_at' => now()->addDays(2),
        'harga_tiket' => 0,
        'quota_tiket' => 10,
        ...$overrides,
    ]);
}

function eticketBuyer(): Profile
{
    return Profile::find(ETICKET_BUYER_ID) ?? makeProfile(['nama' => 'Budi'], ETICKET_BUYER_ID);
}

test('free orders email one e-ticket to each participant and mark them sent', function () {
    makeProfile();
    $event = eticketEvent();

    actingAsSupabaseUser(eticketBuyer())
        ->post(route('events.checkout.store', $event), [
            'tickets' => [
                ['name' => 'Budi', 'email' => 'budi@kampus.ac.id'],
                ['name' => 'Sari', 'email' => 'sari@kampus.ac.id'],
            ],
        ])
        ->assertRedirect();

    Mail::assertSent(ETicketMail::class, 2);
    Mail::assertSent(ETicketMail::class, fn (ETicketMail $mail) => $mail->hasTo('sari@kampus.ac.id')
        && $mail->ticket->peserta['nama'] === 'Sari');

    Ticket::all()->each(fn (Ticket $ticket) => expect($ticket->email_status['is_sent'])->toBeTrue()
        ->and($ticket->email_status['sent_at'])->not->toBeNull());

    expect(Order::query()->sole()->toFrontend()['tickets'][0]['status'])->toBe('E-tiket terkirim');
});

test('the e-ticket email shows the code and event details', function () {
    $event = eticketEvent();
    $order = Order::factory()->paid()->create([
        'event_id' => $event->id,
        'event_snapshot' => $event->snapshot(),
    ]);
    $ticket = $order->tickets()->create([
        'event_id' => $event->id,
        'ticket_code' => 'TKT-ABCD-EFA',
        'peserta' => ['nama' => 'Budi', 'email' => 'budi@kampus.ac.id'],
    ]);

    $mail = new ETicketMail($ticket, $order);

    $mail->assertHasSubject('E-tiket: Konser Kampus (TKT-ABCD-EFA)');
    $mail->assertSeeInHtml('TKT-ABCD-EFA');
    $mail->assertSeeInHtml('Konser Kampus');
    $mail->assertSeeInHtml('Aula Utama');
    $mail->assertSeeInHtml('Halo Budi');
});

test('paid orders are emailed only once DOKU confirms payment', function () {
    makeProfile();
    $event = eticketEvent(['harga_tiket' => 25000]);
    $order = Order::factory()->create([
        'user_id' => USER_ID,
        'event_id' => $event->id,
        'total_harga' => 25000,
    ]);
    $order->tickets()->create([
        'event_id' => $event->id,
        'ticket_code' => 'TKT-PAID-AAA',
        'peserta' => ['nama' => 'Budi', 'email' => 'budi@kampus.ac.id'],
    ]);

    (new SendOrderETickets($order->id))->handle();
    Mail::assertNothingSent();

    app(MarkOrderPaid::class)->handle($order);

    Mail::assertSent(ETicketMail::class, 1);
    expect(Ticket::query()->sole()->email_status['is_sent'])->toBeTrue();
});

test('a failing mail server does not undo the order and leaves the ticket unsent', function () {
    Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP down'));
    makeProfile();
    $event = eticketEvent();

    actingAsSupabaseUser(eticketBuyer())
        ->post(route('events.checkout.store', $event), [
            'tickets' => [['name' => 'Budi', 'email' => 'budi@kampus.ac.id']],
        ])
        ->assertRedirect();

    expect(Order::query()->sole()->status)->toBe(OrderStatus::Paid)
        ->and($event->fresh()->tiket_terjual)->toBe(1)
        ->and(Ticket::query()->sole()->email_status['is_sent'])->toBeFalse();
});

test('buyers can resend the e-tickets of their paid order', function () {
    makeProfile();
    $event = eticketEvent();
    actingAsSupabaseUser(eticketBuyer())
        ->post(route('events.checkout.store', $event), [
            'tickets' => [['name' => 'Budi', 'email' => 'budi@kampus.ac.id']],
        ]);
    $order = Order::query()->sole();

    actingAsSupabaseUser(eticketBuyer())
        ->post(route('orders.tickets.resend', $order))
        ->assertRedirect()
        ->assertSessionHas('status', 'E-tiket sudah dikirim ulang ke email peserta.');

    Mail::assertSent(ETicketMail::class, 2);
});

test('others cannot resend, and unpaid orders cannot be resent', function () {
    $owner = makeProfile();
    $event = eticketEvent(['harga_tiket' => 25000]);
    $order = Order::factory()->create(['user_id' => ETICKET_BUYER_ID, 'event_id' => $event->id]);

    actingAsSupabaseUser($owner)
        ->post(route('orders.tickets.resend', $order))
        ->assertNotFound();

    actingAsSupabaseUser(eticketBuyer())
        ->post(route('orders.tickets.resend', $order))
        ->assertSessionHasErrors('order');

    Mail::assertNothingSent();
});

/** Buys one free ticket as the e-ticket buyer and returns it (1 e-ticket mail sent). */
function boughtTicket(): Ticket
{
    makeProfile();
    $event = eticketEvent();

    actingAsSupabaseUser(eticketBuyer())
        ->post(route('events.checkout.store', $event), [
            'tickets' => [['name' => 'Budi', 'email' => 'budi@kampus.ac.id']],
        ]);

    return Ticket::query()->sole();
}

test('buyers can resend the e-ticket from the ticket detail page', function () {
    $ticket = boughtTicket();

    actingAsSupabaseUser(eticketBuyer())
        ->from(route('tickets.show', $ticket->ticket_code))
        ->post(route('tickets.resend', $ticket->ticket_code))
        ->assertRedirect(route('tickets.show', $ticket->ticket_code))
        ->assertSessionHasNoErrors()
        ->assertSessionHas('status', 'E-tiket sudah dikirim ulang ke email peserta.');

    Mail::assertSent(ETicketMail::class, 2);
});

test('others cannot resend an e-ticket from the ticket detail page', function () {
    $ticket = boughtTicket();
    $stranger = makeProfile(['nama' => 'Orang Lain'], '99999999-8888-7777-6666-555555555555');

    actingAsSupabaseUser($stranger)
        ->post(route('tickets.resend', $ticket->ticket_code))
        ->assertForbidden();

    Mail::assertSent(ETicketMail::class, 1);
});

test('guests must log in before resending an e-ticket', function () {
    $ticket = Ticket::factory()->create();

    $this->post(route('tickets.resend', $ticket->ticket_code))
        ->assertRedirect(route('login'));

    Mail::assertNothingSent();
});

test('unknown ticket codes cannot be resent', function () {
    actingAsSupabaseUser(eticketBuyer())
        ->post(route('tickets.resend', 'TKT-TIDAK-ADA'))
        ->assertNotFound();
});

test('resending from the ticket detail page is limited to once per minute', function () {
    $ticket = boughtTicket();
    $resend = fn () => actingAsSupabaseUser(eticketBuyer())
        ->from(route('tickets.show', $ticket->ticket_code))
        ->post(route('tickets.resend', $ticket->ticket_code));

    $resend()->assertSessionHasNoErrors();
    $resend()->assertSessionHasErrors('ticket');
    Mail::assertSent(ETicketMail::class, 2);

    $this->travel(61)->seconds();

    $resend()->assertSessionHasNoErrors();
    Mail::assertSent(ETicketMail::class, 3);
});

test('unpaid orders cannot be resent from the ticket detail page', function () {
    makeProfile();
    $event = eticketEvent(['harga_tiket' => 25000]);
    $order = Order::factory()->create(['user_id' => eticketBuyer()->id, 'event_id' => $event->id]);
    $ticket = Ticket::factory()->create(['order_id' => $order->id, 'event_id' => $event->id]);

    actingAsSupabaseUser(eticketBuyer())
        ->post(route('tickets.resend', $ticket->ticket_code))
        ->assertSessionHasErrors('order');

    Mail::assertNothingSent();
});
