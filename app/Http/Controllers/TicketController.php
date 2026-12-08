<?php

namespace App\Http\Controllers;

use App\Models\Ticket;
use App\Services\Orders\ResendOrderETickets;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class TicketController extends Controller
{
    /** Minimum wait between two resends by the same user. */
    public const RESEND_DECAY_SECONDS = 60;

    /**
     * "Kirim ulang e-tiket" from the ticket detail page: same logic as the
     * payment success page, limited to the buyer and to once per minute.
     */
    public function resend(Request $request, Ticket $ticket, ResendOrderETickets $resend): RedirectResponse
    {
        $order = $ticket->order;

        abort_unless($order !== null && $order->user_id === $request->user()?->getAuthIdentifier(), 403);

        $key = 'ticket-resend:'.$request->user()->getAuthIdentifier();

        if (RateLimiter::tooManyAttempts($key, 1)) {
            throw ValidationException::withMessages([
                'ticket' => 'Tunggu '.RateLimiter::availableIn($key).' detik sebelum mengirim ulang e-tiket lagi.',
            ]);
        }

        $message = $resend->handle($order);

        RateLimiter::hit($key, self::RESEND_DECAY_SECONDS);

        return back()->with('status', $message);
    }
}
