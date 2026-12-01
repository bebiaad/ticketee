export default function DashboardFooter() {
    return (
        <footer className="border-t border-slate-200 bg-white">
            <div className="flex flex-col gap-3 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                <p>© 2026 Ticketee</p>

                <div className="flex flex-wrap gap-x-6 gap-y-2">
                    <a href="#" className="transition hover:text-slate-900">
                        Bantuan
                    </a>
                    <a href="#" className="transition hover:text-slate-900">
                        Syarat &amp; Ketentuan
                    </a>
                    <a href="#" className="transition hover:text-slate-900">
                        Privasi
                    </a>
                </div>
            </div>
        </footer>
    );
}
