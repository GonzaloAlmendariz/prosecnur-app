// piezasDeCampana.ts: cómo se dice y a dónde lleva cada pieza de una campaña (ADR 0166), sin React.
//
// Material le da a cada unidad de la muestra su material con su acceso, su responsable y su fecha, y se lo entrega a
// Monitoreo. El motor publica el estado de esas cinco piezas (`api/materialPreparacion.ts`); aquí se redactan y se
// enlazan con la etapa donde se resuelven, y de ellas salen los pendientes de la portada. Una pieza que se decide en
// otro módulo se enlaza a ese módulo: no se repite aquí.

import type { CampanaMaterial } from "../../../api/materialCampanas";
import { PIEZAS, type EstadoDePieza, type IdDePieza, type Pieza, type PreparacionDeCampana } from "../../../api/materialPreparacion";
import { enumerar } from "../../../lib/enumerar";
import { fechaCorta, fechaDia } from "../../../lib/formatoFecha";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import type { MonitoreoModoId } from "../../../lib/navegacion/catalogos/monitoreo";
import { serializarDireccion } from "../../../lib/navegacion/direccion";
import { RUTA_MATERIAL_CAMPO, searchDeCampanas } from "./direccionDeCampanas";
import { UNIDAD_DEL_CAMPO, cifraDelCampo, etapasPorCerrar } from "./etapaSegunCampo";
import { ETAPAS, ROTULO_DE_ETAPA, type Etapa } from "./etapas";

export const ROTULO_DE_PIEZA: Readonly<Record<IdDePieza, string>> = {
  muestra: "Muestra",
  material: "Material",
  responsable: "Responsable",
  fecha: "Fecha",
  entrega: "Monitoreo",
};

export type PiezaEnPantalla = {
  id: IdDePieza;
  rotulo: string;
  valor: string;
  detalle: string;
  estado: EstadoDePieza;
  href: string | null;
};

type Texto = { valor: string; detalle?: string; href?: string | null };

// ---- Enlaces ----------------------------------------------------------------------------------------------------

function aEtapa(c: Pick<CampanaMaterial, "id" | "tipo">, seccion: Etapa, pestana: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: c.tipo, campana: c.id, seccion, pestana })}`;
}

const A_HOJAS = serializarDireccion({ modulo: "hojas-ruta", seccion: "seleccion", panel: "salidas" });

/** El modo de Monitoreo que sigue esta campaña: en un estudio con públicos, el de acreditación. */
export function modoDeMonitoreo(c: Pick<CampanaMaterial, "tipo" | "relacion" | "actor">): MonitoreoModoId {
  if (c.tipo === "aulas" || c.tipo === "territorial") return c.tipo;
  if (c.tipo === "telefonica" && !c.relacion?.publico) return "telefonico";
  return "acreditacion";
}

function aMonitoreo(c: CampanaMaterial): string {
  const modo = modoDeMonitoreo(c);
  // Donde Monitoreo cuenta lo que esta campaña salió a buscar: el rendimiento del canal o el avance del campo.
  if (c.tipo === "correo") return serializarDireccion({ modulo: "monitoreo", modo, seccion: "control", pestana: "correo" });
  if (c.tipo === "telefonica") return serializarDireccion({ modulo: "monitoreo", modo, seccion: "control", pestana: "barrido" });
  return serializarDireccion({ modulo: "monitoreo", modo, seccion: "avance", pestana: "resumen" });
}

// ---- Textos -----------------------------------------------------------------------------------------------------

const UNIDAD: Readonly<Record<string, [string, string]>> = {
  ump: ["UMP", "UMP"], ficha: ["ficha", "fichas"], zona: ["zona", "zonas"],
};
const n = (x: number | null) => x ?? 0;
const deUnidad = (clave: string, x: number) => formatoConteoDe(x, ...(UNIDAD[clave] ?? ["unidad", "unidades"]));
const avance = (p: Pieza) => (p.hecho === p.total ? formatoConteo(n(p.total)) : `${formatoConteo(n(p.hecho))} de ${formatoConteo(n(p.total))}`);

function textoDeMuestra(c: CampanaMaterial, p: Pieza): Texto {
  switch (p.clave) {
    case "sin_envio": return { valor: "Sin muestra", detalle: "Se envía desde Hojas de ruta", href: A_HOJAS };
    case "ump": case "ficha": case "zona": return {
      valor: p.clave === "ump" ? `${formatoConteo(n(p.total))} UMP titulares` : deUnidad(p.clave, n(p.total)),
      detalle: p.estado === "cambio"
        ? "Cambió en Hojas de ruta después del envío"
        : [
          p.fecha ? `Envío del ${fechaCorta(p.fecha)}` : null,
          p.extra ? (p.clave === "ump" ? formatoConteoDe(p.extra, "reemplazo") : formatoConteoDe(p.extra, "entrevista")) : null,
        ].filter(Boolean).join(", "),
      href: aEtapa(c, "preparacion", p.clave === "ump" ? "manzanas" : "zonas"),
    };
    case "sin_plan": return { valor: "Sin lista de aulas", detalle: "Sale de Cálculo de muestra", href: aEtapa(c, "preparacion", "fuente") };
    case "aulas": return {
      valor: formatoConteoDe(n(p.total), "aula titular", "aulas titulares"),
      detalle: p.estado === "cambio" ? "La selección cambió en Cálculo de muestra" : p.extra ? `${formatoConteo(p.extra)} entre reemplazos y adicionales` : "",
      href: aEtapa(c, "preparacion", p.estado === "cambio" ? "fuente" : "cursos"),
    };
    case "base_cliente": case "seleccion": return {
      // Con respaldo, la misma base que cuenta Monitoreo: titulares y respaldo.
      valor: formatoConteoDe(n(p.total) + n(p.extra), "caso"),
      detalle: p.extra ? `${formatoConteoDe(n(p.total), "titular", "titulares")} y ${formatoConteo(p.extra)} de respaldo` : p.clave === "seleccion" ? "De Cálculo de muestra" : "De la base cargada",
      href: aEtapa(c, "preparacion", "casos"),
    };
    case "sin_casos": return { valor: "Sin casos", detalle: p.total ? `Meta de ${formatoConteo(p.total)}` : "Se carga la base o se usa la selección", href: aEtapa(c, "preparacion", "casos") };
    case "sin_contactos": return { valor: "Sin contactos", detalle: "Se cargan en Contactos", href: aEtapa(c, "preparacion", "contactos") };
    case "contactos": return {
      valor: formatoConteoDe(n(p.total), "contacto"),
      detalle: p.estado === "parcial" ? `${formatoConteo(n(p.total) - n(p.hecho))} sin enlace propio` : p.hecho ? "Con enlace propio" : "Con un enlace común",
      href: aEtapa(c, "preparacion", "contactos"),
    };
    case "lote": return { valor: formatoConteoDe(n(p.total), "caso") };
    case "sin_lote": return { valor: "Sin lote" };
    default: return { valor: "Sin leer" };
  }
}

function textoDeMaterial(c: CampanaMaterial, p: Pieza): Texto {
  const cuando = fechaCorta(p.fecha);
  switch (p.clave) {
    case "hojas_de_ruta": return { valor: formatoConteoDe(n(p.total), "ficha de UMP", "fichas de UMP"), detalle: "Con hoja de zona y de ruteo", href: aEtapa(c, "salida", "paquetes") };
    case "hojas_de_cuota": return { valor: formatoConteoDe(n(p.total), "hoja de conteo", "hojas de conteo"), detalle: "Con la cuota de cada una", href: aEtapa(c, "revision", "hojas") };
    case "accesos": return {
      valor: p.hecho ? `${avance(p)} con enlace y QR` : "Sin enlaces",
      detalle: p.estado === "cambio" ? "Los enlaces cambiaron: se preparan otra vez" : p.estado === "listo" ? "Una ficha por aula" : "Falta preparar los enlaces",
      href: p.estado === "listo" ? aEtapa(c, "salida", "paquetes") : aEtapa(c, "preparacion", "vinculacion"),
    };
    case "hoja": return { valor: "Libro de barrido", detalle: cuando ? `En Google Sheets desde el ${cuando}` : "En Google Sheets", href: aEtapa(c, "preparacion", "plantilla") };
    case "hoja_del_cliente": return { valor: "Hoja del cliente", detalle: "La que lee Monitoreo", href: aEtapa(c, "preparacion", "plantilla") };
    case "hoja_de_monitoreo": return { valor: "Hoja de llamadas", detalle: "Conectada desde Monitoreo", href: aEtapa(c, "preparacion", "plantilla") };
    case "excel": return { valor: "Libro de barrido", detalle: cuando ? `Descargado el ${cuando}` : "Descargado", href: aEtapa(c, "preparacion", "plantilla") };
    case "sin_hoja": return { valor: "Sin libro de barrido", detalle: "Falta generarlo", href: aEtapa(c, "salida", "asignacion") };
    case "aprobado": return { valor: "Correo aprobado", detalle: cuando ? `Por el cliente, el ${cuando}` : "Por el cliente", href: aEtapa(c, "preparacion", "editor") };
    case "cambio_despues": return { valor: "Correo modificado", detalle: `${formatoConteoDe(n(p.extra), "cambio")} después de la aprobación`, href: aEtapa(c, "revision", "aprobacion") };
    case "sin_aprobar": return { valor: "Sin aprobación", detalle: "Falta la del cliente", href: aEtapa(c, "revision", "aprobacion") };
    case "enviado_sin_aprobacion": return { valor: "Correo enviado", detalle: "Sin aprobación anotada", href: aEtapa(c, "revision", "aprobacion") };
    case "textos_por_completar": return { valor: "Correo incompleto", detalle: formatoConteoDe(n(p.extra), "texto por completar", "textos por completar"), href: aEtapa(c, "preparacion", "editor") };
    case "sin_envio": return { valor: "Sin fichas", detalle: "Salen de la muestra" };
    default: return p.estado === "no_aplica" ? { valor: "No corresponde" } : { valor: "Sin leer" };
  }
}

function textoDeResponsable(c: CampanaMaterial, p: Pieza): Texto {
  const plan = () => aEtapa(c, "salida", "plan");
  switch (p.clave) {
    case "ump": case "ficha": case "zona": return {
      valor: p.hecho ? `${avance(p)} con encuestador` : "Sin encuestadores",
      detalle: p.estado === "cambio" ? "Asignación de un envío anterior"
        : p.estado === "parcial" ? `Faltan ${deUnidad(p.clave, n(p.total) - n(p.hecho))}`
        : p.estado === "listo" ? `Todas las ${UNIDAD[p.clave][1]}` : `${deUnidad(p.clave, n(p.total))} por asignar`,
      href: plan(),
    };
    case "sin_equipo": return { valor: "Sin equipo", detalle: "El padrón se carga en Monitoreo", href: serializarDireccion({ modulo: "monitoreo", modo: "territorial", seccion: "insumos", pestana: "padron" }) };
    case "operadores": return { valor: formatoConteoDe(n(p.hecho), "operador", "operadores"), detalle: "Con sus casos repartidos", href: aEtapa(c, "salida", "asignacion") };
    case "reparto_distinto": return { valor: formatoConteoDe(n(p.hecho), "operador", "operadores"), detalle: `${formatoConteoDe(n(p.extra), "caso")} de otro operador en la hoja`, href: aEtapa(c, "salida", "asignacion") };
    case "cuotas_sin_operador": return { valor: formatoConteoDe(n(p.hecho), "operador", "operadores"), detalle: `${formatoConteoDe(n(p.extra), "cuota")} sin operador: ${p.nombre}`, href: aEtapa(c, "salida", "asignacion") };
    case "sin_operadores": return { valor: "Sin operadores", detalle: "Falta la lista del equipo", href: aEtapa(c, "preparacion", "operadores") };
    // Quién aplica y cuándo se coordina en las tablas del estudio, que son de Monitoreo.
    case "agenda": return { valor: "Aplicadores", detalle: "Se asignan en Monitoreo", href: serializarDireccion({ modulo: "monitoreo", modo: "aulas", seccion: "control" }) };
    case "plataforma": return { valor: p.nombre === "surveymonkey" ? "SurveyMonkey" : "Mailchimp", href: aEtapa(c, "salida", "mailchimp") };
    case "sin_envio": return { valor: "Sin encuestadores", detalle: "Se asignan sobre la muestra" };
    default: return p.estado === "no_aplica" ? { valor: "No corresponde" } : { valor: "Sin leer" };
  }
}

function textoDeFecha(c: CampanaMaterial, p: Pieza): Texto {
  const envios = () => aEtapa(c, "preparacion", "calendario");
  const cortes = () => aEtapa(c, "seguimiento", "cortes");
  const cuando = fechaDia(p.fecha);
  switch (p.clave) {
    case "plan_de_campo": return c.estado?.tipo === "territorial" && c.estado.kind !== "cuotas"
      ? { valor: "Plan de campo", detalle: "Jornadas por encuestador", href: aEtapa(c, "salida", "plan") }
      : { valor: "Sin fechas", detalle: "Por cuotas no hay jornadas" };
    case "agenda": return { valor: "Agenda", detalle: "Se coordina en Monitoreo", href: serializarDireccion({ modulo: "monitoreo", modo: "aulas", seccion: "control" }) };
    case "sin_cortes": return { valor: "Sin cortes", detalle: "Supervisión opcional", href: cortes() };
    case "corte_por_generar": return { valor: `${p.nombre} por generar`, detalle: `Terminó el ${cuando}`, href: cortes() };
    case "corte_sin_seleccion": return { valor: `${p.nombre} sin casos`, detalle: "Falta elegirlos en Monitoreo", href: cortes() };
    case "corte_en_plan": return { valor: p.nombre, detalle: `Termina el ${cuando}`, href: cortes() };
    case "cortes_generados": return { valor: formatoConteoDe(n(p.total), "corte"), detalle: "Con su base generada", href: cortes() };
    case "todos_enviados": return { valor: `${formatoConteoDe(n(p.total), "envío")}`, detalle: cuando ? `Último, ${cuando}` : "Todos enviados", href: envios() };
    case "fecha_pasada": return { valor: `Pasó el ${fechaCorta(p.fecha)}`, detalle: `${p.nombre}, sin envío registrado`, href: envios() };
    case "sin_conciliar": return { valor: `Prevista, ${fechaCorta(p.fecha)}`, detalle: `${p.nombre}, sin emparejar con Mailchimp`, href: envios() };
    case "sin_fecha": return { valor: "Sin fecha", detalle: p.nombre, href: envios() };
    case "proximo_envio": return { valor: cuando, detalle: p.extra ? `${p.nombre}, y ${formatoConteoDe(p.extra, "envío")} sin fecha` : p.nombre, href: envios() };
    default: return p.estado === "no_aplica" ? { valor: "No corresponde" } : { valor: "Sin leer" };
  }
}

function textoDeEntrega(c: CampanaMaterial, p: Pieza): Texto {
  const traspaso = () => aEtapa(c, "cierre", "traspaso");
  if (p.estado === "sin_dato") return { valor: "Sin leer" };
  if (p.clave === "otro_documento") return { valor: "Lee otra hoja", detalle: "Monitoreo tiene otro documento conectado", href: traspaso() };
  if (c.en_campo && p.estado !== "falta") {
    const corte = fechaCorta(c.en_campo.corte);
    return {
      valor: cifraDelCampo(c.en_campo),
      detalle: p.estado === "cambio" ? "La entrega cambió: se entrega otra vez" : `${UNIDAD_DEL_CAMPO[c.en_campo.unidad]}${corte ? `, al ${corte}` : ""}`,
      href: p.estado === "cambio" ? traspaso() : aMonitoreo(c),
    };
  }
  switch (p.clave) {
    // La muestra llega sola a Monitoreo; que haya un formulario conectado es otra cosa y se ve allá.
    case "lectura_directa": return { valor: "Lee la muestra", detalle: "Sin entrevistas todavía", href: traspaso() };
    case "recibo": return {
      valor: "Entregado",
      detalle: p.estado === "cambio" ? "Cambió después: se entrega otra vez" : p.fecha ? `El ${fechaCorta(p.fecha)}` : "",
      href: traspaso(),
    };
    case "hoja_de_llamadas": return { valor: "Conectado", detalle: "Sin llamadas todavía", href: traspaso() };
    case "seguimiento": return p.hecho
      ? { valor: `${formatoConteo(p.hecho)} de ${formatoConteoDe(n(p.total), "envío")}`, detalle: "Con su rendimiento", href: aMonitoreo(c) }
      : { valor: "Sin envíos", detalle: "Se siguen al salir el primero", href: traspaso() };
    case "sin_recibo": return { valor: "Sin entregar", detalle: "Falta entregar aulas y enlaces", href: traspaso() };
    case "sin_hoja": return { valor: "Sin conectar", detalle: "Lee el libro cuando está en Sheets", href: traspaso() };
    case "sin_envio": return { valor: "Sin conectar", detalle: "Necesita la muestra" };
    default: return { valor: "No corresponde" };
  }
}

const TEXTO: Readonly<Record<IdDePieza, (c: CampanaMaterial, p: Pieza) => Texto>> = {
  muestra: textoDeMuestra,
  material: textoDeMaterial,
  responsable: textoDeResponsable,
  fecha: textoDeFecha,
  entrega: textoDeEntrega,
};

/** Las cinco piezas de la campaña, en el orden en que se resuelven. */
export function piezasEnPantalla(c: CampanaMaterial, preparacion: PreparacionDeCampana): PiezaEnPantalla[] {
  return PIEZAS.map((id) => {
    const p = preparacion.piezas[id];
    const t = TEXTO[id](c, p);
    const detalle = t.detalle ?? "";
    return {
      id, rotulo: ROTULO_DE_PIEZA[id], valor: t.valor,
      detalle: detalle ? detalle.charAt(0).toLocaleUpperCase("es-PE") + detalle.slice(1) : "",
      estado: p.estado, href: t.href ?? null,
    };
  });
}

// ---- Pendientes ---------------------------------------------------------------------------------------------------

export type AccionDePendiente =
  | { tipo: "ir"; href: string }
  | { tipo: "cambiar-fecha"; campanaId: string; sendId: string; nombre: string; fecha: string }
  | { tipo: "conciliar"; publico: string }
  | { tipo: "cerrar-etapas"; cierres: { campana: CampanaMaterial; etapas: Etapa[] }[] };

export type Pendiente = {
  id: string;
  /** La campaña a la que pertenece, o cuántas son; vacío si no hace falta decirlo. */
  de: string;
  texto: string;
  detalle: string;
  /** Lo que ya no corresponde a su origen o ya venció; lo demás es un paso que falta. */
  urgente: boolean;
  rotuloAccion: string;
  accion: AccionDePendiente;
};

/** El rótulo del botón que resuelve cada pieza; sin entrada, el pendiente no se lista. */
const ACCION: Readonly<Record<string, string>> = {
  sin_envio: "Ir a Hojas de ruta", ump: "Asignar", ficha: "Asignar", zona: "Asignar",
  sin_plan: "Cargar la lista", aulas: "Revisar cambios", accesos: "Preparar enlaces",
  sin_casos: "Cargar casos", sin_contactos: "Cargar contactos", contactos: "Completar enlaces",
  sin_hoja: "Generar libro", cambio_despues: "Revisar aprobación", sin_aprobar: "Anotar aprobación",
  textos_por_completar: "Completar correo", sin_equipo: "Cargar equipo", sin_operadores: "Agregar operadores",
  cuotas_sin_operador: "Asignar", reparto_distinto: "Revisar reparto", corte_por_generar: "Generar base", corte_sin_seleccion: "Ver cortes",
  sin_fecha: "Poner fecha", proximo_envio: "Poner fecha", recibo: "Entregar", sin_recibo: "Entregar", otro_documento: "Ver traspaso",
};

const FRASE: Readonly<Record<string, (p: Pieza) => string>> = {
  "muestra/ump": () => "La muestra cambió en Hojas de ruta",
  "muestra/ficha": () => "La muestra cambió en Hojas de ruta",
  "muestra/zona": () => "La muestra cambió en Hojas de ruta",
  "muestra/sin_envio": () => "Falta la muestra de Hojas de ruta",
  "muestra/sin_plan": () => "Falta la lista de aulas",
  "muestra/aulas": () => "La selección de aulas cambió",
  "muestra/sin_casos": () => "Faltan los casos",
  "muestra/sin_contactos": () => "Faltan los contactos",
  "muestra/contactos": (p) => `${formatoConteoDe(n(p.total) - n(p.hecho), "contacto")} sin enlace propio`,
  "material/accesos": (p) => (p.estado === "cambio" ? "Los enlaces de las aulas cambiaron" : `${formatoConteoDe(n(p.total) - n(p.hecho), "aula")} sin enlace`),
  "material/sin_hoja": () => "Falta el libro de barrido",
  "material/cambio_despues": () => "El correo cambió después de la aprobación",
  "material/sin_aprobar": () => "Falta la aprobación del cliente",
  "material/textos_por_completar": (p) => `${formatoConteoDe(n(p.extra), "texto")} del correo por completar`,
  "responsable/ump": (p) => (p.estado === "cambio" ? "La asignación es de una muestra anterior" : `${deUnidad("ump", n(p.total) - n(p.hecho))} sin encuestador`),
  "responsable/ficha": (p) => (p.estado === "cambio" ? "La asignación es de una muestra anterior" : `${deUnidad("ficha", n(p.total) - n(p.hecho))} sin encuestador`),
  "responsable/zona": (p) => (p.estado === "cambio" ? "La asignación es de una muestra anterior" : `${deUnidad("zona", n(p.total) - n(p.hecho))} sin encuestador`),
  "responsable/sin_equipo": () => "Falta el equipo de encuestadores",
  "responsable/sin_operadores": () => "Faltan los operadores",
  "responsable/reparto_distinto": (p) => `${formatoConteoDe(n(p.extra), "caso")} con otro operador en la hoja de llamadas`,
  "responsable/cuotas_sin_operador": (p) => `${formatoConteoDe(n(p.extra), "cuota")} sin operador`,
  "fecha/corte_por_generar": (p) => `Base de supervisión del ${p.nombre} por generar`,
  "fecha/corte_sin_seleccion": (p) => `${p.nombre} sin casos elegidos`,
  "fecha/fecha_pasada": (p) => `${p.nombre} sin envío registrado`,
  "fecha/sin_fecha": (p) => `${p.nombre} sin fecha`,
  "fecha/proximo_envio": (p) => `${formatoConteoDe(n(p.extra), "envío")} sin fecha`,
  "entrega/sin_recibo": () => "Falta entregar las aulas a Monitoreo",
  "entrega/recibo": () => "La entrega a Monitoreo cambió",
  "entrega/otro_documento": () => "Monitoreo lee otra hoja de llamadas",
};

/**
 * Lo que falta resolver en el estudio, de lo más urgente a lo menos: primero lo que ya no corresponde a su origen o
 * venció, después los pasos que faltan en el orden de las piezas y al final las etapas que el campo ya dejó atrás.
 * Sin muestra no hay nada más que hacer en esa campaña: sus otras piezas no se listan.
 */
export function pendientesDelEstudio(
  campanas: readonly CampanaMaterial[],
  preparaciones: readonly PreparacionDeCampana[],
  publicosPorConciliar: readonly string[] = [],
  /** Última lectura de Mailchimp. Si es anterior a la fecha prevista no dice si el correo salió: primero se actualiza. */
  lecturaMailchimp: string | null = null,
): Pendiente[] {
  const orden: { peso: number; pendiente: Pendiente }[] = [];
  const cierres: { campana: CampanaMaterial; etapas: Etapa[] }[] = [];
  campanas.forEach((c) => {
    const prep = preparaciones.find((x) => x.id === c.id);
    if (prep) {
      const enPantalla = piezasEnPantalla(c, prep);
      const sinMuestra = prep.piezas.muestra.estado === "falta";
      PIEZAS.forEach((id, i) => {
        const p = prep.piezas[id];
        if (p.estado !== "cambio" && p.estado !== "falta" && p.estado !== "parcial") return;
        if (sinMuestra && id !== "muestra") return;
        const frase = FRASE[`${id}/${p.clave}`];
        const vista = enPantalla[i];
        if (!frase || !vista.href) return;
        // El libro que falta ya es un pendiente del material: su conexión no se repite.
        const vencido = p.clave === "fecha_pasada";
        const sinComprobar = vencido && Boolean(lecturaMailchimp) && String(lecturaMailchimp).slice(0, 10) <= p.fecha.slice(0, 10);
        // Con la fecha del envío ya pasada, lo que le falta al correo también apremia y va antes que la fecha.
        const urgente = p.estado === "cambio" || (id === "material" && prep.piezas.fecha.clave === "fecha_pasada");
        orden.push({
          peso: (urgente ? 0 : 10) + i,
          pendiente: {
            id: `${c.id}/${id}`, de: c.name, urgente, texto: sinComprobar ? `${p.nombre} sin comprobar en Mailchimp` : frase(p),
            detalle: vencido ? `Fecha prevista, ${fechaDia(p.fecha)}${sinComprobar ? `. Última lectura, ${fechaDia(lecturaMailchimp)}` : ""}` : "",
            rotuloAccion: sinComprobar ? "Actualizar en Monitoreo" : vencido ? "Cambiar fecha" : ACCION[p.clave] ?? "Abrir",
            accion: sinComprobar
              ? { tipo: "ir", href: aMonitoreo(c) }
              : vencido
              ? { tipo: "cambiar-fecha", campanaId: c.id, sendId: p.id, nombre: p.nombre, fecha: p.fecha }
              : { tipo: "ir", href: vista.href },
          },
        });
      });
    }
    const etapas = etapasPorCerrar(c);
    if (etapas.length) cierres.push({ campana: c, etapas });
  });
  publicosPorConciliar.forEach((publico) => orden.push({
    peso: 15,
    pendiente: {
      id: `conciliar/${publico}`, de: publico, urgente: false, texto: "Envíos de Mailchimp sin emparejar con el plan", detalle: "",
      rotuloAccion: "Conciliar", accion: { tipo: "conciliar", publico },
    },
  }));
  // Un estudio con varios correos en campo tendría el mismo pendiente por cada uno: va una sola vez, para todos.
  if (cierres.length) {
    const etapas = cierres.reduce((s, x) => s + x.etapas.length, 0);
    orden.push({
      peso: 20,
      pendiente: {
        id: "etapas", urgente: false, de: cierres.length === 1 ? cierres[0].campana.name : formatoConteoDe(cierres.length, "campaña"),
        texto: "Etapas anteriores al campo sin cerrar",
        detalle: enumerar(ETAPAS.filter((e) => cierres.some((x) => x.etapas.includes(e))).map((e) => ROTULO_DE_ETAPA[e])), rotuloAccion: `Cerrar ${formatoConteoDe(etapas, "etapa")}`, accion: { tipo: "cerrar-etapas", cierres },
      },
    });
  }
  return orden.map((x, i) => ({ ...x, i })).sort((a, b) => a.peso - b.peso || a.i - b.i).map((x) => x.pendiente);
}
