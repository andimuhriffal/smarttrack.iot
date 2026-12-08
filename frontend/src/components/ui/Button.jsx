const VARIANTS = {
  primary:
    'bg-[#29c2cf] text-[#06252b] shadow-sm shadow-cyan-500/20 hover:bg-[#20aab6] focus-visible:outline-[#168a94] disabled:bg-[#d9f4f6] disabled:text-[#52777b] disabled:shadow-none',
  secondary:
    'bg-white/[0.04] text-slate-200 ring-1 ring-inset ring-white/[0.08] hover:bg-white/[0.08] hover:text-white focus-visible:outline-slate-400 disabled:text-slate-600',
  danger:
    'bg-red-500/90 text-white shadow-sm shadow-red-500/20 hover:bg-red-400 focus-visible:outline-red-400 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none',
  ghost:
    'text-slate-400 hover:bg-white/[0.05] hover:text-white focus-visible:outline-slate-400 disabled:text-slate-600',
}

const SIZES = {
  sm: 'px-2.5 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
}

export default function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-all duration-200 hover:-translate-y-px active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:hover:translate-y-0 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  )
}
