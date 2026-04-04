import type { ReactNode } from 'react'

export const RADIUS = 1.8

export const CARDS: { color: string; content: ReactNode }[] = [
  {
    color: '#f59acf',
    content: (
      <>
        <h2 className='text-6xl font-spacemono-bold-italic font-medium m-auto'>Education</h2>
      </>
    ),
  },
  {
    color: '#9af5c8',
    content: (
      <>
      <div className='flex flex-col place-items-center gap-8 p-32 px-16 text-4xl font-spacemono-bold-italic font-medium m-auto'>
        <span>2010 → R40VSK → 2019</span>
        <span>2019 → RV1Ģ → 2022</span>
        <span>2022 → RTU DITEF</span>
      </div>
        
      </>
    ),
  },
  {
    color: '#94baf7',
    content: (
      <>
      <div className='flex flex-col place-items-center gap-8 p-32 px-16 text-4xl font-spacemono-bold-italic font-medium m-auto'>
        <span>Progmeistars 2016 → 2021</span>
        <span>If Junior School 2025</span>
        <span className='flex flex-row gap-12 underline' style={{ pointerEvents: 'auto' }}><a href='google.com'>Diploma 1</a> <a href='google.com'>Diploma 2</a></span>
      </div>
      </>
    ),
  },
]

export const CARD_COUNT = CARDS.length

const BLOB_COUNT = 18

export const STREAM_BLOBS = Array.from({ length: BLOB_COUNT }, (_, i) => {
  const seed = i * 1.618
  return {
    offset: i * (26 / BLOB_COUNT),
    size:   0.55 + (((seed * 7.3) % 1 + 1) % 1) * 0.85,
    speed:  0.55 + (((seed * 3.1) % 1 + 1) % 1) * 0.55,
  }
})
