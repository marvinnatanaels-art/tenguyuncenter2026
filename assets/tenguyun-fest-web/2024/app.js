const menuButton = document.getElementById("menuButton");
const mobileNav = document.getElementById("mobileNav");
const themeButton = document.getElementById("themeToggle");
const root = document.documentElement;
const heroSection = document.querySelector(".hero");
const backToTop = document.getElementById("backToTop");

document.querySelectorAll(".photo-track").forEach((track) => {
  const set = track.querySelector(".photo-set");
  if (!set) return;
  const clone = set.cloneNode(true);
  clone.setAttribute("aria-hidden", "true");
  clone.querySelectorAll("img").forEach((img) => {
    img.alt = "";
    img.setAttribute("loading", "lazy");
  });
  track.appendChild(clone);
});

menuButton?.addEventListener("click", () => {
  const active = mobileNav.classList.toggle("active");
  menuButton.setAttribute("aria-expanded", String(active));
});

document.querySelectorAll(".mobile-nav a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileNav?.classList.remove("active");
    menuButton?.setAttribute("aria-expanded", "false");
  });
});

function applyTheme(theme) {
  root.dataset.theme = theme;
  localStorage.setItem("tfo-theme", theme);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#241333" : "#fff9eb");
}

const savedTheme = localStorage.getItem("tfo-theme");
if (savedTheme === "light" || savedTheme === "dark") {
  applyTheme(savedTheme);
}

themeButton?.addEventListener("click", () => {
  const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
});

window.addEventListener("scroll", () => {
  if (!backToTop) return;
  backToTop.hidden = window.scrollY < 500;
}, { passive: true });

const albumDialog = document.getElementById("albumDialog");
const albumTitle = document.getElementById("albumTitle");
const albumDaySelect = document.getElementById("albumDaySelect");
const albumSearchInput = document.getElementById("albumSearchInput");
const albumCount = document.getElementById("albumCount");
const albumGrid = document.getElementById("albumGrid");
const photoDialog = document.getElementById("photoDialog");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxCaption = document.getElementById("lightboxCaption");
const sharePhotoBtn = document.getElementById("sharePhotoBtn");
const toastEl = document.getElementById("toast");

let manifestData = [];
let filteredItems = [];
let currentLightboxIndex = 0;

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

async function loadManifest() {
  if (manifestData.length) return manifestData;
  if (Array.isArray(window.TFO_YEAR_MANIFEST) && window.TFO_YEAR_MANIFEST.length) {
    manifestData = window.TFO_YEAR_MANIFEST;
    return manifestData;
  }
  try {
    const res = await fetch("./manifest.json");
    manifestData = await res.json();
  } catch (e) {
    manifestData = [];
  }
  return manifestData;
}

function renderAlbumGrid() {
  if (!albumGrid) return;
  const dayVal = albumDaySelect?.value || "all";
  const query = (albumSearchInput?.value || "").trim().toLowerCase();

  filteredItems = manifestData.filter((item) => {
    const matchDay = dayVal === "all" || item.day === dayVal;
    const matchQuery =
      !query ||
      item.title.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query);
    return matchDay && matchQuery;
  });

  if (albumCount) {
    albumCount.textContent = `${filteredItems.length} foto terdokumentasi`;
  }

  albumGrid.innerHTML = "";
  if (!filteredItems.length) {
    albumGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:32px;color:var(--text-soft)">Tidak ada foto yang cocok dengan filter pencarian.</p>`;
    return;
  }

  filteredItems.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "album-photo";
    btn.innerHTML = `
      <img src="${item.src}" alt="${item.title}" loading="lazy" />
      <span><strong>${item.dayLabel} · ${item.category}</strong><br/>${item.title}</span>
    `;
    btn.addEventListener("click", () => openLightbox(idx));
    albumGrid.appendChild(btn);
  });
}

async function openAlbum(dayFilter = "all", heading = "Semua Dokumentasi") {
  await loadManifest();
  if (albumDaySelect) albumDaySelect.value = dayFilter;
  if (albumSearchInput) albumSearchInput.value = "";
  if (albumTitle) albumTitle.textContent = heading;
  renderAlbumGrid();
  heroSection?.classList.add("dialog-paused");
  albumDialog?.showModal();
}

function openLightbox(index) {
  if (!filteredItems.length) return;
  currentLightboxIndex = (index + filteredItems.length) % filteredItems.length;
  const item = filteredItems[currentLightboxIndex];
  if (lightboxImg) {
    lightboxImg.src = item.src;
    lightboxImg.alt = item.title;
  }
  if (lightboxCaption) {
    lightboxCaption.textContent = `${item.dayLabel} — ${item.title} · ${item.category}`;
  }
  if (!photoDialog?.open) {
    photoDialog?.showModal();
  }
}

document.querySelectorAll("[data-open-album]").forEach((trigger) => {
  trigger.addEventListener("click", (e) => {
    e.preventDefault();
    const day = trigger.getAttribute("data-open-album") || "all";
    const title = trigger.getAttribute("data-album-title") || "Dokumentasi Festival";
    openAlbum(day, title);
  });
});

albumDaySelect?.addEventListener("change", renderAlbumGrid);
albumSearchInput?.addEventListener("input", renderAlbumGrid);

albumDialog?.addEventListener("click", (e) => {
  if (e.target === albumDialog) albumDialog.close();
});

photoDialog?.addEventListener("click", (e) => {
  if (e.target === photoDialog) photoDialog.close();
});

document.getElementById("closeAlbumBtn")?.addEventListener("click", () => {
  albumDialog?.close();
});

albumDialog?.addEventListener("close", () => {
  if (!photoDialog?.open) {
    heroSection?.classList.remove("dialog-paused");
  }
});

document.getElementById("closePhotoBtn")?.addEventListener("click", () => {
  photoDialog?.close();
});

photoDialog?.addEventListener("close", () => {
  if (!albumDialog?.open) {
    heroSection?.classList.remove("dialog-paused");
  }
});

document.getElementById("prevPhotoBtn")?.addEventListener("click", () => {
  openLightbox(currentLightboxIndex - 1);
});

document.getElementById("nextPhotoBtn")?.addEventListener("click", () => {
  openLightbox(currentLightboxIndex + 1);
});

sharePhotoBtn?.addEventListener("click", async () => {
  const item = filteredItems[currentLightboxIndex];
  if (!item) return;
  const shareUrl = new URL(item.src, window.location.href).href;
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast("Tautan foto berhasil disalin!");
  } catch {
    showToast("Foto siap dibagikan.");
  }
});

window.addEventListener("keydown", (e) => {
  if (!photoDialog?.open) return;
  if (e.key === "ArrowLeft") openLightbox(currentLightboxIndex - 1);
  if (e.key === "ArrowRight") openLightbox(currentLightboxIndex + 1);
});
