import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import AuthLayout from '@/components/AuthLayout';
import { useAuth } from '@/components/AuthProvider';
import EyeIcon from '@/components/EyeIcon';
import { findUserByCredentials, getSafeRedirectTarget } from '@/lib/auth';
import { home, register as registerPage } from '@/routes';

export default function LoginPage() {
    const { login } = useAuth();
    const { url } = usePage();
    const redirectTarget = getSafeRedirectTarget(url);
    const registerHref = redirectTarget
        ? registerPage({ query: { redirect: redirectTarget } }).url
        : registerPage().url;
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [remember, setRemember] = useState(false);
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const [error, setError] = useState('');

    function handleSubmit(event) {
        event.preventDefault();
        setError('');

        const user = findUserByCredentials(email, password);

        if (!user) {
            setError('Email atau password salah. Periksa kembali data kamu.');
            return;
        }

        login(user, remember);
        router.visit(redirectTarget ?? home());
    }

    return (
        <>
            <Head title="Masuk" />

            <AuthLayout>
                <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                    Masuk ke Ticketee
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Selamat datang kembali. Masuk untuk melihat tiket dan event
                    yang kamu kelola.
                </p>

                <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                    <div>
                        <label
                            htmlFor="email"
                            className="text-sm font-medium text-slate-700"
                        >
                            Email
                        </label>
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(event) => {
                                setEmail(event.target.value);
                                setError('');
                            }}
                            placeholder="nama@kampus.ac.id"
                            autoComplete="email"
                            autoFocus
                            required
                            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#0070D6] focus:ring-2 focus:ring-[#0070D6]/15 focus:outline-none"
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between">
                            <label
                                htmlFor="password"
                                className="text-sm font-medium text-slate-700"
                            >
                                Password
                            </label>
                            <a
                                href="#"
                                onClick={(event) => event.preventDefault()}
                                className="text-xs font-semibold text-[#0070D6] hover:underline"
                            >
                                Lupa password?
                            </a>
                        </div>
                        <div className="relative mt-1.5">
                            <input
                                id="password"
                                type={isPasswordVisible ? 'text' : 'password'}
                                value={password}
                                onChange={(event) => {
                                    setPassword(event.target.value);
                                    setError('');
                                }}
                                placeholder="Masukkan password"
                                autoComplete="current-password"
                                required
                                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#0070D6] focus:ring-2 focus:ring-[#0070D6]/15 focus:outline-none"
                            />
                            <button
                                type="button"
                                onClick={() =>
                                    setIsPasswordVisible(
                                        (isVisible) => !isVisible,
                                    )
                                }
                                aria-label={
                                    isPasswordVisible
                                        ? 'Sembunyikan password'
                                        : 'Tampilkan password'
                                }
                                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
                            >
                                <EyeIcon isOpen={isPasswordVisible} />
                            </button>
                        </div>
                    </div>

                    <label className="flex items-center gap-2 text-sm text-slate-500">
                        <input
                            type="checkbox"
                            checked={remember}
                            onChange={(event) =>
                                setRemember(event.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 accent-[#0070D6]"
                        />
                        Ingat saya di perangkat ini
                    </label>

                    {error && (
                        <p
                            role="alert"
                            className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600"
                        >
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="w-full rounded-lg bg-[#0070D6] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0063BE] focus:ring-2 focus:ring-[#0070D6]/30 focus:ring-offset-2 focus:outline-none"
                    >
                        Masuk
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-500">
                    Belum punya akun?{' '}
                    <Link
                        href={registerHref}
                        className="font-semibold text-[#0070D6] hover:underline"
                    >
                        Daftar sekarang
                    </Link>
                </p>
            </AuthLayout>
        </>
    );
}
