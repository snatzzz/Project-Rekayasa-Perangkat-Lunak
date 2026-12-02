import { useEffect, useState, type InputHTMLAttributes } from 'react'
import { normalizeNumberText, numberFromText, syncNumberText } from '../utils/numberField.js'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number
  onValueChange: (value: number) => void
}

// Input angka yang bisa dikosongkan: "0" awal langsung tertimpa saat diketik, bisa dihapus, dan tanpa angka 0 di depan.
export default function NumberField({ value, onValueChange, onFocus, ...rest }: Props) {
  const [text, setText] = useState(String(value))

  useEffect(() => {
    setText((current) => syncNumberText(current, value))
  }, [value])

  return (
    <input
      {...rest}
      type="number"
      inputMode="numeric"
      value={text}
      onFocus={(e) => {
        e.currentTarget.select()
        onFocus?.(e)
      }}
      onChange={(e) => {
        const next = normalizeNumberText(e.target.value)
        setText(next)
        onValueChange(numberFromText(next))
      }}
    />
  )
}
