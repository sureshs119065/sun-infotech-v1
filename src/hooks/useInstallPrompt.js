import { useEffect, useState } from 'react'
import { canInstall, isStandalone, onInstallChange, promptInstall } from '../lib/pwa'

export default function useInstallPrompt() {
  const [, tick] = useState(0)
  useEffect(() => onInstallChange(() => tick((n) => n + 1)), [])
  return { available: canInstall() && !isStandalone(), install: promptInstall }
}
