(function () {

  const LINKS = [
    { href: "index.html",    label: "Inicio" },
    { href: "parteA.html",   label: "M1 · Sistemas" },
    { href: "parteB.html",   label: "M2 · EDO" },
    { href: "parteC.html",   label: "M3 · Interpolación" },
    { href: "parteD.html",   label: "M4 · Integración" },
    { href: "parteE.html",   label: "M5 · Raíces" },
  ];

  const inPages = location.pathname.includes("/pages/");

  // index siempre sube un nivel si estamos en /pages/
  const indexHref = inPages ? "../index.html" : "index.html";

  const currentFile = location.pathname.split("/").pop() || "index.html";

  const items = LINKS.map(({ href, label }) => {
    let fullHref;
    if (href === "index.html") {
      fullHref = indexHref;
    } else if (inPages) {
      fullHref = href;           // misma carpeta /pages/ → sin prefijo
    } else {
      fullHref = "pages/" + href; // desde raíz → pages/parteX.html
    }

    const isActive = currentFile === href ? ' class="active"' : "";
    return `<li><a href="${fullHref}"${isActive}>${label}</a></li>`;
  }).join("\n    ");

  const navHTML = `
<nav class="navbar">
  <a href="${indexHref}" class="nav-brand">Métodos<span>Númericos</span></a>
  <ul class="nav-menu" id="nav-menu">
    ${items}
  </ul>
  <button class="nav-hamburger" id="nav-hamburger" aria-label="Menú">☰</button>
</nav>`;

  function inject() {
    const container = document.getElementById("navbar");
    if (container) {
      container.innerHTML = navHTML;
    } else {
      document.body.insertAdjacentHTML("afterbegin", navHTML);
    }

    const btn  = document.getElementById("nav-hamburger");
    const menu = document.getElementById("nav-menu");
    if (btn && menu) {
      btn.addEventListener("click", () => menu.classList.toggle("open"));
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inject);
  } else {
    inject();
  }

})();