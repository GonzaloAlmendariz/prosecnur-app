// Navegación de Material de campo (ADR 0108 §5; antes Recopiladores, ADR 0046)
// y el puente desde las claves que el módulo usó con sus nombres anteriores.
//
// Vive fuera de la página por dos razones. La primera es que la navegación de un
// módulo es un contrato, no un detalle de render: se testea sin montar React. La
// segunda es la regla de la casa de que un page-file grande no crece — cada
// pieza que sale de la página es una que ya no vuelve.
//
// Las claves viejas se LEEN como alias y nunca se ESCRIBEN: un enlace guardado
// con `/recopiladores?seccion=materiales&pestana=paquetes` sigue aterrizando
// donde debe, pero la app reescribe la dirección a la forma canónica.
//
// La carpeta conserva el nombre `recopiladores`: el renombre es del módulo, no
// del código que lo implementa.

import { ETAPAS, esEtapaCanonica, resolverEtapa, type Etapa, type ReglasDeEtapas } from "./campanas/etapas";

export const SECCIONES = ETAPAS;
export type RecopiladoresSeccion = Etapa;

/**
 * Las pestañas de cada etapa (ADR 0161), en su orden. El aterrizaje de cada etapa es su primera
 * pestaña. Correos salió de aquí: cada correo es una campaña propia (ADR 0111 §3) y sus enlaces
 * viejos los resuelve `campanas/redirecciones.ts`.
 */
export const PESTANAS_POR_SECCION = {
  // De qué fuente sale la lista, la lista, los accesos y el material (ADR 0109 §3).
  preparacion: ["fuente", "cursos", "canales", "vinculacion", "tipos", "editor"],
  revision: ["fichas"],
  salida: ["paquetes", "plantillas"],
  // Las fichas que hay que volver a imprimir (ADR 0170) y las aulas agregadas a mano (PR 120).
  seguimiento: ["pendientes", "fuera"],
  cierre: ["traspaso"],
} as const satisfies Record<RecopiladoresSeccion, readonly string[]>;

export type RecopiladoresPestana =
  (typeof PESTANAS_POR_SECCION)[RecopiladoresSeccion][number];

export type DireccionRecopiladores = {
  seccion: RecopiladoresSeccion;
  pestana: RecopiladoresPestana;
};

/** Dónde aterriza el módulo cuando la dirección no dice nada. */
export const DIRECCION_INICIAL: DireccionRecopiladores = {
  seccion: "preparacion",
  pestana: "fuente",
};

const CURSOS: DireccionRecopiladores = { seccion: "preparacion", pestana: "cursos" };
const FUENTE: DireccionRecopiladores = { seccion: "preparacion", pestana: "fuente" };
const CANALES: DireccionRecopiladores = { seccion: "preparacion", pestana: "canales" };
const TIPOS: DireccionRecopiladores = { seccion: "preparacion", pestana: "tipos" };
const EDITOR: DireccionRecopiladores = { seccion: "preparacion", pestana: "editor" };
const PAQUETES: DireccionRecopiladores = { seccion: "salida", pestana: "paquetes" };
const PLANTILLAS: DireccionRecopiladores = { seccion: "salida", pestana: "plantillas" };
const TRASPASO: DireccionRecopiladores = { seccion: "cierre", pestana: "traspaso" };

/**
 * Pestañas viejas → dirección canónica. El reparto cambió cuatro veces: `listado` era una pestaña
 * de Fichas y hoy es la vinculación entre unidad y acceso; `paquetes` era pestaña de Materiales,
 * fue sección, pestaña de Revisión (ADR 0155) y hoy es de Salida a campo (ADR 0161).
 */
const ALIAS_PESTANA: Record<string, DireccionRecopiladores> = {
  // Pestañas de Recopiladores (ADR 0046).
  unidades: CURSOS,
  vista: EDITOR,
  // Pestañas de Fichas QR.
  agenda: CURSOS,
  enlaces: CANALES,
  listado: { seccion: "preparacion", pestana: "vinculacion" },
  salida: PAQUETES,
  retorno: TRASPASO,
  // Pestañas de antes del ADR 0155: Unidades › Lista y Origen, Paquetes › Armado.
  lista: CURSOS,
  origen: FUENTE,
  armado: PAQUETES,
  // Nombres cortos que un humano escribiría a mano en la barra de direcciones.
  validacion: TRASPASO,
  monitoreo: TRASPASO,
};

/**
 * Pestañas que en el modo aulas llevaban al correo (`?seccion=catalogo&pestana=correos`
 * y lo que alguien escribiría a mano). Ya no son de este juego de secciones:
 * se leen para mandar a la campaña de correo (ADR 0111, «Redirecciones»).
 */
export const PESTANAS_DEL_CORREO_LEGADAS: readonly string[] = ["correos", "correo", "mailchimp"];

/**
 * Secciones viejas → dirección canónica. `paquete` cae en Salida a campo › Paquetes: lo que hacía
 * era generar el PDF, que hoy es el armado del paquete. Materiales y Fichas aterrizaban en el editor
 * de la ficha y un enlace guardado debe seguir llevando ahí, no a la galería de Tipos.
 */
const ALIAS_SECCION: Record<string, DireccionRecopiladores> = {
  // Secciones del ADR 0155 que no son etapas del ADR 0161.
  origen: FUENTE,
  accesos: CANALES,
  material: TIPOS,
  entrega: PLANTILLAS,
  // Secciones de Material de campo antes del ADR 0155 §1.
  unidades: CURSOS,
  catalogo: TIPOS,
  paquetes: PAQUETES,
  // Secciones de Recopiladores (ADR 0046).
  "plan-recoleccion": CURSOS,
  materiales: EDITOR,
  "entrega-campo": TRASPASO,
  // Secciones de Fichas QR.
  fichas: EDITOR,
  paquete: PAQUETES,
  // El módulo se registraba con una única sección homónima.
  recopiladores: CURSOS,
  // Nombre corto del ADR 0046, por si se escribe a mano.
  plan: CURSOS,
};

/**
 * Pestañas viejas que, dentro de su sección vieja, nombran una vista de hoy. Van antes que la
 * tabla general porque `origen` es a la vez pestaña vieja y sección vieja.
 */
const ALIAS_EN_SECCION: Readonly<Record<string, Readonly<Record<string, DireccionRecopiladores>>>> = {
  unidades: { lista: CURSOS, origen: FUENTE },
  catalogo: { tipos: TIPOS, editor: EDITOR },
};

const REGLAS: ReglasDeEtapas = {
  pestanas: PESTANAS_POR_SECCION,
  inicial: DIRECCION_INICIAL,
  seccionesViejas: ALIAS_SECCION,
  pestanasViejas: ALIAS_PESTANA,
  enSeccionVieja: ALIAS_EN_SECCION,
};

/**
 * Paneles que viven en una pestaña concreta. `rehacer-plan` se abría sobre la
 * lista; desde E1e la acción vive sólo en Origen de la lista, así que un enlace
 * guardado `?seccion=unidades&panel=rehacer-plan` aterriza ahí con el diálogo
 * abierto.
 */
const PESTANA_DEL_PANEL: Readonly<Record<string, { destino: DireccionRecopiladores; desde: readonly string[] }>> = {
  // Solo desde la lista: el panel no arrastra a Origen de la lista desde Canales o el Editor.
  "rehacer-plan": { destino: FUENTE, desde: ["fuente", "cursos"] },
};

function delPanelPedido(panelCrudo: string | null | undefined, pestana: string): DireccionRecopiladores | null {
  const panel = (panelCrudo ?? "").trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(PESTANA_DEL_PANEL, panel)) return null;
  const { destino, desde } = PESTANA_DEL_PANEL[panel];
  return desde.includes(pestana) ? destino : null;
}

/**
 * Resuelve la dirección a partir de lo que traiga la URL, en el orden en que la
 * información es confiable (`campanas/etapas.ts`). Un panel que vive en una
 * pestaña concreta la elige si la URL cae en una pestaña vecina.
 */
export function resolverDireccion(
  seccionCruda?: string | null,
  pestanaCruda?: string | null,
  panelCrudo?: string | null,
): DireccionRecopiladores {
  const base = resolverEtapa(REGLAS, seccionCruda, pestanaCruda) as DireccionRecopiladores;
  return delPanelPedido(panelCrudo, base.pestana) ?? base;
}

/** `true` si la dirección de la URL ya está en forma canónica. */
export function esDireccionCanonica(
  seccionCruda?: string | null,
  pestanaCruda?: string | null,
  panelCrudo?: string | null,
): boolean {
  if (!esEtapaCanonica(REGLAS, seccionCruda, pestanaCruda)) return false;
  const pestana = (pestanaCruda ?? "").trim().toLowerCase();
  const delPanel = delPanelPedido(panelCrudo, pestana);
  return !delPanel || delPanel.pestana === pestana;
}
