import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const CATEGORIES = ['environment', 'product', 'prototype', 'research'];

const TOTAL_ITEMS = 65;
const ITEMS = Array.from({ length: TOTAL_ITEMS }, (_, i) => {
    const cat = CATEGORIES[i % CATEGORIES.length];
    return {
        id: i,
        title: `Exploration No. ${i + 1}`,
        category: cat,
        desc: 'A structural study connecting multiple nodes. Drawn from field research and shaped by digital intent in a 3D space.',
        seed: i + 10
    };
});

const canvas = document.getElementById('scene');
const infoPanel = document.getElementById('infoPanel');
const infoTitle = document.getElementById('infoTitle');
const infoCategory = document.getElementById('infoCategory');
const infoDesc = document.getElementById('infoDesc');
const closeZoomBtn = document.getElementById('closeZoom');
const filterBtn = document.getElementById('filterBtn');
const filtersPanel = document.getElementById('filters');
const loader = document.getElementById('loader');

const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf5f5f5);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 0, 30);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.55;
controls.enableZoom = false;
controls.minDistance = 3;
controls.maxDistance = 60;
controls.enablePan = false;
controls.autoRotate = true;
controls.autoRotateSpeed = -2.5;

// Posisi "home" — dipakai buat balik keluar (zoom out) ke tampilan awal,
// terlepas dari berapa kali user gonta-ganti foto yang di-zoom.
const homeCameraPos = camera.position.clone();
const homeTarget = controls.target.clone();

let zoomedMesh = null;

let zoomVelocity = 0;
const ZOOM_SENSITIVITY = 0.035;
const ZOOM_FRICTION = 0.9;

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (zoomedMesh) return; // pas lagi zoom ke satu foto, scroll wheel dimatikan
    zoomVelocity += e.deltaY * ZOOM_SENSITIVITY;
}, { passive: false });

const ambient = new THREE.AmbientLight(0xffffff, 1.2);
scene.add(ambient);

const manager = new THREE.LoadingManager();
const textureLoader = new THREE.TextureLoader(manager);
textureLoader.crossOrigin = 'anonymous';

manager.onLoad = () => loader.classList.add('hidden');
setTimeout(() => loader.classList.add('hidden'), 6000);

const PLACEHOLDER_COLORS = {
    environment: ['#cfd8dc', '#90a4ae'],
    product:     ['#d7ccc8', '#a1887f'],
    prototype:   ['#c5cae9', '#7986cb'],
    research:    ['#c8e6c9', '#81c784']
};
function makePlaceholderTexture(item) {
    const c = document.createElement('canvas');
    c.width = 300; c.height = 390;
    const ctx = c.getContext('2d');
    const [c1, c2] = PLACEHOLDER_COLORS[item.category] || ['#e0e0e0', '#bdbdbd'];
    const grad = ctx.createLinearGradient(0, 0, 0, c.height);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 22px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`No. ${item.id + 1}`, c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

const loadedTextures = new Map();
function loadTexture(item) {
    const seed = item.seed;
    if (loadedTextures.has(seed)) return loadedTextures.get(seed);
    // Ukuran thumbnail grid dikecilin biar ringan; pas di-zoom, texture ini
    // yang membesar di layar (bukan ganti ke foto lain), jadi kualitasnya
    // dinaikkan sedikit (600x780) supaya masih cukup tajam waktu didekati kamera.
    const url = `https://picsum.photos/seed/structure${seed}/600/780`;
    const tex = textureLoader.load(url, undefined, undefined, () => {
        console.warn(`Texture gagal di-load: seed ${seed}`);
        const fallback = makePlaceholderTexture(item);
        tex.image = fallback.image;
        tex.needsUpdate = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    loadedTextures.set(seed, tex);
    return tex;
}

const galleryGroup = new THREE.Group();
scene.add(galleryGroup);

const planeW = 1.7;
const planeH = 2.2;
const planes = [];
const sphereRadius = 6;
const phi = Math.PI * (3 - Math.sqrt(5));

ITEMS.forEach((item, i) => {
    const tex = loadTexture(item);
    const mat = new THREE.MeshBasicMaterial({
        map: tex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1
    });
    const geom = new THREE.PlaneGeometry(planeW, planeH);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.userData = {
        ...item,
        initialPosition: new THREE.Vector3(),
        targetOpacity: 1,
        targetScale: 1
    };

    const y = 1 - (i / (TOTAL_ITEMS - 1)) * 2;
    const radiusAtY = Math.sqrt(1 - y * y);
    const theta = phi * i;

    const x = Math.cos(theta) * radiusAtY;
    const z = Math.sin(theta) * radiusAtY;

    const r = sphereRadius;

    mesh.position.set(x * r, y * r, z * r);
    mesh.userData.initialPosition.copy(mesh.position);
    mesh.rotation.set(0, 0, 0);
    mesh.quaternion.set(0, 0, 0, 1);

    galleryGroup.add(mesh);
    planes.push(mesh);
});

const lineMaterial = new THREE.LineBasicMaterial({
    color: 0x888888,
    transparent: true,
    opacity: 0.3,
    linewidth: 1
});

const points = [];
const connectionThreshold = 5.5;

for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
        const dist = planes[i].position.distanceTo(planes[j].position);
        if (dist < connectionThreshold) {
            points.push(
                planes[i].position.x, planes[i].position.y, planes[i].position.z,
                planes[j].position.x, planes[j].position.y, planes[j].position.z
            );
        }
    }
}

const lineGeometry = new THREE.BufferGeometry().setAttribute(
    'position', new THREE.Float32BufferAttribute(points, 3)
);
const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
galleryGroup.add(lines);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const pointerScreen = { active: false };
let hovered = null;

function onPointerMove(e) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    pointerScreen.active = true;
}
function onPointerLeave() { pointerScreen.active = false; hovered = null; }
window.addEventListener('pointermove', onPointerMove, { passive: true });
canvas.addEventListener('pointerleave', onPointerLeave);

let dragStart = null;
canvas.addEventListener('pointerdown', (e) => {
    dragStart = { x: e.clientX, y: e.clientY, t: performance.now() };
});
canvas.addEventListener('pointerup', (e) => {
    if (!dragStart) return;
    const dist = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
    const dt = performance.now() - dragStart.t;
    dragStart = null;
    if (dist < 5 && dt < 400) onTap();
});

function onTap() {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(planes, false);

    if (hits.length === 0) {
        // Klik di area kosong / background -> kalau lagi zoom, keluar dulu.
        if (zoomedMesh) zoomOut();
        return;
    }

    const hit = hits[0].object;
    if (hit.userData.__dimmed) return; // lagi difilter-out, abaikan

    if (zoomedMesh === hit) {
        zoomOut();
    } else {
        zoomToMesh(hit);
    }
}

function applyFilter(cat) {
    planes.forEach(p => {
        const match = cat === 'all' || p.userData.category === cat;
        p.userData.__dimmed = !match;
    });
}

// =========================================================
// ZOOM KE FOTO YANG DIKLIK
// Kamera beneran bergerak (tween posisi + target OrbitControls) mendekati
// plane yang diklik, di sepanjang garis radial dari titik pusat bola ke
// posisi foto itu — jadi foto membesar secara natural lewat perspektif
// kamera, bukan lewat overlay/DOM image yang nutupin layar. Foto lain
// didimkan sedikit lewat opacity biar fokus ke foto yang dipilih, tapi
// scene di belakang tetap terlihat jelas (tidak di-blur).
// =========================================================
function zoomToMesh(mesh) {
    zoomedMesh = mesh;
    controls.enabled = false;
    controls.autoRotate = false;

    // Jarak zoom dilebarkan (offset lebih besar) supaya foto yang dipilih
    // membesar secukupnya aja — cukup jadi fokus, tapi grid foto lain di
    // sekitarnya masih kelihatan penuh persis kayak referensi, bukan
    // ke-crop penuh layar.
    const dir = mesh.position.clone().normalize();
    const camPos = dir.multiplyScalar(mesh.position.length() + 5.5);
    const lookAt = mesh.position.clone();

    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);

    gsap.to(camera.position, {
        x: camPos.x, y: camPos.y, z: camPos.z,
        duration: 1.1, ease: 'power3.inOut',
        onUpdate: () => controls.update()
    });
    gsap.to(controls.target, {
        x: lookAt.x, y: lookAt.y, z: lookAt.z,
        duration: 1.1, ease: 'power3.inOut',
        onUpdate: () => controls.update(),
        onComplete: () => showInfo(mesh.userData)
    });

    // Sesuai referensi: foto-foto lain TIDAK didimkan, tetap full opacity
    // di sekitar foto yang jadi fokus.
    closeZoomBtn.classList.add('visible');
}

function zoomOut() {
    if (!zoomedMesh) return;
    zoomedMesh = null;
    hideInfo();
    closeZoomBtn.classList.remove('visible');

    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);

    gsap.to(camera.position, {
        x: homeCameraPos.x, y: homeCameraPos.y, z: homeCameraPos.z,
        duration: 1.0, ease: 'power3.inOut',
        onUpdate: () => controls.update(),
        onComplete: () => {
            controls.enabled = true;
            controls.autoRotate = true;
        }
    });
    gsap.to(controls.target, {
        x: homeTarget.x, y: homeTarget.y, z: homeTarget.z,
        duration: 1.0, ease: 'power3.inOut',
        onUpdate: () => controls.update()
    });
}

function showInfo(item) {
    infoTitle.textContent = item.title;
    infoCategory.textContent = item.category;
    infoDesc.textContent = item.desc;
    infoPanel.setAttribute('aria-hidden', 'false');

    gsap.killTweensOf(infoPanel);
    gsap.set(infoPanel, { y: 16 });
    gsap.to(infoPanel, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', pointerEvents: 'auto' });
}

function hideInfo() {
    infoPanel.setAttribute('aria-hidden', 'true');
    gsap.killTweensOf(infoPanel);
    gsap.to(infoPanel, { opacity: 0, y: 16, duration: 0.3, ease: 'power2.in', pointerEvents: 'none' });
}

closeZoomBtn.addEventListener('click', zoomOut);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && zoomedMesh) zoomOut(); });

filterBtn.addEventListener('click', () => filtersPanel.classList.toggle('open'));
filtersPanel.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
        filtersPanel.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        applyFilter(btn.dataset.cat);
    });
});

let resizePending = false;
window.addEventListener('resize', () => {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(() => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        resizePending = false;
    });
});

let isVisible = true;
document.addEventListener('visibilitychange', () => {
    isVisible = document.visibilityState === 'visible';
    if (isVisible) clock.getDelta();
});

const clock = new THREE.Clock();
const MAX_DT = 1 / 30;

function animate() {
    requestAnimationFrame(animate);
    if (!isVisible) return;

    const dt = Math.min(clock.getDelta(), MAX_DT);
    const time = clock.getElapsedTime();

    // Breathing effect dimatikan sementara pas lagi zoom, biar foto yang
    // dizoom nggak ikut goyang relatif ke kamera yang lagi diam di depannya.
    if (!zoomedMesh) {
        galleryGroup.position.y = Math.sin(time * 0.8) * 0.35;
        galleryGroup.rotation.z = Math.sin(time * 0.4) * 0.05;
    }

    raycaster.setFromCamera(pointer, camera);
    const hits = pointerScreen.active ? raycaster.intersectObjects(planes, false) : [];
    const newHover = hits.length ? hits[0].object : null;

    if (newHover !== hovered) {
        if (hovered && !hovered.userData.__dimmed && hovered !== zoomedMesh) {
            hovered.userData.targetScale = 1;
        }
        hovered = newHover;
        if (hovered && !hovered.userData.__dimmed && hovered !== zoomedMesh) {
            hovered.userData.targetScale = 1.25;
            canvas.style.cursor = 'pointer';
        } else {
            canvas.style.cursor = zoomedMesh ? 'zoom-out' : 'grab';
        }
    }

    planes.forEach(p => {
        const dimmed = p.userData.__dimmed;
        const targetOpacity = dimmed ? 0.05 : 1;
        p.material.opacity = THREE.MathUtils.damp(p.material.opacity, targetOpacity, 6, dt);

        const targetScale = p.userData.targetScale;
        const newScale = THREE.MathUtils.damp(p.scale.x, targetScale, 10, dt);
        p.scale.setScalar(newScale);

        p.lookAt(camera.position);
    });

    controls.update();
    applyInertiaZoom(dt);
    renderer.render(scene, camera);
}

function applyInertiaZoom(dt) {
    if (Math.abs(zoomVelocity) < 0.0005) { zoomVelocity = 0; return; }
    if (zoomedMesh) { zoomVelocity = 0; return; }

    const frictionThisFrame = Math.pow(ZOOM_FRICTION, dt * 60);

    const offset = camera.position.clone().sub(controls.target);
    let dist = offset.length();
    dist = THREE.MathUtils.clamp(dist + zoomVelocity, controls.minDistance, controls.maxDistance);

    if (dist === controls.minDistance || dist === controls.maxDistance) {
        zoomVelocity *= 0.5;
    }

    offset.normalize().multiplyScalar(dist);
    camera.position.copy(controls.target).add(offset);

    zoomVelocity *= frictionThisFrame;
}

animate();