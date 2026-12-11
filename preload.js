// Tells the page it is running inside the Crosswind desktop app.
const { contextBridge } = require("electron");
contextBridge.exposeInMainWorld("crosswindDesktop", true);
