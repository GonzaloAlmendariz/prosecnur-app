import { useCallback, useEffect, useRef, useState } from "react";

/**
 * El cajón de la cola con la mesa angosta: abrir lleva el foco al hallazgo
 * abierto dentro de la cola; Escape, un clic fuera o elegir un hallazgo lo
 * cierran y el foco vuelve a "Cola". Es estado de la vista, no una dirección:
 * con la mesa ancha la misma cola es una columna y el cajón no existe.
 */
export function useColaPlegable() {
  const [abierta, setAbierta] = useState(false);
  const cajon = useRef<HTMLDivElement>(null);
  const volverA = useRef<HTMLElement | null>(null);

  const cerrar = useCallback((devolverFoco = true) => {
    setAbierta(false);
    if (devolverFoco) window.requestAnimationFrame(() => volverA.current?.focus());
  }, []);

  const alternar = useCallback(() => {
    if (!abierta) volverA.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setAbierta(!abierta);
  }, [abierta]);

  useEffect(() => {
    if (!abierta) return undefined;
    // El foco entra a la cola: al hallazgo abierto o, si no está en la lista, a la primera fila.
    const marco = window.requestAnimationFrame(() => {
      const raiz = cajon.current;
      const destino = raiz?.querySelector<HTMLElement>('.pulso-hz-fila[aria-current="true"]') ?? raiz?.querySelector<HTMLElement>(".pulso-hz-fila");
      destino?.focus();
    });
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        cerrar();
      }
    };
    const alPulsar = (e: PointerEvent) => {
      const objetivo = e.target as Node;
      if (cajon.current?.contains(objetivo) || volverA.current?.contains(objetivo)) return;
      cerrar(false);
    };
    window.addEventListener("keydown", alTeclear);
    window.addEventListener("pointerdown", alPulsar, true);
    return () => {
      window.cancelAnimationFrame(marco);
      window.removeEventListener("keydown", alTeclear);
      window.removeEventListener("pointerdown", alPulsar, true);
    };
  }, [abierta, cerrar]);

  return { abierta, alternar, cerrar, cajon };
}
