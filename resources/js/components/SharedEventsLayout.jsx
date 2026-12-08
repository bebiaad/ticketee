import { usePage } from '@inertiajs/react';
import { setOrganizerTickets } from '@/lib/check-in';
import { setSharedOrders } from '@/lib/order';
import { setSharedEvents } from '@/lib/organizer-events';

// Default layout for every page: syncs the server's shared props (`events`,
// `myOrders`, `organizerTickets`) into the module stores read by getEvents(),
// getOrderHistory() and getParticipants(). Runs during render, before the
// page itself renders, so those helpers are up to date on the first paint.
export default function SharedEventsLayout({ children }) {
    const { props } = usePage();
    setSharedEvents(props.events);
    setSharedOrders(props.myOrders);
    setOrganizerTickets(props.organizerTickets);

    return children;
}
