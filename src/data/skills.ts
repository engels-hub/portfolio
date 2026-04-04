export interface SkillNodeData {
  id: string
  label: string
  color: string
  level: 1 | 2 | 3 | 4 | 5
  position: [number, number, number]
}

export interface SkillEdgeData {
  from: string
  to: string
  color: string
  bridge?: boolean
}

// ─── Colours ──────────────────────────────────────────────────────────────────
const FRONTEND = '#f59acf'  // pink  — Web / Frontend
const BACKEND  = '#94baf7'  // blue  — Backend / APIs
const DEVTOOLS = '#f5d07a'  // gold  — Dev Tools & Languages
const PROJECTS = '#9af5c8'  // green — Projects
const CROSS    = '#aaaaaa'  // grey  — cross-group bridges

// ─── Layout ───────────────────────────────────────────────────────────────────
const GROUP_RADIUS = 0.85

interface GroupBridge {
  nodeIndex: number   // which node in THIS group is the bridge endpoint
  toGroup: number     // index into GROUPS of the other group
  toNodeIndex: number // which node in that group
}

interface GroupDef {
  name: string
  color: string
  center: [number, number]
  /** Rotates the whole node circle (radians). Tune this so bridge nodes face
   *  their targets rather than pointing through their own group. */
  angleOffset?: number
  camZ?: number       // camera Z when zoomed to this group (default 4)
  nodes: Array<{ id: string; label: string; level: 1 | 2 | 3 | 4 | 5 }>
  bridges?: GroupBridge[]
}

function circleNodes(g: GroupDef): SkillNodeData[] {
  const n    = g.nodes.length
  // Base: points outward from scene origin; angleOffset rotates bridge nodes
  // toward their targets so cross-edges don't cut through the group circle.
  const base = Math.atan2(g.center[1], g.center[0]) + (g.angleOffset ?? 0)
  return g.nodes.map((node, i) => {
    const angle = base + (i / n) * Math.PI * 2
    return {
      ...node,
      color: g.color,
      position: [
        g.center[0] + GROUP_RADIUS * Math.cos(angle),
        g.center[1] + GROUP_RADIUS * Math.sin(angle),
        0,
      ] as [number, number, number],
    }
  })
}

// ─── Single source of truth ───────────────────────────────────────────────────
// • node positions  → derived via circleNodes()
// • ring edges      → derived from node order
// • cross bridges   → defined by node/group index (never by string ID)
// • camera tour     → derived as SKILL_GROUP_TOUR below
const GROUPS: GroupDef[] = [
  {
    // ── Web / Frontend (top-left) ────────────────────────────────────────────
    name: 'Frontend', color: FRONTEND, center: [-3, 2.5],
    // nodeIndex 2 (Next.js) bridges right → Backend.
    // nodeIndex 0 (React) bridges down-left → Projects (IDS is a React library).
    // +π/5 rotates the circle so Next.js faces inward toward Backend.
    angleOffset: Math.PI / 5,
    nodes: [
      { id: 'react',    label: 'React',    level: 5 },
      { id: 'angular',  label: 'Angular',  level: 5 },
      { id: 'nextjs',   label: 'Next.js',  level: 4 },
      { id: 'threejs',  label: 'three.js', level: 5 },
      { id: 'tailwind', label: 'Tailwind', level: 3 },
    ],
    bridges: [
      { nodeIndex: 2, toGroup: 1, toNodeIndex: 2 },  // Next.js → Backend[2]  (GraphQL)
      { nodeIndex: 0, toGroup: 3, toNodeIndex: 0 },  // React   → Projects[0] (IDS)
      { nodeIndex: 1, toGroup: 1, toNodeIndex: 3 },  // Angular → Backend[3]  (REST APIs)
    ],
  },
  {
    // ── Backend / APIs (top-right) ───────────────────────────────────────────
    name: 'Backend', color: BACKEND, center: [2.6, 2.2],
    // nodeIndex 2 (GraphQL) bridges down → ToolKit (SQL).
    // nodeIndex 1 (Python) bridges down → ToolKit (LLMs) — Python is the primary LLM language.
    // +0.9 rad rotates the circle so GraphQL & Python face downward toward ToolKit.
    angleOffset: 0.9,
    nodes: [
      { id: 'dotnet',  label: '.NET',      level: 4 },
      { id: 'python',  label: 'Python',    level: 2 },
      { id: 'graphql', label: 'GraphQL',   level: 3 },
      { id: 'rest',    label: 'REST APIs', level: 3 },
    ],
    bridges: [
      { nodeIndex: 2, toGroup: 2, toNodeIndex: 1 },  // GraphQL → ToolKit[1] (SQL)
      { nodeIndex: 1, toGroup: 2, toNodeIndex: 3 },  // Python  → ToolKit[3] (LLMs)
      { nodeIndex: 0, toGroup: 2, toNodeIndex: 1 },  // .NET    → ToolKit[1] (SQL)
      { nodeIndex: 0, toGroup: 2, toNodeIndex: 4 },  // .NET    → ToolKit[4] (Docker)
    ],
  },
  {
    // ── Dev Tools & Languages (bottom-right) ─────────────────────────────────
    name: 'Other tools', color: DEVTOOLS, center: [2.7, -1.7],
    // nodeIndex 3 (LLMs) bridges left → Projects (IDS)
    angleOffset: 150,
    nodes: [
      { id: 'git',    label: 'Git',    level: 4 },
      { id: 'sql',    label: 'SQL',    level: 3 },
      { id: 'java',   label: 'Java',   level: 2 },
      { id: 'llm',    label: 'LLMs',   level: 4 },
      { id: 'docker', label: 'Docker', level: 3 },
    ],
    bridges: [
      { nodeIndex: 3, toGroup: 3, toNodeIndex: 0 },  // LLMs   → Projects[2] (IDS)
    ],
  },
  {
    // ── Projects (bottom-left) ────────────────────────────────────────────────
    name: 'Projects', color: PROJECTS, center: [-2.7, -1.7],
    // nodeIndex 0 (IDS) bridges up → Frontend (Tailwind) — IDS is Tailwind-based.
    // -π/2 rotates the circle so IDS faces upward toward Frontend.
    angleOffset: -Math.PI / 2,
    nodes: [
      { id: 'ids',     label: 'If Design System', level: 5 },
      { id: 'dms',     label: 'Document System Frontend',  level: 2 },
      { id: 'martech', label: 'Marketing Integration',         level: 3 },
    ],
    bridges: [
      { nodeIndex: 0, toGroup: 0, toNodeIndex: 4 },  // IDS  → Frontend[4] (Tailwind)
      { nodeIndex: 1, toGroup: 1, toNodeIndex: 3 },  // DMS  → Backend[3]  (REST APIs)
      { nodeIndex: 1, toGroup: 2, toNodeIndex: 1 },  // DMS  → ToolKit[1]  (SQL)
    ],
  },
]

// ─── Derived exports ──────────────────────────────────────────────────────────

export const SKILL_NODES: SkillNodeData[] = GROUPS.flatMap(circleNodes)

export const SKILL_EDGES: SkillEdgeData[] = [
  // Within-group rings
  ...GROUPS.flatMap(g =>
    g.nodes.map((node, i) => ({
      from:  node.id,
      to:    g.nodes[(i + 1) % g.nodes.length].id,
      color: g.color,
    }))
  ),
  // Cross-group bridges — IDs resolved from indices, never typed as strings
  ...GROUPS.flatMap(g =>
    (g.bridges ?? []).map(b => ({
      from:   g.nodes[b.nodeIndex].id,
      to:     GROUPS[b.toGroup].nodes[b.toNodeIndex].id,
      color:  CROSS,
      bridge: true,
    }))
  ),
]

// Camera tour stops (clockwise) — derived from GROUPS, no duplication
export const SKILL_GROUP_TOUR = GROUPS.map(g => ({
  name:   g.name,
  color:  g.color,
  center: g.center,
  camZ:   g.camZ ?? 2.8,
}))
