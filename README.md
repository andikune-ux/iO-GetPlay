# iO GetPlay

iO GetPlay adalah katalog aplikasi berbasis HTML, CSS, dan JavaScript. Katalog membaca metadata repositori publik milik **andikune-ux** melalui GitHub API dan mengarahkan unduhan ke file rilis aslinya.

## Fitur
- Menemukan repositori publik yang teridentifikasi sebagai proyek aplikasi.
- Memasukkan proyek aplikasi utama yang sudah dikurasi meskipun belum memiliki APK Release.
- Membaca versi rilis dan daftar aset, termasuk APK, langsung dari GitHub Releases.
- Pencarian, kategori, detail aplikasi, dan tautan ke repositori sumber.
- Tampilan responsif bergaya Google Play Store.
- Deployment otomatis ke branch `gh-pages` setiap ada push ke `main`.

## Menjalankan
Buka `index.html` melalui static hosting atau server lokal. Tidak membutuhkan backend.

## Sumber katalog dan batasan
Versi saat ini memindai repositori publik milik akun `andikune-ux`, bukan seluruh repositori global GitHub. Identifikasi dilakukan berdasarkan APK pada Releases, topik/metadata Android, dan daftar proyek aplikasi yang telah dikurasi. Repositori yang tidak dapat diidentifikasi sebagai aplikasi dapat tidak muncul.

GitHub API publik memiliki batas permintaan tanpa autentikasi. Jika batas tercapai, muat ulang katalog setelah beberapa saat.

## Mengaktifkan GitHub Pages (satu kali)
1. Buka **Settings → Pages** pada repository.
2. Pada **Build and deployment**, pilih **Deploy from a branch**.
3. Pilih branch **gh-pages** dan folder **/(root)**, lalu tekan **Save**.
4. Website tersedia di: https://andikune-ux.github.io/iO-GetPlay/

Workflow `.github/workflows/pages.yml` menerbitkan isi branch `main` ke `gh-pages` secara otomatis. Jangan mengedit branch `gh-pages` secara manual karena akan ditimpa deployment berikutnya.
