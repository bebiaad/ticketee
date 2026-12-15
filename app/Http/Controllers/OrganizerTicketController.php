<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Ticket;
use App\Services\Orders\ResendOrderETickets;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class OrganizerTicketController extends Controller
{
    /** Minimum wait between two resends of the same ticket. */
    public const RESEND_DECAY_SECONDS = 60;

    /**
     * "Kirim ulang e-tiket" from the organizer's "Kelola Event" page: emails
     * one ticket again to its participant (peserta.email) using the same
     * logic as the buyer's resend button. Only the event's owner may do it.
     */
    public function resend(Request $request, Event $event, Ticket $ticket, ResendOrderETickets $resend): RedirectResponse
    {
        abort_unless($event->owner_id === $request->user()?->getAuthIdentifier(), 403);
        abort_unless($ticket->event_id === $event->id && $ticket->order !== null, 404);

        $key = 'organizer-ticket-resend:'.$ticket->id;

        if (RateLimiter::tooManyAttempts($key, 1)) {
            throw ValidationException::withMessages([
                'ticket' => 'Tunggu '.RateLimiter::availableIn($key).' detik sebelum mengirim ulang e-tiket ini lagi.',
            ]);
        }

        $message = $resend->handle($ticket->order, $ticket);

        RateLimiter::hit($key, self::RESEND_DECAY_SECONDS);

        return back()->with('status', $message);
    }
}
