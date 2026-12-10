import { useLayoutEffect, useRef } from 'react'
import { mergeStatic } from './merge'

export default function StaticMerge({ children }) {
  const ref = useRef()
  useLayoutEffect(() => mergeStatic(ref.current), [])
  return <group ref={ref}>{children}</group>
}
