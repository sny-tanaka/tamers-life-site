(() => {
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
