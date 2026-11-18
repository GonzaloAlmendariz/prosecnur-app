/**
 * Simulacro de `document.startViewTransition` para los tests (happy-dom no la
 * trae). Corre el callback en el acto y deja `finished` en manos del test.
 * Solo lo importan archivos de test.
 */
export interface SimulacroDeTransicion {
  /** Cuántas veces se pidió una transición. */
  llamadas: () => number;
  /** Resuelve `finished` de la última transición. */
  terminar: () => void;
}

/** Instala un `startViewTransition` que lanza, para probar que la navegación no se pierde. */
export function instalarTransicionQueLanza(): void {
  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    writable: true,
    value: () => {
      throw new Error("sin transición");
    },
  });
}

export function instalarSimulacroDeTransicion(alIniciar?: () => void): SimulacroDeTransicion {
  let llamadas = 0;
  let terminar: () => void = () => undefined;
  const iniciar = (actualizar?: ViewTransitionUpdateCallback | StartViewTransitionOptions): ViewTransition => {
    llamadas += 1;
    alIniciar?.();
    const callback = typeof actualizar === "function" ? actualizar : actualizar?.update;
    void callback?.();
    const finished = new Promise<void>((resolver) => {
      terminar = resolver;
    });
    return {
      finished,
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      types: new Set<string>(),
      skipTransition: () => undefined,
    };
  };
  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    writable: true,
    value: iniciar,
  });
  return { llamadas: () => llamadas, terminar: () => terminar() };
}

/** Deja el documento como lo trae happy-dom: sin View Transitions. */
export function retirarSimulacroDeTransicion(): void {
  Reflect.deleteProperty(document, "startViewTransition");
}
