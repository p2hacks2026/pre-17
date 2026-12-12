# Project Source Bundle: pre-17

このファイルは `pre-17` プロジェクトの全ソースコードおよびドキュメントを Gemini への入力ソース用に 1 ファイルへ統合したものです。

## 収録概要

- ブランチ: `β-test`（現在の作業ツリー状態を反映）
- 収録ファイル数: 27 ファイル
- 合計行数: 7,966 行 / 合計文字数: 218,033 文字
- 除外対象: `.git/`, `node_modules/`, `dist/`, `package-lock.json`, `.gitignore`, 未追跡プロトタイプ `ｖ２.html`

## 収録ファイル一覧

| # | パス | 行数 | 文字数 |
|---:|---|---:|---:|
| 1 | `README_DEV.md` | 241 | 8,009 |
| 2 | `README.md` | 45 | 1,095 |
| 3 | `backend/shared/types.ts` | 95 | 2,331 |
| 4 | `backend/client/src/contracts.ts` | 109 | 3,169 |
| 5 | `frontend/package.json` | 16 | 318 |
| 6 | `frontend/tsconfig.json` | 19 | 556 |
| 7 | `frontend/vite.config.ts` | 26 | 560 |
| 8 | `frontend/index.html` | 19 | 501 |
| 9 | `frontend/src/vite-env.d.ts` | 1 | 38 |
| 10 | `frontend/src/main.ts` | 46 | 1,570 |
| 11 | `frontend/src/dial.css` | 1,123 | 20,824 |
| 12 | `frontend/src/ui.ts` | 3,370 | 99,951 |
| 13 | `frontend/src/ui.stub.ts` | 441 | 13,157 |
| 14 | `backend/client/src/app.ts` | 456 | 11,406 |
| 15 | `backend/client/src/net.ts` | 289 | 7,873 |
| 16 | `backend/client/src/sensor.ts` | 187 | 5,164 |
| 17 | `backend/client/src/store.ts` | 211 | 6,021 |
| 18 | `backend/client/src/link.ts` | 205 | 5,578 |
| 19 | `backend/client/src/net.stub.ts` | 97 | 2,877 |
| 20 | `backend/client/src/sensor.stub.ts` | 52 | 1,410 |
| 21 | `backend/client/src/store.stub.ts` | 89 | 2,349 |
| 22 | `backend/client/src/link.stub.ts` | 55 | 1,293 |
| 23 | `backend/server/package.json` | 24 | 481 |
| 24 | `backend/server/tsconfig.json` | 17 | 424 |
| 25 | `backend/server/.env.example` | 19 | 385 |
| 26 | `backend/server/src/index.ts` | 44 | 1,167 |
| 27 | `backend/server/src/server.ts` | 670 | 19,526 |

---

## File: `README_DEV.md` (241 lines)

````markdown
# β-test 開発・テスト・フロント改修ガイド

> ルートの `README.md` は提出用アピールシートのため残しています。開発手順・βテスト方法・フロントデザインの変更方法はこのファイルを参照してください。

---

## 1. フォルダ構成

```text
pre-17/
├── README.md                  # 提出用アピールシート
├── README_DEV.md              # 本ドキュメント（開発・βテスト・デザイン変更手順）
├── frontend/                  # フロントエンド UI・Vite 起動一式（デザイン改修の主な作業場所）
│   ├── index.html             # HTML ベース
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts         # /ws・/health を中継サーバー(8080)へプロキシ
│   └── src/
│       ├── main.ts            # エントリポイント（UI とバックエンドロジックを合成）
│       ├── dial.css           # v2 扇形ダイヤル・SVG・モーダル用スタイル
│       ├── ui.ts              # フロントエンド UI（UiModule 実装）
│       ├── ui.stub.ts         # デバッグ用ハリボテ UI
│       └── vite-env.d.ts
└── backend/
    ├── client/src/            # ブラウザ側ロジック（UI からは原則直接触らない）
    │   ├── contracts.ts       # フロント⇔バックエンドの境界契約（UiModule / UiHandlers）
    │   ├── app.ts             # 画面遷移・進行管理オーケストレーター
    │   ├── sensor.ts          # 加速度センサー接触検知・感度閾値
    │   ├── net.ts             # WebSocket 待機・マッチング・送受信
    │   ├── store.ts           # localStorage 保存（連絡先・受信履歴最大50件）
    │   └── link.ts            # URL スキーム検証・サニタイズ・正規化
    ├── server/                # Node.js WebSocket 中継サーバー（ゼロ永続化・インメモリのみ）
    │   ├── .env.example
    │   ├── package.json
    │   └── src/
    │       ├── index.ts       # 環境変数読込・起動エントリ
    │       └── server.ts      # 同時振動マッチング・中継ロジック
    └── shared/
        └── types.ts           # クライアント・サーバー共通の型定義
```

### 交換モードの仕様
- **プリセット / 単一リンク送信（相互交換・片方向自動判別）**：
  - 送信したいカードを上スワイプして待機します。両方がカードを選んだ場合は **相互交換**、片方が「＋」カードを上スワイプ（受信のみ）した場合は **片方向送受信** として自動的にマッチします。
- **3ステップ操作**：カード上スワイプ（待機） → 「！」ボタン同時押し（マッチング＆確認マーク照合） → 「！」上スワイプ（送信／受信実行）

---

## 2. βテストの方法

### 前提
- Node.js 20 以上が使えること
- ターミナルを 2 つ（スマホ実機テスト時は HTTPS トンネル用に 3 つ）開きます

### Step 1: 中継サーバーを起動する（ターミナル 1）

初回のみ `npm install` が必要です。

```bash
cd backend/server
npm install
npm run dev
```

#### よく使う環境変数オプション（必要に応じて先頭に付けて起動）
```bash
# 時間差の許容を緩める（デフォルト 500ms → 1500ms）＋別回線（5G と Wi-Fi 等）でもテスト可能にする
MATCH_MAX_TIME_DIFF_MS=1500 MATCH_ALLOW_OPEN_BETA=true npm run dev
```

| 環境変数 | デフォルト | 説明 |
| --- | --- | --- |
| `PORT` | `8080` | 中継サーバーの待ち受けポート |
| `MATCH_MAX_TIME_DIFF_MS` | `500` | 同時押し／同時振動マッチングの許容時間差（ms）。テスト時は `1500〜2500` が試しやすい |
| `MATCH_MAX_DISTANCE_METERS` | `50` | 位置情報による近接判定の許容距離（m） |
| `SESSION_TTL_MS` | `60000` | マッチング成立後、確認〜上スワイプ送信までのセッション保持上限（ms） |
| `MATCH_ALLOW_OPEN_BETA` | `false` | `true` にすると別回線かつ位置情報オフでもタイミング一致のみでマッチ可能 |

---

### Step 2: フロントエンドを起動する（ターミナル 2）

```bash
cd frontend
npm install
npm run dev
```

- **PC のブラウザ 2 タブで試す場合**：このまま `http://localhost:5173` を 2 タブで開き、マウスドラッグ（左右でカード選択・上で待機移行／「！」発射）または矢印キー（`←` `→` `↑`）で操作し、両タブの「！」ボタンを同時にクリックすれば確認できます。

---

### Step 3: PC ＋ スマホ（またはスマホ 2 台）実機で試す（HTTPS トンネル・ターミナル 3）

iPhone / iPad（Safari）や Android（Chrome）では **HTTPS 環境でないと加速度センサーが動作しません**。
`frontend/vite.config.ts` が `/ws` を `127.0.0.1:8080` へプロキシしているため、**ポート `5173` だけ HTTPS で公開**すれば WebSocket も含めて 1 つの URL で動作します。

#### おすすめ：Cloudflare Quick Tunnel（`cloudflared`・アカウント不要）

**初回セットアップ（1 行ずつ実行）**
```bash
mkdir -p ~/.local/bin
```
```bash
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o ~/.local/bin/cloudflared
```
```bash
chmod +x ~/.local/bin/cloudflared
```

**トンネル起動（毎回実行）**
```bash
~/.local/bin/cloudflared tunnel --url http://localhost:5173
```

ログの中に表示される `https://xxxx-xxxx-xxxx.trycloudflare.com` をスマホ（および PC）で開きます（終了は `Ctrl + C`）。
※ PC 側は `http://localhost:5173` でも同じ `https://...trycloudflare.com` でも接続できますが、**同じネットワーク判定（IP 一致）にしたい場合は両方とも同じ `trycloudflare.com` URL を開くか、Step 1 で `MATCH_ALLOW_OPEN_BETA=true` を付けて起動**してください。

#### 代替手段（予備）
- **`localhost.run`（追加インストール不要・混雑時は接続不可のことあり）**
  ```bash
  ssh -R 80:localhost:5173 nokey@localhost.run
  ```
- **VS Code ポート転送**：「ポート」タブで `5173` を右クリック →「ポートの可視性」→「パブリック」

---

### Step 4: 新 UI での操作手順（PC・スマホ共通）

1. **両端末（PC とスマホ、またはスマホ 2 台）** で Step 3 の URL を開く。
2. **URL・プリセットを登録する（任意）**：
   - カルーセルを左右にスワイプ／ドラッグして **「＋」カード** を中央に合わせ、**タップ（クリック）** する。
   - 開いたモーダルの **「🔗 URL・連絡先」タブ** で任意の URL や SNS を登録し、必要に応じて **「⭐ プリセット」タブ** で複数リンクの組み合わせを作成・保存する（ブラウザの `localStorage` に保存されます）。
   - ※ 下部の半円ドームを **1 回タップ** すると「プリセットモード ⇄ 単一リンクモード」が切り替わります（単一リンクモードではカードと「！」ボタンが一回り小さくなります）。
3. **待機状態へ移行する（Step A）**：
   - 送りたいプリセット／単一リンクカードを中央に合わせて **上方向にスワイプ（PC は上へドラッグまたは `↑` キー）** する。
   - **受け取るだけ（受信のみ）にしたい場合**は、**「＋」カード** を中央に合わせた状態で **上方向にスワイプ** する。
   - カードが吸い込まれ、下部の半円が丸い **「！」ボタン** に変化する。
   - **★ iPhone / iPad で物理コツンも試す場合**：待機画面上の **「📳 加速度センサーを有効にする」** をタップして許可しておく。
4. **同時押しマッチング＆確認（Step B）**：
   - 両端末が「！」待機画面になったら、タイミングを合わせて **「！」ボタンを同時押し**（または端末同士を軽くコツン）する。
   - マッチングが成立すると確認画面が開き、両端末に **同じ確認マーク（絵文字＋3桁コード）** と送信内容（受信のみの場合はその旨）が表示される。
   - 内容と相手を確認し、両端末で **「はい」** をタップする（「いいえ」でホームへ戻る）。
5. **送信／受信の実行（Step C）**：
   - 上方向矢印ガイド付きの **「！」ボタンを上にスワイプ（PC は上へドラッグ）** して発射する。
   - 送信・受信が完了すると、受け取ったリンク一覧が表示される（履歴にも自動保存）。
6. **受信履歴の確認**：
   - ホーム画面で下部の半円ドームを **2 回タップ（ダブルタップ）** すると受信履歴モーダルが開き、リンクをタップするとドメイン確認後に開けます。

#### 実機テストでつまずきやすいポイント
- **PC（localhost）とスマホ（trycloudflare）でマッチしない**：PC は `127.0.0.1`、スマホは別 IP として認識されるため、Step 1 のサーバー起動時に必ず `MATCH_ALLOW_OPEN_BETA=true`（および時間差を緩める `MATCH_MAX_TIME_DIFF_MS=1500`）を付けてください。
- **スマホ同士で別回線（5G と Wi-Fi）**：位置情報が許可されていれば別回線でもマッチしますが、屋内や位置情報未許可の場合は `MATCH_ALLOW_OPEN_BETA=true` を付けて試してください。
- **iPad / iPhone でコツンが反応しにくい**：物理コツンの代わりに「！」ボタンの同時押しでもそのままマッチングできます。物理コツンを使う場合は下の「3. センサー感度の調整メモ」を参照して閾値を下げてみてください。
- **iPad / iPhone で誤ってセンサーを拒否した**：Safari のタブを一度閉じて開き直すと再確認できます。

---

## 3. センサー感度の調整メモ

加速度センサーの感度は **`backend/client/src/sensor.ts`** の先頭付近にある定数で調整できます。

```ts
// backend/client/src/sensor.ts
const LINEAR_ACCEL_THRESHOLD = 11;   // 重力除去済み加速度の検知閾値（m/s²）
const GRAVITY_DELTA_THRESHOLD = 13;  // 重力込み加速度の差分検知閾値（m/s²）
const TAP_COOLDOWN_MS = 700;         // 連続発火を防ぐクールダウン（ms）
```

### 調整の目安
- **反応が鈍い・iPad など重い端末でコツンが検知されない場合**：
  - `LINEAR_ACCEL_THRESHOLD` と `GRAVITY_DELTA_THRESHOLD` の数値を **下げる**
  - 目安：スマホ標準 `8〜11` / 軽めのコツン・iPad 対応 `5〜7`
- **持っているだけで誤爆する場合**：
  - 上記 2 つの数値を **上げる**（例：`12〜16`）
- **1 回の接触で 2 回反応してしまう場合**：
  - `TAP_COOLDOWN_MS` を少し伸ばす（例：`900〜1000`）

---

## 4. フロントデザインの変更方法

このプロジェクトは、**バックエンド側ロジック（`backend/client/src/*`）とフロント UI（`frontend/src/ui.ts`）が `UiModule` / `UiHandlers` 契約で完全に分離**されています。

### 疎結合ルール（重要）
- UI ファイル（`frontend/src/ui.ts` 等）から **`backend/client/src/app.ts` や `net.ts` / `sensor.ts` / `store.ts` / `link.ts` を直接 import しないでください**。
- 参照してよいのは次の型定義ファイルだけです：
  - `backend/client/src/contracts.ts`（`UiModule` / `UiHandlers`）
  - `backend/shared/types.ts`（`ContactItem` / `SafeLink` / `ReceivedRecord` / `ErrorCode` 等）
- ユーザーのボタン操作などは、すべて `bindHandlers(handlers)` で受け取った `handlers.on〜(...)` を呼び出します。

---

### パターン A：現在の UI の見た目・レイアウト・文言を変える（いちばん手軽）

編集するファイルは次の 2 つだけです：

1. **`frontend/src/dial.css`**
   - 配色・扇形カードのサイズ・半円ドーム・「！」ボタン・モーダルやアニメーションを自由に変更できます。
2. **`frontend/src/ui.ts`**
   - ホーム画面の扇形カルーセル・待機画面・確認画面・上スワイプ発射画面・各種モーダルの DOM 構造や文言・演出を変更できます。

---

### パターン B：React / Vue / Tailwind CSS など別 UI に本格的に差し替える

1. `frontend/` ディレクトリで必要なライブラリを追加します（例：`cd frontend && npm install ...`）。
2. **`backend/client/src/contracts.ts` の `UiModule` インターフェースを満たすオブジェクト**を新しく作成します（例：`frontend/src/myUi.ts`）。
   - `UiModule` が要求するメソッド一覧：
     - `bindHandlers(handlers)`：バックエンド側の操作ハンドラを受け取る
     - `showHome()` / `showRoleSelect()` / `showItemPicker(items, templates)`
     - `showReadyToExchange()` / `showReadyToSend()` / `showWaitingReceive()`
     - `playSendAnimation()` / `playReceiveAnimation()` / `showReceivedLinks(links)`
     - `confirmOpenLink(link)` / `showEditor(items, templates)` / `showHistory(records)` / `showError(error)`
3. **`frontend/src/main.ts`** の `ui:` を差し替えます：
   ```ts
   // frontend/src/main.ts
   const app = createApp({
     link,
     store,
     sensor,
     net,
     ui: myCustomUi, // ← uiBeta から差し替えるだけ！
   });
   ```
   これだけで、マッチング・センサー・保存・セキュリティ検証などのロジックを一切壊さずにデザインだけを丸ごと入れ替えられます。

---

### 変更後の確認コマンド

```bash
# フロントエンドの型チェック・ビルド確認
cd frontend
npm run typecheck
npm run build

# サーバー側の型チェック・ビルド確認
cd backend/server
npm run typecheck
npm run build
```
````

## File: `README.md` (45 lines)

```markdown
# P2HACKS2025 アピールシート

## プロダクト名
ここにはプロダクト名を書きます。ロゴなどがあれば、それを貼ってもよいです。読み仮名もあると親切です。

## コンセプト
ここにはプロダクトのコンセプトを書きます。プロダクトの本質的な考え方、発想などを一文か二文で簡潔にまとめるとよいです。

## 対象ユーザ
ここにはプロダクトがターゲットにしているユーザーを書きます。
対象としているユーザーの悩みは何でしょうか？どのようなことを楽しみに生きている人でしょうか？潜在的に抱えている問題は？いろいろと考えてみるとよいでしょう。
属性を具体的に書いてもよいです。

## 利用の流れ
プロダクトを起動したり、ランディングした時やその後の流れを書きます。
手順書のようなものではなくてもよいですが、読んだらプロダクトの使い方がわかるものがよいです。
必要に応じて、プロダクトを知るまでの流れも書いてよいでしょう。

## 推しポイント
ここにはプロダクトの推しポイントを書きます。
なぜそのプロダクトはほかのプロダクトより優れているのでしょうか？他のプロダクトにはない特徴は何でしょうか？ほかでもないそのプロダクトによってユーザーはどのような嬉しさを得ますか？

## スクリーンショット(任意)
ここにはスクリーンショットを貼ります。そのままでもよいですし、画像を編集しておしゃれにしてもよいです(全くの捏造というのはしないでください)。GitHubのエディタに画像をドロップ&ドロップすると張り付きます。

## 開発体制

### 役割分担
ここには開発体制を書きます。誰が何をしましたか？役職名を付けるか、担当した領域（バックエンド、フロントエンド、デザイン、発表資料作成、など）を書いてください。一人が複数を兼任する場合もあるでしょう。

### 開発における工夫した点
開発における工夫した点を書いてください。チーム開発における工夫、技術的な工夫、スケジュール管理の工夫など、どのようなことでもよいです。

## 開発技術

### 利用したプログラミング言語
- ここには利用したプログラミング言語を書きます。
- ハイフン+スペースを最初に書くと箇条書きになります。

### 利用したフレームワーク・ライブラリ
- ここには利用したフレームワークやライブラリを書きます。

### その他開発に使用したツール・サービス
- ここにはその他開発に使用したツールやサービスを書きます。
- 例: GitHub, Figma, Canva, ChatGPT など
```

## File: `backend/shared/types.ts` (95 lines)

```typescript
/**
 * @fileoverview クライアント・サーバー共通のデータ型定義。
 *
 * 【責務】
 * - 3人並行開発の単一ソースとなるドメイン型・結果型・エラーコードを定義する
 * - `frontend` / `backend/client` と `backend/server` の双方がこのファイルを参照する
 *
 * 【ルール】
 * - 処理の失敗は例外（throw）ではなく `Result<T>`（`{ ok: false, error: ErrorCode }`）で表現する。
 */

/** 端末に登録する連絡先・SNS 項目 1 件 */
export interface ContactItem {
  id: string;
  type: 'sns' | 'phone' | 'email' | 'url';
  label: string;
  value: string;
}

/** 送信側から受信側へ一括転送するペイロード */
export interface SharePayload {
  version: number;
  items: Array<Pick<ContactItem, 'type' | 'label' | 'value'>>;
}

/** スキーム検証・サニタイズ済みの安全なリンク */
export interface SafeLink {
  type: ContactItem['type'];
  label: string;
  value: string;
  domain: string;
}

/** 受信履歴レコード（端末ローカル保存用・最大 50 件保持） */
export interface ReceivedRecord {
  id: string;
  receivedAt: string;
  links: SafeLink[];
}

/** 端末の役割（exchange: 1回の接触で相互交換 / sender: 片方向送信 / receiver: 片方向受信） */
export type Role = 'exchange' | 'sender' | 'receiver';

/** 加速度センサーによる接触（振動）検知イベント */
export interface TapEvent {
  timestamp: number;
  geo?: {
    lat: number;
    lng: number;
  };
}

/** 同時振動マッチング成立後に確立される一時セッション */
export interface Session {
  sessionId: string;
  role: Role;
}

/** アプリ全体で統一使用するエラーコード */
export type ErrorCode =
  | 'INVALID_LINK'
  | 'PERMISSION_DENIED'
  | 'MATCH_TIMEOUT'
  | 'SEND_FAILED'
  | 'DISCONNECTED'
  | 'STORAGE_FAILED';

/** 例外を投げずに成否を表現する Result 型 */
export type Result<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: ErrorCode };

/** 送信項目の組み合わせテンプレート（任意機能用） */
export interface Template {
  id: string;
  name: string;
  itemIds: string[];
}

// ============================================================================
// クライアント ↔ サーバー WebSocket メッセージ契約（共通プロトコル型）
// ============================================================================

export type ClientWsMessage =
  | { type: 'standby:enter'; role: Role }
  | { type: 'tap:notify'; event: TapEvent }
  | { type: 'payload:send'; sessionId: string; payload: SharePayload }
  | { type: 'standby:leave' };

export type ServerWsMessage =
  | { type: 'standby:entered'; standbyId: string; role: Role }
  | { type: 'match:established'; session: Session }
  | { type: 'payload:receive'; sessionId: string; payload: unknown }
  | { type: 'transfer:complete'; sessionId: string }
  | { type: 'error'; error: ErrorCode };
```

## File: `backend/client/src/contracts.ts` (109 lines)

```typescript
/**
 * @fileoverview クライアント側各モジュールのインターフェース契約定義。
 *
 * 【責務】
 * - `link` / `store` / `sensor` / `net` / `ui` が満たすべき関数シグネチャを定義する
 * - 各モジュールが互いに import し合ったり、`ui.stub.ts` が `app.ts` を import したりせずに
 *   疎結合を保つための型契約のみを置く
 */

import type {
  ContactItem,
  ErrorCode,
  ReceivedRecord,
  Result,
  Role,
  SafeLink,
  Session,
  SharePayload,
  TapEvent,
  Template,
} from '../../shared/types';

/** 連絡先保存時の入力型（id 未指定時は新規作成） */
export interface SaveItemInput {
  id?: string;
  type: ContactItem['type'];
  service?: string;
  label: string;
  value: string;
}

/** `link` モジュールの契約 */
export interface LinkModule {
  validateLink(value: string): Result<string>;
  sanitizePayload(raw: unknown): Result<SafeLink[]>;
  normalizeInput(
    type: ContactItem['type'],
    service: string | undefined,
    input: string,
  ): string;
}

/** `store` モジュールの契約 */
export interface StoreModule {
  listItems(): ContactItem[];
  resolveItems(itemIds: string[], templateIds?: string[]): ContactItem[];
  saveItem(item: ContactItem): Result<ContactItem>;
  deleteItem(itemId: string): Result;
  addHistory(links: SafeLink[]): Result<ReceivedRecord>;
  listHistory(): ReceivedRecord[];
  listTemplates(): Template[];
  saveTemplate(template: Template): Result<Template>;
  deleteTemplate(templateId: string): Result;
}

/** `sensor` モジュールの契約 */
export interface SensorModule {
  requestSensorPermission(): Promise<boolean>;
  startTapDetection(onTap: (event: TapEvent) => void): void;
  stopTapDetection(): void;
}

/** `net` モジュールの契約 */
export interface NetModule {
  enterStandby(
    role: Role,
    onPayload: (raw: unknown) => void,
    onClose: () => void,
  ): Promise<Result>;
  notifyTapAndMatch(event: TapEvent): Promise<Result<Session>>;
  sendPayload(session: Session, payload: SharePayload): Promise<Result>;
  leaveStandby(): void;
}

/** `app` が `ui.bindHandlers(handlers)` で UI 側へ渡す操作ハンドラ一覧 */
export interface UiHandlers {
  onFindDevice: () => void;
  onSelectRole: (role: Role) => void | Promise<void>;
  onRequestSensorPermission: () => Promise<boolean>;
  onSelectItems: (itemIds: string[], templateIds?: string[]) => void | Promise<void>;
  onConfirmSend?: () => void | Promise<void>;
  onOpenLink: (link: SafeLink) => void;
  onCancel: () => void;
  onOpenEditor: () => void;
  onSaveItem: (itemInput: SaveItemInput) => void;
  onDeleteItem: (itemId: string) => void;
  onOpenHistory: () => void;
  onSaveTemplate: (template: Template) => void;
  onDeleteTemplate: (templateId: string) => void;
}

/** `ui` モジュールの契約（フロントエンド班との境界） */
export interface UiModule {
  bindHandlers(handlers: UiHandlers): void;
  showHome(): void;
  showRoleSelect(): void;
  showReadyToExchange(): void;
  showReadyToSend(): void;
  showWaitingReceive(): void;
  showMatchConfirm?: (session: Session) => void;
  showEditor(items: ContactItem[], templates: Template[]): void;
  showItemPicker(items: ContactItem[], templates: Template[]): void;
  playSendAnimation(): void;
  playReceiveAnimation(): void;
  showReceivedLinks(links: SafeLink[]): void;
  confirmOpenLink(link: SafeLink): boolean;
  showHistory(records: ReceivedRecord[]): void;
  showError(error: ErrorCode): void;
}
```

## File: `frontend/package.json` (16 lines)

```json
{
  "name": "beta-test-frontend",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "typescript": "^5.7.2",
    "vite": "^6.0.7"
  }
}
```

## File: `frontend/tsconfig.json` (19 lines)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": false,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*.ts", "../backend/client/src/**/*.ts", "../backend/shared/**/*.ts"]
}
```

## File: `frontend/vite.config.ts` (26 lines)

```typescript
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    fs: {
      // backend/client/src/* および backend/shared/types.ts を安全に参照できるように許可
      allow: ['..'],
    },
    proxy: {
      // WebSocket を中継サーバーへプロキシ（スマホテスト時も1つのURL/トンネルで完結）
      '/ws': {
        target: 'ws://127.0.0.1:8080',
        ws: true,
        changeOrigin: false,
        xfwd: true,
      },
      '/health': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: false,
      },
    },
  },
});
```

## File: `frontend/index.html` (19 lines)

```html
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"
    />
    <title>β-test</title>
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap"
    />
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `frontend/src/vite-env.d.ts` (1 lines)

```typescript
/// <reference types="vite/client" />
```

## File: `frontend/src/main.ts` (46 lines)

```typescript
/**
 * @fileoverview クライアント側エントリポイント（βテスト版：本実装モジュール＋簡易モバイルUI起動）。
 *
 * 【責務】
 * - `{ ...stub, ...real }` の形式で、全モジュール（`link` / `store` / `sensor` / `net`）を本実装で合成する
 * - βテスト用 UI（`uiBeta`）と手動接触テストトリガーを接続して `app.startApp()` を起動する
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
import { bindManualTapTrigger, hydrateInitialData, uiBeta } from './ui';

const link: LinkModule = { ...linkStub, ...linkReal };
const store: StoreModule = { ...storeStub, ...storeReal };
const sensor: SensorModule = { ...sensorStub, ...sensorReal };
const net: NetModule = { ...netStub, ...netReal };

// PC / HTTP テストでも本物の WebSocket マッチングを試せる手動接触ボタンを接続
bindManualTapTrigger(() => triggerManualTap());

// 起動時に端末内保存済み（localStorage）のリンク・プリセット・履歴を UI へ初期反映
hydrateInitialData(store.listItems(), store.listTemplates(), store.listHistory());

const app = createApp({
  link,
  store,
  sensor,
  net,
  ui: uiBeta,
});

app.startApp();
```

## File: `frontend/src/dial.css` (1123 lines)

```css
:root {
  --bg: #f6f7f9;
  --fg: #1f2328;
  --muted: #5b6470;
  --line: #d9dde3;
  --accent: #1a73e8;
  --accent-fg: #ffffff;
  --surface: #ffffff;
  --font: 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', system-ui, -apple-system, sans-serif;
  color-scheme: light;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
    --bg: #0f1114;
    --fg: #e6e8eb;
    --muted: #98a1ac;
    --line: #2a2f36;
    --accent: #8ab4f8;
    --accent-fg: #062e6f;
    --surface: #171a1e;
    color-scheme: dark;
  }
}

:root[data-theme='dark'] {
  --bg: #0f1114;
  --fg: #e6e8eb;
  --muted: #98a1ac;
  --line: #2a2f36;
  --accent: #8ab4f8;
  --accent-fg: #062e6f;
  --surface: #171a1e;
  color-scheme: dark;
}

* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--bg);
  color: var(--fg);
  font: 15px/1.6 var(--font);
  overscroll-behavior: none;
}

#app {
  width: 100%;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

/* ==========================================================================
   Phone Shell (PC: centered 9:20 frame / Mobile: fullscreen 100dvh)
   ========================================================================== */
.phone {
  position: relative;
  width: 100%;
  max-width: 360px;
  max-height: min(800px, calc(100dvh - 32px));
  aspect-ratio: 9 / 20;
  border: 1px solid var(--line);
  border-radius: 28px;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.14);

  --p-bg: #ffffff;
  --p-on: #202124;
  --p-onv: #5f6368;
  --p-sc: #f1f3f4;
  --p-ol: #dadce0;
  --p-pr: #1a73e8;
  --p-onpr: #ffffff;
  --p-prc: #d2e3fc;
  --p-ok: #1e8e3e;
  --p-okc: #ceead6;
  --p-er: #d93025;
  --p-erc: #fad2cf;
  --ringL: 55%;
  --sel: hsl(var(--h, 215) 70% var(--ringL));
  --sel-a: var(--sel);
  --sel-b: var(--sel);
  --selc: hsl(var(--h, 215) 75% 90%);
  background: var(--p-bg);
}

@media (prefers-color-scheme: dark) {
  .phone:not([data-mode='light']) {
    --p-bg: #000000;
    --p-on: #e8eaed;
    --p-onv: #9aa0a6;
    --p-sc: #202124;
    --p-ol: #3c4043;
    --p-pr: #8ab4f8;
    --p-onpr: #062e6f;
    --p-prc: #174ea6;
    --p-ok: #81c995;
    --p-okc: #0d652d;
    --p-er: #f28b82;
    --p-erc: #8c1d18;
    --ringL: 68%;
    --selc: hsl(var(--h, 215) 45% 22%);
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
  }
}

.phone[data-mode='dark'] {
  --p-bg: #000000;
  --p-on: #e8eaed;
  --p-onv: #9aa0a6;
  --p-sc: #202124;
  --p-ol: #3c4043;
  --p-pr: #8ab4f8;
  --p-onpr: #062e6f;
  --p-prc: #174ea6;
  --p-ok: #81c995;
  --p-okc: #0d652d;
  --p-er: #f28b82;
  --p-erc: #8c1d18;
  --ringL: 68%;
  --selc: hsl(var(--h, 215) 45% 22%);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
}

@media (max-width: 480px) {
  #app {
    padding: 0;
  }
  .phone {
    max-width: none;
    max-height: none;
    width: 100vw;
    height: 100dvh;
    aspect-ratio: auto;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
}

/* 360x800 unified stage scaled cleanly by HS so SVG and HTML coordinates align 1:1 */
#stage-root {
  position: absolute;
  left: 0;
  top: 0;
  width: 360px;
  height: 800px;
  transform-origin: 0 0;
}

#stage-root svg#svg {
  display: block;
  width: 360px;
  height: 800px;
}

.f-bg { fill: var(--p-bg); }
.f-on { fill: var(--p-on); }
.f-onv { fill: var(--p-onv); }
.f-sc { fill: var(--p-sc); }
.f-ol { fill: var(--p-ol); }
.f-pr { fill: var(--p-pr); }
.f-onpr { fill: var(--p-onpr); }
.f-prc { fill: var(--p-prc); }
.f-ok { fill: var(--p-ok); }
.f-okc { fill: var(--p-okc); }
.f-er { fill: var(--p-er); }
.f-erc { fill: var(--p-erc); }
.f-sel { fill: var(--sel); }
.f-selc { fill: var(--selc); }
.s-sel { stroke: var(--sel); }
.s-selc { stroke: var(--selc); }
.s-ok { stroke: var(--p-ok); }
.s-ol { stroke: var(--p-ol); }
.s-prc { stroke: var(--p-prc); }
.s-pr { stroke: var(--p-pr); }

.t {
  font-family: var(--font);
  font-weight: 500;
  text-anchor: middle;
}

.e,
.pr {
  transform-box: fill-box;
  transform-origin: center;
}

.scr {
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s cubic-bezier(0.7, 0, 0.2, 1);
}

.scr.on {
  opacity: 1;
}

/* ==========================================================================
   Home Dial (360x800)
   ========================================================================== */
#home {
  position: absolute;
  left: 0;
  top: 0;
  width: 360px;
  height: 800px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s cubic-bezier(0.7, 0, 0.2, 1);
  -webkit-user-select: none;
  user-select: none;
}

#home.on {
  opacity: 1;
  pointer-events: auto;
}

.page-dots {
  position: absolute;
  top: 28px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 10px;
  z-index: 30;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1.5px solid var(--p-on);
  background: var(--p-bg);
  cursor: pointer;
  transition: background 0.2s ease;
}

.dot.active {
  background: var(--p-on);
}

.dial-stage {
  position: relative;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
  z-index: 5;
}

.dial-stage:active {
  cursor: grabbing;
}

.dial-wheel {
  position: absolute;
  inset: 0;
}

.bottom-circle {
  position: absolute;
  bottom: -245px;
  left: 50%;
  transform: translateX(-50%);
  width: 300px;
  height: 300px;
  border-radius: 50%;
  background: var(--p-sc);
  z-index: 15;
  pointer-events: none;
}

.card-item {
  position: absolute;
  left: 50%;
  bottom: 76px;
  width: 68px;
  height: 280px;
  margin-left: -34px;
  border-radius: 8px;
  transform-origin: 50% 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  font: 500 24px var(--font);
  will-change: transform, opacity;
}

.card-item.package-card {
  width: 148px;
  margin-left: -74px;
}

.bottom-swipe-zone {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 248px;
  height: 76px;
  z-index: 25;
  touch-action: none;
  cursor: ns-resize;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 12px;
}

.dome-hint {
  font: 500 11px/1.2 var(--font);
  color: var(--p-onv);
  letter-spacing: 0.03em;
  opacity: 0.78;
  pointer-events: none;
}

#pbar {
  position: absolute;
  display: none;
  z-index: 18;
  background: linear-gradient(180deg, var(--sel-a), var(--sel-b));
  color: var(--p-onpr);
  font: 500 24px var(--font);
  align-items: center;
  justify-content: center;
  pointer-events: none;
  overflow: hidden;
}

#pdot {
  position: absolute;
  display: none;
  z-index: 18;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--sel-b);
  pointer-events: none;
}

/* Empty ("+") styling: outline only, transparent inside */
.phone[data-empty] {
  --sel: var(--p-on) !important;
  --sel-a: var(--p-on) !important;
  --sel-b: var(--p-on) !important;
  --selc: transparent !important;
}

.phone[data-empty] #pbar {
  background: transparent;
  box-sizing: border-box;
  border: 3px solid var(--p-on);
  color: var(--p-on);
}

.phone[data-empty] #pdot {
  background: transparent;
  box-sizing: border-box;
  border: 3px solid var(--p-on);
}

.phone[data-empty] #wg rect,
.phone[data-empty] #wg circle,
.phone[data-empty] #wgr rect,
.phone[data-empty] #wgr circle,
.phone[data-empty] #fi rect,
.phone[data-empty] #fi circle,
.phone[data-empty] #s-ok g rect,
.phone[data-empty] #s-ok g circle {
  fill: none !important;
  stroke: var(--p-on);
  stroke-width: 3;
}

.phone[data-empty] circle.f-selc {
  stroke: var(--p-on);
  stroke-opacity: 0.25;
  stroke-width: 2;
}

.phone[data-empty] #b-yes text {
  fill: var(--p-bg);
}

/* Item info shown in top margin of home screen */
#info {
  position: absolute;
  left: 24px;
  right: 24px;
  top: 296px;
  text-align: center;
  z-index: 3;
  pointer-events: none;
}

#inf-t {
  font: 700 24px/1.3 var(--font);
  color: var(--p-on);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#inf-sub {
  margin-top: 4px;
  font: 400 12px/1.4 var(--font);
  color: var(--p-onv);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ==========================================================================
   Edit Screens (Card Detail / Package Detail)
   ========================================================================== */
#edit {
  position: absolute;
  left: 0;
  top: 0;
  width: 360px;
  height: 800px;
  transform-origin: 0 0;
  opacity: 0;
  pointer-events: none;
  background: var(--p-bg);
  color: var(--p-on);
  font-family: var(--font);
  transition: opacity 0.25s cubic-bezier(0.7, 0, 0.2, 1);
  z-index: 40;
  -webkit-user-select: text;
  user-select: text;
  --eh: 215;
  --eacc: hsl(var(--eh) 70% var(--ringL));
}

#edit.on {
  opacity: 1;
  pointer-events: auto;
}

.ed-top {
  position: absolute;
  left: 16px;
  right: 16px;
  top: 20px;
  height: 44px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.ed-top .sp {
  flex: 1;
}

.ed-btn {
  font: 500 15px var(--font);
  border: 0;
  background: transparent;
  color: var(--p-onv);
  height: 40px;
  padding: 0 16px;
  border-radius: 20px;
  cursor: pointer;
}

.ed-btn.del {
  color: var(--p-er);
}

.ed-btn.save {
  background: var(--eacc);
  color: var(--p-onpr);
}

.ed-btn.back {
  padding: 0 10px;
  font-size: 24px;
  color: var(--p-on);
}

.ed-err {
  position: absolute;
  left: 24px;
  right: 24px;
  top: 68px;
  font: 500 12px/1.4 var(--font);
  color: var(--p-er);
  display: none;
}

.ed-err.on {
  display: block;
}

.ed-field {
  display: block;
  box-sizing: border-box;
  width: 100%;
  border: 1.5px solid var(--p-ol);
  border-radius: 14px;
  background: var(--p-bg);
  color: var(--p-on);
  font: 400 15px var(--font);
  padding: 13px 15px;
  outline: none;
  transition: border-color 0.2s;
}

.ed-field:focus {
  border-color: var(--eacc);
}

.ed-field::placeholder {
  color: var(--p-onv);
}

#ed-card,
#ed-pkg {
  position: absolute;
  inset: 0;
  display: none;
}

#ed-card.on,
#ed-pkg.on {
  display: block;
}

#ed-card .ed-card-body {
  position: absolute;
  left: 24px;
  right: 24px;
  top: 94px;
  bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-y: auto;
  touch-action: pan-y;
}

#ed-card .f-title {
  font: 700 20px var(--font);
  border-color: transparent;
  border-bottom-color: var(--p-ol);
  border-radius: 0;
  padding-left: 0;
}

.ed-color-bar {
  height: 4px;
  border-radius: 2px;
  background: var(--eacc);
  transition: background 0.2s ease;
}

.ed-hint {
  margin: 0;
  font: 400 12px/1.5 var(--font);
  color: var(--p-onv);
}

#ed-pkg .f-name {
  position: absolute;
  left: 24px;
  right: 24px;
  top: 86px;
  width: auto;
  font: 700 20px var(--font);
  border-color: transparent;
  border-bottom-color: var(--p-ol);
  border-radius: 0;
  padding-left: 0;
}

#ed-list {
  position: absolute;
  left: 12px;
  right: 12px;
  top: 158px;
  bottom: 92px;
  overflow-y: auto;
  touch-action: pan-y;
  border-top: 1px solid var(--p-ol);
}

.ed-row {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 13px 10px 13px 14px;
  border-bottom: 1px solid var(--p-ol);
  border-left: 4px solid hsl(var(--rh, 215) 70% var(--ringL));
  cursor: pointer;
}

.ed-row input[type='checkbox'] {
  width: 20px;
  height: 20px;
  flex: none;
  accent-color: hsl(var(--rh, 215) 70% var(--ringL));
}

.ed-row .tx {
  min-width: 0;
  flex: 1;
}

.ed-row .m {
  font: 500 15px/1.35 var(--font);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ed-row .u {
  font: 400 12px/1.35 var(--font);
  color: var(--p-onv);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#ed-add {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 24px;
  height: 50px;
  border-radius: 25px;
  border: 1.5px solid var(--p-ol);
  background: transparent;
  color: var(--eacc);
  font: 500 15px var(--font);
  cursor: pointer;
}

/* ==========================================================================
   Menu Sheet (Pulled up from Dome: Received History & App Info)
   ========================================================================== */
#menu-scrim {
  position: absolute;
  inset: 0;
  z-index: 14;
  background: transparent;
  pointer-events: none;
}

#menu-sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 520px;
  z-index: 41;
  opacity: 0;
  touch-action: none;
  font-family: var(--font);
  color: var(--p-on);
  pointer-events: none;
  padding-top: 26px;
  display: flex;
  flex-direction: column;
}

#menu-sheet.on {
  pointer-events: auto;
}

.mn-handle {
  width: 40px;
  height: 5px;
  border-radius: 3px;
  background: var(--p-ol);
  margin: 8px auto 0;
  flex: none;
}

.mn-acc {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 22px 14px;
  flex: none;
}

.mn-av {
  flex: none;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  background: var(--p-bg);
  display: grid;
  place-items: center;
  font: 700 22px var(--font);
  color: var(--p-pr);
}

.mn-nm {
  font: 700 18px/1.3 var(--font);
}

.mn-id {
  font: 400 12px/1.4 var(--font);
  color: var(--p-onv);
}

.mn-theme-btn {
  margin-left: auto;
  border: 1px solid var(--p-ol);
  background: var(--p-bg);
  color: var(--p-on);
  border-radius: 999px;
  padding: 6px 12px;
  font: 500 12px var(--font);
  cursor: pointer;
}

.mn-scroll {
  flex: 1;
  overflow-y: auto;
  touch-action: pan-y;
  padding: 0 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mn-sec-title {
  font: 700 12px/1.3 var(--font);
  color: var(--p-onv);
  padding: 0 6px;
}

.mn-list {
  background: var(--p-bg);
  border-radius: 18px;
  overflow: hidden;
}

.mn-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 54px;
  padding: 10px 16px;
  font: 500 14px/1.35 var(--font);
  border-bottom: 1px solid var(--p-sc);
  cursor: pointer;
}

.mn-row:last-child {
  border-bottom: 0;
}

.mn-row:active {
  background: var(--p-sc);
}

.mn-row-meta {
  flex: 1;
  min-width: 0;
}

.mn-row-sub {
  font: 400 11px/1.35 var(--font);
  color: var(--p-onv);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mn-row .ch {
  margin-left: auto;
  color: var(--p-onv);
  font-size: 18px;
}

.mn-empty {
  padding: 18px 16px;
  font: 400 13px/1.5 var(--font);
  color: var(--p-onv);
  text-align: center;
}

.mn-pwa-card {
  background: var(--p-bg);
  border-radius: 18px;
  padding: 14px 16px;
  font: 400 12px/1.55 var(--font);
  color: var(--p-onv);
}

.mn-pwa-card strong {
  display: block;
  color: var(--p-on);
  font-size: 13px;
  margin-bottom: 4px;
}

/* ==========================================================================
   Action Overlays over SVG Screens (Wait Controls, Confirm List, Recv Links)
   ========================================================================== */
.svg-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.25s cubic-bezier(0.7, 0, 0.2, 1), visibility 0s linear 0.25s;
  z-index: 30;
}

.svg-overlay.on {
  opacity: 1;
  visibility: visible;
  transition: opacity 0.25s cubic-bezier(0.7, 0, 0.2, 1), visibility 0s linear 0s;
}

/* Wait / Link subtle bottom controls */
#wait-overlay {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 36px 24px 30px;
}

.wait-top-hint {
  text-align: center;
  font: 500 13px/1.45 var(--font);
  color: var(--p-onv);
  background: color-mix(in srgb, var(--p-bg) 82%, transparent);
  padding: 6px 14px;
  border-radius: 999px;
}

.wait-bottom-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  pointer-events: none;
}

#wait-overlay.on .wait-bottom-actions {
  pointer-events: auto;
}

.pill-action {
  appearance: none;
  border: 1px solid var(--p-ol);
  background: color-mix(in srgb, var(--p-bg) 88%, transparent);
  color: var(--p-on);
  border-radius: 999px;
  padding: 8px 14px;
  font: 500 12px var(--font);
  cursor: pointer;
  backdrop-filter: blur(8px);
}

.pill-action.primary {
  border-color: var(--sel);
  color: var(--sel);
}

.pill-action.ghost {
  border-color: transparent;
  color: var(--p-onv);
}

/* Confirm items overlay positioned cleanly inside SVG card (x=32, y=450, w=296, h=200) */
#confirm-overlay .cf-verify {
  position: absolute;
  left: 32px;
  right: 32px;
  top: 268px;
  text-align: center;
  font: 700 14px/1.3 var(--font);
  color: var(--p-onv);
}

#confirm-overlay .cf-card {
  position: absolute;
  left: 32px;
  top: 450px;
  width: 296px;
  height: 200px;
  padding: 16px 18px;
  overflow-y: auto;
  touch-action: pan-y;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

#confirm-overlay.on .cf-card {
  pointer-events: auto;
}

.cf-card-head {
  font: 700 12px/1.3 var(--font);
  color: var(--p-onv);
}

.cf-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 12px;
  background: var(--p-bg);
}

.cf-item-title {
  font: 700 13px/1.3 var(--font);
  color: var(--p-on);
}

.cf-item-url {
  font: 400 11px/1.3 var(--font);
  color: var(--p-onv);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Fly overlay cancel pill */
#fly-overlay {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 40px 24px 20px;
}

#fly-overlay .fly-top-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

#fly-overlay.on .fly-top-group {
  pointer-events: auto;
}

/* Received Links overlay floating above 3-layer marble liquid (bottom 186px kept clear for emptied "!") */
#recv-overlay {
  display: flex;
  flex-direction: column;
  padding: 36px 20px 186px;
  gap: 12px;
}

#recv-overlay .recv-header,
#recv-overlay .recv-list,
#recv-overlay .recv-footer {
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 0.45s ease,
    transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

#recv-overlay.cards-in .recv-header,
#recv-overlay.cards-in .recv-list,
#recv-overlay.cards-in .recv-footer {
  opacity: 1;
  transform: translateY(0);
}

.recv-header {
  text-align: center;
  pointer-events: none;
}

.recv-title {
  font: 700 20px/1.3 var(--font);
  color: var(--p-on);
  text-shadow: 0 1px 12px var(--p-bg);
}

.recv-sub {
  margin-top: 2px;
  font: 400 12px/1.4 var(--font);
  color: var(--p-onv);
}

.recv-list {
  flex: 1;
  overflow-y: auto;
  touch-action: pan-y;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 4px 2px;
  pointer-events: none;
}

#recv-overlay.on .recv-list {
  pointer-events: auto;
}

.recv-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 14px;
  border-radius: 18px;
  background: color-mix(in srgb, var(--p-bg) 90%, transparent);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid color-mix(in srgb, var(--p-ol) 70%, transparent);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
  cursor: pointer;
}

.recv-card-dot {
  width: 10px;
  height: 36px;
  border-radius: 5px;
  flex: none;
  background: hsl(var(--rh, 215) 70% var(--ringL));
}

.recv-card-meta {
  flex: 1;
  min-width: 0;
}

.recv-card-label {
  font: 700 14px/1.3 var(--font);
  color: var(--p-on);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recv-card-domain {
  font: 400 11px/1.35 var(--font);
  color: var(--p-onv);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recv-open-tag {
  flex: none;
  font: 700 12px var(--font);
  color: var(--p-onpr);
  background: var(--p-pr);
  padding: 6px 12px;
  border-radius: 999px;
}

.recv-footer {
  display: flex;
  justify-content: center;
  pointer-events: none;
}

#recv-overlay.on .recv-footer {
  pointer-events: auto;
}

.recv-done-btn {
  appearance: none;
  border: 0;
  background: color-mix(in srgb, var(--p-bg) 92%, transparent);
  color: var(--p-on);
  border-radius: 999px;
  padding: 12px 28px;
  font: 700 14px var(--font);
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
}

/* Non-blocking floating toast inside phone */
#phone-toast {
  position: absolute;
  left: 18px;
  right: 18px;
  top: 48px;
  z-index: 60;
  padding: 10px 14px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--p-on) 92%, transparent);
  color: var(--p-bg);
  font: 500 12px/1.4 var(--font);
  text-align: center;
  opacity: 0;
  pointer-events: none;
  transform: translateY(-8px);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

#phone-toast.on {
  opacity: 1;
  transform: translateY(0);
}
```

## File: `frontend/src/ui.ts` (3370 lines)

```typescript
/**
 * @fileoverview β-test フロントエンド UI（v2 ばね物理・SVG 演出＋バックエンド統合）。
 *
 * 【責務】
 * - `ｖ２.html` の `Sp` ばね物理演算・`playClickTick`・`domHue`・扇形ダイヤル・下部ドーム展開・
 *   SVG 状態遷移（`pull` / `link` / `waitSend` / `waitRecv` / `ok` / `confirm` / `fly` / `recv` / `fail` / `edit`）を再現する
 * - すべてのデータ操作・送受信・センサー許可は `bindHandlers(handlers)` 経由でバックエンドへ委譲する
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
import type { UiHandlers, UiModule } from '../../backend/client/src/contracts';

type ScreenId =
  | 's-ring'
  | 's-wait'
  | 's-ok'
  | 's-fail'
  | 's-confirm'
  | 's-recv'
  | 's-fly'
  | 's-edit';

type FlowStepName =
  | 'home'
  | 'pull'
  | 'link'
  | 'waitSend'
  | 'waitRecv'
  | 'ok'
  | 'confirm'
  | 'fly'
  | 'recv'
  | 'fail'
  | 'edit';

interface DialItemEntry {
  kind: 'single' | 'package' | 'plus';
  id: string;
  label: string;
  title: string;
  subtitle: string;
  hue: number | null;
  innerHues: [number, number] | null;
  itemIds: string[];
  items: ContactItem[];
  contactItem?: ContactItem;
  template?: Template;
}

interface ModeConfig {
  name: string;
  slotWidth: number;
  tiltStep: number;
  dropStep: number;
  cardClass: string;
  savedPos: number;
  items: DialItemEntry[];
}

interface ActiveTransferContext {
  title: string;
  items: ContactItem[];
  isReceiveOnly: boolean;
  origin: 'pull' | 'dome';
}

interface PullDragState {
  y0: number;
  yPrev: number;
  tPrev: number;
  v: number;
  dot: boolean;
  far: boolean;
}

interface FlyDragState {
  off: number;
  yPrev: number;
  tPrev: number;
  v: number;
}

interface PhoneDownState {
  step: FlowStepName;
  px?: number;
  py?: number;
  mv?: number;
}

interface EditContext {
  modeIndex: number;
  itemIndex: number;
  forceNewCard?: boolean;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const GX = 180;
const GY = 380;
const FLOOR = 712;
const PMAX = 225;
const REST = 700;
const MH = 470;
const EMPTY_HUE = 255;

const FALLBACK_HUES = [215, 150, 35, 330, 270, 190, 10, 110];
const VERIFY_EMOJIS = [
  '🦊', '🐳', '🦉', '🦄', '🐙', '🐝', '🦋', '🐢',
  '🌸', '🍀', '🌙', '⚡', '🔥', '💎', '🎈', '🎸',
  '🚀', '🎯', '🧭', '🪐', '🍎', '🍋', '🍉', '☕',
];

const ERROR_MESSAGES: Record<ErrorCode, string> = {
  INVALID_LINK: 'リンク形式が不正です（https://, tel:, mailto:）',
  PERMISSION_DENIED: 'センサー許可が拒否されました。中央タップでも照合できます。',
  MATCH_TIMEOUT: '相手とタイミングが合いませんでした',
  SEND_FAILED: 'データ送信に失敗しました',
  DISCONNECTED: 'サーバー接続が切れました',
  STORAGE_FAILED: '端末ストレージへの保存に失敗しました',
};

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function hostOf(u: string): string {
  const m = String(u || '')
    .trim()
    .replace(/^[a-z]+:\/\//i, '')
    .split(/[/?#]/)[0];
  return (m ?? '').toLowerCase();
}

function domHue(u: string, fallback: number): number {
  const h = hostOf(u);
  if (h.length < 3 || h.indexOf('.') < 0) {
    return fallback;
  }
  let v = 0;
  for (let i = 0; i < h.length; i += 1) {
    v = (v * 31 + h.charCodeAt(i)) % 360;
  }
  return v;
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

function formatDate(iso: string): string {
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

function glyphMarkup(kind: 'alert' | 'info', color: string): string {
  const g = color === 'f-sel';
  if (kind === 'alert') {
    return (
      `<rect ${g ? 'fill="url(#sga)"' : `class="${color}"`} x="-14" y="-79" width="28" height="116" rx="6"/>` +
      `<circle ${g ? 'style="fill:var(--sel-b)"' : `class="${color}"`} cx="0" cy="65" r="14"/>`
    );
  }
  return (
    `<circle ${g ? 'style="fill:var(--sel-a)"' : `class="${color}"`} cx="0" cy="-65" r="14"/>` +
    `<rect ${g ? 'fill="url(#sgi)"' : `class="${color}"`} x="-14" y="-37" width="28" height="116" rx="6"/>`
  );
}

/* ==========================================================================
   Spring Engine (`Sp` & RAF Ticker, faithful port of ｖ２.html)
   ========================================================================== */

type TickerFn = (dt: number, now: number) => boolean | void;

const allSprings: Sp[] = [];
const tickers: TickerFn[] = [];
let rafId = 0;
let lastFrameTime = 0;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function kickEngine(): void {
  if (!rafId && typeof requestAnimationFrame === 'function') {
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(stepFrame);
  }
}

function stepFrame(now: number): void {
  rafId = 0;
  const dt = Math.min(0.033, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  for (let i = tickers.length - 1; i >= 0; i -= 1) {
    if (tickers[i]!(dt, now) === false) {
      tickers.splice(i, 1);
    }
  }
  let anyActive = false;
  for (let j = 0; j < allSprings.length; j += 1) {
    const s = allSprings[j]!;
    if (s.on) {
      anyActive = true;
      s.step(dt);
    }
  }
  if (anyActive || tickers.length > 0) {
    rafId = requestAnimationFrame(stepFrame);
  }
}

function addTicker(fn: TickerFn): void {
  if (tickers.indexOf(fn) < 0) {
    tickers.push(fn);
  }
  kickEngine();
}

class Sp {
  x: number;
  v: number;
  t: number;
  k: number;
  d: number;
  fn: (x: number, v: number) => void;
  e: number;
  on: boolean;
  done: (() => void) | null;
  timer: ReturnType<typeof setTimeout> | null;

  constructor(
    x: number,
    k: number,
    d: number,
    fn?: ((x: number, v: number) => void) | null,
    e?: number,
  ) {
    this.x = x;
    this.v = 0;
    this.t = x;
    this.k = k;
    this.d = d;
    this.fn = fn ?? (() => {});
    this.e = e ?? 0.001;
    this.on = false;
    this.done = null;
    this.timer = null;
    allSprings.push(this);
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      const a = -this.k * (this.x - this.t) - this.d * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.x - this.t) < this.e && Math.abs(this.v) < this.e * 30) {
      this.x = this.t;
      this.v = 0;
      this.on = false;
      this.fn(this.x, 0);
      this.fire();
      return;
    }
    this.fn(this.x, this.v);
  }

  fire(): void {
    if (this.done) {
      const f = this.done;
      this.done = null;
      f();
    }
  }

  set(x: number): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.x = x;
    this.t = x;
    this.v = 0;
    this.on = false;
    this.done = null;
    this.fn(x, 0);
  }

  go(t: number, v?: number): void {
    this.t = t;
    if (v !== undefined) {
      this.v = v;
    }
    if (prefersReducedMotion()) {
      this.x = t;
      this.v = 0;
      this.on = false;
      this.fn(t, 0);
      this.fire();
      return;
    }
    this.on = true;
    kickEngine();
  }
}

/* ==========================================================================
   Audio Click Tick & Haptics (`playClickTick`)
   ========================================================================== */

let audioCtx: AudioContext | null = null;

function playClickTick(freq = 1100): void {
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor) {
      if (!audioCtx) {
        audioCtx = new AudioCtor();
      }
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
    // ignore audio block
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(8);
    } catch {
      // ignore
    }
  }
}

function vibratePattern(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore
    }
  }
}

/* ==========================================================================
   Module State & External Hooks
   ========================================================================== */

let boundHandlers: UiHandlers | null = null;
let manualTapTrigger: (() => boolean) | null = null;

let currentItems: ContactItem[] = [];
let currentTemplates: Template[] = [];
let currentHistory: ReceivedRecord[] = [];
let currentReceivedLinks: SafeLink[] = [];

let activeTransfer: ActiveTransferContext | null = null;
let matchedSession: Session | null = null;
let closeEditorAfterSave = false;
let themeOverride: 'system' | 'light' | 'dark' = 'system';

/**
 * `main.ts` から手動接触テスト関数を注入するためのフック（疎結合維持）。
 */
export function bindManualTapTrigger(trigger: () => boolean): void {
  manualTapTrigger = trigger;
}

/**
 * `main.ts` から起動時のローカル保存データ（`store`）を初期反映するフック（疎結合維持）。
 */
export function hydrateInitialData(
  items: ContactItem[],
  templates: Template[],
  history: ReceivedRecord[] = [],
): void {
  currentItems = items.map((i) => ({ ...i }));
  currentTemplates = templates.map((t) => ({ ...t, itemIds: [...t.itemIds] }));
  currentHistory = history.slice();
  if (mounted) {
    rebuildModesData(true);
    renderHistoryMenu();
  }
}

/* ==========================================================================
   Mounted DOM + Physics Runtime Controller
   ========================================================================== */

let mounted = false;

// DOM refs populated on mount
let phoneEl!: HTMLDivElement;
let stageRootEl!: HTMLDivElement;
let svgEl!: SVGSVGElement;
let homeEl!: HTMLDivElement;
let dialStageEl!: HTMLDivElement;
let dialWheelEl!: HTMLDivElement;
let bottomCircleEl!: HTMLDivElement;
let zoneEl!: HTMLDivElement;
let pageDotEls: HTMLElement[] = [];
let infoEl!: HTMLDivElement;
let infTitleEl!: HTMLDivElement;
let infSubEl!: HTMLDivElement;
let pbarEl!: HTMLDivElement;
let plabEl!: HTMLSpanElement;
let pdotEl!: HTMLDivElement;
let menuScrimEl!: HTMLDivElement;
let menuSheetEl!: HTMLDivElement;
let menuScrollEl!: HTMLDivElement;
let themeBtnEl!: HTMLButtonElement;

let editEl!: HTMLDivElement;
let edCardEl!: HTMLDivElement;
let edPkgEl!: HTMLDivElement;
let edTitleInput!: HTMLInputElement;
let edTypeSelect!: HTMLSelectElement;
let edServiceSelect!: HTMLSelectElement;
let edUrlInput!: HTMLInputElement;
let edCardDelBtn!: HTMLButtonElement;
let edCardErrEl!: HTMLDivElement;
let edPkgNameInput!: HTMLInputElement;
let edPkgListEl!: HTMLDivElement;
let edPkgDelBtn!: HTMLButtonElement;
let edPkgErrEl!: HTMLDivElement;

let waitOverlayEl!: HTMLDivElement;
let waitTopHintEl!: HTMLDivElement;
let confirmOverlayEl!: HTMLDivElement;
let cfVerifyEl!: HTMLDivElement;
let cfCardEl!: HTMLDivElement;
let flyOverlayEl!: HTMLDivElement;
let recvOverlayEl!: HTMLDivElement;
let recvListEl!: HTMLDivElement;
let phoneToastEl!: HTMLDivElement;

// SVG refs
let sWaitWg!: SVGGElement;
let sWaitWgr!: SVGGElement;
let sWaitArcg!: SVGGElement;
let sWaitLkc!: SVGGElement;
let sWaitLkr!: SVGCircleElement;
let sWaitRipEls: SVGElement[] = [];
let sFlyFi!: SVGGElement;
let sFlyFh!: SVGGElement;
let sFlyFt1!: SVGRectElement;
let sFlyFt2!: SVGRectElement;
let sFailFg!: SVGGElement;
let sFailText!: SVGTextElement;
let sConfirmTitle!: SVGTextElement;
let sConfirmEmoji!: SVGTextElement;
let sConfirmCode!: SVGTextElement;
let sConfirmYes!: SVGGElement;
let sConfirmNo!: SVGGElement;
let sRecvRg!: SVGGElement;
let sRecvRgw!: SVGGElement;
let sRecvWl1!: SVGPathElement;
let sRecvWl2!: SVGPathElement;
let sRecvWl3!: SVGPathElement;
let sRecvWc1!: SVGPathElement;
let sRecvWc3!: SVGPathElement;
let sRecvBubEls: SVGCircleElement[] = [];

interface AnimatedSvgEl extends SVGElement {
  _sp?: Sp;
  _d?: number;
}

// Runtime variables
let HS = 1;
let HH = -1;
let curScreen: ScreenId = 's-ring';
let curStep: FlowStepName = 'home';
let busy = false;
let stepTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let deferredHueTimer: ReturnType<typeof setTimeout> | null = null;
let recvCardsTimer: ReturnType<typeof setTimeout> | null = null;
let pendingRecvReveal = false;

// Dial state
const modes: [ModeConfig, ModeConfig] = [
  {
    name: '単一リンク',
    slotWidth: 94,
    tiltStep: 11,
    dropStep: 19,
    cardClass: '',
    savedPos: 0,
    items: [],
  },
  {
    name: 'パッケージ',
    slotWidth: 178,
    tiltStep: 15,
    dropStep: 36,
    cardClass: 'package-card',
    savedPos: 0,
    items: [],
  },
];

let currentModeIndex = 0;
let currentPos = 0;
let cardElements: HTMLDivElement[] = [];
let isTransitioning = false;
let isDragging = false;
let startX = 0;
let startY = 0;
let startPos = 0;
let lastDetent = 0;
let snapAnimId: number | null = null;
let gesture: '' | 'pull' | 'down' | 'rotate' = '';
let onSel = false;
let pullOn = false;
let pullDrag: PullDragState | null = null;
let downCard: HTMLElement | null = null;
let lastTap = { t: 0, i: -1, m: -1 };
let dnDy = 0;
let rotS: Array<{ t: number; p: number }> = [];
let menuOpen = false;
let infoKey = '';
let pairKey = '';

// Editor state
let currentEditTarget: { modeIndex: number; itemId?: string; templateId?: string } | null = null;
let pkgSelectedIds = new Set<string>();

// Springs
let infoSp!: Sp;
let infoVis!: Sp;
let dep!: Sp;
let dnSp!: Sp;
let pullP!: Sp;
let dotS!: Sp;
let cmp!: Sp;
let menuSp!: Sp;
let posSp!: Sp;
let edSp!: Sp;
let wgs!: Sp;
let arcS!: Sp;
let angSp!: Sp;
let fsx!: Sp;
let yesP!: Sp;
let noP!: Sp;
let LY: [Sp, Sp, Sp];

// Wait animation state
const W = {
  ang: 0,
  om: 0,
  arc: 0,
  arcom: 0,
  mode: 'spin' as 'spin' | 'settle' | 'drop' | 'land' | 'rest',
  t: 0,
  ripple: false,
  link: false,
  dy: 0,
  y: -150,
  vy: 0,
  fl: FLOOR,
  bn: false,
};
let settleCb: (() => void) | null = null;

// Fly animation state
const F = {
  y: REST,
  vy: 0,
  t: 0,
  tl: 0,
  ph: 'idle' as 'idle' | 'drag' | 'back' | 'launch' | 'gone',
};

// Liquid animation state
const LOFF: [number, number, number] = [0, 95, 185];
const WT = { t0: 0, ph: 0, sa: 0 };
const BS: Array<{ x: number; y: number; r: number; vy: number; ph: number }> = [];

function getById<T extends Element>(root: ParentNode, id: string): T {
  const found = root.querySelector(`#${id}`);
  if (!found) {
    throw new Error(`Missing element #${id}`);
  }
  return found as T;
}

function showPhoneToast(msg: string, ms = 3000): void {
  if (!mounted) {
    return;
  }
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  phoneToastEl.textContent = msg;
  phoneToastEl.classList.add('on');
  toastTimer = setTimeout(() => {
    phoneToastEl.classList.remove('on');
    toastTimer = null;
  }, ms);
}

function setHue(h: number): void {
  HH = h;
  phoneEl.style.setProperty('--h', String(Math.round(h)));
  const L: Array<[number, number, number]> = [
    [0, 93, 80],
    [0.18, 78, 75],
    [0.4, 56, 78],
    [0.55, 46, 80],
    [0.7, 44, 75],
    [0.85, 50, 85],
    [1, 52, 90],
  ];
  const lg = svgEl.querySelector('#lg');
  if (lg) {
    const ls = lg.children;
    for (let i = 0; i < ls.length && i < L.length; i += 1) {
      const [t, lVal, sVal] = L[i]!;
      const hue = h + 70 * Math.max(0, (t - 0.4) / 0.6);
      ls[i]!.setAttribute('stop-color', `hsl(${hue.toFixed(0)} ${sVal}% ${lVal}%)`);
    }
  }
  const G: Array<[number, number, number]> = [
    [h + 70, 92, 50],
    [h + 70, 92, 50],
    [h + 35, 72, 46],
    [h, 80, 46],
    [h, 60, 92],
  ];
  const gg = svgEl.querySelector('#gg');
  if (gg) {
    const gs = gg.children;
    for (let j = 0; j < gs.length && j < G.length; j += 1) {
      const [gh, gsVal, glVal] = G[j]!;
      gs[j]!.setAttribute('stop-color', `hsl(${gh.toFixed(0)} ${gsVal}% ${glVal}%)`);
    }
  }
}

function fitStage(): void {
  if (!mounted) {
    return;
  }
  const pw = phoneEl.clientWidth || 360;
  const ph = phoneEl.clientHeight || 800;
  HS = Math.min(pw / 360, ph / 800);
  const offsetX = (pw - 360 * HS) / 2;
  const offsetY = (ph - 800 * HS) / 2;
  stageRootEl.style.transform = `translate(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px) scale(${HS.toFixed(4)})`;
}

function applyThemeMode(): void {
  if (!mounted) {
    return;
  }
  const root = document.documentElement;
  if (themeOverride === 'system') {
    root.removeAttribute('data-theme');
    phoneEl.removeAttribute('data-mode');
    themeBtnEl.textContent = 'テーマ: 自動';
  } else if (themeOverride === 'dark') {
    root.setAttribute('data-theme', 'dark');
    phoneEl.setAttribute('data-mode', 'dark');
    themeBtnEl.textContent = 'テーマ: ダーク';
  } else {
    root.setAttribute('data-theme', 'light');
    phoneEl.setAttribute('data-mode', 'light');
    themeBtnEl.textContent = 'テーマ: ライト';
  }
}

/* ==========================================================================
   Dynamic Data -> Dial Modes Mapping
   ========================================================================== */

function buildModeEntries(): void {
  const byId = new Map(currentItems.map((it) => [it.id, it]));

  // Mode 0: Single links (narrow bars)
  const singleEntries: DialItemEntry[] = currentItems.map((item, idx) => {
    const fallback = FALLBACK_HUES[idx % FALLBACK_HUES.length] ?? 215;
    const hue = domHue(item.value, fallback);
    return {
      kind: 'single',
      id: item.id,
      label: String(idx + 1),
      title: item.label,
      subtitle: hostOf(item.value) || item.value,
      hue,
      innerHues: null,
      itemIds: [item.id],
      items: [item],
      contactItem: item,
    };
  });
  singleEntries.push({
    kind: 'plus',
    id: '__plus_single__',
    label: '+',
    title: 'リンクを追加 / 受信のみ',
    subtitle: 'タップで追加 ・ ↓で履歴 ・ ↑で空送信',
    hue: null,
    innerHues: null,
    itemIds: [],
    items: [],
  });
  modes[0].items = singleEntries;

  // Mode 1: Packages / Presets (wide bars)
  const pkgEntries: DialItemEntry[] = currentTemplates.map((tpl, idx) => {
    const resolved = tpl.itemIds
      .map((id) => byId.get(id))
      .filter((it): it is ContactItem => Boolean(it));
    const h0 = resolved[0]
      ? domHue(resolved[0].value, FALLBACK_HUES[idx % FALLBACK_HUES.length] ?? 215)
      : FALLBACK_HUES[idx % FALLBACK_HUES.length] ?? 215;
    const h1 = resolved[1]
      ? domHue(resolved[1].value, (h0 + 55) % 360)
      : (h0 + 42) % 360;
    const shortLabel = tpl.name.length <= 5 ? tpl.name : `P${idx + 1}`;
    return {
      kind: 'package',
      id: tpl.id,
      label: shortLabel,
      title: tpl.name,
      subtitle: `${resolved.length}件のリンクを一括送信`,
      hue: h0,
      innerHues: [h0, h1],
      itemIds: resolved.map((i) => i.id),
      items: resolved,
      template: tpl,
    };
  });
  if (pkgEntries.length === 0 && currentItems.length > 0) {
    const h0 = domHue(currentItems[0]!.value, 215);
    const h1 = currentItems[1] ? domHue(currentItems[1].value, 150) : (h0 + 48) % 360;
    pkgEntries.push({
      kind: 'package',
      id: '__all_pkg__',
      label: 'すべて',
      title: 'すべてのリンク',
      subtitle: `${currentItems.length}件のリンクを一括送信`,
      hue: h0,
      innerHues: [h0, h1],
      itemIds: currentItems.map((i) => i.id),
      items: [...currentItems],
    });
  }
  pkgEntries.push({
    kind: 'plus',
    id: '__plus_pkg__',
    label: '+',
    title: 'パッケージ作成 / 受信のみ',
    subtitle: 'タップで作成 ・ ↓で履歴 ・ ↑で空送信',
    hue: null,
    innerHues: null,
    itemIds: [],
    items: [],
  });
  modes[1].items = pkgEntries;
}

function wrapSlot(offset: number, total: number): number {
  if (total <= 2) {
    return offset;
  }
  const half = total / 2;
  return (((offset + half) % total) + total) % total - half;
}

function selIdx(): number {
  const n = modes[currentModeIndex]!.items.length || 1;
  if (n <= 2) {
    return clamp(-Math.round(currentPos), 0, n - 1);
  }
  return (((-Math.round(currentPos)) % n) + n) % n;
}

function currentEntry(): DialItemEntry {
  const list = modes[currentModeIndex]!.items;
  return list[selIdx()] ?? list[0]!;
}

function clampPosForTotal(pos: number, total: number): number {
  if (total <= 2) {
    return clamp(pos, -(total - 1) - 0.25, 0.25);
  }
  return pos;
}

function drawInfo(): void {
  infoEl.style.opacity = String(clamp(infoSp.x, 0, 1) * clamp(infoVis.x, 0, 1));
  infoEl.style.transform = `translateY(${((1 - infoSp.x) * 14).toFixed(2)}px)`;
}

function refreshInfo(force = false): void {
  const i = selIdx();
  const entry = currentEntry();
  const key = `${currentModeIndex}:${i}:${entry.id}:${entry.title}:${entry.subtitle}`;
  if (key === infoKey && !force) {
    return;
  }
  infoKey = key;
  const isEmpty = entry.kind === 'plus' || entry.itemIds.length === 0;
  phoneEl.toggleAttribute('data-empty', isEmpty);
  infTitleEl.textContent = entry.title;
  infSubEl.textContent = entry.subtitle;
  infoSp.set(0);
  infoSp.go(1);
}

function updSel(force = false): void {
  if (deferredHueTimer !== null) {
    clearTimeout(deferredHueTimer);
    deferredHueTimer = null;
  }
  const entry = currentEntry();
  const h = entry.hue === null ? EMPTY_HUE : entry.hue;
  refreshInfo(force);
  if (h !== HH || force) {
    setHue(h);
  }
  const key = `${currentModeIndex}:${selIdx()}:${entry.id}:${h}`;
  if (key !== pairKey || force) {
    pairKey = key;
    const inn = entry.innerHues;
    phoneEl.style.setProperty('--sel-a', 'var(--sel)');
    phoneEl.style.setProperty('--sel-b', inn ? `hsl(${inn[1]} 72% var(--ringL))` : 'var(--sel)');
  }
}

function buildWheelCards(mi: number): void {
  dialWheelEl.innerHTML = '';
  const mode = modes[mi]!;
  cardElements = mode.items.map((item, i) => {
    const card = document.createElement('div');
    card.className = `card-item${mode.cardClass ? ` ${mode.cardClass}` : ''}`;
    card.dataset.i = String(i);
    card.textContent = item.label;
    const h = item.hue;
    const inn = item.innerHues;
    card.style.background =
      h === null
        ? 'var(--p-ol)'
        : inn
          ? `linear-gradient(180deg,hsl(${inn[0]} 72% var(--ringL)),hsl(${inn[1]} 72% var(--ringL)))`
          : `hsl(${h} 70% var(--ringL))`;
    card.style.color = h === null ? 'var(--p-on)' : 'var(--p-onpr)';
    dialWheelEl.appendChild(card);
    return card;
  });
}

function renderSingleCard(
  card: HTMLElement,
  index: number,
  total: number,
  pos: number,
  deploy: number,
  mode: ModeConfig,
): void {
  const rel = wrapSlot(index + pos, total);
  const x = rel * mode.slotWidth;
  const baseY = Math.pow(Math.abs(rel), 1.9) * mode.dropStep;
  const tilt = rel * mode.tiltStep;
  const c = Math.max(0, deploy);
  const sinkY = (1 - c) * 105;
  const scaleY = 0.02 + c * 0.98;
  const opacity = c <= 0.05 ? 0 : c < 0.2 ? (c - 0.05) / 0.15 : 1;
  card.style.zIndex = String(10 - Math.round(Math.abs(rel)));
  card.style.transform = `translate(${x.toFixed(2)}px, ${(baseY + sinkY).toFixed(2)}px) rotate(${tilt.toFixed(2)}deg) scaleY(${scaleY.toFixed(3)})`;
  card.style.opacity = String(opacity);
}

function renderAllCards(deploy: number): void {
  const total = cardElements.length;
  const mode = modes[currentModeIndex]!;
  cardElements.forEach((card, i) => renderSingleCard(card, i, total, currentPos, deploy, mode));
}

function applyDeploy(): void {
  const total = cardElements.length;
  const mode = modes[currentModeIndex]!;
  const sel = selIdx();
  cardElements.forEach((card, i) => {
    if (pullOn && i === sel) {
      card.style.opacity = '0';
      return;
    }
    renderSingleCard(card, i, total, currentPos, dep.x, mode);
  });
}

function rebuildModesData(preservePos = true): void {
  buildModeEntries();
  for (let m = 0; m < 2; m += 1) {
    const len = modes[m]!.items.length;
    if (!preservePos || len <= 1) {
      modes[m]!.savedPos = 0;
    } else if (len <= 2) {
      modes[m]!.savedPos = clamp(Math.round(modes[m]!.savedPos), -(len - 1), 0);
    }
  }
  const activeLen = modes[currentModeIndex]!.items.length;
  currentPos = clampPosForTotal(modes[currentModeIndex]!.savedPos, activeLen);
  lastDetent = Math.round(currentPos);
  buildWheelCards(currentModeIndex);
  updSel(true);
  applyDeploy();
}

function updateWheel(pos: number): void {
  const total = cardElements.length || 1;
  currentPos = clampPosForTotal(pos, total);
  modes[currentModeIndex]!.savedPos = currentPos;
  const d = Math.round(currentPos);
  if (d !== lastDetent) {
    lastDetent = d;
    playClickTick(1100);
    updSel();
  }
  applyDeploy();
}

function snapToNearest(): void {
  const total = cardElements.length || 1;
  let target = Math.round(currentPos);
  if (total <= 2) {
    target = clamp(target, -(total - 1), 0);
  }
  function step(): void {
    const diff = target - currentPos;
    if (Math.abs(diff) < 0.01) {
      updateWheel(target);
      snapAnimId = null;
      return;
    }
    updateWheel(currentPos + diff * 0.28);
    snapAnimId = requestAnimationFrame(step);
  }
  snapAnimId = requestAnimationFrame(step);
}

function flingDial(vInit: number): void {
  let v = vInit;
  let prev = performance.now();
  const total = cardElements.length || 1;
  function step(now: number): void {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    v *= Math.exp(-dt * 2.6);
    const nextPos = currentPos + v * dt;
    updateWheel(nextPos);
    if (total <= 2 && (nextPos <= -(total - 1) - 0.15 || nextPos >= 0.15)) {
      snapAnimId = null;
      snapToNearest();
      return;
    }
    if (Math.abs(v) < 1.1) {
      snapAnimId = null;
      snapToNearest();
      return;
    }
    snapAnimId = requestAnimationFrame(step);
  }
  snapAnimId = requestAnimationFrame(step);
}

function drawDn(): void {
  const si = selIdx();
  const card = cardElements[si];
  if (!card) {
    return;
  }
  renderSingleCard(card, si, cardElements.length, currentPos, dnSp.x, modes[currentModeIndex]!);
}

function isHomeInteractive(): boolean {
  return curStep === 'home' && !busy && !menuOpen;
}

function pkgMode(): boolean {
  return currentModeIndex === 1;
}

function drawPull(): void {
  const p = pullP.x;
  const wb = pkgMode() ? 148 : 68;
  const t = pkgMode() ? clamp(cmp.x, 0, 1.12) : clamp(p / PMAX, 0, 1);
  const w = wb - (wb - 28) * t;
  const h = 280 - 164 * t;
  const cy = 584 - p;
  pbarEl.style.width = `${Math.max(8, w).toFixed(2)}px`;
  pbarEl.style.height = `${Math.max(8, h).toFixed(2)}px`;
  pbarEl.style.left = `${(180 - w / 2).toFixed(2)}px`;
  pbarEl.style.top = `${(cy - h / 2).toFixed(2)}px`;
  pbarEl.style.borderRadius = `${(8 - 2 * Math.min(1, t)).toFixed(2)}px`;
  plabEl.style.opacity = String(clamp(1 - t * 2.5, 0, 1));
  pdotEl.style.left = '166px';
  pdotEl.style.top = '431px';
  pdotEl.style.transform = `scale(${Math.max(0, dotS.x).toFixed(3)})`;
}

function showPull(on: boolean): void {
  pbarEl.style.display = on ? 'flex' : 'none';
  pdotEl.style.display = on ? 'block' : 'none';
}

function beginPull(): void {
  if (pullOn) {
    return;
  }
  updateWheel(Math.round(currentPos));
  updSel(true);
  pullOn = true;
  plabEl.textContent = currentEntry().label;
  pullP.set(0);
  dotS.set(0);
  cmp.set(0);
  showPull(true);
  drawPull();
  applyDeploy();
  infoVis.go(0);
}

function endPullVisual(): void {
  pullOn = false;
  showPull(false);
  applyDeploy();
  infoVis.go(1);
}

function resetHome(delay = true): void {
  if (menuOpen) {
    menuOpen = false;
    menuSp.set(0);
    menuSheetEl.classList.remove('on');
    menuScrimEl.style.pointerEvents = 'none';
  }
  pullOn = false;
  pullP.set(0);
  dotS.set(0);
  cmp.set(0);
  showPull(false);
  infoVis.set(1);
  dep.set(0);
  if (!delay) {
    dep.go(1);
  } else {
    dep.timer = setTimeout(() => {
      dep.go(1);
    }, 180);
  }
}

function switchModeWithWave(nextModeIndex: number, startDeploy?: number): void {
  if (isTransitioning || nextModeIndex === currentModeIndex || !isHomeInteractive() || pullOn) {
    return;
  }
  isTransitioning = true;
  if (snapAnimId !== null) {
    cancelAnimationFrame(snapAnimId);
    snapAnimId = null;
  }
  pageDotEls.forEach((dot, i) => dot.classList.toggle('active', i === nextModeIndex));
  const oldMode = modes[currentModeIndex]!;
  const oldCards = cardElements.slice();
  const oldPos = currentPos;
  const oldTotal = oldCards.length;
  const centre0 = selIdx();
  const sd = startDeploy ?? 1;

  const getWaveDelay = (rel: number): number => {
    const q = Math.round(rel);
    return (q === 0 ? 0 : q < 0 ? -q : 2 + q) * 95;
  };
  const oldDelays = oldCards.map((_, i) => getWaveDelay(wrapSlot(i + oldPos, oldTotal)));
  const retractDur = 280;
  const phase1End = (oldDelays.length > 0 ? Math.max(...oldDelays) : 0) + retractDur;
  playClickTick(1050);
  setTimeout(() => playClickTick(900), 140);
  setTimeout(() => playClickTick(760), 280);

  const startTime = performance.now();

  function expand(): void {
    const nm = modes[currentModeIndex]!;
    const nc = cardElements;
    const nt = nc.length;
    const nd = nc.map((_, i) => getWaveDelay(wrapSlot(i + currentPos, nt)));
    const expandDur = 340;
    const end = (nd.length > 0 ? Math.max(...nd) : 0) + expandDur;
    playClickTick(880);
    setTimeout(() => playClickTick(1060), 140);
    setTimeout(() => playClickTick(1260), 280);
    const st = performance.now();
    function anim(now: number): void {
      const elapsed = now - st;
      nc.forEach((card, i) => {
        const lt = (elapsed - (nd[i] ?? 0)) / expandDur;
        let v: number;
        if (lt <= 0) {
          v = 0;
        } else if (lt >= 1) {
          v = 1;
        } else {
          const c1 = 1.25;
          const c3 = c1 + 1;
          v = 1 + c3 * Math.pow(lt - 1, 3) + c1 * Math.pow(lt - 1, 2);
        }
        renderSingleCard(card, i, nt, currentPos, v, nm);
      });
      if (elapsed < end) {
        requestAnimationFrame(anim);
      } else {
        dep.set(1);
        dnSp.set(1);
        isTransitioning = false;
      }
    }
    requestAnimationFrame(anim);
  }

  function retract(now: number): void {
    const elapsed = now - startTime;
    oldCards.forEach((card, i) => {
      const lt = (elapsed - (oldDelays[i] ?? 0)) / retractDur;
      const b0 = i === centre0 ? sd : 1;
      const deployVal = lt <= 0 ? b0 : lt >= 1 ? 0 : b0 * (1 - lt * lt * lt);
      renderSingleCard(card, i, oldTotal, oldPos, deployVal, oldMode);
    });
    if (elapsed < phase1End) {
      requestAnimationFrame(retract);
    } else {
      oldCards.forEach((c) => c.remove());
      currentModeIndex = nextModeIndex;
      const nm = modes[currentModeIndex]!;
      currentPos = clampPosForTotal(nm.savedPos, nm.items.length);
      lastDetent = Math.round(currentPos);
      buildWheelCards(currentModeIndex);
      updSel(true);
      renderAllCards(0);
      setTimeout(expand, 90);
    }
  }

  requestAnimationFrame(retract);
}

/* ==========================================================================
   Menu Sheet (Dome Pull-Up: Received History & PWA Guide)
   ========================================================================== */

function drawMenu(): void {
  const m = menuSp.x;
  if (Math.abs(m) < 0.002) {
    bottomCircleEl.style.width = '';
    bottomCircleEl.style.height = '';
    bottomCircleEl.style.bottom = '';
  } else {
    const w = 300 + 820 * m;
    bottomCircleEl.style.width = `${w.toFixed(1)}px`;
    bottomCircleEl.style.height = `${w.toFixed(1)}px`;
    bottomCircleEl.style.bottom = `${(-245 - 365 * m).toFixed(1)}px`;
  }
  menuSheetEl.style.opacity = clamp((m - 0.45) * 2.2, 0, 1).toFixed(3);
}

function setMenu(open: boolean, v?: number, fetchHistory = true): void {
  menuOpen = open;
  menuSheetEl.classList.toggle('on', open);
  menuScrimEl.style.pointerEvents = open ? 'auto' : 'none';
  infoVis.go(open ? 0 : 1);
  menuSp.go(open ? 1 : 0, v);
  if (open && fetchHistory && boundHandlers) {
    boundHandlers.onOpenHistory();
  }
}

function renderHistoryMenu(): void {
  if (!mounted) {
    return;
  }
  menuScrollEl.innerHTML = '';

  const secTitle = document.createElement('div');
  secTitle.className = 'mn-sec-title';
  secTitle.textContent = `受信履歴（${currentHistory.length} / 50 件）`;
  menuScrollEl.appendChild(secTitle);

  const listBox = document.createElement('div');
  listBox.className = 'mn-list';

  if (currentHistory.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'mn-empty';
    empty.textContent = 'まだ受信履歴はありません。受け取ったリンクは最大50件まで端末内に自動保存されます。';
    listBox.appendChild(empty);
  } else {
    for (const rec of currentHistory) {
      for (const link of rec.links) {
        const row = document.createElement('div');
        row.className = 'mn-row';

        const meta = document.createElement('div');
        meta.className = 'mn-row-meta';
        const mainText = document.createElement('div');
        mainText.textContent = link.label;
        const subText = document.createElement('div');
        subText.className = 'mn-row-sub';
        subText.textContent = `${link.domain} · ${formatDate(rec.receivedAt)}`;
        meta.append(mainText, subText);

        const ch = document.createElement('span');
        ch.className = 'ch';
        ch.textContent = '›';

        row.append(meta, ch);
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          boundHandlers?.onOpenLink(link);
        });
        listBox.appendChild(row);
      }
    }
  }
  menuScrollEl.appendChild(listBox);

  // PWA guidance card
  const pwaTitle = document.createElement('div');
  pwaTitle.className = 'mn-sec-title';
  pwaTitle.textContent = 'アプリのように使う（ホーム画面に追加）';
  menuScrollEl.appendChild(pwaTitle);

  const pwaCard = document.createElement('div');
  pwaCard.className = 'mn-pwa-card';
  pwaCard.innerHTML =
    '<strong>ホーム画面に追加（PWA）</strong>' +
    'iPhone / iPad (Safari): 共有ボタン →「ホーム画面に追加」<br>' +
    'Android (Chrome): 右上メニュー →「ホーム画面に追加」<br>' +
    '※ アカウント登録不要・データはすべて端末内のみに保存されます。';
  menuScrollEl.appendChild(pwaCard);
}

/* ==========================================================================
   Edit Screens (`#ed-card` / `#ed-pkg`)
   ========================================================================== */

function setEditHue(h: number): void {
  editEl.style.setProperty('--eh', String(Math.round(h)));
}

function updateCardUrlColor(): void {
  const base = currentEditTarget?.itemId
    ? domHue(
        currentItems.find((i) => i.id === currentEditTarget?.itemId)?.value ?? '',
        215,
      )
    : 215;
  const h = domHue(edUrlInput.value, base);
  setEditHue(h);
}

function updateCardInputPlaceholders(): void {
  const t = edTypeSelect.value;
  edServiceSelect.style.display = t === 'sns' ? 'block' : 'none';
  if (t === 'url') {
    edUrlInput.placeholder = 'https://example.com（https://省略可）';
  } else if (t === 'sns') {
    edUrlInput.placeholder = '@ユーザー名 または https://...';
  } else if (t === 'phone') {
    edUrlInput.placeholder = '090-1234-5678';
  } else {
    edUrlInput.placeholder = 'name@example.com';
  }
}

function renderPkgChecklist(): void {
  edPkgListEl.innerHTML = '';
  if (currentItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'mn-empty';
    empty.textContent = 'まだリンクがありません。下の「＋ 新しいリンクを追加」から登録してください。';
    edPkgListEl.appendChild(empty);
    return;
  }
  currentItems.forEach((item, idx) => {
    const row = document.createElement('label');
    row.className = 'ed-row';
    const hue = domHue(item.value, FALLBACK_HUES[idx % FALLBACK_HUES.length] ?? 215);
    row.style.setProperty('--rh', String(hue));

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = pkgSelectedIds.has(item.id);
    cb.addEventListener('change', () => {
      if (cb.checked) {
        pkgSelectedIds.add(item.id);
      } else {
        pkgSelectedIds.delete(item.id);
      }
      // Update edit theme hue to first selected item
      const firstId = Array.from(pkgSelectedIds)[0];
      const firstItem = currentItems.find((it) => it.id === firstId);
      if (firstItem) {
        setEditHue(domHue(firstItem.value, 215));
      }
    });

    const tx = document.createElement('div');
    tx.className = 'tx';
    const m = document.createElement('div');
    m.className = 'm';
    m.textContent = item.label;
    const u = document.createElement('div');
    u.className = 'u';
    u.textContent = item.value;
    tx.append(m, u);

    row.append(cb, tx);
    edPkgListEl.appendChild(row);
  });
}

function showEditError(msg: string | null): void {
  if (!msg) {
    edCardErrEl.classList.remove('on');
    edPkgErrEl.classList.remove('on');
    edCardErrEl.textContent = '';
    edPkgErrEl.textContent = '';
    return;
  }
  if (edCardEl.classList.contains('on')) {
    edCardErrEl.textContent = msg;
    edCardErrEl.classList.add('on');
  } else {
    edPkgErrEl.textContent = msg;
    edPkgErrEl.classList.add('on');
  }
}

function openEdit(ctx: EditContext): void {
  if (busy || isTransitioning || curStep === 'edit') {
    return;
  }
  showEditError(null);
  const mode = modes[ctx.modeIndex]!;
  const entry = mode.items[ctx.itemIndex];
  const isPkg = ctx.modeIndex === 1 && !ctx.forceNewCard;

  edCardEl.classList.toggle('on', !isPkg);
  edPkgEl.classList.toggle('on', isPkg);

  if (isPkg) {
    const tpl = entry?.kind === 'package' ? entry.template : undefined;
    currentEditTarget = { modeIndex: 1, templateId: tpl?.id };
    edPkgNameInput.value = tpl ? tpl.name : '';
    pkgSelectedIds = new Set(tpl ? tpl.itemIds : currentItems.map((i) => i.id));
    edPkgDelBtn.style.display = tpl ? '' : 'none';
    setEditHue(entry?.hue ?? 215);
    renderPkgChecklist();
    edPkgListEl.scrollTop = 0;
  } else {
    const item = !ctx.forceNewCard && entry?.kind === 'single' ? entry.contactItem : undefined;
    currentEditTarget = { modeIndex: 0, itemId: item?.id };
    edTypeSelect.value = item ? item.type : 'url';
    edServiceSelect.value = item?.type === 'sns' ? '' : 'x';
    edTitleInput.value = item ? item.label : '';
    edUrlInput.value = item ? item.value : '';
    edCardDelBtn.style.display = item ? '' : 'none';
    updateCardInputPlaceholders();
    updateCardUrlColor();
  }

  transitionToStep('edit');
  edSp.set(0);
  edSp.go(1);
}

/* ==========================================================================
   SVG Screen Animations (`wait`, `ok`, `confirm`, `fly`, `recv`, `fail`)
   ========================================================================== */

function applyWait(): void {
  const wtf = `translate(${GX} ${(GY + W.dy).toFixed(1)}) rotate(${W.ang.toFixed(2)}) scale(${Math.max(0, wgs.x).toFixed(3)})`;
  sWaitWg.setAttribute('transform', wtf);
  sWaitWgr.setAttribute('transform', wtf);
  sWaitArcg.setAttribute(
    'transform',
    `translate(${GX} ${GY}) rotate(${W.arc.toFixed(2)}) scale(${Math.max(0, arcS.x).toFixed(3)})`,
  );
  sWaitArcg.style.opacity = String(clamp(0.25 + W.arcom / 260, 0, 1));
}

function waitTick(dt: number): boolean | void {
  if (curScreen !== 's-wait') {
    return false;
  }
  W.t += dt;
  if (W.link) {
    const ph2 = (W.t % 1.7) / 1.7;
    sWaitLkr.setAttribute('r', (104 + 34 * (1 - Math.exp(-ph2 * 3))).toFixed(1));
    sWaitLkr.setAttribute('opacity', (0.6 * Math.exp(-ph2 * 3.2)).toFixed(3));
  }
  if (W.mode === 'drop') {
    W.vy += 1900 * dt;
    W.y += W.vy * dt;
    W.ang += W.om * dt;
    if (W.y >= W.fl && W.vy > 0) {
      if (!W.bn) {
        W.bn = true;
        W.y = W.fl;
        W.vy = -W.vy * 0.42;
        W.om = 230;
        wgs.x = 0.9;
        wgs.go(1);
        playClickTick(520);
      } else {
        W.y = W.fl;
        W.vy = 0;
        W.mode = 'land';
        angSp.x = W.ang;
        angSp.v = W.om;
        angSp.t = Math.round(W.ang / 360) * 360;
        angSp.on = true;
        settleCb = () => {
          W.mode = 'rest';
          W.om = 0;
          W.ang = 0;
          applyWait();
          if (pendingRecvReveal && curStep === 'waitRecv') {
            pendingRecvReveal = false;
            transitionToStep('recv');
          }
        };
        kickEngine();
      }
    }
    W.dy = W.y - GY;
    W.arcom = 0;
    applyWait();
    return;
  }
  if (W.mode === 'spin') {
    const w = (1 - Math.cos((W.t * 2 * Math.PI) / 1.8)) / 2;
    const ramp = 1 - Math.exp(-W.t * 1.6);
    W.om = (25 + 535 * w) * ramp;
    W.ang += W.om * dt;
    W.arcom = (40 + 660 * w) * ramp;
  } else {
    W.arcom *= Math.exp(-dt * 4);
  }
  W.arc += W.arcom * dt;
  applyWait();
  for (let j = 0; j < sWaitRipEls.length; j += 1) {
    const el = sWaitRipEls[j]!;
    if (!W.ripple || W.mode !== 'spin') {
      el.setAttribute('opacity', '0');
      continue;
    }
    const ph = (W.t + j * 0.55) % 1.65;
    el.setAttribute('r', (70 + 230 * (1 - Math.exp(-ph * 2.1))).toFixed(1));
    el.setAttribute('opacity', (0.5 * Math.exp(-ph * 2.2) * Math.min(1, W.t * 2)).toFixed(3));
  }
}

function startSettle(rest: number, cb: () => void): void {
  W.mode = 'settle';
  const t = Math.ceil((W.ang + 120 - rest) / 360) * 360 + rest;
  if (prefersReducedMotion()) {
    W.ang = t;
    applyWait();
    cb();
    return;
  }
  settleCb = cb;
  angSp.x = W.ang;
  angSp.v = W.om;
  angSp.t = t;
  angSp.on = true;
  kickEngine();
}

function enterWaitMode(from: 'pull' | 'home' | 'other', ripple: boolean, drop: boolean): void {
  angSp.on = false;
  settleCb = null;
  W.link = false;
  sWaitLkc.style.display = 'none';
  W.dy = 0;
  W.ang = 0;
  sWaitWg.style.display = drop ? 'none' : '';
  sWaitWgr.style.display = drop ? '' : 'none';
  W.om = 0;
  W.arc = 0;
  W.arcom = 0;
  W.mode = 'spin';
  W.t = 0;
  W.ripple = ripple;
  arcS.set(0);

  if (from === 'pull') {
    wgs.set(1);
  } else {
    wgs.set(0);
    wgs.timer = setTimeout(() => wgs.go(1), 160);
  }
  arcS.timer = setTimeout(() => arcS.go(1), from === 'pull' ? 0 : 260);
  if (from === 'home') {
    dep.go(0);
  } else if (from !== 'pull') {
    dep.set(0);
  }

  if (drop) {
    if (wgs.timer !== null) clearTimeout(wgs.timer);
    if (arcS.timer !== null) clearTimeout(arcS.timer);
    wgs.set(1);
    arcS.set(0);
    W.fl = FLOOR;
    W.dy = FLOOR - GY;
    if (prefersReducedMotion()) {
      W.mode = 'rest';
    } else {
      W.mode = 'drop';
      W.y = -150;
      W.vy = 0;
      W.om = 0;
      W.bn = false;
      W.dy = -150 - GY;
    }
  }
  applyWait();
  addTicker(waitTick);
}

function enterLinkMode(): void {
  enterWaitMode('pull', false, false);
  if (arcS.timer !== null) {
    clearTimeout(arcS.timer);
    arcS.timer = null;
  }
  arcS.set(0);
  W.mode = 'rest';
  W.ang = 0;
  W.om = 0;
  W.arcom = 0;
  W.link = true;
  sWaitLkc.style.display = '';
  applyWait();
}

function applyFly(): void {
  const sy = 1 + Math.min(0.45, Math.abs(F.vy) / 2400);
  const sx = 1 / Math.sqrt(sy);
  sFlyFi.setAttribute(
    'transform',
    `translate(${GX} ${F.y.toFixed(1)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`,
  );
  const len = clamp(Math.abs(F.vy) * 0.13, 0, 230);
  const op = clamp(Math.abs(F.vy) / 700, 0, 0.45);
  [sFlyFt1, sFlyFt2].forEach((el, k) => {
    el.setAttribute('transform', `translate(${GX} ${(F.y + 79 * sy + 4 + k * 14).toFixed(1)})`);
    el.setAttribute('height', (len * (k ? 0.75 : 1)).toFixed(1));
    el.setAttribute('opacity', op.toFixed(3));
  });
  const hv = F.ph === 'idle';
  sFlyFh.setAttribute(
    'opacity',
    hv ? (0.25 + 0.55 * (0.5 + 0.5 * Math.sin(F.t * 4))).toFixed(2) : '0',
  );
  sFlyFh.setAttribute(
    'transform',
    `translate(${GX} ${(F.y - 94 - 5 * Math.sin(F.t * 4)).toFixed(1)})`,
  );
}

function startFly(): void {
  F.y = REST;
  F.vy = 0;
  F.t = 0;
  F.tl = 0;
  F.ph = 'idle';
  applyFly();
  addTicker(flyTick);
}

function flyTick(dt: number): boolean | void {
  if (curScreen !== 's-fly') {
    return false;
  }
  F.t += dt;
  if (F.ph === 'idle') {
    F.y = REST + 4 * Math.sin(F.t * 2.4);
    F.vy = 0;
  } else if (F.ph === 'back') {
    F.vy += (-150 * (F.y - REST) - 15 * F.vy) * dt;
    F.y += F.vy * dt;
    if (Math.abs(F.y - REST) < 0.6 && Math.abs(F.vy) < 6) {
      F.ph = 'idle';
      F.t = 0;
    }
  } else if (F.ph === 'launch') {
    F.vy += (-1000 - 1400 * Math.min(1, (F.t - F.tl) / 0.9)) * dt;
    F.y += F.vy * dt;
    if (F.y < -260) {
      F.y = -260;
      applyFly();
      F.ph = 'gone';
      onFlyLaunched();
      return false;
    }
  }
  applyFly();
}

function onFlyLaunched(): void {
  vibratePattern([40, 25, 70]);
  const session = matchedSession;
  void boundHandlers?.onConfirmSend?.();
  if (session?.role === 'exchange' || session?.role === 'receiver') {
    // 相互交換または空送信（受信待ち）は、未着なら受信待機へ移行
    setTimeout(() => {
      if (curStep === 'fly') {
        transitionToStep('waitRecv');
      }
    }, 260);
  } else {
    // 片方向送信完了
    showPhoneToast('連絡先を送信しました！', 2600);
    setTimeout(() => {
      if (curStep === 'fly') {
        transitionToStep('home');
      }
    }, 650);
  }
}

function wavePts(level: number, A: number, ph: number, k: number): string {
  let s = '';
  for (let x = 0; x <= 360; x += 10) {
    const y = level + A * Math.sin(k * x + ph) + A * 0.45 * Math.sin(2.3 * k * x - ph * 1.4);
    s += `${x ? ' L' : 'M'}${x} ${y.toFixed(1)}`;
  }
  return s;
}

function stirLiquid(speed: number): void {
  if (curScreen === 's-recv') {
    WT.sa = Math.min(22, WT.sa + Math.abs(speed) * 0.05);
  }
}

function startWater(): void {
  LY.forEach((q, i) => q.set(840 + LOFF[i]! + 10 * i));
  WT.t0 = performance.now();
  WT.sa = 0;
  BS.forEach((o) => {
    o.y = 860 + Math.random() * 260;
    o.vy = 0;
  });
  sRecvRg.setAttribute('opacity', '1');
  sRecvRgw.setAttribute('opacity', '0');
  recvOverlayEl.classList.remove('cards-in');
  if (recvCardsTimer !== null) {
    clearTimeout(recvCardsTimer);
  }
  recvCardsTimer = setTimeout(() => {
    recvCardsTimer = null;
    if (curStep === 'recv') {
      recvOverlayEl.classList.add('cards-in');
    }
  }, prefersReducedMotion() ? 0 : 850);
  addTicker(waterTick);
}

function waterTick(dt: number, now: number): boolean | void {
  if (curScreen !== 's-recv') {
    LY.forEach((q) => {
      q.on = false;
    });
    return false;
  }
  const p = Math.min(1, (now - WT.t0) / 2400);
  const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const base = prefersReducedMotion() ? 270 : 840 - 570 * e;
  WT.ph += dt * 2.6;
  WT.sa *= Math.exp(-dt * 2.2);

  const wlEls = [sRecvWl1, sRecvWl2, sRecvWl3];
  for (let i = 0; i < 3; i += 1) {
    const sp = LY[i]!;
    sp.t = base + LOFF[i]!;
    sp.on = true;
    const A = 3 + Math.min(16, Math.abs(sp.v) / 36) + WT.sa * (1 - i * 0.25);
    const d = wavePts(sp.x, A, WT.ph * (1 + i * 0.18) + i * 1.9, 0.021 - i * 0.002);
    wlEls[i]!.setAttribute('d', `${d} L360 900 L0 900 Z`);
    if (i === 0) sRecvWc1.setAttribute('d', d);
    if (i === 2) sRecvWc3.setAttribute('d', d);
  }

  const lv = LY[0].x;
  for (let k = 0; k < BS.length; k += 1) {
    const o = BS[k]!;
    o.vy = Math.max(-150, o.vy - 45 * dt);
    o.y += o.vy * dt;
    o.x += Math.sin(now / 480 + o.ph) * 16 * dt;
    if (o.y < lv + 8) {
      o.y = 840 + Math.random() * 220;
      o.x = 20 + Math.random() * 320;
      o.vy = -(20 + Math.random() * 30);
    }
    const bubEl = sRecvBubEls[k];
    if (bubEl) {
      bubEl.setAttribute('cx', o.x.toFixed(1));
      bubEl.setAttribute('cy', o.y.toFixed(1));
      bubEl.setAttribute('r', o.r.toFixed(1));
    }
  }

  const gt = `translate(${GX} ${(FLOOR + 2.5 * Math.sin(now / 430)).toFixed(2)})`;
  sRecvRg.setAttribute('transform', gt);
  sRecvRgw.setAttribute('transform', gt);
  // 液体が「！」を覆いながらせり上がるにつれて色が抜け、空っぽの枠線「！」へ変わる
  const drain = clamp((FLOOR + 30 - lv) / 90, 0, 1);
  sRecvRg.setAttribute('opacity', (1 - drain).toFixed(2));
  sRecvRgw.setAttribute('opacity', drain.toFixed(2));
}

function enterSvgScreen(id: ScreenId): void {
  const screenEl = svgEl.querySelector(`#${id}`);
  if (screenEl) {
    screenEl.querySelectorAll<AnimatedSvgEl>('[data-e]').forEach((el) => {
      const sp = el._sp;
      if (!sp) return;
      sp.set(0);
      sp.timer = setTimeout(() => sp.go(1), el._d ?? 0);
    });
  }
  if (id === 's-fail') {
    fsx.set(0);
    fsx.timer = setTimeout(() => fsx.go(0, -700), 140);
  }
  if (id === 's-recv') {
    startWater();
  }
  if (id === 's-fly') {
    startFly();
  }
}

/* ==========================================================================
   Overlay Rendering (`wait`, `confirm`, `recv`)
   ========================================================================== */

function updateWaitOverlay(): void {
  const isWait =
    !pendingRecvReveal && (curStep === 'link' || curStep === 'waitSend' || curStep === 'waitRecv');
  waitOverlayEl.classList.toggle('on', isWait);
  if (!isWait) {
    return;
  }
  if (curStep === 'link') {
    waitTopHintEl.textContent = '「！」を相手と同時にタップ';
  } else if (curStep === 'waitSend') {
    waitTopHintEl.textContent = '相手を探しています…（もう一度タップで再照合）';
  } else {
    waitTopHintEl.textContent = matchedSession
      ? '相手の送信を待っています…'
      : '「！」を相手と同時にタップ';
  }
}

function populateConfirmOverlay(): void {
  const session = matchedSession;
  const isRecvOnly = (activeTransfer?.isReceiveOnly ?? false) || session?.role === 'receiver';
  const badge = deriveVerificationBadge(session?.sessionId ?? 'match');

  sConfirmEmoji.textContent = badge.emoji;
  sConfirmCode.textContent = badge.code;
  sConfirmTitle.textContent = isRecvOnly
    ? '受信のみ（受け取る）'
    : `${(activeTransfer?.title ?? '連絡先').slice(0, 12)}を送信`;
  cfVerifyEl.textContent = `相手と ${badge.emoji} ${badge.code} が同じか確認`;

  cfCardEl.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'cf-card-head';
  head.textContent = isRecvOnly
    ? 'あなたの送信内容：なし（受信のみ）'
    : `送信するリンク（${activeTransfer?.items.length ?? 0}件）`;
  cfCardEl.appendChild(head);

  if (isRecvOnly) {
    const row = document.createElement('div');
    row.className = 'cf-item';
    const t = document.createElement('div');
    t.className = 'cf-item-title';
    t.textContent = '自分の連絡先は送信せず、相手のリンクのみ受け取ります。';
    row.appendChild(t);
    cfCardEl.appendChild(row);
  } else {
    for (const item of activeTransfer?.items ?? []) {
      const row = document.createElement('div');
      row.className = 'cf-item';
      const t = document.createElement('div');
      t.className = 'cf-item-title';
      t.textContent = item.label;
      const u = document.createElement('div');
      u.className = 'cf-item-url';
      u.textContent = item.value;
      row.append(t, u);
      cfCardEl.appendChild(row);
    }
  }
}

function populateRecvOverlay(): void {
  recvListEl.innerHTML = '';
  currentReceivedLinks.forEach((link, idx) => {
    const card = document.createElement('div');
    card.className = 'recv-card';
    const hue = domHue(link.value, FALLBACK_HUES[idx % FALLBACK_HUES.length] ?? 215);

    const dot = document.createElement('div');
    dot.className = 'recv-card-dot';
    dot.style.setProperty('--rh', String(hue));

    const meta = document.createElement('div');
    meta.className = 'recv-card-meta';
    const label = document.createElement('div');
    label.className = 'recv-card-label';
    label.textContent = link.label;
    const domain = document.createElement('div');
    domain.className = 'recv-card-domain';
    domain.textContent = `${link.domain} · ${link.value}`;
    meta.append(label, domain);

    const openTag = document.createElement('span');
    openTag.className = 'recv-open-tag';
    openTag.textContent = '開く';

    card.append(dot, meta, openTag);
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      boundHandlers?.onOpenLink(link);
    });
    recvListEl.appendChild(card);
  });
}

/* ==========================================================================
   Central Step Transition Controller
   ========================================================================== */

const STEP_TO_SCREEN: Record<FlowStepName, ScreenId> = {
  home: 's-ring',
  pull: 's-ring',
  link: 's-wait',
  waitSend: 's-wait',
  waitRecv: 's-wait',
  ok: 's-ok',
  confirm: 's-confirm',
  fly: 's-fly',
  recv: 's-recv',
  fail: 's-fail',
  edit: 's-edit',
};

function applyScreenVisibility(scr: ScreenId): void {
  curScreen = scr;
  const allIds: ScreenId[] = [
    's-ring',
    's-wait',
    's-ok',
    's-fail',
    's-confirm',
    's-recv',
    's-fly',
    's-edit',
  ];
  for (const id of allIds) {
    svgEl.querySelector(`#${id}`)?.classList.toggle('on', id === scr);
  }
  homeEl.classList.toggle('on', scr === 's-ring');
  editEl.classList.toggle('on', scr === 's-edit');
  confirmOverlayEl.classList.toggle('on', scr === 's-confirm');
  flyOverlayEl.classList.toggle('on', scr === 's-fly');
  recvOverlayEl.classList.toggle('on', scr === 's-recv');
  updateWaitOverlay();
}

function transitionToStep(next: FlowStepName, failText?: string): void {
  if (stepTimer !== null) {
    clearTimeout(stepTimer);
    stepTimer = null;
  }
  const prev = curStep;

  // Smooth rotational settle from spinning wait -> ok / fail / recv
  if (curScreen === 's-wait' && W.mode === 'spin' && (next === 'ok' || next === 'fail' || next === 'recv')) {
    if (busy) {
      return;
    }
    busy = true;
    startSettle(next === 'ok' ? 180 : 0, () => {
      busy = false;
      finishStep(next, prev, failText);
    });
    return;
  }

  finishStep(next, prev, failText);
}

function finishStep(next: FlowStepName, prev: FlowStepName, failText?: string): void {
  curStep = next;
  const scr = STEP_TO_SCREEN[next];

  if (next === 'home') {
    pendingRecvReveal = false;
    if (recvCardsTimer !== null) {
      clearTimeout(recvCardsTimer);
      recvCardsTimer = null;
    }
    recvOverlayEl.classList.remove('cards-in');
    activeTransfer = null;
    matchedSession = null;
    resetHome(prev !== 'edit');
    if (prev === 'recv') {
      // #s-recv の 0.3s フェードアウト中に液体グラデーション(#lg)や --sel が変色しないよう、完了後に色相を戻す
      const entry = currentEntry();
      infTitleEl.textContent = entry.title;
      infSubEl.textContent = entry.subtitle;
      infoSp.set(0);
      infoSp.go(1);
      if (deferredHueTimer !== null) {
        clearTimeout(deferredHueTimer);
      }
      deferredHueTimer = setTimeout(() => {
        deferredHueTimer = null;
        if (curStep === 'home') {
          updSel(true);
        }
      }, 330);
    } else {
      updSel(true);
    }
  } else if (next === 'link') {
    endPullVisual();
    enterLinkMode();
  } else if (next === 'waitSend') {
    enterWaitMode(prev === 'link' ? 'pull' : 'other', true, false);
  } else if (next === 'waitRecv') {
    enterWaitMode(prev === 'home' ? 'home' : 'other', false, true);
  } else if (next === 'confirm') {
    populateConfirmOverlay();
  } else if (next === 'recv') {
    populateRecvOverlay();
  } else if (next === 'fail') {
    sFailText.textContent = failText ?? '検出失敗';
  }

  applyScreenVisibility(scr);
  if (scr !== 's-ring' && scr !== 's-wait') {
    enterSvgScreen(scr);
  }

  if (next === 'ok') {
    stepTimer = setTimeout(() => {
      if (curStep === 'ok') {
        transitionToStep('confirm');
      }
    }, 1050);
  }
}

function triggerSendOrReceiveFromPull(entry: DialItemEntry): void {
  if (!boundHandlers) {
    return;
  }
  const isReceiveOnly = entry.kind === 'plus' || entry.itemIds.length === 0;
  activeTransfer = {
    title: entry.title,
    items: entry.items,
    isReceiveOnly,
    origin: 'pull',
  };
  matchedSession = null;

  // ＋カード（空ファイル送信）も含め、引き上げ時は同じ「！」待機（link）へ遷移する
  transitionToStep('link');
  if (isReceiveOnly) {
    void boundHandlers.onSelectRole('receiver');
  } else {
    void boundHandlers.onSelectItems(entry.itemIds);
  }
}

function commitPull(v: number): void {
  const entry = currentEntry();
  dep.go(0);
  const enter = () => {
    triggerSendOrReceiveFromPull(entry);
  };
  if (pkgMode()) {
    pullP.done = () => {
      dotS.go(1);
      cmp.done = enter;
      cmp.go(1);
    };
  } else {
    dotS.go(1);
    pullP.done = enter;
  }
  pullP.go(PMAX, v);
}

function startManualSearch(): void {
  if (curStep === 'link') {
    transitionToStep('waitSend');
  }
  if (manualTapTrigger) {
    const fired = manualTapTrigger();
    if (fired) {
      playClickTick(1280);
    }
  }
}

/* ==========================================================================
   Mount DOM & Bind All Pointer / Touch / Keyboard Interactions
   ========================================================================== */

function mountUi(): void {
  if (mounted || typeof document === 'undefined') {
    return;
  }
  const root = document.getElementById('app');
  if (!root) {
    return;
  }

  const ggl =
    '<rect x="-14" y="-79" width="28" height="116" rx="6" fill="url(#gg)"/>' +
    '<circle cx="0" cy="65" r="14" style="fill:var(--selc)"/>';

  let bubsMarkup = '';
  for (let bb = 0; bb < 10; bb += 1) {
    bubsMarkup += '<circle fill="none" stroke="#fff" stroke-width="2" opacity=".75" r="0" cx="0" cy="900"/>';
  }
  let failLines = '';
  [220, 180, 130].forEach((w, k) => {
    failLines += `<rect class="f-ol e" data-e="rise" data-d="${380 + k * 90}" x="${(360 - w) / 2}" y="${640 + k * 24}" width="${w}" height="8" rx="4"/>`;
  });

  root.innerHTML = `
    <div class="phone" id="phone" aria-label="β-test">
      <div id="stage-root">
        <svg id="svg" viewBox="0 0 360 800" role="img" aria-label="β-test 画面">
          <defs>
            <linearGradient id="sga" gradientUnits="userSpaceOnUse" x1="0" y1="-79" x2="0" y2="37">
              <stop offset="0" style="stop-color:var(--sel-a)"/>
              <stop offset="1" style="stop-color:var(--sel-b)"/>
            </linearGradient>
            <linearGradient id="sgi" gradientUnits="userSpaceOnUse" x1="0" y1="-37" x2="0" y2="79">
              <stop offset="0" style="stop-color:var(--sel-a)"/>
              <stop offset="1" style="stop-color:var(--sel-b)"/>
            </linearGradient>
            <linearGradient id="gg" gradientUnits="userSpaceOnUse" x1="0" y1="-79" x2="0" y2="37">
              <stop offset="0" stop-color="#f60a0a"/>
              <stop offset=".25" stop-color="#f60a0a"/>
              <stop offset=".45" stop-color="#5a30c4"/>
              <stop offset=".62" stop-color="#2438d6"/>
              <stop offset="1" stop-color="#dde6f4"/>
            </linearGradient>
            <linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="800">
              <stop offset="0" stop-color="#e2effb"/>
              <stop offset=".18" stop-color="#9ccfee"/>
              <stop offset=".4" stop-color="#3b55e0"/>
              <stop offset=".55" stop-color="#2438d6"/>
              <stop offset=".7" stop-color="#6a2fbc"/>
              <stop offset=".85" stop-color="#e8141f"/>
              <stop offset="1" stop-color="#f60a0a"/>
            </linearGradient>
          </defs>
          <rect class="f-bg" width="360" height="800"/>
          <g class="scr on" id="s-ring"></g>
          <g class="scr" id="s-wait">
            <g id="rip">
              <circle class="s-sel" fill="none" stroke-width="3" cx="180" cy="380" r="0" opacity="0"/>
              <circle class="s-sel" fill="none" stroke-width="3" cx="180" cy="380" r="0" opacity="0"/>
              <circle class="s-sel" fill="none" stroke-width="3" cx="180" cy="380" r="0" opacity="0"/>
            </g>
            <g id="arcg" transform="translate(180 380)">
              <circle class="s-selc" r="97" fill="none" stroke-width="6"/>
              <path class="s-sel" d="M0 -97 A97 97 0 1 1 -97 0" fill="none" stroke-width="6" stroke-linecap="round"/>
            </g>
            <g id="lkc" style="display:none">
              <circle class="f-selc" cx="180" cy="380" r="104" opacity=".55"/>
              <circle class="s-sel" fill="none" stroke-width="3" cx="180" cy="380" r="104"/>
              <circle id="lkr" class="s-sel" fill="none" stroke-width="2" cx="180" cy="380" r="104" opacity="0"/>
            </g>
            <g id="wg">${glyphMarkup('alert', 'f-sel')}</g>
            <g id="wgr" style="display:none">${ggl}</g>
          </g>
          <g class="scr" id="s-ok">
            <circle class="f-okc e" data-e="pop" cx="180" cy="380" r="120"/>
            <g transform="translate(180 380)">${glyphMarkup('info', 'f-sel')}</g>
          </g>
          <g class="scr" id="s-fail">
            <circle class="f-erc e" data-e="pop" cx="180" cy="380" r="120"/>
            <g id="fg">${glyphMarkup('alert', 'f-er')}</g>
            <text id="fail-text" class="t f-er e" data-e="rise" data-d="300" x="180" y="590" font-size="22">検出失敗</text>
            ${failLines}
          </g>
          <g class="scr" id="s-confirm">
            <circle class="f-selc e" data-e="pop" cx="180" cy="180" r="80"/>
            <text id="cf-emoji" class="t e" data-e="pop" data-d="60" x="180" y="182" font-size="42">✨</text>
            <text id="cf-code" class="t f-sel e" data-e="pop" data-d="100" x="180" y="218" font-size="18">000</text>
            <text id="cf-title" class="t f-sel e" data-e="rise" data-d="160" x="180" y="320" font-size="22">〜に送信</text>
            <g class="e" data-e="rise" data-d="280">
              <g class="pr" id="b-yes">
                <rect class="f-sel" x="32" y="360" width="140" height="50" rx="25"/>
                <text class="t f-onpr" x="102" y="392" font-size="16">はい</text>
              </g>
              <g class="pr" id="b-no">
                <rect class="s-sel" x="188.5" y="360.5" width="139" height="49" rx="24.5" fill="none" stroke-width="1.5"/>
                <text class="t f-sel" x="258" y="392" font-size="16">いいえ</text>
              </g>
            </g>
            <g class="e" data-e="rise" data-d="420">
              <rect class="f-sc" x="32" y="450" width="296" height="200" rx="28"/>
            </g>
          </g>
          <g class="scr" id="s-recv">
            <g id="rg">${ggl}</g>
            <g id="water">
              <path id="wl1" fill="url(#lg)" fill-opacity=".5"/>
              <path id="wl2" fill="url(#lg)" fill-opacity=".78"/>
              <path id="wl3" fill="url(#lg)"/>
              <path id="wc1" fill="none" style="stroke:var(--sel)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>
              <path id="wc3" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>
              <g id="bub">${bubsMarkup}</g>
            </g>
            <g id="rgw" opacity="0">
              <rect x="-14" y="-79" width="28" height="116" rx="6" fill="none" stroke="#ffffff" stroke-width="3.2"/>
              <circle cx="0" cy="65" r="14" fill="none" stroke="#ffffff" stroke-width="3.2"/>
            </g>
          </g>
          <g class="scr" id="s-fly">
            <g id="fh" class="s-sel" fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0">
              <path d="M-14 0 L0 -12 L14 0"/>
              <path d="M-14 -18 L0 -30 L14 -18"/>
            </g>
            <rect id="ft1" class="f-sel" x="-13" y="0" width="8" height="0" rx="4" opacity="0"/>
            <rect id="ft2" class="f-sel" x="5" y="0" width="8" height="0" rx="4" opacity="0"/>
            <g id="fi">${glyphMarkup('info', 'f-sel')}</g>
          </g>
          <g class="scr" id="s-edit"></g>
        </svg>

        <div id="home" class="on">
          <div class="page-dots" id="page-dots">
            <span class="dot active" data-page="0" title="単一リンク"></span>
            <span class="dot" data-page="1" title="パッケージ"></span>
          </div>
          <div id="info">
            <div id="inf-t"></div>
            <div id="inf-sub"></div>
          </div>
          <div class="dial-stage" id="dial-stage">
            <div class="dial-wheel" id="dial-wheel"></div>
          </div>
          <div class="bottom-circle" id="bottom-circle"></div>
          <div class="bottom-swipe-zone" id="bottom-swipe-zone">
            <span class="dome-hint">タップ / ↑: 履歴 ・ ↔: 切替</span>
          </div>
          <div id="pbar"><span id="plab"></span></div>
          <div id="pdot"></div>
          <div id="menu-scrim"></div>
          <div id="menu-sheet">
            <div class="mn-handle"></div>
            <div class="mn-acc">
              <div class="mn-av">!</div>
              <div>
                <div class="mn-nm">β-test</div>
                <div class="mn-id">履歴・アプリ情報</div>
              </div>
              <button class="mn-theme-btn" id="mn-theme-btn" type="button">テーマ: 自動</button>
            </div>
            <div class="mn-scroll" id="mn-scroll"></div>
          </div>
        </div>

        <div id="edit">
          <div id="ed-card">
            <div class="ed-top">
              <button class="ed-btn back" id="ed-card-back" type="button" aria-label="戻る">‹</button>
              <span class="sp"></span>
              <button class="ed-btn del" id="ed-card-del" type="button">消去</button>
              <button class="ed-btn save" id="ed-card-save" type="button">保存</button>
            </div>
            <div class="ed-err" id="ed-card-err"></div>
            <div class="ed-card-body">
              <input class="ed-field f-title" id="ed-title" type="text" placeholder="タイトル（例: X / ポートフォリオ）" autocomplete="off"/>
              <div class="ed-color-bar"></div>
              <select class="ed-field" id="ed-type">
                <option value="url">URL（https://...）</option>
                <option value="sns">SNS（@ID から自動生成）</option>
                <option value="phone">電話番号</option>
                <option value="email">メール</option>
              </select>
              <select class="ed-field" id="ed-service" style="display:none">
                <option value="x">X (Twitter)</option>
                <option value="instagram">Instagram</option>
                <option value="github">GitHub</option>
                <option value="line">LINE</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="">その他 (URL直接入力)</option>
              </select>
              <input class="ed-field" id="ed-url" type="text" inputmode="url" placeholder="https://example.com" autocomplete="off" spellcheck="false"/>
              <p class="ed-hint">URL のドメインに応じてカードのテーマカラーが自動で決まります。</p>
            </div>
          </div>
          <div id="ed-pkg">
            <div class="ed-top">
              <button class="ed-btn back" id="ed-pkg-back" type="button" aria-label="戻る">‹</button>
              <span class="sp"></span>
              <button class="ed-btn del" id="ed-pkg-del" type="button">消去</button>
              <button class="ed-btn save" id="ed-pkg-save" type="button">保存</button>
            </div>
            <div class="ed-err" id="ed-pkg-err"></div>
            <input class="ed-field f-name" id="ed-name" type="text" placeholder="パッケージ名（例: ハッカソン用）" autocomplete="off"/>
            <div id="ed-list"></div>
            <button id="ed-add" type="button">＋ 新しいリンクを追加</button>
          </div>
        </div>

        <div class="svg-overlay" id="wait-overlay">
          <div class="wait-top-hint" id="wait-top-hint"></div>
          <div class="wait-bottom-actions">
            <button class="pill-action ghost" id="wait-cancel-btn" type="button">キャンセルして戻る</button>
          </div>
        </div>

        <div class="svg-overlay" id="confirm-overlay">
          <div class="cf-verify" id="cf-verify"></div>
          <div class="cf-card" id="cf-card"></div>
        </div>

        <div class="svg-overlay" id="fly-overlay">
          <div class="fly-top-group">
            <div class="wait-top-hint">下の「i」を上へ勢いよくはじいて送信</div>
            <button class="pill-action ghost" id="fly-cancel-btn" type="button">キャンセル</button>
          </div>
        </div>

        <div class="svg-overlay" id="recv-overlay">
          <div class="recv-header">
            <div class="recv-title">連絡先を受け取りました</div>
            <div class="recv-sub">リンクをタップして確認後に開く ・ 液面をなぞると揺れます</div>
          </div>
          <div class="recv-list" id="recv-list"></div>
          <div class="recv-footer">
            <button class="recv-done-btn" id="recv-done-btn" type="button">ホームに戻る</button>
          </div>
        </div>

        <div id="phone-toast"></div>
      </div>
    </div>
  `;

  // Bind DOM refs
  phoneEl = getById<HTMLDivElement>(root, 'phone');
  stageRootEl = getById<HTMLDivElement>(root, 'stage-root');
  svgEl = getById<SVGSVGElement>(root, 'svg');
  homeEl = getById<HTMLDivElement>(root, 'home');
  dialStageEl = getById<HTMLDivElement>(root, 'dial-stage');
  dialWheelEl = getById<HTMLDivElement>(root, 'dial-wheel');
  bottomCircleEl = getById<HTMLDivElement>(root, 'bottom-circle');
  zoneEl = getById<HTMLDivElement>(root, 'bottom-swipe-zone');
  pageDotEls = Array.from(root.querySelectorAll<HTMLElement>('.dot'));
  infoEl = getById<HTMLDivElement>(root, 'info');
  infTitleEl = getById<HTMLDivElement>(root, 'inf-t');
  infSubEl = getById<HTMLDivElement>(root, 'inf-sub');
  pbarEl = getById<HTMLDivElement>(root, 'pbar');
  plabEl = getById<HTMLSpanElement>(root, 'plab');
  pdotEl = getById<HTMLDivElement>(root, 'pdot');
  menuScrimEl = getById<HTMLDivElement>(root, 'menu-scrim');
  menuSheetEl = getById<HTMLDivElement>(root, 'menu-sheet');
  menuScrollEl = getById<HTMLDivElement>(root, 'mn-scroll');
  themeBtnEl = getById<HTMLButtonElement>(root, 'mn-theme-btn');

  editEl = getById<HTMLDivElement>(root, 'edit');
  edCardEl = getById<HTMLDivElement>(root, 'ed-card');
  edPkgEl = getById<HTMLDivElement>(root, 'ed-pkg');
  edTitleInput = getById<HTMLInputElement>(root, 'ed-title');
  edTypeSelect = getById<HTMLSelectElement>(root, 'ed-type');
  edServiceSelect = getById<HTMLSelectElement>(root, 'ed-service');
  edUrlInput = getById<HTMLInputElement>(root, 'ed-url');
  edCardDelBtn = getById<HTMLButtonElement>(root, 'ed-card-del');
  edCardErrEl = getById<HTMLDivElement>(root, 'ed-card-err');
  edPkgNameInput = getById<HTMLInputElement>(root, 'ed-name');
  edPkgListEl = getById<HTMLDivElement>(root, 'ed-list');
  edPkgDelBtn = getById<HTMLButtonElement>(root, 'ed-pkg-del');
  edPkgErrEl = getById<HTMLDivElement>(root, 'ed-pkg-err');

  waitOverlayEl = getById<HTMLDivElement>(root, 'wait-overlay');
  waitTopHintEl = getById<HTMLDivElement>(root, 'wait-top-hint');
  confirmOverlayEl = getById<HTMLDivElement>(root, 'confirm-overlay');
  cfVerifyEl = getById<HTMLDivElement>(root, 'cf-verify');
  cfCardEl = getById<HTMLDivElement>(root, 'cf-card');
  flyOverlayEl = getById<HTMLDivElement>(root, 'fly-overlay');
  recvOverlayEl = getById<HTMLDivElement>(root, 'recv-overlay');
  recvListEl = getById<HTMLDivElement>(root, 'recv-list');
  phoneToastEl = getById<HTMLDivElement>(root, 'phone-toast');

  sWaitWg = getById<SVGGElement>(svgEl, 'wg');
  sWaitWgr = getById<SVGGElement>(svgEl, 'wgr');
  sWaitArcg = getById<SVGGElement>(svgEl, 'arcg');
  sWaitLkc = getById<SVGGElement>(svgEl, 'lkc');
  sWaitLkr = getById<SVGCircleElement>(svgEl, 'lkr');
  sWaitRipEls = Array.from(getById<SVGGElement>(svgEl, 'rip').children) as SVGElement[];
  sFlyFi = getById<SVGGElement>(svgEl, 'fi');
  sFlyFh = getById<SVGGElement>(svgEl, 'fh');
  sFlyFt1 = getById<SVGRectElement>(svgEl, 'ft1');
  sFlyFt2 = getById<SVGRectElement>(svgEl, 'ft2');
  sFailFg = getById<SVGGElement>(svgEl, 'fg');
  sFailText = getById<SVGTextElement>(svgEl, 'fail-text');
  sConfirmTitle = getById<SVGTextElement>(svgEl, 'cf-title');
  sConfirmEmoji = getById<SVGTextElement>(svgEl, 'cf-emoji');
  sConfirmCode = getById<SVGTextElement>(svgEl, 'cf-code');
  sConfirmYes = getById<SVGGElement>(svgEl, 'b-yes');
  sConfirmNo = getById<SVGGElement>(svgEl, 'b-no');
  sRecvRg = getById<SVGGElement>(svgEl, 'rg');
  sRecvRgw = getById<SVGGElement>(svgEl, 'rgw');
  sRecvWl1 = getById<SVGPathElement>(svgEl, 'wl1');
  sRecvWl2 = getById<SVGPathElement>(svgEl, 'wl2');
  sRecvWl3 = getById<SVGPathElement>(svgEl, 'wl3');
  sRecvWc1 = getById<SVGPathElement>(svgEl, 'wc1');
  sRecvWc3 = getById<SVGPathElement>(svgEl, 'wc3');
  sRecvBubEls = Array.from(getById<SVGGElement>(svgEl, 'bub').children) as SVGCircleElement[];

  sRecvRg.setAttribute('transform', `translate(${GX} ${FLOOR})`);
  sRecvRgw.setAttribute('transform', `translate(${GX} ${FLOOR})`);

  BS.length = 0;
  for (let z = 0; z < sRecvBubEls.length; z += 1) {
    BS.push({
      x: 20 + Math.random() * 320,
      y: 900,
      r: 3 + Math.random() * 6,
      vy: 0,
      ph: Math.random() * 6,
    });
  }

  // Instantiate springs (exact parameters from ｖ２.html)
  infoSp = new Sp(1, 260, 22, drawInfo);
  infoVis = new Sp(1, 300, 26, drawInfo);
  dep = new Sp(1, 300, 24, applyDeploy);
  dnSp = new Sp(1, 240, 19, drawDn, 0.004);
  pullP = new Sp(0, 170, 12, drawPull, 0.05);
  dotS = new Sp(0, 320, 15, drawPull);
  cmp = new Sp(0, 230, 19, drawPull);
  menuSp = new Sp(0, 230, 24, drawMenu, 0.002);
  posSp = new Sp(0, 120, 15, (x) => updateWheel(x), 0.01);
  edSp = new Sp(0, 220, 22, (x) => {
    editEl.style.transform = `translateY(${((1 - x) * 60).toFixed(1)}px)`;
  });
  wgs = new Sp(1, 300, 14, applyWait);
  arcS = new Sp(1, 200, 18, applyWait);
  angSp = new Sp(
    0,
    110,
    11,
    (x, v) => {
      W.ang = x;
      applyWait();
      if (settleCb && Math.abs(x - angSp.t) < 2 && Math.abs(v) < 40) {
        const cb = settleCb;
        settleCb = null;
        cb();
      }
    },
    0.1,
  );
  fsx = new Sp(
    0,
    520,
    9,
    (x) => {
      sFailFg.setAttribute('transform', `translate(${(GX + x).toFixed(2)} ${GY})`);
    },
    0.05,
  );
  yesP = new Sp(1, 420, 24, (x) => {
    sConfirmYes.style.transform = `scale(${x.toFixed(3)})`;
  });
  noP = new Sp(1, 420, 24, (x) => {
    sConfirmNo.style.transform = `scale(${x.toFixed(3)})`;
  });
  LY = [
    new Sp(840, 30, 5.2, null, 0.05),
    new Sp(930, 23, 4.8, null, 0.05),
    new Sp(1025, 18, 4.5, null, 0.05),
  ];

  // Bind generic SVG entrance springs (`[data-e]`)
  svgEl.querySelectorAll<AnimatedSvgEl>('[data-e]').forEach((el) => {
    const pop = el.getAttribute('data-e') === 'pop';
    const sp = new Sp(0, pop ? 240 : 150, pop ? 14 : 19, (x) => {
      if (pop) {
        el.style.transform = `scale(${Math.max(0, 0.25 + 0.75 * x).toFixed(3)})`;
      } else {
        el.style.transform = `translateY(${((1 - x) * 44).toFixed(2)}px)`;
      }
      el.style.opacity = String(clamp(x * 1.8, 0, 1));
    });
    el._sp = sp;
    el._d = Number(el.getAttribute('data-d')) || 0;
    sp.set(0);
  });

  /* ---------- Dial Stage Pointer Listeners ---------- */
  dialStageEl.addEventListener('pointerdown', (e) => {
    if (isTransitioning || !isHomeInteractive()) {
      return;
    }
    if (snapAnimId !== null) {
      cancelAnimationFrame(snapAnimId);
      snapAnimId = null;
    }
    posSp.on = false;
    rotS = [];
    isDragging = true;
    gesture = '';
    startX = e.clientX;
    startY = e.clientY;
    startPos = currentPos;
    const targetEl = e.target instanceof Element ? e.target : null;
    const card = targetEl?.closest<HTMLElement>('.card-item') ?? null;
    downCard = card;
    onSel =
      Boolean(card) &&
      card === cardElements[selIdx()] &&
      Math.abs(currentPos - Math.round(currentPos)) < 0.12;
    try {
      dialStageEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  });

  dialStageEl.addEventListener('pointermove', (e) => {
    if (!isDragging || isTransitioning) {
      return;
    }
    const dx = (e.clientX - startX) / HS;
    const dy = (e.clientY - startY) / HS;
    if (!gesture) {
      if (Math.hypot(dx, dy) < 7) {
        return;
      }
      if (onSel && dy < 0 && Math.abs(dy) > Math.abs(dx)) {
        gesture = 'pull';
      } else if (onSel && dy > 0 && dy > Math.abs(dx)) {
        gesture = 'down';
      } else {
        gesture = 'rotate';
      }
      if (gesture === 'down') {
        updateWheel(Math.round(currentPos));
        dnSp.on = false;
        dnSp.set(1);
      }
      if (gesture === 'pull') {
        updateWheel(Math.round(currentPos));
        beginPull();
        pullDrag = {
          y0: e.clientY,
          yPrev: e.clientY,
          tPrev: performance.now(),
          v: 0,
          dot: false,
          far: false,
        };
        pullP.on = false;
        pullP.done = null;
      }
    }
    if (gesture === 'down') {
      dnDy = dy;
      dnSp.x = 1 - clamp(dy / 120, 0, 1);
      dnSp.v = 0;
      drawDn();
      return;
    }
    if (gesture === 'pull' && pullDrag) {
      const now = performance.now();
      const dtm = Math.max(1, now - pullDrag.tPrev) / 1000;
      pullDrag.v = pullDrag.v * 0.6 + (((pullDrag.yPrev - e.clientY) / HS) / dtm) * 0.4;
      pullDrag.yPrev = e.clientY;
      pullDrag.tPrev = now;
      const raw = clamp((pullDrag.y0 - e.clientY) / HS, 0, 340);
      pullP.x = raw <= PMAX ? raw : PMAX + (raw - PMAX) * (pkgMode() ? 0.08 : 0.2);
      pullP.v = 0;
      const far = pullP.x >= 70;
      const dtFlag = pullP.x >= 130;
      if (far !== pullDrag.far) {
        pullDrag.far = far;
        dep.go(far ? 0 : 1);
      }
      if (!pkgMode() && dtFlag !== pullDrag.dot) {
        pullDrag.dot = dtFlag;
        dotS.go(dtFlag ? 1 : 0);
      }
      drawPull();
      return;
    }
    const sw = modes[currentModeIndex]!.slotWidth;
    const rawPos = startPos + dx / sw;
    const nearest = Math.round(rawPos);
    const offset = rawPos - nearest;
    rotS.push({ t: performance.now(), p: rawPos });
    if (rotS.length > 8) {
      rotS.shift();
    }
    updateWheel(nearest + offset * 0.72);
  });

  function handleDialUp(e: PointerEvent, cancel: boolean): void {
    if (!isDragging) {
      return;
    }
    isDragging = false;
    try {
      dialStageEl.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (gesture === 'down') {
      if (!cancel && dnDy > 70) {
        const si = selIdx();
        const entry = modes[currentModeIndex]!.items[si];
        playClickTick(950);
        if (entry?.kind === 'plus') {
          dnSp.go(1);
          setMenu(true);
        } else {
          dnSp.set(1);
          openEdit({ modeIndex: currentModeIndex, itemIndex: si });
        }
      } else {
        dnSp.go(1);
      }
      return;
    }
    if (gesture === 'pull' && pullDrag) {
      const pd = pullDrag;
      pullDrag = null;
      const v = pd.v * 0.6;
      if (!cancel && (pullP.x >= 80 || (pullP.x > 35 && pd.v > 500))) {
        commitPull(-v);
      } else {
        dotS.go(0);
        dep.go(1);
        pullP.done = endPullVisual;
        pullP.go(0, -v);
      }
      return;
    }
    if (!gesture && !cancel && downCard?.dataset.i !== undefined) {
      const ti = Number(downCard.dataset.i);
      const nowT = performance.now();
      const tappedItem = modes[currentModeIndex]!.items[ti];
      // Double-tap any card opens editor
      if (lastTap.i === ti && lastTap.m === currentModeIndex && nowT - lastTap.t < 380) {
        lastTap = { t: 0, i: -1, m: -1 };
        snapToNearest();
        openEdit({ modeIndex: currentModeIndex, itemIndex: ti });
        return;
      }
      lastTap = { t: nowT, i: ti, m: currentModeIndex };
      // Single tap on centered "+" card also opens editor directly
      if (ti === selIdx() && tappedItem?.kind === 'plus') {
        openEdit({ modeIndex: currentModeIndex, itemIndex: ti });
        return;
      }
      // Single tap on side card rotates it to center
      if (ti !== selIdx()) {
        const n = cardElements.length;
        const relT = Math.round(wrapSlot(ti + currentPos, n));
        posSp.on = true;
        posSp.x = currentPos;
        posSp.v = 0;
        posSp.go(Math.round(currentPos) - relT);
        return;
      }
    }
    if (gesture === 'rotate' && !cancel && rotS.length > 1) {
      const a = rotS[0]!;
      const b = rotS[rotS.length - 1]!;
      const tn = performance.now();
      const dtv = (b.t - a.t) / 1000;
      if (dtv > 0 && tn - b.t < 90) {
        const vv = clamp((b.p - a.p) / dtv, -16, 16);
        if (Math.abs(vv) > 1.6) {
          flingDial(vv);
          return;
        }
      }
    }
    snapToNearest();
  }

  dialStageEl.addEventListener('pointerup', (e) => handleDialUp(e, false));
  dialStageEl.addEventListener('pointercancel', (e) => handleDialUp(e, true));

  /* ---------- Bottom Dome Zone (Tap / Up = History Sheet / Side = Mode Wave) ---------- */
  let zoneDrag = false;
  let zoneStartX = 0;
  let zoneStartY = 0;
  let zoneDeltaX = 0;
  let zoneDeltaY = 0;
  let zoneMode: '' | 'sheet' | 'wave' = '';
  let zoneS: Array<{ t: number; y: number }> = [];

  zoneEl.addEventListener('pointerdown', (e) => {
    if (isTransitioning || !isHomeInteractive()) {
      return;
    }
    zoneDrag = true;
    zoneMode = '';
    zoneStartX = e.clientX;
    zoneStartY = e.clientY;
    zoneDeltaX = 0;
    zoneDeltaY = 0;
    zoneS = [];
    try {
      zoneEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  });

  zoneEl.addEventListener('pointermove', (e) => {
    if (!zoneDrag) {
      return;
    }
    zoneDeltaX = (e.clientX - zoneStartX) / HS;
    zoneDeltaY = (e.clientY - zoneStartY) / HS;
    if (!zoneMode && zoneDeltaY < -9 && -zoneDeltaY > Math.abs(zoneDeltaX)) {
      zoneMode = 'sheet';
      menuSp.on = false;
      infoVis.go(0);
      menuSheetEl.classList.add('on');
    } else if (!zoneMode && Math.abs(zoneDeltaX) > 22 && Math.abs(zoneDeltaX) > Math.abs(zoneDeltaY)) {
      zoneMode = 'wave';
    }
    if (zoneMode === 'sheet') {
      zoneS.push({ t: performance.now(), y: zoneDeltaY });
      if (zoneS.length > 6) {
        zoneS.shift();
      }
      menuSp.x = clamp(-zoneDeltaY / (MH * 0.8), 0, 1.04);
      menuSp.v = 0;
      drawMenu();
    }
  });

  zoneEl.addEventListener('pointerup', (e) => {
    if (!zoneDrag) {
      return;
    }
    zoneDrag = false;
    try {
      zoneEl.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (zoneMode === 'sheet') {
      let v = 0;
      if (zoneS.length > 1) {
        const a = zoneS[0]!;
        const b = zoneS[zoneS.length - 1]!;
        v = -(b.y - a.y) / Math.max(0.001, (b.t - a.t) / 1000) / MH;
      }
      setMenu(menuSp.x > 0.3 || v > 1.2, v);
      return;
    }
    if (zoneMode === 'wave') {
      if (Math.abs(zoneDeltaX) > 28) {
        switchModeWithWave(currentModeIndex === 0 ? 1 : 0);
      }
      return;
    }
    // 半円タップで履歴画面（ドーム拡大シート）を開く
    if (Math.abs(zoneDeltaX) < 12 && Math.abs(zoneDeltaY) < 12 && isHomeInteractive()) {
      playClickTick(950);
      setMenu(true);
    }
  });

  zoneEl.addEventListener('pointercancel', () => {
    zoneDrag = false;
    if (zoneMode === 'sheet') {
      setMenu(menuSp.x > 0.5);
    }
  });

  // Menu scrim & sheet drag-down close
  menuScrimEl.addEventListener('click', () => setMenu(false));
  const sh = { on: false, y0: 0, moved: false, t: [] as Array<{ t: number; y: number }> };
  menuSheetEl.addEventListener('pointerdown', (e) => {
    const targetEl = e.target instanceof Element ? e.target : null;
    if (targetEl?.closest('.mn-scroll') && menuScrollEl.scrollTop > 0) {
      return;
    }
    if (targetEl?.closest('button, .mn-row')) {
      return;
    }
    sh.on = true;
    sh.y0 = e.clientY;
    sh.t = [];
    sh.moved = false;
    try {
      menuSheetEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  });
  menuSheetEl.addEventListener('pointermove', (e) => {
    if (!sh.on) {
      return;
    }
    const d = (e.clientY - sh.y0) / HS;
    if (Math.abs(d) > 6) {
      sh.moved = true;
    }
    sh.t.push({ t: performance.now(), y: d });
    if (sh.t.length > 6) {
      sh.t.shift();
    }
    menuSp.on = false;
    menuSp.x = clamp(1 - Math.max(0, d) / MH, 0, 1);
    menuSp.v = 0;
    drawMenu();
  });
  const handleSheetUp = () => {
    if (!sh.on) {
      return;
    }
    sh.on = false;
    let v = 0;
    if (sh.t.length > 1) {
      const a = sh.t[0]!;
      const b = sh.t[sh.t.length - 1]!;
      v = (b.y - a.y) / Math.max(0.001, (b.t - a.t) / 1000) / MH;
    }
    if (sh.moved) {
      setMenu(menuSp.x > 0.7 && v < 1.2, -v);
    }
  };
  menuSheetEl.addEventListener('pointerup', handleSheetUp);
  menuSheetEl.addEventListener('pointercancel', handleSheetUp);

  themeBtnEl.addEventListener('click', (e) => {
    e.stopPropagation();
    themeOverride =
      themeOverride === 'system' ? 'dark' : themeOverride === 'dark' ? 'light' : 'system';
    applyThemeMode();
  });

  // Page dots mode switch
  pageDotEls.forEach((dot) => {
    dot.addEventListener('click', () => {
      const tp = Number(dot.dataset.page);
      if (tp === currentModeIndex) {
        return;
      }
      switchModeWithWave(tp);
    });
  });

  /* ---------- Edit Screen Actions ---------- */
  edTypeSelect.addEventListener('change', () => {
    updateCardInputPlaceholders();
    updateCardUrlColor();
  });
  edUrlInput.addEventListener('input', updateCardUrlColor);

  getById<HTMLButtonElement>(root, 'ed-card-back').addEventListener('click', () => {
    transitionToStep('home');
  });
  getById<HTMLButtonElement>(root, 'ed-pkg-back').addEventListener('click', () => {
    transitionToStep('home');
  });

  getById<HTMLButtonElement>(root, 'ed-card-save').addEventListener('click', () => {
    if (!boundHandlers) {
      return;
    }
    showEditError(null);
    const type = edTypeSelect.value as ContactItem['type'];
    const service = type === 'sns' && edServiceSelect.value ? edServiceSelect.value : undefined;
    const value = edUrlInput.value.trim();
    const label =
      edTitleInput.value.trim() ||
      (service
        ? service.toUpperCase()
        : type === 'url'
          ? value.replace(/^https?:\/\//i, '').slice(0, 32)
          : type);
    if (!value) {
      showEditError('URL・ID・連絡先を入力してください。');
      return;
    }
    const targetId = currentEditTarget?.itemId;
    closeEditorAfterSave = true;
    boundHandlers.onSaveItem({
      ...(targetId ? { id: targetId } : {}),
      type,
      service,
      label,
      value,
    });
  });

  edCardDelBtn.addEventListener('click', () => {
    const id = currentEditTarget?.itemId;
    if (!boundHandlers || !id) {
      return;
    }
    closeEditorAfterSave = true;
    boundHandlers.onDeleteItem(id);
  });

  getById<HTMLButtonElement>(root, 'ed-pkg-save').addEventListener('click', () => {
    if (!boundHandlers) {
      return;
    }
    showEditError(null);
    const name = edPkgNameInput.value.trim();
    if (!name) {
      showEditError('パッケージ名を入力してください。');
      return;
    }
    if (pkgSelectedIds.size === 0) {
      showEditError('含めるリンクを 1 件以上選択してください。');
      return;
    }
    const tplId = currentEditTarget?.templateId ?? `preset-${Date.now()}`;
    closeEditorAfterSave = true;
    boundHandlers.onSaveTemplate({
      id: tplId,
      name,
      itemIds: Array.from(pkgSelectedIds),
    });
  });

  edPkgDelBtn.addEventListener('click', () => {
    const id = currentEditTarget?.templateId;
    if (!boundHandlers || !id) {
      return;
    }
    closeEditorAfterSave = true;
    boundHandlers.onDeleteTemplate(id);
  });

  getById<HTMLButtonElement>(root, 'ed-add').addEventListener('click', () => {
    // Switch inside editor to create a new link item
    currentEditTarget = { modeIndex: 0 };
    showEditError(null);
    edCardEl.classList.add('on');
    edPkgEl.classList.remove('on');
    edTypeSelect.value = 'url';
    edServiceSelect.value = 'x';
    edTitleInput.value = '';
    edUrlInput.value = '';
    edCardDelBtn.style.display = 'none';
    updateCardInputPlaceholders();
    setEditHue(215);
  });

  /* ---------- Wait / Fly / Recv Overlay Button Actions ---------- */
  getById<HTMLButtonElement>(root, 'wait-cancel-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    boundHandlers?.onCancel();
  });

  getById<HTMLButtonElement>(root, 'fly-cancel-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    boundHandlers?.onCancel();
  });

  getById<HTMLButtonElement>(root, 'recv-done-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    boundHandlers?.onCancel();
  });

  /* ---------- SVG Touch / Pointer Controls (link, confirm, fly, recv, fail) ---------- */
  let phoneDown: PhoneDownState | null = null;
  let flyDrag: FlyDragState | null = null;

  function toSvgPoint(e: PointerEvent): { x: number; y: number } {
    const r = svgEl.getBoundingClientRect();
    const s = r.width / 360 || 1;
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }

  function spawnTapMark(p: { x: number; y: number }): void {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('class', 'f-onv');
    c.setAttribute('cx', p.x.toFixed(1));
    c.setAttribute('cy', p.y.toFixed(1));
    c.setAttribute('r', '8');
    svgEl.appendChild(c);
    if (prefersReducedMotion()) {
      setTimeout(() => c.remove(), 200);
      return;
    }
    let t = 0;
    addTicker((dt) => {
      t += dt;
      c.setAttribute('r', (8 + 28 * (1 - Math.exp(-t * 14))).toFixed(1));
      c.setAttribute('opacity', (0.35 * Math.exp(-t * 7)).toFixed(3));
      if (t > 0.7) {
        c.remove();
        return false;
      }
    });
  }

  function inRect(p: { x: number; y: number }, x: number, y: number, w: number, h: number): boolean {
    return p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  }

  phoneEl.addEventListener('pointerdown', (e) => {
    if (busy || curStep === 'home' || curStep === 'edit') {
      return;
    }
    const targetEl = e.target instanceof Element ? e.target : null;
    if (targetEl?.closest('button, .recv-card, .cf-card')) {
      return;
    }
    const p = toSvgPoint(e);
    spawnTapMark(p);
    phoneDown = { step: curStep };

    if (curStep === 'fly') {
      if ((F.ph === 'idle' || F.ph === 'back') && Math.hypot(p.x - 180, p.y - F.y) < 120) {
        flyDrag = { off: F.y - p.y, yPrev: p.y, tPrev: performance.now(), v: 0 };
        F.ph = 'drag';
        F.vy = 0;
        try {
          phoneEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    } else if (curStep === 'confirm') {
      if (inRect(p, 32, 360, 140, 50)) {
        yesP.go(0.92);
      } else if (inRect(p, 188, 360, 140, 50)) {
        noP.go(0.92);
      }
    }
  });

  phoneEl.addEventListener('pointermove', (e) => {
    if (flyDrag) {
      const qf = toSvgPoint(e);
      const nf = performance.now();
      const dtf = Math.max(1, nf - flyDrag.tPrev) / 1000;
      flyDrag.v = flyDrag.v * 0.6 + ((qf.y - flyDrag.yPrev) / dtf) * 0.4;
      flyDrag.yPrev = qf.y;
      flyDrag.tPrev = nf;
      F.y = clamp(qf.y + flyDrag.off, -100, 780);
      F.vy = 0;
      applyFly();
      return;
    }
    if (phoneDown && phoneDown.step === 'recv') {
      const q2 = toSvgPoint(e);
      if (phoneDown.px === undefined || phoneDown.py === undefined) {
        phoneDown.px = q2.x;
        phoneDown.py = q2.y;
        phoneDown.mv = 0;
      }
      const ddx = q2.x - phoneDown.px;
      phoneDown.mv = (phoneDown.mv ?? 0) + Math.abs(ddx) + Math.abs(q2.y - phoneDown.py);
      phoneDown.px = q2.x;
      phoneDown.py = q2.y;
      if (Math.abs(ddx) > 0.4) {
        stirLiquid(ddx * 40);
      }
    }
  });

  function handlePhoneRelease(e: PointerEvent, cancel: boolean): void {
    if (!phoneDown) {
      return;
    }
    const p = toSvgPoint(e);
    const step = phoneDown.step;
    yesP.go(1);
    noP.go(1);

    if (flyDrag) {
      const f0 = flyDrag;
      flyDrag = null;
      phoneDown = null;
      const vf = clamp(f0.v, -2600, 1200);
      if (!cancel && (vf < -450 || F.y < 430)) {
        F.ph = 'launch';
        F.tl = F.t - 0.25;
        F.vy = Math.min(vf, -650);
      } else {
        F.ph = 'back';
        F.vy = vf * 0.5;
      }
      return;
    }

    phoneDown = null;
    if (cancel || curStep !== step || busy) {
      return;
    }

    if (step === 'confirm') {
      if (inRect(p, 32, 360, 140, 50)) {
        playClickTick(1300);
        const fromDomeReceive = activeTransfer?.origin === 'dome';
        setTimeout(() => {
          if (curStep !== 'confirm') {
            return;
          }
          if (fromDomeReceive) {
            transitionToStep('waitRecv');
            void boundHandlers?.onConfirmSend?.();
          } else {
            // 通常カード・＋カード（空送信）ともに「i」を上へはじく発射画面（fly）へ進む
            transitionToStep('fly');
          }
        }, 200);
      } else if (inRect(p, 188, 360, 140, 50)) {
        playClickTick(700);
        setTimeout(() => {
          boundHandlers?.onCancel();
        }, 180);
      }
      return;
    }

    if (step === 'link' || step === 'waitSend') {
      if (!matchedSession && Math.hypot(p.x - 180, p.y - 380) < 120) {
        startManualSearch();
      }
      return;
    }

    if (step === 'waitRecv') {
      if (pendingRecvReveal) {
        pendingRecvReveal = false;
        transitionToStep('recv');
        return;
      }
      if (
        !matchedSession &&
        (Math.hypot(p.x - 180, p.y - 380) < 130 || Math.hypot(p.x - 180, p.y - FLOOR) < 130)
      ) {
        startManualSearch();
      }
      return;
    }

    if (step === 'fail') {
      boundHandlers?.onCancel();
    }
  }

  phoneEl.addEventListener('pointerup', (e) => handlePhoneRelease(e, false));
  phoneEl.addEventListener('pointercancel', (e) => handlePhoneRelease(e, true));

  // Keyboard convenience on desktop
  window.addEventListener('keydown', (e) => {
    if (!isHomeInteractive()) {
      return;
    }
    if (e.key === 'ArrowLeft') {
      posSp.on = true;
      posSp.x = currentPos;
      posSp.v = 0;
      posSp.go(Math.round(currentPos) + 1);
    } else if (e.key === 'ArrowRight') {
      posSp.on = true;
      posSp.x = currentPos;
      posSp.v = 0;
      posSp.go(Math.round(currentPos) - 1);
    } else if (e.key === 'ArrowUp') {
      beginPull();
      commitPull(0);
    }
  });

  mounted = true;
  fitStage();
  window.addEventListener('resize', fitStage);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(fitStage).observe(phoneEl);
  }
  applyThemeMode();
  applyWait();
  rebuildModesData(false);
  renderHistoryMenu();
  resetHome(false);
}

/* ==========================================================================
   UiModule Contract Implementation
   ========================================================================== */

export function bindHandlers(handlers: UiHandlers): void {
  boundHandlers = handlers;
}

export function showHome(): void {
  mountUi();
  if (!mounted) {
    return;
  }
  closeEditorAfterSave = false;
  transitionToStep('home');
}

export function showRoleSelect(): void {
  showHome();
}

export function showItemPicker(items: ContactItem[], templates: Template[]): void {
  currentItems = items.map((i) => ({ ...i }));
  currentTemplates = templates.map((t) => ({ ...t, itemIds: [...t.itemIds] }));
  mountUi();
  if (!mounted) {
    return;
  }
  rebuildModesData(true);
  if (curStep !== 'home') {
    transitionToStep('home');
  }
}

export function showReadyToExchange(): void {
  mountUi();
  if (!mounted) {
    return;
  }
  if (curStep !== 'link' && curStep !== 'waitSend') {
    transitionToStep('link');
  } else {
    updateWaitOverlay();
  }
}

export function showReadyToSend(): void {
  showReadyToExchange();
}

export function showWaitingReceive(): void {
  mountUi();
  if (!mounted) {
    return;
  }
  // ＋カード上引き（空送信）から来た場合は link/waitSend のまま維持する
  if (activeTransfer?.origin === 'pull' && (curStep === 'link' || curStep === 'waitSend')) {
    updateWaitOverlay();
    return;
  }
  if (curStep !== 'waitRecv') {
    transitionToStep('waitRecv');
  } else {
    updateWaitOverlay();
  }
}

export function showMatchConfirm(session: Session): void {
  mountUi();
  if (!mounted) {
    return;
  }
  vibratePattern([35, 30, 60]);
  matchedSession = session;
  transitionToStep('ok');
}

export function showEditor(items: ContactItem[], templates: Template[]): void {
  currentItems = items.map((i) => ({ ...i }));
  currentTemplates = templates.map((t) => ({ ...t, itemIds: [...t.itemIds] }));
  mountUi();
  if (!mounted) {
    return;
  }
  rebuildModesData(true);
  if (closeEditorAfterSave) {
    closeEditorAfterSave = false;
    showPhoneToast('保存しました', 2000);
    transitionToStep('home');
    return;
  }
  if (curStep !== 'edit') {
    openEdit({ modeIndex: currentModeIndex, itemIndex: selIdx() });
  } else if (edPkgEl.classList.contains('on')) {
    renderPkgChecklist();
  }
}

export function playSendAnimation(): void {
  vibratePattern([45, 30, 80]);
  if (curStep !== 'recv' && curStep !== 'fly') {
    showPhoneToast('連絡先を送信しました！', 2600);
  }
}

export function playReceiveAnimation(): void {
  vibratePattern([45, 30, 80]);
}

export function showReceivedLinks(links: SafeLink[]): void {
  currentReceivedLinks = links.map((l) => ({ ...l }));
  mountUi();
  if (!mounted) {
    return;
  }
  if (deferredHueTimer !== null) {
    clearTimeout(deferredHueTimer);
    deferredHueTimer = null;
  }
  // 相手から届いたカードの色を液体(#lg)と落下「！」(#gg)へ反映する
  phoneEl.removeAttribute('data-empty');
  const firstHue = links[0] ? domHue(links[0].value, HH >= 0 ? HH : 215) : HH >= 0 ? HH : 215;
  const secondHue = links[1] ? domHue(links[1].value, (firstHue + 45) % 360) : firstHue;
  setHue(firstHue);
  phoneEl.style.setProperty('--sel-a', 'var(--sel)');
  phoneEl.style.setProperty(
    '--sel-b',
    links.length > 1 ? `hsl(${secondHue} 72% var(--ringL))` : 'var(--sel)',
  );

  if (prefersReducedMotion()) {
    pendingRecvReveal = false;
    transitionToStep('recv');
    return;
  }
  // 送られたカード色の「！」が上から落ちてバウンド着地 → 液体がせり上がり「！」が空になる演出を連続再生
  pendingRecvReveal = true;
  transitionToStep('waitRecv');
}

export function confirmOpenLink(link: SafeLink): boolean {
  if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
    return window.confirm(
      `${link.label}\nドメイン: ${link.domain}\n(${link.value})\n\nこの外部リンクを開きますか？`,
    );
  }
  return true;
}

export function showHistory(records: ReceivedRecord[]): void {
  currentHistory = records.slice();
  mountUi();
  if (!mounted) {
    return;
  }
  renderHistoryMenu();
  if (!menuOpen && curStep === 'home') {
    setMenu(true, undefined, false);
  }
}

export function showError(error: ErrorCode): void {
  mountUi();
  if (!mounted) {
    return;
  }
  closeEditorAfterSave = false;
  const msg = ERROR_MESSAGES[error];
  if (curStep === 'edit') {
    showEditError(msg);
    return;
  }
  if (error === 'PERMISSION_DENIED') {
    showPhoneToast(msg, 3800);
    return;
  }
  if (curStep === 'home') {
    showPhoneToast(msg, 3500);
    return;
  }
  transitionToStep('fail', msg);
}

export const uiBeta: UiModule = {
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
```

## File: `frontend/src/ui.stub.ts` (441 lines)

```typescript
/**
 * @fileoverview フロントエンド班の代わりとなる動作確認用ハリボテ UI。
 *
 * 【責務】
 * - 設計書にある全 `ui` メソッドを実装し、呼び出しログをコンソールへ出力する
 * - PC ブラウザ上で画面状態と各ハンドラ（役割選択・項目選択・擬似接触発火・リンク開く・
 *   キャンセル・編集・履歴表示）を操作テストできる簡易 HTML を `#app` に描画する
 *
 * 【疎結合ルール（厳守）】
 * - `app.ts` を絶対に import しないこと。
 * - 操作ハンドラは `bindHandlers(handlers)` 経由で受け取ったものだけを呼び出す。
 */

import type {
  ContactItem,
  ErrorCode,
  ReceivedRecord,
  SafeLink,
  Template,
} from '../../backend/shared/types';
import type { UiHandlers, UiModule } from '../../backend/client/src/contracts';

type ScreenName =
  | 'home'
  | 'roleSelect'
  | 'itemPicker'
  | 'readyToExchange'
  | 'readyToSend'
  | 'waitingReceive'
  | 'receivedLinks'
  | 'editor'
  | 'history';

let boundHandlers: UiHandlers | null = null;
let debugTapTrigger: (() => boolean) | null = null;

let currentScreen: ScreenName = 'home';
let currentItems: ContactItem[] = [];
let currentTemplates: Template[] = [];
let currentReceivedLinks: SafeLink[] = [];
let currentHistory: ReceivedRecord[] = [];
let lastNotice: string | null = null;
let lastError: ErrorCode | null = null;

/**
 * `main.ts` からデバッグ用の擬似接触発火関数を差し込むための補助フック。
 * （`ui.stub.ts` 自体は `sensor.stub.ts` や `app.ts` を import しない）
 */
export function bindDebugTapTrigger(trigger: () => boolean): void {
  debugTapTrigger = trigger;
}

function getRoot(): HTMLElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  return document.getElementById('app');
}

function createButton(
  label: string,
  onClick: () => void,
  variant: 'default' | 'primary' | 'danger' = 'default',
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (variant !== 'default') {
    button.className = variant;
  }
  button.addEventListener('click', onClick);
  return button;
}

function render(): void {
  const root = getRoot();
  if (!root) {
    return;
  }
  root.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'card';
  const title = document.createElement('h1');
  title.style.margin = '0 0 8px 0';
  title.style.fontSize = '20px';
  title.textContent = 'β-test — Backend Stub UI';
  const screenBadge = document.createElement('div');
  screenBadge.textContent = `現在の画面状態: ${currentScreen}`;
  header.append(title, screenBadge);
  root.appendChild(header);

  if (lastNotice) {
    const noticeEl = document.createElement('div');
    noticeEl.className = 'status-bar';
    noticeEl.textContent = lastNotice;
    root.appendChild(noticeEl);
  }

  if (lastError) {
    const errorEl = document.createElement('div');
    errorEl.className = 'error-bar';
    errorEl.textContent = `エラー発生: ${lastError}`;
    root.appendChild(errorEl);
  }

  const card = document.createElement('div');
  card.className = 'card';
  root.appendChild(card);

  const handlers = boundHandlers;
  if (!handlers) {
    card.textContent = 'handlers が未バインドです（bindHandlers 未実行）';
    return;
  }

  switch (currentScreen) {
    case 'home': {
      const heading = document.createElement('h2');
      heading.textContent = 'ホーム画面';
      const row = document.createElement('div');
      row.className = 'row';
      row.append(
        createButton('端末を探す (onFindDevice)', () => handlers.onFindDevice(), 'primary'),
        createButton('連絡先を編集 (onOpenEditor)', () => handlers.onOpenEditor()),
        createButton('履歴を見る (onOpenHistory)', () => handlers.onOpenHistory()),
      );
      card.append(heading, row);
      break;
    }

    case 'roleSelect': {
      const heading = document.createElement('h2');
      heading.textContent = '役割選択';
      const row = document.createElement('div');
      row.className = 'row';
      row.append(
        createButton('相互交換 (exchange)', () => void handlers.onSelectRole('exchange'), 'primary'),
        createButton('送信側 (sender)', () => void handlers.onSelectRole('sender')),
        createButton('受信側 (receiver)', () => void handlers.onSelectRole('receiver')),
        createButton('キャンセル (onCancel)', () => handlers.onCancel(), 'danger'),
      );
      card.append(heading, row);
      break;
    }

    case 'itemPicker': {
      const heading = document.createElement('h2');
      heading.textContent = '送る項目を選択（マッチング前）';
      const selectedIds = new Set(currentItems.map((item) => item.id));

      const list = document.createElement('ul');
      for (const item of currentItems) {
        const li = document.createElement('li');
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = true;
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) {
            selectedIds.add(item.id);
          } else {
            selectedIds.delete(item.id);
          }
        });
        label.append(checkbox, ` [${item.type}] ${item.label} (${item.value})`);
        li.appendChild(label);
        list.appendChild(li);
      }

      const row = document.createElement('div');
      row.className = 'row';
      row.append(
        createButton(
          '選択して送信待機へ (onSelectItems)',
          () => void handlers.onSelectItems(Array.from(selectedIds)),
          'primary',
        ),
        createButton('キャンセル (onCancel)', () => handlers.onCancel(), 'danger'),
      );
      card.append(heading, list, row);
      break;
    }

    case 'readyToExchange':
    case 'readyToSend':
    case 'waitingReceive': {
      const heading = document.createElement('h2');
      heading.textContent =
        currentScreen === 'readyToExchange'
          ? '相互交換待機中（端末を接触させてください）'
          : currentScreen === 'readyToSend'
            ? '送信待機中（端末を接触させてください）'
            : '受信待機中（端末を接触させてください）';
      const note = document.createElement('p');
      note.textContent =
        'PC テストでは「擬似接触を発火」ボタンを押すと sensor.stub の onTap が発火します。';
      const row = document.createElement('div');
      row.className = 'row';
      row.append(
        createButton('センサー許可テスト (onRequestSensorPermission)', () => {
          void handlers.onRequestSensorPermission().then((granted) => {
            lastNotice = `センサー許可結果: ${granted ? '許可' : '拒否'}`;
            render();
          });
        }),
        createButton(
          '擬似接触を発火 (triggerDummyTap)',
          () => {
            if (!debugTapTrigger) {
              lastNotice = 'debugTapTrigger が未設定です';
              render();
              return;
            }
            const fired = debugTapTrigger();
            if (!fired) {
              lastNotice = '接触監視が停止中のため発火できませんでした';
              render();
            }
          },
          'primary',
        ),
        createButton('キャンセル (onCancel)', () => handlers.onCancel(), 'danger'),
      );
      card.append(heading, note, row);
      break;
    }

    case 'receivedLinks': {
      const heading = document.createElement('h2');
      heading.textContent = '受信した連絡先リンク';
      const list = document.createElement('ul');
      for (const link of currentReceivedLinks) {
        const li = document.createElement('li');
        li.textContent = `[${link.type}] ${link.label} (${link.domain}) `;
        li.appendChild(
          createButton('開く (onOpenLink)', () => handlers.onOpenLink(link), 'primary'),
        );
        list.appendChild(li);
      }
      const row = document.createElement('div');
      row.className = 'row';
      row.append(createButton('ホームへ戻る (onCancel)', () => handlers.onCancel()));
      card.append(heading, list, row);
      break;
    }

    case 'editor': {
      const heading = document.createElement('h2');
      heading.textContent = `連絡先編集 (登録数: ${currentItems.length} / テンプレ数: ${currentTemplates.length})`;

      const list = document.createElement('ul');
      for (const item of currentItems) {
        const li = document.createElement('li');
        li.textContent = `[${item.type}] ${item.label}: ${item.value} `;
        li.appendChild(
          createButton('削除 (onDeleteItem)', () => handlers.onDeleteItem(item.id), 'danger'),
        );
        list.appendChild(li);
      }

      const formRow = document.createElement('div');
      formRow.className = 'row';
      const typeSelect = document.createElement('select');
      for (const t of ['sns', 'url', 'phone', 'email'] as const) {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = t;
        typeSelect.appendChild(opt);
      }
      const labelInput = document.createElement('input');
      labelInput.placeholder = 'ラベル (例: GitHub)';
      labelInput.value = 'GitHub';
      const valueInput = document.createElement('input');
      valueInput.placeholder = 'URL / 連絡先';
      valueInput.value = 'https://github.com/example';

      const saveBtn = createButton(
        '追加保存 (onSaveItem)',
        () => {
          handlers.onSaveItem({
            type: typeSelect.value as ContactItem['type'],
            label: labelInput.value,
            value: valueInput.value,
          });
        },
        'primary',
      );
      formRow.append(typeSelect, labelInput, valueInput, saveBtn);

      const navRow = document.createElement('div');
      navRow.className = 'row';
      navRow.append(createButton('ホームへ戻る (onCancel)', () => handlers.onCancel()));

      card.append(heading, list, formRow, navRow);
      break;
    }

    case 'history': {
      const heading = document.createElement('h2');
      heading.textContent = `受信履歴 (${currentHistory.length} 件)`;

      if (currentHistory.length === 0) {
        const empty = document.createElement('p');
        empty.textContent = '履歴はまだありません（store.stub.ts は空配列を返します）。';
        card.append(heading, empty);
      } else {
        const list = document.createElement('ul');
        for (const record of currentHistory) {
          const li = document.createElement('li');
          li.textContent = `${record.receivedAt} — ${record.links.length} 件のリンク`;
          list.appendChild(li);
        }
        card.append(heading, list);
      }

      const row = document.createElement('div');
      row.className = 'row';
      row.append(createButton('ホームへ戻る (onCancel)', () => handlers.onCancel()));
      card.appendChild(row);
      break;
    }
  }
}

export function bindHandlers(handlers: UiHandlers): void {
  console.log('[ui.stub] bindHandlers', Object.keys(handlers));
  boundHandlers = handlers;
}

export function showHome(): void {
  console.log('[ui.stub] showHome');
  currentScreen = 'home';
  lastError = null;
  render();
}

export function showRoleSelect(): void {
  console.log('[ui.stub] showRoleSelect');
  currentScreen = 'roleSelect';
  lastError = null;
  render();
}

export function showReadyToExchange(): void {
  console.log('[ui.stub] showReadyToExchange');
  currentScreen = 'readyToExchange';
  lastError = null;
  render();
}

export function showReadyToSend(): void {
  console.log('[ui.stub] showReadyToSend');
  currentScreen = 'readyToSend';
  lastError = null;
  render();
}

export function showWaitingReceive(): void {
  console.log('[ui.stub] showWaitingReceive');
  currentScreen = 'waitingReceive';
  lastError = null;
  render();
}

export function showEditor(items: ContactItem[], templates: Template[]): void {
  console.log('[ui.stub] showEditor', { items, templates });
  currentScreen = 'editor';
  currentItems = items;
  currentTemplates = templates;
  lastError = null;
  render();
}

export function showItemPicker(items: ContactItem[], templates: Template[]): void {
  console.log('[ui.stub] showItemPicker', { items, templates });
  currentScreen = 'itemPicker';
  currentItems = items;
  currentTemplates = templates;
  lastError = null;
  render();
}

export function playSendAnimation(): void {
  console.log('[ui.stub] playSendAnimation');
  lastNotice = '送信演出を再生しました（playSendAnimation）';
  render();
}

export function playReceiveAnimation(): void {
  console.log('[ui.stub] playReceiveAnimation');
  lastNotice = '受信演出を再生しました（playReceiveAnimation）';
  render();
}

export function showReceivedLinks(links: SafeLink[]): void {
  console.log('[ui.stub] showReceivedLinks', { links });
  currentScreen = 'receivedLinks';
  currentReceivedLinks = links;
  lastError = null;
  render();
}

export function confirmOpenLink(link: SafeLink): boolean {
  console.log('[ui.stub] confirmOpenLink', { link });
  if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
    return window.confirm(`${link.label} (${link.domain}) を開きますか？`);
  }
  return true;
}

export function showHistory(records: ReceivedRecord[]): void {
  console.log('[ui.stub] showHistory', { records });
  currentScreen = 'history';
  currentHistory = records;
  lastError = null;
  render();
}

export function showError(error: ErrorCode): void {
  console.log('[ui.stub] showError', { error });
  lastError = error;
  render();
}

export const uiStub: UiModule = {
  bindHandlers,
  showHome,
  showRoleSelect,
  showReadyToExchange,
  showReadyToSend,
  showWaitingReceive,
  showEditor,
  showItemPicker,
  playSendAnimation,
  playReceiveAnimation,
  showReceivedLinks,
  confirmOpenLink,
  showHistory,
  showError,
};
```

## File: `backend/client/src/app.ts` (456 lines)

```typescript
/**
 * @fileoverview 進行役（オーケストレーター）：画面遷移と各モジュールの呼び出し順序を制御する。
 *
 * 【責務】
 * - `link` / `store` / `sensor` / `net` / `ui` を唯一集約して連携させる
 * - 各モジュール同士が直接依存しないよう、すべてのデータ受け渡しを本モジュール経由で行う
 * - 起動時に `ui.bindHandlers(handlers)` で操作の受け口を登録する
 */

import type {
  ContactItem,
  Role,
  SafeLink,
  Session,
  SharePayload,
  TapEvent,
  Template,
} from '../../shared/types';
import type {
  LinkModule,
  NetModule,
  SaveItemInput,
  SensorModule,
  StoreModule,
  UiHandlers,
  UiModule,
} from './contracts';

export interface AppDependencies {
  link: LinkModule;
  store: StoreModule;
  sensor: SensorModule;
  net: NetModule;
  ui: UiModule;
}

export interface AppController extends UiHandlers {
  startApp: () => void;
  buildPayload: (items: ContactItem[]) => SharePayload;
  handleTap: (event: TapEvent) => Promise<void>;
  handleReceive: (raw: unknown) => void;
}

/**
 * 重複する連絡先項目を除いて送信用の `SharePayload` を生成する。
 */
export function buildPayload(items: ContactItem[]): SharePayload {
  const seen = new Set<string>();
  const uniqueItems: SharePayload['items'] = [];

  for (const item of items) {
    const key = `${item.type}:${item.value.trim()}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    uniqueItems.push({
      type: item.type,
      label: item.label,
      value: item.value,
    });
  }

  return {
    version: 1,
    items: uniqueItems,
  };
}

/**
 * 依存モジュールを受け取り、`AppController` を生成する。
 */
export function createApp(deps: AppDependencies): AppController {
  const { link, store, sensor, net, ui } = deps;

  let pendingRole: Role | null = null;
  let currentRole: Role | null = null;
  let pendingPayload: SharePayload | null = null;
  let activeSession: Session | null = null;
  let isProcessingTap = false;
  let awaitingConfirm = false;
  let bufferedReceiveRaw: unknown = undefined;
  let hasBufferedReceive = false;
  let exchangeSendDone = false;
  let exchangeReceiveDone = false;

  function resetInternalState(): void {
    pendingRole = null;
    currentRole = null;
    pendingPayload = null;
    activeSession = null;
    isProcessingTap = false;
    awaitingConfirm = false;
    bufferedReceiveRaw = undefined;
    hasBufferedReceive = false;
    exchangeSendDone = false;
    exchangeReceiveDone = false;
  }

  function handleDisconnect(): void {
    if (currentRole === null && activeSession === null) {
      return;
    }
    sensor.stopTapDetection();
    resetInternalState();
    ui.showError('DISCONNECTED');
  }

  function onFindDevice(): void {
    ui.showRoleSelect();
  }

  async function onSelectRole(role: Role): Promise<void> {
    if (role === 'exchange' || role === 'sender') {
      pendingRole = role;
      const items = store.listItems();
      const templates = store.listTemplates();
      ui.showItemPicker(items, templates);
      return;
    }

    pendingRole = null;
    currentRole = 'receiver';
    pendingPayload = null;
    const standbyResult = await net.enterStandby('receiver', handleReceive, handleDisconnect);
    if (!standbyResult.ok) {
      resetInternalState();
      ui.showError(standbyResult.error);
      return;
    }

    ui.showWaitingReceive();
    sensor.startTapDetection((event) => {
      void handleTap(event);
    });
  }

  async function onRequestSensorPermission(): Promise<boolean> {
    const granted = await sensor.requestSensorPermission();
    if (!granted) {
      ui.showError('PERMISSION_DENIED');
    }
    return granted;
  }

  async function onSelectItems(itemIds: string[], templateIds?: string[]): Promise<void> {
    // 空配列指定時は「受信のみ（空データ送信）」として receiver ロールで待機登録する
    if (itemIds.length === 0 && (!templateIds || templateIds.length === 0)) {
      await onSelectRole('receiver');
      return;
    }

    const resolvedItems = store.resolveItems(itemIds, templateIds);
    const payload = buildPayload(resolvedItems);
    if (payload.items.length === 0) {
      await onSelectRole('receiver');
      return;
    }

    const targetRole: Role = pendingRole === 'sender' ? 'sender' : 'exchange';
    currentRole = targetRole;
    pendingPayload = payload;
    awaitingConfirm = false;
    bufferedReceiveRaw = undefined;
    hasBufferedReceive = false;
    exchangeSendDone = false;
    exchangeReceiveDone = false;

    const standbyResult = await net.enterStandby(targetRole, handleReceive, handleDisconnect);
    if (!standbyResult.ok) {
      resetInternalState();
      ui.showError(standbyResult.error);
      return;
    }

    if (targetRole === 'exchange') {
      ui.showReadyToExchange();
    } else {
      ui.showReadyToSend();
    }
    sensor.startTapDetection((event) => {
      void handleTap(event);
    });
  }

  function processReceivedPayload(raw: unknown): void {
    sensor.stopTapDetection();

    const effectiveRole = activeSession?.role ?? currentRole;

    const sanitizedResult = link.sanitizePayload(raw);
    if (!sanitizedResult.ok) {
      ui.showError(sanitizedResult.error);
      if (effectiveRole !== 'exchange' || exchangeSendDone) {
        net.leaveStandby();
        resetInternalState();
      } else {
        exchangeReceiveDone = true;
      }
      return;
    }

    const historyResult = store.addHistory(sanitizedResult.data);
    if (!historyResult.ok) {
      ui.showError(historyResult.error);
      if (effectiveRole !== 'exchange' || exchangeSendDone) {
        net.leaveStandby();
        resetInternalState();
      } else {
        exchangeReceiveDone = true;
      }
      return;
    }

    ui.playReceiveAnimation();
    ui.showReceivedLinks(sanitizedResult.data);

    if (effectiveRole === 'exchange' && !exchangeSendDone) {
      // 相互交換：自分の sendPayload 完了を待ってからソケットを閉じる
      exchangeReceiveDone = true;
      return;
    }

    net.leaveStandby();
    resetInternalState();
  }

  async function executeSessionSend(session: Session): Promise<void> {
    if (session.role === 'exchange' || session.role === 'sender') {
      const payloadToSend = pendingPayload;
      if (!payloadToSend) {
        isProcessingTap = false;
        ui.showError('SEND_FAILED');
        return;
      }

      sensor.stopTapDetection();
      if (!exchangeReceiveDone && !hasBufferedReceive) {
        ui.playSendAnimation();
      }

      const sendResult = await net.sendPayload(session, payloadToSend);
      isProcessingTap = false;

      if (!sendResult.ok) {
        ui.showError(sendResult.error);
        if (session.role === 'exchange') {
          net.leaveStandby();
          resetInternalState();
        }
        return;
      }

      if (session.role === 'sender') {
        // 片方向送信完了後は待機状態を片付ける
        net.leaveStandby();
        resetInternalState();
        return;
      }

      // 相互交換：自分の送信完了を記録し、相手からの受信も完了していれば片付ける
      exchangeSendDone = true;
      if (hasBufferedReceive) {
        const raw = bufferedReceiveRaw;
        bufferedReceiveRaw = undefined;
        hasBufferedReceive = false;
        processReceivedPayload(raw);
        return;
      }
      if (exchangeReceiveDone) {
        net.leaveStandby();
        resetInternalState();
      }
      return;
    }

    // 片方向受信側：既に届いているペイロードがあれば即座に反映し、未着なら受信を待つ
    isProcessingTap = false;
    if (hasBufferedReceive) {
      const raw = bufferedReceiveRaw;
      bufferedReceiveRaw = undefined;
      hasBufferedReceive = false;
      processReceivedPayload(raw);
    }
  }

  async function handleTap(event: TapEvent): Promise<void> {
    if (isProcessingTap || awaitingConfirm) {
      return;
    }
    isProcessingTap = true;

    const matchResult = await net.notifyTapAndMatch(event);
    if (!matchResult.ok) {
      isProcessingTap = false;
      ui.showError(matchResult.error);
      return;
    }

    const session = matchResult.data;
    activeSession = session;

    // 確認画面フックを持つ UI では、セッションを維持したままユーザーの確認→送信操作を待つ
    if (ui.showMatchConfirm) {
      sensor.stopTapDetection();
      isProcessingTap = false;
      awaitingConfirm = true;
      ui.showMatchConfirm(session);
      return;
    }

    await executeSessionSend(session);
  }

  async function onConfirmSend(): Promise<void> {
    if (!activeSession || !awaitingConfirm) {
      return;
    }
    awaitingConfirm = false;
    await executeSessionSend(activeSession);
  }

  function handleReceive(raw: unknown): void {
    if (awaitingConfirm) {
      // 確認・発射操作が完了するまで一時保持し、キャンセル時は破棄する
      bufferedReceiveRaw = raw;
      hasBufferedReceive = true;
      return;
    }
    processReceivedPayload(raw);
  }

  function onOpenLink(safeLink: SafeLink): void {
    const confirmed = ui.confirmOpenLink(safeLink);
    if (!confirmed) {
      return;
    }
    if (typeof window !== 'undefined') {
      window.open(safeLink.value, '_blank', 'noopener,noreferrer');
    }
  }

  function onCancel(): void {
    sensor.stopTapDetection();
    net.leaveStandby();
    resetInternalState();
    ui.showHome();
  }

  function onOpenEditor(): void {
    const items = store.listItems();
    const templates = store.listTemplates();
    ui.showEditor(items, templates);
  }

  function onSaveItem(itemInput: SaveItemInput): void {
    const normalizedValue = link.normalizeInput(
      itemInput.type,
      itemInput.service,
      itemInput.value,
    );
    const validated = link.validateLink(normalizedValue);
    if (!validated.ok) {
      ui.showError(validated.error);
      return;
    }

    const item: ContactItem = {
      id: itemInput.id ?? `item-${Date.now()}`,
      type: itemInput.type,
      label: itemInput.label,
      value: normalizedValue,
    };

    const saveResult = store.saveItem(item);
    if (!saveResult.ok) {
      ui.showError(saveResult.error);
      return;
    }

    ui.showEditor(store.listItems(), store.listTemplates());
  }

  function onDeleteItem(itemId: string): void {
    const deleteResult = store.deleteItem(itemId);
    if (!deleteResult.ok) {
      ui.showError(deleteResult.error);
      return;
    }

    ui.showEditor(store.listItems(), store.listTemplates());
  }

  function onOpenHistory(): void {
    const records = store.listHistory();
    ui.showHistory(records);
  }

  function onSaveTemplate(template: Template): void {
    const trimmedName = template.name.trim();
    const validIds = store.resolveItems(template.itemIds).map((item) => item.id);
    if (!trimmedName || validIds.length === 0) {
      ui.showError('INVALID_LINK');
      return;
    }

    const saveResult = store.saveTemplate({
      id: template.id || `preset-${Date.now()}`,
      name: trimmedName,
      itemIds: validIds,
    });
    if (!saveResult.ok) {
      ui.showError(saveResult.error);
      return;
    }
    ui.showEditor(store.listItems(), store.listTemplates());
  }

  function onDeleteTemplate(templateId: string): void {
    const deleteResult = store.deleteTemplate(templateId);
    if (!deleteResult.ok) {
      ui.showError(deleteResult.error);
      return;
    }
    ui.showEditor(store.listItems(), store.listTemplates());
  }

  const handlers: UiHandlers = {
    onFindDevice,
    onSelectRole,
    onRequestSensorPermission,
    onSelectItems,
    onConfirmSend,
    onOpenLink,
    onCancel,
    onOpenEditor,
    onSaveItem,
    onDeleteItem,
    onOpenHistory,
    onSaveTemplate,
    onDeleteTemplate,
  };

  function startApp(): void {
    ui.bindHandlers(handlers);
    ui.showHome();
  }

  return {
    startApp,
    buildPayload,
    handleTap,
    handleReceive,
    ...handlers,
  };
}
```

## File: `backend/client/src/net.ts` (289 lines)

```typescript
/**
 * @fileoverview 待機登録・同時振動マッチング・送受信モジュール（WebSocket 本実装）。
 *
 * 【責務】
 * - `backend/server` の WebSocket サーバー（`/ws`）へ接続し、`ClientWsMessage` / `ServerWsMessage` で通信する
 * - `enterStandby`: WebSocket 接続 → `standby:enter` 送信 → `payload:receive` を `onPayload` へ、
 *   予期せぬ切断を `onClose` へ接続する
 * - `notifyTapAndMatch`: `tap:notify` 送信 → `match:established` を待機（タイムアウト時は `MATCH_TIMEOUT`）
 * - `sendPayload`: `payload:send` 送信 → `transfer:complete` を待機（失敗時は `SEND_FAILED`）
 * - `leaveStandby`: `standby:leave` 送信および接続・タイマーの後始末
 *
 * 【疎結合ルール】
 * - 他モジュール（`link` / `store` / `sensor` / `app` / `ui`）を一切 import しない。
 * - 失敗は throw せず必ず `Result` 型で返す。
 */

import type {
  ClientWsMessage,
  Result,
  Role,
  ServerWsMessage,
  Session,
  SharePayload,
  TapEvent,
} from '../../shared/types';
import type { NetModule } from './contracts';

const CONNECT_TIMEOUT_MS = 5_000;
const MATCH_WAIT_TIMEOUT_MS = 3_500;
const SEND_WAIT_TIMEOUT_MS = 5_000;

interface PendingRequest<T> {
  resolve: (result: Result<T>) => void;
  timer: ReturnType<typeof setTimeout>;
}

let socket: WebSocket | null = null;
const intentionalCloses = new WeakSet<WebSocket>();
let onPayloadHandler: ((raw: unknown) => void) | null = null;
let onCloseHandler: (() => void) | null = null;

let pendingStandby: PendingRequest<void> | null = null;
let pendingMatch: PendingRequest<Session> | null = null;
let pendingTransfer: PendingRequest<void> | null = null;

function resolveWsUrl(): string {
  const configured = import.meta.env?.VITE_WS_URL as string | undefined;
  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

function clearPending<T>(
  ref: PendingRequest<T> | null,
  fallbackResult?: Result<T>,
): null {
  if (ref) {
    clearTimeout(ref.timer);
    if (fallbackResult) {
      ref.resolve(fallbackResult);
    }
  }
  return null;
}

function sendJson(msg: ClientWsMessage): boolean {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return false;
  }
  try {
    socket.send(JSON.stringify(msg));
    return true;
  } catch {
    return false;
  }
}

function cleanupSocket(): void {
  pendingStandby = clearPending(pendingStandby, { ok: false, error: 'DISCONNECTED' });
  pendingMatch = clearPending(pendingMatch, { ok: false, error: 'DISCONNECTED' });
  pendingTransfer = clearPending(pendingTransfer, { ok: false, error: 'SEND_FAILED' });

  const oldSocket = socket;
  socket = null;
  if (oldSocket && oldSocket.readyState <= WebSocket.OPEN) {
    intentionalCloses.add(oldSocket);
    try {
      oldSocket.close();
    } catch {
      // ignore
    }
  }
}

function handleServerMessage(rawText: string): void {
  let msg: ServerWsMessage;
  try {
    msg = JSON.parse(rawText) as ServerWsMessage;
  } catch {
    return;
  }

  switch (msg.type) {
    case 'standby:entered': {
      if (pendingStandby) {
        const req = pendingStandby;
        pendingStandby = null;
        clearTimeout(req.timer);
        req.resolve({ ok: true, data: undefined });
      }
      break;
    }

    case 'match:established': {
      if (pendingMatch) {
        const req = pendingMatch;
        pendingMatch = null;
        clearTimeout(req.timer);
        req.resolve({ ok: true, data: msg.session });
      }
      break;
    }

    case 'payload:receive': {
      onPayloadHandler?.(msg.payload);
      break;
    }

    case 'transfer:complete': {
      if (pendingTransfer) {
        const req = pendingTransfer;
        pendingTransfer = null;
        clearTimeout(req.timer);
        req.resolve({ ok: true, data: undefined });
      }
      break;
    }

    case 'error': {
      if (pendingStandby) {
        const req = pendingStandby;
        pendingStandby = null;
        clearTimeout(req.timer);
        req.resolve({ ok: false, error: msg.error });
      } else if (pendingMatch) {
        const req = pendingMatch;
        pendingMatch = null;
        clearTimeout(req.timer);
        req.resolve({ ok: false, error: msg.error });
      } else if (pendingTransfer) {
        const req = pendingTransfer;
        pendingTransfer = null;
        clearTimeout(req.timer);
        req.resolve({ ok: false, error: msg.error });
      }
      break;
    }
  }
}

export async function enterStandby(
  role: Role,
  onPayload: (raw: unknown) => void,
  onClose: () => void,
): Promise<Result> {
  cleanupSocket();
  onPayloadHandler = onPayload;
  onCloseHandler = onClose;

  let ws: WebSocket;
  try {
    ws = new WebSocket(resolveWsUrl());
  } catch {
    return { ok: false, error: 'DISCONNECTED' };
  }
  socket = ws;

  return new Promise<Result>((resolve) => {
    const timer = setTimeout(() => {
      pendingStandby = null;
      cleanupSocket();
      resolve({ ok: false, error: 'DISCONNECTED' });
    }, CONNECT_TIMEOUT_MS);

    pendingStandby = { resolve, timer };

    ws.addEventListener('open', () => {
      if (!sendJson({ type: 'standby:enter', role })) {
        pendingStandby = clearPending(pendingStandby, { ok: false, error: 'DISCONNECTED' });
      }
    });

    ws.addEventListener('message', (event) => {
      if (socket !== ws) {
        return;
      }
      if (typeof event.data === 'string') {
        handleServerMessage(event.data);
      }
    });

    ws.addEventListener('error', () => {
      if (socket !== ws) {
        return;
      }
      if (pendingStandby) {
        pendingStandby = clearPending(pendingStandby, { ok: false, error: 'DISCONNECTED' });
      }
    });

    ws.addEventListener('close', () => {
      const wasIntentional = intentionalCloses.has(ws);
      intentionalCloses.delete(ws);

      if (socket !== ws) {
        return;
      }
      socket = null;

      pendingStandby = clearPending(pendingStandby, { ok: false, error: 'DISCONNECTED' });
      pendingMatch = clearPending(pendingMatch, { ok: false, error: 'DISCONNECTED' });
      pendingTransfer = clearPending(pendingTransfer, { ok: false, error: 'SEND_FAILED' });

      if (!wasIntentional) {
        onCloseHandler?.();
      }
    });
  });
}

export async function notifyTapAndMatch(event: TapEvent): Promise<Result<Session>> {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return { ok: false, error: 'DISCONNECTED' };
  }

  pendingMatch = clearPending(pendingMatch, { ok: false, error: 'MATCH_TIMEOUT' });

  return new Promise<Result<Session>>((resolve) => {
    const timer = setTimeout(() => {
      pendingMatch = null;
      resolve({ ok: false, error: 'MATCH_TIMEOUT' });
    }, MATCH_WAIT_TIMEOUT_MS);

    pendingMatch = { resolve, timer };

    if (!sendJson({ type: 'tap:notify', event })) {
      pendingMatch = clearPending(pendingMatch, { ok: false, error: 'DISCONNECTED' });
    }
  });
}

export async function sendPayload(session: Session, payload: SharePayload): Promise<Result> {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return { ok: false, error: 'SEND_FAILED' };
  }

  pendingTransfer = clearPending(pendingTransfer, { ok: false, error: 'SEND_FAILED' });

  return new Promise<Result>((resolve) => {
    const timer = setTimeout(() => {
      pendingTransfer = null;
      resolve({ ok: false, error: 'SEND_FAILED' });
    }, SEND_WAIT_TIMEOUT_MS);

    pendingTransfer = { resolve, timer };

    if (!sendJson({ type: 'payload:send', sessionId: session.sessionId, payload })) {
      pendingTransfer = clearPending(pendingTransfer, { ok: false, error: 'SEND_FAILED' });
    }
  });
}

export function leaveStandby(): void {
  if (socket && socket.readyState === WebSocket.OPEN) {
    sendJson({ type: 'standby:leave' });
  }
  onPayloadHandler = null;
  onCloseHandler = null;
  cleanupSocket();
}

export const netReal: Partial<NetModule> = {
  enterStandby,
  notifyTapAndMatch,
  sendPayload,
  leaveStandby,
};
```

## File: `backend/client/src/sensor.ts` (187 lines)

```typescript
/**
 * @fileoverview 加速度センサー接触検知モジュールの本実装。
 *
 * 【責務】
 * - `requestSensorPermission`: iOS Safari（`DeviceMotionEvent.requestPermission()`）対応。
 *   送信側・受信側の両方で待機画面から呼び出される。拒否時は `false` を返す。
 * - `startTapDetection`: `devicemotion` リスナーを登録し、衝撃閾値＋クールダウン判定で
 *   `TapEvent({ timestamp, geo? })` を発火する。
 * - `stopTapDetection`: リスナーを確実に解除し二重発火を防ぐ。
 * - `triggerManualTap`: PC ブラウザや HTTP 環境でも本物の WebSocket 照合を試せる手動タップ補助。
 *
 * 【疎結合ルール】
 * - 他モジュール（`link` / `store` / `net` / `app` / `ui`）を一切 import しない。
 */

import type { TapEvent } from '../../shared/types';
import type { SensorModule } from './contracts';

// ============================================================================
// 【センサー感度の調整メモ】
// - 端末を軽く当てても反応しにくい場合（特に iPad など重い端末）は、
//   下の `LINEAR_ACCEL_THRESHOLD` と `GRAVITY_DELTA_THRESHOLD` の数値を下げてください。
//   （目安：標準スマホ=8〜11 / 軽めのコツン・iPad対応=5〜7 / 誤爆が多い場合は上げる）
// - `LINEAR_ACCEL_THRESHOLD`: 重力除去済み加速度（`e.acceleration`）が取れる端末で優先使用
// - `GRAVITY_DELTA_THRESHOLD`: 重力込み加速度（`e.accelerationIncludingGravity`）の差分判定
// - `TAP_COOLDOWN_MS`: 1回のコツンで二重送信しないための待ち時間（ミリ秒）
// ============================================================================

/**
 * 物理的な加速度センサー（コツン）による自動発火を有効にするフラグ。
 * 現在は「！」同時タップのみでマッチングするため false にしている。
 * 物理コツン検知を復活させたい場合は true に戻すだけでそのまま動作する。
 */
const ENABLE_MOTION_BUMP_DETECTION = false;

/** 線形加速度（重力除去済み）の接触検知閾値（m/s²） */
const LINEAR_ACCEL_THRESHOLD = 11;
/** 重力込み加速度の差分（ハイパス）接触検知閾値（m/s²） */
const GRAVITY_DELTA_THRESHOLD = 13;
/** 連続発火を防ぐクールダウン時間（ミリ秒） */
const TAP_COOLDOWN_MS = 700;

interface DeviceMotionEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

let activeCallback: ((event: TapEvent) => void) | null = null;
let motionListener: ((event: DeviceMotionEvent) => void) | null = null;
let lastTapAtMs = 0;
let prevGravityVec: { x: number; y: number; z: number } | null = null;
let cachedGeo: TapEvent['geo'] | undefined;

function refreshGeoNonBlocking(): void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return;
  }
  try {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        cachedGeo = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
      },
      () => {
        // 位置情報未許可・失敗時は無音で IP ベース近接判定へフォールバックする
      },
      { enableHighAccuracy: false, timeout: 3000, maximumAge: 30_000 },
    );
  } catch {
    // 非対応環境では無視
  }
}

function buildTapEvent(): TapEvent {
  return cachedGeo
    ? { timestamp: Date.now(), geo: { ...cachedGeo } }
    : { timestamp: Date.now() };
}

function emitTapIfReady(): boolean {
  if (!activeCallback) {
    return false;
  }
  const now = Date.now();
  if (now - lastTapAtMs < TAP_COOLDOWN_MS) {
    return false;
  }
  lastTapAtMs = now;
  const cb = activeCallback;
  cb(buildTapEvent());
  return true;
}

export async function requestSensorPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof DeviceMotionEvent === 'undefined') {
    return true;
  }

  const dme = DeviceMotionEvent as unknown as DeviceMotionEventWithPermission;
  if (typeof dme.requestPermission === 'function') {
    try {
      const state = await dme.requestPermission();
      return state === 'granted';
    } catch {
      return false;
    }
  }

  // Android Chrome / PC ブラウザ等は明示的パーミッション不要
  return true;
}

export function startTapDetection(onTap: (event: TapEvent) => void): void {
  stopTapDetection();
  activeCallback = onTap;
  prevGravityVec = null;
  refreshGeoNonBlocking();

  if (typeof window === 'undefined' || !ENABLE_MOTION_BUMP_DETECTION) {
    return;
  }

  motionListener = (e: DeviceMotionEvent) => {
    const linear = e.acceleration;
    if (
      linear &&
      typeof linear.x === 'number' &&
      typeof linear.y === 'number' &&
      typeof linear.z === 'number'
    ) {
      const mag = Math.hypot(linear.x, linear.y, linear.z);
      if (mag >= LINEAR_ACCEL_THRESHOLD) {
        emitTapIfReady();
        return;
      }
    }

    const withG = e.accelerationIncludingGravity;
    if (
      withG &&
      typeof withG.x === 'number' &&
      typeof withG.y === 'number' &&
      typeof withG.z === 'number'
    ) {
      if (prevGravityVec) {
        const delta = Math.hypot(
          withG.x - prevGravityVec.x,
          withG.y - prevGravityVec.y,
          withG.z - prevGravityVec.z,
        );
        if (delta >= GRAVITY_DELTA_THRESHOLD) {
          emitTapIfReady();
        }
      }
      prevGravityVec = { x: withG.x, y: withG.y, z: withG.z };
    }
  };

  window.addEventListener('devicemotion', motionListener, { passive: true });
}

export function stopTapDetection(): void {
  if (typeof window !== 'undefined' && motionListener) {
    window.removeEventListener('devicemotion', motionListener);
  }
  motionListener = null;
  activeCallback = null;
  prevGravityVec = null;
}

/**
 * PC ブラウザや加速度センサー未対応環境でのβテスト用：手動で接触イベントを発火する。
 */
export function triggerManualTap(): boolean {
  if (!activeCallback) {
    return false;
  }
  lastTapAtMs = 0;
  return emitTapIfReady();
}

export const sensorReal: Partial<SensorModule> = {
  requestSensorPermission,
  startTapDetection,
  stopTapDetection,
};
```

## File: `backend/client/src/store.ts` (211 lines)

```typescript
/**
 * @fileoverview 端末内保存モジュール（`localStorage`）の本実装。
 *
 * 【責務】
 * - 自分の連絡先項目（`ContactItem[]`）、受信履歴（`ReceivedRecord[]`）、
 *   テンプレート（`Template[]`）をブラウザの `localStorage` に保存・読込する
 * - 履歴削除機能を持たないため、`addHistory` は最大 50 件まで保持し、超過分は古い順に自動削除する
 *
 * 【疎結合ルール】
 * - 他モジュール（`link` / `sensor` / `net` / `app` / `ui`）を一切 import しない。
 * - 失敗は throw せず必ず `{ ok: false, error: 'STORAGE_FAILED' }` で返す。
 */

import type { ContactItem, ReceivedRecord, Result, SafeLink, Template } from '../../shared/types';
import type { StoreModule } from './contracts';

const ITEMS_KEY = 'beta_test:items:v1';
const HISTORY_KEY = 'beta_test:history:v1';
const TEMPLATES_KEY = 'beta_test:templates:v1';
const MAX_HISTORY_RECORDS = 50;

const INITIAL_SAMPLE_ITEMS: ContactItem[] = [
  {
    id: 'default-x',
    type: 'sns',
    label: 'X (サンプル)',
    value: 'https://x.com/example',
  },
  {
    id: 'default-web',
    type: 'url',
    label: 'ポートフォリオ (サンプル)',
    value: 'https://example.com',
  },
];

function readJson<T>(key: string, fallback: T): { ok: true; data: T } | { ok: false } {
  try {
    if (typeof localStorage === 'undefined') {
      return { ok: true, data: fallback };
    }
    const raw = localStorage.getItem(key);
    if (raw === null) {
      return { ok: true, data: fallback };
    }
    return { ok: true, data: JSON.parse(raw) as T };
  } catch {
    return { ok: false };
  }
}

function writeJson<T>(key: string, value: T): boolean {
  try {
    if (typeof localStorage === 'undefined') {
      return false;
    }
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function ensureInitialItems(): ContactItem[] {
  try {
    if (typeof localStorage === 'undefined') {
      return INITIAL_SAMPLE_ITEMS.map((item) => ({ ...item }));
    }
    const raw = localStorage.getItem(ITEMS_KEY);
    if (raw === null) {
      writeJson(ITEMS_KEY, INITIAL_SAMPLE_ITEMS);
      return INITIAL_SAMPLE_ITEMS.map((item) => ({ ...item }));
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ContactItem[]) : [];
  } catch {
    return [];
  }
}

export function listItems(): ContactItem[] {
  return ensureInitialItems().map((item) => ({ ...item }));
}

export function listTemplates(): Template[] {
  const res = readJson<Template[]>(TEMPLATES_KEY, []);
  if (!res.ok || !Array.isArray(res.data)) {
    return [];
  }
  return res.data.map((tpl) => ({ ...tpl, itemIds: [...tpl.itemIds] }));
}

export function resolveItems(itemIds: string[], templateIds?: string[]): ContactItem[] {
  const allItems = listItems();
  const byId = new Map(allItems.map((item) => [item.id, item]));
  const selectedIds = new Set<string>(itemIds);

  if (templateIds && templateIds.length > 0) {
    const templates = listTemplates();
    const tplIdSet = new Set(templateIds);
    for (const tpl of templates) {
      if (!tplIdSet.has(tpl.id)) {
        continue;
      }
      for (const id of tpl.itemIds) {
        selectedIds.add(id);
      }
    }
  }

  const resolved: ContactItem[] = [];
  for (const id of selectedIds) {
    const item = byId.get(id);
    if (item) {
      resolved.push({ ...item });
    }
  }
  return resolved;
}

export function saveItem(item: ContactItem): Result<ContactItem> {
  const items = listItems();
  const idx = items.findIndex((existing) => existing.id === item.id);
  const next = idx >= 0 ? items.map((e, i) => (i === idx ? { ...item } : e)) : [...items, { ...item }];

  if (!writeJson(ITEMS_KEY, next)) {
    return { ok: false, error: 'STORAGE_FAILED' };
  }
  return { ok: true, data: { ...item } };
}

export function deleteItem(itemId: string): Result {
  const items = listItems();
  const next = items.filter((item) => item.id !== itemId);
  if (!writeJson(ITEMS_KEY, next)) {
    return { ok: false, error: 'STORAGE_FAILED' };
  }

  // 削除した項目を参照していたプリセット（テンプレート）からも整合性のために除外する
  const templates = listTemplates();
  let changed = false;
  const cleanedTemplates = templates.map((tpl) => {
    const filtered = tpl.itemIds.filter((id) => id !== itemId);
    if (filtered.length !== tpl.itemIds.length) {
      changed = true;
    }
    return { ...tpl, itemIds: filtered };
  });
  if (changed) {
    writeJson(TEMPLATES_KEY, cleanedTemplates);
  }

  return { ok: true, data: undefined };
}

export function listHistory(): ReceivedRecord[] {
  const res = readJson<ReceivedRecord[]>(HISTORY_KEY, []);
  if (!res.ok || !Array.isArray(res.data)) {
    return [];
  }
  return res.data;
}

export function addHistory(links: SafeLink[]): Result<ReceivedRecord> {
  const current = listHistory();
  const record: ReceivedRecord = {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    receivedAt: new Date().toISOString(),
    links: links.map((link) => ({ ...link })),
  };

  // 最大 50 件まで保持し、超過分は古い順に自動削除する
  const next = [record, ...current].slice(0, MAX_HISTORY_RECORDS);
  if (!writeJson(HISTORY_KEY, next)) {
    return { ok: false, error: 'STORAGE_FAILED' };
  }
  return { ok: true, data: record };
}

export function saveTemplate(template: Template): Result<Template> {
  const templates = listTemplates();
  const idx = templates.findIndex((existing) => existing.id === template.id);
  const copy: Template = { ...template, itemIds: [...template.itemIds] };
  const next = idx >= 0 ? templates.map((t, i) => (i === idx ? copy : t)) : [...templates, copy];

  if (!writeJson(TEMPLATES_KEY, next)) {
    return { ok: false, error: 'STORAGE_FAILED' };
  }
  return { ok: true, data: copy };
}

export function deleteTemplate(templateId: string): Result {
  const templates = listTemplates();
  const next = templates.filter((t) => t.id !== templateId);
  if (!writeJson(TEMPLATES_KEY, next)) {
    return { ok: false, error: 'STORAGE_FAILED' };
  }
  return { ok: true, data: undefined };
}

export const storeReal: Partial<StoreModule> = {
  listItems,
  resolveItems,
  saveItem,
  deleteItem,
  addHistory,
  listHistory,
  listTemplates,
  saveTemplate,
  deleteTemplate,
};
```

## File: `backend/client/src/link.ts` (205 lines)

```typescript
/**
 * @fileoverview リンク検査・正規化モジュールの本実装。
 *
 * 【責務】
 * - `validateLink`: `https:` / `tel:` / `mailto:` スキームのみを許可し、ドメインを抽出する
 * - `sanitizePayload`: 受信データ（`unknown`）を厳格に検査し、`SafeLink[]` を生成する
 * - `normalizeInput`: SNS アカウント名・電話番号・メールアドレス・URL の入力補助正規化
 *
 * 【疎結合ルール】
 * - 他モジュール（`store` / `sensor` / `net` / `app` / `ui`）を一切 import しない。
 * - 失敗は throw せず必ず `Result` 型で返す。
 */

import type { ContactItem, Result, SafeLink } from '../../shared/types';
import type { LinkModule } from './contracts';

const ALLOWED_SCHEMES = new Set(['https:', 'tel:', 'mailto:']);
const ALLOWED_ITEM_TYPES = new Set<ContactItem['type']>(['sns', 'phone', 'email', 'url']);
const MAX_URL_LENGTH = 2048;
const MAX_LABEL_LENGTH = 64;
const MAX_ITEMS = 20;

const SNS_BASE_URLS: Record<string, string> = {
  x: 'https://x.com/',
  twitter: 'https://x.com/',
  instagram: 'https://instagram.com/',
  github: 'https://github.com/',
  tiktok: 'https://www.tiktok.com/@',
  youtube: 'https://www.youtube.com/@',
  linkedin: 'https://www.linkedin.com/in/',
  line: 'https://line.me/ti/p/',
};

function hasControlChars(str: string): boolean {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function normalizeInput(
  type: ContactItem['type'],
  service: string | undefined,
  input: string,
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return '';
  }

  if (type === 'phone') {
    if (trimmed.toLowerCase().startsWith('tel:')) {
      return `tel:${trimmed.slice(4).replace(/[\s\-()]/g, '')}`;
    }
    return `tel:${trimmed.replace(/[\s\-()]/g, '')}`;
  }

  if (type === 'email') {
    if (trimmed.toLowerCase().startsWith('mailto:')) {
      return `mailto:${trimmed.slice(7).trim()}`;
    }
    return `mailto:${trimmed}`;
  }

  // 明示的なスキームがある場合はそのまま validateLink へ渡す（http: や javascript: を誤って救済しない）
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return trimmed;
  }

  if (type === 'sns' && service) {
    const base = SNS_BASE_URLS[service.toLowerCase()];
    if (base) {
      const handle = trimmed.replace(/^@+/, '');
      return `${base}${encodeURIComponent(handle)}`;
    }
  }

  if (type === 'url') {
    return `https://${trimmed}`;
  }

  return trimmed;
}

export function validateLink(value: string): Result<string> {
  if (typeof value !== 'string') {
    return { ok: false, error: 'INVALID_LINK' };
  }

  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH || hasControlChars(trimmed)) {
    return { ok: false, error: 'INVALID_LINK' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'INVALID_LINK' };
  }

  const scheme = parsed.protocol.toLowerCase();
  if (!ALLOWED_SCHEMES.has(scheme)) {
    return { ok: false, error: 'INVALID_LINK' };
  }

  if (scheme === 'https:') {
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { ok: false, error: 'INVALID_LINK' };
    }
    return { ok: true, data: parsed.hostname.toLowerCase() };
  }

  if (scheme === 'tel:') {
    const numberPart = trimmed.slice(4);
    if (!/^\+?[0-9]{5,20}$/.test(numberPart)) {
      return { ok: false, error: 'INVALID_LINK' };
    }
    return { ok: true, data: 'tel' };
  }

  // mailto:
  const addressPart = trimmed.slice(7).split('?')[0] ?? '';
  const atIndex = addressPart.indexOf('@');
  if (atIndex <= 0 || atIndex === addressPart.length - 1) {
    return { ok: false, error: 'INVALID_LINK' };
  }
  const mailDomain = addressPart.slice(atIndex + 1).toLowerCase();
  if (!mailDomain.includes('.')) {
    return { ok: false, error: 'INVALID_LINK' };
  }
  return { ok: true, data: mailDomain };
}

export function sanitizePayload(raw: unknown): Result<SafeLink[]> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'INVALID_LINK' };
  }

  const candidate = raw as Record<string, unknown>;
  if (candidate.version !== 1 || !Array.isArray(candidate.items)) {
    return { ok: false, error: 'INVALID_LINK' };
  }

  if (candidate.items.length === 0 || candidate.items.length > MAX_ITEMS) {
    return { ok: false, error: 'INVALID_LINK' };
  }

  const safeLinks: SafeLink[] = [];
  const seen = new Set<string>();

  for (const rawItem of candidate.items) {
    if (!rawItem || typeof rawItem !== 'object') {
      return { ok: false, error: 'INVALID_LINK' };
    }
    const item = rawItem as Record<string, unknown>;
    if (
      typeof item.type !== 'string' ||
      !ALLOWED_ITEM_TYPES.has(item.type as ContactItem['type']) ||
      typeof item.label !== 'string' ||
      typeof item.value !== 'string'
    ) {
      return { ok: false, error: 'INVALID_LINK' };
    }

    const label = item.label.trim();
    const value = item.value.trim();
    if (!label || label.length > MAX_LABEL_LENGTH || hasControlChars(label)) {
      return { ok: false, error: 'INVALID_LINK' };
    }

    const validated = validateLink(value);
    if (!validated.ok) {
      return { ok: false, error: 'INVALID_LINK' };
    }

    const dedupeKey = `${item.type}:${value}`;
    if (seen.has(dedupeKey)) {
      continue;
    }
    seen.add(dedupeKey);

    safeLinks.push({
      type: item.type as ContactItem['type'],
      label,
      value,
      domain: validated.data,
    });
  }

  if (safeLinks.length === 0) {
    return { ok: false, error: 'INVALID_LINK' };
  }

  return { ok: true, data: safeLinks };
}

export const linkReal: Partial<LinkModule> = {
  validateLink,
  sanitizePayload,
  normalizeInput,
};
```

## File: `backend/client/src/net.stub.ts` (97 lines)

```typescript
/**
 * @fileoverview 待機登録・同時振動マッチング・送受信モジュールのハリボテ（スタブ）。
 *
 * 【責務】
 * - サーバー未起動でもブラウザ単体で送信側・受信側フローを通し確認できるようにする
 * - `enterStandby` / `notifyTapAndMatch` / `sendPayload` / `leaveStandby` の擬似実装を提供する
 *
 * 【疎結合ルール】
 * - 他モジュール（`link` / `store` / `sensor` / `app` / `ui`）を一切 import しない。
 */

import type { Result, Role, Session, SharePayload, TapEvent } from '../../shared/types';
import type { NetModule } from './contracts';

let standbyRole: Role | null = null;
let onPayloadCallback: ((raw: unknown) => void) | null = null;
let onCloseCallback: (() => void) | null = null;
let dummyReceiveTimer: ReturnType<typeof setTimeout> | null = null;

const DUMMY_RAW_INCOMING_PAYLOAD: SharePayload = {
  version: 1,
  items: [
    { type: 'sns', label: 'X (Dummy)', value: 'https://x.com/example_user' },
    { type: 'url', label: 'Portfolio (Dummy)', value: 'https://example.com' },
  ],
};

export async function enterStandby(
  role: Role,
  onPayload: (raw: unknown) => void,
  onClose: () => void,
): Promise<Result> {
  console.log('[net.stub] enterStandby', { role });
  standbyRole = role;
  onPayloadCallback = onPayload;
  onCloseCallback = onClose;
  return { ok: true, data: undefined };
}

export async function notifyTapAndMatch(event: TapEvent): Promise<Result<Session>> {
  const role: Role = standbyRole ?? 'exchange';
  const session: Session = {
    sessionId: 'dummy-session',
    role,
  };
  console.log('[net.stub] notifyTapAndMatch', { timestamp: event.timestamp, session });

  // 相互交換・受信側テスト時はマッチング成立の直後にダミーペイロード受信を擬似発火する
  if ((role === 'receiver' || role === 'exchange') && onPayloadCallback) {
    const callback = onPayloadCallback;
    if (dummyReceiveTimer !== null) {
      clearTimeout(dummyReceiveTimer);
    }
    dummyReceiveTimer = setTimeout(() => {
      dummyReceiveTimer = null;
      console.log('[net.stub] firing dummy incoming payload for receiver test');
      callback(DUMMY_RAW_INCOMING_PAYLOAD);
    }, 300);
  }

  return { ok: true, data: session };
}

export async function sendPayload(session: Session, payload: SharePayload): Promise<Result> {
  console.log('[net.stub] sendPayload', {
    sessionId: session.sessionId,
    role: session.role,
    itemCount: payload.items.length,
  });
  return { ok: true, data: undefined };
}

export function leaveStandby(): void {
  console.log('[net.stub] leaveStandby', { previousRole: standbyRole });
  if (dummyReceiveTimer !== null) {
    clearTimeout(dummyReceiveTimer);
    dummyReceiveTimer = null;
  }
  standbyRole = null;
  onPayloadCallback = null;
  onCloseCallback = null;
}

/** テスト用：意図的に切断コールバックを発火させたい場合に使用 */
export function triggerDummyDisconnect(): void {
  if (onCloseCallback) {
    console.log('[net.stub] triggerDummyDisconnect');
    onCloseCallback();
  }
}

export const netStub: NetModule = {
  enterStandby,
  notifyTapAndMatch,
  sendPayload,
  leaveStandby,
};
```

## File: `backend/client/src/sensor.stub.ts` (52 lines)

```typescript
/**
 * @fileoverview 加速度センサー接触検知モジュールのハリボテ（スタブ）。
 *
 * 【責務】
 * - センサー許可の擬似成功（`true`）と、接触検知コールバックの保持・解除を提供する
 * - PC ブラウザ上での動作確認用に、手動でタップイベントを発火できる `triggerDummyTap()` を提供する
 *
 * 【疎結合ルール】
 * - 他モジュール（`link` / `store` / `net` / `app` / `ui`）を一切 import しない。
 */

import type { TapEvent } from '../../shared/types';
import type { SensorModule } from './contracts';

let activeOnTap: ((event: TapEvent) => void) | null = null;

export async function requestSensorPermission(): Promise<boolean> {
  console.log('[sensor.stub] requestSensorPermission -> true');
  return true;
}

export function startTapDetection(onTap: (event: TapEvent) => void): void {
  console.log('[sensor.stub] startTapDetection');
  activeOnTap = onTap;
}

export function stopTapDetection(): void {
  console.log('[sensor.stub] stopTapDetection');
  activeOnTap = null;
}

/**
 * デバッグ・動作確認用：保持している `onTap` コールバックへ擬似的な接触イベントを発火する。
 */
export function triggerDummyTap(geo?: TapEvent['geo']): boolean {
  if (!activeOnTap) {
    console.warn('[sensor.stub] triggerDummyTap skipped: tap detection is not active');
    return false;
  }
  const event: TapEvent = geo
    ? { timestamp: Date.now(), geo }
    : { timestamp: Date.now() };
  console.log('[sensor.stub] triggerDummyTap', event);
  activeOnTap(event);
  return true;
}

export const sensorStub: SensorModule = {
  requestSensorPermission,
  startTapDetection,
  stopTapDetection,
};
```

## File: `backend/client/src/store.stub.ts` (89 lines)

```typescript
/**
 * @fileoverview 端末内保存モジュールのハリボテ（スタブ）。
 *
 * 【責務】
 * - 本実装（`store.ts`）が完成するまでの間、見本の連絡先2件や成功 `Result` を返す
 *
 * 【疎結合ルール】
 * - 他モジュール（`link` / `sensor` / `net` / `app` / `ui`）を一切 import しない。
 */

import type { ContactItem, ReceivedRecord, Result, SafeLink, Template } from '../../shared/types';
import type { StoreModule } from './contracts';

const SAMPLE_ITEMS: ContactItem[] = [
  {
    id: 'sample-1',
    type: 'sns',
    label: 'X (見本)',
    value: 'https://x.com/sample_user',
  },
  {
    id: 'sample-2',
    type: 'url',
    label: 'Webサイト (見本)',
    value: 'https://example.com/profile',
  },
];

export function listItems(): ContactItem[] {
  console.log('[store.stub] listItems');
  return SAMPLE_ITEMS.map((item) => ({ ...item }));
}

export function resolveItems(itemIds: string[], templateIds?: string[]): ContactItem[] {
  console.log('[store.stub] resolveItems', { itemIds, templateIds });
  return SAMPLE_ITEMS.map((item) => ({ ...item }));
}

export function saveItem(item: ContactItem): Result<ContactItem> {
  console.log('[store.stub] saveItem', { item });
  return { ok: true, data: item };
}

export function deleteItem(itemId: string): Result {
  console.log('[store.stub] deleteItem', { itemId });
  return { ok: true, data: undefined };
}

export function addHistory(links: SafeLink[]): Result<ReceivedRecord> {
  console.log('[store.stub] addHistory', { linkCount: links.length });
  const record: ReceivedRecord = {
    id: `dummy-history-${Date.now()}`,
    receivedAt: new Date().toISOString(),
    links: links.map((link) => ({ ...link })),
  };
  return { ok: true, data: record };
}

export function listHistory(): ReceivedRecord[] {
  console.log('[store.stub] listHistory');
  return [];
}

export function listTemplates(): Template[] {
  console.log('[store.stub] listTemplates');
  return [];
}

export function saveTemplate(template: Template): Result<Template> {
  console.log('[store.stub] saveTemplate', { template });
  return { ok: true, data: template };
}

export function deleteTemplate(templateId: string): Result {
  console.log('[store.stub] deleteTemplate', { templateId });
  return { ok: true, data: undefined };
}

export const storeStub: StoreModule = {
  listItems,
  resolveItems,
  saveItem,
  deleteItem,
  addHistory,
  listHistory,
  listTemplates,
  saveTemplate,
  deleteTemplate,
};
```

## File: `backend/client/src/link.stub.ts` (55 lines)

```typescript
/**
 * @fileoverview リンク検査・正規化モジュールのハリボテ（スタブ）。
 *
 * 【責務】
 * - 本実装（`link.ts`）が完成するまでの間、固定の成功結果・ダミーデータを返す
 *
 * 【疎結合ルール】
 * - 他モジュール（`store` / `sensor` / `net` / `app` / `ui`）を一切 import しない。
 */

import type { ContactItem, Result, SafeLink } from '../../shared/types';
import type { LinkModule } from './contracts';

const DUMMY_SAFE_LINKS: SafeLink[] = [
  {
    type: 'sns',
    label: 'X (Dummy)',
    value: 'https://x.com/example_user',
    domain: 'x.com',
  },
  {
    type: 'url',
    label: 'Portfolio (Dummy)',
    value: 'https://example.com',
    domain: 'example.com',
  },
];

export function validateLink(value: string): Result<string> {
  console.log('[link.stub] validateLink', { value });
  return { ok: true, data: 'example.com' };
}

export function sanitizePayload(raw: unknown): Result<SafeLink[]> {
  console.log('[link.stub] sanitizePayload', { hasRaw: raw !== undefined });
  return {
    ok: true,
    data: DUMMY_SAFE_LINKS.map((link) => ({ ...link })),
  };
}

export function normalizeInput(
  type: ContactItem['type'],
  service: string | undefined,
  input: string,
): string {
  console.log('[link.stub] normalizeInput', { type, service, input });
  return input;
}

export const linkStub: LinkModule = {
  validateLink,
  sanitizePayload,
  normalizeInput,
};
```

## File: `backend/server/package.json` (24 lines)

```json
{
  "name": "beta-test-backend-server",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=20.0.0"
  },
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/server/src/index.js",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "ws": "^8.18.0"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "@types/ws": "^8.5.13",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2"
  }
}
```

## File: `backend/server/tsconfig.json` (17 lines)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "..",
    "outDir": "dist",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*.ts", "../shared/**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

## File: `backend/server/.env.example` (19 lines)

```dotenv
# WebSocket 中継サーバー環境変数テンプレート
HOST=0.0.0.0
PORT=8080

# 同時振動マッチング許容誤差（ミリ秒）
# ※ PC の 2 タブで手動クリック検証する場合は 2500〜3000 程度に緩めると試しやすい
MATCH_MAX_TIME_DIFF_MS=500

# 位置情報による近接判定の許容距離（メートル）
MATCH_MAX_DISTANCE_METERS=50

# インメモリ待機エントリの有効期限（ミリ秒）
STANDBY_TTL_MS=60000

# マッチング成立後セッションの有効期限（ミリ秒）
SESSION_TTL_MS=15000

# 異なる回線（例: 片方が 5G、片方が Wi-Fi）かつ位置情報オフで β テストする場合のみ true
MATCH_ALLOW_OPEN_BETA=false
```

## File: `backend/server/src/index.ts` (44 lines)

```typescript
/**
 * @fileoverview WebSocket 中継サーバーの起動エントリポイント。
 *
 * 【責務】
 * - 環境変数からポート・閾値・TTL 設定を読み込む
 * - `createRelayServer` を起動し、`SIGINT` / `SIGTERM` でグレースフルシャットダウンする
 */

import { createRelayServer, type RelayServerConfig } from './server.js';

function readNumberEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const config: RelayServerConfig = {
  host: process.env.HOST ?? '0.0.0.0',
  port: readNumberEnv('PORT', 8080),
  maxTimeDiffMs: readNumberEnv('MATCH_MAX_TIME_DIFF_MS', 500),
  maxDistanceMeters: readNumberEnv('MATCH_MAX_DISTANCE_METERS', 50),
  standbyTtlMs: readNumberEnv('STANDBY_TTL_MS', 60_000),
  sessionTtlMs: readNumberEnv('SESSION_TTL_MS', 60_000),
  allowOpenBetaMatching: process.env.MATCH_ALLOW_OPEN_BETA === 'true',
};

const server = createRelayServer(config);

async function shutdown(): Promise<void> {
  await server.stop();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});

void server.start();
```

## File: `backend/server/src/server.ts` (670 lines)

```typescript
/**
 * @fileoverview Node.js WebSocket 中継サーバーの本実装（同時振動マッチング・ゼロ永続化・厳格検証）。
 *
 * 【責務】
 * - 送信側・受信側の待機登録（`handleStandby`）をインメモリのみで管理する
 * - 両端末からの接触イベント（`handleTap`）を受理し、時間差（デフォルト 500ms 以内）と
 *   近接条件（位置情報距離またはハッシュ化 IP 一致）で最適ペアを照合する
 * - 成立した `Session` 間で連絡先ペイロードの形式・URL スキーム（https:/tel:/mailto:）を検査して
 *   中継（`relayPayload`）し、完了直後にメモリから即座破棄する
 * - キャンセル・切断（`handleLeave`）および TTL 超過時にインメモリ状態を破棄する
 *
 * 【絶対ルール（ゼロ永続化・ログ制限）】
 * - データベースやファイルへの保存は一切行わない（インメモリ `Map` のみ）。
 * - 送信ペイロード（`SharePayload`）、連絡先リンク、個人情報、生 IP アドレス、位置情報座標は
 *   `console.log` 等を含めログに一切出力しない。
 */

import crypto from 'node:crypto';
import http from 'node:http';
import type { IncomingMessage } from 'node:http';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import type {
  ClientWsMessage,
  ContactItem,
  ErrorCode,
  Result,
  Role,
  ServerWsMessage,
  Session,
  SharePayload,
  TapEvent,
} from '../../shared/types.js';

const ALLOWED_SCHEMES = new Set(['https:', 'tel:', 'mailto:']);
const ALLOWED_ITEM_TYPES = new Set<ContactItem['type']>(['sns', 'phone', 'email', 'url']);
const MAX_PAYLOAD_BYTES = 8 * 1024;
const MAX_ITEMS = 20;
const MAX_URL_LENGTH = 2048;
const MAX_LABEL_LENGTH = 64;

export interface RelayServerConfig {
  host: string;
  port: number;
  maxTimeDiffMs: number;
  maxDistanceMeters: number;
  standbyTtlMs: number;
  sessionTtlMs: number;
  /** 異なる回線（例: 5G と Wi-Fi）かつ GPS 無効で β テストしたい場合のみ true にする */
  allowOpenBetaMatching?: boolean;
}

/** インメモリで保持する待機エントリ（生 IP は保持せずハッシュ済み近接キーのみ扱う） */
export interface StandbyRecord {
  standbyId: string;
  connectionId: string;
  role: Role;
  networkKey?: string;
  tap?: TapEvent;
  tapReceivedAtMs?: number;
  expiresAtMs: number;
}

/** マッチング成立後に転送完了まで一時保持するセッション（完了時・TTL 超過時に即座破棄） */
export interface ActiveSession {
  sessionId: string;
  mode: 'oneway' | 'exchange';
  /** 参加中の 2 端末の connectionId（片方向時は [sender, receiver]） */
  participants: [string, string];
  /** 片方向モード時の送信側 connectionId（相互交換モードでは undefined） */
  senderConnectionId?: string;
  /** 中継完了済みの送信元 connectionId（相互交換では 2 件揃った瞬間にセッション破棄） */
  relayedFrom: Set<string>;
  expiresAtMs: number;
}

export interface RelayServer {
  start(): Promise<void>;
  stop(): Promise<void>;
  handleStandby(connectionId: string, role: Role, networkKey?: string): Result<StandbyRecord>;
  handleTap(connectionId: string, event: TapEvent): Result<Session | null>;
  relayPayload(connectionId: string, sessionId: string, payload: SharePayload): Result;
  handleLeave(connectionId: string): void;
}

/**
 * 個人情報・ペイロード・生 IP・座標を含まない安全な運用ログのみ出力するヘルパー。
 */
function logSafeEvent(event: string, meta?: Record<string, string | number | boolean>): void {
  const entry = {
    ts: new Date().toISOString(),
    event,
    ...(meta ?? {}),
  };
  console.info(JSON.stringify(entry));
}

function sendMessage(socket: WebSocket | undefined, message: ServerWsMessage): boolean {
  if (!socket || socket.readyState !== socket.OPEN) {
    return false;
  }
  socket.send(JSON.stringify(message));
  return true;
}

function sendError(socket: WebSocket | undefined, error: ErrorCode): void {
  sendMessage(socket, { type: 'error', error });
}

function normalizeIp(rawIp: string | undefined): string | undefined {
  if (!rawIp) {
    return undefined;
  }
  const first = rawIp.split(',')[0]?.trim();
  if (!first) {
    return undefined;
  }
  if (first === '::1') {
    return '127.0.0.1';
  }
  return first.startsWith('::ffff:') ? first.slice(7) : first;
}

function deriveNetworkKey(req: IncomingMessage, salt: string): string | undefined {
  const forwarded = req.headers['x-forwarded-for'];
  const headerIp = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ip = normalizeIp(headerIp) ?? normalizeIp(req.socket.remoteAddress);
  if (!ip) {
    return undefined;
  }
  return crypto.createHmac('sha256', salt).update(ip).digest('hex');
}

function calculateDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const earthRadiusMeters = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * earthRadiusMeters * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function isProximate(
  a: StandbyRecord,
  b: StandbyRecord,
  config: RelayServerConfig,
): { ok: boolean; method: 'geo' | 'network' | 'open_beta' | 'none' } {
  const geoA = a.tap?.geo;
  const geoB = b.tap?.geo;
  if (
    geoA &&
    geoB &&
    Number.isFinite(geoA.lat) &&
    Number.isFinite(geoA.lng) &&
    Number.isFinite(geoB.lat) &&
    Number.isFinite(geoB.lng)
  ) {
    const dist = calculateDistanceMeters(geoA, geoB);
    if (dist <= config.maxDistanceMeters) {
      return { ok: true, method: 'geo' };
    }
    return { ok: false, method: 'none' };
  }

  if (a.networkKey && b.networkKey && a.networkKey === b.networkKey) {
    return { ok: true, method: 'network' };
  }

  if (config.allowOpenBetaMatching) {
    return { ok: true, method: 'open_beta' };
  }

  return { ok: false, method: 'none' };
}

function hasControlChars(str: string): boolean {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isAllowedLinkUrl(rawValue: string): boolean {
  const value = rawValue.trim();
  if (!value || value.length > MAX_URL_LENGTH || hasControlChars(value)) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }

  const scheme = parsed.protocol.toLowerCase();
  if (!ALLOWED_SCHEMES.has(scheme)) {
    return false;
  }

  if (scheme === 'https:') {
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  }
  if (scheme === 'tel:') {
    return /^\+?[0-9]{5,20}$/.test(value.slice(4));
  }
  // mailto:
  const addr = value.slice(7).split('?')[0] ?? '';
  const at = addr.indexOf('@');
  return at > 0 && at < addr.length - 1 && addr.slice(at + 1).includes('.');
}

function validateSharePayload(payload: unknown): payload is SharePayload {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  const byteSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  if (byteSize > MAX_PAYLOAD_BYTES) {
    return false;
  }

  const candidate = payload as Record<string, unknown>;
  if (candidate.version !== 1 || !Array.isArray(candidate.items)) {
    return false;
  }
  if (candidate.items.length === 0 || candidate.items.length > MAX_ITEMS) {
    return false;
  }

  for (const rawItem of candidate.items) {
    if (!rawItem || typeof rawItem !== 'object') {
      return false;
    }
    const item = rawItem as Record<string, unknown>;
    if (
      typeof item.type !== 'string' ||
      !ALLOWED_ITEM_TYPES.has(item.type as ContactItem['type']) ||
      typeof item.label !== 'string' ||
      typeof item.value !== 'string'
    ) {
      return false;
    }
    const label = item.label.trim();
    if (!label || label.length > MAX_LABEL_LENGTH || hasControlChars(label)) {
      return false;
    }
    if (!isAllowedLinkUrl(item.value)) {
      return false;
    }
  }

  return true;
}

function parseClientMessage(raw: RawData): ClientWsMessage | null {
  try {
    const text = typeof raw === 'string' ? raw : raw.toString('utf8');
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !('type' in parsed)) {
      return null;
    }
    return parsed as ClientWsMessage;
  } catch {
    return null;
  }
}

/**
 * 同時振動マッチング中継サーバーを生成する。
 */
export function createRelayServer(config: RelayServerConfig): RelayServer {
  const processSalt = crypto.randomBytes(32).toString('hex');
  const connections = new Map<string, WebSocket>();
  const connectionNetworkKeys = new Map<string, string>();
  const standbyPool = new Map<string, StandbyRecord>(); // key: connectionId
  const activeSessions = new Map<string, ActiveSession>(); // key: sessionId

  let cleanupTimer: ReturnType<typeof setInterval> | null = null;
  let idCounter = 0;

  const httpServer = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          standbyCount: standbyPool.size,
          activeSessionCount: activeSessions.size,
        }),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const wsServer = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  function nextId(prefix: string): string {
    idCounter += 1;
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}-${idCounter}`;
  }

  function purgeExpired(nowMs: number = Date.now()): void {
    for (const [connId, record] of standbyPool.entries()) {
      if (record.expiresAtMs <= nowMs) {
        standbyPool.delete(connId);
      }
    }
    for (const [sessionId, session] of activeSessions.entries()) {
      if (session.expiresAtMs <= nowMs) {
        activeSessions.delete(sessionId);
      }
    }
  }

  function handleStandby(
    connectionId: string,
    role: Role,
    networkKey?: string,
  ): Result<StandbyRecord> {
    if (role !== 'exchange' && role !== 'sender' && role !== 'receiver') {
      return { ok: false, error: 'SEND_FAILED' };
    }

    const resolvedNetworkKey = networkKey ?? connectionNetworkKeys.get(connectionId);
    const record: StandbyRecord = {
      standbyId: nextId('standby'),
      connectionId,
      role,
      ...(resolvedNetworkKey ? { networkKey: resolvedNetworkKey } : {}),
      expiresAtMs: Date.now() + config.standbyTtlMs,
    };
    standbyPool.set(connectionId, record);

    logSafeEvent('standby_entered', { role, standbyCount: standbyPool.size });
    sendMessage(connections.get(connectionId), {
      type: 'standby:entered',
      standbyId: record.standbyId,
      role,
    });
    return { ok: true, data: record };
  }

  function handleTap(connectionId: string, event: TapEvent): Result<Session | null> {
    const nowMs = Date.now();
    purgeExpired(nowMs);

    const self = standbyPool.get(connectionId);
    if (!self) {
      return { ok: false, error: 'DISCONNECTED' };
    }
    if (!event || typeof event.timestamp !== 'number' || !Number.isFinite(event.timestamp)) {
      return { ok: false, error: 'SEND_FAILED' };
    }

    self.tap = event;
    self.tapReceivedAtMs = nowMs;

    function rolesCanMatch(roleA: Role, roleB: Role): boolean {
      if (roleA === 'exchange') {
        return roleB === 'exchange' || roleB === 'receiver';
      }
      if (roleA === 'sender') {
        return roleB === 'receiver';
      }
      return roleB === 'sender' || roleB === 'exchange';
    }

    let bestCandidate: {
      record: StandbyRecord;
      timeDiffMs: number;
      method: 'geo' | 'network' | 'open_beta';
    } | null = null;

    for (const other of standbyPool.values()) {
      if (other.connectionId === self.connectionId) {
        continue;
      }
      if (!rolesCanMatch(self.role, other.role) || other.tapReceivedAtMs === undefined) {
        continue;
      }
      if (other.expiresAtMs <= nowMs) {
        continue;
      }

      const timeDiffMs = Math.abs(nowMs - other.tapReceivedAtMs);
      if (timeDiffMs > config.maxTimeDiffMs) {
        continue;
      }

      const prox = isProximate(self, other, config);
      if (!prox.ok || prox.method === 'none') {
        continue;
      }

      if (!bestCandidate || timeDiffMs < bestCandidate.timeDiffMs) {
        bestCandidate = { record: other, timeDiffMs, method: prox.method };
      }
    }

    if (!bestCandidate) {
      logSafeEvent('tap_waiting_counterpart', {
        role: self.role,
        standbyCount: standbyPool.size,
      });
      return { ok: true, data: null };
    }

    const sessionId = nextId('session');

    if (self.role === 'exchange' && bestCandidate.record.role === 'exchange') {
      const peer = bestCandidate.record;
      const activeSession: ActiveSession = {
        sessionId,
        mode: 'exchange',
        participants: [self.connectionId, peer.connectionId],
        relayedFrom: new Set<string>(),
        expiresAtMs: nowMs + config.sessionTtlMs,
      };

      // 排他マッチング：待機プールから即座に除外してセッションへ移行
      standbyPool.delete(self.connectionId);
      standbyPool.delete(peer.connectionId);
      activeSessions.set(sessionId, activeSession);

      const exchangeSession: Session = { sessionId, role: 'exchange' };
      sendMessage(connections.get(self.connectionId), {
        type: 'match:established',
        session: exchangeSession,
      });
      sendMessage(connections.get(peer.connectionId), {
        type: 'match:established',
        session: exchangeSession,
      });

      logSafeEvent('match_established', {
        mode: 'exchange',
        timeDiffMs: bestCandidate.timeDiffMs,
        proximityMethod: bestCandidate.method,
        activeSessionCount: activeSessions.size,
      });

      return { ok: true, data: exchangeSession };
    }

    const receiver = self.role === 'receiver' ? self : bestCandidate.record;
    const sender = receiver.connectionId === self.connectionId ? bestCandidate.record : self;

    const activeSession: ActiveSession = {
      sessionId,
      mode: 'oneway',
      participants: [sender.connectionId, receiver.connectionId],
      senderConnectionId: sender.connectionId,
      relayedFrom: new Set<string>(),
      expiresAtMs: nowMs + config.sessionTtlMs,
    };

    // 排他マッチング：待機プールから即座に除外してセッションへ移行
    standbyPool.delete(sender.connectionId);
    standbyPool.delete(receiver.connectionId);
    activeSessions.set(sessionId, activeSession);

    const senderSession: Session = { sessionId, role: 'sender' };
    const receiverSession: Session = { sessionId, role: 'receiver' };

    sendMessage(connections.get(sender.connectionId), {
      type: 'match:established',
      session: senderSession,
    });
    sendMessage(connections.get(receiver.connectionId), {
      type: 'match:established',
      session: receiverSession,
    });

    logSafeEvent('match_established', {
      mode: 'oneway',
      timeDiffMs: bestCandidate.timeDiffMs,
      proximityMethod: bestCandidate.method,
      activeSessionCount: activeSessions.size,
    });

    return { ok: true, data: self.role === 'sender' ? senderSession : receiverSession };
  }

  function relayPayload(
    connectionId: string,
    sessionId: string,
    payload: SharePayload,
  ): Result {
    const nowMs = Date.now();
    purgeExpired(nowMs);

    const session = activeSessions.get(sessionId);
    if (!session || !session.participants.includes(connectionId)) {
      return { ok: false, error: 'SEND_FAILED' };
    }
    if (session.mode === 'oneway' && session.senderConnectionId !== connectionId) {
      return { ok: false, error: 'SEND_FAILED' };
    }
    if (session.relayedFrom.has(connectionId)) {
      return { ok: false, error: 'SEND_FAILED' };
    }

    if (!validateSharePayload(payload)) {
      logSafeEvent('payload_rejected', { reason: 'invalid_link_or_schema' });
      return { ok: false, error: 'INVALID_LINK' };
    }

    const peerConnectionId =
      session.participants[0] === connectionId
        ? session.participants[1]
        : session.participants[0];

    const peerSocket = connections.get(peerConnectionId);
    const relayed = sendMessage(peerSocket, {
      type: 'payload:receive',
      sessionId,
      payload,
    });

    if (!relayed) {
      activeSessions.delete(sessionId);
      return { ok: false, error: 'SEND_FAILED' };
    }

    sendMessage(connections.get(connectionId), {
      type: 'transfer:complete',
      sessionId,
    });

    session.relayedFrom.add(connectionId);

    // ゼロ永続化：片方向は 1 件、相互交換は両方向（2 件）の転送完了直後にインメモリ状態を即座に破棄
    const completed =
      session.mode === 'oneway' || session.relayedFrom.size >= session.participants.length;
    if (completed) {
      activeSessions.delete(sessionId);
      standbyPool.delete(session.participants[0]);
      standbyPool.delete(session.participants[1]);
    }

    logSafeEvent('payload_relayed', {
      mode: session.mode,
      itemCount: payload.items.length,
      sessionCompleted: completed,
    });
    return { ok: true, data: undefined };
  }

  function handleLeave(connectionId: string): void {
    const removed = standbyPool.delete(connectionId);
    for (const [sessionId, session] of activeSessions.entries()) {
      if (session.participants.includes(connectionId)) {
        activeSessions.delete(sessionId);
      }
    }
    if (removed) {
      logSafeEvent('standby_left', { standbyCount: standbyPool.size });
    }
  }

  wsServer.on('connection', (socket: WebSocket, req: IncomingMessage) => {
    const connectionId = nextId('conn');
    connections.set(connectionId, socket);
    const networkKey = deriveNetworkKey(req, processSalt);
    if (networkKey) {
      connectionNetworkKeys.set(connectionId, networkKey);
    }

    logSafeEvent('ws_connected', { activeConnections: connections.size });

    socket.on('message', (raw: RawData) => {
      const msg = parseClientMessage(raw);
      if (!msg) {
        sendError(socket, 'SEND_FAILED');
        return;
      }

      switch (msg.type) {
        case 'standby:enter': {
          const res = handleStandby(connectionId, msg.role);
          if (!res.ok) {
            sendError(socket, res.error);
          }
          break;
        }
        case 'tap:notify': {
          const res = handleTap(connectionId, msg.event);
          if (!res.ok) {
            sendError(socket, res.error);
          }
          break;
        }
        case 'payload:send': {
          const res = relayPayload(connectionId, msg.sessionId, msg.payload);
          if (!res.ok) {
            sendError(socket, res.error);
          }
          break;
        }
        case 'standby:leave': {
          handleLeave(connectionId);
          break;
        }
      }
    });

    socket.on('close', () => {
      handleLeave(connectionId);
      connections.delete(connectionId);
      connectionNetworkKeys.delete(connectionId);
      logSafeEvent('ws_disconnected', { activeConnections: connections.size });
    });
  });

  async function start(): Promise<void> {
    cleanupTimer = setInterval(() => purgeExpired(), 5_000);
    await new Promise<void>((resolve) => {
      httpServer.listen(config.port, config.host, () => {
        logSafeEvent('server_started', {
          port: config.port,
          maxTimeDiffMs: config.maxTimeDiffMs,
          allowOpenBetaMatching: Boolean(config.allowOpenBetaMatching),
        });
        resolve();
      });
    });
  }

  async function stop(): Promise<void> {
    if (cleanupTimer !== null) {
      clearInterval(cleanupTimer);
      cleanupTimer = null;
    }
    standbyPool.clear();
    activeSessions.clear();
    connectionNetworkKeys.clear();
    for (const socket of connections.values()) {
      socket.close();
    }
    connections.clear();
    await new Promise<void>((resolve) => wsServer.close(() => resolve()));
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    logSafeEvent('server_stopped');
  }

  return {
    start,
    stop,
    handleStandby,
    handleTap,
    relayPayload,
    handleLeave,
  };
}
```

