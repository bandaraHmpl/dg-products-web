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
    const gallery = document.getElementById(
        "about-photo-gallery"
    );

    if (!gallery) return;

    gallery.replaceChildren();

    const photos = aboutPublicContent.photos;

    gallery.hidden = photos.length === 0;

    gallery.closest(".about-grid")?.classList.toggle(
        "about-no-photos",
        photos.length === 0
    );

    photos.forEach((url, index) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "about-gallery-item";

        const alt = `DG PRODUCTS - Business Photo ${index + 1}`;

        button.setAttribute("aria-label", alt);

        const image = createAboutImage(
            url,
            alt,
            index === 0 ? 1200 : 800
        );

        image.addEventListener("error", () => {
            button.remove();

            if (!gallery.children.length) {
                gallery.hidden = true;

                gallery.closest(".about-grid")?.classList.add(
                    "about-no-photos"
                );
            }
        }, { once: true });

        button.appendChild(image);

        button.addEventListener("click", () => {
            openAboutLightbox(url, alt, button);
        });

        gallery.appendChild(button);
    });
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
        const title = item.title || `Certificate ${index + 1}`;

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
});