// Crosswind for Windows: opens the same single-file Crosswind site in its own window.
// The app also lets the page read Yahoo Finance directly, so prices don't depend on public relays.
const { app, BrowserWindow, Menu, shell, session } = require("electron");
const path = require("path");

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 380, minHeight: 560,
    title: "Crosswind", backgroundColor: "#141B22", show: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once("ready-to-show", () => win.show());
  win.loadFile(path.join(__dirname, "site", "index.html"));

  // links to other sites (Yahoo, TradingView...) open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (ev, url) => {
    if (!url.startsWith("file:")) { ev.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); }
  });
}

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  app.userAgentFallback = app.userAgentFallback.replace(/\s?(Electron|crosswind)\/\S+/gi, "");
  // Yahoo Finance doesn't send the header that lets a page read it; the app adds it for Yahoo only.
  session.defaultSession.webRequest.onHeadersReceived(
    { urls: ["https://query1.finance.yahoo.com/*", "https://query2.finance.yahoo.com/*"] },
    (details, done) => {
      const h = Object.assign({}, details.responseHeaders);
      for (const k of Object.keys(h)) if (k.toLowerCase().startsWith("access-control-")) delete h[k];
      h["Access-Control-Allow-Origin"] = ["*"];
      done({ responseHeaders: h });
    });
  createWindow();
});
app.on("window-all-closed", () => app.quit());
