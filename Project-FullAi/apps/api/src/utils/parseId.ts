// Route ids map to MySQL INT primary keys. parseInt() accepted '1abc' as 1 and let ids beyond
// the column range reach the database, so only plain positive integers within INT are allowed.
const MAX_INT = 2147483647

export function parseId(raw: unknown): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null
  const id = Number(raw)
  return id > 0 && id <= MAX_INT ? id : null
}
