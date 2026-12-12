const phoneFrame = document.querySelector(".phone-frame");
const dialStage = document.getElementById("dial-stage");
const dialWheel = document.getElementById("dial-wheel");
const detailBackdrop = document.getElementById("detail-backdrop");
const bottomCircle = document.getElementById("bottom-circle");
const domeCloseHint = document.getElementById("dome-close-hint");
const bottomSwipeZone = document.getElementById("bottom-swipe-zone");
const exclamationHitZone = document.getElementById("exclamation-hit-zone");
const swipeUpCue = document.getElementById("swipe-up-cue");
const modeSwitchBtns = document.querySelectorAll(".mode-switch-btn");
const centerTitle = document.getElementById("center-title");


// 金庫ダイヤルの「カチッ」音
let audioCtx = null;
function playClickTick(freq = 1100) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(8);
}

// URLドメインからサービス名を自動判定する辞書
const DOMAIN_SERVICE_MAP = [
  { keywords: ["instagram.com", "instagr.am"], name: "Instagram" },
  { keywords: ["twitter.com", "x.com"], name: "X" },
  { keywords: ["youtube.com", "youtu.be"], name: "YouTube" },
  { keywords: ["line.me"], name: "LINE" },
  { keywords: ["discord.gg", "discord.com"], name: "Discord" },
  { keywords: ["github.com"], name: "GitHub" },
  { keywords: ["tiktok.com"], name: "TikTok" },
  { keywords: ["facebook.com", "fb.com"], name: "Facebook" },
  { keywords: ["threads.net"], name: "Threads" },
  { keywords: ["linkedin.com"], name: "LinkedIn" },
  { keywords: ["note.com"], name: "note" },
  { keywords: ["zenn.dev"], name: "Zenn" },
  { keywords: ["qiita.com"], name: "Qiita" },
  { keywords: ["figma.com"], name: "Figma" },
  { keywords: ["notion.so", "notion.site"], name: "Notion" },
  { keywords: ["spotify.com"], name: "Spotify" }
];

function detectServiceNameFromUrl(rawUrl) {
  const trimmed = rawUrl.trim().toLowerCase();
  if (!trimmed) return "";
  for (const entry of DOMAIN_SERVICE_MAP) {
    if (entry.keywords.some((kw) => trimmed.includes(kw))) {
      return entry.name;
    }
  }
  try {
    const normalized = trimmed.startsWith("http") ? trimmed : "https://" + trimmed;
    const host = new URL(normalized).hostname.replace(/^www\./, "");
    const mainPart = host.split(".")[0];
    if (mainPart && mainPart.length >= 2) {
      return mainPart.charAt(0).toUpperCase() + mainPart.slice(1);
    }
  } catch (e) {}
  return "";
}

// 2つのモードのデータ（実データのみ保持し、表示時に「+」スロットを自動補完して無限ループさせる）
let nextAccountId = 1;
const MIN_DIAL_SLOTS = 5;

const modes = [
  {
    name: "アカウント",
    slotWidth: 94,
    tiltStep: 11,
    dropStep: 19,
    cardClass: "",
    baseWidth: 68,
    baseHeight: 280,
    targetScaleX: 54 / 68,
    items: [],
    displayItems: [],
    savedPos: 0
  },
  {
    name: "パッケージ",
    slotWidth: 178,
    tiltStep: 15,
    dropStep: 36,
    cardClass: "package-card",
    baseWidth: 148,
    baseHeight: 280,
    targetScaleX: 54 / 148,
    items: [],
    displayItems: [],
    savedPos: 0
  }
];

// ==========================================
// データのローカル保存・復元（リロード後も編集内容を維持）
// ==========================================
const STORAGE_KEY = "mobile_wireframe_modes_v2";

function saveModesToStorage() {
  try {
    const payload = {
      nextAccountId,
      accountItems: modes[0].items,
      packageItems: modes[1].items
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (e) {}
}

function loadModesFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.nextAccountId === "number") {
      nextAccountId = data.nextAccountId;
    }
    if (Array.isArray(data.accountItems)) {
      modes[0].items = data.accountItems.filter((it) => it && it.label !== "+");
    }
    if (Array.isArray(data.packageItems)) {
      modes[1].items = data.packageItems.filter((it) => it && it.label !== "+");
    }
  } catch (e) {}
}

loadModesFromStorage();

// 追加・削除後に番号ラベルを綺麗に振り直す（実データのみ対象）
function reindexModeLabels(modeIndex) {
  const mode = modes[modeIndex];
  let seq = 1;
  mode.items.forEach((item) => {
    item.label = modeIndex === 0 ? String(seq) : `P${seq}`;
    seq++;
  });
}

// 実データ数に応じて「+」カードを自動調整し、最低5スロットの無限ループ用配列を生成する
function syncDisplayItems(modeIndex) {
  const mode = modes[modeIndex];
  const realItems = mode.items.filter((item) => item && item.label !== "+");
  mode.items = realItems;

  const plusCount = Math.max(1, MIN_DIAL_SLOTS - realItems.length);
  const addTitle = modeIndex === 0 ? "アカウントを追加" : "パッケージを追加";

  const plusItems = Array.from({ length: plusCount }, (_, i) => ({
    id: `${modeIndex === 0 ? "acc" : "pkg"}-add-${i}`,
    label: "+",
    title: addTitle,
    isAddSlot: true
  }));

  mode.displayItems = [...realItems, ...plusItems];
  return mode.displayItems;
}

// 定数：引っ張り変形 & 着地位置
const PULL_THRESHOLD = 75;
const MERGED_CIRCLE_SIZE = 54;
const MERGED_CIRCLE_BASE_BOTTOM = 130;
const LANDED_CIRCLE_BOTTOM = 42;
const TARGET_LANDED_LIFT_Y = MERGED_CIRCLE_BASE_BOTTOM - LANDED_CIRCLE_BOTTOM;

let currentModeIndex = 1;
let currentPos = 0;
let cardElements = [];

let isMenuOpen = false;
let isSendingStep1 = false;
let isDetailOpen = false;
let expandedCardIndex = -1;
let isTransitioning = false;

// ドラッグ状態
let dragAxis = null;
let startX = 0;
let startY = 0;
let startPos = 0;
let pullProgress = 0;
let liftOffsetY = 0;
let activeCenterIndex = -1;
let lastDetent = 0;
let snapAnimId = null;

// 着地後の「i」下スワイプ状態
let isExclamationSwiping = false;
let excStartY = 0;
let excDeltaY = 0;
let currentExcLiftY = TARGET_LANDED_LIFT_Y;

// 慣性計算用の変数
let velocity = 0;
let lastMoveX = 0;
let lastMoveTime = 0;

// どんな色形式（#hex / rgb / 色名）でも安全に [r, g, b] を取得
function parseColorToRgb(colorStr, fallback) {
  if (!colorStr) return fallback;
  const s = colorStr.trim();
  if (s.startsWith("#")) {
    const clean = s.slice(1);
    if (clean.length === 3) {
      return clean.split("").map((c) => parseInt(c + c, 16) || 0);
    }
    if (clean.length >= 6) {
      const num = parseInt(clean.slice(0, 6), 16);
      if (!Number.isNaN(num)) {
        return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
      }
    }
  }
  const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  }
  return fallback;
}

function blendRgb(fromRgb, toRgb, t) {
  const r = Math.round(fromRgb[0] + (toRgb[0] - fromRgb[0]) * t);
  const g = Math.round(fromRgb[1] + (toRgb[1] - fromRgb[1]) * t);
  const b = Math.round(fromRgb[2] + (toRgb[2] - fromRgb[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

// 「！」のセット（カード＋丸）を一括描画
function renderExclamationPose(heroCard, progress, liftY, mode) {
  const p = Math.max(0, Math.min(1, progress));

  const size = 300 - (300 - MERGED_CIRCLE_SIZE) * p;
  const circleBottom = -245 + (MERGED_CIRCLE_BASE_BOTTOM - (-245)) * p - liftY;
  bottomCircle.style.width = `${size}px`;
  bottomCircle.style.height = `${size}px`;
  bottomCircle.style.bottom = `${circleBottom}px`;
  bottomCircle.style.transform = `translateX(-50%)`;

  const moveY = -125 * p + liftY;
  const scaleY = 1 - (1 - 0.7) * p;
  const scaleX = 1 - (1 - mode.targetScaleX) * p;

  const borderY = 2 / scaleY;
  const borderX = 2 / scaleX;

  const targetRadius = 8 * p;
  const radiusX = targetRadius / scaleX;
  const radiusY = targetRadius / scaleY;

  heroCard.style.zIndex = "20";
  heroCard.style.borderTopWidth = `${borderY.toFixed(2)}px`;
  heroCard.style.borderBottomWidth = `${borderY.toFixed(2)}px`;
  heroCard.style.borderLeftWidth = `${borderX.toFixed(2)}px`;
  heroCard.style.borderRightWidth = `${borderX.toFixed(2)}px`;
  heroCard.style.borderRadius = `${radiusX.toFixed(1)}px / ${radiusY.toFixed(1)}px`;
  heroCard.style.transform = `translate(0px, ${moveY}px) rotate(0deg) scale(${scaleX}, ${scaleY})`;
  heroCard.style.opacity = "1";
}

function clearPullCircleInlineStyles() {
  bottomCircle.style.width = "";
  bottomCircle.style.height = "";
  bottomCircle.style.bottom = "";
  bottomCircle.style.transform = "";
}

function resetHeroCardBorder(card) {
  if (!card) return;
  card.style.borderTopWidth = "";
  card.style.borderBottomWidth = "";
  card.style.borderLeftWidth = "";
  card.style.borderRightWidth = "";
  card.style.borderRadius = "";
}

function clearCardLayoutStyles(card) {
  if (!card) return;
  card.style.width = "";
  card.style.height = "";
  card.style.marginLeft = "";
  card.style.bottom = "";
}

const CARD_COLOR_PALETTE = [
  { bg: "#e1306c", fg: "#ffffff" },
  { bg: "#1d9bf0", fg: "#ffffff" },
  { bg: "#e5e7eb", fg: "#111111" },
  { bg: "#5865f2", fg: "#ffffff" },
  { bg: "#24292f", fg: "#ffffff" },
  { bg: "#10b981", fg: "#ffffff" },
  { bg: "#f59e0b", fg: "#ffffff" }
];

// モード内のインデックスからカードのアクセント色を取得
function getItemAccentColor(modeIndex, displayIndex) {
  const mode = modes[modeIndex];
  const item = mode && mode.displayItems[displayIndex];
  if (!item || item.label === "+") {
    return { bg: "#e5e7eb", fg: "#111111" };
  }
  return CARD_COLOR_PALETTE[displayIndex % CARD_COLOR_PALETTE.length];
}

// アカウントIDから固有色（#hex）を取得（パッケージ内スウォッチ用）
function getAccountColorById(accId) {
  const idx = modes[0].items.findIndex((a) => a.id === accId);
  if (idx === -1) return "";
  return CARD_COLOR_PALETTE[idx % CARD_COLOR_PALETTE.length].bg;
}

function buildWheelCards(modeIndex) {
  dialWheel.innerHTML = "";
  const mode = modes[modeIndex];
  const list = syncDisplayItems(modeIndex);

  cardElements = list.map((item, idx) => {
    const card = document.createElement("div");
    card.className = "card-item" + (mode.cardClass ? " " + mode.cardClass : "");
    if (item.label === "+") card.classList.add("is-add-card");
    card.dataset.index = String(idx);

    const palette = getItemAccentColor(modeIndex, idx);
    card.style.setProperty("--card-accent", palette.bg);
    card.style.setProperty("--card-accent-fg", palette.fg);

    // 輝度が極端に暗い色（黒系）は編集枠用アクセントにフラグを付与
    const rgb = parseColorToRgb(palette.bg, [255, 255, 255]);
    const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    if (luminance < 0.25) {
      card.classList.add("is-dark-accent");
    }

    const label = document.createElement("span");
    label.className = "card-label";
    label.textContent = item.label;
    card.appendChild(label);

    dialWheel.appendChild(card);
    return card;
  });
}

function wrapSlot(offset, total) {
  const half = total / 2;
  return (((offset + half) % total) + total) % total - half;
}

function getCenterCardIndex() {
  const total = cardElements.length;
  const snappedPos = Math.round(currentPos);
  for (let i = 0; i < total; i++) {
    if (Math.round(wrapSlot((i - 1) + snappedPos, total)) === 0) {
      return i;
    }
  }
  return 1;
}

let displayedTitleText = "";
let titleSwitchTimer = null;

// 背景色（#hex）の明るさから、見やすい文字色（白 or 黒）を自動判定
function getAutoContrastColor(hexColor) {
  const rgb = parseColorToRgb(hexColor, [255, 255, 255]);
  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return luminance < 0.58 ? "#ffffff" : "#111111";
}

function updateCenterTitle(immediate = false) {
  if (!centerTitle) return;
  const mode = modes[currentModeIndex];
  const centerIdx = getCenterCardIndex();
  const item = mode.displayItems[centerIdx];
  const nextTitle = item && item.title ? item.title : "";

  // アクティブカードの色と、自動判定した最適な文字色を同期
  const activeCard = cardElements[centerIdx];
  if (activeCard) {
    const accent = activeCard.style.getPropertyValue("--card-accent").trim();
    if (accent) {
      const autoFg = getAutoContrastColor(accent);
      phoneFrame.style.setProperty("--active-accent", accent);
      phoneFrame.style.setProperty("--active-accent-fg", autoFg);
    }
  }

  if (nextTitle === displayedTitleText && !immediate) return;
  displayedTitleText = nextTitle;

  const isJapanese = /[^\x00-\x7F]/.test(nextTitle);

  if (immediate) {
    if (titleSwitchTimer) clearTimeout(titleSwitchTimer);
    centerTitle.classList.remove("is-switching");
    centerTitle.classList.toggle("is-jp", isJapanese);
    centerTitle.textContent = nextTitle;
    return;
  }

  centerTitle.classList.add("is-switching");
  if (titleSwitchTimer) clearTimeout(titleSwitchTimer);
  titleSwitchTimer = setTimeout(() => {
    centerTitle.classList.toggle("is-jp", isJapanese);
    centerTitle.textContent = nextTitle;
    centerTitle.classList.remove("is-switching");
  }, 90);
}

function renderSingleCard(card, index, total, pos, deploy, mode, spreadOffset = 0) {
  let rel = wrapSlot((index - 1) + pos, total);

  if (spreadOffset !== 0 && rel !== 0) {
    rel += Math.sign(rel) * spreadOffset;
  }

  const x = rel * mode.slotWidth;
  const baseY = Math.pow(Math.abs(rel), 1.9) * mode.dropStep;
  const tilt = rel * mode.tiltStep;

  const clamped = Math.max(0, deploy);
  const sinkY = (1 - clamped) * 105;
  const scaleY = 0.02 + clamped * 0.98;
  const opacity = clamped <= 0.05 ? 0 : (clamped < 0.2 ? (clamped - 0.05) / 0.15 : 1);

  card.style.zIndex = String(10 - Math.round(Math.abs(rel)));
  card.style.transform = `translate(${x}px, ${baseY + sinkY}px) rotate(${tilt}deg) scaleY(${scaleY})`;
  card.style.opacity = opacity;
}

function renderAllCards(deploy = 1, othersDeploy = deploy) {
  const total = cardElements.length;
  const mode = modes[currentModeIndex];
  cardElements.forEach((card, index) => {
    if (index === activeCenterIndex && pullProgress > 0) {
      renderExclamationPose(card, pullProgress, liftOffsetY, mode, 0);
    } else {
      renderSingleCard(card, index, total, currentPos, othersDeploy, mode);
    }
  });
}

function updateWheel(pos) {
  currentPos = pos;
  modes[currentModeIndex].savedPos = pos;

  const detent = Math.round(currentPos);
  if (detent !== lastDetent) {
    lastDetent = detent;
    playClickTick(1100);
  }
  renderAllCards(1);
  updateCenterTitle();
}

function startInertiaAndSnap() {
  const friction = 0.92;
  const snapThreshold = 0.018;
  const maxVelocity = 0.45;

  velocity = Math.max(-maxVelocity, Math.min(maxVelocity, velocity));

  function step() {
    if (Math.abs(velocity) > snapThreshold) {
      updateWheel(currentPos + velocity);
      velocity *= friction;
      snapAnimId = requestAnimationFrame(step);
      return;
    }

    velocity = 0;
    const target = Math.round(currentPos);
    const diff = target - currentPos;

    if (Math.abs(diff) < 0.005) {
      updateWheel(target);
      snapAnimId = null;
      return;
    }

    updateWheel(currentPos + diff * 0.24);
    snapAnimId = requestAnimationFrame(step);
  }

  snapAnimId = requestAnimationFrame(step);
}

// ==========================================
// カード詳細展開（編集 / 新規追加フォーム）
// ==========================================
let isDetailEditing = false;
let isDetailSwiping = false;
let detailSwipeStartX = 0;
let detailSwipeStartY = 0;
let detailSwipeDeltaY = 0;

function renderExpandedInterpolated(card, index, t, mode, extraOffsetY = 0) {
  const total = cardElements.length;
  const rel = wrapSlot((index - 1) + currentPos, total);

  const startX = rel * mode.slotWidth;
  const startY = Math.pow(Math.abs(rel), 1.9) * mode.dropStep;
  const startTilt = rel * mode.tiltStep;
  const startBottom = 76;

  const frameW = phoneFrame.clientWidth;
  const frameH = phoneFrame.clientHeight;
  const targetW = Math.min(288, frameW - 96);
  const targetH = Math.min(530, frameH - 220);
  const targetBottom = Math.round((frameH - targetH) / 2) + 12;

  const curW = mode.baseWidth + (targetW - mode.baseWidth) * t;
  const curH = mode.baseHeight + (targetH - mode.baseHeight) * t;
  const curBottom = startBottom + (targetBottom - startBottom) * t;

  const x = startX * (1 - t);
  const y = startY * (1 - t) + extraOffsetY;
  const tilt = startTilt * (1 - t);

  card.style.width = `${curW.toFixed(1)}px`;
  card.style.height = `${curH.toFixed(1)}px`;
  card.style.marginLeft = `${(-curW / 2).toFixed(1)}px`;
  card.style.bottom = `${curBottom.toFixed(1)}px`;
  card.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
  card.style.opacity = "1";
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ==========================================
// 削除・未保存離脱 確認モーダル制御
// ==========================================
let activeDetailSession = null;

const actionConfirmModal = document.getElementById("action-confirm-modal");
const actionConfirmKicker = document.getElementById("action-confirm-kicker");
const actionConfirmTitle = document.getElementById("action-confirm-title");
const actionConfirmSub = document.getElementById("action-confirm-sub");
const actionConfirmCancelBtn = document.getElementById("action-confirm-cancel");
const actionConfirmOkBtn = document.getElementById("action-confirm-ok");

let onActionConfirmOk = null;
let onActionConfirmCancel = null;

function openActionConfirmModal({
  kicker = "確認",
  title = "保存しますか？",
  sub = "",
  cancelText = "保存しない",
  okText = "保存する",
  isDanger = false,
  onOk = null,
  onCancel = null
}) {
  if (!actionConfirmModal) return;
  if (actionConfirmKicker) actionConfirmKicker.textContent = kicker;
  if (actionConfirmTitle) actionConfirmTitle.textContent = title;
  if (actionConfirmSub) actionConfirmSub.textContent = sub;
  if (actionConfirmCancelBtn) actionConfirmCancelBtn.textContent = cancelText;
  if (actionConfirmOkBtn) {
    actionConfirmOkBtn.textContent = okText;
    actionConfirmOkBtn.classList.toggle("is-danger", Boolean(isDanger));
  }
  onActionConfirmOk = onOk;
  onActionConfirmCancel = onCancel;

  playClickTick(1160);
  actionConfirmModal.classList.add("open");
  actionConfirmModal.setAttribute("aria-hidden", "false");
}

function closeActionConfirmModal() {
  if (!actionConfirmModal) return;
  actionConfirmModal.classList.remove("open");
  actionConfirmModal.setAttribute("aria-hidden", "true");
  onActionConfirmOk = null;
  onActionConfirmCancel = null;
}

if (actionConfirmCancelBtn) {
  actionConfirmCancelBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const cb = onActionConfirmCancel;
    playClickTick(900);
    closeActionConfirmModal();
    if (typeof cb === "function") cb();
  });
}

if (actionConfirmOkBtn) {
  actionConfirmOkBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const cb = onActionConfirmOk;
    playClickTick(1280);
    closeActionConfirmModal();
    if (typeof cb === "function") cb();
  });
}

function buildCardDetailForm(card, cardIdx) {
  const existing = card.querySelector(".card-detail-form");
  if (existing) existing.remove();

  const mode = modes[currentModeIndex];
  const displayItem = mode.displayItems[cardIdx];
  if (!displayItem) return;

  const isNew = displayItem.label === "+";
  const item = isNew ? displayItem : mode.items.find((it) => it.id === displayItem.id) || displayItem;
  const isAccountMode = currentModeIndex === 0;

  const form = document.createElement("div");
  form.className = "card-detail-form";

  ["pointerdown", "pointermove", "pointerup", "click", "touchstart"].forEach((evtName) => {
    form.addEventListener(evtName, (e) => {
      e.stopPropagation();
    });
  });

  // ==========================================
  // パターンA：アカウント詳細・新規追加フォーム（URL / サービス名 / メモ）
  // ==========================================
  if (isAccountMode) {
    const initialUrl = isNew ? "" : (item.url || "");
    const initialTitle = isNew ? "" : (item.title || "");
    const initialMemo = isNew ? "" : (item.memo || "");

    form.innerHTML = `
      <div class="detail-top-actions">
        <button type="button" class="detail-icon-btn delete-btn ${isNew ? "hidden" : ""}" aria-label="削除">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button type="button" class="detail-icon-btn save-btn" aria-label="保存">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M4 12.5L9.5 18L20 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>

      <div class="detail-field-group">
        <label class="detail-field-label">URL</label>
        <input type="url" class="detail-input url-input" placeholder="https://..." value="${escapeHtml(initialUrl)}" />
      </div>

      <div class="detail-field-group">
        <label class="detail-field-label">サービス名</label>
        <input type="text" class="detail-input title-input" placeholder="例: Instagram" value="${escapeHtml(initialTitle)}" />
      </div>

      <div class="detail-memo-group">
        <label class="detail-field-label">メモ</label>
        <textarea class="detail-textarea memo-input" placeholder="自分用の覚書（任意）">${escapeHtml(initialMemo)}</textarea>
      </div>
    `;

    const urlInput = form.querySelector(".url-input");
    const titleInput = form.querySelector(".title-input");
    const memoInput = form.querySelector(".memo-input");
    const deleteBtn = form.querySelector(".delete-btn");
    const saveBtn = form.querySelector(".save-btn");

    let isTitleManuallyEdited = !isNew && Boolean(initialTitle);

    [urlInput, titleInput, memoInput].forEach((el) => {
      el.addEventListener("focus", () => { isDetailEditing = true; });
      el.addEventListener("blur", () => {
        setTimeout(() => {
          if (!form.contains(document.activeElement)) isDetailEditing = false;
        }, 100);
      });
    });

    titleInput.addEventListener("input", () => {
      isTitleManuallyEdited = titleInput.value.trim().length > 0;
    });

    urlInput.addEventListener("input", () => {
      if (isTitleManuallyEdited) return;
      const detected = detectServiceNameFromUrl(urlInput.value);
      if (detected) titleInput.value = detected;
    });

    function commitAccountSave() {
      const rawUrl = urlInput.value.trim();
      let rawTitle = titleInput.value.trim();
      const rawMemo = memoInput.value.trim();

      if (!rawTitle && rawUrl) rawTitle = detectServiceNameFromUrl(rawUrl);

      if (isNew && !rawUrl && !rawTitle && !rawMemo) {
        closeCardDetail(0);
        return;
      }
      if (!rawTitle) rawTitle = "Account";

      if (isNew) {
        const newIndex = mode.items.length;
        mode.items.push({
          id: `acc-${nextAccountId++}`,
          label: "",
          title: rawTitle,
          url: rawUrl,
          memo: rawMemo
        });
        reindexModeLabels(currentModeIndex);
        saveModesToStorage();
        playClickTick(1320);

        currentPos = 1 - newIndex;
        modes[currentModeIndex].savedPos = currentPos;
        lastDetent = Math.round(currentPos);

        closeCardDetail(0, () => {
          buildWheelCards(currentModeIndex);
          renderAllCards(1);
          updateCenterTitle(true);
        });
      } else {
        item.title = rawTitle;
        item.url = rawUrl;
        item.memo = rawMemo;
        saveModesToStorage();
        playClickTick(1320);
        updateCenterTitle(true);
        closeCardDetail(0);
      }
    }

    function executeAccountDelete() {
      const removedId = item.id;
      const realIdx = mode.items.findIndex((it) => it.id === removedId);
      if (realIdx !== -1) {
        mode.items.splice(realIdx, 1);
      }
      modes[1].items.forEach((pkg) => {
        if (Array.isArray(pkg.accountIds)) {
          pkg.accountIds = pkg.accountIds.filter((id) => id !== removedId);
        }
      });
      reindexModeLabels(currentModeIndex);
      saveModesToStorage();
      closeCardDetail(0, () => {
        buildWheelCards(currentModeIndex);
        renderAllCards(1);
        updateCenterTitle(true);
      });
    }

    activeDetailSession = {
      isNew,
      hasChanges() {
        const curUrl = urlInput.value.trim();
        const curTitle = titleInput.value.trim();
        const curMemo = memoInput.value.trim();
        if (isNew) {
          return Boolean(curUrl || curTitle || curMemo);
        }
        return (
          curUrl !== initialUrl.trim() ||
          curTitle !== initialTitle.trim() ||
          curMemo !== initialMemo.trim()
        );
      },
      save: commitAccountSave
    };

    saveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      commitAccountSave();
    });

    deleteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const targetName = titleInput.value.trim() || item.title || "このアカウント";
      openActionConfirmModal({
        kicker: "削除の確認",
        title: "削除しますか？",
        sub: `「${targetName}」を削除します。この操作は取り消せません。`,
        cancelText: "キャンセル",
        okText: "削除する",
        isDanger: true,
        onOk: executeAccountDelete
      });
    });

    card.appendChild(form);
    return;
  }

  // ==========================================
  // パターンB：パッケージ詳細・新規追加（題名のみ編集・保存可能）
  // ==========================================
  const workingAccountIds = isNew ? [] : [...(item.accountIds || [])];
  const initialPkgTitle = isNew ? "" : (item.title || "");

  form.innerHTML = `
    <div class="pkg-header-row">
      <div class="pkg-title-group">
        <label class="detail-field-label">パッケージ名</label>
        <input type="text" class="detail-input title-input" placeholder="例: Work" value="${escapeHtml(initialPkgTitle)}" />
      </div>
      <div class="pkg-top-actions">
        <button type="button" class="detail-icon-btn delete-btn ${isNew ? "hidden" : ""}" aria-label="削除">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button type="button" class="detail-icon-btn save-btn" aria-label="保存">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M4 12.5L9.5 18L20 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="pkg-stack-wrapper">
      <div class="pkg-stack-list"></div>
    </div>
  `;

  const titleInput = form.querySelector(".title-input");
  const deleteBtn = form.querySelector(".delete-btn");
  const saveBtn = form.querySelector(".save-btn");
  const stackList = form.querySelector(".pkg-stack-list");

  titleInput.addEventListener("focus", () => { isDetailEditing = true; });
  titleInput.addEventListener("blur", () => {
    setTimeout(() => {
      if (!form.contains(document.activeElement)) isDetailEditing = false;
    }, 100);
  });

  const getAvailableAccounts = () => modes[0].items.filter((acc) => acc.label !== "+");

  function renderPackageStack() {
    stackList.innerHTML = "";
    const allAccounts = getAvailableAccounts();

    if (workingAccountIds.length === 0) {
      stackList.innerHTML = `<div class="pkg-empty-hint">パッケージ名を入力して保存</div>`;
      return;
    }

    workingAccountIds.forEach((accId) => {
      const acc = allAccounts.find((a) => a.id === accId);
      if (!acc) return;

      const row = document.createElement("div");
      row.className = "pkg-stack-item";
      const memoText = acc.memo ? escapeHtml(acc.memo) : "";
      const urlText = acc.url ? escapeHtml(acc.url) : "URL未設定";
      const swatchColor = getAccountColorById(acc.id);

      row.innerHTML = `
        <div class="pkg-item-main">
          <div class="pkg-item-swatch" style="--swatch-color: ${swatchColor};"></div>
          <div class="pkg-item-texts">
            <div class="pkg-item-title">${escapeHtml(acc.title)}</div>
            ${memoText ? `<div class="pkg-item-memo">${memoText}</div>` : ""}
          </div>
        </div>
        <div class="pkg-item-url">${urlText}</div>
      `;

      stackList.appendChild(row);
    });
  }

  function commitPackageSave() {
    let rawTitle = titleInput.value.trim();

    if (isNew && !rawTitle) {
      closeCardDetail(0);
      return;
    }
    if (!rawTitle) rawTitle = "Package";

    if (isNew) {
      const newIndex = mode.items.length;
      mode.items.push({
        id: `pkg-${Date.now()}`,
        label: "",
        title: rawTitle,
        accountIds: workingAccountIds
      });
      reindexModeLabels(currentModeIndex);
      saveModesToStorage();
      playClickTick(1320);

      currentPos = 1 - newIndex;
      modes[currentModeIndex].savedPos = currentPos;
      lastDetent = Math.round(currentPos);

      closeCardDetail(0, () => {
        buildWheelCards(currentModeIndex);
        renderAllCards(1);
        updateCenterTitle(true);
      });
    } else {
      item.title = rawTitle;
      saveModesToStorage();
      playClickTick(1320);
      updateCenterTitle(true);
      closeCardDetail(0);
    }
  }

  function executePackageDelete() {
    const realIdx = mode.items.findIndex((it) => it.id === item.id);
    if (realIdx !== -1) {
      mode.items.splice(realIdx, 1);
    }
    reindexModeLabels(currentModeIndex);
    saveModesToStorage();
    closeCardDetail(0, () => {
      buildWheelCards(currentModeIndex);
      renderAllCards(1);
      updateCenterTitle(true);
    });
  }

  activeDetailSession = {
    isNew,
    hasChanges() {
      const curTitle = titleInput.value.trim();
      if (isNew) return Boolean(curTitle);
      return curTitle !== initialPkgTitle.trim();
    },
    save: commitPackageSave
  };

  saveBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    commitPackageSave();
  });

  deleteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const targetName = titleInput.value.trim() || item.title || "このパッケージ";
    openActionConfirmModal({
      kicker: "削除の確認",
      title: "削除しますか？",
      sub: `「${targetName}」を削除します。この操作は取り消せません。`,
      cancelText: "キャンセル",
      okText: "削除する",
      isDanger: true,
      onOk: executePackageDelete
    });
  });

  renderPackageStack();
  card.appendChild(form);
}

function openCardDetail(cardIdx) {
  if (isTransitioning || isDetailOpen || isMenuOpen || isSendingStep1) return;
  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const card = cardElements[cardIdx];
  if (!card) return;

  isTransitioning = true;
  isDetailOpen = true;
  isDetailEditing = false;
  expandedCardIndex = cardIdx;

  if (snapAnimId) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  velocity = 0;

  const tappedRel = wrapSlot((cardIdx - 1) + Math.round(currentPos), total);
  currentPos = Math.round(currentPos) - tappedRel;
  modes[currentModeIndex].savedPos = currentPos;
  lastDetent = Math.round(currentPos);

  buildCardDetailForm(card, cardIdx);

  playClickTick(1280);
  phoneFrame.classList.add("detail-open");
  bottomSwipeZone.classList.add("hidden");
  card.classList.add("is-expanded");

  const maxSpread = currentModeIndex === 0 ? 1.0 : 0.31;
  const dur = 360;
  const startTime = performance.now();

  function animateOpen(now) {
    const rawT = Math.min(1, (now - startTime) / dur);
    const easeOut = 1 - Math.pow(1 - rawT, 3);

    renderExpandedInterpolated(card, cardIdx, easeOut, mode);

    const currentSpread = maxSpread * easeOut;
    cardElements.forEach((otherCard, i) => {
      if (i === cardIdx) return;
      renderSingleCard(otherCard, i, total, currentPos, 1, mode, currentSpread);
    });

    if (rawT < 1) {
      requestAnimationFrame(animateOpen);
    } else {
      renderExpandedInterpolated(card, cardIdx, 1, mode);
      detailBackdrop.classList.add("active");
      card.classList.add("form-ready");
      isTransitioning = false;
    }
  }

  requestAnimationFrame(animateOpen);
}

function closeCardDetail(fromOffsetY = 0, onClosedCallback = null) {
  if (!isDetailOpen || isTransitioning) return;
  isTransitioning = true;
  isDetailSwiping = false;
  activeDetailSession = null;

  if (document.activeElement && typeof document.activeElement.blur === "function") {
    document.activeElement.blur();
  }

  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const cardIdx = expandedCardIndex;
  const card = cardElements[cardIdx];

  playClickTick(920);
  detailBackdrop.classList.remove("active");
  phoneFrame.classList.remove("detail-open");
  card.classList.remove("form-ready");
  card.classList.remove("is-expanded");

  const maxSpread = currentModeIndex === 0 ? 1.0 : 0.31;
  const dur = 320;
  const startTime = performance.now();

  function animateClose(now) {
    const rawT = Math.min(1, (now - startTime) / dur);
    const easeOut = 1 - Math.pow(1 - rawT, 3);

    const currentOffset = fromOffsetY * (1 - easeOut);
    renderExpandedInterpolated(card, cardIdx, 1 - easeOut, mode, currentOffset);

    const currentSpread = maxSpread * (1 - easeOut);
    cardElements.forEach((otherCard, i) => {
      if (i === cardIdx) return;
      renderSingleCard(otherCard, i, total, currentPos, 1, mode, currentSpread);
    });

    if (rawT < 1) {
      requestAnimationFrame(animateClose);
    } else {
      const form = card.querySelector(".card-detail-form");
      if (form) form.remove();
      clearCardLayoutStyles(card);
      expandedCardIndex = -1;
      isDetailOpen = false;
      isDetailEditing = false;
      bottomSwipeZone.classList.remove("hidden");
      renderAllCards(1);
      isTransitioning = false;
      if (typeof onClosedCallback === "function") {
        onClosedCallback();
      }
    }
  }

  requestAnimationFrame(animateClose);
}

function requestCloseDetailWithGuard(fromOffsetY = 0) {
  if (!isDetailOpen || isTransitioning) return;

  if (activeDetailSession && activeDetailSession.hasChanges()) {
    const session = activeDetailSession;
    const card = cardElements[expandedCardIndex];
    if (card) {
      renderExpandedInterpolated(card, expandedCardIndex, 1, modes[currentModeIndex], 0);
    }

    openActionConfirmModal({
      kicker: session.isNew ? "新規追加" : "編集内容の確認",
      title: "保存しますか？",
      sub: "入力中の内容がまだ保存されていません。",
      cancelText: "保存しない",
      okText: "保存する",
      isDanger: false,
      onOk: () => {
        session.save();
      },
      onCancel: () => {
        closeCardDetail(0);
      }
    });
    return;
  }

  closeCardDetail(fromOffsetY);
}

let detailPointerId = null;

detailBackdrop.addEventListener("pointerdown", (e) => {
  if (detailPointerId !== null) return;
  if (!isDetailOpen || isTransitioning) return;
  const card = cardElements[expandedCardIndex];
  if (!card) return;

  if (e.target.closest("input, textarea, button, label")) {
    return;
  }

  const rect = card.getBoundingClientRect();
  const isInsideCard =
    e.clientX >= rect.left &&
    e.clientX <= rect.right &&
    e.clientY >= rect.top &&
    e.clientY <= rect.bottom;

  if (!isInsideCard) {
    requestCloseDetailWithGuard(0);
    return;
  }

  if (isDetailEditing) return;

  detailPointerId = e.pointerId;
  isDetailSwiping = true;
  detailSwipeStartX = e.clientX;
  detailSwipeStartY = e.clientY;
  detailSwipeDeltaY = 0;
  detailBackdrop.setPointerCapture(e.pointerId);
});

detailBackdrop.addEventListener("pointermove", (e) => {
  if (e.pointerId !== detailPointerId) return;
  if (!isDetailSwiping || !isDetailOpen || isTransitioning) return;
  const dx = e.clientX - detailSwipeStartX;
  const dy = e.clientY - detailSwipeStartY;
  detailSwipeDeltaY = dy;

  const downPull = Math.max(0, dy);
  if (downPull > 0 && Math.abs(dy) >= Math.abs(dx) * 0.8) {
    const card = cardElements[expandedCardIndex];
    if (card) {
      const followY = Math.min(72, downPull * 0.55);
      renderExpandedInterpolated(card, expandedCardIndex, 1, modes[currentModeIndex], followY);
    }
  }
});

function handleDetailSwipeEnd(e) {
  if (e.pointerId !== detailPointerId) return;
  detailPointerId = null;
  if (!isDetailSwiping) return;
  isDetailSwiping = false;
  if (detailBackdrop.hasPointerCapture(e.pointerId)) {
    detailBackdrop.releasePointerCapture(e.pointerId);
  }

  if (detailSwipeDeltaY >= 45) {
    const currentFollowY = Math.min(72, Math.max(0, detailSwipeDeltaY) * 0.55);
    requestCloseDetailWithGuard(currentFollowY);
  } else {
    const card = cardElements[expandedCardIndex];
    if (card) {
      renderExpandedInterpolated(card, expandedCardIndex, 1, modes[currentModeIndex], 0);
    }
  }
}

detailBackdrop.addEventListener("pointerup", handleDetailSwipeEnd);
detailBackdrop.addEventListener("pointercancel", handleDetailSwipeEnd);

// ==========================================
// ステップ1：どこまで引っ張っても、一度画面の一番下へ降りて「！」のままピタッと着地
// ==========================================
function dropAndLandAtBottom(heroIdx) {
  isTransitioning = true;
  isSendingStep1 = true;

  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const snappedPos = Math.round(currentPos);
  currentPos = snappedPos;

  phoneFrame.classList.add("sending-step1");
  bottomSwipeZone.classList.add("hidden");
  bottomCircle.classList.add("pulling");

  const heroCard = cardElements[heroIdx];
  const startProgress = pullProgress;
  const startLiftY = liftOffsetY;
  const startOthersDeploy = Math.max(0, 1 - startProgress * 0.85);

  const travelDistance = Math.abs(TARGET_LANDED_LIFT_Y - startLiftY);
  const dropDur = Math.min(460, Math.max(320, 280 + travelDistance * 0.35));
  const startTime = performance.now();
  let playedLandTick = false;

  function easeLand(t) {
    const c1 = 0.85;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function animateDrop(now) {
    const rawT = Math.min(1, (now - startTime) / dropDur);

    const mergeT = Math.min(1, rawT * 2.2);
    const currentP = startProgress + (1 - startProgress) * (1 - Math.pow(1 - mergeT, 2));

    const eased = easeLand(rawT);
    const currentLift = startLiftY + (TARGET_LANDED_LIFT_Y - startLiftY) * eased;

    renderExclamationPose(heroCard, currentP, currentLift, mode);

    const othersT = Math.min(1, rawT * 1.8);
    const currentOthersDeploy = startOthersDeploy * (1 - othersT);
    cardElements.forEach((card, i) => {
      if (i === heroIdx) return;
      renderSingleCard(card, i, total, snappedPos, currentOthersDeploy, mode);
    });

    if (!playedLandTick && rawT >= 0.78) {
      playedLandTick = true;
      playClickTick(1380);
    }

    if (rawT < 1) {
      requestAnimationFrame(animateDrop);
    } else {
      pullProgress = 1;
      liftOffsetY = TARGET_LANDED_LIFT_Y;
      currentExcLiftY = TARGET_LANDED_LIFT_Y;
      clearPullCircleInlineStyles();
      bottomCircle.classList.remove("pulling");
      bottomCircle.classList.add("attached");
      exclamationHitZone.classList.add("active");
      isTransitioning = false;
    }
  }

  requestAnimationFrame(animateDrop);
}

// 「！」周辺を下スワイプしたときに元のダイヤル画面へ戻る
function resetFromSendingStep1() {
  if (!isSendingStep1 || isTransitioning) return;
  isTransitioning = true;
  isSendingStep1 = false;

  phoneFrame.classList.remove("sending-step1");
  bottomSwipeZone.classList.remove("hidden");
  exclamationHitZone.classList.remove("active");
  playClickTick(920);

  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const heroCard = cardElements[activeCenterIndex];

  const startLiftY = currentExcLiftY;
  if (heroCard) {
    renderExclamationPose(heroCard, 1, startLiftY, mode);
  }
  bottomCircle.classList.remove("attached", "open");
  bottomCircle.classList.add("pulling");

  const resetDur = 340;
  const startTime = performance.now();

  function animateReset(now) {
    const rawT = Math.min(1, (now - startTime) / resetDur);
    const easeOut = 1 - Math.pow(1 - rawT, 3);

    const currentLift = startLiftY * (1 - easeOut);
    const currentP = 1 - easeOut;

    if (heroCard) {
      renderExclamationPose(heroCard, currentP, currentLift, mode);
    }

    cardElements.forEach((card, i) => {
      if (i === activeCenterIndex) return;
      renderSingleCard(card, i, total, currentPos, easeOut, mode);
    });

    if (rawT < 1) {
      requestAnimationFrame(animateReset);
    } else {
      clearPullCircleInlineStyles();
      bottomCircle.classList.remove("pulling");
      resetHeroCardBorder(heroCard);
      activeCenterIndex = -1;
      pullProgress = 0;
      liftOffsetY = 0;
      currentExcLiftY = TARGET_LANDED_LIFT_Y;
      renderAllCards(1);
      isTransitioning = false;
    }
  }

  requestAnimationFrame(animateReset);
}

// ==========================================
// 着地後の「！」周辺エリアの下スワイプ操作
// ==========================================
let excPointerId = null;

exclamationHitZone.addEventListener("pointerdown", (e) => {
  if (excPointerId !== null) return;
  if (!isSendingStep1 || isTransitioning) return;
  excPointerId = e.pointerId;
  isExclamationSwiping = true;
  excStartY = e.clientY;
  excDeltaY = 0;
  currentExcLiftY = TARGET_LANDED_LIFT_Y;

  const heroCard = cardElements[activeCenterIndex];
  if (heroCard) {
    renderExclamationPose(heroCard, 1, currentExcLiftY, modes[currentModeIndex]);
  }
  bottomCircle.classList.remove("attached");
  bottomCircle.classList.add("pulling");
  exclamationHitZone.setPointerCapture(e.pointerId);
});

exclamationHitZone.addEventListener("pointermove", (e) => {
  if (e.pointerId !== excPointerId) return;
  if (!isExclamationSwiping || !isSendingStep1 || isTransitioning) return;
  excDeltaY = e.clientY - excStartY;
  const downPull = Math.max(0, excDeltaY);
  const heroCard = cardElements[activeCenterIndex];
  if (heroCard) {
    const dragFollow = Math.min(28, downPull * 0.45);
    currentExcLiftY = TARGET_LANDED_LIFT_Y + dragFollow;
    renderExclamationPose(heroCard, 1, currentExcLiftY, modes[currentModeIndex]);
  }
});

function handleExclamationSwipeEnd(e) {
  if (e.pointerId !== excPointerId) return;
  excPointerId = null;
  if (!isExclamationSwiping) return;
  isExclamationSwiping = false;
  if (exclamationHitZone.hasPointerCapture(e.pointerId)) {
    exclamationHitZone.releasePointerCapture(e.pointerId);
  }

  if (excDeltaY >= 35) {
    resetFromSendingStep1();
  } else {
    currentExcLiftY = TARGET_LANDED_LIFT_Y;
    clearPullCircleInlineStyles();
    bottomCircle.classList.remove("pulling");
    bottomCircle.classList.add("attached");
    const heroCard = cardElements[activeCenterIndex];
    if (heroCard) {
      heroCard.classList.add("hero-resetting");
      renderExclamationPose(heroCard, 1, TARGET_LANDED_LIFT_Y, modes[currentModeIndex]);
      setTimeout(() => heroCard.classList.remove("hero-resetting"), 350);
    }

    // スワイプせずに丸をタップした場合 → 仮置きの同時押し通信を開始
    if (Math.abs(excDeltaY) < 12 && typeof startMockPeerHandshake === "function") {
      startMockPeerHandshake();
    }
  }
}

exclamationHitZone.addEventListener("pointerup", handleExclamationSwipeEnd);
exclamationHitZone.addEventListener("pointercancel", handleExclamationSwipeEnd);

function springBackPulledCard() {
  isTransitioning = true;
  bottomCircle.classList.remove("pulling");
  clearPullCircleInlineStyles();

  const startProgress = pullProgress;
  const startOthersDeploy = Math.max(0, 1 - startProgress * 0.85);
  const heroCard = cardElements[activeCenterIndex];
  const dur = 260;
  const startTime = performance.now();

  function step(now) {
    const t = Math.min(1, (now - startTime) / dur);
    const easeOut = 1 - Math.pow(1 - t, 3);
    pullProgress = startProgress * (1 - easeOut);
    liftOffsetY = 0;
    const othersDeploy = startOthersDeploy + (1 - startOthersDeploy) * easeOut;
    renderAllCards(1, othersDeploy);

    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      resetHeroCardBorder(heroCard);
      pullProgress = 0;
      liftOffsetY = 0;
      activeCenterIndex = -1;
      renderAllCards(1);
      isTransitioning = false;
    }
  }

  requestAnimationFrame(step);
}

// ==========================================
// メニューの開閉制御
// ==========================================
function openMenu() {
  if (isMenuOpen || isTransitioning || isSendingStep1 || isDetailOpen) return;
  isMenuOpen = true;
  if (snapAnimId) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  velocity = 0;
  playClickTick(1220);

  phoneFrame.classList.add("menu-open");
  bottomCircle.classList.add("open");
  bottomSwipeZone.classList.add("hidden");
}

function closeMenu() {
  if (!isMenuOpen) return;
  isMenuOpen = false;
  playClickTick(860);

  phoneFrame.classList.remove("menu-open");
  bottomCircle.classList.remove("open");
  bottomSwipeZone.classList.remove("hidden");
}

if (domeCloseHint) {
  let hintDownY = 0;
  domeCloseHint.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    hintDownY = e.clientY;
  });
  domeCloseHint.addEventListener("pointerup", (e) => {
    e.stopPropagation();
    // 下スワイプ（40px以上）ならドーム全体を閉じる
    if (e.clientY - hintDownY > 40) {
      closeMenu();
      return;
    }
    // タップ操作：サブ画面（履歴・設定）ならメニュー一覧へ戻る、トップなら閉じる
    if (bottomCircle.classList.contains("is-subview")) {
      playClickTick(940);
      switchDomeView("dome-menu-main");
    } else {
      closeMenu();
    }
  });
}

let menuStartY = 0;
bottomCircle.addEventListener("pointerdown", (e) => {
  if (!isMenuOpen) return;
  menuStartY = e.clientY;
});

bottomCircle.addEventListener("pointerup", (e) => {
  if (!isMenuOpen) return;
  const deltaY = e.clientY - menuStartY;
  if (deltaY > 40) {
    closeMenu();
  }
});

// ==========================================
// ダイヤルの回転操作 & 中央カードの上引っ張り & 下スワイプ収納 & タップ展開操作
// ==========================================
let pointerDownTargetCard = null;
let dialPointerId = null;
let isEmptySpaceMode = false;
let emptyPullProgress = 0;

// 下スワイプ中の「もちっとしたウェーブ収納」描画（タイトルはその場でフェードアウト）
function renderHomeMochiRetract(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const mode = modes[currentModeIndex];
  const total = cardElements.length;

  cardElements.forEach((card, i) => {
    const rel = wrapSlot((i - 1) + currentPos, total);
    const delayNorm = Math.min(0.24, Math.abs(rel) * 0.075);
    const localP = Math.max(0, Math.min(1, (p - delayNorm) / (1 - delayNorm)));

    const c1 = 0.85;
    const c3 = c1 + 1;
    const easeInBack = c3 * localP * localP * localP - c1 * localP * localP;
    const deploy = 1 - easeInBack;

    renderSingleCard(card, i, total, currentPos, deploy, mode);
  });

  if (centerTitle) {
    centerTitle.style.opacity = String(Math.max(0, 1 - p * 1.4));
  }
}

dialStage.addEventListener("dragstart", (e) => e.preventDefault());

dialStage.addEventListener("pointerdown", (e) => {
  // すでに1本目の指で操作中なら、2本目以降の指は無視する
  if (dialPointerId !== null) return;
  if (isTransitioning || isSendingStep1 || isSendingStep2 || isDetailOpen) return;
  if (isMenuOpen) {
    closeMenu();
    return;
  }
  if (snapAnimId) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }

  dialPointerId = e.pointerId;
  pointerDownTargetCard = e.target.closest(".card-item");
  dragAxis = null;
  startX = e.clientX;
  startY = e.clientY;
  startPos = currentPos;
  pullProgress = 0;
  emptyPullProgress = 0;
  liftOffsetY = 0;
  lastMoveX = e.clientX;
  lastMoveTime = performance.now();
  velocity = 0;
  dialStage.setPointerCapture(e.pointerId);
});

dialStage.addEventListener("pointermove", (e) => {
  if (e.pointerId !== dialPointerId) return;
  if (isTransitioning || isMenuOpen || isSendingStep1 || isSendingStep2 || isDetailOpen) return;

  const deltaX = e.clientX - startX;
  const deltaY = e.clientY - startY;

  if (isEmptySpaceMode) {
    if (!dragAxis) {
      if (Math.hypot(deltaX, deltaY) < 8) return;
      if (deltaY < -Math.abs(deltaX) * 1.15) {
        dragAxis = "empty-return-up";
      }
    }
    return;
  }

  if (!dragAxis) {
    if (Math.hypot(deltaX, deltaY) < 8) return;

    const centerIdx = getCenterCardIndex();
    const centerItem = modes[currentModeIndex].displayItems[centerIdx];
    const isStoppedAtCenter = Math.abs(currentPos - Math.round(currentPos)) < 0.15;

    if (deltaY < -Math.abs(deltaX) * 1.15 && isStoppedAtCenter && centerItem && centerItem.label !== "+") {
      dragAxis = "vertical";
      activeCenterIndex = centerIdx;
      currentPos = Math.round(currentPos);
      bottomCircle.classList.add("pulling");
    } else if (deltaY > Math.abs(deltaX) * 1.15) {
      dragAxis = "vertical-down";
      const snapped = Math.round(currentPos);
      currentPos = snapped;
      modes[currentModeIndex].savedPos = snapped;
      lastDetent = snapped;
      bottomSwipeZone.classList.add("hidden");
    } else {
      dragAxis = "horizontal";
    }
  }

  if (dragAxis === "vertical") {
    const rawUp = Math.max(0, -deltaY);

    if (rawUp <= PULL_THRESHOLD) {
      pullProgress = rawUp / PULL_THRESHOLD;
      liftOffsetY = 0;
    } else {
      pullProgress = 1;
      const extraUp = rawUp - PULL_THRESHOLD;
      const maxLift = Math.max(260, phoneFrame.clientHeight - 390);
      liftOffsetY = -Math.min(maxLift, extraUp * 0.92);
    }

    const othersDeploy = Math.max(0, 1 - pullProgress * 0.85);
    renderAllCards(1, othersDeploy);
    return;
  }

  if (dragAxis === "vertical-down") {
    const rawDown = Math.max(0, deltaY);
    emptyPullProgress = Math.min(1, rawDown / (PULL_THRESHOLD * 1.1));
    renderHomeMochiRetract(emptyPullProgress);
    return;
  }

  const now = performance.now();
  const slotWidth = modes[currentModeIndex].slotWidth;
  const dt = now - lastMoveTime;
  if (dt > 0) {
    const stepDelta = (e.clientX - lastMoveX) / slotWidth;
    const instantVel = (stepDelta / dt) * 16.67;
    velocity = velocity * 0.35 + instantVel * 0.65;
  }
  lastMoveX = e.clientX;
  lastMoveTime = now;

  const rawPos = startPos + deltaX / slotWidth;
  const nearest = Math.round(rawPos);
  const offset = rawPos - nearest;
  const detentedPos = nearest + offset * 0.78;
  updateWheel(detentedPos);
});

// 指定した位置へ滑らかにスナップ移動（左右カードタップ用）
function snapToTargetPos(targetPos) {
  if (snapAnimId) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  velocity = 0;

  function step() {
    const diff = targetPos - currentPos;
    if (Math.abs(diff) < 0.005) {
      updateWheel(targetPos);
      snapAnimId = null;
      return;
    }
    updateWheel(currentPos + diff * 0.24);
    snapAnimId = requestAnimationFrame(step);
  }

  snapAnimId = requestAnimationFrame(step);
}

function handleStagePointerEnd(e) {
  if (e.pointerId !== dialPointerId) return;
  dialPointerId = null;

  if (e && e.pointerId !== undefined && dialStage.hasPointerCapture(e.pointerId)) {
    dialStage.releasePointerCapture(e.pointerId);
  }
  const tappedCard = pointerDownTargetCard;
  pointerDownTargetCard = null;
  const deltaY = e.clientY - startY;
  startX = 0;
  startY = 0;

  if (isEmptySpaceMode) {
    const finishedEmptyAxis = dragAxis;
    dragAxis = null;
    if (finishedEmptyAxis === "empty-return-up" && deltaY <= -45) {
      returnFromEmptySpaceToHome();
    }
    return;
  }

  if (dragAxis === "vertical") {
    dragAxis = null;
    if (pullProgress >= 0.85) {
      dropAndLandAtBottom(activeCenterIndex);
    } else {
      springBackPulledCard();
    }
    return;
  }

  if (dragAxis === "vertical-down") {
    dragAxis = null;
    if (emptyPullProgress >= 0.72) {
      completePullDownToEmptySpace();
    } else {
      cancelPullDownToHome();
    }
    return;
  }

  if (dragAxis === "horizontal") {
    dragAxis = null;
    if (performance.now() - lastMoveTime > 65) {
      velocity = 0;
    }
    startInertiaAndSnap();
    return;
  }

  if (tappedCard) {
    const cardIdx = Number(tappedCard.dataset.index);
    const total = cardElements.length;
    const snappedPos = Math.round(currentPos);
    const tappedRel = Math.round(wrapSlot((cardIdx - 1) + snappedPos, total));

    if (tappedRel !== 0) {
      snapToTargetPos(snappedPos - tappedRel);
    } else {
      const item = modes[currentModeIndex].displayItems[cardIdx];
      if (item) {
        openCardDetail(cardIdx);
      }
    }
  }
}

dialStage.addEventListener("pointerup", handleStagePointerEnd);
dialStage.addEventListener("pointercancel", handleStagePointerEnd);

// ==========================================
// じっくりウェーブ式モード切替
// ==========================================
function switchModeWithWave(nextModeIndex, direction) {
  if (isTransitioning || isMenuOpen || isSendingStep1 || isDetailOpen || nextModeIndex === currentModeIndex) return;
  isTransitioning = true;
  if (snapAnimId) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  velocity = 0;

  modeSwitchBtns.forEach((btn, idx) => {
    btn.classList.toggle("active", idx === nextModeIndex);
  });

  const oldMode = modes[currentModeIndex];
  const oldCards = [...cardElements];
  const oldPos = currentPos;
  const oldTotal = oldCards.length;

  const getWaveDelay = (rel) => {
    const normalized = direction === 1 ? (rel + 2) : (2 - rel);
    return Math.max(0, normalized) * 95;
  };

  const oldDelays = oldCards.map((_, i) => getWaveDelay(wrapSlot((i - 1) + oldPos, oldTotal)));
  const retractDur = 280;
  const maxOldDelay = Math.max(...oldDelays);
  const phase1End = maxOldDelay + retractDur;

  playClickTick(1050);
  setTimeout(() => playClickTick(900), 140);
  setTimeout(() => playClickTick(760), 280);

  const startTime = performance.now();

  function animateRetractPhase(now) {
    const elapsed = now - startTime;

    oldCards.forEach((card, i) => {
      const localT = (elapsed - oldDelays[i]) / retractDur;
      if (localT <= 0) {
        renderSingleCard(card, i, oldTotal, oldPos, 1, oldMode);
      } else if (localT >= 1) {
        renderSingleCard(card, i, oldTotal, oldPos, 0, oldMode);
      } else {
        const easeInCubic = localT * localT * localT;
        renderSingleCard(card, i, oldTotal, oldPos, 1 - easeInCubic, oldMode);
      }
    });

    if (elapsed < phase1End) {
      requestAnimationFrame(animateRetractPhase);
    } else {
      oldCards.forEach((card) => card.remove());

      currentModeIndex = nextModeIndex;
      const newMode = modes[currentModeIndex];
      currentPos = newMode.savedPos;
      lastDetent = Math.round(currentPos);
      buildWheelCards(currentModeIndex);
      updateCenterTitle(true);
      renderAllCards(0);

      setTimeout(() => {
        startExpandPhase();
      }, 90);
    }
  }

  function startExpandPhase() {
    const newMode = modes[currentModeIndex];
    const newCards = cardElements;
    const newTotal = newCards.length;
    const newDelays = newCards.map((_, i) => getWaveDelay(wrapSlot((i - 1) + currentPos, newTotal)));
    const expandDur = 340;
    const maxNewDelay = Math.max(...newDelays);
    const phase2End = maxNewDelay + expandDur;

    playClickTick(880);
    setTimeout(() => playClickTick(1060), 140);
    setTimeout(() => playClickTick(1260), 280);

    const expandStartTime = performance.now();

    function animateExpandPhase(now) {
      const elapsed = now - expandStartTime;

      newCards.forEach((card, i) => {
        const localT = (elapsed - newDelays[i]) / expandDur;
        if (localT <= 0) {
          renderSingleCard(card, i, newTotal, currentPos, 0, newMode);
        } else if (localT >= 1) {
          renderSingleCard(card, i, newTotal, currentPos, 1, newMode);
        } else {
          const c1 = 1.25;
          const c3 = c1 + 1;
          const easeOutBack = 1 + c3 * Math.pow(localT - 1, 3) + c1 * Math.pow(localT - 1, 2);
          renderSingleCard(card, i, newTotal, currentPos, easeOutBack, newMode);
        }
      });

      if (elapsed < phase2End) {
        requestAnimationFrame(animateExpandPhase);
      } else {
        renderAllCards(1);
        isTransitioning = false;
      }
    }

    requestAnimationFrame(animateExpandPhase);
  }

  requestAnimationFrame(animateRetractPhase);
}

// 下部当たり判定のタップ・スワイプ検知
let zonePointerId = null;
let zoneStartX = 0;
let zoneStartY = 0;
let zoneDeltaX = 0;
let zoneDeltaY = 0;

bottomSwipeZone.addEventListener("pointerdown", (e) => {
  if (zonePointerId !== null) return;
  if (isTransitioning || isMenuOpen || isSendingStep1 || isDetailOpen) return;
  zonePointerId = e.pointerId;
  zoneStartX = e.clientX;
  zoneStartY = e.clientY;
  zoneDeltaX = 0;
  zoneDeltaY = 0;
  bottomSwipeZone.setPointerCapture(e.pointerId);
});

bottomSwipeZone.addEventListener("pointermove", (e) => {
  if (e.pointerId !== zonePointerId) return;
  if (isTransitioning || isMenuOpen || isSendingStep1 || isDetailOpen) return;
  zoneDeltaX = e.clientX - zoneStartX;
  zoneDeltaY = e.clientY - zoneStartY;
});

function handleZonePointerEnd(e) {
  if (e.pointerId !== zonePointerId) return;
  zonePointerId = null;
  if (bottomSwipeZone.hasPointerCapture(e.pointerId)) {
    bottomSwipeZone.releasePointerCapture(e.pointerId);
  }

  // 上へのフリック（24px以上上へスワイプ）でメニューを開く
  if (zoneDeltaY < -24 && Math.abs(zoneDeltaY) >= Math.abs(zoneDeltaX) * 0.8) {
    openMenu();
    return;
  }

  // タップ（移動距離が小さい場合）でもメニューを開く
  if (Math.hypot(zoneDeltaX, zoneDeltaY) < 12) {
    openMenu();
    return;
  }

  // 左右スワイプによるモード切替
  if (zoneDeltaX < -32 && currentModeIndex === 0) {
    switchModeWithWave(1, -1);
  } else if (zoneDeltaX > 32 && currentModeIndex === 1) {
    switchModeWithWave(0, 1);
  }
}

bottomSwipeZone.addEventListener("pointerup", handleZonePointerEnd);
bottomSwipeZone.addEventListener("pointercancel", handleZonePointerEnd);

modeSwitchBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (isMenuOpen || isSendingStep1 || isSendingStep2 || isDetailOpen || isTransitioning) return;
    const targetPage = Number(btn.dataset.page);
    if (targetPage === currentModeIndex) return;
    const direction = targetPage > currentModeIndex ? -1 : 1;
    switchModeWithWave(targetPage, direction);
  });
});

// 初期描画
buildWheelCards(1);
renderAllCards(1);
updateCenterTitle(true);

// ==========================================
// ドームメニュー内部の操作（サブビュー遷移 / 管理者権限 / 2×2カラー切替）
// ==========================================
let currentBase = "white";
let currentColor = "color";
let isAdminMode = false;

const domeMenuViews = document.querySelectorAll(".dome-menu-view");
const domeNavTargets = document.querySelectorAll("[data-menu-target]");
const adminToggleBtn = document.getElementById("admin-toggle-btn");
const adminStateBadge = document.getElementById("admin-state-badge");
const baseBtns = document.querySelectorAll("[data-base]");
const colorBtns = document.querySelectorAll("[data-color]");
const historyTabBtns = document.querySelectorAll("[data-history-tab]");

function switchDomeView(viewId) {
  const isSub = viewId !== "dome-menu-main";
  bottomCircle.classList.toggle("is-subview", isSub);
  domeMenuViews.forEach((v) => {
    v.classList.toggle("active", v.id === viewId);
  });
}

const _origCloseMenu = closeMenu;
closeMenu = function () {
  _origCloseMenu();
  setTimeout(() => {
    switchDomeView("dome-menu-main");
  }, 260);
};

domeNavTargets.forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const target = btn.dataset.menuTarget;
    playClickTick(1140);
    switchDomeView(`dome-view-${target}`);
  });
});

if (adminToggleBtn) {
  adminToggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    isAdminMode = !isAdminMode;
    adminToggleBtn.classList.toggle("is-active", isAdminMode);
    if (adminStateBadge) {
      adminStateBadge.textContent = isAdminMode ? "ON" : "OFF";
    }
    phoneFrame.classList.toggle("admin-mode", isAdminMode);
    playClickTick(isAdminMode ? 1280 : 900);
  });
}

// 左側グループ：ホワイト / ブラック
baseBtns.forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const base = btn.dataset.base;
    if (!base || base === currentBase) return;
    currentBase = base;

    baseBtns.forEach((b) => b.classList.toggle("active", b.dataset.base === base));
    phoneFrame.classList.toggle("theme-black", base === "black");
    playClickTick(1160);
  });
});

// 右側グループ：モノクロ / カラー
colorBtns.forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const color = btn.dataset.color;
    if (!color || color === currentColor) return;
    currentColor = color;

    colorBtns.forEach((b) => b.classList.toggle("active", b.dataset.color === color));
    phoneFrame.classList.toggle("is-colorful", color === "color");
    playClickTick(1220);
  });
});

historyTabBtns.forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    historyTabBtns.forEach((b) => b.classList.toggle("active", b === btn));
    playClickTick(1050);
  });
});

// ==========================================
// 仮置き：丸の同時押し通信 → 相手確認ポップアップ → 次の場面（回転＆送信）
// ==========================================
let isMockConnecting = false;
let isPeerConfirmOpen = false;
let mockConnectTimer = null;

const peerConfirmModal = document.getElementById("peer-confirm-modal");
const peerConfirmName = document.getElementById("peer-confirm-name");
const peerConfirmSub = document.getElementById("peer-confirm-sub");
const peerConfirmYesBtn = document.getElementById("peer-confirm-yes");
const peerConfirmNoBtn = document.getElementById("peer-confirm-no");
const sendCompleteToast = document.getElementById("send-complete-toast");

// ★ 将来、実際の通信・同時押し判定ができたらこの中身を差し替える
function startMockPeerHandshake() {
  if (!isSendingStep1 || isTransitioning || isMockConnecting || isPeerConfirmOpen) return;
  isMockConnecting = true;
  phoneFrame.classList.add("is-connecting");
  playClickTick(1260);

  // 0.55秒後に「通信成立（仮）」として相手確認ポップアップを表示
  mockConnectTimer = setTimeout(() => {
    isMockConnecting = false;
    phoneFrame.classList.remove("is-connecting");
    if (!isSendingStep1) return;
    openPeerConfirmModal({
      peerName: "相手端末 #02（仮）",
      peerNote: "合言葉・近接通信（仮置き）"
    });
  }, 550);
}

function openPeerConfirmModal(mockPeerData) {
  if (!peerConfirmModal) return;
  isPeerConfirmOpen = true;
  playClickTick(1340);

  const mode = modes[currentModeIndex];
  const item = mode.displayItems[activeCenterIndex];
  const itemTitle = item ? item.title : "データ";

  if (peerConfirmName) {
    peerConfirmName.textContent = mockPeerData.peerName || "相手ユーザー（仮）";
  }
  if (peerConfirmSub) {
    peerConfirmSub.textContent = `「${itemTitle}」をこの相手に送信しますか？`;
  }

  peerConfirmModal.classList.add("open");
  peerConfirmModal.setAttribute("aria-hidden", "false");
}

function closePeerConfirmModal() {
  if (!peerConfirmModal) return;
  isPeerConfirmOpen = false;
  peerConfirmModal.classList.remove("open");
  peerConfirmModal.setAttribute("aria-hidden", "true");
}

// 「いいえ」を押したとき：ポップアップを閉じてレーダー待機画面に戻る
if (peerConfirmNoBtn) {
  peerConfirmNoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    playClickTick(900);
    closePeerConfirmModal();
  });
}

// 「はい」を押したとき：ポップアップを閉じて次の場面（！が回転してiになり送信飛翔）へ移行
if (peerConfirmYesBtn) {
  peerConfirmYesBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    playClickTick(1420);
    closePeerConfirmModal();
    proceedToNextSendScene();
  });
}

// ==========================================
// 次の場面（ステップ2）：レーダーを消し、一拍おいて「！」が一緒にくるんと回転して「i」になる
// ==========================================
let isSendingStep2 = false;
let isLaunchingI = false;
let launchStartY = 0;
let launchDeltaY = 0;

// 「！」(angle=0) から「i」(angle=180) まで、棒と丸を1枚の剛体として厳密な同心円軌道で回転させる
function renderRotatedIPose(heroCard, angleDeg, extraFlyY = 0, mode = modes[currentModeIndex]) {
  const rad = (angleDeg * Math.PI) / 180;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);

  const scaleY = 0.7;
  const scaleX = mode.targetScaleX;

  const pivotFromBottom = 174;
  const rCircle = 105;
  const rBar = 34;

  // 1. 丸の厳密な円軌道
  const circleCenterX = -rCircle * sin;
  const circleCenterY = pivotFromBottom - rCircle * cos + extraFlyY;
  const circleBottom = circleCenterY - MERGED_CIRCLE_SIZE / 2;

  // 2. 棒の厳密な円軌道（時計回り angleDeg のとき、中心から底辺(50% 100%)へのベクトルは (-98*sin, -98*cos)）
  const barCenterX = rBar * sin;
  const barCenterY = pivotFromBottom + rBar * cos + extraFlyY;

  const barBaseX = barCenterX - 98 * sin;
  const barBaseY = barCenterY - 98 * cos;

  const cardTranslateX = barBaseX;
  const cardTranslateY = 76 - barBaseY;

  if (heroCard) {
    heroCard.style.zIndex = "20";
    heroCard.style.opacity = "1";
    heroCard.style.transformOrigin = "50% 100%";
    heroCard.style.transform = `translate(${cardTranslateX.toFixed(1)}px, ${cardTranslateY.toFixed(1)}px) rotate(${angleDeg.toFixed(1)}deg) scale(${scaleX}, ${scaleY})`;
  }
  if (bottomCircle) {
    bottomCircle.style.opacity = "1";
    bottomCircle.style.width = `${MERGED_CIRCLE_SIZE}px`;
    bottomCircle.style.height = `${MERGED_CIRCLE_SIZE}px`;
    bottomCircle.style.bottom = `${circleBottom.toFixed(1)}px`;
    bottomCircle.style.transform = `translateX(calc(-50% + ${circleCenterX.toFixed(1)}px))`;
  }
}

// 認証モーダルで「はい」を押した後：レーダーを消し、一拍おいて「！」が一緒にくるんと回転して「i」になる
function proceedToNextSendScene() {
  if (isSendingStep2) return;
  isTransitioning = true;
  isSendingStep1 = false;

  phoneFrame.classList.remove("sending-step1");
  phoneFrame.classList.add("sending-step2");
  exclamationHitZone.classList.remove("active");
  if (swipeUpCue) swipeUpCue.classList.remove("show");

  const mode = modes[currentModeIndex];
  const heroCard = cardElements[activeCenterIndex];

  // 1. レーダー波紋と発光（.attached）を消し、純粋な「！」（棒＋丸）だけにする
  clearPullCircleInlineStyles();
  bottomCircle.classList.remove("attached", "pulling");
  bottomCircle.classList.add("is-dot-only");

  // 着地状態の「！」（angle=0）を明示描画
  renderRotatedIPose(heroCard, 0, 0, mode);

  // 2. 一拍（450ms）置いてユーザーに「レーダーが消えて『！』だけになった状態」を見せてから回転開始
  setTimeout(() => {
    const rotateDur = 620;
    const startTime = performance.now();

    function animateRotateToI(now) {
      const rawT = Math.min(1, (now - startTime) / rotateDur);
      const ease = rawT < 0.5
        ? 4 * rawT * rawT * rawT
        : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
      const angle = 180 * ease;

      renderRotatedIPose(heroCard, angle, 0, mode);

      if (rawT < 1) {
        requestAnimationFrame(animateRotateToI);
      } else {
        renderRotatedIPose(heroCard, 180, 0, mode);
        playClickTick(1460);
        isSendingStep2 = true;
        isTransitioning = false;
        exclamationHitZone.classList.add("active", "is-step2");
        if (swipeUpCue) swipeUpCue.classList.add("show");
      }
    }

    requestAnimationFrame(animateRotateToI);
  }, 450);
}

// ==========================================
// ステップ2（「i」停止状態）：ユーザー自身が指で上スワイプして送り出す操作
// ==========================================
exclamationHitZone.addEventListener("pointerdown", (e) => {
  if (!isSendingStep2 || isTransitioning) return;
  isLaunchingI = true;
  launchStartY = e.clientY;
  launchDeltaY = 0;
  exclamationHitZone.setPointerCapture(e.pointerId);
});

exclamationHitZone.addEventListener("pointermove", (e) => {
  if (!isLaunchingI || !isSendingStep2 || isTransitioning) return;
  launchDeltaY = e.clientY - launchStartY;
  if (Math.abs(launchDeltaY) > 6 && swipeUpCue) {
    swipeUpCue.classList.remove("show");
  }
  const heroCard = cardElements[activeCenterIndex];

  if (launchDeltaY < 0) {
    // 指で上に押し上げた分だけ「i」が追従して持ち上がる
    const upDist = Math.min(260, -launchDeltaY * 0.95);
    renderRotatedIPose(heroCard, 180, upDist, modes[currentModeIndex]);
  } else {
    // 下に引いた場合は少しだけ抵抗しながら下がる（キャンセル予兆）
    const downDist = -Math.min(36, launchDeltaY * 0.45);
    renderRotatedIPose(heroCard, 180, downDist, modes[currentModeIndex]);
  }
});

function handleStep2PointerEnd(e) {
  if (!isLaunchingI) return;
  isLaunchingI = false;
  if (e && e.pointerId !== undefined && exclamationHitZone.hasPointerCapture(e.pointerId)) {
    exclamationHitZone.releasePointerCapture(e.pointerId);
  }

  const heroCard = cardElements[activeCenterIndex];
  const mode = modes[currentModeIndex];

  // 上へ 55px 以上スワイプしたら送り出し発射！
  if (launchDeltaY <= -55) {
    const currentUp = Math.min(260, -launchDeltaY * 0.95);
    launchIUpwardAndComplete(currentUp);
    return;
  }

  // 下へ 45px 以上スワイプしたら送信をキャンセルして元のダイヤルへ戻る
  if (launchDeltaY >= 45) {
    cancelFromSendingStep2();
    return;
  }

  // 途中で離した場合は「i」の定位置にバネのように戻る
  const startOffset = launchDeltaY < 0
    ? Math.min(260, -launchDeltaY * 0.95)
    : -Math.min(36, launchDeltaY * 0.45);
  const springDur = 240;
  const springStart = performance.now();

  function springBackI(now) {
    const t = Math.min(1, (now - springStart) / springDur);
    const easeOut = 1 - Math.pow(1 - t, 3);
    renderRotatedIPose(heroCard, 180, startOffset * (1 - easeOut), mode);
    if (t < 1) {
      requestAnimationFrame(springBackI);
    } else if (swipeUpCue && isSendingStep2) {
      swipeUpCue.classList.add("show");
    }
  }
  requestAnimationFrame(springBackI);
}

exclamationHitZone.addEventListener("pointerup", handleStep2PointerEnd);
exclamationHitZone.addEventListener("pointercancel", handleStep2PointerEnd);

// 指で上スワイプされた「i」を画面上部へ送り出し、一拍おいて「送信完了」を表示→消えてからホーム画面へ戻る
function launchIUpwardAndComplete(startUpY) {
  isTransitioning = true;
  isSendingStep2 = false;
  exclamationHitZone.classList.remove("active", "is-step2");
  if (swipeUpCue) swipeUpCue.classList.remove("show");
  phoneFrame.classList.add("is-launching");
  playClickTick(1520);

  const heroCard = cardElements[activeCenterIndex];
  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const launchDur = 420;
  const startTime = performance.now();

  function stepLaunch(now) {
    const rawT = Math.min(1, (now - startTime) / launchDur);
    const easeOut = 1 - Math.pow(1 - rawT, 2.4);
    const flyY = startUpY + (780 - startUpY) * easeOut;
    const fade = rawT < 0.55 ? 1 : Math.max(0, 1 - (rawT - 0.55) / 0.45);

    renderRotatedIPose(heroCard, 180, flyY, mode);
    if (heroCard) heroCard.style.opacity = String(fade);
    bottomCircle.style.opacity = String(fade);

    if (rawT < 1) {
      requestAnimationFrame(stepLaunch);
    } else {
      // 1. 「i」が消えきったあと、一拍（350ms）おいて「送信完了」を表示
      setTimeout(() => {
        if (sendCompleteToast) {
          sendCompleteToast.classList.add("show");
        }

        // 2. 1150ms 表示したあと、「送信完了」をフェードアウトさせる
        setTimeout(() => {
          if (sendCompleteToast) {
            sendCompleteToast.classList.remove("show");
          }

          // 3. 「送信完了」が完全に消えきったあと（360ms後）にホーム画面へ戻る
          setTimeout(() => {
            clearPullCircleInlineStyles();
            bottomCircle.style.opacity = "";
            bottomCircle.classList.remove("pulling", "is-dot-only");
            if (heroCard) {
              heroCard.style.opacity = "";
              heroCard.style.transformOrigin = "";
            }
            resetHeroCardBorder(heroCard);
            phoneFrame.classList.remove("sending-step2", "is-launching");
            bottomSwipeZone.classList.remove("hidden");

            activeCenterIndex = -1;
            pullProgress = 0;
            liftOffsetY = 0;
            currentExcLiftY = TARGET_LANDED_LIFT_Y;

            // カードを下からふわっと展開してホーム画面へ復帰
            const returnDur = 340;
            const returnStart = performance.now();
            function stepReturnHome(rNow) {
              const rt = Math.min(1, (rNow - returnStart) / returnDur);
              const rEase = 1 - Math.pow(1 - rt, 3);
              cardElements.forEach((card, i) => {
                renderSingleCard(card, i, total, currentPos, rEase, mode);
              });
              if (rt < 1) {
                requestAnimationFrame(stepReturnHome);
              } else {
                renderAllCards(1);
                isTransitioning = false;
              }
            }
            requestAnimationFrame(stepReturnHome);
          }, 360);
        }, 1150);
      }, 350);
    }
  }

  requestAnimationFrame(stepLaunch);
}

// ステップ2（「i」状態）から下スワイプでキャンセルして元のダイヤル画面へ戻る
function cancelFromSendingStep2() {
  isTransitioning = true;
  isSendingStep2 = false;
  exclamationHitZone.classList.remove("active", "is-step2");
  if (swipeUpCue) swipeUpCue.classList.remove("show");
  phoneFrame.classList.remove("sending-step2");
  bottomSwipeZone.classList.remove("hidden");
  playClickTick(920);

  const heroCard = cardElements[activeCenterIndex];
  const mode = modes[currentModeIndex];
  const total = cardElements.length;

  clearPullCircleInlineStyles();
  bottomCircle.classList.remove("is-dot-only");
  bottomCircle.classList.add("pulling");
  if (heroCard) {
    heroCard.style.transformOrigin = "50% 100%";
  }

  const dur = 340;
  const startTime = performance.now();

  function stepCancel(now) {
    const rawT = Math.min(1, (now - startTime) / dur);
    const easeOut = 1 - Math.pow(1 - rawT, 3);

    renderExclamationPose(heroCard, 1 - easeOut, TARGET_LANDED_LIFT_Y * (1 - easeOut), mode);
    cardElements.forEach((card, i) => {
      if (i === activeCenterIndex) return;
      renderSingleCard(card, i, total, currentPos, easeOut, mode);
    });

    if (rawT < 1) {
      requestAnimationFrame(stepCancel);
    } else {
      clearPullCircleInlineStyles();
      bottomCircle.classList.remove("pulling");
      resetHeroCardBorder(heroCard);
      activeCenterIndex = -1;
      pullProgress = 0;
      liftOffsetY = 0;
      currentExcLiftY = TARGET_LANDED_LIFT_Y;
      renderAllCards(1);
      isTransitioning = false;
    }
  }

  requestAnimationFrame(stepCancel);
}

// ==========================================
// 下スワイプ遷移：何もない空間への収納・キャンセル・復帰
// ==========================================
function completePullDownToEmptySpace() {
  isTransitioning = true;
  const startP = emptyPullProgress;
  const dur = 340;
  const startTime = performance.now();

  const receiveEmptyExc = document.getElementById("receive-empty-exclamation");
  if (receiveEmptyExc) {
    receiveEmptyExc.style.opacity = "0";
    receiveEmptyExc.style.transform = "translate(-50%, -620px)";
  }

  playClickTick(960);
  phoneFrame.classList.add("is-empty-space");

  // フェーズ1：下のカード群・タイトル・ドームがもちっと引っ込み、何もない空間になる
  function stepRetract(now) {
    const rawT = Math.min(1, (now - startTime) / dur);
    const easeOut = 1 - Math.pow(1 - rawT, 2.2);
    const curP = startP + (1 - startP) * easeOut;

    renderHomeMochiRetract(curP);

    if (rawT < 1) {
      requestAnimationFrame(stepRetract);
    } else {
      renderHomeMochiRetract(1);
      emptyPullProgress = 1;

      // フェーズ2：何もない空間になって一拍（360ms）おいてから、上から空の「！」が降ってくる
      setTimeout(() => {
        const dropDur = 480;
        const dropStart = performance.now();

        function stepDropExclamation(dNow) {
          const dt = Math.min(1, (dNow - dropStart) / dropDur);
          // 降りてきて最後にわずかに弾んで着地する easeOutBack
          const c1 = 1.15;
          const c3 = c1 + 1;
          const easeDrop = 1 + c3 * Math.pow(dt - 1, 3) + c1 * Math.pow(dt - 1, 2);

          const currentY = -620 * (1 - easeDrop);
          const opacity = Math.min(1, dt * 2.2);

          if (receiveEmptyExc) {
            receiveEmptyExc.style.opacity = String(opacity);
            receiveEmptyExc.style.transform = `translate(-50%, ${currentY.toFixed(1)}px)`;
          }

          if (dt < 1) {
            requestAnimationFrame(stepDropExclamation);
          } else {
            if (receiveEmptyExc) {
              receiveEmptyExc.style.opacity = "1";
              receiveEmptyExc.style.transform = "translate(-50%, 0px)";
            }
            playClickTick(1360);
            phoneFrame.classList.add("receiving-ready");
            isEmptySpaceMode = true;
            isTransitioning = false;
          }
        }

        requestAnimationFrame(stepDropExclamation);
      }, 360);
    }
  }

  requestAnimationFrame(stepRetract);
}

function cancelPullDownToHome() {
  isTransitioning = true;
  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const dur = 320;
  const startTime = performance.now();

  const delays = cardElements.map((_, i) => {
    const rel = wrapSlot((i - 1) + currentPos, total);
    return Math.max(0, rel + 2) * 45;
  });
  const totalDur = Math.max(...delays) + dur;

  function stepBack(now) {
    const elapsed = now - startTime;
    const globalT = Math.min(1, elapsed / totalDur);
    const easeOut = 1 - Math.pow(1 - globalT, 3);

    cardElements.forEach((card, i) => {
      const localT = (elapsed - delays[i]) / dur;
      if (localT <= 0) {
        renderSingleCard(card, i, total, currentPos, 0, mode);
      } else if (localT >= 1) {
        renderSingleCard(card, i, total, currentPos, 1, mode);
      } else {
        const c1 = 1.25;
        const c3 = c1 + 1;
        const easeOutBack = 1 + c3 * Math.pow(localT - 1, 3) + c1 * Math.pow(localT - 1, 2);
        renderSingleCard(card, i, total, currentPos, easeOutBack, mode);
      }
    });

    if (centerTitle) {
      centerTitle.style.opacity = String(easeOut);
    }

    if (elapsed < totalDur) {
      requestAnimationFrame(stepBack);
    } else {
      emptyPullProgress = 0;
      if (centerTitle) {
        centerTitle.style.opacity = "";
      }
      bottomSwipeZone.classList.remove("hidden");
      renderAllCards(1);
      isTransitioning = false;
    }
  }

  requestAnimationFrame(stepBack);
}

function returnFromEmptySpaceToHome() {
  isTransitioning = true;
  isEmptySpaceMode = false;
  phoneFrame.classList.remove("receiving-ready");
  playClickTick(1080);

  const receiveEmptyExc = document.getElementById("receive-empty-exclamation");
  const mode = modes[currentModeIndex];
  const total = cardElements.length;

  // 1. まず空の「！」が上空へスッと帰る
  const flyUpDur = 240;
  const flyStart = performance.now();

  function stepFlyUp(now) {
    const rawT = Math.min(1, (now - flyStart) / flyUpDur);
    const easeIn = rawT * rawT;
    const currentY = -620 * easeIn;

    if (receiveEmptyExc) {
      receiveEmptyExc.style.opacity = String(Math.max(0, 1 - rawT * 1.4));
      receiveEmptyExc.style.transform = `translate(-50%, ${currentY.toFixed(1)}px)`;
    }

    if (rawT < 1) {
      requestAnimationFrame(stepFlyUp);
    } else {
      if (receiveEmptyExc) {
        receiveEmptyExc.style.opacity = "0";
        receiveEmptyExc.style.transform = "translate(-50%, -620px)";
      }

      // 2. その後、下部ドームとカード群がもちっとホームへ戻る
      phoneFrame.classList.remove("is-empty-space");

      const expandDur = 340;
      const delays = cardElements.map((_, i) => {
        const rel = wrapSlot((i - 1) + currentPos, total);
        return Math.max(0, rel + 2) * 55;
      });
      const totalDur = Math.max(...delays) + expandDur;
      const startTime = performance.now();

      function stepMochiReturn(eNow) {
        const elapsed = eNow - startTime;
        const globalT = Math.min(1, elapsed / totalDur);
        const easeOut = 1 - Math.pow(1 - globalT, 3);

        cardElements.forEach((card, i) => {
          const localT = (elapsed - delays[i]) / expandDur;
          if (localT <= 0) {
            renderSingleCard(card, i, total, currentPos, 0, mode);
          } else if (localT >= 1) {
            renderSingleCard(card, i, total, currentPos, 1, mode);
          } else {
            const c1 = 1.25;
            const c3 = c1 + 1;
            const easeOutBack = 1 + c3 * Math.pow(localT - 1, 3) + c1 * Math.pow(localT - 1, 2);
            renderSingleCard(card, i, total, currentPos, easeOutBack, mode);
          }
        });

        if (centerTitle) {
          centerTitle.style.opacity = String(easeOut);
        }

        if (elapsed < totalDur) {
          requestAnimationFrame(stepMochiReturn);
        } else {
          emptyPullProgress = 0;
          if (centerTitle) {
            centerTitle.style.opacity = "";
          }
          bottomSwipeZone.classList.remove("hidden");
          renderAllCards(1);
          isTransitioning = false;
        }
      }

      requestAnimationFrame(stepMochiReturn);
    }
  }

  requestAnimationFrame(stepFlyUp);
}

// ==========================================
// 汎用演出：一色の「！」が降ってきて着地 → 「！」の上から色が抜けて空間を一色で満たす
// ==========================================
let isReceiveConnecting = false;
let isIncomingDropping = false;
let receiveConnectTimer = null;

const receiveEmptyExcEl = document.getElementById("receive-empty-exclamation");
const receiveExcDotEl = receiveEmptyExcEl ? receiveEmptyExcEl.querySelector(".receive-exc-dot") : null;
const receiveColoredExcEl = document.getElementById("receive-colored-exclamation");
const receiveDrainStage = document.getElementById("receive-drain-stage");
const receiveDrainSvg = document.getElementById("receive-drain-svg");
const drainLiquidRect = document.getElementById("drain-liquid-rect");
const drainOuterWavePath = document.getElementById("drain-outer-wave-path");
const drainInnerExcPath = document.getElementById("drain-inner-exc-path");

// SVGのviewBoxとマスク座標をphoneFrameの実寸に1:1で同期させる
function syncDrainSvgToColoredExclamation(color = "#1d9bf0") {
  if (!receiveColoredExcEl || !receiveDrainSvg) {
    return { w: 390, h: 844, topY: 532, bottomY: 800 };
  }
  const frameRect = phoneFrame.getBoundingClientRect();
  const fw = Math.round(frameRect.width);
  const fh = Math.round(frameRect.height);

  receiveDrainSvg.setAttribute("viewBox", `0 0 ${fw} ${fh}`);
  if (drainLiquidRect) {
    drainLiquidRect.setAttribute("width", String(fw));
    drainLiquidRect.setAttribute("height", String(fh));
    drainLiquidRect.setAttribute("fill", color);
  }

  const barEl = receiveColoredExcEl.querySelector(".receive-colored-bar");
  const dotEl = receiveColoredExcEl.querySelector(".receive-colored-dot");
  if (!barEl || !dotEl) {
    return { w: fw, h: fh, topY: 532, bottomY: 800 };
  }

  const barRect = barEl.getBoundingClientRect();
  const dotRect = dotEl.getBoundingClientRect();

  const bx = barRect.left - frameRect.left;
  const by = barRect.top - frameRect.top;
  const bw = barRect.width;
  const bh = barRect.height;

  const dcx = dotRect.left - frameRect.left + dotRect.width / 2;
  const dcy = dotRect.top - frameRect.top + dotRect.height / 2;
  const dr = dotRect.width / 2;

  ["drain-colored-bar-base", "drain-mask-bar-hole"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.setAttribute("x", bx.toFixed(1));
      el.setAttribute("y", by.toFixed(1));
      el.setAttribute("width", bw.toFixed(1));
      el.setAttribute("height", bh.toFixed(1));
      if (id === "drain-colored-bar-base") el.setAttribute("fill", color);
    }
  });

  ["drain-colored-dot-base", "drain-mask-dot-hole"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.setAttribute("cx", dcx.toFixed(1));
      el.setAttribute("cy", dcy.toFixed(1));
      el.setAttribute("r", dr.toFixed(1));
      if (id === "drain-colored-dot-base") el.setAttribute("fill", color);
    }
  });

  return { w: fw, h: fh, topY: by, bottomY: dcy + dr };
}

/**
 * 着地した「！」の上から色が抜けて透明になり、抜けた液体が下から波打ちながら空間を満たす演出
 */
function playExclamationDrainIntoSpace(color = "#1d9bf0", onComplete = null) {
  const remainingExcPath = document.getElementById("drain-remaining-exc-path");
  if (!receiveDrainStage || !drainOuterWavePath || !remainingExcPath) return;
  isTransitioning = true;

  const m = syncDrainSvgToColoredExclamation(color);
  receiveDrainStage.classList.add("active");

  if (receiveColoredExcEl) {
    receiveColoredExcEl.style.opacity = "0";
  }

  const bottomLimit = m.h + 40;
  drainOuterWavePath.setAttribute("d", `M 0 ${bottomLimit} L ${m.w} ${bottomLimit} L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`);
  remainingExcPath.setAttribute("d", `M 0 ${(m.topY - 10).toFixed(1)} L ${m.w} ${(m.topY - 10).toFixed(1)} L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`);

  const dur = 3400;
  const startTime = performance.now();

  function stepDrain(now) {
    const rawT = Math.min(1, (now - startTime) / dur);
    const ease = rawT < 0.5
      ? 2 * rawT * rawT
      : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

    // 1. 「！」の中で「まだ色が残っている下半分」の範囲（上から下へ水位が下がっていく）
    // 外側の波よりも常に先行して抜けるようにし、下の丸だけが先に欠ける不自然さを防ぐ
    const drainProgress = Math.min(1, ease * 1.45);
    const drainY = m.topY + (m.bottomY + 15 - m.topY) * drainProgress;
    const innerAmp = 4.5 * Math.sin(drainProgress * Math.PI);
    const innerWobble = Math.sin(rawT * 6.5) * innerAmp;
    const midX = m.w / 2;
    const remD = `M 0 ${(drainY + innerWobble).toFixed(1)} Q ${midX.toFixed(1)} ${(drainY - innerWobble).toFixed(1)}, ${m.w} ${(drainY + innerWobble).toFixed(1)} L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`;
    remainingExcPath.setAttribute("d", remD);

    // 2. 抜けた液体が画面の底から大きく波打ちながら上昇して空間を埋める（↑）
    const outerY = (m.h + 25) - (m.h + 75) * ease;
    const waveEnv = Math.sin(rawT * Math.PI);
    const amp = 48 * waveEnv;
    const phase = rawT * 4.6;

    const y0 = outerY + Math.sin(phase) * amp;
    const y1 = outerY + Math.sin(phase + 1.85) * amp * 1.18;
    const y2 = outerY + Math.sin(phase + 3.65) * amp * 1.18;
    const y3 = outerY + Math.sin(phase + 5.4) * amp;

    const x1 = m.w * 0.33;
    const x2 = m.w * 0.66;
    const outerD = `M 0 ${y0.toFixed(1)} C ${x1.toFixed(1)} ${y1.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}, ${m.w} ${y3.toFixed(1)} L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`;
    drainOuterWavePath.setAttribute("d", outerD);

    if (rawT < 1) {
      requestAnimationFrame(stepDrain);
    } else {
      drainOuterWavePath.setAttribute("d", `M 0 -50 L ${m.w} -50 L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`);
      playClickTick(1580);
      isTransitioning = false;
      if (typeof onComplete === "function") onComplete();
    }
  }

  requestAnimationFrame(stepDrain);
}

/**
 * どこからでも呼び出せる共通「！」落下＆空間充満演出
 */
function playIncomingExclamationDrop(options = {}) {
  if (isIncomingDropping || !receiveColoredExcEl) return;
  isIncomingDropping = true;
  isTransitioning = true;

  const {
    color = "#1d9bf0",
    delay = 1050,
    duration = 720,
    caption = "",
    onLanded = null
  } = options;

  receiveColoredExcEl.style.transition = "";
  receiveColoredExcEl.style.bottom = "42px";
  receiveColoredExcEl.style.height = "270px";
  receiveColoredExcEl.style.width = "68px";
  receiveColoredExcEl.style.gap = "22.5px";
  receiveColoredExcEl.style.setProperty("--rec-piece-color", color);
  receiveColoredExcEl.style.transform = "translate(-50%, -620px)";
  receiveColoredExcEl.style.opacity = "0";

  if (caption && sendCompleteToast) {
    sendCompleteToast.textContent = caption;
    sendCompleteToast.classList.add("show");
  }

  setTimeout(() => {
    if (caption && sendCompleteToast) {
      sendCompleteToast.classList.remove("show");
      setTimeout(() => {
        sendCompleteToast.textContent = "送信完了";
      }, 300);
    }

    const startTime = performance.now();
    let playedLandTick = false;

    function easeLand(t) {
      const c1 = 0.85;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }

    function animateDrop(now) {
      const rawT = Math.min(1, (now - startTime) / duration);
      const eased = easeLand(rawT);
      const currentY = -620 * (1 - eased);
      const currentOpacity = Math.min(1, rawT * 2.6);

      receiveColoredExcEl.style.transform = `translate(-50%, ${currentY.toFixed(1)}px)`;
      receiveColoredExcEl.style.opacity = currentOpacity.toFixed(2);

      if (!playedLandTick && rawT >= 0.78) {
        playedLandTick = true;
        playClickTick(1380);
      }

      if (rawT < 1) {
        requestAnimationFrame(animateDrop);
      } else {
        receiveColoredExcEl.style.transform = "translate(-50%, 0px)";
        receiveColoredExcEl.style.opacity = "1";
        isIncomingDropping = false;
        isTransitioning = false;

        // 着地して一拍（320ms）おいたら、「！」から色が抜けて空間を一色で埋める
        setTimeout(() => {
          playExclamationDrainIntoSpace(color, onLanded);
        }, 320);
      }
    }

    requestAnimationFrame(animateDrop);
  }, delay);
}

// 着地・充満した演出を綺麗に消して初期位置へ戻す共通リセット関数
function resetIncomingExclamation(animate = true) {
  isIncomingDropping = false;
  if (receiveDrainStage) {
    receiveDrainStage.style.transition = animate ? "opacity 0.28s ease" : "";
    receiveDrainStage.style.opacity = "0";
    setTimeout(() => {
      receiveDrainStage.classList.remove("active");
      receiveDrainStage.style.transition = "";
      receiveDrainStage.style.opacity = "";
    }, animate ? 300 : 0);
  }
  if (!receiveColoredExcEl) return;
  if (animate) {
    receiveColoredExcEl.style.transition = "opacity 0.22s ease, transform 0.32s ease";
    receiveColoredExcEl.style.opacity = "0";
    receiveColoredExcEl.style.transform = "translate(-50%, 60px)";
    setTimeout(() => {
      receiveColoredExcEl.style.transition = "";
      receiveColoredExcEl.style.transform = "translate(-50%, -620px)";
    }, 340);
  } else {
    receiveColoredExcEl.style.transition = "";
    receiveColoredExcEl.style.opacity = "0";
    receiveColoredExcEl.style.transform = "translate(-50%, -620px)";
  }
}

// ==========================================
// 受信待機画面での呼び出し
// ==========================================
if (receiveExcDotEl) {
  receiveExcDotEl.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
  });

  receiveExcDotEl.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!isEmptySpaceMode || isTransitioning || isReceiveConnecting || isPeerConfirmOpen || isIncomingDropping) return;

    isReceiveConnecting = true;
    phoneFrame.classList.add("is-connecting");
    playClickTick(1260);

    receiveConnectTimer = setTimeout(() => {
      isReceiveConnecting = false;
      phoneFrame.classList.remove("is-connecting");
      if (!isEmptySpaceMode) return;

      isPeerConfirmOpen = true;
      playClickTick(1340);

      if (peerConfirmName) {
        peerConfirmName.textContent = "相手端末 #02（仮）";
      }
      if (peerConfirmSub) {
        peerConfirmSub.textContent = "「Instagram（@user_02）」をこの相手から受信しますか？";
      }
      if (peerConfirmModal) {
        peerConfirmModal.classList.add("open");
        peerConfirmModal.setAttribute("aria-hidden", "false");
      }
    }, 550);
  });
}

if (peerConfirmYesBtn) {
  peerConfirmYesBtn.addEventListener(
    "click",
    (e) => {
      if (!isEmptySpaceMode) return;
      e.stopImmediatePropagation();
      playClickTick(1420);
      closePeerConfirmModal();

      phoneFrame.classList.remove("receiving-ready");
      if (receiveEmptyExcEl) {
        receiveEmptyExcEl.style.transition = "opacity 0.62s ease-out";
        receiveEmptyExcEl.style.opacity = "0";
        setTimeout(() => {
          receiveEmptyExcEl.style.transition = "";
        }, 650);
      }

      playIncomingExclamationDrop({
        color: "#1d9bf0",
        delay: 1050,
        duration: 720
      });
    },
    true
  );
}

if (typeof returnFromEmptySpaceToHome === "function") {
  const _origReturnFromEmptySpaceToHome = returnFromEmptySpaceToHome;
  returnFromEmptySpaceToHome = function () {
    resetIncomingExclamation(true);
    if (receiveEmptyExcEl) {
      receiveEmptyExcEl.style.opacity = "0";
    }
    _origReturnFromEmptySpaceToHome();
  };
}

// 上部の「受信」誘導サインをタップしたら受信待機画面へ遷移
const topReceiveCueBtn = document.getElementById("top-receive-cue");
if (topReceiveCueBtn) {
  topReceiveCueBtn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
  });
  topReceiveCueBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isEmptySpaceMode || isTransitioning) return;
    if (typeof enterEmptySpaceForReceive === "function") {
      enterEmptySpaceForReceive();
    } else if (typeof openEmptySpaceMode === "function") {
      openEmptySpaceMode();
    }
  });
}