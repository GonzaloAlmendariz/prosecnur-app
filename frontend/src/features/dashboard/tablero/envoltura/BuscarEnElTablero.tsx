/**
 * Buscar en el tablero: el lector escribe parte del título de un bloque o de una página y salta a él. Elegir un
 * resultado abre su página y lleva la vista al bloque, que se marca un momento para que se vea dónde quedó.
 *
 * El panel es un desplegable del botón, como Vistas (`aria-expanded`, `aria-controls`); Esc lo cierra y devuelve el
 * foco al botón. Quien lo monta da el título de cada bloque (con los rótulos de su base) y cómo abrir una página.
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Search } from "../../../../vendor/lucide-react";
import type { Bloque, Pagina } from "../modelo/tipos";
import { conModificador, nombreDeAtajo } from "../../../../lib/teclado";

export type ResultadoDeBusqueda = { pagina: Pagina; bloque: Bloque | null; titulo: string };

const plano = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Tipos que no se buscan: no tienen título que el lector reconozca. */
const SIN_TITULO = new Set<Bloque["tipo"]>(["texto", "imagen", "corte"]);

/**
 * Páginas y bloques cuyo título contiene todas las palabras buscadas, sin importar tildes ni mayúsculas. Primero las
 * páginas, luego los bloques en el orden del tablero; a lo más `tope`.
 */
export function buscarEnElTablero(paginas: readonly Pagina[], tituloDe: (pagina: Pagina, bloque: Bloque) => string, consulta: string, tope = 12): ResultadoDeBusqueda[] {
  const palabras = plano(consulta).split(" ").filter(Boolean);
  if (!palabras.length) return [];
  const casa = (texto: string) => {
    const t = plano(texto);
    return palabras.every((p) => t.includes(p));
  };
  const deBloques = paginas.flatMap((p) =>
    p.bloques
      .filter((b) => !SIN_TITULO.has(b.tipo))
      .map((b) => ({ pagina: p, bloque: b as Bloque | null, titulo: tituloDe(p, b) }))
      .filter((r) => r.titulo && casa(r.titulo)),
  );
  const dePaginas = paginas.filter((p) => p.nombre && casa(p.nombre)).map((p) => ({ pagina: p, bloque: null, titulo: p.nombre }));
  return [...dePaginas, ...deBloques].slice(0, tope);
}

/** Buscar aparece cuando hay dónde perderse: más de una página o más de 8 bloques. */
export function conBuscar(paginas: readonly Pagina[]): boolean {
  return paginas.length > 1 || paginas.reduce((n, p) => n + p.bloques.length, 0) > 8;
}

/** Lleva la vista al bloque cuando su página ya está pintada y lo marca 1.6 s. Reintenta unos cuadros si aún no está. */
export function irAlBloque(id: string, intentos = 30): void {
  const celda = document.querySelector<HTMLElement>(`.tb-celda[data-bloque="${CSS.escape(id)}"]`);
  if (!celda) {
    if (intentos > 0) window.requestAnimationFrame(() => irAlBloque(id, intentos - 1));
    return;
  }
  const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  celda.scrollIntoView({ block: "center", behavior: reducido ? "auto" : "smooth" });
  celda.classList.add("is-encontrado");
  window.setTimeout(() => celda.classList.remove("is-encontrado"), 1600);
}

export type BuscarEnElTableroProps = {
  paginas: readonly Pagina[];
  tituloDe: (pagina: Pagina, bloque: Bloque) => string;
  /** Abre la página (sin tocar los filtros); el salto al bloque lo hace este componente. */
  abrirPagina: (paginaId: string) => void;
};

/** El atajo como se lee en cada sistema (lib/teclado.ts, la única pieza de lib/ que viaja al publicado). */
const ATAJO = nombreDeAtajo("K");

export function BuscarEnElTablero({ paginas, tituloDe, abrirPagina }: BuscarEnElTableroProps) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [consulta, setConsulta] = useState("");
  const boton = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const resultados = useMemo(() => buscarEnElTablero(paginas, tituloDe, consulta), [paginas, tituloDe, consulta]);

  useEffect(() => {
    if (abierto) campo.current?.focus();
  }, [abierto]);

  // Ctrl+K (Cmd+K en Mac) abre el buscador desde cualquier punto del lector, como en los buscadores de las aplicaciones.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !conModificador(e) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      setAbierto(true);
      campo.current?.focus();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, []);

  /** Flechas: del campo al primer resultado y entre resultados; arriba desde el primero vuelve al campo. */
  const moverConFlechas = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const panel = e.currentTarget.closest(".tb-buscar");
    const botones = panel ? [...panel.querySelectorAll<HTMLButtonElement>(".tb-vista-abrir")] : [];
    if (!botones.length) return;
    e.preventDefault();
    const actual = botones.indexOf(document.activeElement as HTMLButtonElement);
    const siguiente = e.key === "ArrowDown" ? Math.min(actual + 1, botones.length - 1) : actual - 1;
    if (siguiente < 0) campo.current?.focus();
    else botones[siguiente].focus();
  };

  const cerrar = () => {
    setAbierto(false);
    setConsulta("");
    boton.current?.focus();
  };
  const elegir = (r: ResultadoDeBusqueda) => {
    setAbierto(false);
    setConsulta("");
    abrirPagina(r.pagina.id);
    if (r.bloque) irAlBloque(r.bloque.id);
  };

  return (
    <div
      className="tb-vistas-marco"
      data-exportar="no"
      onKeyDown={(e) => {
        if (e.key === "Escape" && abierto) {
          e.stopPropagation();
          cerrar();
        }
      }}
    >
      <button
        ref={boton}
        type="button"
        className="tb-lector-boton tb-lector-buscar"
        aria-expanded={abierto}
        aria-controls={`${id}-panel`}
        aria-label="Buscar en el tablero"
        title={`Buscar en el tablero (${ATAJO})`}
        onClick={() => (abierto ? cerrar() : setAbierto(true))}
      >
        <Search size={14} aria-hidden="true" />
        <span className="tb-lector-boton-txt">Buscar</span>
        <kbd className="tb-lector-atajo" aria-hidden="true">
          {ATAJO}
        </kbd>
      </button>
      {abierto ? (
        <div className="tb-vistas tb-buscar" id={`${id}-panel`} role="search" aria-label="Buscar en el tablero">
          <input
            ref={campo}
            type="search"
            className="tb-buscar-campo"
            placeholder="Pregunta o página"
            aria-label="Pregunta o página"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && resultados[0]) {
                e.preventDefault();
                elegir(resultados[0]);
              } else moverConFlechas(e);
            }}
          />
          {consulta.trim() ? (
            resultados.length ? (
              <ul className="tb-vistas-lista" aria-label="Resultados">
                {resultados.map((r) => (
                  <li key={`${r.pagina.id}/${r.bloque?.id ?? ""}`} className="tb-vista">
                    <button type="button" className="tb-vista-abrir" onClick={() => elegir(r)} onKeyDown={moverConFlechas}>
                      <strong>{r.titulo}</strong>
                      <small>{r.bloque ? r.pagina.nombre : "Página"}</small>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tb-buscar-vacio">Ningún bloque ni página tiene esas palabras en su título.</p>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
