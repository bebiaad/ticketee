import { router } from '@inertiajs/react';
import { useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import OrganizerLayout, {
    organizerPanel,
    organizerPrimary,
} from '@/components/OrganizerLayout';
import { getInitials } from '@/lib/user';
import { settings } from '@/routes';
import { update as updatePasswordRoute } from '@/routes/settings/password';

const inputClass =
    'block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
const preferences = [
    [
        'orders',
        'Pesanan baru di event saya',
        'Kabari setiap kali ada peserta membeli tiket.',
        true,
    ],
    [
        'reminders',
        'Pengingat event',
        'Email H-1 untuk event yang tiketnya kamu punya.',
        true,
    ],
    [
        'weekly',
        'Ringkasan mingguan',
        'Rekap penjualan dan kehadiran setiap Senin pagi.',
        false,
    ],
];

export default function SettingsPage() {
    return (
        <OrganizerLayout title="Pengaturan" url={settings().url}>
            {(user) => <AccountSettings key={user.id} user={user} />}
        </OrganizerLayout>
    );
}

function AccountSettings({ user }) {
    const { updateAccount } = useAuth();
    const [notice, setNotice] = useState(null);
    const [photo, setPhoto] = useState(user.avatar ?? '');
    const [photoFile, setPhotoFile] = useState(null);
    const [savingProfile, setSavingProfile] = useState(false);

    function showErrors(section, errors) {
        setNotice({
            section,
            message:
                Object.values(errors)[0] ?? 'Perubahan tidak dapat disimpan.',
            error: true,
        });
    }

    function save(section, fields, message, options = {}) {
        updateAccount(fields, {
            onSuccess: () => setNotice({ section, message }),
            onError: (errors) => showErrors(section, errors),
            ...options,
        });
    }

    function feedback(section) {
        return (
            notice?.section === section && (
                <p
                    role="status"
                    className={
                        'text-sm ' +
                        (notice.error ? 'text-red-700' : 'text-green-700')
                    }
                >
                    {notice.message}
                </p>
            )
        );
    }

    function saveProfile(e) {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const nama = fields.get('nama').trim();
        if (!nama) {
            setNotice({
                section: 'profile',
                message: 'Nama lengkap wajib diisi.',
                error: true,
            });
            return;
        }
        save(
            'profile',
            { nama, ...(photoFile ? { avatar: photoFile } : {}) },
            'Profil tersimpan.',
            {
                onStart: () => setSavingProfile(true),
                onFinish: () => setSavingProfile(false),
                onSuccess: () => {
                    setPhotoFile(null);
                    setNotice({
                        section: 'profile',
                        message: 'Profil tersimpan.',
                    });
                },
            },
        );
    }

    function changePassword(e) {
        e.preventDefault();
        const form = e.currentTarget;
        const fields = new FormData(form);
        const password = fields.get('newPassword');
        if (
            !/[a-z]/i.test(password) ||
            !/\d/.test(password) ||
            password.length < 8 ||
            password !== fields.get('confirmPassword')
        ) {
            setNotice({
                section: 'password',
                message:
                    'Pastikan password baru cocok, minimal 8 karakter dengan huruf dan angka.',
                error: true,
            });
            return;
        }
        router.put(
            updatePasswordRoute().url,
            {
                current_password: fields.get('currentPassword'),
                password,
                password_confirmation: fields.get('confirmPassword'),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    form.reset();
                    setNotice({
                        section: 'password',
                        message: 'Password diperbarui.',
                    });
                },
                onError: (errors) => showErrors('password', errors),
            },
        );
    }

    function choosePhoto(file) {
        if (!file) return;
        if (
            !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
            file.size > 1024 * 1024
        ) {
            setNotice({
                section: 'profile',
                message: 'Pilih foto JPG, PNG, atau WebP maksimal 1 MB.',
                error: true,
            });
            return;
        }
        // Local preview; the file is uploaded to Supabase Storage on save.
        setPhotoFile(file);
        setPhoto(URL.createObjectURL(file));
    }

    return (
        <div className="mx-auto max-w-[760px] space-y-6">
            <header>
                <h1 className="text-[26px] font-bold">Pengaturan</h1>
                <p className="mt-1 text-sm text-slate-600">
                    Satu akun dipakai untuk membeli tiket dan mengelola event.
                </p>
            </header>
            <form
                onSubmit={saveProfile}
                className={organizerPanel + ' space-y-4'}
            >
                <h2 className="font-bold">Profil</h2>
                <div className="flex flex-wrap items-center gap-4">
                    <span className="grid size-16 place-items-center overflow-hidden rounded-full bg-[#0B2545] font-semibold text-white">
                        {photo ? (
                            <img
                                src={photo}
                                alt="Foto profil"
                                className="size-full object-cover"
                            />
                        ) : (
                            getInitials(user.nama)
                        )}
                    </span>
                    <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-blue-600">
                        Ganti foto
                        <input
                            type="file"
                            className="sr-only"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => choosePhoto(e.target.files[0])}
                        />
                    </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1 text-sm">
                        Nama lengkap
                        <input
                            className={inputClass}
                            name="nama"
                            autoComplete="name"
                            defaultValue={user.nama}
                            required
                        />
                    </label>
                    <label className="space-y-1 text-sm">
                        Email
                        <input
                            name="email"
                            type="email"
                            autoComplete="email"
                            defaultValue={user.email}
                            readOnly
                            className={
                                inputClass + ' bg-slate-50 text-slate-500'
                            }
                        />
                        <span className="text-xs text-slate-600">
                            E-tiket dan info pesanan dikirim ke email ini. Email
                            belum bisa diubah.
                        </span>
                    </label>
                </div>
                {feedback('profile')}
                <div className="flex justify-end">
                    <button
                        className={organizerPrimary}
                        type="submit"
                        disabled={savingProfile}
                    >
                        Simpan profil
                    </button>
                </div>
            </form>
            <form
                onSubmit={changePassword}
                className={organizerPanel + ' space-y-4'}
            >
                <h2 className="font-bold">Ubah password</h2>
                <label className="block space-y-1 text-sm">
                    Password saat ini
                    <input
                        className={inputClass}
                        name="currentPassword"
                        type="password"
                        autoComplete="current-password"
                        required
                    />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1 text-sm">
                        Password baru
                        <input
                            className={inputClass}
                            name="newPassword"
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            required
                        />
                        <span className="text-xs text-slate-600">
                            Minimal 8 karakter, gabungan huruf dan angka.
                        </span>
                    </label>
                    <label className="space-y-1 text-sm">
                        Ulangi password baru
                        <input
                            className={inputClass}
                            name="confirmPassword"
                            type="password"
                            autoComplete="new-password"
                            required
                        />
                    </label>
                </div>
                {feedback('password')}
                <div className="flex justify-end">
                    <button
                        type="submit"
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
                    >
                        Ubah password
                    </button>
                </div>
            </form>
            <section className={organizerPanel}>
                <h2 className="mb-2 font-bold">Notifikasi email</h2>
                <div className="divide-y divide-slate-100">
                    {preferences.map(([key, label, detail, enabled]) => (
                        <label
                            key={key}
                            className="flex items-center justify-between gap-3 py-3 text-sm"
                        >
                            <span>
                                <strong className="block font-medium">
                                    {label}
                                </strong>
                                <span className="text-xs text-slate-600">
                                    {detail}
                                </span>
                            </span>
                            <input
                                type="checkbox"
                                role="switch"
                                aria-label={label}
                                className="size-5 shrink-0 accent-[#006FD6]"
                                checked={user.notifications?.[key] ?? enabled}
                                onChange={(e) =>
                                    save(
                                        'notifications',
                                        {
                                            notifications: {
                                                ...user.notifications,
                                                [key]: e.target.checked,
                                            },
                                        },
                                        'Preferensi tersimpan.',
                                    )
                                }
                            />
                        </label>
                    ))}
                </div>
                {feedback('notifications')}
            </section>
        </div>
    );
}
