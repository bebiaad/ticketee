// Participants of the events the signed-in user organizes come from Supabase
// via the shared Inertia prop `organizerTickets` (tickets of paid orders,
// with their `check_in` state). Check-ins are saved by POST /check-in.
let organizerTickets = [];

export function setOrganizerTickets(tickets) {
    organizerTickets = Array.isArray(tickets) ? tickets : [];
}

export function getParticipants(eventId) {
    return organizerTickets.filter((ticket) => ticket.id_event === eventId);
}

/** Paid tickets of every event the signed-in user organizes. */
export function getOrganizerTickets() {
    return organizerTickets;
}

/** Check-ins for one event, newest first. */
export function getCheckIns(eventId) {
    return getParticipants(eventId)
        .filter((ticket) => ticket.check_in)
        .map((ticket) => ({
            eventId: ticket.id_event,
            code: ticket.kode_tiket,
            name: ticket.nama_peserta,
            organizer: ticket.check_in.by_name,
            time: ticket.check_in.at,
        }))
        .sort((first, second) => new Date(second.time) - new Date(first.time));
}
