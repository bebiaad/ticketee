import { createInertiaApp } from '@inertiajs/react';
import { AuthProvider } from '@/components/AuthProvider';

const appName = import.meta.env.VITE_APP_NAME || 'Ticketee';

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    progress: {
        color: '#4B5563',
    },
    withApp: (app) => <AuthProvider>{app}</AuthProvider>,
});
