import { useRef, useState, useEffect } from 'react'
import { CARD_COUNT } from '../data/cards'
import { GALLERY_BUFFER_VP } from '../components/Scene/CameraRig'
import { scrollProgress } from '../utils/scrollProgress'

export function useScrollMouse() {
  const scrollRef = useRef(0)
  const mouseRef = useRef({ x: 0, y: 0 })
  const [bgFull, setBgFull] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      const scrollY = window.scrollY
      scrollRef.current = scrollY
      const vh = window.innerHeight
      const t1 = scrollProgress(scrollY, 1, 1, vh)
      const t3 = scrollProgress(scrollY, 2 + CARD_COUNT + GALLERY_BUFFER_VP, 1, vh)
      // Light background only during gallery; revert to dark for skills zone
      setBgFull(t1 > 0.95 && t3 < 0.3)
    }
    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: -((e.clientY / window.innerHeight) * 2 - 1),
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('mousemove', onMouseMove)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('mousemove', onMouseMove)
    }
  }, [])

  return { scrollRef, mouseRef, bgFull }
}
