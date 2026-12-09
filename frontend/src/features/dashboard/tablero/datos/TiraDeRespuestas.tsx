/**
 * Tira de respuestas de una pregunta en todo el estudio (prototipo, captura
 * `22-v14-maq-despues-datos-variables`): un tramo por opción publicada, de ancho igual
 * a la proporción que da R. Las opciones con menos casos que el mínimo no tienen
 * cifra ni tramo; se dice cuántas son. Nada se calcula aquí.
 *
 * Una pregunta de varias opciones no suma 100 %: cada opción es una columna con su porcentaje de casos, de la más a
 * la menos elegida, como en la biblioteca de Diseño.
 */

import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { formatoPorcentaje } from "../modelo/formato";
import type { Resultado, VariableDeFuente } from "../modelo/tipos";

export type TiraDeRespuestasProps = {
  pregunta: VariableDeFuente;
  estado: "cargando" | "listo" | "error";
  resultado: Resultado | null;
  suprimir: number;
  /**
   * Color de una opción (`var(--token)`), el que tendrá en sus gráficos y en la biblioteca de Diseño (colores por lista,
   * `bloques/colorDeOpcion.ts`); `null` usa el tono de su posición.
   */
  colorDe?: (codigo: string | null) => string | null;
};

export function TiraDeRespuestas({ pregunta, estado, resultado, suprimir, colorDe }: TiraDeRespuestasProps) {
  const opciones = formatoConteoDe(pregunta.opciones.length, "opción", "opciones");
  if (pregunta.tipo === "multiple" && pregunta.opciones.length) return <ColumnasDeRespuestas pregunta={pregunta} estado={estado} resultado={resultado} opciones={opciones} />;
  if (pregunta.tipo !== "unica" && pregunta.tipo !== "escala") {
    return <span className="tablero-datos-tira-nota">{pregunta.opciones.length ? opciones : "Sin lista de opciones"}</span>;
  }
  if (estado !== "listo" || !resultado) {
    return <span className="tablero-datos-tira-nota">{estado === "cargando" ? opciones : `${opciones}, sin cifras`}</span>;
  }
  if (resultado.base === null || !resultado.celdas.length) {
    return <span className="tablero-datos-tira-nota">{`${opciones}, sin cifras: menos de ${suprimir} respuestas`}</span>;
  }
  const celdas = resultado.celdas.filter((c) => !c.segmento_codigo);
  const publicadas = celdas.filter((c) => c.estado === "publicable" && c.valor !== null && c.valor > 0);
  const ocultas = celdas.filter((c) => c.estado === "suprimida").length;
  return (
    <span className="tablero-datos-tira">
      <span className="tablero-datos-tira-barra" role="img" aria-label={`Respuestas de ${pregunta.etiqueta}: ${publicadas.map((c) => `${c.etiqueta} ${formatoPorcentaje(c.valor)}`).join(", ")}`}>
        {publicadas.map((c, i) => (
          <i key={`${c.codigo ?? i}`} data-i={i % 6} style={{ flexGrow: c.valor ?? 0, ...(colorDe?.(c.codigo) ? { background: colorDe(c.codigo) ?? undefined } : {}) }} title={`${c.etiqueta}: ${formatoPorcentaje(c.valor)}`} />
        ))}
      </span>
      <span className="tablero-datos-tira-nota">
        {ocultas ? `${opciones}, ${`${ocultas} con menos de ${suprimir} casos`}` : opciones}
      </span>
    </span>
  );
}

/** Hasta cuántas columnas dibuja una pregunta de varias opciones; las demás quedan en el texto. */
const TOPE_DE_COLUMNAS = 12;

function ColumnasDeRespuestas({ pregunta, estado, resultado, opciones }: { pregunta: VariableDeFuente; estado: TiraDeRespuestasProps["estado"]; resultado: Resultado | null; opciones: string }) {
  const celdas = resultado && resultado.base !== null
    ? resultado.celdas.filter((c) => !c.segmento_codigo && c.estado === "publicable" && c.valor !== null && c.valor > 0)
    : [];
  if (!celdas.length) {
    return <span className="tablero-datos-tira-nota">{estado === "cargando" ? opciones : `${opciones}, sin cifras`}</span>;
  }
  const orden = [...celdas].sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0)).slice(0, TOPE_DE_COLUMNAS);
  const mayor = Math.max(...orden.map((c) => c.valor ?? 0));
  return (
    <span className="tablero-datos-tira">
      <span
        className="tablero-datos-tira-columnas"
        role="img"
        aria-label={`Respuestas de ${pregunta.etiqueta}: ${orden.map((c) => `${c.etiqueta} ${formatoPorcentaje(c.valor)}`).join(", ")}`}
      >
        {orden.map((c, i) => (
          <i key={`${c.codigo ?? i}`} style={{ height: `${Math.max(10, Math.round(((c.valor ?? 0) / mayor) * 100))}%` }} title={`${c.etiqueta}: ${formatoPorcentaje(c.valor)}`} />
        ))}
      </span>
      <span className="tablero-datos-tira-nota">{opciones}</span>
    </span>
  );
}
