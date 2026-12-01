import { useCallback, useEffect, useRef, useState } from 'react'

// Polling dengan interval tetap. Pemanggilan pertama menampilkan loading,
// pemanggilan berikutnya (interval) TIDAK menampilkan loading lagi supaya
// tabel tidak berkedip (flicker) saat data diperbarui.
export function usePolling(fetcher, intervalMs = 5000, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const fnRef = useRef(fetcher)
  // Perbarui ref di dalam effect (bukan saat render) agar tidak melanggar
  // aturan react-hooks.
  useEffect(() => {
    fnRef.current = fetcher
  })

  const load = useCallback(async (showLoading) => {
    try {
      if (showLoading) setLoading(true)
      const result = await fnRef.current()
      setData(result)
      setError(null)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let alive = true
    const guarded = async (showLoading) => {
      if (!alive) return
      await load(showLoading)
    }
    guarded(true)
    const id = setInterval(() => guarded(false), intervalMs)
    return () => {
      alive = false
      clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, ...deps])

  const refresh = useCallback(() => load(false), [load])

  return { data, loading, error, refresh }
}
