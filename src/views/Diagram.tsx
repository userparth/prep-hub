import type { Diagram as Spec, FlowNode } from '../content/types'

const BOX_W = 164
const BOX_H = 58
const COL_W = 256
const ROW_H = 100
const PAD = 28

function Arrowheads() {
  return (
    <defs>
      <marker id="dg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" className="dg-arrowhead" />
      </marker>
    </defs>
  )
}

function EdgeLabel({ x, y, text }: { x: number; y: number; text: string }) {
  const w = text.length * 6.4 + 10
  return (
    <g>
      <rect x={x - w / 2} y={y - 9} width={w} height={18} rx={4} className="dg-label-bg" />
      <text x={x} y={y + 4} textAnchor="middle" className="dg-edge-label">
        {text}
      </text>
    </g>
  )
}

function Flow({ spec }: { spec: Extract<Spec, { kind: 'flow' }> }) {
  const hasGroups = !!spec.groups?.length
  const top = PAD + (hasGroups ? 20 : 0)
  const pos = (n: FlowNode) => ({ x: PAD + n.col * COL_W, y: top + n.row * ROW_H })
  const byId = Object.fromEntries(spec.nodes.map((n) => [n.id, n]))
  const cols = Math.max(...spec.nodes.map((n) => n.col)) + 1
  const rows = Math.max(...spec.nodes.map((n) => n.row)) + 1
  const width = PAD * 2 + (cols - 1) * COL_W + BOX_W
  const height = top + PAD + (rows - 1) * ROW_H + BOX_H

  // Clip a centre-to-centre line to the edge of the box, so arrows touch the border.
  const clip = (cx: number, cy: number, dx: number, dy: number) => {
    const t = Math.min(dx ? BOX_W / 2 / Math.abs(dx) : Infinity, dy ? BOX_H / 2 / Math.abs(dy) : Infinity)
    return { x: cx + dx * t, y: cy + dy * t }
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="dg-svg" role="img" aria-label={spec.caption}>
      <Arrowheads />
      {spec.groups?.map((g) => {
        const ns = g.nodes.map((id) => byId[id]).filter(Boolean)
        if (!ns.length) return null
        const xs = ns.map((n) => pos(n).x)
        const ys = ns.map((n) => pos(n).y)
        const x = Math.min(...xs) - 12
        const y = Math.min(...ys) - 12
        const w = Math.max(...xs) + BOX_W + 12 - x
        const h = Math.max(...ys) + BOX_H + 12 - y
        return (
          <g key={g.label}>
            <rect x={x} y={y} width={w} height={h} rx={12} className="dg-group" />
            <text x={x + 8} y={y - 6} className="dg-group-label">
              {g.label}
            </text>
          </g>
        )
      })}
      {spec.edges.map((e, i) => {
        const a = byId[e.from]
        const b = byId[e.to]
        if (!a || !b) return null
        const ca = { x: pos(a).x + BOX_W / 2, y: pos(a).y + BOX_H / 2 }
        const cb = { x: pos(b).x + BOX_W / 2, y: pos(b).y + BOX_H / 2 }
        const dx = cb.x - ca.x
        const dy = cb.y - ca.y
        const s = clip(ca.x, ca.y, dx, dy)
        const t = clip(cb.x, cb.y, -dx, -dy)
        return (
          <g key={i}>
            <line
              x1={s.x}
              y1={s.y}
              x2={t.x}
              y2={t.y}
              className={`dg-edge ${e.dashed ? 'dashed' : ''}`}
              markerEnd="url(#dg-arrow)"
              markerStart={e.both ? 'url(#dg-arrow)' : undefined}
            />
          </g>
        )
      })}
      {spec.nodes.map((n) => {
        const { x, y } = pos(n)
        return (
          <g key={n.id} className={`dg-node tone-${n.tone ?? 'service'}`}>
            <rect x={x} y={y} width={BOX_W} height={BOX_H} rx={10} />
            <text x={x + BOX_W / 2} y={y + (n.sub ? 24 : 34)} textAnchor="middle" className="dg-node-label">
              {n.label}
            </text>
            {n.sub && (
              <text x={x + BOX_W / 2} y={y + 42} textAnchor="middle" className="dg-node-sub">
                {n.sub}
              </text>
            )}
          </g>
        )
      })}
      {spec.edges.map((e, i) => {
        const a = byId[e.from]
        const b = byId[e.to]
        if (!a || !b || !e.label) return null
        const mx = (pos(a).x + pos(b).x) / 2 + BOX_W / 2
        const my = (pos(a).y + pos(b).y) / 2 + BOX_H / 2
        return <EdgeLabel key={i} x={mx} y={my} text={e.label} />
      })}
    </svg>
  )
}

function Sequence({ spec }: { spec: Extract<Spec, { kind: 'sequence' }> }) {
  const LANE = 180
  const HEAD = 40
  const STEP = 44
  const xOf = (name: string) => PAD + 70 + spec.actors.indexOf(name) * LANE
  const selfEdge = Math.max(0, ...spec.steps.filter((s) => s.from === s.to).map((s) => xOf(s.from) + 58 + s.label.length * 6.6))
  const width = Math.max(PAD * 2 + (spec.actors.length - 1) * LANE + 140, selfEdge + PAD)
  const height = PAD + HEAD + 24 + spec.steps.length * STEP + PAD
  const lifeEnd = height - PAD + 8

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="dg-svg" role="img" aria-label={spec.caption}>
      <Arrowheads />
      {spec.actors.map((a) => (
        <g key={a} className="dg-node tone-service">
          <line x1={xOf(a)} x2={xOf(a)} y1={PAD + HEAD} y2={lifeEnd} className="dg-lifeline" />
          <rect x={xOf(a) - 70} y={PAD} width={140} height={HEAD} rx={8} />
          <text x={xOf(a)} y={PAD + 25} textAnchor="middle" className="dg-node-label">
            {a}
          </text>
        </g>
      ))}
      {spec.steps.map((s, i) => {
        const y = PAD + HEAD + 36 + i * STEP
        const x1 = xOf(s.from)
        const x2 = xOf(s.to)
        if (spec.actors.indexOf(s.from) < 0 || spec.actors.indexOf(s.to) < 0) return null
        if (s.from === s.to) {
          return (
            <g key={i}>
              <path
                d={`M${x1},${y - 8} h30 v16 h-28`}
                className={`dg-edge ${s.dashed ? 'dashed' : ''}`}
                fill="none"
                markerEnd="url(#dg-arrow)"
              />
              <text x={x1 + 38} y={y + 4} className="dg-edge-label">
                <tspan className="dg-step-no">{i + 1}. </tspan>
                {s.label}
              </text>
            </g>
          )
        }
        const dir = x2 > x1 ? 1 : -1
        return (
          <g key={i}>
            <text x={(x1 + x2) / 2} y={y - 6} textAnchor="middle" className="dg-edge-label">
              <tspan className="dg-step-no">{i + 1}. </tspan>
              {s.label}
            </text>
            <line
              x1={x1 + dir * 3}
              y1={y}
              x2={x2 - dir * 3}
              y2={y}
              className={`dg-edge ${s.dashed ? 'dashed' : ''}`}
              markerEnd="url(#dg-arrow)"
            />
          </g>
        )
      })}
    </svg>
  )
}

function wrap(text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  return line ? [...lines, line] : lines
}

function Stack({ spec }: { spec: Extract<Spec, { kind: 'stack' }> }) {
  const W = 720
  const GAP = 6
  const LABEL_W = 210
  const rows = spec.layers.map((l) => wrap(l.detail, 62))
  const bands = rows.map((r) => (r.length > 1 ? 62 : 50))
  const tops = bands.map((_, i) => PAD + bands.slice(0, i).reduce((a, b) => a + b + GAP, 0))
  const height = tops[tops.length - 1] + bands[bands.length - 1] + PAD
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="dg-svg" role="img" aria-label={spec.caption}>
      {spec.layers.map((l, i) => {
        const y = tops[i]
        const band = bands[i]
        const lines = rows[i]
        return (
          <g key={l.label} className={`dg-node tone-${l.tone ?? 'service'}`}>
            <rect x={PAD} y={y} width={W - PAD * 2} height={band} rx={8} />
            <text x={PAD + 14} y={y + band / 2 + 5} className="dg-node-label">
              {l.label}
            </text>
            <text className="dg-node-sub dg-stack-detail">
              {lines.map((ln, j) => (
                <tspan key={j} x={PAD + LABEL_W} y={y + band / 2 + 4 + (j - (lines.length - 1) / 2) * 16}>
                  {ln}
                </tspan>
              ))}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default function Diagram({ spec }: { spec: Spec }) {
  return (
    <figure className="dg">
      <div className="dg-scroll">
        {spec.kind === 'flow' && <Flow spec={spec} />}
        {spec.kind === 'sequence' && <Sequence spec={spec} />}
        {spec.kind === 'stack' && <Stack spec={spec} />}
      </div>
      <figcaption>{spec.caption}</figcaption>
    </figure>
  )
}
