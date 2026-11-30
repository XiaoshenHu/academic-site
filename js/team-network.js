(() => {
    const network = document.getElementById("team-network");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!network || reduceMotion.matches || typeof window.particlesJS !== "function") {
        return;
    }

    window.particlesJS(network.id, {
        particles: {
            number: { value: 28 },
            color: { value: "#347e70" },
            opacity: { value: 0.38 },
            size: { value: 2, random: true },
            line_linked: { enable: true, distance: 118, color: "#347e70", opacity: 0.28, width: 1 },
            move: { enable: true, speed: 0.7 },
        },
        interactivity: {
            events: { onhover: { enable: false }, onclick: { enable: false }, resize: true },
        },
        retina_detect: true,
    });

    const animation = window.pJSDom.at(-1)?.pJS;
    if (animation) {
        const stop = () => {
            animation.particles.move.enable = false;
        };
        reduceMotion.addEventListener("change", (event) => {
            if (event.matches) {
                stop();
            }
        });
        window.setTimeout(stop, 4000);
    }
})();
