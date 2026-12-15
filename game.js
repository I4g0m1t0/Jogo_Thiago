(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    canvas = $("game"),
    ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const images = {};
  for (const [k, p] of Object.entries({
    menu: "assets/menu.png",
    selection: "assets/selection.png",
    bed: "assets/quarto.png",
    photo: "assets/foto.webp",
    g_idle: "assets/g_idle.png",
    g_walk1: "assets/g_walk1.png",
    g_walk2: "assets/g_walk2.png",
    g_jump: "assets/g_jump.png",
    i_idle: "assets/i_idle.png",
    i_walk1: "assets/i_walk1.png",
    i_walk2: "assets/i_walk2.png",
    i_jump: "assets/i_jump.png",
    sala: "assets/sala.png",
    cozinha: "assets/cozinha.png",
    ballySprite: "assets/bally_pixel.png",
    bagSprite: "assets/bag.png",
    ukuleleSprite: "assets/ukulele.png",
    hatSprite: "assets/hat.png",
    bananaSprite: "assets/banana.png",
  })) {
    const im = new Image();
    im.src = p;
    images[k] = im;
  }
  const music = $("bgm");
  music.volume = 0.26;
  let audioCtx = null,
    soundOn = true,
    vol = 0.26;
  function beep(type = "tap") {
    if (!soundOn) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const t = audioCtx.currentTime,
        o = audioCtx.createOscillator(),
        g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      const specs = {
        tap: [620, 0.045, "square", 0.04],
        step: [130, 0.035, "triangle", 0.028],
        jump: [240, 0.16, "square", 0.05],
        pick: [750, 0.23, "sine", 0.1],
        notice: [880, 0.12, "sine", 0.1],
        door: [180, 0.18, "triangle", 0.09],
        error: [120, 0.16, "sawtooth", 0.05],
      };
      let [f, d, w, v] = specs[type] || specs.tap;
      o.type = w;
      o.frequency.setValueAtTime(f, t);
      if (type === "jump") o.frequency.exponentialRampToValueAtTime(560, t + d);
      if (type === "pick")
        o.frequency.exponentialRampToValueAtTime(1200, t + d);
      if (type === "notice") o.frequency.setValueAtTime(1100, t + 0.07);
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.start(t);
      o.stop(t + d + 0.005);
    } catch (e) {}
  }
  const W = 1100,
    H = 620,
    FLOOR = 535;
  // Velocidades em pixels por segundo; gravidade em pixels por segundo².
  const WALK_SPEED = 270,
    JUMP_SPEED = 600,
    GRAVITY = 1350,
    INTERACT_DISTANCE = 95;
  // Tamanhos em pixels, proporcionais aos móveis dos cenários.
  const PLAYER_HEIGHT = 250,
    // Altura da imagem do personagem em pé; as outras poses seguem a mesma escala.
    SPRITE_HEIGHT = 345,
    ITEM_SIZE = 95,
    // Meia largura do personagem andando, para ele não sair da tela.
    EDGE_MARGIN = 70;
  const MAX_HEALTH = 5,
    BALLY_HEAL = 3,
    BALLY_COOLDOWN = 60000;
  const SAVE_KEY = "papaiurso_v2";
  // Ligado pelo atalho de teste da URL, para não sobrescrever o progresso real.
  let testMode = false;
  const noItems = () => ({ bag: false, bally: false, special: false });
  const state = {
    screen: "menu",
    person: "g",
    room: "quarto",
    x: 158,
    y: FLOOR,
    vy: 0,
    onGround: true,
    dir: 1,
    walking: 0,
    camera: 0,
    items: noItems(),
    health: MAX_HEALTH,
    dialogue: null,
    modal: false,
    notif: false,
    notifRead: false,
    startedAt: 0,
    lastBally: 0,
    toastUntil: 0,
    lastStep: 0,
  };
  const names = { g: "Guilherme Estevam", i: "Iuri Rech Tramontim" };
  const roomWidths = { quarto: 2000, sala: 1700, cozinha: 1500 };
  const roomTitles = {
    quarto: "Quarto",
    sala: "Sala de estar",
    cozinha: "Cozinha",
  };
  const SCENERY = {
    quarto: { image: "bed", y: -3, h: 665 },
    // Imagem 16:9 na proporção original: sobra altura, então corta teto e chão.
    sala: { image: "sala", y: -170, h: 957 },
    cozinha: { image: "cozinha", y: 0, h: H },
  };
  const ROOMS = {
    quarto: [
      { id: "night", x: 362, label: "Ver fotografia", kind: "photo" },
      { id: "books", x: 1248, label: "Examinar livros", kind: "books" },
      { id: "guitar", x: 1409, label: "Examinar violão", kind: "guitar" },
      {
        id: "wardrobe",
        x: 1640,
        label: "Abrir guarda-roupa",
        kind: "wardrobe",
      },
      {
        id: "special",
        x: 0,
        label: "Pegar item especial",
        kind: "itemSpecial",
      },
      { id: "bag", x: 1820, label: "Pegar mochila", kind: "itemBag" },
      {
        id: "door",
        x: 1955,
        label: "Ir para sala",
        kind: "room",
        to: "sala",
        spawn: 100,
      },
    ],
    sala: [
      {
        id: "beddoor",
        x: 72,
        label: "Voltar ao quarto",
        kind: "room",
        to: "quarto",
        spawn: 1870,
      },
      { id: "picture", x: 715, label: "Examinar quadro", kind: "picture" },
      {
        id: "kitchendoor",
        x: 1580,
        label: "Ir à cozinha ou sair de casa",
        kind: "hall",
      },
    ],
    cozinha: [
      {
        id: "saladoor",
        x: 75,
        label: "Voltar à sala",
        kind: "room",
        to: "sala",
        spawn: 1500,
      },
      { id: "fridge", x: 1370, label: "Abrir geladeira", kind: "fridge" },
    ],
  };
  const DOM = {
    main: $("mainMenu"),
    select: $("selectScreen"),
    end: $("endScreen"),
    hud: $("hud"),
    toast: $("toast"),
    tip: $("tip"),
    dialog: $("dialogue"),
    modal: $("modalWrap"),
    notif: $("notif"),
    ctrl: $("controlsHint"),
  };
  function view(screen) {
    state.screen = screen;
    DOM.main.classList.toggle("hidden", screen !== "menu");
    DOM.select.classList.toggle("hidden", screen !== "select");
    DOM.end.classList.toggle("hidden", screen !== "end");
    DOM.hud.classList.toggle("hidden", screen !== "play");
    DOM.ctrl.classList.toggle("hidden", screen !== "play");
    DOM.tip.classList.add("hidden");
    DOM.notif.classList.add("hidden");
    if (screen !== "play") music.pause();
  }
  function start() {
    state.room = "quarto";
    state.x = 156;
    state.y = FLOOR;
    state.vy = 0;
    state.camera = 0;
    state.onGround = true;
    state.items = noItems();
    state.health = MAX_HEALTH;
    state.notif = false;
    state.notifRead = false;
    state.lastBally = 0;
    state.dialogue = null;
    state.modal = false;
    state.startedAt = performance.now();
    state.lastStep = 0;
    DOM.dialog.classList.add("hidden");
    DOM.modal.classList.add("hidden");
    view("play");
    syncHud();
    music.currentTime = 0;
    music.volume = vol;
    music.play().catch(() => {});
    toast("O Chamado — Um dia aparentemente normal...", 2500);
    save();
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (!s) {
        toast("Nenhum jogo salvo encontrado.", 2200);
        return;
      }
      state.person = s.person || "g";
      state.room = s.room || "quarto";
      state.x = s.x || 150;
      state.y = FLOOR;
      state.items = { ...noItems(), ...s.items };
      state.notifRead = !!s.notifRead;
      state.notif = true;
      state.startedAt = 0;
      state.dialogue = null;
      state.modal = false;
      state.camera = 0;
      view("play");
      syncHud();
      music.play().catch(() => {});
      toast("Progresso carregado!", 1600);
    } catch (e) {
      toast("Não foi possível carregar.", 1800);
    }
  }
  function save() {
    if (testMode) return;
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          person: state.person,
          room: state.room,
          x: state.x,
          items: state.items,
          notifRead: state.notifRead,
        }),
      );
    } catch (e) {}
  }
  function syncHud() {
    const n = Object.values(state.items).filter(Boolean).length;
    $("taskCount").textContent = `ITENS ${n}/3`;
    $("roomName").textContent = state.room.toUpperCase();
    $("hearts").textContent = "♥ ".repeat(state.health).trim();
    $("belowStatus").textContent =
      `${names[state.person]} • ${state.room.toUpperCase()} • ${n}/3 itens coletados`;
  }
  function toast(t, ms = 2300) {
    state.toastUntil = performance.now() + ms;
    DOM.toast.textContent = t;
    DOM.toast.classList.remove("hidden");
  }
  function dialogue(speaker, lines) {
    beep("tap");
    state.dialogue = {
      speaker,
      lines: Array.isArray(lines) ? lines : [lines],
      index: 0,
    };
    $("speaker").textContent = speaker;
    $("dialogueText").textContent = state.dialogue.lines[0];
    DOM.dialog.classList.remove("hidden");
    DOM.tip.classList.add("hidden");
  }
  function advance() {
    if (!state.dialogue) return;
    beep("tap");
    const d = state.dialogue;
    d.index++;
    if (d.index >= d.lines.length) {
      state.dialogue = null;
      DOM.dialog.classList.add("hidden");
      if (state.notifRead) DOM.notif.classList.add("hidden");
      save();
    } else {
      $("dialogueText").textContent = d.lines[d.index];
    }
  }
  function setModalHtml(html) {
    $("modalContent").innerHTML = html;
  }
  function showModal(html) {
    state.modal = true;
    setModalHtml(html);
    DOM.modal.classList.remove("hidden");
    DOM.tip.classList.add("hidden");
    beep("tap");
  }
  function closeModal() {
    state.modal = false;
    DOM.modal.classList.add("hidden");
    beep("tap");
  }
  function goToRoom(room, x) {
    beep("door");
    state.room = room;
    state.x = x;
    state.vy = 0;
    state.y = FLOOR;
    state.camera = 0;
    music.volume = vol;
    syncHud();
    toast(roomTitles[room], 1100);
    save();
  }
  function specialName() {
    return state.person === "g" ? "Ukulele" : "Chapéu do Zé Pilintra";
  }
  function objects(room = state.room) {
    return ROOMS[room]
      .map((o) =>
        o.id === "special"
          ? {
              ...o,
              x: state.person === "g" ? 260 : 1690,
              label: `Pegar ${specialName()}`,
            }
          : o,
      )
      .filter((o) =>
        o.id === "special"
          ? !state.items.special
          : o.id === "bag"
            ? !state.items.bag
            : true,
      );
  }
  function nearest() {
    const items = objects().filter(
      (o) => Math.abs(o.x - state.x) < INTERACT_DISTANCE,
    );
    items.sort((a, b) => Math.abs(a.x - state.x) - Math.abs(b.x - state.x));
    return items[0] || null;
  }
  function exitHome() {
    if (Object.values(state.items).every(Boolean)) {
      DOM.dialog.classList.add("hidden");
      view("end");
      $("endSummary").textContent =
        `🎒 Mochila  •  🥤 Bally  •  ✨ ${specialName()}`;
      beep("pick");
      save();
    } else {
      const missing = [];
      if (!state.items.bag) missing.push("a mochila");
      if (!state.items.bally) missing.push("o Bally");
      if (!state.items.special)
        missing.push(state.person === "g" ? "o ukulele" : "o chapéu");
      beep("error");
      dialogue(
        "PENSAMENTO",
        `Ainda preciso pegar ${missing.join(", ")} antes de ir para a casa do Gustavo.`,
      );
    }
  }
  const BOOKS = {
    1: {
      icon: "☕",
      title: "Café com Deus Pai",
      text: "Um café, uma reflexão e talvez a resposta para todos os problemas.",
    },
    2: {
      icon: "📈",
      title: "Eu Quero, Eu Posso",
      text: "O título já é praticamente uma palestra motivacional inteira.",
    },
    3: {
      icon: "▶",
      title: "Como Ficar Rico Fazendo Canal Dark",
      text: "O verdadeiro mistério: será que dá mesmo para ficar rico fazendo canal dark?",
    },
  };
  function booksHtml() {
    const buttons = Object.entries(BOOKS).map(
      ([id, b]) =>
        `<button class="book-choice" data-book="${id}">${b.icon} ${b.title}</button>`,
    );
    return `<h2>📚 Biblioteca particular</h2><p>Escolha um livro para examinar:</p>${buttons.join("")}`;
  }
  function bookHtml({ title, text }) {
    return `<h2>📖 ${title}</h2><p>${text}</p><button class="modal-action" id="backBooks">Voltar aos livros</button>`;
  }
  function fridgeHtml() {
    return `<h2>🧊 Geladeira</h2><div class="fridge-display"><img class="fridge-art" src="assets/geladeira_aberta.png" alt="Geladeira aberta em pixel art, com Bally e banana"><div class="fridge-options"><p>O que deseja examinar?</p><button class="book-choice" id="fridgeBally"><img class="item-preview" src="assets/bally_pixel.png" alt="Bally Kids Sonic"> Geladeira — Bally do Sonic ${state.items.bally ? "✓ Coletado" : ""}</button><button class="book-choice" id="fridgeBanana"><img class="item-preview" src="assets/banana.png" alt="Banana com doce de leite"> Freezer — Banana com doce de leite</button></div></div>`;
  }
  function freezerHtml() {
    return '<h2>❄️ Freezer</h2><img class="fridge-feature" src="assets/banana.png" alt="Banana com doce de leite"><p>A trolada final o aguarda.</p><button class="modal-action" id="fridgeBack">Voltar à geladeira</button>';
  }
  function ballyHtml() {
    return `<h2>🥤 Bally Kids Sonic Tutti Frutti</h2><img class="fridge-feature" src="assets/bally_original.webp" alt="Embalagem original do Bally do Sonic"><p>Recupera até 3 corações a cada 60 segundos.</p>${state.items.bally ? "<p>Já está na mochila.</p>" : '<button class="modal-action" id="collectBally">Pegar Bally do Sonic</button>'}<button class="modal-action" id="fridgeBack">Voltar à geladeira</button>`;
  }
  function interact() {
    if (state.screen !== "play" || state.modal) return;
    if (state.dialogue) {
      advance();
      return;
    }
    if (state.notif && !state.notifRead && (!nearest() || state.x < 215)) {
      state.notifRead = true;
      DOM.notif.classList.add("hidden");
      music.volume = vol * 0.28;
      dialogue("GUSTAVO", [
        "MANO, DEU MUITO RUIM! O PAPAI URSO SEQUESTROU O NICOLAS!",
        "Tô na minha casa. Vem pra cá o mais rápido possível!",
        "Antes de sair, pega tuas coisas. A gente precisa resolver isso!",
      ]);
      music.volume = vol;
      return;
    }
    const o = nearest();
    if (!o) return;
    switch (o.kind) {
      case "room":
        goToRoom(o.to, o.spawn);
        break;
      case "itemSpecial":
        state.items.special = true;
        beep("pick");
        toast(
          `${specialName()} coletado! Visão espiritual desbloqueada.`,
          2600,
        );
        syncHud();
        save();
        break;
      case "itemBag":
        state.items.bag = true;
        beep("pick");
        toast("Mochila coletada! Inventário desbloqueado (Tab).", 2400);
        syncHud();
        save();
        break;
      case "photo":
        showModal(
          `<h2>📷 A fotografia misteriosa</h2><img src="assets/foto.webp" alt="Fotografia encontrada no criado-mudo"><p>Uma lembrança inexplicável. Melhor não fazer perguntas...</p>`,
        );
        break;
      case "books":
        showModal(booksHtml());
        break;
      case "guitar":
        dialogue("PENSAMENTO", "Não foi quebrado.");
        break;
      case "wardrobe":
        dialogue("PENSAMENTO", "Só tem roupa do Espaço Hope.");
        break;
      case "pc":
        dialogue(
          "PENSAMENTO",
          "O computador tá ligado, mas hoje tem coisa mais urgente para resolver.",
        );
        break;
      case "bed":
        dialogue(
          "PENSAMENTO",
          "A cama tá convidativa... mas o Nicolas precisa de ajuda.",
        );
        break;
      case "tv":
        dialogue(
          "PENSAMENTO",
          "Nada de bom passando na TV. Melhor encontrar o Gustavo.",
        );
        break;
      case "picture":
        showModal(
          '<h2>📺 Discovery Animal</h2><img src="assets/foto_sala.webp" alt="Homeolídio em seu habitat natural"><p>Imagem do Discovery Animal de um homeolídio em seu habitat natural.</p>',
        );
        break;
      case "sink":
        dialogue("PENSAMENTO", "Lavar a louça? Agora não, né.");
        break;
      case "fridge":
        showModal(fridgeHtml());
        break;
      case "outside":
        exitHome();
        break;
      case "hall":
        showModal(
          '<h2>🚪 Saída da sala</h2><p>Para onde deseja ir?</p><button class="book-choice" id="goKitchen">🍳 Ir para a cozinha</button><button class="book-choice" id="goStreet">🌳 Sair de casa</button>',
        );
        break;
    }
  }
  $("modalContent").addEventListener("click", (e) => {
    const book = e.target.closest("[data-book]");
    if (book) {
      beep("tap");
      setModalHtml(bookHtml(BOOKS[book.dataset.book]));
    }
    if (e.target.id === "backBooks") {
      beep("tap");
      setModalHtml(booksHtml());
    }
    if (e.target.closest("#fridgeBanana")) {
      beep("tap");
      setModalHtml(freezerHtml());
    }
    if (e.target.closest("#fridgeBally")) {
      beep("tap");
      setModalHtml(ballyHtml());
    }
    if (e.target.id === "fridgeBack") setModalHtml(fridgeHtml());
    if (e.target.closest("#goKitchen")) {
      closeModal();
      goToRoom("cozinha", 110);
    }
    if (e.target.closest("#goStreet")) {
      closeModal();
      exitHome();
    }
    if (e.target.id === "collectBally") {
      state.items.bally = true;
      syncHud();
      save();
      closeModal();
      beep("pick");
      toast("Bally do Sonic coletado! +3 corações ao usar (60 s).", 2600);
    }
    if (e.target.id === "useBally") {
      useBally();
      closeModal();
    }
  });
  function useBally() {
    if (!state.items.bally) {
      toast("Ainda não encontrou o Bally.", 1700);
      return;
    }
    const rem = BALLY_COOLDOWN - (performance.now() - state.lastBally);
    if (state.lastBally && rem > 0) {
      toast(`Bally recarregando: ${Math.ceil(rem / 1000)}s`, 1700);
      return;
    }
    state.health = Math.min(MAX_HEALTH, state.health + BALLY_HEAL);
    state.lastBally = performance.now();
    beep("pick");
    syncHud();
    toast("Bally utilizado! Até 3 corações recuperados.", 1900);
  }
  function inventory() {
    if (!state.items.bag) {
      toast("Encontre a mochila no quarto para abrir o inventário.", 2400);
      beep("error");
      return;
    }
    const list = [
      [
        '<img class="item-preview" src="assets/bag.png"> Mochila',
        "Carrega seus itens.",
        true,
      ],
      [
        '<img class="item-preview" src="assets/bally_pixel.png"> Bally do Sonic',
        "Cura 3 corações • recarga 60s",
        state.items.bally,
      ],
      [
        state.person === "g"
          ? '<img class="item-preview" src="assets/ukulele.png"> Ukulele'
          : '<img class="item-preview" src="assets/hat.png"> Chapéu do Zé Pilintra',
        "Permite enxergar espíritos.",
        state.items.special,
      ],
    ];
    showModal(
      `<h2>🎒 Inventário de ${state.person === "g" ? "Guilherme" : "Iuri"}</h2>${list.map(([n, d, has]) => `<div class="inventory-row">${n}<b>${has ? "✓" : "—"}</b><br><small>${d}</small></div>`).join("")}${state.items.bally ? '<button class="modal-action" id="useBally">Usar Bally</button>' : ""}<p><small>Objetivo: encontrar os 3 itens e sair de casa.</small></p>`,
    );
  }
  function settings() {
    showModal(
      `<h2>⚙ Configurações</h2><p>Volume da música da casa</p><input id="musicVolume" type="range" min="0" max="100" value="${Math.round(vol * 100)}" style="width:80%"><p><label><input id="soundEnabled" type="checkbox" ${soundOn ? "checked" : ""}> Efeitos sonoros ativados</label></p><p><small>Teclado: A/D ou ←/→ para andar; Espaço para pular; E para interagir; Tab inventário; Esc para fechar.</small></p>`,
    );
  }
  $("modalContent").addEventListener("input", (e) => {
    if (e.target.id === "musicVolume") {
      vol = Number(e.target.value) / 100;
      music.volume = vol;
    }
    if (e.target.id === "soundEnabled") soundOn = e.target.checked;
  });
  $("startBtn").onclick = () => {
    view("select");
    beep("tap");
  };
  $("loadBtn").onclick = load;
  $("settingsBtn").onclick = settings;
  $("backMenu").onclick = () => view("menu");
  $("confirmPerson").onclick = start;
  $("endMenu").onclick = () => view("menu");
  $("bagBtn").onclick = inventory;
  $("pauseBtn").onclick = settings;
  $("modalClose").onclick = closeModal;
  document.querySelectorAll(".character-card").forEach(
    (card) =>
      (card.onclick = () => {
        state.person = card.dataset.person;
        document
          .querySelectorAll(".character-card")
          .forEach((c) => c.classList.toggle("chosen", c === card));
        beep("tap");
      }),
  );
  function canJump() {
    return (
      state.screen === "play" &&
      state.onGround &&
      !state.modal &&
      !state.dialogue
    );
  }
  function jump() {
    state.vy = -JUMP_SPEED;
    state.onGround = false;
    beep("jump");
  }
  const keys = {};
  const keyStatus = $("inputStatus");
  function showKey(k) {
    if (keyStatus) keyStatus.textContent = "TECLA: " + k.toUpperCase();
  }
  const keyAlias = {
    ArrowLeft: "a",
    ArrowRight: "d",
    ArrowUp: "space",
    " ": "space",
    Space: "space",
    Enter: "enter",
    Tab: "tab",
    Escape: "escape",
  };
  window.addEventListener("keydown", (e) => {
    const k = keyAlias[e.key] || e.key.toLowerCase();
    showKey(k);
    if (["a", "d", "space", "e", "tab", "escape", "enter"].includes(k))
      e.preventDefault();
    keys[k] = true;
    if (k === "a" || k === "d") {
      $("belowStatus").textContent = "MOVIMENTO: " + k.toUpperCase();
    }
    if (e.repeat) return;
    if (k === "escape") {
      if (state.modal) closeModal();
      else if (state.screen === "play") settings();
      return;
    }
    if (k === "tab") {
      if (state.screen === "play" && !state.modal && !state.dialogue)
        inventory();
      return;
    }
    if (k === "e" || k === "enter") {
      if (state.modal) {
        if (k === "enter") closeModal();
      } else if (state.screen === "play") interact();
      else if (state.screen === "select" && k === "enter") start();
      return;
    }
    if (k === "space") {
      if (state.dialogue) {
        advance();
        return;
      }
      if (canJump()) jump();
    }
  });
  window.addEventListener(
    "keyup",
    (e) => (keys[keyAlias[e.key] || e.key.toLowerCase()] = false),
  );
  window.addEventListener("blur", () => {
    keys.a = keys.d = keys.space = false;
  });
  document.querySelectorAll("[data-key]").forEach((b) => {
    const k = b.dataset.key;
    b.addEventListener("pointerdown", (e) => {
      showKey(k);
      e.preventDefault();
      if (k === "e") interact();
      else if (k === "tab") inventory();
      else if (k === "space" && canJump()) jump();
      else keys[k] = true;
    });
    for (const event of ["pointerup", "pointercancel", "pointerleave"])
      b.addEventListener(event, () => (keys[k] = false));
  });
  function rect(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function rounded(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(
      Math.round(x),
      Math.round(y),
      Math.round(w),
      Math.round(h),
      r,
    );
    ctx.fill();
  }
  function line(x1, y1, x2, y2, c, w = 2) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function text(s, x, y, size = 16, color = "#fff0c3", align = "left") {
    ctx.font = `bold ${size}px Verdana`;
    ctx.textAlign = align;
    ctx.fillStyle = "#382418";
    ctx.fillText(s, x + 1, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
    ctx.textAlign = "left";
  }
  function roomBase(cam, w, theme) {
    const pal =
      theme === "cozinha"
        ? ["#f4ddbb", "#eacda5", "#b17a50"]
        : ["#ecd6b7", "#e5c59d", "#ad7a53"];
    rect(0, 0, W, H, pal[0]);
    for (let j = 0; j < 9; j++) {
      const x = j * 185 - cam * 0.35;
      rect(x, 0, 8, 526, j % 2 ? "#e2bb8b" : "#f2d9b6");
    }
    rect(0, 0, W, 39, "#6e4028");
    rect(0, 35, W, 10, "#ac6f3c");
    rect(0, 515, W, 20, "#93592e");
    rect(0, 534, W, 86, pal[2]);
    for (let i = 0; i < Math.ceil(w / 115) + 1; i++) {
      const x = i * 115 - cam;
      line(x, 535, x, 620, "#875a3b", 2);
    }
    for (let y = 548; y < 620; y += 23) {
      line(0, y, W, y, "#925c37", 2);
    }
    rect(0, 605, W, 15, "#693f27");
  }
  function isReady(im) {
    return !!im && im.complete && im.naturalWidth > 0;
  }
  // Os cenários já trazem móveis, portas e quadros: não desenhe objetos por cima.
  function drawRoom() {
    const { image, y, h } = SCENERY[state.room],
      width = roomWidths[state.room];
    if (isReady(images[image]))
      ctx.drawImage(images[image], -state.camera, y, width, h);
    else roomBase(state.camera, width, state.room);
  }
  function drawScreen(im) {
    if (isReady(im)) ctx.drawImage(im, 0, 0, W, H);
    else rect(0, 0, W, H, "#3d2928");
  }
  function drawItem(o, time) {
    const x = o.x - state.camera,
      y = FLOOR - ITEM_SIZE - 10;
    if (x < -70 || x > W + 70) return;
    const bounce = Math.sin(time * 0.003 + o.x) * 3;
    const im =
      images[
        o.id === "bag"
          ? "bagSprite"
          : state.person === "g"
            ? "ukuleleSprite"
            : "hatSprite"
      ];
    if (isReady(im)) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        im,
        Math.round(x - ITEM_SIZE / 2),
        Math.round(y + bounce),
        ITEM_SIZE,
        ITEM_SIZE,
      );
    }
    text("✦", x, y - 8 + bounce, 24, "#ffe36b", "center");
  }
  function playerDraw(t) {
    const px = Math.round(state.x - state.camera),
      py = Math.round(state.y);
    if (px < -110 || px > W + 110) return;
    const walking = !!(keys.a || keys.d) && !state.dialogue && !state.modal;
    const pose = !state.onGround
      ? "jump"
      : walking
        ? Math.floor(state.walking / 5) % 2
          ? "walk1"
          : "walk2"
        : "idle";
    const im = images[state.person + "_" + pose];
    ctx.save();
    ctx.translate(px, py);
    // Character shadows ground them in the room rather than floating above the floor.
    ctx.fillStyle = "#42251666";
    ctx.beginPath();
    ctx.ellipse(0, 0, PLAYER_HEIGHT * 0.21, PLAYER_HEIGHT * 0.05, 0, 0, 7);
    ctx.fill();
    if (state.dir === -1) ctx.scale(-1, 1);
    if (isReady(im)) {
      const scale = PLAYER_HEIGHT / SPRITE_HEIGHT,
        w = im.naturalWidth * scale,
        h = im.naturalHeight * scale;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(im, -w / 2, -h, w, h);
    } else {
      // Fallback on image loading errors: still visibly playable.
      rect(-15, -78, 30, 77, state.person === "g" ? "#ece1ca" : "#47515e");
      rounded(-15, -110, 30, 33, 10, "#b77e5e");
    }
    ctx.restore();
  }
  function drawInfo() {
    const o = nearest();
    const eligible =
      state.screen === "play" &&
      !state.dialogue &&
      !state.modal &&
      (!state.notif || state.notifRead);
    DOM.tip.classList.toggle("hidden", !o || !eligible);
    if (o && eligible) {
      $("tipText").textContent = o.label;
      const parent = canvas.parentElement.getBoundingClientRect();
      const target = ((o.x - state.camera) / W) * parent.width;
      DOM.tip.style.left =
        Math.max(90, Math.min(parent.width - 90, target)) + "px";
    }
  }
  function render(t) {
    ctx.clearRect(0, 0, W, H);
    if (state.screen === "menu") return drawScreen(images.menu);
    if (state.screen === "select") return drawScreen(images.selection);
    if (state.screen === "end") return;
    drawRoom();
    for (const o of objects())
      if (o.id === "bag" || o.id === "special") drawItem(o, t);
    playerDraw(t);
    if (state.screen === "play") drawInfo();
  }
  function checkNotification(t) {
    if (state.notif || t - state.startedAt <= 1650) return;
    state.notif = true;
    DOM.notif.classList.remove("hidden");
    beep("notice");
    setTimeout(() => {
      if (state.screen === "play" && !state.notifRead) beep("notice");
    }, 650);
  }
  function updatePlayer(dt, t) {
    const movement = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    state.x += movement * WALK_SPEED * dt;
    if (movement) {
      state.dir = movement;
      state.walking += dt * 28;
      if (t - state.lastStep > 340 && state.onGround) {
        state.lastStep = t;
        beep("step");
      }
    }
    state.x = Math.max(
      EDGE_MARGIN,
      Math.min(roomWidths[state.room] - EDGE_MARGIN, state.x),
    );
    state.vy += GRAVITY * dt;
    state.y += state.vy * dt;
    state.onGround = state.y >= FLOOR;
    if (state.onGround) {
      state.y = FLOOR;
      state.vy = 0;
    }
    if (movement && Math.floor(t / 180) !== Math.floor((t - dt * 1000) / 180))
      $("inputStatus").textContent =
        `ANDANDO ${movement > 0 ? "→" : "←"}  •  X: ${Math.round(state.x)}`;
  }
  function followCamera(dt) {
    const limit = roomWidths[state.room] - W,
      target = Math.min(Math.max(state.x - W * 0.42, 0), limit);
    state.camera += (target - state.camera) * Math.min(1, dt * 8);
  }
  let prev = performance.now();
  function frame(t) {
    const dt = Math.min((t - prev) / 1000, 0.04);
    prev = t;
    if (state.screen === "play") {
      if (!state.modal && !state.dialogue) {
        checkNotification(t);
        updatePlayer(dt, t);
      }
      followCamera(dt);
    }
    if (state.toastUntil && t > state.toastUntil) {
      DOM.toast.classList.add("hidden");
      state.toastUntil = 0;
    }
    try {
      render(t);
    } catch (err) {
      $("inputStatus").textContent = "ERRO DE CENA: " + err.message;
      console.error(err);
    }
    requestAnimationFrame(frame);
  }
  // Atalho de teste: abre o jogo já em um ponto, sem passar pelo menu.
  //   index.html?perto=geladeira
  //   index.html?sala=cozinha&itens=mochila,bally&pessoa=iuri
  // perto: palavra da dica do objeto (geladeira, quadro, livros, sair...)
  // itens: mochila, bally, especial ou todos
  function startFromUrl() {
    const plain = (s) =>
      (s || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const params = new URLSearchParams(location.search),
      room = plain(params.get("sala")),
      near = plain(params.get("perto")),
      wanted = plain(params.get("itens")).split(",");
    if (!room && !near) return;
    if (room && !ROOMS[room]) {
      toast(`Atalho de teste: não existe a sala "${room}".`, 6000);
      return;
    }
    testMode = true;
    state.person = plain(params.get("pessoa")).startsWith("i") ? "i" : "g";
    start();
    const has = (name) => wanted.includes(name) || wanted.includes("todos");
    state.items = {
      bag: has("mochila"),
      bally: has("bally"),
      special: has("especial"),
    };
    state.notif = state.notifRead = true;
    let message = "Modo de teste: o progresso não é salvo.";
    if (room) state.room = room;
    if (near) {
      const places = (room ? [room] : Object.keys(ROOMS)).flatMap((name) =>
        objects(name).map((o) => ({ room: name, x: o.x, label: o.label })),
      );
      const place = places.find((p) => plain(p.label).includes(near));
      if (place) {
        state.room = place.room;
        state.x = place.x;
      } else message = `Atalho de teste: não achei "${near}".`;
    }
    followCamera(1);
    syncHud();
    toast(message, 4000);
  }
  view("menu");
  startFromUrl();
  requestAnimationFrame(frame);
})();
