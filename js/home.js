/* ============================================================
   home.js: index.html only
   - intro splash (first visit of a browser session only)
   - 3D hero: one product line-up image that floats and tilts,
     with a clickable hotspot over every jar
   ============================================================ */


/* ===== Dynamic Firestore Hero Showcase ===== */

let heroTimer = null;
let heroGeneration = 0;

function renderHeroShowcase() {
    const root = document.getElementById("hero-showcase");

    if (!root) return;

    clearTimeout(heroTimer);

    const generation = ++heroGeneration;

    const products = productsInventory
        .filter(p => p.main && p.image)
        .sort((a, b) =>
            Number(isProductAvailable(b)) -
            Number(isProductAvailable(a)) ||
            String(a.name?.en || "").localeCompare(
                String(b.name?.en || "")
            )
        );

    root.innerHTML = `
        <div class="hero-bg-shape" aria-hidden="true"></div>

        <div class="container hero-showcase-inner">

            <div class="hero-copy">
                <span class="hero-kicker">DG PRODUCTS</span>

                <h1 class="hero-title">
                    ${getTranslation("heroTitle", "Authentic Taste of Ceylon")}
                </h1>

                <p class="hero-sub">
                    ${getTranslation("heroSub", "")}
                </p>

                <div class="hero-cta-group">
                    <a href="shop.html" class="btn-primary hero-shop-btn">
                        <span>${getTranslation("heroShopAll", "Shop all products")}</span>
                        ${icon("arrow-right", 16)}
                    </a>

                    <a href="about.html" class="hero-ghost-btn">
                        ${getTranslation("navAbout", "About Us")}
                    </a>
                </div>
            </div>

            <div class="hero-stage hero-slider-stage">

                <div class="hero-glow" aria-hidden="true"></div>

                <div class="hero-slider-window">

                    <a id="hero-slide-link"
                       class="hero-slide-link"
                       href="shop.html">

                        <img id="hero-slide-image"
                             class="hero-slide-image"
                             alt=""
                             decoding="async"
                             fetchpriority="high">

                    </a>

                </div>

                <div class="hero-slider-shadow"
                     aria-hidden="true"></div>

                <div class="hero-slider-caption">

                    <div id="hero-slide-name"
                         class="hero-slide-name"></div>

                    <div id="hero-slide-status"
                         class="hero-slide-status"></div>

                </div>

                <div class="hero-slider-controls">

                    <button type="button"
                            id="hero-prev"
                            aria-label="${getTranslation("previousProduct")}">
                        &#10094;
                    </button>

                    <div id="hero-slider-dots"
                         class="hero-slider-dots"></div>

                    <button type="button"
                            id="hero-next"
                            aria-label="${getTranslation("nextProduct")}">
                        &#10095;
                    </button>

                    <button type="button"
                            id="hero-pause"
                            aria-label="${getTranslation("pauseAnimation")}">
                        &#10074;&#10074;
                    </button>

                </div>

            </div>

        </div>`;

    const stage = root.querySelector(".hero-slider-stage");
    const link = root.querySelector("#hero-slide-link");
    const image = root.querySelector("#hero-slide-image");
    const name = root.querySelector("#hero-slide-name");
    const status = root.querySelector("#hero-slide-status");
    const dots = root.querySelector("#hero-slider-dots");
    const controls = root.querySelector(".hero-slider-controls");
    const pauseButton = root.querySelector("#hero-pause");

    if (!products.length) {
        stage.hidden = true;
        return;
    }

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    let index = 0;
    let paused = reducedMotion;
    let transitionId = 0;

    function scheduleNext() {
        clearTimeout(heroTimer);

        if (paused || products.length < 2) return;

        heroTimer = setTimeout(() => {
            if (generation !== heroGeneration) return;

            showSlide(index + 1, true);
        }, 3000);
    }

    function updatePauseButton() {
        pauseButton.textContent = paused ? "\u25B6" : "\u275A\u275A";

        pauseButton.setAttribute(
            "aria-label",
            getTranslation(paused ? "playAnimation" : "pauseAnimation")
        );
    }

    function paintSlide(nextIndex) {
        index = (
            (nextIndex % products.length) +
            products.length
        ) % products.length;

        const product = products[index];

        const productName =
            product.name?.[currentLanguage] ||
            product.name?.en ||
            "DG PRODUCTS";

        link.href =
            "product.html?id=" +
            encodeURIComponent(product.id);

        link.setAttribute("aria-label", productName);

        image.alt = productName;

        image.onerror = () => {
            image.onerror = null;
            image.src = "images/logo.png";
        };

        image.src = cld(product.image, 900);

        name.textContent = productName;

        status.textContent =
            isProductComingSoon(product)
                ? comingSoonText()
                : "";

        status.hidden = !status.textContent;

        Array.from(dots.children).forEach((dot, i) => {
            dot.classList.toggle("active", i === index);
            dot.setAttribute(
                "aria-pressed",
                String(i === index)
            );
        });

        if (products.length > 1) {
            const next = products[
                (index + 1) % products.length
            ];

            const preload = new Image();
            preload.src = cld(next.image, 900);
        }
    }

    function showSlide(nextIndex, animate = false) {
        clearTimeout(heroTimer);

        const token = ++transitionId;

        link.getAnimations().forEach(a => a.cancel());

        if (!animate || reducedMotion || paused) {
            paintSlide(nextIndex);
            scheduleNext();
            return;
        }

        const exit = link.animate([
            { transform: "translateX(0)", opacity: 1 },
            { transform: "translateX(-110%)", opacity: 0 }
        ], {
            duration: 800,
            easing: "cubic-bezier(.55,0,.8,.45)",
            fill: "forwards"
        });

        exit.finished.then(() => {
            if (
                generation !== heroGeneration ||
                token !== transitionId
            ) return;

            exit.cancel();

            paintSlide(nextIndex);

            const enter = link.animate([
                { transform: "translateX(110%)", opacity: 0 },
                { transform: "translateX(0)", opacity: 1 }
            ], {
                duration: 800,
                easing: "cubic-bezier(.16,1,.3,1)"
            });

            enter.finished.then(() => {
                if (
                    generation === heroGeneration &&
                    token === transitionId
                ) scheduleNext();
            }).catch(() => {});

        }).catch(() => {});
    }

    products.forEach((product, i) => {
        const dot = document.createElement("button");

        dot.type = "button";
        dot.className = "hero-slider-dot";

        dot.setAttribute(
            "aria-label",
            product.name?.[currentLanguage] ||
            product.name?.en ||
            tf("productNumber", {n:i+1})
        );

        dot.addEventListener("click", () => {
            showSlide(i);
        });

        dots.appendChild(dot);
    });

    root.querySelector("#hero-prev")
        .addEventListener("click", () => {
            showSlide(index - 1);
        });

    root.querySelector("#hero-next")
        .addEventListener("click", () => {
            showSlide(index + 1);
        });

    pauseButton.addEventListener("click", () => {
        paused = !paused;

        ++transitionId;

        link.getAnimations().forEach(a => a.cancel());

        clearTimeout(heroTimer);

        updatePauseButton();

        if (!paused) scheduleNext();
    });

    controls.hidden = products.length < 2;

    updatePauseButton();

    paintSlide(0);

    scheduleNext();
}


/* Intro splash: shown once per browser session, not on every page */
function initSplash() {
  const splash = document.getElementById("intro-splash");
  if (!splash || document.documentElement.classList.contains("no-splash")) return;

  const dismiss = () => {
    if (splash.classList.contains("fade-out")) return;
    splash.classList.add("fade-out");
    try { sessionStorage.setItem("dg_splash_seen", "1"); } catch (e) {}
    setTimeout(() => { splash.style.display = "none"; }, 250);
  };
  document.getElementById("splash-skip-btn")?.addEventListener("click", dismiss);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) dismiss();
  else setTimeout(dismiss, 900);
}

/* Phones only: after a little scrolling, a floating "Shop" button slides up */
function initShopFab() {
  if (document.getElementById("shop-fab")) return;
  const fab = document.createElement("a");
  fab.id = "shop-fab";
  fab.className = "shop-fab";
  fab.href = "shop.html";
  document.body.appendChild(fab);

  const paint = () => { fab.innerHTML = `${icon("shopping-bag", 20)}<span>${getTranslation("heroShopAll", "Shop all products")}</span>`; };
  paint();
  window.addEventListener("dg:rerender", paint);

  let ticking = false;
  const update = () => {
    ticking = false;
    const footer = document.querySelector(".site-footer");
    const nearFooter = footer && footer.getBoundingClientRect().top < window.innerHeight - 40;
    fab.classList.toggle("show", window.scrollY > 260 && !nearFooter);
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update);
  update();
}

DG.ready(() => {
  initSplash();
  initShopFab();
  window.addEventListener("dg:rerender", renderHeroShowcase); renderHeroShowcase();
});

/* ============================================================
   Dynamic Home About Gallery
   ============================================================ */

let homeAboutUnsubscribe = null;

function renderHomeAboutGallery(content) {
    const gallery = document.getElementById(
        "home-about-gallery"
    );

    if (!gallery) return;

    const layout = gallery.closest(".about-grid");

    const photos = Array.isArray(content?.photos)
        ? content.photos
        : [];

    gallery.replaceChildren();

    function syncLayout() {
        const count = gallery.children.length;

        gallery.hidden = count === 0;
        gallery.dataset.count = String(count);

        layout?.classList.toggle(
            "about-no-photos",
            count === 0
        );
    }

    photos.slice(0, 3).forEach((url, index) => {
        const link = document.createElement("a");

        link.className = "about-gallery-item";
        link.href = "about.html";

        const alt =
            tf("galleryPhoto", {n:index+1});

        link.setAttribute("aria-label", alt);

        const image = document.createElement("img");

        image.alt = alt;
        image.loading = "lazy";
        image.decoding = "async";

        image.addEventListener("error", () => {
            link.remove();
            syncLayout();
        }, { once: true });

        link.appendChild(image);
        gallery.appendChild(link);

        image.src = cld(
            url,
            index === 0 ? 1200 : 800
        );
    });

    syncLayout();

    DGGalleryRotation(gallery, photos, 3);
}

async function initializeHomeAboutGallery() {
    renderHomeAboutGallery({ photos: [] });

    try {
        const { subscribeAboutContent } =
            await import("./firestore-about.js");

        if (homeAboutUnsubscribe) {
            homeAboutUnsubscribe();
        }

        homeAboutUnsubscribe = subscribeAboutContent(
            content => {
                renderHomeAboutGallery(content);
            },
            error => {
                console.error(
                    "Home About gallery load failed:",
                    error
                );
            }
        );

    } catch (error) {
        console.error(
            "Home About gallery initialization failed:",
            error
        );
    }
}

DG.ready(() => {
    initializeHomeAboutGallery();
});

window.addEventListener("dg:rerender", () => {
    document.querySelectorAll("#home-about-gallery .about-gallery-item").forEach((link, index) => {
        const alt = tf("galleryPhoto", {n:index+1});
        link.setAttribute("aria-label", alt);
        const img = link.querySelector("img");
        if (img) img.alt = alt;
    });
});
