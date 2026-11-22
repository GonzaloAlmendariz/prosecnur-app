import type { CSSProperties } from "react";
import { esquemaDePagina, type FiguraDeMiniatura } from "./plantillasDeEmpezar";
import type { Pagina } from "../modelo/tipos";

/** Trazos de cada figura: barras de largo distinto, celdas de tabla, líneas de texto. */
const LARGOS_DE_BARRA = [88, 64, 46, 30];

function Figura({ figura }: { figura: FiguraDeMiniatura }) {
  switch (figura) {
    case "cifra":
      return (
        <>
          <span className="tablero-mini-cifra" />
          <span className="tablero-mini-linea" style={{ width: "55%" }} />
        </>
      );
    case "barras":
      return (
        <>
          {LARGOS_DE_BARRA.map((largo) => (
            <span key={largo} className="tablero-mini-barra">
              <span className="tablero-mini-linea tablero-mini-rotulo" />
              <span className="tablero-mini-relleno" style={{ width: `${largo}%` }} />
            </span>
          ))}
        </>
      );
    case "tabla":
      return <span className="tablero-mini-tabla">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</span>;
    case "circulo":
      return <span className="tablero-mini-circulo" />;
    case "lineas":
      return <span className="tablero-mini-lineas" />;
    case "imagen":
      return <span className="tablero-mini-imagen" />;
    case "filtro":
      return (
        <span className="tablero-mini-filtro">
          <span />
          <span />
          <span />
        </span>
      );
    case "texto":
    default:
      return (
        <>
          <span className="tablero-mini-linea" style={{ width: "90%" }} />
          <span className="tablero-mini-linea" style={{ width: "75%" }} />
          <span className="tablero-mini-linea" style={{ width: "60%" }} />
        </>
      );
  }
}

/**
 * Esquema fiel de una página de plantilla: cada bloque en su lugar de la rejilla, con la
 * figura de su tipo. No lleva cifras ni rótulos del estudio; es decorativo (`aria-hidden`
 * en quien lo contiene), porque el nombre y el resumen de la tarjeta ya dicen qué arma.
 */
export function MiniaturaDePagina({ pagina, tamano }: { pagina: Pagina; tamano: "grande" | "chica" }) {
  const esquema = esquemaDePagina(pagina);
  if (!esquema.bloques.length) {
    return <span className="tablero-mini-pagina tablero-mini-pagina--vacia" data-tamano={tamano} />;
  }
  return (
    <span className="tablero-mini-pagina" data-tamano={tamano} style={{ "--tablero-mini-filas": esquema.filas } as CSSProperties}>
      {esquema.bloques.map((b) => (
        <span
          key={b.id}
          className="tablero-mini-bloque"
          data-figura={b.figura}
          style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.ancho}%`, height: `${b.alto}%` }}
        >
          <span className="tablero-mini-bloque-caja">{tamano === "grande" ? <Figura figura={b.figura} /> : null}</span>
        </span>
      ))}
    </span>
  );
}

const PAGINAS_A_LA_VISTA = 4;

/** Fila de páginas chicas bajo el nombre de la tarjeta, con "+N" cuando hay más de cuatro. */
export function PaginasDePlantilla({ paginas }: { paginas: readonly Pagina[] }) {
  if (paginas.length < 1) return null;
  const resto = paginas.length - PAGINAS_A_LA_VISTA;
  return (
    <span className="tablero-mini-paginas">
      {paginas.slice(0, PAGINAS_A_LA_VISTA).map((p) => (
        <MiniaturaDePagina key={p.id} pagina={p} tamano="chica" />
      ))}
      {resto > 0 ? <span className="tablero-mini-mas">+{resto}</span> : null}
    </span>
  );
}
