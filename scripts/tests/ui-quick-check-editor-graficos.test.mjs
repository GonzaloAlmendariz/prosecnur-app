// El editor de un gráfico ocupa toda la ventana: mientras se edita salen el riel, la barra de Láminas y el menú del
// estudio, y la mesa toma su lugar. Las reglas que lo hacen nombran contenedores de GraficosPage, y un contenedor nuevo
// las dejó sin efecto: el editor quedó en la columna del riel, de 56 px. Aquí se arma el árbol con las clases que hoy
// tiene la página, se cargan las hojas reales y se mide.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const SRC = new URL("../../frontend/src/", import.meta.url);
const leer = (rel) => fs.readFileSync(new URL(rel, SRC), "utf8");
const { chromium } = createRequire(new URL("../../frontend/package.json", import.meta.url))("@playwright/test");

const pagina = leer("features/graficos/GraficosPage.tsx");
const clase = (patron, que) => {
  const hallada = pagina.match(patron)?.[1];
  assert.ok(hallada, `No se encontró ${que} en GraficosPage.tsx`);
  return hallada;
};
const marco = clase(/<AdaptiveSplitView[\s\S]*?className="([^"]+)"/, "la clase del marco");
// El primer hijo del marco es el que AdaptiveSplitView convierte en `pulso-adaptive-main`.
const principal = clase(/\/>\s*\)\}\s*>\s*<div\s[^>]*?className="([^"]+)"/, "la clase del panel principal");
const pestana = clase(/id="graficos-panel"\s*className="([^"]+)"/, "la clase de la pestaña");
assert.match(leer("features/graficos/laminas/BarraLaminas.tsx"), /className="pulso-f6-barra-host"/);

const arbol = (editando) => `<!doctype html><body style="margin:0"><div class="pulso-shell" style="height:100vh">
  <main class="pulso-main pulso-main--viewport pulso-main--processing"><div class="pulso-main-inner"><div class="pulso-route-surface"><div class="pulso-page-frame pulso-page-frame--normal pulso-page-frame--layout-workbench pulso-page-frame--scroll-panels pulso-graficos-frame">
    <div class="pulso-page-frame-body pulso-page-frame-body--fill"><section class="pulso-adaptive-split pulso-adaptive-split--workbench ${marco}">
      <div class="pulso-adaptive-rail"></div>
      <div class="pulso-adaptive-main ${principal}">
        <div class="pulso-f6-barra-host">Láminas</div>
        <div id="graficos-panel" class="${pestana}"><div class="pulso-f6-laminas-host">
          <div class="pulso-f6-laminas is-sin-estructura${editando ? " is-editando is-inspector-abierto" : " is-sin-inspector"}"></div>
        </div></div>
      </div>
    </section></div></div></div></div></main></div></body>`;

const HOJAS = [
  "app/theme.css", "features/graficos/v2/styles/editor-v2.css", "features/graficos/graficosPestanas.css",
  "features/graficos/laminas/barraLaminas.css", "features/graficos/laminas/laminasWorkbench.css",
  "features/graficos/laminas/editorGrafico/mesaEdicion.css",
];

test("el editor de un gráfico ocupa todo el ancho y oculta la barra de Láminas", async () => {
  const navegador = await chromium.launch();
  try {
    for (const [width, height] of [[1440, 1000], [1024, 600]]) {
      const p = await navegador.newPage({ viewport: { width, height } });
      const medir = async (editando) => {
        await p.setContent(arbol(editando));
        for (const hoja of HOJAS) await p.addStyleTag({ content: leer(hoja) });
        return p.evaluate(() => {
          const ancho = (s) => Math.round(document.querySelector(s).getBoundingClientRect().width);
          return { mesa: ancho(".pulso-f6-laminas"), riel: ancho(".pulso-adaptive-rail"), barra: ancho(".pulso-f6-barra-host") };
        });
      };
      // Sin editar, el riel y la barra se ven: la medida distingue los dos estados.
      const reposo = await medir(false);
      assert.ok(reposo.riel > 0 && reposo.barra > 0 && reposo.mesa < width, `${width}: ${JSON.stringify(reposo)}`);
      assert.deepEqual(await medir(true), { mesa: width, riel: 0, barra: 0 }, `${width} px`);
      await p.close();
    }
  } finally {
    await navegador.close();
  }
});
