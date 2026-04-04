"use client";
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, Vector3 } from 'three'
import type { Group } from 'three'
import { useRef, useEffect, useMemo } from 'react'
import { easing } from 'maath'
import { findForwardFace, normalizeAngleTo } from '../../utils/cubeUtils'
import { CARD_COUNT } from '../../data/cards'
import { scrollProgress } from '../../utils/scrollProgress'
import {
  INACTIVITY_IMPULSE_DELAY,
  SKILLS_FACE_INTERVAL,
  CUBE_IMPULSE_BASE,
  CUBE_DRAG_SENSITIVITY,
  CUBE_VELOCITY_DECAY,
  GALLERY_BUFFER_VP,
  MOBILE_BREAKPOINT,
} from '../../config/constants'

interface CubeProps {
  speedRef: { current: number }
  scrollRef: { current: number }
  mouseRef: { current: { x: number; y: number } }
}

// The 6 canonical face orientations (rx, ry) that put each face toward the camera
const CUBE_FACES = [
  { rx: 0,             ry: 0            },  // front
  { rx: 0,             ry: Math.PI / 2  },  // right
  { rx: 0,             ry: Math.PI      },  // back
  { rx: 0,             ry: -Math.PI / 2 },  // left
  { rx:  Math.PI / 2,  ry: 0            },  // top
  { rx: -Math.PI / 2,  ry: 0            },  // bottom
]

export function Cube({ speedRef, scrollRef, mouseRef }: CubeProps) {
  const { scene } = useGLTF('/cube.glb')
  const { gl } = useThree()
  const wrapperRef = useRef<Group>(null)
  const isDragging = useRef(false)
  const lastPointer = useRef({ x: 0, y: 0 })
  const inactivityTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const skillsFaceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const skillsFaceIndex = useRef(0)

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

  const prevRotation = useRef({ x: 0, y: 0 })
  const velX = useRef(0)
  const velY = useRef(0)
  const mode = useRef<'landing' | 'gallery' | 'skills'>('landing')
  const baseRotation = useRef({ x: 0, y: 0 })
  const _screenPos = useMemo(() => new Vector3(), [])
  const vhRef = useRef(0)
  const isMobileRef = useRef(false)

  function giveImpulse() {
    if (mode.current !== 'landing') return
    const strength = CUBE_IMPULSE_BASE + Math.random() * CUBE_IMPULSE_BASE
    const angle = Math.random() * Math.PI * 2
    velX.current = Math.sin(angle) * strength
    velY.current = Math.cos(angle) * strength
    scheduleImpulse()
  }

  function scheduleImpulse() {
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current)
    inactivityTimer.current = setTimeout(giveImpulse, INACTIVITY_IMPULSE_DELAY)
  }

  function nextSkillsFace() {
    if (mode.current !== 'skills') return
    skillsFaceIndex.current = (skillsFaceIndex.current + 1) % CUBE_FACES.length
    const f = CUBE_FACES[skillsFaceIndex.current]
    baseRotation.current = { x: f.rx, y: f.ry }
    skillsFaceTimer.current = setTimeout(nextSkillsFace, SKILLS_FACE_INTERVAL)
  }

  function startSkillsCycle() {
    if (skillsFaceTimer.current) clearTimeout(skillsFaceTimer.current)
    skillsFaceTimer.current = setTimeout(nextSkillsFace, SKILLS_FACE_INTERVAL)
  }

  function stopSkillsCycle() {
    if (skillsFaceTimer.current) clearTimeout(skillsFaceTimer.current)
    skillsFaceTimer.current = null
  }

  useEffect(() => {
    scheduleImpulse()

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging.current || !wrapperRef.current || mode.current !== 'landing') return
      const dx = e.clientX - lastPointer.current.x
      const dy = e.clientY - lastPointer.current.y
      wrapperRef.current.rotation.y += dx * CUBE_DRAG_SENSITIVITY
      wrapperRef.current.rotation.x += dy * CUBE_DRAG_SENSITIVITY
      lastPointer.current = { x: e.clientX, y: e.clientY }
    }

    const onPointerUp = () => {
      if (!isDragging.current) return
      isDragging.current = false
      gl.domElement.style.cursor = 'auto'
      if (mode.current === 'landing') scheduleImpulse()
    }

    const onResize = () => {
      vhRef.current = window.innerHeight
      isMobileRef.current = window.innerWidth < MOBILE_BREAKPOINT
    }
    onResize()
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('resize', onResize)
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current)
      stopSkillsCycle()
    }
  }, [])

  useFrame((state, delta) => {
    if (!wrapperRef.current) return

    const vh = vhRef.current
    if (!vh) return
    const t1 = scrollProgress(scrollRef.current, 1, 1, vh)
    const t3 = scrollProgress(scrollRef.current, 2 + CARD_COUNT + GALLERY_BUFFER_VP, 1, vh)

    // ── Mode transitions ────────────────────────────────────────────────────
    if (t1 > 0.5 && t3 <= 0.5 && mode.current === 'landing') {
      mode.current = 'gallery'
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current)
      velX.current = 0
      velY.current = 0
      const snap = findForwardFace(wrapperRef.current.rotation.x, wrapperRef.current.rotation.y)
      baseRotation.current = { x: snap.rx, y: snap.ry }
      // Normalize accumulated rotation so easing takes the short path
      wrapperRef.current.rotation.x = normalizeAngleTo(wrapperRef.current.rotation.x, snap.rx)
      wrapperRef.current.rotation.y = normalizeAngleTo(wrapperRef.current.rotation.y, snap.ry)
    } else if (t1 <= 0.5 && mode.current === 'gallery') {
      mode.current = 'landing'
      stopSkillsCycle()
      scheduleImpulse()
    } else if (t3 > 0.5 && mode.current === 'gallery') {
      mode.current = 'skills'
      const snap = findForwardFace(wrapperRef.current.rotation.x, wrapperRef.current.rotation.y)
      baseRotation.current = { x: snap.rx, y: snap.ry }
      wrapperRef.current.rotation.x = normalizeAngleTo(wrapperRef.current.rotation.x, snap.rx)
      wrapperRef.current.rotation.y = normalizeAngleTo(wrapperRef.current.rotation.y, snap.ry)
      skillsFaceIndex.current = CUBE_FACES.findIndex(
        f => Math.abs(f.rx - snap.rx) < 0.01 && Math.abs(f.ry - snap.ry) < 0.01
      )
      if (skillsFaceIndex.current < 0) skillsFaceIndex.current = 0
      startSkillsCycle()
    } else if (t3 <= 0.5 && mode.current === 'skills') {
      mode.current = 'gallery'
      stopSkillsCycle()
      const snap = findForwardFace(wrapperRef.current.rotation.x, wrapperRef.current.rotation.y)
      baseRotation.current = { x: snap.rx, y: snap.ry }
      wrapperRef.current.rotation.x = normalizeAngleTo(wrapperRef.current.rotation.x, snap.rx)
      wrapperRef.current.rotation.y = normalizeAngleTo(wrapperRef.current.rotation.y, snap.ry)
    }

    // ── Position & scale ─────────────────────────────────────────────────────
    // t1 drives cube to top-right; t3 drives it back to center
    const netT = t1 - t3
    wrapperRef.current.scale.setScalar(2 - t1 * 1.1 - t3 * 0.5)
    wrapperRef.current.position.x = netT * 6.0
    wrapperRef.current.position.y = netT * 3.2

    // ── Rotation per mode ─────────────────────────────────────────────────────
    if (mode.current === 'gallery') {
      _screenPos.set(wrapperRef.current.position.x, wrapperRef.current.position.y, 0)
      _screenPos.project(state.camera)
      const relX = mouseRef.current.x - _screenPos.x
      const relY = mouseRef.current.y - _screenPos.y
      easing.damp(wrapperRef.current.rotation, 'x', baseRotation.current.x - relY * Math.PI / 4, 0.05, delta)
      easing.damp(wrapperRef.current.rotation, 'y', baseRotation.current.y + relX * Math.PI / 4, 0.05, delta)
    } else if (mode.current === 'skills') {
      // Smoothly rotate to current target face (no mouse parallax)
      easing.damp(wrapperRef.current.rotation, 'x', baseRotation.current.x, 0.04, delta)
      easing.damp(wrapperRef.current.rotation, 'y', baseRotation.current.y, 0.04, delta)
    } else {
      velX.current *= CUBE_VELOCITY_DECAY
      velY.current *= CUBE_VELOCITY_DECAY
      wrapperRef.current.rotation.x += velX.current
      wrapperRef.current.rotation.y += velY.current
    }

    const dx = wrapperRef.current.rotation.x - prevRotation.current.x
    const dy = wrapperRef.current.rotation.y - prevRotation.current.y
    speedRef.current = speedRef.current * 0.97 + Math.sqrt(dx * dx + dy * dy) * 0.03
    prevRotation.current.x = wrapperRef.current.rotation.x
    prevRotation.current.y = wrapperRef.current.rotation.y
  })

  return (
    <group
      ref={wrapperRef}
      onPointerEnter={() => { if (mode.current === 'landing' && !isMobileRef.current) gl.domElement.style.cursor = 'grab' }}
      onPointerLeave={() => { if (!isDragging.current) gl.domElement.style.cursor = 'auto' }}
      onPointerDown={(e: { stopPropagation: () => void; clientX: number; clientY: number }) => {
        if (mode.current !== 'landing' || isMobileRef.current) return
        e.stopPropagation()
        isDragging.current = true
        velX.current = 0
        velY.current = 0
        lastPointer.current = { x: e.clientX, y: e.clientY }
        gl.domElement.style.cursor = 'grabbing'
        if (inactivityTimer.current) clearTimeout(inactivityTimer.current)
      }}
    >
      <primitive object={scene} scale={transform.scale} position={transform.offset} />
    </group>
  )
}
