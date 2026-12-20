/* ==========================================================================
   ШТАБ // State Store, Persistence, Backup & Starter Data
   ========================================================================== */
(function () {
  const STORAGE_KEY = "shtab_command_center_v1";

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function nowTime() {
    return new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getDefaultCustomTheme() {
    return {
      bg: "#0f1715",
      surface: "#182622",
      text: "#ecf7f2",
      accent: "#10b981",
      radius: 12,
      pattern: "grid" // grid | glow | clean
    };
  }

  function createStarterState() {
    const today = todayISO();
    return {
      version: 1,
      profile: {
        commanderName: "Командир",
        hqName: "ШТАБ",
        telegramToken: "",
        telegramChatId: ""
      },
      theme: "dark", // dark | light | neutral | custom
      customTheme: getDefaultCustomTheme(),
      projects: [
        {
          id: "proj_hq",
          name: "Личный Штаб (Command Center)",
          description: "Главный веб-центр для управления проектами, учёбой, задачами и будущими автоматизациями.",
          status: "live", // idea | active | live | paused | archived
          priority: "high",
          deadline: today,
          tags: ["Web", "Ядро", "Автоматизация"],
          url: "",
          nodeEndpoint: "",
          webhookUrl: "",
          nodeStatus: "online", // online | warn | offline | idle
          lastPing: "Локальный узел · OK",
          focusMinutes: 95,
          milestones: [
            { id: "m1", title: "Собрать интерфейс и 4 темы оформления", done: true },
            { id: "m2", title: "Наполнить своими проектами и курсами", done: false },
            { id: "m3", title: "Выложить в интернет (Cloudflare / Netlify)", done: false },
            { id: "m4", title: "Подключить Telegram-бота для сводок", done: false }
          ]
        },
        {
          id: "proj_bot",
          name: "Telegram-помощник для задач и алертов",
          description: "Бот, который принимает идеи с телефона и присылает утренний брифинг по делам и курсам.",
          status: "active",
          priority: "medium",
          deadline: "",
          tags: ["Python", "Telegram", "Bot"],
          url: "",
          nodeEndpoint: "",
          webhookUrl: "",
          nodeStatus: "idle",
          lastPing: "Ещё не подключён",
          focusMinutes: 40,
          milestones: [
            { id: "m5", title: "Создать бота через @BotFather", done: true },
            { id: "m6", title: "Подключить отправку уведомлений из Штаба", done: false },
            { id: "m7", title: "Настроить расписание утренней сводки", done: false }
          ]
        },
        {
          id: "proj_future",
          name: "Будущий SaaS / ИИ-проект",
          description: "Заготовка под следующий крупный проект — сюда можно привязать API, метрики и кнопки управления.",
          status: "idea",
          priority: "low",
          deadline: "",
          tags: ["AI", "Идея", "Будущее"],
          url: "",
          nodeEndpoint: "",
          webhookUrl: "",
          nodeStatus: "idle",
          lastPing: "Ожидает запуска",
          focusMinutes: 0,
          milestones: [
            { id: "m8", title: "Описать концепцию и главную пользу", done: false },
            { id: "m9", title: "Собрать первый прототип", done: false }
          ]
        }
      ],
      courses: [
        {
          id: "crs_web",
          title: "Современная веб-разработка (HTML, CSS, JS)",
          platform: "Самообучение / Практика",
          category: "Программирование",
          status: "active", // planned | active | completed
          url: "",
          certificateUrl: "",
          focusMinutes: 120,
          notes: "Закрепляю верстку, CSS-переменные, работу с DOM, fetch API и публикацию статических сайтов.",
          modules: [
            { id: "cm1", title: "Семантическая верстка и Flexbox/Grid", done: true },
            { id: "cm2", title: "Адаптивный дизайн и темы на CSS-переменных", done: true },
            { id: "cm3", title: "Асинхронный JavaScript и API (fetch)", done: false },
            { id: "cm4", title: "Деплой и подключение базы данных", done: false }
          ]
        },
        {
          id: "crs_auto",
          title: "Автоматизация и ИИ-инструменты (n8n, API, Python)",
          platform: "Онлайн-курс",
          category: "Автоматизация",
          status: "active",
          url: "",
          certificateUrl: "",
          focusMinutes: 50,
          notes: "Фокус на связке вебхуков, Telegram API и автоматических сценариев для личных проектов.",
          modules: [
            { id: "cm5", title: "Как работают HTTP-запросы и Webhooks", done: true },
            { id: "cm6", title: "Сценарии уведомлений в Telegram", done: false },
            { id: "cm7", title: "Подключение нейросетей по API", done: false }
          ]
        },
        {
          id: "crs_eng",
          title: "Технический английский для IT и проектов",
          platform: "Практика / Документация",
          category: "Языки",
          status: "planned",
          url: "",
          certificateUrl: "",
          focusMinutes: 0,
          notes: "Чтение официальных доков и написание коротких описаний проектов на английском.",
          modules: [
            { id: "cm8", title: "Базовая лексика документации и интерфейсов", done: false },
            { id: "cm9", title: "Оформление README и описаний идей", done: false }
          ]
        }
      ],
      tasks: [
        { id: "t1", title: "Проверить все 4 режима темы и настроить кастомную под себя", done: false, priority: "high", due: today, linkType: "project", linkId: "proj_hq" },
        { id: "t2", title: "Добавить свои реальные текущие курсы в раздел «Учёба»", done: false, priority: "medium", due: today, linkType: "course", linkId: "crs_web" },
        { id: "t3", title: "Записать 2–3 идеи будущих проектов в Инбокс", done: false, priority: "low", due: "", linkType: "", linkId: "" }
      ],
      inbox: [
        { id: "in1", text: "Идея: добавить виджет мониторинга своих будущих ботов прямо в карточку проекта", createdAt: today },
        { id: "in2", text: "Посмотреть бесплатный деплой на Cloudflare Pages для этого штаба", createdAt: today }
      ],
      automations: [
        {
          id: "auto_brief",
          name: "Ежедневная сводка штаба",
          description: "Собирает короткий отчёт по задачам на сегодня, активным проектам и курсам. Если подключён Telegram — отправляет туда.",
          type: "briefing", // briefing | webhook | healthcheck | telegram
          enabled: true,
          schedule: "По запросу / Утром",
          endpoint: "",
          method: "POST",
          payload: "",
          lastRun: "Готов к запуску",
          lastStatus: "idle"
        },
        {
          id: "auto_health",
          name: "Проверка связи всех узлов (Health Check)",
          description: "Опрашивает указанные URL у всех активных проектов и обновляет их статус онлайн/офлайн.",
          type: "healthcheck",
          enabled: true,
          schedule: "По кнопке",
          endpoint: "",
          method: "GET",
          payload: "",
          lastRun: "Готов к запуску",
          lastStatus: "idle"
        },
        {
          id: "auto_webhook",
          name: "Триггер внешнего Webhook (n8n / API / Сервер)",
          description: "Отправляет реальный HTTP-запрос на твой будущий сервер, Cloudflare Worker или сценарий n8n.",
          type: "webhook",
          enabled: false,
          schedule: "По триггеру",
          endpoint: "",
          method: "POST",
          payload: "{\"source\": \"shtab\", \"action\": \"sync\"}",
          lastRun: "Укажи URL для запуска",
          lastStatus: "idle"
        }
      ],
      notes: [
        {
          id: "n1",
          title: "Как подключать будущие проекты к Штабу",
          category: "Архитектура",
          tags: ["API", "Гайд"],
          content: "У каждого нового проекта (сайта, бота или сервера) делай простой endpoint /health или Webhook URL.\nЗатем просто вставь ссылку в карточку проекта → раздел «Узел управления», и Штаб сможет проверять его статус и отправлять команды."
        },
        {
          id: "n2",
          title: "Шаблон промпта для разбора новой идеи",
          category: "Промпты",
          tags: ["AI", "Планирование"],
          content: "Разбери мою идею проекта: [описание]. Предложи 1) минимальную первую версию за 3 дня, 2) главный риск, 3) 5 конкретных шагов запуска."
        }
      ],
      focus: {
        sessionsCompleted: 2,
        totalMinutes: 50,
        defaultMinutes: 25
      },
      activity: [
        { id: "act1", time: nowTime(), text: "Штаб инициализирован. Все модули готовы к работе.", tone: "ok" }
      ]
    };
  }

  function createEmptyState() {
    const base = createStarterState();
    return {
      ...base,
      projects: [],
      courses: [],
      tasks: [],
      inbox: [],
      notes: [],
      automations: base.automations.slice(0, 2),
      focus: { sessionsCompleted: 0, totalMinutes: 0, defaultMinutes: 25 },
      activity: [
        { id: uid("act"), time: nowTime(), text: "Штаб очищен. Можно заполнять своими данными с нуля.", tone: "info" }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createStarterState();
      const parsed = JSON.parse(raw);
      const fallback = createStarterState();
      return {
        ...fallback,
        ...parsed,
        profile: { ...fallback.profile, ...(parsed.profile || {}) },
        customTheme: { ...getDefaultCustomTheme(), ...(parsed.customTheme || {}) },
        focus: { ...fallback.focus, ...(parsed.focus || {}) },
        projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
        courses: Array.isArray(parsed.courses) ? parsed.courses : fallback.courses,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
        inbox: Array.isArray(parsed.inbox) ? parsed.inbox : fallback.inbox,
        automations: Array.isArray(parsed.automations) ? parsed.automations : fallback.automations,
        notes: Array.isArray(parsed.notes) ? parsed.notes : fallback.notes,
        activity: Array.isArray(parsed.activity) ? parsed.activity : fallback.activity
      };
    } catch (err) {
      console.warn("Не удалось загрузить состояние, используем стартовое:", err);
      return createStarterState();
    }
  }

  const Store = {
    state: loadState(),
    listeners: new Set(),

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (err) {
        console.error("Ошибка сохранения в localStorage:", err);
      }
      this.listeners.forEach((fn) => fn(this.state));
    },

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    },

    log(text, tone = "info") {
      this.state.activity.unshift({
        id: uid("act"),
        time: nowTime(),
        text,
        tone
      });
      if (this.state.activity.length > 30) {
        this.state.activity = this.state.activity.slice(0, 30);
      }
      this.save();
    },

    resetToStarter() {
      const currentTheme = this.state.theme;
      const currentCustom = { ...this.state.customTheme };
      this.state = createStarterState();
      this.state.theme = currentTheme;
      this.state.customTheme = currentCustom;
      this.save();
    },

    clearAllData() {
      const currentTheme = this.state.theme;
      const currentCustom = { ...this.state.customTheme };
      this.state = createEmptyState();
      this.state.theme = currentTheme;
      this.state.customTheme = currentCustom;
      this.save();
    },

    exportJSON() {
      return JSON.stringify(this.state, null, 2);
    },

    importJSON(text) {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.projects)) {
        throw new Error("Неверный формат файла резервной копии");
      }
      const fallback = createStarterState();
      this.state = {
        ...fallback,
        ...parsed,
        profile: { ...fallback.profile, ...(parsed.profile || {}) },
        customTheme: { ...getDefaultCustomTheme(), ...(parsed.customTheme || {}) }
      };
      this.log("Данные успешно импортированы из резервной копии.", "ok");
      this.save();
    },

    uid,
    nowTime,
    todayISO,
    getDefaultCustomTheme
  };

  window.HQ = window.HQ || {};
  window.HQ.Store = Store;
})();
