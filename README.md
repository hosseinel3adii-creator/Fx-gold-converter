# مبدل ارز و طلا

یک صفحه ساده و بدون وابستگی برای تبدیل بیش از ۵۰ ارز، طلا و سکه به هم. نرخ‌ها خودکار هر ۳۰ دقیقه به‌روز می‌شوند. روی موبایل مثل اپ نصب می‌شود (PWA) و بعد از اولین بار آفلاین هم باز می‌شود.

## ساختار

```
fx-gold-converter/
├── index.html
├── rates.json                      نرخ‌ها (ربات به‌روز می‌کند)
├── manifest.json
├── sw.js
├── icons/
├── scripts/update-rates.mjs        اسکریپت دریافت نرخ
└── .github/workflows/update-rates.yml   زمان‌بندی خودکار (هر ۳۰ دقیقه)
```

## نحوه کار به‌روزرسانی خودکار

1. GitHub Actions هر ۳۰ دقیقه `scripts/update-rates.mjs` را اجرا می‌کند.
2. اسکریپت نرخ بازار آزاد ایران (دلار، یورو، پوند، درهم، طلا و سکه و ارزهای دیگری که نرخ ایرانی دارند) را از `iran-market.github.io` می‌خواند. این مجموعه داده را از TGJU می‌گیرد.
3. ارزهایی که نرخ ایرانی ندارند از روی نرخ جهانی (`open.er-api.com`، و در صورت خرابی `jsDelivr currency-api`) و قیمت دلار به تومان محاسبه می‌شوند.
4. اگر نرخی تغییر کرده باشد، `rates.json` commit می‌شود و GitHub Pages خودش دوباره منتشر می‌کند.
5. صفحه موقع باز شدن، هر ۱۰ دقیقه و هر بار که به تب برمی‌گردید `rates.json` را می‌خواند و زمان آخرین به‌روزرسانی را بالای صفحه نشان می‌دهد. اگر بیش از ۳۶ ساعت از آن گذشته باشد، کنار زمان «(قدیمی)» می‌نویسد.

اگر منبع داده از کار بیفتد، ربات چیزی را عوض نمی‌کند و آخرین نرخ‌های سالم می‌ماند. نرخ‌هایی که بیش از ۵ برابر یا کمتر از یک‌پنجم مقدار قبلی باشند رد می‌شوند.

## انتشار روی GitHub Pages

1. در GitHub یک مخزن (repository) **عمومی** بسازید. در مخزن عمومی، Actions رایگان است.
2. فایل‌ها و پوشه‌ها را آپلود کنید (Add file ← Upload files) و commit کنید.
3. **پوشه `.github` را حتماً چک کنید.** در مک و بعضی سیستم‌ها پوشه‌هایی که با نقطه شروع می‌شوند مخفی‌اند و آپلود نمی‌شوند. اگر بعد از آپلود `.github` را در مخزن ندیدید، در GitHub روی Add file ← Create new file بزنید، در کادر نام این را بنویسید: `.github/workflows/update-rates.yml` و این متن را در آن بچسبانید:

```yaml
name: Update rates

on:
  schedule:
    - cron: '*/30 * * * *'
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: update-rates
  cancel-in-progress: false

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Fetch rates
        run: node scripts/update-rates.mjs
      - name: Commit changes
        run: |
          if [ -n "$(git status --porcelain rates.json)" ]; then
            git config user.name "rates-bot"
            git config user.email "rates-bot@users.noreply.github.com"
            git add rates.json
            git commit -m "chore: update rates"
            git push
          fi
```

4. به Settings ← Pages بروید، «Deploy from a branch»، شاخه `main` و پوشه `/ (root)` را انتخاب کنید.
5. به Settings ← Actions ← General بروید و در بخش Workflow permissions گزینه «Read and write permissions» را بزنید.
6. به تب Actions بروید، «Update rates» را باز کنید و Run workflow را بزنید تا اولین به‌روزرسانی همین حالا انجام شود. بعد از آن خودش هر ۳۰ دقیقه اجرا می‌شود.
7. آدرس صفحه `https://USERNAME.github.io/REPO/` است.

اگر مدتی (حدود ۶۰ روز) هیچ فعالیتی در مخزن نباشد، GitHub زمان‌بندی را غیرفعال می‌کند. در تب Actions دکمه Enable را بزنید.

## نصب روی موبایل

آدرس صفحه را باز کنید. در اندروید (Chrome) گزینه «Install app» یا «Add to Home screen» و در آیفون (Safari) گزینه «Add to Home Screen» را بزنید.

## ویرایش دستی نرخ

کاربر می‌تواند در بخش «ویرایش نرخ‌ها» برای هر دارایی نرخ دلخواه بنویسد. این نرخ فقط در مرورگر خودش ذخیره می‌شود و تا وقتی «پاک‌کردن ویرایش‌های من» را نزند، جای نرخ خودکار می‌ماند. مدیر مخزن هم می‌تواند `rates.json` را دستی ویرایش کند، ولی ربات در اجرای بعدی آن را با نرخ تازه عوض می‌کند.

## منبع داده و هشدار

- نرخ ایران: TGJU از طریق مخزن عمومی [iran-market](https://iran-market.github.io/) (داده متعلق به تولیدکنندگان اصلی است).
- نرخ جهانی: [Exchange Rate API](https://www.exchangerate-api.com) و در صورت خرابی [fawazahmed0/currency-api](https://github.com/fawazahmed0/exchange-api).
- قیمت‌ها فقط برای اطلاع‌رسانی است. قبل از هر معامله یا استفاده مالی آن‌ها را راستی‌آزمایی کنید. شرایط استفاده منبع‌ها را هم بررسی کنید.
- اگر بعد از به‌روزرسانی فایل‌ها نسخه قبلی را می‌بینید، در `sw.js` عدد `fx-gold-v1` را به `v2` تغییر دهید.
- صفحه را از روی `file://` (دوبار کلیک روی فایل) هم می‌شود باز کرد، ولی خواندن `rates.json` و نصب PWA در آن حالت کار نمی‌کند.
