"use client";
import { useRef, useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { Html } from '@react-three/drei'
import { SKILL_NODES, SKILL_EDGES, SKILL_GROUP_TOUR } from '../../data/skills'
import { CARD_COUNT } from '../../data/cards'
import { GALLERY_BUFFER_VP } from '../../components/Scene/CameraRig'
import { scrollProgress } from '../../utils/scrollProgress'
import { SkillBlob } from './SkillBlob'
import { SkillEdge } from './SkillEdge'

interface SkillTreeProps {
  scrollRef: { current: number }
}

const GALLERY_VIEWPORTS = 2 + CARD_COUNT + GALLERY_BUFFER_VP

export function SkillTree({ scrollRef }: SkillTreeProps) {
  const groupRef    = useRef<Group>(null)
  const fadeRef     = useRef(0)
  const titleRefs   = useRef<(HTMLSpanElement | null)[]>([])
  const vhRef       = useRef(0)
  const lastOpacity = useRef(-1)

  useEffect(() => {
    const onResize = () => { vhRef.current = window.innerHeight }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useFrame(() => {
    if (!groupRef.current) return
    const vh = vhRef.current
    if (!vh) return
    const t3 = scrollProgress(scrollRef.current, GALLERY_VIEWPORTS, 1, vh)

    const slideProgress = Math.min(Math.max((t3 - 0.3) / 0.7, 0), 1)
    fadeRef.current = slideProgress
    groupRef.current.visible = slideProgress > 0
    groupRef.current.position.y = (1 - slideProgress) * -8

    if (slideProgress !== lastOpacity.current) {
      lastOpacity.current = slideProgress
      titleRefs.current.forEach(el => { if (el) el.style.opacity = String(slideProgress) })
    }
  })

  const nodeById = useMemo(
    () => Object.fromEntries(SKILL_NODES.map(n => [n.id, n])),
    []
  )

  return (
    <group ref={groupRef}>
      {SKILL_NODES.map(node => (
        <SkillBlob
          key={node.id}
          position={node.position}
          label={node.label}
          color={node.color}
          level={node.level}
          fadeRef={fadeRef}
        />
      ))}
      {SKILL_GROUP_TOUR.map((g, i) => (
        <group key={g.name} position={[g.center[0], g.center[1] + 1.15, 0]}>
          <Html center distanceFactor={6} style={{ pointerEvents: 'none' }}>
            <span
              ref={el => { titleRefs.current[i] = el }}
              style={{
                opacity: 0,
                color: g.color,
                fontSize: '30px',
                fontFamily: '"Space Mono", monospace',
                fontWeight: 'bold',
                whiteSpace: 'nowrap',
                textShadow: '0 1px 4px rgba(0,0,0,0.8)',
                userSelect: 'none',
              }}
            >
              {g.name}
            </span>
          </Html>
        </group>
      ))}
      {SKILL_EDGES.filter(e => nodeById[e.from] && nodeById[e.to]).map((edge) => (
        <SkillEdge
          key={`${edge.from}-${edge.to}`}
          from={nodeById[edge.from].position}
          to={nodeById[edge.to].position}
          color={edge.color}
          opacity={edge.bridge ? 0.2 : 0.75}
          zOffset={edge.bridge ? -0.1 : 0}
        />
      ))}
    </group>
  )
}
