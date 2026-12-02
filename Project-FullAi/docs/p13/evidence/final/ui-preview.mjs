// QA-UI Wave 5 - pengecekan UI/API pada deployment PREVIEW saja.
// Jalankan: node ui-preview.mjs > ui-preview.txt  (dari folder ini; playwright di-resolve dari node_modules root repo)
// Zero secret: hanya URL publik Preview. Domain production diblokir (request di-abort + dicatat).
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB = process.env.PREVIEW_WEB || 'https://smart-motorcycle-7akjcmajp-san-19a3.vercel.app'
const API = process.env.PREVIEW_API || 'https://smart-motorcycle-du434278w-san-19a3.vercel.app/api'
const API_HOST = new URL(API).hostname
const WEB_HOST = new URL(WEB).hostname
const PROD_API_HOST = 'smart-motorcycle-api.vercel.app' // fallback default di api.ts (production) - DILARANG disentuh

const lines = []
const log = (s = '') => { lines.push(s); console.log(s) }
const results = [] // {sc, name, pass, detail}
const shot = (n) => path.join(HERE, n)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const hostsSeen = new Set()
const prodHits = []

function check(sc, name, cond, detail = '') {
  const pass = Boolean(cond)
  results.push({ sc, name, pass, detail })
  log(`[${pass ? 'PASS' : 'FAIL'}] #${sc} ${name}${detail ? ' :: ' + detail : ''}`)
  return pass
}
function note(sc, s) { log(`[INFO] #${sc} ${s}`) }

async function api(method, p, body) {
  const t0 = Date.now()
  const res = await fetch(API + p, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let json = null
  try { json = await res.json() } catch { /* bukan JSON */ }
  return { status: res.status, json, ms: Date.now() - t0 }
}

const created = [] // id motor buatan QA
async function mkMoto(brand, model, mileage = 1000, year = 2020) {
  const r = await api('POST', '/motorcycles', { brand, model, year, currentMileage: mileage })
  if (r.status !== 201) throw new Error(`gagal buat motor ${brand}: ${r.status} ${JSON.stringify(r.json)}`)
  created.push(r.json.data.id)
  return r.json.data.id
}
const isoDaysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString()

async function newCtx(browser, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height: height ?? (width >= 1024 ? 900 : 800) }, acceptDownloads: true })
  ctx.setDefaultTimeout(30000)
  await ctx.route((u) => u.hostname === PROD_API_HOST, (r) => { prodHits.push(r.request().url()); return r.abort() })
  ctx.on('request', (rq) => { try { hostsSeen.add(new URL(rq.url()).hostname) } catch { /* abaikan */ } })
  return ctx
}
async function openApp(page) {
  await page.goto(WEB, { waitUntil: 'domcontentloaded' })
  await page.locator('select[aria-label="Pilih Motor"]').waitFor({ state: 'visible' })
}
const selectMoto = (page, id) => page.locator('select[aria-label="Pilih Motor"]').selectOption(String(id))
async function navTo(page, label) {
  const vw = page.viewportSize().width
  if (vw < 1024) await page.getByRole('button', { name: 'Buka Menu' }).click()
  await page.locator('aside nav').getByRole('button', { name: label }).first().click()
}
const overflowInfo = (page) =>
  page.evaluate(() => {
    const de = document.documentElement
    const cw = de.clientWidth
    const culprits = []
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.right > cw + 1) {
        culprits.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} right=${Math.round(r.right)} text="${(el.textContent || '').slice(0, 30)}"`)
        if (culprits.length >= 3) break
      }
    }
    return { sw: de.scrollWidth, cw, culprits }
  })

// ---------------------------------------------------------------- skenario
async function sc1(browser, ids) {
  const sc = 1
  const ctx = await newCtx(browser, 1280)
  const page = await ctx.newPage()
  const reList = /\/api\/motorcycles(\?.*)?$/
  try {
    // 1a. 500
    await page.route(reList, (r) => r.request().method() === 'GET'
      ? r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Boom (QA)', error: null }) })
      : r.continue())
    await page.goto(WEB, { waitUntil: 'domcontentloaded' })
    await page.getByText('Gagal Memuat Daftar Motor').first().waitFor()
    const main = page.locator('main')
    const txt = await main.innerText()
    check(sc, 'Dashboard saat GET /motorcycles=500: tidak ada empty state "Belum Ada Motor" di <main>', !/Belum Ada Motor/i.test(txt), `main="${txt.replace(/\s+/g, ' ').slice(0, 120)}"`)
    check(sc, 'Dashboard: banner error (role=alert) + tombol "Coba lagi" tampil', await page.locator('main [role="alert"]').isVisible() && await page.getByRole('button', { name: 'Coba lagi' }).isVisible())
    const nav = await page.locator('header').innerText()
    note(sc, `Navbar saat error berisi: "${nav.replace(/\s+/g, ' ')}" (teks navbar "Belum ada motor terdaftar" di header, di luar halaman: ${/Belum ada motor/i.test(nav)})`)
    await page.screenshot({ path: shot('s1-dashboard-error.png') })

    await navTo(page, 'Motor Saya')
    await page.getByText('Gagal Memuat Daftar Motor').first().waitFor()
    const txt2 = await main.innerText()
    check(sc, 'Motor Saya saat 500: tidak ada "Belum Ada Motor Terdaftar", ada banner + "Coba lagi"', !/Belum Ada Motor/i.test(txt2) && await page.getByRole('button', { name: 'Coba lagi' }).isVisible())
    await page.screenshot({ path: shot('s1-motor-saya-error.png') })

    // 1b. lepas route, klik Coba lagi
    await page.unroute(reList)
    await page.getByRole('button', { name: 'Coba lagi' }).click()
    await page.locator('select[aria-label="Pilih Motor"]').waitFor({ state: 'visible' })
    await page.waitForTimeout(500)
    const txt3 = await main.innerText()
    check(sc, 'Setelah route dilepas + klik "Coba lagi": banner hilang & daftar motor muncul (brand QA tampil di Motor Saya)', !/Gagal Memuat Daftar Motor/.test(txt3) && /QA-UI-W5/.test(txt3), `main="${txt3.replace(/\s+/g, ' ').slice(0, 100)}"`)
    await page.screenshot({ path: shot('s1-motor-saya-recovered.png') })
    await ctx.close()

    // 1c. delay 3 dtk -> skeleton
    const ctx2 = await newCtx(browser, 1280)
    const p2 = await ctx2.newPage()
    await p2.route(reList, async (r) => {
      if (r.request().method() !== 'GET') return r.continue()
      await sleep(3000)
      return r.continue()
    })
    await p2.goto(WEB, { waitUntil: 'domcontentloaded' })
    await p2.waitForTimeout(1200)
    const busy = await p2.locator('main [aria-busy="true"]').count()
    const t1 = await p2.locator('main').innerText()
    check(sc, 'Delay 3 dtk (Dashboard): skeleton aria-busy tampil & bukan empty state', busy > 0 && !/Belum Ada Motor/i.test(t1), `aria-busy=${busy}, main="${t1.replace(/\s+/g, ' ').slice(0, 80)}"`)
    await p2.screenshot({ path: shot('s1-dashboard-loading.png') })
    await navTo(p2, 'Motor Saya')
    await p2.waitForTimeout(300)
    const busy2 = await p2.locator('main [aria-busy="true"]').count()
    const t2 = await p2.locator('main').innerText()
    check(sc, 'Delay 3 dtk (Motor Saya): skeleton tampil & bukan empty state', busy2 > 0 && !/Belum Ada Motor/i.test(t2), `aria-busy=${busy2}`)
    await p2.locator('select[aria-label="Pilih Motor"]').waitFor({ state: 'visible' })
    check(sc, 'Setelah delay selesai daftar motor muncul', true)
    await ctx2.close()
  } catch (e) {
    check(sc, 'eksepsi skenario 1', false, e.message.split('\n')[0])
    await page.screenshot({ path: shot('s1-exception.png') }).catch(() => {})
    await ctx.close().catch(() => {})
  }
}

async function sc2(browser, ids) {
  const sc = 2
  const ctx = await newCtx(browser, 1280)
  const page = await ctx.newPage()
  try {
    const reqs = []
    page.on('request', (rq) => { if (rq.method() === 'GET' && rq.url().includes('/maintenance')) reqs.push({ t: Date.now(), url: rq.url() }) })
    await page.route(new RegExp(`/api/motorcycles/${ids.A}/maintenance$`), async (r) => { await sleep(4000); return r.continue() })
    await openApp(page)
    await selectMoto(page, ids.B)
    await navTo(page, 'Maintenance')
    await page.getByText('Belum Ada Jadwal Maintenance').waitFor()
    await selectMoto(page, ids.A)
    await selectMoto(page, ids.B) // cepat berganti sebelum respons A (4 dtk) tiba
    await page.waitForTimeout(5500)
    const body = await page.locator('main').innerText()
    check(sc, 'Setelah 4+ dtk, halaman motor B TIDAK menampilkan jadwal A', !body.includes('QA-A-Jadwal'), `main="${body.replace(/\s+/g, ' ').slice(0, 110)}"`)
    check(sc, 'Halaman B menampilkan empty state jadwal (bukan skeleton menggantung)', /Belum Ada Jadwal Maintenance/.test(body) && (await page.locator('main [aria-busy="true"]').count()) === 0)
    await page.screenshot({ path: shot('s2-maintenance-B-after-race.png') })

    // hitung request setelah hapus jadwal: B diberi 1 jadwal, hapus lewat UI
    const sch = await api('POST', `/motorcycles/${ids.B}/maintenance`, { maintenanceType: 'QA-B-Jadwal-Hapus', intervalKm: 2000, intervalDays: 60, lastServiceMileage: 0, lastServiceDate: isoDaysAgo(3) })
    if (sch.status !== 201) throw new Error('gagal buat jadwal B ' + sch.status)
    await page.unroute(new RegExp(`/api/motorcycles/${ids.A}/maintenance$`))
    await selectMoto(page, ids.A)
    await selectMoto(page, ids.B)
    await page.getByText('QA-B-Jadwal-Hapus').waitFor()
    await page.screenshot({ path: shot('s2-maintenance-B-before-delete.png') })
    await page.waitForTimeout(800)
    const before = reqs.length
    await page.getByTitle('Hapus Jadwal').click()
    await page.getByRole('button', { name: 'Ya, Hapus' }).click()
    await page.getByText('Belum Ada Jadwal Maintenance').waitFor()
    await page.waitForTimeout(2500)
    const after = reqs.slice(before).filter((r) => r.url.endsWith(`/motorcycles/${ids.B}/maintenance`))
    check(sc, 'GET maintenance setelah hapus jadwal tepat 1x (tidak dobel)', after.length === 1, `jumlah=${after.length} -> ${after.map((r) => r.url.split('/api')[1]).join(', ')}`)
    await page.screenshot({ path: shot('s2-maintenance-B-after-delete.png') })
    await ctx.close()
  } catch (e) {
    check(sc, 'eksepsi skenario 2', false, e.message.split('\n')[0])
    await page.screenshot({ path: shot('s2-exception.png') }).catch(() => {})
    await ctx.close().catch(() => {})
  }
}

async function sc3(browser, ids) {
  const sc = 3
  for (const vw of [1280, 375]) {
    const ctx = await newCtx(browser, vw)
    const page = await ctx.newPage()
    try {
      await openApp(page)
      await selectMoto(page, ids.O)
      // Dashboard
      await page.waitForTimeout(3000)
      let o = await overflowInfo(page)
      check(sc, `Dashboard @${vw}px: scrollWidth<=clientWidth`, o.sw <= o.cw, `sw=${o.sw} cw=${o.cw} ${o.culprits.join(' | ')}`)
      await page.screenshot({ path: shot(`s3-dashboard-${vw}.png`) })
      // Maintenance
      await navTo(page, 'Maintenance')
      await page.waitForFunction(() => document.body.innerText.includes('mmmmmmmmmm'))
      await page.waitForTimeout(500)
      o = await overflowInfo(page)
      check(sc, `Maintenance @${vw}px (tipe 191 huruf 'm'): scrollWidth<=clientWidth`, o.sw <= o.cw, `sw=${o.sw} cw=${o.cw} ${o.culprits.join(' | ')}`)
      await page.screenshot({ path: shot(`s3-maintenance-${vw}.png`) })
      if (vw === 1280) {
        await page.getByRole('button', { name: /Jadwal Baru|Tambah Jadwal/ }).first().click()
        const ml = await page.locator('[role="dialog"] input[type="text"]').first().getAttribute('maxlength')
        check(sc, 'Input jenis maintenance maxLength=191', ml === '191', `maxlength=${ml}`)
        await page.keyboard.press('Escape')
      }
      // Services
      await navTo(page, 'Riwayat Servis')
      await page.waitForFunction(() => document.body.innerText.includes('nnnnnnnnnn'))
      await page.waitForTimeout(500)
      o = await overflowInfo(page)
      check(sc, `Services @${vw}px (catatan 300 huruf 'n'): scrollWidth<=clientWidth`, o.sw <= o.cw, `sw=${o.sw} cw=${o.cw} ${o.culprits.join(' | ')}`)
      await page.screenshot({ path: shot(`s3-services-${vw}.png`) })
      if (vw === 1280) {
        await page.getByRole('button', { name: /Catat Servis Baru/ }).first().click()
        const st = await page.locator('[role="dialog"] input[type="text"]').first().getAttribute('maxlength')
        const nm = await page.locator('[role="dialog"] textarea').first().getAttribute('maxlength')
        check(sc, 'Input jenis servis maxLength=191', st === '191', `maxlength=${st}`)
        check(sc, 'Textarea catatan servis punya maxLength (API menerima maks 2000; target tugas 500)', nm === '500', `maxlength=${nm}`)
        await page.keyboard.press('Escape')
      }
      await ctx.close()
    } catch (e) {
      check(sc, `eksepsi skenario 3 @${vw}`, false, e.message.split('\n')[0])
      await page.screenshot({ path: shot(`s3-exception-${vw}.png`) }).catch(() => {})
      await ctx.close().catch(() => {})
    }
  }
}

async function sc4(browser, ids) {
  const sc = 4
  ids.L = await mkMoto('QA-UI-W5-L' + 'x'.repeat(100), 'M'.repeat(80), 1000) // merk/model sangat panjang (API mengizinkan sampai 191)
  for (const vw of [375, 320, 1280]) {
    const ctx = await newCtx(browser, vw, 700)
    const page = await ctx.newPage()
    try {
      await openApp(page)
      await selectMoto(page, ids.L) // motor dengan merk/model sangat panjang
      await page.waitForTimeout(1500)
      const o = await overflowInfo(page)
      const hdr = await page.evaluate(() => { const h = document.querySelector('header'); return { sw: h.scrollWidth, cw: h.clientWidth } })
      check(sc, `Navbar @${vw}px (motor bernama panjang): tidak ada scroll horizontal`, o.sw <= o.cw && hdr.sw <= hdr.cw, `html sw=${o.sw}/cw=${o.cw}; header sw=${hdr.sw}/cw=${hdr.cw} ${o.culprits.join(' | ')}`)
      const btn = page.getByRole('button', { name: 'Motor Baru' })
      const box = await btn.boundingBox()
      const label = await btn.getAttribute('aria-label')
      const textVisible = await btn.locator('span').isVisible().catch(() => false)
      check(sc, `Tombol "Motor Baru" @${vw}px di dalam viewport`, box && box.x >= 0 && box.x + box.width <= vw, box ? `x=${Math.round(box.x)} w=${Math.round(box.width)} kanan=${Math.round(box.x + box.width)}` : 'tidak ada box')
      check(sc, `Tombol "Motor Baru" @${vw}px ${vw >= 640 ? 'punya aria-label' : 'berupa ikon (teks disembunyikan) dan aria-label'}="Motor Baru"`, label === 'Motor Baru' && (vw >= 640 || !textVisible), `aria-label=${label} teksTerlihat=${textVisible}`)
      await page.screenshot({ path: shot(`s4-navbar-${vw}.png`) })
      await ctx.close()
    } catch (e) {
      check(sc, `eksepsi skenario 4 @${vw}`, false, e.message.split('\n')[0])
      await page.screenshot({ path: shot(`s4-exception-${vw}.png`) }).catch(() => {})
      await ctx.close().catch(() => {})
    }
  }
  await api('DELETE', `/motorcycles/${ids.L}`)
  created.splice(created.indexOf(ids.L), 1)
}

async function sc5(browser, ids) {
  const sc = 5
  const ctx = await newCtx(browser, 1280)
  const page = await ctx.newPage()
  const samples = ['motor susah dinyalakan saat pagi', 'motor bergetar dan gredek di rpm rendah', 'rem terasa kurang pakem dan berdecit', 'tarikan motor terasa berat dan loyo', 'suara mesin kasar dan ngelitik', 'stang kemudi oleng dan tidak stabil', 'mesin motor cepat panas dan air radiator mendidih']
  try {
    await openApp(page)
    await selectMoto(page, ids.A)
    await navTo(page, 'Rekomendasi')
    await page.getByRole('button', { name: samples[0], exact: true }).click()
    await page.getByText('Hasil Analisis Rule-Based').waitFor()
    await page.screenshot({ path: shot('s5-reco-A-result.png') })
    await selectMoto(page, ids.B)
    await page.waitForTimeout(500)
    const gone = (await page.getByText('Hasil Analisis Rule-Based').count()) === 0
    const val = await page.locator('textarea').inputValue()
    check(sc, 'Hasil rekomendasi motor A hilang setelah ganti ke motor B (dan textarea kosong)', gone && val === '', `hasilMasihAda=${!gone} textarea="${val}"`)
    await page.screenshot({ path: shot('s5-reco-B-cleared.png') })

    // in-flight: POST rekomendasi A ditunda 3 dtk, ganti ke B sebelum selesai
    const reA = new RegExp(`/api/motorcycles/${ids.A}/recommendation$`)
    await page.route(reA, async (r) => { await sleep(3000); return r.continue() })
    await selectMoto(page, ids.A)
    await page.getByRole('button', { name: samples[1], exact: true }).click()
    // chip disabled saat loading
    await page.waitForTimeout(300)
    const disabled = []
    for (const s of samples) disabled.push(await page.getByRole('button', { name: s, exact: true }).isDisabled())
    check(sc, 'Semua chip contoh disabled saat loading', disabled.every(Boolean), `disabled=${disabled.filter(Boolean).length}/${samples.length}`)
    await page.screenshot({ path: shot('s5-reco-chips-disabled.png') })
    await selectMoto(page, ids.B)
    await page.waitForTimeout(4200)
    const stale = await page.getByText('Hasil Analisis Rule-Based').count()
    check(sc, 'Respons rekomendasi A yang terlambat tidak muncul di halaman B', stale === 0, `elemenHasil=${stale}`)
    await page.unroute(reA)
    // chip aktif lagi setelah selesai
    await selectMoto(page, ids.A)
    await page.getByRole('button', { name: samples[2], exact: true }).click()
    await page.getByText('Hasil Analisis Rule-Based').waitFor()
    const enabled = await page.getByRole('button', { name: samples[3], exact: true }).isEnabled()
    check(sc, 'Chip kembali aktif setelah loading selesai', enabled)
    await ctx.close()
  } catch (e) {
    check(sc, 'eksepsi skenario 5', false, e.message.split('\n')[0])
    await page.screenshot({ path: shot('s5-exception.png') }).catch(() => {})
    await ctx.close().catch(() => {})
  }
}

async function sc6(browser, ids) {
  const sc = 6
  const ctx = await newCtx(browser, 1280)
  const page = await ctx.newPage()
  try {
    // data dibuat di setup: motor M (awal 1000) + catatan 1000@kemarin, 1000@hari ini, 1200@10 hari lalu
    await openApp(page)
    await selectMoto(page, ids.M)
    await navTo(page, 'Kilometer')
    await page.getByText('Riwayat Perubahan Kilometer').waitFor()
    await page.locator('tbody tr').first().waitFor()
    const rows = await page.locator('tbody tr').allInnerTexts()
    const tbl = await page.locator('table').innerText()
    const deltas = await page.locator('tbody tr td:last-child').allInnerTexts()
    note(sc, `kolom Kenaikan Jarak: ${JSON.stringify(deltas.map((d) => d.replace(/\s+/g, ' ').trim()))}`)
    check(sc, 'Ada baris selisih negatif (data uji valid) -> "-200 KM"', deltas.some((d) => /-200 KM/.test(d)), JSON.stringify(deltas))
    check(sc, 'Tabel TIDAK memuat "+-"', !tbl.includes('+-'))
    check(sc, 'Selisih nol tidak tampil "+0 KM" (tampil "Tidak berubah")', !/\+0 KM/.test(tbl) && deltas.some((d) => /Tidak berubah/.test(d)))
    check(sc, 'Selisih negatif ditandai anomali', deltas.some((d) => /anomali/i.test(d)))
    await page.screenshot({ path: shot('s6-mileage-table.png') })
    await ctx.close()
  } catch (e) {
    check(sc, 'eksepsi skenario 6', false, e.message.split('\n')[0])
    await page.screenshot({ path: shot('s6-exception.png') }).catch(() => {})
    await ctx.close().catch(() => {})
  }
}

async function sc7(browser, ids) {
  const sc = 7
  for (const vw of [1280, 375]) {
    const ctx = await newCtx(browser, vw)
    const page = await ctx.newPage()
    try {
      await openApp(page)
      const trigger = page.getByRole('button', { name: 'Motor Baru' })
      await trigger.click()
      const dlg = page.locator('[role="dialog"]')
      await dlg.waitFor()
      await page.waitForTimeout(300)
      const inside = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
      check(sc, `Modal @${vw}: fokus awal di dalam dialog`, await inside(), await page.evaluate(() => document.activeElement?.tagName + ':' + (document.activeElement?.getAttribute('type') || '')))
      const lab = await page.evaluate(() => {
        const d = document.querySelector('[role="dialog"]')
        const id = d.getAttribute('aria-labelledby')
        const t = id ? document.getElementById(id) : null
        return { id, title: t?.textContent || null, modal: d.getAttribute('aria-modal') }
      })
      check(sc, `Modal @${vw}: aria-labelledby menunjuk judul`, !!lab.id && !!lab.title, JSON.stringify(lab))
      const labels = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] input, [role="dialog"] textarea, [role="dialog"] select')].map((i) => ({ t: i.type, n: i.labels ? i.labels.length : 0 })))
      check(sc, `Modal @${vw}: semua input form terhubung ke <label> (labels.length>0)`, labels.length > 0 && labels.every((l) => l.n > 0), JSON.stringify(labels))
      let allIn = true
      for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); if (!(await inside())) allIn = false }
      for (let i = 0; i < 6; i++) { await page.keyboard.press('Shift+Tab'); if (!(await inside())) allIn = false }
      check(sc, `Modal @${vw}: 14x Tab + 6x Shift+Tab tetap di dalam dialog`, allIn)
      await page.screenshot({ path: shot(`s7-modal-${vw}.png`) })
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
      const closed = (await dlg.count()) === 0
      const focusBack = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
      check(sc, `Modal @${vw}: Escape menutup & fokus kembali ke tombol "Motor Baru"`, closed && focusBack === 'Motor Baru', `closed=${closed} aktif=${focusBack}`)
      await trigger.click(); await dlg.waitFor(); await page.getByRole('button', { name: 'Batal' }).click(); await page.waitForTimeout(300)
      const focusBack2 = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
      check(sc, `Modal @${vw}: tombol Batal menutup & fokus kembali ke pemicu`, focusBack2 === 'Motor Baru', `aktif=${focusBack2}`)
      const status = await page.evaluate(() => { const e = document.querySelector('[role="status"]'); return e ? { live: e.getAttribute('aria-live') } : null })
      check(sc, `Toast container @${vw}: role=status ada`, !!status, JSON.stringify(status))

      if (vw === 375) {
        const vis = await page.evaluate(() => getComputedStyle(document.querySelector('aside')).visibility)
        await page.evaluate(() => document.activeElement && document.activeElement.blur())
        let landed = 0
        for (let i = 0; i < 40; i++) {
          await page.keyboard.press('Tab')
          if (await page.evaluate(() => !!document.activeElement?.closest('aside'))) landed++
        }
        check(sc, 'Drawer tertutup @375: aside visibility=hidden dan 40x Tab tidak pernah mendarat di dalamnya', vis === 'hidden' && landed === 0, `visibility=${vis} mendarat=${landed}`)
        const progHidden = await page.evaluate(() => { document.querySelector('aside nav button').focus(); return !!document.activeElement?.closest('aside') })
        check(sc, 'Drawer tertutup: focus() terprogram pada tombol di dalam aside tidak berhasil', !progHidden, `bisaDifokus=${progHidden}`)
        await page.getByRole('button', { name: 'Buka Menu' }).click()
        await page.waitForTimeout(500)
        const vis2 = await page.evaluate(() => getComputedStyle(document.querySelector('aside')).visibility)
        const progOpen = await page.evaluate(() => { document.querySelector('aside nav button').focus(); return !!document.activeElement?.closest('aside') })
        check(sc, 'Kontrol positif: drawer terbuka -> terlihat & tombol di dalamnya bisa difokus', vis2 === 'visible' && progOpen, `visibility=${vis2} bisaDifokus=${progOpen}`)
        await page.screenshot({ path: shot('s7-drawer-open-375.png') })
      }
      await ctx.close()
    } catch (e) {
      check(sc, `eksepsi skenario 7 @${vw}`, false, e.message.split('\n')[0])
      await page.screenshot({ path: shot(`s7-exception-${vw}.png`) }).catch(() => {})
      await ctx.close().catch(() => {})
    }
  }
}

const rp = (n) => `Rp ${Math.round(n).toLocaleString('id-ID')}`
async function sc8(browser, ids, year) {
  const sc = 8
  const ctx = await newCtx(browser, 1280)
  const page = await ctx.newPage()
  try {
    await openApp(page)
    await selectMoto(page, ids.S)
    await navTo(page, 'Riwayat Servis')
    await page.locator('tbody tr').first().waitFor()
    const val = async (label) => (await page.getByText(label, { exact: true }).locator('xpath=following-sibling::div').first().innerText()).replace(/\s+/g, ' ').trim()
    const total = 50000 + 150000 + 25000
    check(sc, 'Kartu Total Biaya Perawatan = Rp 225.000', (await val('Total Biaya Perawatan')) === rp(total), await val('Total Biaya Perawatan'))
    check(sc, `Kartu Biaya Tahun Ini = Rp 200.000 (servis ${year - 1} tidak dihitung)`, (await val('Biaya Tahun Ini')) === rp(200000), await val('Biaya Tahun Ini'))
    check(sc, 'Kartu Rata-rata per Servis = Rp 75.000', (await val('Rata-rata per Servis')) === rp(75000), await val('Rata-rata per Servis'))
    check(sc, 'Kartu Total Servis Dilakukan = 3 kali', (await val('Total Servis Dilakukan')) === '3 kali', await val('Total Servis Dilakukan'))
    await page.screenshot({ path: shot('s8-services-summary.png') })

    const names = () => page.locator('tbody tr td:first-child').allInnerTexts().then((a) => a.map((s) => s.trim()))
    const search = page.locator('input[aria-label="Cari servis"]')
    await search.fill('cvt'); await page.waitForTimeout(200)
    let n = await names()
    check(sc, 'Pencarian "cvt" (jenis servis, case-insens) -> hanya Servis CVT', n.length === 1 && n[0] === 'Servis CVT', JSON.stringify(n))
    await search.fill('ngk'); await page.waitForTimeout(200)
    n = await names()
    check(sc, 'Pencarian "ngk" (di catatan) -> hanya Ganti Busi', n.length === 1 && n[0] === 'Ganti Busi', JSON.stringify(n))
    await search.fill('zzzz'); await page.waitForTimeout(200)
    n = await names()
    check(sc, 'Pencarian tak cocok -> 0 baris + pesan "Tidak ada servis yang cocok"', n.length === 0 && (await page.getByText('Tidak ada servis yang cocok').count()) === 1, JSON.stringify(n))
    await page.screenshot({ path: shot('s8-services-search-empty.png') })
    await search.fill('')
    const key = page.locator('select[aria-label="Urutkan berdasarkan"]')
    const dir = page.locator('select[aria-label="Arah urutan"]')
    const order = async (k, d) => { await key.selectOption(k); await dir.selectOption(d); await page.waitForTimeout(200); return names() }
    let r = await order('date', 'desc'); check(sc, 'Urut Tanggal terbaru dulu: Oli, CVT, Busi', JSON.stringify(r) === JSON.stringify(['Ganti Oli', 'Servis CVT', 'Ganti Busi']), JSON.stringify(r))
    r = await order('date', 'asc'); check(sc, 'Urut Tanggal terlama dulu: Busi, CVT, Oli', JSON.stringify(r) === JSON.stringify(['Ganti Busi', 'Servis CVT', 'Ganti Oli']), JSON.stringify(r))
    r = await order('cost', 'desc'); check(sc, 'Urut Biaya terbesar: CVT, Oli, Busi', JSON.stringify(r) === JSON.stringify(['Servis CVT', 'Ganti Oli', 'Ganti Busi']), JSON.stringify(r))
    r = await order('cost', 'asc'); check(sc, 'Urut Biaya terkecil: Busi, Oli, CVT', JSON.stringify(r) === JSON.stringify(['Ganti Busi', 'Ganti Oli', 'Servis CVT']), JSON.stringify(r))
    r = await order('mileage', 'desc'); check(sc, 'Urut Kilometer terbesar: Busi(3000), CVT(2000), Oli(1100)', JSON.stringify(r) === JSON.stringify(['Ganti Busi', 'Servis CVT', 'Ganti Oli']), JSON.stringify(r))
    await page.screenshot({ path: shot('s8-services-sorted.png') })
    await order('date', 'desc')

    // CSV penuh
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Ekspor CSV' }).click()])
    const fname = dl.suggestedFilename()
    const fp = shot('s8-export-full.csv')
    await dl.saveAs(fp)
    const raw = fs.readFileSync(fp, 'utf8')
    const hasBom = raw.charCodeAt(0) === 0xfeff
    const csv = raw.replace(/^﻿/, '')
    const rows = csv.split('\r\n')
    note(sc, `file=${fname} BOM=${hasBom} isi=${JSON.stringify(csv)}`)
    check(sc, 'Unduhan CSV bernama riwayat-servis-YYYY-MM-DD.csv', /^riwayat-servis-\d{4}-\d{2}-\d{2}\.csv$/.test(fname), fname)
    check(sc, 'CSV header = Jenis Servis,Tanggal,Kilometer,Biaya,Catatan', rows[0] === 'Jenis Servis,Tanggal,Kilometer,Biaya,Catatan', rows[0])
    const exp = [
      `Ganti Oli,${year}-06-15,1100,50000,Oli SPX2`,
      `Servis CVT,${year}-03-10,2000,150000,'=cmd|' /C calc'!A0`,
      `Ganti Busi,${year - 1}-09-01,3000,25000,Busi NGK`,
    ]
    check(sc, 'CSV memuat 3 baris data sesuai (urutan tanggal desc)', rows.length === 4 && exp.every((e, i) => rows[i + 1] === e), JSON.stringify(rows.slice(1)))
    const danger = rows.find((x) => x.includes('cmd|'))
    check(sc, 'Sel berbahaya "=cmd|..." diawali tanda kutip tunggal', !!danger && danger.split(',').slice(4).join(',').startsWith("'=cmd"), danger)
    check(sc, 'Tidak ada sel CSV yang diawali "=" mentah', !rows.some((x) => x.split(',').some((c) => c.startsWith('='))))

    // CSV terfilter (ikut pencarian)
    await search.fill('busi'); await page.waitForTimeout(200)
    const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Ekspor CSV' }).click()])
    await dl2.saveAs(shot('s8-export-filtered.csv'))
    const rows2 = fs.readFileSync(shot('s8-export-filtered.csv'), 'utf8').replace(/^﻿/, '').split('\r\n')
    check(sc, 'CSV terfilter ("busi") hanya header + 1 baris', rows2.length === 2 && rows2[1] === exp[2], JSON.stringify(rows2))
    await ctx.close()
  } catch (e) {
    check(sc, 'eksepsi skenario 8', false, e.message.split('\n')[0])
    await page.screenshot({ path: shot('s8-exception.png') }).catch(() => {})
    await ctx.close().catch(() => {})
  }
}

async function sc9(ids) {
  const sc = 9
  try {
    const before = await api('GET', '/motorcycles')
    const nBefore = before.json.data.length
    const r1 = await api('PUT', `/motorcycles/${ids.B}`, { brand: 'x'.repeat(5000) })
    check(sc, 'PUT brand 5000 karakter -> 400 (bukan 500)', r1.status === 400, `status=${r1.status} msg=${r1.json?.message}`)
    const chk = await api('GET', `/motorcycles/${ids.B}`)
    check(sc, 'Brand motor tidak berubah setelah PUT ditolak', chk.json?.data?.brand === 'QA-UI-W5-B', chk.json?.data?.brand)
    const r2 = await api('PUT', `/maintenance/${ids.schedO}`, { intervalDays: 2147483647 })
    check(sc, 'PUT intervalDays 2147483647 -> 400', r2.status === 400, `status=${r2.status} msg=${r2.json?.message}`)
    const r2b = await api('PUT', `/maintenance/${ids.schedO}`, { intervalKm: 2147483648 })
    check(sc, 'PUT intervalKm 2147483648 -> 400 (tambahan)', r2b.status === 400, `status=${r2b.status}`)
    const r3 = await api('DELETE', '/motorcycles/1abc')
    const after = await api('GET', '/motorcycles')
    check(sc, 'DELETE /motorcycles/1abc -> 400', r3.status === 400, `status=${r3.status} msg=${r3.json?.message}`)
    const nAfter = after.json.data.length
    check(sc, 'Jumlah motor sama sebelum/sesudah DELETE 1abc; motor id 1 tidak terhapus', nBefore === nAfter && (after.json.data.some((m) => m.id === 1) === before.json.data.some((m) => m.id === 1)), `sebelum=${nBefore} sesudah=${nAfter}`)
  } catch (e) {
    check(sc, 'eksepsi skenario 9', false, e.message.split('\n')[0])
  }
}

async function sc10() {
  const sc = 10
  const out = []
  for (let i = 0; i < 3; i++) {
    const r = await api('GET', '/motorcycles')
    out.push({ status: r.status, ms: r.ms })
  }
  note(sc, `3x GET /api/motorcycles berurutan: ${out.map((o, i) => `#${i + 1} ${o.status} ${o.ms}ms`).join(' | ')}`)
  check(sc, 'Ketiga GET /motorcycles berstatus 200', out.every((o) => o.status === 200), JSON.stringify(out))
  note(sc, 'Cold start tidak bisa dipaksa; angka di atas apa adanya (bukan bukti perbaikan cold start).')
}

// ---------------------------------------------------------------- main
const t0 = Date.now()
const ids = {}
let browser
log(`# QA-UI Wave 5 - ${new Date().toISOString()}`)
log(`WEB=${WEB}`)
log(`API=${API}`)
try {
  // setup data (via API Preview)
  const year = new Date().getFullYear()
  ids.A = await mkMoto('QA-UI-W5-A', 'Alpha', 1000)
  ids.B = await mkMoto('QA-UI-W5-B', 'Beta', 1000)
  ids.O = await mkMoto('QA-UI-W5-O', 'Overflow', 1000)
  ids.M = await mkMoto('QA-UI-W5-M', 'Mileage', 1000)
  ids.S = await mkMoto('QA-UI-W5-S', 'Servis', 1000)
  let r = await api('POST', `/motorcycles/${ids.A}/maintenance`, { maintenanceType: 'QA-A-Jadwal-Oli', intervalKm: 2000, intervalDays: 60, lastServiceMileage: 0, lastServiceDate: isoDaysAgo(5) })
  if (r.status !== 201) throw new Error('setup jadwal A gagal ' + r.status)
  r = await api('POST', `/motorcycles/${ids.O}/maintenance`, { maintenanceType: 'm'.repeat(191), intervalKm: 2000, intervalDays: 60, lastServiceMileage: 0, lastServiceDate: isoDaysAgo(5) })
  if (r.status !== 201) throw new Error('setup jadwal O gagal ' + r.status + JSON.stringify(r.json))
  ids.schedO = r.json.data.id
  r = await api('POST', `/motorcycles/${ids.O}/services`, { serviceType: 'Servis Overflow', serviceDate: isoDaysAgo(2), mileage: 1000, cost: 10000, notes: 'n'.repeat(300) })
  if (r.status !== 201) throw new Error('setup servis O gagal ' + r.status + JSON.stringify(r.json))
  // M: selisih nol dan negatif (urut tanggal desc: 1000, 1000, 1000, 1200)
  for (const [mil, d] of [[1000, 1], [1000, 0], [1200, 10]]) {
    r = await api('POST', `/motorcycles/${ids.M}/mileage`, { mileage: mil, recordedAt: isoDaysAgo(d) })
    if (r.status !== 201) throw new Error('setup mileage M gagal ' + r.status + JSON.stringify(r.json))
  }
  // S: 3 servis
  const svc = [
    { serviceType: 'Ganti Oli', serviceDate: `${year}-06-15T12:00:00.000Z`, mileage: 1100, cost: 50000, notes: 'Oli SPX2' },
    { serviceType: 'Servis CVT', serviceDate: `${year}-03-10T12:00:00.000Z`, mileage: 2000, cost: 150000, notes: "=cmd|' /C calc'!A0" },
    { serviceType: 'Ganti Busi', serviceDate: `${year - 1}-09-01T12:00:00.000Z`, mileage: 3000, cost: 25000, notes: 'Busi NGK' },
  ]
  for (const s of svc) {
    r = await api('POST', `/motorcycles/${ids.S}/services`, s)
    if (r.status !== 201) throw new Error('setup servis S gagal ' + r.status + JSON.stringify(r.json))
  }
  log(`Data uji dibuat: ${JSON.stringify(ids)}`)

  browser = await chromium.launch()
  // gerbang keamanan: pastikan web Preview memanggil API Preview, bukan production
  {
    const ctx = await newCtx(browser, 1280)
    const p = await ctx.newPage()
    const apiHosts = new Set()
    p.on('request', (rq) => { if (rq.url().includes('/api/motorcycles')) apiHosts.add(new URL(rq.url()).hostname) })
    await openApp(p)
    await ctx.close()
    check(0, 'Web Preview memanggil API Preview (bukan production)', apiHosts.size === 1 && apiHosts.has(API_HOST) && prodHits.length === 0, `host API terlihat=${[...apiHosts].join(',')} prodDiblokir=${prodHits.length}`)
    if (!(apiHosts.size === 1 && apiHosts.has(API_HOST))) throw new Error('ABORT: web memanggil host API tak terduga; skenario UI dihentikan demi keamanan production')
  }

  await sc1(browser, ids)
  await sc2(browser, ids)
  await sc3(browser, ids)
  await sc4(browser, ids)
  await sc5(browser, ids)
  await sc6(browser, ids)
  await sc7(browser, ids)
  await sc8(browser, ids, year)
  await sc9(ids)
  await sc10()
} catch (e) {
  log(`[ERROR] ${e.message}`)
} finally {
  if (browser) await browser.close().catch(() => {})
  // pembersihan
  const del = []
  for (const id of created) {
    const d = await api('DELETE', `/motorcycles/${id}`).catch((e) => ({ status: 'ERR ' + e.message }))
    del.push(`${id}:${d.status}`)
  }
  const left = await api('GET', '/motorcycles').catch(() => null)
  const remain = left?.json?.data?.filter((m) => created.includes(m.id)).length
  log(`Cleanup DELETE motor buatan QA: ${del.join(' ')} ; sisa data QA di Preview=${remain}`)
  log(`Host yang diakses browser: ${[...hostsSeen].sort().join(', ')}`)
  log(`Request ke host production (diblokir): ${prodHits.length}`)
  const pass = results.filter((x) => x.pass).length
  const fail = results.filter((x) => !x.pass)
  log(`\nRINGKASAN: ${pass} PASS, ${fail.length} FAIL, total ${results.length}; durasi ${Math.round((Date.now() - t0) / 1000)} dtk`)
  for (const f of fail) log(`  FAIL #${f.sc} ${f.name} :: ${f.detail}`)
  fs.writeFileSync(path.join(HERE, 'ui-preview.txt'), lines.join('\n') + '\n', 'utf8')
}
