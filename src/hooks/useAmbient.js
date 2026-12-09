import { useEffect } from 'react'
import { useUiStore } from '../store/uiStore'
import { startAmbient, stopAmbient } from '../lib/ambient'
import { toast } from '../store/toastStore'

// Plays the ambient sound while the sound switch is on. Pauses when the tab is hidden.
export function useAmbient() {
  const sound = useUiStore((s) => s.sound)
  const setSound = useUiStore((s) => s.setSound)

  useEffect(() => {
    if (!sound) return stopAmbient()
    let live = true
    startAmbient().then((ok) => {
      if (!ok && live) {
        setSound(false)
        toast.error('Sound is not available on this device')
      }
    })
    return () => { live = false }
  }, [sound, setSound])

  useEffect(() => {
    const onVis = () => (document.hidden ? stopAmbient() : useUiStore.getState().sound && startAmbient())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      stopAmbient()
    }
  }, [])
}

export default useAmbient
