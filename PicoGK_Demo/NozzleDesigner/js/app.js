/**
 * Main application controller — wires dropdown, sliders, 3D view, and 2D profile.
 */
import { generateProfile } from './nozzle_profiles.js';
import * as view3d from './nozzle_3d.js';
import * as view2d from './nozzle_2d.js';

// ─── Parameter definitions per nozzle type ────────────────────

const PARAMS = {
    conical: {
        geometry: [
            { id: 'throatDiameter', name: 'Throat Diameter', min: 5, max: 100, step: 0.5, default: 25, unit: 'mm' },
            { id: 'expansionRatio', name: 'Expansion Ratio (Ae/At)', min: 1.5, max: 30, step: 0.1, default: 8, unit: '' },
            { id: 'contractionRatio', name: 'Contraction Ratio (Ac/At)', min: 1.5, max: 10, step: 0.1, default: 3, unit: '' },
            { id: 'divergentAngle', name: 'Divergent Half-Angle', min: 5, max: 30, step: 0.5, default: 15, unit: '°' },
            { id: 'convergentAngle', name: 'Convergent Half-Angle', min: 15, max: 60, step: 0.5, default: 35, unit: '°' },
            { id: 'chamberLength', name: 'Chamber Length', min: 10, max: 200, step: 1, default: 50, unit: 'mm' },
        ],
        structure: [
            { id: 'wallThickness', name: 'Wall Thickness', min: 0.5, max: 10, step: 0.1, default: 2, unit: 'mm' },
        ],
    },
    bell: {
        geometry: [
            { id: 'throatDiameter', name: 'Throat Diameter', min: 5, max: 100, step: 0.5, default: 25, unit: 'mm' },
            { id: 'expansionRatio', name: 'Expansion Ratio (Ae/At)', min: 1.5, max: 30, step: 0.1, default: 8, unit: '' },
            { id: 'contractionRatio', name: 'Contraction Ratio (Ac/At)', min: 1.5, max: 10, step: 0.1, default: 3, unit: '' },
            { id: 'bellPercent', name: 'Bell Percentage', min: 60, max: 100, step: 1, default: 80, unit: '%' },
            { id: 'convergentAngle', name: 'Convergent Half-Angle', min: 15, max: 60, step: 0.5, default: 35, unit: '°' },
            { id: 'upstreamRadius', name: 'Upstream Throat R (×Rt)', min: 0.5, max: 3, step: 0.01, default: 1.5, unit: '×Rt' },
            { id: 'downstreamRadius', name: 'Downstream Throat R (×Rt)', min: 0.2, max: 1, step: 0.01, default: 0.382, unit: '×Rt' },
            { id: 'chamberLength', name: 'Chamber Length', min: 10, max: 200, step: 1, default: 50, unit: 'mm' },
        ],
        structure: [
            { id: 'wallThickness', name: 'Wall Thickness', min: 0.5, max: 10, step: 0.1, default: 2, unit: 'mm' },
        ],
    },
    'dual-bell': {
        geometry: [
            { id: 'throatDiameter', name: 'Throat Diameter', min: 5, max: 100, step: 0.5, default: 25, unit: 'mm' },
            { id: 'innerExpansionRatio', name: 'Inner Expansion Ratio', min: 1.5, max: 15, step: 0.1, default: 4, unit: '' },
            { id: 'outerExpansionRatio', name: 'Outer Expansion Ratio', min: 5, max: 40, step: 0.1, default: 12, unit: '' },
            { id: 'contractionRatio', name: 'Contraction Ratio', min: 1.5, max: 10, step: 0.1, default: 3, unit: '' },
            { id: 'innerBellPercent', name: 'Inner Bell %', min: 60, max: 100, step: 1, default: 80, unit: '%' },
            { id: 'wallInflectionAngle', name: 'Wall Inflection Angle', min: 2, max: 25, step: 0.5, default: 10, unit: '°' },
            { id: 'outerWallAngle', name: 'Outer Wall Angle', min: 2, max: 20, step: 0.5, default: 8, unit: '°' },
            { id: 'convergentAngle', name: 'Convergent Half-Angle', min: 15, max: 60, step: 0.5, default: 35, unit: '°' },
            { id: 'chamberLength', name: 'Chamber Length', min: 10, max: 200, step: 1, default: 50, unit: 'mm' },
        ],
        structure: [
            { id: 'wallThickness', name: 'Wall Thickness', min: 0.5, max: 10, step: 0.1, default: 2, unit: 'mm' },
        ],
    },
    aerospike: {
        geometry: [
            { id: 'throatOuterDiameter', name: 'Throat Outer Diameter', min: 20, max: 200, step: 1, default: 60, unit: 'mm' },
            { id: 'throatWidth', name: 'Throat Width (annulus)', min: 1, max: 20, step: 0.5, default: 5, unit: 'mm' },
            { id: 'expansionRatio', name: 'Expansion Ratio', min: 2, max: 25, step: 0.1, default: 8, unit: '' },
            { id: 'plugLength', name: 'Plug Length (% ideal)', min: 20, max: 100, step: 1, default: 40, unit: '%' },
            { id: 'cowlLipAngle', name: 'Cowl Lip Angle', min: 5, max: 30, step: 0.5, default: 15, unit: '°' },
            { id: 'baseDiameter', name: 'Base Diameter', min: 5, max: 50, step: 1, default: 20, unit: 'mm' },
        ],
        structure: [
            { id: 'wallThickness', name: 'Wall Thickness', min: 0.5, max: 10, step: 0.1, default: 2, unit: 'mm' },
        ],
    },
    mln: {
        geometry: [
            { id: 'throatDiameter', name: 'Throat Diameter', min: 5, max: 100, step: 0.5, default: 25, unit: 'mm' },
            { id: 'exitMach', name: 'Exit Mach Number', min: 1.5, max: 6, step: 0.1, default: 3, unit: '' },
            { id: 'gamma', name: 'γ (Specific Heat Ratio)', min: 1.1, max: 1.67, step: 0.01, default: 1.4, unit: '' },
            { id: 'numCharacteristics', name: 'Num. Characteristics', min: 5, max: 50, step: 1, default: 20, unit: '' },
            { id: 'convergentAngle', name: 'Convergent Half-Angle', min: 15, max: 60, step: 0.5, default: 35, unit: '°' },
            { id: 'contractionRatio', name: 'Contraction Ratio', min: 1.5, max: 10, step: 0.1, default: 3, unit: '' },
            { id: 'chamberLength', name: 'Chamber Length', min: 10, max: 200, step: 1, default: 50, unit: 'mm' },
        ],
        structure: [
            { id: 'wallThickness', name: 'Wall Thickness', min: 0.5, max: 10, step: 0.1, default: 2, unit: 'mm' },
        ],
    },
};

const RESOLUTION = { id: 'segments', name: 'Segments', min: 16, max: 128, step: 1, default: 64, unit: '' };

// ─── State ────────────────────────────────────────────────────

let currentType = 'bell';
let paramValues = {};

// ─── DOM References ───────────────────────────────────────────

const elType = document.getElementById('nozzle-type');
const elParams = document.getElementById('params-container');
const elStructure = document.getElementById('structure-container');
const elResolution = document.getElementById('resolution-container');
const elProps = document.getElementById('props-grid');
const btnSection = document.getElementById('btn-half-section');
const btnWire = document.getElementById('btn-wireframe');
const btnExport = document.getElementById('btn-export');

// ─── Build Slider ─────────────────────────────────────────────

function buildSlider(param, container) {
    const val = paramValues[param.id] ?? param.default;
    paramValues[param.id] = val;

    const row = document.createElement('div');
    row.className = 'param-row';
    row.innerHTML = `
        <div class="param-header">
            <span class="param-name">${param.name}</span>
            <span class="param-value" id="val-${param.id}">${val}${param.unit ? ' ' + param.unit : ''}</span>
        </div>
        <input type="range" id="inp-${param.id}" min="${param.min}" max="${param.max}" step="${param.step}" value="${val}">
    `;
    container.appendChild(row);

    const inp = row.querySelector('input');
    inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        paramValues[param.id] = v;
        document.getElementById(`val-${param.id}`).textContent = `${v}${param.unit ? ' ' + param.unit : ''}`;
        updateNozzle();
    });
}

// ─── Build Parameter Panel ────────────────────────────────────

function buildParamPanels() {
    const def = PARAMS[currentType];
    if (!def) return;

    // Preserve shared values (like throatDiameter)
    const preserved = { ...paramValues };

    elParams.innerHTML = '';
    elStructure.innerHTML = '';
    elResolution.innerHTML = '';

    // Set defaults, keeping preserved values for shared params
    for (const p of [...def.geometry, ...def.structure]) {
        if (preserved[p.id] !== undefined && preserved[p.id] >= p.min && preserved[p.id] <= p.max) {
            paramValues[p.id] = preserved[p.id];
        } else {
            paramValues[p.id] = p.default;
        }
    }
    paramValues.segments = preserved.segments ?? RESOLUTION.default;

    for (const p of def.geometry) buildSlider(p, elParams);
    for (const p of def.structure) buildSlider(p, elStructure);
    buildSlider(RESOLUTION, elResolution);
}

// ─── Update Properties Display ────────────────────────────────

function updateProperties(props) {
    const items = [];
    for (const [key, val] of Object.entries(props)) {
        const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
        let display, unit = '';
        if (typeof val === 'number') {
            if (key.includes('Area')) { display = val.toFixed(1); unit = 'mm²'; }
            else if (key.includes('iameter') || key.includes('ength') || key.includes('idth')) { display = val.toFixed(1); unit = 'mm'; }
            else if (key.includes('ngle')) { display = val.toFixed(1); unit = '°'; }
            else if (key.includes('ach')) { display = val.toFixed(2); unit = ''; }
            else { display = val.toFixed(2); unit = ''; }
        } else {
            display = String(val);
        }
        items.push(`<div class="prop-item"><span class="prop-label">${label}</span><span class="prop-value">${display} <span class="prop-unit">${unit}</span></span></div>`);
    }
    elProps.innerHTML = items.join('');
}

// ─── Core Update ──────────────────────────────────────────────

function updateNozzle() {
    try {
        const profile = generateProfile(currentType, paramValues);
        view3d.updateNozzle(profile);
        view2d.draw(profile);
        updateProperties(profile.properties);
    } catch (e) {
        console.error('Profile generation error:', e);
    }
}

// ─── STL Export ───────────────────────────────────────────────

async function exportSTL() {
    const { STLExporter } = await import('three/addons/exporters/STLExporter.js');
    const scene = view3d.getScene();
    const exporter = new STLExporter();
    const stlString = exporter.parse(scene, { binary: true });
    const blob = new Blob([stlString], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nozzle_${currentType}_${Date.now()}.stl`;
    a.click();
    URL.revokeObjectURL(url);
}

// ─── Event Listeners ──────────────────────────────────────────

elType.addEventListener('change', () => {
    currentType = elType.value;
    buildParamPanels();
    updateNozzle();
});

btnSection.addEventListener('click', () => {
    btnSection.classList.toggle('active');
    view3d.setHalfSection(btnSection.classList.contains('active'));
    updateNozzle();
});

btnWire.addEventListener('click', () => {
    btnWire.classList.toggle('active');
    view3d.setWireframe(btnWire.classList.contains('active'));
    updateNozzle();
});

btnExport.addEventListener('click', exportSTL);

// ─── Init ─────────────────────────────────────────────────────

view3d.init(document.getElementById('canvas-3d'));
view2d.init(document.getElementById('canvas-2d'));

buildParamPanels();

// Initial render after a short delay to ensure layout is ready
requestAnimationFrame(() => {
    requestAnimationFrame(() => {
        updateNozzle();
    });
});
