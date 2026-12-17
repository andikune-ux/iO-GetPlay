# iO GetPlay

iO GetPlay adalah **aplikasi Android** dengan antarmuka HTML, CSS, dan JavaScript yang berjalan di WebView lokal. Kotlin menangani integrasi Android, termasuk pengunduhan APK dan membuka proses instalasi sistem.

## Teknologi
- HTML, CSS, JavaScript untuk seluruh antarmuka katalog.
- Kotlin + Android WebView untuk aplikasi Android.
- AndroidX WebKit WebViewAssetLoader untuk memuat aset lokal dengan origin aman.
- GitHub REST API untuk katalog repositori publik, metadata, dan GitHub Releases.
- Android DownloadManager untuk unduhan APK; instalasi tetap melalui konfirmasi sistem Android.

## Fitur
- Katalog aplikasi Android, pencarian, kategori, dan halaman detail.
- Informasi versi rilis, ukuran APK, dan daftar aset rilis.
- Unduh APK melalui DownloadManager dan lanjutkan ke installer Android.
- Target minimum Android 6.0 (API 23).
- Build APK Debug otomatis melalui GitHub Actions.

## Sumber katalog
Versi ini mengambil repositori publik dari akun **andikune-ux**. Ini belum merupakan pencarian seluruh GitHub secara global. GitHub API publik memiliki batas permintaan; bila batas tercapai, coba muat ulang setelah beberapa saat.

## Build
Jalankan `gradle assembleDebug` dengan JDK 17 dan Android SDK. APK debug dihasilkan di `app/build/outputs/apk/debug/app-debug.apk`.

Workflow `.github/workflows/android.yml` menjalankan pemeriksaan dan mengunggah APK Debug sebagai artifact Actions.

## Catatan instalasi
Saat pertama memasang APK yang diunduh, Android dapat meminta izin **Install unknown apps** untuk iO GetPlay. Persetujuan dilakukan melalui pengaturan sistem Android. iO GetPlay tidak melewati atau menonaktifkan perlindungan instalasi Android.
