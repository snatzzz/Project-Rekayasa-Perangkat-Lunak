import React from 'react'
import { AlertCircle } from 'lucide-react'
import { useMotorcycle } from '../context/MotorcycleContext.js'
import { getListStatus } from '../utils/listStatus.js'
import { Skeleton, CardSkeleton } from './Skeleton.js'

// Dirender saat belum ada motor aktif: skeleton saat memuat, banner error + "Coba lagi"
// bila gagal, dan `empty` (empty state halaman) hanya bila benar-benar tidak ada motor.
export const MotorcycleListGate: React.FC<{ empty: React.ReactNode }> = ({ empty }) => {
  const { motorcycles, loading, error, refreshMotorcycles } = useMotorcycle()
  const status = getListStatus({ loading, error, count: motorcycles.length })

  if (status === 'loading') {
    return (
      <div className="space-y-4" aria-busy="true">
        <CardSkeleton />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div role="alert" className="p-6 bg-rose-950/40 border border-rose-800/80 rounded-2xl text-rose-200">
        <div className="flex items-center gap-2 font-bold mb-1">
          <AlertCircle className="w-4 h-4" />
          Gagal Memuat Daftar Motor
        </div>
        <p className="text-sm opacity-90 break-words">{error}</p>
        <button
          onClick={() => refreshMotorcycles()}
          className="mt-4 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold rounded-xl text-xs"
        >
          Coba lagi
        </button>
      </div>
    )
  }

  return <>{empty}</>
}
