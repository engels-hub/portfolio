"use client";
import { useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { CONTACTS, CONTACTS_X } from '../../data/contacts'
import { ContactBlob } from './ContactBlob'
import { CenterPiece } from './CenterPiece'
import { useContactsScroll } from '../../hooks/useContactsScroll'

interface ContactsProps {
  scrollRef: { current: number }
}

const ROW_SPACING = 2.2
const COL_SPACING = 1.9
const SMALL_BP    = 768

// 5 slots: left1, left2, center (null), right1, right2
const SLOTS = [CONTACTS[0], CONTACTS[1], null, CONTACTS[2], CONTACTS[3]] as const

function slotOffsets(small: boolean): [number, number, number][] {
  return small
    ? [
        [0,  COL_SPACING * 2, -0.5],
        [0,  COL_SPACING,     -0.5],
        [0,  0,                0  ],
        [0, -COL_SPACING,     -0.5],
        [0, -COL_SPACING * 2, -0.5],
      ]
    : [
        [-ROW_SPACING * 2, 0, -0.5],
        [-ROW_SPACING,     0, -0.5],
        [0,                0,  0  ],
        [ ROW_SPACING,     0, -0.5],
        [ ROW_SPACING * 2, 0, -0.5],
      ]
}

export function Contacts({ scrollRef }: ContactsProps) {
  const groupRef  = useRef<Group>(null)
  const slotRefs  = useRef<(Group | null)[]>([null, null, null, null, null])
  const offsetsRef = useRef(slotOffsets(window.innerWidth < SMALL_BP))
  const { fadeRef } = useContactsScroll(scrollRef)

  useEffect(() => {
    const onResize = () => { offsetsRef.current = slotOffsets(window.innerWidth < SMALL_BP) }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useFrame(() => {
    if (!groupRef.current) return
    groupRef.current.visible = fadeRef.current > 0

    const offsets = offsetsRef.current
    slotRefs.current.forEach((ref, i) => {
      if (!ref) return
      ref.position.x = offsets[i][0]
      ref.position.y = offsets[i][1]
      ref.position.z = offsets[i][2]
    })
  })

  return (
    <group ref={groupRef} position={[CONTACTS_X, 0, 0]}>
      {SLOTS.map((contact, i) => (
        <group key={i} ref={el => { slotRefs.current[i] = el }}>
          {contact
            ? <ContactBlob contact={contact} fadeRef={fadeRef} />
            : <CenterPiece fadeRef={fadeRef} />
          }
        </group>
      ))}
    </group>
  )
}
