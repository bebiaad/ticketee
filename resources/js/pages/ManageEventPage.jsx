import { Link } from '@inertiajs/react';
import { useState } from 'react';
import OrganizerLayout, {
    organizerAction,
    organizerPanel,
    organizerPrimary,
} from '@/components/OrganizerLayout';
import { getCheckIns, getParticipants } from '@/lib/check-in';
import { getOwnedEvents, formatEventDateRange } from '@/lib/dashboard';
import { formatPrice } from '@/lib/event';
import { checkIn, edit, manage, mine, show } from '@/routes/events';

export default function ManageEventPage({ eventId }) {
    return (
        <OrganizerLayout title="Kelola Event" url={manage(eventId).url}>
            {(user) => {
                const event = getOwnedEvents(user.id).find(
                    (item) => item.id === eventId,
                );
                return event ? (
                    <EventOverview key={eventId} event={event} />
                ) : (
                    <p role="alert">Event ini tidak tersedia untuk akunmu.</p>
                );
            }}
        </OrganizerLayout>
    );
}

function EventOverview({ event }) {
    const [search, setSearch] = useState('');
    const checked = getCheckIns().filter((entry) => entry.eventId === event.id);
    const participants = getParticipants(event.id);
    const query = search.trim().toLowerCase();
    const matches = participants.filter((ticket) =>
        [ticket.nama_peserta, ticket.email_peserta, ticket.kode_tiket].some(
            (value) => value.toLowerCase().includes(query),
        ),
    );

    function exportParticipants() {
        const cell = (value) => {
            const safe = /^[\s]*[=+@-]|^[\t\r]/.test(value)
                ? "'" + value
                : value;
            return '"' + safe.replaceAll('"', '""') + '"';
        };
        const csv = [
            ['Peserta', 'Email', 'Kode tiket'],
            ...matches.map((ticket) => [
                ticket.nama_peserta,
                ticket.email_peserta,
                ticket.kode_tiket,
            ]),
        ]
            .map((row) => row.map(cell).join(','))
            .join('\r\n');
        const url = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = 'peserta.csv';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return (
        <div className="space-y-6">
            <p className="text-sm">
                <Link href={mine()} className="text-blue-700">
                    Event Saya
                </Link>{' '}
                / {event.nama_event}
            </p>
            <section
                className={
                    organizerPanel + ' flex flex-wrap items-center gap-5'
                }
            >
                <img
                    src={event.img_poster}
                    alt=""
                    className="h-28 w-24 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-blue-700">
                        {event.status}
                    </p>
                    <h1 className="mt-1 text-2xl font-bold">
                        {event.nama_event}
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                        {event.organisasi} ·{' '}
                        {formatEventDateRange(event.start_at, event.end_at)} ·{' '}
                        {event.lokasi}
                    </p>
                </div>
                <div className="grid w-full gap-2 sm:w-auto">
                    <Link href={edit(event.id)} className={organizerAction}>
                        Edit event
                    </Link>
                    {event.status !== 'draft' && (
                        <Link href={show(event.id)} className={organizerAction}>
                            Lihat halaman publik
                        </Link>
                    )}
                    {event.status === 'published' && (
                        <Link
                            href={checkIn({ query: { event: event.id } })}
                            className={organizerPrimary}
                        >
                            Buka check-in
                        </Link>
                    )}
                </div>
            </section>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                    [
                        'Tiket terjual',
                        event.tiket_terjual + ' / ' + event.quota_tiket,
                    ],
                    [
                        'Pendapatan',
                        formatPrice(event.tiket_terjual * event.harga_tiket),
                    ],
                    ['Check-in', checked.length + ' / ' + event.tiket_terjual],
                    [
                        'Registrasi ditutup',
                        event.registration_close_at?.slice(0, 10) ||
                            'Belum ditentukan',
                    ],
                ].map(([label, value]) => (
                    <div key={label} className={organizerPanel}>
                        <p className="text-sm text-slate-600">{label}</p>
                        <p className="mt-1 font-bold">{value}</p>
                    </div>
                ))}
            </div>
            <section className={organizerPanel}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-bold">
                        Peserta ({participants.length})
                    </h2>
                    <div className="flex flex-wrap gap-2">
                        <input
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            type="search"
                            aria-label="Cari peserta"
                            placeholder="Cari nama, email, kode"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <button
                            type="button"
                            className={organizerAction}
                            onClick={exportParticipants}
                        >
                            Ekspor CSV
                        </button>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-sm">
                        <thead className="bg-slate-50">
                            <tr>
                                {[
                                    'Peserta',
                                    'Kode tiket',
                                    'E-tiket',
                                    'Check-in',
                                ].map((label) => (
                                    <th key={label} scope="col" className="p-3">
                                        {label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {matches.map((ticket) => (
                                <tr
                                    key={ticket.kode_tiket}
                                    className="border-b border-slate-100"
                                >
                                    <td className="p-3">
                                        <p className="font-semibold">
                                            {ticket.nama_peserta}
                                        </p>
                                        <p className="text-slate-600">
                                            {ticket.email_peserta}
                                        </p>
                                    </td>
                                    <td className="p-3">{ticket.kode_tiket}</td>
                                    <td className="p-3 capitalize">
                                        {ticket.status_etiket}
                                    </td>
                                    <td className="p-3">
                                        {checked.some(
                                            (entry) =>
                                                entry.code ===
                                                ticket.kode_tiket,
                                        )
                                            ? 'Hadir'
                                            : 'Belum'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {matches.length === 0 && (
                    <p className="py-5 text-sm text-slate-600">
                        Peserta tidak ditemukan.
                    </p>
                )}
            </section>
        </div>
    );
}
