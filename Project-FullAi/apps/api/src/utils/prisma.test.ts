import '../tests/helpers/testEnv.js'
import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'

import { buildDatasourceUrl, createPrismaClient } from './prisma.js'

// Fake TiDB Cloud host: the client connects lazily, so no network traffic happens here.
const TIDB_URL = 'mysql://user:pass@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/app'

afterEach(() => mock.restoreAll())

// P13-01 (#1): the TiDB adapter branch always threw and silently fell back to a client
// without the TLS/timeout URL, so cold-start queries failed with a 500.
test('P13-01: createPrismaClient builds a TiDB client without falling back', async () => {
  const warn = mock.method(console, 'warn', () => {})

  const client = createPrismaClient(TIDB_URL)

  assert.equal(warn.mock.callCount(), 0)
  await client.$disconnect()
})

test('P13-01: remote URL gets strict TLS, a single connection and wake-up timeouts', () => {
  assert.equal(
    buildDatasourceUrl(TIDB_URL),
    `${TIDB_URL}?sslaccept=strict&connection_limit=1&connect_timeout=15&pool_timeout=15`
  )
})

test('P13-01: parameters already in the URL are kept and not duplicated', () => {
  assert.equal(
    buildDatasourceUrl(`${TIDB_URL}?sslaccept=accept_invalid_certs&connect_timeout=30`),
    `${TIDB_URL}?sslaccept=accept_invalid_certs&connect_timeout=30&connection_limit=1&pool_timeout=15`
  )
})

test('P13-01: local MySQL URL is left untouched', () => {
  const local = 'mysql://user:pass@localhost:3306/app'
  assert.equal(buildDatasourceUrl(local), local)
  assert.equal(buildDatasourceUrl('mysql://user:pass@127.0.0.1:3306/app'), 'mysql://user:pass@127.0.0.1:3306/app')
})
