/**
 * Guardado por lotes del tablero (ADR 0151 §2; plan de construcción, sección 3.5).
 *
 * El editor acumula los cambios y escribe con una pausa corta: una ráfaga de
 * cambios es una sola escritura, y un arrastre no escribe nada hasta soltar
 * (`pausar` y `reanudar`). Cada escritura manda la revisión que se guardó por
 * última vez (`expected_revision`); R la sube en uno y devuelve el documento.
 *
 * Reglas:
 * - nunca hay dos escrituras a la vez. Un cambio que llega mientras se escribe
 *   espera a que termine y se escribe después, con la revisión nueva;
 * - un conflicto de revisión (409) detiene el guardado: no se reintenta encima
 *   del trabajo de otro. Quien lo usa ofrece volver a cargar;
 * - cualquier otro error deja el cambio pendiente y se informa; el siguiente
 *   cambio o `guardarAhora` lo vuelve a intentar.
 *
 * Sin React ni stores: lo prueba `guardadoPorLotes.test.ts` con temporizadores falsos.
 */

import { ESPERA_DE_GUARDADO_MS } from "../../../../lib/guardadoDeModulos";
import type { Tablero } from "../modelo/tipos";

export const PAUSA_DE_GUARDADO_MS = ESPERA_DE_GUARDADO_MS;

export type GuardarTablero = (documento: Tablero, expectedRevision: number) => Promise<Tablero>;

export type EventosDelGuardado = {
  /** R guardó: el documento trae la revisión nueva. */
  alGuardar: (guardado: Tablero, enviado: Tablero) => void;
  /** Empezó una escritura. */
  alEmpezar?: () => void;
  /** Otra escritura subió la revisión. El guardado queda detenido. */
  alConflicto: (error: unknown) => void;
  /** Cualquier otro fallo. El cambio sigue pendiente. */
  alError: (error: unknown) => void;
};

export type GuardadoPorLotes = {
  /** Hay un cambio nuevo: se escribe tras la pausa, salvo que siga llegando otro. */
  programar: (documento: Tablero) => void;
  /** Escribe ya lo que esté pendiente (al salir de la sección, por ejemplo). */
  guardarAhora: () => Promise<void>;
  /** Mientras dura un arrastre no se escribe. */
  pausar: () => void;
  reanudar: () => void;
  /** Nueva revisión de partida (al cargar o al volver a cargar). Descarta lo pendiente. */
  reiniciar: (revision: number) => void;
  /** Hay un cambio sin escribir o una escritura en curso. */
  ocupado: () => boolean;
  detener: () => void;
};

export function esConflictoDeRevision(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "E_TABLERO_REVISION";
}

export function crearGuardadoPorLotes(
  guardar: GuardarTablero,
  eventos: EventosDelGuardado,
  opciones: { revision: number; pausaMs?: number } = { revision: 0 },
): GuardadoPorLotes {
  const pausaMs = opciones.pausaMs ?? PAUSA_DE_GUARDADO_MS;
  let revision = opciones.revision;
  let pendiente: Tablero | null = null;
  let temporizador: ReturnType<typeof setTimeout> | null = null;
  let enCurso: Promise<void> | null = null;
  let pausado = false;
  let detenido = false;

  const limpiarTemporizador = () => {
    if (temporizador !== null) clearTimeout(temporizador);
    temporizador = null;
  };

  const escribir = async (): Promise<void> => {
    if (detenido || pausado || enCurso || pendiente === null) return;
    const enviado = pendiente;
    pendiente = null;
    eventos.alEmpezar?.();
    enCurso = (async () => {
      try {
        const guardado = await guardar(enviado, revision);
        revision = guardado.revision;
        eventos.alGuardar(guardado, enviado);
      } catch (error) {
        // Lo que no se escribió vuelve a la cola, salvo que ya haya un cambio más nuevo.
        if (pendiente === null) pendiente = enviado;
        if (esConflictoDeRevision(error)) {
          detenido = true;
          limpiarTemporizador();
          eventos.alConflicto(error);
        } else {
          eventos.alError(error);
        }
      }
    })();
    await enCurso;
    enCurso = null;
    // Un cambio que llegó mientras se escribía se escribe ahora, con la revisión nueva.
    if (!detenido && pendiente !== null && temporizador === null) programarTemporizador();
  };

  const programarTemporizador = () => {
    limpiarTemporizador();
    temporizador = setTimeout(() => {
      temporizador = null;
      void escribir();
    }, pausaMs);
  };

  return {
    programar(documento) {
      if (detenido) return;
      pendiente = documento;
      if (!pausado && !enCurso) programarTemporizador();
    },
    async guardarAhora() {
      limpiarTemporizador();
      if (enCurso) await enCurso;
      await escribir();
    },
    pausar() {
      pausado = true;
      limpiarTemporizador();
    },
    reanudar() {
      pausado = false;
      if (pendiente !== null && !enCurso) programarTemporizador();
    },
    reiniciar(nueva) {
      limpiarTemporizador();
      revision = nueva;
      pendiente = null;
      detenido = false;
    },
    ocupado: () => pendiente !== null || enCurso !== null,
    detener() {
      detenido = true;
      limpiarTemporizador();
    },
  };
}
