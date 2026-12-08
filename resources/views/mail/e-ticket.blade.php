<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>E-tiket {{ $namaEvent }}</title>
</head>
<body style="margin:0;padding:0;background:#F5F7FA;font-family:Arial,Helvetica,sans-serif;color:#101828;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F7FA;padding:24px 12px;">
    <tr>
        <td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #E4E7EC;border-radius:14px;overflow:hidden;">
                <tr>
                    <td style="background:#0070D6;padding:24px;color:#ffffff;">
                        <p style="margin:0;font-size:13px;opacity:0.9;">{{ config('app.name') }} · E-tiket</p>
                        <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;">{{ $namaEvent }}</h1>
                        @if ($organisasi)
                            <p style="margin:6px 0 0;font-size:14px;opacity:0.9;">{{ $organisasi }}</p>
                        @endif
                    </td>
                </tr>
                <tr>
                    <td style="padding:24px;">
                        <p style="margin:0 0 16px;font-size:15px;">Halo {{ $namaPeserta }},</p>
                        <p style="margin:0 0 20px;font-size:15px;line-height:1.5;">
                            Tiketmu sudah terbit. Tunjukkan kode di bawah ini kepada panitia saat check-in.
                        </p>

                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px dashed #0070D6;border-radius:12px;">
                            <tr>
                                <td align="center" style="padding:20px;">
                                    <p style="margin:0;font-size:12px;color:#5B6472;letter-spacing:0.08em;text-transform:uppercase;">Kode tiket</p>
                                    <p style="margin:8px 0 0;font-size:28px;font-weight:bold;letter-spacing:0.06em;font-family:'Courier New',monospace;">{{ $kodeTiket }}</p>
                                </td>
                            </tr>
                        </table>

                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;font-size:14px;line-height:1.5;">
                            @if ($tanggal)
                                <tr>
                                    <td style="padding:6px 0;color:#5B6472;width:110px;vertical-align:top;">Tanggal</td>
                                    <td style="padding:6px 0;font-weight:bold;">{{ $tanggal }}</td>
                                </tr>
                            @endif
                            @if ($jam)
                                <tr>
                                    <td style="padding:6px 0;color:#5B6472;vertical-align:top;">Waktu</td>
                                    <td style="padding:6px 0;font-weight:bold;">{{ $jam }}</td>
                                </tr>
                            @endif
                            @if ($lokasi)
                                <tr>
                                    <td style="padding:6px 0;color:#5B6472;vertical-align:top;">Lokasi</td>
                                    <td style="padding:6px 0;font-weight:bold;">{{ $lokasi }}</td>
                                </tr>
                            @endif
                            <tr>
                                <td style="padding:6px 0;color:#5B6472;vertical-align:top;">Peserta</td>
                                <td style="padding:6px 0;font-weight:bold;">{{ $namaPeserta }}</td>
                            </tr>
                            <tr>
                                <td style="padding:6px 0;color:#5B6472;vertical-align:top;">No. pesanan</td>
                                <td style="padding:6px 0;">{{ $invoice }}</td>
                            </tr>
                        </table>

                        <p style="margin:24px 0 0;">
                            <a href="{{ $eventUrl }}" style="display:inline-block;background:#0070D6;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 20px;border-radius:8px;">Lihat detail event</a>
                        </p>

                        <p style="margin:24px 0 0;font-size:13px;color:#5B6472;line-height:1.5;">
                            Setiap kode hanya bisa dipakai sekali untuk check-in. Jangan bagikan kode ini kepada orang lain.
                        </p>
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
