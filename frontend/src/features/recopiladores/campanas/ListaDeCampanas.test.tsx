import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarRegistroDeCampanas, type RegistroDeCampanas } from "../../../api/materialCampanas";
import { REGISTRO_CRUDO, REGISTRO_VACIO_CRUDO } from "../../../api/materialCampanas.fixture";
import { accionesDeCampana } from "./accionesDeCampana";
import { soloFaltaLaMuestra, TiposDeCampana } from "./DialogoNuevaCampana";
import { hrefDeCampana } from "./direccionDeCampanas";
import { ListaDeCampanas } from "./ListaDeCampanas";

const LLENO = normalizarRegistroDeCampanas(REGISTRO_CRUDO);
const VACIO = normalizarRegistroDeCampanas(REGISTRO_VACIO_CRUDO);
const noop = () => undefined;

function lista(registro: RegistroDeCampanas | null, carga: "cargando" | "lista" | "error" = "lista") {
  return renderToStaticMarkup(
    <MemoryRouter>
      <ListaDeCampanas
        registro={registro}
        carga={carga}
        error="sin red"
        fuente="registro"
        aviso={null}
        onCerrarAviso={noop}
        hrefDe={hrefDeCampana}
        accionesDe={(c) => accionesDeCampana(c, { fuente: "registro", correos: 1 })}
        onAccion={noop}
        onNueva={noop}
        onReintentar={noop}
      />
    </MemoryRouter>,
  );
}

function conCorreos(n: number): RegistroDeCampanas {
  const base = LLENO.campaigns[1];
  return { ...LLENO, campaigns: Array.from({ length: n }, (_, i) => ({ ...base, id: `correo.c${i}`, name: `Correo ${i}` })) };
}

describe("la lista de campañas (ADR 0111 §2)", () => {
  it('sin campañas: el vacío vive en su caja y ofrece "Nueva campaña" (C3)', () => {
    const html = lista(VACIO);
    expect(html).toContain("Todavía no hay campañas");
    // 5 nov 2026: el vacío ya muestra los tipos para elegir (abre "Nueva campaña" con ese tipo marcado).
    expect(html).toContain('data-qa-geometry-group="material-campo/campanas/nueva-tipos"');
    expect(html).toContain('data-audit-ready="vacio:sin-campanas"');
    expect(html).toContain('class="rec-campanas-vacio is-con-tipos" data-qa-geometry-capacity="owned"');
    expect(html).not.toContain('data-qa-geometry-group="material-campo/campanas"');
  });

  it("una campaña: un renglón ampliado, miembro del grupo equal, que enlaza a su dirección canónica", () => {
    const html = lista(conCorreos(1));
    expect(html).toContain('data-qa-geometry-group="material-campo/campanas" data-qa-geometry-contract="equal"');
    expect(html.match(/data-qa-geometry-member/g)).toHaveLength(1);
    expect(html).toContain("rec-prep is-ampliada");
    expect(html).toContain('href="/material-campo?modo=correo&amp;campana=correo.c0&amp;seccion=preparacion&amp;pestana=contactos"');
    expect(html).toContain('data-audit-ready="material-campo/campanas"');
  });

  it("varias: las mismas columnas para cada una (C2), con su tipo y el lugar de sus piezas mientras se leen", () => {
    const html = lista(LLENO);
    expect(html).toContain("Campo en aulas");
    expect(html).toContain('href="/material-campo?modo=aulas&amp;campana=aulas.principal&amp;seccion=preparacion&amp;pestana=fuente"');
    for (const pieza of ["Muestra", "Material", "Responsable", "Fecha", "Monitoreo"]) expect(html).toContain(`<span class="rec-prep-pieza-rotulo">${pieza}</span>`);
    const doce = lista(conCorreos(12));
    expect(doce.match(/data-qa-geometry-member/g)).toHaveLength(12);
    expect(doce).not.toContain("is-ampliada");
  });

  it("los pendientes van primero y no afirman nada mientras se leen", () => {
    const html = lista(LLENO);
    expect(html.indexOf('data-qa-geometry-group="material-campo/pendientes"')).toBeLessThan(html.indexOf('data-qa-geometry-group="material-campo/campanas"'));
    expect(html).toContain("Leyendo los pendientes");
    expect(html).not.toContain("Sin pendientes");
  });

  it("el calendario del estudio va con una campaña de correo y reserva una fila por público mientras se lee", () => {
    const html = lista(LLENO);
    expect(html).toContain("Calendario del estudio");
    expect(html).toContain('<span class="rec-plan-publico" title="Egresados">Egresados</span>');
    const sinCorreo = lista({ ...LLENO, campaigns: LLENO.campaigns.filter((c) => c.tipo !== "correo") });
    expect(sinCorreo).toContain("Campo en aulas");
    expect(sinCorreo).not.toContain("Calendario del estudio");
  });

  it("agrupa por estudio: el título lleva la cuenta de campañas (ADR 0155 §1)", () => {
    const html = lista(LLENO);
    expect(html).toContain('data-qa-geometry-group="material-campo/estudio" data-qa-geometry-contract="intrinsic"');
    expect(html).toContain("<small>2 campañas</small>");
    // Sin la Ficha leída (aquí no corre el efecto) no se afirma un nombre: sólo la cuenta.
    expect(html).not.toContain("Sin nombre en la Ficha del estudio");
  });

  it('una archivada sale de la grilla y queda en "Archivadas", sin enlace', () => {
    const archivada: RegistroDeCampanas = {
      ...LLENO,
      campaigns: LLENO.campaigns.map((c) => (c.tipo === "aulas" ? { ...c, archived: true } : c)),
    };
    const html = lista(archivada);
    expect(html).toContain("<summary>Archivadas (1)</summary>");
    expect(html).toContain('data-qa-geometry-group="material-campo/campanas-archivadas"');
    expect(html).not.toContain("campana=aulas.principal");
  });

  it("mientras lee no se declara lista; si falla, publica el vacío con reintento", () => {
    expect(lista(null, "cargando")).toContain('data-audit-ready="false"');
    const error = lista(null, "error");
    expect(error).toContain("No se pudo leer la lista de campañas");
    expect(error).toContain("Reintentar");
  });

  it("aulas se archiva (no se borra); correo se duplica, renombra y borra", () => {
    const [aulas, correo] = LLENO.campaigns;
    expect(accionesDeCampana(aulas, { fuente: "registro", correos: 1 }).map((a) => a.id)).toEqual(["renombrar", "archivar"]);
    expect(accionesDeCampana({ ...aulas, archived: true }, { fuente: "registro", correos: 1 }).map((a) => a.id)).toEqual(["reabrir"]);
    expect(accionesDeCampana(correo, { fuente: "registro", correos: 1 }).map((a) => a.id)).toEqual(["renombrar", "duplicar", "hermanas", "borrar"]);
    // "Aplicar a las hermanas" (L16) pide otra campaña de correo: con una sola, deshabilitada con su motivo.
    expect(accionesDeCampana(correo, { fuente: "registro", correos: 1 }).find((a) => a.id === "hermanas")?.motivo).toBeTruthy();
    expect(accionesDeCampana(correo, { fuente: "registro", correos: 2 }).find((a) => a.id === "hermanas")?.motivo).toBeNull();
    // Sin registro en el backend, archivar se ve deshabilitado con su motivo.
    expect(accionesDeCampana(aulas, { fuente: "derivada", correos: 1 }).every((a) => a.motivo)).toBe(true);
    // Revamp v5: la supervisión ya no tiene el menú vacío.
    const supervision = { ...aulas, id: "supervision.lote-2", tipo: "supervision" as const };
    expect(accionesDeCampana(supervision, { fuente: "registro", correos: 1 }).map((a) => a.id)).toEqual(["renombrar", "ver-lote", "archivar"]);
    expect(accionesDeCampana({ ...supervision, archived: true }, { fuente: "registro", correos: 1 }).map((a) => a.id)).toEqual(["reabrir"]);
  });
});

describe('"Nueva campaña"', () => {
  function tipos(registro: RegistroDeCampanas) {
    return renderToStaticMarkup(<MemoryRouter><TiposDeCampana registro={registro} ocupado={false} onElegir={noop} /></MemoryRouter>);
  }

  it("muestra los cuatro tipos, sin supervisión; territorial deshabilitada con su motivo", () => {
    const html = tipos(VACIO);
    expect(html.match(/data-qa-geometry-member/g)).toHaveLength(4);
    expect(html).toContain("Telefónica");
    // ADR 0155 §1: la supervisión es una sección de la campaña telefónica; no se crea como campaña.
    expect(html).not.toContain("Supervisión");
    expect(html).toContain("Campo en aulas");
    expect(html).toContain("Requiere leer las UMP de Hojas de ruta");
    expect(html.match(/disabled=""/g)).toHaveLength(1);
  });

  it("el enlace a Hojas de ruta sólo aparece si el estudio ofrece el territorial", () => {
    const sinEnvio: RegistroDeCampanas = {
      ...VACIO,
      tipos: VACIO.tipos.map((t) => (t.tipo === "territorial" ? { ...t, motivo: "Primero envía la muestra desde Hojas de ruta" } : t)),
    };
    const enlace = "Enviar la muestra desde Hojas de ruta";
    expect(tipos(sinEnvio)).toContain(enlace);
    // En un estudio que no ofrece el territorial (telefónico, correo), el enlace tampoco aparece.
    const sinTerritorial: RegistroDeCampanas = {
      ...sinEnvio,
      tipos: sinEnvio.tipos.map((t) => (t.tipo === "territorial" ? { ...t, del_estudio: false } : t)),
    };
    expect(tipos(sinTerritorial)).not.toContain(enlace);
  });

  it("con solo el territorial y sin muestra, el vacío no pide elegir un tipo", () => {
    const soloTerritorial: RegistroDeCampanas = {
      ...VACIO,
      tipos: VACIO.tipos.map((t) => (t.tipo === "territorial" ? { ...t, motivo: "Primero envía la muestra desde Hojas de ruta" } : { ...t, del_estudio: false })),
    };
    expect(soloFaltaLaMuestra(soloTerritorial)).toBe(true);
    expect(soloFaltaLaMuestra({ ...soloTerritorial, tipos: soloTerritorial.tipos.map((t) => ({ ...t, del_estudio: true })) })).toBe(false);
  });

  it("aulas se deshabilita si el proyecto ya tiene la suya", () => {
    const html = tipos(LLENO);
    expect(html).toContain("El proyecto ya tiene su campaña de aulas.");
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });
});
