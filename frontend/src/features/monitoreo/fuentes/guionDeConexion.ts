/**
 * Qué se conecta en cada modo de Monitoreo, en qué orden y con qué palabras.
 *
 * El panel de conectar fuente empezaba preguntando **el servicio** —Google
 * Sheets / Kobo / SurveyMonkey— para cualquier estudio. Eso repite en el flujo
 * el defecto de fondo que el rediseño de Fuentes corrigió en las pestañas: la
 * app se organizaba por proveedor externo y el usuario llega con preguntas de
 * estudio. Peor, ofrecía las tres opciones siempre: en un estudio telefónico,
 * que lee un padrón de Sheets y sus efectivas de Kobo, SurveyMonkey no es una
 * elección posible y presentarla como tal es invitar a una fuente mal
 * configurada.
 *
 * Aquí cada familia declara sus piezas. El servicio deja de preguntarse cuando
 * la pieza sólo admite uno —una hoja de barrido es una hoja de cálculo— y se
 * pregunta únicamente donde hay una decisión real, como las respuestas de
 * acreditación, que pueden venir de SurveyMonkey o de Kobo.
 *
 * El orden no es una preferencia: es la dependencia del estudio. En telefónico
 * el barrido va primero porque es lo que trae los estados de llamada, y sin él
 * el padrón es una lista de teléfonos sin operación. En acreditación mandan los
 * instrumentos, porque el estudio se reparte por actor y cada actor tiene el
 * suyo.
 */

import type { MonitoreoActorUnit, MonitoreoSource } from "../../../api/client";
import type { ServicioDeFuente } from "./direccionDeFuente";
import { actorDeLaFuente, basesDelActor, claveDeActor, elencoVisible } from "./rosterDeActores";

export type FamiliaDeMonitoreo =
  | "telefonico"
  | "acreditacion"
  | "territorial"
  | "aulas_universitarias"
  | "digital_general";

export type PapelDeFuente = "universo" | "barrido" | "respuestas" | "supervision" | "control";

/** Los papeles en orden, para validar el que llega por la dirección. */
export const PAPELES_DE_FUENTE: readonly PapelDeFuente[] = ["universo", "barrido", "respuestas", "supervision", "control"];

export type PiezaDelGuion = {
  papel: PapelDeFuente;
  /** Qué es, en el vocabulario del estudio. */
  titulo: string;
  /** Qué aporta al monitoreo. Es lo que la pieza permite calcular. */
  aporta: string;
  /**
   * Servicios que esta pieza admite. Uno solo significa que no hay nada que
   * preguntar: la app lo elige y el paso desaparece del flujo.
   */
  servicios: readonly ServicioDeFuente[];
  /**
   * Si el estudio reparte esta pieza por actor. En acreditación cada actor
   * tiene su encuesta y su padrón; en telefónico hay una sola base y un solo
   * barrido para todo el estudio.
   */
  porActor: boolean;
  /**
   * Si el estudio puede cerrarse sin esta pieza.
   *
   * Una pieza opcional se ofrece pero no cuenta como pendiente: el barrido de
   * acreditación solo existe para los actores con canal telefónico, y marcarlo
   * como faltante en un estudio íntegramente web convertiría el guion en una
   * lista de tareas que nunca se termina.
   */
  opcional?: boolean;
  /**
   * Otra pieza que puede cubrir a esta.
   *
   * Regla de dominio de telefónico, y no un atajo: muchos estudios llevan
   * universo y barrido en **la misma hoja** —cada fila es una persona a llamar y
   * lleva su estado de llamada al lado—. El motor ya lo resuelve así, y sin
   * declararlo aquí el panel pedía conectar un padrón que el estudio ya tiene,
   * contradiciendo a la pantalla de al lado que lo daba por completo.
   */
  cubiertaPor?: PapelDeFuente;
};

export type GuionDeConexion = {
  familia: FamiliaDeMonitoreo;
  /** Cómo se llama el modo, para que el panel diga dónde está el usuario. */
  modo: string;
  piezas: readonly PiezaDelGuion[];
};

const SHEETS = ["google_sheets"] as const;
const KOBO = ["kobo"] as const;
const PLATAFORMAS = ["surveymonkey", "kobo"] as const;

/**
 * El formulario de control de campo (auditoría), declarado como tal en Formularios (decisión de Gonzalo, 9 dic
 * 2026). Es opcional en todos los modos: el estudio cierra sin él. Su nombre es el del contrato de control de
 * cada tipo de estudio (`xlsform_control_contrato.R`).
 */
function piezaDeControl(titulo: string, aporta: string): PiezaDelGuion {
  return { papel: "control", titulo, aporta, servicios: KOBO, porActor: false, opcional: true };
}

const GUIONES: Record<FamiliaDeMonitoreo, GuionDeConexion> = {
  telefonico: {
    familia: "telefonico",
    modo: "Monitoreo telefónico",
    piezas: [
      {
        papel: "barrido",
        titulo: "Hoja de barrido",
        aporta: "Responsable, intentos, estado y fecha de cada llamada",
        servicios: SHEETS,
        porActor: false,
      },
      {
        papel: "universo",
        titulo: "Base de universo",
        aporta: "A quién hay que llamar y las variables de cuota",
        servicios: SHEETS,
        porActor: false,
        cubiertaPor: "barrido",
      },
      {
        papel: "respuestas",
        titulo: "Encuesta en la plataforma",
        aporta: "Qué respuesta cuenta como efectiva",
        servicios: KOBO,
        porActor: false,
      },
      {
        // Opcional: sólo la usa Control › Supervisión, que publica cada ronda
        // en su propia pestaña «Ronda N» de esta hoja sin tocar ninguna otra.
        papel: "supervision",
        titulo: "Hoja de supervisión",
        aporta: "Dónde se publica cada ronda de supervisión, en su pestaña",
        servicios: SHEETS,
        porActor: false,
        opcional: true,
      },
      piezaDeControl("Verificación de llamadas", "Qué casos confirmó el supervisor al volver a llamar"),
    ],
  },
  acreditacion: {
    familia: "acreditacion",
    modo: "Monitoreo multiactor",
    piezas: [
      {
        papel: "respuestas",
        titulo: "Encuesta del actor",
        aporta: "Las respuestas que cuentan para su cuota",
        servicios: PLATAFORMAS,
        porActor: true,
      },
      {
        papel: "universo",
        titulo: "Padrón del actor",
        aporta: "Cuánta gente hay y contra qué se mide el avance",
        servicios: SHEETS,
        porActor: true,
      },
      {
        // El barrido faltaba en este guion y el estudio sí lo usa: `acrconta`
        // tiene una hoja de barrido para Egresados que NO se puede conectar
        // desde aquí. Vivía como preset heredado y se confirmaba desde la
        // sección Teléfono, así que Fuentes —que se presenta como el mostrador
        // de todas las fuentes— tenía un agujero y una segunda puerta en otro
        // sitio. Es `opcional` porque solo aplica a los actores con canal
        // telefónico: exigirlo a todos marcaría el guion como incompleto en un
        // estudio que solo aplica encuestas web.
        papel: "barrido",
        titulo: "Barrido telefónico del actor",
        aporta: "Responsable, intentos, estado y fecha de cada llamada",
        servicios: SHEETS,
        porActor: true,
        opcional: true,
      },
      {
        // Opcional, como en el telefónico: Control › Supervisión lee de aquí la
        // pestaña "Ronda N" de cada ronda cuando la base no sale de Material
        // (bases armadas a mano). Una sola hoja para todos los públicos: el
        // número de ronda no se repite entre públicos.
        papel: "supervision",
        titulo: "Hoja de supervisión",
        aporta: "El resultado de cada rellamada, en la pestaña de su ronda",
        servicios: SHEETS,
        porActor: false,
        opcional: true,
      },
      piezaDeControl("Verificación de casos por actor", "Las respuestas confirmadas al verificarlas"),
    ],
  },
  territorial: {
    familia: "territorial",
    modo: "Monitoreo territorial",
    piezas: [
      {
        papel: "respuestas",
        titulo: "Formulario de campo",
        aporta: "Las encuestas levantadas en ruta",
        servicios: KOBO,
        porActor: false,
      },
      // La hoja de ruta no se conecta aquí: la envía Hojas de ruta y Conexiones la muestra al costado.
      piezaDeControl("Consolidado del recorrido de la UMP", "Visitas y resultados que reporta cada encuestador por UMP"),
    ],
  },
  aulas_universitarias: {
    familia: "aulas_universitarias",
    modo: "Monitoreo de cursos-horario",
    piezas: [
      {
        papel: "respuestas",
        titulo: "Formulario del aula",
        aporta: "Las respuestas levantadas en cada curso-horario",
        servicios: PLATAFORMAS,
        porActor: false,
      },
      // El marco de cursos-horario no se conecta aquí: llega como plan desde Cálculo de muestra (Insumos ›
      // Fuentes › Importar plan) y el motor de aulas no lee ninguna fuente con papel de universo. Pedirlo como
      // hoja obligatoria era exigir una base que el estudio no usa.
      piezaDeControl("Control de aula", "Cómo se aplicó cada curso-horario, según quien supervisa"),
    ],
  },
  digital_general: {
    familia: "digital_general",
    modo: "Monitoreo",
    piezas: [
      {
        papel: "respuestas",
        titulo: "Encuesta",
        aporta: "Las respuestas del estudio",
        servicios: PLATAFORMAS,
        porActor: false,
      },
      {
        papel: "universo",
        titulo: "Base de universo",
        aporta: "Contra qué se mide el avance",
        servicios: SHEETS,
        porActor: false,
      },
      piezaDeControl("Verificación de casos", "Las respuestas confirmadas al verificarlas"),
    ],
  },
};

export function guionDeConexion(familia: string | undefined): GuionDeConexion {
  return GUIONES[(familia ?? "") as FamiliaDeMonitoreo] ?? GUIONES.digital_general;
}

/** Las fuentes ya conectadas que cumplen un papel, activas o no. */
export function fuentesDelPapel(sources: readonly MonitoreoSource[], papel: PapelDeFuente) {
  // El formulario de control se guarda como `auditoria`; en territorial, como el formulario de ocurrencias que ya
  // lee Control › Ocurrencias (`ocurrencias_campo`).
  if (papel === "control") return sources.filter((source) => source.role === "auditoria" || source.role === "ocurrencias_campo");
  return sources.filter((source) => source.role === papel);
}

/**
 * Dónde está un público frente a una pieza: su fuente ya entra (`conectada`), la necesita y no la tiene
 * (`falta`) o sus canales no la piden (`no-se-pide`).
 */
export type EstadoDelPublico = "conectada" | "falta" | "no-se-pide";

export type PublicoEnPieza = { publico: string; estado: EstadoDelPublico };

/** Cómo se lee cada estado, igual en el guion, en las tarjetas de público y en la tabla de bases. */
export const ROTULO_DEL_ESTADO: Record<EstadoDelPublico, string> = {
  conectada: "Conectada",
  falta: "Falta",
  "no-se-pide": "No se pide",
};

/** Por qué una pieza no se le pide a un público: sale de sus canales. */
export function motivoDeNoPedir(papel: PapelDeFuente): string {
  if (papel === "universo") return "Solo se llama: lo cubre su barrido";
  if (papel === "barrido") return "No tiene ronda telefónica";
  return "";
}

export type PiezaConEstado = PiezaDelGuion & {
  conectadas: MonitoreoSource[];
  /**
   * El estado de cada público del elenco frente a esta pieza, en el orden del elenco. Vacío cuando la pieza no
   * se reparte por público o el estudio no declara su elenco.
   */
  porPublico: PublicoEnPieza[];
  /**
   * Públicos que necesitan esta pieza según sus canales (`basesQueNecesita`), o `null` cuando el guion no la
   * reparte por público o el estudio no declara su elenco.
   */
  requeridos: string[] | null;
  /** Públicos que la necesitan y todavía no la tienen. */
  faltan: string[];
  /** Públicos que no la necesitan porque otra pieza suya la cubre (el padrón de quien solo se llama). */
  cubiertosPorOtra: string[];
  /** No queda pendiente: conectada, cubierta por otra u opcional. */
  lista: boolean;
  /** Tiene una fuente activa (propia o la que la cubre). Una opcional sin conectar está `lista` pero no conectada. */
  conectada: boolean;
  /** Actores que ya tienen esta pieza. Vacío cuando la pieza no se reparte. */
  actores: string[];
  /** Título de la pieza que la está cubriendo, cuando no tiene fuente propia. */
  cubiertaCon: string;
};

function actorDe(source: MonitoreoSource) {
  return String(source.dimensions?.actor ?? source.dimensions?.segmento ?? "").trim();
}

/**
 * El guion con el estado real del estudio encima.
 *
 * Una pieza `porActor` nunca está «lista» del todo: siempre puede entrar otro
 * actor. Lo que se dice de ella es cuántos ya tiene, que es la pregunta que se
 * hace quien viene a agregar el siguiente.
 */
/** Los públicos a los que manda filas un padrón repartido (`actor_map`), por su clave. */
function publicosDelMapa(source: MonitoreoSource): string[] {
  const mapa = source.actor_map;
  if (!mapa || Array.isArray(mapa) || typeof mapa !== "object") return [];
  return Object.values(mapa).map((valor) => claveDeActor(valor)).filter(Boolean);
}

/** Un padrón con columna de público, sin mapa ni público propio: trae a todos los públicos del estudio. */
function esPadronPorColumna(source: MonitoreoSource): boolean {
  return source.role === "universo" && String(source.actor_var ?? "").trim() !== "" && !publicosDelMapa(source).length && !actorDeLaFuente(source);
}

/** Todos los públicos: la marca de un padrón por columna o una herencia desde él. */
const TODOS = "\u0000todos";

/**
 * A qué públicos cubre una fuente, por clave. Además del público propio cuentan el reparto de un padrón
 * (`actor_map`), el padrón por columna y la encuesta que toma el público de la fila del padrón
 * (`actor_por_padron`), con la misma regla que Insumos › Públicos (`padronesPorPublico`).
 */
function publicosQueCubre(source: MonitoreoSource, sources: readonly MonitoreoSource[]): { has: (clave: string) => boolean } {
  const propios = new Set<string>([claveDeActor(actorDeLaFuente(source))].filter(Boolean));
  if (source.role === "universo") {
    publicosDelMapa(source).forEach((clave) => propios.add(clave));
    if (esPadronPorColumna(source)) propios.add(TODOS);
  }
  if (source.role === "respuestas" && source.actor_por_padron) {
    const origen = claveDeActor(actorDeLaFuente(source));
    sources.filter((otra) => otra.role === "universo" && otra.enabled !== false).forEach((padron) => {
      if (esPadronPorColumna(padron)) propios.add(TODOS);
      else if (claveDeActor(actorDeLaFuente(padron)) === origen) publicosDelMapa(padron).forEach((clave) => propios.add(clave));
    });
  }
  return { has: (clave: string) => propios.has(TODOS) || propios.has(clave) };
}

export function guionConEstado(
  familia: string | undefined,
  sources: readonly MonitoreoSource[],
  /**
   * El elenco con sus canales por ronda (Material de campo). Con él, en multiactor lo que se pide sale de lo
   * declarado: el padrón solo para los públicos con correo o visita, el barrido solo para los que se llaman.
   */
  elenco: readonly MonitoreoActorUnit[] = [],
): { guion: GuionDeConexion; piezas: PiezaConEstado[] } {
  const base = guionDeConexion(familia);
  const activaDelPapel = (papel: PapelDeFuente) => (
    fuentesDelPapel(sources, papel).some((source) => source.enabled)
  );
  const publicos = base.familia === "acreditacion" && elenco.length
    ? elencoVisible(elenco, sources).map((unit) => unit.actor || unit.label).filter(Boolean)
    : [];
  const tieneActiva = (papel: PapelDeFuente, publico: string) => fuentesDelPapel(sources, papel).some((source) => (
    source.enabled !== false && publicosQueCubre(source, sources).has(claveDeActor(publico))
  ));
  const necesita = (papel: PapelDeFuente, publico: string) => {
    if (papel === "universo") return basesDelActor(elenco, publico).padron;
    if (papel === "barrido") return basesDelActor(elenco, publico).barrido;
    return papel === "respuestas";
  };
  const piezas = base.piezas.flatMap((pieza): PiezaConEstado[] => {
    const conectadas = fuentesDelPapel(sources, pieza.papel);
    const actores = pieza.porActor
      ? Array.from(new Set(conectadas.map(actorDe).filter(Boolean)))
      : [];
    if (publicos.length && pieza.porActor && pieza.papel !== "control") {
      const requeridos = publicos.filter((publico) => necesita(pieza.papel, publico));
      // Ningún público se llama: el barrido no aplica y no se ofrece (el servidor lo rechazaría igual).
      if (pieza.papel === "barrido" && !requeridos.length && !conectadas.length) return [];
      const faltan = requeridos.filter((publico) => !tieneActiva(pieza.papel, publico));
      const cubiertosPorOtra = pieza.papel === "universo"
        ? publicos.filter((publico) => !necesita("universo", publico))
        : [];
      const aporta = pieza.papel === "barrido" && requeridos.length
        ? `${pieza.aporta}. Solo para ${requeridos.length === 1 ? "el público" : "los públicos"} con ronda telefónica`
        : pieza.aporta;
      return [{
        ...pieza,
        aporta,
        opcional: !requeridos.length,
        conectadas,
        lista: !faltan.length,
        conectada: conectadas.some((source) => source.enabled) && !faltan.length,
        actores,
        cubiertaCon: "",
        requeridos,
        faltan,
        cubiertosPorOtra,
        porPublico: publicos.map((publico): PublicoEnPieza => ({
          publico,
          estado: tieneActiva(pieza.papel, publico)
            ? "conectada"
            : requeridos.includes(publico) ? "falta" : "no-se-pide",
        })),
      }];
    }
    const propia = conectadas.some((source) => source.enabled);
    const cubridora = !propia && pieza.cubiertaPor && activaDelPapel(pieza.cubiertaPor)
      ? base.piezas.find((item) => item.papel === pieza.cubiertaPor)
      : undefined;
    return [{
      ...pieza,
      conectadas,
      lista: propia || Boolean(cubridora) || Boolean(pieza.opcional),
      conectada: propia || Boolean(cubridora),
      actores,
      cubiertaCon: cubridora?.titulo ?? "",
      requeridos: null,
      faltan: [],
      cubiertosPorOtra: [],
      porPublico: [],
    }];
  });
  const papeles = new Set(piezas.map((pieza) => pieza.papel));
  return { guion: { ...base, piezas: base.piezas.filter((pieza) => papeles.has(pieza.papel)) }, piezas };
}

/**
 * Por dónde seguir: la primera pieza sin conectar.
 *
 * Con todo conectado devuelve la primera que admite más de una —en acreditación
 * siempre se puede sumar un actor—, y `null` sólo cuando no queda nada por
 * hacer, que es cuando el panel se abre sin nada preseleccionado.
 */
export function piezaPorLaQueSeguir(piezas: readonly PiezaConEstado[]): PiezaConEstado | null {
  return piezas.find((pieza) => !pieza.lista)
    ?? piezas.find((pieza) => pieza.porActor)
    ?? piezas[0]
    ?? null;
}

/**
 * Qué sigue después de conectar una pieza — y `null` cuando no queda nada.
 *
 * Conectar y cerrar deja el estudio a medio configurar con el usuario fuera del
 * flujo: acaba de poner el barrido y tiene que volver a abrir el panel para el
 * padrón. Cuando queda algo, el panel se queda y lo lleva.
 *
 * En una pieza repartida por actor lo siguiente no es «la siguiente pieza» sino
 * **la siguiente pieza de ese actor**: quien acaba de conectar la encuesta de
 * Docentes necesita el padrón de Docentes, no la encuesta de otro.
 */
export function piezaSiguienteTrasConectar(
  piezas: readonly PiezaConEstado[],
  papelConectado: PapelDeFuente,
  actor: string,
): PiezaConEstado | null {
  const indice = piezas.findIndex((pieza) => pieza.papel === papelConectado);
  const posteriores = indice >= 0 ? piezas.slice(indice + 1) : piezas;
  const actorLimpio = actor.trim();
  if (actorLimpio) {
    // Con el elenco declarado, lo siguiente es una pieza que ESTE público necesita y no tiene: a quien solo se
    // llama no se le pide padrón después de su barrido.
    const faltaDeEsteActor = posteriores.find((pieza) => (
      pieza.porActor && (pieza.requeridos
        ? pieza.faltan.some((item) => claveDeActor(item) === claveDeActor(actorLimpio))
        : !pieza.actores.some((item) => (
          item.localeCompare(actorLimpio, "es", { sensitivity: "base" }) === 0
        )))
    ));
    if (faltaDeEsteActor) return faltaDeEsteActor;
  }
  return posteriores.find((pieza) => !pieza.lista)
    ?? piezas.find((pieza) => !pieza.lista)
    ?? null;
}
