(() => {
  "use strict";

  const slides = [
    "01_portada.html",
    "02_problema_stakeholders.html",
    "03_solucion_bpmn.html",
    "04_modelo_dominio_ddd.html",
    "05_uml_clases_agregado.html",
    "06_uml_actividades_carriles.html",
    "07_uml_secuencia_estados.html",
    "08_c4_contexto_contenedores.html",
    "09_c4_componentes_despliegue.html",
    "10_patrones_diseno_miro.html",
    "11_adrs_decisiones.html",
    "12_trazabilidad_pruebas.html",
    "13_despedida.html"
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
    zoomScale = Math.min(Math.max(newScale, 0.6), 4.5);
    if (zoomScale <= 1.0) {
      panX = 0;
      panY = 0;
    }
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

  // Eventos de controles de Zoom
  if (zoomCloseBtn) zoomCloseBtn.addEventListener("click", closeZoomModal);
  if (zoomBackdrop) zoomBackdrop.addEventListener("click", closeZoomModal);
  if (zoomInBtn) zoomInBtn.addEventListener("click", () => setZoom(zoomScale + 0.3));
  if (zoomOutBtn) zoomOutBtn.addEventListener("click", () => setZoom(zoomScale - 0.3));
  if (zoomResetBtn) zoomResetBtn.addEventListener("click", resetZoom);

  // Zoom con rueda del mouse
  if (zoomViewport) {
    zoomViewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      setZoom(zoomScale + delta);
    }, { passive: false });

    // Arrastre con el mouse (Pan)
    zoomViewport.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return; // Solo clic izquierdo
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

    // Doble clic para alternar zoom rápido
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

  // Exponer para frames si fuera necesario
  window.openZoomModal = openZoomModal;
  window.closeZoomModal = closeZoomModal;

  // Escuchar mensaje cross-origin/file desde los iframes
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

      // Conectar puntos de paginación
      slideDocument.querySelectorAll(".dots i").forEach((dot, index) => {
        if (index >= slides.length) return;
        dot.setAttribute("role", "button");
        dot.setAttribute("aria-label", `Ir a la diapositiva ${index + 1}`);
        dot.style.cursor = "pointer";
        dot.addEventListener("click", () => showSlide(index));
      });

      // Conectar clic para Zoom HD en todas las imágenes de la diapositiva
      slideDocument.querySelectorAll(".image-wrapper").forEach((wrapper) => {
        wrapper.style.cursor = "zoom-in";
        const img = wrapper.querySelector("img");
        if (!img) return;

        const badgeText = wrapper.querySelector(".image-badge span")?.textContent || "Diagrama HD";
        
        wrapper.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          openZoomModal(img.src, badgeText);
        });
      });
    } catch (err) {
      console.warn("Navegacion interna del frame protegida por el navegador:", err);
    }
  }

  function showSlide(index) {
    const nextIndex = Math.min(Math.max(index, 0), slides.length - 1);
    if (nextIndex === current && frame.getAttribute("src")) return;

    current = nextIndex;
    frame.src = slides[current];
    history.replaceState(null, "", `#${current + 1}`);
    updateControls();
  }

  function step(amount) {
    showSlide(current + amount);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }

  function handleKeydown(event) {
    const key = event.key;

    // Manejo exclusivo si el Zoom Modal está abierto
    if (isZoomOpen) {
      if (key === "Escape") {
        event.preventDefault();
        closeZoomModal();
      } else if (key === "+" || key === "=") {
        event.preventDefault();
        setZoom(zoomScale + 0.3);
      } else if (key === "-") {
        event.preventDefault();
        setZoom(zoomScale - 0.3);
      } else if (key === "0") {
        event.preventDefault();
        resetZoom();
      }
      return;
    }

    if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(key)) {
      event.preventDefault();
      step(1);
    } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(key)) {
      event.preventDefault();
      step(-1);
    } else if (key === "Home") {
      event.preventDefault();
      showSlide(0);
    } else if (key === "End") {
      event.preventDefault();
      showSlide(slides.length - 1);
    } else if (key.toLowerCase() === "f") {
      event.preventDefault();
      toggleFullscreen();
    }
  }

  let touchStartX = null;

  document.addEventListener("keydown", handleKeydown);
  frame.addEventListener("load", connectSlideNavigation);
  previousButton.addEventListener("click", () => step(-1));
  nextButton.addEventListener("click", () => step(1));

  document.addEventListener("touchstart", (event) => {
    touchStartX = event.changedTouches[0].clientX;
  }, { passive: true });

  document.addEventListener("touchend", (event) => {
    if (touchStartX === null) return;
    const distance = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(distance) > 70) step(distance < 0 ? 1 : -1);
    touchStartX = null;
  }, { passive: true });

  window.addEventListener("hashchange", () => {
    const target = Number.parseInt(location.hash.replace("#", ""), 10);
    if (Number.isInteger(target)) {
      showSlide(target - 1);
    }
  });

  frame.src = slides[current];
  history.replaceState(null, "", `#${current + 1}`);
  updateControls();
})();
