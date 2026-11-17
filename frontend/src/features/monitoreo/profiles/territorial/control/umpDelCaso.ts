import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import type { EstadoDeCasosDeUmp } from "../avance/useCasosDeUmp";
import { numeroDeUmp } from "../rotulos";
import { rotuloDeManzana } from "../recorrido/modeloRecorrido";
import type { IndiceDeManzanas } from "./gpsJornadaModel";

/**
 * N1 (séptima ronda, 16/11): la ficha de la Bandeja pedía `casos-ump?ump=R66` con la UMP que el encuestador
 * escribió. El motor agrupa los casos por la UMP de la manzana de la hoja de ruta (`advance_block_ump`), que en un
 * reemplazo es el número de la titular ("66"), así que la respuesta llegaba vacía en los 35 casos de reemplazo de
 * ACNURCG. La UMP se resuelve por el código de la manzana del caso contra el índice de la muestra; la escrita queda
 * de respaldo para el caso sin cruce, que el motor agrupa por la UMP declarada.
 */
export type UmpsDelCaso = {
  /**
   * En orden: la de su manzana en el avance, la titular de un reemplazo escrito "R66" y la que escribió el
   * encuestador. Sin repetidas; se piden las dos primeras.
   */
  umps: string[];
  /** ¿El código de la manzana del caso está en la muestra del corte? */
  manzanaEnLaMuestra: boolean;
};

export function umpsDelCaso(
  caso: { ump: string; idManzana: string; umpDeLaManzana?: string },
  indice: IndiceDeManzanas,
): UmpsDelCaso {
  const clave = caso.idManzana ? normalizeRouteBlockCode(caso.idManzana) : "";
  // Primero la que el motor publica con el caso; si un corte anterior no la trae, la del índice del avance.
  const deLaManzana = numeroDeUmp(caso.umpDeLaManzana ?? "") || (clave ? indice.get(clave)?.ump ?? "" : "");
  const escrita = numeroDeUmp(caso.ump);
  // Un reemplazo se escribe "R66" o "R66.1": el número es el de su titular, que es como el motor agrupa sus casos.
  // Sirve cuando la manzana es un reemplazo que no está en uso y por eso no figura en el avance del corte.
  const titularDeReemplazo = /^R(\d+)(?:\.\d+)?$/i.exec(String(caso.ump ?? "").trim())?.[1] ?? "";
  const umps = [deLaManzana, titularDeReemplazo, escrita].filter((ump, posicion, todas) => ump !== "" && todas.indexOf(ump) === posicion);
  return { umps, manzanaEnLaMuestra: deLaManzana !== "" };
}

/** El caso entre los de una UMP, por su identificador de respuesta; nunca por rótulo ni por posición. */
export function casoPorRespuesta(casos: readonly CasoDeUmpConGps[], responseId: string): CasoDeUmpConGps | null {
  const id = responseId.trim();
  if (!id) return null;
  return casos.find((caso) => caso.id.trim() === id) ?? null;
}

/** El estado de la UMP pedida, o `null` si todavía es el de otra UMP (el render que sigue a cambiar de caso). */
function vigente(estado: EstadoDeCasosDeUmp, pedida: string | null): Exclude<EstadoDeCasosDeUmp, { tipo: "sin-ump" }> | null {
  return pedida && estado.tipo !== "sin-ump" && estado.ump === pedida ? estado : null;
}

export type BusquedaDelCaso =
  | { tipo: "cargando" }
  | { tipo: "error"; mensaje: string }
  | { tipo: "ausente" }
  | { tipo: "encontrado"; ump: string; caso: CasoDeUmpConGps; casos: CasoDeUmpConGps[] };

/** ¿Hay que pedir la segunda UMP? Solo con la primera ya recibida y sin el formulario en ella. */
export function pideLaSegunda(primera: EstadoDeCasosDeUmp, { umps }: UmpsDelCaso, responseId: string): string | null {
  const estado = vigente(primera, umps[0] ?? null);
  if (estado?.tipo !== "listo" || casoPorRespuesta(estado.datos.casos, responseId)) return null;
  return umps[1] ?? null;
}

/**
 * Lo que muestra la ficha: el formulario en la UMP de su manzana o, si no está ahí, en la que escribió el
 * encuestador. Un estado que aún es de otra UMP se lee como "cargando", no como "no está".
 */
export function busquedaDelCaso(
  primera: EstadoDeCasosDeUmp,
  segunda: EstadoDeCasosDeUmp,
  busqueda: UmpsDelCaso,
  responseId: string,
): BusquedaDelCaso {
  const intentos = [{ estado: primera, pedida: busqueda.umps[0] ?? null }];
  const otra = pideLaSegunda(primera, busqueda, responseId);
  if (otra) intentos.push({ estado: segunda, pedida: otra });
  for (const { estado: crudo, pedida } of intentos) {
    const estado = vigente(crudo, pedida);
    if (!estado || estado.tipo === "cargando") return { tipo: "cargando" };
    if (estado.tipo === "error") return { tipo: "error", mensaje: estado.mensaje };
    const caso = casoPorRespuesta(estado.datos.casos, responseId);
    if (caso) return { tipo: "encontrado", ump: estado.ump, caso, casos: estado.datos.casos };
  }
  return { tipo: "ausente" };
}

/**
 * Por qué la ficha no encuentra el formulario, después de buscarlo en todas las UMP posibles. Sin la manzana en la
 * muestra la causa es esa; con ella, el motor no lo agrupa en esa UMP.
 */
export function causaDeCasoAusente({ umps, manzanaEnLaMuestra }: UmpsDelCaso, escrita: string): string {
  const declarada = numeroDeUmp(escrita);
  if (!manzanaEnLaMuestra) {
    return declarada
      ? `La manzana del formulario no está en la muestra del corte y la UMP ${declarada}, la que escribió el encuestador, no lo incluye.`
      : "La manzana del formulario no está en la muestra del corte y el formulario no trae UMP.";
  }
  const [propia] = umps;
  return declarada && declarada !== propia
    ? `El motor no incluye el formulario entre los casos de la UMP ${propia}, la de su manzana, ni de la UMP ${declarada}, la que escribió el encuestador.`
    : `El motor no incluye el formulario entre los casos de la UMP ${propia}, la de su manzana.`;
}

/**
 * G7-6 (octava ronda): cómo se nombra la UMP del caso en la cabecera de la ficha y en el pedido de anulación. Un
 * reemplazo se nombra por su rótulo ("R 66", el de Material), nunca "UMP R66"; una titular, "UMP 77". La manzana del caso en la
 * muestra manda (es la que da el orden del reemplazo); sin cruce, la que escribió el encuestador ("R66" o "UMP 77").
 */
export function rotuloDeUmpDelCaso(caso: { ump: string; idManzana: string }, indice: IndiceDeManzanas): string {
  const datos = caso.idManzana ? indice.get(normalizeRouteBlockCode(caso.idManzana)) : undefined;
  if (datos) return datos.reemplazo ? rotuloDeManzana(datos.ump, true, datos.orden ?? 1) : `UMP ${datos.ump}`;
  const escrita = numeroDeUmp(caso.ump);
  if (!escrita) return "Sin UMP";
  return /^R\d/i.test(escrita) ? escrita.toUpperCase() : `UMP ${escrita}`;
}
