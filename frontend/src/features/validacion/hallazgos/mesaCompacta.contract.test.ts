import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

// Hallazgos a 1024 de ventana (mesa de menos de 980 px, ítem 16 del checklist
// de Validación usada por un practicante). La mesa del kit pasa a dos columnas,
// baja la tercera a todo el ancho y deja que la pestaña se desplace con cada
// contenedor de hasta 520 px y su propio scroll. En Hallazgos eso dejaba la
// Decisión entera bajo el borde (la pestaña se desplazaba 861 px a 1024x600) y
// la cola y el hallazgo se desplazaban dentro de una pestaña que también se
// desplazaba: scroll dentro de scroll (C4). Hallazgos conservó tres columnas
// con el alto de la pestaña, pero a 200 px las pestañas de la cola se pisaban
// (V-01 de la segunda pasada de Procesamiento). Ahora quedan dos columnas, el
// hallazgo y la Decisión, con el alto de la pestaña y un dueño de scroll por
// columna; la cola es un cajón sobre el hallazgo que se abre desde "Cola".

const aqui = path.dirname(fileURLToPath(import.meta.url));
const hoja = fs.readFileSync(path.join(aqui, "hallazgos.css"), "utf8");

/** Todos los bloques de la mesa angosta de la hoja, uno tras otro. */
function bloqueCompacto(): string {
  const marca = "@container mesa-pestana (max-width: 979px)";
  const bloques: string[] = [];
  for (let inicio = hoja.indexOf(marca); inicio >= 0; inicio = hoja.indexOf(marca, inicio + marca.length)) {
    let profundidad = 0;
    for (let i = hoja.indexOf("{", inicio); i < hoja.length; i += 1) {
      if (hoja[i] === "{") profundidad += 1;
      if (hoja[i] === "}") {
        profundidad -= 1;
        if (profundidad === 0) {
          bloques.push(hoja.slice(inicio, i + 1));
          break;
        }
      }
    }
  }
  return bloques.join("\n");
}

function regla(bloque: string, selector: string): string {
  const i = bloque.indexOf(`${selector} {`);
  if (i < 0) return "";
  return bloque.slice(i, bloque.indexOf("}", i));
}

describe("Hallazgos a 1024: la Decisión al lado, sin scroll dentro de scroll", () => {
  const compacto = bloqueCompacto();
  const mesa = '.pulso-validacion-pestana-hallazgos .pulso-mesa-pestana[data-columnas="3"]';

  test("el hallazgo y la Decisión siguen lado a lado con el alto de la pestaña", () => {
    const columnas = regla(compacto, mesa);
    expect(columnas).toMatch(/grid-template-rows:\s*minmax\(0,\s*1fr\)/);
    const pistas = /grid-template-columns:\s*([^;]+);/.exec(columnas)?.[1] ?? "";
    expect(pistas.trim().split(/\s+(?![^(]*\))/)).toHaveLength(2);
    expect(regla(compacto, `${mesa} > :nth-child(3)`)).toMatch(/grid-column:\s*auto/);
  });

  test("la cola sale de la rejilla: un cajón sobre el hallazgo, oculto hasta abrirlo", () => {
    expect(regla(compacto, mesa)).toMatch(/position:\s*relative/);
    const cajon = regla(compacto, `${mesa} > .pulso-hz-cola-cajon`);
    expect(cajon).toMatch(/position:\s*absolute/);
    expect(cajon).toMatch(/visibility:\s*hidden/);
    expect(regla(compacto, `${mesa} > .pulso-hz-cola-cajon[data-abierta]`)).toMatch(/visibility:\s*visible/);
    expect(regla(compacto, ".pulso-hz-navegador")).toMatch(/display:\s*inline-flex/);
  });

  test("la mesa ocupa el alto de la pestaña y ningún contenedor se corta a 520 px", () => {
    expect(regla(compacto, ".pulso-validacion-pestana-hallazgos .pulso-mesa-pestana")).toMatch(/flex:\s*1 1 auto/);
    expect(compacto).toMatch(
      /\.pulso-validacion-pestana-hallazgos \.pulso-mesa-pestana > \.pulso-panel-de-mesa,[^{]*\{\s*max-block-size:\s*none/,
    );
  });

  test("la Decisión no vuelve a medir su contenido para empujar la pestaña", () => {
    expect(compacto).not.toMatch(/pulso-panel-de-mesa--decision > \.pulso-panel-de-mesa-cuerpo\s*\{\s*overflow:\s*visible/);
  });
});

/** Los bloques `@media (max-height: 680px)` de la hoja, uno tras otro. */
function bloqueVentanaBaja(): string {
  const marca = "@media (max-height: 680px)";
  const bloques: string[] = [];
  for (let inicio = hoja.indexOf(marca); inicio >= 0; inicio = hoja.indexOf(marca, inicio + marca.length)) {
    let profundidad = 0;
    for (let i = hoja.indexOf("{", inicio); i < hoja.length; i += 1) {
      if (hoja[i] === "{") profundidad += 1;
      if (hoja[i] === "}") {
        profundidad -= 1;
        if (profundidad === 0) {
          bloques.push(hoja.slice(inicio, i + 1));
          break;
        }
      }
    }
  }
  return bloques.join("\n");
}

describe("Hallazgos a 1024x600: tres filas de casos también con el hallazgo de un rango de fechas (QA 5, H1 y H15)", () => {
  const baja = bloqueVentanaBaja();

  test("el encabezado de la tabla es de un renglón: lo común de la columna queda en su title", () => {
    expect(regla(hoja, ".pulso-hz-cabecera-detalle")).toBeTruthy();
    expect(regla(baja, ".pulso-hz-tabla--casos .pulso-hz-cabecera-detalle")).toMatch(/display:\s*none/);
    expect(hoja).toMatch(/\.pulso-hz-cabecera-rotulo,\s*\.pulso-hz-cabecera-detalle\s*\{[^}]*white-space:\s*nowrap/);
  });

  test("el detalle de la regla sale de la vista (queda en el title de la frase) y un nombre de contexto largo no parte la fila", () => {
    expect(regla(baja, ".pulso-hz-detalle")).toMatch(/clip-path:\s*inset\(50%\)/);
    expect(regla(baja, '.pulso-hz-tabla--casos .pulso-hz-tabla-fila > [data-tipo="contexto"] .pulso-hz-celda-valor')).toMatch(
      /text-overflow:\s*ellipsis/,
    );
  });

  test("con la mesa angosta el título cede el comienzo y la cola con cifras no se recorta", () => {
    const compacto = bloqueCompacto();
    expect(regla(compacto, ".pulso-hz-titulo-cabeza")).toMatch(/text-overflow:\s*ellipsis/);
    expect(regla(compacto, ".pulso-hz-titulo-cola")).toMatch(/flex:\s*none/);
  });
});
