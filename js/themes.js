/* ==========================================================================
   ШТАБ // 4-Mode Theme Engine (Dark, Light, Neutral, Custom Studio)
   ========================================================================== */
(function () {
  const CUSTOM_PRESETS = [
    {
      name: "Кибер-изумруд",
      bg: "#0f1715",
      surface: "#182622",
      text: "#ecf7f2",
      accent: "#10b981",
      radius: 12,
      pattern: "grid"
    },
    {
      name: "Глубокий космос",
      bg: "#0d0b1a",
      surface: "#17142b",
      text: "#f1effc",
      accent: "#a78bfa",
      radius: 14,
      pattern: "glow"
    },
    {
      name: "Янтарный пульт",
      bg: "#17130e",
      surface: "#231d15",
      text: "#faf4ea",
      accent: "#f59e0b",
      radius: 8,
      pattern: "grid"
    },
    {
      name: "Тёплый песок",
      bg: "#efe8dc",
      surface: "#f8f4ec",
      text: "#2c241d",
      accent: "#c2410c",
      radius: 14,
      pattern: "clean"
    }
  ];

  const CUSTOM_VAR_NAMES = [
    "--bg",
    "--bg-elevated",
    "--surface",
    "--surface-hover",
    "--surface-2",
    "--border",
    "--border-strong",
    "--text",
    "--text-muted",
    "--text-subtle",
    "--accent",
    "--accent-hover",
    "--accent-contrast",
    "--accent-soft",
    "--grid-color",
    "--glow-color",
    "--radius-sm",
    "--radius-md",
    "--radius-lg"
  ];

  function hexToRgb(hex) {
    const clean = String(hex || "#000000").replace("#", "").trim();
    const full = clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean.padEnd(6, "0").slice(0, 6);
    const num = parseInt(full, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function luminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const toLin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  }

  function mixHex(hex1, hex2, ratio) {
    const a = hexToRgb(hex1);
    const b = hexToRgb(hex2);
    const m = (x, y) => Math.round(x * (1 - ratio) + y * ratio);
    const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0");
    return `#${toHex(m(a.r, b.r))}${toHex(m(a.g, b.g))}${toHex(m(a.b, b.b))}`;
  }

  function rgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  const Themes = {
    CUSTOM_PRESETS,

    apply(themeName, customConfig) {
      const root = document.documentElement;
      const valid = ["dark", "light", "neutral", "custom"].includes(themeName) ? themeName : "dark";
      root.setAttribute("data-theme", valid);

      // Clear any custom inline overrides first
      CUSTOM_VAR_NAMES.forEach((v) => root.style.removeProperty(v));
      root.removeAttribute("data-pattern");
      root.style.removeProperty("color-scheme");

      if (valid === "custom" && customConfig) {
        const bg = customConfig.bg || "#0f1715";
        const surface = customConfig.surface || "#182622";
        const text = customConfig.text || "#ecf7f2";
        const accent = customConfig.accent || "#10b981";
        const radius = Number(customConfig.radius ?? 12);
        const pattern = customConfig.pattern || "grid";

        const isDark = luminance(bg) < 0.45;
        const accentIsLight = luminance(accent) > 0.42;

        const elevated = mixHex(bg, surface, 0.55);
        const surfaceHover = isDark ? mixHex(surface, "#ffffff", 0.06) : mixHex(surface, "#000000", 0.04);
        const surface2 = isDark ? mixHex(surface, "#ffffff", 0.11) : mixHex(surface, "#000000", 0.08);
        const accentHover = isDark ? mixHex(accent, "#ffffff", 0.16) : mixHex(accent, "#000000", 0.14);

        root.style.setProperty("--bg", bg);
        root.style.setProperty("--bg-elevated", elevated);
        root.style.setProperty("--surface", surface);
        root.style.setProperty("--surface-hover", surfaceHover);
        root.style.setProperty("--surface-2", surface2);
        root.style.setProperty("--border", rgba(text, isDark ? 0.14 : 0.12));
        root.style.setProperty("--border-strong", rgba(text, isDark ? 0.28 : 0.24));
        root.style.setProperty("--text", text);
        root.style.setProperty("--text-muted", rgba(text, 0.72));
        root.style.setProperty("--text-subtle", rgba(text, 0.52));
        root.style.setProperty("--accent", accent);
        root.style.setProperty("--accent-hover", accentHover);
        root.style.setProperty("--accent-contrast", accentIsLight ? "#0b1116" : "#ffffff");
        root.style.setProperty("--accent-soft", rgba(accent, 0.16));
        root.style.setProperty("--grid-color", rgba(text, isDark ? 0.055 : 0.05));
        root.style.setProperty("--glow-color", rgba(accent, isDark ? 0.15 : 0.1));
        root.style.setProperty("--radius-sm", `${Math.max(4, radius - 4)}px`);
        root.style.setProperty("--radius-md", `${radius}px`);
        root.style.setProperty("--radius-lg", `${radius + 4}px`);
        root.style.setProperty("color-scheme", isDark ? "dark" : "light");
        root.setAttribute("data-pattern", pattern);
      }

      // Sync active button state in topbar
      document.querySelectorAll("[data-theme-set]").forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-theme-set") === valid);
      });
    },

    renderCustomStudioHTML(custom) {
      const presetsHTML = CUSTOM_PRESETS.map((p, idx) => `
        <button type="button" class="preset-chip" data-apply-preset="${idx}">
          <span class="preset-dots">
            <i style="background:${p.bg}"></i>
            <i style="background:${p.surface}"></i>
            <i style="background:${p.accent}"></i>
          </span>
          <span>${p.name}</span>
        </button>
      `).join("");

      return `
        <div class="field">
          <label>Готовые кастомные пресеты</label>
          <div class="preset-row">${presetsHTML}</div>
        </div>

        <div class="field">
          <label>Основные цвета</label>
          <div class="color-grid">
            <label class="color-field">
              <span>Фон</span>
              <input type="color" data-custom-key="bg" value="${custom.bg}" />
            </label>
            <label class="color-field">
              <span>Карточки</span>
              <input type="color" data-custom-key="surface" value="${custom.surface}" />
            </label>
            <label class="color-field">
              <span>Текст</span>
              <input type="color" data-custom-key="text" value="${custom.text}" />
            </label>
            <label class="color-field">
              <span>Акцент</span>
              <input type="color" data-custom-key="accent" value="${custom.accent}" />
            </label>
          </div>
        </div>

        <div class="form-grid">
          <div class="field">
            <label>Скругление углов: <span class="mono" data-radius-label>${custom.radius}px</span></label>
            <input type="range" min="4" max="22" step="2" value="${custom.radius}" data-custom-key="radius" />
          </div>
          <div class="field">
            <label>Текстура фона</label>
            <select class="select" data-custom-key="pattern">
              <option value="grid" ${custom.pattern === "grid" ? "selected" : ""}>Инженерная сетка</option>
              <option value="glow" ${custom.pattern === "glow" ? "selected" : ""}>Мягкое свечение</option>
              <option value="clean" ${custom.pattern === "clean" ? "selected" : ""}>Чистый ровный фон</option>
            </select>
          </div>
        </div>

        <div class="btn-row" style="margin-top:8px">
          <button type="button" class="btn btn-sm" data-reset-custom>Сбросить кастом</button>
        </div>
      `;
    },

    bindStudioEvents(container, store, onAfterChange) {
      if (!container) return;

      container.querySelectorAll("[data-custom-key]").forEach((el) => {
        const eventName = el.tagName === "SELECT" ? "change" : "input";
        el.addEventListener(eventName, () => {
          const key = el.getAttribute("data-custom-key");
          const val = key === "radius" ? Number(el.value) : el.value;
          store.state.theme = "custom";
          store.state.customTheme[key] = val;
          if (key === "radius") {
            const lbl = container.querySelector("[data-radius-label]");
            if (lbl) lbl.textContent = `${val}px`;
          }
          Themes.apply("custom", store.state.customTheme);
          store.save();
          if (onAfterChange) onAfterChange();
        });
      });

      container.querySelectorAll("[data-apply-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const preset = CUSTOM_PRESETS[Number(btn.getAttribute("data-apply-preset"))];
          if (!preset) return;
          store.state.theme = "custom";
          store.state.customTheme = {
            bg: preset.bg,
            surface: preset.surface,
            text: preset.text,
            accent: preset.accent,
            radius: preset.radius,
            pattern: preset.pattern
          };
          Themes.apply("custom", store.state.customTheme);
          store.save();
          if (onAfterChange) onAfterChange(true);
        });
      });

      const resetBtn = container.querySelector("[data-reset-custom]");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          store.state.theme = "custom";
          store.state.customTheme = store.getDefaultCustomTheme();
          Themes.apply("custom", store.state.customTheme);
          store.save();
          if (onAfterChange) onAfterChange(true);
        });
      }
    }
  };

  window.HQ = window.HQ || {};
  window.HQ.Themes = Themes;
})();
