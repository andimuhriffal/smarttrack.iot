export function Field({ label, htmlFor, hint, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-[#243247]">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-red-500">{error}</p>}
    </div>
  )
}

const inputCls =
  'w-full rounded-xl border border-[#dce2ea] bg-[#f8f9fb] px-3.5 py-2.5 text-sm text-[#172033] placeholder:text-[#8994a5] transition-colors focus:border-[#29c2cf] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#29c2cf]/20 disabled:bg-slate-100 disabled:text-slate-400'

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
