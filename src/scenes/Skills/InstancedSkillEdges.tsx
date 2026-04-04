"use client";
import { useRef, useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Matrix4, SphereGeometry, MeshBasicMaterial } from 'three'
import type { InstancedMesh } from 'three'
import { SKILL_EDGES, SKILL_NODES } from '../../data/skills'

const BASE_SIZE      = 0.055
const PULSE_AMP      = 0.045
const WAVE_SPEED     = 2.2
const WAVE_STEP      = 1.1
const BLOBS_PER_UNIT = 3.5

// Shared geometry — one sphere, reused across all instances
const SPHERE_GEO = new SphereGeometry(1, 8, 8)

// Reusable scratch objects (never concurrent — R3F calls useFrame callbacks sequentially)
const _mat   = new Matrix4()
const _color = new Color()

interface BlobData {
  x: number; y: number; z: number
  phase: number
  r: number; g: number; b: number
}

function buildBlobs(isBridge: boolean): BlobData[] {
  const nodeById = Object.fromEntries(SKILL_NODES.map(n => [n.id, n]))
  const zOff = isBridge ? -0.1 : 0
  const blobs: BlobData[] = []

  for (const edge of SKILL_EDGES) {
    if (!!edge.bridge !== isBridge) continue
    const fn = nodeById[edge.from]
    const tn = nodeById[edge.to]
    if (!fn || !tn) continue

    const [fx, fy, fz] = fn.position
    const [tx, ty, tz] = tn.position
    const sfz = fz + zOff
    const stz = tz + zOff
    const dx = tx - fx, dy = ty - fy, dz = stz - sfz
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
    const count = Math.max(4, Math.round(dist * BLOBS_PER_UNIT))

    _color.set(edge.color)
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      blobs.push({
        x: fx + dx * t,
        y: fy + dy * t,
        z: sfz + dz * t,
        phase: i * WAVE_STEP,
        r: _color.r, g: _color.g, b: _color.b,
      })
    }
  }
  return blobs
}

// Pre-computed at module load — static data, no per-render cost
const NORMAL_BLOBS = buildBlobs(false)
const BRIDGE_BLOBS = buildBlobs(true)

// ── One InstancedMesh per opacity group ──────────────────────────────────────

function EdgeGroup({
  blobs,
  opacity,
  fadeRef,
}: {
  blobs: BlobData[]
  opacity: number
  fadeRef: { current: number }
}) {
  const meshRef = useRef<InstancedMesh>(null)
  const material = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity }), [])

  // Set fixed positions and per-instance colors once after mount
  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i]
      _mat.makeScale(BASE_SIZE, BASE_SIZE, BASE_SIZE)
      _mat.setPosition(b.x, b.y, b.z)
      mesh.setMatrixAt(i, _mat)
      _color.setRGB(b.r, b.g, b.b)
      mesh.setColorAt(i, _color)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  // Update only scale each frame; skip entirely when skills zone is invisible
  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh || fadeRef.current === 0) return
    const t = clock.getElapsedTime()
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i]
      const s = BASE_SIZE + PULSE_AMP * (0.5 + 0.5 * Math.sin(t * WAVE_SPEED - b.phase))
      _mat.makeScale(s, s, s)
      _mat.setPosition(b.x, b.y, b.z)
      mesh.setMatrixAt(i, _mat)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  if (blobs.length === 0) return null

  return <instancedMesh ref={meshRef} args={[SPHERE_GEO, material, blobs.length]} />
}

// ── Public component ─────────────────────────────────────────────────────────

export function InstancedSkillEdges({ fadeRef }: { fadeRef: { current: number } }) {
  return (
    <>
      <EdgeGroup blobs={NORMAL_BLOBS} opacity={0.75} fadeRef={fadeRef} />
      <EdgeGroup blobs={BRIDGE_BLOBS} opacity={0.2}  fadeRef={fadeRef} />
    </>
  )
}
