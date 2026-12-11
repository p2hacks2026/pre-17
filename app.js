const phoneFrame = document.querySelector(".phone-frame");
const dialStage = document.getElementById("dial-stage");
const dialWheel = document.getElementById("dial-wheel");
const detailBackdrop = document.getElementById("detail-backdrop");
const bottomCircle = document.getElementById("bottom-circle");
const domeCloseHint = document.getElementById("dome-close-hint");
const bottomSwipeZone = document.getElementById("bottom-swipe-zone");
const exclamationHitZone = document.getElementById("exclamation-hit-zone");
const dots = document.querySelectorAll(".dot");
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

// 2つのモードのデータ（横幅は丸と同じ 54px にぴったり統一）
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
    items: [
      { label: "1", title: "Instagram" },
      { label: "2", title: "Twitter" },
      { label: "+", title: "アカウントを追加" },
      { label: "3", title: "Discord" },
      { label: "4", title: "GitHub" }
    ],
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
    items: [
      { label: "P1", title: "Work" },
      { label: "P2", title: "SNS Set" },
      { label: "+", title: "パッケージを追加" },
      { label: "P3", title: "Private" },
      { label: "P4", title: "Design" }
    ],
    savedPos: 0
  }
];

// 定数：引っ張り変形 & 着地位置
const PULL_THRESHOLD = 75;
const MERGED_CIRCLE_SIZE = 54;
const MERGED_CIRCLE_BASE_BOTTOM = 130;
const LANDED_CIRCLE_BOTTOM = 42;
const TARGET_LANDED_LIFT_Y = MERGED_CIRCLE_BASE_BOTTOM - LANDED_CIRCLE_BOTTOM; // +88px

let currentModeIndex = 0;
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

// 「！」のセット（カード＋丸）を一括描画
function renderExclamationPose(heroCard, progress, liftY, mode) {
  const p = Math.max(0, Math.min(1, progress));

  const size = 300 - (300 - MERGED_CIRCLE_SIZE) * p;
  const circleBottom = -245 + (MERGED_CIRCLE_BASE_BOTTOM - (-245)) * p - liftY;
  bottomCircle.style.width = `${size}px`;
  bottomCircle.style.height = `${size}px`;
  bottomCircle.style.bottom = `${circleBottom}px`;
  bottomCircle.style.transform = `translateX(-50%)`;

  // 四角の高さ比率 0.7、隙間調整 -125、控えめな角丸 8px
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

function buildWheelCards(modeIndex) {
  dialWheel.innerHTML = "";
  const mode = modes[modeIndex];
  cardElements = mode.items.map((item, idx) => {
    const card = document.createElement("div");
    card.className = "card-item" + (mode.cardClass ? " " + mode.cardClass : "");
    card.dataset.index = String(idx);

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

function updateCenterTitle(immediate = false) {
  if (!centerTitle) return;
  const mode = modes[currentModeIndex];
  const centerIdx = getCenterCardIndex();
  const item = mode.items[centerIdx];
  const nextTitle = item && item.title ? item.title : "";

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
// カード詳細展開（scaleを使わずwidth/heightそのものを広げて枠線2pxを維持）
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
      isTransitioning = false;
    }
  }

  requestAnimationFrame(animateOpen);
}

function closeCardDetail(fromOffsetY = 0) {
  if (!isDetailOpen || isTransitioning) return;
  isTransitioning = true;
  isDetailSwiping = false;

  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const cardIdx = expandedCardIndex;
  const card = cardElements[cardIdx];

  playClickTick(920);
  detailBackdrop.classList.remove("active");
  phoneFrame.classList.remove("detail-open");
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
      clearCardLayoutStyles(card);
      expandedCardIndex = -1;
      isDetailOpen = false;
      isDetailEditing = false;
      bottomSwipeZone.classList.remove("hidden");
      renderAllCards(1);
      isTransitioning = false;
    }
  }

  requestAnimationFrame(animateClose);
}

detailBackdrop.addEventListener("pointerdown", (e) => {
  if (!isDetailOpen || isTransitioning) return;
  const card = cardElements[expandedCardIndex];
  if (!card) return;

  const rect = card.getBoundingClientRect();
  const isInsideCard =
    e.clientX >= rect.left &&
    e.clientX <= rect.right &&
    e.clientY >= rect.top &&
    e.clientY <= rect.bottom;

  if (!isInsideCard) {
    closeCardDetail(0);
    return;
  }

  if (isDetailEditing) return;

  isDetailSwiping = true;
  detailSwipeStartX = e.clientX;
  detailSwipeStartY = e.clientY;
  detailSwipeDeltaY = 0;
  detailBackdrop.setPointerCapture(e.pointerId);
});

detailBackdrop.addEventListener("pointermove", (e) => {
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
  if (!isDetailSwiping) return;
  isDetailSwiping = false;
  if (e && e.pointerId !== undefined && detailBackdrop.hasPointerCapture(e.pointerId)) {
    detailBackdrop.releasePointerCapture(e.pointerId);
  }

  if (detailSwipeDeltaY >= 45) {
    const currentFollowY = Math.min(72, Math.max(0, detailSwipeDeltaY) * 0.55);
    closeCardDetail(currentFollowY);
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
exclamationHitZone.addEventListener("pointerdown", (e) => {
  if (!isSendingStep1 || isTransitioning) return;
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
  if (!isExclamationSwiping) return;
  isExclamationSwiping = false;
  if (e && e.pointerId !== undefined && exclamationHitZone.hasPointerCapture(e.pointerId)) {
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
  domeCloseHint.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
  });
  domeCloseHint.addEventListener("click", (e) => {
    e.stopPropagation();
    closeMenu();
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
// ダイヤルの回転操作 & 中央カードの上引っ張り & タップ展開操作
// ==========================================
let pointerDownTargetCard = null;

dialStage.addEventListener("pointerdown", (e) => {
  if (isTransitioning || isSendingStep1 || isDetailOpen) return;
  if (isMenuOpen) {
    closeMenu();
    return;
  }
  if (snapAnimId) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }

  pointerDownTargetCard = e.target.closest(".card-item");
  dragAxis = null;
  startX = e.clientX;
  startY = e.clientY;
  startPos = currentPos;
  pullProgress = 0;
  liftOffsetY = 0;
  lastMoveX = e.clientX;
  lastMoveTime = performance.now();
  velocity = 0;
  dialStage.setPointerCapture(e.pointerId);
});

dialStage.addEventListener("pointermove", (e) => {
  if (startX === 0 && startY === 0) return;
  if (isTransitioning || isMenuOpen || isSendingStep1 || isDetailOpen) return;

  const deltaX = e.clientX - startX;
  const deltaY = e.clientY - startY;

  if (!dragAxis) {
    if (Math.hypot(deltaX, deltaY) < 8) return;

    const centerIdx = getCenterCardIndex();
    const centerItem = modes[currentModeIndex].items[centerIdx];
    const isStoppedAtCenter = Math.abs(currentPos - Math.round(currentPos)) < 0.15;

    if (deltaY < -Math.abs(deltaX) * 1.15 && isStoppedAtCenter && centerItem.label !== "+") {
      dragAxis = "vertical";
      activeCenterIndex = centerIdx;
      currentPos = Math.round(currentPos);
      bottomCircle.classList.add("pulling");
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

function handleStagePointerEnd(e) {
  if (startX === 0 && startY === 0) return;
  if (e && e.pointerId !== undefined && dialStage.hasPointerCapture(e.pointerId)) {
    dialStage.releasePointerCapture(e.pointerId);
  }
  const tappedCard = pointerDownTargetCard;
  pointerDownTargetCard = null;
  startX = 0;
  startY = 0;

  if (dragAxis === "vertical") {
    dragAxis = null;
    if (pullProgress >= 0.85) {
      dropAndLandAtBottom(activeCenterIndex);
    } else {
      springBackPulledCard();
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

// ドラッグせずにカードをタップした場合 → 「+」も含めて詳細四角を展開
  if (tappedCard) {
    const cardIdx = Number(tappedCard.dataset.index);
    const item = modes[currentModeIndex].items[cardIdx];
    if (item) {
      openCardDetail(cardIdx);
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

  dots.forEach((dot, idx) => {
    dot.classList.toggle("active", idx === nextModeIndex);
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
let isZoneDragging = false;
let zoneStartX = 0;
let zoneDeltaX = 0;

bottomSwipeZone.addEventListener("pointerdown", (e) => {
  if (isTransitioning || isMenuOpen || isSendingStep1 || isDetailOpen) return;
  isZoneDragging = true;
  zoneStartX = e.clientX;
  zoneDeltaX = 0;
  bottomSwipeZone.setPointerCapture(e.pointerId);
});

bottomSwipeZone.addEventListener("pointermove", (e) => {
  if (!isZoneDragging || isTransitioning || isMenuOpen || isSendingStep1 || isDetailOpen) return;
  zoneDeltaX = e.clientX - zoneStartX;
});

bottomSwipeZone.addEventListener("pointerup", (e) => {
  if (!isZoneDragging) return;
  isZoneDragging = false;
  bottomSwipeZone.releasePointerCapture(e.pointerId);

  if (Math.abs(zoneDeltaX) < 12) {
    openMenu();
    return;
  }

  if (zoneDeltaX < -32 && currentModeIndex === 0) {
    switchModeWithWave(1, -1);
  } else if (zoneDeltaX > 32 && currentModeIndex === 1) {
    switchModeWithWave(0, 1);
  }
});

bottomSwipeZone.addEventListener("pointercancel", () => {
  isZoneDragging = false;
});

dots.forEach((dot) => {
  dot.addEventListener("click", () => {
    if (isMenuOpen || isSendingStep1 || isDetailOpen) return;
    const targetPage = Number(dot.dataset.page);
    if (targetPage === currentModeIndex) return;
    const dir = targetPage > currentModeIndex ? -1 : 1;
    switchModeWithWave(targetPage, dir);
  });
});

// 初期表示
buildWheelCards(0);
renderAllCards(1);
updateCenterTitle(true);