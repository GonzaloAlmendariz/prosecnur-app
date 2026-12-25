import { describe, expect, it } from "vitest";

import { normalizarRegistroDeCampanas, type RegistroDeCampanas } from "../../../api/materialCampanas";
import { REGISTRO_CRUDO, REGISTRO_VACIO_CRUDO } from "../../../api/materialCampanas.fixture";
import { PANELES_POR_MODULO } from "../../../lib/navegacion/manifiesto";
import { resolverVistaDeCampanas, type EntradaDeCampanas } from "./redirecciones";

const CON_LAS_DOS = normalizarRegistroDeCampanas(REGISTRO_CRUDO);
const VACIO = normalizarRegistroDeCampanas(REGISTRO_VACIO_CRUDO);

function conCorreos(...ids: string[]): RegistroDeCampanas {
  return {
    ...CON_LAS_DOS,
    campaigns: [
      CON_LAS_DOS.campaigns[0],
      ...ids.map((id) => ({ ...CON_LAS_DOS.campaigns[1], id: `correo.${id}`, ref: id, name: id })),
    ],
  };
}

function ir(entrada: EntradaDeCampanas, registro: RegistroDeCampanas = CON_LAS_DOS) {
  const r = resolverVistaDeCampanas(entrada, registro);
  return { vista: r.vista.vista, campana: r.vista.vista === "campana" ? r.vista.campana.id : null, reescribir: r.reescribir };
}

describe("la dirección de Material de campo (ADR 0111 §Redirecciones)", () => {
  it("`/material-campo` es la lista de campañas", () => {
    expect(ir({})).toEqual({ vista: "lista", campana: null, reescribir: null });
    expect(ir({}, VACIO)).toEqual({ vista: "lista", campana: null, reescribir: null });
  });

  it("una campaña canónica abre sin reescribir nada", () => {
    expect(ir({ modo: "aulas", campana: "aulas.principal", seccion: "unidades", pestana: "lista" }).reescribir).toBeNull();
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "editor", foco: "saludo" })).toEqual({
      vista: "campana", campana: "correo.egresados", reescribir: null,
    });
  });

  it("Seguimiento de correos sin campaña es el del estudio, con su pestaña canónica", () => {
    expect(ir({ modo: "correo", seccion: "seguimiento", pestana: "horarios" })).toEqual({ vista: "seguimiento", campana: null, reescribir: null });
    expect(ir({ modo: "correo", seccion: "seguimiento", pestana: "correo-personal" }, VACIO).vista).toBe("seguimiento");
    // Sin pestaña o con una que no existe: aterriza en Quién respondió.
    expect(ir({ modo: "correo", seccion: "seguimiento" }).reescribir).toEqual({ modo: "correo", seccion: "seguimiento", pestana: "respondieron" });
    expect(ir({ modo: "correo", seccion: "seguimiento", pestana: "otra" }).reescribir).toEqual({ modo: "correo", seccion: "seguimiento", pestana: "respondieron" });
    // Dentro de un correo abierto queda solo Quién respondió; las del estudio sueltan la campaña (ADR 0168).
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "seguimiento", pestana: "respondieron" })).toEqual({
      vista: "campana", campana: "correo.egresados", reescribir: null,
    });
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "seguimiento", pestana: "flujo", panel: "ajustes-lectura" })).toEqual({
      vista: "seguimiento", campana: null, reescribir: { modo: "correo", seccion: "seguimiento", pestana: "flujo", panel: "ajustes-lectura" },
    });
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "seguimiento" }).reescribir).toEqual({
      modo: "correo", campana: "correo.egresados", seccion: "seguimiento", pestana: "respondieron",
    });
    // Con una campaña que no es de correo, la campaña se quita; el panel se conserva.
    expect(ir({ modo: "correo", campana: "aulas.principal", seccion: "seguimiento", pestana: "horarios", panel: "x", foco: "saludo" }).reescribir)
      .toEqual({ modo: "correo", seccion: "seguimiento", pestana: "horarios", panel: "x" });
    // Sin modo también vale; con otro modo no es esta sección.
    expect(ir({ seccion: "seguimiento", pestana: "horarios" }).reescribir).toEqual({ modo: "correo", seccion: "seguimiento", pestana: "horarios" });
    expect(ir({ modo: "aulas", seccion: "seguimiento" }).vista).not.toBe("seguimiento");
  });

  it("la pestaña Contactos del correo es canónica y conserva panel y foco (ADR 0112 §4)", () => {
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "contactos" }).reescribir).toBeNull();
    expect(ir({
      modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "contactos", panel: "contactos-variables", foco: "saludo",
    }).reescribir).toBeNull();
    // Sin sección, o con una pestaña que no existe: se completa o cae en el editor.
    expect(ir({ modo: "correo", campana: "correo.egresados", pestana: "contactos" }).reescribir).toEqual({
      modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "contactos",
    });
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "correo", pestana: "otra" }).reescribir).toEqual({
      modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "editor",
    });
  });

  it("las direcciones de antes (sección correo, ADR 0155) se leen y se reescriben a su etapa", () => {
    const base = { modo: "correo", campana: "correo.egresados" };
    expect(ir({ ...base, seccion: "correo", pestana: "editor", foco: "saludo", panel: "correo-envios" }).reescribir).toEqual({
      ...base, seccion: "preparacion", pestana: "editor", foco: "saludo", panel: "correo-envios",
    });
    expect(ir({ ...base, seccion: "correo", pestana: "contactos" }).reescribir).toEqual({ ...base, seccion: "preparacion", pestana: "contactos" });
    expect(ir({ ...base, seccion: "correo" }).reescribir).toEqual({ ...base, seccion: "preparacion", pestana: "editor" });
    expect(ir({ ...base, seccion: "origen", pestana: "reglas" }).reescribir).toEqual({ ...base, seccion: "preparacion", pestana: "reglas" });
    expect(ir({ ...base, seccion: "entrega", pestana: "calendario" }).reescribir).toEqual({ ...base, seccion: "preparacion", pestana: "calendario" });
    expect(ir({ ...base, seccion: "entrega", pestana: "mailchimp" }).reescribir).toEqual({ ...base, seccion: "salida", pestana: "mailchimp" });
    expect(ir({ ...base, seccion: "entrega", pestana: "traspaso" }).reescribir).toEqual({ ...base, seccion: "cierre", pestana: "traspaso" });
    // Las etapas son canónicas y una pestaña ajena cae en la primera de su etapa.
    expect(ir({ ...base, seccion: "salida", pestana: "mailchimp" }).reescribir).toBeNull();
    expect(ir({ ...base, seccion: "revision", pestana: "otra" }).reescribir).toEqual({ ...base, seccion: "revision", pestana: "prueba" });
  });

  it("los diálogos del plan del estudio se abren por su dirección, sobre la lista", () => {
    const r = ir({ panel: "envios-por-campana" });
    expect(r.vista).toBe("lista");
    expect(r.reescribir).toBeNull();
    // El rendimiento por envío se ve en Monitoreo (ADR 0169): ya no es un diálogo de la portada.
    expect(ir({ panel: "rendimiento-por-envio" }).reescribir).toEqual({});
  });

  it("si `campana` y `modo` discrepan, manda la campaña", () => {
    expect(ir({ modo: "correo", campana: "aulas.principal", seccion: "accesos" })).toEqual({
      vista: "campana",
      campana: "aulas.principal",
      reescribir: { modo: "aulas", campana: "aulas.principal", seccion: "accesos" },
    });
    expect(ir({ modo: "aulas", campana: "correo.egresados", seccion: "unidades" }).reescribir).toEqual({
      modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "contactos",
    });
  });

  it("una sección de aulas sin campaña abre la campaña de aulas; sin ella, la lista", () => {
    expect(ir({ seccion: "accesos", pestana: "vinculacion" })).toEqual({
      vista: "campana",
      campana: "aulas.principal",
      reescribir: { modo: "aulas", campana: "aulas.principal", seccion: "accesos", pestana: "vinculacion" },
    });
    // Un alias viejo también: la sección la canoniza el shell de aulas.
    expect(ir({ seccion: "materiales", pestana: "vista" }).campana).toBe("aulas.principal");
    expect(ir({ seccion: "unidades", panel: "rehacer-plan" }).reescribir).toEqual({
      modo: "aulas", campana: "aulas.principal", seccion: "unidades", panel: "rehacer-plan",
    });
    expect(ir({ seccion: "unidades" }, VACIO)).toEqual({ vista: "lista", campana: null, reescribir: {} });
  });

  it("`?modo=aulas` sin campaña: la única de ese tipo; si no hay, la lista", () => {
    expect(ir({ modo: "aulas", seccion: "catalogo", pestana: "editor" }).reescribir).toEqual({
      modo: "aulas", campana: "aulas.principal", seccion: "catalogo", pestana: "editor",
    });
    expect(ir({ modo: "aulas" }, VACIO).vista).toBe("lista");
  });

  it("Catálogo › Correos con foco va a la campaña de correo y el bloque queda como foco", () => {
    expect(ir({ seccion: "catalogo", pestana: "correos", foco: "egresados~saludo" })).toEqual({
      vista: "campana",
      campana: "correo.egresados",
      reescribir: { modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "editor", foco: "saludo" },
    });
    expect(ir({ seccion: "catalogo", pestana: "correos", foco: "egresados", panel: "correo-envios" }).reescribir).toEqual({
      modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "editor", panel: "correo-envios",
    });
    // Si la campaña del foco no existe, la lista.
    expect(ir({ seccion: "catalogo", pestana: "correos", foco: "borrada~saludo" })).toEqual({ vista: "lista", campana: null, reescribir: {} });
  });

  it("Catálogo › Correos sin foco: la única campaña de correo; con cero o varias, la lista", () => {
    expect(ir({ seccion: "catalogo", pestana: "correos" }).campana).toBe("correo.egresados");
    expect(ir({ seccion: "catalogo", pestana: "correos" }, conCorreos("a", "b")).vista).toBe("lista");
    expect(ir({ seccion: "catalogo", pestana: "correos" }, VACIO).vista).toBe("lista");
    // Los alias a mano siguen llegando: `?pestana=mailchimp`.
    expect(ir({ pestana: "mailchimp" }).campana).toBe("correo.egresados");
  });

  it("`?modo=correo` sin campaña: la única; con varias, la lista", () => {
    expect(ir({ modo: "correo" }).campana).toBe("correo.egresados");
    expect(ir({ modo: "correo" }, conCorreos("a", "b")).vista).toBe("lista");
  });

  it('`?panel=correo-campanas` es la lista con "Nueva campaña" abierto', () => {
    expect(ir({ seccion: "catalogo", pestana: "correos", panel: "correo-campanas" })).toEqual({
      vista: "lista", campana: null, reescribir: { panel: "nueva-campana" },
    });
  });

  it('`?panel=formularios-control` abre sobre la lista, también pedido desde una campaña', () => {
    expect(ir({ panel: "formularios-control" }).vista).toBe("lista");
    expect(ir({ panel: "formularios-control" }).reescribir?.panel ?? "formularios-control").toBe("formularios-control");
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "origen", panel: "formularios-control" })).toEqual({
      vista: "lista", campana: null, reescribir: { panel: "formularios-control" },
    });
  });

  it("los canales por público y el calendario de envíos son del estudio: se abren sobre la lista (ADR 0161)", () => {
    expect(ir({ panel: "canales-publicos", foco: "docentes" })).toEqual({ vista: "lista", campana: null, reescribir: null });
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "entrega", pestana: "cronograma" })).toEqual({
      vista: "lista", campana: null, reescribir: { panel: "calendario-envios" },
    });
    expect(ir({ panel: "calendario-envios" }).vista).toBe("lista");
  });

  it("una campaña inexistente o archivada vuelve a la lista sin rastro", () => {
    expect(ir({ modo: "correo", campana: "correo.borrada", seccion: "correo" })).toEqual({ vista: "lista", campana: null, reescribir: {} });
    const archivada: RegistroDeCampanas = {
      ...CON_LAS_DOS,
      campaigns: CON_LAS_DOS.campaigns.map((c) => (c.tipo === "aulas" ? { ...c, archived: true } : c)),
    };
    expect(ir({ modo: "aulas", campana: "aulas.principal" }, archivada).vista).toBe("lista");
    // Y la sección de aulas sin campaña tampoco la reabre: está archivada.
    expect(ir({ seccion: "unidades" }, archivada).vista).toBe("lista");
  });

  it("la campaña de aulas que aún no existe se abre si el tipo está disponible", () => {
    expect(ir({ modo: "aulas", campana: "aulas.principal", seccion: "unidades" }, VACIO)).toEqual({
      vista: "campana", campana: "aulas.principal", reescribir: null,
    });
  });

  it("cada panel pedido abre donde vive o se suelta (B17)", () => {
    // Un panel del inspector del editor pedido desde Origen abre Material › Editor con ese panel.
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "origen", pestana: "contactos", panel: "correo-identidad" }).reescribir).toEqual({
      modo: "correo", campana: "correo.egresados", seccion: "preparacion", pestana: "editor", panel: "correo-identidad",
    });
    // "Nueva campaña" dentro de una campaña: se abre sobre la lista.
    expect(ir({ modo: "correo", campana: "correo.egresados", seccion: "origen", panel: "nueva-campana" })).toEqual({
      vista: "lista", campana: null, reescribir: { panel: "nueva-campana" },
    });
    // En una campaña de aulas no se montan los paneles del correo; los suyos se conservan.
    expect(ir({ modo: "aulas", campana: "aulas.principal", seccion: "unidades", pestana: "lista", panel: "correo-hermanas" }).reescribir).toEqual({
      modo: "aulas", campana: "aulas.principal", seccion: "unidades", pestana: "lista",
    });
    expect(ir({ modo: "aulas", campana: "aulas.principal", seccion: "unidades", pestana: "lista", panel: "campana-renombrar" }).reescribir).toBeNull();
  });

  it("la lista conserva sólo sus paneles", () => {
    expect(ir({ panel: "nueva-campana" }).reescribir).toBeNull();
    expect(ir({ panel: "campana-renombrar", foco: "correo.egresados" }).reescribir).toBeNull();
    expect(ir({ panel: "correo-identidad" }).reescribir).toEqual({});
    expect(ir({ seccion: "campanas" }).reescribir).toEqual({});
    expect(ir({ modo: "territorial" }).vista).toBe("lista");
  });

  it("los paneles de toda la app se abren sobre la lista", () => {
    for (const { id } of PANELES_POR_MODULO.global ?? []) {
      expect(ir({ panel: id }), id).toEqual({ vista: "lista", campana: null, reescribir: null });
    }
  });
});
