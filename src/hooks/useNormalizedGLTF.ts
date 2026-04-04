import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, Vector3 } from 'three'

interface NormalizedTransform {
  scale: number
  offset: [number, number, number]
}

/**
 * Loads a GLB, clones it (so multiple instances are independent),
 * and normalises it so its longest dimension equals `targetSize`.
 */
export function useNormalizedGLTF(path: string, targetSize: number) {
  const { scene } = useGLTF(path)

  const clonedScene = useMemo(() => scene.clone(true), [scene])

  const transform = useMemo((): NormalizedTransform => {
    const box = new Box3().setFromObject(clonedScene)
    const size = new Vector3()
    box.getSize(size)
    const s = targetSize / Math.max(size.x, size.y, size.z)
    const center = new Vector3()
    box.getCenter(center)
    return {
      scale: s,
      offset: [-center.x * s, -center.y * s, -center.z * s],
    }
  }, [clonedScene, targetSize])

  return { clonedScene, transform }
}
