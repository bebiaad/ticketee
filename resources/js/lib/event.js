import { remainingOrderQuota } from '@/lib/order';
import { getEvents } from '@/lib/organizer-events';
import homeData from '@/data/home.json';

const accentByCategory = Object.fromEntries(
    homeData.categories.map((category) => [category.name, category.accent]),
);

export function getPublishedEvents() {
    return getEvents().filter((event) => event.status === 'published');
}

export function getCategoryAccent(kategoriEvent) {
    return accentByCategory[kategoriEvent] ?? '#2F8BF5';
}

export function getRemaining(event) {
    return remainingOrderQuota(event);
}

export function isEventFinished(event, now = new Date()) {
    return now > new Date(event.end_at);
}

/** Mirrors Event::isOpenForOrders() on the server. */
export function isOrderingClosed(event, now = new Date()) {
    return (
        isEventFinished(event, now) ||
        now > new Date(event.registration_close_at)
    );
}

/** Mirrors Event::isDeletable() on the server. */
export function canDeleteEvent(event, now = new Date()) {
    return event.status === 'draft' || isEventFinished(event, now);
}

export function getRemainingTone(remaining) {
    if (remaining <= 15) {
        return 'text-red-500';
    }

    if (remaining <= 30) {
        return 'text-orange-500';
    }

    return 'text-slate-500';
}

export function formatPrice(hargaTiket) {
    if (hargaTiket === 0) {
        return 'Gratis';
    }

    return `Rp${hargaTiket.toLocaleString('id-ID')}`;
}

export function getEventSchedule(startAt) {
    const date = new Date(startAt);

    return {
        day: date.getDate().toString(),
        month: date.toLocaleString('id-ID', { month: 'short' }).toUpperCase(),
        weekday: date.toLocaleString('id-ID', { weekday: 'short' }),
        time: date.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
        }),
    };
}

export function formatShortSchedule(startAt) {
    const date = new Date(startAt);
    const weekday = date.toLocaleDateString('id-ID', { weekday: 'short' });
    const day = date.getDate();
    const month = date.toLocaleDateString('id-ID', { month: 'short' });
    const year = date.getFullYear();
    const time = date.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });

    return `${weekday}, ${day} ${month} ${year} · ${time} WITA`;
}

export function formatLongDate(startAt) {
    return new Date(startAt).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

export function formatTimeRange(startAt, endAt) {
    const start = new Date(startAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });
    const end = new Date(endAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });

    return `${start} - ${end} WITA`;
}

export function formatRegistrationClose(closeAt) {
    const date = new Date(closeAt);
    const day = date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
    const time = date.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });

    return `${day}, ${time}`;
}
