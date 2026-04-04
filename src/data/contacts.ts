export interface ContactData {
  id: string
  label: string
  glb: string    // path to public GLB logo
  color: string
  href: string
}

export const CONTACTS: ContactData[] = [
  { id: 'linkedin', label: 'LinkedIn', glb: '/linkedin.glb', color: '#0077b5', href: 'https://www.linkedin.com/in/artjoms-papšs-87634b248' },
  { id: 'google',   label: 'Gmail',    glb: '/google.glb',   color: '#e04c2f', href: 'mailto:artjompapsh2003@gmail.com' },
  { id: 'telegram', label: 'Telegram', glb: '/telegram.glb', color: '#24a1de', href: 'https://t.me/a_papsh' },
  { id: 'twitter',  label: 'Pigeongram',  glb: '/twitter.glb',  color: '#1d9bf0', href: 'https://www.pigeongram.com' },
]

// World X position of the contacts scene centre (far right of skills)
export const CONTACTS_X = 15
