ALIGN v3 — paket integrasi Supabase (tahap uji)

ISI PAKET
- index.html: halaman pemilihan peran dan login.
- siswa.html + siswa.js: ruang siswa, modul, RPL, refleksi, percakapan.
- guru.html + guru.js: login Guru BK, pembuatan kode, daftar siswa, inbox, balasan, refleksi.
- style.css: desain pastel responsif.
- config.js: Project URL dan Publishable key publik.
- database-align-migration.sql: tambahan policy insert percakapan dan tabel refleksi.

PENTING SEBELUM DIGUNAKAN
1. Paket ini adalah versi integrasi untuk pengujian, belum diverifikasi terhadap project Supabase secara langsung.
2. Di Supabase, buka Authentication > Providers dan pastikan Anonymous Sign-Ins aktif agar siswa dapat memakai kode tanpa email.
3. Guru BK harus sudah menjadi pengguna Supabase Auth dan terdaftar di private.teacher_users. Akun uji yang sedang digunakan dapat dipakai selama masih terdaftar.
4. Fungsi Edge `align-access` harus sudah ter-deploy dan berisi kode yang menerima action `create_code` dan `redeem_code`.
5. Jalankan database-align-migration.sql SATU KALI di SQL Editor. File ini tidak menghapus tabel/policy yang sudah ada; ia menambah policy insert percakapan dan tabel refleksi.
6. Setelah SQL dijalankan, uji dengan satu akun Guru BK dan satu siswa uji. Buat kode dari dashboard Guru BK, lalu daftarkan siswa memakai kode itu.
7. Jangan gunakan data pribadi siswa sungguhan sebelum semua alur dan akses diuji oleh pihak sekolah/pembimbing.

CARA MENCOBA
- Ekstrak ZIP.
- Jalankan melalui hosting HTTPS atau server lokal (contoh VS Code Live Server). Jangan hanya membuka file jika browser memblokir modul/koneksi.
- Buka index.html.
- Pilih Guru BK untuk login dan membuat kode; pilih Siswa untuk daftar menggunakan kode.
- Setelah siswa terdaftar, halaman berpindah ke siswa.html. Guru BK dapat melihat siswa dan percakapannya di guru.html.

CATATAN KEAMANAN
- Publishable key di config.js memang untuk frontend. Jangan pernah memasukkan service_role key/secret key.
- RLS harus tetap aktif. Jangan membuat policy publik `USING (true)`.
- Siswa menggunakan Supabase Anonymous Auth; identitas anonim tersimpan pada browser/perangkat yang sama. Tombol Kembali tidak menghapus sesi siswa agar kode akses tidak perlu dipakai ulang. Jika data browser dihapus atau siswa berganti perangkat, akun anonim tidak otomatis pulih. Untuk penggunaan lapangan, siapkan prosedur pemulihan akun yang aman dan jangan gunakan perangkat bersama tanpa pengawasan.
- Kode akses asli hanya ditampilkan satu kali.
- Guru BK hanya boleh melihat siswa yang teacher_id-nya cocok dengan akun Guru BK.
- Realtime membutuhkan publikasi tabel messages; migration menambahkannya jika belum ada.


PERBAIKAN ALIGN v3 - PEMISAHAN SESI LOGIN
- Paket ini memisahkan penyimpanan sesi siswa (align-student-auth-v1) dan Guru BK (align-teacher-auth-v1).
- Gunakan index.html dari paket ini sebagai halaman masuk.
- Ganti seluruh folder ALIGN_v3_terhubung lama dengan isi folder ALIGN_v3_perbaikan_sesi, atau gunakan folder baru ini secara utuh. Jangan mencampur file JS dari dua versi.
- Setelah mengganti file, buka index.html lalu login kembali sebagai siswa dan Guru BK. Sesi anonim siswa lama mungkin sudah tertimpa oleh sesi Guru BK pada browser yang sama. Jika tidak bisa dipulihkan, buat akun uji siswa baru menggunakan kode akses yang sama (selama kuota kode masih tersedia).
- Percakapan dan pesan lama tetap tersimpan di Supabase, tetapi akun siswa uji baru tidak otomatis memiliki percakapan milik akun siswa lama.
