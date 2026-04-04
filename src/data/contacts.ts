export interface ContactData {
  id: string
  label: string
  glb: string    // path to public GLB logo
  color: string
  href: string
}

export const CONTACTS: ContactData[] = [
  { id: 'linkedin', label: 'LinkedIn', glb: '/linkedin.glb', color: '#0077b5', href: import.meta.env.VITE_LINKEDIN_URL ?? '#' },
  { id: 'google',   label: 'Gmail',    glb: '/google.glb',   color: '#e04c2f', href: import.meta.env.VITE_GMAIL_URL ?? '#' },
  { id: 'telegram', label: 'Telegram', glb: '/telegram.glb', color: '#24a1de', href: import.meta.env.VITE_TELEGRAM_URL ?? '#' },
  { id: 'twitter',  label: 'Twitter',  glb: '/twitter.glb',  color: '#1d9bf0', href: import.meta.env.VITE_TWITTER_URL ?? '#' },
]

// World X position of the contacts scene centre (far right of skills)
export const CONTACTS_X = 15
