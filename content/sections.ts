import type { PrefabType } from '@/lib/map/prefabs';

export interface Link {
  label: string;
  href: string;
}

export interface Entry {
  title: string;
  detail: string;
  when: string;
}

interface SectionBase {
  id: string;
  stop: string;
  prefab: PrefabType;
  label: string;
  title: string;
}

export interface AboutSection extends SectionBase {
  kind: 'about';
  paragraphs: string[];
}

export interface StackSection extends SectionBase {
  kind: 'stack';
  groups: { name: string; items: string[] }[];
}

export interface ProjectSection extends SectionBase {
  kind: 'project';
  summary: string;
  story: string;
  links: Link[];
}

export interface HobbiesSection extends SectionBase {
  kind: 'hobbies';
  intro: string;
  photos: { src?: string; alt: string }[];
}

export interface ListSection extends SectionBase {
  kind: 'list';
  intro?: string;
  entries: Entry[];
}

export interface ContactSection extends SectionBase {
  kind: 'contact';
  intro: string;
  links: Link[];
}

export type Section = AboutSection | StackSection | ProjectSection | HobbiesSection | ListSection | ContactSection;

export const site = {
  name: 'Artjoms Papšs',
  tagline: 'Full-stack developer / frontend at heart',
  description: 'Full-stack dev, maker and a nerds',
  cubeModel: '/cube.glb' as string | null,
};

export const sections: Section[] = [
  {
    kind: 'about',
    id: 'about',
    stop: 'About me',
    prefab: 'home',
    label: 'Home village',
    title: 'About me',
    paragraphs: [
      'Maker, both digitally and physically',
      'Based in Riga, Latvia. Currently Full-stack developer @If Tech Community.',
    ],
  },
  {
    kind: 'stack',
    id: 'stack',
    stop: 'Stack',
    prefab: 'forge',
    label: 'The forge',
    title: 'My stack',
    groups: [
      { name: 'Frontend', items: ['Next.js', 'Design systems', 'Microfrontends'] },
      { name: 'Backend', items: ['.NET', 'T-SQL', 'Node'] },
      { name: 'Tooling', items: ['TDD', 'Selenium', 'A11y'] },
    ],
  },
  {
    kind: 'list',
    id: 'education',
    stop: 'Education',
    prefab: 'academy',
    label: 'The academy',
    title: 'Education',
    entries: [
      { title: 'Bachelor in CS, "Computer systems"', detail: 'Riga Technical University', when: '2023' },
      { title: 'Full stack development', detail: 'Progmeistars', when: '2020' },
    ],
  },
  {
    kind: 'project',
    id: 'project',
    stop: '[Latest project]',
    prefab: 'tower',
    label: 'Latest quest',
    title: 'If design system',
    summary: 'Upgrading and maintaining company-wide design system, used by more than 1000 developers across 8 countries',
    story: 'The system is used by a lot of people and supports 3 different frontend frameworks - each one of them has to have the same look and feel, and to be accessible to every user.',
    links: [
      { label: 'Live site', href: '#' },
      { label: 'Source', href: '#' },
    ],
  },
  {
    kind: 'list',
    id: 'events',
    stop: 'Events',
    prefab: 'stage',
    label: 'The fairground',
    title: 'Events',
    intro: 'Here are all the cool places I have been recently',
    entries: [
      { title: 'Chipathon 2026', detail: 'Managed creation of microchip design together with friends from SAF tehnika', when: '16.10.26' }
    ],
  },
  {
    kind: 'hobbies',
    id: 'hobbies',
    stop: 'Hobbies',
    prefab: 'workshop',
    label: 'The workshop',
    title: 'Hobbies',
    intro: 'I do some 3d modelling and 3d printing in my free time. I also enjoy playing tabletop games with my friend group',
    photos: [{ alt: 'A case for a LoRa radio with hi-capacity accumlator' }, { alt: 'A lightweight mouse shell model' }, { alt: 'dice' }],
  },
  {
    kind: 'contact',
    id: 'contact',
    stop: 'Contact',
    prefab: 'tavern',
    label: 'The tavern',
    title: 'Contact',
    intro: 'You made it across the map. Here are some other links. Now is the time to write me!.',
    links: [
      { label: 'apapss.id.lv', href: 'https://apapss.id.lv' },
      { label: 'artjompapsh2003@gmail.com', href: 'mailto:artjompapsh2003@gmail.com' },
      { label: 'github.com/engels-hub', href: 'https://github.com/engels-hub' },
      { label: 'linkedin.com/in/artjoms-papšs/', href: 'https://www.linkedin.com/in/artjoms-pap%C5%A1s/' },
      { label: 'Privacy policy', href: 'https://apapss.id.lv/privacy' },
    ],
  },
];
