import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

export default function OwnerGuard({ children }) {
  const { isOwner, loading, init } = useAuthStore()
  const location = useLocation()

  useEffect(() => {
    init()
  }, [init])

  if (loading) {
    return (
      <div className="h-screen-dvh grid place-items-center bg-offwhite" role="status" aria-label="Checking access">
        <div className="w-10 h-10 rounded-full border-2 border-beige border-t-brand animate-spin" />
      </div>
    )
  }
  if (!isOwner) return <Navigate to="/owner/login" replace state={{ from: location.pathname }} />
  return children
}
