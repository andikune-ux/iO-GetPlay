# iO GetPlay

iO GetPlay adalah **aplikasi Android** dengan antarmuka HTML, CSS, dan JavaScript yang berjalan di WebView lokal. Kotlin menangani integrasi Android, termasuk pengunduhan APK dan membuka installer Android.

## Teknologi
- HTML, CSS, JavaScript untuk UI katalog.
- Kotlin + Android WebView untuk aplikasi Android.
- AndroidX WebKit WebViewAssetLoader untuk aset lokal.
- GitHub REST API untuk mencari repositori publik milik akun `andikune-ux` dan GitHub Releases.
- Android DownloadManager untuk unduhan APK.
- Minimum Android 6.0 (API 23).

## Fitur
- Katalog aplikasi, pencarian, kategori, dan halaman detail.
- Informasi versi, ukuran APK, dan aset GitHub Releases.
- Download APK melalui DownloadManager.
- Installer sistem Android dengan izin pengguna.

## Workflow GitHub Actions

Workflow dipisah seperti iOCLOUD:
- **Android CI**: Build Debug APK, Android Unit Test, dan Android Lint berjalan paralel.
- **Publish Android Release**: hanya memproses commit main yang lolos CI; build APK release bertanda tangan, verifikasi signature, lalu menerbitkan GitHub Release.
- **Artifact Cleanup**: dijalankan setelah Android CI selesai (termasuk CI gagal), juga otomatis setiap hari pukul 00.00 WIB dan manual. Maksimal 3 artifact terbaru disimpan untuk setiap jenis artifact.

### Signing key untuk Release

Agar APK release dapat diperbarui di atas versi sebelumnya tanpa konflik tanda tangan, siapkan satu keystore permanen dan simpan empat nilai berikut pada **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Isi |
|---|---|
| `IOGETPLAY_KEYSTORE_BASE64` | File keystore JKS/PKCS12 yang di-encode Base64 |
| `IOGETPLAY_STORE_PASSWORD` | Password keystore |
| `IOGETPLAY_KEY_ALIAS` | Alias key |
| `IOGETPLAY_KEY_PASSWORD` | Password key |

Jangan mengganti keystore/alias setelah rilis publik pertama. Jangan commit keystore atau password ke repositori. Jika secret belum tersedia, CI tetap membangun dan memvalidasi APK Debug, unit test, dan lint; job publikasi Release akan berhenti dengan pesan yang jelas dan tidak menerbitkan APK unsigned.

## Build lokal
Gunakan JDK 17, Android SDK 35, dan Gradle 8.9:
```bash
gradle :app:assembleDebug
gradle :app:testDebugUnitTest
gradle :app:lintDebug
```

APK Debug: `app/build/outputs/apk/debug/app-debug.apk`.

## Sumber katalog
Katalog hanya menampilkan repositori publik yang dimiliki akun GitHub `andikune-ux`; repositori milik pengembang lain dan repositori privat tidak ditampilkan. GitHub Repository Search digunakan untuk menemukan repositori milik akun tersebut yang terindikasi sebagai aplikasi Android, lalu GitHub Releases diperiksa untuk APK dan informasi versi. Pencarian merupakan hasil indeks GitHub (bukan pemindaian literal seluruh repositori); jumlah kandidat yang diperiksa per pemuatan dibatasi untuk menjaga penggunaan API. Untuk repositori Android dengan Gradle, aplikasi membaca applicationId agar dapat membandingkan versi rilis dengan aplikasi yang terpasang di perangkat. Pemeriksaan aplikasi terpasang mengikuti deklarasi package visibility Android dan tidak meminta izin QUERY_ALL_PACKAGES. Detail aplikasi juga mencoba mengambil tangkapan layar Markdown dari README repositori. Hasil katalog disimpan lokal selama 15 menit agar tidak menghabiskan batas API saat aplikasi dibuka berulang kali. Ikon rilis diprioritaskan; jika tidak tersedia, avatar pemilik repositori digunakan sebagai fallback.

## Catatan instalasi
Android dapat meminta izin **Install unknown apps** saat memasang APK yang diunduh. Persetujuan tetap dilakukan melalui pengaturan sistem Android.
