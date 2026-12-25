// Los pasos de Envío por Mailchimp, calculados del estado de la campaña (api/mailchimpRuta.ts). Puro: sin
// React ni red, para que cada estado se pruebe con datos.
//
// Un paso está "hecho", "falta" (es lo siguiente que hay que hacer), tiene un "aviso" (está hecho pero algo
// cambió o no calza) o "espera" a un paso anterior. El primero que no está hecho es el que se abre.

import type { EstadoDeLaRuta, EnvioDeLaRuta, EstadoEnMailchimp } from "../../../../api/mailchimpRuta";
import { fechaConHora } from "../../../../lib/formatoFecha";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { horaDeSalida, yaSalio } from "../estadoDelEnvio";

export type IdDePaso = "conexion" | "audiencia" | "remitente" | "contactos" | "encuesta" | "revision" | "carga" | "envios" | "respuestas";
export type EstadoDePaso = "hecho" | "falta" | "aviso" | "espera";

export type Paso = {
  id: IdDePaso;
  titulo: string;
  estado: EstadoDePaso;
  /** Una línea: lo que hay o lo que falta. */
  resumen: string;
};

const uno = (n: number, a: string, b: string) => (n === 1 ? a : b);
const personas = (n: number) => `${formatoConteo(n)} ${uno(n, "persona", "personas")}`;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const TITULOS: Readonly<Record<IdDePaso, string>> = {
  conexion: "Conexión con Mailchimp",
  audiencia: "Audiencia del estudio",
  remitente: "Remitente",
  contactos: "Contactos y etiquetas",
  encuesta: "Enlace a la encuesta",
  revision: "Revisión y aprobación",
  carga: "Carga a Mailchimp",
  envios: "Borradores de los envíos",
  respuestas: "Quién respondió",
};

export function conectado(e: EstadoDeLaRuta): boolean {
  return e.conexiones.mailchimp.conectado && !e.conexiones.mailchimp.error;
}

export function audienciaLista(e: EstadoDeLaRuta): boolean {
  return Boolean(e.audiencia.list_id) && e.audiencia.existe !== false;
}

export function remitenteListo(e: EstadoDeLaRuta): boolean {
  return Boolean(e.remitente.from_name.trim()) && CORREO.test(e.remitente.reply_to.trim());
}

export function enlacesListos(e: EstadoDeLaRuta): boolean {
  return e.contactos.efectivos > 0 && e.contactos.con_enlace >= e.contactos.efectivos;
}

export function invitacion(e: EstadoDeLaRuta): EnvioDeLaRuta | null {
  return e.envios.find((s) => s.kind === "invitacion") ?? e.envios[0] ?? null;
}

export function recordatorios(e: EstadoDeLaRuta): EnvioDeLaRuta[] {
  return e.envios.filter((s) => s.kind === "recordatorio");
}

/** La carga vale para la audiencia elegida y la lista de hoy. */
export function cargaVigente(e: EstadoDeLaRuta): boolean {
  return Boolean(e.carga) && e.carga?.list_id === e.audiencia.list_id && !e.carga_desfasada;
}

/** Lo que impide subir la audiencia según la revisión de cada envío, sin repetir. */
export function bloqueosDeLaCarga(e: EstadoDeLaRuta): { code: string; detalle: string }[] {
  const vistos = new Map<string, { code: string; detalle: string }>();
  for (const s of e.envios) for (const b of s.revision?.bloquea_audiencia ?? []) if (b.detalle && !vistos.has(b.detalle)) vistos.set(b.detalle, b);
  return [...vistos.values()];
}

const ROTULO_MC: Readonly<Record<EstadoEnMailchimp, string>> = {
  save: "Borrador en Mailchimp",
  paused: "En pausa en Mailchimp",
  schedule: "Programado en Mailchimp",
  sending: "Enviándose",
  sent: "Enviado",
  borrado: "Borrado en Mailchimp",
  desconocido: "Creado en Mailchimp",
};

/** La línea que acompaña al estado del borrador: cuántos correos salieron, cuándo sale o cuándo se creó. */
export function detalleDelBorrador(s: EnvioDeLaRuta): string {
  const b = s.borrador;
  const st = b?.mailchimp?.estado ?? null;
  if (yaSalio(s) && st !== "sent") return horaDeSalida(s) ? `Salió el ${fechaConHora(horaDeSalida(s))}` : "";
  if (!b) return "";
  if (st === "sent") return `${b.mailchimp?.emails_sent != null ? `${formatoConteo(b.mailchimp.emails_sent)} correos, ` : ""}${b.mailchimp?.send_time ? fechaConHora(b.mailchimp.send_time) : ""}`;
  if (st === "schedule" && b.mailchimp?.send_time) return `Sale el ${fechaConHora(b.mailchimp.send_time)}`;
  if (st === "borrado") return "Se borró en Mailchimp: créalo de nuevo.";
  return `Creado ${fechaConHora(b.at)}${b.recipient_count != null ? `, ${formatoConteo(b.recipient_count)} destinatarios` : ""}`;
}

export function rotuloDelBorrador(s: EnvioDeLaRuta): string {
  if (yaSalio(s) && s.borrador?.mailchimp?.estado !== "sending") return ROTULO_MC.sent;
  if (!s.borrador) return "Sin borrador";
  return ROTULO_MC[s.borrador.mailchimp?.estado ?? "desconocido"];
}

/** Horas tras las que "Quién respondió" se da por viejo para un recordatorio. */
export const HORAS_DE_RESPUESTAS_AL_DIA = 24;

/**
 * A quién llega el borrador de un envío y qué tan al día está "Quién respondió" para un recordatorio.
 * Mailchimp evalúa el segmento al enviar: un recordatorio deja fuera a quien tenga la etiqueta de respondió en ese
 * momento, así que hay que actualizarla justo antes de pulsar Send. `aviso` sale cuando nunca se leyó o
 * la última lectura es de antes del último envío que ya salió o de hace más de un día.
 */
export function destinatariosDelEnvio(e: EstadoDeLaRuta, s: EnvioDeLaRuta, ahora: Date = new Date()): { texto: string; aviso: string | null } {
  const etiqueta = e.seguimiento.tag || "Respondió";
  if (s.kind !== "recordatorio") {
    return {
      texto: s.excluye
        ? `Va a quienes tienen la etiqueta "${e.etiqueta_publico}" y todavía no respondieron.`
        : `Va a todos los que tienen la etiqueta "${e.etiqueta_publico}".`,
      aviso: null,
    };
  }
  const texto = `Va a quienes tienen la etiqueta "${e.etiqueta_publico}" y no la etiqueta "${etiqueta}".`;
  if (envioEnCamino(s)) return { texto, aviso: null };
  if (e.contactos.respondieron == null || !e.contactos.leido_en) {
    return {
      texto,
      aviso: `Antes de crear este recordatorio, marca en Mailchimp a quienes ya respondieron (paso "Quién respondió"): si no, les llega también a ellos.`,
    };
  }
  const leido = Date.parse(e.contactos.leido_en);
  const salidas = e.envios
    .filter((x) => x.send_id !== s.send_id && yaSalio(x))
    .map((x) => Date.parse(horaDeSalida(x)))
    .filter(Number.isFinite);
  const ultimaSalida = salidas.length ? Math.max(...salidas) : null;
  const viejo = Number.isFinite(leido)
    && ((ultimaSalida != null && leido < ultimaSalida) || ahora.getTime() - leido > HORAS_DE_RESPUESTAS_AL_DIA * 3_600_000);
  if (!viejo) return { texto, aviso: null };
  return {
    texto,
    aviso: `Quién respondió se leyó por última vez ${ultimaSalida != null && leido < ultimaSalida ? "antes del último envío" : "hace más de un día"}. `
      + `Actualízalo (paso "Quién respondió") justo antes de pulsar Send en Mailchimp: el recordatorio deja fuera sólo a quien tenga la etiqueta "${etiqueta}" en ese momento.`,
  };
}

/** El borrador se creó para una etiqueta anterior y todavía puede salir: no se dirige a la lista cargada hoy. */
export function borradorConOtraEtiqueta(s: EnvioDeLaRuta): boolean {
  const st = s.borrador?.mailchimp?.estado;
  return Boolean(s.borrador?.otra_etiqueta) && !yaSalio(s) && st !== "borrado";
}

/** El envío ya salió o está por salir en Mailchimp: no hay que volver a crear su borrador. */
export function envioEnCamino(s: EnvioDeLaRuta): boolean {
  return s.borrador?.mailchimp?.estado === "schedule" || yaSalio(s);
}

/** Todos los envíos salieron y nadie de la lista quedó sin la invitación: no hay nada que cargar ni que crear en Mailchimp. */
export function campanaEnviada(e: EstadoDeLaRuta): boolean {
  return e.envios.length > 0 && e.envios.every(yaSalio) && !e.ingresos;
}

export function pasosDeLaRuta(e: EstadoDeLaRuta): Paso[] {
  const pasos: Paso[] = [];
  const push = (id: IdDePaso, estado: EstadoDePaso, resumen: string) => pasos.push({ id, titulo: TITULOS[id], estado, resumen });
  const mc = conectado(e);
  const salieron = e.envios.filter(yaSalio).length;
  const terminada = campanaEnviada(e);

  // 1. Conexión
  if (e.conexiones.mailchimp.error) push("conexion", "falta", "Mailchimp no acepta la clave guardada: pega una vigente.");
  else if (!e.conexiones.mailchimp.conectado) push("conexion", "falta", "Pega la clave de la cuenta de Mailchimp.");
  else push("conexion", "hecho", `Conectado con la clave ${e.conexiones.mailchimp.masked}.`);

  // 2. Audiencia
  if (!mc) push("audiencia", "espera", "Se elige o se crea al conectar Mailchimp.");
  else if (!e.audiencia.list_id) push("audiencia", "falta", "Crea una audiencia para el estudio o elige una de la cuenta.");
  else if (e.audiencia.existe === false) push("audiencia", "aviso", "La audiencia guardada ya no está en la cuenta: elige otra.");
  else {
    const n = e.audiencia.contactos;
    push("audiencia", "hecho", `${e.audiencia.nombre ?? "Audiencia elegida"}${n != null ? `, ${formatoConteo(n)} ${uno(n, "contacto", "contactos")} en Mailchimp` : ""}.`);
  }

  // 3. Remitente
  if (!remitenteListo(e)) push("remitente", "falta", "Escribe el nombre que verá la persona y el correo de respuesta.");
  else if (e.remitente_verificado === false) {
    push("remitente", "aviso", `${e.remitente.reply_to} no es de un dominio verificado en Mailchimp.`);
  } else push("remitente", "hecho", `${e.remitente.from_name}, responde a ${e.remitente.reply_to}.`);

  // 4. Contactos y etiquetas
  if (e.contactos.efectivos === 0) {
    push("contactos", "falta", e.contactos.importados > 0 ? "La lista no tiene contactos con correo válido." : "Importa la lista de contactos del estudio.");
  } else {
    const control = e.reglas.control_activo ? `, ${personas(e.reglas.control_personas)} en el grupo de control` : "";
    push("contactos", e.reglas.control_desfasado ? "aviso" : "hecho",
      e.reglas.control_desfasado
        ? "La lista cambió después de elegir el grupo de control: vuelve a elegirlo en Reglas."
        : `${e.contactos.se_cargan < e.contactos.efectivos ? `${formatoConteo(e.contactos.se_cargan)} de ` : ""}${personas(e.contactos.efectivos)} con la etiqueta "${e.etiqueta_publico}"${control}.`);
  }

  // 5. Enlace a la encuesta
  const plataforma = e.encuesta.plataforma === "kobo" ? "Kobo" : e.encuesta.plataforma === "surveymonkey" ? "SurveyMonkey" : "";
  if (e.contactos.efectivos === 0) push("encuesta", "espera", "Se genera cuando haya contactos.");
  else if (!plataforma || e.contactos.con_enlace === 0) push("encuesta", "falta", "Elige el formulario y genera un enlace propio para cada persona.");
  else if (!enlacesListos(e)) {
    const faltan = e.contactos.efectivos - e.contactos.con_enlace;
    push("encuesta", "aviso", `${personas(faltan)} sin enlace: vuelve a generar los enlaces.`);
  } else push("encuesta", "hecho", `${plataforma}${e.encuesta.nombre ? `, ${e.encuesta.nombre}` : ""}: cada persona tiene su enlace.`);

  // 6. Revisión y aprobación
  const inv = invitacion(e);
  const errores = inv?.revision?.errores ?? null;
  const apr = e.aprobacion?.estado ?? "sin_aprobar";
  if (inv?.revision && !inv.revision.listo) {
    push("revision", "falta", `El correo tiene ${errores ?? "algún"} ${uno(errores ?? 2, "punto", "puntos")} por corregir en la Revisión del editor.`);
  } else if (apr === "aprobado") push("revision", "hecho", "Revisado y aprobado por el cliente.");
  else if (apr === "cambio_despues") push("revision", "aviso", "El correo cambió después de la aprobación del cliente.");
  else push("revision", "aviso", "Revisado; falta anotar la aprobación del cliente.");

  // 7. Carga
  const listaParaCargar = mc && audienciaLista(e) && e.contactos.efectivos > 0 && enlacesListos(e);
  if (terminada) push("carga", "hecho", e.carga ? `${personas(e.carga.recipients)} en Mailchimp. Los envíos ya salieron.` : "Los envíos ya salieron.");
  else if (!listaParaCargar) push("carga", "espera", "Se sube con la audiencia elegida, los contactos y sus enlaces.");
  else if (!e.carga || e.carga.list_id !== e.audiencia.list_id) push("carga", "falta", `Sube ${personas(e.contactos.se_cargan)} con sus campos y etiquetas.`);
  else if (e.carga_desfasada) push("carga", "aviso", "Desactualizada: la lista o los datos del correo cambiaron después de la carga.");
  else if (e.contactos.sin_decidir > 0) push("carga", "aviso", `${formatoConteo(e.contactos.sin_decidir)} ${uno(e.contactos.sin_decidir, "correo está", "correos están")} en dos públicos y falta elegir su encuesta.`);
  else {
    const fallos = e.carga.failed > 0 ? `; ${formatoConteo(e.carga.failed)} no se pudieron subir` : "";
    push("carga", e.carga.failed > 0 ? "aviso" : "hecho", `${personas(e.carga.recipients)} en Mailchimp con la etiqueta "${e.carga.tag}"${fallos}.`);
  }

  // 8. Borradores
  const conBorrador = e.envios.filter((s) => yaSalio(s) || (s.borrador && s.borrador.mailchimp?.estado !== "borrado")).length;
  if (terminada) push("envios", "hecho", `${salieron} de ${e.envios.length} ${uno(e.envios.length, "envío enviado", "envíos enviados")}.`);
  else if (!cargaVigente(e)) {
    push("envios", "espera", salieron
      ? `${salieron} de ${e.envios.length} ${uno(salieron, "enviado", "enviados")}. El siguiente se crea después de subir los contactos.`
      : "Se crean después de subir los contactos.");
  } else if (conBorrador === 0 && !salieron) push("envios", "falta", `Crea el borrador de la invitación${e.envios.length > 1 ? " y, en su fecha, el de cada recordatorio" : ""}.`);
  else {
    const partes = [`${conBorrador} de ${e.envios.length} ${uno(e.envios.length, "envío", "envíos")} con borrador`];
    if (salieron) partes.push(`${salieron} ${uno(salieron, "enviado", "enviados")}`);
    const repetidos = e.envios.filter((s) => s.borrador?.anteriores.length).length;
    const viejos = e.envios.filter((s) => (["save", "paused", "schedule"].includes(s.borrador?.mailchimp?.estado ?? "") && (s.borrador?.diferencias.length ?? 0) > 0) || borradorConOtraEtiqueta(s)).length;
    if (viejos) partes.push(`${viejos} ${uno(viejos, "desactualizado", "desactualizados")}`);
    if (repetidos) partes.push(`${repetidos} con más de un borrador`);
    const ingresos = e.ingresos?.personas ?? 0;
    if (ingresos) partes.push(`${personas(ingresos)} sin la invitación`);
    push("envios", viejos || repetidos || ingresos ? "aviso" : conBorrador === e.envios.length ? "hecho" : "falta", `${partes.join(", ")}.`);
  }

  // 9. Quién respondió (solo con recordatorios)
  if (recordatorios(e).length) {
    if (terminada) {
      push("respuestas", "hecho", e.contactos.respondieron == null ? "No queda ningún recordatorio por salir."
        : `${personas(e.contactos.respondieron)} ${uno(e.contactos.respondieron, "respondió", "respondieron")}. No queda ningún recordatorio por salir.`);
    } else if (!cargaVigente(e)) push("respuestas", "espera", "Se actualiza antes de cada recordatorio.");
    else if (e.contactos.respondieron == null) push("respuestas", "falta", "Antes de cada recordatorio, marca en Mailchimp a quienes ya respondieron.");
    else push("respuestas", "hecho", `${personas(e.contactos.respondieron)} ${uno(e.contactos.respondieron, "respondió", "respondieron")} y no reciben los recordatorios.`);
  }
  return pasos;
}

/** El paso que se abre: el pedido si existe; con la campaña enviada, los envíos; si no, el primero que falta o el último. */
export function pasoAbierto(pasos: readonly Paso[], pedido: string | null, enviada = false): IdDePaso {
  const p = pasos.find((x) => x.id === pedido);
  if (p) return p.id;
  if (enviada) return "envios";
  return (pasos.find((x) => x.estado === "falta" || x.estado === "aviso") ?? pasos[pasos.length - 1]).id;
}

export function avance(pasos: readonly Paso[]): { hechos: number; total: number } {
  return { hechos: pasos.filter((p) => p.estado === "hecho").length, total: pasos.length };
}
