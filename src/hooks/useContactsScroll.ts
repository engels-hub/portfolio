import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CONTACTS_START_VP } from '../components/Scene/CameraRig'
import { scrollProgress } from '../utils/scrollProgress'

/**
 * Tracks scroll progress through the contacts zone.
 * Returns a `fadeRef` that goes 0 → 1 as the scene enters (mirrors t4).
 */
export function useContactsScroll(scrollRef: { current: number }) {
  const fadeRef = useRef(0)

  useFrame(() => {
    const vh = window.innerHeight
    fadeRef.current = scrollProgress(scrollRef.current, CONTACTS_START_VP, 1, vh)
  })

  return { fadeRef }
}
