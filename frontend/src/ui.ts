/**
 * @fileoverview フロントエンド UI モジュール（扇形ダイヤル＋インライン詳細展開＋ドームメニュー＋送受信演出）。
 *
 * 【責務】
 * - `origin/UI-kaka-eri` のデザイン・操作感・物理アニメーション・クリック音/振動を忠実に再現する
 * - すべてのデータ保存・読込・通信・検証を `bindHandlers(handlers)` 経由でバックエンドへ委譲する
 *
 * 【疎結合ルール（厳守）】
 * - `app.ts` / `net.ts` / `sensor.ts` / `store.ts` / `link.ts` を一切 import しない。
 */

import type {
  ContactItem,
  ErrorCode,
  ReceivedRecord,
  SafeLink,
  Session,
  Template,
} from '../../backend/shared/types';
import type { SaveItemInput, UiHandlers, UiModule } from '../../backend/client/src/contracts';

// ============================================================================
// 公開型・ユーティリティ（main.ts の引き継ぎ復元・手動タップ連携用）
// ============================================================================

export interface SharedProfilePayload {
  v: 1;
  items: Array<{
    id: string;
    type: ContactItem['type'];
    label: string;
    value: string;
  }>;
  templates: Array<{
    id: string;
    name: string;
    itemIds: string[];
  }>;
}

interface DialCardItem {
  id: string;
  label: string;
  title: string;
  isAddCard: boolean;
  url?: string;
  memo?: string;
  contactType?: ContactItem['type'];
  accountIds?: string[];
}

interface DialModeConfig {
  name: string;
  slotWidth: number;
  tiltStep: number;
  dropStep: number;
  cardClass: string;
  baseWidth: number;
  baseHeight: number;
  targetScaleX: number;
  items: DialCardItem[];
  savedPos: number;
}

interface SentHistoryRecord {
  id: string;
  sentAt: string;
  title: string;
  links: Array<{ label: string; value: string; color: string }>;
}

interface ActiveTransferContext {
  kind: 'account' | 'package' | 'receiver';
  title: string;
  itemIds: string[];
  templateIds?: string[];
  isReceiveOnly: boolean;
  accentColor: string;
}

interface ActiveDetailSession {
  isNew: boolean;
  hasChanges: () => boolean;
  save: () => void;
}

interface ActionConfirmOptions {
  kicker?: string;
  title?: string;
  sub?: string;
  cancelText?: string;
  okText?: string;
  isDanger?: boolean;
  onOk?: (() => void) | null;
  onCancel?: (() => void) | null;
}

// ============================================================================
// 定数・辞書
// ============================================================================

const MEMOS_STORAGE_KEY = 'alpha_test:memos:v1';
const THEME_STORAGE_KEY = 'alpha_test:theme:v1';
const ADMIN_STORAGE_KEY = 'alpha_test:admin:v1';
const SOUND_STORAGE_KEY = 'alpha_test:sound:v1';
const ONBOARDED_STORAGE_KEY = 'alpha_test:onboarded:v1';
const SENT_HISTORY_STORAGE_KEY = 'alpha_test:sent_history:v1';
const MAX_SENT_HISTORY = 30;

interface OnboardingSnsPreset {
  key: string;
  displayName: string;
  subLabel: string;
  type: ContactItem['type'];
  service?: string;
  itemLabel: string;
  defaultUrl: string;
  color: string;
}

const ONBOARDING_SNS_PRESETS: ReadonlyArray<OnboardingSnsPreset> = [
  {
    key: 'instagram',
    displayName: 'Instagram',
    subLabel: 'instagram.com',
    type: 'sns',
    service: 'instagram',
    itemLabel: 'Instagram',
    defaultUrl: 'https://instagram.com/your_id',
    color: '#e1306c',
  },
  {
    key: 'x',
    displayName: 'X',
    subLabel: 'x.com',
    type: 'sns',
    service: 'x',
    itemLabel: 'X',
    defaultUrl: 'https://x.com/your_id',
    color: '#1d9bf0',
  },
  {
    key: 'line',
    displayName: 'LINE',
    subLabel: 'line.me',
    type: 'sns',
    service: 'line',
    itemLabel: 'LINE',
    defaultUrl: 'https://line.me/ti/p/your_id',
    color: '#06c755',
  },
  {
    key: 'github',
    displayName: 'GitHub',
    subLabel: 'github.com',
    type: 'sns',
    service: 'github',
    itemLabel: 'GitHub',
    defaultUrl: 'https://github.com/your_id',
    color: '#24292f',
  },
  {
    key: 'discord',
    displayName: 'Discord',
    subLabel: 'discord.com',
    type: 'url',
    itemLabel: 'Discord',
    defaultUrl: 'https://discord.com/users/your_id',
    color: '#5865f2',
  },
  {
    key: 'youtube',
    displayName: 'YouTube',
    subLabel: 'youtube.com',
    type: 'sns',
    service: 'youtube',
    itemLabel: 'YouTube',
    defaultUrl: 'https://www.youtube.com/@your_id',
    color: '#ff0000',
  },
  {
    key: 'tiktok',
    displayName: 'TikTok',
    subLabel: 'tiktok.com',
    type: 'sns',
    service: 'tiktok',
    itemLabel: 'TikTok',
    defaultUrl: 'https://www.tiktok.com/@your_id',
    color: '#111111',
  },
  {
    key: 'linkedin',
    displayName: 'LinkedIn',
    subLabel: 'linkedin.com',
    type: 'sns',
    service: 'linkedin',
    itemLabel: 'LinkedIn',
    defaultUrl: 'https://www.linkedin.com/in/your_id',
    color: '#0a66c2',
  },
];

const QUICK_SNS_CHIPS: ReadonlyArray<{ label: string; prefix: string; color: string }> = [
  { label: 'Instagram', prefix: 'https://instagram.com/', color: '#e1306c' },
  { label: 'X', prefix: 'https://x.com/', color: '#1d9bf0' },
  { label: 'LINE', prefix: 'https://line.me/ti/p/', color: '#06c755' },
  { label: 'GitHub', prefix: 'https://github.com/', color: '#24292f' },
  { label: 'YouTube', prefix: 'https://www.youtube.com/@', color: '#ff0000' },
  { label: 'TikTok', prefix: 'https://www.tiktok.com/@', color: '#111111' },
];

const VALID_CONTACT_TYPES = new Set<ContactItem['type']>(['sns', 'phone', 'email', 'url']);

const VERIFY_EMOJIS = [
  '🦊', '🐳', '🦉', '🦄', '🐙', '🐝', '🦋', '🐢',
  '🌸', '🍀', '🌙', '⚡', '🔥', '💎', '🎈', '🎸',
  '🚀', '🎯', '🧭', '🪐', '🍎', '🍋', '🍉', '☕',
];

const ERROR_MESSAGES: Record<ErrorCode, string> = {
  INVALID_LINK: 'リンク形式が不正です（https://, tel:, mailto:）',
  PERMISSION_DENIED: 'センサー許可が拒否されました。下の丸タップで照合できます。',
  MATCH_TIMEOUT: '相手とタイミングが合いませんでした',
  SEND_FAILED: 'データの送信に失敗しました',
  DISCONNECTED: 'サーバーとの接続が切れました',
  STORAGE_FAILED: '端末ストレージへの保存に失敗しました',
};

const DOMAIN_SERVICE_MAP: ReadonlyArray<{
  keywords: string[];
  name: string;
  serviceKey?: string;
  color: string;
}> = [
  { keywords: ['instagram.com', 'instagr.am'], name: 'Instagram', serviceKey: 'instagram', color: '#e1306c' },
  { keywords: ['twitter.com', 'x.com'], name: 'X', serviceKey: 'x', color: '#1d9bf0' },
  { keywords: ['youtube.com', 'youtu.be'], name: 'YouTube', serviceKey: 'youtube', color: '#ff0000' },
  { keywords: ['line.me'], name: 'LINE', serviceKey: 'line', color: '#06c755' },
  { keywords: ['discord.gg', 'discord.com'], name: 'Discord', color: '#5865f2' },
  { keywords: ['github.com'], name: 'GitHub', serviceKey: 'github', color: '#24292f' },
  { keywords: ['tiktok.com'], name: 'TikTok', serviceKey: 'tiktok', color: '#111111' },
  { keywords: ['facebook.com', 'fb.com'], name: 'Facebook', color: '#1877f2' },
  { keywords: ['threads.net'], name: 'Threads', color: '#111111' },
  { keywords: ['linkedin.com'], name: 'LinkedIn', serviceKey: 'linkedin', color: '#0a66c2' },
  { keywords: ['note.com'], name: 'note', color: '#41c9b4' },
  { keywords: ['zenn.dev'], name: 'Zenn', color: '#3ea8ff' },
  { keywords: ['qiita.com'], name: 'Qiita', color: '#55c500' },
  { keywords: ['figma.com'], name: 'Figma', color: '#a259ff' },
  { keywords: ['notion.so', 'notion.site'], name: 'Notion', color: '#2f3437' },
  { keywords: ['spotify.com'], name: 'Spotify', color: '#1db954' },
];

const CARD_COLOR_PALETTE: ReadonlyArray<{ bg: string; fg: string }> = [
  { bg: '#e1306c', fg: '#ffffff' },
  { bg: '#1d9bf0', fg: '#ffffff' },
  { bg: '#5865f2', fg: '#ffffff' },
  { bg: '#24292f', fg: '#ffffff' },
  { bg: '#10b981', fg: '#ffffff' },
  { bg: '#f59e0b', fg: '#ffffff' },
  { bg: '#ec4899', fg: '#ffffff' },
  { bg: '#0ea5e9', fg: '#ffffff' },
];

const ADD_CARD_COLOR = { bg: '#e5e7eb', fg: '#111111' };

// 引っ張り変形・着地定数
const MIN_DIAL_SLOTS = 5;
const PULL_THRESHOLD = 75;
const MERGED_CIRCLE_SIZE = 54;
const MERGED_CIRCLE_BASE_BOTTOM = 130;
const LANDED_CIRCLE_BOTTOM = 42;
const TARGET_LANDED_LIFT_Y = MERGED_CIRCLE_BASE_BOTTOM - LANDED_CIRCLE_BOTTOM;

// ============================================================================
// モジュール状態
// ============================================================================

let boundHandlers: UiHandlers | null = null;
let manualTapTrigger: (() => boolean) | null = null;

let currentItems: ContactItem[] = [];
let currentTemplates: Template[] = [];
let currentHistory: ReceivedRecord[] = [];
let sentHistory: SentHistoryRecord[] = [];
let itemMemos: Record<string, string> = {};

let pendingRestoredToast: string | null = null;
let pendingSaveMemo: { existingId?: string; memo: string; prevIds: Set<string> } | null = null;
let pendingDetailClose = false;

let mounted = false;

// DOM 参照
let phoneFrame!: HTMLDivElement;
let dialStage!: HTMLDivElement;
let dialWheel!: HTMLDivElement;
let detailBackdrop!: HTMLDivElement;
let bottomCircle!: HTMLDivElement;
let domeCloseHint!: HTMLButtonElement;
let bottomSwipeZone!: HTMLDivElement;
let exclamationHitZone!: HTMLDivElement;
let swipeUpCue!: HTMLDivElement;
let modeSwitchBtns!: NodeListOf<HTMLButtonElement>;
let centerTitle!: HTMLDivElement;
let centerSubtitle!: HTMLDivElement;
let domeMenuViews!: NodeListOf<HTMLDivElement>;
let adminToggleBtn: HTMLButtonElement | null = null;
let adminStateBadge: HTMLSpanElement | null = null;
let baseBtns!: NodeListOf<HTMLButtonElement>;
let colorBtns!: NodeListOf<HTMLButtonElement>;
let historyTabBtns!: NodeListOf<HTMLButtonElement>;
let domeHistoryList!: HTMLDivElement;

let peerConfirmModal!: HTMLDivElement;
let peerConfirmKicker!: HTMLDivElement;
let peerConfirmAvatar!: HTMLDivElement;
let peerConfirmCode!: HTMLDivElement;
let peerConfirmSub!: HTMLDivElement;
let peerConfirmList!: HTMLDivElement;
let peerConfirmYesBtn!: HTMLButtonElement;
let peerConfirmNoBtn!: HTMLButtonElement;
let actionConfirmModal!: HTMLDivElement;
let actionConfirmKicker!: HTMLDivElement;
let actionConfirmTitle!: HTMLDivElement;
let actionConfirmSub!: HTMLDivElement;
let actionConfirmCancelBtn!: HTMLButtonElement;
let actionConfirmOkBtn!: HTMLButtonElement;
let sendCompleteToast!: HTMLDivElement;
let miniToast!: HTMLDivElement;
let waitingPeerCancelBtn!: HTMLButtonElement;
let stageHintText!: HTMLDivElement;
let inAppBannerEl!: HTMLDivElement;

let receiveEmptyExcEl!: HTMLDivElement;
let receiveExcDotEl!: HTMLDivElement;
let receiveColoredExcEl!: HTMLDivElement;
let receiveDrainStage!: HTMLDivElement;
let receiveDrainSvg!: SVGSVGElement;
let drainLiquidRect!: SVGRectElement;
let drainOuterWavePath!: SVGPathElement;
let drainRemainingExcPath!: SVGPathElement;

let receivedLinksOverlay!: HTMLDivElement;
let receivedLinksCountEl!: HTMLSpanElement;
let receivedLinksListEl!: HTMLDivElement;
let receivedLinksCopyAllBtn!: HTMLButtonElement;
let receivedLinksCloseBtn!: HTMLButtonElement;

let linkConfirmOverlay!: HTMLDivElement;
let linkConfirmLabelEl!: HTMLDivElement;
let linkConfirmDomainEl!: HTMLDivElement;
let linkConfirmUrlEl!: HTMLDivElement;
let linkConfirmOpenBtn!: HTMLButtonElement;
let linkConfirmCopyBtn!: HTMLButtonElement;
let linkConfirmCancelBtn!: HTMLButtonElement;

let onboardingOverlay!: HTMLDivElement;
let onboardingGridEl!: HTMLDivElement;
let onboardingStatusEl!: HTMLDivElement;
let onboardingErrEl!: HTMLDivElement;
let onboardingStartBtn!: HTMLButtonElement;
let onboardingSkipBtn!: HTMLButtonElement;

let errorOverlay!: HTMLDivElement;
let errorOverlayMsg!: HTMLDivElement;
let errorOverlayRetryBtn!: HTMLButtonElement;
let errorOverlayHomeBtn!: HTMLButtonElement;
let settingsSoundBtn!: HTMLButtonElement;

// ダイヤル & 操作状態
const modes: [DialModeConfig, DialModeConfig] = [
  {
    name: 'アカウント',
    slotWidth: 94,
    tiltStep: 11,
    dropStep: 19,
    cardClass: '',
    baseWidth: 68,
    baseHeight: 280,
    targetScaleX: 54 / 68,
    items: [],
    savedPos: 0,
  },
  {
    name: 'パッケージ',
    slotWidth: 178,
    tiltStep: 15,
    dropStep: 36,
    cardClass: 'package-card',
    baseWidth: 148,
    baseHeight: 280,
    targetScaleX: 54 / 148,
    items: [],
    savedPos: 0,
  },
];

let currentModeIndex: 0 | 1 = 1;
let currentPos = 0;
let cardElements: HTMLDivElement[] = [];

let isMenuOpen = false;
let isSendingStep1 = false;
let isSendingStep2 = false;
let isLaunchingI = false;
let isFlyInProgress = false;
let isDetailOpen = false;
let isDetailEditing = false;
let isEmptySpaceMode = false;
let isPeerConfirmOpen = false;
let isActionConfirmOpen = false;
let isReceivedOverlayOpen = false;
let isLinkConfirmOpen = false;
let isOnboardingOpen = false;
let isErrorOverlayOpen = false;
let isWaitingPeer = false;
let isIncomingDropping = false;
let isTransitioning = false;
let isLocalExitAnimating = false;
let isDemoPreviewMode = false;
let isBulkSavingOnboarding = false;
let onboardingSaveError: ErrorCode | null = null;
let expandedCardIndex = -1;
let activeDetailSession: ActiveDetailSession | null = null;
let onActionConfirmOk: (() => void) | null = null;
let onActionConfirmCancel: (() => void) | null = null;

let activeTransfer: ActiveTransferContext | null = null;
let matchedSession: Session | null = null;
let pendingIncomingLinks: SafeLink[] | null = null;
let currentReceivedLinks: SafeLink[] = [];
let pendingLinkToOpen: SafeLink | null = null;
let skipNativeConfirmOnce = false;
let lastErrorCode: ErrorCode | null = null;
let pendingStandbyTapContext: 'step1' | 'empty' | null = null;
let pendingStandbyTapTimer: number | null = null;
let onboardSelectedKeys: string[] = [];

// テーマ・設定・履歴タブ状態
let currentBase: 'white' | 'black' = 'white';
let currentColor: 'mono' | 'color' = 'color';
let isAdminMode = false;
let isSoundEnabled = true;
let activeHistoryTab: 'received' | 'sent' = 'received';

// ドラッグ状態
let dragAxis: null | 'horizontal' | 'vertical' | 'vertical-down' | 'empty-return-up' = null;
let startX = 0;
let startY = 0;
let startPos = 0;
let pullProgress = 0;
let emptyPullProgress = 0;
let liftOffsetY = 0;
let activeCenterIndex = -1;
let lastDetent = 0;
let snapAnimId: number | null = null;
let velocity = 0;
let lastMoveX = 0;
let lastMoveTime = 0;

let currentExcLiftY = TARGET_LANDED_LIFT_Y;
let displayedTitleText = '';
let titleSwitchTimer: number | null = null;
let miniToastTimer: number | null = null;
let sendCompleteTimers: number[] = [];

// ============================================================================
// ストレージ補助（UIローカル設定・メモ・送信履歴のみ）
// ============================================================================

function loadUiLocalState(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const rawMemos = localStorage.getItem(MEMOS_STORAGE_KEY);
    if (rawMemos) {
      const parsed: unknown = JSON.parse(rawMemos);
      if (parsed && typeof parsed === 'object') {
        itemMemos = parsed as Record<string, string>;
      }
    }
  } catch {
    itemMemos = {};
  }

  try {
    const rawTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (rawTheme) {
      const parsed = JSON.parse(rawTheme) as { base?: string; color?: string };
      if (parsed.base === 'white' || parsed.base === 'black') {
        currentBase = parsed.base;
      }
      if (parsed.color === 'mono' || parsed.color === 'color') {
        currentColor = parsed.color;
      }
    }
  } catch {
    // defaults
  }

  try {
    isAdminMode = localStorage.getItem(ADMIN_STORAGE_KEY) === '1';
  } catch {
    isAdminMode = false;
  }

  try {
    const rawSound = localStorage.getItem(SOUND_STORAGE_KEY);
    isSoundEnabled = rawSound !== '0';
  } catch {
    isSoundEnabled = true;
  }

  try {
    const rawSent = localStorage.getItem(SENT_HISTORY_STORAGE_KEY);
    if (rawSent) {
      const parsed: unknown = JSON.parse(rawSent);
      if (Array.isArray(parsed)) {
        sentHistory = parsed as SentHistoryRecord[];
      }
    }
  } catch {
    sentHistory = [];
  }
}

function saveMemosToStorage(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MEMOS_STORAGE_KEY, JSON.stringify(itemMemos));
    }
  } catch {
    // ignore storage errors
  }
}

function saveThemeToStorage(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        THEME_STORAGE_KEY,
        JSON.stringify({ base: currentBase, color: currentColor }),
      );
    }
  } catch {
    // ignore
  }
}

function saveAdminToStorage(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ADMIN_STORAGE_KEY, isAdminMode ? '1' : '0');
    }
  } catch {
    // ignore
  }
}

function saveSoundToStorage(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SOUND_STORAGE_KEY, isSoundEnabled ? '1' : '0');
    }
  } catch {
    // ignore
  }
}

function isOnboarded(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(ONBOARDED_STORAGE_KEY) === '1';
  } catch {
    return true;
  }
}

function markOnboarded(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ONBOARDED_STORAGE_KEY, '1');
    }
  } catch {
    // ignore
  }
}

function isOnlyDefaultSampleItems(): boolean {
  if (currentTemplates.length > 0) return false;
  if (currentItems.length === 0) return true;
  return currentItems.every(
    (it) =>
      (it.id === 'default-x' && it.value === 'https://x.com/example') ||
      (it.id === 'default-web' && it.value === 'https://example.com'),
  );
}

function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Line\/|Instagram|FBAN|FBAV|Twitter|MicroMessenger|KAKAOTALK/i.test(ua);
}

function copyTextToClipboard(text: string, successToast: string): void {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        showMiniToast(successToast);
      })
      .catch(() => {
        window.prompt('コピーしてください', text);
      });
  } else {
    window.prompt('コピーしてください', text);
  }
}

function clearSentHistory(): void {
  sentHistory = [];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SENT_HISTORY_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  renderHistoryView();
  showMiniToast('送信履歴をクリアしました');
}

function recordSentHistory(title: string, itemsToSend: ContactItem[]): void {
  if (itemsToSend.length === 0) return;
  const entry: SentHistoryRecord = {
    id: `sent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sentAt: new Date().toISOString(),
    title,
    links: itemsToSend.map((it, idx) => ({
      label: it.label,
      value: it.value,
      color: detectColorForUrl(it.value, idx).bg,
    })),
  };
  sentHistory = [entry, ...sentHistory].slice(0, MAX_SENT_HISTORY);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SENT_HISTORY_STORAGE_KEY, JSON.stringify(sentHistory));
    }
  } catch {
    // ignore
  }
}

// ============================================================================
// 音・振動（金庫ダイヤルの「カチッ」音）
// ============================================================================

let audioCtx: AudioContext | null = null;

function playClickTick(freq = 1100): void {
  if (!isSoundEnabled) return;
  try {
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtxCtor) {
      if (!audioCtx) audioCtx = new AudioCtxCtor();
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume();
      }
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    }
  } catch {
    // AudioContext blocked or unsupported
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8);
    }
  } catch {
    // ignore
  }
}

function vibratePattern(pattern: number[]): void {
  if (!isSoundEnabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

// ============================================================================
// 文字列・色・URL・確認コード ユーティリティ
// ============================================================================

function escapeHtml(str: string | undefined): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseColorToRgb(colorStr: string, fallback: [number, number, number]): [number, number, number] {
  if (!colorStr) return fallback;
  const s = colorStr.trim();
  if (s.startsWith('#')) {
    const clean = s.slice(1);
    if (clean.length === 3) {
      return [
        parseInt(clean[0]! + clean[0]!, 16) || 0,
        parseInt(clean[1]! + clean[1]!, 16) || 0,
        parseInt(clean[2]! + clean[2]!, 16) || 0,
      ];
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

function getAutoContrastColor(colorStr: string): string {
  const rgb = parseColorToRgb(colorStr, [255, 255, 255]);
  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return luminance < 0.58 ? '#ffffff' : '#111111';
}

function isDarkHexColor(colorStr: string): boolean {
  const rgb = parseColorToRgb(colorStr, [255, 255, 255]);
  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return luminance < 0.25;
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c; g = x; b = 0;
  } else if (h < 120) {
    r = x; g = c; b = 0;
  } else if (h < 180) {
    r = 0; g = c; b = x;
  } else if (h < 240) {
    r = 0; g = x; b = c;
  } else if (h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// ----------------------------------------------------------------------------
// パッケージ用グラデーション生成（構成アカウント色 → 縦グラデーション）
// ----------------------------------------------------------------------------

/** パッケージ1枚ぶんのグラデーション情報。stops[0] がカード下端（＝「！」の点側）の色。 */
interface PackageGradient {
  stops: string[];
  /** カード / 「！」の棒に適用する CSS（下 → 上） */
  css: string;
  /** 点・ドーム・UIアクセントに使う基準色（= stops[0]） */
  base: string;
  /** グラデーション終端色（= 最後の stop。波紋の2本目などに使用） */
  tip: string;
}

function hexToHsl(colorStr: string): [number, number, number] {
  const [r255, g255, b255] = parseColorToRgb(colorStr, [128, 128, 128]);
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

/** 色相・明度をずらした色を返す（隣接パッケージの差別化・単色パッケージの2色目生成用） */
function shiftHexColor(colorStr: string, hueDelta: number, lightDelta: number): string {
  const [h, s, l] = hexToHsl(colorStr);
  const nextH = (((h + hueDelta) % 360) + 360) % 360;
  const nextL = Math.max(8, Math.min(82, l + lightDelta));
  // 無彩色（黒系）でも色相変化が見えるよう、彩度に下駄を履かせる
  const nextS = s < 12 && hueDelta !== 0 ? 28 : s;
  return hslToHex(nextH, nextS, nextL);
}

function averageColor(colors: string[]): string {
  if (colors.length === 0) return '#888888';
  let r = 0;
  let g = 0;
  let b = 0;
  for (const c of colors) {
    const rgb = parseColorToRgb(c, [128, 128, 128]);
    r += rgb[0];
    g += rgb[1];
    b += rgb[2];
  }
  const n = colors.length;
  const toHex = (v: number) => Math.round(v / n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// ---- OKLCH 変換（鮮やかな中間色を作るため） ----------------------------------

function srgbToLinear(v: number): number {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(v: number): number {
  return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
}

function hexToOklch(colorStr: string): [number, number, number] {
  const [r8, g8, b8] = parseColorToRgb(colorStr, [128, 128, 128]);
  const r = srgbToLinear(r8 / 255);
  const g = srgbToLinear(g8 / 255);
  const b = srgbToLinear(b8 / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.sqrt(A * A + B * B);
  const H = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return [L, C, H];
}

function oklchToRgbRaw(L: number, C: number, H: number): [number, number, number] {
  const hr = (H * Math.PI) / 180;
  const A = C * Math.cos(hr);
  const B = C * Math.sin(hr);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** OKLCH → hex。色域外は彩度だけを落として収める（明度・色相は維持） */
function oklchToHex(L: number, C: number, H: number): string {
  let c = C;
  let rgb = oklchToRgbRaw(L, c, H);
  for (let i = 0; i < 24 && rgb.some((v) => v < -0.001 || v > 1.001); i += 1) {
    c *= 0.92;
    rgb = oklchToRgbRaw(L, c, H);
  }
  const toHex = (v: number) =>
    Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

/** 黒・グレー系など、鮮やかにすると別の色になってしまう無彩色か */
function isAchromaticColor(colorStr: string): boolean {
  const [, c] = hexToOklch(colorStr);
  const [, s, l] = hexToHsl(colorStr);
  return c < 0.045 || s < 20 || l < 16 || l > 92;
}

/** 色の「鮮やかさ」スコア（彩度が高く、明度が中庸なほど高い） */
function vividnessScore(colorStr: string): number {
  const [L, C] = hexToOklch(colorStr);
  return C * (1 - Math.abs(L - 0.66) * 0.9);
}

/** 色相はそのままに、彩度を引き上げ明度を発色の良い帯へ寄せる（無彩色はそのまま） */
function vivifyColor(colorStr: string): string {
  if (isAchromaticColor(colorStr)) return colorStr.toLowerCase();
  const [L, C, H] = hexToOklch(colorStr);
  const nextL = Math.max(0.6, Math.min(0.74, L));
  const nextC = Math.max(C * 1.15, 0.2);
  return oklchToHex(nextL, nextC, H);
}

/**
 * 2色の間を OKLCH の短い色相経路で補間した中間色。
 * sRGB の直線補間だと補色同士（例：ピンク→グリーン）が灰色に濁るため、
 * 中間色を明示して途中も鮮やかなまま保つ。
 */
function vividMidpoint(a: string, b: string): string {
  const [La, Ca, Ha] = hexToOklch(a);
  const [Lb, Cb, Hb] = hexToOklch(b);
  const achroA = Ca < 0.045;
  const achroB = Cb < 0.045;
  let H: number;
  if (achroA && !achroB) H = Hb;
  else if (achroB && !achroA) H = Ha;
  else {
    let d = Hb - Ha;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    H = (Ha + d / 2 + 360) % 360;
  }
  const C = achroA || achroB ? (Ca + Cb) / 2 : Math.max(Ca, Cb);
  return oklchToHex((La + Lb) / 2, C, H);
}

/** 描画用の色列：2色なら鮮やかな中間色を挟んだ3点にする */
function expandGradientForRender(stops: string[]): string[] {
  if (stops.length === 2) return [stops[0]!, vividMidpoint(stops[0]!, stops[1]!), stops[1]!];
  return stops;
}

/**
 * 構成色からグラデーション用の色列（最大2色）を決める。
 * - 重複を除いて1色しかなければ単色のまま（加工しない）
 * - 3色以上あるときは、無彩色より有彩色を優先し、鮮やかさ上位2色を元の並び順で採用
 * - 2色になった場合は各色を鮮やかに補正する
 */
function normalizeGradientStops(colors: string[], maxStops = 2): string[] {
  const unique: string[] = [];
  for (const c of colors) {
    const lower = c.trim().toLowerCase();
    if (lower && !unique.includes(lower)) unique.push(lower);
  }
  if (unique.length <= 1) return unique;

  let picked: string[];
  if (unique.length <= maxStops) {
    picked = unique;
  } else {
    const chromatic = unique.filter((c) => !isAchromaticColor(c));
    if (chromatic.length >= maxStops) {
      const top = [...chromatic]
        .sort((a, b) => vividnessScore(b) - vividnessScore(a))
        .slice(0, maxStops);
      picked = unique.filter((c) => top.includes(c));
    } else {
      // 有彩色が足りない場合は有彩色＋先頭/末尾の色で埋める
      picked = [...chromatic];
      for (const c of [unique[0]!, unique[unique.length - 1]!, ...unique]) {
        if (picked.length >= maxStops) break;
        if (!picked.includes(c)) picked.push(c);
      }
      picked = unique.filter((c) => picked.includes(c));
    }
  }
  return picked.map((c) => vivifyColor(c));
}

function buildGradientCss(stops: string[], direction = 'to top'): string {
  if (stops.length === 1) return `linear-gradient(${direction}, ${stops[0]}, ${stops[0]})`;
  return `linear-gradient(${direction}, ${expandGradientForRender(stops).join(', ')})`;
}

function makePackageGradient(stops: string[]): PackageGradient {
  return {
    stops,
    css: buildGradientCss(stops),
    base: stops[0]!,
    tip: stops[stops.length - 1]!,
  };
}

/** 配色が「完全一致」かを判定（並び順違いも同一配色とみなす） */
function isSameColorScheme(a: string[] | undefined, b: string[] | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  const sa = [...a].sort().join('|');
  const sb = [...b].sort().join('|');
  return sa === sb;
}

/**
 * 隣と配色が被った場合の変化バリエーション。
 * k=1: 色相+18°/明度+6, k=2: 色相-18°/明度-6, k=3: +36°/+12 ...
 */
function variantGradientStops(stops: string[], k: number): string[] {
  if (k <= 0) return stops;
  const step = Math.ceil(k / 2);
  const sign = k % 2 === 1 ? 1 : -1;
  return stops.map((c) => shiftHexColor(c, sign * 18 * step, sign * 6 * step));
}

function detectServiceEntryFromUrl(rawUrl: string): (typeof DOMAIN_SERVICE_MAP)[number] | null {
  const trimmed = rawUrl.trim().toLowerCase();
  if (!trimmed) return null;
  for (const entry of DOMAIN_SERVICE_MAP) {
    if (entry.keywords.some((kw) => trimmed.includes(kw))) {
      return entry;
    }
  }
  return null;
}

function detectServiceNameFromUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase().startsWith('tel:') || /^\+?[0-9\-\s()]{7,}$/.test(trimmed)) {
    return 'Phone';
  }
  if (trimmed.toLowerCase().startsWith('mailto:') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Email';
  }
  const entry = detectServiceEntryFromUrl(trimmed);
  if (entry) return entry.name;

  try {
    const normalized = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(normalized).hostname.replace(/^www\./, '');
    const mainPart = host.split('.')[0];
    if (mainPart && mainPart.length >= 2) {
      return mainPart.charAt(0).toUpperCase() + mainPart.slice(1);
    }
  } catch {
    // ignore invalid URL
  }
  return '';
}

function detectColorForUrl(rawUrl: string | undefined, fallbackIndex: number): { bg: string; fg: string } {
  if (rawUrl) {
    const entry = detectServiceEntryFromUrl(rawUrl);
    if (entry) {
      return { bg: entry.color, fg: getAutoContrastColor(entry.color) };
    }
  }
  const fallback = CARD_COLOR_PALETTE[fallbackIndex % CARD_COLOR_PALETTE.length]!;
  return fallback;
}

function inferSaveInputFromForm(
  rawUrl: string,
  rawTitle: string,
  existingId?: string,
): SaveItemInput {
  const trimmed = rawUrl.trim();
  const label = rawTitle.trim() || detectServiceNameFromUrl(trimmed) || 'Account';

  if (trimmed.toLowerCase().startsWith('tel:') || /^\+?[0-9\-\s()]{7,}$/.test(trimmed)) {
    return { id: existingId, type: 'phone', label, value: trimmed };
  }
  if (trimmed.toLowerCase().startsWith('mailto:') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { id: existingId, type: 'email', label, value: trimmed };
  }

  const serviceEntry = detectServiceEntryFromUrl(trimmed);
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);

  if (serviceEntry) {
    const valueWithScheme = hasScheme ? trimmed : `https://${trimmed}`;
    return {
      id: existingId,
      type: 'sns',
      service: serviceEntry.serviceKey,
      label,
      value: valueWithScheme,
    };
  }

  return {
    id: existingId,
    type: 'url',
    label,
    value: trimmed,
  };
}

function deriveVerificationBadge(sessionId: string): { emoji: string; code: string } {
  let hash = 2166136261;
  for (let i = 0; i < sessionId.length; i += 1) {
    hash ^= sessionId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  const emoji = VERIFY_EMOJIS[unsigned % VERIFY_EMOJIS.length] ?? '✨';
  const num = 100 + ((unsigned >>> 8) % 900);
  return { emoji, code: String(num) };
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ja-JP', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/** 受信リンクごとの色（ブランド色 → hue → パレット）を並べた色列 */
function resolveIncomingGradientStops(links: SafeLink[]): string[] {
  const colors = links.map((link, idx) => {
    const entry = detectServiceEntryFromUrl(link.value) || detectServiceEntryFromUrl(link.domain);
    if (entry) return entry.color;
    if (typeof link.hue === 'number' && Number.isFinite(link.hue)) {
      return hslToHex(link.hue, 72, 50);
    }
    return CARD_COLOR_PALETTE[idx % CARD_COLOR_PALETTE.length]!.bg;
  });
  return normalizeGradientStops(colors);
}

function resolveIncomingAccentColor(links: SafeLink[]): string {
  const first = links[0];
  if (!first) return '#1d9bf0';
  const entry = detectServiceEntryFromUrl(first.value) || detectServiceEntryFromUrl(first.domain);
  if (entry) return entry.color;
  if (typeof first.hue === 'number' && Number.isFinite(first.hue)) {
    return hslToHex(first.hue, 72, 50);
  }
  return '#1d9bf0';
}

// ============================================================================
// 引き継ぎクエリエンコード / デコード（main.ts 互換）
// ============================================================================

function encodeUtf8Base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeUtf8Base64Url(encoded: string): string {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function decodeShareProfileParam(encoded: string): SharedProfilePayload | null {
  try {
    const json = decodeUtf8Base64Url(encoded.trim());
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    const rawItems = Array.isArray(obj.items) ? obj.items : [];
    const rawTemplates = Array.isArray(obj.templates) ? obj.templates : [];

    const items: SharedProfilePayload['items'] = [];
    for (const entry of rawItems) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const id = typeof e.id === 'string' && e.id.trim() ? e.id.trim() : '';
      const type =
        typeof e.type === 'string' && VALID_CONTACT_TYPES.has(e.type as ContactItem['type'])
          ? (e.type as ContactItem['type'])
          : null;
      const label = typeof e.label === 'string' && e.label.trim() ? e.label.trim() : '';
      const value = typeof e.value === 'string' && e.value.trim() ? e.value.trim() : '';
      if (!id || !type || !label || !value) continue;
      items.push({ id, type, label, value });
    }

    const templates: SharedProfilePayload['templates'] = [];
    for (const entry of rawTemplates) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const id = typeof e.id === 'string' && e.id.trim() ? e.id.trim() : '';
      const name = typeof e.name === 'string' && e.name.trim() ? e.name.trim() : '';
      const itemIds = Array.isArray(e.itemIds)
        ? e.itemIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];
      if (!id || !name || itemIds.length === 0) continue;
      templates.push({ id, name, itemIds });
    }

    if (items.length === 0 && templates.length === 0) {
      return null;
    }
    return { v: 1, items, templates };
  } catch {
    return null;
  }
}

export function notifyProfileRestored(itemCount: number, templateCount: number): void {
  const parts: string[] = [`${itemCount}件のアカウント`];
  if (templateCount > 0) {
    parts.push(`${templateCount}件のパッケージ`);
  }
  pendingRestoredToast = `${parts.join('・')}を復元しました`;
  if (mounted) {
    showMiniToast(pendingRestoredToast, 3200);
    pendingRestoredToast = null;
  }
}

export function bindManualTapTrigger(trigger: () => boolean): void {
  manualTapTrigger = trigger;
}

export function hydrateInitialData(
  items: ContactItem[],
  templates: Template[],
  history: ReceivedRecord[],
): void {
  currentItems = items.map((it) => ({ ...it }));
  currentTemplates = templates.map((tpl) => ({ ...tpl, itemIds: [...tpl.itemIds] }));
  currentHistory = history.map((rec) => ({
    ...rec,
    links: rec.links.map((l) => ({ ...l })),
  }));
  loadUiLocalState();
  rebuildModesFromStore();
  if (mounted) {
    buildWheelCards(currentModeIndex);
    renderAllCards(1);
    updateCenterTitle(true);
    renderHistoryView();
  }
}

// ============================================================================
// モードデータ再構築（store の実データ ↔ ダイヤルカード配列）
// ============================================================================

function rebuildModesFromStore(focusItemId?: string): void {
  const realAccountCards: DialCardItem[] = currentItems.map((it) => ({
    id: it.id,
    label: '',
    title: it.label,
    isAddCard: false,
    url: it.value,
    memo: itemMemos[it.id] ?? '',
    contactType: it.type,
  }));
  const accountPlusCount = Math.max(1, MIN_DIAL_SLOTS - realAccountCards.length);
  const accountPlusCards: DialCardItem[] = Array.from({ length: accountPlusCount }, (_, i) => ({
    id: `acc-add-${i}`,
    label: '+',
    title: 'アカウントを追加',
    isAddCard: true,
    url: '',
    memo: '',
  }));
  modes[0].items = [...realAccountCards, ...accountPlusCards];

  const realPackageCards: DialCardItem[] = currentTemplates.map((tpl) => ({
    id: tpl.id,
    label: '',
    title: tpl.name,
    isAddCard: false,
    accountIds: [...tpl.itemIds],
  }));
  const packagePlusCount = Math.max(1, MIN_DIAL_SLOTS - realPackageCards.length);
  const packagePlusCards: DialCardItem[] = Array.from({ length: packagePlusCount }, (_, i) => ({
    id: `pkg-add-${i}`,
    label: '+',
    title: 'パッケージを追加',
    isAddCard: true,
    accountIds: [],
  }));
  modes[1].items = [...realPackageCards, ...packagePlusCards];

  if (focusItemId) {
    const activeItems = modes[currentModeIndex].items;
    const foundIdx = activeItems.findIndex((c) => c.id === focusItemId);
    if (foundIdx >= 0) {
      currentPos = -foundIdx;
      modes[currentModeIndex].savedPos = currentPos;
      lastDetent = Math.round(currentPos);
    }
  } else {
    const activeLen = modes[currentModeIndex].items.length;
    currentPos = clampPosForTotal(currentPos, activeLen);
    modes[currentModeIndex].savedPos = currentPos;
    lastDetent = Math.round(currentPos);
  }

  // 非アクティブ側モードの savedPos もアイテム数変更後にクランプしておく
  const otherModeIdx: 0 | 1 = currentModeIndex === 0 ? 1 : 0;
  modes[otherModeIdx].savedPos = clampPosForTotal(
    modes[otherModeIdx].savedPos,
    modes[otherModeIdx].items.length,
  );
}

function getItemAccentColor(modeIndex: 0 | 1, itemIndex: number): { bg: string; fg: string } {
  const mode = modes[modeIndex];
  const item = mode.items[itemIndex];
  if (!item || item.isAddCard) {
    return ADD_CARD_COLOR;
  }
  if (modeIndex === 0) {
    return detectColorForUrl(item.url, itemIndex);
  }
  // パッケージはグラデーションの基準色（下端＝「！」の点の色）
  const gradient = getPackageGradient(itemIndex);
  if (gradient) {
    return { bg: gradient.base, fg: getAutoContrastColor(averageColor(gradient.stops)) };
  }
  return CARD_COLOR_PALETTE[itemIndex % CARD_COLOR_PALETTE.length]!;
}

/** パッケージ（itemIndex）の構成アカウント色から素のグラデーション色列を作る */
function getRawPackageStops(itemIndex: number): string[] {
  const item = modes[1].items[itemIndex];
  if (!item || item.isAddCard) return [];
  const colors = (item.accountIds ?? [])
    .map((accId) => getAccountColorById(accId))
    .filter((c) => c.length > 0);
  if (colors.length === 0) {
    colors.push(CARD_COLOR_PALETTE[itemIndex % CARD_COLOR_PALETTE.length]!.bg);
  }
  // 1色しかないパッケージは単色のまま（グラデーション化しない）
  return normalizeGradientStops(colors);
}

/**
 * 全パッケージのグラデーションを、隣り合うパッケージと配色が完全一致しないよう決定する。
 * ダイヤルは 5 枚以上で循環するため、末尾と先頭の隣接も考慮する。
 */
function computePackageGradients(): Array<PackageGradient | null> {
  const items = modes[1].items;
  const total = items.length;
  const result: Array<PackageGradient | null> = items.map(() => null);
  const circular = isCircularMode(total);

  for (let i = 0; i < total; i += 1) {
    const item = items[i]!;
    if (item.isAddCard) continue;
    const raw = getRawPackageStops(i);
    const prev = i > 0 ? result[i - 1] : null;
    // 循環時は「最後のパッケージ」と「先頭のパッケージ」も隣同士
    const wrapNeighbor = circular && i === total - 1 ? result[0] : null;

    let chosen = raw;
    for (let k = 0; k < 12; k += 1) {
      const candidate = variantGradientStops(raw, k);
      const clashPrev = prev ? isSameColorScheme(candidate, prev.stops) : false;
      const clashWrap = wrapNeighbor ? isSameColorScheme(candidate, wrapNeighbor.stops) : false;
      if (!clashPrev && !clashWrap) {
        chosen = candidate;
        break;
      }
    }
    result[i] = makePackageGradient(chosen);
  }
  return result;
}

let packageGradientCache: { key: string; list: Array<PackageGradient | null> } | null = null;

function getPackageGradient(itemIndex: number): PackageGradient | null {
  const key = JSON.stringify([
    modes[1].items.map((it) => [it.id, it.isAddCard, it.accountIds ?? []]),
    modes[0].items.map((it) => [it.id, it.url ?? '']),
  ]);
  if (!packageGradientCache || packageGradientCache.key !== key) {
    packageGradientCache = { key, list: computePackageGradients() };
  }
  return packageGradientCache.list[itemIndex] ?? null;
}

function getAccountColorById(accId: string): string {
  const idx = modes[0].items.findIndex((a) => a.id === accId);
  if (idx === -1) return '';
  return getItemAccentColor(0, idx).bg;
}

// ============================================================================
// ダイヤル計算・描画（5枚以上は無限循環、1〜4枚は重複なしの有限扇形）
// ============================================================================

function isCircularMode(total: number): boolean {
  return total >= 5;
}

function clampPosForTotal(pos: number, total: number): number {
  if (total <= 1) return 0;
  if (isCircularMode(total)) return pos;
  return Math.max(-(total - 1), Math.min(0, pos));
}

function applyRubberBandPos(rawPos: number, total: number): number {
  if (total <= 1) return rawPos * 0.16;
  if (isCircularMode(total)) return rawPos;
  const minPos = -(total - 1);
  if (rawPos > 0) return rawPos * 0.28;
  if (rawPos < minPos) return minPos + (rawPos - minPos) * 0.28;
  return rawPos;
}

function getSlotCountForMode(itemCount: number): number {
  return Math.max(0, itemCount);
}

function getItemIndexForSlot(modeIndex: 0 | 1, slotIdx: number): number {
  const len = modes[modeIndex].items.length;
  if (len <= 0) return -1;
  return ((slotIdx % len) + len) % len;
}

function getItemForSlot(modeIndex: 0 | 1, slotIdx: number): DialCardItem | undefined {
  const itemIdx = getItemIndexForSlot(modeIndex, slotIdx);
  return itemIdx >= 0 ? modes[modeIndex].items[itemIdx] : undefined;
}

function wrapSlot(offset: number, total: number): number {
  if (total <= 1) return 0;
  if (!isCircularMode(total)) return offset;
  const half = total / 2;
  return ((((offset + half) % total) + total) % total) - half;
}

function getCenterCardIndex(): number {
  const total = cardElements.length;
  if (total <= 1) return 0;
  const snappedPos = Math.round(currentPos);
  if (!isCircularMode(total)) {
    return Math.max(0, Math.min(total - 1, -snappedPos));
  }
  return (((-snappedPos) % total) + total) % total;
}

function buildWheelCards(modeIndex: 0 | 1): void {
  dialWheel.innerHTML = '';
  const mode = modes[modeIndex];
  const itemCount = mode.items.length;
  const slotCount = getSlotCountForMode(itemCount);

  cardElements = Array.from({ length: slotCount }, (_, slotIdx) => {
    const itemIdx = slotIdx % itemCount;
    const item = mode.items[itemIdx]!;
    const card = document.createElement('div');
    card.className = 'card-item' + (mode.cardClass ? ` ${mode.cardClass}` : '');
    if (item.isAddCard) card.classList.add('is-add-card');
    card.dataset.index = String(slotIdx);
    card.dataset.itemIndex = String(itemIdx);
    card.dataset.itemId = item.id;

    const palette = getItemAccentColor(modeIndex, itemIdx);
    card.style.setProperty('--card-accent', palette.bg);
    card.style.setProperty('--card-accent-fg', palette.fg);

    const pkgGradient = modeIndex === 1 && !item.isAddCard ? getPackageGradient(itemIdx) : null;
    // パッケージは常に 2 色変数（--g1 下端 / --g2 上端）で描画する。
    // 単色パッケージは --g1 = --g2 なので見た目は単色のまま。
    // 2 変数を @property で登録しているため、構成変更時に色が滑らかに遷移する。
    if (pkgGradient) {
      card.classList.add('has-gradient');
      const g1 = pkgGradient.base;
      const g2 = pkgGradient.tip;
      applyCardGradientWithTransition(card, item.id, g1, g2);
      if (isDarkHexColor(averageColor(pkgGradient.stops))) {
        card.classList.add('is-dark-accent');
      }
    } else if (isDarkHexColor(palette.bg)) {
      card.classList.add('is-dark-accent');
    }

    if (item.label) {
      const label = document.createElement('span');
      label.className = 'card-label';
      label.textContent = item.label;
      card.appendChild(label);
    }

    if (modeIndex === 1 && !item.isAddCard && item.accountIds && item.accountIds.length > 0) {
      const dotsWrap = document.createElement('div');
      dotsWrap.className = 'card-pkg-dots';
      item.accountIds.slice(0, 6).forEach((accId) => {
        const dot = document.createElement('span');
        dot.className = 'card-pkg-dot';
        const c = getAccountColorById(accId);
        if (c) dot.style.setProperty('--dot-color', c);
        dotsWrap.appendChild(dot);
      });
      card.appendChild(dotsWrap);
    }

    dialWheel.appendChild(card);
    return card;
  });
  if (modeIndex === 1) packageColorsInitialized = true;
}

// ----------------------------------------------------------------------------
// パッケージ色の滑らかな遷移
// ----------------------------------------------------------------------------

/** 直前に描画したパッケージ色（item.id → [下端, 上端]）。再構築後の遷移の起点にする。 */
const lastPackageColors = new Map<string, [string, string]>();
/** 初回描画（起動直後）はアニメーションさせないためのフラグ */
let packageColorsInitialized = false;

function setCardGradientVars(card: HTMLDivElement, g1: string, g2: string): void {
  card.style.setProperty('--g1', g1);
  card.style.setProperty('--g2', g2);
  // 中間色（OKLCH 補間）も @property 登録済みなので、3点まとめて滑らかに遷移する
  card.style.setProperty('--gm', g1 === g2 ? g1 : vividMidpoint(g1, g2));
}

/**
 * カードへ最終色を設定する。前回色が分かっていれば前回色から描画を始め、
 * 次フレームで最終色へ切り替えて CSS トランジション（@property --g1/--g2）で遷移させる。
 */
function applyCardGradientWithTransition(
  card: HTMLDivElement,
  itemId: string,
  g1: string,
  g2: string,
): void {
  card.dataset.g1 = g1;
  card.dataset.g2 = g2;
  const prev =
    lastPackageColors.get(itemId) ??
    // 新規作成されたパッケージは「＋」カードの灰色から色づく
    (packageColorsInitialized ? ([ADD_CARD_COLOR.bg, ADD_CARD_COLOR.bg] as [string, string]) : null);
  lastPackageColors.set(itemId, [g1, g2]);

  if (!prev || (prev[0] === g1 && prev[1] === g2)) {
    setCardGradientVars(card, g1, g2);
    return;
  }
  setCardGradientVars(card, prev[0], prev[1]);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (card.dataset.g1 === g1 && card.dataset.g2 === g2) {
        setCardGradientVars(card, g1, g2);
      }
    });
  });
}

/** 詳細編集中のライブプレビュー：構成アカウントから2色を出してカードへ反映（遷移付き） */
function previewPackageColorsOnCard(card: HTMLDivElement, accountIds: string[]): void {
  const colors = accountIds.map((id) => getAccountColorById(id)).filter((c) => c.length > 0);
  if (colors.length === 0) return;
  const stops = normalizeGradientStops(colors);
  const g1 = stops[0]!;
  const g2 = stops[stops.length - 1]!;
  if (card.dataset.origG1 === undefined) {
    card.dataset.origG1 = card.dataset.g1 ?? g1;
    card.dataset.origG2 = card.dataset.g2 ?? g2;
    card.dataset.origAccent = card.style.getPropertyValue('--card-accent');
  }
  card.dataset.g1 = g1;
  card.dataset.g2 = g2;
  card.dataset.pkgPreviewDirty = '1';
  setCardGradientVars(card, g1, g2);
  card.style.setProperty('--card-accent', g1);
  syncActiveAccentFromCard(card);
}

/** 詳細を閉じる際：保存なら現在色を遷移起点として記録、キャンセルなら元の色へ戻す */
function settlePackagePreviewOnClose(card: HTMLDivElement): void {
  if (card.dataset.pkgPreviewDirty !== '1') return;
  const id = card.dataset.itemId ?? '';
  if (card.dataset.pkgPreviewCommit === '1') {
    if (id && card.dataset.g1 && card.dataset.g2) {
      lastPackageColors.set(id, [card.dataset.g1, card.dataset.g2]);
    }
  } else {
    const g1 = card.dataset.origG1 ?? card.dataset.g1 ?? '';
    const g2 = card.dataset.origG2 ?? card.dataset.g2 ?? '';
    card.dataset.g1 = g1;
    card.dataset.g2 = g2;
    setCardGradientVars(card, g1, g2);
    if (card.dataset.origAccent) card.style.setProperty('--card-accent', card.dataset.origAccent);
    syncActiveAccentFromCard(card);
  }
  delete card.dataset.pkgPreviewDirty;
  delete card.dataset.pkgPreviewCommit;
  delete card.dataset.origG1;
  delete card.dataset.origG2;
  delete card.dataset.origAccent;
}

function syncActiveAccentFromCard(card: HTMLDivElement): void {
  const accent = card.style.getPropertyValue('--card-accent').trim();
  if (accent) {
    phoneFrame.style.setProperty('--active-accent', accent);
    phoneFrame.style.setProperty('--active-accent-fg', getAutoContrastColor(accent));
  }
  applyActiveGradientFromCard(card);
}

/**
 * 中央カードがパッケージならそのグラデーションを phoneFrame へ伝播する。
 * 送信「！」/「i」の点・波紋・ハロー・相手確認アバター等はこの変数を参照する。
 */
function applyActiveGradientFromCard(card: HTMLDivElement | undefined): void {
  const g1 = card?.classList.contains('has-gradient') ? (card.dataset.g1 ?? '') : '';
  const g2 = card?.classList.contains('has-gradient') ? (card.dataset.g2 ?? '') : '';
  // 単色パッケージ（g1 = g2）は従来どおり単色扱い
  if (g1 && g2 && g1 !== g2) {
    phoneFrame.style.setProperty('--active-gradient', buildGradientCss([g1, g2]));
    phoneFrame.style.setProperty('--active-accent-tip', g2);
    phoneFrame.classList.add('has-active-gradient');
  } else {
    phoneFrame.style.removeProperty('--active-gradient');
    phoneFrame.style.removeProperty('--active-accent-tip');
    phoneFrame.classList.remove('has-active-gradient');
  }
}

function getSubtitleForCard(item: DialCardItem | undefined): string {
  if (!item) return '';
  if (item.isAddCard) {
    return currentModeIndex === 0
      ? '＋ をタップしてSNSや連絡先を登録'
      : '＋ をタップして連絡先をひとつにまとめる';
  }
  return 'タップで編集 ・ 上に引き上げて送信';
}

function updateCenterTitle(immediate = false): void {
  if (!centerTitle) return;
  const centerIdx = getCenterCardIndex();
  const item = getItemForSlot(currentModeIndex, centerIdx);
  const nextTitle = item?.title ?? '';
  const nextSubtitle = getSubtitleForCard(item);

  const activeCard = cardElements[centerIdx];
  if (activeCard) {
    const accent = activeCard.style.getPropertyValue('--card-accent').trim();
    if (accent) {
      const autoFg = getAutoContrastColor(accent);
      phoneFrame.style.setProperty('--active-accent', accent);
      phoneFrame.style.setProperty('--active-accent-fg', autoFg);
    }
    applyActiveGradientFromCard(activeCard);
  }

  if (nextTitle === displayedTitleText && !immediate) return;
  displayedTitleText = nextTitle;

  const isJapanese = /[^\x00-\x7F]/.test(nextTitle);

  if (immediate) {
    if (titleSwitchTimer !== null) window.clearTimeout(titleSwitchTimer);
    centerTitle.classList.remove('is-switching');
    centerTitle.classList.toggle('is-jp', isJapanese);
    centerTitle.textContent = nextTitle;
    if (centerSubtitle) {
      centerSubtitle.classList.remove('is-switching');
      centerSubtitle.textContent = nextSubtitle;
    }
    return;
  }

  centerTitle.classList.add('is-switching');
  centerSubtitle?.classList.add('is-switching');
  if (titleSwitchTimer !== null) window.clearTimeout(titleSwitchTimer);
  titleSwitchTimer = window.setTimeout(() => {
    centerTitle.classList.toggle('is-jp', isJapanese);
    centerTitle.textContent = nextTitle;
    centerTitle.classList.remove('is-switching');
    if (centerSubtitle) {
      centerSubtitle.textContent = nextSubtitle;
      centerSubtitle.classList.remove('is-switching');
    }
  }, 90);
}

function renderSingleCard(
  card: HTMLDivElement,
  index: number,
  total: number,
  pos: number,
  deploy: number,
  mode: DialModeConfig,
  spreadOffset = 0,
): void {
  let rel = wrapSlot(index + pos, total);

  if (spreadOffset !== 0 && rel !== 0) {
    rel += Math.sign(rel) * spreadOffset;
  }

  const x = rel * mode.slotWidth;
  const baseY = Math.pow(Math.abs(rel), 1.9) * mode.dropStep;
  const tilt = rel * mode.tiltStep;

  const clamped = Math.max(0, deploy);
  const sinkY = (1 - clamped) * 105;
  const scaleY = 0.02 + clamped * 0.98;
  const opacity = clamped <= 0.05 ? 0 : clamped < 0.2 ? (clamped - 0.05) / 0.15 : 1;

  card.style.zIndex = String(10 - Math.round(Math.abs(rel)));
  card.style.transform = `translate(${x}px, ${baseY + sinkY}px) rotate(${tilt}deg) scaleY(${scaleY})`;
  card.style.opacity = String(opacity);
}

function renderExclamationPose(
  heroCard: HTMLDivElement | undefined,
  progress: number,
  liftY: number,
  mode: DialModeConfig,
): void {
  const p = Math.max(0, Math.min(1, progress));

  const size = 300 - (300 - MERGED_CIRCLE_SIZE) * p;
  const circleBottom = -245 + (MERGED_CIRCLE_BASE_BOTTOM - -245) * p - liftY;
  bottomCircle.style.width = `${size}px`;
  bottomCircle.style.height = `${size}px`;
  bottomCircle.style.bottom = `${circleBottom}px`;
  bottomCircle.style.transform = 'translateX(-50%)';

  if (!heroCard) return;

  const moveY = -125 * p + liftY;
  const scaleY = 1 - (1 - 0.7) * p;
  const scaleX = 1 - (1 - mode.targetScaleX) * p;

  const borderY = 2 / scaleY;
  const borderX = 2 / scaleX;

  const targetRadius = 8 * p;
  const radiusX = targetRadius / scaleX;
  const radiusY = targetRadius / scaleY;

  heroCard.style.zIndex = '20';
  heroCard.style.borderTopWidth = `${borderY.toFixed(2)}px`;
  heroCard.style.borderBottomWidth = `${borderY.toFixed(2)}px`;
  heroCard.style.borderLeftWidth = `${borderX.toFixed(2)}px`;
  heroCard.style.borderRightWidth = `${borderX.toFixed(2)}px`;
  heroCard.style.borderRadius = `${radiusX.toFixed(1)}px / ${radiusY.toFixed(1)}px`;
  heroCard.style.transform = `translate(0px, ${moveY}px) rotate(0deg) scale(${scaleX}, ${scaleY})`;
  heroCard.style.opacity = '1';
}

function renderAllCards(deploy = 1, othersDeploy = deploy): void {
  const total = cardElements.length;
  const mode = modes[currentModeIndex];
  cardElements.forEach((card, index) => {
    if (index === activeCenterIndex && pullProgress > 0) {
      renderExclamationPose(card, pullProgress, liftOffsetY, mode);
    } else {
      renderSingleCard(card, index, total, currentPos, othersDeploy, mode);
    }
  });
}

function updateWheel(pos: number): void {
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

function startInertiaAndSnap(): void {
  const friction = 0.92;
  const snapThreshold = 0.018;
  const maxVelocity = 0.45;
  const total = cardElements.length;

  velocity = Math.max(-maxVelocity, Math.min(maxVelocity, velocity));

  function step(): void {
    const minPos = isCircularMode(total) ? -Infinity : -(Math.max(1, total) - 1);
    const maxPos = isCircularMode(total) ? Infinity : 0;

    if (Math.abs(velocity) > snapThreshold) {
      const nextPos = currentPos + velocity;
      if (!isCircularMode(total) && (nextPos > maxPos || nextPos < minPos)) {
        updateWheel(applyRubberBandPos(nextPos, total));
        velocity *= 0.45;
      } else {
        updateWheel(nextPos);
        velocity *= friction;
      }
      snapAnimId = requestAnimationFrame(step);
      return;
    }

    velocity = 0;
    const target = clampPosForTotal(Math.round(currentPos), total);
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

function snapToTargetPos(targetPos: number): void {
  if (snapAnimId !== null) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  velocity = 0;
  const clampedTarget = clampPosForTotal(targetPos, cardElements.length);

  function step(): void {
    const diff = clampedTarget - currentPos;
    if (Math.abs(diff) < 0.005) {
      updateWheel(clampedTarget);
      snapAnimId = null;
      return;
    }
    updateWheel(currentPos + diff * 0.24);
    snapAnimId = requestAnimationFrame(step);
  }

  snapAnimId = requestAnimationFrame(step);
}

function clearPullCircleInlineStyles(): void {
  bottomCircle.style.width = '';
  bottomCircle.style.height = '';
  bottomCircle.style.bottom = '';
  bottomCircle.style.transform = '';
  bottomCircle.style.opacity = '';
}

function resetHeroCardBorder(card: HTMLDivElement | undefined): void {
  if (!card) return;
  card.style.borderTopWidth = '';
  card.style.borderBottomWidth = '';
  card.style.borderLeftWidth = '';
  card.style.borderRightWidth = '';
  card.style.borderRadius = '';
  card.style.transformOrigin = '';
  card.style.opacity = '';
}

function clearCardLayoutStyles(card: HTMLDivElement | undefined): void {
  if (!card) return;
  card.style.width = '';
  card.style.height = '';
  card.style.marginLeft = '';
  card.style.bottom = '';
}

function showMiniToast(message: string, durationMs = 2600): void {
  if (!miniToast) return;
  miniToast.textContent = message;
  miniToast.classList.add('show');
  if (miniToastTimer !== null) window.clearTimeout(miniToastTimer);
  miniToastTimer = window.setTimeout(() => {
    miniToast.classList.remove('show');
    miniToastTimer = null;
  }, durationMs);
}

function clearSendCompleteTimers(): void {
  for (const id of sendCompleteTimers) {
    window.clearTimeout(id);
  }
  sendCompleteTimers = [];
}

// ============================================================================
// カード詳細展開（編集 / 新規追加インラインフォーム）
// ============================================================================

function renderExpandedInterpolated(
  card: HTMLDivElement,
  index: number,
  t: number,
  mode: DialModeConfig,
  extraOffsetY = 0,
): void {
  const total = cardElements.length;
  const rel = wrapSlot(index + currentPos, total);

  const startXPos = rel * mode.slotWidth;
  const startYPos = Math.pow(Math.abs(rel), 1.9) * mode.dropStep;
  const startTilt = rel * mode.tiltStep;
  const startBottom = 76;

  const frameW = phoneFrame.clientWidth;
  const frameH = phoneFrame.clientHeight;
  const targetW = Math.min(296, frameW - 64);
  const targetH = Math.min(530, frameH - 180);
  const targetBottom = Math.round((frameH - targetH) / 2) + 8;

  const curW = mode.baseWidth + (targetW - mode.baseWidth) * t;
  const curH = mode.baseHeight + (targetH - mode.baseHeight) * t;
  const curBottom = startBottom + (targetBottom - startBottom) * t;

  const x = startXPos * (1 - t);
  const y = startYPos * (1 - t) + extraOffsetY;
  const tilt = startTilt * (1 - t);

  card.style.width = `${curW.toFixed(1)}px`;
  card.style.height = `${curH.toFixed(1)}px`;
  card.style.marginLeft = `${(-curW / 2).toFixed(1)}px`;
  card.style.bottom = `${curBottom.toFixed(1)}px`;
  card.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
  card.style.opacity = '1';
}

function showInlineDetailError(message: string): void {
  const card = cardElements[expandedCardIndex];
  if (!card) return;
  const errEl = card.querySelector<HTMLDivElement>('.detail-form-error');
  if (!errEl) return;
  errEl.textContent = message;
  errEl.classList.add('show');
  delete card.dataset.pkgPreviewCommit;
  playClickTick(680);
}

function clearInlineDetailError(): void {
  const card = cardElements[expandedCardIndex];
  if (!card) return;
  const errEl = card.querySelector<HTMLDivElement>('.detail-form-error');
  if (!errEl) return;
  errEl.textContent = '';
  errEl.classList.remove('show');
}

function openActionConfirmModal(options: ActionConfirmOptions): void {
  if (!actionConfirmModal) return;
  const {
    kicker = '確認',
    title = '保存しますか？',
    sub = '',
    cancelText = '保存しない',
    okText = '保存する',
    isDanger = false,
    onOk = null,
    onCancel = null,
  } = options;

  if (actionConfirmKicker) actionConfirmKicker.textContent = kicker;
  if (actionConfirmTitle) actionConfirmTitle.textContent = title;
  if (actionConfirmSub) actionConfirmSub.textContent = sub;
  if (actionConfirmCancelBtn) actionConfirmCancelBtn.textContent = cancelText;
  if (actionConfirmOkBtn) {
    actionConfirmOkBtn.textContent = okText;
    actionConfirmOkBtn.classList.toggle('is-danger', Boolean(isDanger));
  }

  onActionConfirmOk = onOk;
  onActionConfirmCancel = onCancel;
  isActionConfirmOpen = true;

  playClickTick(1160);
  actionConfirmModal.classList.add('open');
  actionConfirmModal.setAttribute('aria-hidden', 'false');
}

function closeActionConfirmModal(): void {
  isActionConfirmOpen = false;
  if (actionConfirmModal) {
    actionConfirmModal.classList.remove('open');
    actionConfirmModal.setAttribute('aria-hidden', 'true');
  }
  onActionConfirmOk = null;
  onActionConfirmCancel = null;
}

function buildCardDetailForm(card: HTMLDivElement, cardIdx: number): void {
  const existing = card.querySelector('.card-detail-form');
  if (existing) existing.remove();

  const item = getItemForSlot(currentModeIndex, cardIdx);
  if (!item) return;

  const isNew = item.isAddCard;
  const isAccountMode = currentModeIndex === 0;

  const form = document.createElement('div');
  form.className = 'card-detail-form';

  // フォーム内のタッチ・クリック操作が背面のスワイプ判定に奪われないようにする
  (['click', 'touchstart'] as const).forEach((evtName) => {
    form.addEventListener(evtName, (e) => {
      e.stopPropagation();
    });
  });

  // 展開カード内部の非入力領域でも下スワイプで滑らかに閉じられるように対応
  let formSwipePointerId: number | null = null;
  let formSwipeStartX = 0;
  let formSwipeStartY = 0;
  let formSwipeDeltaY = 0;

  form.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'input, textarea, label, button, .pkg-stack-list, .pkg-picker-list, .detail-quick-chips',
      )
    ) {
      return;
    }
    if (
      formSwipePointerId !== null ||
      !isDetailOpen ||
      isTransitioning ||
      isDetailEditing ||
      isActionConfirmOpen
    ) {
      return;
    }
    formSwipePointerId = e.pointerId;
    formSwipeStartX = e.clientX;
    formSwipeStartY = e.clientY;
    formSwipeDeltaY = 0;
    form.setPointerCapture(e.pointerId);
  });

  form.addEventListener('pointermove', (e) => {
    e.stopPropagation();
    if (e.pointerId !== formSwipePointerId || !isDetailOpen || isTransitioning) return;
    const dx = e.clientX - formSwipeStartX;
    const dy = e.clientY - formSwipeStartY;
    formSwipeDeltaY = dy;
    const downPull = Math.max(0, dy);
    if (downPull > 0 && Math.abs(dy) >= Math.abs(dx) * 0.8) {
      const followY = Math.min(72, downPull * 0.55);
      renderExpandedInterpolated(card, cardIdx, 1, modes[currentModeIndex], followY);
    }
  });

  const handleFormSwipeEnd = (e: PointerEvent): void => {
    e.stopPropagation();
    if (e.pointerId !== formSwipePointerId) return;
    formSwipePointerId = null;
    if (form.hasPointerCapture(e.pointerId)) {
      form.releasePointerCapture(e.pointerId);
    }
    if (formSwipeDeltaY >= 45) {
      const currentFollowY = Math.min(72, Math.max(0, formSwipeDeltaY) * 0.55);
      requestCloseDetailWithGuard(currentFollowY);
    } else if (isDetailOpen && !isTransitioning) {
      renderExpandedInterpolated(card, cardIdx, 1, modes[currentModeIndex], 0);
    }
  };

  form.addEventListener('pointerup', handleFormSwipeEnd);
  form.addEventListener('pointercancel', handleFormSwipeEnd);

  // パターン A：アカウント詳細・新規追加フォーム
  if (isAccountMode) {
    const initialUrl = isNew ? '' : (item.url ?? '');
    const initialTitle = isNew ? '' : (item.title ?? '');
    const initialMemo = isNew ? '' : (item.memo ?? '');

    const quickChipsMarkup = isNew
      ? `
      <div class="detail-quick-chips" role="group" aria-label="SNSプリセット">
        ${QUICK_SNS_CHIPS.map(
          (chip) =>
            `<button type="button" class="detail-quick-chip" data-prefix="${escapeHtml(chip.prefix)}" data-label="${escapeHtml(chip.label)}" data-color="${escapeHtml(chip.color)}">${escapeHtml(chip.label)}</button>`,
        ).join('')}
      </div>`
      : '';

    form.innerHTML = `
      <div class="detail-top-actions">
        <button type="button" class="detail-icon-btn copy-btn ${isNew ? 'hidden' : ''}" aria-label="URLをコピー" title="URLをコピー">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
            <rect x="9" y="9" width="11" height="11" rx="1.5" stroke="currentColor" stroke-width="1.3"/>
            <path d="M5 15H4.5C3.67 15 3 14.33 3 13.5V4.5C3 3.67 3.67 3 4.5 3H13.5C14.33 3 15 3.67 15 4.5V5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
          </svg>
        </button>
        <button type="button" class="detail-icon-btn delete-btn ${isNew ? 'hidden' : ''}" aria-label="削除">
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

      <div class="detail-form-error" role="alert"></div>

      <div class="detail-field-group">
        <label class="detail-field-label" for="detail-acc-url">URL / 連絡先</label>
        <input id="detail-acc-url" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="detail-input url-input" placeholder="https://... / メール / 電話番号" value="${escapeHtml(initialUrl)}" />
        ${quickChipsMarkup}
      </div>

      <div class="detail-field-group">
        <label class="detail-field-label" for="detail-acc-title">サービス名</label>
        <input id="detail-acc-title" type="text" class="detail-input title-input" placeholder="例: Instagram" value="${escapeHtml(initialTitle)}" />
      </div>

      <div class="detail-memo-group">
        <label class="detail-field-label" for="detail-acc-memo">メモ</label>
        <textarea id="detail-acc-memo" class="detail-textarea memo-input" placeholder="自分用の覚書（任意）">${escapeHtml(initialMemo)}</textarea>
      </div>
    `;

    const urlInput = form.querySelector<HTMLInputElement>('.url-input')!;
    const titleInput = form.querySelector<HTMLInputElement>('.title-input')!;
    const memoInput = form.querySelector<HTMLTextAreaElement>('.memo-input')!;
    const copyBtn = form.querySelector<HTMLButtonElement>('.copy-btn')!;
    const deleteBtn = form.querySelector<HTMLButtonElement>('.delete-btn')!;
    const saveBtn = form.querySelector<HTMLButtonElement>('.save-btn')!;

    let isTitleManuallyEdited = !isNew && Boolean(initialTitle);

    const syncLiveAccentFromUrl = (rawValue: string): void => {
      const entry = detectServiceEntryFromUrl(rawValue);
      if (!entry) return;
      card.style.setProperty('--card-accent', entry.color);
      card.style.setProperty('--card-accent-fg', getAutoContrastColor(entry.color));
      card.classList.toggle('is-dark-accent', isDarkHexColor(entry.color));
    };

    [urlInput, titleInput, memoInput].forEach((el) => {
      el.addEventListener('focus', () => {
        isDetailEditing = true;
        clearInlineDetailError();
      });
      el.addEventListener('blur', () => {
        window.setTimeout(() => {
          if (!form.contains(document.activeElement)) {
            isDetailEditing = false;
          }
        }, 100);
      });
    });

    titleInput.addEventListener('input', () => {
      isTitleManuallyEdited = titleInput.value.trim().length > 0;
    });

    urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        titleInput.focus();
      }
    });

    titleInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveBtn.click();
      }
    });

    urlInput.addEventListener('input', () => {
      syncLiveAccentFromUrl(urlInput.value);
      if (isTitleManuallyEdited) return;
      const detected = detectServiceNameFromUrl(urlInput.value);
      if (detected) titleInput.value = detected;
    });

    form.querySelectorAll<HTMLButtonElement>('.detail-quick-chip').forEach((chipBtn) => {
      chipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prefix = chipBtn.dataset.prefix ?? '';
        const label = chipBtn.dataset.label ?? '';
        playClickTick(1180);
        urlInput.value = prefix;
        if (!isTitleManuallyEdited && label) {
          titleInput.value = label;
        }
        syncLiveAccentFromUrl(prefix);
        urlInput.focus();
        urlInput.setSelectionRange(prefix.length, prefix.length);
      });
    });

    copyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = urlInput.value.trim() || item.url || '';
      if (!val) return;
      playClickTick(1160);
      copyTextToClipboard(val, 'URLをコピーしました');
    });

    const commitAccountSave = (): void => {
      clearInlineDetailError();
      const rawUrl = urlInput.value.trim();
      const rawTitle = titleInput.value.trim();
      const rawMemo = memoInput.value.trim();

      if (isNew && !rawUrl && !rawTitle && !rawMemo) {
        closeCardDetail(0);
        return;
      }

      if (!rawUrl) {
        showInlineDetailError('URLを入力してください');
        return;
      }

      const saveInput = inferSaveInputFromForm(rawUrl, rawTitle, isNew ? undefined : item.id);
      pendingSaveMemo = {
        existingId: isNew ? undefined : item.id,
        memo: rawMemo,
        prevIds: new Set(currentItems.map((it) => it.id)),
      };
      pendingDetailClose = true;
      playClickTick(1320);
      boundHandlers?.onSaveItem(saveInput);
    };

    const executeAccountDelete = (): void => {
      delete itemMemos[item.id];
      saveMemosToStorage();
      pendingDetailClose = true;
      boundHandlers?.onDeleteItem(item.id);
    };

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
      save: commitAccountSave,
    };

    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      commitAccountSave();
    });

    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetName = titleInput.value.trim() || item.title || 'このアカウント';
      openActionConfirmModal({
        kicker: '削除の確認',
        title: '削除しますか？',
        sub: `「${targetName}」を削除します。この操作は取り消せません。`,
        cancelText: 'キャンセル',
        okText: '削除する',
        isDanger: true,
        onOk: executeAccountDelete,
      });
    });

    card.appendChild(form);
    return;
  }

  // パターン B：パッケージ詳細・新規追加（縦積みスタック）
  const initialPkgTitle = isNew ? '' : (item.title ?? '');
  const initialAccountIds = isNew ? [] : [...(item.accountIds ?? [])];
  let workingAccountIds = [...initialAccountIds];

  form.innerHTML = `
    <div class="pkg-header-row">
      <div class="pkg-title-group">
        <label class="detail-field-label" for="detail-pkg-title">パッケージ名</label>
        <input id="detail-pkg-title" type="text" class="detail-input title-input" placeholder="例: Work" value="${escapeHtml(initialPkgTitle)}" />
      </div>
      <div class="pkg-top-actions">
        <button type="button" class="detail-icon-btn delete-btn ${isNew ? 'hidden' : ''}" aria-label="削除">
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

    <div class="detail-form-error" role="alert"></div>

    <div class="pkg-stack-wrapper">
      <div class="pkg-stack-list"></div>
      <button type="button" class="pkg-add-trigger" aria-label="アカウントを追加">＋</button>

      <div class="pkg-picker-drawer">
        <div class="pkg-picker-header">
          <span>アカウントを選択</span>
          <button type="button" class="pkg-picker-close" aria-label="閉じる">×</button>
        </div>
        <div class="pkg-picker-list"></div>
      </div>
    </div>
  `;

  const titleInput = form.querySelector<HTMLInputElement>('.title-input')!;
  const deleteBtn = form.querySelector<HTMLButtonElement>('.delete-btn')!;
  const saveBtn = form.querySelector<HTMLButtonElement>('.save-btn')!;
  const stackList = form.querySelector<HTMLDivElement>('.pkg-stack-list')!;
  const addTrigger = form.querySelector<HTMLButtonElement>('.pkg-add-trigger')!;
  const pickerDrawer = form.querySelector<HTMLDivElement>('.pkg-picker-drawer')!;
  const pickerClose = form.querySelector<HTMLButtonElement>('.pkg-picker-close')!;
  const pickerList = form.querySelector<HTMLDivElement>('.pkg-picker-list')!;

  titleInput.addEventListener('focus', () => {
    isDetailEditing = true;
    clearInlineDetailError();
  });
  titleInput.addEventListener('blur', () => {
    window.setTimeout(() => {
      if (!form.contains(document.activeElement)) {
        isDetailEditing = false;
      }
    }, 100);
  });
  titleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      titleInput.blur();
    }
  });

  const getAvailableAccounts = (): DialCardItem[] =>
    modes[0].items.filter((acc) => !acc.isAddCard);

  function renderPackageStack(): void {
    stackList.innerHTML = '';
    const allAccounts = getAvailableAccounts();

    if (workingAccountIds.length === 0) {
      stackList.innerHTML = `<div class="pkg-empty-hint">下の「＋」からアカウントを追加</div>`;
      return;
    }

    workingAccountIds.forEach((accId) => {
      const acc = allAccounts.find((a) => a.id === accId);
      if (!acc) return;

      const row = document.createElement('div');
      row.className = 'pkg-stack-item';
      const memoText = acc.memo ? escapeHtml(acc.memo) : '';
      const urlText = acc.url ? escapeHtml(acc.url) : 'URL未設定';
      const swatchColor = getAccountColorById(acc.id);

      row.innerHTML = `
        <button type="button" class="pkg-item-remove" aria-label="外す">×</button>
        <div class="pkg-item-main">
          <div class="pkg-item-swatch" style="--swatch-color: ${swatchColor};"></div>
          <div class="pkg-item-texts">
            <div class="pkg-item-title">${escapeHtml(acc.title)}</div>
            ${memoText ? `<div class="pkg-item-memo">${memoText}</div>` : ''}
          </div>
        </div>
        <div class="pkg-item-url">${urlText}</div>
      `;

      row.querySelector<HTMLButtonElement>('.pkg-item-remove')?.addEventListener('click', (e) => {
        e.stopPropagation();
        workingAccountIds = workingAccountIds.filter((id) => id !== accId);
        playClickTick(950);
        renderPackageStack();
        if (!isNew) previewPackageColorsOnCard(card, workingAccountIds);
      });

      stackList.appendChild(row);
    });
  }

  function renderAccountPicker(): void {
    pickerList.innerHTML = '';
    const allAccounts = getAvailableAccounts();

    if (allAccounts.length === 0) {
      pickerList.innerHTML = `<div class="pkg-empty-hint">追加できるアカウントがありません</div>`;
      return;
    }

    allAccounts.forEach((acc) => {
      const alreadyAdded = workingAccountIds.includes(acc.id);
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'pkg-picker-option' + (alreadyAdded ? ' is-added' : '');
      opt.disabled = alreadyAdded;

      const swatchColor = getAccountColorById(acc.id);
      const subText = [acc.memo, acc.url].filter(Boolean).join(' / ') || '詳細なし';
      opt.innerHTML = `
        <div class="pkg-item-swatch" style="width:26px;height:26px;--swatch-color:${swatchColor};"></div>
        <div class="pkg-picker-option-info">
          <div class="pkg-picker-option-title">${escapeHtml(acc.title)}${alreadyAdded ? '（追加済み）' : ''}</div>
          <div class="pkg-picker-option-sub">${escapeHtml(subText)}</div>
        </div>
      `;

      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        if (alreadyAdded) return;
        workingAccountIds.push(acc.id);
        clearInlineDetailError();
        playClickTick(1200);
        pickerDrawer.classList.remove('open');
        renderPackageStack();
        if (!isNew) previewPackageColorsOnCard(card, workingAccountIds);
        requestAnimationFrame(() => {
          stackList.scrollTop = stackList.scrollHeight;
        });
      });

      pickerList.appendChild(opt);
    });
  }

  addTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1100);
    renderAccountPicker();
    pickerDrawer.classList.add('open');
  });

  pickerClose.addEventListener('click', (e) => {
    e.stopPropagation();
    pickerDrawer.classList.remove('open');
  });

  const commitPackageSave = (): void => {
    clearInlineDetailError();
    const rawTitle = titleInput.value.trim();

    if (isNew && !rawTitle && workingAccountIds.length === 0) {
      closeCardDetail(0);
      return;
    }

    if (workingAccountIds.length === 0) {
      showInlineDetailError('アカウントを1件以上追加してください');
      return;
    }

    const templateToSave: Template = {
      id: isNew ? `preset-${Date.now()}` : item.id,
      name: rawTitle || 'Package',
      itemIds: [...workingAccountIds],
    };

    pendingDetailClose = true;
    playClickTick(1320);
    card.dataset.pkgPreviewCommit = '1';
    boundHandlers?.onSaveTemplate(templateToSave);
  };

  const executePackageDelete = (): void => {
    pendingDetailClose = true;
    boundHandlers?.onDeleteTemplate(item.id);
  };

  activeDetailSession = {
    isNew,
    hasChanges() {
      const curTitle = titleInput.value.trim();
      const accountsChanged =
        workingAccountIds.length !== initialAccountIds.length ||
        workingAccountIds.some((id, idx) => id !== initialAccountIds[idx]);
      if (isNew) {
        return Boolean(curTitle || workingAccountIds.length > 0);
      }
      return curTitle !== initialPkgTitle.trim() || accountsChanged;
    },
    save: commitPackageSave,
  };

  saveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    commitPackageSave();
  });

  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const targetName = titleInput.value.trim() || item.title || 'このパッケージ';
    openActionConfirmModal({
      kicker: '削除の確認',
      title: '削除しますか？',
      sub: `「${targetName}」を削除します。この操作は取り消せません。`,
      cancelText: 'キャンセル',
      okText: '削除する',
      isDanger: true,
      onOk: executePackageDelete,
    });
  });

  renderPackageStack();
  card.appendChild(form);
}

function openCardDetail(cardIdx: number): void {
  if (isTransitioning || isDetailOpen || isMenuOpen || isSendingStep1 || isSendingStep2) return;
  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const card = cardElements[cardIdx];
  if (!card) return;

  isTransitioning = true;
  isDetailOpen = true;
  isDetailEditing = false;
  expandedCardIndex = cardIdx;

  if (snapAnimId !== null) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  velocity = 0;

  const tappedRel = wrapSlot(cardIdx + Math.round(currentPos), total);
  currentPos = Math.round(currentPos) - tappedRel;
  modes[currentModeIndex].savedPos = currentPos;
  lastDetent = Math.round(currentPos);

  buildCardDetailForm(card, cardIdx);

  playClickTick(1280);
  phoneFrame.classList.add('detail-open');
  bottomSwipeZone.classList.add('hidden');
  card.classList.add('is-expanded');

  const maxSpread = currentModeIndex === 0 ? 1.0 : 0.31;
  const dur = 360;
  const startTime = performance.now();

  function animateOpen(now: number): void {
    const rawT = Math.min(1, (now - startTime) / dur);
    const easeOut = 1 - Math.pow(1 - rawT, 3);

    renderExpandedInterpolated(card!, cardIdx, easeOut, mode);

    const currentSpread = maxSpread * easeOut;
    cardElements.forEach((otherCard, i) => {
      if (i === cardIdx) return;
      renderSingleCard(otherCard, i, total, currentPos, 1, mode, currentSpread);
    });

    if (rawT < 1) {
      requestAnimationFrame(animateOpen);
    } else {
      renderExpandedInterpolated(card!, cardIdx, 1, mode);
      detailBackdrop.classList.add('active');
      card!.classList.add('form-ready');
      isTransitioning = false;
    }
  }

  requestAnimationFrame(animateOpen);
}

function closeCardDetail(fromOffsetY = 0, onClosedCallback?: () => void): void {
  if (!isDetailOpen || isTransitioning) return;
  isTransitioning = true;
  activeDetailSession = null;
  closeActionConfirmModal();

  if (document.activeElement && typeof (document.activeElement as HTMLElement).blur === 'function') {
    (document.activeElement as HTMLElement).blur();
  }

  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const cardIdx = expandedCardIndex;
  const card = cardElements[cardIdx];

  playClickTick(920);
  detailBackdrop.classList.remove('active');
  phoneFrame.classList.remove('detail-open');
  if (card) {
    settlePackagePreviewOnClose(card);
    card.classList.remove('form-ready', 'is-expanded');
  }

  if (!card) {
    expandedCardIndex = -1;
    isDetailOpen = false;
    isDetailEditing = false;
    bottomSwipeZone.classList.remove('hidden');
    isTransitioning = false;
    onClosedCallback?.();
    return;
  }

  const maxSpread = currentModeIndex === 0 ? 1.0 : 0.31;
  const dur = 320;
  const startTime = performance.now();

  function animateClose(now: number): void {
    const rawT = Math.min(1, (now - startTime) / dur);
    const easeOut = 1 - Math.pow(1 - rawT, 3);

    const currentOffset = fromOffsetY * (1 - easeOut);
    renderExpandedInterpolated(card!, cardIdx, 1 - easeOut, mode, currentOffset);

    const currentSpread = maxSpread * (1 - easeOut);
    cardElements.forEach((otherCard, i) => {
      if (i === cardIdx) return;
      renderSingleCard(otherCard, i, total, currentPos, 1, mode, currentSpread);
    });

    if (rawT < 1) {
      requestAnimationFrame(animateClose);
    } else {
      const form = card!.querySelector('.card-detail-form');
      if (form) form.remove();
      clearCardLayoutStyles(card);
      expandedCardIndex = -1;
      isDetailOpen = false;
      isDetailEditing = false;
      bottomSwipeZone.classList.remove('hidden');
      renderAllCards(1);
      isTransitioning = false;
      onClosedCallback?.();
    }
  }

  requestAnimationFrame(animateClose);
}

function requestCloseDetailWithGuard(fromOffsetY = 0): void {
  if (!isDetailOpen || isTransitioning || isActionConfirmOpen) return;

  if (activeDetailSession && activeDetailSession.hasChanges()) {
    const session = activeDetailSession;
    const card = cardElements[expandedCardIndex];
    if (card) {
      renderExpandedInterpolated(card, expandedCardIndex, 1, modes[currentModeIndex], 0);
    }

    openActionConfirmModal({
      kicker: session.isNew ? '新規追加' : '編集内容の確認',
      title: '保存しますか？',
      sub: '入力中の内容がまだ保存されていません。',
      cancelText: '保存しない',
      okText: '保存する',
      isDanger: false,
      onOk: () => {
        session.save();
      },
      onCancel: () => {
        closeCardDetail(0);
      },
    });
    return;
  }

  closeCardDetail(fromOffsetY);
}

// ============================================================================
// ステップ 1：中央カード上引っ張り → 「！」着地（待機開始）
// ============================================================================

function dropAndLandAtBottom(heroIdx: number, isReceiveOnly: boolean): void {
  isTransitioning = true;
  isSendingStep1 = true;

  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const snappedPos = Math.round(currentPos);
  currentPos = snappedPos;

  phoneFrame.classList.add('sending-step1');
  phoneFrame.classList.toggle('is-receive-standby', isReceiveOnly);
  bottomSwipeZone.classList.add('hidden');
  bottomCircle.classList.add('pulling');

  const heroCard = cardElements[heroIdx];
  const startProgress = pullProgress;
  const startLiftY = liftOffsetY;
  const startOthersDeploy = Math.max(0, 1 - startProgress * 0.85);

  const travelDistance = Math.abs(TARGET_LANDED_LIFT_Y - startLiftY);
  const dropDur = Math.min(460, Math.max(320, 280 + travelDistance * 0.35));
  const startTime = performance.now();
  let playedLandTick = false;

  function easeLand(t: number): number {
    const c1 = 0.85;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function animateDrop(now: number): void {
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
      bottomCircle.classList.remove('pulling');
      bottomCircle.classList.add('attached');
      exclamationHitZone.classList.add('active');
      isTransitioning = false;
      updateStageHint();
    }
  }

  requestAnimationFrame(animateDrop);
}

function startBackendStandbyForCard(heroIdx: number): void {
  const itemIdx = getItemIndexForSlot(currentModeIndex, heroIdx);
  const item = getItemForSlot(currentModeIndex, heroIdx);
  const accent = getItemAccentColor(currentModeIndex, Math.max(0, itemIdx)).bg;

  if (!item || item.isAddCard) {
    activeTransfer = {
      kind: 'receiver',
      title: '受信のみ',
      itemIds: [],
      isReceiveOnly: true,
      accentColor: accent,
    };
    void boundHandlers?.onSelectRole('receiver');
    return;
  }

  if (currentModeIndex === 0) {
    activeTransfer = {
      kind: 'account',
      title: item.title,
      itemIds: [item.id],
      isReceiveOnly: false,
      accentColor: accent,
    };
    void boundHandlers?.onSelectItems([item.id]);
  } else {
    const ids = item.accountIds ?? [];
    activeTransfer = {
      kind: 'package',
      title: item.title,
      itemIds: [],
      templateIds: [item.id],
      isReceiveOnly: ids.length === 0,
      accentColor: accent,
    };
    void boundHandlers?.onSelectItems([], [item.id]);
  }
}

function clearPendingStandbyTap(): void {
  pendingStandbyTapContext = null;
  if (pendingStandbyTapTimer !== null) {
    window.clearInterval(pendingStandbyTapTimer);
    pendingStandbyTapTimer = null;
  }
}

function isStandbyContextActive(context: 'step1' | 'empty'): boolean {
  if (isPeerConfirmOpen || isErrorOverlayOpen || isWaitingPeer || isIncomingDropping) {
    return false;
  }
  return context === 'step1' ? isSendingStep1 : isEmptySpaceMode;
}

function flushPendingStandbyTap(): void {
  const ctx = pendingStandbyTapContext;
  if (!ctx) return;
  if (!isStandbyContextActive(ctx)) {
    clearPendingStandbyTap();
    return;
  }
  if (manualTapTrigger && manualTapTrigger()) {
    clearPendingStandbyTap();
  }
}

function fireStandbyTapMatch(context: 'step1' | 'empty'): void {
  if (!isStandbyContextActive(context)) return;

  clearPendingStandbyTap();
  phoneFrame.classList.add('is-connecting');
  playClickTick(1260);

  const fired = manualTapTrigger ? manualTapTrigger() : false;
  if (fired) {
    return;
  }

  // WebSocket 待機登録が完了直前の場合は、準備完了まで短間隔で自動再送する
  pendingStandbyTapContext = context;
  const startedAt = performance.now();
  pendingStandbyTapTimer = window.setInterval(() => {
    if (!isStandbyContextActive(context)) {
      clearPendingStandbyTap();
      return;
    }
    if (manualTapTrigger && manualTapTrigger()) {
      clearPendingStandbyTap();
      return;
    }
    if (performance.now() - startedAt > 3500) {
      clearPendingStandbyTap();
      phoneFrame.classList.remove('is-connecting');
    }
  }, 140);
}

function resetFromSendingStep1(notifyBackendCancel = false): void {
  if (!isSendingStep1 || isTransitioning) return;
  clearPendingStandbyTap();
  isTransitioning = true;
  isLocalExitAnimating = true;
  isSendingStep1 = false;

  phoneFrame.classList.remove('sending-step1', 'is-receive-standby', 'is-connecting');
  bottomSwipeZone.classList.remove('hidden');
  exclamationHitZone.classList.remove('active');
  updateStageHint();
  playClickTick(920);

  if (notifyBackendCancel) {
    boundHandlers?.onCancel();
  }

  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const heroCard = cardElements[activeCenterIndex];

  const startLiftY = currentExcLiftY;
  if (heroCard) {
    renderExclamationPose(heroCard, 1, startLiftY, mode);
  }
  bottomCircle.classList.remove('attached', 'open');
  bottomCircle.classList.add('pulling');

  const resetDur = 340;
  const startTime = performance.now();

  function animateReset(now: number): void {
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
      bottomCircle.classList.remove('pulling');
      resetHeroCardBorder(heroCard);
      activeCenterIndex = -1;
      pullProgress = 0;
      liftOffsetY = 0;
      currentExcLiftY = TARGET_LANDED_LIFT_Y;
      activeTransfer = null;
      matchedSession = null;
      renderAllCards(1);
      isTransitioning = false;
      isLocalExitAnimating = false;
    }
  }

  requestAnimationFrame(animateReset);
}

function springBackPulledCard(): void {
  isTransitioning = true;
  bottomCircle.classList.remove('pulling');
  clearPullCircleInlineStyles();

  const startProgress = pullProgress;
  const startOthersDeploy = Math.max(0, 1 - startProgress * 0.85);
  const heroCard = cardElements[activeCenterIndex];
  const dur = 260;
  const startTime = performance.now();

  function step(now: number): void {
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

// ============================================================================
// ステップ 2：「！」→「i」180°回転 ＆ 上スワイプ発射
// ============================================================================

function renderRotatedIPose(
  heroCard: HTMLDivElement | undefined,
  angleDeg: number,
  extraFlyY = 0,
  mode: DialModeConfig = modes[currentModeIndex],
): void {
  const rad = (angleDeg * Math.PI) / 180;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);

  const scaleY = 0.7;
  const scaleX = mode.targetScaleX;

  const pivotFromBottom = 174;
  const rCircle = 105;
  const rBar = 34;

  const circleCenterX = -rCircle * sin;
  const circleCenterY = pivotFromBottom - rCircle * cos + extraFlyY;
  const circleBottom = circleCenterY - MERGED_CIRCLE_SIZE / 2;

  const barCenterX = rBar * sin;
  const barCenterY = pivotFromBottom + rBar * cos + extraFlyY;

  const barBaseX = barCenterX - 98 * sin;
  const barBaseY = barCenterY - 98 * cos;

  const cardTranslateX = barBaseX;
  const cardTranslateY = 76 - barBaseY;

  if (heroCard) {
    heroCard.style.zIndex = '20';
    heroCard.style.opacity = '1';
    heroCard.style.transformOrigin = '50% 100%';
    heroCard.style.transform = `translate(${cardTranslateX.toFixed(1)}px, ${cardTranslateY.toFixed(1)}px) rotate(${angleDeg.toFixed(1)}deg) scale(${scaleX}, ${scaleY})`;
  }
  if (bottomCircle) {
    bottomCircle.style.opacity = '1';
    bottomCircle.style.width = `${MERGED_CIRCLE_SIZE}px`;
    bottomCircle.style.height = `${MERGED_CIRCLE_SIZE}px`;
    bottomCircle.style.bottom = `${circleBottom.toFixed(1)}px`;
    bottomCircle.style.transform = `translateX(calc(-50% + ${circleCenterX.toFixed(1)}px))`;
  }
}

function proceedToNextSendScene(): void {
  if (isSendingStep2) return;
  isTransitioning = true;
  isSendingStep1 = false;

  phoneFrame.classList.remove('sending-step1', 'is-receive-standby', 'is-connecting');
  phoneFrame.classList.add('sending-step2');
  exclamationHitZone.classList.remove('active');
  swipeUpCue.classList.remove('show');

  const mode = modes[currentModeIndex];
  const heroCard = cardElements[activeCenterIndex];

  clearPullCircleInlineStyles();
  bottomCircle.classList.remove('attached', 'pulling');
  bottomCircle.classList.add('is-dot-only');

  renderRotatedIPose(heroCard, 0, 0, mode);

  window.setTimeout(() => {
    const rotateDur = 580;
    const startTime = performance.now();

    function animateRotateToI(now: number): void {
      const rawT = Math.min(1, (now - startTime) / rotateDur);
      const ease = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
      const angle = 180 * ease;

      renderRotatedIPose(heroCard, angle, 0, mode);

      if (rawT < 1) {
        requestAnimationFrame(animateRotateToI);
      } else {
        renderRotatedIPose(heroCard, 180, 0, mode);
        playClickTick(1460);
        isSendingStep2 = true;
        isTransitioning = false;
        exclamationHitZone.classList.add('active', 'is-step2');
        swipeUpCue.classList.add('show');
        updateStageHint();
      }
    }

    requestAnimationFrame(animateRotateToI);
  }, 380);
}

function resolveActiveSendItemsForHistory(): ContactItem[] {
  if (!activeTransfer || activeTransfer.isReceiveOnly) return [];
  const byId = new Map(currentItems.map((it) => [it.id, it]));
  const ids = new Set<string>(activeTransfer.itemIds);
  if (activeTransfer.templateIds) {
    for (const tplId of activeTransfer.templateIds) {
      const tpl = currentTemplates.find((t) => t.id === tplId);
      if (tpl) {
        for (const id of tpl.itemIds) ids.add(id);
      }
    }
  }
  const result: ContactItem[] = [];
  ids.forEach((id) => {
    const found = byId.get(id);
    if (found) result.push(found);
  });
  return result;
}

function finishSendToastAndReturnHome(toastLabel = '送信完了'): void {
  clearSendCompleteTimers();
  const t1 = window.setTimeout(() => {
    sendCompleteToast.textContent = toastLabel;
    sendCompleteToast.classList.add('show');

    const t2 = window.setTimeout(() => {
      sendCompleteToast.classList.remove('show');

      const t3 = window.setTimeout(() => {
        sendCompleteToast.textContent = '送信完了';
        restoreHomeFromTransferVisuals(true);
      }, 340);
      sendCompleteTimers.push(t3);
    }, 1050);
    sendCompleteTimers.push(t2);
  }, 240);
  sendCompleteTimers.push(t1);
}

function launchIUpwardAndComplete(startUpY: number): void {
  isTransitioning = true;
  isSendingStep2 = false;
  isFlyInProgress = true;
  exclamationHitZone.classList.remove('active', 'is-step2');
  swipeUpCue.classList.remove('show');
  phoneFrame.classList.add('is-launching');
  playClickTick(1520);

  // 送信履歴を記録し、バックエンドへ確定送信を通知（デモ時は送信スキップ）
  if (!isDemoPreviewMode) {
    const itemsSent = resolveActiveSendItemsForHistory();
    if (itemsSent.length > 0) {
      recordSentHistory(activeTransfer?.title ?? itemsSent[0]!.label, itemsSent);
      renderHistoryView();
    }
    void boundHandlers?.onConfirmSend?.();
  }

  const heroCard = cardElements[activeCenterIndex];
  const mode = modes[currentModeIndex];
  const launchDur = 420;
  const startTime = performance.now();

  function stepLaunch(now: number): void {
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
      isFlyInProgress = false;
      isTransitioning = false;

      // すでに相手から受信済みデータが届いている場合は即座に受信演出へ接続
      if (pendingIncomingLinks !== null) {
        const queued = pendingIncomingLinks;
        pendingIncomingLinks = null;
        handleIncomingLinksPresentation(queued);
        return;
      }

      // 片方向送信・デモ送信・または相手の応答待ち
      if (isDemoPreviewMode) {
        isDemoPreviewMode = false;
        finishSendToastAndReturnHome('送信完了');
      } else if (matchedSession?.role === 'sender') {
        finishSendToastAndReturnHome('送信完了');
      } else {
        isWaitingPeer = true;
        phoneFrame.classList.remove('sending-step2', 'is-launching');
        phoneFrame.classList.add('is-waiting-peer');
        updateStageHint();
      }
    }
  }

  requestAnimationFrame(stepLaunch);
}

function cancelFromSendingStep2(notifyBackendCancel = false): void {
  isTransitioning = true;
  isLocalExitAnimating = true;
  isSendingStep2 = false;
  exclamationHitZone.classList.remove('active', 'is-step2');
  swipeUpCue.classList.remove('show');
  phoneFrame.classList.remove('sending-step2', 'is-launching', 'is-waiting-peer');
  bottomSwipeZone.classList.remove('hidden');
  isWaitingPeer = false;
  isDemoPreviewMode = false;
  updateStageHint();
  playClickTick(920);

  if (notifyBackendCancel) {
    boundHandlers?.onCancel();
  }

  const heroCard = cardElements[activeCenterIndex];
  const mode = modes[currentModeIndex];
  const total = cardElements.length;

  clearPullCircleInlineStyles();
  bottomCircle.classList.remove('is-dot-only');
  bottomCircle.classList.add('pulling');
  if (heroCard) {
    heroCard.style.transformOrigin = '50% 100%';
  }

  const dur = 340;
  const startTime = performance.now();

  function stepCancel(now: number): void {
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
      bottomCircle.classList.remove('pulling');
      resetHeroCardBorder(heroCard);
      activeCenterIndex = -1;
      pullProgress = 0;
      liftOffsetY = 0;
      currentExcLiftY = TARGET_LANDED_LIFT_Y;
      activeTransfer = null;
      matchedSession = null;
      renderAllCards(1);
      isTransitioning = false;
      isLocalExitAnimating = false;
    }
  }

  requestAnimationFrame(stepCancel);
}

function restoreHomeFromTransferVisuals(animateCardsIn: boolean): void {
  clearPendingStandbyTap();
  clearSendCompleteTimers();
  closePeerConfirmModal();
  closeActionConfirmModal();
  closeLinkConfirmModal();
  closeReceivedLinksOverlayVisual();
  closeErrorOverlayVisual();
  resetIncomingExclamation(false);

  const heroCard = cardElements[activeCenterIndex];
  clearPullCircleInlineStyles();
  bottomCircle.classList.remove('pulling', 'attached', 'is-dot-only', 'open');
  resetHeroCardBorder(heroCard);

  if (receiveEmptyExcEl) {
    receiveEmptyExcEl.style.transition = '';
    receiveEmptyExcEl.style.opacity = '0';
    receiveEmptyExcEl.style.transform = 'translate(-50%, -620px)';
  }

  phoneFrame.classList.remove(
    'sending-step1',
    'sending-step2',
    'is-receive-standby',
    'is-connecting',
    'is-launching',
    'is-waiting-peer',
    'is-receiving-drop',
    'is-empty-space',
    'receiving-ready',
    'menu-open',
  );
  exclamationHitZone.classList.remove('active', 'is-step2');
  swipeUpCue.classList.remove('show');
  bottomSwipeZone.classList.remove('hidden');
  sendCompleteToast.classList.remove('show');
  if (centerTitle) {
    centerTitle.style.opacity = '';
  }
  if (centerSubtitle) {
    centerSubtitle.style.opacity = '';
  }

  isMenuOpen = false;
  isSendingStep1 = false;
  isSendingStep2 = false;
  isLaunchingI = false;
  isFlyInProgress = false;
  isEmptySpaceMode = false;
  isWaitingPeer = false;
  isIncomingDropping = false;
  isDemoPreviewMode = false;
  activeCenterIndex = -1;
  pullProgress = 0;
  emptyPullProgress = 0;
  liftOffsetY = 0;
  currentExcLiftY = TARGET_LANDED_LIFT_Y;
  activeTransfer = null;
  matchedSession = null;
  pendingIncomingLinks = null;
  currentReceivedLinks = [];
  updateStageHint();

  const mode = modes[currentModeIndex];
  const total = cardElements.length;

  if (!animateCardsIn) {
    renderAllCards(1);
    updateCenterTitle(true);
    isTransitioning = false;
    return;
  }

  isTransitioning = true;
  const returnDur = 340;
  const returnStart = performance.now();

  function stepReturnHome(rNow: number): void {
    const rt = Math.min(1, (rNow - returnStart) / returnDur);
    const rEase = 1 - Math.pow(1 - rt, 3);
    cardElements.forEach((card, i) => {
      renderSingleCard(card, i, total, currentPos, rEase, mode);
    });
    if (rt < 1) {
      requestAnimationFrame(stepReturnHome);
    } else {
      renderAllCards(1);
      updateCenterTitle(true);
      isTransitioning = false;
    }
  }

  requestAnimationFrame(stepReturnHome);
}

// ============================================================================
// 下スワイプ遷移：何もない空間への収納（受信専用待機）
// ============================================================================

function renderHomeMochiRetract(progress: number): void {
  const p = Math.max(0, Math.min(1, progress));
  const mode = modes[currentModeIndex];
  const total = cardElements.length;

  cardElements.forEach((card, i) => {
    const rel = wrapSlot(i + currentPos, total);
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
  if (centerSubtitle) {
    centerSubtitle.style.opacity = String(Math.max(0, 1 - p * 1.4));
  }
}

function completePullDownToEmptySpace(): void {
  isTransitioning = true;
  const startP = emptyPullProgress;
  const dur = 340;
  const startTime = performance.now();

  receiveEmptyExcEl.style.opacity = '0';
  receiveEmptyExcEl.style.transform = 'translate(-50%, -620px)';

  playClickTick(960);
  phoneFrame.classList.add('is-empty-space');

  // バックエンドの受信専用待機を開始
  activeTransfer = {
    kind: 'receiver',
    title: '受信のみ',
    itemIds: [],
    isReceiveOnly: true,
    accentColor: '#1d9bf0',
  };
  void boundHandlers?.onSelectRole('receiver');

  function stepRetract(now: number): void {
    const rawT = Math.min(1, (now - startTime) / dur);
    const easeOut = 1 - Math.pow(1 - rawT, 2.2);
    const curP = startP + (1 - startP) * easeOut;

    renderHomeMochiRetract(curP);

    if (rawT < 1) {
      requestAnimationFrame(stepRetract);
    } else {
      renderHomeMochiRetract(1);
      emptyPullProgress = 1;

      window.setTimeout(() => {
        const dropDur = 460;
        const dropStart = performance.now();

        function stepDropExclamation(dNow: number): void {
          const dt = Math.min(1, (dNow - dropStart) / dropDur);
          const c1 = 1.15;
          const c3 = c1 + 1;
          const easeDrop = 1 + c3 * Math.pow(dt - 1, 3) + c1 * Math.pow(dt - 1, 2);

          const currentY = -620 * (1 - easeDrop);
          const opacity = Math.min(1, dt * 2.2);

          receiveEmptyExcEl.style.opacity = String(opacity);
          receiveEmptyExcEl.style.transform = `translate(-50%, ${currentY.toFixed(1)}px)`;

          if (dt < 1) {
            requestAnimationFrame(stepDropExclamation);
          } else {
            receiveEmptyExcEl.style.opacity = '1';
            receiveEmptyExcEl.style.transform = 'translate(-50%, 0px)';
            playClickTick(1360);
            phoneFrame.classList.add('receiving-ready');
            isEmptySpaceMode = true;
            isTransitioning = false;
            updateStageHint();
          }
        }

        requestAnimationFrame(stepDropExclamation);
      }, 280);
    }
  }

  requestAnimationFrame(stepRetract);
}

function cancelPullDownToHome(): void {
  isTransitioning = true;
  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const dur = 320;
  const startTime = performance.now();

  const delays = cardElements.map((_, i) => {
    const rel = wrapSlot(i + currentPos, total);
    return Math.max(0, rel + 2) * 45;
  });
  const totalDur = (delays.length > 0 ? Math.max(...delays) : 0) + dur;

  function stepBack(now: number): void {
    const elapsed = now - startTime;
    const globalT = Math.min(1, elapsed / totalDur);
    const easeOut = 1 - Math.pow(1 - globalT, 3);

    cardElements.forEach((card, i) => {
      const localT = (elapsed - delays[i]!) / dur;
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
    if (centerSubtitle) {
      centerSubtitle.style.opacity = String(easeOut);
    }

    if (elapsed < totalDur) {
      requestAnimationFrame(stepBack);
    } else {
      emptyPullProgress = 0;
      if (centerTitle) centerTitle.style.opacity = '';
      if (centerSubtitle) centerSubtitle.style.opacity = '';
      bottomSwipeZone.classList.remove('hidden');
      renderAllCards(1);
      isTransitioning = false;
    }
  }

  requestAnimationFrame(stepBack);
}

function returnFromEmptySpaceToHome(notifyBackendCancel = false): void {
  clearPendingStandbyTap();
  isTransitioning = true;
  isLocalExitAnimating = true;
  isEmptySpaceMode = false;
  isWaitingPeer = false;
  phoneFrame.classList.remove('receiving-ready', 'is-connecting', 'is-waiting-peer', 'is-receiving-drop');
  updateStageHint();
  resetIncomingExclamation(true);
  playClickTick(1080);

  if (notifyBackendCancel) {
    boundHandlers?.onCancel();
  }

  const mode = modes[currentModeIndex];
  const total = cardElements.length;
  const flyUpDur = 240;
  const flyStart = performance.now();

  function stepFlyUp(now: number): void {
    const rawT = Math.min(1, (now - flyStart) / flyUpDur);
    const easeIn = rawT * rawT;
    const currentY = -620 * easeIn;

    receiveEmptyExcEl.style.opacity = String(Math.max(0, 1 - rawT * 1.4));
    receiveEmptyExcEl.style.transform = `translate(-50%, ${currentY.toFixed(1)}px)`;

    if (rawT < 1) {
      requestAnimationFrame(stepFlyUp);
    } else {
      receiveEmptyExcEl.style.opacity = '0';
      receiveEmptyExcEl.style.transform = 'translate(-50%, -620px)';
      phoneFrame.classList.remove('is-empty-space');

      const expandDur = 340;
      const delays = cardElements.map((_, i) => {
        const rel = wrapSlot(i + currentPos, total);
        return Math.max(0, rel + 2) * 55;
      });
      const totalDur = (delays.length > 0 ? Math.max(...delays) : 0) + expandDur;
      const startTime = performance.now();

      function stepMochiReturn(eNow: number): void {
        const elapsed = eNow - startTime;
        const globalT = Math.min(1, elapsed / totalDur);
        const easeOut = 1 - Math.pow(1 - globalT, 3);

        cardElements.forEach((card, i) => {
          const localT = (elapsed - delays[i]!) / expandDur;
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
        if (centerSubtitle) {
          centerSubtitle.style.opacity = String(easeOut);
        }

        if (elapsed < totalDur) {
          requestAnimationFrame(stepMochiReturn);
        } else {
          emptyPullProgress = 0;
          if (centerTitle) centerTitle.style.opacity = '';
          if (centerSubtitle) centerSubtitle.style.opacity = '';
          bottomSwipeZone.classList.remove('hidden');
          renderAllCards(1);
          updateCenterTitle(true);
          isTransitioning = false;
          isLocalExitAnimating = false;
        }
      }

      requestAnimationFrame(stepMochiReturn);
    }
  }

  requestAnimationFrame(stepFlyUp);
}
// ============================================================================
// 受信演出：上から色付き「！」が降下 → 色が抜けて液体で空間を満たす → リンク一覧表示
// ============================================================================

/** SVG の linearGradient の stop を色列で書き換える */
function setSvgGradientStops(gradientId: string, stops: string[]): void {
  const grad = document.getElementById(gradientId);
  if (!grad) return;
  const list = expandGradientForRender(stops.length > 0 ? stops : ['#1d9bf0']);
  const ns = 'http://www.w3.org/2000/svg';
  while (grad.firstChild) grad.removeChild(grad.firstChild);
  const n = Math.max(1, list.length - 1);
  list.forEach((c, i) => {
    const stop = document.createElementNS(ns, 'stop');
    stop.setAttribute('offset', list.length === 1 ? '0' : (i / n).toFixed(3));
    stop.setAttribute('stop-color', c);
    grad.appendChild(stop);
  });
  if (list.length === 1) {
    const stop = document.createElementNS(ns, 'stop');
    stop.setAttribute('offset', '1');
    stop.setAttribute('stop-color', list[0]!);
    grad.appendChild(stop);
  }
}

function syncDrainSvgToColoredExclamation(
  color = '#1d9bf0',
  stops: string[] = [color],
): {
  w: number;
  h: number;
  topY: number;
  bottomY: number;
} {
  const frameRect = phoneFrame.getBoundingClientRect();
  const fw = Math.max(1, Math.round(frameRect.width));
  const fh = Math.max(1, Math.round(frameRect.height));

  receiveDrainSvg.setAttribute('viewBox', `0 0 ${fw} ${fh}`);
  drainLiquidRect.setAttribute('width', String(fw));
  drainLiquidRect.setAttribute('height', String(fh));

  // 「！」の棒（下→上）と、空間を満たす液体（画面下→上）を同じ色列でグラデーション化
  setSvgGradientStops('drainBarGrad', stops);
  setSvgGradientStops('drainLiquidGrad', stops);
  const liquidGrad = document.getElementById('drainLiquidGrad');
  if (liquidGrad) {
    liquidGrad.setAttribute('y1', String(fh));
    liquidGrad.setAttribute('y2', '0');
  }

  const barEl = receiveColoredExcEl.querySelector<HTMLDivElement>('.receive-colored-bar');
  const dotEl = receiveColoredExcEl.querySelector<HTMLDivElement>('.receive-colored-dot');
  if (!barEl || !dotEl) {
    return { w: fw, h: fh, topY: fh - 310, bottomY: fh - 44 };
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

  (['drain-colored-bar-base', 'drain-mask-bar-hole'] as const).forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.setAttribute('x', bx.toFixed(1));
      el.setAttribute('y', by.toFixed(1));
      el.setAttribute('width', bw.toFixed(1));
      el.setAttribute('height', bh.toFixed(1));
    }
  });

  (['drain-colored-dot-base', 'drain-mask-dot-hole'] as const).forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.setAttribute('cx', dcx.toFixed(1));
      el.setAttribute('cy', dcy.toFixed(1));
      el.setAttribute('r', dr.toFixed(1));
      if (id === 'drain-colored-dot-base') el.setAttribute('fill', color);
    }
  });

  return { w: fw, h: fh, topY: by, bottomY: dcy + dr };
}

function playExclamationDrainIntoSpace(
  color: string,
  onComplete?: () => void,
  stops: string[] = [color],
): void {
  isTransitioning = true;

  const m = syncDrainSvgToColoredExclamation(color, stops);
  receiveDrainStage.classList.add('active');
  receiveColoredExcEl.style.opacity = '0';

  const bottomLimit = m.h + 40;
  drainOuterWavePath.setAttribute(
    'd',
    `M 0 ${bottomLimit} L ${m.w} ${bottomLimit} L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`,
  );
  drainRemainingExcPath.setAttribute(
    'd',
    `M 0 ${(m.topY - 10).toFixed(1)} L ${m.w} ${(m.topY - 10).toFixed(1)} L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`,
  );

  const dur = 1900;
  const startTime = performance.now();

  function stepDrain(now: number): void {
    const rawT = Math.min(1, (now - startTime) / dur);
    const ease = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

    const drainProgress = Math.min(1, ease * 1.45);
    const drainY = m.topY + (m.bottomY + 15 - m.topY) * drainProgress;
    const innerAmp = 4.5 * Math.sin(drainProgress * Math.PI);
    const innerWobble = Math.sin(rawT * 6.5) * innerAmp;
    const midX = m.w / 2;
    const remD = `M 0 ${(drainY + innerWobble).toFixed(1)} Q ${midX.toFixed(1)} ${(drainY - innerWobble).toFixed(1)}, ${m.w} ${(drainY + innerWobble).toFixed(1)} L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`;
    drainRemainingExcPath.setAttribute('d', remD);

    const outerY = m.h + 25 - (m.h + 75) * ease;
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
    drainOuterWavePath.setAttribute('d', outerD);

    if (rawT < 1) {
      requestAnimationFrame(stepDrain);
    } else {
      drainOuterWavePath.setAttribute(
        'd',
        `M 0 -50 L ${m.w} -50 L ${m.w} ${bottomLimit} L 0 ${bottomLimit} Z`,
      );
      playClickTick(1580);
      isTransitioning = false;
      onComplete?.();
    }
  }

  requestAnimationFrame(stepDrain);
}

function playIncomingExclamationDrop(options: {
  color?: string;
  /** 受信リンク群の色列（2色以上ならグラデーションの「！」になる） */
  stops?: string[];
  delay?: number;
  duration?: number;
  onComplete?: () => void;
}): void {
  if (isIncomingDropping) return;
  isIncomingDropping = true;
  isTransitioning = true;

  const { color = '#1d9bf0', delay = 220, duration = 660, onComplete } = options;
  const stops = options.stops && options.stops.length > 0 ? options.stops : [color];

  receiveColoredExcEl.style.transition = '';
  receiveColoredExcEl.style.bottom = '42px';
  receiveColoredExcEl.style.height = '270px';
  receiveColoredExcEl.style.width = '68px';
  receiveColoredExcEl.style.gap = '22.5px';
  receiveColoredExcEl.style.setProperty('--rec-piece-color', color);
  receiveColoredExcEl.style.setProperty('--rec-piece-gradient', buildGradientCss(stops));
  receiveColoredExcEl.classList.toggle('is-gradient', stops.length >= 2);
  receiveColoredExcEl.style.transform = 'translate(-50%, -620px)';
  receiveColoredExcEl.style.opacity = '0';

  window.setTimeout(() => {
    const startTime = performance.now();
    let playedLandTick = false;

    function easeLand(t: number): number {
      const c1 = 0.85;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }

    function animateDrop(now: number): void {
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
        receiveColoredExcEl.style.transform = 'translate(-50%, 0px)';
        receiveColoredExcEl.style.opacity = '1';
        isIncomingDropping = false;
        isTransitioning = false;

        window.setTimeout(() => {
          playExclamationDrainIntoSpace(color, onComplete, stops);
        }, 260);
      }
    }

    requestAnimationFrame(animateDrop);
  }, delay);
}

function resetIncomingExclamation(animate = true): void {
  isIncomingDropping = false;
  if (receiveDrainStage) {
    receiveDrainStage.style.transition = animate ? 'opacity 0.28s ease' : '';
    receiveDrainStage.style.opacity = '0';
    window.setTimeout(
      () => {
        receiveDrainStage.classList.remove('active');
        receiveDrainStage.style.transition = '';
        receiveDrainStage.style.opacity = '';
      },
      animate ? 300 : 0,
    );
  }
  if (!receiveColoredExcEl) return;
  if (animate) {
    receiveColoredExcEl.style.transition = 'opacity 0.22s ease, transform 0.32s ease';
    receiveColoredExcEl.style.opacity = '0';
    receiveColoredExcEl.style.transform = 'translate(-50%, 60px)';
    window.setTimeout(() => {
      receiveColoredExcEl.style.transition = '';
      receiveColoredExcEl.style.transform = 'translate(-50%, -620px)';
    }, 340);
  } else {
    receiveColoredExcEl.style.transition = '';
    receiveColoredExcEl.style.opacity = '0';
    receiveColoredExcEl.style.transform = 'translate(-50%, -620px)';
  }
}

// ============================================================================
// モーダル / オーバーレイ制御（相手確認・受信リンク・外部リンク確認・エラー・オンボーディング）
// ============================================================================

function updateStageHint(): void {
  if (!stageHintText) return;
  let text = '';
  if (isSendingStep1 && !isPeerConfirmOpen && !isErrorOverlayOpen) {
    text = '下にスワイプで戻る';
  } else if (isSendingStep2 && !isLaunchingI) {
    text = '下にスワイプでキャンセル';
  } else if (isEmptySpaceMode && !isWaitingPeer && !isPeerConfirmOpen && !isIncomingDropping && !isReceivedOverlayOpen) {
    text = '上にスワイプで戻る';
  }
  stageHintText.textContent = text;
  stageHintText.classList.toggle('show', text.length > 0);
}

function openPeerConfirmModal(session: Session): void {
  clearPendingStandbyTap();
  isPeerConfirmOpen = true;
  phoneFrame.classList.remove('is-connecting');
  updateStageHint();
  playClickTick(1340);

  const isReceiveOnly = (activeTransfer?.isReceiveOnly ?? false) || session.role === 'receiver';
  const badge = deriveVerificationBadge(session.sessionId);

  peerConfirmKicker.textContent = isReceiveOnly ? '受信元の確認' : '送信先の確認';
  peerConfirmAvatar.textContent = badge.emoji;
  peerConfirmCode.textContent = badge.code;

  if (isReceiveOnly) {
    peerConfirmSub.textContent = 'この相手からリンクを受信しますか？';
  } else {
    const title = activeTransfer?.title || '連絡先';
    peerConfirmSub.textContent = `「${title}」をこの相手に送信しますか？`;
  }

  peerConfirmList.innerHTML = '';
  if (isReceiveOnly) {
    peerConfirmList.innerHTML = `
      <div class="peer-confirm-preview-empty">自分の連絡先は送信せず、相手のリンクのみ受け取ります</div>
    `;
  } else {
    const previewItems = resolveActiveSendItemsForHistory();
    if (previewItems.length === 0) {
      peerConfirmList.innerHTML = `<div class="peer-confirm-preview-empty">選択中のリンクを送信します</div>`;
    } else {
      previewItems.forEach((it, idx) => {
        const row = document.createElement('div');
        row.className = 'peer-confirm-preview-item';
        const swatch = detectColorForUrl(it.value, idx).bg;
        row.innerHTML = `
          <span class="peer-confirm-preview-dot" style="background:${swatch};"></span>
          <span class="peer-confirm-preview-texts">
            <span class="peer-confirm-preview-label">${escapeHtml(it.label)}</span>
            <span class="peer-confirm-preview-url">${escapeHtml(it.value)}</span>
          </span>
        `;
        peerConfirmList.appendChild(row);
      });
    }
  }

  peerConfirmModal.classList.add('open');
  peerConfirmModal.setAttribute('aria-hidden', 'false');
}

function closePeerConfirmModal(): void {
  isPeerConfirmOpen = false;
  if (peerConfirmModal) {
    peerConfirmModal.classList.remove('open');
    peerConfirmModal.setAttribute('aria-hidden', 'true');
  }
  updateStageHint();
}

function openLinkConfirmModal(link: SafeLink): void {
  pendingLinkToOpen = link;
  isLinkConfirmOpen = true;
  linkConfirmLabelEl.textContent = link.label;
  linkConfirmDomainEl.textContent = link.domain;
  linkConfirmUrlEl.textContent = link.value;
  linkConfirmOverlay.classList.add('open');
  linkConfirmOverlay.setAttribute('aria-hidden', 'false');
  playClickTick(1120);
}

function closeLinkConfirmModal(): void {
  isLinkConfirmOpen = false;
  pendingLinkToOpen = null;
  if (linkConfirmOverlay) {
    linkConfirmOverlay.classList.remove('open');
    linkConfirmOverlay.setAttribute('aria-hidden', 'true');
  }
}

function openReceivedLinksOverlay(links: SafeLink[]): void {
  isReceivedOverlayOpen = true;
  isWaitingPeer = false;
  currentReceivedLinks = links.map((l) => ({ ...l }));
  receivedLinksCountEl.textContent = `${links.length}件`;
  receivedLinksListEl.innerHTML = '';
  receivedLinksCopyAllBtn.classList.toggle('hidden', links.length < 2);

  links.forEach((link, idx) => {
    const rowWrap = document.createElement('div');
    rowWrap.className = 'received-link-row-wrap';

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'received-link-row';

    const color =
      detectServiceEntryFromUrl(link.value)?.color ??
      (typeof link.hue === 'number'
        ? hslToHex(link.hue, 72, 50)
        : CARD_COLOR_PALETTE[idx % CARD_COLOR_PALETTE.length]!.bg);

    row.innerHTML = `
      <span class="received-link-swatch" style="background:${color};border-color:${color};"></span>
      <span class="received-link-info">
        <span class="received-link-label">${escapeHtml(link.label)}</span>
        <span class="received-link-domain">${escapeHtml(link.domain)}</span>
      </span>
      <span class="received-link-open" aria-hidden="true">↗</span>
    `;

    row.addEventListener('click', (e) => {
      e.stopPropagation();
      openLinkConfirmModal(link);
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'received-link-copy-btn';
    copyBtn.setAttribute('aria-label', `${link.label}のURLをコピー`);
    copyBtn.title = 'URLをコピー';
    copyBtn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
        <rect x="9" y="9" width="11" height="11" rx="1.5" stroke="currentColor" stroke-width="1.4"/>
        <path d="M5 15H4.5C3.67 15 3 14.33 3 13.5V4.5C3 3.67 3.67 3 4.5 3H13.5C14.33 3 15 3.67 15 4.5V5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
    `;
    copyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playClickTick(1140);
      copyTextToClipboard(link.value, `${link.label}をコピーしました`);
    });

    rowWrap.append(row, copyBtn);
    receivedLinksListEl.appendChild(rowWrap);
  });

  receivedLinksOverlay.classList.add('open');
  receivedLinksOverlay.setAttribute('aria-hidden', 'false');
  updateStageHint();
}

function closeReceivedLinksOverlayVisual(): void {
  isReceivedOverlayOpen = false;
  if (receivedLinksOverlay) {
    receivedLinksOverlay.classList.remove('open');
    receivedLinksOverlay.setAttribute('aria-hidden', 'true');
  }
}

function openErrorOverlay(message: string, errorCode?: ErrorCode): void {
  clearPendingStandbyTap();
  isErrorOverlayOpen = true;
  lastErrorCode = errorCode ?? null;
  phoneFrame.classList.remove('is-connecting');
  closePeerConfirmModal();
  errorOverlayMsg.textContent = message;

  const canRetryInStandby =
    errorCode === 'MATCH_TIMEOUT' && (isSendingStep1 || isEmptySpaceMode) && !isWaitingPeer;
  errorOverlayRetryBtn.classList.toggle('hidden', !canRetryInStandby);
  errorOverlayHomeBtn.textContent = canRetryInStandby ? 'ホームへ戻る' : '戻る';

  errorOverlay.classList.add('open');
  errorOverlay.setAttribute('aria-hidden', 'false');
  updateStageHint();
  playClickTick(720);
}

function closeErrorOverlayVisual(): void {
  isErrorOverlayOpen = false;
  lastErrorCode = null;
  if (errorOverlay) {
    errorOverlay.classList.remove('open');
    errorOverlay.setAttribute('aria-hidden', 'true');
  }
  updateStageHint();
}

function renderOnboardingChoices(): void {
  if (!onboardingGridEl) return;
  onboardingGridEl.innerHTML = '';

  ONBOARDING_SNS_PRESETS.forEach((preset) => {
    const selOrder = onboardSelectedKeys.indexOf(preset.key);
    const isSelected = selOrder >= 0;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `onb-chip${isSelected ? ' selected' : ''}`;
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.style.setProperty('--chip-color', preset.color);
    btn.style.setProperty('--chip-fg', getAutoContrastColor(preset.color));

    btn.innerHTML = `
      <span class="onb-chip-top">
        <span class="onb-chip-dot" style="background:${preset.color};"></span>
        <span class="onb-chip-name">${escapeHtml(preset.displayName)}</span>
        <span class="onb-chip-order">${isSelected ? String(selOrder + 1) : ''}</span>
      </span>
      <span class="onb-chip-sub">${escapeHtml(preset.subLabel)}</span>
    `;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onboardingErrEl.textContent = '';
      onboardingErrEl.classList.remove('show');
      const idx = onboardSelectedKeys.indexOf(preset.key);
      if (idx >= 0) {
        onboardSelectedKeys.splice(idx, 1);
      } else {
        onboardSelectedKeys.push(preset.key);
      }
      playClickTick(idx >= 0 ? 860 : 1180);
      renderOnboardingChoices();
    });

    onboardingGridEl.appendChild(btn);
  });

  const count = onboardSelectedKeys.length;
  const ready = count >= 2;
  onboardingStartBtn.disabled = !ready;
  onboardingStartBtn.setAttribute('aria-disabled', String(!ready));
  if (count === 0) {
    onboardingStatusEl.textContent = '2つ以上選択してください';
  } else if (count === 1) {
    onboardingStatusEl.textContent = 'あと1つ以上選択してください（現在 1件）';
  } else {
    onboardingStatusEl.textContent = `${count}件選択中 — 「マイSNS」パッケージを作成します`;
  }
}

function openOnboarding(): void {
  if (!mounted) return;
  if (isMenuOpen) closeMenu();
  isOnboardingOpen = true;
  onboardSelectedKeys = [];
  onboardingErrEl.textContent = '';
  onboardingErrEl.classList.remove('show');
  renderOnboardingChoices();
  onboardingOverlay.classList.add('open');
  onboardingOverlay.setAttribute('aria-hidden', 'false');
}

function closeOnboardingVisual(): void {
  isOnboardingOpen = false;
  if (onboardingOverlay) {
    onboardingOverlay.classList.remove('open');
    onboardingOverlay.setAttribute('aria-hidden', 'true');
  }
}

function completeOnboarding(): void {
  if (!boundHandlers) return;
  if (onboardSelectedKeys.length < 2) {
    onboardingErrEl.textContent = '2つ以上選択してください';
    onboardingErrEl.classList.add('show');
    return;
  }

  const chosenPresets = onboardSelectedKeys
    .map((key) => ONBOARDING_SNS_PRESETS.find((p) => p.key === key))
    .filter((p): p is OnboardingSnsPreset => Boolean(p));
  if (chosenPresets.length < 2) {
    onboardingErrEl.textContent = '2つ以上選択してください';
    onboardingErrEl.classList.add('show');
    return;
  }

  const now = Date.now();
  const createdItemIds: string[] = [];
  const tplId = `preset-init-${now}`;

  const untouchedSampleIds = currentItems
    .filter(
      (it) =>
        (it.id === 'default-x' && it.value === 'https://x.com/example') ||
        (it.id === 'default-web' && it.value === 'https://example.com'),
    )
    .map((it) => it.id);

  onboardingSaveError = null;
  isBulkSavingOnboarding = true;
  try {
    for (const sampleId of untouchedSampleIds) {
      boundHandlers.onDeleteItem(sampleId);
    }

    chosenPresets.forEach((preset, idx) => {
      const itemId = `onb-${preset.key}-${now}-${idx}`;
      createdItemIds.push(itemId);
      boundHandlers?.onSaveItem({
        id: itemId,
        type: preset.type,
        ...(preset.service ? { service: preset.service } : {}),
        label: preset.itemLabel,
        value: preset.defaultUrl,
      });
    });

    if (!onboardingSaveError) {
      boundHandlers.onSaveTemplate({
        id: tplId,
        name: 'マイSNS',
        itemIds: createdItemIds,
      });
    }
  } finally {
    isBulkSavingOnboarding = false;
  }

  if (onboardingSaveError) {
    onboardingErrEl.textContent = ERROR_MESSAGES[onboardingSaveError];
    onboardingErrEl.classList.add('show');
    onboardingSaveError = null;
    return;
  }

  markOnboarded();
  closeOnboardingVisual();
  playClickTick(1340);

  // パッケージモードへ切り替えて「マイSNS」を中央に配置
  currentModeIndex = 1;
  syncModeSwitcherUi(currentModeIndex);
  rebuildModesFromStore(tplId);
  buildWheelCards(currentModeIndex);
  renderAllCards(1);
  updateCenterTitle(true);
  showMiniToast('「マイSNS」を作成しました！各URLはアカウント側で編集できます', 3400);
}

function handleIncomingLinksPresentation(links: SafeLink[]): void {
  isWaitingPeer = false;
  phoneFrame.classList.remove(
    'sending-step1',
    'sending-step2',
    'is-receive-standby',
    'is-connecting',
    'is-launching',
    'is-waiting-peer',
    'receiving-ready',
  );
  phoneFrame.classList.add('is-receiving-drop');
  exclamationHitZone.classList.remove('active', 'is-step2');
  swipeUpCue.classList.remove('show');
  closePeerConfirmModal();
  updateStageHint();

  // 相手が受信専用（空の「！」通知）だった場合は送信完了演出へ
  if (links.length === 0) {
    const label = activeTransfer?.isReceiveOnly ? '交換完了' : '送信完了';
    finishSendToastAndReturnHome(label);
    return;
  }

  // 待機中の要素を静かに隠してから色付き「！」落下＆液体充満演出を再生
  const heroCard = cardElements[activeCenterIndex];
  if (heroCard) {
    heroCard.style.opacity = '0';
  }
  bottomCircle.style.opacity = '0';
  if (receiveEmptyExcEl) {
    receiveEmptyExcEl.style.transition = 'opacity 0.35s ease-out';
    receiveEmptyExcEl.style.opacity = '0';
  }

  const incomingStops = resolveIncomingGradientStops(links);
  const incomingColor = incomingStops[0] ?? resolveIncomingAccentColor(links);
  playIncomingExclamationDrop({
    color: incomingColor,
    stops: incomingStops.length > 0 ? incomingStops : [incomingColor],
    delay: 180,
    duration: 640,
    onComplete: () => {
      openReceivedLinksOverlay(links);
    },
  });
}

function runAdminDemoSend(): void {
  if (isTransitioning || isSendingStep1 || isSendingStep2 || isEmptySpaceMode) return;
  closeMenu();
  window.setTimeout(() => {
    const nonAddIdx = modes[currentModeIndex].items.findIndex((it) => !it.isAddCard);
    if (nonAddIdx < 0) {
      showMiniToast('デモ用のカードがありません（先に1件追加してください）');
      return;
    }
    const targetItem = modes[currentModeIndex].items[nonAddIdx]!;
    currentPos = -nonAddIdx;
    modes[currentModeIndex].savedPos = currentPos;
    lastDetent = Math.round(currentPos);
    renderAllCards(1);
    updateCenterTitle(true);

    isDemoPreviewMode = true;
    activeCenterIndex = nonAddIdx;
    pullProgress = 0.92;
    const accent = getItemAccentColor(currentModeIndex, nonAddIdx).bg;
    activeTransfer = {
      kind: currentModeIndex === 0 ? 'account' : 'package',
      title: targetItem.title,
      itemIds: currentModeIndex === 0 ? [targetItem.id] : [],
      templateIds: currentModeIndex === 1 ? [targetItem.id] : undefined,
      isReceiveOnly: false,
      accentColor: accent,
    };
    dropAndLandAtBottom(nonAddIdx, false);

    window.setTimeout(() => {
      if (!isDemoPreviewMode || !isSendingStep1) return;
      matchedSession = { sessionId: `demo-send-${Date.now()}`, role: 'sender' };
      openPeerConfirmModal(matchedSession);
    }, 850);
  }, 300);
}

function runAdminDemoReceive(): void {
  if (isTransitioning || isSendingStep1 || isSendingStep2 || isEmptySpaceMode) return;
  closeMenu();
  window.setTimeout(() => {
    isDemoPreviewMode = true;
    const demoLinks: SafeLink[] = [
      {
        type: 'sns',
        label: 'Instagram (デモ)',
        value: 'https://instagram.com/example',
        domain: 'instagram.com',
      },
      {
        type: 'sns',
        label: 'X (デモ)',
        value: 'https://x.com/example',
        domain: 'x.com',
      },
    ];
    phoneFrame.classList.add('is-empty-space');
    bottomSwipeZone.classList.add('hidden');
    cardElements.forEach((card, i) => {
      renderSingleCard(card, i, cardElements.length, currentPos, 0, modes[currentModeIndex]);
    });
    handleIncomingLinksPresentation(demoLinks);
  }, 300);
}

// ============================================================================
// じっくりウェーブ式モード切替
// ============================================================================

function syncModeSwitcherUi(activeIdx: 0 | 1): void {
  if (!modeSwitchBtns) return;
  modeSwitchBtns.forEach((btn, idx) => {
    const isActive = idx === activeIdx;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
}

function switchModeWithWave(nextModeIndex: 0 | 1, direction: 1 | -1): void {
  if (
    isTransitioning ||
    isMenuOpen ||
    isSendingStep1 ||
    isSendingStep2 ||
    isDetailOpen ||
    isEmptySpaceMode ||
    isWaitingPeer ||
    isOnboardingOpen ||
    isLinkConfirmOpen ||
    isActionConfirmOpen ||
    nextModeIndex === currentModeIndex
  ) {
    return;
  }
  isTransitioning = true;
  if (snapAnimId !== null) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  velocity = 0;

  syncModeSwitcherUi(nextModeIndex);

  const oldMode = modes[currentModeIndex];
  const oldCards = [...cardElements];
  const oldPos = currentPos;
  const oldTotal = oldCards.length;

  const getWaveDelay = (rel: number): number => {
    const normalized = direction === 1 ? rel + 2 : 2 - rel;
    return Math.max(0, normalized) * 95;
  };

  const oldDelays = oldCards.map((_, i) => getWaveDelay(wrapSlot(i + oldPos, oldTotal)));
  const retractDur = 280;
  const maxOldDelay = oldDelays.length > 0 ? Math.max(...oldDelays) : 0;
  const phase1End = maxOldDelay + retractDur;

  playClickTick(1050);
  window.setTimeout(() => playClickTick(900), 140);
  window.setTimeout(() => playClickTick(760), 280);

  const startTime = performance.now();

  function animateRetractPhase(now: number): void {
    const elapsed = now - startTime;

    oldCards.forEach((card, i) => {
      const localT = (elapsed - oldDelays[i]!) / retractDur;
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

      window.setTimeout(() => {
        startExpandPhase();
      }, 90);
    }
  }

  function startExpandPhase(): void {
    const newMode = modes[currentModeIndex];
    const newCards = cardElements;
    const newTotal = newCards.length;
    const newDelays = newCards.map((_, i) => getWaveDelay(wrapSlot(i + currentPos, newTotal)));
    const expandDur = 340;
    const maxNewDelay = newDelays.length > 0 ? Math.max(...newDelays) : 0;
    const phase2End = maxNewDelay + expandDur;

    playClickTick(880);
    window.setTimeout(() => playClickTick(1060), 140);
    window.setTimeout(() => playClickTick(1260), 280);

    const expandStartTime = performance.now();

    function animateExpandPhase(now: number): void {
      const elapsed = now - expandStartTime;

      newCards.forEach((card, i) => {
        const localT = (elapsed - newDelays[i]!) / expandDur;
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

// ============================================================================
// ドームメニュー制御・履歴・設定・テーマ適用
// ============================================================================

function switchDomeView(viewId: string): void {
  const isSub = viewId !== 'dome-menu-main';
  bottomCircle.classList.toggle('is-subview', isSub);
  domeMenuViews.forEach((v) => {
    v.classList.toggle('active', v.id === viewId);
  });
}

function openMenu(): void {
  if (
    isMenuOpen ||
    isTransitioning ||
    isSendingStep1 ||
    isSendingStep2 ||
    isDetailOpen ||
    isEmptySpaceMode ||
    isWaitingPeer ||
    isOnboardingOpen ||
    isLinkConfirmOpen ||
    isActionConfirmOpen
  ) {
    return;
  }
  isMenuOpen = true;
  if (snapAnimId !== null) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  velocity = 0;
  playClickTick(1220);

  phoneFrame.classList.add('menu-open');
  bottomCircle.classList.add('open');
  bottomSwipeZone.classList.add('hidden');
}

function closeMenu(): void {
  if (!isMenuOpen) return;
  isMenuOpen = false;
  playClickTick(860);

  phoneFrame.classList.remove('menu-open');
  bottomCircle.classList.remove('open');
  bottomSwipeZone.classList.remove('hidden');

  window.setTimeout(() => {
    switchDomeView('dome-menu-main');
  }, 260);
}

function applyThemeAndAdminState(): void {
  phoneFrame.classList.toggle('theme-black', currentBase === 'black');
  phoneFrame.classList.toggle('is-colorful', currentColor === 'color');
  phoneFrame.classList.toggle('admin-mode', isAdminMode);
  document.body.classList.toggle('theme-black-backdrop', currentBase === 'black');

  baseBtns.forEach((b) => b.classList.toggle('active', b.dataset.base === currentBase));
  colorBtns.forEach((b) => b.classList.toggle('active', b.dataset.color === currentColor));

  if (adminToggleBtn) {
    adminToggleBtn.classList.toggle('is-active', isAdminMode);
  }
  if (adminStateBadge) {
    adminStateBadge.textContent = isAdminMode ? 'ON' : 'OFF';
  }

  if (settingsSoundBtn) {
    settingsSoundBtn.textContent = isSoundEnabled ? 'ON' : 'OFF';
    settingsSoundBtn.classList.toggle('is-active', isSoundEnabled);
  }
}

function renderHistoryView(): void {
  if (!domeHistoryList) return;
  domeHistoryList.innerHTML = '';

  if (activeHistoryTab === 'received') {
    if (currentHistory.length === 0) {
      domeHistoryList.classList.add('is-empty');
      domeHistoryList.innerHTML = `<div class="dome-empty-text">まだ受信履歴はありません</div>`;
      return;
    }

    domeHistoryList.classList.remove('is-empty');
    currentHistory.forEach((rec) => {
      const group = document.createElement('div');
      group.className = 'dome-history-group';

      const timeEl = document.createElement('div');
      timeEl.className = 'dome-history-time';
      timeEl.textContent = `${formatDateTime(rec.receivedAt)} · ${rec.links.length}件`;
      group.appendChild(timeEl);

      rec.links.forEach((link, idx) => {
        const rowWrap = document.createElement('div');
        rowWrap.className = 'dome-history-row-wrap';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dome-history-link-btn';

        const dotColor =
          detectServiceEntryFromUrl(link.value)?.color ??
          (typeof link.hue === 'number'
            ? hslToHex(link.hue, 72, 50)
            : CARD_COLOR_PALETTE[idx % CARD_COLOR_PALETTE.length]!.bg);

        btn.innerHTML = `
          <span class="dome-history-dot" style="background:${dotColor};border-color:${dotColor};"></span>
          <span class="dome-history-info">
            <span class="dome-history-label">${escapeHtml(link.label)}</span>
            <span class="dome-history-domain">${escapeHtml(link.domain)}</span>
          </span>
          <span class="dome-history-arrow">↗</span>
        `;

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openLinkConfirmModal(link);
        });

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'dome-history-copy-btn';
        copyBtn.setAttribute('aria-label', `${link.label}のURLをコピー`);
        copyBtn.title = 'コピー';
        copyBtn.textContent = 'コピー';
        copyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          playClickTick(1120);
          copyTextToClipboard(link.value, `${link.label}をコピーしました`);
        });

        rowWrap.append(btn, copyBtn);
        group.appendChild(rowWrap);
      });

      domeHistoryList.appendChild(group);
    });
    return;
  }

  // 送信履歴タブ
  if (sentHistory.length === 0) {
    domeHistoryList.classList.add('is-empty');
    domeHistoryList.innerHTML = `<div class="dome-empty-text">まだ送信履歴はありません</div>`;
    return;
  }

  domeHistoryList.classList.remove('is-empty');
  sentHistory.forEach((rec) => {
    const group = document.createElement('div');
    group.className = 'dome-history-group';

    const timeEl = document.createElement('div');
    timeEl.className = 'dome-history-time';
    timeEl.textContent = `${formatDateTime(rec.sentAt)} · ${rec.title}`;
    group.appendChild(timeEl);

    rec.links.forEach((link) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'dome-history-link-btn';
      row.innerHTML = `
        <span class="dome-history-dot" style="background:${link.color};border-color:${link.color};"></span>
        <span class="dome-history-info">
          <span class="dome-history-label">${escapeHtml(link.label)}</span>
          <span class="dome-history-domain">${escapeHtml(link.value)}</span>
        </span>
        <span class="dome-history-arrow">⧉</span>
      `;
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        playClickTick(1100);
        copyTextToClipboard(link.value, `${link.label}のURLをコピーしました`);
      });
      group.appendChild(row);
    });

    domeHistoryList.appendChild(group);
  });
}

function copyProfileTransferLink(): void {
  const payload: SharedProfilePayload = {
    v: 1,
    items: currentItems.map((it) => ({
      id: it.id,
      type: it.type,
      label: it.label,
      value: it.value,
    })),
    templates: currentTemplates.map((tpl) => ({
      id: tpl.id,
      name: tpl.name,
      itemIds: [...tpl.itemIds],
    })),
  };
  const encoded = encodeUtf8Base64Url(JSON.stringify(payload));
  const url = new URL(window.location.href);
  url.searchParams.set('share_profile', encoded);
  const fullUrl = url.toString();

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    void navigator.clipboard
      .writeText(fullUrl)
      .then(() => {
        showMiniToast('引き継ぎリンクをコピーしました');
      })
      .catch(() => {
        window.prompt('このURLを別ブラウザで開いてください', fullUrl);
      });
  } else {
    window.prompt('このURLを別ブラウザで開いてください', fullUrl);
  }
}

// ============================================================================
// DOM 構築・イベント配線
// ============================================================================

function mountUi(): void {
  if (mounted || typeof document === 'undefined') return;
  const appRoot = document.getElementById('app');
  if (!appRoot) return;

  loadUiLocalState();
  rebuildModesFromStore();

  appRoot.innerHTML = `
    <div class="phone-frame is-colorful">
      <!-- アプリ内ブラウザ警告バナー（LINE / Instagram 等） -->
      <div id="in-app-banner" class="in-app-banner" role="region" aria-label="ブラウザ案内">
        <span class="in-app-banner-text">Safari / Chrome で開くと安定して動作します</span>
        <button type="button" id="in-app-copy-btn" class="in-app-banner-action">引き継ぎURL</button>
        <button type="button" id="in-app-close-btn" class="in-app-banner-close" aria-label="閉じる">×</button>
      </div>

      <!-- 画面上部のモード切替（アカウント / パッケージ） -->
      <div class="mode-switcher" role="tablist" aria-label="モード切替">
        <button type="button" class="mode-switch-btn" data-page="0" role="tab" aria-selected="false">アカウント</button>
        <span class="mode-switch-sep" aria-hidden="true">/</span>
        <button type="button" class="mode-switch-btn active" data-page="1" role="tab" aria-selected="true">パッケージ</button>
      </div>

      <!-- 中央カードのタイトル・操作ヒント表示 -->
      <div id="center-title" class="center-title"></div>
      <div id="center-subtitle" class="center-subtitle"></div>

      <!-- ダイヤルステージ -->
      <div id="dial-stage" class="dial-stage">
        <div id="dial-wheel" class="dial-wheel"></div>
      </div>

      <!-- 詳細展開時の背景・スワイプ用オーバーレイ -->
      <div id="detail-backdrop" class="detail-backdrop"></div>

      <!-- 下部のドーム -->
      <div id="bottom-circle" class="bottom-circle">
        <!-- 通常時の下部ドーム中央に表示する上向きサイン「∧」 -->
        <div class="dome-open-hint" aria-hidden="true">
          <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
            <path d="M2 10L12 2L22 10" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>

        <div id="dome-menu-container" class="dome-menu-container">
          <!-- トップ一覧ビュー -->
          <div id="dome-menu-main" class="dome-menu-view active">
            <nav class="dome-nav-list">
              <button type="button" class="dome-nav-item" data-menu-target="history">履歴</button>
              <button type="button" class="dome-nav-item" data-menu-target="settings">設定</button>
            </nav>

            <!-- 4モード切替（ホワイト / ブラック ｜ モノクロ / カラー） -->
            <div class="dome-theme-switcher" role="group" aria-label="テーマ切替">
              <button type="button" class="dome-theme-btn active" data-base="white">ホワイト</button>
              <span class="dome-theme-sep">/</span>
              <button type="button" class="dome-theme-btn" data-base="black">ブラック</button>
              <span class="dome-theme-sep" style="margin: 0 2px;">｜</span>
              <button type="button" class="dome-theme-btn" data-color="mono">モノクロ</button>
              <span class="dome-theme-sep">/</span>
              <button type="button" class="dome-theme-btn active" data-color="color">カラー</button>
            </div>
          </div>

          <!-- サブビュー：履歴 -->
          <div id="dome-view-history" class="dome-menu-view dome-subview">
            <div class="dome-subview-header">
              <span class="dome-subview-title">履歴</span>
            </div>
            <div class="dome-history-tabs">
              <button type="button" class="dome-tab-btn active" data-history-tab="received">受信</button>
              <button type="button" class="dome-tab-btn" data-history-tab="sent">送信</button>
            </div>
            <div id="dome-history-list" class="dome-subview-body is-empty">
              <div class="dome-empty-text">まだ受信履歴はありません</div>
            </div>
          </div>

          <!-- サブビュー：設定 -->
          <div id="dome-view-settings" class="dome-menu-view dome-subview">
            <div class="dome-subview-header">
              <span class="dome-subview-title">設定</span>
            </div>
            <div class="dome-subview-body">
              <div class="dome-settings-list">
                <div class="dome-settings-row">
                  <div class="dome-settings-label-wrap">
                    <div class="dome-settings-label">効果音・振動</div>
                    <div class="dome-settings-desc">ダイヤル操作時のカチッ音と振動</div>
                  </div>
                  <button type="button" id="settings-sound-btn" class="dome-settings-btn is-active">ON</button>
                </div>

                <div class="dome-settings-row">
                  <div class="dome-settings-label-wrap">
                    <div class="dome-settings-label">SNSかんたん設定</div>
                    <div class="dome-settings-desc">使うSNSを選んでまとめて登録</div>
                  </div>
                  <button type="button" id="settings-onboarding-btn" class="dome-settings-btn">開く</button>
                </div>

                <div class="dome-settings-row">
                  <div class="dome-settings-label-wrap">
                    <div class="dome-settings-label">モーションセンサー</div>
                    <div class="dome-settings-desc">iOS実機での接触検知許可</div>
                  </div>
                  <button type="button" id="settings-sensor-btn" class="dome-settings-btn">許可</button>
                </div>

                <div class="dome-settings-row">
                  <div class="dome-settings-label-wrap">
                    <div class="dome-settings-label">データ引き継ぎ</div>
                    <div class="dome-settings-desc">登録リンクを別ブラウザへ複製</div>
                  </div>
                  <button type="button" id="settings-transfer-btn" class="dome-settings-btn">コピー</button>
                </div>

                <div class="dome-settings-row dome-admin-only">
                  <div class="dome-settings-label-wrap">
                    <div class="dome-settings-label">手動タップ照合テスト</div>
                    <div class="dome-settings-desc">待機中の同時タップイベントを発火</div>
                  </div>
                  <button type="button" id="settings-manual-tap-btn" class="dome-settings-btn">発火</button>
                </div>

                <div class="dome-settings-row dome-admin-only">
                  <div class="dome-settings-label-wrap">
                    <div class="dome-settings-label">デモ：送信フロー</div>
                    <div class="dome-settings-desc">確認→回転→上スワイプ発射を確認</div>
                  </div>
                  <button type="button" id="settings-demo-send-btn" class="dome-settings-btn">再生</button>
                </div>

                <div class="dome-settings-row dome-admin-only">
                  <div class="dome-settings-label-wrap">
                    <div class="dome-settings-label">デモ：受信演出</div>
                    <div class="dome-settings-desc">落下→液体充満→受信一覧を確認</div>
                  </div>
                  <button type="button" id="settings-demo-receive-btn" class="dome-settings-btn">再生</button>
                </div>

                <div class="dome-settings-row dome-admin-only">
                  <div class="dome-settings-label-wrap">
                    <div class="dome-settings-label">送信履歴をクリア</div>
                    <div class="dome-settings-desc">端末内の送信ログを削除</div>
                  </div>
                  <button type="button" id="settings-clear-sent-btn" class="dome-settings-btn">削除</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 最下部中央の共通サイン -->
        <button type="button" id="dome-close-hint" class="dome-close-hint" aria-label="閉じる">
          <svg class="dome-hint-icon" width="24" height="12" viewBox="0 0 24 12" fill="none">
            <path d="M2 2L12 10L22 2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>

      <!-- 下部スワイプ・タップ当たり判定 -->
      <div id="bottom-swipe-zone" class="bottom-swipe-zone"></div>

      <!-- 着地後の「！」下スワイプ＆丸タップ / ステップ2上スワイプ当たり判定 -->
      <div id="exclamation-hit-zone" class="exclamation-hit-zone"></div>

      <!-- ステップ2（「i」停止時）の上スワイプ誘導サイン -->
      <div id="swipe-up-cue" class="swipe-up-cue" aria-hidden="true">
        <svg class="swipe-up-chevron is-top" width="26" height="14" viewBox="0 0 26 14" fill="none">
          <path d="M3 11L13 3L23 11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <svg class="swipe-up-chevron is-bottom" width="26" height="14" viewBox="0 0 26 14" fill="none">
          <path d="M3 11L13 3L23 11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>

      <!-- 待機中のさりげない操作ヒント -->
      <div id="stage-hint-text" class="stage-hint-text" aria-hidden="true"></div>

      <!-- 相手送信待ち中（is-waiting-peer）のキャンセルボタン -->
      <button type="button" id="waiting-peer-cancel" class="waiting-peer-cancel">キャンセル</button>

      <!-- マッチング確認モーダル（showMatchConfirm） -->
      <div id="peer-confirm-modal" class="peer-confirm-modal" aria-hidden="true">
        <div class="peer-confirm-card">
          <div id="peer-confirm-kicker" class="peer-confirm-kicker">送信先の確認</div>
          <div id="peer-confirm-avatar" class="peer-confirm-avatar">✨</div>
          <div id="peer-confirm-code" class="peer-confirm-code">000</div>
          <div class="peer-confirm-verify-note">相手と同じマーク・番号か確認してください</div>
          <div id="peer-confirm-sub" class="peer-confirm-sub">この相手に送信しますか？</div>
          <div id="peer-confirm-list" class="peer-confirm-list"></div>
          <div class="peer-confirm-actions">
            <button type="button" id="peer-confirm-no" class="peer-confirm-btn is-no">いいえ</button>
            <button type="button" id="peer-confirm-yes" class="peer-confirm-btn is-yes">はい</button>
          </div>
        </div>
      </div>

      <!-- 削除・未保存離脱 確認モーダル -->
      <div id="action-confirm-modal" class="peer-confirm-modal" aria-hidden="true" role="dialog" aria-modal="true">
        <div class="peer-confirm-card">
          <div class="peer-confirm-kicker" id="action-confirm-kicker">確認</div>
          <div class="peer-confirm-name" id="action-confirm-title">保存しますか？</div>
          <div class="peer-confirm-sub" id="action-confirm-sub">編集中の内容が保存されていません。</div>
          <div class="peer-confirm-actions">
            <button type="button" id="action-confirm-cancel" class="peer-confirm-btn is-no">保存しない</button>
            <button type="button" id="action-confirm-ok" class="peer-confirm-btn is-yes">保存する</button>
          </div>
        </div>
      </div>

      <!-- 送信完了トースト -->
      <div id="send-complete-toast" class="send-complete-toast">送信完了</div>

      <!-- ミニトースト通知 -->
      <div id="mini-toast" class="mini-toast" role="status" aria-live="polite"></div>

      <!-- 受信待機用：下の枠線「〇」 -->
      <div id="receive-empty-exclamation" class="receive-empty-exclamation" aria-hidden="true">
        <div class="receive-exc-bar"></div>
        <div class="receive-exc-dot"></div>
      </div>

      <!-- 受信ピース：上から降ってきて着地する一色の「！」 -->
      <div id="receive-colored-exclamation" class="receive-colored-exclamation" aria-hidden="true">
        <div class="receive-colored-bar"></div>
        <div class="receive-colored-dot"></div>
      </div>

      <!-- 着地後に「！」から色が抜けて空間を一色で埋める液体レイヤー -->
      <div id="receive-drain-stage" class="receive-drain-stage" aria-hidden="true">
        <svg id="receive-drain-svg" viewBox="0 0 390 844">
          <defs>
            <mask id="drainOuterLiquidMask">
              <path id="drain-outer-wave-path" d="M 0 900 L 390 900 L 390 900 L 0 900 Z" fill="#ffffff" />
              <rect id="drain-mask-bar-hole" x="171" y="532" width="48" height="196" rx="3" fill="#000000" />
              <circle id="drain-mask-dot-hole" cx="195" cy="775" r="24.5" fill="#000000" />
            </mask>
            <linearGradient id="drainBarGrad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stop-color="#1d9bf0" />
              <stop offset="1" stop-color="#1d9bf0" />
            </linearGradient>
            <linearGradient id="drainLiquidGrad" gradientUnits="userSpaceOnUse" x1="0" y1="844" x2="0" y2="0">
              <stop offset="0" stop-color="#1d9bf0" />
              <stop offset="1" stop-color="#1d9bf0" />
            </linearGradient>
            <clipPath id="drainRemainingExcClip">
              <path id="drain-remaining-exc-path" d="M 0 520 L 390 520 L 390 900 L 0 900 Z" />
            </clipPath>
          </defs>
          <g clip-path="url(#drainRemainingExcClip)">
            <rect id="drain-colored-bar-base" x="171" y="532" width="48" height="196" rx="3" fill="url(#drainBarGrad)" />
            <circle id="drain-colored-dot-base" cx="195" cy="775" r="24.5" fill="#1d9bf0" />
          </g>
          <rect id="drain-liquid-rect" x="0" y="0" width="390" height="844" fill="url(#drainLiquidGrad)" mask="url(#drainOuterLiquidMask)" />
        </svg>
      </div>

      <!-- 受信リンク一覧オーバーレイ（showReceivedLinks） -->
      <div id="received-links-overlay" class="received-links-overlay" aria-hidden="true">
        <div class="received-links-card">
          <div class="received-links-header">
            <span class="received-links-title">受信</span>
            <span id="received-links-count" class="received-links-count">0件</span>
          </div>
          <div class="received-links-sub">履歴に保存されました ・ タップして確認後に開けます</div>
          <div id="received-links-list" class="received-links-list"></div>
          <div class="received-links-actions">
            <button type="button" id="received-links-copy-all" class="received-links-copy-all-btn hidden">すべてコピー</button>
            <button type="button" id="received-links-close" class="received-links-close-btn">ホームへ戻る</button>
          </div>
        </div>
      </div>

      <!-- 外部リンク起動確認モーダル（window.confirm 代替） -->
      <div id="link-confirm-overlay" class="link-confirm-overlay" aria-hidden="true" role="dialog" aria-modal="true">
        <div class="link-confirm-card">
          <div class="link-confirm-kicker">外部リンクを開く</div>
          <div id="link-confirm-label" class="link-confirm-label"></div>
          <div id="link-confirm-domain" class="link-confirm-domain"></div>
          <div id="link-confirm-url" class="link-confirm-url"></div>
          <div class="link-confirm-actions">
            <button type="button" id="link-confirm-cancel" class="link-confirm-btn">閉じる</button>
            <button type="button" id="link-confirm-copy" class="link-confirm-btn">コピー</button>
            <button type="button" id="link-confirm-open" class="link-confirm-btn is-primary">開く ↗</button>
          </div>
        </div>
      </div>

      <!-- 初回SNSセットアップオーバーレイ -->
      <div id="onboarding-overlay" class="onboarding-overlay" aria-hidden="true" role="dialog" aria-modal="true">
        <div class="onboarding-card">
          <div class="onboarding-kicker">WELCOME</div>
          <div class="onboarding-title">よく使うSNSを選択</div>
          <div class="onboarding-sub">2つ以上選ぶと「マイSNS」パッケージを自動作成します（URLはあとから編集できます）</div>
          <div id="onboarding-grid" class="onboarding-grid"></div>
          <div id="onboarding-status" class="onboarding-status">2つ以上選択してください</div>
          <div id="onboarding-err" class="onboarding-err" role="alert"></div>
          <div class="onboarding-actions">
            <button type="button" id="onboarding-skip" class="onboarding-skip-btn">あとで設定する</button>
            <button type="button" id="onboarding-start" class="onboarding-start-btn" disabled>はじめる</button>
          </div>
        </div>
      </div>

      <!-- エラー表示オーバーレイ（showError） -->
      <div id="error-overlay" class="error-overlay" aria-hidden="true" role="alertdialog">
        <div class="error-overlay-card">
          <div class="error-overlay-kicker">NOTICE</div>
          <div id="error-overlay-msg" class="error-overlay-msg">エラーが発生しました</div>
          <div class="error-overlay-actions">
            <button type="button" id="error-overlay-retry" class="error-overlay-btn is-primary hidden">もう一度試す</button>
            <button type="button" id="error-overlay-home" class="error-overlay-btn">戻る</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // DOM 参照バインド
  phoneFrame = appRoot.querySelector<HTMLDivElement>('.phone-frame')!;
  dialStage = document.getElementById('dial-stage') as HTMLDivElement;
  dialWheel = document.getElementById('dial-wheel') as HTMLDivElement;
  detailBackdrop = document.getElementById('detail-backdrop') as HTMLDivElement;
  bottomCircle = document.getElementById('bottom-circle') as HTMLDivElement;
  domeCloseHint = document.getElementById('dome-close-hint') as HTMLButtonElement;
  bottomSwipeZone = document.getElementById('bottom-swipe-zone') as HTMLDivElement;
  exclamationHitZone = document.getElementById('exclamation-hit-zone') as HTMLDivElement;
  swipeUpCue = document.getElementById('swipe-up-cue') as HTMLDivElement;
  modeSwitchBtns = appRoot.querySelectorAll<HTMLButtonElement>('.mode-switch-btn');
  centerTitle = document.getElementById('center-title') as HTMLDivElement;
  centerSubtitle = document.getElementById('center-subtitle') as HTMLDivElement;
  domeMenuViews = appRoot.querySelectorAll<HTMLDivElement>('.dome-menu-view');
  adminToggleBtn = document.getElementById('admin-toggle-btn') as HTMLButtonElement | null;
  adminStateBadge = document.getElementById('admin-state-badge') as HTMLSpanElement | null;
  baseBtns = appRoot.querySelectorAll<HTMLButtonElement>('[data-base]');
  colorBtns = appRoot.querySelectorAll<HTMLButtonElement>('[data-color]');
  historyTabBtns = appRoot.querySelectorAll<HTMLButtonElement>('[data-history-tab]');
  domeHistoryList = document.getElementById('dome-history-list') as HTMLDivElement;
  settingsSoundBtn = document.getElementById('settings-sound-btn') as HTMLButtonElement;
  stageHintText = document.getElementById('stage-hint-text') as HTMLDivElement;
  waitingPeerCancelBtn = document.getElementById('waiting-peer-cancel') as HTMLButtonElement;
  inAppBannerEl = document.getElementById('in-app-banner') as HTMLDivElement;

  peerConfirmModal = document.getElementById('peer-confirm-modal') as HTMLDivElement;
  peerConfirmKicker = document.getElementById('peer-confirm-kicker') as HTMLDivElement;
  peerConfirmAvatar = document.getElementById('peer-confirm-avatar') as HTMLDivElement;
  peerConfirmCode = document.getElementById('peer-confirm-code') as HTMLDivElement;
  peerConfirmSub = document.getElementById('peer-confirm-sub') as HTMLDivElement;
  peerConfirmList = document.getElementById('peer-confirm-list') as HTMLDivElement;
  peerConfirmYesBtn = document.getElementById('peer-confirm-yes') as HTMLButtonElement;
  peerConfirmNoBtn = document.getElementById('peer-confirm-no') as HTMLButtonElement;
  actionConfirmModal = document.getElementById('action-confirm-modal') as HTMLDivElement;
  actionConfirmKicker = document.getElementById('action-confirm-kicker') as HTMLDivElement;
  actionConfirmTitle = document.getElementById('action-confirm-title') as HTMLDivElement;
  actionConfirmSub = document.getElementById('action-confirm-sub') as HTMLDivElement;
  actionConfirmCancelBtn = document.getElementById('action-confirm-cancel') as HTMLButtonElement;
  actionConfirmOkBtn = document.getElementById('action-confirm-ok') as HTMLButtonElement;
  sendCompleteToast = document.getElementById('send-complete-toast') as HTMLDivElement;
  miniToast = document.getElementById('mini-toast') as HTMLDivElement;

  receiveEmptyExcEl = document.getElementById('receive-empty-exclamation') as HTMLDivElement;
  receiveExcDotEl = receiveEmptyExcEl.querySelector<HTMLDivElement>('.receive-exc-dot')!;
  receiveColoredExcEl = document.getElementById('receive-colored-exclamation') as HTMLDivElement;
  receiveDrainStage = document.getElementById('receive-drain-stage') as HTMLDivElement;
  receiveDrainSvg = document.getElementById('receive-drain-svg') as unknown as SVGSVGElement;
  drainLiquidRect = document.getElementById('drain-liquid-rect') as unknown as SVGRectElement;
  drainOuterWavePath = document.getElementById('drain-outer-wave-path') as unknown as SVGPathElement;
  drainRemainingExcPath = document.getElementById('drain-remaining-exc-path') as unknown as SVGPathElement;

  receivedLinksOverlay = document.getElementById('received-links-overlay') as HTMLDivElement;
  receivedLinksCountEl = document.getElementById('received-links-count') as HTMLSpanElement;
  receivedLinksListEl = document.getElementById('received-links-list') as HTMLDivElement;
  receivedLinksCopyAllBtn = document.getElementById('received-links-copy-all') as HTMLButtonElement;
  receivedLinksCloseBtn = document.getElementById('received-links-close') as HTMLButtonElement;

  linkConfirmOverlay = document.getElementById('link-confirm-overlay') as HTMLDivElement;
  linkConfirmLabelEl = document.getElementById('link-confirm-label') as HTMLDivElement;
  linkConfirmDomainEl = document.getElementById('link-confirm-domain') as HTMLDivElement;
  linkConfirmUrlEl = document.getElementById('link-confirm-url') as HTMLDivElement;
  linkConfirmOpenBtn = document.getElementById('link-confirm-open') as HTMLButtonElement;
  linkConfirmCopyBtn = document.getElementById('link-confirm-copy') as HTMLButtonElement;
  linkConfirmCancelBtn = document.getElementById('link-confirm-cancel') as HTMLButtonElement;

  onboardingOverlay = document.getElementById('onboarding-overlay') as HTMLDivElement;
  onboardingGridEl = document.getElementById('onboarding-grid') as HTMLDivElement;
  onboardingStatusEl = document.getElementById('onboarding-status') as HTMLDivElement;
  onboardingErrEl = document.getElementById('onboarding-err') as HTMLDivElement;
  onboardingStartBtn = document.getElementById('onboarding-start') as HTMLButtonElement;
  onboardingSkipBtn = document.getElementById('onboarding-skip') as HTMLButtonElement;

  errorOverlay = document.getElementById('error-overlay') as HTMLDivElement;
  errorOverlayMsg = document.getElementById('error-overlay-msg') as HTMLDivElement;
  errorOverlayRetryBtn = document.getElementById('error-overlay-retry') as HTMLButtonElement;
  errorOverlayHomeBtn = document.getElementById('error-overlay-home') as HTMLButtonElement;

  attachEventListeners();
  applyThemeAndAdminState();
  syncModeSwitcherUi(currentModeIndex);
  buildWheelCards(currentModeIndex);
  renderAllCards(1);
  updateCenterTitle(true);
  renderHistoryView();
  updateStageHint();

  if (isInAppBrowser()) {
    inAppBannerEl.classList.add('show');
  }

  mounted = true;

  if (pendingRestoredToast) {
    markOnboarded();
    showMiniToast(pendingRestoredToast, 3200);
    pendingRestoredToast = null;
  } else if (!isOnboarded() && isOnlyDefaultSampleItems()) {
    openOnboarding();
  }
}

function attachEventListeners(): void {
  // 1. 詳細展開カードの外側タップ & 下スワイプ戻し
  let detailPointerId: number | null = null;
  let isDetailSwiping = false;
  let detailSwipeStartX = 0;
  let detailSwipeStartY = 0;
  let detailSwipeDeltaY = 0;

  detailBackdrop.addEventListener('pointerdown', (e) => {
    if (detailPointerId !== null) return;
    if (!isDetailOpen || isTransitioning || isActionConfirmOpen) return;
    const card = cardElements[expandedCardIndex];
    if (!card) return;

    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('input, textarea, button, label')) {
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

  detailBackdrop.addEventListener('pointermove', (e) => {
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

  function handleDetailSwipeEnd(e: PointerEvent): void {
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

  detailBackdrop.addEventListener('pointerup', handleDetailSwipeEnd);
  detailBackdrop.addEventListener('pointercancel', handleDetailSwipeEnd);

  // 2. 着地後の「！」（Step 1）および回転後の「i」（Step 2）の統合ポインター操作
  let excPointerId: number | null = null;
  let excActiveStep: 1 | 2 | null = null;
  let excStartY = 0;
  let excDeltaY = 0;

  exclamationHitZone.addEventListener('pointerdown', (e) => {
    if (excPointerId !== null || isTransitioning) return;

    if (isSendingStep1) {
      excPointerId = e.pointerId;
      excActiveStep = 1;
      excStartY = e.clientY;
      excDeltaY = 0;
      currentExcLiftY = TARGET_LANDED_LIFT_Y;

      const heroCard = cardElements[activeCenterIndex];
      if (heroCard) {
        renderExclamationPose(heroCard, 1, currentExcLiftY, modes[currentModeIndex]);
      }
      bottomCircle.classList.remove('attached');
      bottomCircle.classList.add('pulling');
      exclamationHitZone.setPointerCapture(e.pointerId);
      return;
    }

    if (isSendingStep2) {
      excPointerId = e.pointerId;
      excActiveStep = 2;
      isLaunchingI = true;
      excStartY = e.clientY;
      excDeltaY = 0;
      exclamationHitZone.setPointerCapture(e.pointerId);
    }
  });

  exclamationHitZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== excPointerId || isTransitioning) return;
    excDeltaY = e.clientY - excStartY;
    const heroCard = cardElements[activeCenterIndex];

    if (excActiveStep === 1 && isSendingStep1) {
      const downPull = Math.max(0, excDeltaY);
      if (heroCard) {
        const dragFollow = Math.min(28, downPull * 0.45);
        currentExcLiftY = TARGET_LANDED_LIFT_Y + dragFollow;
        renderExclamationPose(heroCard, 1, currentExcLiftY, modes[currentModeIndex]);
      }
      return;
    }

    if (excActiveStep === 2 && isSendingStep2 && isLaunchingI) {
      if (Math.abs(excDeltaY) > 6) {
        swipeUpCue.classList.remove('show');
      }
      if (excDeltaY < 0) {
        const upDist = Math.min(260, -excDeltaY * 0.95);
        renderRotatedIPose(heroCard, 180, upDist, modes[currentModeIndex]);
      } else {
        const downDist = -Math.min(36, excDeltaY * 0.45);
        renderRotatedIPose(heroCard, 180, downDist, modes[currentModeIndex]);
      }
    }
  });

  function handleExclamationPointerEnd(e: PointerEvent): void {
    if (e.pointerId !== excPointerId) return;
    const finishedStep = excActiveStep;
    excPointerId = null;
    excActiveStep = null;

    if (exclamationHitZone.hasPointerCapture(e.pointerId)) {
      exclamationHitZone.releasePointerCapture(e.pointerId);
    }

    if (finishedStep === 1) {
      if (excDeltaY >= 35) {
        resetFromSendingStep1(true);
        return;
      }

      currentExcLiftY = TARGET_LANDED_LIFT_Y;
      clearPullCircleInlineStyles();
      bottomCircle.classList.remove('pulling');
      bottomCircle.classList.add('attached');
      const heroCard = cardElements[activeCenterIndex];
      if (heroCard) {
        heroCard.classList.add('hero-resetting');
        renderExclamationPose(heroCard, 1, TARGET_LANDED_LIFT_Y, modes[currentModeIndex]);
        window.setTimeout(() => heroCard.classList.remove('hero-resetting'), 350);
      }

      // スワイプせずにタップした場合 → 本物の同時押しマッチングイベントを発火
      if (e.type === 'pointerup' && Math.abs(excDeltaY) < 24 && !isPeerConfirmOpen && !isErrorOverlayOpen) {
        fireStandbyTapMatch('step1');
      }
      return;
    }

    if (finishedStep === 2) {
      if (!isLaunchingI) return;
      isLaunchingI = false;
      const heroCard = cardElements[activeCenterIndex];
      const mode = modes[currentModeIndex];

      if (excDeltaY <= -55) {
        const currentUp = Math.min(260, -excDeltaY * 0.95);
        launchIUpwardAndComplete(currentUp);
        return;
      }

      if (excDeltaY >= 45) {
        cancelFromSendingStep2(true);
        return;
      }

      const startOffset =
        excDeltaY < 0 ? Math.min(260, -excDeltaY * 0.95) : -Math.min(36, excDeltaY * 0.45);
      const springDur = 240;
      const springStart = performance.now();

      function springBackI(now: number): void {
        const t = Math.min(1, (now - springStart) / springDur);
        const easeOut = 1 - Math.pow(1 - t, 3);
        renderRotatedIPose(heroCard, 180, startOffset * (1 - easeOut), mode);
        if (t < 1) {
          requestAnimationFrame(springBackI);
        } else if (isSendingStep2) {
          swipeUpCue.classList.add('show');
        }
      }
      requestAnimationFrame(springBackI);
    }
  }

  exclamationHitZone.addEventListener('pointerup', handleExclamationPointerEnd);
  exclamationHitZone.addEventListener('pointercancel', handleExclamationPointerEnd);

  // 3. ダイヤルステージ操作（左右回転・上引っ張り・下スワイプ受信待機・カードタップ）
  let dialPointerId: number | null = null;
  let pointerDownTargetCard: HTMLDivElement | null = null;

  dialStage.addEventListener('dragstart', (e) => e.preventDefault());

  dialStage.addEventListener('pointerdown', (e) => {
    if (dialPointerId !== null) return;
    if (
      isTransitioning ||
      isSendingStep1 ||
      isSendingStep2 ||
      isDetailOpen ||
      isPeerConfirmOpen ||
      isActionConfirmOpen ||
      isReceivedOverlayOpen ||
      isLinkConfirmOpen ||
      isOnboardingOpen ||
      isWaitingPeer ||
      isErrorOverlayOpen
    ) {
      return;
    }
    if (isMenuOpen) {
      closeMenu();
      return;
    }
    if (snapAnimId !== null) {
      cancelAnimationFrame(snapAnimId);
      snapAnimId = null;
    }

    dialPointerId = e.pointerId;
    const targetEl = e.target as HTMLElement | null;
    pointerDownTargetCard = targetEl ? (targetEl.closest('.card-item') as HTMLDivElement | null) : null;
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

  dialStage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dialPointerId) return;
    if (isTransitioning || isMenuOpen || isSendingStep1 || isSendingStep2 || isDetailOpen) return;

    const deltaX = e.clientX - startX;
    const deltaY = e.clientY - startY;

    if (isEmptySpaceMode) {
      if (!dragAxis) {
        if (Math.hypot(deltaX, deltaY) < 8) return;
        if (deltaY < -Math.abs(deltaX) * 1.15) {
          dragAxis = 'empty-return-up';
        }
      }
      return;
    }

    if (!dragAxis) {
      if (Math.hypot(deltaX, deltaY) < 8) return;

      const centerIdx = getCenterCardIndex();
      const centerItem = getItemForSlot(currentModeIndex, centerIdx);
      const isStoppedAtCenter = Math.abs(currentPos - Math.round(currentPos)) < 0.15;
      const canPullToSend = Boolean(
        centerItem &&
          !centerItem.isAddCard &&
          (currentModeIndex === 0 || (centerItem.accountIds?.length ?? 0) > 0),
      );

      if (deltaY < -Math.abs(deltaX) * 1.15 && isStoppedAtCenter && canPullToSend) {
        // 上スワイプ → 通常カード・中身ありパッケージを送信待機（「！」引き上げ）へ
        dragAxis = 'vertical';
        activeCenterIndex = centerIdx;
        currentPos = Math.round(currentPos);
        bottomCircle.classList.add('pulling');
      } else if (deltaY > Math.abs(deltaX) * 1.15) {
        // 下スワイプ → 受信専用空間へもちっと収納
        dragAxis = 'vertical-down';
        const snapped = Math.round(currentPos);
        currentPos = snapped;
        modes[currentModeIndex].savedPos = snapped;
        lastDetent = snapped;
        bottomSwipeZone.classList.add('hidden');
      } else {
        dragAxis = 'horizontal';
      }
    }

    if (dragAxis === 'vertical') {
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

    if (dragAxis === 'vertical-down') {
      const rawDown = Math.max(0, deltaY);
      emptyPullProgress = Math.min(1, rawDown / (PULL_THRESHOLD * 1.1));
      renderHomeMochiRetract(emptyPullProgress);
      return;
    }

    // 横スワイプ（ダイヤル回転）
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
    const boundedRaw = applyRubberBandPos(rawPos, cardElements.length);
    const nearest = Math.round(boundedRaw);
    const offset = boundedRaw - nearest;
    const detentedPos = nearest + offset * 0.78;
    updateWheel(detentedPos);
  });

  function handleStagePointerEnd(e: PointerEvent): void {
    if (e.pointerId !== dialPointerId) return;
    dialPointerId = null;

    if (dialStage.hasPointerCapture(e.pointerId)) {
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
      if (finishedEmptyAxis === 'empty-return-up' && deltaY <= -45) {
        returnFromEmptySpaceToHome(true);
      } else if (!finishedEmptyAxis && e.type === 'pointerup' && Math.abs(deltaY) < 24) {
        // 下部の受信丸付近をわずかに外してタップした場合もマッチングを発火する
        const dotRect = receiveExcDotEl.getBoundingClientRect();
        if (dotRect.width > 0) {
          const cx = dotRect.left + dotRect.width / 2;
          const cy = dotRect.top + dotRect.height / 2;
          if (Math.hypot(e.clientX - cx, e.clientY - cy) <= 72) {
            fireStandbyTapMatch('empty');
          }
        }
      }
      return;
    }

    if (dragAxis === 'vertical') {
      dragAxis = null;
      if (pullProgress >= 0.85) {
        const heroItem = getItemForSlot(currentModeIndex, activeCenterIndex);
        const isReceiveOnly = Boolean(
          !heroItem || heroItem.isAddCard || (currentModeIndex === 1 && (heroItem.accountIds?.length ?? 0) === 0),
        );
        dropAndLandAtBottom(activeCenterIndex, isReceiveOnly);
        startBackendStandbyForCard(activeCenterIndex);
      } else {
        springBackPulledCard();
      }
      return;
    }

    if (dragAxis === 'vertical-down') {
      dragAxis = null;
      if (emptyPullProgress >= 0.72) {
        completePullDownToEmptySpace();
      } else {
        cancelPullDownToHome();
      }
      return;
    }

    if (dragAxis === 'horizontal') {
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
      const tappedRel = Math.round(wrapSlot(cardIdx + snappedPos, total));

      if (tappedRel !== 0) {
        snapToTargetPos(snappedPos - tappedRel);
      } else if (getItemForSlot(currentModeIndex, cardIdx)) {
        openCardDetail(cardIdx);
      }
    }
  }

  dialStage.addEventListener('pointerup', handleStagePointerEnd);
  dialStage.addEventListener('pointercancel', handleStagePointerEnd);

  // PC マウスホイールでの快適な横ダイヤル操作サポート
  let wheelSnapTimer: number | null = null;
  dialStage.addEventListener(
    'wheel',
    (e) => {
      if (
        isTransitioning ||
        isMenuOpen ||
        isSendingStep1 ||
        isSendingStep2 ||
        isDetailOpen ||
        isEmptySpaceMode ||
        isWaitingPeer ||
        isOnboardingOpen ||
        isLinkConfirmOpen ||
        isReceivedOverlayOpen ||
        isPeerConfirmOpen ||
        isActionConfirmOpen ||
        isErrorOverlayOpen
      ) {
        return;
      }
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const step = -delta / 260;
      updateWheel(applyRubberBandPos(currentPos + step, cardElements.length));
      if (wheelSnapTimer !== null) window.clearTimeout(wheelSnapTimer);
      wheelSnapTimer = window.setTimeout(() => {
        snapToTargetPos(Math.round(currentPos));
      }, 140);
    },
    { passive: false },
  );

  // 4. 下部スワイプゾーン（タップ／上スワイプでドーム展開、左右スワイプでモード切替）
  let zonePointerId: number | null = null;
  let zoneStartX = 0;
  let zoneStartY = 0;
  let zoneDeltaX = 0;
  let zoneDeltaY = 0;

  bottomSwipeZone.addEventListener('pointerdown', (e) => {
    if (zonePointerId !== null) return;
    if (
      isTransitioning ||
      isMenuOpen ||
      isSendingStep1 ||
      isSendingStep2 ||
      isDetailOpen ||
      isEmptySpaceMode ||
      isActionConfirmOpen
    ) {
      return;
    }
    zonePointerId = e.pointerId;
    zoneStartX = e.clientX;
    zoneStartY = e.clientY;
    zoneDeltaX = 0;
    zoneDeltaY = 0;
    bottomSwipeZone.setPointerCapture(e.pointerId);
  });

  bottomSwipeZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== zonePointerId) return;
    if (isTransitioning || isMenuOpen || isSendingStep1 || isDetailOpen) return;
    zoneDeltaX = e.clientX - zoneStartX;
    zoneDeltaY = e.clientY - zoneStartY;
  });

  function handleZonePointerEnd(e: PointerEvent): void {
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

  bottomSwipeZone.addEventListener('pointerup', handleZonePointerEnd);
  bottomSwipeZone.addEventListener('pointercancel', handleZonePointerEnd);

  // 5. 上部モード切替（アカウント / パッケージ）タップでのモード切替
  modeSwitchBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (
        isMenuOpen ||
        isSendingStep1 ||
        isSendingStep2 ||
        isDetailOpen ||
        isTransitioning ||
        isEmptySpaceMode ||
        isActionConfirmOpen
      ) {
        return;
      }
      const targetPage = Number(btn.dataset.page) as 0 | 1;
      if (targetPage === currentModeIndex) return;
      const direction: 1 | -1 = targetPage > currentModeIndex ? -1 : 1;
      switchModeWithWave(targetPage, direction);
    });
  });

  // 5b. 削除・未保存離脱 確認モーダル操作
  actionConfirmCancelBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cb = onActionConfirmCancel;
    playClickTick(900);
    closeActionConfirmModal();
    cb?.();
  });

  actionConfirmOkBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cb = onActionConfirmOk;
    playClickTick(1280);
    closeActionConfirmModal();
    cb?.();
  });

  // 6. ドーム閉じるヒント（∨ / ‹）＆ ドーム下スワイプ閉じ
  let hintDownY = 0;
  domeCloseHint.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    hintDownY = e.clientY;
  });
  domeCloseHint.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    if (e.clientY - hintDownY > 40) {
      closeMenu();
      return;
    }
    if (bottomCircle.classList.contains('is-subview')) {
      playClickTick(940);
      switchDomeView('dome-menu-main');
    } else {
      closeMenu();
    }
  });

  let menuStartY = 0;
  bottomCircle.addEventListener('pointerdown', (e) => {
    if (!isMenuOpen) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('.dome-subview-body')) {
      menuStartY = -1;
      return;
    }
    menuStartY = e.clientY;
  });

  bottomCircle.addEventListener('pointerup', (e) => {
    if (!isMenuOpen || menuStartY < 0) return;
    const deltaY = e.clientY - menuStartY;
    if (deltaY > 40) {
      closeMenu();
    }
  });

  // 7. ドーム内部ナビゲーション・管理者権限・4モードテーマ切替・履歴タブ・設定操作
  phoneFrame.querySelectorAll<HTMLButtonElement>('[data-menu-target]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = btn.dataset.menuTarget;
      if (!target) return;
      playClickTick(1140);
      if (target === 'history') {
        boundHandlers?.onOpenHistory();
      }
      switchDomeView(`dome-view-${target}`);
    });
  });

  if (adminToggleBtn) {
    adminToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      isAdminMode = !isAdminMode;
      saveAdminToStorage();
      applyThemeAndAdminState();
      playClickTick(isAdminMode ? 1280 : 900);
    });
  }

  baseBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const base = btn.dataset.base;
      if ((base !== 'white' && base !== 'black') || base === currentBase) return;
      currentBase = base;
      saveThemeToStorage();
      applyThemeAndAdminState();
      playClickTick(1160);
    });
  });

  colorBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const color = btn.dataset.color;
      if ((color !== 'mono' && color !== 'color') || color === currentColor) return;
      currentColor = color;
      saveThemeToStorage();
      applyThemeAndAdminState();
      playClickTick(1220);
    });
  });

  historyTabBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tab = btn.dataset.historyTab;
      if (tab !== 'received' && tab !== 'sent') return;
      activeHistoryTab = tab;
      historyTabBtns.forEach((b) => b.classList.toggle('active', b === btn));
      playClickTick(1050);
      renderHistoryView();
    });
  });

  settingsSoundBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    isSoundEnabled = !isSoundEnabled;
    saveSoundToStorage();
    applyThemeAndAdminState();
    if (isSoundEnabled) {
      playClickTick(1200);
    }
    showMiniToast(isSoundEnabled ? '効果音・振動をONにしました' : '効果音・振動をOFFにしました');
  });

  document.getElementById('settings-onboarding-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1140);
    openOnboarding();
  });

  document.getElementById('settings-sensor-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1140);
    void boundHandlers?.onRequestSensorPermission().then((granted) => {
      if (granted) {
        showMiniToast('センサー権限が有効です');
      }
    });
  });

  document.getElementById('settings-transfer-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1140);
    copyProfileTransferLink();
  });

  document.getElementById('settings-manual-tap-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1260);
    const fired = manualTapTrigger ? manualTapTrigger() : false;
    showMiniToast(fired ? '手動タップを発火しました' : '待機状態でのみ発火できます');
  });

  document.getElementById('settings-demo-send-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1220);
    runAdminDemoSend();
  });

  document.getElementById('settings-demo-receive-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1220);
    runAdminDemoReceive();
  });

  document.getElementById('settings-clear-sent-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(920);
    clearSentHistory();
  });

  // アプリ内ブラウザ警告バナー操作
  document.getElementById('in-app-copy-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1140);
    copyProfileTransferLink();
  });

  document.getElementById('in-app-close-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(900);
    inAppBannerEl.classList.remove('show');
  });

  // 相手送信待ち中（is-waiting-peer）のキャンセルボタン
  waitingPeerCancelBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(900);
    isWaitingPeer = false;
    isDemoPreviewMode = false;
    boundHandlers?.onCancel();
  });

  // 8. 受信待機（空空間）の丸タップ → 本物の同時押しマッチング発火
  let recvDotPointerId: number | null = null;
  let recvDotStartX = 0;
  let recvDotStartY = 0;

  receiveExcDotEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (!isEmptySpaceMode || isTransitioning || isPeerConfirmOpen || isIncomingDropping || isErrorOverlayOpen || isWaitingPeer) {
      return;
    }
    recvDotPointerId = e.pointerId;
    recvDotStartX = e.clientX;
    recvDotStartY = e.clientY;
    receiveExcDotEl.setPointerCapture(e.pointerId);
  });

  receiveExcDotEl.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    if (e.pointerId !== recvDotPointerId) return;
    recvDotPointerId = null;
    if (receiveExcDotEl.hasPointerCapture(e.pointerId)) {
      receiveExcDotEl.releasePointerCapture(e.pointerId);
    }
    if (Math.hypot(e.clientX - recvDotStartX, e.clientY - recvDotStartY) < 24) {
      fireStandbyTapMatch('empty');
    }
  });

  receiveExcDotEl.addEventListener('pointercancel', (e) => {
    e.stopPropagation();
    if (e.pointerId !== recvDotPointerId) return;
    recvDotPointerId = null;
    if (receiveExcDotEl.hasPointerCapture(e.pointerId)) {
      receiveExcDotEl.releasePointerCapture(e.pointerId);
    }
  });

  // 9. マッチング確認モーダル（いいえ / はい）
  peerConfirmNoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(900);
    const wasDemo = isDemoPreviewMode;
    closePeerConfirmModal();
    if (wasDemo) {
      restoreHomeFromTransferVisuals(true);
      return;
    }
    boundHandlers?.onCancel();
  });

  peerConfirmYesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isPeerConfirmOpen) return;
    playClickTick(1420);
    const session = matchedSession;
    const isReceiveOnly = (activeTransfer?.isReceiveOnly ?? false) || session?.role === 'receiver';
    closePeerConfirmModal();

    if (isReceiveOnly) {
      // 受信専用：確認直後に空の応答を送信して相手からのペイロードを受理する
      isSendingStep1 = false;
      isWaitingPeer = true;
      phoneFrame.classList.remove('sending-step1', 'is-receive-standby', 'receiving-ready', 'is-connecting');
      exclamationHitZone.classList.remove('active');
      bottomSwipeZone.classList.add('hidden');
      if (receiveEmptyExcEl) {
        receiveEmptyExcEl.style.transition = 'opacity 0.45s ease-out';
        receiveEmptyExcEl.style.opacity = '0';
      }
      const heroCard = cardElements[activeCenterIndex];
      if (heroCard && !isEmptySpaceMode) {
        heroCard.style.opacity = '0';
      }
      bottomCircle.style.opacity = '0';
      phoneFrame.classList.add('is-waiting-peer');
      updateStageHint();
      if (!isDemoPreviewMode) {
        void boundHandlers?.onConfirmSend?.();
      }
      return;
    }

    // 送信 / 相互交換：レーダーを消して「！」→「i」回転へ（上スワイプで発射＆確定送信）
    proceedToNextSendScene();
  });

  // 10. 受信リンク一覧オーバーレイ（コピー＆閉じる）
  receivedLinksCopyAllBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentReceivedLinks.length === 0) return;
    playClickTick(1160);
    const text = currentReceivedLinks.map((l) => `${l.label}: ${l.value}`).join('\n');
    copyTextToClipboard(text, `${currentReceivedLinks.length}件のリンクをコピーしました`);
  });

  const handleCloseReceivedOverlay = (): void => {
    playClickTick(920);
    const wasDemo = isDemoPreviewMode;
    closeReceivedLinksOverlayVisual();
    resetIncomingExclamation(true);
    if (wasDemo) {
      window.setTimeout(() => restoreHomeFromTransferVisuals(true), 220);
      return;
    }
    boundHandlers?.onCancel();
  };

  receivedLinksCloseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleCloseReceivedOverlay();
  });

  receivedLinksOverlay.addEventListener('click', (e) => {
    if (e.target !== receivedLinksOverlay) return;
    handleCloseReceivedOverlay();
  });

  // 11. 外部リンク起動確認モーダル
  linkConfirmCancelBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(900);
    closeLinkConfirmModal();
  });

  linkConfirmOverlay.addEventListener('click', (e) => {
    if (e.target !== linkConfirmOverlay) return;
    playClickTick(900);
    closeLinkConfirmModal();
  });

  linkConfirmCopyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!pendingLinkToOpen) return;
    playClickTick(1140);
    copyTextToClipboard(pendingLinkToOpen.value, `${pendingLinkToOpen.label}のURLをコピーしました`);
  });

  linkConfirmOpenBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const targetLink = pendingLinkToOpen;
    closeLinkConfirmModal();
    if (!targetLink) return;
    playClickTick(1280);
    skipNativeConfirmOnce = true;
    boundHandlers?.onOpenLink(targetLink);
  });

  // 12. 初回SNSオンボーディング操作
  onboardingStartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    completeOnboarding();
  });

  onboardingSkipBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(900);
    markOnboarded();
    closeOnboardingVisual();
  });

  // 13. エラーオーバーレイ（MATCH_TIMEOUT 時は待機継続リトライ可能）
  errorOverlayRetryBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(1160);
    closeErrorOverlayVisual();
    showMiniToast('もう一度相手と同時に下の丸を押してください', 2600);
  });

  errorOverlayHomeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playClickTick(880);
    closeErrorOverlayVisual();
    boundHandlers?.onCancel();
  });

  errorOverlay.addEventListener('click', (e) => {
    if (e.target !== errorOverlay) return;
    playClickTick(880);
    const shouldStay = lastErrorCode === 'MATCH_TIMEOUT' && (isSendingStep1 || isEmptySpaceMode) && !isWaitingPeer;
    closeErrorOverlayVisual();
    if (!shouldStay) {
      boundHandlers?.onCancel();
    }
  });

  // 14. 画面リサイズ・モバイルキーボード開閉時の展開カード位置追従
  const handleViewportResize = (): void => {
    if (!isDetailOpen || isTransitioning) return;
    const card = cardElements[expandedCardIndex];
    if (card) {
      renderExpandedInterpolated(card, expandedCardIndex, 1, modes[currentModeIndex], 0);
    }
  };
  window.addEventListener('resize', handleViewportResize);
  window.visualViewport?.addEventListener('resize', handleViewportResize);
}

// ============================================================================
// UiModule 契約実装（backend/client/src/contracts.ts）
// ============================================================================

export function bindHandlers(handlers: UiHandlers): void {
  boundHandlers = handlers;
}

export function showHome(): void {
  mountUi();
  if (!mounted) return;

  // ユーザーのスワイプ戻りアニメーションがすでに進行中なら中断しない
  if (isLocalExitAnimating) {
    closePeerConfirmModal();
    closeErrorOverlayVisual();
    closeReceivedLinksOverlayVisual();
    return;
  }

  const wasInTransferOrOverlay =
    isSendingStep1 ||
    isSendingStep2 ||
    isEmptySpaceMode ||
    isPeerConfirmOpen ||
    isReceivedOverlayOpen ||
    isErrorOverlayOpen ||
    isIncomingDropping ||
    phoneFrame.classList.contains('is-waiting-peer') ||
    phoneFrame.classList.contains('is-receiving-drop') ||
    phoneFrame.classList.contains('is-launching');

  restoreHomeFromTransferVisuals(wasInTransferOrOverlay);
}

export function showRoleSelect(): void {
  showHome();
}

export function showItemPicker(items: ContactItem[], templates: Template[]): void {
  showEditor(items, templates);
}

export function showReadyToExchange(): void {
  mountUi();
  if (!mounted) return;
  if (!isSendingStep1 && !isSendingStep2 && !isEmptySpaceMode) {
    const centerIdx = getCenterCardIndex();
    activeCenterIndex = centerIdx;
    pullProgress = 0.9;
    dropAndLandAtBottom(centerIdx, false);
  }
  flushPendingStandbyTap();
}

export function showReadyToSend(): void {
  showReadyToExchange();
}

export function showWaitingReceive(): void {
  mountUi();
  if (!mounted) return;
  if (isSendingStep1) {
    phoneFrame.classList.add('is-receive-standby');
    flushPendingStandbyTap();
    return;
  }
  if (!isEmptySpaceMode && !isTransitioning) {
    emptyPullProgress = 0.85;
    completePullDownToEmptySpace();
  }
  flushPendingStandbyTap();
}

export function showMatchConfirm(session: Session): void {
  mountUi();
  if (!mounted) return;
  matchedSession = session;
  openPeerConfirmModal(session);
}

export function showEditor(items: ContactItem[], templates: Template[]): void {
  mountUi();

  // 新規保存時にメモを新規生成された ID へ紐付ける
  let focusId: string | undefined;
  if (pendingSaveMemo) {
    if (pendingSaveMemo.existingId) {
      focusId = pendingSaveMemo.existingId;
      if (pendingSaveMemo.memo) {
        itemMemos[pendingSaveMemo.existingId] = pendingSaveMemo.memo;
      } else {
        delete itemMemos[pendingSaveMemo.existingId];
      }
      saveMemosToStorage();
    } else {
      const added = items.find((it) => !pendingSaveMemo!.prevIds.has(it.id));
      if (added) {
        focusId = added.id;
        if (pendingSaveMemo.memo) {
          itemMemos[added.id] = pendingSaveMemo.memo;
          saveMemosToStorage();
        }
      }
    }
    pendingSaveMemo = null;
  } else if (currentModeIndex === 1) {
    const prevTplIds = new Set(currentTemplates.map((t) => t.id));
    const addedTpl = templates.find((t) => !prevTplIds.has(t.id));
    if (addedTpl) {
      focusId = addedTpl.id;
    }
  }

  currentItems = items.map((it) => ({ ...it }));
  currentTemplates = templates.map((tpl) => ({ ...tpl, itemIds: [...tpl.itemIds] }));

  if (isBulkSavingOnboarding) {
    return;
  }

  if (!mounted) {
    rebuildModesFromStore(focusId);
    return;
  }

  const shouldCloseDetail = pendingDetailClose && isDetailOpen;
  pendingDetailClose = false;

  if (shouldCloseDetail) {
    closeCardDetail(0, () => {
      rebuildModesFromStore(focusId);
      buildWheelCards(currentModeIndex);
      renderAllCards(1);
      updateCenterTitle(true);
    });
  } else {
    rebuildModesFromStore(focusId);
    buildWheelCards(currentModeIndex);
    renderAllCards(1);
    updateCenterTitle(true);
  }
}

export function playSendAnimation(): void {
  vibratePattern([45, 30, 80]);
}

export function playReceiveAnimation(): void {
  vibratePattern([45, 30, 80]);
}

export function showReceivedLinks(links: SafeLink[]): void {
  mountUi();
  if (!mounted) return;

  const copied = links.map((l) => ({ ...l }));

  // 自分の「i」が上へ飛び出している最中なら完了後に続けて受信演出を再生
  if (isFlyInProgress) {
    pendingIncomingLinks = copied;
    return;
  }

  handleIncomingLinksPresentation(copied);
}

export function confirmOpenLink(link: SafeLink): boolean {
  if (skipNativeConfirmOnce) {
    skipNativeConfirmOnce = false;
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
    return window.confirm(
      `${link.label}\nドメイン: ${link.domain}\n(${link.value})\n\nこの外部リンクを開きますか？`,
    );
  }
  return true;
}

export function showHistory(records: ReceivedRecord[]): void {
  currentHistory = records.map((rec) => ({
    ...rec,
    links: rec.links.map((l) => ({ ...l })),
  }));
  mountUi();
  if (!mounted) return;
  renderHistoryView();
}

export function showError(error: ErrorCode): void {
  mountUi();
  if (!mounted) return;

  if (isBulkSavingOnboarding) {
    onboardingSaveError = error;
    return;
  }

  pendingSaveMemo = null;
  pendingDetailClose = false;
  const msg = ERROR_MESSAGES[error] ?? '予期しないエラーが発生しました';

  if (isDetailOpen) {
    showInlineDetailError(msg);
    return;
  }

  if (error === 'PERMISSION_DENIED') {
    showMiniToast(msg, 3600);
    return;
  }

  if (
    !isSendingStep1 &&
    !isSendingStep2 &&
    !isEmptySpaceMode &&
    !isPeerConfirmOpen &&
    !isWaitingPeer &&
    !phoneFrame.classList.contains('is-waiting-peer') &&
    !phoneFrame.classList.contains('is-connecting')
  ) {
    showMiniToast(msg, 3400);
    return;
  }

  openErrorOverlay(msg, error);
}

export const uiAlpha: UiModule = {
  bindHandlers,
  showHome,
  showRoleSelect,
  showReadyToExchange,
  showReadyToSend,
  showWaitingReceive,
  showMatchConfirm,
  showEditor,
  showItemPicker,
  playSendAnimation,
  playReceiveAnimation,
  showReceivedLinks,
  confirmOpenLink,
  showHistory,
  showError,
};

/** 互換用エイリアス */
export const uiBeta: UiModule = uiAlpha;
