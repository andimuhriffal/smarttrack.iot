// Satu-satunya titik yang memilih service mock atau real.
// Halaman/komponen hanya mengimpor dari file ini — mereka tidak pernah tahu
// data berasal dari mock atau API asli. Beralih mode cukup dengan mengubah
// VITE_USE_MOCK di .env (true = mock, false = API asli).
import { USE_MOCK } from '../lib/env.js'
import * as mockServices from './mock/index.js'
import * as realServices from './real/index.js'

const s = USE_MOCK ? mockServices : realServices

export const isMockMode = USE_MOCK
export const authService = s.authService
export const assetsService = s.assetsService
export const devicesService = s.devicesService
export const permissionsService = s.permissionsService
export const logsService = s.logsService
export const dashboardService = s.dashboardService
export const reportsService = s.reportsService
export const simulatorService = s.simulatorService
export const resetDemoData = s.resetDemoData
