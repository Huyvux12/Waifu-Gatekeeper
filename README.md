# Waifu Gatekeeper

Languages: [Tiếng Việt](#tiếng-việt) | [English](#english) | [日本語](#日本語)

## Tiếng Việt

Waifu Gatekeeper là extension Chrome/Edge Manifest V3 giúp hạn chế lướt mạng xã hội quá lâu bằng một màn nghỉ bắt buộc.

### Tính năng

- Theo dõi thời gian ở lại các domain mục tiêu.
- Khi vượt giới hạn, hiển thị mèo mặc định hoặc ảnh/video tùy chọn.
- Thời gian nghỉ bắt buộc tối thiểu 5 phút.
- Trạng thái khóa được lưu theo domain, nên reload trang không xóa màn chờ.
- Domain mặc định: `facebook.com`, `instagram.com`, `tiktok.com`, `x.com`, `twitter.com`.

### Cài đặt cục bộ

1. Mở `chrome://extensions/` hoặc `edge://extensions/`.
2. Bật Developer mode.
3. Chọn Load unpacked.
4. Chọn thư mục `weibo-cat-main`.
5. Reload các tab mạng xã hội đang mở để content script được inject lại.

### Quy tắc domain

- Mỗi dòng một domain, hoặc phân cách bằng dấu phẩy.
- Nhập `facebook.com` sẽ khớp với `www.facebook.com`, `m.facebook.com` và các subdomain khác.
- Có thể nhập URL đầy đủ, ví dụ `https://www.instagram.com/reels/`; extension sẽ chuẩn hóa thành domain.

### Ảnh/video tùy chọn

Trong popup, bạn có thể nhập URL ảnh/video hoặc chọn tệp cục bộ dưới 4 MB.

- Ảnh: `.jpg`, `.png`, `.webp`, `.avif`, `.gif`.
- Video: `.webm`, `.mp4`, `.ogg`.
- Để trống URL và không chọn tệp = dùng mèo mặc định.
- Nếu URL không tải được, extension tự fallback về mèo mặc định.

### Kiểm thử

```bash
npm test
```

## English

Waifu Gatekeeper is a Chrome/Edge Manifest V3 extension that helps reduce excessive social media browsing with a required break screen.

### Features

- Tracks time spent on configured target domains.
- Shows the default cat or your custom image/video when the usage limit is reached.
- Requires a minimum 5-minute break.
- Stores the lock state by domain, so reloading the page does not bypass the wait screen.
- Default domains: `facebook.com`, `instagram.com`, `tiktok.com`, `x.com`, `twitter.com`.

### Local Installation

1. Open `chrome://extensions/` or `edge://extensions/`.
2. Enable Developer mode.
3. Click Load unpacked.
4. Select the `weibo-cat-main` folder.
5. Reload any already-open social media tabs so the content script is injected again.

### Domain Rules

- Enter one domain per line, or separate domains with commas.
- `facebook.com` also matches `www.facebook.com`, `m.facebook.com`, and other subdomains.
- Full URLs are accepted, for example `https://www.instagram.com/reels/`; the extension normalizes them to domains.

### Custom Image/Video

In the popup, you can enter an image/video URL or choose a local file under 4 MB.

- Images: `.jpg`, `.png`, `.webp`, `.avif`, `.gif`.
- Videos: `.webm`, `.mp4`, `.ogg`.
- Leave the URL empty and do not select a file to use the default cat.
- If the URL cannot be loaded, the extension falls back to the default cat.

### Testing

```bash
npm test
```

## 日本語

Waifu Gatekeeper は、SNS の見すぎを防ぐために強制休憩画面を表示する Chrome/Edge Manifest V3 拡張機能です。

### 機能

- 設定した対象ドメインでの滞在時間を計測します。
- 利用時間の上限を超えると、デフォルトの猫、またはカスタム画像/動画を表示します。
- 休憩時間は最低 5 分です。
- ロック状態はドメインごとに保存されるため、ページをリロードしても待機画面は解除されません。
- デフォルトのドメイン: `facebook.com`, `instagram.com`, `tiktok.com`, `x.com`, `twitter.com`。

### ローカルインストール

1. `chrome://extensions/` または `edge://extensions/` を開きます。
2. Developer mode を有効にします。
3. Load unpacked を選択します。
4. `weibo-cat-main` フォルダーを選択します。
5. すでに開いている SNS タブをリロードして、content script を再注入します。

### ドメイン設定

- 1 行に 1 つのドメインを入力します。カンマ区切りも使えます。
- `facebook.com` は `www.facebook.com`、`m.facebook.com`、その他のサブドメインにも一致します。
- `https://www.instagram.com/reels/` のような完全な URL も入力でき、拡張機能がドメインに正規化します。

### カスタム画像/動画

ポップアップから画像/動画 URL を入力するか、4 MB 未満のローカルファイルを選択できます。

- 画像: `.jpg`, `.png`, `.webp`, `.avif`, `.gif`。
- 動画: `.webm`, `.mp4`, `.ogg`。
- URL を空にし、ファイルも選択しない場合はデフォルトの猫を使用します。
- URL を読み込めない場合は、自動的にデフォルトの猫に戻ります。

### テスト

```bash
npm test
```
