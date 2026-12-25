// modeloRegistro.ts — las campañas de Material de campo sin React (ADR 0111).
//
// Una campaña es la entidad de primer nivel del módulo: tiene un tipo cerrado
// (`aulas`, `territorial`, `correo`), un nombre y sus propios elementos. Aquí
// vive lo que puede equivocarse sin pantalla: qué id tiene cada una, cuáles se
// ven en la lista y cuáles están archivadas, qué tipos se pueden crear y qué
// dice la tarjeta de cada una.

import type { MailCampaignSummary } from "../../../api/materialMail";
import type {
  CampanaMaterial,
  DisponibilidadDeTipo,
  EstadoCampanaCorreo,
  RegistroDeCampanas,
  TipoDeCampana,
} from "../../../api/materialCampanas";
import { NOMBRE_DE_PLATAFORMA } from "../correos/dialectos";
import { enumerar } from "../../../lib/enumerar";
import { criterioDeLote, nombreDeLote } from "../supervision/criterioDeLote";
import { fechaCorta as fechaCortaApp } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";

/** La única campaña de aulas mientras `collection_state` sea singular (ADR 0111 §6). */
export const ID_CAMPANA_AULAS = "aulas.principal";
export const NOMBRE_CAMPANA_AULAS = "Campo en aulas";

/** El motivo de `territorial` en un backend sin la campaña habilitada (respaldo derivado). */
export const MOTIVO_TERRITORIAL = "Requiere leer las UMP de Hojas de ruta";

/** La única campaña territorial del proyecto (ADR 0118 §1). */
export const ID_CAMPANA_TERRITORIAL = "territorial.principal";
export const NOMBRE_CAMPANA_TERRITORIAL = "Campo territorial";

/** La única campaña telefónica del proyecto (P10). */
export const ID_CAMPANA_TELEFONICA = "telefonica.principal";
export const NOMBRE_CAMPANA_TELEFONICA = "Barrido telefónico";

/** ADR 0125 A4: en acreditación, «Solo indicando que es de acreditación» (Gonzalo). */
export const NOMBRE_DE_ACREDITACION: Readonly<Partial<Record<TipoDeCampana, string>>> = {
  telefonica: "Multiactor telefónico",
  aulas: "Multiactor en aulas",
  // El correo de una ronda se nombra por su público y su ronda ("Correo, Egresados, ronda 2").
  correo: "Correo",
};

/** Cómo se dice cada fase de Hojas de ruta a quien elige la foto. */
export const ROTULO_DE_FASE: Readonly<Record<"pilot" | "field", string>> = {
  pilot: "Piloto",
  field: "Campo real",
};

export const ROTULO_DEL_TIPO: Readonly<Record<TipoDeCampana, string>> = {
  aulas: "Campo en aulas",
  territorial: "Territorial",
  correo: "Correo",
  telefonica: "Telefónica",
  supervision: "Supervisión",
};

/** Qué es cada tipo, en una línea, para «Nueva campaña». */
export const QUE_ES_EL_TIPO: Readonly<Record<TipoDeCampana, string>> = {
  aulas: "Fichas con QR por curso-horario, accesos, paquetes y entrega a Monitoreo.",
  territorial: "Fichas y hojas de zona por UMP desde la muestra de Hojas de ruta; el avance se sigue en Monitoreo.",
  correo: "Un correo para un grupo, con sus envíos, para Mailchimp o SurveyMonkey.",
  telefonica: "La plantilla del barrido de un listado de casos; Monitoreo lee el Sheets que llena el equipo.",
  supervision: "La base para volver a llamar a los casos de un lote que eligió Monitoreo; Monitoreo lee el veredicto.",
};

export function idDeCorreo(campaignId: string): string {
  return `correo.${campaignId}`;
}

/** El `campaign_id` de mail-* que nombra una campaña de correo; `null` si no es de correo. */
export function refDeCorreo(id: string | null | undefined): string | null {
  if (!id || !id.startsWith("correo.")) return null;
  const ref = id.slice("correo.".length);
  return ref ? ref : null;
}

export function tipoDelId(id: string | null | undefined): TipoDeCampana | null {
  const prefijo = (id ?? "").split(".")[0];
  return prefijo === "aulas" || prefijo === "territorial" || prefijo === "correo" || prefijo === "telefonica" || prefijo === "supervision" ? prefijo : null;
}

/**
 * Una supervisión por lote de antes (ADR 0125 A3) no es una campaña aparte: su lote es un corte de la telefónica
 * (decisión de Gonzalo, 2026-12-11) y no se lista ni entre las archivadas.
 */
function esCampanaDeLaLista(c: CampanaMaterial): boolean {
  return c.tipo !== "supervision";
}

/** Las que se ven en la lista: todas menos las archivadas, en el orden del registro. */
export function campanasVisibles(registro: Pick<RegistroDeCampanas, "campaigns">): CampanaMaterial[] {
  return registro.campaigns.filter((c) => !c.archived && esCampanaDeLaLista(c));
}

export function campanasArchivadas(registro: Pick<RegistroDeCampanas, "campaigns">): CampanaMaterial[] {
  return registro.campaigns.filter((c) => c.archived && esCampanaDeLaLista(c));
}

export function campanaPorId(registro: Pick<RegistroDeCampanas, "campaigns">, id: string | null | undefined): CampanaMaterial | null {
  if (!id) return null;
  return registro.campaigns.find((c) => c.id === id) ?? null;
}

export function disponibilidadDe(registro: Pick<RegistroDeCampanas, "tipos">, tipo: TipoDeCampana): DisponibilidadDeTipo {
  return registro.tipos.find((t) => t.tipo === tipo) ?? { tipo, disponible: false, motivo: null };
}

/**
 * La campaña de aulas que todavía no existe pero se puede abrir: la que nace
 * al elegir «Nueva campaña › Campo en aulas» y se completa sembrando el plan
 * desde Unidades. Sólo mientras el tipo esté disponible (no hay otra).
 */
export function campanaAulasNaciente(): CampanaMaterial {
  return {
    id: ID_CAMPANA_AULAS,
    tipo: "aulas",
    name: NOMBRE_CAMPANA_AULAS,
    actor: "",
    created_at: null,
    archived: false,
    persisted: false,
    ref: "principal",
    estado: null,
  };
}

// ---------------------------------------------------------------------------
// Los correos vivos
// ---------------------------------------------------------------------------

/** Una campaña de correo proyectada de su resumen de `mail-campaigns`. */
export function campanaDeCorreo(c: MailCampaignSummary): CampanaMaterial {
  return {
    id: idDeCorreo(c.campaign_id),
    tipo: "correo",
    name: c.name,
    actor: c.actor,
    created_at: null,
    archived: false,
    persisted: false,
    ref: c.campaign_id,
    estado: {
      tipo: "correo",
      platform: c.platform,
      envios: c.sends.length,
      bloques: c.blocks,
      recipients_loaded: c.recipients_loaded,
      envios_detalle: c.sends.map((s) => ({ send_id: s.send_id, label: s.label, last_export_at: null, last_export_platform: null, borrador_at: null })),
    },
  };
}

/**
 * El registro con los correos que el store tiene AHORA.
 *
 * Los dos leen la misma fuente (`mail_campaigns`), pero el store se escribe en
 * el acto al crear, duplicar, renombrar o borrar, y el registro se relee
 * después. Sin esto, abrir el correo recién creado caería en la lista porque
 * el registro todavía no lo conoce. Del registro se conserva lo que sólo él
 * sabe: la fecha de creación y la última exportación de cada envío.
 */
export function conCorreosVivos(registro: RegistroDeCampanas, correos: readonly MailCampaignSummary[]): RegistroDeCampanas {
  const vivos = new Map(correos.map((c) => [idDeCorreo(c.campaign_id), c]));
  const vistos = new Set<string>();
  const campaigns: CampanaMaterial[] = [];
  for (const campana of registro.campaigns) {
    if (campana.tipo !== "correo") {
      campaigns.push(campana);
      continue;
    }
    const vivo = vivos.get(campana.id);
    if (!vivo) continue;
    vistos.add(campana.id);
    const proyectada = campanaDeCorreo(vivo);
    const previo = campana.estado?.tipo === "correo" ? campana.estado.envios_detalle : [];
    const detalle = new Map(previo.map((e) => [e.send_id, e]));
    campaigns.push({
      ...campana,
      name: vivo.name,
      actor: vivo.actor,
      estado: proyectada.estado && proyectada.estado.tipo === "correo"
        ? {
          ...proyectada.estado,
          // Lo que solo sabe el registro (la lectura de Mailchimp) no viene en el correo vivo: se conserva.
          ...(campana.estado?.tipo === "correo" && campana.estado.rondas_mailchimp !== undefined
            ? { rondas_mailchimp: campana.estado.rondas_mailchimp, ultima_ronda_mailchimp: campana.estado.ultima_ronda_mailchimp ?? null }
            : {}),
          envios_detalle: proyectada.estado.envios_detalle.map((e) => {
            const anterior = detalle.get(e.send_id);
            return anterior ? { ...e, last_export_at: anterior.last_export_at, last_export_platform: anterior.last_export_platform, borrador_at: anterior.borrador_at, enviado_at: anterior.enviado_at } : e;
          }),
        }
        : proyectada.estado,
    });
  }
  for (const c of correos) {
    const id = idDeCorreo(c.campaign_id);
    if (!vistos.has(id)) campaigns.push(campanaDeCorreo(c));
  }
  return { ...registro, campaigns };
}

/** El registro con una campaña recién escrita por el servidor (reemplaza o agrega). */
export function ponerEnRegistro(registro: RegistroDeCampanas, campana: CampanaMaterial, registryRevision: number | null): RegistroDeCampanas {
  const existe = registro.campaigns.some((c) => c.id === campana.id);
  const campaigns = existe ? registro.campaigns.map((c) => (c.id === campana.id ? campana : c)) : [...registro.campaigns, campana];
  // En acreditación la telefónica no es única: hay una por público y ronda (ADR 0125 §5).
  const porRonda = campana.tipo === "telefonica" && campana.relacion?.ronda != null;
  const deCual = campana.tipo === "aulas" ? "de aulas" : campana.tipo === "territorial" ? "territorial" : campana.tipo === "telefonica" && !porRonda ? "telefónica" : null;
  // Revisión con ojo de usuario (1 nov 2026): el motivo seguía diciendo el anterior tras archivar o
  // reabrir. Es el mismo texto que publica el backend (collection_campaigns*.R), según su estado.
  const unica = deCual
    ? campana.archived
      ? `El proyecto ya tiene su campaña ${deCual} (archivada): reábrela.`
      : `El proyecto ya tiene su campaña ${deCual}.`
    : null;
  // Una supervisión toma su lote: deja de ofrecerse, y sin lotes libres el tipo se cierra como lo cierra el backend.
  const sinSuLote = (t: RegistroDeCampanas["tipos"][number]) => {
    const lotes_libres = (t.lotes_libres ?? []).filter((l) => `supervision.${l.lote_id}` !== campana.id);
    return lotes_libres.length ? { ...t, lotes_libres } : { ...t, lotes_libres, disponible: false, motivo: "Cada lote de Monitoreo ya tiene su campaña de supervisión." };
  };
  const sinSuRonda = (t: RegistroDeCampanas["tipos"][number]) => {
    const rondas_libres = (t.rondas_libres ?? []).filter((r) => r.id !== campana.id);
    return rondas_libres.length ? { ...t, rondas_libres } : { ...t, rondas_libres, disponible: false, motivo: "Cada ronda telefónica del Modelo ya tiene su campaña." };
  };
  const tipos = unica
    ? registro.tipos.map((t) => (t.tipo === campana.tipo ? { ...t, disponible: false, motivo: unica } : t))
    : porRonda
      ? registro.tipos.map((t) => (t.tipo === "telefonica" ? sinSuRonda(t) : t))
      : campana.tipo === "supervision"
      ? registro.tipos.map((t) => (t.tipo === "supervision" ? sinSuLote(t) : t))
      : registro.tipos;
  return { ...registro, campaigns, tipos, registry_revision: registryRevision ?? registro.registry_revision };
}

/** Cuándo se exportó cada envío de un correo (`send_id` → ISO); vacío si no es un correo (F16). */
export function exportadosDe(campana: CampanaMaterial): Record<string, string> {
  if (campana.estado?.tipo !== "correo") return {};
  return Object.fromEntries(
    campana.estado.envios_detalle.flatMap((e) => (e.last_export_at ? [[e.send_id, e.last_export_at] as const] : [])),
  );
}

/** Cuándo salió cada envío de un correo según Mailchimp (`send_id` → ISO); vacío si no es un correo. */
export function enviadosDe(campana: CampanaMaterial): Record<string, string> {
  if (campana.estado?.tipo !== "correo") return {};
  return Object.fromEntries(
    campana.estado.envios_detalle.flatMap((e) => (e.enviado_at ? [[e.send_id, e.enviado_at] as const] : [])),
  );
}

/** Marca la exportación de un envío en la tarjeta, sin releer el registro (`export_recorded`). */
export function conExportacion(
  registro: RegistroDeCampanas,
  campanaId: string,
  envio: { send_id: string; last_export_at: string | null; last_export_platform: EstadoCampanaCorreo["envios_detalle"][number]["last_export_platform"] },
): RegistroDeCampanas {
  return {
    ...registro,
    campaigns: registro.campaigns.map((c) => {
      if (c.id !== campanaId || c.estado?.tipo !== "correo") return c;
      return {
        ...c,
        estado: {
          ...c.estado,
          envios_detalle: c.estado.envios_detalle.map((e) => (e.send_id === envio.send_id
            ? { ...e, last_export_at: envio.last_export_at, last_export_platform: envio.last_export_platform }
            : e)),
        },
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// La tarjeta
// ---------------------------------------------------------------------------

export type TonoDeCampana = "neutral" | "activo" | "listo" | "aviso";

export type ResumenDeTarjeta = {
  /** «En preparación», «Entregada a Monitoreo», «Exportada»… */
  estado: string;
  tono: TonoDeCampana;
  /** Barra de avance cuando el tipo tiene un denominador honesto. */
  avance: { actual: number; total: number; rotulo: string } | null;
  /** Los hechos que la barra no dice, uno por línea corta. */
  hechos: string[];
  /** Cifras grandes del dato real (aulas); una cifra sin dato no se pinta. */
  cifras: { valor: number; rotulo: string }[];
  /** Cada envío en su línea, con su estado (correo). */
  envios: { label: string; exportado: boolean; texto: string }[];
};

/** "20 oct": el formato de fecha de la app (`lib/formatoFecha`); `null` si no se lee. */
export function fechaCorta(iso: string): string | null {
  return fechaCortaApp(iso) || null;
}

const formato = new Intl.NumberFormat("es-PE");

/** El estado del despliegue dicho como avance de la campaña, no como estado del motor. */
const ESTADO_DE_LOS_ACCESOS: Readonly<Record<string, string>> = {
  draft: "Accesos en borrador",
  prepared: "Accesos preparados",
  handed_off: "Entregada a Monitoreo",
  stale: "Accesos desactualizados",
};

/**
 * «Invitación exportada 02/09 y Recordatorio 1 pendiente» (ADR 0111 §8): cada
 * envío dice si ya salió de la app. Sin detalle por envío no se inventa nada.
 */
export function lineaDeEnvios(estado: Pick<EstadoCampanaCorreo, "envios_detalle">): string | null {
  if (!estado.envios_detalle.length) return null;
  // Pasada de formato (P3): la frase se une con comas y «y», no con «·».
  return enumerar(estado.envios_detalle.map((e) => {
    const cuando = e.last_export_at ? fechaCorta(e.last_export_at) : null;
    return cuando ? `${e.label} exportada ${cuando}` : `${e.label} pendiente`;
  }));
}

/**
 * `asignadasTerritorial`: titulares con encuestador en la asignación guardada (Entrega), cuando la lista la leyó;
 * sin ella la tarjeta territorial no pinta avance (no se inventa un cero).
 */
export function resumenDeTarjeta(campana: CampanaMaterial, asignadasTerritorial: number | null = null): ResumenDeTarjeta {
  const estado = campana.estado;
  if (campana.tipo === "aulas") {
    if (!estado || estado.tipo !== "aulas" || estado.unidades === 0) {
      return { estado: "Por iniciar", tono: "neutral", avance: null, hechos: ["Siembra las unidades desde la muestra decidida"], cifras: [], envios: [] };
    }
    // El avance se mide sobre titulares, como en el inicio del proyecto. Sin
    // titulares en el plan no hay denominador honesto: no se dibuja barra.
    const total = estado.titulares;
    const status = estado.deployment_status;
    const entregada = status === "handed_off";
    const tono: TonoDeCampana = estado.plan_desfasado || status === "stale"
      ? "aviso"
      : entregada ? "listo" : "activo";
    // Las unidades van como cifra; aquí sólo lo que la cifra no dice.
    const hechos = estado.plan_desfasado ? ["El plan no es el de la selección aleatoria vigente"] : [];
    // Titulares y con enlace sólo con titulares de verdad: un 0 por defecto
    // del motor no es una cifra (y «0 con enlace» sobre él sería falso).
    const cifras = [
      { valor: estado.unidades, rotulo: "unidades" },
      ...(total > 0 ? [{ valor: total, rotulo: "titulares" }, { valor: Math.min(estado.con_enlace, total), rotulo: "con enlace" }] : []),
    ];
    return {
      cifras,
      envios: [],
      estado: ESTADO_DE_LOS_ACCESOS[status] ?? "Accesos sin preparar",
      tono,
      avance: total > 0 ? { actual: Math.min(estado.con_enlace, total), total, rotulo: "titulares con enlace" } : null,
      hechos,
    };
  }
  if (campana.tipo === "correo") {
    if (!estado || estado.tipo !== "correo") {
      return { estado: "En preparación", tono: "activo", avance: null, hechos: [], cifras: [], envios: [] };
    }
    // En Mailchimp un envío sale cuando su borrador está creado (Entrega › Envío por Mailchimp; el Send se pulsa
    // allá); exportar el paquete es la salida de SurveyMonkey y de las campañas de Mailchimp hechas antes de la ruta.
    // Con un borrador creado, la tarjeta cuenta borradores (y un envío exportado como paquete también cuenta).
    const porMailchimp = estado.platform === "mailchimp" && estado.envios_detalle.some((e) => e.borrador_at);
    const salida = (e: (typeof estado.envios_detalle)[number]) => (porMailchimp ? e.borrador_at ?? e.last_export_at : e.last_export_at);
    const exportados = estado.envios_detalle.filter((e) => salida(e)).length;
    const todos = estado.envios_detalle.length > 0 && exportados === estado.envios_detalle.length;
    // Los envíos van uno por línea con su estado; aquí, la salida y el tamaño.
    // Lo que Mailchimp ya envió (última lectura de Monitoreo) manda sobre el borrador y la exportación.
    const enviados = estado.envios_detalle.filter((e) => e.enviado_at).length;
    // Rondas que Mailchimp envió fuera del plan de la app (un estudio armado directo en Mailchimp): la campaña no
    // está "En preparación" aunque su plan no tenga ningún envío registrado.
    const rondasFuera = estado.rondas_mailchimp ?? 0;
    const envios = estado.envios_detalle.map((e) => {
      if (e.enviado_at) return { label: e.label, exportado: true, texto: `enviado ${fechaCorta(e.enviado_at)}` };
      const at = salida(e);
      const cuando = at ? fechaCorta(at) : null;
      const verbo = porMailchimp && e.borrador_at ? "borrador" : "exportado";
      return { label: e.label, exportado: Boolean(cuando), texto: cuando ? `${verbo} ${cuando}` : "pendiente" };
    });
    // Revamp 2026-12-08: los envíos y los bloques como cifras, y los exportados como avance sobre los envíos.
    const total = estado.envios_detalle.length;
    return {
      cifras: [
        { valor: total, rotulo: total === 1 ? "envío" : "envíos" },
        { valor: estado.bloques, rotulo: estado.bloques === 1 ? "bloque" : "bloques" },
      ],
      envios,
      estado: enviados
        ? (enviados === total ? "Enviada" : "Enviada en parte")
        : rondasFuera
          ? "Enviada en Mailchimp"
        : porMailchimp
          ? (todos ? "Borradores en Mailchimp" : exportados ? "Borradores en parte" : "En preparación")
          : (todos ? "Exportada" : exportados ? "Exportada en parte" : "En preparación"),
      tono: enviados ? (enviados === total ? "listo" : "activo") : rondasFuera ? "activo" : todos ? "listo" : "activo",
      avance: total > 0 && (enviados || !rondasFuera)
        ? enviados
          ? { actual: enviados, total, rotulo: total === 1 ? "envío salió por Mailchimp" : "envíos salieron por Mailchimp" }
          : { actual: exportados, total, rotulo: porMailchimp ? (total === 1 ? "envío con borrador en Mailchimp" : "envíos con borrador en Mailchimp") : (total === 1 ? "envío exportado" : "envíos exportados") }
        : null,
      hechos: [
        `Sale por ${NOMBRE_DE_PLATAFORMA[estado.platform]}`,
        ...(rondasFuera
          ? [`${formatoConteo(rondasFuera)} ${rondasFuera === 1 ? "ronda enviada" : "rondas enviadas"} en Mailchimp fuera de la app${estado.ultima_ronda_mailchimp ? `, la última el ${fechaCorta(estado.ultima_ronda_mailchimp) ?? estado.ultima_ronda_mailchimp}` : ""}`]
          : []),
      ],
    };
  }
  if (campana.tipo === "territorial") {
    if (!estado || estado.tipo !== "territorial") {
      return { estado: "Sin muestra enviada", tono: "neutral", avance: null, hechos: ["Envía la muestra desde Hojas de ruta"], cifras: [], envios: [] };
    }
    const cuando = estado.enviado_at ? fechaCorta(estado.enviado_at) : null;
    // Sin fecha de envío la foto ya no está: no hay unidades que pintar.
    if (!cuando) {
      return { estado: "Sin muestra enviada", tono: "aviso", avance: null, hechos: [`Vuelve a enviar la muestra de ${ROTULO_DE_FASE[estado.fase].toLowerCase()} desde Hojas de ruta`], cifras: [], envios: [] };
    }
    return {
      estado: estado.stale ? "Desactualizada" : "Muestra recibida",
      tono: estado.stale ? "aviso" : "activo",
      avance: estado.kind !== "cuotas" && asignadasTerritorial !== null && estado.titulares > 0
        ? { actual: Math.min(asignadasTerritorial, estado.titulares), total: estado.titulares, rotulo: estado.titulares === 1 ? "titular con encuestador" : "titulares con encuestador" }
        : null,
      // Por cuotas no hay titulares ni reemplazos: la tarjeta decía "0 titulares, 0 reemplazos" (checklist 12-08).
      // Solo las entrevistas: el `zonas` del envío cuenta también las zonas sin cuota (7 contra las 4 con hoja de
      // conteo en Revisión), y dos superficies no dan dos números con la misma palabra.
      cifras: estado.kind === "cuotas"
        ? [{ valor: estado.entrevistas ?? 0, rotulo: "entrevistas" }]
        : [
            { valor: estado.titulares, rotulo: "titulares" },
            { valor: estado.reemplazos, rotulo: "reemplazos" },
          ],
      envios: [],
      hechos: [
        `${ROTULO_DE_FASE[estado.fase]}, enviada el ${cuando}`,
        ...(estado.stale ? ["La muestra cambió en Hojas de ruta: reenvíala"] : []),
      ],
    };
  }
  if (campana.tipo === "telefonica") {
    if (!estado || estado.tipo !== "telefonica" || !estado.configurada) {
      return { estado: "Por configurar", tono: "neutral", avance: null, hechos: ["Declara los casos y la llave en Casos"], cifras: [], envios: [] };
    }
    return {
      estado: "Configurada",
      tono: "activo",
      avance: null,
      cifras: [
        { valor: estado.muestra, rotulo: "muestra" },
        { valor: estado.backup, rotulo: "respaldo" },
      ],
      envios: [],
      hechos: [`Llave: ${estado.llave}`],
    };
  }
  if (campana.tipo === "supervision") {
    if (!estado || estado.tipo !== "supervision" || estado.sin_lote) {
      return { estado: "Sin lote", tono: "neutral", avance: null, hechos: ["Monitoreo ya no tiene el lote de esta campaña"], cifras: [], envios: [] };
    }
    return {
      estado: "Lista",
      tono: "activo",
      avance: null,
      cifras: [{ valor: estado.casos, rotulo: estado.casos === 1 ? "caso" : "casos" }],
      envios: [],
      hechos: [`${nombreDeLote(estado.lote_id)}${estado.criterio ? `, ${criterioDeLote(estado.criterio)}` : ""}`],
    };
  }
  return { estado: "No disponible", tono: "neutral", avance: null, hechos: [], cifras: [], envios: [] };
}

/** «3 campañas», «1 campaña», para el contexto de la barra. */
export function cuentaDeCampanas(n: number): string {
  return `${formato.format(n)} ${n === 1 ? "campaña" : "campañas"}`;
}
