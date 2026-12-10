import { useCallback, useEffect, useState } from "react";

// Ajustes, Pantalla: tamaño de la interfaz.
//
// En la app de escritorio lo guarda y lo aplica el proceso principal
// (desktop/preferencias.cjs) con el zoom de la ventana, así vale en el lobby y en
// todos los proyectos aunque cada uno corra en su propio puerto. En el navegador
// (desarrollo) se guarda en localStorage y se aplica con `zoom` sobre la raíz.

export type TamanoInterfaz = 0.9 | 1 | 1.1 | 1.25;

export type OpcionDeTamano = { valor: TamanoInterfaz; rotulo: string; porcentaje: string };

export const OPCIONES_DE_TAMANO: readonly OpcionDeTamano[] = [
  { valor: 0.9, rotulo: "Pequeño", porcentaje: "90 %" },
  { valor: 1, rotulo: "Normal", porcentaje: "100 %" },
  { valor: 1.1, rotulo: "Grande", porcentaje: "110 %" },
  { valor: 1.25, rotulo: "Muy grande", porcentaje: "125 %" },
];

const CLAVE = "pulso.tamanoInterfaz";
const EVENTO = "pulso:tamano-interfaz";

/** Cualquier valor al tamaño ofrecido más cercano; lo ilegible vuelve a 100 %. */
export function normalizarTamano(valor: unknown): TamanoInterfaz {
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero <= 0) return 1;
  return OPCIONES_DE_TAMANO.reduce<TamanoInterfaz>(
    (mejor, { valor: candidato }) => (Math.abs(candidato - numero) < Math.abs(mejor - numero) ? candidato : mejor),
    1,
  );
}

export function porcentajeDeTamano(valor: TamanoInterfaz): string {
  return OPCIONES_DE_TAMANO.find((opcion) => opcion.valor === valor)?.porcentaje ?? "100 %";
}

function puenteDeEscritorio() {
  return typeof window === "undefined" ? undefined : window.prosecnurApi?.tamanoInterfaz;
}

function leerDelNavegador(): TamanoInterfaz {
  try {
    return normalizarTamano(window.localStorage.getItem(CLAVE) ?? 1);
  } catch {
    return 1;
  }
}

function aplicarEnNavegador(valor: TamanoInterfaz) {
  if (typeof document === "undefined") return;
  document.documentElement.style.zoom = valor === 1 ? "" : String(valor);
}

/** El tamaño elegido y cómo cambiarlo. En escritorio lo cambia la ventana entera. */
export function useTamanoInterfaz(): [TamanoInterfaz, (valor: TamanoInterfaz) => void] {
  const [tamano, setTamano] = useState<TamanoInterfaz>(() => (puenteDeEscritorio() ? 1 : leerDelNavegador()));

  useEffect(() => {
    const puente = puenteDeEscritorio();
    let vigente = true;
    if (puente) {
      puente
        .leer()
        .then(({ factor }) => { if (vigente) setTamano(normalizarTamano(factor)); })
        .catch(() => undefined);
    }
    const sincronizar = (evento: Event) => {
      if (evento instanceof CustomEvent) setTamano(normalizarTamano(evento.detail));
    };
    window.addEventListener(EVENTO, sincronizar);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO, sincronizar);
    };
  }, []);

  const cambiar = useCallback((valor: TamanoInterfaz) => {
    const siguiente = normalizarTamano(valor);
    setTamano(siguiente);
    const puente = puenteDeEscritorio();
    if (puente) {
      void puente.fijar(siguiente).catch(() => undefined);
    } else {
      try {
        window.localStorage.setItem(CLAVE, String(siguiente));
      } catch {
        // Sin almacenamiento el tamaño vale solo hasta recargar.
      }
      aplicarEnNavegador(siguiente);
    }
    window.dispatchEvent(new CustomEvent(EVENTO, { detail: siguiente }));
  }, []);

  return [tamano, cambiar];
}

/** Aplica en el navegador el tamaño guardado. En escritorio no hace nada: lo aplica el proceso principal. */
export function useAplicarTamanoInterfaz() {
  useEffect(() => {
    if (puenteDeEscritorio()) return;
    aplicarEnNavegador(leerDelNavegador());
  }, []);
}
