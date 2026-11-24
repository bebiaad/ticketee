import usersData from '@/data/users.json';

// Demo auth: users.json mirrors the user table from database_model.md.
// Accounts created from the register page are kept in localStorage.
export const AUTH_STORAGE_KEY = 'ticketee.current-user';

const REGISTERED_USERS_KEY = 'ticketee.registered-users';

function getRegisteredUsers() {
    if (typeof window === 'undefined') {
        return [];
    }

    try {
        const users = JSON.parse(
            window.localStorage.getItem(REGISTERED_USERS_KEY) ?? '[]',
        );

        return Array.isArray(users) ? users : [];
    } catch {
        return [];
    }
}

const PROFILE_STORAGE_KEY = 'ticketee.profile-overrides';

function readProfiles() {
    try {
        return (
            JSON.parse(
                window.localStorage.getItem(PROFILE_STORAGE_KEY) ?? '{}',
            ) ?? {}
        );
    } catch {
        return {};
    }
}

export function getAllUsers() {
    const profiles = readProfiles();
    return [...usersData, ...getRegisteredUsers()].map((user) => ({
        ...user,
        ...profiles[user.id],
    }));
}

export function updateMockAccount(userId, fields) {
    const current = getStoredUser();
    const account = getAllUsers().find((user) => user.id === userId);
    if (!account || current?.id !== userId) {
        throw new Error('Akun tidak tersedia.');
    }

    const profiles = readProfiles();
    window.localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({
            ...profiles,
            [userId]: { ...profiles[userId], ...fields },
        }),
    );
    return { ...account, ...fields };
}

export function findUserByEmail(email) {
    const normalizedEmail = email.trim().toLowerCase();

    return (
        getAllUsers().find(
            (user) => user.email.toLowerCase() === normalizedEmail,
        ) ?? null
    );
}

export function findUserByCredentials(email, password) {
    const user = findUserByEmail(email);

    if (!user || user.password !== password) {
        return null;
    }

    return user;
}

export function sanitizeUser(user) {
    const safeUser = { ...user };
    delete safeUser.password;

    return safeUser;
}

export function registerUser({ nama, email, password }) {
    const now = new Date().toISOString();
    const user = {
        id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`,
        nama: nama.trim(),
        email: email.trim().toLowerCase(),
        password,
        created_at: now,
        updated_at: now,
    };

    const registeredUsers = getRegisteredUsers();
    registeredUsers.push(user);
    window.localStorage.setItem(
        REGISTERED_USERS_KEY,
        JSON.stringify(registeredUsers),
    );

    return user;
}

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

export function getStoredUser() {
    if (typeof window === 'undefined') {
        return null;
    }

    const raw =
        window.localStorage.getItem(AUTH_STORAGE_KEY) ??
        window.sessionStorage.getItem(AUTH_STORAGE_KEY);

    if (!raw) {
        return null;
    }

    try {
        const user = JSON.parse(raw);
        return user
            ? sanitizeUser({ ...user, ...readProfiles()[user.id] })
            : null;
    } catch {
        return null;
    }
}

export function saveStoredUser(user, remember = true) {
    if (typeof window === 'undefined') {
        return;
    }

    const safeUser = sanitizeUser(user);
    const primaryStorage = remember
        ? window.localStorage
        : window.sessionStorage;
    const secondaryStorage = remember
        ? window.sessionStorage
        : window.localStorage;

    primaryStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(safeUser));
    secondaryStorage.removeItem(AUTH_STORAGE_KEY);
}

export function clearStoredUser() {
    if (typeof window === 'undefined') {
        return;
    }

    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
}
