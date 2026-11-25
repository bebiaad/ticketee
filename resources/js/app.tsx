import { createInertiaApp } from '@inertiajs/react';
import SharedEventsLayout from '@/components/SharedEventsLayout';

const appName = import.meta.env.VITE_APP_NAME || 'Ticketee';

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: () => SharedEventsLayout,
    progress: {
        color: '#4B5563',
    },
});
