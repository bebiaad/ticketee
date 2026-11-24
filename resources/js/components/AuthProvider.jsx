import { createContext, useContext, useEffect, useState } from 'react';
import {
    AUTH_STORAGE_KEY,
    clearStoredUser,
    getStoredUser,
    saveStoredUser,
    sanitizeUser,
    updateMockAccount,
} from '@/lib/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => getStoredUser());

    useEffect(() => {
        function handleStorageChange(event) {
            if (event.key === AUTH_STORAGE_KEY) {
                setUser(getStoredUser());
            }
        }

        window.addEventListener('storage', handleStorageChange);

        return () => window.removeEventListener('storage', handleStorageChange);
    }, []);

    function login(nextUser, remember = true) {
        saveStoredUser(nextUser, remember);
        setUser(getStoredUser());
    }

    function updateAccount(fields) {
        const account = updateMockAccount(user?.id, fields);
        setUser(sanitizeUser(account));
    }

    function logout() {
        clearStoredUser();
        setUser(null);
    }

    return (
        <AuthContext.Provider value={{ user, login, logout, updateAccount }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const auth = useContext(AuthContext);

    if (auth === null) {
        throw new Error('useAuth harus dipakai di dalam AuthProvider.');
    }

    return auth;
}
