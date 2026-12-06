export function Field({ label, htmlFor, hint, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-300">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-red-400">{error}</p>}
    </div>
  )
}

const inputCls =
  'w-full rounded-xl border border-white/[0.08] bg-ink px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-teal-400/60 focus:outline-none focus:ring-2 focus:ring-teal-400/20 disabled:bg-white/[0.03] disabled:text-slate-500'

export function TextInput(props) {
  return <input {...props} className={`${inputCls} ${props.className || ''}`} />
}

export function Select({ children, ...props }) {
  return (
    <select {...props} className={`${inputCls} ${props.className || ''}`}>
      {children}
    </select>
  )
}

export function Textarea(props) {
  return <textarea rows={3} {...props} className={`${inputCls} ${props.className || ''}`} />
}
