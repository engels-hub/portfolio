"use client";
import { useState, useEffect } from 'react'
import { CARD_COUNT } from '../data/cards'
import { GALLERY_BUFFER_VP, CONTACTS_START_VP, CONTACTS_ZONE_VH } from './Scene/CameraRig'
import { SKILL_GROUP_TOUR } from '../data/skills'
import { SCROLL_PER_STOP, MOBILE_BREAKPOINT } from '../config/constants'

function getLandmarkVPs(): number[] {
  const tourStart = 3 + CARD_COUNT + GALLERY_BUFFER_VP
  return [
    0,
    ...Array.from({ length: CARD_COUNT }, (_, i) => 2 + i),
    ...Array.from({ length: SKILL_GROUP_TOUR.length + 1 }, (_, i) =>
      tourStart + i * SCROLL_PER_STOP,
    ),
    CONTACTS_START_VP + CONTACTS_ZONE_VH / 100 - 1,
  ]
}

function getLandmarksPx(): number[] {
  return getLandmarkVPs().map(vp => vp * window.innerHeight)
}

function getCurrentIndex(scrollY: number): number {
  const marks = getLandmarksPx()
  for (let i = marks.length - 1; i >= 0; i--) {
    if (scrollY >= marks[i] - 4) return i
  }
  return 0
}

const LANDMARK_COUNT = getLandmarkVPs().length

let rafId: number | null = null

function slowScrollTo(target: number) {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  const start = window.scrollY
  const distance = target - start
  const duration = 2200
  const startTime = performance.now()
  function step(now: number) {
    const p = Math.min((now - startTime) / duration, 1)
    // ease in-out quart
    const ease = p < 0.5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2
    window.scrollTo(0, start + distance * ease)
    if (p < 1) {
      rafId = requestAnimationFrame(step)
    } else {
      rafId = null
    }
  }
  rafId = requestAnimationFrame(step)
}

function BlobBtn({
  direction,
  onClick,
  active,
  fillColor,
  arrowColor,
  delay,
}: {
  direction: 'up' | 'down'
  onClick: () => void
  active: boolean
  fillColor: string
  arrowColor: string
  delay: string
}) {
  const [hover, setHover] = useState(false)
  const [press, setPress] = useState(false)

  return (
    <button
      onClick={active ? onClick : undefined}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => { setHover(false); setPress(false) }}
      onMouseDown={() => setPress(true)}
      onMouseUp={() => setPress(false)}
      style={{
        background: fillColor,
        border: 'none',
        cursor: active ? 'pointer' : 'default',
        padding: 0,
        width: 68,
        height: 68,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: !active ? 0.18 : hover ? 1 : 0.72,
        transform: press ? 'scale(0.88)' : hover && active ? 'scale(1.1)' : 'scale(1)',
        transition: 'opacity 0.4s ease, transform 0.15s ease',
        animation: `blob-btn-morph 7s ease-in-out ${delay} infinite`,
        filter: hover && active ? `drop-shadow(0 0 10px ${fillColor}88)` : 'none',
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <polyline
          points={direction === 'up' ? '5,15 12,8 19,15' : '5,9 12,16 19,9'}
          stroke={arrowColor}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}

export function ZoneNav({ bgFull }: { bgFull: boolean }) {
  const [idx, setIdx] = useState(0)
  const [isSmall, setIsSmall] = useState(false)

  useEffect(() => {
    const update = () => setIdx(getCurrentIndex(window.scrollY))
    const onResize = () => setIsSmall(window.innerWidth < MOBILE_BREAKPOINT)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', onResize)
    update()
    onResize()
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const goTo = (i: number) => slowScrollTo(getLandmarksPx()[i] + 4)

  const fillColor  = bgFull ? '#030712' : '#d4cdc4'
  const arrowColor = bgFull ? '#d4cdc4' : '#030712'

  return (
    <div
      className="zone-nav-float"
      style={isSmall ? {
        position: 'fixed',
        bottom: 20,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        zIndex: 50,
        pointerEvents: 'auto',
      } : {
        position: 'fixed',
        right: 20,
        top: '50%',
        transform: 'translateY(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        zIndex: 50,
        pointerEvents: 'auto',
      }}
    >
      <BlobBtn
        direction="up"
        onClick={() => goTo(idx - 1)}
        active={idx > 0}
        fillColor={fillColor}
        arrowColor={arrowColor}
        delay="0s"
      />
      <BlobBtn
        direction="down"
        onClick={() => goTo(idx + 1)}
        active={idx < LANDMARK_COUNT - 1}
        fillColor={fillColor}
        arrowColor={arrowColor}
        delay="-3.5s"
      />
    </div>
  )
}
