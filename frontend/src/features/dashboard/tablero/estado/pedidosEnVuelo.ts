/**
 * Pedidos de resultados en camino, por la clave de cada resultado y no por el cuerpo del pedido.
 *
 * Dos vistas que necesitan la misma cifra (el lienzo y el panel de tipos, el escenario y la miniatura de su escena)
 * comparten el pedido aunque cada una la pida junto con otras. Cada vista se suma al pedido que ya lleva su clave y
 * se suelta cuando deja de necesitarla; un pedido que ya nadie espera se cancela, porque el motor atiende de a uno
 * y lo reemplazado haría cola delante de lo vigente.
 *
 * Soltar no cancela en el acto: React suelta y vuelve a sumar en la misma vuelta cuando un efecto se repite con las
 * mismas claves, así que se decide en la microtarea siguiente.
 *
 * Sin React: lo prueba `useResultados.clavePorBloque.test.tsx` con el hook que lo usa.
 */

/** Lo que deja un pedido al terminar: el error del motor por clave de lo que no se pudo calcular. */
export type FinDeVuelo = { errores: Record<string, unknown> };

export type Vuelo = {
  claves: readonly string[];
  promesa: Promise<FinDeVuelo>;
  /** Vistas que esperan este pedido. */
  interesados: number;
  terminado: boolean;
  cancelar: () => void;
};

const VUELOS = new WeakMap<object, Map<string, Vuelo>>();

function mapaDe(dueno: object): Map<string, Vuelo> {
  let mapa = VUELOS.get(dueno);
  if (!mapa) {
    mapa = new Map();
    VUELOS.set(dueno, mapa);
  }
  return mapa;
}

/** El pedido en camino que trae esa clave, si lo hay. `dueno` es quien resuelve: sus pedidos no se mezclan con otros. */
export function vueloDe(dueno: object, clave: string): Vuelo | undefined {
  return VUELOS.get(dueno)?.get(clave);
}

/**
 * Manda un pedido por esas claves. `pedir` recibe la señal con que se cancela y guarda por su cuenta lo que llega;
 * un fallo sin atrapar queda como error de todas sus claves.
 */
export function despegar(dueno: object, claves: readonly string[], pedir: (senal: AbortSignal) => Promise<FinDeVuelo>): Vuelo {
  const mapa = mapaDe(dueno);
  const control = new AbortController();
  const retirar = () => {
    for (const c of claves) if (mapa.get(c) === vuelo) mapa.delete(c);
  };
  const vuelo: Vuelo = {
    claves,
    interesados: 0,
    terminado: false,
    promesa: Promise.resolve({ errores: {} }),
    cancelar: () => {
      if (vuelo.terminado) return;
      retirar();
      control.abort();
    },
  };
  vuelo.promesa = pedir(control.signal)
    .catch((error: unknown): FinDeVuelo => ({ errores: Object.fromEntries(claves.map((c) => [c, error])) }))
    .then((fin) => {
      vuelo.terminado = true;
      retirar();
      return fin;
    });
  for (const c of claves) mapa.set(c, vuelo);
  return vuelo;
}

export function sumarse(vuelo: Vuelo): void {
  vuelo.interesados += 1;
}

/** La vista ya no espera el pedido. Si nadie más lo espera al terminar la vuelta, se cancela. */
export function soltar(vuelo: Vuelo): void {
  vuelo.interesados -= 1;
  if (vuelo.interesados > 0 || vuelo.terminado) return;
  queueMicrotask(() => {
    if (vuelo.interesados <= 0) vuelo.cancelar();
  });
}
