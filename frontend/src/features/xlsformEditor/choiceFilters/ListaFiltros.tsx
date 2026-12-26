// Lista de filtros (rediseño 2026-11-19): buscador y dos grupos, "Por revisar" y "Sin problemas". Cada filtro dice
// la pregunta, de qué depende en una línea, su forma, cuántos avisos tiene y su código. Elegir fija el `foco`.

import { paraBuscar } from "../../../lib/busqueda";
import { useEffect, useRef, useState } from "react";
import { Search } from "../../../vendor/lucide-react";
import { EstadoChip } from "../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import { nombreDeTipo, type AnalisisFiltro, type ClaseEstado, type Estado } from "./modeloFiltros";
import { segunDe } from "./modeloZona";

/** El estado del filtro es el `EstadoChip` del kit (punto de tono, mayúscula inicial). */
const TONO_DEL_ESTADO: Record<ClaseEstado, ChromeStatusTone> = {
  ok: "success",
  nunca: "warn",
  vacia: "danger",
  conflicto: "danger",
  "sin-vista": "neutral",
};

export function ChipEstado({ estado }: { estado: Estado }) {
  return <EstadoChip label={estado.texto} tone={TONO_DEL_ESTADO[estado.clase]} />;
}

/** En la lista basta el número de avisos; el detalle dice cuáles son. */
function ChipAvisos({ f }: { f: AnalisisFiltro }) {
  if (f.estado.clase === "ok") return null;
  const n = f.diagnosticos.length;
  return <EstadoChip label={n ? `${n} ${n === 1 ? "aviso" : "avisos"}` : f.estado.texto} tone={TONO_DEL_ESTADO[f.estado.clase]} />;
}

type Props = {
  filtros: readonly AnalisisFiltro[];
  actual: number;
  idDetalle: string;
  onElegir: (pregunta: string) => void;
};

export function ListaFiltros({ filtros, actual, idDetalle, onElegir }: Props) {
  const [busca, setBusca] = useState("");
  const raiz = useRef<HTMLElement>(null);
  // Un enlace con `foco` abre con el filtro elegido a la vista en la lista.
  useEffect(() => {
    raiz.current?.querySelector(".xcf-item.is-elegido")?.scrollIntoView?.({ block: "nearest" });
  }, [actual]);
  const q = paraBuscar(busca);
  const visibles = q ? filtros.filter((f) => paraBuscar(`${f.pregunta} ${f.etiqueta} ${nombreDeTipo(f)}`).includes(q)) : filtros;
  const porRevisar = visibles.filter((f) => f.estado.clase !== "ok");
  const enOrden = visibles.filter((f) => f.estado.clase === "ok");

  const fila = (f: AnalisisFiltro) => {
    const elegido = f.fila === actual;
    return (
      <li key={f.fila}>
        <button
          type="button"
          className={elegido ? "xcf-item is-elegido" : "xcf-item"}
          aria-current={elegido ? "true" : undefined}
          aria-controls={idDetalle}
          onClick={() => onElegir(f.pregunta)}
        >
          <span className="xcf-item__titulo" title={f.etiqueta}>{f.etiqueta}</span>
          <span className="xcf-item__segun">{segunDe(f)}</span>
          <span className="xcf-item__r3">
            <span className="xcf-chip">{f.ranking ? "Ranking" : nombreDeTipo(f)}</span>
            <ChipAvisos f={f} />
            {f.ranking ? (
              <code className="xcf-item__codigo" title={`Ranking ${f.ranking.nombre}: ${f.ranking.filas} filas de la grilla`}>{f.ranking.nombre}</code>
            ) : (
              <code className="xcf-item__codigo" title={f.pregunta}>{f.pregunta}</code>
            )}
          </span>
        </button>
      </li>
    );
  };
  const grupo = (titulo: string, fs: readonly AnalisisFiltro[]) => (fs.length ? (
    <>
      <li className="xcf-lista__grupo">{titulo} <b>{fs.length}</b></li>
      {fs.map(fila)}
    </>
  ) : null);

  return (
    <nav ref={raiz} className="xcf-lista" aria-labelledby="xcf-lista-titulo" data-qa-geometry-member="" data-qa-geometry-capacity="owned" data-qa-scroll-owner="filtros-lista">
      <h3 id="xcf-lista-titulo" className="xcf-oculto">Filtros del formulario</h3>
      <div className="xcf-lista__cabeza">
        <label className="xcf-busca xcf-lista__busca">
          <Search size={13} aria-hidden="true" />
          <input value={busca} placeholder="Buscar pregunta o forma" aria-label="Buscar filtro" onChange={(e) => setBusca(e.target.value)} />
        </label>
      </div>
      <ul>
        {grupo("Por revisar", porRevisar)}
        {grupo("Sin problemas", enOrden)}
        {!visibles.length ? <li className="xcf-nota xcf-lista__grupo">Ningún filtro coincide.</li> : null}
      </ul>
    </nav>
  );
}
