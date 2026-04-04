"use client";
import { useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import { easing } from 'maath'
import { CARD_COUNT } from '../../data/cards'
import { SKILL_GROUP_TOUR } from '../../data/skills'
import { CONTACTS_X } from '../../data/contacts'
import { scrollProgress } from '../../utils/scrollProgress'
import {
  SCROLL_PER_STOP,
  GALLERY_BUFFER_VP,
  CAMERA_DAMP,
  MOBILE_BREAKPOINT,
  MOBILE_ZOOM_FACTOR,
} from '../../config/constants'

// Re-export so existing importers (App.tsx, Cube.tsx, SkillTree.tsx) keep working
export { GALLERY_BUFFER_VP } from '../../config/constants'

type Stop = { pos: [number, number, number]; look: [number, number, number] }

// overview + one stop per group (clockwise)
const TOUR_STOPS: Stop[] = [
  { pos: [0, 0, 7], look: [0, 0, 0] },
  ...SKILL_GROUP_TOUR.map(g => ({
    pos:  [g.center[0], g.center[1], g.camZ] as [number, number, number],
    look: [g.center[0], g.center[1], 0]      as [number, number, number],
  })),
]

// 1 viewport for t3 transition + N_transitions * SCROLL_PER_STOP + 1 buffer
export const SKILLS_ZONE_VH = (2 + SKILL_GROUP_TOUR.length * SCROLL_PER_STOP) * 100

// Total viewports before the contacts zone begins
export const CONTACTS_START_VP = 2 + CARD_COUNT + GALLERY_BUFFER_VP + SKILLS_ZONE_VH / 100

// 1 viewport transition + 1 viewport dwell
export const CONTACTS_ZONE_VH = 200

function lerp3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]
}

interface CameraRigProps {
  scrollRef: { current: number }
  mouseRef: { current: { x: number; y: number } }
}

export function CameraRig({ scrollRef, mouseRef }: CameraRigProps) {
  // Smooth look-at target (separate from camera.position which damp3 handles)
  const lookAt = useRef(new Vector3(0, 0, 0))
  const vhRef = useRef(window.innerHeight)
  const isMobileRef = useRef(window.innerWidth < MOBILE_BREAKPOINT)

  useEffect(() => {
    const onResize = () => {
      vhRef.current = window.innerHeight
      isMobileRef.current = window.innerWidth < MOBILE_BREAKPOINT
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useFrame((state, delta) => {
    const vh = vhRef.current
    const t1 = scrollProgress(scrollRef.current, 1, 1, vh)
    // t3: 0→1 while skills zone transitions in (1 viewport)
    const t3 = scrollProgress(scrollRef.current, 2 + CARD_COUNT + GALLERY_BUFFER_VP, 1, vh)

    // ── Tour interpolation ──────────────────────────────────────────────────
    // Tour starts right after t3 reaches 1
    const tourStart = (3 + CARD_COUNT + GALLERY_BUFFER_VP) * vh
    const stopFloat = Math.min(
      Math.max((scrollRef.current - tourStart) / (vh * SCROLL_PER_STOP), 0),
      TOUR_STOPS.length - 1,
    )
    const a = Math.min(Math.floor(stopFloat), TOUR_STOPS.length - 2)
    const t = stopFloat - a
    // Smoothstep easing: slow at start/end, fast in middle — camera lingers at each group
    const frac = t * t * (3 - 2 * t)
    const tourPos  = lerp3(TOUR_STOPS[a].pos,  TOUR_STOPS[a + 1].pos,  frac)
    const tourLook = lerp3(TOUR_STOPS[a].look, TOUR_STOPS[a + 1].look, frac)

    // ── Gallery camera (mouse-driven), active before skills zone ───────────
    const m = mouseRef.current
    const ms = t1 * (1 - t3)   // mouse influence fades as skills comes in
    const galleryPos: [number, number, number] = [-m.x * 1.5 * ms, m.y * ms, 5 + t1 * 2]

    // ── t4: contacts zone (pans camera right) ─────────────────────────────
    const t4 = scrollProgress(scrollRef.current, CONTACTS_START_VP, 1, vh)

    // ── Mobile zoom-out: pull camera back on zones 3 & 4 ──────────────────
    const zoomOut = isMobileRef.current ? MOBILE_ZOOM_FACTOR : 1.0
    const zoomedTourPos: [number, number, number] = [tourPos[0], tourPos[1], tourPos[2] * zoomOut]

    // ── Blend gallery → tour as t3 rises ──────────────────────────────────
    const skillsPos  = lerp3(galleryPos,    zoomedTourPos, t3)
    const skillsLook = lerp3([0, 0, 0] as const, tourLook, t3)

    // ── Blend skills → contacts as t4 rises ───────────────────────────────
    const contactsCamPos:  [number, number, number] = [CONTACTS_X, 0, 5 * zoomOut]
    const contactsCamLook: [number, number, number] = [CONTACTS_X, 0, 0]
    const targetPos  = lerp3(skillsPos,  contactsCamPos,  t4)
    const targetLook = lerp3(skillsLook, contactsCamLook, t4)

    state.events.update?.()
    easing.damp3(state.camera.position, targetPos, CAMERA_DAMP, delta)
    easing.damp3(lookAt.current, targetLook, CAMERA_DAMP, delta)
    state.camera.lookAt(lookAt.current)
  })

  return null
}
