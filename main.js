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
const overlay = document.getElementById('overlay');
const overlayImg = document.getElementById('overlayImg');
const overlayTitle = document.getElementById('overlayTitle');
const overlayCategory = document.getElementById('overlayCategory');
const overlayDesc = document.getElementById('overlayDesc');
const closeOverlay = document.getElementById('closeOverlay');
const filterBtn = document.getElementById('filterBtn');
const filtersPanel = document.getElementById('filters');
const loader = document.getElementById('loader');

const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
});
// Cap DPR: perbedaan visual 1.5 vs 2x nyaris tak kelihatan, tapi GPU load jauh lebih ringan -> lebih mulus
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf5f5f5);
// Fog dimatikan — sebelumnya bikin foto yang jauh dari kamera pudar jadi putih
// pas zoom out, padahal maunya foto tetap kelihatan jelas berapa pun jaraknya.

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 0, 30);

// =========================================================
// ORBIT CONTROLS — damping factor bekerja sebagai koefisien per-frame,
// bukan per-detik, jadi kita kompensasi lewat clock delta di animate()
// supaya kecepatan rotasi konsisten walau FPS naik-turun (inilah sumber
// utama kesan "patah-patah" sebelumnya).
// =========================================================
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.55;
// Zoom native OrbitControls dimatikan — diganti custom inertia scroll di bawah,
// karena native wheel-zoom itu step-per-step (nyendat), bukan momentum yang meluncur halus.
controls.enableZoom = false;
// Zoom in sekarang boleh masuk jauh ke dalam bola (radius bola = 9), dan zoom out
// dilebarkan biar keseluruhan struktur kelihatan lebih kecil/jauh.
controls.minDistance = 3;
controls.maxDistance = 60;
controls.enablePan = false;
controls.autoRotate = true;
// Arah dibalik (muter ke kanan) dan dipercepat sedikit.
controls.autoRotateSpeed = -2.5;

// Auto-rotate dipause begitu user mulai interaksi, dan baru resume
// setelah idle sejenak — sebelumnya auto-rotate tetap jalan SAAT user
// drag, jadi input mouse "berantem" sama rotasi otomatis -> kerasa nyendat.
let resumeTimer = null;
let overlayOpen = false;
controls.addEventListener('start', () => {
    controls.autoRotate = false;
    clearTimeout(resumeTimer);
});
controls.addEventListener('end', () => {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
        if (!overlayOpen) controls.autoRotate = true;
    }, 1400);
});

// =========================================================
// CUSTOM INERTIA SCROLL (dolly zoom)
// Wheel event cuma nambah "dorongan" ke velocity, lalu tiap frame velocity
// itu di-apply ke jarak kamera dan meluruh (friction) — hasilnya scroll
// meluncur & berhenti pelan-pelan, bukan langsung mentok kayak zoom step biasa.
// =========================================================
let zoomVelocity = 0;
const ZOOM_SENSITIVITY = 0.035;
const ZOOM_FRICTION = 0.9; // per-frame-at-60fps, dikompensasi delta-time di animate()

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    // pinch-zoom trackpad kirim deltaY kecil & ctrlKey true -> tetap didukung sama jalur ini
    zoomVelocity += e.deltaY * ZOOM_SENSITIVITY;

}, { passive: false });

const ambient = new THREE.AmbientLight(0xffffff, 1.2);
scene.add(ambient);

// LoadingManager biar progress loading akurat, bukan cuma nebak lewat timeout
const manager = new THREE.LoadingManager();
const textureLoader = new THREE.TextureLoader(manager);
textureLoader.crossOrigin = 'anonymous';

manager.onLoad = () => loader.classList.add('hidden');
// fallback kalau ada request yang gantung
setTimeout(() => loader.classList.add('hidden'), 6000);

// Fallback kalau gambar eksternal gagal di-load (kena adblock/firewall/offline) —
// generate placeholder gradient + nomor item pakai canvas, biar plane tetap kelihatan
// jelas (bukan blank putih nyatu sama background).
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
    // Ukuran diperkecil (300x390) khusus thumbnail grid -> jauh lebih ringan di-load,
    // gambar full-res tetap dipakai pas overlay dibuka.
    const url = `https://picsum.photos/seed/structure${seed}/300/390`;
    const tex = textureLoader.load(url, undefined, undefined, () => {
        console.warn(`Texture gagal di-load (cek console Network tab / adblocker): seed ${seed}`);
        // Ganti ke placeholder canvas begitu request gagal, mesh mana pun yang
        // sedang pakai texture ini otomatis ikut update karena reference sama.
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

// Foto diperkecil sedikit biar pas zoom out keseluruhan bola kelihatan lebih rapi/nggak penuh.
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
        // state target untuk animasi manual (damp), gantikan gsap per-frame
        targetOpacity: 0.85,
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

// GARIS STRUKTUR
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

// RAYCASTER & INTERAKSI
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
    if (hits.length === 0) return;
    const hit = hits[0].object;
    if (hit.userData.__dimmed) return;
    openOverlay(hit.userData);
}

function applyFilter(cat) {
    planes.forEach(p => {
        const match = cat === 'all' || p.userData.category === cat;
        p.userData.__dimmed = !match;
    });
}

function openOverlay(item) {
    overlayImg.style.backgroundImage = `url(https://picsum.photos/seed/structure${item.seed}/800/1000)`;
    overlayTitle.textContent = item.title;
    overlayCategory.textContent = item.category;
    overlayDesc.textContent = item.desc;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    overlayOpen = true;
    controls.autoRotate = false;
    clearTimeout(resumeTimer);
}
function closeOverlayFn() {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    overlayOpen = false;
    controls.autoRotate = true;
}
closeOverlay.addEventListener('click', closeOverlayFn);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeOverlayFn(); });
overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlayFn(); });

filterBtn.addEventListener('click', () => filtersPanel.classList.toggle('open'));
filtersPanel.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
        filtersPanel.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        applyFilter(btn.dataset.cat);
    });
});

// Resize di-debounce lewat rAF supaya nggak nembak setSize berkali-kali
// pas user resize window / rotate device -> mencegah frame drop beruntun.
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

// Pause render loop kalau tab nggak aktif -> hemat resource, dan mencegah
// delta-time raksasa (dt melompat) pas balik ke tab yang bikin animasi "kaget"/patah.
let isVisible = true;
document.addEventListener('visibilitychange', () => {
    isVisible = document.visibilityState === 'visible';
    if (isVisible) clock.getDelta(); // reset delta biar nggak ada lompatan besar
});

const clock = new THREE.Clock();
const MAX_DT = 1 / 30; // clamp delta biar animasi tetap stabil walau ada frame drop sesaat

function animate() {
    requestAnimationFrame(animate);
    if (!isVisible) return;

    const dt = Math.min(clock.getDelta(), MAX_DT);
    const time = clock.getElapsedTime();

    // Efek mengambang (breathing) — sudah time-based, jadi otomatis konsisten
    galleryGroup.position.y = Math.sin(time * 0.8) * 0.35;
    galleryGroup.rotation.z = Math.sin(time * 0.4) * 0.05;

    raycaster.setFromCamera(pointer, camera);
    const hits = pointerScreen.active ? raycaster.intersectObjects(planes, false) : [];
    const newHover = hits.length ? hits[0].object : null;

    if (newHover !== hovered) {
        if (hovered && !hovered.userData.__dimmed) {
            hovered.userData.targetScale = 1;
        }
        hovered = newHover;
        if (hovered && !hovered.userData.__dimmed) {
            hovered.userData.targetScale = 1.25;
            canvas.style.cursor = 'pointer';
        } else {
            canvas.style.cursor = 'grab';
        }
    }

    // Animasi opacity & scale lewat damp berbasis delta-time, gantikan gsap-per-frame.
    // Hasilnya: mulus di FPS berapa pun, dan nggak ada retrigger tween yang bikin nyendat.
    planes.forEach(p => {
        const dimmed = p.userData.__dimmed;
        const targetOpacity = dimmed ? 0.05 : (p === hovered ? 1.0 : 0.85);
        p.material.opacity = THREE.MathUtils.damp(p.material.opacity, targetOpacity, 6, dt);

        const targetScale = p.userData.targetScale;
        const newScale = THREE.MathUtils.damp(p.scale.x, targetScale, 10, dt);
        p.scale.setScalar(newScale);
    });

    controls.update();
    applyInertiaZoom(dt);
    renderer.render(scene, camera);
}

function applyInertiaZoom(dt) {
    if (Math.abs(zoomVelocity) < 0.0005) { zoomVelocity = 0; return; }

    // Friction dikompensasi ke delta-time supaya laju peluruhan konsisten
    // walau frame rate naik-turun (bukan cuma dikali tiap frame mentah).
    const frictionThisFrame = Math.pow(ZOOM_FRICTION, dt * 60);

    const offset = camera.position.clone().sub(controls.target);
    let dist = offset.length();
    dist = THREE.MathUtils.clamp(dist + zoomVelocity, controls.minDistance, controls.maxDistance);

    // Kalau udah mentok min/max, redam cepat biar ga "nempel" di batas dengan kaku
    if (dist === controls.minDistance || dist === controls.maxDistance) {
        zoomVelocity *= 0.5;
    }

    offset.normalize().multiplyScalar(dist);
    camera.position.copy(controls.target).add(offset);

    zoomVelocity *= frictionThisFrame;
}

animate();