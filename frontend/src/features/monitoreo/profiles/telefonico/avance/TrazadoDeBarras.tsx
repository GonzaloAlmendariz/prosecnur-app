import { escalaDeEje } from "./escalaDeEje";
import { ejeDeFechas } from "../../../core/ejeDeFechas";
import { useAnchoMedido } from "../../../core/useAnchoMedido";
import { formatoConteo } from "../../../../../lib/formatoNumero";

function n(valor: number) {
  return formatoConteo(valor);
}

/** Alto aproximado de la cifra sobre la barra, en % del área (16 px sobre ~180–250 px). */
export const ALTO_CIFRA_PCT = 9;

/**
 * Dónde va la cifra de una barra para no quedar tachada por la línea de la
 * meta: sobre la barra si la línea no la cruza; si la cruza, justo encima de
 * la línea. Las dos alturas vienen en % del área, aunque la barra use la
 * escala izquierda y la meta la derecha (PDM: el «109» del 02/07 quedaba
 * atravesado por «Meta 400»).
 */
export function alturaDeCifra(altoBarra: number, referencia: number | null, altoCifra = ALTO_CIFRA_PCT, holgura = 1.5) {
  if (referencia == null) return altoBarra;
  const cruza = referencia >= altoBarra - holgura && referencia <= altoBarra + altoCifra + holgura;
  if (!cruza) return altoBarra;
  // Encima de la línea; si la meta está tan cerca del tope que la cifra se
  // saldría del área, justo debajo de la línea (la cifra lleva fondo propio).
  const encima = referencia + holgura;
  return encima + altoCifra <= 100 ? encima : Math.max(0, referencia - holgura - altoCifra);
}

export type ColumnaDelTrazado = {
  fecha: string;
  total: number;
  segmentos: ReadonlyArray<{ clase: string; valor: number }>;
  titulo: string;
  /** Columna atenuada (la hoja ya no registra ese día). */
  apagada?: boolean;
};

export type LineaDelTrazado = {
  /** Valor acumulado por columna, en el mismo orden; `null` si no aplica. */
  valores: ReadonlyArray<number | null>;
  /** Cifra sobre el último punto ("226"). */
  rotuloFinal?: string;
};

/** Línea horizontal discontinua en la escala del eje (la meta, o el ritmo necesario). */
export type ReferenciaDelTrazado = { valor: number; rotulo: string; clase?: string };

/**
 * Un panel con su eje izquierdo (marcas, título y grid tenue) y el eje de
 * fechas común. Pinta barras apiladas por día o, con `linea`, una serie
 * acumulada; y, si se pide, una referencia horizontal en la MISMA escala.
 *
 * Antes el acumulado iba en un eje derecho sobre las barras: la meta de 400
 * caía a la altura de 32 del eje izquierdo y las barras de 36 parecían
 * cruzarla (QA 2026-11-16). Ahora cada panel tiene una sola escala y el ritmo
 * se arma con dos paneles apilados que comparten las columnas.
 */
export function TrazadoDeBarras({
  columnas,
  tituloIzquierdo,
  linea = null,
  referencia: referenciaPedida = null,
  sinFechas = false,
  bajo = false,
  banda = null,
}: {
  columnas: readonly ColumnaDelTrazado[];
  tituloIzquierdo: string;
  /** En lugar de barras, la serie acumulada como línea con puntos. */
  linea?: LineaDelTrazado | null;
  referencia?: ReferenciaDelTrazado | null;
  /** El panel de arriba no repite las fechas: las pone el de abajo. */
  sinFechas?: boolean;
  bajo?: boolean;
  /** Desde qué columna se sombrea una banda (por ejemplo, la hoja ya no registra). */
  /** `rotuloCorto` se usa cuando la banda mide uno o dos días (va en vertical). */
  banda?: { desde: number; rotulo: string; rotuloCorto?: string } | null;
}) {
  const maximo = Math.max(
    0,
    referenciaPedida?.valor ?? 0,
    ...(linea ? linea.valores.map((valor) => valor ?? 0) : columnas.map((columna) => columna.total)),
  );
  const izquierda = escalaDeEje(maximo);
  const columnasCss = `repeat(${Math.max(1, columnas.length)}, minmax(0, 1fr))`;
  // Eje de fechas común de Monitoreo: el día en su columna y el mes debajo donde empieza.
  const [refFechas, anchoFechas] = useAnchoMedido<HTMLDivElement>();
  const rotulos = new Map(ejeDeFechas(columnas.map((columna) => columna.fecha), (anchoFechas || 600) / Math.max(1, columnas.length)).map((rotulo) => [rotulo.indice, rotulo]));
  const x = (i: number) => ((i + 0.5) / Math.max(1, columnas.length)) * 100;
  const puntos = linea
    ? linea.valores
      .map((valor, i) => (valor == null ? null : { x: x(i), y: (valor / izquierda.tope) * 100, valor, i }))
      .filter((punto): punto is { x: number; y: number; valor: number; i: number } => punto != null)
    : [];
  const ultimo = puntos.at(-1) ?? null;
  const referencia = referenciaPedida && referenciaPedida.valor > 0 ? (referenciaPedida.valor / izquierda.tope) * 100 : null;

  return (
    <div className={`mon-trazado${linea ? " is-linea" : ""}${bajo ? " is-bajo" : ""}${sinFechas ? " sin-fechas" : ""}`}>
      <div className="mon-trazado-eje is-izquierdo" aria-hidden="true">
        <span className="mon-trazado-titulo">{tituloIzquierdo}</span>
        {izquierda.marcas.map((marca) => (
          <span key={marca} className="mon-trazado-marca" style={{ bottom: `${(marca / izquierda.tope) * 100}%` }}>{n(marca)}</span>
        ))}
      </div>

      <div className="mon-trazado-area">
        {izquierda.marcas.map((marca) => (
          <i key={marca} className={`mon-trazado-grid${marca === 0 ? " is-base" : ""}`} style={{ bottom: `${(marca / izquierda.tope) * 100}%` }} />
        ))}
        <div className="mon-trazado-columnas" style={{ gridTemplateColumns: columnasCss }}>
          {banda && banda.desde < columnas.length ? (
            <div
              className={`mon-trazado-banda${columnas.length - banda.desde <= 2 ? " is-angosta" : ""}`}
              style={{ gridColumn: `${banda.desde + 1} / -1` }}
            >
              {columnas.length - banda.desde <= 2 ? (
                <span title={banda.rotulo}>{banda.rotuloCorto ?? banda.rotulo}</span>
              ) : (
                <span>{banda.rotulo}</span>
              )}
            </div>
          ) : null}
          {linea ? null : columnas.map((columna, i) => {
            const alto = (columna.total / izquierda.tope) * 100;
            return (
              <div key={columna.fecha} className={`mon-trazado-columna${columna.apagada ? " is-apagada" : ""}`} title={columna.titulo} style={{ gridColumn: `${i + 1}` }}>
                <div className="mon-trazado-pila" style={{ height: `${alto}%` }}>
                  {columna.segmentos.map((segmento) => (
                    segmento.valor ? <i key={segmento.clase} className={segmento.clase} style={{ flexGrow: segmento.valor }} /> : null
                  ))}
                </div>
                {columna.apagada ? null : (
                  <span className="mon-trazado-cifra" style={{ bottom: `${alturaDeCifra(alto, referencia)}%` }}>{n(columna.total)}</span>
                )}
              </div>
            );
          })}
        </div>

        {referencia != null && referenciaPedida ? (
          <span className={`mon-trazado-referencia${referenciaPedida.clase ? ` ${referenciaPedida.clase}` : ""}`} style={{ bottom: `${referencia}%` }} title={referenciaPedida.rotulo} />
        ) : null}
        {linea ? (
          <>
            <svg className="mon-trazado-linea" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polyline points={puntos.map((punto) => `${punto.x},${100 - punto.y}`).join(" ")} vectorEffect="non-scaling-stroke" />
            </svg>
            {puntos.map((punto) => (
              <i key={punto.i} className="mon-trazado-punto" style={{ left: `${punto.x}%`, bottom: `${punto.y}%` }} title={`${n(punto.valor)} acumuladas`} />
            ))}
            {ultimo && linea.rotuloFinal ? (
              <span className="mon-trazado-cifra is-final" style={{ left: `${ultimo.x}%`, bottom: `${alturaDeCifra(ultimo.y, referencia)}%` }}>{linea.rotuloFinal}</span>
            ) : null}
          </>
        ) : null}
      </div>

      {sinFechas ? null : (
        <div ref={refFechas} className="mon-trazado-fechas" style={{ gridTemplateColumns: columnasCss }}>
          {columnas.map((columna, i) => {
            const rotulo = rotulos.get(i);
            return <span key={columna.fecha} className="mon-eje-fecha-html">{rotulo ? <>{rotulo.dia}{rotulo.mes ? <b>{rotulo.mes}</b> : null}</> : null}</span>;
          })}
        </div>
      )}
    </div>
  );
}
