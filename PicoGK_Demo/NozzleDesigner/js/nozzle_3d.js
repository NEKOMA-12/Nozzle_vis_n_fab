/**
 * Three.js 3D nozzle visualization with orbit controls and section coloring.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

let scene, camera, renderer, controls;
let nozzleGroup = null;
let gridHelper = null;
let halfSection = true;
let wireframeMode = false;

export function init(canvas) {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#070b14');

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 10000);
    camera.position.set(80, 60, 120);

    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 10;
    controls.maxDistance = 2000;

    // Lighting
    const amb = new THREE.AmbientLight(0x334466, 0.8);
    scene.add(amb);
    const dir1 = new THREE.DirectionalLight(0xffffff, 1.2);
    dir1.position.set(50, 80, 60);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x5588cc, 0.5);
    dir2.position.set(-40, -20, -30);
    scene.add(dir2);
    const hemi = new THREE.HemisphereLight(0x223355, 0x111122, 0.4);
    scene.add(hemi);

    // Grid
    gridHelper = new THREE.GridHelper(400, 40, 0x1a2744, 0x111b2e);
    gridHelper.rotation.x = Math.PI / 2;
    scene.add(gridHelper);

    // Axis line (nozzle axis)
    const axMat = new THREE.LineBasicMaterial({ color: 0x334466, transparent: true, opacity: 0.3 });
    const axGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-200, 0, 0), new THREE.Vector3(200, 0, 0)]);
    scene.add(new THREE.Line(axGeo, axMat));

    handleResize();
    animate();
}

function handleResize() {
    const container = renderer.domElement.parentElement;
    if (!container) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
}

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

export function setHalfSection(val) {
    halfSection = val;
}

export function setWireframe(val) {
    wireframeMode = val;
}

function createSectionMaterial(color) {
    return new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        metalness: 0.6,
        roughness: 0.35,
        side: THREE.DoubleSide,
        wireframe: wireframeMode,
    });
}

function profileToLathePoints(profile) {
    // Three.js LatheGeometry revolves around Y axis
    // We map: x (axial) → Y, r (radial) → X
    return profile.map(p => new THREE.Vector2(p.r, p.x));
}

export function updateNozzle(profileData) {
    if (nozzleGroup) {
        scene.remove(nozzleGroup);
        nozzleGroup.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
    }
    nozzleGroup = new THREE.Group();

    const { innerProfile, outerProfile, sections } = profileData;
    if (!innerProfile || innerProfile.length < 3) return;

    const segments = halfSection ? 32 : 64;
    const phiLength = halfSection ? Math.PI : Math.PI * 2;

    // Build wall cross-section for LatheGeometry
    // Trace: inner wall (start→end), then outer wall (end→start) to form closed loop
    const crossSection = [];

    // Inner wall
    for (const p of innerProfile) {
        crossSection.push(new THREE.Vector2(p.r, p.x));
    }

    // Outer wall (reversed)
    if (outerProfile) {
        for (let i = outerProfile.length - 1; i >= 0; i--) {
            crossSection.push(new THREE.Vector2(outerProfile[i].r, outerProfile[i].x));
        }
    }

    // Create full nozzle wall as single lathe geometry
    if (outerProfile) {
        const geo = new THREE.LatheGeometry(crossSection, segments, 0, phiLength);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x8899bb,
            metalness: 0.7,
            roughness: 0.3,
            side: THREE.DoubleSide,
            wireframe: wireframeMode,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.z = Math.PI / 2; // Align nozzle axis with X
        mesh.rotation.x = -Math.PI / 2;
        nozzleGroup.add(mesh);
    }

    // Color-coded inner surface overlay (slightly transparent)
    for (const sec of sections) {
        if (sec.startIdx >= sec.endIdx) continue;
        const secPts = [];
        for (let i = sec.startIdx; i <= Math.min(sec.endIdx, innerProfile.length - 1); i++) {
            secPts.push(new THREE.Vector2(innerProfile[i].r, innerProfile[i].x));
        }
        if (secPts.length < 2) continue;
        const geo = new THREE.LatheGeometry(secPts, segments, 0, phiLength);
        const mat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(sec.color),
            metalness: 0.3,
            roughness: 0.5,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.7,
            wireframe: wireframeMode,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.z = Math.PI / 2;
        mesh.rotation.x = -Math.PI / 2;
        nozzleGroup.add(mesh);
    }

    scene.add(nozzleGroup);

    // Auto-fit camera
    const box = new THREE.Box3().setFromObject(nozzleGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    controls.target.copy(center);
    if (camera.position.distanceTo(center) > size * 5 || camera.position.distanceTo(center) < size * 0.3) {
        camera.position.set(center.x + size * 0.6, center.y + size * 0.5, center.z + size * 0.8);
    }
    controls.update();
}

export function getScene() { return scene; }
export function getRenderer() { return renderer; }

window.addEventListener('resize', handleResize);
