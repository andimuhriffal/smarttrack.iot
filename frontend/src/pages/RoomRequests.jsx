/* eslint-disable react-hooks/set-state-in-effect -- halaman memuat data saat dibuka dan menyegarkan status permintaan berkala */
import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Check, Clock3, DoorOpen, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { apiErrorMessage } from '../services/api.js'
import { roomsService } from '../services/index.js'
import { formatDateTime } from '../lib/format.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import { Field, Textarea } from '../components/ui/Form.jsx'
import { EmptyState, ErrorState, Spinner } from '../components/ui/Table.jsx'

function RequestStatus({ status }) {
  const styles = {
    pending: 'bg-amber-400/10 text-amber-300 ring-amber-400/20',
    approved: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
    rejected: 'bg-red-400/10 text-red-300 ring-red-400/20',
    completed: 'bg-sky-400/10 text-sky-300 ring-sky-400/20',
  }
  const labels = {
    pending: 'Menunggu',
    approved: 'Disetujui · Terpakai',
    rejected: 'Ditolak',
    completed: 'Selesai',
  }
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${styles[status] || styles.pending}`}>
      {labels[status] || status}
    </span>
  )
}

export default function RoomRequests() {
  const { isAdmin } = useAuth()
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')
  const [busyRequestId, setBusyRequestId] = useState(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true)
      setError(null)
    }
    try {
      setRequests(await roomsService.listRoomRequests())
    } catch (loadError) {
      if (!silent) setError(loadError)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const timer = setInterval(() => load(true), 10000)
    return () => clearInterval(timer)
  }, [load])

  const approveRequest = async (request) => {
    setBusyRequestId(request.id)
    try {
      await roomsService.approveRoomRequest(request.id)
      toast.success(`${request.room_name} disetujui dan ditandai terpakai.`)
      await load(true)
    } catch (approveError) {
      toast.error(apiErrorMessage(approveError, 'Gagal menyetujui permintaan.'))
      await load(true)
    } finally {
      setBusyRequestId(null)
    }
  }

  const rejectRequest = async (event) => {
    event.preventDefault()
    if (!rejectTarget) return
    setRejectError('')
    setBusyRequestId(rejectTarget.id)
    try {
      await roomsService.rejectRoomRequest(rejectTarget.id, rejectReason.trim())
      toast.success('Permintaan ruangan ditolak.')
      setRejectTarget(null)
      setRejectReason('')
      await load(true)
    } catch (rejectErrorResult) {
      setRejectError(apiErrorMessage(rejectErrorResult, 'Gagal menolak permintaan.'))
    } finally {
      setBusyRequestId(null)
    }
  }

  const completeRequest = async (request) => {
    setBusyRequestId(request.id)
    try {
      await roomsService.completeRoomRequest(request.id)
      toast.success(`${request.room_name} sekarang tersedia kembali.`)
      await load(true)
    } catch (completeError) {
      toast.error(apiErrorMessage(completeError, 'Gagal menyelesaikan pemakaian ruangan.'))
    } finally {
      setBusyRequestId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Permintaan Ruangan' : 'Permintaan Saya'}
        description={isAdmin
          ? 'Setujui atau tolak permintaan; selesaikan pemakaian agar ruangan kembali kosong.'
          : 'Status permintaan ruangan yang Anda ajukan, diperbarui otomatis.'}
      />

      {loading ? (
        <Spinner label="Memuat permintaan ruangan..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => load()} />
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState
            title="Belum ada permintaan"
            description={isAdmin ? 'Permintaan pengguna akan muncul di sini.' : 'Permintaan ruangan yang Anda ajukan akan muncul di sini.'}
          />
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <article key={request.id} className="rounded-2xl border border-white/[0.06] bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-100">{request.event_name}</h3>
                    <RequestStatus status={request.status} />
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-teal-300">
                    <DoorOpen className="h-4 w-4" />{request.room_name}
                    {isAdmin && <span className="text-slate-500">· {request.requester_name}</span>}
                  </p>
                </div>
                {isAdmin && request.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => approveRequest(request)} disabled={busyRequestId === request.id}>
                      <Check className="h-4 w-4" /> Setujui
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setRejectTarget(request)
                        setRejectReason('')
                        setRejectError('')
                      }}
                      disabled={busyRequestId === request.id}
                    >
                      <X className="h-4 w-4" /> Tolak
                    </Button>
                  </div>
                )}
                {isAdmin && request.status === 'approved' && (
                  <Button size="sm" variant="secondary" onClick={() => completeRequest(request)} disabled={busyRequestId === request.id}>
                    Selesaikan Pemakaian
                  </Button>
                )}
              </div>
              <p className="mt-3 text-sm text-slate-400">{request.purpose}</p>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{formatDateTime(request.valid_from)} – {formatDateTime(request.valid_until)}</span>
                <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />Diajukan {formatDateTime(request.created_at)}</span>
              </p>
              {request.reject_reason && <p className="mt-2 text-xs text-red-300">Alasan penolakan: {request.reject_reason}</p>}
            </article>
          ))}
        </div>
      )}

      <Modal open={!!rejectTarget} onClose={() => setRejectTarget(null)} title="Tolak Permintaan Ruangan">
        <form onSubmit={rejectRequest} className="space-y-4">
          <p className="text-sm text-slate-400">Permintaan <span className="font-medium text-slate-200">{rejectTarget?.event_name}</span> untuk {rejectTarget?.room_name} akan ditolak.</p>
          <Field label="Alasan penolakan" htmlFor="reject_reason">
            <Textarea id="reject_reason" value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} required />
          </Field>
          {rejectError && <p role="alert" className="text-sm text-red-300">{rejectError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>Batal</Button>
            <Button type="submit" variant="danger" disabled={busyRequestId === rejectTarget?.id}>Tolak Permintaan</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
