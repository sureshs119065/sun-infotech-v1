import { Routes, Route, Navigate } from 'react-router-dom'
import OwnerLayout from './owner/OwnerLayout'
import Dashboard from './owner/Dashboard'
import Products from './owner/Products'
import Services from './owner/Services'
import Offers from './owner/Offers'
import HomeSettings from './owner/HomeSettings'

// /owner/* (already behind OwnerGuard in App.jsx). No Orders or Bookings tabs by design.
export default function OwnerPanel() {
  return (
    <Routes>
      <Route element={<OwnerLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="services" element={<Services />} />
        <Route path="offers" element={<Offers />} />
        <Route path="home" element={<HomeSettings />} />
        <Route path="*" element={<Navigate to="/owner" replace />} />
      </Route>
    </Routes>
  )
}
