import { Head, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import DashboardLayout from '@/components/DashboardLayout';
import { login } from '@/routes';

export const organizerPanel =
    'rounded-[14px] border border-[#E4E7EC] bg-white p-5';
export const organizerAction =
    'inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50';
export const organizerPrimary =
    'inline-flex items-center justify-center rounded-lg bg-[#006FD6] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';

export default function OrganizerLayout({ title, url, children }) {
    const { user } = useAuth();
    const [search, setSearch] = useState('');
    const loginUrl = login({ query: { redirect: url } }).url;

    useEffect(() => {
        if (!user) {
            router.visit(loginUrl);
        }
    }, [user, loginUrl]);

    return (
        <>
            <Head title={title} />
            {user ? (
                <DashboardLayout
                    user={user}
                    search={search}
                    onSearchChange={setSearch}
                >
                    {children(user)}
                </DashboardLayout>
            ) : (
                <p className="p-6">Mengalihkan ke halaman masuk...</p>
            )}
        </>
    );
}
