import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * **Un botón del kit no lleva `title=`: lleva el globo de ayuda (`Tooltip`).**
 *
 * El `title` nativo tarda, no tiene estilo y no muestra atajos. En el kit
 * (`components/**`) la ayuda de un botón va con `Tooltip`, con
 * `PulsoButton ayuda=` o, en la X de cerrar, con `BotonCerrar`, que ya la trae.
 *
 * RATCHET: cuenta las etiquetas `<button`, `<PulsoButton` y `<BotonCerrar` cuya
 * apertura lleva `title=`, por archivo. Solo puede BAJAR: subir un conteo o
 * abrir un archivo nuevo falla. Al migrar uno se baja su conteo aquí.
 */

const COMPONENTES = path.dirname(fileURLToPath(import.meta.url));

/**
 * Foto tras la adopción del 2026-11-17: BotonCerrar, ChromeOverflowMenu y la
 * acción de solo ícono de ModuleCommandBar pasaron al globo. 21 en 13 archivos.
 * ConfigIoButtons y ModuleCommandBar conservan el `title` en botones con texto
 * visible, donde añade un detalle y no un nombre; los entregables y las
 * tarjetas quedaron fuera de esa oleada.
 */
const SNAPSHOT_TITLE: Record<string, number> = {
  "BasesInspectorMenu.tsx": 1,
  "ChipSeleccion.tsx": 1,
  "ChromeIndicator.tsx": 1,
  "ConfigIoButtons.tsx": 2,
  "EstadoChip.tsx": 1,
  "ModuleCommandBar.tsx": 2,
  "PulsoSwitch.tsx": 1,
  "RecentProjectCard.tsx": 2,
  "StageStepper.tsx": 1,
  "TabHeading.tsx": 1,
  "entregables/AccionesArchivo.tsx": 4,
  "entregables/ContenedorEntregable.tsx": 3,
  "procesamiento/CifrasDePestana.tsx": 1,
};

const ETIQUETA = /<(button|PulsoButton|BotonCerrar)\b/g;

/** La apertura de una etiqueta JSX desde `inicio` hasta su `>`, saltando llaves y cadenas. */
function apertura(fuente: string, inicio: number): string {
  let llaves = 0;
  let comilla: string | null = null;
  for (let i = inicio; i < fuente.length; i += 1) {
    const c = fuente[i];
    if (comilla) {
      if (c === comilla && fuente[i - 1] !== "\\") comilla = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") comilla = c;
    else if (c === "{") llaves += 1;
    else if (c === "}") llaves -= 1;
    else if (c === ">" && llaves === 0) return fuente.slice(inicio, i + 1);
  }
  return fuente.slice(inicio);
}

export function contarTitles(fuente: string): number {
  let n = 0;
  for (const m of fuente.matchAll(ETIQUETA)) {
    if (/\stitle=/.test(apertura(fuente, m.index ?? 0))) n += 1;
  }
  return n;
}

function archivos(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return archivos(completo);
    if (!e.name.endsWith(".tsx") || /\.test\.tsx$/.test(e.name)) return [];
    return [completo];
  });
}

function conteoActual(): Record<string, number> {
  const actual: Record<string, number> = {};
  for (const archivo of archivos(COMPONENTES)) {
    const n = contarTitles(fs.readFileSync(archivo, "utf8"));
    if (n > 0) actual[path.relative(COMPONENTES, archivo).split(path.sep).join("/")] = n;
  }
  return actual;
}

describe("globo de ayuda del kit", () => {
  test("el detector cuenta lo que vigila y no lo que no", () => {
    expect(contarTitles('<button type="button" title="Más">x</button>')).toBe(1);
    expect(contarTitles('<PulsoButton\n  variant="icon"\n  onClick={() => f({ a: 1 })}\n  title={`Más (${n})`}\n>')).toBe(1);
    expect(contarTitles('<BotonCerrar aria-label="Cerrar panel" title="x" />')).toBe(1);
    expect(contarTitles('<PulsoButton variant="icon" ayuda="Más" aria-label="Más">')).toBe(0);
    expect(contarTitles('<span title="Dato">x</span>')).toBe(0);
    // Una flecha dentro de una expresión no corta la apertura antes de tiempo.
    expect(contarTitles('<button onClick={() => a > b} title="Más">')).toBe(1);
  });

  test("ratchet: ningún archivo del kit suma botones con title= ni aparece uno nuevo", () => {
    const actual = conteoActual();
    // Centinela: si el barrido deja de encontrar botones con title=, este ratchet pasaría mudo.
    expect(Object.keys(actual).length).toBeGreaterThan(5);
    const regresiones = Object.entries(actual)
      .filter(([archivo, n]) => n > (SNAPSHOT_TITLE[archivo] ?? 0))
      .map(([archivo, n]) => `${archivo}: ${SNAPSHOT_TITLE[archivo] ?? 0} → ${n}`);
    expect(regresiones, "la ayuda de un botón del kit va con Tooltip o PulsoButton ayuda=").toEqual([]);
  });

  test("ratchet: el snapshot no guarda conteos que ya bajaron", () => {
    const actual = conteoActual();
    const desfasados = Object.entries(SNAPSHOT_TITLE)
      .filter(([archivo, n]) => (actual[archivo] ?? 0) < n)
      .map(([archivo, n]) => `${archivo}: snapshot ${n} → ${actual[archivo] ?? 0}`);
    expect(desfasados, "Bajó un conteo: actualiza SNAPSHOT_TITLE.").toEqual([]);
  });
});
