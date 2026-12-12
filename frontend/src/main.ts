/**
 * @fileoverview クライアント側エントリポイント（α-test 版：本実装バックエンド＋扇形ダイヤル新UI起動）。
 *
 * 【責務】
 * - `{ ...stub, ...real }` の形式で、全モジュール（`link` / `store` / `sensor` / `net`）を本実装で合成する
 * - α-test 用 UI（`uiAlpha`）と手動接触トリガーを接続して `app.startApp()` を起動する
 */

import './dial.css';
import { createApp } from '../../backend/client/src/app';
import type {
  LinkModule,
  NetModule,
  SensorModule,
  StoreModule,
} from '../../backend/client/src/contracts';
import { linkStub } from '../../backend/client/src/link.stub';
import { linkReal } from '../../backend/client/src/link';
import { netStub } from '../../backend/client/src/net.stub';
import { netReal } from '../../backend/client/src/net';
import { sensorStub } from '../../backend/client/src/sensor.stub';
import { sensorReal, triggerManualTap } from '../../backend/client/src/sensor';
import { storeStub } from '../../backend/client/src/store.stub';
import { storeReal } from '../../backend/client/src/store';
import type { ContactItem } from '../../backend/shared/types';
import {
  bindManualTapTrigger,
  decodeShareProfileParam,
  hydrateInitialData,
  notifyProfileRestored,
  uiAlpha,
} from './ui';

const link: LinkModule = { ...linkStub, ...linkReal };
const store: StoreModule = { ...storeStub, ...storeReal };
const sensor: SensorModule = { ...sensorStub, ...sensorReal };
const net: NetModule = { ...netStub, ...netReal };

/**
 * 起動時に `?share_profile=...` が付与されている場合、
 * 個別URLとプリセット情報を復元・保存して URL からクエリパラメータを消去する。
 */
function restoreSharedProfileFromUrl(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const url = new URL(window.location.href);
  const rawParam = url.searchParams.get('share_profile');
  if (!rawParam) {
    return;
  }

  // クエリパラメータを URL から消去（リロード時の再適用を防止）
  url.searchParams.delete('share_profile');
  const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
  try {
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // ignore history restriction
  }

  const decoded = decodeShareProfileParam(rawParam);
  if (!decoded) {
    return;
  }

  const validItems: ContactItem[] = [];
  for (const item of decoded.items) {
    const trimmedValue = item.value.trim();
    const validated = link.validateLink(trimmedValue);
    if (!validated.ok) {
      continue;
    }
    validItems.push({
      id: item.id,
      type: item.type,
      label: item.label.trim(),
      value: trimmedValue,
    });
  }

  if (validItems.length === 0) {
    return;
  }

  // 未編集の初期サンプル項目が残っていればクリーンアップしてから復元する
  for (const existing of store.listItems()) {
    if (
      (existing.id === 'default-x' && existing.value === 'https://x.com/example') ||
      (existing.id === 'default-web' && existing.value === 'https://example.com')
    ) {
      store.deleteItem(existing.id);
    }
  }

  let savedItemsCount = 0;
  for (const item of validItems) {
    const res = store.saveItem(item);
    if (res.ok) {
      savedItemsCount += 1;
    }
  }

  const savedItemIds = new Set(store.listItems().map((it) => it.id));
  let savedTemplatesCount = 0;
  for (const tpl of decoded.templates) {
    const validIds = tpl.itemIds.filter((id) => savedItemIds.has(id));
    if (!tpl.name.trim() || validIds.length === 0) {
      continue;
    }
    const res = store.saveTemplate({
      id: tpl.id,
      name: tpl.name.trim(),
      itemIds: validIds,
    });
    if (res.ok) {
      savedTemplatesCount += 1;
    }
  }

  if (savedItemsCount > 0) {
    notifyProfileRestored(savedItemsCount, savedTemplatesCount);
  }
}

// 別ブラウザ引き継ぎリンク経由の起動時は、初期描画前にデータを自動復元する
restoreSharedProfileFromUrl();

// PC / 実機テストで本物の WebSocket 同時押し照合を発火するトリガーを接続
bindManualTapTrigger(() => triggerManualTap());

// 起動時に端末内保存済み（localStorage）のリンク・プリセット・履歴を UI へ初期反映
hydrateInitialData(store.listItems(), store.listTemplates(), store.listHistory());

const app = createApp({
  link,
  store,
  sensor,
  net,
  ui: uiAlpha,
});

app.startApp();
