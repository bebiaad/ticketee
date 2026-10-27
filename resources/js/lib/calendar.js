function pad(value) {
    return String(value).padStart(2, '0');
}

function toLocalIcsDate(value) {
    const date = new Date(value);

    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(
        date.getDate(),
    )}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

function toUtcIcsDate(value) {
    return new Date(value)
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcs(value = '') {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/\n/g, '\\n')
        .replace(/,/g, '\\,')
        .replace(/;/g, '\\;');
}

export function downloadEventCalendar(event) {
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Ticketee//ID',
        'CALSCALE:GREGORIAN',
        'BEGIN:VEVENT',
        `UID:${event.id}@ticketee`,
        `DTSTAMP:${toUtcIcsDate(new Date())}`,
        `DTSTART:${toLocalIcsDate(event.start_at)}`,
        `DTEND:${toLocalIcsDate(event.end_at)}`,
        `SUMMARY:${escapeIcs(event.nama_event)}`,
        `LOCATION:${escapeIcs(event.lokasi)}`,
        `DESCRIPTION:${escapeIcs(event.deskripsi_event)}`,
        'END:VEVENT',
        'END:VCALENDAR',
    ];

    const filename = `${event.nama_event
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')}.ics`;
    const blob = new Blob([lines.join('\r\n')], {
        type: 'text/calendar;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
