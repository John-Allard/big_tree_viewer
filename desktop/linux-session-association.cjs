const { execFile } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { promisify } = require("node:util");

const run = promisify(execFile);
const mimeType = "application/vnd.bigtreeviewer.session";
const desktopId = "bigtreeviewer-session.desktop";

async function registerAppImageSessions(appImage) {
  if (!path.isAbsolute(appImage) || /[\x00-\x1f]/.test(appImage)) {
    throw new Error("The AppImage does not have a usable local path.");
  }
  await fs.access(appImage);
  const dataHome = path.isAbsolute(process.env.XDG_DATA_HOME || "")
    ? process.env.XDG_DATA_HOME : path.join(os.homedir(), ".local", "share");
  const applications = path.join(dataHome, "applications");
  // Escape both the Exec argument syntax and the enclosing desktop-entry value.
  const executable = appImage.replace(/[%\\"$`]/g, char => char === "%" ? "%%" : `\\${char}`).replaceAll("\\", "\\\\");
  await fs.mkdir(applications, { recursive: true });
  await fs.writeFile(path.join(applications, desktopId), [
    "[Desktop Entry]",
    "Type=Application",
    "Name=Big Tree Viewer",
    `Exec=env APPIMAGE_EXTRACT_AND_RUN=1 "${executable}" %F`,
    "Icon=big-tree-viewer",
    "NoDisplay=true",
    "StartupWMClass=BigTreeViewer",
    `MimeType=${mimeType};`,
    "",
  ].join("\n"));
  const mimePackages = path.join(dataHome, "mime", "packages");
  await fs.mkdir(mimePackages, { recursive: true });
  await fs.copyFile(path.join(__dirname, "linux-session-mime.xml"), path.join(mimePackages, "big-tree-viewer-session.xml"));
  await run("update-mime-database", [path.dirname(mimePackages)]);
  await run("update-desktop-database", [applications]).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  await run("xdg-mime", ["default", desktopId, mimeType]);
  const { stdout } = await run("xdg-mime", ["query", "default", mimeType]);
  if (stdout.trim() !== desktopId) throw new Error("The desktop did not accept Big Tree Viewer as the session handler.");
}

module.exports = { registerAppImageSessions };
