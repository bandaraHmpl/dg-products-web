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

        const pool = [...new Set(photos)];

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

        const control = document.createElement("button");
        control.type = "button";
        control.className = "dg-gallery-pause";

        function updateControl() {
            const lang = document.documentElement.lang;
            const labels = {
                en: ["Pause photos", "Play photos"],
                si: ["\u0DA1\u0DCF\u0DBA\u0DCF\u0DBB\u0DD6\u0DB4 \u0DB1\u0DC0\u0DAD\u0DB1\u0DCA\u0DB1", "\u0DA1\u0DCF\u0DBA\u0DCF\u0DBB\u0DD6\u0DB4 \u0DB0\u0DC0\u0DB1\u0DCA\u0DB1"],
                ta: ["\u0BAA\u0B9F\u0B99\u0BCD\u0B95\u0BB3\u0BC8 \u0BA8\u0BBF\u0BB1\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1", "\u0BAA\u0B9F\u0B99\u0BCD\u0B95\u0BB3\u0BC8 \u0B87\u0BAF\u0B95\u0BCD\u0B95\u0BC1"]
            };

            const label = (labels[lang] || labels.en)[
                state.paused ? 1 : 0
            ];

            control.textContent = state.paused ? "\u25B6" : "\u275A\u275A";
            control.title = label;
            control.setAttribute("aria-label", label);
        }

        control.addEventListener("click", () => {
            state.paused = !state.paused;
            updateControl();
        });

        updateControl();
        root.parentElement.appendChild(control);
        state.control = control;

        async function tick() {
            updateControl();

            if (isPaused() || state.busy) return;

            let index = -1;

            for (let i = 0; i < cards.length; i++) {
                const candidate = (cursor + i) % cards.length;

                if (cards[candidate].isConnected &&
                    isVisible(cards[candidate])) {
                    index = candidate;
                    break;
                }
            }

            if (index < 0) return;

            cursor = (index + 1) % cards.length;

            const card = cards[index];
            const oldImage = card.querySelector("img");

            if (!oldImage) return;

            const visibleUrls = new Set(
                cards.filter(c => c.isConnected)
                    .map(c => c.dataset.galleryUrl)
            );

            const candidates = pool
                .filter(url => !visibleUrls.has(url))
                .sort((a, b) =>
                    (history[index].get(a) || 0) -
                    (history[index].get(b) || 0)
                );

            const url = candidates[0];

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