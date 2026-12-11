/**
 * Control › Supervisión, rondas (T9): la lista con su estado, la migración de
 * la Ronda 1 sin guardar y los dos diálogos (Nueva ronda y Publicar).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { MonitoreoSource } from "../../../../../api/client";
import { DialogoNuevaRonda } from "./DialogoNuevaRonda";
import { DialogoPublicarRonda } from "./DialogoPublicarRonda";
import { RondasDeSupervision, hrefDelCorteEnMaterial } from "./RondasDeSupervision";
import type { FilaDeRonda } from "./rondasModel";

// El portal se pinta en línea: el render estático no tiene `document`.
vi.stubGlobal("document", { body: {} });
vi.mock("react-dom", async (original) => ({ ...(await original<typeof import("react-dom")>()), createPortal: (nodo: unknown) => nodo }));

const RONDA = (numero: number, extra: Partial<FilaDeRonda> = {}): FilaDeRonda => ({
  numero, guardada: true, generadaEl: "2026-10-23T09:00:00", porcentaje: 20, semilla: 7, universo: 10, corte: "c",
  sorteados: 2, agregados: 0, casos: 2, publicadaEn: "", publicadaEl: "", lectura: "", leidaEl: "", seleccion: "sorteo", campana: "",
  porMotivo: { corta: 0, efectiva_sin_envio: 0, marcado: 0, sospecha: 0, aleatorio: 2 }, ...extra,
});

function lista(rondas: FilaDeRonda[]) {
  return renderToStaticMarkup(
    <MemoryRouter><RondasDeSupervision rondas={rondas} actual={rondas.at(-1)?.numero ?? null} proxima={rondas.length + 1} nuevas={4}
      onElegir={() => {}} onNueva={() => {}} onPublicar={() => {}} onGuardada={() => {}} /></MemoryRouter>,
  ).replace(/<!-- -->/g, "");
}

describe("RondasDeSupervision", () => {
  it("cada ronda dice si está guardada o publicada y en qué pestaña; la guardada sin publicar lleva a Material (ADR 0125 A3)", () => {
    const html = lista([RONDA(1, { publicadaEn: "Ronda 1" }), RONDA(2)]);
    expect(html).toContain("Publicada en &quot;Ronda 1&quot;");
    expect(html).toContain("Guardada");
    // Los pasos de la ronda elegida (la 2, guardada sin base) llevan a Material una sola vez.
    expect(html.match(/Ir a Material/g)).toHaveLength(1);
    expect(html).toContain("Armar la base de llamadas en Material de campo");
    expect(html).toContain("/material-campo?modo=telefonica&amp;seccion=seguimiento&amp;pestana=cortes&amp;foco=lote-ronda-2");
    expect(html).toContain("4 efectivas nuevas desde la última");
    expect(html).toContain('aria-pressed="true"');
  });

  it("la Ronda 1 sin guardar se ofrece guardar tal cual y bloquea la nueva", () => {
    const html = lista([RONDA(1, { guardada: false, porcentaje: null, universo: 24 })]);
    expect(html).toContain("Guardar la Ronda 1 tal cual");
    expect(html).toContain("Ronda 1 sin guardar");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Nueva ronda/);
    expect(html).not.toContain("Ir a Material");
  });

  it('sin efectivas nuevas "Nueva ronda" se apaga y dice por qué (Gonzalo, 2026-10-27)', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><RondasDeSupervision rondas={[RONDA(1)]} actual={1} proxima={2} nuevas={0}
        onElegir={() => {}} onNueva={() => {}} onPublicar={() => {}} onGuardada={() => {}} /></MemoryRouter>,
    ).replace(/<!-- -->/g, "");
    const boton = /<button[^>]*>(?:(?!<\/button>).)*Nueva ronda<\/button>/.exec(html)?.[0] ?? "";
    expect(boton).toContain('disabled=""');
    expect(boton).toContain('aria-describedby="mon-sup-rondas-motivo"');
    expect(html).toMatch(/id="mon-sup-rondas-motivo"[^>]*>Sin efectivas nuevas desde la última ronda/);
    // Con nuevas, habilitado y sin motivo.
    expect(lista([RONDA(1)])).not.toMatch(/disabled=""[^>]*>(?:(?!<\/button>).)*Nueva ronda/);
    // Sin nuevas pero con sospechosos o marcados pendientes (2026-11-17): habilitado, y lo dice.
    const pendientes = renderToStaticMarkup(
      <MemoryRouter><RondasDeSupervision rondas={[RONDA(1)]} actual={1} proxima={2} nuevas={0} pendientes
        onElegir={() => {}} onNueva={() => {}} onPublicar={() => {}} onGuardada={() => {}} /></MemoryRouter>,
    ).replace(/<!-- -->/g, "");
    expect(pendientes).not.toMatch(/disabled=""[^>]*>(?:(?!<\/button>).)*Nueva ronda/);
    expect(pendientes).toContain("Sin efectivas nuevas; quedan sospechosos sin supervisar");
  });

  it("los datos de la ronda van en piezas que se parten entre sí, no dentro", () => {
    const html = lista([RONDA(1, { casos: 9, universo: 360, porcentaje: null, semilla: 20261027 })]);
    expect(html).toContain('class="mon-sup-ronda-datos"');
    expect(html).toContain("<span>9 casos</span><span>de 360 únicos por código</span>");
    expect(html).not.toContain("<span>semilla 20261027</span>");
    expect(html).toContain("Semilla de la selección aleatoria: 20261027");
  });

  it("con hoja y una ronda publicada ofrece leer resultados; marca la pestaña borrada y pinta el aviso", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><RondasDeSupervision rondas={[RONDA(1, { publicadaEn: "Ronda 1", lectura: "pestana_borrada" }), RONDA(2, { publicadaEn: "Ronda 2", lectura: "leida", leidaEl: "2026-10-24T09:00:00" })]}
        actual={2} proxima={3} nuevas={0} hojaConectada avisos={['La Ronda 1 se publicó en "Ronda 1", pero esa pestaña ya no está.']}
        onElegir={() => {}} onNueva={() => {}} onPublicar={() => {}} onGuardada={() => {}} /></MemoryRouter>,
    ).replace(/<!-- -->/g, "");
    expect(html).toContain("Leer resultados");
    expect(html).toContain("La pestaña &quot;Ronda 1&quot; ya no está");
    expect(html).toContain("Resultados leídos el");
    expect(html).toContain("pero esa pestaña ya no está");
    // Sin hoja no se ofrece leer.
    expect(lista([RONDA(1, { publicadaEn: "Ronda 1" })])).not.toContain("Leer resultados");
  });

  it("una ronda dirigida dice cuántos entran por sospecha y al azar sobre las efectivas nuevas; la al azar queda igual", () => {
    const dirigida = RONDA(2, {
      seleccion: "dirigida", porcentaje: 30, universo: 0, casos: 39, sorteados: 0, agregados: 1,
      porMotivo: { corta: 29, efectiva_sin_envio: 9, marcado: 1, sospecha: 0, aleatorio: 0 },
    });
    const html = lista([RONDA(1, { casos: 23, agregados: 1, porcentaje: 10, universo: 228 }), dirigida]);
    expect(html).toContain("<span>39 por sospecha y 0 al azar</span><span>30 % de 0 efectivas nuevas</span>");
    expect(html).not.toContain("39 casos (1 a mano)");
    // La Ronda 1, al azar, conserva su texto.
    expect(html).toContain("<span>23 casos (1 a mano)</span>");
  });

  it("sin rondas explica de dónde sale la primera", () => {
    expect(lista([])).toContain("Todavía no hay rondas");
  });
});

describe("DialogoNuevaRonda", () => {
  const base = [
    { codigo: "P1", progres: "CGU1", enumerador: "Ana", categoria: "", fechaKobo: "", responseId: "", ronda: 1 },
    { codigo: "P2", progres: "", enumerador: "Ana", categoria: "", fechaKobo: "", responseId: "", ronda: null },
    { codigo: "P3", progres: "", enumerador: "Beto", categoria: "", fechaKobo: "", responseId: "", ronda: null },
  ];

  it("pinta las nuevas y el porcentaje, y mientras el motor calcula la vista previa lo dice", () => {
    const html = renderToStaticMarkup(
      <DialogoNuevaRonda numero={2} base={base} nuevas={5} porcentajeInicial={30} onCerrar={() => {}} onHecha={() => {}} />,
    ).replace(/<!-- -->/g, "");
    expect(html).toContain('role="dialog"');
    expect(html).toContain("Nueva ronda: Ronda 2");
    expect(html).toContain("efectivas nuevas desde la última ronda");
    expect(html).toContain('value="30"');
    expect(html).toContain("Calculando la ronda");
    expect(html).not.toContain("Reparto aproximado");
    expect(html).toContain("Generar la Ronda 2");
  });
});

describe("DialogoPublicarRonda", () => {
  const hoja = { id: "s", label: "Supervisión", enabled: true, role: "supervision" } as unknown as MonitoreoSource;

  it('avisa que se crea la pestaña "Ronda N" sin tocar otra y lista las preguntas', () => {
    const html = renderToStaticMarkup(
      <DialogoPublicarRonda numero={2} hoja={hoja} preguntas={[{ nombre: "p1", etiqueta: "¿Edad?" }]} onCerrar={() => {}} onIrAFuentes={() => {}} onHecha={() => {}} />,
    );
    expect(html).toContain("Se crea la pestaña &quot;Ronda 2&quot;");
    expect(html).toContain("No se toca ninguna otra pestaña");
    expect(html).toContain("¿Edad?");
    expect(html).toContain("Crear la pestaña &quot;Ronda 2&quot;");
  });

  it("sin hoja de supervisión lo dice y lleva a Fuentes", () => {
    const html = renderToStaticMarkup(
      <DialogoPublicarRonda numero={2} hoja={null} preguntas={[]} onCerrar={() => {}} onIrAFuentes={() => {}} onHecha={() => {}} />,
    );
    expect(html).toContain("No hay hoja de supervisión conectada");
    expect(html).toContain("Ir a Fuentes");
  });
});

describe("enlace al corte en Material", () => {
  it("con la campaña de la ronda abre esa telefónica; sin ella, la única", () => {
    expect(hrefDelCorteEnMaterial({ numero: 3, campana: "telefonica.docentes" }))
      .toBe("/material-campo?modo=telefonica&campana=telefonica.docentes&seccion=seguimiento&pestana=cortes&foco=lote-ronda-3");
    expect(hrefDelCorteEnMaterial({ numero: 3, campana: "" }))
      .toBe("/material-campo?modo=telefonica&seccion=seguimiento&pestana=cortes&foco=lote-ronda-3");
  });
});
