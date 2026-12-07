// =============================================================================
// Mac bootstrap — instalacion del runtime de R en macOS al primer arranque del
// .dmg empaquetado por electron-builder.
//
// Layout esperado dentro del .app/Contents/Resources/:
//   Internals/
//     api/                          motor R
//     launcher/                     scripts launch.R, install-r-deps.R
//     r-mac-runtime/
//       R-<ver>-<arch>.pkg          instalador R para mac (arm64 o x64)
//       r-packages/                 .tgz binarios precompilados para mac
//       install-r-deps-offline.R    script offline igual al de Windows
//
// La app usa SIEMPRE su propio R 4.5, sin importar cuál sea el R por defecto
// de la Mac. macOS guarda cada minor de R en su carpeta
// (/Library/Frameworks/R.framework/Versions/4.5-arm64, 4.6-arm64, ...) y el
// symlink Versions/Current elige el R por defecto. Los paquetes del bundle
// están compilados para 4.5; con el R 4.6 del usuario el setup fallaba
// (Prosecnur 0.11.2) y la única salida era bajarle el R a 4.5.
//
// Correr un R que no es Current no se puede con los lanzadores de R: bin/R fija
// R_HOME a /Library/Frameworks/R.framework/Resources (que es Current) e ignora
// el R_HOME del entorno. Por eso la app arma un "R home" privado en
// ~/Library/Prosecnur/: symlinks a la carpeta real de 4.5 y una copia propia de
// bin/R que apunta a ese home. Rscript respeta RHOME, así que todo lo que lanza
// la app (backend, jobs callr que usan R.home("bin")/R) corre con el R 4.5 sin
// tocar la instalación ni el R por defecto del usuario.
//
// Flujo:
//   1. Si no existe Versions/4.5-<arch> → installer -pkg con
//      `osascript ... with administrator privileges` y, en el mismo comando,
//      se devuelve Current al R que el usuario tenía por defecto.
//   2. Se arma (o se reusa) el R home privado y se comprueba que arranca 4.5.
//   3. Si los paquetes R offline no están instalados → Rscript con el script
//      offline contra los .tgz embebidos.
// =============================================================================

// electron se carga al usarse para que los tests puedan importar el módulo.
function electron() {
  return require("electron");
}
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const R_FRAMEWORK = "/Library/Frameworks/R.framework";
const R_MINOR = "4.5";
// Ruta que los lanzadores de R traen escrita para R_HOME, R_SHARE_DIR,
// R_INCLUDE_DIR y R_DOC_DIR: siempre la del R por defecto (Current).
const CURRENT_RESOURCES = `${R_FRAMEWORK}/Resources`;
const R_HOME_MARKER = ".prosecnur-r-home";

function macAppSupportDir() {
  return path.join(os.homedir(), "Library", "Application Support", "Prosecnur");
}

function detectedArch() {
  // process.arch en Electron devuelve la slice activa (arm64 o x64).
  return process.arch === "arm64" ? "arm64" : "x86_64";
}

function rVersionDirName(arch = detectedArch()) {
  return `${R_MINOR}-${arch}`;
}

function versionedRResources({ frameworkRoot = R_FRAMEWORK, arch = detectedArch() } = {}) {
  return path.join(frameworkRoot, "Versions", rVersionDirName(arch), "Resources");
}

function hasVersionedR(options = {}) {
  return fs.existsSync(path.join(versionedRResources(options), "bin", "exec", "R"));
}

function currentRVersionDir(frameworkRoot = R_FRAMEWORK) {
  try {
    return fs.readlinkSync(path.join(frameworkRoot, "Versions", "Current"));
  } catch {
    return null;
  }
}

// Carpeta del R home privado. Va fuera de "Application Support" porque los
// lanzadores de R no soportan espacios en R_HOME (bin/R usa ${R_HOME} sin
// comillas en algunas ramas y R CMD tampoco los tolera).
function privateRHomeDir({ homeDir = os.homedir(), arch = detectedArch() } = {}) {
  return path.join(homeDir, "Library", "Prosecnur", `r-home-${rVersionDirName(arch)}`);
}

// Reescribe en bin/R las cuatro rutas que apuntan al R por defecto para que
// apunten al R home privado. Falla si el formato de bin/R no es el esperado:
// sin esa línea, el R lanzado sería el Current y no el 4.5.
function patchRLauncher(source, rHome) {
  let replaced = 0;
  const patched = source.replace(
    /^(R_HOME_DIR|R_SHARE_DIR|R_INCLUDE_DIR|R_DOC_DIR)=(\S+)$/gm,
    (line, name, value) => {
      if (value !== CURRENT_RESOURCES && !value.startsWith(`${CURRENT_RESOURCES}/`)) return line;
      replaced += 1;
      return `${name}=${rHome}${value.slice(CURRENT_RESOURCES.length)}`;
    }
  );
  if (!/^R_HOME_DIR=/m.test(patched) || !patched.includes(`R_HOME_DIR=${rHome}\n`)) {
    throw new Error("bin/R de R 4.5 no tiene el formato esperado (no se encontró R_HOME_DIR)");
  }
  return { patched, replaced };
}

// Arma el R home privado: un symlink por cada entrada de la carpeta real salvo
// bin/, y en bin/ un symlink por archivo salvo R, que es la copia reescrita.
// Se rehace solo si la carpeta real o su bin/R cambiaron.
function buildPrivateRHome({ realResources, rHome }) {
  if (/\s/.test(rHome)) {
    throw new Error(`La carpeta del R de Prosecnur no puede tener espacios: ${rHome}`);
  }
  const realLauncher = path.join(realResources, "bin", "R");
  const stamp = `${realResources}\n${fs.statSync(realLauncher).mtimeMs}\n`;
  const markerPath = path.join(rHome, R_HOME_MARKER);
  try {
    if (fs.readFileSync(markerPath, "utf8") === stamp) return { rebuilt: false };
  } catch {
    // Sin marcador: se arma.
  }

  const parent = path.dirname(rHome);
  fs.mkdirSync(parent, { recursive: true });
  const staging = fs.mkdtempSync(path.join(parent, ".r-home-"));
  try {
    for (const entry of fs.readdirSync(realResources)) {
      if (entry === "bin") continue;
      fs.symlinkSync(path.join(realResources, entry), path.join(staging, entry));
    }
    const binDir = path.join(staging, "bin");
    fs.mkdirSync(binDir);
    for (const entry of fs.readdirSync(path.join(realResources, "bin"))) {
      if (entry === "R") continue;
      fs.symlinkSync(path.join(realResources, "bin", entry), path.join(binDir, entry));
    }
    const { patched } = patchRLauncher(fs.readFileSync(realLauncher, "utf8"), rHome);
    fs.writeFileSync(path.join(binDir, "R"), patched, { mode: 0o755 });
    fs.writeFileSync(path.join(staging, R_HOME_MARKER), stamp);
    fs.rmSync(rHome, { recursive: true, force: true });
    fs.renameSync(staging, rHome);
  } catch (err) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw err;
  }
  return { rebuilt: true };
}

function rEnv(rHome) {
  return { ...process.env, RHOME: rHome };
}

function verifyPrivateR(rscript, rHome) {
  const out = execFileSync(rscript, ["-e", "cat(R.version$major, R.version$minor, R.home(), sep = '|')"], {
    env: rEnv(rHome),
    encoding: "utf8",
    timeout: 60000,
  });
  const [major, minor, home] = out.trim().split("|");
  const version = `${major}.${minor}`;
  if (!version.startsWith(`${R_MINOR}.`) || home !== rHome) {
    throw new Error(`El R de Prosecnur arrancó R ${version} desde ${home}; se esperaba R ${R_MINOR} desde ${rHome}`);
  }
  return version;
}

function findRPkgInstaller(runtimeDir, arch) {
  if (!fs.existsSync(runtimeDir)) return null;
  // Aceptamos R-<version>-<arch>.pkg (preferido) o R-<version>.pkg generico.
  const entries = fs.readdirSync(runtimeDir);
  const archPkg = entries.find((f) => f.startsWith("R-") && f.includes(arch) && f.endsWith(".pkg"));
  if (archPkg) return path.join(runtimeDir, archPkg);
  const generic = entries.find((f) => f.startsWith("R-") && f.endsWith(".pkg"));
  return generic ? path.join(runtimeDir, generic) : null;
}

function escapeAppleScript(str) {
  return str.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function shellQuote(str) {
  return `'${String(str).replace(/'/g, "'\\''")}'`;
}

// Comando de instalación: el instalador de CRAN deja su versión como Current;
// si el usuario tenía otro R por defecto y sigue en disco, se le devuelve.
function rInstallCommand({ rPkg, previousCurrent, frameworkRoot = R_FRAMEWORK, arch = detectedArch() }) {
  const parts = [`/usr/sbin/installer -pkg ${shellQuote(rPkg)} -target /`];
  if (previousCurrent && previousCurrent !== rVersionDirName(arch) && !previousCurrent.includes("/")) {
    const versions = path.join(frameworkRoot, "Versions");
    parts.push(
      `if [ -d ${shellQuote(path.join(versions, previousCurrent))} ]; then ` +
        `ln -sfn ${shellQuote(previousCurrent)} ${shellQuote(path.join(versions, "Current"))}; fi`
    );
  }
  return parts.join(" && ");
}

function runWithAdminPrivileges(cmd, promptText) {
  // do shell script with administrator privileges → un dialogo nativo pide
  // password. Si el user cancela, lanza error.
  const script =
    `do shell script "${escapeAppleScript(cmd)}" ` +
    `with prompt "${escapeAppleScript(promptText)}" ` +
    `with administrator privileges`;
  return new Promise((resolve, reject) => {
    const proc = spawn("/usr/bin/osascript", ["-e", script], { stdio: "pipe" });
    let stderr = "";
    proc.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    proc.on("error", reject);
    proc.on("exit", (code) => {
      if (code === 0) resolve(true);
      else reject(new Error(`osascript exit ${code}: ${stderr.trim()}`));
    });
  });
}

async function installRFramework(rPkg, logger) {
  const previousCurrent = currentRVersionDir();
  logger(`[mac-bootstrap] Instalando R ${R_MINOR} desde ${rPkg} (R por defecto actual: ${previousCurrent || "ninguno"})`);
  await electron().dialog.showMessageBox({
    type: "info",
    title: "Configuración inicial de Prosecnur",
    message: `Prosecnur va a instalar su motor estadístico (R ${R_MINOR}).`,
    detail:
      "Este paso solo ocurre la primera vez. macOS pedirá tu contraseña para instalarlo en /Library/Frameworks. " +
      "Si ya usas otra versión de R, sigue siendo la versión por defecto. La instalación toma 1 o 2 minutos.",
    buttons: ["Continuar"],
    defaultId: 0,
  });
  await runWithAdminPrivileges(
    rInstallCommand({ rPkg, previousCurrent }),
    `Prosecnur necesita instalar R ${R_MINOR}`
  );
  if (!hasVersionedR()) {
    throw new Error(`El instalador de R terminó pero no aparece ${versionedRResources()}`);
  }
  logger(`[mac-bootstrap] R ${R_MINOR} instalado; R por defecto: ${currentRVersionDir() || "ninguno"}.`);
}

function runRscriptStreaming(rscript, rHome, args, logger) {
  return new Promise((resolve, reject) => {
    const proc = spawn(rscript, args, { stdio: ["ignore", "pipe", "pipe"], env: rEnv(rHome) });
    proc.stdout.on("data", (chunk) => logger(`[Rscript] ${chunk.toString().trimEnd()}`));
    proc.stderr.on("data", (chunk) => logger(`[Rscript err] ${chunk.toString().trimEnd()}`));
    proc.on("error", reject);
    proc.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`Rscript exit ${code}`))));
  });
}

async function installRPackages(runtimeDir, rscript, rHome, logger) {
  const offlineScript = path.join(runtimeDir, "install-r-deps-offline.R");
  const packagesDir = path.join(runtimeDir, "r-packages");
  const libraryDir = path.join(macAppSupportDir(), "r-library");
  fs.mkdirSync(libraryDir, { recursive: true });
  logger(`[mac-bootstrap] Instalando paquetes R desde ${packagesDir}`);
  await runRscriptStreaming(rscript, rHome, [offlineScript, packagesDir, libraryDir], logger);
  logger("[mac-bootstrap] Paquetes R instalados.");
}

// Devuelve el Rscript y el RHOME con que la app corre su R 4.5. Si la carpeta
// de usuario tiene espacios no se puede armar el R home privado: se usa el R
// por defecto solo si ya es 4.5.
function resolvePrivateR(logger) {
  const realResources = versionedRResources();
  const rHome = privateRHomeDir();
  if (/\s/.test(rHome)) {
    if (currentRVersionDir() === rVersionDirName()) {
      logger(`[mac-bootstrap] La carpeta de usuario tiene espacios; se usa el R por defecto (${R_MINOR}).`);
      return { rscript: path.join(realResources, "bin", "Rscript"), rHome: CURRENT_RESOURCES };
    }
    throw new Error(
      `La carpeta de usuario tiene espacios (${os.homedir()}) y el R por defecto no es ${R_MINOR}; ` +
        `Prosecnur no puede usar su propio R ${R_MINOR}.`
    );
  }
  const { rebuilt } = buildPrivateRHome({ realResources, rHome });
  const rscript = path.join(rHome, "bin", "Rscript");
  const version = verifyPrivateR(rscript, rHome);
  logger(`[mac-bootstrap] R de Prosecnur: R ${version} en ${rHome}${rebuilt ? " (armado)" : ""}.`);
  return { rscript, rHome };
}

async function bootstrapMacRuntime({ logger = () => {}, appRoot } = {}) {
  if (process.platform !== "darwin") return { rscriptPath: null, libraryDir: null, rHome: null };
  if (!electron().app.isPackaged) return { rscriptPath: null, libraryDir: null, rHome: null };

  const runtimeDir = path.join(appRoot, "r-mac-runtime");
  const supportDir = macAppSupportDir();
  fs.mkdirSync(supportDir, { recursive: true });

  const rSentinel = path.join(supportDir, "r-framework-installed");
  const pkgSentinel = path.join(supportDir, "r-packages-installed");

  // Paso 1: instalar R 4.5 si su carpeta de versión no existe, aunque haya
  // otro R instalado.
  if (!hasVersionedR()) {
    const arch = detectedArch();
    const pkg = findRPkgInstaller(runtimeDir, arch);
    if (!pkg) {
      throw new Error(`No encontre R-*.pkg para arch ${arch} en ${runtimeDir}`);
    }
    try {
      await installRFramework(pkg, logger);
      fs.writeFileSync(rSentinel, new Date().toISOString());
    } catch (err) {
      // Si el user cancela el password prompt, notificamos y abortamos.
      await electron().dialog.showMessageBox({
        type: "error",
        title: "No se pudo instalar R",
        message: "Prosecnur no puede continuar sin su motor estadístico.",
        detail: `Detalle: ${err.message}\n\nVuelve a abrir Prosecnur cuando puedas dar la contraseña de administrador.`,
        buttons: ["Cerrar"],
      });
      throw err;
    }
  } else if (!fs.existsSync(rSentinel)) {
    // R 4.5 ya estaba instalado por afuera. OK.
    fs.writeFileSync(rSentinel, "pre-existing");
  }

  // Paso 2: R home privado que arranca siempre el R 4.5.
  let privateR;
  try {
    privateR = resolvePrivateR(logger);
  } catch (err) {
    await electron().dialog.showMessageBox({
      type: "error",
      title: "No se pudo preparar R",
      message: `Prosecnur no pudo preparar su R ${R_MINOR}.`,
      detail: `Detalle: ${err.message}\n\nRevisa los logs en ~/Library/Logs/Prosecnur/.`,
      buttons: ["Cerrar"],
    });
    throw err;
  }

  // Paso 3: instalar paquetes R offline si no estan.
  if (!fs.existsSync(pkgSentinel)) {
    try {
      await installRPackages(runtimeDir, privateR.rscript, privateR.rHome, logger);
      fs.writeFileSync(pkgSentinel, new Date().toISOString());
    } catch (err) {
      await electron().dialog.showMessageBox({
        type: "error",
        title: "No se pudieron instalar los paquetes R",
        message: "Faltó algún paquete R durante el setup.",
        detail: `Detalle: ${err.message}\n\nRevisa los logs en ~/Library/Logs/Prosecnur/ o vuelve a abrir Prosecnur para reintentar.`,
        buttons: ["Cerrar"],
      });
      throw err;
    }
  }

  return {
    rscriptPath: privateR.rscript,
    libraryDir: path.join(supportDir, "r-library"),
    rHome: privateR.rHome,
  };
}

module.exports = {
  bootstrapMacRuntime,
  // Expuestos para los tests.
  buildPrivateRHome,
  patchRLauncher,
  privateRHomeDir,
  rInstallCommand,
  versionedRResources,
  CURRENT_RESOURCES,
};
