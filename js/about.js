/* ============================================================
   DG PRODUCTS - Dynamic Public About Us Gallery
   ============================================================ */

let aboutPublicContent = {
    photos: [],
    certificates: []
};

let aboutUnsubscribe = null;
let activeAboutLightbox = null;

function openAboutLightbox(src, alt, trigger) {
    if (activeAboutLightbox) {
        activeAboutLightbox.close();
    }

    const dialog = document.createElement("dialog");

    dialog.className = "cert-lightbox about-image-lightbox";
    dialog.setAttribute("aria-label", alt);

    const closeButton = document.createElement("button");

    closeButton.type = "button";
    closeButton.className = "cert-lightbox-close";
    closeButton.setAttribute(
        "aria-label",
        getTranslation("certClose") || "Close"
    );

    closeButton.innerHTML = icon("x", 22);

    const image = document.createElement("img");

    image.src = src;
    image.alt = alt;

    dialog.append(closeButton, image);

    const previousOverflow = document.body.style.overflow;

    closeButton.addEventListener("click", () => {
        dialog.close();
    });

    dialog.addEventListener("click", event => {
        if (event.target === dialog) {
            dialog.close();
        }
    });

    dialog.addEventListener("close", () => {
        dialog.remove();

        document.body.style.overflow = previousOverflow;

        activeAboutLightbox = null;

        if (trigger?.isConnected) {
            trigger.focus();
        }
    }, { once: true });

    document.body.appendChild(dialog);

    activeAboutLightbox = dialog;

    dialog.showModal();

    document.body.style.overflow = "hidden";

    closeButton.focus();
}

function createAboutImage(url, alt, width) {
    const image = document.createElement("img");

    image.alt = alt;
    image.loading = "lazy";
    image.decoding = "async";
    image.src = cld(url, width);

    return image;
}

function renderBusinessPhotos() {
    const gallery = document.getElementById("about-photo-gallery");
    const heritage = document.getElementById("about-heritage-gallery");
    const section = document.getElementById("about-heritage-section");

    if (!gallery || !heritage || !section) return;

    gallery.replaceChildren();
    heritage.replaceChildren();

    const photos = aboutPublicContent.photos;

    function updateVisibility() {
        gallery.hidden = gallery.children.length === 0;
        section.hidden = heritage.children.length === 0;

        gallery.dataset.count = gallery.children.length;

        gallery.closest(".about-grid")?.classList.toggle(
            "about-no-photos",
            gallery.hidden
        );
    }

    photos.slice(0, 8).forEach((url, index) => {
        const target = index < 3 ? gallery : heritage;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "about-gallery-item";

        const alt = tf("galleryPhoto", {n:index+1});
        button.setAttribute("aria-label", alt);

        const image = createAboutImage(
            url,
            alt,
            index === 0 ? 1200 : 800
        );

        image.addEventListener("error", () => {
            button.remove();
            updateVisibility();
        }, { once: true });

        button.appendChild(image);

        button.addEventListener("click", () => {
            openAboutLightbox(
                button.dataset.galleryUrl || url,
                button.getAttribute("aria-label") || alt,
                button
            );
        });

        target.appendChild(button);
    });

    updateVisibility();

    DGGalleryRotation(
        gallery,
        photos,
        8,
        null,
        heritage
    );
}

function renderPublicCertificates() {
    const section = document.getElementById(
        "about-cert-section"
    );

    const grid = document.getElementById("cert-grid");

    if (!section || !grid) return;

    grid.replaceChildren();

    const certificates = aboutPublicContent.certificates;

    section.hidden = certificates.length === 0;

    certificates.forEach((item, index) => {
        const title = localizedCertificateTitle(item.title, index);

        const card = document.createElement("figure");

        card.className = "cert-card";

        const button = document.createElement("button");

        button.type = "button";
        button.className = "cert-frame has-image";
        button.setAttribute("aria-label", title);

        const image = createAboutImage(
            item.url,
            title,
            1000
        );

        image.addEventListener("error", () => {
            card.remove();

            if (!grid.children.length) {
                section.hidden = true;
            }
        }, { once: true });

        button.appendChild(image);

        button.addEventListener("click", () => {
            openAboutLightbox(
                item.url,
                title,
                button
            );
        });

        const caption = document.createElement("figcaption");

        const heading = document.createElement("h3");

        heading.className = "cert-title";
        heading.textContent = title;

        caption.appendChild(heading);

        card.append(button, caption);

        grid.appendChild(card);
    });
}

function renderPublicAboutContent() {
    renderBusinessPhotos();
    renderPublicCertificates();
}

async function initializePublicAbout() {
    try {
        const { subscribeAboutContent } =
            await import("./firestore-about.js");

        if (aboutUnsubscribe) {
            aboutUnsubscribe();
        }

        aboutUnsubscribe = subscribeAboutContent(
            content => {
                aboutPublicContent = content;

                renderPublicAboutContent();
            },
            error => {
                console.error(
                    "Could not load About Us images:",
                    error
                );
            }
        );

    } catch (error) {
        console.error(
            "About Us initialization failed:",
            error
        );
    }
}

DG.ready(() => {
    renderPublicAboutContent();

    initializePublicAbout();
    let lastLanguage = currentLanguage;
    window.addEventListener("dg:rerender", () => {
        if (lastLanguage !== currentLanguage) {
            lastLanguage = currentLanguage;
            if (activeAboutLightbox?.open) activeAboutLightbox.close();
            renderPublicAboutContent();
        }
    });
});
