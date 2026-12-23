
(() => {
  "use strict";

  // ==========================================
  // ELEMENTS
  // ==========================================

  const $ = selector => document.querySelector(selector);

  const languageButton = $("#langSwitch");
  const themeButton = $("#themeSwitch");
  const menuButton = $("#menuToggle");
  const navigation = $("#navLinks");
  const contactForm = $("#contactForm");

  let currentLanguage =
    localStorage.getItem("portfolio-language") === "en"
      ? "en"
      : "id";

  let languageVersion = 0;

  // ==========================================
  // TRANSLATION: HTML AS SOURCE OF TRUTH
  // ==========================================

  const textNodes = [];
  const attributes = [];

  const skipSelector = [
    "script",
    "style",
    "noscript",
    "svg",
    ".no-translate",
    ".tech",
    "#year",
    "#langSwitch",
    "#themeSwitch",
    "#menuToggle"
  ].join(",");

  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const parent = node.parentElement;

        if (!parent || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }

        if (parent.closest(skipSelector)) {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  while (walker.nextNode()) {
    const node = walker.currentNode;

    textNodes.push({
      node,
      original: node.nodeValue
    });
  }

  document.querySelectorAll(
    "[placeholder], [aria-label], [title], [alt]"
  ).forEach(element => {
    if (element.closest(skipSelector)) return;

    [
      "placeholder",
      "aria-label",
      "title",
      "alt"
    ].forEach(attribute => {
      const value = element.getAttribute(attribute);

      if (value && value.trim()) {
        attributes.push({
          element,
          attribute,
          original: value
        });
      }
    });
  });

  async function setLanguage(language) {
    const version = ++languageVersion;

    currentLanguage = language;

    localStorage.setItem(
      "portfolio-language",
      language
    );

    document.documentElement.lang = language;

    if (languageButton) {
      languageButton.textContent =
        language === "id" ? "EN" : "ID";

      languageButton.setAttribute(
        "aria-label",
        language === "id"
          ? "Switch to English"
          : "Ganti ke Bahasa Inggris"
      );
    }

    textNodes.forEach(item => {
      item.node.nodeValue = item.original;
    });

    attributes.forEach(item => {
      item.element.setAttribute(
        item.attribute,
        item.original
      );
    });

    if (language === "id") return;

    if (
      !window.portfolioTranslator ||
      typeof window.portfolioTranslator.translateBatch !== "function"
    ) {
      console.error(
        "Translator tidak ditemukan. Periksa urutan script di index.html."
      );
      return;
    }

    const jobs = [
      ...textNodes.map(item => ({
        type: "text",
        item,
        value: item.original
      })),

      ...attributes.map(item => ({
        type: "attribute",
        item,
        value: item.original
      }))
    ];

    try {
      const translated =
        await window.portfolioTranslator.translateBatch(
          jobs.map(job => job.value),
          "id",
          "en",
          2
        );

      if (
        version !== languageVersion ||
        currentLanguage !== "en"
      ) {
        return;
      }

      translated.forEach((value, index) => {
        const job = jobs[index];

        if (!job || typeof value !== "string") return;

        if (job.type === "text") {
          job.item.node.nodeValue = value;
        } else {
          job.item.element.setAttribute(
            job.item.attribute,
            value
          );
        }
      });

    } catch (error) {
      console.error(
        "Gagal menerjemahkan halaman:",
        error
      );
    }
  }

  // ==========================================
  // DARK / LIGHT MODE
  // ==========================================

  function setTheme(theme) {
    const selected =
      theme === "light" ? "light" : "dark";

    document.documentElement.dataset.theme =
      selected;

    localStorage.setItem(
      "portfolio-theme",
      selected
    );

    const meta = $('meta[name="theme-color"]');

    if (meta) {
      meta.content =
        selected === "light"
          ? "#f4f5fc"
          : "#10121a";
    }

    if (themeButton) {
      themeButton.textContent =
        selected === "light" ? "☾" : "☼";

      themeButton.setAttribute(
        "aria-label",
        selected === "light"
          ? "Aktifkan dark mode"
          : "Aktifkan light mode"
      );
    }
  }

  // ==========================================
  // NAVIGATION
  // ==========================================

  if (languageButton) {
    languageButton.addEventListener("click", () => {
      setLanguage(
        currentLanguage === "id" ? "en" : "id"
      );
    });
  }

  if (themeButton) {
    themeButton.addEventListener("click", () => {
      setTheme(
        document.documentElement.dataset.theme === "light"
          ? "dark"
          : "light"
      );
    });
  }

  if (menuButton && navigation) {
    menuButton.addEventListener("click", () => {
      const open =
        navigation.classList.toggle("open");

      menuButton.setAttribute(
        "aria-expanded",
        String(open)
      );

      menuButton.setAttribute(
        "aria-label",
        open ? "Tutup menu" : "Buka menu"
      );

      const icon = menuButton.querySelector("span");

      if (icon) {
        icon.textContent = open ? "✕" : "☰";
      }
    });

    navigation.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        navigation.classList.remove("open");

        menuButton.setAttribute(
          "aria-expanded",
          "false"
        );

        const icon = menuButton.querySelector("span");

        if (icon) icon.textContent = "☰";
      });
    });
  }

  // ==========================================
  // ACTIVE NAVIGATION
  // ==========================================

  const sections = document.querySelectorAll(
    "main section[id]"
  );

  const navItems = navigation
    ? navigation.querySelectorAll("a")
    : [];

  if (
    "IntersectionObserver" in window &&
    sections.length &&
    navItems.length
  ) {
    const navObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;

          navItems.forEach(link => {
            link.classList.toggle(
              "active",
              link.getAttribute("href") ===
                `#${entry.target.id}`
            );
          });
        });
      },
      {
        rootMargin: "-35% 0px -55% 0px"
      }
    );

    sections.forEach(section => {
      navObserver.observe(section);
    });
  }


  // ==========================================
  // CONTACT FORM - WEB3FORMS
  // ==========================================

  if (contactForm) {
    contactForm.addEventListener(
      "submit",
      async event => {
        event.preventDefault();

        const feedback = $("#formFeedback");
        const submit = $("#contactSubmit");

        if (!feedback || !submit) return;

        const msg = (id, en) =>
          currentLanguage === "en" ? en : id;

        const values = Object.fromEntries(
          new FormData(contactForm).entries()
        );

        const requiredFields = [
          "name",
          "email",
          "subject",
          "message"
        ];

        if (
          requiredFields.some(
            field => !String(values[field] || "").trim()
          )
        ) {
          feedback.textContent = msg(
            "Semua field wajib diisi.",
            "Please complete every field."
          );

          feedback.dataset.state = "error";
          return;
        }

        if (
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            String(values.email).trim()
          )
        ) {
          feedback.textContent = msg(
            "Format email tidak valid.",
            "Please enter a valid email address."
          );

          feedback.dataset.state = "error";
          return;
        }

        if (submit.disabled) return;

        submit.disabled = true;

        feedback.textContent = msg(
          "Mengirim pesan...",
          "Sending message..."
        );

        feedback.dataset.state = "";

        try {
          const formData = new FormData(contactForm);

          const response = await fetch(
            "https://api.web3forms.com/submit",
            {
              method: "POST",
              body: formData,
              headers: {
                Accept: "application/json"
              }
            }
          );

          const result = await response.json();

          console.log("Web3Forms response:", result);

          if (!response.ok || !result.success) {
            throw new Error(
              result.message || "Message could not be sent."
            );
          }

          feedback.textContent = msg(
            "Pesan berhasil dikirim. Terima kasih!",
            "Message sent successfully. Thank you!"
          );

          feedback.dataset.state = "success";

          contactForm.reset();

        } catch (error) {
          console.error(
            "Contact form error:",
            error
          );

          feedback.textContent = msg(
            "Pesan gagal dikirim. Silakan coba lagi.",
            "Failed to send message. Please try again."
          );

          feedback.dataset.state = "error";

        } finally {
          submit.disabled = false;
        }
      }
    );
  }


  // ==========================================
  // CURRENT YEAR
  // ==========================================

  const year = $("#year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // ==========================================
  // INITIAL SETTINGS
  // ==========================================

  setTheme(
    localStorage.getItem("portfolio-theme") || "dark"
  );

  setLanguage(currentLanguage);

  // ==========================================
  // CARD MOUSE EFFECT
  // ==========================================

  document.addEventListener(
    "pointermove",
    event => {
      const card = event.target.closest(
        ".skill-card, .about-card, .project-card, .certificate-card"
      );

      if (!card) return;

      const bounds = card.getBoundingClientRect();

      card.style.setProperty(
        "--x",
        `${event.clientX - bounds.left}px`
      );

      card.style.setProperty(
        "--y",
        `${event.clientY - bounds.top}px`
      );
    }
  );

  // ==========================================
  // SCROLL PROGRESS
  // ==========================================

  const progress = $("#progress");
  const topbar = $(".topbar");

  function updateScrollUI() {
    const max =
      document.documentElement.scrollHeight -
      window.innerHeight;

    if (progress) {
      progress.style.transform =
        `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    }

    if (topbar) {
      topbar.classList.toggle(
        "scrolled",
        window.scrollY > 30
      );
    }
  }

  window.addEventListener(
    "scroll",
    updateScrollUI,
    { passive: true }
  );

  updateScrollUI();

  // ==========================================
  // SCROLL REVEAL ANIMATION
  // ==========================================

  if ("IntersectionObserver" in window) {
    const reveal = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            reveal.unobserve(entry.target);
          }
        });
      }
    );

    document.querySelectorAll(
      [
        ".about-grid",
        ".about-highlights",
        ".section-heading",
        ".skills-grid",
        // ".projects-grid",
        ".certificates-grid",
        ".timeline",
        ".contact-form"
      ].join(",")
    ).forEach(element => {
      element.classList.add("reveal");
      reveal.observe(element);
    });
  }


  // ==========================================
  // CERTIFICATE IMAGE LIGHTBOX
  // ==========================================

  const certificateImages = document.querySelectorAll(
    ".certificate-card .project-visual img"
  );

  if (certificateImages.length) {
    const lightbox = document.createElement("div");

    lightbox.className = "certificate-lightbox";

    lightbox.innerHTML = `
      <button
        class="certificate-lightbox-close"
        type="button"
        aria-label="Close preview"
      >&times;</button>

      <img src="" alt="Certificate preview">
    `;

    document.body.appendChild(lightbox);

    const previewImage = lightbox.querySelector("img");
    const closeButton = lightbox.querySelector("button");

    function closeCertificatePreview() {
      lightbox.classList.remove("active");
      document.body.style.overflow = "";
    }

    certificateImages.forEach(img => {
      img.addEventListener("click", () => {
        previewImage.src = img.src;
        previewImage.alt = img.alt;

        lightbox.classList.add("active");
        document.body.style.overflow = "hidden";
      });
    });

    closeButton.addEventListener(
      "click",
      closeCertificatePreview
    );

    lightbox.addEventListener("click", event => {
      if (event.target === lightbox) {
        closeCertificatePreview();
      }
    });

    document.addEventListener("keydown", event => {
      if (
        event.key === "Escape" &&
        lightbox.classList.contains("active")
      ) {
        closeCertificatePreview();
      }
    });
  }

  // ==========================================
  // PROJECT SLIDER
  // ==========================================

(() => {
  const grid = document.querySelector("#projectsGrid");
  const prevButton = document.querySelector("#projectsPrev");
  const nextButton = document.querySelector("#projectsNext");
  const pageIndicator = document.querySelector("#projectsPage");

  if (!grid || !prevButton || !nextButton || !pageIndicator) return;

  const projectsPerPage = 4;
  let currentPage = 0;
  let isScrolling = false;

  function getProjects() {
    return Array.from(grid.querySelectorAll(".project-card"));
  }

  function renderProjects() {
    const projects = getProjects();

    const totalPages = Math.max(
      1,
      Math.ceil(projects.length / projectsPerPage)
    );

    currentPage = Math.max(0, Math.min(currentPage, totalPages - 1));

    const start = currentPage * projectsPerPage;
    const end = start + projectsPerPage;

    projects.forEach((project, index) => {
      project.classList.remove("project-enter");
      project.hidden = index < start || index >= end;
    });

    const visibleProjects = projects.slice(start, end);

    requestAnimationFrame(() => {
      visibleProjects.forEach(project => {
        project.classList.add("project-enter");
      });
    });

    pageIndicator.textContent =
      `${String(currentPage + 1).padStart(2, "0")} / ${String(totalPages).padStart(2, "0")}`;

    prevButton.disabled = currentPage === 0;
    nextButton.disabled = currentPage === totalPages - 1;
  }

  function changePage(direction) {
    if (isScrolling) return;

    const totalPages = Math.ceil(
      getProjects().length / projectsPerPage
    );

    const nextPage = currentPage + direction;

    if (nextPage < 0 || nextPage >= totalPages) return;

    currentPage = nextPage;
    renderProjects();

    isScrolling = true;

    requestAnimationFrame(() => {
      const targetPosition =
        grid.getBoundingClientRect().top + window.scrollY - 100;

      window.scrollTo({
        top: targetPosition,
        behavior: "smooth"
      });

      setTimeout(() => {
        isScrolling = false;
      }, 700);
    });
  }

  prevButton.addEventListener("click", () => changePage(-1));
  nextButton.addEventListener("click", () => changePage(1));

  renderProjects();
})();



})();
