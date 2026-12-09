(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion && "IntersectionObserver" in window) {
    document.documentElement.classList.add("has-motion");
    const revealTargets = document.querySelectorAll(
      ".section-heading, .pillar-card, .day-step, .shot-button, .season-card, .demo-panel, .test-guide, .device-item, .store-card",
    );
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -36px 0px" });

    revealTargets.forEach((target, index) => {
      target.classList.add("scroll-reveal");
      target.style.setProperty("--reveal-delay", `${Math.min(index % 4, 3) * 90}ms`);
      observer.observe(target);
    });
  }

  const links = window.TAMERS_STORE_LINKS || {};
  document.querySelectorAll("[data-destination]").forEach((button) => {
    const url = links[button.dataset.destination];
    if (!url || !/^https:\/\//i.test(url)) return;
    const anchor = document.createElement("a");
    anchor.className = button.className;
    anchor.href = url;
    anchor.innerHTML = button.innerHTML;
    button.replaceWith(anchor);
  });

  const dialog = document.querySelector("#shot-viewer");
  if (!dialog) return;
  const image = dialog.querySelector("img");
  const caption = dialog.querySelector(".viewer-caption");
  const closeButton = dialog.querySelector("[data-viewer-close]");

  document.querySelectorAll("[data-shot]").forEach((button) => {
    button.addEventListener("click", () => {
      image.src = button.dataset.full;
      image.alt = button.dataset.alt;
      caption.textContent = button.dataset.caption;
      dialog.showModal();
      closeButton.focus();
    });
  });
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    image.removeAttribute("src");
  });
})();
