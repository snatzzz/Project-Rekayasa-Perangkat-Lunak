# Evidence P11

Indeks bukti untuk `P11_REPORT.md`. Setiap file dapat direproduksi dari sumber yang tercantum.

| File | Membuktikan | Sumber |
|---|---|---|
| `01-ci-red-test-failed-deploy-skipped.png` | Skenario merah: job `test` gagal karena test simulasi, job `build` dan `deploy-preview` berstatus skipped. Commit `a7c94cb`. | Run #2: https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46185099211 |
| `01b-ci-red-test-log-265-pass-1-fail.png` | Log step "Run unit tests (api)" pada run #2: `# tests 266`, `# pass 265`, `# fail 1`, diakhiri `exit code 1`. | Run #2: https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46185099211 |
| `02-ci-green-265-pass-deploy-preview.png` | Skenario hijau: `test` 265/265 lulus, `build` sukses, `deploy-preview` sukses dan mencantumkan URL API dan web preview. Commit `072c23e`. | Run #3: https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46185183131 |
| `03-web-preview-live.png` | Web preview aktif, dengan address bar menampilkan URL preview. Tampilan awal ("Belum Ada Motor yang Dipilih") karena database preview belum berisi motor. | https://smart-motorcycle-l67lx6c2l-san-19a3.vercel.app |
| `e2e-preview.txt` | Output E2E: 29 pass, 0 fail, terhadap API preview. Dijalankan 2026-11-28 pukul 20:19 UTC. | Hasil `e2e-preview.mjs` terhadap https://smart-motorcycle-qabwq6ukp-san-19a3.vercel.app |
| `e2e-preview-run4.txt` | Output E2E pada tip final (run #4): 29 pass, 0 fail. | Hasil `e2e-preview.mjs` terhadap https://smart-motorcycle-jij56vmpc-san-19a3.vercel.app |
| `e2e-preview.mjs` | Skrip E2E. Menerima URL dasar API sebagai argumen. | Lihat cara reproduksi di bawah |

## Cara mereproduksi E2E

Dari root repo:

```
node Project-FullAi/docs/p11/evidence/e2e-preview.mjs https://smart-motorcycle-qabwq6ukp-san-19a3.vercel.app
```

Skrip membuat dan menghapus data uji di database preview. Jangan dijalankan ke URL production.

## Cara mereproduksi unit test

Dari `Project-FullAi/apps/api` (Windows: `npm.cmd test`; Linux/macOS: `npm test`). Hasil yang diharapkan: `pass 265`, `fail 0`.

Log run CI tersedia di GitHub Actions melalui tautan run di atas.
