import { Link } from '@inertiajs/react';
import { show as eventShow } from '@/routes/events';
import {
    formatPrice,
    getCategoryAccent,
    getEventSchedule,
    getRemaining,
    getRemainingTone,
} from '@/lib/event';

export default function EventCard({
    event,
    truncateTitle = true,
    freeUnit = 'tempat',
}) {
    const accent = getCategoryAccent(event.kategori_event);
    const { day, month, weekday, time } = getEventSchedule(event.start_at);
    const remaining = getRemaining(event);
    const remainingUnit = event.harga_tiket === 0 ? freeUnit : 'tiket';

    return (
        <Link
            href={eventShow(event.id)}
            className="group block min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        >
            <div
                className="relative h-48 overflow-hidden"
                style={{ backgroundColor: accent }}
            >
                <img
                    src={event.img_poster}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                />

                <div className="absolute inset-0 bg-gradient-to-b from-black/25 to-transparent" />

                <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-5">
                    <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                        {event.kategori_event}
                    </span>

                    <span className="flex w-10 shrink-0 flex-col items-center rounded-lg bg-white py-1.5 leading-none shadow-sm">
                        <span className="text-lg font-bold text-slate-900">
                            {day}
                        </span>
                        <span className="mt-1 text-[10px] font-semibold tracking-wide text-slate-500">
                            {month}
                        </span>
                    </span>
                </div>
            </div>

            <div className="p-5">
                <h4
                    className={`${truncateTitle ? 'truncate' : 'line-clamp-2'} text-base leading-snug font-semibold text-slate-900`}
                    title={event.nama_event}
                >
                    {event.nama_event}
                </h4>
                <p className="mt-1 text-xs font-medium text-slate-500">
                    {event.organisasi}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    {weekday}, {time} · {event.lokasi}
                </p>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <span className="text-base font-bold text-slate-900">
                        {formatPrice(event.harga_tiket)}
                    </span>
                    <span
                        className={`text-xs font-medium ${getRemainingTone(remaining)}`}
                    >
                        Sisa {remaining} {remainingUnit}
                    </span>
                </div>
            </div>
        </Link>
    );
}
