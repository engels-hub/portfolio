"use client";
import { useState } from 'react'
import { Scene } from './components/Scene'
import { ZoneNav } from './components/ZoneNav'
import { useScrollMouse } from './hooks/useScrollMouse'
import { CARD_COUNT } from './data/cards'
import { SKILLS_ZONE_VH, GALLERY_BUFFER_VP, CONTACTS_ZONE_VH } from './components/Scene/CameraRig'

const BLOB_COLOR = '#d4cdc4'
const DARK_BG = '#030712'

export function App() {
  const { scrollRef, mouseRef, bgFull } = useScrollMouse()
  const [ready, setReady] = useState(false)

  return (
    <div style={{
      backgroundColor: bgFull ? BLOB_COLOR : DARK_BG,
      transition: 'background-color 0.7s',
    }}>
      <Scene scrollRef={scrollRef} mouseRef={mouseRef} onReady={() => setReady(true)} />

      <ZoneNav bgFull={bgFull} />

      <div style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        backgroundColor: DARK_BG,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: ready ? 0 : 1,
        pointerEvents: ready ? 'none' : 'all',
        transition: 'opacity 0.3s ease',
      }}>
        <span className="loader-dot" />
      </div>

      <div className="relative z-10 pointer-events-none">
        {/* Zone 0: Landing */}
        <section className="h-screen flex flex-col items-center justify-start pt-16" style={{ mixBlendMode: 'difference', color: 'white' }}>
          <h1 className="font-spacemono-bold-italic text-7xl">Hi!</h1>
          <p className="font-quicksand text-xl">Scroll down or press button...</p>
        </section>

        {/* Zone 1: Transition spacer */}
        <section className="h-screen" />

        {/* Zone 2: Gallery scroll space */}
        <section style={{ height: `${(CARD_COUNT + GALLERY_BUFFER_VP) * 100}vh` }} />

        {/* Zone 3: Skills — 1 transition + 4 group tour + 1 buffer */}
        <section style={{ height: `${SKILLS_ZONE_VH}vh` }} />

        {/* Zone 4: Contacts — 1 transition + 1 dwell */}
        <section style={{ height: `${CONTACTS_ZONE_VH}vh` }} />
      </div>
    </div>
  )
}

export default App
