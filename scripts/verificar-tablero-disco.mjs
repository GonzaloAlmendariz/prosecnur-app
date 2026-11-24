#!/usr/bin/env node
// Verificación del tablero publicado desde el disco (contrato del archivo HTML único, sección 8.3 y 8.4).
//
// Abre un tablero exportado con file://, sin servidor y sin red (Playwright con `offline: true`), espera
// `[data-visor-estado="listo"]`, registra peticiones, consola y errores de página, recorre las pantallas de la
// sección 8.4 y deja una captura por pantalla más `reporte.json` en la carpeta de salida.
//
//   node scripts/verificar-tablero-disco.mjs --carpeta <zip descomprimido> --navegador chromium --salida <dir>
//   node scripts/verificar-tablero-disco.mjs --html <archivo.html> --navegador webkit --salida <dir> --modo humo
//
// Modos: `completo` (pantallas 1 a 3 y 5 a 14), `humo` (abrir, un filtro, página 2, escena con tarjeta, recarga con
// dirección y si `history.replaceState` se rechaza), `dos-filtros` (pantalla 4), `medir` (solo el tiempo hasta
// listo y la memoria, `--veces N`). `--direccion "?pagina=...&filtro=...&recorrido=...&escena=..."` fija la recarga
// de la pantalla 12. `--movimiento-reducido` hace la pasada
// con `reducedMotion: "reduce"` de `--escenas-reducidas N` escenas. `--transicion N` toma tres capturas (90, 260 y
// 520 ms) del paso de la escena N a la siguiente, en lugar de un video.
//
// Falla (código 1) si hay una petición fuera del propio archivo o carpeta, un error de página o de consola, o si en
// el HTML único queda un `script[src]` o un `link[href]`.

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requireFront = createRequire(path.join(RAIZ, "frontend", "package.json"));

export function leerArgumentos(argv) {
  const a = { navegador: "chromium", modo: "completo", veces: 1, escenasReducidas: 4, movimientoReducido: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => argv[++i];
    if (k === "--carpeta") a.carpeta = path.resolve(v());
    else if (k === "--html") a.html = path.resolve(v());
    else if (k === "--navegador") a.navegador = v();
    else if (k === "--salida") a.salida = path.resolve(v());
    else if (k === "--modo") a.modo = v();
    else if (k === "--veces") a.veces = Number(v());
    else if (k === "--movimiento-reducido") a.movimientoReducido = true;
    else if (k === "--escenas-reducidas") a.escenasReducidas = Number(v());
    else if (k === "--direccion") a.direccion = v();
    else if (k === "--transicion") a.transicion = Number(v());
    else throw new Error(`Argumento desconocido: ${k}`);
  }
  if (!!a.carpeta === !!a.html) throw new Error("Pasa --carpeta <dir> o --html <archivo>, uno de los dos.");
  if (!a.salida) throw new Error("Falta --salida <dir>.");
  if (!["chromium", "webkit"].includes(a.navegador)) throw new Error("--navegador es chromium o webkit.");
  if (!["completo", "humo", "dos-filtros", "medir"].includes(a.modo)) throw new Error("--modo es completo, humo, dos-filtros o medir.");
  return a;
}

/** ¿Una petición queda dentro de lo que se abrió? En el HTML único, solo el archivo mismo y `data:`/`blob:`. */
export function peticionPermitida(url, { carpeta, html }) {
  if (url.startsWith("data:") || url.startsWith("blob:") || url === "about:blank") return true;
  if (!url.startsWith("file://")) return false;
  const ruta = decodeURIComponent(new URL(url).pathname);
  if (html) return ruta === html;
  const dentro = path.relative(carpeta, ruta);
  return !dentro.startsWith("..") && !path.isAbsolute(dentro);
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function listo(page, timeout = 60000) {
  await page.waitForSelector('[data-visor-estado="listo"]', { timeout });
}

/** Espera a que la vista se asiente: listo y sin animaciones finitas en curso (tope 8 s). */
async function asentar(page) {
  await listo(page).catch(() => {});
  const t0 = Date.now();
  while (Date.now() - t0 < 8000) {
    const enCurso = await page.evaluate(() =>
      document.getAnimations().filter((x) => x.playState === "running" && Number.isFinite(x.effect?.getComputedTiming?.().endTime ?? Infinity)).length,
    );
    if (!enCurso) break;
    await esperar(150);
  }
  await esperar(250);
}

function nombreArchivo(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

export async function verificar(op) {
  const pw = requireFront("playwright");
  const tipo = pw[op.navegador];
  fs.mkdirSync(op.salida, { recursive: true });
  const archivo = op.html ?? path.join(op.carpeta, "index.html");
  const url = pathToFileURL(archivo).href;
  const reporte = { entrada: op.html ? { html: op.html } : { carpeta: op.carpeta }, navegador: op.navegador, modo: op.modo, url, pantallas: [], peticionesFuera: [], peticiones: 0, consola: [], erroresDePagina: [], recursosExternos: null, aperturas: [], hallazgos: [], ok: true };
  const anota = (pantalla, datos) => { reporte.pantallas.push({ pantalla, ...datos }); console.log(`[${pantalla}] ${JSON.stringify(datos).slice(0, 600)}`); };
  const hallazgo = (texto) => { reporte.hallazgos.push(texto); console.log(`HALLAZGO ${texto}`); };

  // PLAYWRIGHT_WEBKIT_PATH: un WebKit ya descargado de otra revisión (la 1.60 pide webkit-2287; en la máquina está la 2311).
  const lanzar = op.navegador === "chromium" ? { args: ["--enable-precise-memory-info"] } : process.env.PLAYWRIGHT_WEBKIT_PATH ? { executablePath: process.env.PLAYWRIGHT_WEBKIT_PATH } : {};
  const browser = await tipo.launch(lanzar);
  // WebKit con `offline: true` no abre file:// ("WebKit encountered an internal error", Playwright 1.60 con webkit-2311):
  // ahí la red se corta abortando toda petición http(s) o ws(s); las peticiones se registran igual.
  const sinRedPorRuta = op.navegador === "webkit";
  const nuevoContexto = async (extra = {}) => {
    const ctx = await browser.newContext({ offline: !sinRedPorRuta, viewport: { width: 1440, height: 1000 }, acceptDownloads: true, ...extra });
    if (sinRedPorRuta) await ctx.route(/^(https?|wss?):/, (r) => r.abort("internetdisconnected"));
    return ctx;
  };
  reporte.sinRed = sinRedPorRuta ? "peticiones http(s) abortadas por ruta" : "offline: true";
  const vigilar = (page, etiqueta) => {
    page.on("request", (r) => {
      reporte.peticiones++;
      if (!peticionPermitida(r.url(), { carpeta: op.carpeta, html: op.html })) reporte.peticionesFuera.push({ etiqueta, url: r.url() });
    });
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") reporte.consola.push({ etiqueta, tipo: m.type(), texto: m.text() }); });
    page.on("pageerror", (e) => reporte.erroresDePagina.push({ etiqueta, texto: e.message }));
  };
  const captura = async (page, nombre, opciones = {}) => {
    const p = path.join(op.salida, `${nombreArchivo(nombre)}.png`);
    await page.screenshot({ path: p, ...opciones });
    return p;
  };
  const abrir = async (page, sufijo = "") => {
    const t0 = Date.now();
    await page.goto(url + sufijo);
    await listo(page, 120000);
    const ms = Date.now() - t0;
    const heap = await page.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize : null));
    return { ms, heap };
  };
  const estado = (page) => page.evaluate(() => {
    const raiz = document.querySelector("[data-visor-estado]");
    return {
      estado: raiz?.getAttribute("data-visor-estado"), vista: raiz?.getAttribute("data-visor-vista"), href: location.href,
      titulo: document.querySelector(".visor-cabecera h1")?.textContent?.trim() ?? null,
      casos: document.querySelector(".visor-casos")?.textContent?.trim() ?? null,
      pestanaActiva: document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim() ?? null,
    };
  });
  const textoPagina = (page) => page.evaluate(() => document.querySelector(".visor-pagina")?.innerText ?? "");

  try {
    if (op.modo === "medir") {
      for (let i = 0; i < op.veces; i++) {
        const ctx = await nuevoContexto();
        const page = await ctx.newPage();
        vigilar(page, `apertura-${i + 1}`);
        reporte.aperturas.push(await abrir(page));
        await ctx.close();
      }
    } else {
      const ctx = await nuevoContexto();
      const page = await ctx.newPage();
      vigilar(page, "principal");
      const apertura = await abrir(page);
      reporte.aperturas.push(apertura);
      await asentar(page);
      reporte.recursosExternos = await page.evaluate(() => document.querySelectorAll("script[src], link[href]").length);
      if (op.html && reporte.recursosExternos !== 0) hallazgo(`El HTML único trae ${reporte.recursosExternos} script[src] o link[href].`);
      const paginas = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent.trim()));
      const paginasIds = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => (t.id || "").replace(/^.*pestana-/, "")));

      // Pantalla 1: página 1 sin filtro.
      if (op.modo !== "dos-filtros") {
        const logos = await page.evaluate(() => [...document.querySelectorAll(".visor-logos img")].map((i) => ({ alt: i.alt, ancho: i.naturalWidth, data: i.src.startsWith("data:"), src: i.src.slice(0, 60) })));
        const e1 = await estado(page);
        if (!e1.titulo) hallazgo("Pantalla 1: el tablero no muestra título.");
        if (!logos.length || logos.some((l) => l.ancho === 0)) hallazgo(`Pantalla 1: logos sin dibujar (${JSON.stringify(logos)}).`);
        if (op.html && logos.some((l) => !l.data)) hallazgo("Pantalla 1: en el HTML único un logo no viene de data:.");
        anota("01-pagina-1", { ...e1, logos, paginas, apertura, captura: await captura(page, "01-pagina-1-sin-filtro", { fullPage: true }) });
      }

      const irAPagina = async (nombre) => {
        await page.getByRole("tab", { name: nombre, exact: true }).click();
        await asentar(page);
      };
      const slots = await page.evaluate(() => [...document.querySelectorAll(".tb-filtros-slot")].map((s) => ({ variable: s.getAttribute("data-slot"), oculto: s.hidden, forma: s.querySelector(".tb-filtro")?.getAttribute("data-forma") })));
      // Elige la categoría i (0 = primera, -1 = última) de un filtro en la barra.
      const elegirCategoria = async (variable, cual) => {
        const masAbierto = await page.evaluate((v) => document.querySelector(`.tb-filtros-slot[data-slot="${v}"]`)?.hidden ?? false, variable);
        let raiz = page.locator(`.tb-filtros-slot[data-slot="${variable}"]`);
        if (masAbierto) {
          if ((await page.locator(".tb-filtros-mas-boton").getAttribute("aria-expanded")) !== "true") await page.locator(".tb-filtros-mas-boton").click();
          const indice = (await page.evaluate(() => [...document.querySelectorAll(".tb-filtros-slot")].filter((s) => s.hidden).map((s) => s.getAttribute("data-slot")))).indexOf(variable);
          raiz = page.locator(".tb-filtros-mas-fila").nth(indice);
        }
        const forma = await raiz.locator(".tb-filtro").getAttribute("data-forma");
        let etiqueta;
        if (forma === "desplegable") {
          const opciones = await raiz.locator("select option:not([disabled])").evaluateAll((os) => os.filter((o) => o.value).map((o) => ({ v: o.value, t: o.textContent })));
          const o = cual === 0 ? opciones[0] : opciones[opciones.length - 1];
          await raiz.locator("select").selectOption(o.v);
          etiqueta = o.t;
        } else {
          const botones = raiz.locator(forma === "segmentado" ? '[role="radio"]:not([disabled])' : "button.tb-ficha:not([disabled])");
          const n = await botones.count();
          const desde = forma === "segmentado" ? 1 : 0; // el primero del segmentado es "Todos"
          const b = botones.nth(cual === 0 ? desde : n - 1);
          etiqueta = (await b.textContent()).trim();
          await b.click();
        }
        await asentar(page);
        return { forma, etiqueta };
      };
      const quitarFiltros = async () => {
        const q = page.locator(".tb-filtros-quitar");
        if (await q.count()) { await q.click(); await asentar(page); }
      };
      const avisos = () => page.evaluate(() => [...document.querySelectorAll(".visor-pagina .tb-bloque")].map((b) => {
        const t = b.innerText;
        const m = t.match(/[^\n]*(pocos casos|menos de \d+|base pequeña|no se muestra|se omite|omitid|no alcanza|sin casos)[^\n]*/i);
        return m ? { tipo: b.getAttribute("data-tipo"), aviso: m[0].trim().slice(0, 160) } : null;
      }).filter(Boolean));
      const trazos = () => page.evaluate(() => [...document.querySelectorAll(".visor-pagina .tb-bloque")].filter((b) => /mapa|areas/.test(b.getAttribute("data-tipo") ?? "")).map((b) => ({ tipo: b.getAttribute("data-tipo"), trazos: b.querySelectorAll("svg path").length, marcados: b.querySelectorAll('svg .is-marcada, svg .is-resaltada, svg .is-acercado').length })));

      if (op.modo === "dos-filtros") {
        // Pantalla 4: un par por combinación de variables, primera categoría de cada una.
        const sinFiltro = await textoPagina(page);
        const variables = slots.map((s) => s.variable);
        for (let i = 0; i < variables.length; i++) {
          for (let j = i + 1; j < variables.length; j++) {
            const a = await elegirCategoria(variables[i], 0);
            const b = await elegirCategoria(variables[j], -1);
            const e = await estado(page);
            const cambia = (await textoPagina(page)) !== sinFiltro;
            const av = await avisos();
            if (!e.href.includes(encodeURIComponent(`${variables[i]}:`).replace("%3A", ":")) && !decodeURIComponent(e.href).includes(variables[j])) hallazgo(`Pantalla 4: la dirección no lleva los dos filtros (${e.href}).`);
            anota(`04-${variables[i]}-${variables[j]}`, { a, b, casos: e.casos, cambiaLaPagina: cambia, avisos: av, captura: await captura(page, `04-dos-filtros-${variables[i]}-${variables[j]}`, { fullPage: true }) });
            await quitarFiltros();
          }
        }
      } else {
        // Pantalla 2: página 2.
        if (paginas.length > 1) {
          await irAPagina(paginas[1]);
          const tz = await trazos();
          if (tz.some((t) => t.trazos === 0)) hallazgo(`Pantalla 2: un mapa o áreas sin trazos (${JSON.stringify(tz)}).`);
          anota("02-pagina-2", { ...(await estado(page)), trazos: tz, captura: await captura(page, "02-pagina-2", { fullPage: true }) });
        }
        if (op.modo === "humo") {
          // Humo: un filtro en la página 2 (el primero), su primera categoría.
          const v = slots[0]?.variable;
          if (v) {
            const r = await elegirCategoria(v, 0);
            anota("03-un-filtro", { variable: v, ...r, ...(await estado(page)), trazos: await trazos(), captura: await captura(page, `03-filtro-${v}-primera`, { fullPage: true }) });
            await quitarFiltros();
          }
        } else {
          // Pantalla 3: cada filtro, primera y última categoría, en las dos páginas.
          for (const [ix, nombre] of paginas.entries()) {
            await irAPagina(nombre);
            const sinFiltro = await textoPagina(page);
            const casosSin = (await estado(page)).casos;
            for (const s of slots) {
              for (const cual of [0, -1]) {
                const r = await elegirCategoria(s.variable, cual);
                const e = await estado(page);
                const cambia = (await textoPagina(page)) !== sinFiltro;
                if (!cambia) hallazgo(`Pantalla 3: ${s.variable} = ${r.etiqueta} no cambia las cifras de ${nombre}.`);
                if (e.casos === casosSin) hallazgo(`Pantalla 3: ${s.variable} = ${r.etiqueta} no cambia el texto de casos en ${nombre} ("${e.casos}").`);
                const extra = ix === 1 ? { trazos: await trazos() } : {};
                anota(`03-${ix + 1}-${s.variable}-${cual === 0 ? "primera" : "ultima"}`, { pagina: nombre, ...r, casos: e.casos, cambiaLaPagina: cambia, avisos: await avisos(), ...extra, captura: await captura(page, `03-p${ix + 1}-${s.variable}-${cual === 0 ? "primera" : "ultima"}`, { fullPage: true }) });
                await quitarFiltros();
              }
            }
          }
          await irAPagina(paginas[0]);

          // Pantalla 5: resaltado con un clic en una barra.
          const fila = page.locator('.visor-pagina .tb-bloque[data-tipo="barras"] .tb-barra-pista').first();
          if (await fila.count()) {
            await fila.click();
            await asentar(page);
            const ficha = await page.locator(".tb-resaltado").innerText().catch(() => null);
            const resaltados = await page.evaluate(() => document.querySelectorAll(".visor-pagina .is-resaltada, .visor-pagina [data-resaltada], .visor-pagina .is-apagada, .visor-pagina [data-atenuada]").length);
            if (!ficha) hallazgo("Pantalla 5: el clic en una barra no deja la ficha del resaltado.");
            anota("05-resaltado", { ficha, marcasEnOtrosBloques: resaltados, captura: await captura(page, "05-resaltado", { fullPage: true }) });
            const quitar = page.locator(".tb-resaltado button").first();
            if (await quitar.count()) { await quitar.click(); await asentar(page); }
          }

          // Pantalla 6: imagen de la página.
          try {
            const [descarga] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), page.getByRole("button", { name: /Imagen de la página/ }).click()]);
            const destino = path.join(op.salida, `06-imagen-de-la-pagina-${descarga.suggestedFilename()}`);
            await descarga.saveAs(destino);
            anota("06-imagen", { archivo: destino, bytes: fs.statSync(destino).size });
          } catch (e) {
            hallazgo(`Pantalla 6: no se descargó la imagen de la página (${e.message.split("\n")[0]}).`);
          }

          // Pantalla 7: vistas guardadas, qué enlace se copia.
          try {
            await page.evaluate(() => {
              window.__copiado = [];
              const orig = navigator.clipboard?.writeText?.bind(navigator.clipboard);
              try { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.__copiado.push(t); if (orig) { try { await orig(t); } catch { /* sin permiso */ } } } } }); } catch { /* sin redefinir */ }
              const exec = document.execCommand.bind(document);
              document.execCommand = (c, ...r) => { if (c === "copy") window.__copiado.push(document.getSelection()?.toString() ?? ""); return exec(c, ...r); };
            });
            await page.locator(".tb-vistas-marco > button").first().click();
            await esperar(500);
            const panel = await page.evaluate(() => document.querySelector('[role="dialog"], .tb-vistas, [class*="vistas"]')?.innerText?.slice(0, 600) ?? null);
            const shot = await captura(page, "07-vistas-guardadas");
            const copiar = page.getByRole("button", { name: /Copiar/ }).first();
            if (await copiar.count()) { await copiar.click(); await esperar(400); }
            const copiado = await page.evaluate(() => window.__copiado);
            const campos = await page.evaluate(() => [...document.querySelectorAll("input, a[href]")].map((x) => x.value || x.getAttribute("href")).filter((x) => x && /pagina=|file:/.test(x)));
            anota("07-vistas", { panel, copiado, enlacesVisibles: campos, captura: shot });
            if (copiado.some((t) => t.startsWith("null"))) hallazgo(`Pantalla 7: el enlace copiado empieza por "null" (${copiado[0]}).`);
            await page.keyboard.press("Escape");
            await esperar(300);
          } catch (e) {
            hallazgo(`Pantalla 7: no se pudo abrir Vistas guardadas (${e.message.split("\n")[0]}).`);
          }

          // Pantalla 13: pantalla completa.
          try {
            await page.getByRole("button", { name: /Pantalla completa/ }).first().click();
            await esperar(800);
            const dentro = await page.evaluate(() => !!document.fullscreenElement);
            const shot = await captura(page, "13-pantalla-completa");
            await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
            await esperar(500);
            const fuera = await page.evaluate(() => !document.fullscreenElement);
            anota("13-pantalla-completa", { entra: dentro, sale: fuera, captura: shot });
            if (!dentro) hallazgo("Pantalla 13: el botón no puso el tablero en pantalla completa (puede ser el navegador sin ventana).");
          } catch (e) {
            hallazgo(`Pantalla 13: ${e.message.split("\n")[0]}`);
          }
        }

        // Pantalla 8: entrada de recorridos.
        await irAPagina(paginas[0]);
        const entrada = page.locator(".visor-recorrido-entrada").first();
        const nEntradas = await page.locator(".visor-recorrido-entrada").count();
        if (!nEntradas) hallazgo("Pantalla 8: la cabecera no ofrece recorridos.");
        if (op.modo === "completo") anota("08-entrada-recorridos", { recorridos: await page.locator(".visor-recorridos").innerText().catch(() => null), captura: await captura(page, "08-entrada-recorridos") });
        await entrada.click();
        await asentar(page);
        await page.locator(".visor-recorrido-barra").getByRole("button", { name: /Presentar/ }).click();
        await page.waitForSelector(".tb-pres-cuenta", { timeout: 30000 });
        await asentar(page);

        // Pantalla 9: cada escena, presentando, con Siguiente.
        const total = Number((await page.locator(".tb-pres-cuenta").innerText()).split(" de ")[1]);
        const escenas = [];
        let conTarjeta = null;
        for (let n = 0; n < total; n++) {
          const cuenta = await page.locator(".tb-pres-cuenta").innerText();
          const info = await page.evaluate(() => {
            const l = document.querySelector(".tb-pres-lamina.is-escena:not([hidden])") ?? document.querySelector(".tb-pres-caja");
            const q = new URLSearchParams(location.search);
            return {
              escena: q.get("escena"), titular: l?.querySelector("h1,h2,h3")?.textContent?.trim()?.slice(0, 120) ?? null,
              bloques: l?.querySelectorAll(".tb-bloque").length ?? 0, tarjetas: l?.querySelectorAll(".tb-tarj").length ?? 0,
              lineasDeTarjeta: l?.querySelectorAll(".tb-tarj .tb-tarj-pista").length ?? 0,
              imagenes: [...(document.querySelector(".tb-pres-cuerpo")?.querySelectorAll("img") ?? l?.querySelectorAll("img") ?? [])].map((i) => ({ ancho: i.naturalWidth, data: i.src.startsWith("data:"), visible: i.getBoundingClientRect().width > 0 })),
              avisoSinBloque: /fuera del paquete|no viaja|no está en el paquete/i.test(l?.innerText ?? ""),
            };
          });
          if (info.imagenes.some((i) => i.ancho === 0)) hallazgo(`Pantalla 9: escena ${cuenta} con una imagen sin dibujar.`);
          if (info.avisoSinBloque) hallazgo(`Pantalla 9: escena ${cuenta} dice que un bloque no está en el paquete.`);
          if (info.tarjetas && conTarjeta === null) conTarjeta = info.escena;
          const shot = op.modo === "completo" || (info.tarjetas && escenas.every((e) => !e.tarjetas)) ? await captura(page, `09-escena-${String(n + 1).padStart(2, "0")}-${info.escena ?? "x"}`) : null;
          escenas.push({ cuenta, ...info, captura: shot });
          if (n < total - 1) {
            const antes = cuenta;
            if (op.transicion === n + 1) {
              // Movimiento sin video: tres capturas durante el paso a la escena siguiente.
              await page.getByRole("button", { name: /siguiente$/i }).first().click();
              const marcas = [];
              for (const ms of [90, 260, 520]) {
                await esperar(ms - (marcas.at(-1) ?? 0));
                marcas.push(ms);
                await captura(page, `10-transicion-${n + 1}-a-${n + 2}-${ms}ms`);
              }
              anota("10-transicion", { desde: n + 1, marcasMs: marcas });
              await asentar(page);
              if ((await page.locator(".tb-pres-cuenta").innerText()) !== antes) continue;
            }
            for (let k = 0; k < 6; k++) { // una escena por partes pide varios Siguiente
              await page.getByRole("button", { name: /siguiente$/i }).first().click();
              await asentar(page);
              if ((await page.locator(".tb-pres-cuenta").innerText()) !== antes) break;
            }
          }
        }
        anota("09-escenas", { total, escenas });
        if (escenas.length !== total) hallazgo(`Pantalla 9: se vieron ${escenas.length} de ${total} escenas.`);

        // Pantalla 11: presentar y salir con Esc.
        await page.keyboard.press("Escape");
        await asentar(page);
        const trasEsc = await estado(page);
        if (trasEsc.vista !== "recorrido") hallazgo(`Pantalla 11: Esc no vuelve al guion (vista=${trasEsc.vista}).`);
        anota("11-presentar-y-salir", { ...trasEsc, captura: op.modo === "completo" ? await captura(page, "11-tras-esc-guion") : null });

        // Pantalla 12: recarga con dirección.
        const filtroVar = slots[0]?.variable;
        const direccion = op.direccion ?? `?pagina=${paginasIds[1] ?? paginasIds[0]}&filtro=${filtroVar}:1&recorrido=r1&escena=${conTarjeta ?? ""}`;
        await page.goto(url + direccion);
        await asentar(page);
        const recargada = await estado(page);
        const shot12 = await captura(page, "12-recarga-con-direccion");
        if (recargada.vista !== "recorrido") hallazgo(`Pantalla 12: la recarga con dirección no abre el recorrido (${recargada.vista}).`);
        await page.locator(".visor-recorrido-barra").getByRole("button", { name: /Volver al tablero/ }).click();
        await asentar(page);
        const alVolver = await estado(page);
        const filtroActivo = await page.evaluate(() => [...document.querySelectorAll(".tb-filtro.is-activo")].map((f) => f.innerText.split("\n")[0]));
        anota("12-recarga", { direccion, recargada, alVolver, filtroActivo, captura: shot12, capturaAlVolver: await captura(page, "12-al-volver-al-tablero") });

        // replaceState en file:
        const rs = await page.evaluate(() => {
          try { history.replaceState(null, "", "?pagina=prueba"); const ok = location.search; history.replaceState(null, "", location.pathname); return { acepta: true, search: ok }; } catch (e) { return { acepta: false, error: String(e) }; }
        });
        const vivo = await page.evaluate(() => !!document.querySelector("[data-visor-estado]"));
        anota("12b-replaceState", { ...rs, visorVivo: vivo });

        // Pantalla 14: 1024x600, portada, página 2 y una escena con tarjeta.
        if (op.modo === "completo") {
          await page.setViewportSize({ width: 1024, height: 600 });
          await page.goto(url);
          await asentar(page);
          const geom = () => page.evaluate(() => ({ anchoDoc: document.documentElement.scrollWidth, ancho: innerWidth }));
          anota("14-1024-portada", { ...(await geom()), captura: await captura(page, "14-1024-pagina-1") });
          if (paginas.length > 1) { await irAPagina(paginas[1]); anota("14-1024-pagina-2", { ...(await geom()), captura: await captura(page, "14-1024-pagina-2") }); }
          await page.goto(`${url}?recorrido=r1&escena=${encodeURIComponent(conTarjeta ?? "e13")}&presentar=1`);
          await page.waitForSelector(".tb-pres-cuenta", { timeout: 30000 });
          await asentar(page);
          anota("14-1024-escena-tarjeta", { ...(await geom()), captura: await captura(page, "14-1024-escena-con-tarjeta") });
          await page.setViewportSize({ width: 1440, height: 1000 });
        }
      }
      await ctx.close();

      // Pantalla 10: movimiento reducido, unas escenas.
      if (op.movimientoReducido) {
        const ctx2 = await nuevoContexto({ reducedMotion: "reduce" });
        const p2 = await ctx2.newPage();
        vigilar(p2, "movimiento-reducido");
        await p2.goto(`${url}?recorrido=r1&presentar=1`);
        await p2.waitForSelector(".tb-pres-cuenta", { timeout: 60000 });
        const pasos = [];
        for (let n = 0; n < op.escenasReducidas; n++) {
          await esperar(120); // sin asentar: con movimiento reducido la escena tiene que estar ya en su estado final
          const enCurso = await p2.evaluate(() => document.getAnimations().filter((x) => x.playState === "running").length);
          pasos.push({ cuenta: await p2.locator(".tb-pres-cuenta").innerText(), animacionesEnCurso: enCurso, movimiento: await p2.evaluate(() => document.querySelector(".tb-pres")?.getAttribute("data-movimiento") ?? document.querySelector("[data-movimiento]")?.getAttribute("data-movimiento") ?? null), captura: await captura(p2, `10-reducido-${n + 1}`) });
          await p2.getByRole("button", { name: /siguiente$/i }).first().click();
        }
        anota("10-movimiento-reducido", { pasos });
        await ctx2.close();
      }
    }
  } catch (e) {
    reporte.ok = false;
    reporte.hallazgos.push(`La corrida se cortó: ${e.message.split("\n")[0]}`);
    console.error(e);
  } finally {
    await browser.close();
  }
  if (reporte.peticionesFuera.length) reporte.ok = false;
  if (reporte.erroresDePagina.length) reporte.ok = false;
  if (reporte.consola.some((c) => c.tipo === "error")) reporte.ok = false;
  if (op.html && reporte.recursosExternos !== null && reporte.recursosExternos !== 0) reporte.ok = false;
  fs.writeFileSync(path.join(op.salida, "reporte.json"), JSON.stringify(reporte, null, 2));
  console.log(`\nok=${reporte.ok} peticiones=${reporte.peticiones} fuera=${reporte.peticionesFuera.length} consola=${reporte.consola.length} erroresDePagina=${reporte.erroresDePagina.length} hallazgos=${reporte.hallazgos.length}`);
  return reporte;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const op = leerArgumentos(process.argv.slice(2));
  const r = await verificar(op);
  process.exit(r.ok ? 0 : 1);
}
