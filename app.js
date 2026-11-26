(() => {
  "use strict";

  const root = document.documentElement;
  const photos = window.TFO_PHOTOS || [];
  const PAGE_SIZE = 24;

  const photoGrid = document.getElementById("photoGrid");
  const categorySelect = document.getElementById("categorySelect");
  const gallerySearch = document.getElementById("gallerySearch");
  const galleryStatus = document.getElementById("galleryStatus");
  const resetFilterBtn = document.getElementById("resetFilterBtn");
  const loadMoreBtn = document.getElementById("loadMoreBtn");
  const yearPills = [...document.querySelectorAll("[data-year-filter]")];
  const groupPills = [...document.querySelectorAll("[data-group-filter]")];

  const photoDialog = document.getElementById("photoDialog");
  const lbTag = document.getElementById("lbTag");
  const fullPhoto = document.getElementById("fullPhoto");
  const photoCaption = document.getElementById("photoCaption");
  const downloadPhoto = document.getElementById("downloadPhoto");
  const sharePhoto = document.getElementById("sharePhoto");
  const toastEl = document.getElementById("toast");

  let activeYear = "ALL";
  let activeGroup = "ALL";
  let filteredPhotos = [];
  let renderedCount = 0;
  let currentIndex = 0;

  function assetUrl(src) {
    return src.split("/").map(encodeURIComponent).join("/");
  }

  function normalize(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  /* THEME SWITCHER & MOBILE NAVIGATION */
  const themeToggle = document.getElementById("themeToggle");
  function setTheme(theme) {
    root.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.content = theme === "dark" ? "#11081b" : "#ffe000";
  }
  try {
    setTheme(localStorage.getItem("tfo-cp-theme") === "dark" ? "dark" : "light");
  } catch {
    setTheme("light");
  }
  themeToggle?.addEventListener("click", () => {
    const next = root.dataset.theme === "light" ? "dark" : "light";
    setTheme(next);
    try {
      localStorage.setItem("tfo-cp-theme", next);
    } catch {}
  });

  const menuButton = document.getElementById("menuButton");
  const mobileNav = document.getElementById("mobileNav");
  menuButton?.addEventListener("click", () => {
    const open = mobileNav.classList.toggle("active");
    menuButton.setAttribute("aria-expanded", String(open));
  });
  mobileNav?.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => {
      mobileNav.classList.remove("active");
      menuButton?.setAttribute("aria-expanded", "false");
    });
  });

  /* ANNUAL PORTFOLIO YEAR TABS (2026–2023) */
  const yearTabs = [...document.querySelectorAll("[data-portfolio-year]")];
  const yearCards = [...document.querySelectorAll("[data-year-card]")];

  function selectPortfolioYear(targetYear, scrollToSection = false) {
    yearTabs.forEach((t) => {
      const isMatch = t.dataset.portfolioYear === targetYear;
      t.classList.toggle("active", isMatch);
      t.setAttribute("aria-selected", String(isMatch));
    });
    yearCards.forEach((card) => {
      card.hidden = card.dataset.yearCard !== targetYear;
    });
    if (scrollToSection) {
      document.getElementById("portofolio")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  yearTabs.forEach((tab) => {
    tab.addEventListener("click", () => selectPortfolioYear(tab.dataset.portfolioYear, false));
  });

  document.querySelectorAll("[data-switch-year]").forEach((btn) => {
    btn.addEventListener("click", () => selectPortfolioYear(btn.dataset.switchYear, true));
  });

  /* GALLERY FILTERING & PAGINATION */
  function syncAvailableGroups() {
    const yearPool = activeYear === "ALL" ? photos : photos.filter((p) => (p.year || "2026") === activeYear);
    const availableGroups = new Set(yearPool.map((p) => p.group));

    if (activeGroup !== "ALL" && !availableGroups.has(activeGroup)) {
      activeGroup = "ALL";
    }

    groupPills.forEach((pill) => {
      const grp = pill.dataset.groupFilter || "ALL";
      const enabled = grp === "ALL" || availableGroups.has(grp);
      pill.disabled = !enabled;
      pill.classList.toggle("active", grp === activeGroup);
    });
  }

  function populateCategories() {
    const pool = photos.filter((p) => {
      const matchYear = activeYear === "ALL" || (p.year || "2026") === activeYear;
      const matchGroup = activeGroup === "ALL" || p.group === activeGroup;
      return matchYear && matchGroup;
    });
    const categories = [...new Set(pool.map((p) => p.category))];
    categorySelect.replaceChildren(new Option("Semua Cabang Kegiatan", ""));
    categories.forEach((cat) => categorySelect.add(new Option(cat, cat)));
  }

  function renderNextBatch() {
    const batch = filteredPhotos.slice(renderedCount, renderedCount + PAGE_SIZE);
    const frag = document.createDocumentFragment();

    batch.forEach((item, offset) => {
      const idx = renderedCount + offset;
      const yr = item.year || "2026";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "photo-tile";
      btn.setAttribute("aria-label", `Perbesar ${item.label}`);

      btn.innerHTML = `
        <div class="photo-tile-img">
          <img src="${assetUrl(item.src)}" alt="${item.label}" loading="lazy" decoding="async" />
          <span class="photo-tile-badge">${yr} · ${item.group}</span>
        </div>
        <div class="photo-tile-body">
          <small>${item.category}</small>
          <strong>${item.label}</strong>
        </div>
      `;
      btn.addEventListener("click", () => openLightbox(idx));
      frag.append(btn);
    });

    photoGrid.append(frag);
    renderedCount += batch.length;
    loadMoreBtn.hidden = renderedCount >= filteredPhotos.length;
    galleryStatus.textContent = `${filteredPhotos.length} foto`;

    if (!filteredPhotos.length) {
      photoGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:28px;color:var(--ink-soft);">Tidak ada foto yang cocok dengan filter atau kata kunci Anda.</p>`;
    }
  }

  function applyGalleryFilter(resetSelectors = false) {
    yearPills.forEach((pill) => {
      pill.classList.toggle("active", (pill.dataset.yearFilter || "ALL") === activeYear);
    });

    syncAvailableGroups();
    if (resetSelectors) populateCategories();

    const selectedCat = categorySelect.value;
    const words = normalize(gallerySearch.value).split(/\s+/).filter(Boolean);

    if (resetFilterBtn) {
      resetFilterBtn.hidden = activeYear === "ALL" && activeGroup === "ALL" && !selectedCat && words.length === 0;
    }

    filteredPhotos = photos.filter((item) => {
      const yr = item.year || "2026";
      const matchYear = activeYear === "ALL" || yr === activeYear;
      const matchGroup = activeGroup === "ALL" || item.group === activeGroup;
      const matchCat = !selectedCat || item.category === selectedCat;
      const hay = normalize([yr, item.label, item.category, item.group].join(" "));
      const matchWords = words.every((w) => hay.includes(w));
      return matchYear && matchGroup && matchCat && matchWords;
    });

    renderedCount = 0;
    photoGrid.replaceChildren();
    renderNextBatch();
  }

  yearPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      activeYear = pill.dataset.yearFilter || "ALL";
      activeGroup = "ALL";
      applyGalleryFilter(true);
    });
  });

  groupPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      if (pill.disabled) return;
      activeGroup = pill.dataset.groupFilter || "ALL";
      applyGalleryFilter(true);
    });
  });

  categorySelect?.addEventListener("change", () => applyGalleryFilter(false));
  gallerySearch?.addEventListener("input", () => applyGalleryFilter(false));
  loadMoreBtn?.addEventListener("click", renderNextBatch);

  resetFilterBtn?.addEventListener("click", () => {
    activeYear = "ALL";
    activeGroup = "ALL";
    gallerySearch.value = "";
    applyGalleryFilter(true);
  });

  /* JUMP TRIGGERS DARI HERO, LAYANAN & PORTOFOLIO */
  document.querySelectorAll("[data-jump-year], [data-jump-group], [data-jump-cat]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      activeYear = el.dataset.jumpYear || "ALL";
      activeGroup = el.dataset.jumpGroup || "ALL";
      gallerySearch.value = "";
      syncAvailableGroups();
      populateCategories();
      if (el.dataset.jumpCat) {
        categorySelect.value = el.dataset.jumpCat;
      }
      applyGalleryFilter(false);
      document.getElementById("galeri")?.scrollIntoView({ behavior: "smooth" });
    });
  });

  /* LIGHTBOX VIEWER */
  function updateLightbox() {
    const item = filteredPhotos[currentIndex];
    if (!item) return;
    const url = assetUrl(item.src);
    const yr = item.year || "2026";
    fullPhoto.src = url;
    fullPhoto.alt = item.label;
    lbTag.textContent = `EDISI ${yr} · ${item.group} · ${item.category.toUpperCase()}`;
    photoCaption.textContent = `${item.label} (${currentIndex + 1} dari ${filteredPhotos.length})`;
    downloadPhoto.href = url;
    downloadPhoto.download = item.src.split("/").pop() || "tenguyun-fest.webp";
  }

  function openLightbox(index) {
    if (!filteredPhotos.length) return;
    currentIndex = (index + filteredPhotos.length) % filteredPhotos.length;
    updateLightbox();
    if (!photoDialog.open) photoDialog.showModal();
  }

  document.getElementById("closePhoto")?.addEventListener("click", () => photoDialog.close());
  document.getElementById("prevPhoto")?.addEventListener("click", () => {
    currentIndex = (currentIndex - 1 + filteredPhotos.length) % filteredPhotos.length;
    updateLightbox();
  });
  document.getElementById("nextPhoto")?.addEventListener("click", () => {
    currentIndex = (currentIndex + 1) % filteredPhotos.length;
    updateLightbox();
  });

  photoDialog?.addEventListener("click", (e) => {
    if (e.target === photoDialog) photoDialog.close();
  });

  document.addEventListener("keydown", (e) => {
    if (!photoDialog.open) return;
    if (e.key === "ArrowLeft") {
      currentIndex = (currentIndex - 1 + filteredPhotos.length) % filteredPhotos.length;
      updateLightbox();
    } else if (e.key === "ArrowRight") {
      currentIndex = (currentIndex + 1) % filteredPhotos.length;
      updateLightbox();
    }
  });

  sharePhoto?.addEventListener("click", async () => {
    const item = filteredPhotos[currentIndex];
    if (!item) return;
    const link = new URL(assetUrl(item.src), window.location.href).href;
    try {
      await navigator.clipboard.writeText(link);
      showToast("Tautan foto berhasil disalin ke clipboard.");
    } catch {
      showToast("Gagal menyalin tautan otomatis.");
    }
  });

  /* PARTNERSHIP INQUIRY GENERATOR */
  const inqType = document.getElementById("inqType");
  const inqOrg = document.getElementById("inqOrg");
  const inquiryPreview = document.getElementById("inquiryPreview");
  const copyInquiryBtn = document.getElementById("copyInquiryBtn");

  function refreshInquiryDraft() {
    if (!inquiryPreview) return;
    const typeVal = inqType?.value || "Sponsorship & Brand Activation";
    const orgVal = (inqOrg?.value || "").trim() || "[Nama Instansi / Brand Anda]";
    inquiryPreview.textContent =
      `Halo Tim Tenguyun Fest Organizer (TFO),\n` +
      `Perkenalkan, kami dari ${orgVal}. Kami tertarik untuk menjajaki kerja sama di bidang "${typeVal}" pada agenda Tenguyun Fest berikutnya di Kabupaten Bulungan.\n` +
      `Mohon informasi lebih lanjut mengenai proposal kemitraan dan jadwal diskusi. Terima kasih.`;
  }

  inqType?.addEventListener("change", refreshInquiryDraft);
  inqOrg?.addEventListener("input", refreshInquiryDraft);
  refreshInquiryDraft();

  copyInquiryBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(inquiryPreview.textContent);
      showToast("Draf pesan pengajuan kolaborasi berhasil disalin!");
    } catch {
      showToast("Silakan salin teks draf secara manual.");
    }
  });

  /* BACK TO TOP & SCROLLSPY */
  const backToTop = document.getElementById("backToTop");
  window.addEventListener("scroll", () => {
    if (backToTop) backToTop.hidden = window.scrollY <= 320;
  }, { passive: true });
  backToTop?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  const navLinks = [...document.querySelectorAll(".desktop-nav a, .mobile-nav a")];
  const sections = [...new Set(navLinks.map((l) => document.querySelector(l.getAttribute("href"))))].filter(Boolean);

  if ("IntersectionObserver" in window) {
    const visible = new Set();
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) visible.add(en.target);
          else visible.delete(en.target);
        });
        const active = [...visible].sort(
          (a, b) => Math.abs(a.getBoundingClientRect().top - 90) - Math.abs(b.getBoundingClientRect().top - 90),
        )[0];
        navLinks.forEach((l) => {
          l.classList.toggle("active", active && l.getAttribute("href") === `#${active.id}`);
        });
      },
      { rootMargin: "-80px 0px -45% 0px", threshold: [0, 0.15, 0.4] },
    );
    sections.forEach((s) => obs.observe(s));
  }

  applyGalleryFilter(true);
})();
