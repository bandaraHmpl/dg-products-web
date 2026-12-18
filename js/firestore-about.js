import { db } from "./firebase-config.js";

import {
    doc,
    getDoc,
    setDoc,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const aboutRef = doc(db, "siteContent", "about");

function validImageUrl(value) {
    return typeof value === "string"
        && value.length <= 2048
        && /^https:\/\/res\.cloudinary\.com\/s5fbg7fh\/image\/upload\/[A-Za-z0-9_./,%=-]+$/.test(value);
}

// Ignore version / delivery transformations when identifying the same asset.
function galleryPhotoIdentity(url) {
    const path = new URL(url).pathname.split("/image/upload/")[1] || "";
    const version = path.match(/(?:^|\/)v\d+\/(.+)$/);
    return (version ? version[1] : path).replace(/\.(?:jpe?g|png|webp|avif)$/i, "");
}

function normalizeTitle(value) {
    return typeof value === "string"
        ? value.trim().slice(0, 150)
        : "";
}

function normalizeAboutContent(data = {}) {
    const photos = Array.isArray(data.photos)
        ? [...new Map(data.photos.filter(validImageUrl).map(url => [galleryPhotoIdentity(url), url])).values()]
        : [];

    let certificates = [];

    if (Array.isArray(data.certificates)) {
        certificates = data.certificates
            .filter(item =>
                item &&
                typeof item === "object" &&
                validImageUrl(item.url)
            )
            .map(item => ({
                title: normalizeTitle(item.title),
                url: item.url
            }));
    } else if (data.certificates &&
               typeof data.certificates === "object") {

        if (validImageUrl(data.certificates.registration)) {
            certificates.push({
                title: "Business Registration",
                url: data.certificates.registration
            });
        }

        if (validImageUrl(data.certificates.business)) {
            certificates.push({
                title: "Business Certificate",
                url: data.certificates.business
            });
        }
    }

    const seen = new Set();

    certificates = certificates.filter(item => {
        if (seen.has(item.url)) return false;

        seen.add(item.url);
        return true;
    });

    return {
        photos,
        certificates
    };
}

export async function getAboutContent() {
    const snapshot = await getDoc(aboutRef);

    return normalizeAboutContent(
        snapshot.exists() ? snapshot.data() : {}
    );
}

export async function saveAboutContent(content) {
    if (!content ||
        !Array.isArray(content.photos) ||
        !Array.isArray(content.certificates)) {
        throw new Error("Invalid About Us content.");
    }

    if (content.photos.some(url => !validImageUrl(url))) {
        throw new Error("Invalid business photo URL.");
    }

    if (content.certificates.some(item =>
        !item ||
        !validImageUrl(item.url) ||
        typeof item.title !== "string" ||
        !item.title.trim() ||
        item.title.trim().length > 150
    )) {
        throw new Error(
            "Every certificate requires a valid image and title."
        );
    }

    const normalized = normalizeAboutContent(content);

    await setDoc(aboutRef, {
        ...normalized,
        updatedAt: serverTimestamp()
    });
}

export function subscribeAboutContent(onData, onError) {
    return onSnapshot(
        aboutRef,
        snapshot => {
            onData(
                normalizeAboutContent(
                    snapshot.exists() ? snapshot.data() : {}
                )
            );
        },
        error => {
            console.error(
                "About content listener failed:",
                error
            );

            if (typeof onError === "function") {
                onError(error);
            }
        }
    );
}