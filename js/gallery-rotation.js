(() => {
    const engines = new WeakMap();

    window.DGGalleryRotation = function (
        root, photos, slots, onChange, secondary = null
    ) {
        if (!root) return;

        const previous = engines.get(root);

        if (previous) {
            previous.active = false;
            clearInterval(previous.timer);
            previous.control?.remove();
        }

        function photoKey(url) {
    try {
        const parsed = new URL(url, location.href);
        return parsed.origin + parsed.pathname;
    } catch {
        return String(url).split("?")[0];
    }
}

const pool = [...new Map(
    photos.map(url => [photoKey(url), url])
).values()];

        const cards = [
            ...root.querySelectorAll(".about-gallery-item"),
            ...(secondary
                ? secondary.querySelectorAll(".about-gallery-item")
                : [])
        ].slice(0, slots);

        const state = {
            active: true,
            busy: false,
            paused: false,
            timer: null,
            control: null
        };

        engines.set(root, state);

        cards.forEach((card, index) => {
            card.dataset.galleryUrl = pool[index];
            card.classList.add("dg-rotating-photo");
        });

        if (!cards.length || pool.length <= cards.length) return;

        const reducedMotion = matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        const history = cards.map((card, index) =>
            new Map([[pool[index], 1]])
        );

        let cursor = 0;

        function isVisible(card) {
            const rect = card.getBoundingClientRect();

            return rect.bottom > 0 &&
                rect.top < innerHeight &&
                rect.right > 0 &&
                rect.left < innerWidth;
        }

        function isPaused() {
            return !state.active ||
                state.paused ||
                document.hidden ||
                reducedMotion.matches ||
                document.querySelector("dialog[open]") ||
                root.matches(":hover, :focus-within") ||
                secondary?.matches(":hover, :focus-within");
        }

        async function tick() {


            if (isPaused() || state.busy) return;

            const available = cards
                .map((card, index) => ({card, index}))
                .filter(item =>
                    item.card.isConnected &&
                    isVisible(item.card)
                );

            if (!available.length) return;

            const alternatives = available.filter(
                item => item.index !== state.lastSlot
            );

            const choices = alternatives.length
                ? alternatives
                : available;

            const index = choices[
                Math.floor(Math.random() * choices.length)
            ].index;

            state.lastSlot = index;
            const card = cards[index];
            const oldImage = card.querySelector("img");

            if (!oldImage) return;

            const visibleUrls = new Set(
                cards.filter(c => c.isConnected)
                    .map(c => photoKey(c.dataset.galleryUrl))
            );

            const candidates = pool
                .filter(url => !visibleUrls.has(photoKey(url)))
                .sort((a, b) =>
                    (history[index].get(a) || 0) -
                    (history[index].get(b) || 0)
                );

            const minimum = candidates.length
    ? (history[index].get(candidates[0]) || 0)
    : 0;

const randomPool = candidates.filter(
    url => (history[index].get(url) || 0) === minimum
);

const url = randomPool[
    Math.floor(Math.random() * randomPool.length)
];

            if (!url) return;

            state.busy = true;

            const incoming = new Image();
            incoming.alt = oldImage.alt;
            incoming.decoding = "async";

            let timeout;

            try {
                incoming.src = cld(
                    url, index === 0 ? 1200 : 800
                );

                await Promise.race([
                    incoming.decode(),
                    new Promise((_, reject) => {
                        timeout = setTimeout(
                            () => reject(new Error("Image timeout")),
                            8000
                        );
                    })
                ]);

                if (isPaused() || !card.isConnected ||
                    !isVisible(card)) return;

                incoming.className = "dg-gallery-incoming";
                incoming.setAttribute("aria-hidden", "true");

                card.appendChild(incoming);

                const fade = incoming.animate(
                    [{ opacity: 0 }, { opacity: 1 }],
                    {
                        duration: 800,
                        easing: "ease-in-out",
                        fill: "forwards"
                    }
                );

                await fade.finished;

                if (isPaused() || !card.isConnected) return;

                oldImage.replaceWith(incoming);

                incoming.classList.remove("dg-gallery-incoming");
                incoming.removeAttribute("aria-hidden");

                fade.cancel();

                card.dataset.galleryUrl = url;

                history[index].set(
                    url,
                    (history[index].get(url) || 0) + 1
                );

                onChange?.(card, url, index);

            } catch (error) {
                history[index].set(
                    url,
                    (history[index].get(url) || 0) + 1
                );

                console.warn("Gallery photo skipped:", error);

            } finally {
                clearTimeout(timeout);

                if (incoming.classList.contains(
                    "dg-gallery-incoming"
                )) {
                    incoming.remove();
                }

                state.busy = false;
            }
        }

        state.timer = setInterval(tick, 2000);
    };
})();