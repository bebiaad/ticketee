import { Link } from '@inertiajs/react';
import { useState } from 'react';
import OrganizerLayout, {
    organizerAction,
    organizerPanel,
    organizerPrimary,
} from '@/components/OrganizerLayout';
import { downloadEventCalendar } from '@/lib/calendar';
import { getTickets, getTicketStatus } from '@/lib/dashboard';
import { formatLongDate, formatPrice, formatTimeRange } from '@/lib/event';
import { getOrderHistory } from '@/lib/order';
import { useResendETickets } from '@/lib/resend-e-tickets';
import { index, resend as resendTicket, show } from '@/routes/tickets';

// Mirrors TicketController::RESEND_DECAY_SECONDS.
const RESEND_COOLDOWN_SECONDS = 60;

export default function TicketDetailPage({ ticketCode }) {
    return (
        <OrganizerLayout title="Detail Tiket" url={show(ticketCode).url}>
            {(user) => {
                const tickets = getTickets(user.id);
                const ticket = tickets.find(
                    (item) => item.kode_tiket === ticketCode,
                );
                return ticket ? (
                    <TicketDetail
                        key={ticketCode}
                        ticket={ticket}
                        userId={user.id}
                    />
                ) : (
                    <div className={organizerPanel}>
                        <p role="alert">
                            Tiket ini tidak tersedia untuk akunmu.
                        </p>
                        <Link
                            href={index()}
                            className="mt-3 inline-block text-blue-700"
                        >
                            Kembali ke Tiket Saya
                        </Link>
                    </div>
                );
            }}
        </OrganizerLayout>
    );
}

function TicketDetail({ ticket, userId }) {
    const [copied, setCopied] = useState('');
    const { event } = ticket;
    const order = getOrderHistory(userId).find((item) =>
        item.tickets?.some((entry) => entry.code === ticket.kode_tiket),
    );
    const status = getTicketStatus(ticket);
    // Only the buyer of a successful (paid) order may resend its e-tickets.
    const canResend = order?.id_user === userId && order?.status === 'sukses';
    const {
        resend,
        status: resendStatus,
        isResending,
        cooldown,
    } = useResendETickets({ cooldownSeconds: RESEND_COOLDOWN_SECONDS });

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(ticket.kode_tiket);
            setCopied('Kode tiket disalin.');
        } catch {
            setCopied('Pilih dan salin kode tiket di atas.');
        }
    }

    return (
        <div className="space-y-5">
            <p className="text-sm print:hidden">
                <Link href={index()} className="text-blue-700">
                    Tiket Saya
                </Link>{' '}
                / {ticket.kode_tiket}
            </p>
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(230px,31%)]">
                <div className="min-w-0 space-y-5">
                    <article className="grid overflow-hidden rounded-[14px] border border-[#E4E7EC] bg-white sm:grid-cols-[minmax(0,1fr)_minmax(180px,38%)]">
                        <div>
                            <header className="bg-[#008DFA] p-6 text-white">
                                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                                    <span className="rounded-full bg-white/20 px-2 py-1">
                                        {event.kategori_event}
                                    </span>
                                    <span className="rounded-full bg-white px-2 py-1 text-[#0061B8]">
                                        {status.label}
                                    </span>
                                </div>
                                <h1 className="mt-3 text-[26px] leading-tight font-bold">
                                    {event.nama_event}
                                </h1>
                                <p className="mt-3 text-sm">
                                    Diselenggarakan oleh {event.organisasi}
                                </p>
                            </header>
                            <dl className="grid gap-4 p-6 text-sm sm:grid-cols-2">
                                {[
                                    ['Tanggal', formatLongDate(event.start_at)],
                                    [
                                        'Waktu',
                                        formatTimeRange(
                                            event.start_at,
                                            event.end_at,
                                        ),
                                    ],
                                    ['Nama peserta', ticket.nama_peserta],
                                    ['Email peserta', ticket.email_peserta],
                                    ['Lokasi', event.lokasi],
                                ].map(([label, value]) => (
                                    <div
                                        className="min-w-0 break-words"
                                        key={label}
                                    >
                                        <dt className="text-slate-600">
                                            {label}
                                        </dt>
                                        <dd className="font-semibold">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                        <div className="flex flex-col items-center justify-center gap-3 border-t border-dashed border-slate-300 p-5 text-center sm:border-t-0 sm:border-l">
                            {ticket.kode_tiket === 'TKT-7Q2M-91XA' && (
                                <div className="rounded-xl border border-slate-200 p-3">
                                    <img
                                        src="/images/ticket-demo-qr.svg"
                                        alt="Ilustrasi QR demo"
                                        className="max-w-full"
                                    />
                                </div>
                            )}
                            <p className="font-bold">{ticket.kode_tiket}</p>
                            <p className="text-sm text-slate-600">
                                Tunjukkan kode ini ke panitia saat masuk. Kode
                                hanya bisa dipakai sekali.
                            </p>
                            <button
                                type="button"
                                onClick={copyCode}
                                className={organizerAction + ' print:hidden'}
                            >
                                Salin kode
                            </button>
                            {copied && (
                                <p role="status" className="text-sm">
                                    {copied}
                                </p>
                            )}
                        </div>
                    </article>
                    <div className="flex flex-wrap gap-3 print:hidden">
                        <button
                            className={organizerPrimary}
                            type="button"
                            onClick={() => window.print()}
                        >
                            Cetak e-tiket / Simpan PDF
                        </button>
                        <button
                            className={organizerAction}
                            type="button"
                            onClick={() => downloadEventCalendar(event)}
                        >
                            Tambah ke kalender
                        </button>
                    </div>
                    <section className={organizerPanel}>
                        <h2 className="font-bold">Tentang event</h2>
                        <p className="mt-2 text-sm text-slate-600">
                            {event.deskripsi_event}
                        </p>
                    </section>
                </div>
                <aside className={organizerPanel + ' space-y-3 text-sm'}>
                    <h2 className="font-bold">Detail pesanan</h2>
                    {order && (
                        <p className="flex justify-between gap-2">
                            <span>No. pesanan</span>
                            <strong>{order.id}</strong>
                        </p>
                    )}
                    <p className="flex justify-between gap-2">
                        <span>Harga tiket</span>
                        <strong>{formatPrice(event.harga_tiket)}</strong>
                    </p>
                    <p className="flex justify-between gap-2">
                        <span>E-tiket</span>
                        <strong className="capitalize">
                            {ticket.status_etiket}
                        </strong>
                    </p>
                    {canResend && (
                        <div className="space-y-2 print:hidden">
                            <button
                                type="button"
                                onClick={() =>
                                    resend(resendTicket(ticket.kode_tiket).url)
                                }
                                disabled={isResending || cooldown > 0}
                                aria-busy={isResending}
                                className={
                                    organizerAction +
                                    ' w-full disabled:cursor-not-allowed disabled:opacity-60'
                                }
                            >
                                {isResending
                                    ? 'Mengirim ulang...'
                                    : cooldown > 0
                                      ? `Kirim ulang lagi dalam ${cooldown} dtk`
                                      : 'Kirim ulang e-tiket'}
                            </button>
                            {resendStatus && (
                                <p
                                    role="status"
                                    className={`font-medium ${
                                        resendStatus.ok
                                            ? 'text-[#146C2E]'
                                            : 'text-red-700'
                                    }`}
                                >
                                    {resendStatus.message}
                                </p>
                            )}
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}
