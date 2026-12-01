import { router, usePage } from '@inertiajs/react';
import { logout as logoutRoute } from '@/routes';
import { update as updateProfileRoute } from '@/routes/settings/profile';

// The logged-in user comes from the Laravel session (Supabase Auth account),
// shared to every page as the `auth.user` Inertia prop.
export function useAuth() {
    const { props } = usePage();
    const user = props.auth?.user ?? null;

    function logout() {
        router.post(logoutRoute().url);
    }

    function updateAccount(fields, options = {}) {
        const url = updateProfileRoute().url;
        const visitOptions = { preserveScroll: true, ...options };

        // PHP only reads multipart (file) bodies on POST, so spoof PATCH.
        if (Object.values(fields).some((value) => value instanceof File)) {
            router.post(
                url,
                { ...fields, _method: 'patch' },
                { ...visitOptions, forceFormData: true },
            );
        } else {
            router.patch(url, fields, visitOptions);
        }
    }

    return { user, logout, updateAccount };
}
