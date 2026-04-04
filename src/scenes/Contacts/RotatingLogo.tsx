"use client";
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { useNormalizedGLTF } from '../../hooks/useNormalizedGLTF'

const LOGO_SIZE = 1

interface RotatingLogoProps {
  glb: string
}

export function RotatingLogo({ glb }: RotatingLogoProps) {
  const { clonedScene, transform } = useNormalizedGLTF(glb, LOGO_SIZE)
  const groupRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (groupRef.current)
      groupRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.9) * (Math.PI / 6)
  })

  return (
    <group ref={groupRef} position={[0, 0, 0.6]}>
      <primitive object={clonedScene} scale={transform.scale} position={transform.offset} />
    </group>
  )
}
