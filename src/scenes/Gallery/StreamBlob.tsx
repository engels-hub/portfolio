"use client";
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh } from 'three'

interface StreamBlobProps {
  offset: number
  size: number
  speed: number
}

export function StreamBlob({ offset, size, speed }: StreamBlobProps) {
  const meshRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    if (!meshRef.current) return
    const t = clock.getElapsedTime()
    const range = 26
    const rawX = (t * speed + offset) % range
    const x = rawX - range / 2
    const yWobble = Math.sin(t * 1.3 + offset) * 0.18
    const zWobble = Math.cos(t * 0.9 + offset * 0.7) * 0.12
    meshRef.current.position.set(x, yWobble, zWobble)

    const spawnT   = Math.min(rawX / speed, 1)
    const despawnT = Math.min((range - rawX) / speed, 1)
    const lifeFactor = Math.min(spawnT, despawnT)

    const pulse = 1 + Math.sin(t * 2 + offset) * 0.12
    meshRef.current.scale.setScalar(lifeFactor * pulse)
  })

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[size, 20, 20]} />
      <meshStandardMaterial color="#2a2840" roughness={0.55} metalness={0.1} />
    </mesh>
  )
}
