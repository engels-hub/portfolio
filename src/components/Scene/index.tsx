"use client";
import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { Environment, useProgress } from '@react-three/drei'
import { CameraRig } from './CameraRig'
import { Cube } from '../../scenes/Landing/Cube'
import { Blob } from '../Blob'
import { Gallery } from '../../scenes/Gallery/Gallery'
import { SkillTree } from '../../scenes/Skills/SkillTree'
import { Contacts } from '../../scenes/Contacts/Contacts'
import { ErrorBoundary } from '../ErrorBoundary'

function OnLoad({ onReady }: { onReady: () => void }) {
  const { active } = useProgress()
  const called = useRef(false)

  useFrame(() => {
    if (!active && !called.current) {
      called.current = true
      onReady()
    }
  })

  return null
}

interface SceneProps {
  scrollRef: { current: number }
  mouseRef: { current: { x: number; y: number } }
  onReady: () => void
}

export function Scene({ scrollRef, mouseRef, onReady }: SceneProps) {
  const speedRef = useRef(0)

  return (
    <div className="fixed inset-0">
      <Canvas camera={{ position: [0, 0, 5] }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <directionalLight position={[-5, -5, -5]} intensity={0.3} />
        <CameraRig scrollRef={scrollRef} mouseRef={mouseRef} />
        <ErrorBoundary>
          <Suspense fallback={null}>
            <Environment preset="city" />
            <Blob speedRef={speedRef} scrollRef={scrollRef} />
            <Cube speedRef={speedRef} scrollRef={scrollRef} mouseRef={mouseRef} />
            <Gallery scrollRef={scrollRef} />
            <SkillTree scrollRef={scrollRef} />
            <Contacts scrollRef={scrollRef} />
            <OnLoad onReady={onReady} />
          </Suspense>
        </ErrorBoundary>
      </Canvas>
    </div>
  )
}
