import { listenToProducts } from "./firestore-products.js";

const stage = document.getElementById("contact-product-stage");
const layer = document.getElementById("contact-orbit-products");
const toggle = document.getElementById("contact-orbit-toggle");

const motion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);

const MAX_VISIBLE = 5;
const ROTATION_DURATION = 40000;

const ZOOM_IN = 1100;
const ZOOM_HOLD = 600;
const ZOOM_OUT = 1100;

const SPOTLIGHT_DURATION =
    ZOOM_IN + ZOOM_HOLD + ZOOM_OUT;

const EXTRA_ZOOM = 0.25;
const FLOAT_HEIGHT = 12;

const TAU = Math.PI * 2;
const FRONT = Math.PI / 2;

let products = [];
let slots = [];
let nextIndex = 0;

let angle = FRONT;
let startAngle = FRONT;
let elapsed = 0;
let lastTime = null;

let spotlightZoom = 0;
let spotlightSlot = 0;
let mode = "spotlight";

let frameId = 0;

function ease(value) {
    const t = Math.max(0, Math.min(1, value));

    return (1 - Math.cos(Math.PI * t)) / 2;
}

function imageUrl(product) {
    const src = product.image || "images/logo.png";

    return typeof window.cld === "function"
        ? window.cld(src, 600)
        : src;
}

function updateSlot(slot, product) {
    slot.product = product;
    slot.el.src = imageUrl(product);
    slot.el.alt = localizedField(product.name) || "DG PRODUCTS";
}

function renderProducts(items) {
    products = items.map(product => normalizeProduct({ ...product })).filter(
        product => product.main === true
    );

    layer.replaceChildren();

    slots = [];

    angle = FRONT;
    startAngle = FRONT;

    elapsed = 0;
    lastTime = null;

    spotlightZoom = 0;
    spotlightSlot = 0;

    mode = "spotlight";

    const count = Math.min(
        products.length,
        MAX_VISIBLE
    );

    nextIndex = count;

    for (let i = 0; i < count; i++) {
        const el = document.createElement("img");

        el.className = "contact-orbit-product";
        el.decoding = "async";
        el.draggable = false;

        el.addEventListener("error", () => {
            if (!el.src.endsWith("/images/logo.png")) {
                el.src = "images/logo.png";
            }
        });

        const slot = {
            el,
            product: products[i],
            lastPhase: null
        };

        updateSlot(slot, products[i]);

        layer.appendChild(el);
        slots.push(slot);
    }

    if (toggle) toggle.hidden = true;

    draw();
}

function replaceRearProduct(slot, phase) {
    if (
        products.length <= MAX_VISIBLE ||
        slot.lastPhase === null
    ) {
        return;
    }

    const rear = Math.PI * 1.5;

    if (
        slot.lastPhase < rear &&
        phase >= rear
    ) {
        for (let i = 0; i < products.length; i++) {
            const candidate =
                products[nextIndex % products.length];

            nextIndex++;

            const visible = slots.some(
                other => other.product.id === candidate.id
            );

            if (!visible) {
                updateSlot(slot, candidate);
                break;
            }
        }
    }
}

function draw() {
    if (!slots.length) return;

    const width = stage.clientWidth;
    const height = stage.clientHeight;

    const radiusX = width * 0.30;
    const radiusY = height * 0.20;

    slots.forEach((slot, i) => {

        const phase = (
            angle + i * TAU / slots.length
        ) % TAU;

        const depth =
            (Math.sin(phase) + 1) / 2;

        replaceRearProduct(slot, phase);

        slot.lastPhase = phase;

        const x = slots.length === 1
            ? 0
            : Math.cos(phase) * radiusX;

        const y = slots.length === 1
            ? 0
            : Math.sin(phase) * radiusY;

        const zoom = i === spotlightSlot
            ? spotlightZoom
            : 0;

        const scale =
            (0.65 + depth * 0.60) *
            (1 + zoom * EXTRA_ZOOM);

        const lift =
            zoom * Math.min(FLOAT_HEIGHT, width * 0.025);

        slot.el.style.transform =
            `translate(-50%, -50%)
             translate(${x}px, ${y - lift}px)
             scale(${scale})`;

        slot.el.style.zIndex =
            Math.round(depth * 100) + 1;

        slot.el.style.opacity =
            String(0.82 + depth * 0.18);

        slot.el.style.filter =
            `drop-shadow(
                0 ${10 + zoom * 10}px
                ${10 + zoom * 8}px
                rgba(35,55,30,.18)
            )`;
    });
}

function getFrontSlot() {
    let bestIndex = 0;
    let bestDepth = -Infinity;

    slots.forEach((slot, i) => {
        const phase =
            angle + i * TAU / slots.length;

        const depth = Math.sin(phase);

        if (depth > bestDepth) {
            bestDepth = depth;
            bestIndex = i;
        }
    });

    return bestIndex;
}

function animate(time) {
    const delta = lastTime === null
        ? 0
        : Math.min(time - lastTime, 50);

    lastTime = time;

    if (
        !motion.matches &&
        !document.hidden &&
        slots.length
    ) {
        elapsed += delta;

        if (mode === "spotlight") {

            if (elapsed < ZOOM_IN) {
                spotlightZoom =
                    ease(elapsed / ZOOM_IN);

            } else if (
                elapsed < ZOOM_IN + ZOOM_HOLD
            ) {
                spotlightZoom = 1;

            } else {
                const progress =
                    (elapsed - ZOOM_IN - ZOOM_HOLD)
                    / ZOOM_OUT;

                spotlightZoom = 1 - ease(progress);
            }

            if (elapsed >= SPOTLIGHT_DURATION) {
                spotlightZoom = 0;
                elapsed = 0;

                if (slots.length > 1) {
                    startAngle = angle;
                    mode = "rotate";
                }
            }

        } else {

            const duration =
                ROTATION_DURATION / slots.length;

            const progress =
                Math.min(elapsed / duration, 1);

            const step = TAU / slots.length;

            angle =
                startAngle + step * ease(progress);

            if (progress >= 1) {
                angle = (startAngle + step) % TAU;

                spotlightSlot = getFrontSlot();

                elapsed = 0;
                spotlightZoom = 0;

                mode = "spotlight";
            }
        }

        draw();
    }

    frameId = requestAnimationFrame(animate);
}

motion.addEventListener("change", () => {
    spotlightZoom = 0;
    lastTime = null;
    draw();
});

const observer = new ResizeObserver(draw);

observer.observe(stage);

const unsubscribe =
    listenToProducts(renderProducts);

frameId = requestAnimationFrame(animate);

window.addEventListener("pagehide", event => {
    if (!event.persisted) {
        cancelAnimationFrame(frameId);
        observer.disconnect();

        if (typeof unsubscribe === "function") {
            unsubscribe();
        }
    }
});

window.addEventListener("dg:rerender", () => {
    slots.forEach(slot => { slot.el.alt = localizedField(slot.product.name) || "DG PRODUCTS"; });
});
