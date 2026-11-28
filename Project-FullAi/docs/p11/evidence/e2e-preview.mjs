// E2E against the API preview (preview DB). Usage: node e2e.mjs <apiBase>
const base = process.argv[2].replace(/\/+$/, '') + '/api'
let pass = 0, fail = 0
const today = new Date().toISOString().slice(0, 10)
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)

async function call(method, path, body) {
  const r = await fetch(base + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  let json = null
  try { json = await r.json() } catch {}
  return { status: r.status, json }
}
function check(name, cond, info = '') {
  if (cond) pass++; else fail++
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`)
}

console.log(`E2E P11 — ${new Date().toISOString()} — ${base}\n`)

// 1. Motorcycle
let r = await call('POST', '/motorcycles', { brand: 'Honda', model: 'Vario 125 E2E', year: 2022, currentMileage: 12000 })
check('Motorcycle: create → 201/200', r.status < 300 && r.json?.data?.id, `status ${r.status}`)
const id = r.json?.data?.id
r = await call('POST', '/motorcycles', { brand: '', model: 'X', year: 2022, currentMileage: 1 })
check('Motorcycle: empty brand → 400', r.status === 400, `status ${r.status}`)
r = await call('GET', `/motorcycles/${id}`)
check('Motorcycle: get by id', r.status === 200 && r.json?.data?.model === 'Vario 125 E2E', `status ${r.status}`)
r = await call('GET', '/motorcycles/0')
check('Motorcycle: id 0 → 400', r.status === 400, `status ${r.status}`)
r = await call('GET', '/motorcycles/99999999')
check('Motorcycle: unknown id → 404', r.status === 404, `status ${r.status}`)
r = await call('PUT', `/motorcycles/${id}`, { currentMileage: 11000 })
check('Motorcycle: lower km on update → 400', r.status === 400, `status ${r.status}`)

// 2. Mileage
r = await call('POST', `/motorcycles/${id}/mileage`, { mileage: 12500, recordedAt: today })
check('Mileage: add 12500 km', r.status < 300, `status ${r.status}`)
r = await call('POST', `/motorcycles/${id}/mileage`, { mileage: 12400, recordedAt: today })
check('Mileage: lower km → 400', r.status === 400, `status ${r.status}`)
r = await call('POST', `/motorcycles/${id}/mileage`, { mileage: '', recordedAt: today })
check('Mileage: empty km → 400 (BUG-019)', r.status === 400, `status ${r.status}`)
r = await call('GET', `/motorcycles/${id}/mileage`)
check('Mileage: history lists record', r.status === 200 && JSON.stringify(r.json).includes('12500'), `status ${r.status}`)

// 4. Maintenance (before service so the service syncs it)
r = await call('POST', `/motorcycles/${id}/maintenance`, {
  maintenanceType: 'Ganti Oli', intervalKm: 2000, intervalDays: 60, lastServiceMileage: 10000, lastServiceDate: daysAgo(70),
})
check('Maintenance: create schedule', r.status < 300, `status ${r.status}`)
const schedId = r.json?.data?.id
r = await call('GET', `/motorcycles/${id}/maintenance`)
const sched = r.json?.data?.schedules?.find?.((s) => s.id === schedId) ?? r.json?.data?.schedules?.[0]
check('Maintenance: status computed OVERDUE (12500 km ≥ 12000, 70 > 60 days)', sched?.status === 'OVERDUE', `status ${sched?.status}`)
r = await call('POST', `/motorcycles/${id}/maintenance`, {
  maintenanceType: 'Busi', intervalKm: 0, intervalDays: 60, lastServiceMileage: 0, lastServiceDate: today,
})
check('Maintenance: intervalKm 0 → 400', r.status === 400, `status ${r.status}`)

// 5. Health score (with OVERDUE item)
r = await call('GET', `/motorcycles/${id}/health-score`)
const scoreBefore = r.json?.data?.healthScore?.score
check('Health score: returns 0–100 with reasons', r.status === 200 && scoreBefore >= 0 && scoreBefore <= 100, `score ${scoreBefore}`)

// 3. Service (syncs maintenance)
r = await call('POST', `/motorcycles/${id}/services`, { serviceType: 'Ganti Oli', serviceDate: today, mileage: 12600, cost: 65000, notes: 'E2E' })
check('Service: create', r.status < 300, `status ${r.status}`)
const svcId = r.json?.data?.id ?? r.json?.data?.service?.id
r = await call('GET', `/motorcycles/${id}/maintenance`)
const synced = r.json?.data?.schedules?.find?.((s) => s.id === schedId)
check('Service→Maintenance: schedule synced to 12600 km', synced?.lastServiceMileage === 12600, `last ${synced?.lastServiceMileage}, status ${synced?.status}`)
r = await call('GET', `/motorcycles/${id}/health-score`)
check('Health score: improves after service', r.json?.data?.healthScore?.score > scoreBefore, `${scoreBefore} → ${r.json?.data?.healthScore?.score}`)
r = await call('PUT', `/services/${svcId}`, { mileage: 12700 })
check('Service: update', r.status === 200, `status ${r.status}`)
r = await call('GET', `/motorcycles/${id}/maintenance`)
const resynced = r.json?.data?.schedules?.find?.((s) => s.id === schedId)
check('Service edit → schedule resynced (BUG-018)', resynced?.lastServiceMileage === 12700, `last ${resynced?.lastServiceMileage}`)
r = await call('GET', '/motorcycles/99999999/services')
check('Service: unknown motorcycle → 404 (BUG-017)', r.status === 404, `status ${r.status}`)

// 6. Recommendation
r = await call('POST', `/motorcycles/${id}/recommendation`, { complaint: 'motor susah nyala di pagi hari' })
check('Recommendation: rule matched + disclaimer', r.status === 200 && JSON.stringify(r.json).toLowerCase().includes('disclaimer'), `status ${r.status}`)
r = await call('POST', `/motorcycles/${id}/recommendation`, { complaint: 'ab' })
check('Recommendation: < 3 chars → 400', r.status === 400, `status ${r.status}`)
r = await call('POST', `/motorcycles/${id}/recommendation`, { complaint: 'a'.repeat(501) })
check('Recommendation: > 500 chars → 400', r.status === 400, `status ${r.status}`)

// Dashboard + misc
r = await call('GET', `/motorcycles/${id}/dashboard`)
check('Dashboard: loads with totalServices = 1', r.status === 200 && r.json?.data?.summary?.totalServices === 1, `status ${r.status}, total ${r.json?.data?.summary?.totalServices}`)
r = await call('GET', '/does-not-exist')
check('Unknown route → JSON 404 (BUG-012)', r.status === 404 && r.json?.success === false, `status ${r.status}`)

// Cleanup
r = await call('DELETE', `/services/${svcId}`)
check('Service: delete', r.status === 200, `status ${r.status}`)
r = await call('DELETE', `/maintenance/${schedId}`)
check('Maintenance: delete', r.status === 200, `status ${r.status}`)
r = await call('DELETE', `/motorcycles/${id}`)
check('Motorcycle: delete (cascade)', r.status === 200, `status ${r.status}`)
r = await call('GET', `/motorcycles/${id}`)
check('Motorcycle: gone after delete → 404', r.status === 404, `status ${r.status}`)

console.log(`\nTOTAL: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
