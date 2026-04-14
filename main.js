import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Register GSAP Plugin
gsap.registerPlugin(ScrollTrigger);

/**
 * PREMUM CAR EXPLOSION ANIMATION
 * Using Three.js + GSAP ScrollTrigger
 */

// --- Configuration ---
const CONFIG = {
    // Reliable CDN URL
    modelUrl: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@master/examples/models/gltf/ferrari.glb',
    explosionStrength: 2.2,
    cameraStartPos: { x: -4, y: 1.5, z: 4 },
    cameraExplodedPos: { x: 4, y: 3, z: 8 },
    cameraReassemblePos: { x: 0, y: 0.8, z: 5.5 }
};

// --- State ---
let scene, camera, renderer, model, parts = [];
let isModelLoaded = false;

// --- Initialize Three.js ---
function init() {
    const canvas = document.querySelector('#webgl');
    if(!canvas) return;

    // Scene setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050505);
    scene.fog = new THREE.Fog(0x050505, 5, 20);

    // Camera setup
    camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(CONFIG.cameraStartPos.x, CONFIG.cameraStartPos.y, CONFIG.cameraStartPos.z);
    scene.add(camera);

    // Renderer setup
    renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    // Environment map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.2));
    
    const spotLight = new THREE.SpotLight(0xffffff, 150);
    spotLight.position.set(10, 15, 10);
    spotLight.castShadow = true;
    spotLight.shadow.bias = -0.0001;
    scene.add(spotLight);

    const rimLight = new THREE.DirectionalLight(0x00f2ff, 4);
    rimLight.position.set(-5, 5, -5);
    scene.add(rimLight);

    // Floor
    const grid = new THREE.GridHelper(40, 80, 0x111111, 0x111111);
    grid.position.y = -0.55;
    scene.add(grid);

    loadModel();
    
    window.addEventListener('resize', onWindowResize);
    tick();
}

function loadModel() {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    
    const progressBar = document.getElementById('progress-bar');
    const progressPercent = document.getElementById('progress-percent');
    const loaderElement = document.getElementById('loader');

    loader.load(
        CONFIG.modelUrl,
        (gltf) => {
            model = gltf.scene;
            
            model.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    
                    if (child.material.name.toLowerCase().includes('body')) {
                        child.material.roughness = 0.05;
                        child.material.metalness = 1.0;
                    }
                }
            });

            // Re-center
            const box = new THREE.Box3().setFromObject(model);
            const center = box.getCenter(new THREE.Vector3());
            model.position.x += (model.position.x - center.x);
            model.position.y += (model.position.y - center.y) + 0.1;
            model.position.z += (model.position.z - center.z);
            
            scene.add(model);
            processParts();
            
            gsap.to(loaderElement, {
                opacity: 0,
                duration: 1.5,
                onComplete: () => {
                    loaderElement.style.display = 'none';
                    initScrollAnimations();
                }
            });
            
            isModelLoaded = true;
        },
        (xhr) => {
            if (xhr.lengthComputable) {
                const progress = (xhr.loaded / xhr.total) * 100;
                if(progressBar) progressBar.style.width = `${progress}%`;
                if(progressPercent) progressPercent.innerText = `${Math.round(progress)}%`;
            }
        },
        (error) => {
            console.error('Loader Error:', error);
            const text = document.getElementById('loading-text');
            if(text) {
                text.innerText = "CRITICAL FAILURE: MODEL ACCESS DENIED";
                text.style.color = "#ff4444";
            }
        }
    );
}

function processParts() {
    model.traverse((child) => {
        if (child.isMesh) {
            const worldPos = new THREE.Vector3();
            child.getWorldPosition(worldPos);
            const direction = worldPos.clone().normalize();
            
            const name = child.name.toLowerCase();
            if (name.includes('wheel')) {
                direction.y = 0;
                direction.multiplyScalar(2.5);
            } else if (name.includes('door') || name.includes('glass')) {
                direction.x *= 3.5;
            } else if (name.includes('hood') || name.includes('roof')) {
                direction.y += 1.5;
            } else if (name.includes('engine')) {
                direction.multiplyScalar(0.7);
            }

            const targetPos = child.position.clone().add(direction.multiplyScalar(CONFIG.explosionStrength));
            const targetRot = {
                x: child.rotation.x + (Math.random() - 0.5) * 4,
                y: child.rotation.y + (Math.random() - 0.5) * 4,
                z: child.rotation.z + (Math.random() - 0.5) * 4
            };

            parts.push({
                mesh: child,
                originalPos: child.position.clone(),
                originalRot: child.rotation.clone(),
                targetPos,
                targetRot
            });
        }
    });
}

function initScrollAnimations() {
    const tl = gsap.timeline({
        scrollTrigger: {
            trigger: "#scroll-content",
            start: "top top",
            end: "bottom bottom",
            scrub: 2,
            invalidateOnRefresh: true
        }
    });

    // Fly in
    gsap.from(model.position, {
        z: -10,
        duration: 2.5,
        ease: "power4.out"
    });

    // 1. Explosion
    parts.forEach((part) => {
        tl.to(part.mesh.position, {
            x: part.targetPos.x,
            y: part.targetPos.y,
            z: part.targetPos.z,
            ease: "power2.inOut"
        }, 0);

        tl.to(part.mesh.rotation, {
            x: part.targetRot.x,
            y: part.targetRot.y,
            z: part.targetRot.z,
            ease: "power2.inOut"
        }, 0);
    });

    // Camera 1
    tl.to(camera.position, {
        x: CONFIG.cameraExplodedPos.x,
        y: CONFIG.cameraExplodedPos.y,
        z: CONFIG.cameraExplodedPos.z,
        ease: "sine.inOut"
    }, 0);

    // 2. Mid rotation
    tl.to(model.rotation, {
        y: Math.PI * 2,
        ease: "none"
    }, 0.2);

    // 3. Reassembly
    const reassembleStart = 0.8;
    parts.forEach((part) => {
        tl.to(part.mesh.position, {
            x: part.originalPos.x,
            y: part.originalPos.y,
            z: part.originalPos.z,
            ease: "back.out(1.2)"
        }, reassembleStart);

        tl.to(part.mesh.rotation, {
            x: part.originalRot.x,
            y: part.originalRot.y,
            z: part.originalRot.z,
            ease: "back.out(1.2)"
        }, reassembleStart);
    });

    tl.to(camera.position, {
        x: CONFIG.cameraReassemblePos.x,
        y: CONFIG.cameraReassemblePos.y,
        z: CONFIG.cameraReassemblePos.z,
        ease: "power3.inOut"
    }, reassembleStart);

    // UI Reveal
    gsap.utils.toArray(".glass-container").forEach((el) => {
        gsap.from(el, {
            scrollTrigger: {
                trigger: el,
                start: "top 90%",
                end: "top 60%",
                scrub: true
            },
            opacity: 0,
            x: -50,
            filter: "blur(15px)"
        });
    });
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function tick() {
    if (model && isModelLoaded) {
        camera.lookAt(0, 0, 0);
    }
    renderer.render(scene, camera);
    window.requestAnimationFrame(tick);
}

init();
