import { useEffect, useState } from 'react'

const read = () => {
  const w = window.innerWidth
  const h = window.innerHeight
  return {
    width: w,
    height: h,
    isMobile: w < 768,
    isPortrait: h > w,
    isMobilePortrait: w < 768 && h > w,
    isCoarse: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    // phones and touch devices render at a lower cost tier (dpr cap 1.5, no strip glow lights, AA off)
    lowPower: w < 768 || (window.matchMedia?.('(pointer: coarse)').matches ?? false),
  }
}

// Tracks viewport size + orientation. Used for adaptive FOV, camera distance and quality.
export function useViewport() {
  const [vp, setVp] = useState(read)
  useEffect(() => {
    const onResize = () => setVp(read())
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])
  return vp
}

export default useViewport
