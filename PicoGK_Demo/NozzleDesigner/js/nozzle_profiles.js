/**
 * Nozzle profile generators for all 5 nozzle types.
 * Each returns { innerProfile: [{x,r}], sections: [{name,startIdx,endIdx,color}], properties: {} }
 */

const DEG = Math.PI / 180;

// ─── Shared Helpers ────────────────────────────────────────────

function linspace(a, b, n) {
    const pts = [];
    for (let i = 0; i < n; i++) pts.push(a + (b - a) * i / (n - 1));
    return pts;
}

function offsetProfile(points, thickness) {
    return points.map((p, i) => {
        const prev = points[Math.max(0, i - 1)];
        const next = points[Math.min(points.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dr = next.r - prev.r;
        const len = Math.sqrt(dx * dx + dr * dr) || 1e-9;
        return { x: p.x + (-dr / len) * thickness, r: p.r + (dx / len) * thickness };
    });
}

function chamberAndConvergent(Rc, Rt, thetaConv, Lc, nPts) {
    const Lconv = (Rc - Rt) / Math.tan(thetaConv);
    const pts = [];
    // Chamber
    const nChamber = Math.max(2, Math.round(nPts * 0.15));
    for (const x of linspace(-Lc - Lconv, -Lconv, nChamber))
        pts.push({ x, r: Rc });
    // Convergent
    const nConv = Math.max(4, Math.round(nPts * 0.2));
    for (const x of linspace(-Lconv, 0, nConv)) {
        const r = Rt + (-x) * Math.tan(thetaConv) * (Rc - Rt) / ((Rc - Rt));
        pts.push({ x, r: Rc + (Rt - Rc) * (x + Lconv) / Lconv });
    }
    return { pts, chamberEndIdx: nChamber - 1, convEndIdx: nChamber + nConv - 1, Lconv };
}

// ─── 1. CONICAL ────────────────────────────────────────────────

export function conicalProfile(p) {
    const Rt = p.throatDiameter / 2;
    const Re = Rt * Math.sqrt(p.expansionRatio);
    const Rc = Rt * Math.sqrt(p.contractionRatio);
    const thetaConv = p.convergentAngle * DEG;
    const thetaDiv = p.divergentAngle * DEG;
    const Ldiv = (Re - Rt) / Math.tan(thetaDiv);
    const N = p.segments || 64;

    const { pts, chamberEndIdx, convEndIdx } = chamberAndConvergent(Rc, Rt, thetaConv, p.chamberLength, N);
    const throatIdx = pts.length - 1;

    // Divergent
    const nDiv = Math.max(8, Math.round(N * 0.5));
    for (const x of linspace(0, Ldiv, nDiv).slice(1)) {
        pts.push({ x, r: Rt + x * Math.tan(thetaDiv) });
    }

    return {
        innerProfile: pts,
        sections: [
            { name: 'Chamber', startIdx: 0, endIdx: chamberEndIdx, color: '#60a5fa' },
            { name: 'Convergent', startIdx: chamberEndIdx, endIdx: throatIdx, color: '#f59e0b' },
            { name: 'Divergent', startIdx: throatIdx, endIdx: pts.length - 1, color: '#34d399' },
        ],
        properties: {
            exitDiameter: Re * 2,
            chamberDiameter: Rc * 2,
            throatDiameter: Rt * 2,
            divergentLength: Ldiv,
            totalLength: pts[pts.length - 1].x - pts[0].x,
            throatArea: Math.PI * Rt * Rt,
            exitArea: Math.PI * Re * Re,
            expansionRatio: p.expansionRatio,
        }
    };
}

// ─── 2. BELL (RAO PARABOLIC) ──────────────────────────────────

export function bellProfile(p) {
    const Rt = p.throatDiameter / 2;
    const Re = Rt * Math.sqrt(p.expansionRatio);
    const Rc = Rt * Math.sqrt(p.contractionRatio);
    const thetaConv = p.convergentAngle * DEG;
    const Ru = p.upstreamRadius * Rt;
    const Rd = p.downstreamRadius * Rt;
    const bellFrac = p.bellPercent / 100;
    const N = p.segments || 64;

    const pts = [];

    // Chamber
    const Lconv = (Rc - Rt - Ru * (1 - Math.cos(thetaConv))) / Math.tan(thetaConv) + Ru * Math.sin(thetaConv);
    const nCh = Math.max(2, Math.round(N * 0.1));
    for (const x of linspace(-p.chamberLength - Lconv, -Lconv, nCh))
        pts.push({ x, r: Rc });
    const chamberEndIdx = pts.length - 1;

    // Convergent straight section
    const xTangent = -Ru * Math.sin(thetaConv);
    const rTangent = Rt + Ru - Ru * Math.cos(thetaConv);
    const nConvLine = Math.max(4, Math.round(N * 0.12));
    for (const t of linspace(0, 1, nConvLine).slice(1)) {
        const x = -Lconv + t * (-Lconv - xTangent < 0 ? Lconv + xTangent : Lconv - (-xTangent));
        pts.push({ x: -Lconv + t * (Lconv - (-xTangent)), r: Rc + t * (rTangent - Rc) });
    }

    // Upstream throat arc
    const nArcUp = Math.max(6, Math.round(N * 0.12));
    for (const t of linspace(0, 1, nArcUp).slice(1)) {
        const phi = (Math.PI / 2 + thetaConv) - t * (Math.PI + thetaConv - Math.PI / 2);
        const a = (Math.PI / 2 + thetaConv) * (1 - t) + (-Math.PI / 2) * t;
        const x = Ru * Math.cos(a);
        const r = (Rt + Ru) + Ru * Math.sin(a);
        pts.push({ x, r });
    }
    const throatIdx = pts.length - 1;

    // Downstream throat arc to inflection
    const L15 = (Re - Rt) / Math.tan(15 * DEG);
    const Ln = bellFrac * L15;
    const eps = p.expansionRatio;
    const thetaN = Math.max(14, Math.min(45, 58 * Math.pow(eps, -0.45) + 7 * (1 - bellFrac))) * DEG;
    const thetaE = Math.max(3, Math.min(18, 14 * Math.pow(eps, -0.4) - 2 * bellFrac)) * DEG;

    const nArcDn = Math.max(6, Math.round(N * 0.12));
    for (const t of linspace(0, 1, nArcDn).slice(1)) {
        const a = (-Math.PI / 2) * (1 - t) + (thetaN - Math.PI / 2) * t;
        const x = Rd * Math.cos(a);
        const r = (Rt + Rd) + Rd * Math.sin(a);
        pts.push({ x, r });
    }
    const inflectionIdx = pts.length - 1;

    // Parabolic bell section (quadratic Bezier)
    const xN = pts[inflectionIdx].x;
    const rN = pts[inflectionIdx].r;
    const xE = Ln;
    const rE = Re;

    // Control point: intersection of tangent lines
    const tanN = Math.tan(thetaN);
    const tanE = Math.tan(thetaE);
    const xC = (rE - rN + tanN * xN - tanE * xE) / (tanN - tanE + 1e-12);
    const rC = rN + tanN * (xC - xN);

    const nBell = Math.max(12, Math.round(N * 0.45));
    for (const t of linspace(0, 1, nBell).slice(1)) {
        const u = 1 - t;
        const x = u * u * xN + 2 * u * t * xC + t * t * xE;
        const r = u * u * rN + 2 * u * t * rC + t * t * rE;
        pts.push({ x, r });
    }

    return {
        innerProfile: pts,
        sections: [
            { name: 'Chamber', startIdx: 0, endIdx: chamberEndIdx, color: '#60a5fa' },
            { name: 'Convergent', startIdx: chamberEndIdx, endIdx: throatIdx, color: '#f59e0b' },
            { name: 'Throat', startIdx: throatIdx > 2 ? throatIdx - 2 : throatIdx, endIdx: inflectionIdx, color: '#f87171' },
            { name: 'Bell', startIdx: inflectionIdx, endIdx: pts.length - 1, color: '#34d399' },
        ],
        properties: {
            exitDiameter: Re * 2, chamberDiameter: Rc * 2, throatDiameter: Rt * 2,
            divergentLength: Ln, totalLength: pts[pts.length - 1].x - pts[0].x,
            throatArea: Math.PI * Rt * Rt, exitArea: Math.PI * Re * Re,
            expansionRatio: eps, inflectionAngle: thetaN / DEG, exitAngle: thetaE / DEG,
        }
    };
}

// ─── 3. DUAL-BELL ─────────────────────────────────────────────

export function dualBellProfile(p) {
    // Generate inner bell
    const innerBellParams = {
        throatDiameter: p.throatDiameter,
        expansionRatio: p.innerExpansionRatio,
        contractionRatio: p.contractionRatio,
        convergentAngle: p.convergentAngle,
        bellPercent: p.innerBellPercent,
        upstreamRadius: 1.5,
        downstreamRadius: 0.382,
        chamberLength: p.chamberLength,
        segments: p.segments,
    };
    const inner = bellProfile(innerBellParams);
    const pts = [...inner.innerProfile];

    const Rt = p.throatDiameter / 2;
    const Ri = Rt * Math.sqrt(p.innerExpansionRatio);
    const Re = Rt * Math.sqrt(p.outerExpansionRatio);
    const wallAngle = p.wallInflectionAngle * DEG;
    const outerAngle = p.outerWallAngle * DEG;
    const lastPt = pts[pts.length - 1];
    const inflectionIdx = pts.length - 1;

    // Wall inflection region (short transition)
    const nTrans = 4;
    for (let i = 1; i <= nTrans; i++) {
        const t = i / nTrans;
        const dx = Ri * 0.05 * t;
        pts.push({ x: lastPt.x + dx, r: lastPt.r + dx * Math.tan(wallAngle) });
    }

    // Outer bell (conical extension)
    const outerStartPt = pts[pts.length - 1];
    const Louter = (Re - outerStartPt.r) / Math.tan(outerAngle);
    const nOuter = Math.max(8, Math.round((p.segments || 64) * 0.3));
    for (const t of linspace(0, 1, nOuter).slice(1)) {
        pts.push({ x: outerStartPt.x + t * Louter, r: outerStartPt.r + t * (Re - outerStartPt.r) });
    }

    return {
        innerProfile: pts,
        sections: [
            ...inner.sections.map(s => ({ ...s })),
            { name: 'Inflection', startIdx: inflectionIdx, endIdx: inflectionIdx + nTrans, color: '#fbbf24' },
            { name: 'Outer Bell', startIdx: inflectionIdx + nTrans, endIdx: pts.length - 1, color: '#a78bfa' },
        ],
        properties: {
            exitDiameter: Re * 2, chamberDiameter: inner.properties.chamberDiameter,
            throatDiameter: Rt * 2, innerExitDiameter: Ri * 2,
            totalLength: pts[pts.length - 1].x - pts[0].x,
            throatArea: Math.PI * Rt * Rt, exitArea: Math.PI * Re * Re,
            expansionRatio: p.outerExpansionRatio, innerExpansionRatio: p.innerExpansionRatio,
        }
    };
}

// ─── 4. AEROSPIKE ─────────────────────────────────────────────

export function aerospikeProfile(p) {
    const Ro = p.throatOuterDiameter / 2;
    const tw = p.throatWidth;
    const Ri = Ro - tw;
    const eps = p.expansionRatio;
    const plugLenFrac = p.plugLength / 100;
    const cowlAngle = p.cowlLipAngle * DEG;
    const Rbase = p.baseDiameter / 2;
    const N = p.segments || 64;

    const Ae = Math.PI * (Ro * Ro - Ri * Ri) * eps;
    const Re_eff = Math.sqrt(Ro * Ro + Ae / Math.PI);

    // For aerospike, we generate two profiles: cowl (outer) and plug (inner)
    // We'll represent it as a single wall profile for the revolved shape
    const pts = [];

    // Cowl (short outer lip)
    const cowlLen = Ro * 0.3;
    const nCowl = Math.max(4, Math.round(N * 0.15));
    for (const t of linspace(0, 1, nCowl)) {
        pts.push({ x: -cowlLen * (1 - t), r: Ro + cowlLen * 0.2 * Math.sin(t * Math.PI * 0.5) });
    }
    const cowlEndIdx = pts.length - 1;

    // Throat region (short vertical)
    pts.push({ x: 0, r: Ro });
    pts.push({ x: 0, r: Ri });
    const throatIdx = pts.length - 1;

    // Plug contour (from throat inner radius down to base)
    const Lplug = (Ro - Rbase) * 2 * plugLenFrac;
    const nPlug = Math.max(12, Math.round(N * 0.6));
    for (const t of linspace(0, 1, nPlug).slice(1)) {
        const x = t * Lplug;
        // Isentropic plug contour approximation (exponential decay)
        const r = Rbase + (Ri - Rbase) * Math.pow(1 - t, 1.8);
        pts.push({ x, r });
    }

    // Base (flat truncation)
    pts.push({ x: Lplug, r: 0 });

    return {
        innerProfile: pts,
        sections: [
            { name: 'Cowl', startIdx: 0, endIdx: cowlEndIdx, color: '#60a5fa' },
            { name: 'Throat', startIdx: cowlEndIdx, endIdx: throatIdx, color: '#f87171' },
            { name: 'Plug', startIdx: throatIdx, endIdx: pts.length - 2, color: '#34d399' },
            { name: 'Base', startIdx: pts.length - 2, endIdx: pts.length - 1, color: '#94a3b8' },
        ],
        properties: {
            outerDiameter: Ro * 2, innerDiameter: Ri * 2,
            throatWidth: tw, baseDiameter: Rbase * 2,
            plugLength: Lplug, totalLength: Lplug + cowlLen,
            throatArea: Math.PI * (Ro * Ro - Ri * Ri),
            expansionRatio: eps,
        }
    };
}

// ─── 5. MINIMUM LENGTH NOZZLE (MOC) ──────────────────────────

function prandtlMeyer(M, gamma) {
    const gp = (gamma + 1) / (gamma - 1);
    return Math.sqrt(gp) * Math.atan(Math.sqrt((M * M - 1) / gp)) - Math.atan(Math.sqrt(M * M - 1));
}

function machFromPM(nu, gamma) {
    // Newton iteration to invert Prandtl-Meyer function
    let M = 1.5;
    for (let i = 0; i < 50; i++) {
        const f = prandtlMeyer(M, gamma) - nu;
        const gp = (gamma + 1) / (gamma - 1);
        const dfdM = Math.sqrt(M * M - 1) / (M * (1 + (gamma - 1) / 2 * M * M));
        M -= f / dfdM;
        if (Math.abs(f) < 1e-10) break;
    }
    return Math.max(1.001, M);
}

export function mlnProfile(p) {
    const Rt = p.throatDiameter / 2;
    const Me = p.exitMach;
    const gamma = p.gamma;
    const Rc = Rt * Math.sqrt(p.contractionRatio);
    const thetaConv = p.convergentAngle * DEG;
    const N = p.segments || 64;
    const nChar = p.numCharacteristics || 20;

    // Prandtl-Meyer angle at exit
    const nuE = prandtlMeyer(Me, gamma);
    const thetaMax = nuE / 2; // Maximum wall angle at throat for MLN

    // Area-Mach relation: A/A* = (1/M) * ((2/(gamma+1)) * (1 + (gamma-1)/2 * M^2))^((gamma+1)/(2*(gamma-1)))
    const aeAt = (1 / Me) * Math.pow((2 / (gamma + 1)) * (1 + (gamma - 1) / 2 * Me * Me), (gamma + 1) / (2 * (gamma - 1)));
    const Re = Rt * Math.sqrt(aeAt);

    // Build convergent + throat
    const { pts, chamberEndIdx, convEndIdx, Lconv } = chamberAndConvergent(Rc, Rt, thetaConv, p.chamberLength, N);
    const throatIdx = pts.length - 1;

    // Expansion kernel: sharp corner at throat
    // Wall contour from MOC (simplified - use characteristic angles)
    const nWall = Math.max(16, Math.round(N * 0.6));
    for (let i = 1; i <= nWall; i++) {
        const t = i / nWall;
        // Interpolate wall angle from thetaMax down to 0
        const theta = thetaMax * (1 - t * t); // Quadratic decay
        const nu = thetaMax + (nuE - thetaMax) * t;
        const M = machFromPM(nu > 0 ? nu : 0.001, gamma);
        const mu = Math.asin(1 / M); // Mach angle
        const areaRatio = (1 / M) * Math.pow((2 / (gamma + 1)) * (1 + (gamma - 1) / 2 * M * M), (gamma + 1) / (2 * (gamma - 1)));
        const r = Rt * Math.sqrt(areaRatio);
        // X position: integrate along the wall
        const prevPt = pts[pts.length - 1];
        const dr = r - prevPt.r;
        const dx = dr / (Math.tan(theta) + 1e-9);
        pts.push({ x: prevPt.x + Math.abs(dx), r });
    }

    return {
        innerProfile: pts,
        sections: [
            { name: 'Chamber', startIdx: 0, endIdx: chamberEndIdx, color: '#60a5fa' },
            { name: 'Convergent', startIdx: chamberEndIdx, endIdx: throatIdx, color: '#f59e0b' },
            { name: 'Expansion', startIdx: throatIdx, endIdx: pts.length - 1, color: '#34d399' },
        ],
        properties: {
            exitDiameter: Re * 2, chamberDiameter: Rc * 2, throatDiameter: Rt * 2,
            exitMach: Me, totalLength: pts[pts.length - 1].x - pts[0].x,
            throatArea: Math.PI * Rt * Rt, exitArea: Math.PI * Re * Re,
            expansionRatio: aeAt, maxWallAngle: thetaMax / DEG,
        }
    };
}

// ─── Profile dispatcher ───────────────────────────────────────

const generators = { conical: conicalProfile, bell: bellProfile, 'dual-bell': dualBellProfile, aerospike: aerospikeProfile, mln: mlnProfile };

export function generateProfile(type, params) {
    const gen = generators[type];
    if (!gen) throw new Error(`Unknown nozzle type: ${type}`);
    const result = gen(params);
    result.outerProfile = type === 'aerospike' ? null : offsetProfile(result.innerProfile, params.wallThickness || 2);
    return result;
}
