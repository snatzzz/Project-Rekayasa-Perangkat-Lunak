import { daysAgo, invoke, makeMotorcycle, makeSchedule, restorePrisma, stubPrisma } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

import { getDashboardData } from './dashboard.controller.js'

afterEach(() => restorePrisma())

function makeDashboardMotorcycle(overrides: Record<string, unknown> = {}) {
  return {
    ...makeMotorcycle({ currentMileage: 10000 }),
    mileageRecords: [],
    serviceHistories: [],
    maintenanceSchedules: [],
    ...overrides,
  }
}

test('rejects id 0 with 400 without querying the database', async () => {
  const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeDashboardMotorcycle())

  const { res } = await invoke(getDashboardData, { params: { id: '0' } })

  assert.equal(res.statusCode, 400)
  assert.equal(findUnique.mock.callCount(), 0)
})

test('responds 404 when the motorcycle does not exist', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => null)

  const { res } = await invoke(getDashboardData, { params: { id: '1' } })

  assert.equal(res.statusCode, 404)
  assert.deepEqual(res.body, { success: false, message: 'Motor tidak ditemukan', error: null })
})

test('loads the latest 5 mileage records and services plus all schedules in stable order', async () => {
  const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeDashboardMotorcycle())

  await invoke(getDashboardData, { params: { id: '2' } })

  assert.deepEqual(findUnique.mock.calls[0].arguments[0], {
    where: { id: 2 },
    include: {
      mileageRecords: { orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }], take: 5 },
      serviceHistories: { orderBy: [{ serviceDate: 'desc' }, { id: 'desc' }], take: 5 },
      maintenanceSchedules: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
      _count: { select: { serviceHistories: true } },
    },
  })
})

test('returns an empty dashboard with INSUFFICIENT_DATA for a motorcycle without data', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => makeDashboardMotorcycle())

  const { res } = await invoke(getDashboardData, { params: { id: '1' } })

  assert.equal(res.statusCode, 200)
  const { data } = res.body
  assert.equal(data.healthScore.status, 'INSUFFICIENT_DATA')
  assert.deepEqual(data.summary, {
    currentMileage: 10000,
    totalSchedules: 0,
    dueSoonCount: 0,
    overdueCount: 0,
    dueCount: 0,
    upcomingCount: 0,
    totalServices: 0,
  })
  assert.deepEqual(data.closestMaintenance, [])
  assert.deepEqual(data.overdueMaintenance, [])
  assert.deepEqual(data.recentServices, [])
  assert.deepEqual(data.recentMileage, [])
})

test('splits overdue items out and lists the 3 closest non-overdue schedules by remaining km', async () => {
  stubPrisma('motorcycle', 'findUnique', async () =>
    makeDashboardMotorcycle({
      maintenanceSchedules: [
        makeSchedule({ id: 1, lastServiceMileage: 5000, intervalKm: 2000 }), // -3000 OVERDUE
        makeSchedule({ id: 2, lastServiceMileage: 9500, intervalKm: 5000 }), // 4500 UPCOMING
        makeSchedule({ id: 3, lastServiceMileage: 8000, intervalKm: 2150 }), // 150 DUE SOON
        makeSchedule({ id: 4, lastServiceMileage: 8000, intervalKm: 5000 }), // 3000 UPCOMING
        makeSchedule({ id: 5, lastServiceMileage: 9000, intervalKm: 5000 }), // 4000 UPCOMING
      ],
    })
  )

  const { res } = await invoke(getDashboardData, { params: { id: '1' } })

  const { data } = res.body
  assert.deepEqual(
    data.closestMaintenance.map((s: { id: number }) => s.id),
    [3, 4, 5]
  )
  assert.deepEqual(
    data.overdueMaintenance.map((s: { id: number }) => s.id),
    [1]
  )
  assert.equal(data.allSchedules.length, 5)
  assert.equal(data.summary.overdueCount, 1)
  assert.equal(data.summary.dueSoonCount, 1)
  assert.equal(data.summary.upcomingCount, 3)
})

test('forwards a database error to next', async () => {
  const dbError = new Error('db down')
  stubPrisma('motorcycle', 'findUnique', async () => {
    throw dbError
  })

  const { res, next } = await invoke(getDashboardData, { params: { id: '1' } })

  assert.equal(next.mock.calls[0].arguments[0], dbError)
  assert.equal(res.statusCode, undefined)
})

test(
  'reports the total number of services, not just the 5 loaded for the recent list',
  async () => {
    const allServices = Array.from({ length: 7 }, (_, i) => ({
      id: i + 1,
      motorcycleId: 1,
      serviceType: 'Ganti Oli',
      serviceDate: daysAgo(i + 1),
      mileage: 9000,
      cost: 50000,
      notes: null,
      createdAt: daysAgo(i + 1),
    }))
    // Behave like Prisma: honour the `take` the controller asks for.
    stubPrisma('motorcycle', 'findUnique', async (args: any) =>
      makeDashboardMotorcycle({
        serviceHistories: allServices.slice(0, args.include.serviceHistories.take),
        _count: { serviceHistories: allServices.length },
      })
    )

    const { res } = await invoke(getDashboardData, { params: { id: '1' } })

    assert.equal(res.body.data.summary.totalServices, 7)
  }
)

test('orders closestMaintenance by status rank before remaining km', async () => {
  // DUE SOON has far fewer km left than the DUE item, but DUE outranks it.
  const dueSoonFewKm = makeSchedule({ id: 1, maintenanceType: 'Servis CVT', intervalKm: 1000, lastServiceMileage: 9060, intervalDays: 365 })
  const dueManyKm = makeSchedule({ id: 2, maintenanceType: 'Ganti Oli', intervalKm: 20000, lastServiceMileage: -9500, intervalDays: 365 })
  const upcoming = makeSchedule({ id: 3, maintenanceType: 'Busi', intervalKm: 8000, lastServiceMileage: 9000, intervalDays: 365 })
  stubPrisma('motorcycle', 'findUnique', async () =>
    makeDashboardMotorcycle({ maintenanceSchedules: [upcoming, dueSoonFewKm, dueManyKm] })
  )

  const { res } = await invoke(getDashboardData, { params: { id: '1' } })

  const closest = res.body.data.closestMaintenance
  assert.deepEqual(closest.map((s: any) => [s.maintenanceType, s.status]), [
    ['Ganti Oli', 'DUE'],
    ['Servis CVT', 'DUE SOON'],
    ['Busi', 'UPCOMING'],
  ])
})

test('orders overdueMaintenance by the smaller km/day fraction of the interval', async () => {
  // A: 2000 of 100000 km over (2%), B: 500 of 1000 km over (50%) -> B is more overdue relative to its interval.
  const a = makeSchedule({ id: 1, maintenanceType: 'A', intervalKm: 100000, lastServiceMileage: -92000, intervalDays: 365, lastServiceDate: daysAgo(1) })
  const b = makeSchedule({ id: 2, maintenanceType: 'B', intervalKm: 1000, lastServiceMileage: 8500, intervalDays: 365, lastServiceDate: daysAgo(1) })
  stubPrisma('motorcycle', 'findUnique', async () => makeDashboardMotorcycle({ maintenanceSchedules: [a, b] }))

  const { res } = await invoke(getDashboardData, { params: { id: '1' } })

  assert.deepEqual(res.body.data.overdueMaintenance.map((s: any) => s.maintenanceType), ['B', 'A'])
})
