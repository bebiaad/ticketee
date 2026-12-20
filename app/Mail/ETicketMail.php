<?php

namespace App\Mail;

use App\Models\Event;
use App\Models\Order;
use App\Models\Ticket;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Carbon;

/** One e-ticket, sent to the participant named on it. */
class ETicketMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly Ticket $ticket,
        public readonly Order $order,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'E-tiket: '.$this->eventName().' ('.$this->ticket->ticket_code.')',
        );
    }

    public function content(): Content
    {
        $snapshot = $this->order->event_snapshot ?? [];
        $start = $this->witaTime($snapshot['start_at'] ?? null);
        $end = $this->witaTime($snapshot['end_at'] ?? null);

        return new Content(
            view: 'mail.e-ticket',
            with: [
                'namaPeserta' => $this->ticket->peserta['nama'] ?? '',
                'kodeTiket' => $this->ticket->ticket_code,
                'namaEvent' => $this->eventName(),
                'organisasi' => $snapshot['organisasi'] ?? '',
                'lokasi' => $snapshot['lokasi'] ?? '',
                'tanggal' => $start?->translatedFormat('l, j F Y'),
                'jam' => $start && $end
                    ? $start->format('H.i').' – '
                        .($start->isSameDay($end) ? '' : $end->translatedFormat('j F Y').', ')
                        .$end->format('H.i').' WITA'
                    : null,
                'invoice' => $this->order->invoice_number,
                'eventUrl' => route('events.show', $this->order->event_id),
            ],
        );
    }

    private function eventName(): string
    {
        return (string) ($this->order->event_snapshot['nama_event'] ?? 'Event');
    }

    private function witaTime(mixed $value): ?Carbon
    {
        if (! is_string($value) || $value === '') {
            return null;
        }

        $time = Carbon::parse($value)->setTimezone(Event::TIMEZONE);
        $time->locale('id');

        return $time;
    }
}
