"use client";
import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { Mesh } from 'three'

interface SkillEdgeProps {
  from: [number, number, number]
  to: [number, number, number]
  color: string
  opacity?: number
  zOffset?: number
}

const BASE_SIZE   = 0.055   // resting sphere radius
const PULSE_AMP   = 0.045   // oscillation amplitude
const WAVE_SPEED  = 2.2     // radians per second
const WAVE_STEP   = 1.1     // phase gap between consecutive blobs (traveling wave)
const BLOBS_PER_UNIT = 3.5  // blob density along the edge

export function SkillEdge({ from, to, color, opacity = 0.75, zOffset = 0 }: SkillEdgeProps) {
  const start = useMemo(() => new Vector3(from[0], from[1], from[2] + zOffset), [from[0], from[1], from[2], zOffset])
  const end   = useMemo(() => new Vector3(to[0],   to[1],   to[2]   + zOffset), [to[0],   to[1],   to[2],   zOffset])

  const positions = useMemo(() => {
    const dist = start.distanceTo(end)
    const count = Math.max(4, Math.round(dist * BLOBS_PER_UNIT))
    return Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count
      return start.clone().lerp(end, t).toArray() as [number, number, number]
    })
  }, [start, end])

  const meshRefs = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime()
    for (let i = 0; i < positions.length; i++) {
      const mesh = meshRefs.current[i]
      if (!mesh) continue
      const phase = i * WAVE_STEP
      const s = BASE_SIZE + PULSE_AMP * (0.5 + 0.5 * Math.sin(time * WAVE_SPEED - phase))
      mesh.scale.setScalar(s)
    }
  })

  return (
    <>
      {positions.map((pos, i) => (
        <mesh
          key={i}
          ref={el => { meshRefs.current[i] = el }}
          position={pos}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color={color} transparent opacity={opacity} />
        </mesh>
      ))}
    </>
  )
}
