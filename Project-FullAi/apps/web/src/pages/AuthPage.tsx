import React, { useState } from 'react'
import { Bike } from 'lucide-react'
import { FormField } from '../components/FormField.js'
import { useAuth } from '../context/AuthContext.js'

export const AuthPage: React.FC = () => {
  const { login, register, notice } = useAuth()
  const [isRegister, setIsRegister] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const switchMode = () => {
    setIsRegister((v) => !v)
    setPassword('')
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      setError(null)
      if (isRegister) await register({ name, email, password })
      else await login({ identifier, password })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server')
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 antialiased">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Bike className="w-5 h-5" />
          </div>
          <p className="font-bold text-white">Smart Motorcycle</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <h1 className="text-xl font-bold text-white">{isRegister ? 'Daftar akun' : 'Masuk'}</h1>
          <p className="mt-1 mb-5 text-sm text-slate-400">
            {isRegister ? 'Buat akun untuk menyimpan data motor Anda.' : 'Masuk untuk melihat data motor Anda.'}
          </p>

          {(error || notice) && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs font-medium">
              {error || notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister ? (
              <>
                <FormField key="name" id="auth-name" label="Nama" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" minLength={3} maxLength={50} pattern="[^@]*" title="Nama tidak boleh mengandung @" required />
                <FormField key="email" id="auth-email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={191} required />
                <FormField key="new-password" id="auth-new-password" label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} hint="Minimal 8 karakter." required />
              </>
            ) : (
              <>
                <FormField key="identifier" id="auth-identifier" label="Email atau nama" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" maxLength={191} required />
                <FormField key="password" id="auth-password" label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={128} required />
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-50"
            >
              {submitting ? 'Memproses…' : isRegister ? 'Daftar' : 'Masuk'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-400">
            {isRegister ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
            <button type="button" onClick={switchMode} className="font-bold text-emerald-400 hover:underline">
              {isRegister ? 'Masuk' : 'Daftar'}
            </button>
          </p>
        </div>
      </div>
    </main>
  )
}
