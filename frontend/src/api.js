import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

export function getErrorMessage(error) {
  const data = error?.response?.data
  if (data?.details?.length) return data.details.map((item) => item.message).join(' ')
  return data?.error || error?.message || 'Kutilmagan xatolik yuz berdi.'
}

export default api
