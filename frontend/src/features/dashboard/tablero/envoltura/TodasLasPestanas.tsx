/**
 * Menú con todas las pestañas de una fila que no cabe: botón al final de la fila y lista con la activa marcada.
 * Sin dependencias del kit, para que lo use también el tablero publicado.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { useEffect, useRef, useState } from "react";
import "./envoltura.css";

export type TodasLasPestanasProps = {
  elementos: readonly { id: string; nombre: string }[];
  activa: string;
  alElegir: (id: string) => void;
  /** Nombre accesible y rótulo del botón ("Todas las páginas"). */
  etiqueta: string;
};

export function TodasLasPestanas({ elementos, activa, alElegir, etiqueta }: TodasLasPestanasProps) {
  const [lugar, setLugar] = useState<{ derecha: number; arriba: number } | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);
  const lista = useRef<HTMLDivElement | null>(null);

  const cerrar = (devolver: boolean) => {
    setLugar(null);
    if (devolver) boton.current?.focus();
  };

  useEffect(() => {
    if (!lugar) return;
    lista.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
    const fuera = (e: PointerEvent) => {
      const destino = e.target as Node;
      if (!lista.current?.contains(destino) && !boton.current?.contains(destino)) setLugar(null);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [lugar]);

  const abrir = () => {
    const r = boton.current?.getBoundingClientRect();
    if (!r) return;
    setLugar({ derecha: Math.max(8, window.innerWidth - r.right), arriba: r.bottom + 4 });
  };

  const alTeclear = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(lista.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      cerrar(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (e.key === "Tab") {
      cerrar(false);
    }
  };

  return (
    <>
      <button
        ref={boton}
        type="button"
        className="tb-env-todas"
        aria-label={etiqueta}
        title={etiqueta}
        aria-haspopup="menu"
        aria-expanded={lugar !== null}
        onClick={() => (lugar ? cerrar(false) : abrir())}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
          <path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {lugar ? (
        <div
          ref={lista}
          className="tb-env-todas-lista"
          role="menu"
          aria-label={etiqueta}
          style={{ right: lugar.derecha, top: lugar.arriba }}
          onKeyDown={alTeclear}
        >
          {elementos.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={p.id === activa}
              tabIndex={p.id === activa ? 0 : -1}
              className="tb-env-todas-opcion"
              onClick={() => {
                alElegir(p.id);
                cerrar(true);
              }}
            >
              {p.nombre}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
