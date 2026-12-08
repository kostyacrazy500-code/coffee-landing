/* Воскресенье — interactions */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Год в подвале ---------- */
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Состояние шапки при скролле ---------- */
  const header = $("#header");
  let rafId = 0;

  const onScroll = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
      rafId = 0;
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Мобильное меню ---------- */
  const toggle = $(".menu-toggle");
  const mobileMenu = $("#mobile-menu");
  const menuLinks = mobileMenu ? $$("a", mobileMenu) : [];
  let closeTimer = 0;

  const openMenu = () => {
    window.clearTimeout(closeTimer);
    mobileMenu.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Закрыть меню");
    document.body.classList.add("is-locked");
    requestAnimationFrame(() => mobileMenu.classList.add("is-open"));
    if (menuLinks[0]) menuLinks[0].focus();
  };

  const closeMenu = (returnFocus = true) => {
    if (!mobileMenu || mobileMenu.hidden) return;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Открыть меню");
    document.body.classList.remove("is-locked");
    mobileMenu.classList.remove("is-open");
    const finish = () => {
      if (toggle.getAttribute("aria-expanded") === "false") mobileMenu.hidden = true;
    };
    if (reduceMotion.matches) finish();
    else closeTimer = window.setTimeout(finish, 250);
    if (returnFocus) toggle.focus();
  };

  if (toggle && mobileMenu) {
    toggle.addEventListener("click", () => {
      if (toggle.getAttribute("aria-expanded") === "true") closeMenu();
      else openMenu();
    });

    menuLinks.forEach((link) => link.addEventListener("click", () => closeMenu(false)));

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        closeMenu();
      }
    });

    const mq = window.matchMedia("(min-width: 1061px)");
    const onChange = (e) => {
      if (e.matches) closeMenu(false);
    };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
  }

  /* ---------- Появление секций при скролле ---------- */
  const revealables = $$("[data-reveal]");

  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    revealables.forEach((el) => {
      const siblings = Array.from(el.parentElement.children).filter((n) =>
        n.hasAttribute("data-reveal")
      );
      const index = siblings.indexOf(el);
      el.style.transitionDelay = `${Math.min(index * 70, 210)}ms`;
      io.observe(el);
    });
  } else {
    revealables.forEach((el) => el.classList.add("is-in"));
  }

  /* ---------- Меню: табы ---------- */
  const tablist = $(".tablist");
  const tabs = $$(".tab");

  if (tablist && tabs.length) {
    const selectTab = (key, { focus = false, updateUrl = true } = {}) => {
      const tab = tabs.find((t) => t.dataset.key === key);
      if (!tab) return;

      tabs.forEach((t) => {
        const active = t === tab;
        t.setAttribute("aria-selected", String(active));
        t.tabIndex = active ? 0 : -1;
        const panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !active;
      });

      if (focus) tab.focus();
      if (!updateUrl || !window.history.replaceState) return;

      const url = new URL(window.location.href);
      url.searchParams.set("menu", key);
      window.history.replaceState(null, "", url);
    };

    const initial = new URLSearchParams(window.location.search).get("menu");
    if (initial && tabs.some((t) => t.dataset.key === initial)) {
      selectTab(initial, { updateUrl: false });
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => selectTab(tab.dataset.key));
      tab.addEventListener("keydown", (event) => {
        let next = -1;
        if (event.key === "ArrowRight") next = (i + 1) % tabs.length;
        else if (event.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        if (next < 0) return;
        event.preventDefault();
        selectTab(tabs[next].dataset.key, { focus: true });
      });
    });
  }

  /* ---------- Открыто / закрыто (по Москве) ---------- */
  const SCHEDULE = {
    0: [540, 1320], // вс 9:00–22:00
    1: [480, 1260], // пн 8:00–21:00
    2: [480, 1260],
    3: [480, 1260],
    4: [480, 1260],
    5: [480, 1260],
    6: [540, 1320], // сб 9:00–22:00
  };

  const WEEKDAY = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  const moscowNow = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Moscow",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());
    const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
    return {
      day: WEEKDAY[get("weekday")] ?? new Date().getDay(),
      minutes: Number(get("hour")) * 60 + Number(get("minute")),
    };
  };

  const fmt = (minutes) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h}:${String(m).padStart(2, "0")}`;
  };

  const statusText = () => {
    const { day, minutes } = moscowNow();
    const [open, close] = SCHEDULE[day];

    if (minutes < open) return { open: false, text: `Откроемся в ${fmt(open)}` };
    if (minutes < close) return { open: true, text: `Открыто до ${fmt(close)}` };

    const tomorrow = SCHEDULE[(day + 1) % 7];
    return { open: false, text: `Завтра с ${fmt(tomorrow[0])}` };
  };

  const renderStatus = () => {
    const { open, text } = statusText();
    $$(".status").forEach((el) => {
      el.classList.toggle("is-open", open);
      el.classList.toggle("is-closed", !open);
      const label = $(".status__text", el);
      if (label) label.textContent = text;
    });
  };

  if ("Intl" in window) {
    renderStatus();
    window.setInterval(renderStatus, 60000);
  }

  /* ---------- Форма бронирования ---------- */
  const form = $("#booking-form");

  if (form) {
    const submit = $("#booking-submit");
    const statusEl = $("#booking-status");
    const dateInput = $("#date");

    const isoToday = () => {
      const d = new Date();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${d.getFullYear()}-${mm}-${dd}`;
    };

    if (dateInput) {
      dateInput.min = isoToday();
      dateInput.max = `${new Date().getFullYear() + 2}-12-31`;
    }

    const fields = {
      name: {
        el: $("#name"),
        valid: (v) => v.trim().length >= 2,
      },
      phone: {
        el: $("#phone"),
        valid: (v) => {
          const digits = v.replace(/\D/g, "");
          return digits.length >= 10 && digits.length <= 11;
        },
      },
      date: {
        el: dateInput,
        valid: (v) => Boolean(v) && v >= isoToday(),
      },
      guests: {
        el: $("#guests-count"),
        valid: (v) => v !== "",
      },
      consent: {
        el: $("#consent"),
        valid: (_, el) => el.checked,
      },
    };

    const setError = (key, show) => {
      const { el } = fields[key];
      const error = document.getElementById(`err-${key}`);
      if (!el) return;
      el.setAttribute("aria-invalid", String(show));
      if (error) error.hidden = !show;
    };

    Object.entries(fields).forEach(([key, field]) => {
      const { el } = field;
      if (!el) return;
      const event = el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(event, () => {
        if (el.getAttribute("aria-invalid") === "true" && field.valid(el.value, el)) {
          setError(key, false);
        }
      });
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      let firstInvalid = null;
      Object.entries(fields).forEach(([key, field]) => {
        if (!field.el) return;
        const ok = field.valid(field.el.value, field.el);
        setError(key, !ok);
        if (!ok && !firstInvalid) firstInvalid = field.el;
      });

      if (firstInvalid) {
        if (statusEl) {
          statusEl.textContent = "Проверьте выделенные поля и попробуйте ещё раз.";
          statusEl.classList.add("is-error");
        }
        firstInvalid.focus();
        return;
      }

      if (statusEl) {
        statusEl.textContent = "";
        statusEl.classList.remove("is-error");
      }

      submit.disabled = true;
      submit.textContent = "Отправляем…";

      window.setTimeout(() => {
        form.reset();
        Object.keys(fields).forEach((key) => setError(key, false));
        if (dateInput) dateInput.min = isoToday();
        submit.disabled = false;
        submit.textContent = "Отправить заявку";
        if (statusEl) {
          statusEl.textContent = "Заявка принята. Перезвоним в течение 15 минут, чтобы подтвердить бронь.";
        }
      }, 700);
    });
  }

  /* ---------- Плавный скролл по внутренним ссылкам (учёт reduced motion) ---------- */
  if (!reduceMotion.matches) {
    $$('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        const id = link.getAttribute("href");
        if (!id || id === "#") return;
        const target = document.querySelector(id);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        if (history.replaceState) history.replaceState(null, "", id);
      });
    });
  }
})();
