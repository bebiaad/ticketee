<?php

use App\Enums\OrderStatus;
use App\Mail\ETicketMail;
use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Models\Ticket;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;

const ORGANIZER_RESEND_BUYER_ID = '44444444-5555-6666-7777-888888888888';
const OTHER_ORGANIZER_ID = '99999999-8888-7777-6666-555555555555';

beforeEach(function () {
    fakeSupabaseConfig();
    Http::fake();
    Mail::fake();
});

/** An event owned by USER_ID with one order of two participants (buyer is someone else). */
function organizerOrder(OrderStatus $status = OrderStatus::Paid): Order
{
    $organizer = Profile::find(USER_ID) ?? makeProfile();
    $event = Event::create([
        'owner_id' => $organizer->id,
        'status' => 'published',
        'detail' => ['nama_event' => 'Konser Kampus', 'lokasi' => 'Aula Utama'],
        'start_at' => now()->addDays(3),
        'end_at' => now()->addDays(3)->addHours(3),
        'registration_close_at' => now()->addDays(2),
        'harga_tiket' => 25000,
        'quota_tiket' => 10,
    ]);
    $order = Order::factory()->create([
        'user_id' => ORGANIZER_RESEND_BUYER_ID,
        'event_id' => $event->id,
        'event_snapshot' => $event->snapshot(),
        'status' => $status,
        'paid_at' => $status === OrderStatus::Paid ? now() : null,
        'jumlah_tiket' => 2,
    ]);

    foreach ([['Budi', 'budi@pembeli.test', 'TKT-AAAA-AAA'], ['Sari', 'sari@peserta.test', 'TKT-BBBB-BBB']] as [$nama, $email, $code]) {
        $order->tickets()->create([
            'event_id' => $event->id,
            'ticket_code' => $code,
            'peserta' => ['nama' => $nama, 'email' => $email],
        ]);
    }

    return $order;
}

function sariTicket(Order $order): Ticket
{
    return $order->tickets()->where('ticket_code', 'TKT-BBBB-BBB')->sole();
}

function resendAs(Profile $profile, Ticket $ticket)
{
    return actingAsSupabaseUser($profile)
        ->from(route('events.manage', $ticket->event_id))
        ->post(route('events.tickets.resend', ['event' => $ticket->event_id, 'ticket' => $ticket->id]));
}

test('the event organizer can resend one e-ticket to its participant', function () {
    $order = organizerOrder();
    $ticket = sariTicket($order);

    resendAs(Profile::find(USER_ID), $ticket)
        ->assertRedirect(route('events.manage', $ticket->event_id))
        ->assertSessionHasNoErrors()
        ->assertSessionHas('status', 'E-tiket sudah dikirim ulang ke sari@peserta.test.');

    // Only that ticket, to the participant's email (not the buyer or organizer).
    Mail::assertSent(ETicketMail::class, 1);
    Mail::assertSent(ETicketMail::class, fn (ETicketMail $mail) => $mail->hasTo('sari@peserta.test')
        && $mail->ticket->is($ticket));

    expect($ticket->fresh()->email_status['is_sent'])->toBeTrue()
        ->and($order->tickets()->where('ticket_code', 'TKT-AAAA-AAA')->sole()->email_status['is_sent'])->toBeFalse();
});

test('organizers of another event are refused with 403', function () {
    $ticket = sariTicket(organizerOrder());
    $otherOrganizer = makeProfile(['nama' => 'Panitia Lain'], OTHER_ORGANIZER_ID);

    resendAs($otherOrganizer, $ticket)->assertForbidden();

    Mail::assertNothingSent();
});

test('e-tickets of unpaid orders cannot be resent', function (OrderStatus $status) {
    $ticket = sariTicket(organizerOrder($status));

    resendAs(Profile::find(USER_ID), $ticket)->assertSessionHasErrors('order');

    Mail::assertNothingSent();
    expect($ticket->fresh()->email_status['is_sent'])->toBeFalse();
})->with([OrderStatus::Pending, OrderStatus::Failed]);

test('a ticket of another event cannot be resent through this event', function () {
    $ticket = sariTicket(organizerOrder());
    $otherEvent = $ticket->event->replicate();
    $otherEvent->save();

    actingAsSupabaseUser(Profile::find(USER_ID))
        ->post(route('events.tickets.resend', ['event' => $otherEvent->id, 'ticket' => $ticket->id]))
        ->assertNotFound();

    Mail::assertNothingSent();
});

test('each ticket can be resent at most once per minute', function () {
    $order = organizerOrder();
    $ticket = sariTicket($order);
    $organizer = Profile::find(USER_ID);

    resendAs($organizer, $ticket)->assertSessionHasNoErrors();
    resendAs($organizer, $ticket)->assertSessionHasErrors('ticket');
    Mail::assertSent(ETicketMail::class, 1);

    // Another ticket of the same order is not blocked.
    resendAs($organizer, $order->tickets()->where('ticket_code', 'TKT-AAAA-AAA')->sole())->assertSessionHasNoErrors();
    Mail::assertSent(ETicketMail::class, 2);

    $this->travel(61)->seconds();

    resendAs($organizer, $ticket)->assertSessionHasNoErrors();
    Mail::assertSent(ETicketMail::class, 3);
});

test('a failing mail server is reported as a failed resend', function () {
    Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP down'));
    $ticket = sariTicket(organizerOrder());

    resendAs(Profile::find(USER_ID), $ticket)->assertSessionHasErrors('ticket');

    expect($ticket->fresh()->email_status['is_sent'])->toBeFalse();
});

test('the manage page lists every order of the event with its invoice number', function () {
    $paid = organizerOrder();
    $eventId = $paid->event_id;
    $this->travel(1)->seconds();
    $pending = Order::factory()->create([
        'user_id' => ORGANIZER_RESEND_BUYER_ID,
        'event_id' => $eventId,
        'jumlah_tiket' => 1,
    ]);
    $pending->tickets()->create([
        'event_id' => $eventId,
        'ticket_code' => 'TKT-CCCC-CCC',
        'peserta' => ['nama' => 'Dina', 'email' => 'dina@peserta.test'],
    ]);

    actingAsSupabaseUser(Profile::find(USER_ID))
        ->get(route('events.manage', $eventId))
        ->assertInertia(fn (Assert $page) => $page
            ->component('ManageEventPage')
            ->has('participants', 3)
            ->where('participants.0.no_pesanan', $paid->invoice_number)
            ->where('participants.0.status_pesanan', 'sukses')
            ->where('participants.2.no_pesanan', $pending->invoice_number)
            ->where('participants.2.status_pesanan', 'pending')
            ->where('participants.2.kode_tiket', null));

    actingAsSupabaseUser(makeProfile(['nama' => 'Panitia Lain'], OTHER_ORGANIZER_ID))
        ->get(route('events.manage', $eventId))
        ->assertInertia(fn (Assert $page) => $page->where('participants', []));
});
