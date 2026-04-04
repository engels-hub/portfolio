"use client";
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { CircleGeometry, Mesh, MeshBasicMaterial } from 'three'
import { CARD_COUNT } from '../data/cards'
import { GALLERY_BUFFER_VP } from './Scene/CameraRig'
import { scrollProgress } from '../utils/scrollProgress'

const SEGMENTS = 128
const BASE_RADIUS = 1.8

interface BlobProps {
  speedRef: { current: number }
  scrollRef: { current: number }
}

export function Blob({ speedRef, scrollRef }: BlobProps) {
  const meshRef = useRef<Mesh>(null)
  const matRef = useRef<MeshBasicMaterial>(null)
  const geometry = useMemo(() => new CircleGeometry(BASE_RADIUS, SEGMENTS), [])

  const phases = useMemo(() => ({
    a: Math.random() * Math.PI * 2,
    b: Math.random() * Math.PI * 2,
    c: Math.random() * Math.PI * 2,
  }), [])

  useFrame(({ clock }) => {
    if (!meshRef.current || !matRef.current) return

    const t = clock.getElapsedTime()
    const vh = window.innerHeight
    const t1 = scrollProgress(scrollRef.current, 1, 1, vh)
    const t3 = scrollProgress(scrollRef.current, 2 + CARD_COUNT + GALLERY_BUFFER_VP, 1, vh)

    // Scale up to cover full screen diagonal, then shrink away as skills zone enters
    const cameraZ = 5 + t1 * 2  // matches CameraRig
    const halfH = (cameraZ + 0.5) * Math.tan(37.5 * Math.PI / 180)  // blob at z=-0.5
    const halfW = halfH * (window.innerWidth / window.innerHeight)
    const halfDiag = Math.sqrt(halfW * halfW + halfH * halfH)
    const scaleToFill = (halfDiag * 1.15) / BASE_RADIUS   // 15% margin for wobble dips
    // Shrink to 1/5 of full size in skills zone (t3: 0 → full, 1 → 1/5)
    const fullScale = 1 + t1 * (scaleToFill - 1)
    meshRef.current.scale.setScalar(fullScale * (1 - t3 * 0.95))
    matRef.current.opacity = 1

    const amplitude = 0.06 + Math.min(speedRef.current * 30, 0.7)
    const pos = geometry.attributes.position

    for (let i = 1; i <= SEGMENTS + 1; i++) {
      const angle = ((i - 1) / SEGMENTS) * Math.PI * 2
      const r = BASE_RADIUS
        + amplitude       * Math.sin(2 * angle + t * 0.8  + phases.a)
        + amplitude * 0.5 * Math.sin(3 * angle + t * 1.1  + phases.b)
        + amplitude * 0.3 * Math.sin(5 * angle + t * 0.6  + phases.c)

      pos.setXY(i, Math.cos(angle) * r, Math.sin(angle) * r)
    }

    pos.needsUpdate = true
  })

  return (
    <mesh ref={meshRef} geometry={geometry} position={[0, 0, -0.5]}>
      <meshBasicMaterial ref={matRef} color="#d4cdc4" transparent />
    </mesh>
  )
}
