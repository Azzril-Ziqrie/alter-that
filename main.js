import * as THREE from 'three';

import {
    OrbitControls
} from 'three/addons/controls/OrbitControls.js';


/* =========================================================
    DATA
========================================================= */

/*
    Jumlah minimum "sel" foto di bola supaya bentuk Jupiter-nya
    tetap penuh walaupun foto asli di database masih sedikit.

    Kalau foto di database >= angka ini, tidak ada duplikasi
    sama sekali (semua foto asli, tidak diulang).

    Kalau foto di database < angka ini (misal baru upload 3 foto),
    foto-foto yang ada akan diulang (cycle) sampai mencapai
    jumlah ini, supaya bola tetap terlihat penuh.
*/
const MIN_SPHERE_COUNT = 60;

// ITEMS akan diisi dari api_photos.php, bukan dummy lagi.
let ITEMS = [];

/*
    Menggandakan (mengulang) daftar foto yang ada sampai
    mencapai minCount, tanpa mengubah data foto aslinya.

    Setiap entri hasil padding tetap punya `dbId` dan `image`
    yang sama dengan foto sumbernya (jadi teksturnya di-cache
    dan tidak di-download berkali-kali), hanya `id` (posisi
    plane di bola) yang dibuat unik per entri.
*/
function padItemsToMinimum(items, minCount) {

    if (items.length === 0) {
        return items;
    }

    if (items.length >= minCount) {
        return items.map((item, i) => ({
            ...item,
            id: i
        }));
    }

    const padded = [];

    for (let i = 0; i < minCount; i++) {

        const source =
            items[i % items.length];

        padded.push({
            ...source,
            id: i
        });
    }

    return padded;
}

/*
    Ambil data foto asli dari database lewat api_photos.php.
    file_path yang tersimpan di DB (mis. "uploads/169..._foto.jpg")
    diasumsikan bisa diakses langsung relatif dari index.html
    (karena admin.php, api_photos.php, dan folder uploads/
    berada di folder yang sama dengan index.html).
*/
async function fetchPhotos() {

    try {

        const res = await fetch('api_photos.php');

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json();

        if (data.error) {
            throw new Error(data.error);
        }

        const rawItems = data.map((p, i) => ({
            id: i,
            dbId: p.id,
            title: p.title,
            category: (p.category || '').toLowerCase(),
            desc: p.description || '',
            image: p.file_path
        }));

        ITEMS = padItemsToMinimum(
            rawItems,
            MIN_SPHERE_COUNT
        );

    } catch (err) {

        console.error('Gagal memuat data foto dari api_photos.php:', err);

        ITEMS = [];
    }
}


// Logic untuk menampilkan panel upload via console atau trigger sederhana
window.toggleUploadPanel = () => {
    const panel = document.getElementById('upload-panel');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
};

document.getElementById('uploadForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById('imageInput');
    const formData = new FormData();
    formData.append('image', fileInput.files[0]);

    try {
        const response = await fetch('upload.php', {
            method: 'POST',
            body: formData
        });
        const result = await response.json();
        if (result.status === 'success') {
            alert('Upload berhasil: ' + result.filename);
            location.reload();
        } else {
            alert('Upload gagal: ' + result.message);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Terjadi kesalahan saat upload');
    }
});




/* =========================================================
   DOM
========================================================= */

const canvas =
    document.getElementById('scene');

const infoPanel =
    document.getElementById('infoPanel');

const infoTitle =
    document.getElementById('infoTitle');

const infoCategory =
    document.getElementById('infoCategory');

const infoDesc =
    document.getElementById('infoDesc');

const closeZoomBtn =
    document.getElementById('closeZoom');

const filterBtn =
    document.getElementById('filterBtn');

const filtersPanel =
    document.getElementById('filters');

const loader =
    document.getElementById('loader');


/* =========================================================
   CONFIG
========================================================= */

const sphereRadius = 10;

const MAX_PLANE_WIDTH = 1.8;
const MAX_PLANE_HEIGHT = 2.4;

const goldenAngle =
    Math.PI * (3 - Math.sqrt(5));


/* =========================================================
   RENDERER
========================================================= */

const renderer =
    new THREE.WebGLRenderer({
        canvas,

        antialias: true,

        alpha: false,

        powerPreference:
            'high-performance'
    });


function getPixelRatio() {

    const isMobile =
        window.innerWidth < 768;

    return Math.min(
        window.devicePixelRatio,
        isMobile ? 1.25 : 1.5
    );
}


renderer.setPixelRatio(
    getPixelRatio()
);

renderer.setSize(
    window.innerWidth,
    window.innerHeight,
    false
);

renderer.outputColorSpace =
    THREE.SRGBColorSpace;


/* =========================================================
   SCENE
========================================================= */

const scene =
    new THREE.Scene();

scene.background =
    new THREE.Color(0xf5f5f5);


/* =========================================================
   CAMERA
========================================================= */

const camera =
    new THREE.PerspectiveCamera(
        35,
        window.innerWidth /
            window.innerHeight,

        0.1,

        200
    );


/*
    Hitung posisi kamera supaya bola
    otomatis muat di layar.

    Di mobile portrait horizontal FOV
    jauh lebih sempit, jadi kamera
    otomatis ditarik lebih jauh.
*/

function getHomeDistance() {

    const sphereDiameter =
        sphereRadius * 2;

    const verticalFov =
        THREE.MathUtils.degToRad(
            camera.fov
        );

    const verticalDistance =
        (sphereDiameter * 0.5) /
        Math.tan(
            verticalFov * 0.5
        );

    const aspect =
        window.innerWidth /
        window.innerHeight;

    const horizontalFov =
        2 *
        Math.atan(
            Math.tan(
                verticalFov / 2
            ) * aspect
        );

    const horizontalDistance =
        (sphereDiameter * 0.5) /
        Math.tan(
            horizontalFov * 0.5
        );


    /*
        Plane berada sedikit keluar
        dari sphere, jadi perlu padding.
    */

    let padding = 1.28;


    // Mobile portrait
    if (
        window.innerWidth <= 600 &&
        window.innerHeight >
        window.innerWidth
    ) {

        padding = 3.0;
    }


    // Tablet portrait
    else if (
        aspect < 1
    ) {

        padding = 1.38;
    }


    return (
        Math.max(
            verticalDistance,
            horizontalDistance
        ) * padding
    );
}


camera.position.set(
    0,
    0,
    getHomeDistance()
);


/* =========================================================
   CONTROLS
========================================================= */

const controls =
    new OrbitControls(
        camera,
        canvas
    );


controls.enableDamping = true;

controls.dampingFactor = 0.08;

controls.rotateSpeed = 0.55;


// Zoom native OrbitControls dimatikan
controls.enableZoom = false;


// Pan dimatikan
controls.enablePan = false;


controls.minDistance = 3;

controls.maxDistance = 82;


// Auto rotate
controls.autoRotate = true;

controls.autoRotateSpeed = -2.5;


/*
    Membatasi orbit supaya kamera
    tidak benar-benar melewati kutub
    dan membalik orientasi secara ekstrem.
*/

controls.minPolarAngle = 0.08;

controls.maxPolarAngle =
    Math.PI - 0.08;


/* =========================================================
   HOME POSITION
========================================================= */

let homeCameraPos =
    camera.position.clone();

let homeTarget =
    controls.target.clone();


/* =========================================================
   ZOOM STATE
========================================================= */

let zoomedMesh = null;


/* =========================================================
   CUSTOM INERTIA ZOOM
========================================================= */

let zoomVelocity = 0;

const ZOOM_SENSITIVITY =
    0.035;

const ZOOM_FRICTION =
    0.9;

function createResponsivePlane(texture){

    let width = MAX_PLANE_WIDTH;
    let height = MAX_PLANE_HEIGHT;

    if(texture.image && texture.image.width && texture.image.height){

        const ratio = texture.image.width / texture.image.height;

        /*
            "Contain-fit" ke dalam box MAX_PLANE_WIDTH x MAX_PLANE_HEIGHT.

            Apapun rasio foto aslinya (landscape lebar, portrait tinggi,
            atau persegi), foto akan diskalakan supaya pas masuk box ini
            tanpa terpotong dan tanpa melebihi salah satu sisi box —
            jadi semua foto tetap "seirama" ukurannya di bola meskipun
            rasionya beda-beda.
        */

        const boxRatio =
            MAX_PLANE_WIDTH / MAX_PLANE_HEIGHT;

        if(ratio >= boxRatio){

            // Foto relatif lebih landscape dari box -> lebar jadi batas
            width = MAX_PLANE_WIDTH;
            height = width / ratio;

        }else{

            // Foto relatif lebih portrait dari box -> tinggi jadi batas
            height = MAX_PLANE_HEIGHT;
            width = height * ratio;

        }

    }

    return new THREE.PlaneGeometry(
        width,
        height
    );
}


// Pinch zoom dua jari untuk mobile
let lastPinchDistance = null;

canvas.addEventListener(
    'touchmove',
    (event)=>{

        if(event.touches.length === 2){

            event.preventDefault();

            const dx =
                event.touches[0].clientX -
                event.touches[1].clientX;

            const dy =
                event.touches[0].clientY -
                event.touches[1].clientY;

            const distance =
                Math.sqrt(dx * dx + dy * dy);


            if(lastPinchDistance !== null){

                const delta =
                    distance - lastPinchDistance;


                const direction =
                    camera.position
                    .clone()
                    .sub(controls.target)
                    .normalize();


                const currentDistance =
                    camera.position.distanceTo(
                        controls.target
                    );


                let newDistance =
                    currentDistance - delta * 0.05;


                newDistance =
                    THREE.MathUtils.clamp(
                        newDistance,
                        controls.minDistance,
                        controls.maxDistance
                    );


                camera.position.copy(
                    controls.target
                    .clone()
                    .add(
                        direction.multiplyScalar(newDistance)
                    )
                );

            }

            lastPinchDistance = distance;

        }

    },
    {
        passive:false
    }
);


canvas.addEventListener(
    'touchend',
    ()=>{
        lastPinchDistance = null;
    }
);



canvas.addEventListener(
    'wheel',

    (event) => {

        event.preventDefault();


        /*
            Ketika sedang fokus foto,
            wheel tidak mengubah kamera.
        */

        if (zoomedMesh) {
            return;
        }


        zoomVelocity +=
            event.deltaY *
            ZOOM_SENSITIVITY;
    },

    {
        passive: false
    }
);


/* =========================================================
   LIGHT
========================================================= */

const ambient =
    new THREE.AmbientLight(
        0xffffff,
        1.2
    );

scene.add(
    ambient
);


/* =========================================================
   TEXTURE LOADER
========================================================= */

const manager =
    new THREE.LoadingManager();

const textureLoader =
    new THREE.TextureLoader(
        manager
    );

textureLoader.crossOrigin =
    'anonymous';


manager.onLoad = () => {

    loader.classList.add(
        'hidden'
    );
};


/*
    Fallback apabila gambar
    atau koneksi lambat.
*/

setTimeout(
    () => {

        loader.classList.add(
            'hidden'
        );

    },

    6000
);


/* =========================================================
   PLACEHOLDER
========================================================= */

const PLACEHOLDER_COLORS = {

    environment: [
        '#cfd8dc',
        '#90a4ae'
    ],

    product: [
        '#d7ccc8',
        '#a1887f'
    ],

    prototype: [
        '#c5cae9',
        '#7986cb'
    ],

    research: [
        '#c8e6c9',
        '#81c784'
    ]
};


function makePlaceholderTexture(
    item
) {

    const placeholderCanvas =
        document.createElement(
            'canvas'
        );

    placeholderCanvas.width =
        600;

    placeholderCanvas.height =
        780;


    const ctx =
        placeholderCanvas.getContext(
            '2d'
        );


    const colors =
        PLACEHOLDER_COLORS[
            item.category
        ] || [
            '#e0e0e0',
            '#bdbdbd'
        ];


    const [
        color1,
        color2
    ] = colors;


    const gradient =
        ctx.createLinearGradient(
            0,
            0,
            0,
            placeholderCanvas.height
        );


    gradient.addColorStop(
        0,
        color1
    );

    gradient.addColorStop(
        1,
        color2
    );


    ctx.fillStyle =
        gradient;

    ctx.fillRect(
        0,
        0,
        placeholderCanvas.width,
        placeholderCanvas.height
    );


    ctx.fillStyle =
        'rgba(255,255,255,0.9)';


    ctx.font =
        '600 40px Inter, sans-serif';


    ctx.textAlign =
        'center';


    ctx.textBaseline =
        'middle';


    ctx.fillText(
        `No. ${item.id + 1}`,

        placeholderCanvas.width / 2,

        placeholderCanvas.height / 2
    );


    const texture =
        new THREE.CanvasTexture(
            placeholderCanvas
        );


    texture.colorSpace =
        THREE.SRGBColorSpace;


    return texture;
}


/* =========================================================
   LOAD TEXTURE
========================================================= */

const loadedTextures =
    new Map();


function loadTexture(
    item
) {

    /*
        Sekarang pakai file_path asli dari
        database (mis. "uploads/xxx.jpg"),
        bukan lagi picsum.photos/seed/...
    */

    if (
        loadedTextures.has(
            item.dbId
        )
    ) {

        return loadedTextures.get(
            item.dbId
        );
    }


    if (!item.image) {

        const fallback =
            makePlaceholderTexture(item);

        loadedTextures.set(
            item.dbId,
            fallback
        );

        return fallback;
    }


    const url =
        item.image;


    const texture =
        textureLoader.load(

            url,

            /*
                onLoad: pada titik ini texture.image sudah
                terisi dengan dimensi asli gambar. Semua plane
                (termasuk hasil padding/duplikasi) yang memakai
                dbId ini di-resize ulang supaya mengikuti rasio
                asli foto, bukan lagi ukuran default sementara.
            */

            () => {

                refreshPlaneGeometry(
                    item.dbId,
                    texture
                );
            },

            undefined,

            () => {

                console.warn(
                    `Texture gagal dimuat: ${url}`
                );


                const fallback =
                    makePlaceholderTexture(
                        item
                    );


                texture.image =
                    fallback.image;


                texture.needsUpdate =
                    true;


                refreshPlaneGeometry(
                    item.dbId,
                    texture
                );
            }
        );


    texture.colorSpace =
        THREE.SRGBColorSpace;


    /*
        Sedikit meningkatkan
        ketajaman tekstur.
    */

    texture.anisotropy =
        Math.min(
            4,
            renderer.capabilities
                .getMaxAnisotropy()
        );


    loadedTextures.set(
        item.dbId,
        texture
    );


    return texture;
}


/*
    Dipanggil setiap sebuah texture selesai (atau gagal) dimuat.

    Mencari semua plane di bola yang memakai foto (dbId) tersebut
    lalu mengganti geometry-nya supaya ukurannya mengikuti rasio
    asli gambar (landscape/portrait/persegi), bukan ukuran default
    yang dipakai sementara sebelum gambar selesai di-load.
*/

function refreshPlaneGeometry(
    dbId,
    texture
) {

    planes.forEach(
        (plane) => {

            if (
                plane.userData.dbId !==
                dbId
            ) {

                return;
            }


            const newGeometry =
                createResponsivePlane(
                    texture
                );


            plane.geometry.dispose();

            plane.geometry =
                newGeometry;
        }
    );
}


/* =========================================================
   GALLERY GROUP
========================================================= */

const galleryGroup =
    new THREE.Group();

scene.add(
    galleryGroup
);


let planes = [];

let lines = null;


/* =========================================================
   BUILD GALLERY (dipanggil setelah ITEMS terisi dari server)
========================================================= */

function buildGallery() {

    /*
        Bersihkan gallery lama (kalau ada)
        sebelum membangun ulang, supaya
        fungsi ini aman dipanggil lagi
        (misalnya setelah upload foto baru).
    */

    planes.forEach((plane) => {
        galleryGroup.remove(plane);
        plane.geometry.dispose();
        plane.material.dispose();
    });

    planes = [];

    if (lines) {
        galleryGroup.remove(lines);
        lines.geometry.dispose();
        lines.material.dispose();
        lines = null;
    }


    const totalItems =
        ITEMS.length;


    if (totalItems === 0) {

        console.warn(
            'Tidak ada foto untuk ditampilkan. Cek api_photos.php dan isi tabel photos.'
        );

        return;
    }


    ITEMS.forEach(
        (item, i) => {

            const texture =
                loadTexture(
                    item
                );


            const material =
                new THREE.MeshBasicMaterial({

                    map:
                        texture,

                    side:
                        THREE.DoubleSide,

                    transparent:
                        true,

                    opacity:
                        1
                });


            const geometry =
                createResponsivePlane(texture);


            const mesh =
                new THREE.Mesh(
                    geometry,
                    material
                );


            mesh.userData = {

                ...item,

                initialPosition:
                    new THREE.Vector3(),

                targetOpacity:
                    1,

                targetScale:
                    1,

                __dimmed:
                    false
            };


            /*
                Fibonacci sphere.
                Pakai totalItems (bukan TOTAL_ITEMS lagi),
                supaya sebaran tetap rapi berapapun
                jumlah foto asli di database.
            */

            const y =
                totalItems > 1
                    ? 1 -
                      (
                          i /
                          (totalItems - 1)
                      ) * 2
                    : 0;


            const radiusAtY =
                Math.sqrt(
                    Math.max(
                        0,
                        1 - y * y
                    )
                );


            const theta =
                goldenAngle * i;


            const x =
                Math.cos(theta) *
                radiusAtY;


            const z =
                Math.sin(theta) *
                radiusAtY;


            mesh.position.set(

                x * sphereRadius,

                y * sphereRadius,

                z * sphereRadius
            );


            mesh.userData
                .initialPosition
                .copy(
                    mesh.position
                );


            /*
                Initial rotation netral.
                Nantinya setiap frame
                quaternion akan mengikuti kamera.
            */

            mesh.rotation.set(
                0,
                0,
                0
            );


            mesh.quaternion.set(
                0,
                0,
                0,
                1
            );


            galleryGroup.add(
                mesh
            );


            planes.push(
                mesh
            );
        }
    );


    /* =========================================================
       CONNECTION LINES
    ========================================================= */

    const lineMaterial =
        new THREE.LineBasicMaterial({

            color:
                0x888888,

            transparent:
                true,

            opacity:
                0.3
        });


    const points = [];


    const connectionThreshold =
        5.5;


    for (
        let i = 0;
        i < planes.length;
        i++
    ) {

        for (
            let j = i + 1;
            j < planes.length;
            j++
        ) {

            const distance =
                planes[i]
                    .position
                    .distanceTo(
                        planes[j].position
                    );


            if (
                distance <
                connectionThreshold
            ) {

                points.push(

                    planes[i].position.x,
                    planes[i].position.y,
                    planes[i].position.z,

                    planes[j].position.x,
                    planes[j].position.y,
                    planes[j].position.z
                );
            }
        }
    }


    const lineGeometry =
        new THREE.BufferGeometry()
            .setAttribute(

                'position',

                new THREE
                    .Float32BufferAttribute(
                        points,
                        3
                    )
            );


    lines =
        new THREE.LineSegments(

            lineGeometry,

            lineMaterial
        );


    galleryGroup.add(
        lines
    );
}


/* =========================================================
   RAYCASTER
========================================================= */

const raycaster =
    new THREE.Raycaster();


const pointer =
    new THREE.Vector2();


const pointerScreen = {
    active: false
};


let hovered = null;


/* =========================================================
   POINTER MOVE
========================================================= */

function updatePointer(
    event
) {

    const rect =
        canvas.getBoundingClientRect();


    pointer.x =
        (
            (
                event.clientX -
                rect.left
            ) /
            rect.width
        ) * 2 - 1;


    pointer.y =
        -(
            (
                event.clientY -
                rect.top
            ) /
            rect.height
        ) * 2 + 1;


    pointerScreen.active =
        true;
}


window.addEventListener(
    'pointermove',
    updatePointer,
    {
        passive: true
    }
);


canvas.addEventListener(
    'pointerleave',

    () => {

        pointerScreen.active =
            false;


        if (
            hovered &&
            hovered !==
            zoomedMesh
        ) {

            hovered.userData
                .targetScale =
                1;
        }


        hovered =
            null;


        canvas.style.cursor =
            zoomedMesh
                ? 'zoom-out'
                : 'grab';
    }
);


/* =========================================================
   TAP VS DRAG
========================================================= */

let dragStart = null;


canvas.addEventListener(
    'pointerdown',

    (event) => {

        /*
            Pastikan pointer raycaster
            mengikuti lokasi klik bahkan
            jika user tidak sempat move.
        */

        updatePointer(
            event
        );


        dragStart = {

            x:
                event.clientX,

            y:
                event.clientY,

            time:
                performance.now()
        };
    }
);


canvas.addEventListener(
    'pointerup',

    (event) => {

        if (
            !dragStart
        ) {

            return;
        }


        updatePointer(
            event
        );


        const distance =
            Math.hypot(

                event.clientX -
                dragStart.x,

                event.clientY -
                dragStart.y
            );


        const duration =
            performance.now() -
            dragStart.time;


        dragStart =
            null;


        /*
            Klik / tap,
            bukan drag orbit.
        */

        if (
            distance < 6 &&
            duration < 450
        ) {

            onTap();
        }
    }
);


/* =========================================================
   TAP PHOTO
========================================================= */

function onTap() {

    raycaster.setFromCamera(
        pointer,
        camera
    );


    const hits =
        raycaster.intersectObjects(
            planes,
            false
        );


    /*
        Klik background ketika sedang
        zoom = kembali.
    */

    if (
        hits.length === 0
    ) {

        if (
            zoomedMesh
        ) {

            zoomOut();
        }

        return;
    }


    const hit =
        hits[0].object;


    /*
        Foto yang difilter
        tidak bisa dibuka.
    */

    if (
        hit.userData.__dimmed
    ) {

        return;
    }


    /*
        Klik foto yang sama
        untuk keluar.
    */

    if (
        zoomedMesh === hit
    ) {

        zoomOut();

        return;
    }


    zoomToMesh(
        hit
    );
}


/* =========================================================
   FILTER
========================================================= */

function applyFilter(
    category
) {

    /*
        Bila sedang membuka foto lalu
        foto tersebut tidak cocok filter,
        keluar dulu.
    */

    if (
        zoomedMesh &&
        category !== 'all' &&
        zoomedMesh.userData.category !==
        category
    ) {

        zoomOut();
    }


    planes.forEach(
        (plane) => {

            const match =
                category === 'all' ||
                plane.userData.category ===
                category;


            plane.userData.__dimmed =
                !match;


            if (
                !match
            ) {

                plane.userData
                    .targetScale =
                    1;
            }
        }
    );
}


/* =========================================================
   ZOOM TO PHOTO
========================================================= */

function zoomToMesh(
    mesh
) {

    zoomedMesh =
        mesh;


    /*
        Hentikan inertia wheel yang
        mungkin masih tersisa.
    */

    zoomVelocity =
        0;


    controls.enabled =
        false;


    controls.autoRotate =
        false;


    /*
        Ambil posisi world dari mesh.

        Penting karena mesh berada
        di dalam galleryGroup yang
        bisa bergerak / berotasi.
    */

    const meshWorldPosition =
        new THREE.Vector3();


    mesh.getWorldPosition(
        meshWorldPosition
    );


    /*
        Arah radial dari tengah Jupiter
        menuju foto.
    */

    const direction =
        meshWorldPosition
            .clone()
            .normalize();


    /*
        Jarak dari foto.

        Desktop bisa lebih dekat,
        mobile sedikit lebih jauh supaya
        info panel dan foto tidak terlalu
        penuh layar.
    */

    const isMobile =
        window.innerWidth <= 600;


    /*
        Dijauhkan dari nilai sebelumnya (6.6 / 5.5) supaya
        foto yang di-zoom tidak terlalu mepet layar, baik
        di desktop maupun mobile.
    */

    const zoomOffset =
        isMobile
            ? 10
            : 8;


    const cameraPosition =
        meshWorldPosition
            .clone()
            .add(
                direction.multiplyScalar(
                    zoomOffset
                )
            );


    const lookAtPosition =
        meshWorldPosition.clone();


    gsap.killTweensOf(
        camera.position
    );


    gsap.killTweensOf(
        controls.target
    );


    /*
        Kamera mendekati foto.
    */

    gsap.to(
        camera.position,

        {

            x:
                cameraPosition.x,

            y:
                cameraPosition.y,

            z:
                cameraPosition.z,

            duration:
                1.1,

            ease:
                'power3.inOut',

            onUpdate: () => {

                controls.update();
            }
        }
    );


    /*
        Target kamera bergerak
        menuju foto.
    */

    gsap.to(
        controls.target,

        {

            x:
                lookAtPosition.x,

            y:
                lookAtPosition.y,

            z:
                lookAtPosition.z,

            duration:
                1.1,

            ease:
                'power3.inOut',

            onUpdate: () => {

                controls.update();
            },

            onComplete: () => {

                showInfo(
                    mesh.userData
                );
            }
        }
    );


    closeZoomBtn
        .classList
        .add(
            'visible'
        );
}


/* =========================================================
   ZOOM OUT
========================================================= */

function zoomOut() {

    if (
        !zoomedMesh
    ) {

        return;
    }


    zoomedMesh =
        null;


    hideInfo();


    closeZoomBtn
        .classList
        .remove(
            'visible'
        );


    gsap.killTweensOf(
        camera.position
    );


    gsap.killTweensOf(
        controls.target
    );


    gsap.to(
        camera.position,

        {

            x:
                homeCameraPos.x,

            y:
                homeCameraPos.y,

            z:
                homeCameraPos.z,

            duration:
                1,

            ease:
                'power3.inOut',

            onUpdate: () => {

                controls.update();
            },

            onComplete: () => {

                controls.enabled =
                    true;


                controls.autoRotate =
                    true;
            }
        }
    );


    gsap.to(
        controls.target,

        {

            x:
                homeTarget.x,

            y:
                homeTarget.y,

            z:
                homeTarget.z,

            duration:
                1,

            ease:
                'power3.inOut',

            onUpdate: () => {

                controls.update();
            }
        }
    );
}


/* =========================================================
   INFO
========================================================= */

function showInfo(
    item
) {

    infoTitle.textContent =
        item.title;


    infoCategory.textContent =
        item.category;


    infoDesc.textContent =
        item.desc;


    infoPanel.setAttribute(
        'aria-hidden',
        'false'
    );


    gsap.killTweensOf(
        infoPanel
    );


    gsap.set(
        infoPanel,

        {
            y:
                16
        }
    );


    gsap.to(
        infoPanel,

        {

            opacity:
                1,

            y:
                0,

            duration:
                0.45,

            ease:
                'power2.out',

            pointerEvents:
                'auto'
        }
    );
}


function hideInfo() {

    infoPanel.setAttribute(
        'aria-hidden',
        'true'
    );


    gsap.killTweensOf(
        infoPanel
    );


    gsap.to(
        infoPanel,

        {

            opacity:
                0,

            y:
                16,

            duration:
                0.3,

            ease:
                'power2.in',

            pointerEvents:
                'none'
        }
    );
}


/* =========================================================
   CLOSE
========================================================= */

closeZoomBtn.addEventListener(
    'click',

    (event) => {

        event.stopPropagation();

        zoomOut();
    }
);


window.addEventListener(
    'keydown',

    (event) => {

        if (
            event.key ===
                'Escape' &&
            zoomedMesh
        ) {

            zoomOut();
        }
    }
);


/* =========================================================
   FILTER BUTTON
========================================================= */

filterBtn.addEventListener(
    'click',

    () => {

        filtersPanel
            .classList
            .toggle(
                'open'
            );
    }
);


/* =========================================================
   FILTER ITEMS
========================================================= */

filtersPanel
    .querySelectorAll(
        'button'
    )
    .forEach(
        (button) => {

            button.addEventListener(
                'click',

                () => {

                    filtersPanel
                        .querySelectorAll(
                            'button'
                        )
                        .forEach(
                            (otherButton) => {

                                otherButton
                                    .classList
                                    .remove(
                                        'active'
                                    );
                            }
                        );


                    button
                        .classList
                        .add(
                            'active'
                        );


                    applyFilter(
                        button.dataset.cat
                    );
                }
            );
        }
    );


/* =========================================================
   FOOTER MOBILE MENU TOGGLE
========================================================= */

const siteFooter =
    document.getElementById('siteFooter');

const footerMenuToggle =
    document.getElementById('footerMenuToggle');

footerMenuToggle?.addEventListener(
    'click',

    () => {

        const isOpen =
            siteFooter.classList.toggle('menu-open');

        footerMenuToggle.setAttribute(
            'aria-expanded',
            String(isOpen)
        );
    }
);


/* =========================================================
   RESPONSIVE CAMERA
========================================================= */

function updateResponsiveCamera() {

    camera.aspect =
        window.innerWidth /
        window.innerHeight;


    camera.updateProjectionMatrix();


    renderer.setPixelRatio(
        getPixelRatio()
    );


    renderer.setSize(
        window.innerWidth,
        window.innerHeight,
        false
    );


    /*
        Hitung ulang home distance.
    */

    const distance =
        getHomeDistance();


    /*
        Home selalu berada di depan
        pusat Jupiter.
    */

    homeCameraPos.set(
        0,
        0,
        distance
    );


    homeTarget.set(
        0,
        0,
        0
    );


    /*
        Bila user sedang tidak membuka
        foto, kamera langsung disesuaikan
        agar Jupiter kembali muat layar.
    */

    if (
        !zoomedMesh
    ) {

        camera.position.copy(
            homeCameraPos
        );


        controls.target.copy(
            homeTarget
        );


        controls.update();
    }
}


/* =========================================================
   RESIZE
========================================================= */

let resizePending =
    false;


window.addEventListener(
    'resize',

    () => {

        if (
            resizePending
        ) {

            return;
        }


        resizePending =
            true;


        requestAnimationFrame(
            () => {

                updateResponsiveCamera();

                resizePending =
                    false;
            }
        );
    }
);


/* =========================================================
   ORIENTATION CHANGE MOBILE
========================================================= */

window.addEventListener(
    'orientationchange',

    () => {

        /*
            Browser mobile kadang belum
            selesai mengubah viewport tepat
            saat event orientationchange.

            Dua RAF memberi browser waktu
            menyelesaikan layout tanpa timer
            yang berlebihan.
        */

        requestAnimationFrame(
            () => {

                requestAnimationFrame(
                    () => {

                        updateResponsiveCamera();
                    }
                );
            }
        );
    }
);


/* =========================================================
   VISIBILITY
========================================================= */

let isVisible =
    true;


document.addEventListener(
    'visibilitychange',

    () => {

        isVisible =
            document.visibilityState ===
            'visible';


        if (
            isVisible
        ) {

            /*
                Reset delta supaya animasi
                tidak meloncat ketika tab
                kembali aktif.
            */

            clock.getDelta();
        }
    }
);


/* =========================================================
   CLOCK
========================================================= */

const clock =
    new THREE.Clock();


const MAX_DT =
    1 / 30;


/* =========================================================
   INERTIA ZOOM
========================================================= */

function applyInertiaZoom(
    dt
) {

    if (
        Math.abs(
            zoomVelocity
        ) < 0.0005
    ) {

        zoomVelocity =
            0;

        return;
    }


    if (
        zoomedMesh
    ) {

        zoomVelocity =
            0;

        return;
    }


    const frictionThisFrame =
        Math.pow(
            ZOOM_FRICTION,
            dt * 60
        );


    const offset =
        camera.position
            .clone()
            .sub(
                controls.target
            );


    let distance =
        offset.length();


    distance =
        THREE.MathUtils.clamp(

            distance +
            zoomVelocity,

            controls.minDistance,

            controls.maxDistance
        );


    if (
        distance ===
            controls.minDistance ||
        distance ===
            controls.maxDistance
    ) {

        zoomVelocity *=
            0.5;
    }


    offset
        .normalize()
        .multiplyScalar(
            distance
        );


    camera.position
        .copy(
            controls.target
        )
        .add(
            offset
        );


    zoomVelocity *=
        frictionThisFrame;
}


/* =========================================================
   BILLBOARD PHOTO
========================================================= */

function updatePhotoBillboards() {

    /*
        Ini bagian penting.

        Quaternion world kamera
        dikonversi ke local space
        galleryGroup supaya foto tetap
        sejajar dengan layar meskipun
        galleryGroup berotasi.

        Jika langsung:
            p.quaternion.copy(camera.quaternion)

        hasilnya bisa keliru ketika parent
        galleryGroup memiliki rotation.
    */

    const cameraWorldQuaternion =
        new THREE.Quaternion();


    camera.getWorldQuaternion(
        cameraWorldQuaternion
    );


    const parentWorldQuaternion =
        new THREE.Quaternion();


    galleryGroup.getWorldQuaternion(
        parentWorldQuaternion
    );


    const inverseParentQuaternion =
        parentWorldQuaternion
            .clone()
            .invert();


    const localBillboardQuaternion =
        inverseParentQuaternion
            .multiply(
                cameraWorldQuaternion
            );


    planes.forEach(
        (plane) => {

            plane.quaternion.copy(
                localBillboardQuaternion
            );
        }
    );
}


/* =========================================================
   ANIMATION LOOP
========================================================= */

function animate() {

    requestAnimationFrame(
        animate
    );


    if (
        !isVisible
    ) {

        return;
    }


    const dt =
        Math.min(
            clock.getDelta(),
            MAX_DT
        );


    const time =
        clock.getElapsedTime();


    /*
        Breathing effect hanya saat
        gallery tidak sedang focus.
    */

    if (
        !zoomedMesh
    ) {

        galleryGroup.position.y =
            Math.sin(
                time * 0.8
            ) * 0.35;


        galleryGroup.rotation.z =
            Math.sin(
                time * 0.4
            ) * 0.05;
    }


    /*
        Update OrbitControls lebih awal
        supaya quaternion kamera terbaru
        tersedia untuk billboard.
    */

    controls.update();


    /*
        Zoom inertia.
    */

    applyInertiaZoom(
        dt
    );


    /*
        Semua foto selalu paralel
        terhadap layar.
    */

    updatePhotoBillboards();


    /* =====================================================
       HOVER RAYCAST
    ===================================================== */

    if (
        pointerScreen.active
    ) {

        raycaster.setFromCamera(
            pointer,
            camera
        );
    }


    const hits =
        pointerScreen.active
            ? raycaster.intersectObjects(
                planes,
                false
            )
            : [];


    /*
        Cari hit pertama yang tidak
        sedang dimmed oleh filter.
    */

    let newHover =
        null;


    for (
        const hit of hits
    ) {

        if (
            !hit.object
                .userData
                .__dimmed
        ) {

            newHover =
                hit.object;

            break;
        }
    }


    if (
        newHover !==
        hovered
    ) {

        if (
            hovered &&
            !hovered.userData.__dimmed &&
            hovered !== zoomedMesh
        ) {

            hovered.userData
                .targetScale =
                1;
        }


        hovered =
            newHover;


        if (
            hovered &&
            hovered !==
            zoomedMesh
        ) {

            hovered.userData
                .targetScale =
                1.25;


            canvas.style.cursor =
                'pointer';
        }

        else {

            canvas.style.cursor =
                zoomedMesh
                    ? 'zoom-out'
                    : 'grab';
        }
    }


    /* =====================================================
       PLANE TRANSITIONS
    ===================================================== */

    planes.forEach(
        (plane) => {

            const dimmed =
                plane.userData.__dimmed;


            const targetOpacity =
                dimmed
                    ? 0.05
                    : 1;


            plane.material.opacity =
                THREE.MathUtils.damp(

                    plane.material.opacity,

                    targetOpacity,

                    6,

                    dt
                );


            const targetScale =
                plane.userData
                    .targetScale;


            const newScale =
                THREE.MathUtils.damp(

                    plane.scale.x,

                    targetScale,

                    10,

                    dt
                );


            plane.scale.setScalar(
                newScale
            );
        }
    );


    /*
        Render.
    */

    renderer.render(
        scene,
        camera
    );
}


/* =========================================================
   START (ambil data dulu, baru bangun gallery)
========================================================= */

(async () => {

    await fetchPhotos();

    buildGallery();

    updateResponsiveCamera();

    animate();

})();