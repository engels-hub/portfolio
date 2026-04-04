"use client";
import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { CircleGeometry, Mesh } from 'three'

const SEGMENTS = 48

// Base radius for each of the 5 knowledge levels
const LEVEL_RADIUS: Record<number, number> = {
  1: 0.07,
  2: 0.11,
  3: 0.15,
  4: 0.20,
  5: 0.26,
}

interface SkillBlobProps {
  position: [number, number, number]
  label: string
  color: string
  level: 1 | 2 | 3 | 4 | 5
  fadeRef: { current: number }
}

export function SkillBlob({ position, label, color, level, fadeRef }: SkillBlobProps) {
  const meshRef  = useRef<Mesh>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const baseRadius = LEVEL_RADIUS[level]

  const geometry = useMemo(() => new CircleGeometry(baseRadius, SEGMENTS), [baseRadius])

  // Deterministic per-node phases derived from position so they don't all pulse in sync
  const phases = useMemo(() => {
    const s = position[0] * 137.508 + position[1] * 73.141
    const wrap = (v: number) => ((v % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    return { a: wrap(s), b: wrap(s * 1.618), c: wrap(s * 2.718) }
  }, [position])

  useFrame(({ clock }) => {
    if (!meshRef.current || fadeRef.current === 0) return
    if (labelRef.current) labelRef.current.style.opacity = String(fadeRef.current)
    const t = clock.getElapsedTime()
    const amp = baseRadius * 0.28   // wobble proportional to size
    const pos = geometry.attributes.position

    for (let i = 1; i <= SEGMENTS + 1; i++) {
      const angle = ((i - 1) / SEGMENTS) * Math.PI * 2
      const r = baseRadius
        + amp       * Math.sin(2 * angle + t * 0.7  + phases.a)
        + amp * 0.5 * Math.sin(3 * angle + t * 1.0  + phases.b)
        + amp * 0.3 * Math.sin(5 * angle + t * 0.5  + phases.c)
      pos.setXY(i, Math.cos(angle) * r, Math.sin(angle) * r)
    }
    pos.needsUpdate = true
  })

  return (
    <group position={position}>
      <mesh ref={meshRef} geometry={geometry}>
        <meshBasicMaterial color={color} transparent opacity={0.88} />
      </mesh>
      {/* Label sits just below the blob */}
      <group position={[0, -(baseRadius + 0.12), 0]}>
        <Html center distanceFactor={6} style={{ pointerEvents: 'none' }}>
          <span ref={labelRef} style={{
            opacity: 0,
            color: 'white',
            fontSize: '10px',
            fontFamily: '"Space Mono", monospace',
            whiteSpace: 'nowrap',
            background: 'rgba(0,0,0,0.5)',
            padding: '2px 6px',
            borderRadius: '4px',
            userSelect: 'none',
          }}>
            {label}
          </span>
        </Html>
      </group>
    </group>
  )
}
