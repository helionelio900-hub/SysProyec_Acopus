(() => {
  "use strict";

  const slides = [
    "01_portada.html",
    "02_problema_stakeholder.html",
    "03_solucion_bpmn.html",
    "04_modelo_dominio_ddd.html",
    "05_uml_clases_agregado.html",
    "06_uml_actividades_carriles.html",
    "07_uml_secuencia_estados.html",
    "08_c4_contexto_contenedores.html",
    "09_c4_componentes_despliegue.html",
    "10_patrones_miro_s06.html",
    "11_adrs_arquitectura.html",
    "12_trazabilidad_pruebas.html"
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

  function connectSlideNavigation() {
    const slideWindow = frame.contentWindow;
    if (!slideWindow) return;
    slideWindow.addEventListener("keydown", handleKeydown);
  }

  function showSlide(index) {
    const nextIndex = Math.min(Math.max(index, 0), slides.length - 1);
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

  document.addEventListener("keydown", handleKeydown);
  frame.addEventListener("load", connectSlideNavigation);
  previousButton.addEventListener("click", () => step(-1));
  nextButton.addEventListener("click", () => step(1));

  showSlide(current);
})();
