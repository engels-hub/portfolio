"use client";
import { useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { CARDS, STREAM_BLOBS, CARD_COUNT } from '../../data/cards'
import { scrollProgress } from '../../utils/scrollProgress'
import { Card } from './Card'
import { StreamBlob } from './StreamBlob'

interface GalleryProps {
  scrollRef: { current: number }
}

export function Gallery({ scrollRef }: GalleryProps) {
  const groupRef = useRef<Group>(null)
  const streamRef = useRef<Group>(null)
  const vhRef = useRef(0)

  useEffect(() => {
    const onResize = () => { vhRef.current = window.innerHeight }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useFrame(() => {
    if (!groupRef.current || !streamRef.current) return
    const vh = vhRef.current
    if (!vh) return
    const t1 = scrollProgress(scrollRef.current, 1, 1, vh)
    const t2 = scrollProgress(scrollRef.current, 2, CARD_COUNT, vh)
    // Skills transition progress — gallery exits as this rises (no buffer: intentionally starts before skills appear)
    const t3 = scrollProgress(scrollRef.current, 2 + CARD_COUNT, 1, vh)

    const slideInProgress  = Math.min(Math.max((t1 - 0.3) / 0.7, 0), 1)
    const slideOutProgress = t3                                           // 0→1 as skills enters
    const y = (1 - slideInProgress) * -8 + slideOutProgress * 8

    const visible = slideInProgress > 0 && slideOutProgress < 1
    groupRef.current.visible = visible
    streamRef.current.visible = visible
    groupRef.current.position.y = y
    streamRef.current.position.y = y
    groupRef.current.rotation.x = t2 * Math.PI * 2
    groupRef.current.rotation.y = 0
    groupRef.current.rotation.z = 0
  })

  return (
    <>
      <group ref={groupRef}>
        {CARDS.map((card, i) => (
          <Card key={card.color} index={i} color={card.color} content={card.content} />
        ))}
      </group>
      <group ref={streamRef}>
        {STREAM_BLOBS.map((b, i) => (
          <StreamBlob key={i} offset={b.offset} size={b.size} speed={b.speed} />
        ))}
      </group>
    </>
  )
}
