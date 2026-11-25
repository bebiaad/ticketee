import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import AuthLayout from '@/components/AuthLayout';
import EyeIcon from '@/components/EyeIcon';
import { getSafeRedirectTarget } from '@/lib/auth';
import { login as loginPage } from '@/routes';
import { store as registerStore } from '@/routes/register';

const inputBaseClass =
    'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:ring-2 focus:outline-none';

function inputClass(hasError) {
    return `${inputBaseClass} ${
        hasError
            ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
            : 'border-slate-300 focus:border-[#0070D6] focus:ring-[#0070D6]/15'
    }`;
}

function getPasswordStrength(password) {
    let strength = 0;

    if (password.length >= 8) {
        strength += 1;
    }

    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) {
        strength += 1;
    }

    if (/\d/.test(password)) {
        strength += 1;
    }

    if (/[^A-Za-z0-9]/.test(password)) {
        strength += 1;
    }

    return strength;
}

export default function RegisterPage() {
    const { url } = usePage();
    const redirectTarget = getSafeRedirectTarget(url);
    const loginHref = redirectTarget
        ? loginPage({ query: { redirect: redirectTarget } }).url
        : loginPage().url;
    const [form, setForm] = useState({
        nama: '',
        email: '',
        password: '',
        confirmPassword: '',
    });
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] =
        useState(false);
    const [errors, setErrors] = useState({});
    const [processing, setProcessing] = useState(false);

    const passwordStrength = getPasswordStrength(form.password);

    function updateField(field, value) {
        setForm((currentForm) => ({ ...currentForm, [field]: value }));
        setErrors((currentErrors) => ({ ...currentErrors, [field]: '' }));
    }

    function handleSubmit(event) {
        event.preventDefault();

        const nextErrors = {};
        const trimmedName = form.nama.trim();
        const trimmedEmail = form.email.trim();

        if (!trimmedName) {
            nextErrors.nama = 'Nama lengkap wajib diisi.';
        }

        if (!trimmedEmail) {
            nextErrors.email = 'Email wajib diisi.';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
            nextErrors.email = 'Format email tidak valid.';
        }

        if (form.password.length < 8) {
            nextErrors.password = 'Password minimal 8 karakter.';
        }

        if (form.confirmPassword !== form.password) {
            nextErrors.confirmPassword = 'Konfirmasi password tidak cocok.';
        }

        if (!termsAccepted) {
            nextErrors.terms = 'Kamu perlu menyetujui syarat dan ketentuan.';
        }

        setErrors(nextErrors);

        if (Object.keys(nextErrors).length > 0) {
            return;
        }

        router.post(
            registerStore().url,
            {
                nama: trimmedName,
                email: trimmedEmail,
                password: form.password,
                password_confirmation: form.confirmPassword,
                redirect: redirectTarget ?? '',
            },
            {
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onError: (serverErrors) =>
                    setErrors({
                        ...serverErrors,
                        confirmPassword: serverErrors.password_confirmation,
                    }),
            },
        );
    }

    return (
        <>
            <Head title="Daftar" />

            <AuthLayout>
                <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                    Buat akun baru
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Daftar sekali, lalu kamu bisa membeli tiket sebagai peserta
                    dan membuat event sebagai panitia.
                </p>

                <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                    <div>
                        <label
                            htmlFor="nama"
                            className="text-sm font-medium text-slate-700"
                        >
                            Nama lengkap
                        </label>
                        <input
                            id="nama"
                            type="text"
                            value={form.nama}
                            onChange={(event) =>
                                updateField('nama', event.target.value)
                            }
                            placeholder="Contoh: Craig Herwitz"
                            autoComplete="name"
                            autoFocus
                            required
                            className={inputClass(Boolean(errors.nama))}
                        />
                        {errors.nama && (
                            <p className="mt-1.5 text-xs text-red-600">
                                {errors.nama}
                            </p>
                        )}
                    </div>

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
                            value={form.email}
                            onChange={(event) =>
                                updateField('email', event.target.value)
                            }
                            placeholder="nama@kampus.ac.id"
                            autoComplete="email"
                            required
                            className={inputClass(Boolean(errors.email))}
                        />
                        {errors.email ? (
                            <p className="mt-1.5 text-xs text-red-600">
                                {errors.email}
                            </p>
                        ) : (
                            <p className="mt-1.5 text-xs text-slate-500">
                                E-tiket dan info pesanan dikirim ke email ini.
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="password"
                            className="text-sm font-medium text-slate-700"
                        >
                            Password
                        </label>
                        <div className="relative">
                            <input
                                id="password"
                                type={isPasswordVisible ? 'text' : 'password'}
                                value={form.password}
                                onChange={(event) =>
                                    updateField('password', event.target.value)
                                }
                                placeholder="Minimal 8 karakter"
                                autoComplete="new-password"
                                required
                                className={`${inputClass(
                                    Boolean(errors.password),
                                )} pr-11`}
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
                        {errors.password ? (
                            <p className="mt-1.5 text-xs text-red-600">
                                {errors.password}
                            </p>
                        ) : (
                            <>
                                <div
                                    className="mt-2 grid grid-cols-4 gap-1.5"
                                    aria-hidden="true"
                                >
                                    {[1, 2, 3, 4].map((segment) => (
                                        <span
                                            key={segment}
                                            className={`h-1 rounded-full ${
                                                segment <= passwordStrength
                                                    ? 'bg-[#0070D6]'
                                                    : 'bg-slate-200'
                                            }`}
                                        />
                                    ))}
                                </div>
                                <p className="mt-1.5 text-xs text-slate-500">
                                    Gunakan gabungan huruf dan angka.
                                </p>
                            </>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="confirm-password"
                            className="text-sm font-medium text-slate-700"
                        >
                            Ulangi password
                        </label>
                        <div className="relative">
                            <input
                                id="confirm-password"
                                type={
                                    isConfirmPasswordVisible
                                        ? 'text'
                                        : 'password'
                                }
                                value={form.confirmPassword}
                                onChange={(event) =>
                                    updateField(
                                        'confirmPassword',
                                        event.target.value,
                                    )
                                }
                                placeholder="Ketik ulang password"
                                autoComplete="new-password"
                                required
                                className={`${inputClass(
                                    Boolean(errors.confirmPassword),
                                )} pr-11`}
                            />
                            <button
                                type="button"
                                onClick={() =>
                                    setIsConfirmPasswordVisible(
                                        (isVisible) => !isVisible,
                                    )
                                }
                                aria-label={
                                    isConfirmPasswordVisible
                                        ? 'Sembunyikan password'
                                        : 'Tampilkan password'
                                }
                                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
                            >
                                <EyeIcon isOpen={isConfirmPasswordVisible} />
                            </button>
                        </div>
                        {errors.confirmPassword && (
                            <p className="mt-1.5 text-xs text-red-600">
                                {errors.confirmPassword}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="terms"
                            className="flex items-start gap-2 text-xs leading-relaxed text-slate-500"
                        >
                            <input
                                id="terms"
                                type="checkbox"
                                checked={termsAccepted}
                                onChange={(event) => {
                                    setTermsAccepted(event.target.checked);
                                    setErrors((currentErrors) => ({
                                        ...currentErrors,
                                        terms: '',
                                    }));
                                }}
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0070D6]"
                            />
                            <span>
                                Saya setuju dengan{' '}
                                <a
                                    href="#"
                                    onClick={(event) => event.preventDefault()}
                                    className="font-semibold text-[#0070D6] hover:underline"
                                >
                                    Syarat & Ketentuan
                                </a>{' '}
                                dan{' '}
                                <a
                                    href="#"
                                    onClick={(event) => event.preventDefault()}
                                    className="font-semibold text-[#0070D6] hover:underline"
                                >
                                    Kebijakan Privasi
                                </a>{' '}
                                Ticketee.
                            </span>
                        </label>
                        {errors.terms && (
                            <p className="mt-1.5 text-xs text-red-600">
                                {errors.terms}
                            </p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-lg bg-[#0070D6] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0063BE] focus:ring-2 focus:ring-[#0070D6]/30 focus:ring-offset-2 focus:outline-none disabled:opacity-60"
                    >
                        {processing ? 'Memproses...' : 'Daftar'}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-500">
                    Sudah punya akun?{' '}
                    <Link
                        href={loginHref}
                        className="font-semibold text-[#0070D6] hover:underline"
                    >
                        Masuk
                    </Link>
                </p>
            </AuthLayout>
        </>
    );
}
