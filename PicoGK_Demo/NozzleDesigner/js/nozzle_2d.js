/**
 * 2D nozzle profile cross-section renderer with dimension annotations.
 */

let canvas, ctx;
let currentProfile = null;

export function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
}

export function draw(profileData) {
    currentProfile = profileData;
    const { innerProfile, outerProfile, sections, properties } = profileData;
    if (!innerProfile || innerProfile.length < 2) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const W = rect.width;
    const H = rect.height;
    ctx.clearRect(0, 0, W, H);

    // Find bounds
    let minX = Infinity, maxX = -Infinity, maxR = 0;
    const all = outerProfile ? [...innerProfile, ...outerProfile] : innerProfile;
    for (const p of all) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        maxR = Math.max(maxR, p.r);
    }
    const rangeX = maxX - minX || 1;
    const rangeR = maxR * 2.2;
    const margin = 40;
    const plotW = W - margin * 2;
    const plotH = H - margin * 2;
    const scale = Math.min(plotW / rangeX, plotH / rangeR);
    const offX = margin + (plotW - rangeX * scale) / 2 - minX * scale;
    const offY = H / 2;

    const tx = x => offX + x * scale;
    const ty = r => offY - r * scale;

    // Grid
    ctx.strokeStyle = '#1a2744';
    ctx.lineWidth = 0.5;
    const gridStep = Math.pow(10, Math.floor(Math.log10(rangeX / 4)));
    for (let x = Math.ceil(minX / gridStep) * gridStep; x <= maxX; x += gridStep) {
        ctx.beginPath(); ctx.moveTo(tx(x), margin); ctx.lineTo(tx(x), H - margin); ctx.stroke();
    }
    for (let r = 0; r <= maxR * 1.1; r += gridStep) {
        ctx.beginPath(); ctx.moveTo(margin, ty(r)); ctx.lineTo(W - margin, ty(r)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(margin, ty(-r)); ctx.lineTo(W - margin, ty(-r)); ctx.stroke();
    }

    // Centerline
    ctx.strokeStyle = '#334466';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(tx(minX - 5), offY); ctx.lineTo(tx(maxX + 5), offY); ctx.stroke();
    ctx.setLineDash([]);

    // Draw sections (upper half)
    for (const sec of sections) {
        ctx.strokeStyle = sec.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = sec.startIdx; i <= Math.min(sec.endIdx, innerProfile.length - 1); i++) {
            const p = innerProfile[i];
            if (i === sec.startIdx) ctx.moveTo(tx(p.x), ty(p.r));
            else ctx.lineTo(tx(p.x), ty(p.r));
        }
        ctx.stroke();
        // Mirror (lower half)
        ctx.beginPath();
        for (let i = sec.startIdx; i <= Math.min(sec.endIdx, innerProfile.length - 1); i++) {
            const p = innerProfile[i];
            if (i === sec.startIdx) ctx.moveTo(tx(p.x), ty(-p.r));
            else ctx.lineTo(tx(p.x), ty(-p.r));
        }
        ctx.stroke();
    }

    // Outer wall
    if (outerProfile) {
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        for (const sign of [1, -1]) {
            ctx.beginPath();
            for (let i = 0; i < outerProfile.length; i++) {
                const p = outerProfile[i];
                if (i === 0) ctx.moveTo(tx(p.x), ty(p.r * sign));
                else ctx.lineTo(tx(p.x), ty(p.r * sign));
            }
            ctx.stroke();
        }
    }

    // Dimension annotations
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94a3b8';

    // Throat diameter
    const Rt = (properties.throatDiameter || 0) / 2;
    if (Rt > 0) {
        dimLine(tx(0), ty(Rt), tx(0), ty(-Rt), `⌀${properties.throatDiameter.toFixed(1)}`, 'left');
    }

    // Exit diameter
    const exitPt = innerProfile[innerProfile.length - 1];
    if (exitPt) {
        dimLine(tx(exitPt.x), ty(exitPt.r), tx(exitPt.x), ty(-exitPt.r), `⌀${(exitPt.r * 2).toFixed(1)}`, 'right');
    }

    // Total length
    const lenLabel = `L=${(maxX - minX).toFixed(1)}`;
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.fillText(lenLabel, tx((minX + maxX) / 2), H - margin + 15);
}

function dimLine(x1, y1, x2, y2, label, side) {
    const offset = side === 'right' ? 12 : -12;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x1 + offset, y1);
    ctx.lineTo(x2 + offset, y2);
    ctx.stroke();
    // Arrows
    for (const [ax, ay] of [[x1 + offset, y1], [x2 + offset, y2]]) {
        ctx.beginPath();
        ctx.arc(ax, ay, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#64748b';
        ctx.fill();
    }
    // Label
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = side === 'right' ? 'left' : 'right';
    ctx.fillText(label, (x1 + x2) / 2 + offset + (side === 'right' ? 6 : -6), (y1 + y2) / 2 + 4);
}

window.addEventListener('resize', () => { if (currentProfile) draw(currentProfile); });
