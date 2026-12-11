# Crosswind

Crosswind shows how much of your money to put into one stock, fund or coin, and how much to keep as cash, based on how much its price swings. It uses real Yahoo Finance daily prices. It's a learning tool, not financial advice.

## Download

**[Download Crosswind for Windows](https://github.com/husi0/crosswind/releases/latest/download/Crosswind-Setup.exe)** (Windows 10 or 11, about 120 MB). It installs for your user account without an admin prompt and adds Start menu and desktop shortcuts. The installer isn't code-signed yet, so Windows may warn once: choose **More info**, then **Run anyway**.

## What's here

- `site/index.html`: the whole Crosswind site in one file. You can also open it in any browser.
- `main.js`, `preload.js`: the Electron shell. It opens the site in its own window and lets it read Yahoo Finance directly.
- `installer.nsi`: the one-click installer.

## Build

```
npm install
npx electron-builder --win --x64 --dir
makensis installer.nsi
```

The installer is written to `dist/Crosswind-Setup.exe`.
