// Las piezas de una campaña y los pendientes de la portada (ADR 0166): textos, enlaces, orden y lo que no se repite.
import { describe, expect, it } from "vitest";

import { normalizarCampana, type CampanaMaterial } from "../../../api/materialCampanas";
import { PIEZAS, normalizarPreparacion, type IdDePieza, type PreparacionDeCampana } from "../../../api/materialPreparacion";
import { pendientesDelEstudio, piezasEnPantalla } from "./piezasDeCampana";

type Cruda = { estado: string; clave: string; hecho?: number; total?: number; extra?: number; fecha?: string; nombre?: string; id?: string };

const campana = (id: string, tipo: string, mas: Record<string, unknown> = {}) => normalizarCampana({ id, tipo, name: `Campaña ${id}`, ...mas })!;
const preparar = (c: CampanaMaterial, piezas: Partial<Record<IdDePieza, Cruda>>): PreparacionDeCampana =>
  normalizarPreparacion({ hoy: "2026-12-25", campanas: [{ id: c.id, tipo: c.tipo, piezas }] }).campanas[0];

const LISTAS: Record<IdDePieza, Cruda> = {
  muestra: { estado: "listo", clave: "contactos", hecho: 120, total: 120 },
  material: { estado: "listo", clave: "aprobado", fecha: "2026-12-01" },
  responsable: { estado: "no_aplica", clave: "plataforma", nombre: "mailchimp" },
  fecha: { estado: "listo", clave: "proximo_envio", hecho: 0, total: 2, extra: 0, fecha: "2026-12-29", nombre: "Invitación", id: "invitacion" },
  entrega: { estado: "listo", clave: "seguimiento", hecho: 0, total: 2 },
};

const correo = campana("correo.egresados", "correo");
const ump = campana("territorial.principal", "territorial");
const tel = campana("telefonica.principal", "telefonica");

describe("las piezas de una campaña", () => {
  it("cada pieza dice qué hay y enlaza a la pestaña donde se resuelve", () => {
    const [muestra, material, responsable, fecha, entrega] = piezasEnPantalla(correo, preparar(correo, LISTAS));
    expect(muestra).toMatchObject({ rotulo: "Muestra", valor: "120 contactos", detalle: "Con enlace propio", estado: "listo" });
    expect(muestra.href).toContain("seccion=preparacion&pestana=contactos");
    expect(material).toMatchObject({ valor: "Correo aprobado", detalle: "Por el cliente, el 1 dic" });
    expect(responsable).toMatchObject({ valor: "Mailchimp", estado: "no_aplica" });
    expect(fecha).toMatchObject({ valor: "mar 29 dic", detalle: "Invitación" });
    expect(entrega).toMatchObject({ rotulo: "Monitoreo", valor: "Sin envíos" });
  });

  it("lo que se decide en otro módulo enlaza a ese módulo", () => {
    const aulas = campana("aulas.principal", "aulas");
    const piezas = piezasEnPantalla(aulas, preparar(aulas, { ...LISTAS, fecha: { estado: "no_aplica", clave: "agenda" }, responsable: { estado: "no_aplica", clave: "agenda" } }));
    expect(piezas.find((p) => p.id === "fecha")?.href).toMatch(/^\/monitoreo\?modo=aulas/);
    const sinMuestra = piezasEnPantalla(ump, preparar(ump, { ...LISTAS, muestra: { estado: "falta", clave: "sin_envio" } }));
    expect(sinMuestra[0].href).toMatch(/^\/hojas-ruta\?/);
  });

  it("con el campo en marcha, la columna Monitoreo lleva la única cifra de campo y enlaza a su avance", () => {
    const enCampo = campana("territorial.principal", "territorial", { en_campo: { actual: 498, total: 800, unidad: "entrevistas", corte: "2026-12-10" } });
    const entrega = piezasEnPantalla(enCampo, preparar(enCampo, { ...LISTAS, entrega: { estado: "listo", clave: "lectura_directa" } }))[4];
    expect(entrega).toMatchObject({ valor: "498 de 800 (62.3 %)", detalle: "Entrevistas, al 10 dic" });
    expect(entrega.href).toBe("/monitoreo?modo=territorial&seccion=avance&pestana=resumen");
  });

  it("una pieza que el motor no pudo leer lo dice y no se da por resuelta", () => {
    const piezas = piezasEnPantalla(tel, preparar(tel, {}));
    expect(piezas.map((p) => p.valor)).toEqual(PIEZAS.map(() => "Sin leer"));
    expect(pendientesDelEstudio([tel], [preparar(tel, {})])).toEqual([]);
  });
});

describe("los pendientes del estudio", () => {
  it("van primero lo que venció o cambió y después lo que falta, en el orden de las piezas", () => {
    const p = pendientesDelEstudio([tel, ump, correo], [
      preparar(tel, { ...LISTAS, material: { estado: "falta", clave: "sin_hoja" }, responsable: { estado: "parcial", clave: "cuotas_sin_operador", hecho: 3, extra: 2, nombre: "Norte, Sur" }, entrega: { estado: "falta", clave: "sin_hoja" } }),
      preparar(ump, { ...LISTAS, muestra: { estado: "cambio", clave: "ump", hecho: 100, total: 100, extra: 100 }, material: { estado: "cambio", clave: "hojas_de_ruta" } }),
      preparar(correo, { ...LISTAS, fecha: { estado: "cambio", clave: "fecha_pasada", hecho: 0, total: 1, extra: 1, fecha: "2026-12-14", nombre: "Recordatorio 1", id: "recordatorio-1" } }),
    ]);
    // La hoja que falta es un solo pendiente: su conexión con Monitoreo no se repite, ni las hojas de una muestra que cambió.
    expect(p.map((x) => x.id)).toEqual(["territorial.principal/muestra", "correo.egresados/fecha", "telefonica.principal/material", "telefonica.principal/responsable"]);
    expect(p[1]).toMatchObject({
      urgente: true, texto: "Recordatorio 1 sin envío registrado", detalle: "Fecha prevista, lun 14 dic", rotuloAccion: "Cambiar fecha",
      accion: { tipo: "cambiar-fecha", campanaId: "correo.egresados", sendId: "recordatorio-1" },
    });
  });

  it("si Mailchimp se leyó antes de la fecha prevista, primero se actualiza la lectura", () => {
    const vencido = preparar(correo, { ...LISTAS, fecha: { estado: "cambio", clave: "fecha_pasada", hecho: 0, total: 1, extra: 1, fecha: "2026-12-14", nombre: "Recordatorio 1", id: "recordatorio-1" } });
    expect(pendientesDelEstudio([correo], [vencido], [], "2026-12-10T23:05:00")[0]).toMatchObject({
      texto: "Recordatorio 1 sin comprobar en Mailchimp", detalle: "Fecha prevista, lun 14 dic. Última lectura, jue 10 dic",
      rotuloAccion: "Actualizar en Monitoreo", accion: { tipo: "ir" },
    });
    expect(pendientesDelEstudio([correo], [vencido], [], "2026-12-15T09:00:00")[0].rotuloAccion).toBe("Cambiar fecha");
  });

  it("con la fecha pasada, la aprobación que falta va antes que la fecha", () => {
    const p = pendientesDelEstudio([correo], [preparar(correo, { ...LISTAS, material: { estado: "falta", clave: "sin_aprobar" }, fecha: { estado: "cambio", clave: "fecha_pasada", fecha: "2026-12-14", nombre: "Invitación", id: "invitacion" } })]);
    expect(p.map((x) => [x.id, x.urgente])).toEqual([["correo.egresados/material", true], ["correo.egresados/fecha", true]]);
  });

  it("el reparto que no coincide con la hoja de llamadas se avisa y lleva a la asignación", () => {
    const [p] = pendientesDelEstudio([tel], [preparar(tel, { ...LISTAS, responsable: { estado: "cambio", clave: "reparto_distinto", hecho: 10, total: 10, extra: 535 } })]);
    expect(p).toMatchObject({ texto: "535 casos con otro operador en la hoja de llamadas", rotuloAccion: "Revisar reparto", urgente: true });
  });

  it("sin muestra, la campaña tiene un solo pendiente", () => {
    const falta = { estado: "falta", clave: "sin_envio" };
    const p = pendientesDelEstudio([ump], [preparar(ump, { muestra: falta, material: falta, responsable: falta, fecha: { estado: "no_aplica", clave: "plan_de_campo" }, entrega: falta })]);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ texto: "Falta la muestra de Hojas de ruta", rotuloAccion: "Ir a Hojas de ruta" });
  });

  it("las campañas en campo con etapas abiertas son un solo pendiente, al final y después de conciliar", () => {
    const enCampo = { en_campo: { actual: 5, total: 0, unidad: "respuestas", corte: "2026-12-10" }, secciones_cerradas: ["preparacion"] };
    const a = campana("correo.a", "correo", enCampo);
    const b = campana("correo.b", "correo", enCampo);
    const p = pendientesDelEstudio([a, b], [preparar(a, LISTAS), preparar(b, LISTAS)], ["Egresados"]);
    expect(p.map((x) => [x.id, x.de, x.rotuloAccion])).toEqual([["conciliar/Egresados", "Egresados", "Conciliar"], ["etapas", "2 campañas", "Cerrar 4 etapas"]]);
    expect(pendientesDelEstudio([a], [preparar(a, LISTAS)])[0]).toMatchObject({ de: "Campaña correo.a", detalle: "Revisión y Salida a campo", rotuloAccion: "Cerrar 2 etapas" });
  });
});
