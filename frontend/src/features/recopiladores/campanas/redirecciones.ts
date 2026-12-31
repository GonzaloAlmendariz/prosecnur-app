// redirecciones.ts — qué vista abre una dirección de Material de campo (ADR 0111,
// «Redirecciones»).
//
// La campaña es un parámetro de ALCANCE (`campana`), como `pulso`: no es una
// sexta dimensión. El modo es el tipo de la campaña abierta y, si la dirección
// los trae en desacuerdo, manda la campaña. Las direcciones de antes del
// registro —`?seccion=unidades`, `?seccion=catalogo&pestana=correos&foco=<cid>`—
// se LEEN y se reescriben a la forma canónica; nunca se escriben.
//
// Es una función pura: recibe lo que dice la URL y el registro, y devuelve la
// vista y, si hace falta, la dirección canónica que la reemplaza (`replace`).

import type { CampanaMaterial, RegistroDeCampanas, TipoDeCampana } from "../../../api/materialCampanas";
import { PANEL_ESTUDIO } from "../../estudio/panelEstudio";
import { PANEL_ATAJOS_APP, PANEL_CONFIGURACION, PANEL_MODULOS, PANEL_PALETA } from "../../home/panelesHome";
import { SEPARADOR_FOCO } from "../editor/modeloEditor";
import { PESTANAS_DEL_CORREO_LEGADAS } from "../navegacion";
import { resolverSeccionCorreo } from "../correos/navegacionCorreo";
import { SECCION_SEGUIMIENTO, esPestanaDelEstudio, resolverPestanaDeSeguimiento, type PestanaDeSeguimiento } from "../seguimiento/navegacionSeguimiento";
import { resolverSeccionTelefonica } from "../telefonica/navegacionTelefonica";
import { resolverSeccionTerritorial } from "../territorial/navegacionTerritorial";
import { PANEL_CALENDARIO_ENVIOS, PANEL_CANALES_PUBLICOS, PANEL_CONCILIAR_MAILCHIMP, PANEL_ENVIOS_POR_CAMPANA, PANEL_FORMULARIOS_CONTROL, PANEL_NUEVA_CAMPANA_ID, PANEL_RENOMBRAR_CAMPANA, PANEL_TRAER_DE_OTRO_ESTUDIO } from "./panelesCampanas";
import {
  ID_CAMPANA_AULAS,
  campanaAulasNaciente,
  campanaPorId,
  campanasVisibles,
  disponibilidadDe,
  idDeCorreo,
} from "./modeloRegistro";

/** Lo que la URL dice de Material de campo, ya parseado por `useDireccion`. */
export type EntradaDeCampanas = {
  modo?: string;
  campana?: string;
  seccion?: string;
  pestana?: string;
  panel?: string;
  foco?: string;
};

/** Los seis params que esta resolución gobierna; lo que no nombra se quita. */
export type DireccionDeCampanas = {
  modo?: string;
  campana?: string;
  seccion?: string;
  pestana?: string;
  panel?: string;
  foco?: string;
};

export type VistaDeCampanas =
  | { vista: "lista" }
  | { vista: "campana"; campana: CampanaMaterial; modo: TipoDeCampana }
  /** Correo > Seguimiento: todas las campañas de Mailchimp del estudio, sin `campana`. */
  | { vista: "seguimiento"; pestana: PestanaDeSeguimiento };

export type ResolucionDeCampanas = {
  vista: VistaDeCampanas;
  /** Dirección canónica a escribir con `replace`; `null` si la URL ya lo es. */
  reescribir: DireccionDeCampanas | null;
};

export { PANEL_NUEVA_CAMPANA_ID };
/** El panel viejo de «Gestionar campañas» del correo: hoy es la lista. */
export const PANEL_CAMPANAS_LEGADO = "correo-campanas";

/**
 * "Rendimiento por envío" fue un diálogo de la portada hasta el ADR 0169: el rendimiento de los envíos se ve en
 * Monitoreo. El shell lleva allí la dirección guardada.
 */
export const PANEL_RENDIMIENTO_LEGADO = "rendimiento-por-envio";

/** Los paneles que se abren sobre la lista; cualquier otro se quita. */
export const PANELES_DE_LA_LISTA: readonly string[] = [
  PANEL_NUEVA_CAMPANA_ID,
  PANEL_RENOMBRAR_CAMPANA.id,
  PANEL_FORMULARIOS_CONTROL.id,
  PANEL_CANALES_PUBLICOS.id,
  PANEL_CALENDARIO_ENVIOS.id,
  PANEL_CONCILIAR_MAILCHIMP.id,
  PANEL_ENVIOS_POR_CAMPANA.id,
  PANEL_TRAER_DE_OTRO_ESTUDIO.id,
  "correo-campana-borrar",
  "correo-hermanas",
  "correo-importar",
  // Los de toda la app: sin ellos, la configuración, la búsqueda, los atajos y la Ficha no abrían desde la portada.
  PANEL_MODULOS.id,
  PANEL_CONFIGURACION.id,
  PANEL_PALETA.id,
  PANEL_ATAJOS_APP.id,
  PANEL_ESTUDIO.id,
];


function limpio(valor: string | undefined): string {
  return (valor ?? "").trim();
}

function igual(a: DireccionDeCampanas, b: DireccionDeCampanas): boolean {
  const claves: (keyof DireccionDeCampanas)[] = ["modo", "campana", "seccion", "pestana", "panel", "foco"];
  return claves.every((k) => (a[k] ?? "") === (b[k] ?? ""));
}

function resolucion(vista: VistaDeCampanas, deseada: DireccionDeCampanas, entrada: EntradaDeCampanas): ResolucionDeCampanas {
  return { vista, reescribir: igual(deseada, entrada) ? null : deseada };
}

function aLaLista(entrada: EntradaDeCampanas, panel?: string): ResolucionDeCampanas {
  const p = panel ?? limpio(entrada.panel);
  const conPanel = PANELES_DE_LA_LISTA.includes(p);
  const deseada: DireccionDeCampanas = conPanel
    ? { panel: p, ...(entrada.foco && p !== PANEL_NUEVA_CAMPANA_ID ? { foco: entrada.foco } : {}) }
    : {};
  return resolucion({ vista: "lista" }, deseada, entrada);
}

/** Las vistas del inspector del editor de correo: solo existen en Material › Editor. */
const PANELES_DEL_EDITOR_DE_CORREO: readonly string[] = ["correo-identidad", "correo-destinatarios", "correo-revision", "correo-envios"];

/**
 * El panel que la campaña puede montar (auditoría estética, B17): uno del correo (`correo-*`, "Variables de los
 * contactos") no se abre en una campaña de otro tipo, así que la dirección lo suelta en vez de mostrar un diálogo
 * que no corresponde ("El proyecto no tiene otras campañas de correo").
 */
function panelDelTipo(panel: string | undefined, tipo: TipoDeCampana): string {
  const p = limpio(panel);
  if (tipo !== "correo" && (p.startsWith("correo-") || p === "contactos-variables")) return "";
  return p;
}

function conPanelDelTipo(panel: string | undefined, tipo: TipoDeCampana): { panel?: string } {
  const p = panelDelTipo(panel, tipo);
  return p ? { panel: p } : {};
}

/** La campaña de aulas abierta, con la sección y la pestaña que traía la URL. */
function aAulas(campana: CampanaMaterial, entrada: EntradaDeCampanas): ResolucionDeCampanas {
  const deseada: DireccionDeCampanas = {
    modo: "aulas",
    campana: campana.id,
    ...(entrada.seccion ? { seccion: entrada.seccion } : {}),
    ...(entrada.pestana ? { pestana: entrada.pestana } : {}),
    ...conPanelDelTipo(entrada.panel, "aulas"),
    ...(entrada.foco ? { foco: entrada.foco } : {}),
  };
  return resolucion({ vista: "campana", campana, modo: "aulas" }, deseada, entrada);
}

/**
 * La campaña territorial abierta (ADR 0118 §4): sección y pestaña siempre
 * canónicas; `foco` es la UMP y `panel` la hoja (u otro panel de la campaña).
 */
function aTerritorial(campana: CampanaMaterial, entrada: EntradaDeCampanas): ResolucionDeCampanas {
  const { seccion, pestana } = resolverSeccionTerritorial(entrada.seccion, entrada.pestana);
  const deseada: DireccionDeCampanas = {
    modo: "territorial",
    campana: campana.id,
    seccion,
    pestana,
    ...conPanelDelTipo(entrada.panel, "territorial"),
    ...(entrada.foco ? { foco: entrada.foco } : {}),
  };
  return resolucion({ vista: "campana", campana, modo: "territorial" }, deseada, entrada);
}

/** La campaña telefónica abierta (P10): sección y pestaña siempre canónicas. */
function aTelefonica(campana: CampanaMaterial, entrada: EntradaDeCampanas): ResolucionDeCampanas {
  const { seccion, pestana } = resolverSeccionTelefonica(entrada.seccion, entrada.pestana);
  const deseada: DireccionDeCampanas = {
    modo: "telefonica",
    campana: campana.id,
    seccion,
    pestana,
    ...conPanelDelTipo(entrada.panel, "telefonica"),
    // El corte elegido en Seguimiento › Cortes de supervisión; en las demás pestañas no significa nada.
    ...(pestana === "cortes" && limpio(entrada.foco) ? { foco: limpio(entrada.foco) } : {}),
  };
  return resolucion({ vista: "campana", campana, modo: "telefonica" }, deseada, entrada);
}

/**
 * Una supervisión por lote de antes (ADR 0125 A3; `campana=supervision.<lote>` o `modo=supervision`). Ya no es una
 * campaña aparte (decisión de Gonzalo, 2026-12-11): su lote es un corte de la telefónica de la que viene, y la
 * dirección abre ese corte en Seguimiento › Cortes de supervisión. Sin una telefónica a la que llevarla, la lista.
 */
function aSupervisionVieja(registro: RegistroDeCampanas, entrada: EntradaDeCampanas, campanaPedida: string): ResolucionDeCampanas {
  const vieja = campanaPedida ? campanaPorId(registro, campanaPedida) : laUnicaVieja(registro);
  const lote = (vieja?.estado?.tipo === "supervision" ? vieja.estado.lote_id : "")
    || (campanaPedida.startsWith("supervision.") ? campanaPedida.slice("supervision.".length) : "");
  const vieneDe = vieja?.relacion?.viene_de ? campanaPorId(registro, vieja.relacion.viene_de) : null;
  const telefonica = vieneDe && vieneDe.tipo === "telefonica" && !vieneDe.archived ? vieneDe : laUnicaDe(registro, "telefonica");
  if (!telefonica) return aLaLista({ ...entrada, foco: undefined }, "");
  return aTelefonica(telefonica, { seccion: "seguimiento", pestana: "cortes", panel: entrada.panel, ...(lote ? { foco: `lote-${lote}` } : {}) });
}

function laUnicaVieja(registro: RegistroDeCampanas): CampanaMaterial | null {
  const viejas = registro.campaigns.filter((c) => c.tipo === "supervision" && !c.archived);
  return viejas.length === 1 ? viejas[0] : null;
}

/**
 * El correo abierto, en las cinco etapas del ADR 0161; las secciones de antes (`correo`, Origen, Material y
 * Entrega) se leen como alias y se reescriben. `foco` es el bloque del editor y se conserva en las
 * demás pestañas, donde el editor sigue montado (oculto) con su borrador.
 */
function aCorreo(campana: CampanaMaterial, entrada: EntradaDeCampanas, bloque: string | null): ResolucionDeCampanas {
  // Flujo de respuesta, Prueba de horarios y Correo personal son del estudio entero (ADR 0168).
  if (esPestanaDelEstudio(entrada.pestana)) return aSeguimiento(entrada);
  const panel = limpio(entrada.panel);
  // Un panel del inspector del editor pedido desde otra sección abre el editor con ese panel (B17).
  const { seccion, pestana } = PANELES_DEL_EDITOR_DE_CORREO.includes(panel)
    ? { seccion: "preparacion", pestana: "editor" }
    : resolverSeccionCorreo(entrada.seccion, entrada.pestana);
  const deseada: DireccionDeCampanas = {
    modo: "correo",
    campana: campana.id,
    seccion,
    pestana,
    ...(panel && panel !== PANEL_CAMPANAS_LEGADO ? { panel } : {}),
    ...(bloque ? { foco: bloque } : {}),
  };
  return resolucion({ vista: "campana", campana, modo: "correo" }, deseada, entrada);
}

/**
 * Seguimiento de correos del estudio, abierto desde la lista: la dirección no lleva `campana` (una que no es
 * de correo se quita) ni `foco`; el panel se conserva.
 */
function aSeguimiento(entrada: EntradaDeCampanas): ResolucionDeCampanas {
  const pestana = resolverPestanaDeSeguimiento(entrada.pestana);
  const panel = limpio(entrada.panel);
  const deseada: DireccionDeCampanas = {
    modo: "correo",
    seccion: SECCION_SEGUIMIENTO,
    pestana,
    ...(panel ? { panel } : {}),
  };
  return resolucion({ vista: "seguimiento", pestana }, deseada, entrada);
}

function laUnicaDe(registro: RegistroDeCampanas, tipo: TipoDeCampana): CampanaMaterial | null {
  const deEseTipo = campanasVisibles(registro).filter((c) => c.tipo === tipo);
  return deEseTipo.length === 1 ? deEseTipo[0] : null;
}

/** ¿La URL es un enlace viejo a Catálogo › Correos (o un alias escrito a mano)? */
function esEnlaceViejoAlCorreo(entrada: EntradaDeCampanas): boolean {
  const pestana = limpio(entrada.pestana).toLowerCase();
  const seccion = limpio(entrada.seccion).toLowerCase();
  if (!PESTANAS_DEL_CORREO_LEGADAS.includes(pestana)) return false;
  return !seccion || seccion === "catalogo" || seccion === "materiales" || seccion === "fichas";
}

/** `<cid>` o `<cid>~<bloque>`: el foco de Catálogo › Correos antes del registro. */
function partirFocoViejo(foco: string): { cid: string; bloque: string | null } {
  const corte = foco.indexOf(SEPARADOR_FOCO);
  if (corte < 0) return { cid: foco, bloque: null };
  const bloque = foco.slice(corte + SEPARADOR_FOCO.length);
  return { cid: foco.slice(0, corte), bloque: bloque || null };
}

/** ¿La URL nombra algo del juego de aulas (sección, pestaña o panel)? */
function nombraAlgoDeAulas(entrada: EntradaDeCampanas): boolean {
  const seccion = limpio(entrada.seccion).toLowerCase();
  if (seccion && seccion !== "campanas" && seccion !== "correo") return true;
  if (!seccion && limpio(entrada.pestana)) return true;
  return limpio(entrada.panel) === "rehacer-plan";
}

export function resolverVistaDeCampanas(entrada: EntradaDeCampanas, registro: RegistroDeCampanas): ResolucionDeCampanas {
  const panel = limpio(entrada.panel);
  const campanaPedida = limpio(entrada.campana);

  // «Gestionar campañas» del correo: hoy es la lista con «Nueva campaña».
  if (panel === PANEL_CAMPANAS_LEGADO) return aLaLista(entrada, PANEL_NUEVA_CAMPANA_ID);
  // "Nueva campaña" vive en la lista: pedido dentro de una campaña, se abre sobre la lista (B17).
  if (panel === PANEL_NUEVA_CAMPANA_ID) return aLaLista(entrada, PANEL_NUEVA_CAMPANA_ID);
  // "Formularios de control" también vive en la lista; es adonde vuelve Formularios tras armar uno.
  if (panel === PANEL_FORMULARIOS_CONTROL.id) return aLaLista(entrada, PANEL_FORMULARIOS_CONTROL.id);
  // Los canales por público son del estudio: se abren sobre la lista, también desde Monitoreo (ADR 0161 §3).
  if (panel === PANEL_CANALES_PUBLICOS.id) return aLaLista(entrada, PANEL_CANALES_PUBLICOS.id);
  // El calendario de envíos es del estudio (ADR 0161 §2): el panel y la vieja pestaña Entrega › Cronograma abren
  // el mismo diálogo sobre la lista.
  if (panel === PANEL_CALENDARIO_ENVIOS.id || limpio(entrada.pestana).toLowerCase() === "cronograma") {
    return aLaLista({ ...entrada, foco: undefined }, PANEL_CALENDARIO_ENVIOS.id);
  }

  const modo = limpio(entrada.modo).toLowerCase();
  if (limpio(entrada.seccion).toLowerCase() === SECCION_SEGUIMIENTO && (!modo || modo === "correo")) {
    // Dentro de una campaña de correo, Seguimiento es su etapa (ADR 0161) y conserva la barra de la campaña;
    // sin una, es el seguimiento de correos del estudio, que se abre desde la lista.
    const deLaCampana = campanaPedida ? campanaPorId(registro, campanaPedida) : null;
    if (!deLaCampana || deLaCampana.archived || deLaCampana.tipo !== "correo") return aSeguimiento(entrada);
  }

  if (campanaPedida.startsWith("supervision.") || (!campanaPedida && limpio(entrada.modo) === "supervision")) {
    return aSupervisionVieja(registro, entrada, campanaPedida);
  }

  if (campanaPedida) {
    const campana = campanaPorId(registro, campanaPedida);
    if (campana && !campana.archived) {
      if (campana.tipo === "aulas") return aAulas(campana, entrada);
      if (campana.tipo === "correo") return aCorreo(campana, entrada, limpio(entrada.foco) || null);
      if (campana.tipo === "telefonica") return aTelefonica(campana, entrada);
      return aTerritorial(campana, entrada);
    }
    // La de aulas que todavía no existe pero se puede crear: nace al abrirla.
    const sinAulas = !registro.campaigns.some((c) => c.tipo === "aulas");
    if (!campana && campanaPedida === ID_CAMPANA_AULAS && sinAulas && disponibilidadDe(registro, "aulas").disponible) {
      return aAulas(campanaAulasNaciente(), entrada);
    }
    // Inexistente, archivada o de un tipo sin vista: la lista, sin rastro.
    return aLaLista(entrada, "");
  }

  if (esEnlaceViejoAlCorreo(entrada) || limpio(entrada.modo) === "correo") {
    const foco = limpio(entrada.foco);
    if (foco && esEnlaceViejoAlCorreo(entrada)) {
      // Catálogo › Correos abría el editor: el foco es uno de sus bloques.
      const { cid, bloque } = partirFocoViejo(foco);
      const campana = campanaPorId(registro, idDeCorreo(cid));
      const alEditor = { ...entrada, seccion: "preparacion", pestana: "editor" };
      return campana && !campana.archived ? aCorreo(campana, alEditor, bloque) : aLaLista(entrada, "");
    }
    const unica = laUnicaDe(registro, "correo");
    return unica ? aCorreo(unica, entrada, esEnlaceViejoAlCorreo(entrada) ? null : foco || null) : aLaLista(entrada, "");
  }

  if (limpio(entrada.modo) === "territorial") {
    const territorial = laUnicaDe(registro, "territorial");
    return territorial ? aTerritorial(territorial, entrada) : aLaLista(entrada, "");
  }

  if (limpio(entrada.modo) === "telefonica") {
    // "Ir a Material" de Monitoreo nombra el lote (`foco=lote-<lote_id>`) sin la campaña: con varias telefónicas, la
    // supervisión de antes de ese lote sabe de cuál viene.
    const lote = limpio(entrada.foco).startsWith("lote-") ? limpio(entrada.foco).slice("lote-".length) : "";
    const vieja = lote ? campanaPorId(registro, `supervision.${lote}`) : null;
    if (vieja && !laUnicaDe(registro, "telefonica")) return aSupervisionVieja(registro, entrada, vieja.id);
    const telefonica = laUnicaDe(registro, "telefonica");
    return telefonica ? aTelefonica(telefonica, entrada) : aLaLista(entrada, "");
  }

  if (limpio(entrada.modo) === "aulas" || nombraAlgoDeAulas(entrada)) {
    const aulas = laUnicaDe(registro, "aulas");
    return aulas ? aAulas(aulas, entrada) : aLaLista(entrada, "");
  }

  return aLaLista(entrada);
}
