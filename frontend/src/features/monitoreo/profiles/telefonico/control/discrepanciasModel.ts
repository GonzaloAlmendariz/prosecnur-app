/**
 * Control › Discrepancias (T9): Kobo y la hoja de barrido no dicen lo mismo.
 *
 * P2: lo primero es la alerta en los dos sentidos, con responsable, CodPulso y
 * proGres, para avisar al equipo; la decisión «Cuenta / No cuenta» viene
 * después. P1: mientras no se decide, la efectiva de Kobo cuenta. P3: «la
 * hoja dice Efectivo y Kobo no tiene envío» va a Avisos. P4: el enumerador de
 * Kobo y el responsable de la hoja son la misma persona; la equivalencia de
 * nombres se confirma en Insumos › Llave y filtros.
 *
 * Fuente: bloque `discrepancias_telefonicas`
 * (`api/R/monitoreo_telefonico_discrepancias.R`): sentido, códigos, envío,
 * enumerador, si es el mismo responsable, decisión vigente y destino.
 */
import type { MonitoreoAcreditacionReports, MonitoreoManualCaseReconciliation, MonitoreoProfile } from "../../../../../api/client";
import { filasDeBloque } from "../navegacion/bloques";
import { formatoConteo } from "../../../../../lib/formatoNumero";

export type SentidoDeDiscrepancia = "kobo_sin_hoja" | "hoja_sin_kobo";

export type EstadoDeDecision = "pendiente" | "cuenta" | "no_cuenta";

export type CasoDeDiscrepancia = {
  sentido: SentidoDeDiscrepancia;
  codigo: string;
  progres: string;
  responsable: string;
  hojaDice: string;
  fechaHoja: string;
  fechaKobo: string;
  responseId: string;
  enumerador: string;
  /**
   * El operador que hizo el envío, con su nombre de la hoja si la equivalencia
   * está confirmada en Llave y filtros ("t02" es Bruno Salazar); sin ella, el
   * usuario de la plataforma tal cual.
   */
  operador: string;
  /** El enumerador de Kobo no es el responsable de la hoja, ni con la equivalencia confirmada. */
  enumeradorDistinto: boolean;
  decision: EstadoDeDecision;
  nota: string;
  decididoEl: string;
};

export const SIN_RESPONSABLE = "Sin asignar";

function texto(valor: unknown) {
  return valor == null ? "" : String(valor).trim();
}

function clave(valor: string) {
  return valor.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** El nombre de la hoja que corresponde a un enumerador de Kobo, con las equivalencias confirmadas. */
export function nombreEnLaHoja(enumerador: string, equivalencias: ReadonlyArray<{ kobo: string; hoja: string }> = []) {
  const par = equivalencias.find((item) => clave(item.kobo) === clave(enumerador));
  return par ? par.hoja : enumerador;
}

export function decisionesTelefonicas(perfil: MonitoreoProfile | null | undefined) {
  const manual = perfil?.reconciliation_decisions?.manual_case_reconciliations ?? {};
  return Object.values(manual).filter((item): item is MonitoreoManualCaseReconciliation => (
    Boolean(item) && item.match_type === "telefonico_discrepancia"
  ));
}

function decisionDeColumna(valor: string): EstadoDeDecision | null {
  if (valor === "cuenta" || valor === "no_cuenta" || valor === "pendiente") return valor;
  return null;
}

/**
 * Los casos del bloque. El motor publica el envío, el enumerador, si es el
 * mismo responsable (con las equivalencias confirmadas), la decisión vigente
 * y el destino (`decision` o `avisos`); una efectiva «No cuenta» sigue en la
 * lista. Con un corte anterior a esas columnas, se completan desde
 * `control_tiempo_kobo` y el perfil.
 */
export function casosDeDiscrepancia(
  reports: MonitoreoAcreditacionReports | null | undefined,
  perfil: MonitoreoProfile | null | undefined,
): CasoDeDiscrepancia[] {
  const envios = new Map<string, { responseId: string; enumerador: string; fecha: string }>();
  filasDeBloque(reports, ["control_tiempo_kobo"]).forEach((fila) => {
    const codigo = texto(fila.CodPulso);
    if (!codigo || envios.has(codigo)) return;
    envios.set(codigo, {
      responseId: texto(fila["Response ID"]),
      enumerador: texto(fila["Responsable plataforma"]),
      fecha: texto(fila["Fecha Kobo"]),
    });
  });
  const decisiones = new Map(decisionesTelefonicas(perfil).map((item) => [item.response_id, item]));
  const porCodigo = new Map(decisionesTelefonicas(perfil).map((item) => [item.declared_code, item]));
  const equivalencias = perfil?.enumerator_equivalences ?? [];
  return filasDeBloque(reports, ["discrepancias_telefonicas"]).map((fila) => {
    const codigo = texto(fila.CodPulso);
    const envio = envios.get(codigo);
    const responsable = texto(fila.Responsable);
    const sentido: SentidoDeDiscrepancia = texto(fila.Destino) === "avisos" || texto(fila.Sentido) === "hoja_sin_kobo" ? "hoja_sin_kobo" : "kobo_sin_hoja";
    const responseId = texto(fila["Response ID"]) || envio?.responseId || "";
    const enumerador = texto(fila["Enumerador Kobo"]) || envio?.enumerador || "";
    const guardada = (responseId ? decisiones.get(responseId) : undefined) ?? porCodigo.get(codigo);
    const sinResponsable = !responsable || /^sin (responsable|asignar)$/i.test(responsable);
    const mismo = texto(fila["Mismo responsable"]);
    const decisionPublicada = decisionDeColumna(texto(fila["Decisión"]));
    return {
      sentido,
      codigo,
      progres: texto(fila.proGres),
      responsable: sinResponsable ? SIN_RESPONSABLE : responsable,
      hojaDice: texto(fila["La hoja dice"]),
      fechaHoja: texto(fila["Fecha hoja"]),
      fechaKobo: texto(fila["Fecha Kobo"]) || envio?.fecha || "",
      responseId,
      enumerador,
      operador: enumerador ? nombreEnLaHoja(enumerador, equivalencias) : "",
      enumeradorDistinto: mismo
        ? mismo === "No"
        : Boolean(enumerador && !sinResponsable && clave(nombreEnLaHoja(enumerador, equivalencias)) !== clave(responsable)),
      decision: decisionPublicada ?? (!guardada ? "pendiente" : guardada.action === "keep_excluded" ? "no_cuenta" : "cuenta"),
      nota: texto(fila.Nota) || guardada?.note || "",
      decididoEl: texto(fila["Decidido el"]) || guardada?.decided_at || "",
    } satisfies CasoDeDiscrepancia;
  });
}

export type GrupoPorResponsable = { responsable: string; casos: CasoDeDiscrepancia[] };

/** Para avisar al equipo: un grupo por responsable, los de más casos primero; «Sin asignar» al final. */
export function porResponsable(casos: readonly CasoDeDiscrepancia[]): GrupoPorResponsable[] {
  const grupos = new Map<string, CasoDeDiscrepancia[]>();
  casos.forEach((caso) => grupos.set(caso.responsable, [...(grupos.get(caso.responsable) ?? []), caso]));
  return [...grupos.entries()]
    .map(([responsable, lista]) => ({ responsable, casos: [...lista].sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true })) }))
    .sort((a, b) => Number(a.responsable === SIN_RESPONSABLE) - Number(b.responsable === SIN_RESPONSABLE)
      || b.casos.length - a.casos.length
      || a.responsable.localeCompare(b.responsable, "es"));
}

const QUE_PASA: Record<SentidoDeDiscrepancia, string> = {
  kobo_sin_hoja: 'La plataforma tiene la efectiva y la hoja no la marca "Efectivo"',
  hoja_sin_kobo: 'La hoja dice "Efectivo" y la plataforma no tiene envío',
};

export function queDice(caso: Pick<CasoDeDiscrepancia, "sentido" | "hojaDice">) {
  return caso.sentido === "kobo_sin_hoja" ? `${QUE_PASA.kobo_sin_hoja} (dice "${caso.hojaDice || "sin status"}")` : QUE_PASA.hoja_sin_kobo;
}

/** Texto para pegar en el chat del equipo: un bloque por responsable, un caso por línea. */
export function textoParaElEquipo(grupos: readonly GrupoPorResponsable[]) {
  return grupos.map((grupo) => [
    `${grupo.responsable} (${formatoConteo(grupo.casos.length)})`,
    ...grupo.casos.map((caso) => `- ${caso.codigo}${caso.progres ? `, proGres ${caso.progres}` : ""}: ${queDice(caso)}`),
  ].join("\n")).join("\n\n");
}

function celdaCsv(valor: string) {
  return /[",\n;]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

/** Un envío sin caso en la base: el motor lo publica con status "Fuera de base". */
export function fueraDeLaBase(caso: Pick<CasoDeDiscrepancia, "hojaDice">) {
  return caso.hojaDice.trim().toLowerCase() === "fuera de base";
}

const ROTULO_DE_DECISION: Record<EstadoDeDecision, string> = { pendiente: "Cuenta mientras tanto", cuenta: "Cuenta", no_cuenta: "No cuenta" };

/**
 * Lo que la columna Decisión dice de un caso. Un envío fuera de la base no
 * cuenta para la meta mientras no tenga caso: no se rotula "Cuenta mientras
 * tanto" (QA 2026-11-16).
 */
export function rotuloDeDecision(caso: Pick<CasoDeDiscrepancia, "sentido" | "decision" | "hojaDice">) {
  if (caso.sentido === "hoja_sin_kobo") return "Va a Avisos";
  if (caso.decision === "pendiente" && fueraDeLaBase(caso)) return "Sin caso, no cuenta";
  return ROTULO_DE_DECISION[caso.decision];
}

/** CSV con una fila por caso, para abrir en Excel o subir a la hoja del equipo. */
export function csvParaElEquipo(casos: readonly CasoDeDiscrepancia[]) {
  const cabecera = ["Responsable", "Código", "proGres", "Discrepancia", "La hoja dice", "Fecha hoja", "Envío en la plataforma", "Operador en la plataforma", "Decisión"];
  const filas = casos.map((caso) => [
    caso.responsable, caso.codigo, caso.progres, QUE_PASA[caso.sentido], caso.hojaDice, caso.fechaHoja, caso.fechaKobo, caso.operador,
    rotuloDeDecision(caso),
  ]);
  return [cabecera, ...filas].map((fila) => fila.map(celdaCsv).join(",")).join("\n");
}

export type ResumenDeDiscrepancias = { koboSinHoja: number; hojaSinKobo: number; pendientes: number; decididos: number };

export function resumenDeDiscrepancias(casos: readonly CasoDeDiscrepancia[]): ResumenDeDiscrepancias {
  const kobo = casos.filter((caso) => caso.sentido === "kobo_sin_hoja");
  return {
    koboSinHoja: kobo.length,
    hojaSinKobo: casos.length - kobo.length,
    pendientes: kobo.filter((caso) => caso.decision === "pendiente").length,
    decididos: kobo.filter((caso) => caso.decision !== "pendiente").length,
  };
}

/**
 * Lo que cuenta la cabecera de la tabla: sus filas, y de qué se compone cada
 * parte ("14 casos: 5 por decidir y 9 van a Avisos"). La misma cifra que la
 * insignia de Control y el chip de la pestaña.
 */
export function cuentaDeLaTabla(resumen: ResumenDeDiscrepancias) {
  const casos = resumen.koboSinHoja + resumen.hojaSinKobo;
  const partes = [
    resumen.pendientes ? `${formatoConteo(resumen.pendientes)} por decidir` : "",
    resumen.decididos ? `${formatoConteo(resumen.decididos)} ${resumen.decididos === 1 ? "decidido" : "decididos"}` : "",
    resumen.hojaSinKobo ? `${formatoConteo(resumen.hojaSinKobo)} ${resumen.hojaSinKobo === 1 ? "va" : "van"} a Avisos` : "",
  ].filter(Boolean);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0] ?? "";
  return `${formatoConteo(casos)} ${casos === 1 ? "caso" : "casos"}${lista ? `: ${lista}` : ""}`;
}

/** Sugerencias de equivalencia (P4): enumeradores de Kobo sin igual en la hoja, emparejados por parecido. */
export function sugerenciasDeEquivalencia(
  enumeradores: readonly string[],
  responsables: readonly string[],
  confirmadas: ReadonlyArray<{ kobo: string; hoja: string }> = [],
) {
  const hoja = [...new Set(responsables.filter(Boolean))];
  const porClave = new Map(hoja.map((nombre) => [clave(nombre), nombre]));
  const yaConfirmados = new Set(confirmadas.map((item) => clave(item.kobo)));
  return [...new Set(enumeradores.filter(Boolean))]
    .filter((enumerador) => !porClave.has(clave(enumerador)) && !yaConfirmados.has(clave(enumerador)))
    .map((enumerador) => {
      const k = clave(enumerador);
      const digitos = k.replace(/\D/g, "");
      const letras = k.replace(/\d/g, "");
      const parecido = hoja.find((nombre) => {
        const h = clave(nombre);
        const hDigitos = h.replace(/\D/g, "");
        const hLetras = h.replace(/\d/g, "");
        // «Operador 14» y «Op-14»: el mismo número y un nombre que abrevia al otro.
        if (digitos && hDigitos && Number(digitos) === Number(hDigitos) && (letras.startsWith(hLetras) || hLetras.startsWith(letras))) return true;
        return h.length >= 4 && (h.includes(k) || k.includes(h));
      }) ?? "";
      return { kobo: enumerador, hoja: parecido };
    })
    .sort((a, b) => a.kobo.localeCompare(b.kobo, "es", { numeric: true }));
}

/** Lo que la hoja de barrido dice de un código: su status y su responsable. */
export type CasoEnLaHoja = { status: string; responsable: string };

/**
 * Un envío de la plataforma que se abrió con el enlace de un caso y en el que
 * se escribió el código de otro (bloque `conflicto_enlace_codpulso`). El motor
 * no decide cuál vale: aquí se muestran los dos casos de la hoja para que lo
 * decida el supervisor.
 */
export type ConflictoDeEnlace = {
  codigoDelEnlace: string;
  codigoEscrito: string;
  fecha: string;
  enumerador: string;
  /** El operador del envío con su nombre de la hoja, como en `CasoDeDiscrepancia`. */
  operador: string;
  delEnlace: CasoEnLaHoja | null;
  escrito: CasoEnLaHoja | null;
  /** El código escrito es otro caso de la hoja, o no está en ella. */
  motivo: "otro-caso" | "fuera-de-la-hoja";
};

/**
 * Status y responsable por código, de los bloques que traen la hoja caso a
 * caso: el cruce completo (`comparacion_codpulso`) y, si un corte no lo trae,
 * la cola de insistencia y los no barridos.
 */
export function casosEnLaHoja(reports: MonitoreoAcreditacionReports | null | undefined): Map<string, CasoEnLaHoja> {
  const casos = new Map<string, CasoEnLaHoja>();
  const anotar = (codigo: string, caso: CasoEnLaHoja) => {
    if (codigo && !casos.has(codigo)) casos.set(codigo, caso);
  };
  filasDeBloque(reports, ["comparacion_codpulso"]).forEach((fila) => anotar(texto(fila.CodPulso), {
    status: texto(fila["Estado telefónico"] ?? fila["Estado telefonico"]),
    responsable: texto(fila.Responsable),
  }));
  filasDeBloque(reports, ["cola_insistencia"]).forEach((fila) => anotar(texto(fila.CodPulso), {
    status: texto(fila.Status),
    responsable: texto(fila.Responsable),
  }));
  filasDeBloque(reports, ["no_barridos_casos"]).forEach((fila) => anotar(texto(fila.CodPulso), {
    status: "No barrido",
    responsable: texto(fila.Responsable),
  }));
  return casos;
}

export function conflictosDeEnlace(
  reports: MonitoreoAcreditacionReports | null | undefined,
  equivalencias: ReadonlyArray<{ kobo: string; hoja: string }> = [],
): ConflictoDeEnlace[] {
  const filas = filasDeBloque(reports, ["conflicto_enlace_codpulso"]);
  if (!filas.length) return [];
  const hoja = casosEnLaHoja(reports);
  const enumeradores = new Map<string, string>();
  filasDeBloque(reports, ["control_tiempo_kobo"]).forEach((fila) => {
    const codigo = texto(fila.CodPulso);
    if (codigo && !enumeradores.has(codigo)) enumeradores.set(codigo, texto(fila["Responsable plataforma"]));
  });
  return filas
    .map((fila) => {
      const codigoDelEnlace = texto(fila["Código del enlace"]);
      const codigoEscrito = texto(fila["Código escrito"]);
      const escrito = hoja.get(codigoEscrito) ?? null;
      const enumerador = texto(fila.Responsable) || enumeradores.get(codigoEscrito) || enumeradores.get(codigoDelEnlace) || "";
      return {
        codigoDelEnlace,
        codigoEscrito,
        fecha: texto(fila.Fecha),
        enumerador,
        operador: enumerador ? nombreEnLaHoja(enumerador, equivalencias) : "",
        delEnlace: hoja.get(codigoDelEnlace) ?? null,
        escrito,
        motivo: escrito ? "otro-caso" : "fuera-de-la-hoja",
      } satisfies ConflictoDeEnlace;
    })
    .filter((item) => item.codigoDelEnlace || item.codigoEscrito)
    .sort((a, b) => a.codigoDelEnlace.localeCompare(b.codigoDelEnlace, "es", { numeric: true }));
}
