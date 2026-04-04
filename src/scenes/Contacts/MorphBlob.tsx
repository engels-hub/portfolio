"use client";
import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { CircleGeometry, Mesh, MeshBasicMaterial } from 'three'

const SEGMENTS = 64

interface MorphBlobProps {
  color: string
  radius?: number
  seed?: number
  maxOpacity?: number
  fadeRef: { current: number }
}

export function MorphBlob({
  color,
  radius = 0.75,
  seed = 0,
  maxOpacity = 0.72,
  fadeRef,
}: MorphBlobProps) {
  const meshRef = useRef<Mesh>(null)
  const matRef  = useRef<MeshBasicMaterial>(null)
  const geometry = useMemo(() => new CircleGeometry(radius, SEGMENTS), [radius])

  const phases = useMemo(() => {
    const wrap = (v: number) => ((v % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    return { a: wrap(seed * 0.37), b: wrap(seed * 0.618), c: wrap(seed * 1.414) }
  }, [seed])

  useFrame(({ clock }) => {
    if (!meshRef.current) return
    const t = clock.getElapsedTime()
    if (matRef.current) matRef.current.opacity = maxOpacity * fadeRef.current

    const amp = radius * 0.15
    const pos = geometry.attributes.position
    for (let i = 1; i <= SEGMENTS + 1; i++) {
      const angle = ((i - 1) / SEGMENTS) * Math.PI * 2
      const r = radius
        + amp       * Math.sin(2 * angle + t * 0.6  + phases.a)
        + amp * 0.5 * Math.sin(3 * angle + t * 0.85 + phases.b)
        + amp * 0.3 * Math.sin(5 * angle + t * 0.4  + phases.c)
      pos.setXY(i, Math.cos(angle) * r, Math.sin(angle) * r)
    }
    pos.needsUpdate = true
  })

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      position={[0, 0, -0.05]}

    >
      <meshBasicMaterial ref={matRef} color={color} transparent opacity={0} />
    </mesh>
  )
}
