// El estado de una pregunta en Codificar: sus respuestas, sus códigos, el autoguardado y la pila de deshacer.
//
// La carga y el guardado son los de siempre (GET /respuestas, POST /grupos tras la espera común desde el
// último cambio); aquí solo se juntan en un lugar para que `RespuestasCodificador` componga la vista.

import { useCallback, useEffect, useRef, useState } from "react";
import { apiCodifGrupos, apiCodifRespuestas, apiCodifVariosCodigos, type Grupo, type RespuestaUnica } from "../../../api/client";
import { ESPERA_DE_GUARDADO_MS, useReporteDeGuardado } from "../../../lib/guardadoDeModulos";
import { cleanCodificacionLabel } from "../codificacionLabels";
import { podarCasosSugeridos } from "../sugerenciasModulo";
import { normalizarTexto } from "../agruparCategoriasModel";
import { siguienteCodigo } from "./asignacionEnLote";
import { alinearClavesConRespuestas, idsUnicos } from "./clavesDeGrupo";
import { apilarPaso, deshacerPaso, pasoEntre, type PasoDeHistorial } from "./historialAsignaciones";

export type EstadoDeGuardado = "idle" | "dirty" | "saving" | "saved" | "error";

export type CargaDeRespuestas = {
  respuestas: RespuestaUnica[];
  tipo: string;
  /** La columna que se codifica: con ella se pide la propuesta de módulo y el diccionario de palabras. */
  colEfectiva: string;
  smOtros: { dummy_col: string; n_otros_marcados: number } | null;
  /** Una abierta con varios códigos por respuesta: cada código se suma y sale como selección múltiple. */
  variosCodigos: boolean;
};

type OpcionDelFormulario = { codigo: string; etiqueta: string };

/**
 * Los códigos de la pregunta: primero las opciones del formulario (con las respuestas que ya tuvieran
 * guardadas) y después los creados aquí. Un código creado o importado que repite el número de una opción
 * con otro nombre no es esa opción: recibe el siguiente número libre, igual que al aplicar.
 */
/** Marca de "lo del motor no está al día": nunca es la misma lista que los códigos en pantalla. */
const SIN_GUARDAR: Grupo[] = [];

export function unirConOpciones(guardados: readonly Grupo[], opciones: readonly OpcionDelFormulario[]): Grupo[] {
  const repetidos = codigosRepetidos(guardados, opciones);
  const porCodigo = new Map(guardados.filter((g) => !repetidos.includes(g)).map((g) => [g.codigo, g]));
  const lista: Grupo[] = [];
  for (const o of opciones) {
    const previo = porCodigo.get(o.codigo);
    const etiqueta = cleanCodificacionLabel(o.etiqueta || o.codigo);
    if (previo && previo.origen !== "nuevo") lista.push({ ...previo, origen: "existente", etiqueta });
    else lista.push({ id: `ex_${o.codigo}`, codigo: o.codigo, etiqueta, respuestas: previo?.respuestas ?? [], origen: "existente" });
    if (previo) porCodigo.delete(o.codigo);
  }
  for (const g of porCodigo.values()) lista.push({ ...g, origen: g.origen ?? "nuevo" });
  for (const g of repetidos) lista.push({ ...g, codigo: codigoLibre(lista) });
  return lista;
}

/** Los códigos nuevos que llevan el número de una opción del formulario y otro nombre. */
export function codigosRepetidos(guardados: readonly Grupo[], opciones: readonly OpcionDelFormulario[]): Grupo[] {
  const nombre = (texto: string) => normalizarTexto(cleanCodificacionLabel(texto));
  const nombreDeOpcion = new Map(opciones.map((o) => [o.codigo, nombre(o.etiqueta || o.codigo)]));
  return guardados.filter((g) => {
    const propio = nombre(g.etiqueta);
    return g.origen === "nuevo" && nombreDeOpcion.has(g.codigo) && propio !== "" && propio !== nombreDeOpcion.get(g.codigo);
  });
}

/** `siguienteCodigo` no mira los números desde 70: aquí se avanza hasta uno que nadie use. */
function codigoLibre(grupos: readonly Grupo[]): string {
  const usados = new Set(grupos.map((g) => g.codigo));
  let codigo = Number(siguienteCodigo(grupos));
  while (usados.has(String(codigo))) codigo += 1;
  return String(codigo);
}

export function useGruposDeCodificacion(parent: string, anunciar: (mensaje: string) => void) {
  const [carga, setCarga] = useState<CargaDeRespuestas | null>(null);
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [errorDeCarga, setErrorDeCarga] = useState("");
  const [guardado, setGuardado] = useState<EstadoDeGuardado>("idle");
  const [errorDeGuardado, setErrorDeGuardado] = useState("");
  const [ultimoPaso, setUltimoPaso] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  // Espejo de `grupos` para encadenar cambios sin esperar al siguiente pintado.
  const actuales = useRef<Grupo[]>([]);
  // La pila de deshacer vive en memoria y dura lo que la pregunta en pantalla.
  const pila = useRef<PasoDeHistorial[]>([]);
  const saltarGuardado = useRef(true);
  const reloj = useRef<number | null>(null);
  // Lo último que el motor tiene (lo cargado o lo enviado a guardar): si `actuales` es otra cosa, hay algo por guardar.
  const enElMotor = useRef<Grupo[] | null>(null);
  const decir = useRef(anunciar);
  decir.current = anunciar;

  useEffect(() => {
    let vivo = true;
    setErrorDeCarga("");
    (async () => {
      try {
        const r = await apiCodifRespuestas(parent);
        if (!vivo) return;
        // Si algún código cambió de número al cargar, la lista en pantalla ya no es la del motor: se guarda.
        const renumerados = codigosRepetidos(r.grupos ?? [], r.opciones_existentes ?? []).length > 0;
        saltarGuardado.current = !renumerados;
        // Las claves guardadas se comparan con la lista por su forma normalizada, como lo hace el motor (clavesDeGrupo.ts).
        const unidos = alinearClavesConRespuestas(idsUnicos(unirConOpciones(r.grupos ?? [], r.opciones_existentes ?? [])), r.respuestas);
        actuales.current = unidos;
        enElMotor.current = renumerados ? SIN_GUARDAR : unidos;
        setGrupos(unidos);
        pila.current = [];
        setUltimoPaso(null);
        setCarga({ respuestas: r.respuestas, tipo: r.tipo, colEfectiva: r.col_efectiva || parent, smOtros: r.sm_otros ?? null, variosCodigos: !!r.varios_codigos });
        setGuardado("idle");
      } catch (e) {
        if (vivo) setErrorDeCarga((e as Error).message);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [parent, intento]);

  /** Un guardado: devuelve `true` si llegó y `false` si falló (el error queda en `errorDeGuardado`). */
  const guardarAhora = useCallback(
    async (lista: Grupo[]): Promise<boolean> => {
      setGuardado("saving");
      try {
        // Un caso confirmado desde una sugerencia cuya respuesta ya salió del grupo deja de valer (sugerenciasModulo.ts).
        await apiCodifGrupos(parent, podarCasosSugeridos(lista));
        setGuardado("saved");
        setErrorDeGuardado("");
        decir.current("Cambios guardados.");
        return true;
      } catch (e) {
        setGuardado("error");
        setErrorDeGuardado((e as Error).message);
        decir.current("No se pudo guardar la codificación.");
        return false;
      }
    },
    [parent],
  );

  // Los guardados van en fila: uno nuevo espera al que está en camino para no llegar antes que él.
  const enVuelo = useRef<Promise<boolean> | null>(null);
  const guardar = useCallback(
    (lista: Grupo[]): Promise<boolean> => {
      enElMotor.current = lista;
      const previo = enVuelo.current ?? Promise.resolve(true);
      const este = previo.then(() => guardarAhora(lista));
      enVuelo.current = este;
      void este.then((ok) => {
        if (enVuelo.current === este) enVuelo.current = null;
        // Un guardado que falló deja la lista como pendiente.
        if (!ok && enElMotor.current === lista) enElMotor.current = SIN_GUARDAR;
      });
      return este;
    },
    [guardarAhora],
  );

  useReporteDeGuardado("Codificación", guardado === "error" ? "error" : guardado === "dirty" || guardado === "saving" ? "guardando" : null,
    () => guardar(actuales.current), errorDeGuardado);

  // Guardado automático.
  useEffect(() => {
    if (!carga) return undefined;
    if (saltarGuardado.current) {
      saltarGuardado.current = false;
      return undefined;
    }
    setGuardado("dirty");
    if (reloj.current) window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => {
      reloj.current = null;
      void guardar(grupos);
    }, ESPERA_DE_GUARDADO_MS);
    return () => {
      if (reloj.current) window.clearTimeout(reloj.current);
    };
  }, [grupos, carga, guardar]);

  /**
   * Aplica un cambio a los códigos. Si cambia qué respuestas lleva cada código, o crea o quita alguno,
   * queda en la pila para deshacerlo; un cambio de nombre o de orden no. Devuelve los códigos resultantes.
   */
  const cambiar = useCallback((cambio: (grupos: Grupo[]) => Grupo[], rotulo: string): Grupo[] => {
    const antes = actuales.current;
    const despues = cambio(antes);
    if (despues === antes) return antes;
    const paso = pasoEntre(antes, despues, rotulo);
    if (paso) {
      pila.current = apilarPaso(pila.current, paso);
      setUltimoPaso(paso.rotulo);
    }
    actuales.current = despues;
    setGrupos(despues);
    return despues;
  }, []);

  /** Deshace el último paso. Devuelve `false` si no había ninguno. */
  const deshacer = useCallback((): boolean => {
    const paso = pila.current[pila.current.length - 1];
    if (!paso) return false;
    pila.current = pila.current.slice(0, -1);
    const despues = deshacerPaso(actuales.current, paso);
    actuales.current = despues;
    setGrupos(despues);
    setUltimoPaso(pila.current.length ? pila.current[pila.current.length - 1].rotulo : null);
    decir.current(`Se deshizo: ${paso.rotulo}.`);
    return true;
  }, []);

  /**
   * Guarda ya lo pendiente (y espera al guardado que esté en camino) y deja de autoguardar. Lo usa quien va a mover
   * estos códigos a otra pregunta (unir un "Otro" con su pregunta): el motor tiene que ver lo último que se asignó,
   * y el autoguardado no debe volver a escribirlo aquí después. Falla si el guardado falla.
   */
  const guardarYSoltar = useCallback(async (): Promise<void> => {
    const pendiente = enElMotor.current !== null && actuales.current !== enElMotor.current;
    if (reloj.current) window.clearTimeout(reloj.current);
    reloj.current = null;
    saltarGuardado.current = true;
    // Sin cambios por guardar basta esperar al que esté en camino: no se reescribe lo que ya está en el motor.
    const ok = pendiente ? await guardar(actuales.current) : await (enVuelo.current ?? Promise.resolve(true));
    if (!ok) {
      saltarGuardado.current = false;
      throw new Error("No se pudieron guardar los últimos cambios de este texto.");
    }
  }, [guardar]);

  /**
   * Elige si la abierta admite varios códigos por respuesta. Se ve al momento y se guarda en el motor; si el
   * guardado falla, vuelve a lo que estaba y lo dice. Devuelve si quedó guardado.
   */
  const [eligiendoTipo, setEligiendoTipo] = useState(false);
  const [errorDeTipo, setErrorDeTipo] = useState("");
  const elegirVariosCodigos = useCallback(
    async (activo: boolean): Promise<boolean> => {
      setCarga((c) => (c ? { ...c, variosCodigos: activo } : c));
      setEligiendoTipo(true);
      setErrorDeTipo("");
      try {
        await apiCodifVariosCodigos(parent, activo);
        decir.current(activo ? "La pregunta admite varios códigos por respuesta." : "La pregunta admite un código por respuesta.");
        return true;
      } catch (e) {
        setCarga((c) => (c ? { ...c, variosCodigos: !activo } : c));
        setErrorDeTipo((e as Error).message);
        decir.current("No se pudo cambiar el tipo de la pregunta.");
        return false;
      } finally {
        setEligiendoTipo(false);
      }
    },
    [parent],
  );

  return {
    carga,
    elegirVariosCodigos,
    /** Mientras se guarda la elección de única o múltiple. */
    eligiendoTipo,
    /** Por qué no se guardó la última elección de única o múltiple; vacío si se guardó. */
    errorDeTipo,
    grupos,
    errorDeCarga,
    guardado,
    errorDeGuardado,
    /** Lo último que se puede deshacer, para rotular el botón; `null` sin pasos. */
    ultimoPaso,
    cambiar,
    deshacer,
    guardarYSoltar,
    /** Los códigos de este momento, sin esperar al siguiente pintado. */
    actuales: () => actuales.current,
    reintentarCarga: () => setIntento((n) => n + 1),
    reintentarGuardado: () => void guardar(actuales.current),
  };
}
