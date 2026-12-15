import {
    getAboutContent,
    saveAboutContent
} from "./firestore-about.js";

import {
    uploadImage,
    validateImage
} from "./cloudinary-upload.js";

import { auth } from "./firebase-config.js";

const MAX_ITEMS = 100;
const $ = id => document.getElementById(id);

let photos = [];
let certificates = [];
let loaded = false;
let busy = false;
let dirty = false;
let sessionUid = "";
let generation = 0;
let authorized = () => false;

function canEdit() {
    return authorized()
        && auth.currentUser?.uid === sessionUid
        && loaded
        && !busy;
}

function status(message, error = false) {
    const element = $("about-upload-status");
    element.textContent = message;
    element.style.color = error ? "#b42318" : "#0a4023";
}

function progress(value, visible = true) {
    const percent = Math.round(value);

    $("about-upload-progress-wrap").hidden = !visible;
    $("about-upload-progress").value = percent;
    $("about-upload-percent").textContent = `${percent}%`;
}

function syncControls() {
    const enabled = canEdit();

    $("about-photo-files").disabled = !enabled;
    $("about-cert-files").disabled = !enabled;

    $("about-upload-photos").disabled =
        !enabled || !$("about-photo-files").files.length;

    $("about-upload-certs").disabled =
        !enabled || !$("about-cert-files").files.length;

    $("about-save-btn").disabled = !enabled || !dirty;

    document.querySelectorAll(
        "#about-photo-list button, " +
        "#about-cert-list button, " +
        "#about-cert-list input"
    ).forEach(element => {
        element.disabled = !enabled;
    });
}

function markChanged() {
    dirty = true;
    status("Unsaved changes. Click Save About Us Changes.");
    syncControls();
}

function createButton(label, className, handler) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.addEventListener("click", handler);

    return button;
}

function createPreview(url, label) {
    const preview = document.createElement("div");
    preview.className = "admin-about-preview";

    const image = document.createElement("img");
    image.src = url;
    image.alt = label;
    image.loading = "lazy";

    image.addEventListener("error", () => {
        preview.textContent = "Image unavailable";
    }, { once: true });

    preview.appendChild(image);

    return preview;
}

function chooseReplacement(type, index) {
    if (!canEdit()) return;

    const version = generation;
    const picker = document.createElement("input");

    picker.type = "file";
    picker.accept = "image/jpeg,image/png,image/webp";

    picker.addEventListener("change", () => {
        if (version !== generation || !canEdit()) return;

        const file = picker.files[0];

        if (file) {
            processUpload(type, [file], index);
        }
    }, { once: true });

    picker.click();
}

function renderCards() {
    const photoList = $("about-photo-list");
    const certList = $("about-cert-list");

    photoList.replaceChildren();
    certList.replaceChildren();

    $("about-photo-count").textContent =
        `${photos.length} photos`;

    $("about-cert-count").textContent =
        `${certificates.length} certificates`;

    photos.forEach((url, index) => {
        const card = document.createElement("div");
        card.className = "admin-about-photo-card";

        const label = document.createElement("strong");
        label.textContent = `Photo ${index + 1}`;

        const actions = document.createElement("div");
        actions.className = "admin-about-card-actions";

        actions.append(
            createButton(
                "Replace",
                "admin-about-primary",
                () => chooseReplacement("photos", index)
            ),
            createButton(
                "Remove",
                "admin-about-remove",
                () => {
                    if (!canEdit()) return;
                    photos.splice(index, 1);
                    markChanged();
                    renderCards();
                }
            )
        );

        card.append(
            createPreview(url, label.textContent),
            label,
            actions
        );

        photoList.appendChild(card);
    });

    certificates.forEach((item, index) => {
        const card = document.createElement("div");
        card.className = "admin-about-cert-card";

        const label = document.createElement("label");
        label.textContent = "Certificate Title";
        label.htmlFor = `about-cert-title-${index}`;

        const title = document.createElement("input");
        title.type = "text";
        title.id = label.htmlFor;
        title.className = "admin-about-title-input";
        title.placeholder = "Enter certificate title";
        title.maxLength = 150;
        title.value = item.title;

        title.addEventListener("input", () => {
            if (!canEdit()) return;

            certificates[index].title = title.value;
            markChanged();
        });

        const actions = document.createElement("div");
        actions.className = "admin-about-card-actions";

        actions.append(
            createButton(
                "Replace",
                "admin-about-primary",
                () => chooseReplacement("certificates", index)
            ),
            createButton(
                "Remove",
                "admin-about-remove",
                () => {
                    if (!canEdit()) return;
                    certificates.splice(index, 1);
                    markChanged();
                    renderCards();
                }
            )
        );

        card.append(
            createPreview(
                item.url,
                item.title || `Certificate ${index + 1}`
            ),
            label,
            title,
            actions
        );

        certList.appendChild(card);
    });

    syncControls();
}

function validUrl(url) {
    return typeof url === "string"
        && url.length <= 2048
        && /^https:\/\/res\.cloudinary\.com\/s5fbg7fh\/image\/upload\/[A-Za-z0-9_./,%=-]+$/.test(url);
}

function sameSession(version) {
    return generation === version
        && authorized()
        && auth.currentUser?.uid === sessionUid;
}

async function processUpload(type, files, replaceIndex = -1) {
    if (!canEdit() || !files.length) return;

    const target = type === "photos"
        ? photos
        : certificates;

    if (replaceIndex < 0 &&
        target.length + files.length > MAX_ITEMS) {

        status(
            `Maximum ${MAX_ITEMS} items per section.`,
            true
        );
        return;
    }

    try {
        files.forEach(validateImage);
    } catch (error) {
        status(error.message, true);
        return;
    }

    const version = generation;
    const results = [];

    busy = true;
    syncControls();
    progress(0);

    try {
        for (let i = 0; i < files.length; i++) {
            if (!sameSession(version)) return;

            const result = await uploadImage(
                files[i],
                percent => {
                    if (!sameSession(version)) return;

                    progress(
                        ((i + percent / 100) / files.length) * 100
                    );

                    status(
                        `Uploading ${i + 1} of ${files.length}...`
                    );
                }
            );

            if (!sameSession(version)) return;

            if (!validUrl(result.url)) {
                throw new Error("Invalid uploaded image URL.");
            }

            results.push(result.url);
        }

        if (!sameSession(version)) return;

        if (type === "photos") {
            if (replaceIndex >= 0) {
                photos[replaceIndex] = results[0];
            } else {
                photos.push(...results);
            }

            photos = [...new Set(photos)];
        } else {
            if (replaceIndex >= 0) {
                certificates[replaceIndex].url = results[0];
            } else {
                results.forEach(url => {
                    certificates.push({
                        title: "",
                        url
                    });
                });
            }
        }

        dirty = true;

        $("about-photo-files").value = "";
        $("about-cert-files").value = "";

        progress(100);

        status(
            "Upload successful. Edit certificate titles if needed, then save."
        );

    } catch (error) {
        if (sameSession(version)) {
            status(
                error.message || "Upload failed.",
                true
            );
        }
    } finally {
        if (generation === version) {
            busy = false;
            progress(0, false);
            renderCards();
        }
    }
}

async function saveChanges() {
    if (!canEdit() || !dirty) return;

    if (photos.length > MAX_ITEMS ||
        certificates.length > MAX_ITEMS) {

        status("Too many images.", true);
        return;
    }

    if (certificates.some(item =>
        !item.title.trim() ||
        item.title.trim().length > 150
    )) {
        status(
            "Please enter a title for every certificate.",
            true
        );
        return;
    }

    const version = generation;

    busy = true;
    syncControls();

    status("Saving About Us changes...");

    try {
        await saveAboutContent({
            photos: [...photos],
            certificates: certificates.map(item => ({
                title: item.title.trim(),
                url: item.url
            }))
        });

        if (!sameSession(version)) return;

        dirty = false;

        status("About Us changes saved successfully.");

    } catch (error) {
        if (sameSession(version)) {
            status(
                error.message || "Could not save changes.",
                true
            );
        }
    } finally {
        if (generation === version) {
            busy = false;
            syncControls();
        }
    }
}

export function resetAboutManager() {
    generation++;

    photos = [];
    certificates = [];

    loaded = false;
    busy = false;
    dirty = false;
    sessionUid = "";

    $("about-photo-files").value = "";
    $("about-cert-files").value = "";

    progress(0, false);
    status("");
    renderCards();
}

export async function openAboutManager(checkAuthorization) {
    authorized = checkAuthorization;

    if (!authorized() || !auth.currentUser) return;

    const uid = auth.currentUser.uid;

    if (sessionUid !== uid) {
        resetAboutManager();
        sessionUid = uid;
    }

    if (loaded || busy) {
        syncControls();
        return;
    }

    const version = generation;

    busy = true;
    syncControls();
    status("Loading About Us content...");

    try {
        const content = await getAboutContent();

        if (!sameSession(version)) return;

        photos = content.photos;
        certificates = content.certificates;

        loaded = true;
        dirty = false;

        status("");

    } catch (error) {
        if (sameSession(version)) {
            status(
                "Could not load About Us content. Reopen this tab to retry.",
                true
            );
        }
    } finally {
        if (generation === version) {
            busy = false;
            renderCards();
        }
    }
}

$("about-photo-files").addEventListener(
    "change", syncControls
);

$("about-cert-files").addEventListener(
    "change", syncControls
);

$("about-upload-photos").addEventListener("click", () => {
    processUpload(
        "photos",
        Array.from($("about-photo-files").files)
    );
});

$("about-upload-certs").addEventListener("click", () => {
    processUpload(
        "certificates",
        Array.from($("about-cert-files").files)
    );
});

$("about-save-btn").addEventListener(
    "click", saveChanges
);

renderCards();