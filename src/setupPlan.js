/*
 * SETUP PLAN (owner, Dec 11, 2026): the member's 3D home as a one-page plan an installer can follow — Amazon's assembly pro,
 * a TaskRabbit Tasker, a handyman or a friend. Every piece is numbered on the floor plan, with its room, how far it sits from
 * the room's walls, which way it faces, its size and its Amazon link. A standalone HTML file: opens on any phone or computer,
 * prints to PDF, and can be sent by email or WhatsApp. No prices (Amazon shows them).
 */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const m = (v) => `${(Math.round(v * 10) / 10).toFixed(1)} m`

/** How far the piece sits from the room's walls: walk out from it until the room ends, in the four plan directions. */
function fromWalls(f, px, py) {
  const id = f.labels[py * f.W + px]
  if (!id) return null
  const go = (dx, dy) => {
    let x = px, y = py, n = 0
    while (x >= 0 && y >= 0 && x < f.W && y < f.H && f.labels[y * f.W + x] === id) (x += dx), (y += dy), n++
    return n * f.mpp
  }
  return { left: go(-1, 0), right: go(1, 0), top: go(0, -1), bottom: go(0, 1) }
}

const FACING = ['the bottom of the plan', 'the right of the plan', 'the top of the plan', 'the left of the plan']
function facing(rot = 0) {
  // a piece's front looks along +z (down the plan) when unturned
  const q = Math.round((((rot % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 2)) % 4
  return FACING[q]
}

function floorSvg(f, items, startNo) {
  let [x0, y0, x1, y1] = f.bbox
  // every pin inside the drawing, even a piece standing at the very edge
  for (const it of items) {
    const px = it.x / f.mpp + f.cx
    const py = it.z / f.mpp + f.cy
    x0 = Math.min(x0, px - 4), x1 = Math.max(x1, px + 4), y0 = Math.min(y0, py - 4), y1 = Math.max(y1, py + 4)
  }
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) / 22) + 8
  const vw = x1 - x0 + pad * 2
  const vh = y1 - y0 + pad * 2
  const walls = f.boxes.map(([x, y, w, h]) => `<rect x="${x - x0 + pad}" y="${y - y0 + pad}" width="${w}" height="${h}"/>`).join('')
  const rooms = f.rooms
    .filter((r) => r.area > 0)
    .map((r) => `<text class="room" x="${r.px - x0 + pad}" y="${r.py - y0 + pad}">${esc(r.name)}</text>`)
    .join('')
  const r = Math.max(6, Math.round(Math.max(vw, vh) / 55))
  const pins = items
    .map((it, i) => {
      const px = it.x / f.mpp + f.cx - x0 + pad
      const py = it.z / f.mpp + f.cy - y0 + pad
      const dx = Math.sin(it.rot || 0) * r * 1.9
      const dy = Math.cos(it.rot || 0) * r * 1.9
      return `<line class="dir" x1="${px}" y1="${py}" x2="${px + dx}" y2="${py + dy}"/><circle cx="${px}" cy="${py}" r="${r}"/><text class="no" x="${px}" y="${py}" font-size="${r * 1.15}">${startNo + i}</text>`
    })
    .join('')
  return `<svg viewBox="0 0 ${vw} ${vh}" xmlns="http://www.w3.org/2000/svg"><g class="walls">${walls}</g>${rooms}${pins}</svg>`
}

/** The whole plan as a standalone HTML document. */
export function setupPlanHtml(house, { title = 'My home', member = '' } = {}) {
  const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
  let no = 1
  const sections = house.floors.map((f, level) => {
    const items = house.items.filter((it) => (it.level || 0) === level)
    const svg = floorSvg(f, items, no)
    const rows = items
      .map((it) => {
        const px = Math.round(it.x / f.mpp + f.cx)
        const py = Math.round(it.z / f.mpp + f.cy)
        const inside = px >= 0 && py >= 0 && px < f.W && py < f.H
        const room = inside ? f.rooms[(f.labels[py * f.W + px] || 0) - 1] : null
        const d = inside ? fromWalls(f, px, py) : null
        const where = d ? `${m(d.left)} from the left wall · ${m(d.top)} from the top wall (as drawn)` : 'see the plan'
        const size = it.size ? `${it.size.map((v) => Math.round(v * 100)).join(' × ')} cm (W × H × D, approx.)` : ''
        const link = it.url ? `<a href="${esc(it.url)}">${it.closest ? 'Closest on Amazon.in' : 'View on Amazon.in'}</a>` : 'Not on Amazon.in yet'
        return `<tr><td class="n">${no++}</td><td><b>${esc(it.name)}</b>${size ? `<div class="sub">${esc(size)}</div>` : ''}</td><td>${esc(room?.name || '—')}</td><td>${esc(where)}<div class="sub">Front faces ${esc(facing(it.rot))}</div></td><td>${link}</td></tr>`
      })
      .join('')
    return `<section><h2>${esc(f.name || `Floor ${level + 1}`)}</h2><div class="plan">${svg}</div>${
      items.length ? `<table><thead><tr><th>#</th><th>Piece</th><th>Room</th><th>Where it goes</th><th>Buy</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="sub">No pieces placed on this floor yet.</p>'
    }</section>`
  })
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — setup plan</title>
<style>
*{box-sizing:border-box}body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;color:#1b1a18;background:#f7f4ef}
main{max-width:980px;margin:0 auto;padding:40px 28px 60px}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #d9d2c6;padding-bottom:18px;margin-bottom:26px}
.brand{font:italic 30px/1 Georgia,"Times New Roman",serif;letter-spacing:.02em}.kicker{font-size:11px;letter-spacing:.28em;text-transform:uppercase;color:#8b7a5c}
h1{font:400 26px/1.2 Georgia,serif;margin:6px 0 0}h2{font:400 21px Georgia,serif;margin:34px 0 12px}
.how{background:#fff;border:1px solid #e4ddd1;padding:16px 20px;margin-bottom:8px}.how ol{margin:6px 0 0;padding-left:20px}
.plan{background:#fff;border:1px solid #e4ddd1;padding:14px}.plan svg{width:100%;height:auto;max-height:560px;display:block}
.walls rect{fill:#2a2723}.room{font:600 9px sans-serif;fill:#9c8f7b;text-anchor:middle;text-transform:uppercase;letter-spacing:.08em}
circle{fill:#b08d57;stroke:#fff;stroke-width:1.5}.no{fill:#fff;font-weight:700;text-anchor:middle;dominant-baseline:central;font-family:sans-serif}.dir{stroke:#b08d57;stroke-width:2}
table{width:100%;border-collapse:collapse;margin-top:14px;background:#fff;border:1px solid #e4ddd1}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #eee7dc;vertical-align:top}
th{font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:#8b7a5c;font-weight:600}td.n{font:700 15px Georgia,serif;color:#b08d57;width:36px}.sub{color:#7b7266;font-size:12px}
a{color:#7a5a2b}footer{margin-top:34px;color:#7b7266;font-size:12px;border-top:1px solid #d9d2c6;padding-top:14px}
@media print{body{background:#fff}main{padding:0}.noprint{display:none}section{break-inside:avoid-page}}
</style></head><body><main>
<header><div><div class="kicker">Setup plan</div><h1>${esc(title)}</h1><div class="sub">${esc(member ? `For ${member} · ` : '')}${esc(date)}</div></div><div class="brand">Étude</div></header>
<div class="how"><b>For the installer</b><ol>
<li>Each numbered piece is shown on the plan. The short line from each circle points the way the front of the piece faces.</li>
<li>Distances are measured from the centre of the piece to the room's walls as drawn (left and top of the plan). Measurements come from the floor plan and are approximate — check on site.</li>
<li>Assemble each piece following the maker's instructions; anchor tall furniture and TVs to the wall.</li>
</ol></div>
<p class="noprint"><button onclick="print()" style="font:inherit;padding:8px 16px;border:1px solid #b08d57;background:#fff;cursor:pointer">Print or save as PDF</button></p>
${sections.join('')}
<footer>Made with Étude on nexaedits.com. Prices and delivery are shown on Amazon. As an Amazon Associate we earn from qualifying purchases.</footer>
</main></body></html>`
}

/** Downloads the plan as a file the member can send to anyone. */
export function downloadSetupPlan(house, opts) {
  const blob = new Blob([setupPlanHtml(house, opts)], { type: 'text/html' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${String(opts?.title || 'my-home').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-setup-plan.html`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
