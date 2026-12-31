import { useEffect, useRef } from "react";
import {
  apiCalcMuestraState,
  apiCalcMuestraEstudioPut,
  type CalcMuestraEstudio,
  type CalcMuestraState,
} from "../../../api/client";
import { ESPERA_DE_GUARDADO_MS, reportarGuardado } from "../../../lib/guardadoDeModulos";
import { registerPendingFlush } from "../../../lib/pendingFlushRegistry";
import { useCalcMuestraStore } from "../store";

/**
 * Cuerpo del autosave (exportado para test). PUT del estudio vigente y
 * markClean SOLO si el estudio del store sigue siendo el enviado (comparación
 * por referencia: cada mutación del store crea un objeto nuevo).
 *
 * F7: antes el markClean era incondicional tras el await; si el usuario
 * editaba DURANTE el PUT in-flight, esas ediciones quedaban marcadas como
 * "limpias" sin haberse persistido — y no se guardaban nunca si no llegaba
 * otra mutación. Con la condición, dirty sigue true y el debounce que ya se
 * re-armó con la edición nueva hace el PUT correcto.
 */
export async function autosaveEstudioActual(
  put: (estudio: CalcMuestraEstudio) => Promise<unknown> = apiCalcMuestraEstudioPut,
): Promise<void> {
  const store = useCalcMuestraStore.getState();
  const enviado = store.estudio;
  store.setGuardando(true);
  try {
    await put(enviado);
    if (useCalcMuestraStore.getState().estudio === enviado) {
      useCalcMuestraStore.getState().markClean();
    }
  } catch (e) {
    // Un PUT fallido se DICE: antes sólo iba a consola y el indicador se
    // quedaba en «Guardando…» para siempre (dirty seguía true).
    console.warn("[calc-muestra] autosave fallo:", e);
    useCalcMuestraStore.getState().setErrorGuardado(true);
  } finally {
    useCalcMuestraStore.getState().setGuardando(false);
  }
}

/** Guarda el cambio que todavía espera su turno, y rechaza si el motor no lo recibió. */
async function guardarEstudioPendiente(): Promise<void> {
  const { hydrated, dirty } = useCalcMuestraStore.getState();
  if (!hydrated || !dirty) return;
  await autosaveEstudioActual();
  if (useCalcMuestraStore.getState().errorGuardado) throw new Error("El último cambio de Cálculo de muestra no se guardó.");
}

useCalcMuestraStore.subscribe(({ hydrated, dirty, guardando, errorGuardado }) => {
  const avance = !hydrated ? null : errorGuardado && !guardando ? "error" : dirty ? "guardando" : null;
  reportarGuardado("Cálculo de muestra", avance, guardarEstudioPendiente);
});

// Hidrata el estudio desde el backend al montar y guardado automático tras la espera común.
// Patrón espejo de `useMuestraAulasAutosave.ts`.
export function useCalcMuestraAutosave(onState?: (state: CalcMuestraState) => void) {
  const { estudio, dirty, hydrated, hydrate } = useCalcMuestraStore();
  const timerRef = useRef<number | null>(null);

  // Hidratar al montar
  useEffect(() => {
    let alive = true;
    apiCalcMuestraState()
      .then((s) => {
        if (alive) {
          hydrate(s.estudio);
          onState?.(s);
        }
      })
      .catch((e) => {
        console.warn("[calc-muestra] hydrate fallo:", e);
        if (alive) hydrate(useCalcMuestraStore.getState().estudio);
      });
    return () => {
      alive = false;
    };
  }, [hydrate, onState]);

  // Autosave con debounce
  useEffect(() => {
    if (!hydrated || !dirty) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void autosaveEstudioActual();
    }, ESPERA_DE_GUARDADO_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [estudio, dirty, hydrated]);

  // Guardar el proyecto y salir del módulo adelantan el cambio pendiente: la espera se cancelaba y el cambio se perdía.
  useEffect(() => {
    const soltar = registerPendingFlush(guardarEstudioPendiente, "Cálculo de muestra");
    return () => {
      guardarEstudioPendiente().catch(() => undefined).finally(soltar);
    };
  }, []);

  // Escuchar cambios globales de sesión
  useEffect(() => {
    const onSessionChange = () => {
      apiCalcMuestraState()
        .then((s) => {
          hydrate(s.estudio);
          onState?.(s);
        })
        .catch((e: unknown) => {
          // Releer tras cambiar de sesión es un refresco: si falla, la vista conserva el estudio que ya tenía y
          // el próximo guardado o la próxima lectura lo corrige. Queda en consola para diagnosticar.
          console.warn("[calc-muestra] no se pudo releer el estado tras el cambio de sesión:", e);
        });
    };
    window.addEventListener("pulso:session-changed", onSessionChange);
    return () => window.removeEventListener("pulso:session-changed", onSessionChange);
  }, [hydrate, onState]);
}
