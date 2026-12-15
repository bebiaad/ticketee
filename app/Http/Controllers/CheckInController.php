<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Profile;
use App\Models\Ticket;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CheckInController extends Controller
{
    /**
     * Mark a ticket as checked in (writes tickets.check_in). Only the event
     * owner may check participants in, and only tickets of paid orders count.
     */
    public function store(Request $request): RedirectResponse
    {
        /** @var Profile $user */
        $user = $request->user();

        $data = $request->validate([
            'event' => ['required', 'uuid'],
            'code' => ['required', 'string', 'max:32'],
        ], [
            'code.required' => 'Masukkan kode tiket.',
        ]);

        $event = Event::query()->whereKey($data['event'])->first();

        // Closed (finished) events stay open for check-in: the scheduler may
        // close an event while participants are still arriving.
        if ($event === null || $event->owner_id !== $user->id || $event->status === 'draft') {
            throw ValidationException::withMessages([
                'code' => 'Check-in tidak tersedia untuk event ini.',
            ]);
        }

        $code = strtoupper(trim($data['code']));

        $ticket = DB::transaction(function () use ($event, $code, $user) {
            /** @var Ticket|null $ticket */
            $ticket = Ticket::query()
                ->where('event_id', $event->id)
                ->where('ticket_code', $code)
                ->whereHas('order', fn ($query) => $query->where('status', OrderStatus::Paid))
                ->lockForUpdate()
                ->first();

            if ($ticket === null) {
                throw ValidationException::withMessages([
                    'code' => 'Kode tiket tidak ditemukan untuk event ini.',
                ]);
            }

            if ($ticket->check_in !== null) {
                throw ValidationException::withMessages([
                    'code' => 'Tiket ini sudah digunakan untuk check-in.',
                ]);
            }

            $ticket->update([
                'check_in' => [
                    'at' => now()->toIso8601String(),
                    'by' => $user->id,
                    'by_name' => $user->nama(),
                ],
            ]);

            return $ticket;
        });

        return back()->with('checkIn', [
            'name' => $ticket->peserta['nama'] ?? '',
            'code' => $ticket->ticket_code,
            'time' => $ticket->check_in['at'],
        ]);
    }
}
