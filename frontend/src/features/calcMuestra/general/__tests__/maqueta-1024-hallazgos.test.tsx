/**
 * Hallazgos de las capturas a 1440 y 1024 contra la maqueta de Muestra general y territorial (2026-11-14):
 * 1. Actores: la celda Canal se cortaba a 1024 (select nativo sin ancho, más ancho que su columna).
 * 2. Propuestas: el panel de la tabla se estiraba al alto del inspector y dejaba vacío sin dueño (C2/C3).
 * 3. Meta: el campo no llevaba separador de miles y vacío no decía "Sin meta".
 * 4. Territorial: un solo nombre del tipo, un solo título, sin "pestaña 1 de 1" ni barra como separador.
 */
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { CalcMuestraComponente } from "../../../../api/calcMuestra";
import { defaultComponente } from "../../sharedCore";
import { ActoresAcreditacion } from "../ActoresAcreditacion";
import { CampoMeta } from "../CampoMeta";
import { MetaAcreditacion } from "../MetaAcreditacion";
import { EntregaTerritorial } from "../TerritorialHandoff";
import type { EstadoEntregaTerritorial } from "../entregaTerritorial";

const leer = (archivo: string) => fs.readFileSync(path.join(__dirname, "..", archivo), "utf8");
const noop = () => {};

function actor(patch: Partial<CalcMuestraComponente> = {}): CalcMuestraComponente {
  const base = defaultComponente({ id: "cmp-doc", actor: "Docentes", actor_categoria: "docentes", canal_recojo: "aula_qr", tecnica: "no_prob_cuotas" });
  return { ...base, marco: { ...base.marco, marco_validado: 12000 }, ...patch };
}

function conRouter(nodo: React.ReactNode, ruta: string): string {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[ruta]}>{nodo}</MemoryRouter>);
}

describe("1. Actores: el canal cabe en su columna", () => {
  const html = conRouter(<ActoresAcreditacion componentes={[actor()]} onComponente={noop} />, "/calc-muestra?modo=acreditacion&seccion=actores");

  it("el canal es el select del kit (ancho de su celda), no un select nativo de ancho propio", () => {
    // Radix deja un select oculto para formularios; el que se ve y se mide es el disparador.
    expect(html).not.toContain("cmv2-channel-select");
    const disparador = html.match(/<button[^>]*aria-label="Canal de Docentes"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(disparador).toContain("pulso-select-trigger");
    expect(disparador).toContain("Grupo presencial / QR");
  });

  it("la tabla entra en el ancho útil a 1024 y la columna del canal deja entera la opción más larga", () => {
    const anchos = [...html.matchAll(/<col style="width:(\d+)px"/g)].map((m) => Number(m[1]));
    expect(anchos).toHaveLength(4);
    expect(anchos.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(800);
    expect(anchos[1]).toBeGreaterThanOrEqual(220);
  });

  it("el nombre del actor no exige más ancho que su columna", () => {
    const regla = leer("secciones-acreditacion.css").match(/\.cmg-actor-nombre \{[^}]*\}/)?.[0] ?? "";
    expect(regla).not.toMatch(/min-width:\s*[1-9]/);
  });
});

describe("2. Propuestas: cada panel mide su contenido", () => {
  it("la mesa no estira la tabla al alto del inspector", () => {
    const regla = leer("propuesta.css").match(/\.cmg-propuesta-mesa \{[^}]*\}/)?.[0] ?? "";
    expect(regla).toMatch(/align-items:\s*start;/);
    expect(regla).not.toContain("stretch");
  });
});

describe("3. Meta: separador de miles y Sin meta", () => {
  it("CampoMeta escribe la cifra con coma de miles y vacío dice Sin meta", () => {
    const con = renderToStaticMarkup(<CampoMeta valor={12345} etiqueta="Meta" excede={false} onChange={noop} />);
    expect(con).toContain('value="12,345"');
    const vacio = renderToStaticMarkup(<CampoMeta valor={0} etiqueta="Meta" excede={false} onChange={noop} />);
    expect(vacio).toContain('value=""');
    expect(vacio).toContain('placeholder="Sin meta"');
    const sugerido = renderToStaticMarkup(<CampoMeta valor={null} sugerido={1200} etiqueta="Meta" excede={false} onChange={noop} />);
    expect(sugerido).toContain('placeholder="1,200"');
  });

  it("la tabla de Meta usa el mismo campo: texto con teclado numérico y separador", () => {
    const base = actor();
    const fijada = actor({ meta: { ...base.meta, valor: 1500, tipo: "cuota", origen: "usuario" } });
    const html = conRouter(<MetaAcreditacion componentes={[fijada]} onComponente={noop} />, "/calc-muestra?modo=acreditacion&seccion=meta");
    const campo = html.match(/<input[^>]*aria-label="Cuota de Docentes"[^>]*>/)?.[0] ?? "";
    expect(campo).toContain('type="text"');
    expect(campo).toMatch(/inputMode="numeric"/i);
    expect(campo).toContain('value="1,500"');
  });
});

describe("4. Territorial: un nombre, un título", () => {
  const pintar = (estado: EstadoEntregaTerritorial) => conRouter(
    <EntregaTerritorial estado={estado} onOpen={noop} onReintentar={noop} />,
    "/calc-muestra?modo=territorial-handoff",
  );

  it.each(["Territorial aleatorio", "Territorial por cuotas"])("con %s, el tipo se nombra solo como en la Ficha", (tipo) => {
    const html = pintar({ clave: "listo", tipo });
    const texto = html.replace(/<[^>]+>/g, " ");
    expect(texto).toContain(tipo);
    expect(texto).not.toMatch(/territorial aleatorio/);
    expect(texto).not.toContain("hogares");
    expect(texto).not.toContain("Áreas y viviendas");
    expect(texto).not.toMatch(/\s\/\s/);
  });

  it.each([
    [{ clave: "listo", tipo: "Territorial aleatorio" }],
    [{ clave: "sin-tipo" }],
    [{ clave: "leyendo" }],
    [{ clave: "error", mensaje: "El servidor no respondió." }],
  ] as const)("un solo h2 y sin contador de pestañas (%o)", (estado) => {
    const html = pintar(estado);
    expect(html.match(/<h2[\s>]/g) ?? []).toHaveLength(1);
    expect(html).not.toMatch(/pestaña \d+ de \d+/i);
  });
});
