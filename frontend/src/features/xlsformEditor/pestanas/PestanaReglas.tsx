import { useEffect, useRef, useState, type ReactNode } from "react";
import { GlifoMarca, TypeIcon } from "../kit";
import type { ClaveMarca } from "../kit/glifosMarca";
import { TituloLegible } from "../kit/CuerpoPanelMarca";
import { stripMarkdown } from "../helpers/markdown";
import "./pestanas.css";

// Marco común de las pestañas de reglas (Restricciones, Cálculos): lista agrupada a la
// izquierda y el detalle de la elegida a la derecha, todo en contenedores. La selección vive
// en `?foco=` (nombre de la variable): enlazable y sin salir de la pestaña.

export type ReglaListaItem = {
  key: string;
  baseType: string;
  /** Ícono propio de la fila (un experimento no es un tipo de pregunta); sin él, el sello del tipo. */
  icono?: ReactNode;
  /** Número de papel («10b»). Vacío: la fila no lo tiene y la columna no se reserva (antes eran 40 px en blanco). */
  numero: string;
  /** Etiqueta de la pregunta (puede traer `${x}` y markdown: se pintan legibles) o, sin ella, el código. */
  titulo: string;
  resumen: string;
  aviso?: boolean;
  /** Marca al final de la fila (p. ej. restricción condicionada); lleva su propio nombre accesible. */
  marca?: ReactNode;
  /** Familia: la fila se pliega y despliega sus miembros (cálculos que solo cambian de tarea o perfil). */
  miembros?: ReglaListaItem[];
};

/** Texto plano de una fila del riel para su `title`: número, etiqueta legible y resumen. */
export function tituloDeFilaRegla(it: Pick<ReglaListaItem, "numero" | "titulo" | "resumen">): string {
  const titulo = stripMarkdown(it.titulo).replace(/\s+/g, " ").trim();
  const cabeza = [it.numero.trim(), titulo].filter(Boolean).join(" ");
  const resumen = it.resumen.replace(/\s+/g, " ").trim();
  return resumen ? `${cabeza} — ${resumen}` : cabeza;
}

export type ReglaListaGrupo = {
  titulo: string;
  items: ReglaListaItem[];
  /** Una línea bajo el título del grupo que dice qué reúne. */
  nota?: string;
};

const cuantos = (items: readonly ReglaListaItem[]) => items.reduce((n, it) => n + (it.miembros?.length ?? 1), 0);

export type PestanaReglasProps = {
  titulo: string;
  /** Marca de la pestaña: se dibuja con la misma forma que en la ficha y el riel (I7), no con un punto de color. */
  marca?: ClaveMarca;
  total: string;
  grupos: ReglaListaGrupo[];
  seleccionada: string | null;
  onSeleccionar: (key: string) => void;
  vacio: ReactNode;
  /** Lo que ocupa el detalle cuando la lista está vacía: el vacío se explica, no se deja en blanco. */
  vacioDetalle: ReactNode;
  /** Aviso sobre el detalle: p. ej. el `foco` pedido no existe y se muestra otro (S18). */
  aviso?: ReactNode;
  pie?: ReactNode;
  /** Columna derecha opcional (p. ej. el catálogo de funciones de Cálculos). */
  lateral?: ReactNode;
  children: ReactNode;
};

export function PestanaReglas({ titulo, marca, total, grupos, seleccionada, onSeleccionar, vacio, vacioDetalle, aviso, pie, lateral, children }: PestanaReglasProps) {
  const hayItems = grupos.some((g) => g.items.length > 0);
  // Familias abiertas: la que contiene la elegida se abre sola.
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(new Set());
  const familiaDeElegida = grupos.flatMap((g) => g.items).find((it) => it.miembros?.some((m) => m.key === seleccionada))?.key;
  const abierta = (key: string) => abiertas.has(key) || key === familiaDeElegida;
  const alternar = (key: string) =>
    setAbiertas((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const fila = (it: ReglaListaItem, i: number, miembro = false) => (
    <button
      // Clave por posición: los formularios reales repiten nombres de variable (t4_P10 dos veces en el tipo 2).
      key={`${it.key}-${i}`}
      type="button"
      className={`xfp-item${it.numero ? "" : " sin-num"}${it.marca ? " con-marca" : ""}${miembro ? " is-miembro" : ""}${it.key === seleccionada ? " is-on" : ""}`}
      aria-current={it.key === seleccionada ? "true" : undefined}
      // La fila se corta con elipsis: el title devuelve el texto entero al pasar el puntero.
      title={tituloDeFilaRegla(it)}
      onClick={() => onSeleccionar(it.key)}
    >
      {it.icono ? <span className="xfp-item__icono" aria-hidden="true">{it.icono}</span> : <TypeIcon baseType={it.baseType} size={13} />}
      {it.numero ? <span className="xfp-item__num">{it.numero}</span> : null}
      <span className="xfp-item__txt">
        <span className="xfp-item__titulo"><TituloLegible texto={it.titulo} /></span>
        <span className={it.aviso ? "xfp-item__resumen is-aviso" : "xfp-item__resumen"}>{it.resumen}</span>
      </span>
      {it.marca ? <span className="xfp-item__marca">{it.marca}</span> : null}
    </button>
  );
  // La elegida por la dirección (un enlace desde otra pestaña) se trae a la vista dentro de la lista, sin mover la página.
  const cuerpo = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const raiz = cuerpo.current;
    const el = raiz?.querySelector<HTMLElement>(".xfp-item.is-on");
    if (!raiz || !el) return;
    const r = raiz.getBoundingClientRect();
    const q = el.getBoundingClientRect();
    if (q.top < r.top || q.bottom > r.bottom) raiz.scrollTop += q.top - r.top - (r.height - q.height) / 2;
  }, [seleccionada]);
  return (
    <div className={lateral ? "xfp-reglas con-lateral" : "xfp-reglas"}>
      <aside className="xfp-reglas__lista" aria-label={titulo}>
        <header className="xfp-reglas__lista-head">
          <span className="xfp-reglas__lista-titulo">{marca ? <GlifoMarca clave={marca} size={13} /> : null}{titulo}</span>
          <span className="xfp-reglas__lista-total">{total}</span>
        </header>
        <div ref={cuerpo} className="xfp-reglas__lista-cuerpo" data-qa-geometry-group="xlsform/reglas-grupos" data-qa-geometry-contract="intrinsic">
          {hayItems
            ? grupos.map((g) =>
                g.items.length ? (
                  <section key={g.titulo} className="xfp-grupo">
                    <header className="xfp-grupo__head">
                      <span>{g.titulo}</span>
                      <span className="xfp-grupo__k">{cuantos(g.items)}</span>
                    </header>
                    {g.nota ? <p className="xfp-grupo__nota">{g.nota}</p> : null}
                    {g.items.map((it, i) =>
                      it.miembros ? (
                        <div key={`${it.key}-${i}`} className={`xfp-familia${abierta(it.key) ? " is-abierta" : ""}`}>
                          <button
                            type="button"
                            className={`xfp-item sin-num xfp-familia__cabeza${it.miembros.some((m) => m.key === seleccionada) ? " is-dentro" : ""}`}
                            aria-expanded={abierta(it.key)}
                            title={tituloDeFilaRegla(it)}
                            onClick={() => {
                              alternar(it.key);
                              if (!abierta(it.key)) onSeleccionar(it.miembros![0]!.key);
                            }}
                          >
                            <span className="xfp-item__txt">
                              <span className="xfp-item__titulo">
                                {it.titulo} <span className="xfp-familia__k" title={`${it.miembros.length} filas`}>{it.miembros.length}</span>
                              </span>
                              <span className="xfp-item__resumen">{it.resumen}</span>
                            </span>
                          </button>
                          {abierta(it.key) ? it.miembros.map((m, k) => fila(m, k, true)) : null}
                        </div>
                      ) : (
                        fila(it, i)
                      ),
                    )}
                  </section>
                ) : null,
              )
            : <div className="xfp-reglas__vacio">{vacio}</div>}
        </div>
        {pie && hayItems ? <footer className="xfp-reglas__lista-pie">{pie}</footer> : null}
      </aside>
      <section className="xfp-reglas__detalle" aria-label={`Detalle de ${titulo.toLowerCase()}`} data-qa-geometry-group="xlsform/reglas-detalle" data-qa-geometry-contract="intrinsic">
        {aviso && hayItems ? <p className="xfp-aviso" role="status">{aviso}</p> : null}
        {hayItems ? children : vacioDetalle}
      </section>
      {lateral ? <div className="xfp-reglas__lateral">{lateral}</div> : null}
    </div>
  );
}
