import { api, unwrapList, unwrapObject } from '../api.js'

export async function listRooms() {
  const { data } = await api.get('/rooms')
  return unwrapList(data)
}

export async function getRoomDetail(id) {
  const { data } = await api.get(`/rooms/${id}`)
  return unwrapObject(data)
}

export async function createRoom(payload) {
  const { data } = await api.post('/rooms', payload)
  return unwrapObject(data)
}

export async function updateRoom(id, payload) {
  const { data } = await api.put(`/rooms/${id}`, payload)
  return unwrapObject(data)
}

export async function deleteRoom(id) {
  const { data } = await api.delete(`/rooms/${id}`)
  return unwrapObject(data)
}

export async function listRoomRequests() {
  const { data } = await api.get('/rooms/requests')
  return unwrapList(data)
}

export async function createRoomRequest(payload) {
  const { data } = await api.post('/rooms/requests', payload)
  return unwrapObject(data)
}

export async function approveRoomRequest(id) {
  const { data } = await api.put(`/rooms/requests/${id}/approve`)
  return unwrapObject(data)
}

export async function rejectRoomRequest(id, reason) {
  const { data } = await api.put(`/rooms/requests/${id}/reject`, { reason })
  return unwrapObject(data)
}

export async function completeRoomRequest(id) {
  const { data } = await api.put(`/rooms/requests/${id}/complete`)
  return unwrapObject(data)
}
