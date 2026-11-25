import { usePage } from '@inertiajs/react';
import { setSharedEvents } from '@/lib/organizer-events';

// Default layout for every page: syncs the server's `events` prop into the
// module store read by getEvents(). Runs during render, before the page
// itself renders, so getEvents() is up to date on the first paint.
export default function SharedEventsLayout({ children }) {
    const { props } = usePage();
    setSharedEvents(props.events);

    return children;
}
