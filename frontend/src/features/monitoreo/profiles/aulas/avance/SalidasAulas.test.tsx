import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { MonitoreoAulasConfig } from "../../../../../api/monitoreo";
import { PestanaPropiaDeAulas } from "../navegacion/PestanaPropiaDeAulas";
import { construirCorte } from "../../../corte/corteContract";
import { SalidasAulas, type ContextoDeSalidas } from "./SalidasAulas";

const contexto: ContextoDeSalidas = {
  config: {
    design_targets: { facultades: [{ facultad: "Derecho" }] },
    libro_sheets: { spreadsheet_id: "abc" },
    libro_publicado: { publicado_en: "2026-10-01T20:04:00Z", synced_at: "2026-10-01T20:03:00Z", hojas: 2,
      detalle: [{ hoja: "Base de control", accion: "actualizada", filas: 3 }, { hoja: "Aulas Agendadas", accion: "respetada", filas: 9 }] },
  } as unknown as MonitoreoAulasConfig,
  corte: "2026-10-01T20:03:00Z",
  clientSheets: null,
  ocupado: false,
  irAMaterial: () => {},
  generarLibro: async () => ({ ok: true as const, file_id: "libro-1", filename: "Libro.xlsx", unidades: 0, partes: 0, control: 0 }),
};

function pintar(url = "/monitoreo?modo=aulas&seccion=avance&pestana=salidas") {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}><SalidasAulas contexto={contexto} /></MemoryRouter>,
  );
}

const MOTOR = {
  family: "aulas" as const,
  routeLabel: "Cursos-horario",
  corte: construirCorte({ ingesta: 10, procesable: 10, oficial: 10, meta: 10, hasSnapshot: true, generationStatus: "complete" }),
};

describe("SalidasAulas", () => {
  it("declara sus superficies (C1); sin foco elige el libro y su panel trae la acción y lo que toca Publicar", () => {
    const html = pintar();
    // En el primer render la vista previa todavía se pide: la marca espera.
    expect(html).toContain('data-audit-ready="false"');
    // Estándar de Salidas: la portada común, con las salidas propias de cursos-horario.
    expect(html).toContain('data-qa-geometry-group="monitoreo-salidas"');
    expect(html).toContain('data-qa-geometry-member="salidas"');
    expect(html).toContain('data-qa-geometry-member="vista"');
    expect(html).toContain('data-qa-geometry-group="aulas-salidas-que-toca"');
    for (const texto of ["Salidas del corte", "Libro del operativo", "Al día con el corte", "PDF de avance", "Sheets del cliente",
      "Libro en Excel", "Publicación en el libro", "Nunca se escribe", "Se reescribe", "Construir en Material", "Revisar cambios"]) {
      expect(html).toContain(texto);
    }
    // Ninguna fila lleva su botón: la acción vive en el panel de la elegida.
    expect(html).not.toContain("PDF y cliente");
    expect(html).not.toContain(">Conectar<");
    expect(html).toContain('data-salida-accion="libro"');
  });

  it("el PDF de avance: con el motor, la hoja de Avance de campo y Generar PDF; sin él, dice por qué no hay acción", () => {
    const url = "/monitoreo?modo=aulas&seccion=avance&pestana=salidas&foco=pdf";
    const conMotor = renderToStaticMarkup(
      <MemoryRouter initialEntries={[url]}><SalidasAulas contexto={{ ...contexto, motor: MOTOR }} /></MemoryRouter>,
    );
    expect(conMotor).toContain("Avance de campo");
    expect(conMotor).toContain('data-salida-accion="pdf-cliente"');
    expect(conMotor).toContain("Generar PDF");
    const sinMotor = pintar(url);
    expect(sinMotor).toContain("Avance de campo");
    expect(sinMotor).not.toContain('data-salida-accion="pdf-cliente"');
    expect(sinMotor).toContain("El corte del monitoreo todavía no llega a esta vista");
  });

  it("el Sheets del cliente trae su publicación y el libro en Excel su botón", () => {
    const cliente = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/monitoreo?modo=aulas&seccion=avance&pestana=salidas&foco=cliente"]}>
        <SalidasAulas contexto={{ ...contexto, motor: MOTOR }} />
      </MemoryRouter>,
    );
    expect(cliente).toContain('data-salida-accion="sheets-cliente"');
    expect(cliente).toContain("Revisar y publicar Sheets cliente");
    expect(cliente).toContain("Pestañas publicadas");
    const excel = pintar("/monitoreo?modo=aulas&seccion=avance&pestana=salidas&foco=excel");
    expect(excel).toContain('data-salida-accion="excel"');
    expect(excel).toContain("Generar libro");
    expect(excel).toContain("Hojas del equipo");
  });

  it("la pestaña propia monta A5 sólo en la principal y con su contexto", () => {
    const base = { dashboard: null, cargando: false, vacioSinTablero: <p>x</p> };
    const principal = renderToStaticMarkup(
      <MemoryRouter><PestanaPropiaDeAulas direccion={{ seccion: "avance", pestana: "salidas", panel: null }} {...base} salidas={contexto} /></MemoryRouter>,
    );
    expect(principal).toContain("Salidas del corte");
    const herramientas = renderToStaticMarkup(
      <MemoryRouter><PestanaPropiaDeAulas direccion={{ seccion: "avance", pestana: "salidas", panel: "herramientas" }} {...base} salidas={contexto} /></MemoryRouter>,
    );
    expect(herramientas).toBe("");
  });
});
