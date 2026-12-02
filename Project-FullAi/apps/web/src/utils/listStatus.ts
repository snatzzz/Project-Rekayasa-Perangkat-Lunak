export type ListStatus = 'loading' | 'error' | 'empty' | 'ready'

export interface ListStatusInput {
  loading: boolean
  error: string | null
  count: number
}

// Menentukan apa yang boleh dirender untuk daftar motor.
// Empty state hanya sah bila tidak loading dan tidak error.
export function getListStatus({ loading, error, count }: ListStatusInput): ListStatus {
  if (count > 0) return 'ready'
  if (loading) return 'loading'
  if (error) return 'error'
  return 'empty'
}
