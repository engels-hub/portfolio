"use client";
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { MorphBlob } from './MorphBlob'
import { useNormalizedGLTF } from '../../hooks/useNormalizedGLTF'

const CENTER_COLOR = '#d4cdc4'

interface CenterPieceProps {
  fadeRef: { current: number }
}

export function CenterPiece({ fadeRef }: CenterPieceProps) {
  const { clonedScene, transform } = useNormalizedGLTF('/cube.glb', 1)
  const wrapperRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (!wrapperRef.current) return
    const t = clock.getElapsedTime()
    wrapperRef.current.rotation.y = t * 0.8
    wrapperRef.current.rotation.x = t * 0.3
  })

  return (
    <group>
      <MorphBlob color={CENTER_COLOR} seed={42} maxOpacity={0.55} fadeRef={fadeRef} />

      <group ref={wrapperRef} position={[0, 0, 0.1]} scale={0.6}>
        <primitive object={clonedScene} scale={transform.scale} position={transform.offset} />
      </group>
    </group>
  )
}
