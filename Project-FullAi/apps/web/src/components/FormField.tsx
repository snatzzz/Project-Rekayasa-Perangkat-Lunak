import React, { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type FormFieldProps = React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; hint?: string }

// Labelled input for the account forms; password fields get a show/hide button
export const FormField: React.FC<FormFieldProps> = ({ label, hint, type = 'text', ...input }) => {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <div>
      <label htmlFor={input.id} className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          {...input}
          type={isPassword && visible ? 'text' : type}
          aria-describedby={hint ? `${input.id}-hint` : undefined}
          className={`w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${isPassword ? 'pr-11' : ''}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={`${visible ? 'Sembunyikan' : 'Tampilkan'} ${label.toLowerCase()}`}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-slate-400 hover:text-white"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${input.id}-hint`} className="mt-1.5 text-xs text-slate-400">
          {hint}
        </p>
      )}
    </div>
  )
}
