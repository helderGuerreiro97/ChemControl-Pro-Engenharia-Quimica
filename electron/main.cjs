const { app, BrowserWindow, shell, dialog } = require("electron");
const { spawn } = require("child_process");
const net = require("net");
const http = require("http");
const path = require("path");

let mainWindow = null;
let serverProcess = null;
let serverUrl = "";

function findFreePort() {
  return new Promise((resolve, reject) => {
    const tester = net.createServer();
    tester.once("error", reject);
    tester.listen(0, "127.0.0.1", () => {
      const addr = tester.address();
      const port = addr && typeof addr === "object" ? addr.port : 3000;
      tester.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(`${url}/api/health`, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          resolve();
        } else if (Date.now() - start >= timeoutMs) {
          reject(new Error(`Servidor respondeu com status ${res.statusCode}.`));
        } else {
          setTimeout(check, 250);
        }
      });
      req.on("error", () => {
        if (Date.now() - start >= timeoutMs) {
          reject(new Error("Tempo esgotado aguardando o servidor local iniciar."));
        } else {
          setTimeout(check, 250);
        }
      });
      req.setTimeout(2000, () => {
        req.destroy();
      });
    };
    check();
  });
}

function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "mailto:";
  } catch {
    return false;
  }
}

function stopServer() {
  if (serverProcess && !serverProcess.killed) {
    try {
      serverProcess.kill();
    } catch {
      // Ignora erro ao encerrar processo já finalizado
    }
    serverProcess = null;
  }
}

async function startLocalServer() {
  const port = await findFreePort();
  const appRoot = app.getAppPath();
  const distPath = path.join(appRoot, "dist");
  const serverEntry = path.join(distPath, "server.cjs");

  serverProcess = spawn(process.execPath, [serverEntry], {
    cwd: appRoot,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      ELECTRON_MODE: "1",
      NODE_ENV: "production",
      PORT: String(port),
      APP_DIST_PATH: distPath,
    },
    stdio: "ignore",
    windowsHide: true,
  });

  serverProcess.on("exit", (code) => {
    serverProcess = null;
    if (mainWindow && !mainWindow.isDestroyed() && code !== 0 && code !== null) {
      dialog.showErrorBox(
        "ChemControl Pro",
        "O servidor interno foi encerrado inesperadamente. Reinicie o aplicativo."
      );
    }
  });

  serverUrl = `http://127.0.0.1:${port}`;
  await waitForServer(serverUrl);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: "ChemControl Pro — Controle e Simulação de Processos",
    backgroundColor: "#f8fafc",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    if (serverUrl && targetUrl.startsWith(serverUrl)) {
      return;
    }
    event.preventDefault();
    if (isAllowedExternalUrl(targetUrl)) {
      shell.openExternal(targetUrl);
    }
  });

  mainWindow.loadURL(serverUrl);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      await startLocalServer();
      createWindow();
    } catch (err) {
      stopServer();
      dialog.showErrorBox(
        "Erro ao iniciar ChemControl Pro",
        err && err.message ? err.message : "Falha desconhecida ao inicializar o aplicativo."
      );
      app.quit();
    }
  });

  app.on("before-quit", () => {
    stopServer();
  });

  app.on("window-all-closed", () => {
    stopServer();
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
