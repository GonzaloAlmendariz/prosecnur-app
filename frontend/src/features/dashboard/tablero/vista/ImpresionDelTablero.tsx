/**
 * Versión para papel del tablero: A4 vertical, cada página del tablero desde una hoja nueva con el título del estudio,
 * el nombre de la página y los filtros puestos, dos gráficos por fila y ninguno partido entre hojas
 * (`impresionDelTablero.css`). Quien monta pasa cada página ya armada y avisa cuando todas tienen sus cifras.
 *
 * Se abre con "Imprimir" y con el atajo del navegador (`usePedidoDeImpresion`). El menú del navegador no deja esperar a
 * que se lean las otras páginas: desde ahí sale la página abierta, con la misma disposición.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Printer } from "../../../../vendor/lucide-react";
import { atributosDeTema } from "../lector/publicado/temaDelTablero";
import type { Tablero } from "../modelo/tipos";
import "./impresionDelTablero.css";

/** Espera tras tener las cifras: los mapas terminan de dibujarse y cada bloque mide su alto. */
export const ESPERA_ANTES_DE_IMPRIMIR_EL_TABLERO_MS = 450;

/** ¿Es el atajo de imprimir del sistema (Ctrl+P o Cmd+P)? */
export const esAtajoDeImprimir = (e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">) =>
  (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "p";

/** El pedido de impresión: lo abren el botón y el atajo, y termina al cerrarse el diálogo del navegador. */
export function usePedidoDeImpresion(activo: boolean): { pedida: boolean; pedir: () => void; terminar: () => void } {
  const [pedida, setPedida] = useState(false);
  const pedir = useCallback(() => setPedida(true), []);
  const terminar = useCallback(() => setPedida(false), []);
  useEffect(() => {
    if (!activo) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      if (!esAtajoDeImprimir(e)) return;
      e.preventDefault();
      setPedida(true);
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      setPedida(false);
    };
  }, [activo]);
  return { pedida, pedir, terminar };
}

export function BotonImprimir({ preparando, alImprimir }: { preparando: boolean; alImprimir: () => void }) {
  return (
    <button type="button" className="tb-lector-boton" disabled={preparando} aria-busy={preparando || undefined} aria-label="Imprimir" title="Imprimir o guardar como PDF" data-exportar="no" onClick={alImprimir}>
      <Printer size={14} aria-hidden="true" />
      <span className="tb-lector-boton-txt">{preparando ? "Preparando" : "Imprimir"}</span>
    </button>
  );
}

export type FiltroImpreso = { pregunta: string; opcion: string };

/** "Público: Docentes. Sexo: Mujer, Hombre": varias opciones de una pregunta van juntas. */
export function lineaDeFiltros(filtros: readonly FiltroImpreso[]): string {
  const porPregunta = new Map<string, string[]>();
  for (const f of filtros) porPregunta.set(f.pregunta, [...(porPregunta.get(f.pregunta) ?? []), f.opcion]);
  return [...porPregunta].map(([pregunta, opciones]) => `${pregunta}: ${opciones.join(", ")}`).join(". ");
}

export type ImpresionDelTableroProps = {
  titulo: string;
  filtros: readonly FiltroImpreso[];
  tema: Tablero["tema"];
  paginas: readonly { id: string; nombre: string; contenido: ReactNode }[];
  /** Todas las páginas tienen sus cifras y sus contornos. */
  lista: boolean;
  /** Se cerró el diálogo de impresión (o se canceló). */
  alTerminar: () => void;
  /** Abre el diálogo del sistema; por defecto `window.print`. */
  imprimir?: () => void;
};

export function ImpresionDelTablero({ titulo, filtros, tema, paginas, lista, alTerminar, imprimir }: ImpresionDelTableroProps) {
  useEffect(() => {
    document.body.classList.add("tb-imprimiendo-tablero");
    window.addEventListener("afterprint", alTerminar);
    return () => {
      document.body.classList.remove("tb-imprimiendo-tablero");
      window.removeEventListener("afterprint", alTerminar);
    };
  }, [alTerminar]);
  useEffect(() => {
    if (!lista) return undefined;
    const t = window.setTimeout(() => (imprimir ?? (() => window.print()))(), ESPERA_ANTES_DE_IMPRIMIR_EL_TABLERO_MS);
    return () => window.clearTimeout(t);
  }, [lista, imprimir]);
  const conFiltros = lineaDeFiltros(filtros);
  return createPortal(
    <div className="tb-papel tb-tablero" aria-hidden="true" {...atributosDeTema(tema)}>
      {paginas.map((p) => (
        <section key={p.id} className="tb-papel-pagina">
          <header className="tb-papel-cabecera">
            {titulo ? <p className="tb-papel-estudio">{titulo}</p> : null}
            <h2 className="tb-papel-nombre">{p.nombre}</h2>
            {conFiltros ? <p className="tb-papel-filtros">{conFiltros}</p> : null}
          </header>
          {p.contenido}
        </section>
      ))}
    </div>,
    document.body,
  );
}
