# iO GetPlay

Katalog aplikasi Android berbasis HTML, CSS, dan JavaScript. Data katalog diambil langsung dari repositori publik GitHub milik **andikune-ux**.

## Fitur
- Memindai repositori publik pemilik akun.
- Mengidentifikasi proyek Android dari file APK pada GitHub Releases, topik `android`/`apk`, atau metadata nama/deskripsi.
- Menampilkan versi rilis, deskripsi, kategori, jumlah bintang, dan file unduhan.
- Pencarian, filter kategori, detail aplikasi, serta tautan unduhan langsung ke GitHub.
- Antarmuka responsif bergaya Play Store.

## Menjalankan
Buka `index.html` melalui static hosting atau server lokal. GitHub Pages dapat digunakan tanpa backend.

## Sumber dan batasan
Aplikasi ini saat ini mengkurasi repositori publik pada akun `andikune-ux`, bukan seluruh GitHub global. GitHub API publik memiliki batas permintaan tanpa autentikasi. Proyek yang tidak mempunyai APK/rilis atau metadata Android yang dikenali tidak akan dimasukkan otomatis.

## Deploy GitHub Pages
Di repository Settings → Pages, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`. Setelah disimpan, situs tersedia pada URL Pages repository.
