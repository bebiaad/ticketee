import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import OrganizerLayout, {
    organizerPanel,
    organizerPrimary,
} from '@/components/OrganizerLayout';
import { getCheckIns, getParticipants } from '@/lib/check-in';
import { getOwnedEvents } from '@/lib/dashboard';
import { store as storeCheckIn } from '@/routes/check-ins';
import { checkIn, mine } from '@/routes/events';

export default function CheckInPage({ eventId }) {
    const route = checkIn({ query: eventId ? { event: eventId } : {} });
    return (
        <OrganizerLayout title="Check-in Peserta" url={route.url}>
            {(user) => (
                <CheckInForm
                    key={eventId ?? user.id}
                    user={user}
                    eventId={eventId}
                />
            )}
        </OrganizerLayout>
    );
}

function CheckInForm({ user, eventId }) {
    const [code, setCode] = useState('');
    const [feedback, setFeedback] = useState(null);
    const [processing, setProcessing] = useState(false);
    const { flash } = usePage().props;
    const events = getOwnedEvents(user.id).filter(
        // Closed (finished) events stay open for check-in.
        (event) => event.status !== 'draft',
    );
    const event = eventId
        ? events.find((item) => item.id === eventId)
        : events[0];
    const entries = event ? getCheckIns(event.id) : [];
    const total = event
        ? Math.max(event.tiket_terjual, getParticipants(event.id).length)
        : 0;

    function submit(e) {
        e.preventDefault();
        if (!event || !code.trim() || processing) return;
        // Saved in Supabase (tickets.check_in); the page reloads with the
        // updated participant list.
        router.post(
            storeCheckIn().url,
            { event: event.id, code: code.trim() },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: (page) => {
                    setFeedback({
                        message: 'Check-in berhasil',
                        entry: page.props.flash?.checkIn ?? flash?.checkIn,
                    });
                    setCode('');
                },
                onError: (errors) =>
                    setFeedback({
                        message:
                            errors.code ??
                            Object.values(errors)[0] ??
                            'Check-in gagal.',
                    }),
            },
        );
    }

    return (
        <div className="space-y-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Check-in Peserta</h1>
                    <p className="mt-1 text-sm text-slate-600">
                        Masukkan kode e-tiket. Setiap kode hanya bisa check-in
                        sekali.
                    </p>
                </div>
                <label className="grid max-w-full gap-1 text-sm">
                    Event
                    <select
                        className="max-w-full rounded-lg border border-slate-300 p-2"
                        value={event?.id ?? ''}
                        onChange={(e) =>
                            router.visit(
                                checkIn({ query: { event: e.target.value } }),
                            )
                        }
                    >
                        {!event && (
                            <option value="" disabled>
                                Pilih event
                            </option>
                        )}
                        {events.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.nama_event}
                            </option>
                        ))}
                    </select>
                </label>
            </header>
            {!event ? (
                <p role="alert">
                    Event tidak tersedia untuk check-in.{' '}
                    <Link href={mine()} className="text-blue-700">
                        Kembali ke Event Saya
                    </Link>
                </p>
            ) : (
                <>
                    <div className="grid gap-5 lg:grid-cols-2">
                        <form className={organizerPanel} onSubmit={submit}>
                            <div className="mb-4 grid min-h-40 place-items-center rounded-xl bg-[#0B2545] p-6 text-center text-sm text-white">
                                Masukkan kode yang tercantum di e-tiket peserta.
                            </div>
                            <label
                                className="text-sm font-medium"
                                htmlFor="ticket-code"
                            >
                                Kode tiket
                            </label>
                            <div className="mt-1 flex flex-wrap gap-2">
                                <input
                                    id="ticket-code"
                                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2"
                                    value={code}
                                    onChange={(e) => setCode(e.target.value)}
                                    placeholder="TKT-XXXX-XXXX"
                                    required
                                />
                                <button
                                    type="submit"
                                    className={organizerPrimary}
                                    disabled={processing}
                                >
                                    {processing ? 'Memproses...' : 'Check-in'}
                                </button>
                            </div>
                        </form>
                        <div className="space-y-4">
                            {feedback && (
                                <div
                                    role="status"
                                    className={
                                        organizerPanel +
                                        (feedback.entry
                                            ? ' text-green-800'
                                            : ' text-red-700')
                                    }
                                >
                                    <p className="font-bold">
                                        {feedback.message}
                                    </p>
                                    {feedback.entry && (
                                        <p>
                                            {feedback.entry.name} ·{' '}
                                            {feedback.entry.code}
                                        </p>
                                    )}
                                </div>
                            )}
                            <div className={organizerPanel}>
                                <p className="flex justify-between text-sm">
                                    <strong>Kehadiran</strong> {entries.length}{' '}
                                    / {total} peserta
                                </p>
                                <progress
                                    className="mt-2 w-full accent-[#006FD6]"
                                    max={Math.max(total, 1)}
                                    value={entries.length}
                                    aria-label="Kehadiran"
                                />
                            </div>
                        </div>
                    </div>
                    <section className={organizerPanel}>
                        <h2 className="mb-3 font-bold">Check-in terakhir</h2>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[490px] text-left text-sm">
                                <thead className="bg-slate-50">
                                    <tr>
                                        {[
                                            'Waktu',
                                            'Peserta',
                                            'Kode tiket',
                                            'Oleh',
                                        ].map((label) => (
                                            <th
                                                key={label}
                                                scope="col"
                                                className="p-3"
                                            >
                                                {label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {entries.slice(0, 5).map((entry) => (
                                        <tr
                                            key={entry.code}
                                            className="border-b border-slate-100"
                                        >
                                            <td className="p-3">
                                                {new Date(
                                                    entry.time,
                                                ).toLocaleTimeString('id-ID', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                    timeZone: 'Asia/Makassar',
                                                })}{' '}
                                                WITA
                                            </td>
                                            <td className="p-3">
                                                {entry.name}
                                            </td>
                                            <td className="p-3">
                                                {entry.code}
                                            </td>
                                            <td className="p-3">
                                                {entry.organizer}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {entries.length === 0 && (
                            <p className="pt-4 text-sm text-slate-600">
                                Belum ada peserta yang check-in.
                            </p>
                        )}
                    </section>
                </>
            )}
        </div>
    );
}
