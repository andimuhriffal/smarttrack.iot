import { useEffect, useState } from 'react'
import { FlaskConical, ScanLine, WifiOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { assetsService, devicesService, isMockMode, simulatorService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Field, Select, TextInput } from '../components/ui/Form.jsx'
import { ResultBadge } from '../components/ui/Badge.jsx'
import { EmptyState, Spinner } from '../components/ui/Table.jsx'

export default function Simulator() {
  const [assets, setAssets] = useState([])
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(true)
  const [assetId, setAssetId] = useState('')
  const [customUid, setCustomUid] = useState('')
  const [deviceId, setDeviceId] = useState('')
  const [busy, setBusy] = useState(false)
  const [lastLog, setLastLog] = useState(null)
  const [lastAction, setLastAction] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const [assetRows, deviceRows] = await Promise.all([
          assetsService.listAssets({}),
          devicesService.listDevices(),
        ])
        setAssets(assetRows)
        setDevices(deviceRows)
        if (deviceRows[0]) setDeviceId(deviceRows[0].id)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (!isMockMode) {
    return (
      <div>
        <PageHeader title="Simulator RFID" />
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <EmptyState
            title="Simulator hanya tersedia di mode mock"
            description="Panel ini menggantikan perangkat fisik. Aktifkan VITE_USE_MOCK=true di .env untuk menggunakannya."
          />
        </div>
      </div>
    )
  }

  const selectedAsset = assets.find((a) => a.id === assetId) || null
  const isCustom = assetId === '__custom__'

  const run = async (kind) => {
    setBusy(true)
    try {
      const payload = {
        assetId: isCustom ? '' : assetId,
        uid: isCustom ? customUid.trim() : '',
        deviceId,
      }
      const log =
        kind === 'wifi'
          ? await simulatorService.simulateWifiDown(payload)
          : await simulatorService.simulate(payload)
      setLastLog(log)
      setLastAction(kind === 'wifi' ? 'Simulasi WiFi putus' : 'Simulasi scan')
      toast.success(`Hasil: ${log.result}. Log baru akan muncul di Dashboard, Monitoring, dan Alarm.`)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Simulasi gagal.'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Spinner label="Memuat simulator..." />

  return (
    <div>
      <PageHeader
        title="Simulator RFID"
        description="Pengganti perangkat fisik di mode mock. Mesin aturan memeriksa izin yang masih berlaku, lalu mencatat log baru."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <FlaskConical className="h-5 w-5 text-teal-700" aria-hidden /> Buat Kejadian Scan
          </h2>

          <div className="mt-4 space-y-4">
            <Field label="Aset" htmlFor="sim_asset">
              <Select id="sim_asset" value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                <option value="">— Pilih aset —</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.asset_code} — {a.asset_name}
                    {a.rfid_uid ? ` (${displayUid(a.rfid_uid)})` : ' (belum ada UID)'}
                  </option>
                ))}
                <option value="__custom__">UID bebas (ketik manual)</option>
              </Select>
            </Field>

            {isCustom && (
              <Field label="UID (bebas)" htmlFor="sim_uid" hint="Ketik UID apa pun, mis. 04:FF:11:22 — UID yang belum terdaftar akan menghasilkan 'tidak dikenal'.">
                <TextInput
                  id="sim_uid"
                  value={customUid}
                  onChange={(e) => setCustomUid(e.target.value)}
                  placeholder="04:FF:11:22"
                />
              </Field>
            )}

            {selectedAsset && !selectedAsset.rfid_uid && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Aset ini belum tertaut UID. Scan akan menghasilkan &quot;tidak dikenal&quot; kecuali Anda
                memilih UID bebas.
              </p>
            )}

            <Field label="Perangkat (reader)" htmlFor="sim_device">
              <Select id="sim_device" value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.device_code} — {d.location}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={() => run('scan')} disabled={busy || (!assetId && !customUid)}>
                <ScanLine className="h-4 w-4" />
                {busy ? 'Mengirim...' : 'Simulasikan Scan'}
              </Button>
              <Button variant="secondary" onClick={() => run('wifi')} disabled={busy || (!assetId && !customUid)}>
                <WifiOff className="h-4 w-4" />
                Simulasikan WiFi Putus
              </Button>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-600">
            <p className="font-semibold text-slate-900">Cara kerja mesin aturan:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>UID tidak terdaftar di aset mana pun → <strong>tidak dikenal</strong>.</li>
              <li>Aset punya izin <em>disetujui</em> yang masih berlaku → <strong>diizinkan</strong>.</li>
              <li>Aset tanpa izin berlaku (tidak ada / sudah kedaluwarsa) → <strong>ditolak</strong>.</li>
              <li>Tombol WiFi putus → <strong>koneksi gagal</strong> (fail-closed, tidak diizinkan otomatis).</li>
            </ul>
            <p className="mt-2">
              Log baru langsung tersimpan dan akan muncul di Dashboard, Monitoring, dan Alarm pada polling
              berikutnya (maks. 5 detik).
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Hasil Simulasi Terakhir</h2>
          {!lastLog ? (
            <div className="mt-4">
              <EmptyState
                title="Belum ada simulasi"
                description="Pilih aset dan perangkat, lalu tekan Simulasikan Scan. Hasilnya tampil di sini."
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3 text-sm">
              <p className="text-slate-500">{lastAction}</p>
              <div className="flex items-center gap-2">
                <ResultBadge result={lastLog.result} />
                <span className="text-slate-500">{formatDateTime(lastLog.scanned_at)}</span>
              </div>
              <dl className="space-y-2">
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">UID</dt>
                  <dd className="font-mono text-xs text-slate-900">{displayUid(lastLog.rfid_uid)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Aset</dt>
                  <dd className="text-right text-slate-900">
                    {selectedAsset ? `${selectedAsset.asset_code} — ${selectedAsset.asset_name}` : 'Tidak dikenal'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Perangkat</dt>
                  <dd className="text-slate-900">
                    {devices.find((d) => d.id === lastLog.device_id)?.device_code || lastLog.device_id}
                  </dd>
                </div>
                {lastLog.reason && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Alasan</dt>
                    <dd className="text-slate-900">
                      {lastLog.reason === 'izin_kedaluwarsa' ? 'Izin sudah kedaluwarsa' : 'Tidak ada izin yang berlaku'}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
