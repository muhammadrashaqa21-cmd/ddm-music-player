# DDM LOUSHA V1

DDM LOUSHA V1 adalah pemutar musik Android berbasis HTML dan Capacitor. Aplikasi menyediakan musik sintetis, equalizer 10-band, kontrol Lousha Spatial, playlist, dan pemutaran file audio lokal. Pemutaran audio berjalan selama aplikasi terbuka; pemutaran latar dan kontrol media notifikasi belum tersedia di versi ini.

Koneksi internet diperlukan untuk memuat Tailwind CSS, ikon, dan font dari CDN.

## Unduh APK Android

Rilis terbaru tersedia di [GitHub Releases](https://github.com/muhammadrashaqa21-cmd/ddm-music-player/releases/latest/download/ddm-lousha-v1.apk). Unduh `ddm-lousha-v1.apk`, buka di perangkat Android, lalu izinkan pemasangan dari sumber ini jika diminta.

Setiap tag versi baru dengan format `v*` menjalankan workflow **Build Android APK**. Workflow membangun APK dan melampirkannya pada GitHub Release. Tag `v1.0.7` digunakan untuk rilis awal DDM LOUSHA V1.

## Build lokal

Butuh Node.js 22 dan Java 21.

```sh
npm install
npm run android:add
```

Untuk proyek Android yang sudah ada, jalankan `npm run android:sync`. Setelah itu, di Windows jalankan `cd android` lalu `.\gradlew.bat assembleDebug`. Di Linux/macOS, jalankan `cd android` lalu `./gradlew assembleDebug`.

APK hasil build berada di `android/app/build/outputs/apk/debug/app-debug.apk`.
