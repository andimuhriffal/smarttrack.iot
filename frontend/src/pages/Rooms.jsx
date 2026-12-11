/* eslint-disable react-hooks/set-state-in-effect -- halaman memuat data saat dibuka dan menyegarkan status ruangan berkala */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2,
  DoorOpen,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Layers,
  CircleDot,
  Trash2,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { apiErrorMessage } from '../services/api.js'
import { roomsService } from '../services/index.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import { Field, Select, TextInput, Textarea } from '../components/ui/Form.jsx'
import { EmptyState, ErrorState, Spinner } from '../components/ui/Table.jsx'

const EMPTY_ROOM = {
  room_code: '', room_name: '', building: '', floor: '', location: '',
  room_type: 'bersama', description: '', is_bookable: true,
  capacity: '0', facilities: '', status: 'available',
}

const ROOM_TYPES = {
  operasional: 'Operasional Tetap',
  bersama: 'Ruangan Bersama',
}

const ROOM_STATUS = {
  available: { label: 'Kosong / Tersedia', cls: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20', dot: 'bg-emerald-300' },
  occupied: { label: 'Sedang Digunakan', cls: 'bg-amber-400/10 text-amber-300 ring-amber-400/20', dot: 'bg-amber-300' },
  reserved: { label: 'Sudah Terjadwal', cls: 'bg-sky-400/10 text-sky-300 ring-sky-400/20', dot: 'bg-sky-300' },
  maintenance: { label: 'Maintenance', cls: 'bg-red-400/10 text-red-300 ring-red-400/20', dot: 'bg-red-300' },
  restricted: { label: 'Khusus / Tidak Dapat Dipinjam', cls: 'bg-violet-400/10 text-violet-300 ring-violet-400/20', dot: 'bg-violet-300' },
}

function visibleRoomsList(rooms, filters) {
  return rooms.filter((room) =>
    (!filters.floor || room.floor === filters.floor)
    && (!filters.room_type || room.room_type === filters.room_type)
    && (!filters.status || room.status === filters.status))
}

function canBook(room) {
  return Boolean(room.is_bookable) && room.room_type !== 'operasional'
    && !['occupied', 'maintenance', 'restricted'].includes(room.status)
}
const EMPTY_REQUEST = { event_name: '', purpose: '', valid_from: '', valid_until: '' }

function RoomStatus({ status }) {
  const meta = ROOM_STATUS[status] || ROOM_STATUS.available
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-400">
      <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

export default function Rooms({ variant = 'all' }) {
  const khusus = variant === 'restricted'
  const bersama = variant === 'bookable'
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
  const [detailRoom, setDetailRoom] = useState(null)
  const [filters, setFilters] = useState({ building: '', floor: '', room_type: '', status: '' })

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

  const scopedRooms = useMemo(
    () => rooms.filter((room) => (khusus
      ? !room.is_bookable
      : bersama || !isAdmin
        ? Boolean(room.is_bookable)
        : true)),
    [rooms, khusus, bersama, isAdmin],
  )
  const stats = useMemo(() => ({
    total: scopedRooms.length,
    available: scopedRooms.filter((room) => room.status === 'available').length,
    occupied: scopedRooms.filter((room) => room.status === 'occupied').length,
    maintenance: scopedRooms.filter((room) => room.status === 'maintenance').length,
  }), [scopedRooms])
  const filterOptions = useMemo(() => ({
    building: [...new Set(scopedRooms.map((room) => room.building).filter(Boolean))],
    floor: [...new Set(scopedRooms.map((room) => room.floor).filter(Boolean))],
  }), [scopedRooms])
  const roomsByFloor = useMemo(() => {
    const groups = new Map()
    for (const room of visibleRoomsList(scopedRooms, filters)) {
      const key = room.floor ? String(room.floor) : ''
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(room)
    }
    return [...groups.entries()].sort(([a], [b]) => {
      if (a === '') return 1
      if (b === '') return -1
      return (Number(a) || 0) - (Number(b) || 0) || a.localeCompare(b)
    })
  }, [scopedRooms, filters])
  const visibleRooms = useMemo(() => scopedRooms.filter((room) =>
    (!filters.building || room.building === filters.building)
    && (!filters.floor || room.floor === filters.floor)
    && (!filters.room_type || room.room_type === filters.room_type)
    && (!filters.status || room.status === filters.status)), [scopedRooms, filters])

  const openRoomForm = (room = null) => {
    setEditingRoom(room)
    setRoomForm(room
      ? {
          room_code: room.room_code || '',
          room_name: room.room_name,
          building: room.building || '',
          floor: room.floor || '',
          location: room.location || '',
          room_type: room.room_type || 'bersama',
          description: room.description || '',
          is_bookable: Boolean(room.is_bookable),
          capacity: String(room.capacity),
          facilities: room.facilities || '',
          status: room.status || 'available',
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
        room_code: roomForm.room_code.trim() || null,
        room_name: roomForm.room_name.trim(),
        building: roomForm.building.trim(),
        floor: roomForm.floor.trim(),
        location: roomForm.location.trim(),
        description: roomForm.description.trim(),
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

  const openDetail = async (room) => {
    try {
      setDetailRoom(await roomsService.getRoomDetail(room.id))
    } catch (detailError) {
      toast.error(apiErrorMessage(detailError, 'Gagal mengambil detail ruangan.'))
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

  return (
    <div>
      <PageHeader
        title={khusus ? 'Ruangan Khusus' : bersama ? 'Ruangan Bersama' : (isAdmin ? 'Manajemen Ruangan' : 'Ruangan')}
        description={khusus
          ? 'Ruangan operasional tetap yang tidak dapat dipinjam.'
          : bersama
            ? 'Ruangan yang dapat digunakan dan dipinjam oleh karyawan.'
            : (isAdmin
              ? 'Kelola seluruh ruangan perusahaan dan perbarui status pemakaian.'
              : 'Lihat seluruh ruangan perusahaan dan ketersediaannya.')}
        actions={isAdmin && !khusus && (
          <Button onClick={() => openRoomForm()}>
            <Plus className="h-4 w-4" /> Tambah Ruangan
          </Button>
        )}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:max-w-3xl lg:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.06] bg-card p-4">
          <p className="text-xs text-slate-400">Total ruangan</p>
          <p className="mt-1 text-2xl font-bold text-slate-100">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.06] bg-card p-4">
          <p className="text-xs text-slate-400">Tersedia</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300">{stats.available}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.06] bg-card p-4">
          <p className="text-xs text-slate-400">Sedang digunakan</p>
          <p className="mt-1 text-2xl font-bold text-amber-300">{stats.occupied}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.06] bg-card p-4">
          <p className="text-xs text-slate-400">Maintenance</p>
          <p className="mt-1 text-2xl font-bold text-red-300">{stats.maintenance}</p>
        </div>
      </div>

      {isAdmin && variant === 'all' && (
      <div className="mb-6 flex flex-nowrap gap-3">
        <Select icon={Layers} aria-label="Filter lantai" value={filters.floor} onChange={(e) => setFilters({ ...filters, floor: e.target.value })} className="min-w-0 flex-1">
          <option value="">Semua lantai</option>
          {filterOptions.floor.map((value) => <option key={value} value={value}>Lantai {value}</option>)}
        </Select>
        <Select icon={Building2} aria-label="Filter kategori" value={filters.room_type} onChange={(e) => setFilters({ ...filters, room_type: e.target.value })} className="min-w-0 flex-1">
          <option value="">Semua kategori</option>
          {Object.entries(ROOM_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Select icon={CircleDot} aria-label="Filter status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="min-w-0 flex-1">
          <option value="">Semua status</option>
          {Object.entries(ROOM_STATUS).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
        </Select>
      </div>
      )}

      {loading ? (
        <Spinner label="Memuat data ruangan..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => load()} />
      ) : scopedRooms.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState
            title="Belum ada ruangan"
            description={isAdmin ? 'Tambahkan ruangan agar pemohon dapat melihat ketersediaannya.' : 'Admin belum menyediakan ruangan.'}
            action={isAdmin && !khusus && <Button onClick={() => openRoomForm()}><Plus className="h-4 w-4" /> Tambah Ruangan</Button>}
          />
        </div>
      ) : (
        <div className="space-y-8">
          {roomsByFloor.map(([floor, floorRooms]) => (
            <section key={floor || 'tanpa-lantai'}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-300">
                {floor ? `Lantai ${floor}` : 'Lantai belum diisi'}
                <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-semibold text-slate-400">{floorRooms.length} ruangan</span>
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {floorRooms.map((room) => {
            const activeRequest = requests.find((request) => request.room_id === room.id && request.status === 'approved')
            return (
              <article key={room.id} className="rounded-xl border border-white/[0.08] bg-card p-4 transition-all duration-200 hover:-translate-y-1 hover:border-teal-300/40 hover:shadow-lg">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 text-teal-300">
                      {room.is_bookable
                        ? <Users className="h-5 w-5" aria-hidden />
                        : <Lock className="h-5 w-5" aria-hidden />}
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-slate-100">{room.room_name}</h2>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">{room.room_code || room.asset_code}</p>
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
                <div className="mt-3 space-y-1.5 text-[13px] text-slate-400">
                  <RoomStatus status={room.status} />
                  {(room.building || room.floor || room.location) && (
                    <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" />
                      {[room.building, room.floor ? `Lantai ${room.floor}` : '', room.location].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <p>{Number(room.asset_count || 0)} aset</p>
                  {room.description && <p className="line-clamp-2 text-xs text-slate-500">{room.description}</p>}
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
                <div className="mt-2.5 flex items-center gap-4">
                  <button type="button" onClick={() => openDetail(room)} className="text-[13px] font-medium text-teal-300 hover:underline">
                    Detail &amp; Aset
                  </button>
                  {!isAdmin && (
                    <Button
                      size="sm"
                      variant={canBook(room) ? 'primary' : 'secondary'}
                      disabled={!canBook(room)}
                      onClick={() => openRequestForm(room)}
                    >
                      {canBook(room) ? 'Ajukan Ruangan' : 'Tidak Dapat Dipinjam'}
                    </Button>
                  )}
                </div>
              </article>
            )
          })}
              </div>
            </section>
          ))}
        </div>
      )}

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
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori ruangan" htmlFor="room_type">
              <Select id="room_type" value={roomForm.room_type} onChange={(event) => setRoomForm({ ...roomForm, room_type: event.target.value, is_bookable: event.target.value === 'operasional' ? false : roomForm.is_bookable })}>
                {Object.entries(ROOM_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </Field>
            <Field label="Lantai" htmlFor="room_floor">
              <TextInput id="room_floor" value={roomForm.floor} onChange={(event) => setRoomForm({ ...roomForm, floor: event.target.value })} placeholder="mis. 2" />
            </Field>
            <Field label="Status ruangan" htmlFor="room_status">
              <Select id="room_status" value={roomForm.status} onChange={(event) => setRoomForm({ ...roomForm, status: event.target.value })}>
                {Object.entries(ROOM_STATUS).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
              </Select>
            </Field>
            <Field label="Dapat dipinjam" htmlFor="room_bookable">
              <Select id="room_bookable" value={roomForm.is_bookable ? '1' : '0'} disabled={roomForm.room_type === 'operasional'} onChange={(event) => setRoomForm({ ...roomForm, is_bookable: event.target.value === '1' })}>
                <option value="1">Ya, dapat dipinjam</option>
                <option value="0">Tidak dapat dipinjam</option>
              </Select>
            </Field>
          </div>
          <Field label="Deskripsi" htmlFor="room_description">
            <Textarea id="room_description" value={roomForm.description} onChange={(event) => setRoomForm({ ...roomForm, description: event.target.value })} placeholder="Keterangan ruangan" />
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

      <Modal open={!!detailRoom} onClose={() => setDetailRoom(null)} title={detailRoom ? `Detail ${detailRoom.room_name}` : 'Detail Ruangan'} wide>
        {detailRoom && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <RoomStatus status={detailRoom.status} />
              <span className="text-xs text-slate-400">{ROOM_TYPES[detailRoom.room_type]} · {detailRoom.is_bookable ? 'Dapat dipinjam' : 'Tidak dapat dipinjam'}</span>
            </div>
            <p className="text-sm text-slate-400">
              {[detailRoom.building, detailRoom.floor ? `Lantai ${detailRoom.floor}` : '', detailRoom.location].filter(Boolean).join(' · ') || 'Lokasi belum diisi'}
              {Number(detailRoom.capacity) > 0 ? ` · Kapasitas ${detailRoom.capacity} orang` : ''}
            </p>
            {detailRoom.description && <p className="text-sm text-slate-400">{detailRoom.description}</p>}
            {detailRoom.facilities && <p className="text-xs text-slate-500">Fasilitas: {detailRoom.facilities}</p>}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-slate-100">Aset di ruangan ini ({detailRoom.assets?.length || 0})</h3>
              {detailRoom.assets?.length ? (
                <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06]">
                  {detailRoom.assets.map((asset) => (
                    <li key={asset.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <span className="text-slate-200">{asset.asset_code} — {asset.asset_name}</span>
                      <span className="text-xs text-slate-500">{asset.category || ''} · {asset.status}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Belum ada aset tercatat di ruangan ini.</p>
              )}
            </div>
          </div>
        )}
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

    </div>
  )
}
