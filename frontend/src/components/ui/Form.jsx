import { Children, isValidElement, useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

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

// Dropdown kustom menggantikan <select> bawaan browser, API sama:
// value + onChange(event) + <option> sebagai children.
export function Select({ children, value, onChange, disabled, className, id, icon: Icon, ...rest }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const options = Children.toArray(children)
    .filter((child) => isValidElement(child))
    .map((child) => ({
      value: child.props.value ?? '',
      label: child.props.children,
      disabled: child.props.disabled,
    }))
  const selected = options.find((option) => String(option.value) === String(value)) || options[0]

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const pick = (option) => {
    if (option.disabled) return
    setOpen(false)
    onChange?.({ target: { value: option.value } })
  }

  return (
    <div ref={ref} className={`relative ${className || ''}`}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={rest['aria-label']}
        onClick={() => setOpen((current) => !current)}
        className={`${inputCls} flex items-center justify-between gap-2 text-left ${open ? 'border-[#29c2cf] bg-white ring-2 ring-[#29c2cf]/20' : ''}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && <Icon className="h-4 w-4 shrink-0 text-teal-600" aria-hidden />}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-60 overflow-auto rounded-xl border border-[#e2e8f0] bg-white p-1 shadow-[0_12px_32px_rgba(15,23,42,0.14)]"
        >
          {options.map((option) => {
            const isSelected = String(option.value) === String(value)
            return (
              <li key={String(option.value)}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={option.disabled}
                  onClick={() => pick(option)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    isSelected
                      ? 'bg-[#e6f7f9] font-medium text-[#0b6b75]'
                      : 'text-[#243247] hover:bg-[#f1f5f9]'
                  } disabled:cursor-not-allowed disabled:text-slate-300`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function Textarea(props) {
  return <textarea rows={3} {...props} className={`${inputCls} ${props.className || ''}`} />
}
