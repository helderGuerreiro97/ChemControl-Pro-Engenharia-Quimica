const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("chemControlDesktop", {
  isDesktop: true,
  platform: process.platform,
});
