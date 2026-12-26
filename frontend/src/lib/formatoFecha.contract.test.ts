import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Las fechas de la app se escriben en `lib/formatoFecha`: "11 dic", "11 dic, 18:10" y el año solo si no es el actual.
 * Con día y mes en números, "04/12" y "11/12" obligan a pensar cuál es el mes.
 */
const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");
const FUENTES: Record<string, string> = Object.fromEntries(
  readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .filter((ruta) => /\.tsx?$/.test(ruta) && !/\.test\.tsx?$/.test(ruta))
    .map((ruta) => [ruta.replaceAll("\\", "/"), readFileSync(join(SRC, ruta), "utf8")]),
);

/** Con su motivo: lo que recibe el cliente conserva su formato, y los demás no escriben una fecha. */
const EXCEPCIONES: Record<string, string> = {
  "features/monitoreo/core/barraComun.ts": "la hoja del cliente",
  "features/monitoreo/salidas/estandar/HojaDelCliente.tsx": "la hoja del cliente",
  "features/monitoreo/public/MonitoreoPublicReportPage.tsx": "la página publicada",
  "components/LogsPanel.tsx": "la hora con segundos del registro técnico",
  "features/validacion/reglas/modeloFechas.ts": "el límite de una regla, con las mismas palabras que el motor",
  "features/validacion/reglas/modeloRegla.ts": "comprueba que una zona horaria existe",
  "features/validacion/operationalControlsModel.ts": "comprueba que una zona horaria existe",
};

const PROHIBIDO: Array<[string, RegExp]> = [
  ["formato del navegador", /toLocale(Date|Time)String\(|Intl\.DateTimeFormat\(|dateStyle/],
  ["fecha con el formato del navegador", /toLocaleString\("es-PE", \{\s*(day|month|year|weekday|hour)/],
  ["día y mes en números", /slice\(8, 10\)\}\/\$\{|\$\{\w+\[3\]\}\/\$\{\w+\[2\]\}|\.dia\}\/\$\{\w+\.mes\}|\$\{d\}\/\$\{m\}|\}\/\$\{[^`]*getMonth\(\) \+ 1\)/],
];

const faltasDe = (texto: string) => PROHIBIDO.filter(([, patron]) => patron.test(texto)).map(([nombre]) => nombre);

describe("las fechas salen de lib/formatoFecha", () => {
  it("ningún archivo arma la suya", () => {
    const rutas = Object.keys(FUENTES);
    expect(rutas.length).toBeGreaterThan(1000);
    const faltas = rutas
      .filter((ruta) => !(ruta in EXCEPCIONES))
      .flatMap((ruta) => faltasDe(FUENTES[ruta]).map((nombre) => `${ruta}: ${nombre}`));
    expect(faltas).toEqual([]);
  });

  it("cada excepción sigue haciendo falta", () => {
    expect(Object.keys(EXCEPCIONES).filter((ruta) => !FUENTES[ruta] || !faltasDe(FUENTES[ruta]).length)).toEqual([]);
  });

  it("reconoce las formas que había", () => {
    expect(faltasDe('d.toLocaleString("es-PE", { day: "2-digit" })')).toHaveLength(1);
    expect(faltasDe('d.toLocaleString("es-PE", { dateStyle: "short" })')).toHaveLength(1);
    expect(faltasDe("`${iso.slice(8, 10)}/${iso.slice(5, 7)}`")).toHaveLength(1);
    expect(faltasDe("`${m[3]}/${m[2]}`")).toHaveLength(1);
    expect(faltasDe("`${dos(d.getDate())}/${dos(d.getMonth() + 1)}`")).toHaveLength(1);
    expect(faltasDe("`${d.getFullYear()}-${dos(d.getMonth() + 1)}`")).toHaveLength(0);
  });
});
