<?php

namespace App\Services\Dashboard;

use App\Enums\OrderStatus;
use App\Models\Event;
use App\Models\Order;
use App\Models\Profile;
use App\Models\Ticket;
use App\Services\Orders\EventTicketAvailability;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Reads the signed-in user's orders, tickets and check-ins from Supabase
 * for the React pages (these used to live in localStorage / demo JSON).
 */
class UserTicketData
{
    private const ACTIVITY_LIMIT = 5;

    /**
     * Every order the user placed, newest first, with its tickets.
     *
     * @return list<array<string, mixed>>
     */
    public function orders(Profile $user): array
    {
        return $this->toList(
            Order::query()
                ->with('tickets')
                ->where('user_id', $user->id)
                ->latest()
                ->get()
                ->map(fn (Order $order) => $order->toFrontend()),
        );
    }

    /**
     * Valid (paid) tickets for the events the user organizes, with check-in state.
     *
     * @return list<array<string, mixed>>
     */
    public function organizerTickets(Profile $user): array
    {
        $eventIds = $this->ownedEventIds($user);

        if ($eventIds === []) {
            return [];
        }

        return $this->toList(
            $this->paidTicketsQuery()
                ->with('order')
                ->whereIn('event_id', $eventIds)
                ->orderBy('created_at')
                ->get()
                ->map(fn (Ticket $ticket) => [
                    'kode_tiket' => $ticket->ticket_code,
                    'id_event' => $ticket->event_id,
                    'nama_peserta' => $ticket->peserta['nama'] ?? '',
                    'email_peserta' => $ticket->peserta['email'] ?? '',
                    'status_etiket' => ($ticket->email_status['is_sent'] ?? false) ? 'terkirim' : 'belum terkirim',
                    'dibeli_pada' => ($ticket->order?->paid_at ?? $ticket->created_at)?->toIso8601String(),
                    'check_in' => $ticket->check_in === null ? null : [
                        'at' => $ticket->check_in['at'] ?? null,
                        'by_name' => $ticket->check_in['by_name'] ?? '',
                    ],
                ]),
        );
    }

    /**
     * The dashboard's "Event yang Sedang Berlangsung": the user's events that
     * are not "Selesai" (Event::displayStatus()), ongoing ones first, then by
     * nearest start_at. Finished events stay in `events` for the statistics
     * and the Event Saya page.
     *
     * @return list<array<string, mixed>>
     */
    public function ongoingEvents(Profile $user): array
    {
        $events = Event::query()
            ->where('owner_id', $user->id)
            ->notFinished()
            ->orderBy('start_at')
            ->get();
        $eventIds = [];
        foreach ($events as $event) {
            $eventIds[] = $event->id;
        }
        $held = EventTicketAvailability::heldSeatsByEvent($eventIds);

        return $this->toList(
            $events
                ->sortBy([
                    fn (Event $a, Event $b) => ($a->displayStatus() === Event::DISPLAY_ONGOING ? 0 : 1)
                        <=> ($b->displayStatus() === Event::DISPLAY_ONGOING ? 0 : 1),
                    fn (Event $a, Event $b) => $a->start_at <=> $b->start_at,
                ])
                ->map(fn (Event $event) => $event->toFrontend($held[$event->id] ?? 0)),
        );
    }

    /**
     * Every ticket of one event the user organizes, whatever its order status,
     * for the "Kelola Event" table. Codes of unpaid orders stay hidden.
     *
     * @return list<array<string, mixed>>
     */
    public function eventParticipants(Profile $user, string $eventId): array
    {
        if (! Str::isUuid($eventId) || ! Event::query()->whereKey($eventId)->where('owner_id', $user->id)->exists()) {
            return [];
        }

        return $this->toList(
            Ticket::query()
                ->with('order')
                ->where('event_id', $eventId)
                ->whereHas('order')
                ->orderBy('created_at')
                ->get()
                ->map(function (Ticket $ticket) {
                    $order = $ticket->order;
                    $isPaid = $order->status === OrderStatus::Paid;
                    $orderStatus = $order->isExpired() ? 'gagal' : $order->status->uiLabel();

                    return [
                        'id_tiket' => $ticket->id,
                        'kode_tiket' => $isPaid ? $ticket->ticket_code : null,
                        'id_event' => $ticket->event_id,
                        'nama_peserta' => $ticket->peserta['nama'] ?? '',
                        'email_peserta' => $ticket->peserta['email'] ?? '',
                        'no_pesanan' => $order->invoice_number,
                        'status_pesanan' => $orderStatus,
                        'status_etiket' => match (true) {
                            $isPaid => ($ticket->email_status['is_sent'] ?? false) ? 'terkirim' : 'belum terkirim',
                            $orderStatus === 'pending' => 'menunggu pembayaran',
                            default => 'pesanan gagal',
                        },
                        'check_in' => $ticket->check_in === null ? null : [
                            'at' => $ticket->check_in['at'] ?? null,
                            'by_name' => $ticket->check_in['by_name'] ?? '',
                        ],
                    ];
                }),
        );
    }

    /**
     * Recent activity as participant (orders, own check-ins) and as organizer
     * (tickets sold, participants checked in, events created), newest first.
     *
     * @return list<array<string, mixed>>
     */
    public function activities(Profile $user): array
    {
        $ownedEvents = Event::query()->where('owner_id', $user->id)->get()->keyBy('id');
        $eventNames = $ownedEvents->map(fn (Event $event) => $event->detail['nama_event'] ?? '');

        $activities = collect();

        // As participant: own orders.
        Order::query()
            ->where('user_id', $user->id)
            ->latest()
            ->limit(self::ACTIVITY_LIMIT)
            ->get()
            ->each(function (Order $order) use ($activities) {
                [$keterangan, $tone] = match (true) {
                    $order->status === OrderStatus::Paid => [$order->total_harga === 0 ? 'Gratis' : 'Lunas', 'positive'],
                    $order->isExpired() => ['Kedaluwarsa', 'neutral'],
                    $order->status === OrderStatus::Pending => ['Menunggu pembayaran', 'neutral'],
                    default => ['Dibatalkan', 'neutral'],
                };

                $activities->push($this->activity(
                    $order->paid_at ?? $order->created_at,
                    'Pesan tiket',
                    $order->jumlah_tiket.' tiket',
                    $order->event_id,
                    $order->event_snapshot['nama_event'] ?? '',
                    'Peserta',
                    $keterangan,
                    $tone,
                ));
            });

        // As participant: check-ins of tickets the user bought.
        $this->checkedInTickets(Ticket::query()->whereHas('order', fn ($q) => $q->where('user_id', $user->id)))
            ->each(fn (Ticket $ticket) => $activities->push($this->activity(
                $ticket->check_in['at'],
                'Check-in',
                $ticket->peserta['nama'] ?? '',
                $ticket->event_id,
                $ticket->order?->event_snapshot['nama_event'] ?? '',
                'Peserta',
                'Hadir',
                'positive',
            )));

        if ($ownedEvents->isNotEmpty()) {
            $ownedIds = $ownedEvents->keys()->all();

            // As organizer: tickets sold.
            Order::query()
                ->whereIn('event_id', $ownedIds)
                ->where('status', OrderStatus::Paid)
                ->latest('paid_at')
                ->limit(self::ACTIVITY_LIMIT)
                ->get()
                ->each(fn (Order $order) => $activities->push($this->activity(
                    $order->paid_at ?? $order->created_at,
                    'Tiket terjual',
                    $order->jumlah_tiket.' tiket',
                    $order->event_id,
                    $eventNames[$order->event_id] ?? '',
                    'Panitia',
                    $order->total_harga === 0 ? 'Gratis' : '+Rp'.number_format($order->total_harga, 0, ',', '.'),
                    'positive',
                )));

            // As organizer: participants checked in.
            $this->checkedInTickets(Ticket::query()->whereIn('event_id', $ownedIds))
                ->each(fn (Ticket $ticket) => $activities->push($this->activity(
                    $ticket->check_in['at'],
                    'Check-in peserta',
                    $ticket->peserta['nama'] ?? '',
                    $ticket->event_id,
                    $eventNames[$ticket->event_id] ?? '',
                    'Panitia',
                    'Hadir',
                    'positive',
                )));

            // As organizer: events created.
            $ownedEvents
                ->sortByDesc('created_at')
                ->take(self::ACTIVITY_LIMIT)
                ->each(fn (Event $event) => $activities->push($this->activity(
                    $event->created_at,
                    'Membuat event',
                    null,
                    $event->id,
                    $eventNames[$event->id] ?? '',
                    'Panitia',
                    $event->displayStatus(),
                    'neutral',
                )));
        }

        return $this->toList(
            $activities
                ->filter(fn (array $activity) => $activity['time'] !== null)
                ->sortByDesc('time')
                ->take(self::ACTIVITY_LIMIT),
        );
    }

    /** @return list<string> */
    private function ownedEventIds(Profile $user): array
    {
        $ids = [];
        foreach (Event::query()->where('owner_id', $user->id)->pluck('id') as $id) {
            $ids[] = (string) $id;
        }

        return $ids;
    }

    /**
     * @template T
     *
     * @param  iterable<T>  $items
     * @return list<T>
     */
    private function toList(iterable $items): array
    {
        $list = [];
        foreach ($items as $item) {
            $list[] = $item;
        }

        return $list;
    }

    /** @return Builder<Ticket> */
    private function paidTicketsQuery()
    {
        return Ticket::query()->whereHas('order', fn ($query) => $query->where('status', OrderStatus::Paid));
    }

    /**
     * @param  Builder<Ticket>  $query
     * @return Collection<int, Ticket>
     */
    private function checkedInTickets($query): Collection
    {
        // check_in is jsonb; sorting happens in PHP to stay database-agnostic.
        return $query
            ->with('order')
            ->whereNotNull('check_in')
            ->latest('updated_at')
            ->limit(self::ACTIVITY_LIMIT)
            ->get()
            ->toBase();
    }

    /**
     * @return array<string, mixed>
     */
    private function activity(
        Carbon|string|null $time,
        string $aktivitas,
        ?string $detail,
        string $eventId,
        string $eventName,
        string $sebagai,
        string $keterangan,
        string $tone,
    ): array {
        return [
            'time' => $time === null ? null : Carbon::parse($time)->utc()->toIso8601String(),
            'aktivitas' => $aktivitas,
            'detail' => $detail,
            'id_event' => $eventId,
            'nama_event' => $eventName,
            'sebagai' => $sebagai,
            'keterangan' => $keterangan,
            'tone' => $tone,
        ];
    }
}
