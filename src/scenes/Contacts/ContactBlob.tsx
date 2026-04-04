"use client";
import { Html } from '@react-three/drei'
import type { ContactData } from '../../data/contacts'
import { MorphBlob } from './MorphBlob'
import { RotatingLogo } from './RotatingLogo'

const BLOB_RADIUS = 1.2

interface ContactBlobProps {
  contact: ContactData
  fadeRef: { current: number }
}

export function ContactBlob({ contact, fadeRef }: ContactBlobProps) {
  const seed = contact.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0)

  return (
    <group>
      <MorphBlob
        color={contact.color}
        radius={BLOB_RADIUS}
        seed={seed}
        fadeRef={fadeRef}
      />

      <RotatingLogo glb={contact.glb} />

      {/* Invisible anchor — gives the browser a real href so it shows
          the URL in the status bar on hover, and handles the click natively */}
      <Html center distanceFactor={6}>
        <a
          href={contact.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={contact.label}
          style={{
            display: 'block',
            width: '160px',
            height: '160px',
            opacity: 0,
            cursor: 'pointer',
            pointerEvents: 'auto',
          }}
        />
      </Html>
    </group>
  )
}
