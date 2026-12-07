const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const {
  buildPrivateRHome,
  patchRLauncher,
  privateRHomeDir,
  rInstallCommand,
  versionedRResources,
  CURRENT_RESOURCES,
} = require("../mac-bootstrap.cjs");

// Cabecera de bin/R tal como la trae el R de CRAN para macOS: las cuatro rutas
// apuntan al R por defecto (Current), no a la carpeta de su versión.
const LAUNCHER = [
  "#!/bin/sh",
  "# Shell wrapper for R executable.",
  "",
  `R_HOME_DIR=${CURRENT_RESOURCES}`,
  'if test "${R_HOME_DIR}" = "/Library/Frameworks/lib/R"; then',
  "  :",
  "fi",
  'R_HOME="${R_HOME_DIR}"',
  "export R_HOME",
  `R_SHARE_DIR=${CURRENT_RESOURCES}/share`,
  "export R_SHARE_DIR",
  `R_INCLUDE_DIR=${CURRENT_RESOURCES}/include`,
  "export R_INCLUDE_DIR",
  `R_DOC_DIR=${CURRENT_RESOURCES}/doc`,
  "export R_DOC_DIR",
  'exec "${R_HOME}/bin/exec/R" "$@"',
  "",
].join("\n");

function fakeFramework() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "r-framework-"));
  const resources = versionedRResources({ frameworkRoot: root, arch: "arm64" });
  fs.mkdirSync(path.join(resources, "bin", "exec"), { recursive: true });
  fs.mkdirSync(path.join(resources, "library", "base"), { recursive: true });
  fs.mkdirSync(path.join(resources, "etc"), { recursive: true });
  fs.writeFileSync(path.join(resources, "bin", "R"), LAUNCHER, { mode: 0o755 });
  fs.writeFileSync(path.join(resources, "bin", "Rscript"), "binario", { mode: 0o755 });
  fs.writeFileSync(path.join(resources, "bin", "exec", "R"), "binario", { mode: 0o755 });
  return { root, resources };
}

test("patchRLauncher apunta las cuatro rutas de bin/R al R home privado", () => {
  const { patched, replaced } = patchRLauncher(LAUNCHER, "/Users/u/Library/Prosecnur/r-home-4.5-arm64");
  assert.equal(replaced, 4);
  assert.match(patched, /^R_HOME_DIR=\/Users\/u\/Library\/Prosecnur\/r-home-4\.5-arm64$/m);
  assert.match(patched, /^R_SHARE_DIR=\/Users\/u\/Library\/Prosecnur\/r-home-4\.5-arm64\/share$/m);
  assert.match(patched, /^R_INCLUDE_DIR=\/Users\/u\/Library\/Prosecnur\/r-home-4\.5-arm64\/include$/m);
  assert.match(patched, /^R_DOC_DIR=\/Users\/u\/Library\/Prosecnur\/r-home-4\.5-arm64\/doc$/m);
  assert.doesNotMatch(patched, new RegExp(`=${CURRENT_RESOURCES}`));
  // El resto del script queda igual.
  assert.match(patched, /exec "\$\{R_HOME\}\/bin\/exec\/R" "\$@"/);
})

test("patchRLauncher falla si bin/R no trae R_HOME_DIR hacia el R por defecto", () => {
  assert.throws(
    () => patchRLauncher(LAUNCHER.replace(`R_HOME_DIR=${CURRENT_RESOURCES}`, "R_HOME_DIR=/opt/otro"), "/tmp/rhome"),
    /no tiene el formato esperado/
  );
});

test("buildPrivateRHome enlaza la carpeta real de R 4.5 y solo reescribe bin/R", () => {
  const { root, resources } = fakeFramework();
  const rHome = path.join(root, "home", "Library", "Prosecnur", "r-home-4.5-arm64");
  assert.deepEqual(buildPrivateRHome({ realResources: resources, rHome }), { rebuilt: true });

  assert.equal(fs.readlinkSync(path.join(rHome, "library")), path.join(resources, "library"));
  assert.equal(fs.readlinkSync(path.join(rHome, "etc")), path.join(resources, "etc"));
  assert.equal(fs.readlinkSync(path.join(rHome, "bin", "Rscript")), path.join(resources, "bin", "Rscript"));
  assert.equal(fs.readlinkSync(path.join(rHome, "bin", "exec")), path.join(resources, "bin", "exec"));
  const launcher = path.join(rHome, "bin", "R");
  assert.ok(!fs.lstatSync(launcher).isSymbolicLink());
  assert.match(fs.readFileSync(launcher, "utf8"), new RegExp(`^R_HOME_DIR=${rHome}$`, "m"));
  assert.ok(fs.statSync(launcher).mode & 0o100);
  // La instalación de R no se toca.
  assert.equal(fs.readFileSync(path.join(resources, "bin", "R"), "utf8"), LAUNCHER);

  // Sin cambios en el R real no se rehace; si bin/R cambia, sí.
  assert.deepEqual(buildPrivateRHome({ realResources: resources, rHome }), { rebuilt: false });
  const later = new Date(Date.now() + 5000);
  fs.utimesSync(path.join(resources, "bin", "R"), later, later);
  assert.deepEqual(buildPrivateRHome({ realResources: resources, rHome }), { rebuilt: true });
  assert.deepEqual(
    fs.readdirSync(path.dirname(rHome)).filter((entry) => entry.startsWith(".r-home-")),
    []
  );
});

test("buildPrivateRHome rechaza una carpeta con espacios", () => {
  const { root, resources } = fakeFramework();
  assert.throws(
    () => buildPrivateRHome({ realResources: resources, rHome: path.join(root, "Application Support", "r") }),
    /no puede tener espacios/
  );
});

test("privateRHomeDir vive fuera de Application Support y nombra la versión", () => {
  assert.equal(
    privateRHomeDir({ homeDir: "/Users/ulises", arch: "arm64" }),
    "/Users/ulises/Library/Prosecnur/r-home-4.5-arm64"
  );
  assert.equal(
    privateRHomeDir({ homeDir: "/Users/ulises", arch: "x86_64" }),
    "/Users/ulises/Library/Prosecnur/r-home-4.5-x86_64"
  );
});

test("rInstallCommand devuelve como R por defecto el que tenía el usuario", () => {
  const cmd = rInstallCommand({
    rPkg: "/Applications/Prosecnur.app/Contents/Resources/Internals/r-mac-runtime/R-4.5.1-arm64.pkg",
    previousCurrent: "4.6-arm64",
    frameworkRoot: "/Library/Frameworks/R.framework",
    arch: "arm64",
  });
  assert.equal(
    cmd,
    "/usr/sbin/installer -pkg '/Applications/Prosecnur.app/Contents/Resources/Internals/r-mac-runtime/R-4.5.1-arm64.pkg' -target / && " +
      "if [ -d '/Library/Frameworks/R.framework/Versions/4.6-arm64' ]; then " +
      "ln -sfn '4.6-arm64' '/Library/Frameworks/R.framework/Versions/Current'; fi"
  );
  for (const previousCurrent of [null, "4.5-arm64", "../x"]) {
    assert.doesNotMatch(
      rInstallCommand({ rPkg: "/tmp/R.pkg", previousCurrent, arch: "arm64" }),
      /ln -sfn/,
      String(previousCurrent)
    );
  }
});

// Con el R 4.5 real de la máquina (si está): el Rscript del R home privado
// arranca R 4.5 y R.home() es el R home privado, de modo que los procesos que
// R lanza (callr usa R.home("bin")/R) siguen en el mismo R.
const REAL_RESOURCES = versionedRResources({ arch: process.arch === "arm64" ? "arm64" : "x86_64" });
test("el R home privado arranca el R 4.5 real", {
  skip: !fs.existsSync(path.join(REAL_RESOURCES, "bin", "exec", "R")) && "sin R 4.5 en esta máquina",
}, () => {
  const rHome = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "prosecnur-rhome-")), "r-home-4.5");
  buildPrivateRHome({ realResources: REAL_RESOURCES, rHome });
  const env = { ...process.env, RHOME: rHome };
  delete env.R_HOME;
  const out = execFileSync(path.join(rHome, "bin", "Rscript"), [
    "-e",
    [
      "child <- system2(file.path(R.home('bin'), 'R'), c('--no-echo', '-e', shQuote('cat(R.home())')), stdout = TRUE)",
      "cat(paste0(R.version$major, '.', R.version$minor), R.home(), .Library, tail(child, 1), sep = '|')",
    ].join("; "),
  ], { env, encoding: "utf8" });
  const [version, home, baseLibrary, childHome] = out.trim().split("|");
  assert.match(version, /^4\.5\./);
  assert.equal(home, rHome);
  assert.equal(baseLibrary, path.join(rHome, "library"));
  assert.equal(childHome, rHome);
});
