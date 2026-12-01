// Accounts live in Supabase Auth; login state is the Laravel session.
// See useAuth() in components/AuthProvider.jsx.

export function getSafeRedirectTarget(url) {
    const queryString = url.split('?')[1] ?? '';
    const target = new URLSearchParams(queryString).get('redirect');

    if (
        !target ||
        !target.startsWith('/') ||
        target.startsWith('//') ||
        target.includes('\\')
    ) {
        return null;
    }

    return target;
}
