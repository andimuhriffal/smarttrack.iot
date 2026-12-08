/* eslint-disable react-hooks/set-state-in-effect -- halaman memuat data saat dibuka dan menyegarkan status ruangan berkala */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2,
  CalendarDays,
  Check,
  Clock3,
  DoorOpen,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { apiErrorMessage } from '../services/api.js'
import { roomsService } from '../services/index.js'
import { formatDateTime } from '../lib/format.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import { Field, TextInput, Textarea } from '../components/ui/Form.jsx'
import { EmptyState, ErrorState, Spinner } from '../components/ui/Table.jsx'

const EMPTY_ROOM = { room_name: '', location: '', capacity: '0', facilities: '' }
const EMPTY_REQUEST = { event_name: '', purpose: '', valid_from: '', valid_until: '' }

function RoomStatus({ status }) {
  const occupied = status === 'terpakai'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
      occupied
        ? 'bg-amber-400/10 text-amber-300 ring-amber-400/20'
        : 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20'
    }`}>
      <span className={`h-1.5 w-1.5 rounded-full ${occupied ? 'bg-amber-300' : 'bg-emerald-300'}`} />
      {occupied ? 'Terpakai' : 'Kosong'}
    </span>
  )
}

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

export default function Rooms() {
  const { isAdmin } = useAuth()
  const [rooms, setRooms] = useState([])
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [roomOpen, setRoomOpen] = useState(false)
  const [editingRoom, setEditingRoom] = useState(null)
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM)
  const [roomError, setRoomError] = useState('')
  const [savingRoom, setSavingRoom] = useState(false)
  const [requestRoom, setRequestRoom] = useState(null)
  const [requestForm, setRequestForm] = useState(EMPTY_REQUEST)
  const [requestError, setRequestError] = useState('')
  const [savingRequest, setSavingRequest] = useState(false)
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
      const [roomRows, requestRows] = await Promise.all([
        roomsService.listRooms(),
        roomsService.listRoomRequests(),
      ])
      setRooms(roomRows)
      setRequests(requestRows)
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

  const availableRooms = useMemo(() => rooms.filter((room) => room.status === 'tersedia'), [rooms])
  const occupiedCount = rooms.length - availableRooms.length

  const openRoomForm = (room = null) => {
    setEditingRoom(room)
    setRoomForm(room
      ? {
          room_name: room.room_name,
          location: room.location || '',
          capacity: String(room.capacity),
          facilities: room.facilities || '',
        }
      : EMPTY_ROOM)
    setRoomError('')
    setRoomOpen(true)
  }

  const saveRoom = async (event) => {
    event.preventDefault()
    setRoomError('')
    setSavingRoom(true)
    try {
      const payload = {
        ...roomForm,
        room_name: roomForm.room_name.trim(),
        location: roomForm.location.trim(),
        capacity: Number(roomForm.capacity),
        facilities: roomForm.facilities.trim(),
      }
      if (editingRoom) {
        await roomsService.updateRoom(editingRoom.id, payload)
        toast.success('Data ruangan berhasil diperbarui.')
      } else {
        await roomsService.createRoom(payload)
        toast.success('Ruangan berhasil ditambahkan.')
      }
      setRoomOpen(false)
      await load(true)
    } catch (saveError) {
      setRoomError(apiErrorMessage(saveError, 'Gagal menyimpan ruangan.'))
    } finally {
      setSavingRoom(false)
    }
  }

  const deleteRoom = async (room) => {
    if (!window.confirm(`Hapus ruangan ${room.room_name}? Ruangan dengan riwayat permintaan tidak dapat dihapus.`)) return
    try {
      await roomsService.deleteRoom(room.id)
      toast.success(`Ruangan ${room.room_name} berhasil dihapus.`)
      await load(true)
    } catch (deleteError) {
      toast.error(apiErrorMessage(deleteError, 'Gagal menghapus ruangan.'))
    }
  }

  const openRequestForm = (room) => {
    setRequestRoom(room)
    setRequestForm(EMPTY_REQUEST)
    setRequestError('')
  }

  const submitRequest = async (event) => {
    event.preventDefault()
    setRequestError('')
    setSavingRequest(true)
    try {
      await roomsService.createRoomRequest({
        ...requestForm,
        room_id: requestRoom.id,
      })
      toast.success('Permintaan ruangan dikirim kepada admin.')
      setRequestRoom(null)
      await load(true)
    } catch (requestSubmitError) {
      setRequestError(apiErrorMessage(requestSubmitError, 'Gagal mengajukan ruangan.'))
      await load(true)
    } finally {
      setSavingRequest(false)
    }
  }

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
        title={isAdmin ? 'Manajemen Ruangan' : 'Ruangan & Permintaan'}
        description={isAdmin
          ? 'Kelola ruangan sebagai aset, tinjau permintaan, dan perbarui status pemakaian.'
          : 'Lihat ketersediaan ruangan dan ajukan ruangan untuk kegiatan Anda.'}
        actions={isAdmin && (
          <Button onClick={() => openRoomForm()}>
            <Plus className="h-4 w-4" /> Tambah Ruangan
          </Button>
        )}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-md">
        <div className="rounded-2xl border border-white/[0.06] bg-card p-4">
          <p className="text-xs text-slate-400">Ruangan kosong</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300">{availableRooms.length}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.06] bg-card p-4">
          <p className="text-xs text-slate-400">Sedang terpakai</p>
          <p className="mt-1 text-2xl font-bold text-amber-300">{occupiedCount}</p>
        </div>
      </div>

      {loading ? (
        <Spinner label="Memuat data ruangan..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => load()} />
      ) : rooms.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState
            title="Belum ada ruangan"
            description={isAdmin ? 'Tambahkan ruangan agar pemohon dapat melihat ketersediaannya.' : 'Admin belum menyediakan ruangan.'}
            action={isAdmin && <Button onClick={() => openRoomForm()}><Plus className="h-4 w-4" /> Tambah Ruangan</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) => {
            const activeRequest = requests.find((request) => request.room_id === room.id && request.status === 'approved')
            return (
              <article key={room.id} className="card-lift rounded-2xl border border-white/[0.06] bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="rounded-xl bg-teal-400/10 p-2.5 text-teal-300">
                      <Building2 className="h-5 w-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-slate-100">{room.room_name}</h2>
                      <p className="font-mono text-xs text-slate-500">{room.asset_code}</p>
                      <RoomStatus status={room.status} />
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="sm" title="Ubah ruangan" onClick={() => openRoomForm(room)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" title="Hapus ruangan" onClick={() => deleteRoom(room)}>
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    </div>
                  )}
                </div>
                <div className="mt-4 space-y-2 text-sm text-slate-400">
                  {room.location && <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" />{room.location}</p>}
                  {Number(room.capacity) > 0 && <p className="flex items-center gap-2"><Users className="h-4 w-4 shrink-0" />Kapasitas {room.capacity} orang</p>}
                  {room.facilities && <p className="line-clamp-2 text-xs text-slate-500">{room.facilities}</p>}
                  {activeRequest && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                      <p className="text-sm font-semibold text-[#704300]">{activeRequest.event_name}</p>
                      <p className="mt-0.5 text-xs font-medium text-[#765f3e]">
                        Digunakan oleh {activeRequest.requester_name || 'Pemohon'}
                      </p>
                    </div>
                  )}
                </div>
                {!isAdmin && (
                  <Button
                    className="mt-5 w-full"
                    variant={room.status === 'tersedia' ? 'primary' : 'secondary'}
                    disabled={room.status !== 'tersedia'}
                    onClick={() => openRequestForm(room)}
                  >
                    {room.status === 'tersedia' ? 'Ajukan Ruangan' : 'Sedang Terpakai'}
                  </Button>
                )}
              </article>
            )
          })}
        </div>
      )}

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">{isAdmin ? 'Permintaan Ruangan' : 'Permintaan Saya'}</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {isAdmin ? 'Setujui atau tolak permintaan; selesaikan pemakaian agar ruangan kembali kosong.' : 'Status permintaan diperbarui otomatis.'}
            </p>
          </div>
        </div>
        {requests.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.06] bg-card">
            <EmptyState title="Belum ada permintaan" description={isAdmin ? 'Permintaan pengguna akan muncul di sini.' : 'Permintaan ruangan yang Anda ajukan akan muncul di sini.'} />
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
      </section>

      <Modal open={roomOpen} onClose={() => setRoomOpen(false)} title={editingRoom ? 'Ubah Ruangan' : 'Tambah Ruangan'}>
        <form onSubmit={saveRoom} className="space-y-4">
          {editingRoom?.asset_code && (
            <Field label="ID Aset Ruangan" htmlFor="room_asset_code">
              <TextInput id="room_asset_code" value={editingRoom.asset_code} readOnly />
            </Field>
          )}
          <Field label="Nama ruangan" htmlFor="room_name">
            <TextInput id="room_name" value={roomForm.room_name} onChange={(event) => setRoomForm({ ...roomForm, room_name: event.target.value })} placeholder="mis. Ruang Rapat Utama" required />
          </Field>
          <Field label="Lokasi" htmlFor="room_location">
            <TextInput id="room_location" value={roomForm.location} onChange={(event) => setRoomForm({ ...roomForm, location: event.target.value })} placeholder="mis. Lantai 2, Gedung A" />
          </Field>
          <Field label="Kapasitas (orang)" htmlFor="room_capacity">
            <TextInput id="room_capacity" type="number" min="0" step="1" value={roomForm.capacity} onChange={(event) => setRoomForm({ ...roomForm, capacity: event.target.value })} required />
          </Field>
          <Field label="Fasilitas" htmlFor="room_facilities" hint="Pisahkan fasilitas dengan koma.">
            <Textarea id="room_facilities" value={roomForm.facilities} onChange={(event) => setRoomForm({ ...roomForm, facilities: event.target.value })} placeholder="Proyektor, papan tulis, AC" />
          </Field>
          {roomError && <p role="alert" className="text-sm text-red-300">{roomError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRoomOpen(false)}>Batal</Button>
            <Button type="submit" disabled={savingRoom}>{savingRoom ? 'Menyimpan...' : 'Simpan Ruangan'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!requestRoom} onClose={() => setRequestRoom(null)} title={`Ajukan ${requestRoom?.room_name || 'Ruangan'}`}>
        <form onSubmit={submitRequest} className="space-y-4">
          <Field label="Nama kegiatan" htmlFor="event_name">
            <TextInput id="event_name" value={requestForm.event_name} onChange={(event) => setRequestForm({ ...requestForm, event_name: event.target.value })} placeholder="mis. Rapat koordinasi" required />
          </Field>
          <Field label="Keperluan" htmlFor="room_purpose">
            <Textarea id="room_purpose" value={requestForm.purpose} onChange={(event) => setRequestForm({ ...requestForm, purpose: event.target.value })} placeholder="Jelaskan tujuan penggunaan ruangan" required />
          </Field>
          <Field label="Mulai" htmlFor="room_valid_from">
            <TextInput id="room_valid_from" type="datetime-local" value={requestForm.valid_from} onChange={(event) => setRequestForm({ ...requestForm, valid_from: event.target.value })} required />
          </Field>
          <Field label="Selesai" htmlFor="room_valid_until">
            <TextInput id="room_valid_until" type="datetime-local" value={requestForm.valid_until} onChange={(event) => setRequestForm({ ...requestForm, valid_until: event.target.value })} required />
          </Field>
          {requestError && <p role="alert" className="text-sm text-red-300">{requestError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRequestRoom(null)}>Batal</Button>
            <Button type="submit" disabled={savingRequest}>{savingRequest ? 'Mengirim...' : 'Kirim Permintaan'}</Button>
          </div>
        </form>
      </Modal>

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
