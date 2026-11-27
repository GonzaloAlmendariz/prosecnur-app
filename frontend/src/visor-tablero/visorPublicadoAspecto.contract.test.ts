/**
 * Aspecto del tablero publicado (revisión del HTML del 2026-11-27): aire bajo las pestañas, página a todo el ancho y una
 * cabecera sin "Vistas" ni "Imagen de la página", sin descarga de imagen por gráfico.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const leer = (rel: string) => readFileSync(path.join(__dirname, rel), "utf8");
const visor = leer("VisorApp.tsx");
const visorCss = leer("visor.css");
const envoltura = leer("../features/dashboard/tablero/envoltura/envoltura.css");
const marco = leer("../features/dashboard/tablero/navegacion/marco.css");

const regla = (hoja: string, selector: string): string => {
  const i = hoja.indexOf(`\n${selector} {`);
  if (i < 0) throw new Error(`falta ${selector}`);
  return hoja.slice(i, hoja.indexOf("}", i));
};

describe("tablero publicado", () => {
  it("deja 24 px entre la línea de las pestañas y la primera fila (y la franja de filtros, que arranca con ella)", () => {
    expect(regla(envoltura, ".tb-env-nav")).toMatch(/margin:\s*var\(--pulso-space-4\) 0 var\(--pulso-space-6\);/);
    expect(regla(envoltura, ".tb-env-fila")).toMatch(/margin:\s*var\(--pulso-space-4\) 0 var\(--pulso-space-6\);/);
    expect(regla(envoltura, ".tb-env-pestanas")).toMatch(/margin:\s*var\(--pulso-space-4\) 0 var\(--pulso-space-6\);/);
  });

  it("usa el ancho de la ventana con 24 px a cada lado, en el publicado y en la Vista previa", () => {
    const caja = regla(visorCss, ".visor");
    expect(caja).not.toMatch(/max-width/);
    expect(caja).toMatch(/padding:\s*28px 24px 40px;/);
    expect(regla(marco, '.tablero-ancho-lector[data-ancho="escritorio"]')).toMatch(/padding:\s*0 var\(--pulso-space-6\)/);
  });

  it("los nombres de las pestañas van en una línea mientras la fila quepa; si no, la más larga cede primero", () => {
    const pestana = regla(envoltura, ".tb-env-pestana");
    expect(pestana).not.toMatch(/max-width:\s*18ch/);
    expect(pestana).toMatch(/flex:\s*0 1 auto;/);
    expect(pestana).toMatch(/min-width:\s*min\(14ch, max-content\);/);
  });

  it("la cabecera no lleva Vistas ni Imagen de la página y los gráficos no descargan imagen; ampliar se queda", () => {
    expect(visor).not.toMatch(/VistasGuardadas/);
    expect(visor).not.toMatch(/Imagen de la página/);
    expect(visor).not.toMatch(/entregarImagen=/);
    expect(visor).toMatch(/pantalla=\{<BotonPantallaCompleta/);
  });
});
