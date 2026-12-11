(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion && "IntersectionObserver" in window) {
    document.documentElement.classList.add("has-motion");
    const revealTargets = document.querySelectorAll(
      ".section-heading, .fact-strip, .trailer-frame, .feature, .day-stop, .gallery-grid, .compare, .demo-panel, .test-guide, .device-list, .language-facts, .store-grid",
    );
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" });

    revealTargets.forEach((target) => {
      target.classList.add("scroll-reveal");
      if (target.matches(".day-stop")) {
        const order = Array.prototype.indexOf.call(target.parentElement.children, target);
        target.style.setProperty("--reveal-delay", `${order * 140}ms`);
      }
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

  // トレイラー。押されるまで動画は読み込まない。押したら音つきで再生する。
  document.querySelectorAll("[data-trailer]").forEach((frame) => {
    const button = frame.querySelector(".trailer-play");
    const poster = frame.querySelector(".trailer-poster");
    const note = frame.parentElement.querySelector(".trailer-note");
    if (!button || !frame.dataset.src) return;
    button.addEventListener("click", () => {
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "auto";
      if (frame.dataset.label) video.setAttribute("aria-label", frame.dataset.label);
      if (poster) video.poster = poster.currentSrc || poster.src;
      video.addEventListener("error", () => {
        video.remove();
        button.hidden = false;
        frame.classList.remove("is-playing");
        if (note && frame.dataset.error) note.textContent = frame.dataset.error;
      }, { once: true });
      video.src = frame.dataset.src;
      button.hidden = true;
      frame.classList.add("is-playing");
      frame.append(video);
      const started = video.play();
      if (started && typeof started.catch === "function") started.catch(() => {});
      video.focus({ preventScroll: true });
    });
  });

  // 灰色の村と春の村の見比べ。つまみの位置を --pos に入れる。
  document.querySelectorAll("[data-compare]").forEach((compare) => {
    const range = compare.querySelector(".compare-range");
    if (!range) return;
    let dragging = false;
    const setPosition = (percent) => {
      const clamped = Math.min(100, Math.max(0, percent));
      compare.style.setProperty("--pos", `${clamped}%`);
      return clamped;
    };
    const fromPointer = (event) => {
      const box = compare.getBoundingClientRect();
      if (!box.width) return;
      range.value = String(setPosition(((event.clientX - box.left) / box.width) * 100));
    };
    range.addEventListener("input", () => {
      if (!dragging) setPosition(Number(range.value));
    });
    range.addEventListener("pointerdown", (event) => {
      dragging = true;
      fromPointer(event);
    });
    range.addEventListener("pointermove", (event) => {
      if (dragging) fromPointer(event);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => {
      range.addEventListener(type, () => {
        dragging = false;
      });
    });
    setPosition(Number(range.value));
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
