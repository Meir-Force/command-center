/* ==========================================================================
   ШТАБ // Main Application Logic
   ========================================================================== */
(function () {
  const { Store, Themes } = window.HQ;

  const UI = {
    view: "dashboard",
    projectFilter: "all",
    projectQuery: "",
    courseFilter: "all",
    courseQuery: "",
    taskFilter: "active",
    noteQuery: ""
  };

  // Focus Timer runtime state
  const Timer = {
    secondsLeft: 25 * 60,
    durationMinutes: 25,
    running: false,
    intervalId: null,
    targetType: "", // project | course | ""
    targetId: ""
  };

  // DOM helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(message, tone = "info") {
    const stack = $("#toastStack");
    if (!stack) return;
    const el = document.createElement("div");
    el.className = `toast ${tone}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 200ms ease";
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function formatMinutes(mins) {
    const m = Math.max(0, Math.round(Number(mins) || 0));
    if (m < 60) return `${m} мин`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? `${h} ч ${rem} мин` : `${h} ч`;
  }

  function formatClock(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function projectProgress(p) {
    const list = p.milestones || [];
    if (!list.length) return p.status === "live" || p.status === "archived" ? 100 : 0;
    const done = list.filter((m) => m.done).length;
    return Math.round((done / list.length) * 100);
  }

  function courseProgress(c) {
    const list = c.modules || [];
    if (!list.length) return c.status === "completed" ? 100 : 0;
    const done = list.filter((m) => m.done).length;
    return Math.round((done / list.length) * 100);
  }

  const PROJECT_STATUS = {
    idea: { label: "Идея", cls: "badge-neutral" },
    active: { label: "В работе", cls: "badge-accent" },
    live: { label: "Запущен", cls: "badge-ok" },
    paused: { label: "Пауза", cls: "badge-warn" },
    archived: { label: "Архив", cls: "badge-neutral" }
  };

  const COURSE_STATUS = {
    planned: { label: "Запланирован", cls: "badge-neutral" },
    active: { label: "В процессе", cls: "badge-accent" },
    completed: { label: "Пройден", cls: "badge-ok" }
  };

  const PRIORITY_META = {
    high: { label: "Высокий", cls: "badge-danger" },
    medium: { label: "Средний", cls: "badge-warn" },
    low: { label: "Обычный", cls: "badge-neutral" }
  };

  /* ========================================================================
     Navigation, Shell, Clock & Badges
     ======================================================================== */
  function updateShellChrome() {
    const st = Store.state;
    const brandTitle = $(".brand-title");
    if (brandTitle) brandTitle.textContent = st.profile.hqName || "ШТАБ";

    const activeProjects = st.projects.filter((p) => p.status !== "archived").length;
    const activeCourses = st.courses.filter((c) => c.status !== "completed").length;
    const openTasks = st.tasks.filter((t) => !t.done).length + st.inbox.length;
    const enabledAuto = st.automations.filter((a) => a.enabled).length;

    const setBadge = (id, val) => {
      const el = $(id);
      if (el) el.textContent = String(val);
    };
    setBadge("#navBadgeProjects", activeProjects);
    setBadge("#navBadgeCourses", activeCourses);
    setBadge("#navBadgeTasks", openTasks);
    setBadge("#navBadgeAuto", enabledAuto);

    $$(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === UI.view);
    });
  }

  function updateClock() {
    const el = $("#sidebarClock");
    if (el) {
      el.textContent = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    }
  }

  function setView(viewName) {
    UI.view = viewName;
    closeMobileSidebar();
    render();
    const content = $("#viewContainer");
    if (content) content.scrollTop = 0;
  }

  function openMobileSidebar() {
    $("#sidebar")?.classList.add("open");
    const bd = $("#sidebarBackdrop");
    if (bd) bd.hidden = false;
  }

  function closeMobileSidebar() {
    $("#sidebar")?.classList.remove("open");
    const bd = $("#sidebarBackdrop");
    if (bd) bd.hidden = true;
  }

  /* ========================================================================
     Theme Drawer & Quick Switch
     ======================================================================== */
  function openThemeDrawer() {
    const drawer = $("#themeDrawer");
    const bd = $("#themeDrawerBackdrop");
    const body = $("#themeDrawerBody");
    if (!drawer || !bd || !body) return;
    drawer.hidden = false;
    bd.hidden = false;
    renderThemeDrawerBody();
  }

  function closeThemeDrawer() {
    const drawer = $("#themeDrawer");
    const bd = $("#themeDrawerBackdrop");
    if (drawer) drawer.hidden = true;
    if (bd) bd.hidden = true;
  }

  function renderThemeDrawerBody() {
    const body = $("#themeDrawerBody");
    if (!body) return;
    body.innerHTML = Themes.renderCustomStudioHTML(Store.state.customTheme);
    Themes.bindStudioEvents(body, Store, (rerender) => {
      if (rerender) renderThemeDrawerBody();
      if (UI.view === "settings") render();
    });
  }

  function setThemeMode(mode, openStudioIfAlreadyCustom = true) {
    const wasCustom = Store.state.theme === "custom";
    Store.state.theme = mode;
    Themes.apply(mode, Store.state.customTheme);
    Store.save();
    const names = { dark: "Тёмный режим", light: "Светлый режим", neutral: "Нейтральный режим", custom: "Кастомная тема" };
    toast(`Включён: ${names[mode] || mode}`, "ok");
    if (mode === "custom" && (openStudioIfAlreadyCustom || !wasCustom)) {
      openThemeDrawer();
    }
    if (UI.view === "settings") render();
  }

  /* ========================================================================
     Focus Timer Engine
     ======================================================================== */
  function syncTimerUI() {
    const pill = $("#topbarFocusPill");
    const timeEl = $("#topbarFocusTime");
    if (timeEl) timeEl.textContent = formatClock(Timer.secondsLeft);
    if (pill) pill.classList.toggle("running", Timer.running);

    const bigClock = $("#focusStudioClock");
    if (bigClock) bigClock.textContent = formatClock(Timer.secondsLeft);

    const toggleBtn = $("#focusToggleBtn");
    if (toggleBtn) toggleBtn.textContent = Timer.running ? "Пауза" : "Старт";
  }

  function startFocusFor(type, id, label) {
    Timer.targetType = type;
    Timer.targetId = id;
    if (!Timer.running) {
      Timer.secondsLeft = Timer.durationMinutes * 60;
      startTimer();
    }
    toast(`Фокус запущен: ${label}`, "ok");
    Store.log(`Запущена фокус-сессия: ${label}`, "info");
    syncTimerUI();
  }

  function startTimer() {
    if (Timer.running) return;
    Timer.running = true;
    Timer.intervalId = setInterval(() => {
      Timer.secondsLeft -= 1;
      if (Timer.secondsLeft <= 0) {
        completeFocusSession();
      } else {
        syncTimerUI();
      }
    }, 1000);
    syncTimerUI();
  }

  function pauseTimer() {
    Timer.running = false;
    if (Timer.intervalId) {
      clearInterval(Timer.intervalId);
      Timer.intervalId = null;
    }
    syncTimerUI();
  }

  function resetTimer(minutes) {
    pauseTimer();
    if (minutes) Timer.durationMinutes = minutes;
    Timer.secondsLeft = Timer.durationMinutes * 60;
    syncTimerUI();
  }

  function completeFocusSession() {
    pauseTimer();
    const mins = Timer.durationMinutes;
    Store.state.focus.sessionsCompleted += 1;
    Store.state.focus.totalMinutes += mins;

    let label = "Свободный фокус";
    if (Timer.targetType === "project" && Timer.targetId) {
      const p = Store.state.projects.find((x) => x.id === Timer.targetId);
      if (p) {
        p.focusMinutes = (p.focusMinutes || 0) + mins;
        label = `проект «${p.name}»`;
      }
    } else if (Timer.targetType === "course" && Timer.targetId) {
      const c = Store.state.courses.find((x) => x.id === Timer.targetId);
      if (c) {
        c.focusMinutes = (c.focusMinutes || 0) + mins;
        label = `курс «${c.title}»`;
      }
    }

    Timer.secondsLeft = Timer.durationMinutes * 60;
    Store.log(`Завершена фокус-сессия (${mins} мин) — ${label}.`, "ok");
    toast(`Отлично! +${mins} мин в фокус (${label})`, "ok");
    syncTimerUI();
    render();
  }

  /* ========================================================================
     Modal Helpers
     ======================================================================== */
  function openModal(title, html, onMount) {
    const bd = $("#modalBackdrop");
    const t = $("#modalTitle");
    const body = $("#modalBody");
    if (!bd || !t || !body) return;
    t.textContent = title;
    body.innerHTML = html;
    bd.hidden = false;
    if (onMount) onMount(body);
  }

  function closeModal() {
    const bd = $("#modalBackdrop");
    if (bd) bd.hidden = true;
  }

  /* ========================================================================
     Real Automation & Node Actions (Ping, Webhook, Briefing, Telegram)
     ======================================================================== */
  async function sendTelegramMessage(text) {
    const { telegramToken, telegramChatId } = Store.state.profile;
    if (!telegramToken || !telegramChatId) {
      throw new Error("Укажи Bot Token и Chat ID в разделе «Темы и настройки».");
    }
    const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(telegramToken)}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: telegramChatId, text })
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      throw new Error(data.description || `HTTP ${resp.status}`);
    }
    return data;
  }

  async function pingEndpoint(url) {
    const started = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      await fetch(url, { method: "GET", mode: "no-cors", signal: controller.signal });
      clearTimeout(timer);
      const ms = Math.max(1, Math.round(performance.now() - started));
      return { ok: true, ms, note: `Ответ за ${ms} мс` };
    } catch (err) {
      clearTimeout(timer);
      return { ok: false, ms: 0, note: err.name === "AbortError" ? "Таймаут (>5с)" : "Недоступен" };
    }
  }

  async function pingProjectNode(projectId) {
    const p = Store.state.projects.find((x) => x.id === projectId);
    if (!p) return;

    if (!p.nodeEndpoint) {
      p.nodeStatus = p.status === "live" ? "online" : "idle";
      p.lastPing = "URL узла не задан (добавь в карточке)";
      Store.save();
      toast("У проекта ещё не указан Endpoint URL — открой карточку, чтобы добавить.", "warn");
      render();
      return;
    }

    toast(`Проверяю узел: ${p.name}...`, "info");
    const res = await pingEndpoint(p.nodeEndpoint);
    p.nodeStatus = res.ok ? "online" : "offline";
    p.lastPing = `${res.note} · ${Store.nowTime()}`;
    Store.log(`Пинг «${p.name}»: ${res.ok ? "ONLINE" : "OFFLINE"} (${res.note})`, res.ok ? "ok" : "danger");
    toast(`${p.name}: ${res.ok ? "Узел отвечает" : "Узел недоступен"} (${res.note})`, res.ok ? "ok" : "danger");
    render();
  }

  async function triggerProjectWebhook(projectId) {
    const p = Store.state.projects.find((x) => x.id === projectId);
    if (!p) return;
    if (!p.webhookUrl) {
      toast("Сначала укажи Webhook URL в настройках этого проекта.", "warn");
      openProjectDetail(projectId);
      return;
    }
    toast(`Отправляю команду на ${p.name}...`, "info");
    try {
      await fetch(p.webhookUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "shtab", project: p.name, timestamp: new Date().toISOString() })
      });
      Store.log(`Отправлен Webhook для проекта «${p.name}».`, "ok");
      toast(`Webhook отправлен: ${p.name}`, "ok");
    } catch (err) {
      Store.log(`Ошибка Webhook для «${p.name}»: ${err.message}`, "danger");
      toast(`Ошибка отправки: ${err.message}`, "danger");
    }
    render();
  }

  function buildBriefingText() {
    const st = Store.state;
    const today = Store.todayISO();
    const openTasks = st.tasks.filter((t) => !t.done);
    const dueToday = openTasks.filter((t) => t.due === today);
    const activeProjects = st.projects.filter((p) => p.status === "active" || p.status === "live");
    const activeCourses = st.courses.filter((c) => c.status === "active");

    const lines = [
      `СВОДКА ШТАБА (${new Date().toLocaleDateString("ru-RU")})`,
      ``,
      `Проекты в работе/онлайн: ${activeProjects.length}`,
      ...activeProjects.map((p) => `• ${p.name} — ${projectProgress(p)}%`),
      ``,
      `Учёба сейчас: ${activeCourses.length}`,
      ...activeCourses.map((c) => `• ${c.title} — ${courseProgress(c)}%`),
      ``,
      `Открытые задачи: ${openTasks.length} (на сегодня: ${dueToday.length})`,
      ...openTasks.slice(0, 6).map((t) => `• [${t.priority.toUpperCase()}] ${t.title}`),
      ``,
      `Входящих в Инбоксе: ${st.inbox.length} | Фокус всего: ${formatMinutes(st.focus.totalMinutes)}`
    ];
    return lines.join("\n");
  }

  async function runAutomation(autoId) {
    const a = Store.state.automations.find((x) => x.id === autoId);
    if (!a) return;

    if (a.type === "briefing") {
      const text = buildBriefingText();
      let tgNote = "";
      if (Store.state.profile.telegramToken && Store.state.profile.telegramChatId) {
        try {
          await sendTelegramMessage(text);
          tgNote = " и отправлена в Telegram";
        } catch (err) {
          tgNote = ` (Telegram: ${err.message})`;
        }
      }
      a.lastRun = `Выполнено в ${Store.nowTime()}${tgNote}`;
      a.lastStatus = "online";
      Store.log(`Сценарий «${a.name}» выполнен${tgNote}.`, "ok");
      openModal("Ежедневная сводка штаба", `
        <pre class="textarea mono" style="white-space:pre-wrap;min-height:220px;margin:0 0 12px">${esc(text)}</pre>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="copyBriefBtn">Скопировать сводку</button>
          <button type="button" class="btn btn-sm" id="closeBriefBtn">Закрыть</button>
        </div>
      `, (body) => {
        $("#copyBriefBtn", body)?.addEventListener("click", () => {
          navigator.clipboard?.writeText(text);
          toast("Сводка скопирована в буфер", "ok");
        });
        $("#closeBriefBtn", body)?.addEventListener("click", closeModal);
      });
      render();
      return;
    }

    if (a.type === "healthcheck") {
      const withEndpoints = Store.state.projects.filter((p) => p.nodeEndpoint);
      if (!withEndpoints.length) {
        a.lastRun = `Нет URL узлов (${Store.nowTime()})`;
        a.lastStatus = "warn";
        Store.log("Health Check: пока ни у одного проекта не задан Endpoint URL.", "warn");
        toast("Добавь Endpoint URL хотя бы одному проекту, чтобы проверять связь.", "warn");
        render();
        return;
      }
      toast(`Проверяю ${withEndpoints.length} узл(а)...`, "info");
      let okCount = 0;
      for (const p of withEndpoints) {
        const res = await pingEndpoint(p.nodeEndpoint);
        p.nodeStatus = res.ok ? "online" : "offline";
        p.lastPing = `${res.note} · ${Store.nowTime()}`;
        if (res.ok) okCount++;
      }
      a.lastRun = `Онлайн ${okCount}/${withEndpoints.length} · ${Store.nowTime()}`;
      a.lastStatus = okCount === withEndpoints.length ? "online" : "warn";
      Store.log(`Health Check завершён: ${okCount}/${withEndpoints.length} узлов отвечают.`, okCount === withEndpoints.length ? "ok" : "warn");
      toast(`Проверка завершена: ${okCount} из ${withEndpoints.length} онлайн`, "ok");
      render();
      return;
    }

    if (a.type === "telegram") {
      try {
        const msg = a.payload || `Сигнал из Штаба: ${a.name} (${Store.nowTime()})`;
        await sendTelegramMessage(msg);
        a.lastRun = `Отправлено в Telegram · ${Store.nowTime()}`;
        a.lastStatus = "online";
        Store.log(`Telegram-сценарий «${a.name}» отправлен.`, "ok");
        toast("Сообщение отправлено в Telegram!", "ok");
      } catch (err) {
        a.lastRun = `Ошибка: ${err.message}`;
        a.lastStatus = "offline";
        toast(err.message, "danger");
      }
      render();
      return;
    }

    // Webhook
    if (!a.endpoint) {
      toast("Укажи URL для Webhook в настройках этого сценария.", "warn");
      openAutomationModal(a);
      return;
    }
    toast(`Отправляю ${a.method || "POST"} на Webhook...`, "info");
    try {
      const opts = { method: a.method || "POST", mode: "no-cors" };
      if ((a.method || "POST") !== "GET" && a.payload) {
        opts.headers = { "Content-Type": "application/json" };
        opts.body = a.payload;
      }
      await fetch(a.endpoint, opts);
      a.lastRun = `Запрос отправлен · ${Store.nowTime()}`;
      a.lastStatus = "online";
      Store.log(`Webhook «${a.name}» отправлен на ${a.endpoint}`, "ok");
      toast(`Webhook «${a.name}» успешно отправлен!`, "ok");
    } catch (err) {
      a.lastRun = `Ошибка: ${err.message}`;
      a.lastStatus = "offline";
      Store.log(`Ошибка Webhook «${a.name}»: ${err.message}`, "danger");
      toast(`Ошибка Webhook: ${err.message}`, "danger");
    }
    render();
  }

  /* ========================================================================
     VIEWS RENDERING
     ======================================================================== */
  function render() {
    updateShellChrome();
    const mount = $("#viewContainer");
    if (!mount) return;

    switch (UI.view) {
      case "dashboard": renderDashboard(mount); break;
      case "projects": renderProjects(mount); break;
      case "courses": renderCourses(mount); break;
      case "inbox": renderInbox(mount); break;
      case "automations": renderAutomations(mount); break;
      case "vault": renderVault(mount); break;
      case "settings": renderSettings(mount); break;
      default: renderDashboard(mount);
    }
  }

  /* ---------- 1. DASHBOARD ---------- */
  function renderDashboard(mount) {
    const st = Store.state;
    const hour = new Date().getHours();
    const greeting = hour < 6 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
    const dateStr = new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });

    const activeProjects = st.projects.filter((p) => p.status === "active" || p.status === "live");
    const liveCount = st.projects.filter((p) => p.status === "live").length;
    const avgCourse = st.courses.length
      ? Math.round(st.courses.reduce((acc, c) => acc + courseProgress(c), 0) / st.courses.length)
      : 0;
    const openTasks = st.tasks.filter((t) => !t.done);
    const doneTasks = st.tasks.filter((t) => t.done).length;
    const enabledAuto = st.automations.filter((a) => a.enabled).length;

    const topTasks = openTasks.slice(0, 5);
    const activeCourses = st.courses.filter((c) => c.status !== "completed").slice(0, 3);

    mount.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${greeting}, ${esc(st.profile.commanderName || "Командир")}</h1>
          <p class="page-subtitle" style="text-transform:capitalize">${esc(dateStr)} · Все системы под контролем</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-sm" id="dashBriefBtn">Сводка дня</button>
          <button class="btn btn-sm" id="dashThemeBtn">Настроить тему</button>
          <button class="btn btn-primary btn-sm" id="dashNewProjectBtn">+ Новый проект</button>
        </div>
      </div>

      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top"><span>Проекты</span><span class="badge badge-ok">${liveCount} онлайн</span></div>
          <div class="kpi-value">${st.projects.length}</div>
          <div class="kpi-sub">В активной работе: ${activeProjects.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Учёба и курсы</span><span class="badge badge-accent">${st.courses.length} шт.</span></div>
          <div class="kpi-value">${avgCourse}%</div>
          <div class="kpi-sub">Средний прогресс по курсам</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Задачи и Инбокс</span><span class="badge badge-warn">${st.inbox.length} входящих</span></div>
          <div class="kpi-value">${openTasks.length}</div>
          <div class="kpi-sub">Закрыто задач: ${doneTasks}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Автоматизация / Фокус</span><span class="badge badge-neutral">${enabledAuto} активн.</span></div>
          <div class="kpi-value">${formatMinutes(st.focus.totalMinutes)}</div>
          <div class="kpi-sub">Сессий фокуса: ${st.focus.sessionsCompleted}</div>
        </div>
      </section>

      <div class="dashboard-grid">
        <div class="stack-col">
          <!-- Focus Tasks -->
          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Фокус дня</h2>
              <button class="btn btn-ghost btn-xs" data-goto="inbox">Все задачи →</button>
            </div>
            <form class="quick-form" id="dashQuickTaskForm">
              <input class="input" id="dashQuickTaskInput" type="text" placeholder="Быстро добавить задачу на сегодня..." />
              <button class="btn btn-primary btn-sm" type="submit">Добавить</button>
            </form>
            <div class="list-stack">
              ${topTasks.length ? topTasks.map((t) => renderTaskRowHTML(t)).join("") : `
                <div class="empty-state" style="padding:20px">
                  <p style="margin:0">Открытых задач нет — отличный темп! Добавь новую выше.</p>
                </div>
              `}
            </div>
          </section>

          <!-- Projects Pulse -->
          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Пульс проектов и узлов</h2>
              <button class="btn btn-ghost btn-xs" data-goto="projects">Открыть все →</button>
            </div>
            <div class="list-stack">
              ${st.projects.length ? st.projects.slice(0, 4).map((p) => {
                const prog = projectProgress(p);
                const stMeta = PROJECT_STATUS[p.status] || PROJECT_STATUS.idea;
                return `
                  <div class="node-box">
                    <div class="node-row">
                      <div style="display:flex;align-items:center;gap:8px;min-width:0">
                        <span class="status-dot ${esc(p.nodeStatus || "idle")}"></span>
                        <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</strong>
                        <span class="badge ${stMeta.cls}">${stMeta.label}</span>
                      </div>
                      <div class="btn-row">
                        <button class="btn btn-xs" data-ping-project="${p.id}">Пинг</button>
                        <button class="btn btn-xs" data-open-project="${p.id}">Пульт</button>
                      </div>
                    </div>
                    <div class="progress-wrap">
                      <div class="progress-meta">
                        <span>${esc(p.lastPing || "Готов")}</span>
                        <span class="mono">${prog}%</span>
                      </div>
                      <div class="progress-track"><div class="progress-fill ${prog === 100 ? "done" : ""}" style="width:${prog}%"></div></div>
                    </div>
                  </div>
                `;
              }).join("") : `<div class="empty-state"><p style="margin:0">Проектов пока нет. Создай первый проект!</p></div>`}
            </div>
          </section>
        </div>

        <div class="stack-col">
          <!-- Courses -->
          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Учёба сейчас</h2>
              <button class="btn btn-ghost btn-xs" data-goto="courses">Все курсы →</button>
            </div>
            <div class="list-stack">
              ${activeCourses.length ? activeCourses.map((c) => {
                const prog = courseProgress(c);
                const doneCount = (c.modules || []).filter((m) => m.done).length;
                const total = (c.modules || []).length;
                return `
                  <div class="node-box">
                    <div class="node-row">
                      <strong style="font-size:13.5px">${esc(c.title)}</strong>
                      <span class="mono" style="font-size:12px">${prog}%</span>
                    </div>
                    <div class="progress-track"><div class="progress-fill ${prog === 100 ? "done" : ""}" style="width:${prog}%"></div></div>
                    <div class="node-row">
                      <span class="muted" style="font-size:12px">${esc(c.platform)} · ${doneCount}/${total} модулей</span>
                      <div class="btn-row">
                        <button class="btn btn-xs btn-primary" data-step-course="${c.id}">+1 модуль</button>
                        <button class="btn btn-xs" data-open-course="${c.id}">Открыть</button>
                      </div>
                    </div>
                  </div>
                `;
              }).join("") : `<div class="empty-state" style="padding:20px"><p style="margin:0">Нет активных курсов. Добавь курс в разделе «Учёба».</p></div>`}
            </div>
          </section>

          <!-- Activity Log -->
          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Журнал событий штаба</h2>
              <span class="badge badge-neutral">Live</span>
            </div>
            <div class="log-list">
              ${st.activity.slice(0, 6).map((item) => `
                <div class="log-item">
                  <span class="log-time">${esc(item.time)}</span>
                  <span>${esc(item.text)}</span>
                </div>
              `).join("")}
            </div>
          </section>
        </div>
      </div>
    `;

    // Bind dashboard events
    $("#dashBriefBtn", mount)?.addEventListener("click", () => {
      const brief = Store.state.automations.find((a) => a.type === "briefing");
      if (brief) runAutomation(brief.id);
    });
    $("#dashThemeBtn", mount)?.addEventListener("click", openThemeDrawer);
    $("#dashNewProjectBtn", mount)?.addEventListener("click", () => openProjectEditor());

    $("#dashQuickTaskForm", mount)?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("#dashQuickTaskInput", mount);
      const val = input.value.trim();
      if (!val) return;
      Store.state.tasks.unshift({
        id: Store.uid("task"),
        title: val,
        done: false,
        priority: "medium",
        due: Store.todayISO(),
        linkType: "",
        linkId: ""
      });
      Store.log(`Добавлена задача: «${val}»`, "info");
      toast("Задача добавлена в Фокус дня", "ok");
      render();
    });

    bindCommonViewActions(mount);
  }

  /* ---------- 2. PROJECTS HUB ---------- */
  function renderProjects(mount) {
    const st = Store.state;
    const filters = [
      { id: "all", label: "Все" },
      { id: "live", label: "Запущены" },
      { id: "active", label: "В работе" },
      { id: "idea", label: "Идеи" },
      { id: "paused", label: "Пауза" },
      { id: "archived", label: "Архив" }
    ];

    const q = UI.projectQuery.toLowerCase();
    const filtered = st.projects.filter((p) => {
      const matchStatus = UI.projectFilter === "all" || p.status === UI.projectFilter;
      const matchQ = !q || p.name.toLowerCase().includes(q) || (p.description || "").toLowerCase().includes(q) || (p.tags || []).join(" ").toLowerCase().includes(q);
      return matchStatus && matchQ;
    });

    mount.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Проекты и узлы управления</h1>
          <p class="page-subtitle">От сырых идей до запущенных сервисов — с этапами, проверкой связи и вебхуками</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-sm" id="pingAllNodesBtn">Проверить все узлы</button>
          <button class="btn btn-primary btn-sm" id="newProjectBtn">+ Новый проект</button>
        </div>
      </div>

      <div class="filter-bar">
        <div class="filter-tabs">
          ${filters.map((f) => `
            <button class="filter-tab ${UI.projectFilter === f.id ? "active" : ""}" data-proj-filter="${f.id}">${f.label}</button>
          `).join("")}
        </div>
        <input class="input" id="projectSearchInput" style="max-width:260px" type="search" placeholder="Поиск проекта или тега..." value="${esc(UI.projectQuery)}" />
      </div>

      ${filtered.length ? `
        <div class="card-grid">
          ${filtered.map((p) => {
            const prog = projectProgress(p);
            const stMeta = PROJECT_STATUS[p.status] || PROJECT_STATUS.idea;
            const prMeta = PRIORITY_META[p.priority] || PRIORITY_META.medium;
            const doneSteps = (p.milestones || []).filter((m) => m.done).length;
            const totalSteps = (p.milestones || []).length;
            return `
              <article class="entity-card">
                <div class="entity-head">
                  <h3 class="entity-title">${esc(p.name)}</h3>
                  <span class="badge ${stMeta.cls}">${stMeta.label}</span>
                </div>
                <p class="entity-desc">${esc(p.description || "Описание пока не добавлено.")}</p>

                <div class="tag-row">
                  <span class="badge ${prMeta.cls}">${prMeta.label}</span>
                  ${(p.tags || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}
                </div>

                <div class="progress-wrap">
                  <div class="progress-meta">
                    <span>Этапы: ${doneSteps}/${totalSteps} · Фокус: ${formatMinutes(p.focusMinutes)}</span>
                    <span class="mono">${prog}%</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill ${prog === 100 ? "done" : ""}" style="width:${prog}%"></div></div>
                </div>

                <div class="node-box">
                  <div class="node-row">
                    <span style="display:flex;align-items:center;gap:7px">
                      <span class="status-dot ${esc(p.nodeStatus || "idle")}"></span>
                      <strong>Узел управления</strong>
                    </span>
                    <span class="muted" style="font-size:11.5px">${esc(p.lastPing || "Ожидает")}</span>
                  </div>
                  <div class="node-url">${esc(p.nodeEndpoint || "Endpoint не указан — добавь URL будущего сайта/бота")}</div>
                  <div class="btn-row">
                    <button class="btn btn-xs" data-ping-project="${p.id}">Пинг</button>
                    <button class="btn btn-xs" data-webhook-project="${p.id}">Вебхук</button>
                    <button class="btn btn-xs" data-focus-project="${p.id}">В фокус</button>
                  </div>
                </div>

                <div class="entity-footer">
                  <span class="muted" style="font-size:12px">${p.deadline ? `Дедлайн: ${esc(p.deadline)}` : "Без дедлайна"}</span>
                  <div class="btn-row">
                    <button class="btn btn-sm btn-primary" data-open-project="${p.id}">Управлять</button>
                  </div>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="empty-state">
          <h3>Проектов по этому фильтру нет</h3>
          <p>Создай новый проект или переключи фильтр сверху.</p>
          <button class="btn btn-primary btn-sm" id="emptyNewProjectBtn">+ Создать проект</button>
        </div>
      `}
    `;

    $$("[data-proj-filter]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        UI.projectFilter = btn.getAttribute("data-proj-filter");
        render();
      });
    });

    $("#projectSearchInput", mount)?.addEventListener("input", (e) => {
      UI.projectQuery = e.target.value;
      render();
      const inp = $("#projectSearchInput");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    $("#newProjectBtn", mount)?.addEventListener("click", () => openProjectEditor());
    $("#emptyNewProjectBtn", mount)?.addEventListener("click", () => openProjectEditor());
    $("#pingAllNodesBtn", mount)?.addEventListener("click", () => {
      const hc = Store.state.automations.find((a) => a.type === "healthcheck");
      if (hc) runAutomation(hc.id);
    });

    bindCommonViewActions(mount);
  }

  /* ---------- 3. COURSES & LEARNING ---------- */
  function renderCourses(mount) {
    const st = Store.state;
    const filters = [
      { id: "all", label: "Все" },
      { id: "active", label: "В процессе" },
      { id: "planned", label: "Запланированы" },
      { id: "completed", label: "Пройдены" }
    ];

    const q = UI.courseQuery.toLowerCase();
    const filtered = st.courses.filter((c) => {
      const matchStatus = UI.courseFilter === "all" || c.status === UI.courseFilter;
      const matchQ = !q || c.title.toLowerCase().includes(q) || (c.platform || "").toLowerCase().includes(q) || (c.category || "").toLowerCase().includes(q);
      return matchStatus && matchQ;
    });

    mount.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Учёба и курсы</h1>
          <p class="page-subtitle">Прогресс по модулям, конспекты, учёт часов и архив пройденных курсов</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary btn-sm" id="newCourseBtn">+ Добавить курс</button>
        </div>
      </div>

      <div class="filter-bar">
        <div class="filter-tabs">
          ${filters.map((f) => `
            <button class="filter-tab ${UI.courseFilter === f.id ? "active" : ""}" data-course-filter="${f.id}">${f.label}</button>
          `).join("")}
        </div>
        <input class="input" id="courseSearchInput" style="max-width:260px" type="search" placeholder="Поиск курса или платформы..." value="${esc(UI.courseQuery)}" />
      </div>

      ${filtered.length ? `
        <div class="card-grid">
          ${filtered.map((c) => {
            const prog = courseProgress(c);
            const stMeta = COURSE_STATUS[c.status] || COURSE_STATUS.active;
            const doneMod = (c.modules || []).filter((m) => m.done).length;
            const totalMod = (c.modules || []).length;
            return `
              <article class="entity-card">
                <div class="entity-head">
                  <h3 class="entity-title">${esc(c.title)}</h3>
                  <span class="badge ${stMeta.cls}">${stMeta.label}</span>
                </div>
                <div class="tag-row">
                  <span class="tag">${esc(c.platform || "Без платформы")}</span>
                  <span class="tag">${esc(c.category || "Обучение")}</span>
                  ${c.certificateUrl ? `<span class="badge badge-ok">Сертификат</span>` : ""}
                </div>
                <p class="entity-desc">${esc(c.notes || "Конспект пока пустой — нажми «Открыть», чтобы вести заметки.")}</p>

                <div class="progress-wrap">
                  <div class="progress-meta">
                    <span>Модули: ${doneMod}/${totalMod} · Время: ${formatMinutes(c.focusMinutes)}</span>
                    <span class="mono">${prog}%</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill ${prog === 100 ? "done" : ""}" style="width:${prog}%"></div></div>
                </div>

                <div class="entity-footer">
                  <div class="btn-row">
                    <button class="btn btn-xs" data-step-course="${c.id}">+1 модуль</button>
                    <button class="btn btn-xs" data-focus-course="${c.id}">В фокус</button>
                  </div>
                  <button class="btn btn-sm btn-primary" data-open-course="${c.id}">Открыть</button>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="empty-state">
          <h3>Курсов пока нет</h3>
          <p>Добавь курс, учебный предмет или книгу, чтобы отслеживать прогресс и конспекты.</p>
          <button class="btn btn-primary btn-sm" id="emptyNewCourseBtn">+ Добавить курс</button>
        </div>
      `}
    `;

    $$("[data-course-filter]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        UI.courseFilter = btn.getAttribute("data-course-filter");
        render();
      });
    });

    $("#courseSearchInput", mount)?.addEventListener("input", (e) => {
      UI.courseQuery = e.target.value;
      render();
      const inp = $("#courseSearchInput");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    $("#newCourseBtn", mount)?.addEventListener("click", () => openCourseEditor());
    $("#emptyNewCourseBtn", mount)?.addEventListener("click", () => openCourseEditor());
    bindCommonViewActions(mount);
  }

  /* ---------- 4. INBOX & TASKS ---------- */
  function renderInbox(mount) {
    const st = Store.state;
    const today = Store.todayISO();
    const filteredTasks = st.tasks.filter((t) => {
      if (UI.taskFilter === "active") return !t.done;
      if (UI.taskFilter === "today") return !t.done && t.due === today;
      if (UI.taskFilter === "high") return !t.done && t.priority === "high";
      if (UI.taskFilter === "done") return t.done;
      return true;
    });

    mount.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Инбокс и задачи</h1>
          <p class="page-subtitle">Сбрасывай любые мысли в Инбокс и в один клик превращай их в задачи, проекты или курсы</p>
        </div>
      </div>

      <div class="two-col">
        <!-- Quick Inbox -->
        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Быстрый Инбокс <span class="badge badge-accent">${st.inbox.length}</span></h2>
          </div>
          <form class="quick-form" id="inboxAddForm">
            <input class="input" id="inboxAddInput" type="text" placeholder="Записать идею, ссылку или мысль..." />
            <button class="btn btn-primary btn-sm" type="submit">Скинуть</button>
          </form>
          <div class="list-stack">
            ${st.inbox.length ? st.inbox.map((item) => `
              <div class="node-box">
                <div style="font-size:13.5px;line-height:1.45">${esc(item.text)}</div>
                <div class="node-row">
                  <span class="muted" style="font-size:11.5px">${esc(item.createdAt || "")}</span>
                  <div class="btn-row">
                    <button class="btn btn-xs" data-inbox-to-task="${item.id}">→ Задача</button>
                    <button class="btn btn-xs" data-inbox-to-project="${item.id}">→ Проект</button>
                    <button class="btn btn-xs" data-inbox-to-course="${item.id}">→ Курс</button>
                    <button class="btn btn-xs btn-danger" data-inbox-del="${item.id}">×</button>
                  </div>
                </div>
              </div>
            `).join("") : `
              <div class="empty-state" style="padding:24px">
                <h3>Инбокс чист</h3>
                <p style="margin:0">Скидывай сюда всё, что приходит в голову, чтобы не потерять.</p>
              </div>
            `}
          </div>
        </section>

        <!-- Tasks Manager -->
        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Задачи</h2>
            <div class="filter-tabs">
              ${[
                { id: "active", label: "Активные" },
                { id: "today", label: "Сегодня" },
                { id: "high", label: "Срочные" },
                { id: "done", label: "Готовые" },
                { id: "all", label: "Все" }
              ].map((f) => `
                <button class="filter-tab ${UI.taskFilter === f.id ? "active" : ""}" data-task-filter="${f.id}">${f.label}</button>
              `).join("")}
            </div>
          </div>

          <form id="taskAddForm" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
            <input class="input" id="taskAddTitle" type="text" placeholder="Новая задача..." />
            <div class="btn-row">
              <select class="select" id="taskAddPriority" style="width:auto">
                <option value="medium">Средний приоритет</option>
                <option value="high">Высокий приоритет</option>
                <option value="low">Обычный приоритет</option>
              </select>
              <input class="input" id="taskAddDue" type="date" style="width:auto" value="${today}" />
              <button class="btn btn-primary btn-sm" type="submit" style="margin-left:auto">Добавить</button>
            </div>
          </form>

          <div class="list-stack">
            ${filteredTasks.length ? filteredTasks.map((t) => renderTaskRowHTML(t, true)).join("") : `
              <div class="empty-state" style="padding:24px">
                <p style="margin:0">В этой категории задач пока нет.</p>
              </div>
            `}
          </div>
        </section>
      </div>
    `;

    $("#inboxAddForm", mount)?.addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = $("#inboxAddInput", mount);
      const text = inp.value.trim();
      if (!text) return;
      Store.state.inbox.unshift({ id: Store.uid("in"), text, createdAt: Store.todayISO() });
      Store.log(`Новая запись в Инбоксе.`, "info");
      toast("Сохранено в Инбокс", "ok");
      render();
    });

    $("#taskAddForm", mount)?.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = $("#taskAddTitle", mount).value.trim();
      if (!title) return;
      Store.state.tasks.unshift({
        id: Store.uid("task"),
        title,
        done: false,
        priority: $("#taskAddPriority", mount).value,
        due: $("#taskAddDue", mount).value,
        linkType: "",
        linkId: ""
      });
      Store.log(`Создана задача: «${title}»`, "info");
      toast("Задача добавлена", "ok");
      render();
    });

    $$("[data-task-filter]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        UI.taskFilter = btn.getAttribute("data-task-filter");
        render();
      });
    });

    $$("[data-inbox-to-task]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-inbox-to-task");
        const idx = Store.state.inbox.findIndex((x) => x.id === id);
        if (idx === -1) return;
        const [item] = Store.state.inbox.splice(idx, 1);
        Store.state.tasks.unshift({ id: Store.uid("task"), title: item.text, done: false, priority: "medium", due: Store.todayISO(), linkType: "", linkId: "" });
        Store.log(`Запись из Инбокса переведена в задачу.`, "ok");
        toast("Перенесено в задачи", "ok");
        render();
      });
    });

    $$("[data-inbox-to-project]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-inbox-to-project");
        const idx = Store.state.inbox.findIndex((x) => x.id === id);
        if (idx === -1) return;
        const [item] = Store.state.inbox.splice(idx, 1);
        Store.state.projects.unshift({
          id: Store.uid("proj"),
          name: item.text.slice(0, 68),
          description: item.text,
          status: "idea",
          priority: "medium",
          deadline: "",
          tags: ["Из Инбокса"],
          url: "",
          nodeEndpoint: "",
          webhookUrl: "",
          nodeStatus: "idle",
          lastPing: "Ожидает настройки",
          focusMinutes: 0,
          milestones: [{ id: Store.uid("m"), title: "Проработать первый шаг", done: false }]
        });
        Store.log(`Из Инбокса создан новый проект.`, "ok");
        toast("Создан проект! Смотри в разделе «Проекты»", "ok");
        render();
      });
    });

    $$("[data-inbox-to-course]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-inbox-to-course");
        const idx = Store.state.inbox.findIndex((x) => x.id === id);
        if (idx === -1) return;
        const [item] = Store.state.inbox.splice(idx, 1);
        Store.state.courses.unshift({
          id: Store.uid("crs"),
          title: item.text.slice(0, 72),
          platform: "Из Инбокса",
          category: "Обучение",
          status: "planned",
          url: "",
          certificateUrl: "",
          focusMinutes: 0,
          notes: item.text,
          modules: [{ id: Store.uid("cm"), title: "Вводный модуль", done: false }]
        });
        Store.log(`Из Инбокса добавлен новый курс.`, "ok");
        toast("Добавлено в «Учёба и курсы»", "ok");
        render();
      });
    });

    $$("[data-inbox-del]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-inbox-del");
        Store.state.inbox = Store.state.inbox.filter((x) => x.id !== id);
        Store.save();
        render();
      });
    });

    bindCommonViewActions(mount);
  }

  /* ---------- 5. AUTOMATIONS ---------- */
  function renderAutomations(mount) {
    const st = Store.state;
    const typeLabels = {
      briefing: "Сводка штаба",
      healthcheck: "Health Check",
      webhook: "HTTP Webhook",
      telegram: "Telegram Bot"
    };

    mount.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Центр автоматизаций</h1>
          <p class="page-subtitle">Сценарии, мониторинг узлов, вебхуки для n8n/API и отправка уведомлений в Telegram</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-sm" data-goto="settings">Настроить Telegram</button>
          <button class="btn btn-primary btn-sm" id="newAutoBtn">+ Новый сценарий</button>
        </div>
      </div>

      <div class="card-grid" style="margin-bottom:20px">
        ${st.automations.map((a) => `
          <article class="entity-card">
            <div class="entity-head">
              <div>
                <h3 class="entity-title">${esc(a.name)}</h3>
                <div class="tag-row" style="margin-top:6px">
                  <span class="badge badge-accent">${typeLabels[a.type] || a.type}</span>
                  <span class="tag">${esc(a.schedule || "Вручную")}</span>
                </div>
              </div>
              <button type="button" class="switch ${a.enabled ? "on" : ""}" data-toggle-auto="${a.id}" role="switch" aria-checked="${a.enabled}" aria-label="Включить или выключить сценарий">
                <span class="switch-knob"></span>
              </button>
            </div>

            <p class="entity-desc">${esc(a.description || "")}</p>

            <div class="node-box">
              <div class="node-row">
                <span style="display:flex;align-items:center;gap:7px">
                  <span class="status-dot ${esc(a.lastStatus || "idle")}"></span>
                  <span style="font-size:12px">${esc(a.lastRun || "Не запускался")}</span>
                </span>
              </div>
              ${a.endpoint ? `<div class="node-url">${esc(a.method || "POST")} ${esc(a.endpoint)}</div>` : ""}
            </div>

            <div class="entity-footer">
              <div class="btn-row">
                <button class="btn btn-xs" data-edit-auto="${a.id}">Настроить</button>
                <button class="btn btn-xs btn-danger" data-del-auto="${a.id}">Удалить</button>
              </div>
              <button class="btn btn-sm btn-primary" data-run-auto="${a.id}">Запустить</button>
            </div>
          </article>
        `).join("")}
      </div>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Журнал запусков и событий</h2>
          <button class="btn btn-xs btn-ghost" id="clearLogBtn">Очистить журнал</button>
        </div>
        <div class="log-list">
          ${st.activity.length ? st.activity.slice(0, 12).map((item) => `
            <div class="log-item">
              <span class="log-time">${esc(item.time)}</span>
              <span>${esc(item.text)}</span>
            </div>
          `).join("") : `<p class="muted" style="margin:0">Журнал пока пуст.</p>`}
        </div>
      </section>
    `;

    $("#newAutoBtn", mount)?.addEventListener("click", () => openAutomationModal());
    $("#clearLogBtn", mount)?.addEventListener("click", () => {
      Store.state.activity = [];
      Store.save();
      render();
    });

    $$("[data-toggle-auto]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = Store.state.automations.find((x) => x.id === btn.getAttribute("data-toggle-auto"));
        if (!a) return;
        a.enabled = !a.enabled;
        Store.save();
        render();
      });
    });

    $$("[data-run-auto]", mount).forEach((btn) => {
      btn.addEventListener("click", () => runAutomation(btn.getAttribute("data-run-auto")));
    });

    $$("[data-edit-auto]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = Store.state.automations.find((x) => x.id === btn.getAttribute("data-edit-auto"));
        if (a) openAutomationModal(a);
      });
    });

    $$("[data-del-auto]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-auto");
        Store.state.automations = Store.state.automations.filter((x) => x.id !== id);
        Store.save();
        toast("Сценарий удалён", "info");
        render();
      });
    });

    bindCommonViewActions(mount);
  }

  /* ---------- 6. VAULT & FOCUS STUDIO ---------- */
  function renderVault(mount) {
    const st = Store.state;
    const q = UI.noteQuery.toLowerCase();
    const notes = st.notes.filter((n) => !q || n.title.toLowerCase().includes(q) || (n.content || "").toLowerCase().includes(q) || (n.tags || []).join(" ").toLowerCase().includes(q));

    const targetOptions = [
      `<option value="">Свободный фокус (без привязки)</option>`,
      ...st.projects.map((p) => `<option value="project:${p.id}" ${Timer.targetType === "project" && Timer.targetId === p.id ? "selected" : ""}>Проект: ${esc(p.name)}</option>`),
      ...st.courses.map((c) => `<option value="course:${c.id}" ${Timer.targetType === "course" && Timer.targetId === c.id ? "selected" : ""}>Курс: ${esc(c.title)}</option>`)
    ].join("");

    mount.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">База знаний и Фокус-студия</h1>
          <p class="page-subtitle">Промпты, конспекты, инструкции и таймер глубокой работы с учётом времени по проектам</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary btn-sm" id="newNoteBtn">+ Новая заметка</button>
        </div>
      </div>

      <div class="dashboard-grid">
        <!-- Knowledge Vault -->
        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">База знаний и промптов</h2>
            <input class="input" id="noteSearchInput" style="max-width:220px" type="search" placeholder="Поиск заметок..." value="${esc(UI.noteQuery)}" />
          </div>

          <div class="list-stack">
            ${notes.length ? notes.map((n) => `
              <div class="node-box">
                <div class="node-row">
                  <strong>${esc(n.title)}</strong>
                  <span class="badge badge-neutral">${esc(n.category || "Заметка")}</span>
                </div>
                <div style="font-size:13px;color:var(--text-muted);white-space:pre-wrap;line-height:1.5">${esc(n.content)}</div>
                <div class="node-row" style="margin-top:4px">
                  <div class="tag-row">${(n.tags || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}</div>
                  <div class="btn-row">
                    <button class="btn btn-xs" data-copy-note="${n.id}">Копировать</button>
                    <button class="btn btn-xs" data-edit-note="${n.id}">Изменить</button>
                    <button class="btn btn-xs btn-danger" data-del-note="${n.id}">×</button>
                  </div>
                </div>
              </div>
            `).join("") : `
              <div class="empty-state">
                <h3>Заметок пока нет</h3>
                <p>Сохраняй здесь удачные промпты, ссылки, команды и архитектуру проектов.</p>
                <button class="btn btn-primary btn-sm" id="emptyNewNoteBtn">+ Добавить заметку</button>
              </div>
            `}
          </div>
        </section>

        <!-- Focus Studio -->
        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Фокус-студия</h2>
            <span class="badge badge-accent">Всего: ${formatMinutes(st.focus.totalMinutes)}</span>
          </div>

          <div class="focus-display">
            <div class="muted" style="font-size:12px">ТЕКУЩАЯ СЕССИЯ</div>
            <div class="focus-clock" id="focusStudioClock">${formatClock(Timer.secondsLeft)}</div>
            <div class="btn-row" style="justify-content:center;margin-bottom:14px">
              <button class="btn btn-primary" id="focusToggleBtn">${Timer.running ? "Пауза" : "Старт"}</button>
              <button class="btn" id="focusResetBtn">Сброс</button>
              <button class="btn btn-xs" id="focusCompleteNowBtn" title="Засчитать текущую длительность">+ Засчитать</button>
            </div>
            <div class="btn-row" style="justify-content:center">
              <button class="btn btn-xs ${Timer.durationMinutes === 15 ? "btn-primary" : ""}" data-focus-preset="15">15 мин</button>
              <button class="btn btn-xs ${Timer.durationMinutes === 25 ? "btn-primary" : ""}" data-focus-preset="25">25 мин</button>
              <button class="btn btn-xs ${Timer.durationMinutes === 50 ? "btn-primary" : ""}" data-focus-preset="50">50 мин</button>
            </div>
          </div>

          <div class="field">
            <label for="focusTargetSelect">Куда засчитывать время</label>
            <select class="select" id="focusTargetSelect">${targetOptions}</select>
          </div>
          <p class="field-hint" style="margin:0">Таймер продолжает идти в верхней панели, даже если ты переключишься на другой раздел.</p>
        </section>
      </div>
    `;

    $("#newNoteBtn", mount)?.addEventListener("click", () => openNoteModal());
    $("#emptyNewNoteBtn", mount)?.addEventListener("click", () => openNoteModal());

    $("#noteSearchInput", mount)?.addEventListener("input", (e) => {
      UI.noteQuery = e.target.value;
      render();
      const inp = $("#noteSearchInput");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    $$("[data-copy-note]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = Store.state.notes.find((x) => x.id === btn.getAttribute("data-copy-note"));
        if (!n) return;
        navigator.clipboard?.writeText(n.content || "");
        toast("Текст заметки скопирован", "ok");
      });
    });

    $$("[data-edit-note]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = Store.state.notes.find((x) => x.id === btn.getAttribute("data-edit-note"));
        if (n) openNoteModal(n);
      });
    });

    $$("[data-del-note]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-note");
        Store.state.notes = Store.state.notes.filter((x) => x.id !== id);
        Store.save();
        toast("Заметка удалена", "info");
        render();
      });
    });

    $("#focusToggleBtn", mount)?.addEventListener("click", () => {
      if (Timer.running) pauseTimer(); else startTimer();
    });
    $("#focusResetBtn", mount)?.addEventListener("click", () => resetTimer());
    $("#focusCompleteNowBtn", mount)?.addEventListener("click", () => completeFocusSession());

    $$("[data-focus-preset]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        resetTimer(Number(btn.getAttribute("data-focus-preset")));
        render();
      });
    });

    $("#focusTargetSelect", mount)?.addEventListener("change", (e) => {
      const val = e.target.value;
      if (!val) {
        Timer.targetType = "";
        Timer.targetId = "";
      } else {
        const [type, id] = val.split(":");
        Timer.targetType = type;
        Timer.targetId = id;
      }
    });
  }

  /* ---------- 7. SETTINGS & 4-THEME STUDIO ---------- */
  function renderSettings(mount) {
    const st = Store.state;
    const c = st.customTheme;

    const themeCards = [
      { id: "dark", title: "Тёмная", desc: "Глубокий графитовый пульт для вечерней работы", swatches: ["#0b0e14", "#151b28", "#38bdf8", "#f1f5f9"] },
      { id: "light", title: "Светлая", desc: "Чистая и контрастная дневная палитра", swatches: ["#f4f6fa", "#ffffff", "#2563eb", "#0f172a"] },
      { id: "neutral", title: "Нейтральная", desc: "Тёплый приглушённый камень — мягкая для глаз", swatches: ["#e4e1da", "#f1efe9", "#0f766e", "#262320"] },
      { id: "custom", title: "Кастомная", desc: "Полностью твои цвета, скругление и текстура", swatches: [c.bg, c.surface, c.accent, c.text] }
    ];

    mount.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Темы, интеграции и настройки</h1>
          <p class="page-subtitle">4 режима оформления, профиль штаба, Telegram-бот и резервная копия данных</p>
        </div>
      </div>

      <!-- 4-Theme Selector -->
      <section class="panel" style="margin-bottom:16px">
        <div class="panel-header">
          <h2 class="panel-title">Режим оформления (4 темы)</h2>
          <span class="badge badge-accent">Активна: ${esc(themeCards.find((x) => x.id === st.theme)?.title || st.theme)}</span>
        </div>

        <div class="theme-cards-grid">
          ${themeCards.map((t) => `
            <button type="button" class="theme-preview-card ${st.theme === t.id ? "active" : ""}" data-select-theme="${t.id}">
              <div class="swatch-strip">
                ${t.swatches.map((s) => `<span style="background:${s}"></span>`).join("")}
              </div>
              <div>
                <strong>${t.title}</strong>
                <div class="muted" style="font-size:12px;margin-top:2px">${t.desc}</div>
              </div>
            </button>
          `).join("")}
        </div>

        <div class="node-box" id="inlineCustomStudio" style="padding:16px">
          <div style="margin-bottom:10px">
            <strong>Конструктор кастомной темы</strong>
            <div class="muted" style="font-size:12px">Любое изменение ниже автоматически включает Кастомную тему и сохраняется</div>
          </div>
          ${Themes.renderCustomStudioHTML(st.customTheme)}
        </div>
      </section>

      <div class="two-col">
        <!-- Profile & Telegram -->
        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Профиль и Telegram-бот</h2>
          </div>
          <form id="profileSettingsForm">
            <div class="form-grid">
              <div class="field">
                <label>Как к тебе обращаться</label>
                <input class="input" id="setCommanderName" value="${esc(st.profile.commanderName)}" />
              </div>
              <div class="field">
                <label>Название штаба</label>
                <input class="input" id="setHqName" value="${esc(st.profile.hqName)}" />
              </div>
            </div>
            <div class="field">
              <label>Telegram Bot Token (опционально)</label>
              <input class="input mono" id="setTgToken" type="password" placeholder="123456:ABC-DEF..." value="${esc(st.profile.telegramToken)}" />
            </div>
            <div class="field">
              <label>Telegram Chat ID (опционально)</label>
              <input class="input mono" id="setTgChatId" placeholder="Например: 123456789" value="${esc(st.profile.telegramChatId)}" />
              <span class="field-hint">Хранится только в твоём браузере. Позволяет отправлять сводки и алерты в Telegram.</span>
            </div>
            <div class="btn-row">
              <button type="submit" class="btn btn-primary btn-sm">Сохранить настройки</button>
              <button type="button" class="btn btn-sm" id="testTgBtn">Тест Telegram</button>
            </div>
          </form>
        </section>

        <!-- Data & Internet Deployment -->
        <div class="stack-col">
          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Резервная копия и данные</h2>
            </div>
            <p class="muted" style="margin:0 0 12px;font-size:13px">
              Все данные сохраняются автоматически в браузере. Выгружай JSON-бэкап, чтобы переносить штаб между устройствами.
            </p>
            <div class="btn-row" style="margin-bottom:10px">
              <button class="btn btn-primary btn-sm" id="exportJsonBtn">Скачать резервную копию (.json)</button>
              <label class="btn btn-sm" style="cursor:pointer">
                Загрузить из JSON
                <input type="file" id="importJsonInput" accept="application/json" hidden />
              </label>
            </div>
            <div class="btn-row">
              <button class="btn btn-sm btn-danger" id="clearDemoBtn">Очистить всё (начать с нуля)</button>
              <button class="btn btn-sm" id="resetStarterBtn">Вернуть стартовые примеры</button>
            </div>
          </section>

          <section class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Выход в интернет за 2 минуты</h2>
            </div>
            <p class="muted" style="margin:0;font-size:13px;line-height:1.55">
              Этот штаб не требует сборки. Чтобы открыть его по своей ссылке с телефона и любого ПК:<br />
              1. Перетащи папку <span class="mono">command-center</span> на <strong>Netlify Drop</strong> (app.netlify.com/drop) или загрузи в <strong>Cloudflare Pages</strong>.<br />
              2. Получишь готовую HTTPS-ссылку.<br />
              3. На следующем этапе мы сможем подключить Supabase для облачной синхронизации и входа по паролю.
            </p>
          </section>
        </div>
      </div>
    `;

    $$("[data-select-theme]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        setThemeMode(btn.getAttribute("data-select-theme"), false);
      });
    });

    const inlineStudio = $("#inlineCustomStudio", mount);
    Themes.bindStudioEvents(inlineStudio, Store, (rerender) => {
      if (rerender) render();
    });

    $("#profileSettingsForm", mount)?.addEventListener("submit", (e) => {
      e.preventDefault();
      Store.state.profile.commanderName = $("#setCommanderName", mount).value.trim() || "Командир";
      Store.state.profile.hqName = $("#setHqName", mount).value.trim() || "ШТАБ";
      Store.state.profile.telegramToken = $("#setTgToken", mount).value.trim();
      Store.state.profile.telegramChatId = $("#setTgChatId", mount).value.trim();
      Store.log("Настройки профиля обновлены.", "ok");
      toast("Настройки сохранены", "ok");
      render();
    });

    $("#testTgBtn", mount)?.addEventListener("click", async () => {
      Store.state.profile.telegramToken = $("#setTgToken", mount).value.trim();
      Store.state.profile.telegramChatId = $("#setTgChatId", mount).value.trim();
      Store.save();
      try {
        await sendTelegramMessage(`ШТАБ на связи! Тестовое сообщение (${Store.nowTime()}).`);
        toast("Тестовое сообщение доставлено в Telegram!", "ok");
      } catch (err) {
        toast(err.message, "danger");
      }
    });

    $("#exportJsonBtn", mount)?.addEventListener("click", () => {
      const blob = new Blob([Store.exportJSON()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `shtab-backup-${Store.todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Резервная копия скачана", "ok");
    });

    $("#importJsonInput", mount)?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          Store.importJSON(String(reader.result));
          Themes.apply(Store.state.theme, Store.state.customTheme);
          toast("Данные успешно восстановлены!", "ok");
          render();
        } catch (err) {
          toast(`Ошибка импорта: ${err.message}`, "danger");
        }
      };
      reader.readAsText(file);
    });

    $("#clearDemoBtn", mount)?.addEventListener("click", () => {
      if (!confirm("Очистить все проекты, курсы, задачи и заметки, чтобы начать с чистого листа?")) return;
      Store.clearAllData();
      toast("Штаб очищен — можно заполнять своими проектами!", "ok");
      render();
    });

    $("#resetStarterBtn", mount)?.addEventListener("click", () => {
      if (!confirm("Вернуть стартовые демо-примеры? Текущие записи будут заменены.")) return;
      Store.resetToStarter();
      toast("Стартовые примеры восстановлены", "info");
      render();
    });
  }

  /* ========================================================================
     Shared Card / Row Helpers & Detail Modals
     ======================================================================== */
  function renderTaskRowHTML(t, showDelete = false) {
    const pr = PRIORITY_META[t.priority] || PRIORITY_META.medium;
    return `
      <div class="task-item ${t.done ? "done" : ""}">
        <button type="button" class="check-btn ${t.done ? "checked" : ""}" data-toggle-task="${t.id}" aria-label="Отметить задачу">
          ${t.done ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>` : ""}
        </button>
        <div class="task-body">
          <div class="task-text">${esc(t.title)}</div>
          <div class="task-meta">
            <span class="badge ${pr.cls}" style="padding:1px 7px;font-size:10.5px">${pr.label}</span>
            ${t.due ? `<span>Срок: ${esc(t.due)}</span>` : ""}
          </div>
        </div>
        ${showDelete ? `<button type="button" class="btn btn-xs btn-ghost" data-del-task="${t.id}" aria-label="Удалить задачу">×</button>` : ""}
      </div>
    `;
  }

  function bindCommonViewActions(mount) {
    $$("[data-goto]", mount).forEach((el) => {
      el.addEventListener("click", () => setView(el.getAttribute("data-goto")));
    });

    $$("[data-toggle-task]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = Store.state.tasks.find((x) => x.id === btn.getAttribute("data-toggle-task"));
        if (!t) return;
        t.done = !t.done;
        Store.log(`${t.done ? "Выполнена" : "Возвращена"} задача: «${t.title}»`, t.done ? "ok" : "info");
        render();
      });
    });

    $$("[data-del-task]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-task");
        Store.state.tasks = Store.state.tasks.filter((x) => x.id !== id);
        Store.save();
        render();
      });
    });

    $$("[data-ping-project]", mount).forEach((btn) => {
      btn.addEventListener("click", () => pingProjectNode(btn.getAttribute("data-ping-project")));
    });

    $$("[data-webhook-project]", mount).forEach((btn) => {
      btn.addEventListener("click", () => triggerProjectWebhook(btn.getAttribute("data-webhook-project")));
    });

    $$("[data-focus-project]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = Store.state.projects.find((x) => x.id === btn.getAttribute("data-focus-project"));
        if (p) startFocusFor("project", p.id, p.name);
      });
    });

    $$("[data-open-project]", mount).forEach((btn) => {
      btn.addEventListener("click", () => openProjectDetail(btn.getAttribute("data-open-project")));
    });

    $$("[data-step-course]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const c = Store.state.courses.find((x) => x.id === btn.getAttribute("data-step-course"));
        if (!c) return;
        const next = (c.modules || []).find((m) => !m.done);
        if (!next) {
          toast("Все модули этого курса уже пройдены!", "ok");
          return;
        }
        next.done = true;
        if (c.status === "planned") c.status = "active";
        if (courseProgress(c) === 100) {
          c.status = "completed";
          toast(`Поздравляю! Курс «${c.title}» пройден на 100%!`, "ok");
        } else {
          toast(`Пройден модуль: ${next.title}`, "ok");
        }
        Store.log(`Курс «${c.title}»: закрыт модуль «${next.title}»`, "ok");
        render();
      });
    });

    $$("[data-focus-course]", mount).forEach((btn) => {
      btn.addEventListener("click", () => {
        const c = Store.state.courses.find((x) => x.id === btn.getAttribute("data-focus-course"));
        if (c) startFocusFor("course", c.id, c.title);
      });
    });

    $$("[data-open-course]", mount).forEach((btn) => {
      btn.addEventListener("click", () => openCourseDetail(btn.getAttribute("data-open-course")));
    });
  }

  /* ---------- Project Detail & Editor Modals ---------- */
  function openProjectDetail(projectId) {
    const p = Store.state.projects.find((x) => x.id === projectId);
    if (!p) return;
    const prog = projectProgress(p);

    openModal(`Пульт проекта: ${p.name}`, `
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="node-box">
          <div class="node-row">
            <span style="display:flex;align-items:center;gap:8px">
              <span class="status-dot ${esc(p.nodeStatus || "idle")}"></span>
              <strong>${esc(p.lastPing || "Узел готов")}</strong>
            </span>
            <span class="mono">${prog}%</span>
          </div>
          <div class="progress-track"><div class="progress-fill ${prog === 100 ? "done" : ""}" style="width:${prog}%"></div></div>
          <div class="btn-row">
            <button class="btn btn-xs" id="pdPingBtn">Проверить связь (Ping)</button>
            <button class="btn btn-xs" id="pdWebhookBtn">Отправить Webhook</button>
            <button class="btn btn-xs" id="pdFocusBtn">Запустить фокус</button>
            ${p.url ? `<a class="btn btn-xs" href="${esc(p.url)}" target="_blank" rel="noopener">Открыть сайт ↗</a>` : ""}
          </div>
        </div>

        <div>
          <div class="panel-header" style="margin-bottom:8px">
            <h3 class="panel-title">Этапы и чек-лист</h3>
          </div>
          <form class="quick-form" id="pdAddStepForm">
            <input class="input" id="pdAddStepInput" placeholder="Добавить этап или задачу проекта..." />
            <button class="btn btn-primary btn-sm" type="submit">+</button>
          </form>
          <div class="list-stack">
            ${(p.milestones || []).map((m) => `
              <div class="task-item ${m.done ? "done" : ""}">
                <button type="button" class="check-btn ${m.done ? "checked" : ""}" data-pd-toggle="${m.id}">
                  ${m.done ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>` : ""}
                </button>
                <div class="task-body"><div class="task-text">${esc(m.title)}</div></div>
                <button type="button" class="btn btn-xs btn-ghost" data-pd-del="${m.id}">×</button>
              </div>
            `).join("") || `<p class="muted" style="margin:0">Этапов пока нет.</p>`}
          </div>
        </div>

        <div class="entity-footer">
          <button class="btn btn-sm btn-danger" id="pdDeleteBtn">Удалить проект</button>
          <button class="btn btn-sm btn-primary" id="pdEditBtn">Редактировать параметры / URL</button>
        </div>
      </div>
    `, (body) => {
      $("#pdPingBtn", body)?.addEventListener("click", async () => { await pingProjectNode(p.id); openProjectDetail(p.id); });
      $("#pdWebhookBtn", body)?.addEventListener("click", () => triggerProjectWebhook(p.id));
      $("#pdFocusBtn", body)?.addEventListener("click", () => { startFocusFor("project", p.id, p.name); closeModal(); });
      $("#pdEditBtn", body)?.addEventListener("click", () => openProjectEditor(p));
      $("#pdDeleteBtn", body)?.addEventListener("click", () => {
        if (!confirm(`Удалить проект «${p.name}»?`)) return;
        Store.state.projects = Store.state.projects.filter((x) => x.id !== p.id);
        Store.log(`Удалён проект «${p.name}».`, "warn");
        closeModal();
        render();
      });

      $("#pdAddStepForm", body)?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = $("#pdAddStepInput", body).value.trim();
        if (!val) return;
        p.milestones = p.milestones || [];
        p.milestones.push({ id: Store.uid("m"), title: val, done: false });
        Store.save();
        openProjectDetail(p.id);
        render();
      });

      $$("[data-pd-toggle]", body).forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = p.milestones.find((x) => x.id === btn.getAttribute("data-pd-toggle"));
          if (m) m.done = !m.done;
          Store.save();
          openProjectDetail(p.id);
          render();
        });
      });

      $$("[data-pd-del]", body).forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-pd-del");
          p.milestones = p.milestones.filter((x) => x.id !== id);
          Store.save();
          openProjectDetail(p.id);
          render();
        });
      });
    });
  }

  function openProjectEditor(existing = null) {
    const p = existing || {
      name: "", description: "", status: "active", priority: "medium",
      deadline: "", tags: [], url: "", nodeEndpoint: "", webhookUrl: ""
    };

    openModal(existing ? "Редактировать проект" : "Новый проект", `
      <form id="projEditorForm">
        <div class="field">
          <label>Название проекта *</label>
          <input class="input" id="peName" required value="${esc(p.name)}" placeholder="Например: Мой бот или веб-сервис" />
        </div>
        <div class="field">
          <label>Описание</label>
          <textarea class="textarea" id="peDesc" placeholder="Главная цель и что делает проект...">${esc(p.description)}</textarea>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Статус</label>
            <select class="select" id="peStatus">
              <option value="idea" ${p.status === "idea" ? "selected" : ""}>Идея</option>
              <option value="active" ${p.status === "active" ? "selected" : ""}>В работе</option>
              <option value="live" ${p.status === "live" ? "selected" : ""}>Запущен (Онлайн)</option>
              <option value="paused" ${p.status === "paused" ? "selected" : ""}>Пауза</option>
              <option value="archived" ${p.status === "archived" ? "selected" : ""}>Архив</option>
            </select>
          </div>
          <div class="field">
            <label>Приоритет</label>
            <select class="select" id="pePriority">
              <option value="high" ${p.priority === "high" ? "selected" : ""}>Высокий</option>
              <option value="medium" ${p.priority === "medium" ? "selected" : ""}>Средний</option>
              <option value="low" ${p.priority === "low" ? "selected" : ""}>Обычный</option>
            </select>
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Теги (через запятую)</label>
            <input class="input" id="peTags" value="${esc((p.tags || []).join(", "))}" placeholder="Web, AI, Bot" />
          </div>
          <div class="field">
            <label>Дедлайн</label>
            <input class="input" id="peDeadline" type="date" value="${esc(p.deadline || "")}" />
          </div>
        </div>
        <div class="field">
          <label>Ссылка на проект (сайт / репо)</label>
          <input class="input mono" id="peUrl" type="url" value="${esc(p.url || "")}" placeholder="https://..." />
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Node Endpoint (для проверки связи Ping)</label>
            <input class="input mono" id="peNode" type="url" value="${esc(p.nodeEndpoint || "")}" placeholder="https://my-app.com/health" />
          </div>
          <div class="field">
            <label>Webhook URL (для запуска команды)</label>
            <input class="input mono" id="peWebhook" type="url" value="${esc(p.webhookUrl || "")}" placeholder="https://n8n.../webhook/..." />
          </div>
        </div>
        <div class="btn-row" style="justify-content:flex-end;margin-top:8px">
          <button type="button" class="btn btn-sm" id="peCancelBtn">Отмена</button>
          <button type="submit" class="btn btn-primary btn-sm">${existing ? "Сохранить" : "Создать проект"}</button>
        </div>
      </form>
    `, (body) => {
      $("#peCancelBtn", body)?.addEventListener("click", closeModal);
      $("#projEditorForm", body)?.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = {
          name: $("#peName", body).value.trim(),
          description: $("#peDesc", body).value.trim(),
          status: $("#peStatus", body).value,
          priority: $("#pePriority", body).value,
          tags: $("#peTags", body).value.split(",").map((s) => s.trim()).filter(Boolean),
          deadline: $("#peDeadline", body).value,
          url: $("#peUrl", body).value.trim(),
          nodeEndpoint: $("#peNode", body).value.trim(),
          webhookUrl: $("#peWebhook", body).value.trim()
        };
        if (!data.name) return;

        if (existing) {
          Object.assign(existing, data);
          Store.log(`Обновлён проект «${data.name}».`, "info");
          toast("Проект обновлён", "ok");
        } else {
          Store.state.projects.unshift({
            id: Store.uid("proj"),
            ...data,
            nodeStatus: data.status === "live" ? "online" : "idle",
            lastPing: data.nodeEndpoint ? "Готов к проверке" : "Endpoint не указан",
            focusMinutes: 0,
            milestones: [{ id: Store.uid("m"), title: "Сформулировать план запуска", done: false }]
          });
          Store.log(`Создан новый проект «${data.name}».`, "ok");
          toast("Проект создан!", "ok");
        }
        closeModal();
        render();
      });
    });
  }

  /* ---------- Course Detail & Editor Modals ---------- */
  function openCourseDetail(courseId) {
    const c = Store.state.courses.find((x) => x.id === courseId);
    if (!c) return;
    const prog = courseProgress(c);

    openModal(`Курс: ${c.title}`, `
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="node-box">
          <div class="node-row">
            <span>${esc(c.platform || "Самообучение")} · ${esc(c.category || "Курс")}</span>
            <span class="mono">${prog}%</span>
          </div>
          <div class="progress-track"><div class="progress-fill ${prog === 100 ? "done" : ""}" style="width:${prog}%"></div></div>
          <div class="btn-row">
            <button class="btn btn-xs" id="cdFocusBtn">В фокус (${formatMinutes(c.focusMinutes)})</button>
            ${c.url ? `<a class="btn btn-xs" href="${esc(c.url)}" target="_blank" rel="noopener">Перейти к урокам ↗</a>` : ""}
            ${c.certificateUrl ? `<a class="btn btn-xs btn-primary" href="${esc(c.certificateUrl)}" target="_blank" rel="noopener">Сертификат ↗</a>` : ""}
          </div>
        </div>

        <div>
          <h3 class="panel-title" style="margin-bottom:8px">Модули и уроки</h3>
          <form class="quick-form" id="cdAddModForm">
            <input class="input" id="cdAddModInput" placeholder="Добавить модуль или тему урока..." />
            <button class="btn btn-primary btn-sm" type="submit">+</button>
          </form>
          <div class="list-stack">
            ${(c.modules || []).map((m) => `
              <div class="task-item ${m.done ? "done" : ""}">
                <button type="button" class="check-btn ${m.done ? "checked" : ""}" data-cd-toggle="${m.id}">
                  ${m.done ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>` : ""}
                </button>
                <div class="task-body"><div class="task-text">${esc(m.title)}</div></div>
                <button type="button" class="btn btn-xs btn-ghost" data-cd-del="${m.id}">×</button>
              </div>
            `).join("") || `<p class="muted" style="margin:0">Добавь модули курса, чтобы отслеживать прогресс.</p>`}
          </div>
        </div>

        <div class="field" style="margin-bottom:0">
          <label>Конспект и ключевые выводы (сохраняется автоматически)</label>
          <textarea class="textarea" id="cdNotesInput" placeholder="Записывай сюда важные тезисы, формулы, команды...">${esc(c.notes || "")}</textarea>
        </div>

        <div class="entity-footer">
          <button class="btn btn-sm btn-danger" id="cdDeleteBtn">Удалить курс</button>
          <button class="btn btn-sm btn-primary" id="cdEditBtn">Параметры курса</button>
        </div>
      </div>
    `, (body) => {
      $("#cdFocusBtn", body)?.addEventListener("click", () => { startFocusFor("course", c.id, c.title); closeModal(); });
      $("#cdEditBtn", body)?.addEventListener("click", () => openCourseEditor(c));
      $("#cdDeleteBtn", body)?.addEventListener("click", () => {
        if (!confirm(`Удалить курс «${c.title}»?`)) return;
        Store.state.courses = Store.state.courses.filter((x) => x.id !== c.id);
        Store.log(`Удалён курс «${c.title}».`, "warn");
        closeModal();
        render();
      });

      $("#cdNotesInput", body)?.addEventListener("input", (e) => {
        c.notes = e.target.value;
        Store.save();
      });

      $("#cdAddModForm", body)?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = $("#cdAddModInput", body).value.trim();
        if (!val) return;
        c.modules = c.modules || [];
        c.modules.push({ id: Store.uid("cm"), title: val, done: false });
        if (c.status === "completed") c.status = "active";
        Store.save();
        openCourseDetail(c.id);
        render();
      });

      $$("[data-cd-toggle]", body).forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = c.modules.find((x) => x.id === btn.getAttribute("data-cd-toggle"));
          if (m) m.done = !m.done;
          c.status = courseProgress(c) === 100 ? "completed" : "active";
          Store.save();
          openCourseDetail(c.id);
          render();
        });
      });

      $$("[data-cd-del]", body).forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-cd-del");
          c.modules = c.modules.filter((x) => x.id !== id);
          Store.save();
          openCourseDetail(c.id);
          render();
        });
      });
    });
  }

  function openCourseEditor(existing = null) {
    const c = existing || { title: "", platform: "", category: "Программирование", status: "active", url: "", certificateUrl: "", notes: "" };
    openModal(existing ? "Редактировать курс" : "Новый курс / учебная тема", `
      <form id="courseEditorForm">
        <div class="field">
          <label>Название курса или предмета *</label>
          <input class="input" id="ceTitle" required value="${esc(c.title)}" placeholder="Например: Python для автоматизации" />
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Платформа / Источник</label>
            <input class="input" id="cePlatform" value="${esc(c.platform)}" placeholder="Stepik, Coursera, YouTube, ВУЗ" />
          </div>
          <div class="field">
            <label>Категория</label>
            <input class="input" id="ceCat" value="${esc(c.category)}" placeholder="Код, Дизайн, Английский..." />
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Статус</label>
            <select class="select" id="ceStatus">
              <option value="planned" ${c.status === "planned" ? "selected" : ""}>Запланирован</option>
              <option value="active" ${c.status === "active" ? "selected" : ""}>В процессе</option>
              <option value="completed" ${c.status === "completed" ? "selected" : ""}>Пройден</option>
            </select>
          </div>
          <div class="field">
            <label>Ссылка на курс</label>
            <input class="input mono" id="ceUrl" type="url" value="${esc(c.url || "")}" placeholder="https://..." />
          </div>
        </div>
        <div class="field">
          <label>Ссылка на сертификат (если получен)</label>
          <input class="input mono" id="ceCert" type="url" value="${esc(c.certificateUrl || "")}" placeholder="https://..." />
        </div>
        ${!existing ? `
          <div class="field">
            <label>Модули / Уроки (каждый с новой строки)</label>
            <textarea class="textarea" id="ceModules" placeholder="Модуль 1: Основы&#10;Модуль 2: Практика&#10;Модуль 3: Итоговый проект"></textarea>
          </div>
        ` : ""}
        <div class="btn-row" style="justify-content:flex-end;margin-top:8px">
          <button type="button" class="btn btn-sm" id="ceCancelBtn">Отмена</button>
          <button type="submit" class="btn btn-primary btn-sm">${existing ? "Сохранить" : "Добавить курс"}</button>
        </div>
      </form>
    `, (body) => {
      $("#ceCancelBtn", body)?.addEventListener("click", closeModal);
      $("#courseEditorForm", body)?.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = {
          title: $("#ceTitle", body).value.trim(),
          platform: $("#cePlatform", body).value.trim() || "Самообучение",
          category: $("#ceCat", body).value.trim() || "Обучение",
          status: $("#ceStatus", body).value,
          url: $("#ceUrl", body).value.trim(),
          certificateUrl: $("#ceCert", body).value.trim()
        };
        if (!data.title) return;

        if (existing) {
          Object.assign(existing, data);
          Store.log(`Обновлён курс «${data.title}».`, "info");
          toast("Курс обновлён", "ok");
        } else {
          const rawMods = ($("#ceModules", body)?.value || "").split("\n").map((s) => s.trim()).filter(Boolean);
          const modules = (rawMods.length ? rawMods : ["Введение и настройка", "Основная практика", "Итоги"]).map((title) => ({
            id: Store.uid("cm"),
            title,
            done: false
          }));
          Store.state.courses.unshift({
            id: Store.uid("crs"),
            ...data,
            focusMinutes: 0,
            notes: "",
            modules
          });
          Store.log(`Добавлен курс «${data.title}».`, "ok");
          toast("Курс добавлен!", "ok");
        }
        closeModal();
        render();
      });
    });
  }

  /* ---------- Automation & Note Modals ---------- */
  function openAutomationModal(existing = null) {
    const a = existing || { name: "", description: "", type: "webhook", schedule: "По кнопке", endpoint: "", method: "POST", payload: "{\"event\":\"ping\"}" };
    openModal(existing ? "Настройка сценария" : "Новый сценарий автоматизации", `
      <form id="autoForm">
        <div class="field">
          <label>Название сценария *</label>
          <input class="input" id="afName" required value="${esc(a.name)}" placeholder="Например: Синхронизация бота через n8n" />
        </div>
        <div class="field">
          <label>Описание</label>
          <input class="input" id="afDesc" value="${esc(a.description)}" placeholder="Что делает этот сценарий" />
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Тип действия</label>
            <select class="select" id="afType">
              <option value="webhook" ${a.type === "webhook" ? "selected" : ""}>HTTP Webhook (n8n / API / Сервер)</option>
              <option value="telegram" ${a.type === "telegram" ? "selected" : ""}>Сообщение в Telegram</option>
              <option value="healthcheck" ${a.type === "healthcheck" ? "selected" : ""}>Проверка узлов (Health Check)</option>
              <option value="briefing" ${a.type === "briefing" ? "selected" : ""}>Ежедневная сводка штаба</option>
            </select>
          </div>
          <div class="field">
            <label>Режим / Расписание</label>
            <input class="input" id="afSchedule" value="${esc(a.schedule)}" placeholder="По кнопке / Утром" />
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Webhook URL (для HTTP)</label>
            <input class="input mono" id="afEndpoint" type="url" value="${esc(a.endpoint || "")}" placeholder="https://..." />
          </div>
          <div class="field">
            <label>HTTP метод</label>
            <select class="select" id="afMethod">
              <option value="POST" ${a.method === "POST" ? "selected" : ""}>POST</option>
              <option value="GET" ${a.method === "GET" ? "selected" : ""}>GET</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>Тело запроса (JSON) или текст сообщения Telegram</label>
          <textarea class="textarea mono" id="afPayload">${esc(a.payload || "")}</textarea>
        </div>
        <div class="btn-row" style="justify-content:flex-end">
          <button type="button" class="btn btn-sm" id="afCancel">Отмена</button>
          <button type="submit" class="btn btn-primary btn-sm">Сохранить</button>
        </div>
      </form>
    `, (body) => {
      $("#afCancel", body)?.addEventListener("click", closeModal);
      $("#autoForm", body)?.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = {
          name: $("#afName", body).value.trim(),
          description: $("#afDesc", body).value.trim(),
          type: $("#afType", body).value,
          schedule: $("#afSchedule", body).value.trim() || "По кнопке",
          endpoint: $("#afEndpoint", body).value.trim(),
          method: $("#afMethod", body).value,
          payload: $("#afPayload", body).value.trim()
        };
        if (!data.name) return;
        if (existing) {
          Object.assign(existing, data);
          toast("Сценарий обновлён", "ok");
        } else {
          Store.state.automations.unshift({
            id: Store.uid("auto"),
            ...data,
            enabled: true,
            lastRun: "Готов к запуску",
            lastStatus: "idle"
          });
          Store.log(`Добавлен сценарий автоматизации «${data.name}».`, "ok");
          toast("Сценарий создан!", "ok");
        }
        Store.save();
        closeModal();
        render();
      });
    });
  }

  function openNoteModal(existing = null) {
    const n = existing || { title: "", category: "Заметка", tags: [], content: "" };
    openModal(existing ? "Редактировать заметку" : "Новая заметка в Базу знаний", `
      <form id="noteForm">
        <div class="field">
          <label>Заголовок *</label>
          <input class="input" id="nfTitle" required value="${esc(n.title)}" placeholder="Например: Команды деплоя или промпт" />
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Категория</label>
            <input class="input" id="nfCat" value="${esc(n.category)}" placeholder="Промпты, Архитектура, Ссылки" />
          </div>
          <div class="field">
            <label>Теги (через запятую)</label>
            <input class="input" id="nfTags" value="${esc((n.tags || []).join(", "))}" placeholder="AI, Гайд" />
          </div>
        </div>
        <div class="field">
          <label>Содержимое</label>
          <textarea class="textarea" id="nfContent" style="min-height:140px">${esc(n.content)}</textarea>
        </div>
        <div class="btn-row" style="justify-content:flex-end">
          <button type="button" class="btn btn-sm" id="nfCancel">Отмена</button>
          <button type="submit" class="btn btn-primary btn-sm">Сохранить</button>
        </div>
      </form>
    `, (body) => {
      $("#nfCancel", body)?.addEventListener("click", closeModal);
      $("#noteForm", body)?.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = {
          title: $("#nfTitle", body).value.trim(),
          category: $("#nfCat", body).value.trim() || "Заметка",
          tags: $("#nfTags", body).value.split(",").map((s) => s.trim()).filter(Boolean),
          content: $("#nfContent", body).value.trim()
        };
        if (!data.title) return;
        if (existing) {
          Object.assign(existing, data);
          toast("Заметка обновлена", "ok");
        } else {
          Store.state.notes.unshift({ id: Store.uid("note"), ...data });
          Store.log(`Добавлена заметка «${data.title}».`, "info");
          toast("Заметка сохранена", "ok");
        }
        Store.save();
        closeModal();
        render();
      });
    });
  }

  /* ---------- Quick Create Menu ---------- */
  function openQuickCreateModal() {
    openModal("Быстрое создание", `
      <div class="card-grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <button class="theme-preview-card" id="qcProject"><strong>Новый проект</strong><span class="muted" style="font-size:12px">Идея, этапы и узел управления</span></button>
        <button class="theme-preview-card" id="qcCourse"><strong>Новый курс / учёба</strong><span class="muted" style="font-size:12px">Модули, прогресс и конспект</span></button>
        <button class="theme-preview-card" id="qcAuto"><strong>Автоматизация</strong><span class="muted" style="font-size:12px">Webhook, Telegram или проверка</span></button>
        <button class="theme-preview-card" id="qcNote"><strong>Заметка / Промпт</strong><span class="muted" style="font-size:12px">Сохранить в Базу знаний</span></button>
      </div>
    `, (body) => {
      $("#qcProject", body)?.addEventListener("click", () => openProjectEditor());
      $("#qcCourse", body)?.addEventListener("click", () => openCourseEditor());
      $("#qcAuto", body)?.addEventListener("click", () => openAutomationModal());
      $("#qcNote", body)?.addEventListener("click", () => openNoteModal());
    });
  }

  /* ========================================================================
     Command Palette (Ctrl + K)
     ======================================================================== */
  function openCmdPalette() {
    const bd = $("#cmdBackdrop");
    const inp = $("#cmdInput");
    if (!bd || !inp) return;
    bd.hidden = false;
    inp.value = "";
    renderCmdResults("");
    setTimeout(() => inp.focus(), 10);
  }

  function closeCmdPalette() {
    const bd = $("#cmdBackdrop");
    if (bd) bd.hidden = true;
  }

  function renderCmdResults(query) {
    const box = $("#cmdResults");
    if (!box) return;
    const q = query.trim().toLowerCase();
    const st = Store.state;

    const actions = [
      { label: "Создать новый проект", group: "Действие", run: () => openProjectEditor() },
      { label: "Добавить курс / учёбу", group: "Действие", run: () => openCourseEditor() },
      { label: "Запустить сводку дня", group: "Автоматизация", run: () => { const b = st.automations.find((x) => x.type === "briefing"); if (b) runAutomation(b.id); } },
      { label: "Тема: Тёмная", group: "Оформление", run: () => setThemeMode("dark", false) },
      { label: "Тема: Светлая", group: "Оформление", run: () => setThemeMode("light", false) },
      { label: "Тема: Нейтральная", group: "Оформление", run: () => setThemeMode("neutral", false) },
      { label: "Тема: Кастомная (открыть конструктор)", group: "Оформление", run: () => setThemeMode("custom", true) },
      ...st.projects.map((p) => ({ label: `Проект: ${p.name}`, group: "Проекты", run: () => { setView("projects"); openProjectDetail(p.id); } })),
      ...st.courses.map((c) => ({ label: `Курс: ${c.title}`, group: "Учёба", run: () => { setView("courses"); openCourseDetail(c.id); } })),
      ...st.notes.map((n) => ({ label: `Заметка: ${n.title}`, group: "База знаний", run: () => { setView("vault"); openNoteModal(n); } }))
    ];

    const matched = actions.filter((a) => !q || a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)).slice(0, 12);

    box.innerHTML = matched.length ? matched.map((item, idx) => `
      <button type="button" class="cmd-item" data-cmd-idx="${idx}">
        <span>${esc(item.label)}</span>
        <span class="badge badge-neutral">${esc(item.group)}</span>
      </button>
    `).join("") : `<div class="muted" style="padding:14px;text-align:center">Ничего не найдено</div>`;

    $$("[data-cmd-idx]", box).forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-cmd-idx"));
        closeCmdPalette();
        matched[idx]?.run();
      });
    });
  }

  /* ========================================================================
     Bootstrap & Global Events
     ======================================================================== */
  function init() {
    Themes.apply(Store.state.theme, Store.state.customTheme);
    updateClock();
    setInterval(updateClock, 15000);

    // Sidebar navigation
    $$("#sidebarNav .nav-item").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.getAttribute("data-view")));
    });

    $("#openSidebarBtn")?.addEventListener("click", openMobileSidebar);
    $("#closeSidebarBtn")?.addEventListener("click", closeMobileSidebar);
    $("#sidebarBackdrop")?.addEventListener("click", closeMobileSidebar);

    // Topbar theme buttons (4 modes)
    $$("[data-theme-set]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setThemeMode(btn.getAttribute("data-theme-set"), true);
      });
    });

    // Theme drawer close
    $("#closeThemeDrawerBtn")?.addEventListener("click", closeThemeDrawer);
    $("#themeDrawerBackdrop")?.addEventListener("click", closeThemeDrawer);

    // Topbar Focus Pill & Quick Add
    $("#topbarFocusPill")?.addEventListener("click", () => setView("vault"));
    $("#quickAddBtn")?.addEventListener("click", openQuickCreateModal);

    // Modal close
    $("#closeModalBtn")?.addEventListener("click", closeModal);
    $("#modalBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "modalBackdrop") closeModal();
    });

    // Command Palette
    $("#openCmdPaletteBtn")?.addEventListener("click", openCmdPalette);
    $("#cmdBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "cmdBackdrop") closeCmdPalette();
    });
    $("#cmdInput")?.addEventListener("input", (e) => renderCmdResults(e.target.value));

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if ($("#cmdBackdrop").hidden) openCmdPalette(); else closeCmdPalette();
      } else if (e.key === "Escape") {
        closeCmdPalette();
        closeModal();
        closeThemeDrawer();
        closeMobileSidebar();
      }
    });

    syncTimerUI();
    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
