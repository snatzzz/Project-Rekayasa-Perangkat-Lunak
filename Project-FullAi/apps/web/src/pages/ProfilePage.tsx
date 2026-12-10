import React, { useState } from 'react'
import { LogOut } from 'lucide-react'
import { FormField } from '../components/FormField.js'
import { useAuth } from '../context/AuthContext.js'
import { useMotorcycle } from '../context/MotorcycleContext.js'
import { api } from '../services/api.js'

export const ProfilePage: React.FC = () => {
  const { user, setUser, logout } = useAuth()
  const { showToast } = useMotorcycle()
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const needsPassword = newPassword !== '' || email.trim().toLowerCase() !== user?.email

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      setError(null)
      const updated = await api.updateProfile({
        name,
        email,
        ...(currentPassword ? { currentPassword } : {}),
        ...(newPassword ? { newPassword } : {}),
      })
      setUser(updated)
      setName(updated.name)
      setEmail(updated.email)
      setCurrentPassword('')
      setNewPassword('')
      showToast('Profil berhasil diperbarui')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Profil Akun</h1>
        <p className="mt-1 text-sm text-slate-400">Ubah nama, email, atau password Anda.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        {error && (
          <div role="alert" className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs font-medium">
            {error}
          </div>
        )}
        <FormField id="profile-name" label="Nama" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" minLength={3} maxLength={50} pattern="[^@]*" title="Nama tidak boleh mengandung @" required />
        <FormField id="profile-email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={191} required />
        <FormField id="profile-new-password" label="Password baru" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} hint="Kosongkan jika tidak ingin mengganti password." />
        <FormField id="profile-current-password" label="Password saat ini" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" maxLength={128} hint="Wajib diisi jika mengganti email atau password." required={needsPassword} />

        <div className="flex justify-end pt-4 border-t border-slate-800">
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-50"
          >
            {submitting ? 'Menyimpan…' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>

      <button
        onClick={logout}
        className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-800 text-rose-300 hover:bg-rose-950/40 text-sm font-semibold transition-colors"
      >
        <LogOut className="w-4 h-4" />
        Keluar dari akun
      </button>
    </div>
  )
}
