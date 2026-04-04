"use client";
import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, Vector3 } from 'three'
import type { Group } from 'three'

// The landing Cube also uses /cube.glb via useGLTF, which caches the scene object.
// We must clone it so both components own an independent subtree.
export function MiniCube() {
  const { scene: original } = useGLTF('/cube.glb')
  const wrapperRef = useRef<Group>(null)

  // Deep-clone so this instance has independent transform nodes
  const scene = useMemo(() => original.clone(true), [original])

  const transform = useMemo(() => {
    const box = new Box3().setFromObject(scene)
    const size = new Vector3()
    box.getSize(size)
    const s = 1 / Math.max(size.x, size.y, size.z)
    const center = new Vector3()
    box.getCenter(center)
    return {
      scale: s,
      offset: [-center.x * s, -center.y * s, -center.z * s] as [number, number, number],
    }
  }, [scene])

  useFrame((_, delta) => {
    if (!wrapperRef.current) return
    wrapperRef.current.rotation.y += delta * 0.35
    wrapperRef.current.rotation.x += delta * 0.18
  })

  // Landing scale is 2; skills cube should be 5× smaller → 0.4
  return (
    <group ref={wrapperRef} scale={0.4}>
      <primitive object={scene} scale={transform.scale} position={transform.offset} />
    </group>
  )
}
