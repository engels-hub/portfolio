"use client";
import { useRef, useState, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox, Html, MeshTransmissionMaterial } from '@react-three/drei'
import { easing } from 'maath'
import type { Group } from 'three'
import { CARD_COUNT, RADIUS } from '../../data/cards'

interface CardProps {
  index: number
  color: string
  content: ReactNode
}

export function Card({ index, color, content }: CardProps) {
  const groupRef = useRef<Group>(null)
  const [hovered, setHovered] = useState(false)
  const { gl } = useThree()

  const angle = (index / CARD_COUNT) * Math.PI * 2
  const y = Math.sin(angle) * RADIUS
  const z = Math.cos(angle) * RADIUS

  useFrame((_, delta) => {
    if (!groupRef.current) return
    easing.damp3(groupRef.current.scale, hovered ? 1.15 : 1, 0.1, delta)
  })

  return (
    <group ref={groupRef} position={[0, y, z]} rotation={[-angle, 0, 0]}>
      <RoundedBox
        args={[3.4, 3.0, 0.18]}
        radius={0.22}
        smoothness={8}
        onPointerEnter={(e) => { e.stopPropagation(); setHovered(true); gl.domElement.style.cursor = 'pointer' }}
        onPointerLeave={() => { setHovered(false); gl.domElement.style.cursor = 'auto' }}
        onClick={() => {
          window.scrollTo({ top: 2 * window.innerHeight + index * window.innerHeight, behavior: 'smooth' })
        }}
      >
        <MeshTransmissionMaterial
          color={color}
          roughness={0.3}
          thickness={0.5}
          ior={1.45}
          clearcoat={1}
          clearcoatRoughness={0.05}
          transmission={1}
          opacity={0.92}
          transparent
          samples={2}
          resolution={256}
          anisotropicBlur={0.6}
        />
      </RoundedBox>

      <Html
        transform
        occlude
        position={[0, 0, 0.12]}
        scale={0.225}
      >
        <div style={{
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          boxSizing: 'border-box',
          fontFamily: 'sans-serif',
          color: 'white',
          mixBlendMode: 'difference',
          display: 'flex',
          pointerEvents: 'none',
          userSelect: 'none',
        }}>
          {content}
        </div>
      </Html>
    </group>
  )
}
