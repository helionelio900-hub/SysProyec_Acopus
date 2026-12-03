(() => {
  "use strict";

  const slides = [
    "01_portada.html",
    "02_problema_solucion.html",
    "03_aspecto1_modelo_relacional.html",
    "04_aspecto2_procedimientos_funciones.html",
    "05_aspecto3_tablespaces_storage.html",
    "06_aspecto3_particionamiento.html",
    "07_aspecto4_continuidad_backups.html",
    "08_despedida.html"
  ];

  const frame = document.getElementById("slideFrame");
  const previousButton = document.getElementById("previousSlide");
  const nextButton = document.getElementById("nextSlide");

  const requestedSlide = Number.parseInt(location.hash.replace("#", ""), 10);
  let current = Number.isInteger(requestedSlide)
    ? Math.min(Math.max(requestedSlide - 1, 0), slides.length - 1)
    : 0;

  function updateControls() {
    previousButton.disabled = current === 0;
    nextButton.disabled = current === slides.length - 1;
  }

  // ==========================================
  // SISTEMA DE ZOOM LIGHTBOX HD
  // ==========================================
  const zoomModal = document.getElementById("zoomModal");
  const zoomBackdrop = document.getElementById("zoomBackdrop");
  const zoomCloseBtn = document.getElementById("zoomCloseBtn");
  const zoomInBtn = document.getElementById("zoomInBtn");
  const zoomOutBtn = document.getElementById("zoomOutBtn");
  const zoomResetBtn = document.getElementById("zoomResetBtn");
  const zoomImage = document.getElementById("zoomImage");
  const zoomTitle = document.getElementById("zoomTitle");
  const zoomViewport = document.getElementById("zoomViewport");
  const zoomLevelText = document.getElementById("zoomLevelText");

  let zoomScale = 1.0;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let isZoomOpen = false;

  function updateZoomTransform() {
    if (!zoomImage) return;
    zoomImage.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomScale})`;
    if (zoomLevelText) {
      zoomLevelText.textContent = `${Math.round(zoomScale * 100)}%`;
    }
  }

  function setZoom(newScale) {
    zoomScale = Math.min(Math.max(newScale, 0.4), 4.5);
    updateZoomTransform();
  }

  function resetZoom() {
    zoomScale = 1.0;
    panX = 0;
    panY = 0;
    updateZoomTransform();
  }

  function openZoomModal(src, title) {
    if (!zoomModal || !zoomImage) return;
    zoomImage.src = src;
    if (zoomTitle) {
      zoomTitle.textContent = title || "Diagrama en Alta Definición";
    }
    resetZoom();
    zoomModal.classList.add("active");
    zoomModal.setAttribute("aria-hidden", "false");
    isZoomOpen = true;
  }

  function closeZoomModal() {
    if (!zoomModal) return;
    zoomModal.classList.remove("active");
    zoomModal.setAttribute("aria-hidden", "true");
    isZoomOpen = false;
  }

  if (zoomCloseBtn) zoomCloseBtn.addEventListener("click", closeZoomModal);
  if (zoomBackdrop) zoomBackdrop.addEventListener("click", closeZoomModal);
  if (zoomInBtn) zoomInBtn.addEventListener("click", () => setZoom(zoomScale + 0.3));
  if (zoomOutBtn) zoomOutBtn.addEventListener("click", () => setZoom(zoomScale - 0.3));
  if (zoomResetBtn) zoomResetBtn.addEventListener("click", resetZoom);

  if (zoomViewport) {
    zoomViewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      setZoom(zoomScale + delta);
    }, { passive: false });

    zoomViewport.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      isDragging = true;
      dragStartX = e.clientX - panX;
      dragStartY = e.clientY - panY;
      zoomViewport.classList.add("is-dragging");
    });

    window.addEventListener("mousemove", (e) => {
      if (!isDragging || !isZoomOpen) return;
      panX = e.clientX - dragStartX;
      panY = e.clientY - dragStartY;
      updateZoomTransform();
    });

    window.addEventListener("mouseup", () => {
      if (!isDragging) return;
      isDragging = false;
      if (zoomViewport) zoomViewport.classList.remove("is-dragging");
    });

    if (zoomImage) {
      zoomImage.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        if (zoomScale > 1.2) {
          resetZoom();
        } else {
          setZoom(2.2);
        }
      });
    }
  }

  window.openZoomModal = openZoomModal;
  window.closeZoomModal = closeZoomModal;

  window.addEventListener("message", (event) => {
    if (event.data && event.data.type === "OPEN_ZOOM") {
      openZoomModal(event.data.src, event.data.title);
    } else if (event.data && event.data.type === "SLIDE_KEYDOWN") {
      handleKeydown({ key: event.data.key, preventDefault: () => {} });
    } else if (event.data && event.data.type === "GOTO_SLIDE") {
      showSlide(event.data.index);
    }
  });

  function connectSlideNavigation() {
    try {
      const slideWindow = frame.contentWindow;
      const slideDocument = frame.contentDocument;

      if (!slideWindow || !slideDocument) return;

      slideWindow.addEventListener("keydown", handleKeydown);

      // Clics en imágenes dentro de la lámina para zoom
      slideDocument.querySelectorAll(".image-wrapper img, .evidence-box img, img[data-zoom]").forEach((img) => {
        img.style.cursor = "zoom-in";
        img.addEventListener("click", (e) => {
          e.stopPropagation();
          const src = img.getAttribute("data-zoom") || img.src;
          const title = img.getAttribute("alt") || img.closest(".image-wrapper, .evidence-box")?.querySelector(".evidence-badge span, .image-badge span")?.textContent || "Diagrama en Alta Definición";
          openZoomModal(src, title);
        });
      });
    } catch {
      // Ignorar restricciones cross-origin si existieran
    }
  }

  function showSlide(index) {
    const nextIndex = Math.min(Math.max(index, 0), slides.length - 1);
    current = nextIndex;
    frame.src = `${slides[current]}?v=${Date.now()}`;
    history.replaceState(null, "", `#${current + 1}`);
    updateControls();
  }

  function step(amount) {
    showSlide(current + amount);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      return;
    }
    document.exitFullscreen().catch(() => {});
  }

  function handleKeydown(event) {
    if (isZoomOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeZoomModal();
      } else if (event.key === "+" || event.key === "=") {
        setZoom(zoomScale + 0.3);
      } else if (event.key === "-") {
        setZoom(zoomScale - 0.3);
      } else if (event.key === "0") {
        resetZoom();
      }
      return;
    }

    if (event.key === "ArrowRight" || event.key === "PageDown" || event.key === " ") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      showSlide(0);
    } else if (event.key === "End") {
      event.preventDefault();
      showSlide(slides.length - 1);
    } else if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      toggleFullscreen();
    }
  }

  previousButton.addEventListener("click", () => step(-1));
  nextButton.addEventListener("click", () => step(1));
  window.addEventListener("keydown", handleKeydown);
  frame.addEventListener("load", connectSlideNavigation);

  window.addEventListener("hashchange", () => {
    const parsed = Number.parseInt(location.hash.replace("#", ""), 10);
    if (Number.isInteger(parsed)) {
      showSlide(parsed - 1);
    }
  });

  showSlide(current);
})();
