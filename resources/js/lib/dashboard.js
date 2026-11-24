import { getIssuedTickets } from '@/lib/order';
import { getCheckIns } from '@/lib/check-in';
import dashboardData from '@/data/dashboard.json';
import { getEvents } from '@/lib/organizer-events';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDashboardTime(date) {
    return date
        .toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        })
        .replaceAll('.', ':');
}

export function getOwnedEvents(userId) {
    return getEvents()
        .filter((event) => event.id_user === userId)
        .sort(
            (first, second) =>
                new Date(first.start_at) - new Date(second.start_at),
        );
}

export function getTicketHoldings(userId, now = new Date()) {
    return dashboardData.ticketHoldings
        .filter((holding) => holding.id_user === userId)
        .map((holding) => ({
            ...holding,
            event: getEvents().find((event) => event.id === holding.id_event),
        }))
        .filter(
            (holding) => holding.event && new Date(holding.event.end_at) >= now,
        )
        .sort(
            (first, second) =>
                new Date(first.event.start_at) -
                new Date(second.event.start_at),
        );
}

export function getActivities(userId) {
    return dashboardData.activities
        .filter((activity) => activity.id_user === userId)
        .map((activity) => ({
            ...activity,
            event: getEvents().find((event) => event.id === activity.id_event),
        }))
        .filter((activity) => activity.event);
}

export function getCheckInCount(eventId) {
    return (
        (dashboardData.checkIns[eventId] ?? 0) +
        getCheckIns().filter((entry) => entry.eventId === eventId).length
    );
}

export function getActiveTicketCount(userId, now = new Date()) {
    return getTicketHoldings(userId, now).reduce(
        (total, holding) => total + holding.quantity,
        0,
    );
}

export function getCountdownLabel(startAt, endAt, now = new Date()) {
    const start = new Date(startAt);
    const end = new Date(endAt);
    const days = Math.ceil((startOfDay(start) - startOfDay(now)) / DAY_IN_MS);

    if (days > 0) {
        return `H-${days}`;
    }

    if (days === 0 && now <= end) {
        return 'Hari ini';
    }

    return 'Selesai';
}

export function getEventStatus(event, now = new Date()) {
    const start = new Date(event.start_at);
    const end = new Date(event.end_at);
    const registrationClose = new Date(event.registration_close_at);

    if (now >= start && now <= end) {
        return { label: 'Berlangsung', tone: 'green' };
    }

    if (now > end) {
        return { label: 'Selesai', tone: 'slate' };
    }

    if (now <= registrationClose) {
        return { label: 'Registrasi dibuka', tone: 'blue' };
    }

    return { label: 'Registrasi ditutup', tone: 'slate' };
}

export function getCheckInLabel(event, now = new Date()) {
    if (now < new Date(event.start_at)) {
        return 'Belum dimulai';
    }

    return `${getCheckInCount(event.id)} / ${event.tiket_terjual} hadir`;
}

export function formatDashboardSchedule(startAt) {
    const date = new Date(startAt);
    const weekday = date.toLocaleDateString('id-ID', { weekday: 'short' });
    const day = date.getDate();
    const month = date.toLocaleDateString('id-ID', { month: 'short' });
    const year = date.getFullYear();

    return `${weekday}, ${day} ${month} ${year} · ${formatDashboardTime(date)} WITA`;
}

export function getTickets(userId, now = new Date()) {
    return [...dashboardData.tickets, ...getIssuedTickets()]
        .filter((ticket) => ticket.id_user === userId)
        .map((ticket) => ({
            ...ticket,
            event: getEvents().find((event) => event.id === ticket.id_event),
        }))
        .filter((ticket) => ticket.event)
        .sort((first, second) => {
            const firstIsUpcoming = getTicketTab(first, now) === 'upcoming';
            const secondIsUpcoming = getTicketTab(second, now) === 'upcoming';

            if (firstIsUpcoming !== secondIsUpcoming) {
                return firstIsUpcoming ? -1 : 1;
            }

            const difference =
                new Date(first.event.start_at) -
                new Date(second.event.start_at);

            return firstIsUpcoming ? difference : -difference;
        });
}

export function getTicketTab(ticket, now = new Date()) {
    return new Date(ticket.event.end_at) >= now ? 'upcoming' : 'past';
}

export function getTicketStatus(ticket, now = new Date()) {
    const start = new Date(ticket.event.start_at);
    const end = new Date(ticket.event.end_at);

    if (now > end) {
        return { label: 'Selesai', tone: 'slate' };
    }

    if (now >= start) {
        return { label: 'Berlangsung', tone: 'green' };
    }

    return { label: 'Aktif', tone: 'blue' };
}

export function formatTicketSchedule(startAt) {
    const date = new Date(startAt);
    const day = date.getDate();
    const month = date.toLocaleDateString('id-ID', { month: 'short' });
    const year = date.getFullYear();

    return `${day} ${month} ${year}, ${formatDashboardTime(date).replace(':', '.')}`;
}

export function formatEventDateRange(startAt, endAt) {
    if (!startAt || !endAt) {
        return 'Jadwal belum ditentukan';
    }

    const start = new Date(startAt);
    const end = new Date(endAt);
    const startMonth = start.toLocaleDateString('id-ID', { month: 'short' });
    const endMonth = end.toLocaleDateString('id-ID', { month: 'short' });

    if (start.toDateString() === end.toDateString()) {
        return `${start.getDate()} ${startMonth} ${start.getFullYear()}`;
    }

    if (
        start.getMonth() === end.getMonth() &&
        start.getFullYear() === end.getFullYear()
    ) {
        return `${start.getDate()}–${end.getDate()} ${startMonth} ${start.getFullYear()}`;
    }

    return `${start.getDate()} ${startMonth} – ${end.getDate()} ${endMonth} ${end.getFullYear()}`;
}
