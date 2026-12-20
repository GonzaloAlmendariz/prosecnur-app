/**
 * Dispersión: cada categoría de un segmento (distrito, sede, ciclo) ubicada
 * por dos indicadores, uno por eje (prototipo aprobado, `series.js`;
 * `22-v18-lec-hab-series-final`, "Dos indicadores por unidad").
 *
 * El bloque lleva dos preguntas con el mismo segmento: la primera va en el eje
 * horizontal y la segunda en el vertical. Una categoría sin cifra publicable
 * en alguno de los dos ejes queda fuera del gráfico, y el bloque dice cuáles y
 * por qué. Con `comparar_total` y un filtro, el total del estudio de cada eje
 * va como línea punteada. Las marcas de los ejes encierran las cifras
 * publicadas; son geometría del dibujo. No calcula nada.
 */

import { faltaEnLaConsulta } from "../modelo/consultaIncompleta";
import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, ParteDeResultado } from "../modelo/tipos";
import { BloqueMarco, segunCarga } from "./BloqueMarco";
import { EstadoPorCompletar, EstadoVacio } from "./estados";
import { celdaDelIndicador, dibujable, escalaDelIndicador, nombreAccesibleDelGrafico, nombreDelIndicador, queSeCompara, type EscalaDelIndicador, type QueSeCompara } from "./indicador";
import { marcasDelEje } from "./Lineas";
import { columnasDelCalor } from "./MapaCalor";
import { comparaConTotal } from "./marcas/MarcaTotal";
import { casosDelGrupo, encabezadoDeGrupo } from "./baseDeGrupo";
import { baseDePartes, nombreDePregunta, partesDe } from "./partes";
import { TablaEquivalente } from "./Tabla";
import { varianteDelBloque } from "../modelo/varianteDeBloque";
import { corteDeCuadrantes, notaDeCuadrantes, ROTULOS_DE_CUADRANTE } from "./variantes/cuadrantes";
import "./variantes.css";

/** Hasta cuántos puntos llevan su nombre al lado; con más, los nombres se pisan y quedan en el detalle de cada punto. */
const PUNTOS_CON_NOMBRE = 12;
const texto = (v: number, e: EscalaDelIndicador) => (e.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v, 0));
const corto = (v: number, e: EscalaDelIndicador) => (e.tipo === "promedio" ? formatoDecimal(v, 1) : formatoDecimal(v * 100, 0));

/** Unidades del gráfico y las que quedan fuera, por segmento. */
export function puntosDeDispersion(px: ParteDeResultado, py: ParteDeResultado, que: QueSeCompara) {
  const columnas = columnasDelCalor([px, py]);
  const dentro: { etiqueta: string; x: number; y: number; base: number | null; baseHasta?: number | null }[] = [];
  const fuera: string[] = [];
  for (const s of columnas) {
    const cx = celdaDelIndicador(px.resultado, que, s.codigo);
    const cy = celdaDelIndicador(py.resultado, que, s.codigo);
    if (dibujable(cx) && dibujable(cy)) dentro.push({ etiqueta: s.etiqueta, x: cx.valor, y: cy.valor, base: s.base, ...(s.baseHasta != null ? { baseHasta: s.baseHasta } : {}) });
    else fuera.push(s.etiqueta);
  }
  return { dentro, fuera };
}

function lista(nombres: readonly string[]): string {
  return nombres.length <= 1 ? (nombres[0] ?? "") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

type Cuerpo = { bloque: Bloque; partes: ParteDeResultado[]; que: QueSeCompara; contexto: ContextoDeBloque; conTotal: boolean };

function Grafico({ bloque, partes, que, contexto, conTotal }: Cuerpo) {
  const [px, py] = partes;
  const escala = escalaDelIndicador([px.resultado, py.resultado], que);
  const { dentro, fuera } = puntosDeDispersion(px, py, que);
  // Fuera del gráfico por una cifra oculta (modo estricto) o porque la categoría no tiene casos con el filtro.
  const conOculta = columnasDelCalor([px, py]).some((s) =>
    [celdaDelIndicador(px.resultado, que, s.codigo), celdaDelIndicador(py.resultado, que, s.codigo)].some((c) => !!c && c.estado !== "publicable"),
  );
  const tx = conTotal && px.resultado.total ? celdaDelIndicador(px.resultado.total, que, null) : undefined;
  const ty = conTotal && py.resultado.total ? celdaDelIndicador(py.resultado.total, que, null) : undefined;
  const ejeX = marcasDelEje([...dentro.map((d) => d.x), ...(dibujable(tx) ? [tx.valor] : [])], escala);
  const ejeY = marcasDelEje([...dentro.map((d) => d.y), ...(dibujable(ty) ? [ty.valor] : [])], escala);
  const X = (v: number) => ((v - ejeX.lo) / Math.max(1e-6, ejeX.hi - ejeX.lo)) * 100;
  const Y = (v: number) => 100 - ((v - ejeY.lo) / Math.max(1e-6, ejeY.hi - ejeY.lo)) * 100;
  const nx = nombreDePregunta(bloque, px, contexto.rotulos);
  const ny = nombreDePregunta(bloque, py, contexto.rotulos);
  const unidad = escala.tipo === "promedio" ? "" : ", %";
  // Matriz de cuadrantes (`modelo/varianteDeBloque.ts`): el corte de cada eje en el total del estudio si R lo publicó; si
  // no, en la mediana de los puntos (`variantes/cuadrantes.ts`).
  const corte = varianteDelBloque(bloque) === "cuadrantes" ? corteDeCuadrantes(dentro, dibujable(tx) ? tx.valor : null, dibujable(ty) ? ty.valor : null) : null;
  return (
    <>
      <p className="tb-dispersion-eje-y" title={ny}>{`${ny}${unidad}`}</p>
      <div
        className="tb-dispersion"
        role="img"
        aria-label={nombreAccesibleDelGrafico(
          `Dispersión, ${nx} en el eje horizontal y ${ny} en el vertical`,
          nombreDelIndicador([px.resultado, py.resultado], que),
          dentro.map((d) => [encabezadoDeGrupo(d), `${texto(d.x, escala)} y ${texto(d.y, escala)}`] as const),
        )}
      >
        <div className="tb-dispersion-plot" data-denso={dentro.length > PUNTOS_CON_NOMBRE ? "si" : undefined} data-variante={corte ? "cuadrantes" : undefined}>
          {corte ? (
            <>
              <span className="tb-cuadrante-corte is-x" style={{ left: `${X(corte.x).toFixed(2)}%` }} aria-hidden="true" />
              <span className="tb-cuadrante-corte is-y" style={{ top: `${Y(corte.y).toFixed(2)}%` }} aria-hidden="true" />
              {ROTULOS_DE_CUADRANTE.map((q) => (
                <span key={q.lugar} className="tb-cuadrante-rot" data-lugar={q.lugar} aria-hidden="true">
                  {q.rotulo}
                </span>
              ))}
            </>
          ) : null}
          {ejeY.marcas.map((m) => (
            <span key={`y${m}`} className="tb-lineas-guia" style={{ top: `${Y(m).toFixed(2)}%` }}>
              <small>{corto(m, escala)}</small>
            </span>
          ))}
          {ejeX.marcas.map((m) => (
            <span key={`x${m}`} className="tb-dispersion-guia-x" style={{ left: `${X(m).toFixed(2)}%` }}>
              <small>{corto(m, escala)}</small>
            </span>
          ))}
          {dibujable(tx) ? (
            <span className="tb-dispersion-total is-x" style={{ left: `${X(tx.valor).toFixed(2)}%` }}>
              <small>{`Total ${texto(tx.valor, escala)}`}</small>
            </span>
          ) : null}
          {dibujable(ty) ? (
            <span className="tb-dispersion-total is-y" style={{ top: `${Y(ty.valor).toFixed(2)}%` }}>
              <small>{`Total ${texto(ty.valor, escala)}`}</small>
            </span>
          ) : null}
          {dentro.map((d) => (
            <span key={d.etiqueta} className="tb-mueve" style={{ transform: `translate(${X(d.x).toFixed(2)}%, ${Y(d.y).toFixed(2)}%)` }}>
              <span className="tb-dispersion-punto" data-lado={X(d.x) > 70 ? "izquierda" : "derecha"} title={`${d.etiqueta}${casosDelGrupo(d.base, d.baseHasta) ? `, ${casosDelGrupo(d.base, d.baseHasta)}` : ""}: ${texto(d.x, escala)} y ${texto(d.y, escala)}`}>
                <i />
                {/* Los puntos de un grupo cercano se pisarían con una segunda línea de texto: la base va en el `title` y en la tabla accesible. */}
                <small>{d.etiqueta}</small>
              </span>
            </span>
          ))}
        </div>
        <p className="tb-dispersion-eje-x" title={nx}>{`${nx}${unidad}`}</p>
      </div>
      <TablaEquivalente
        titulo={nombreDelIndicador([px.resultado, py.resultado], que)}
        columnas={["Categoría", nx, ny]}
        filas={dentro.map((d) => [d.etiqueta, texto(d.x, escala), texto(d.y, escala)])}
      />
      {corte ? <p className="tb-leyenda-estados">{`${notaDeCuadrantes(corte)}.`}</p> : null}
      {fuera.length ? (
        <p className="tb-leyenda-estados">
          <b>Fuera del gráfico: </b>
          {conOculta
            ? `${lista(fuera)}. Les falta la cifra de alguna de las dos preguntas: menos de ${contexto.minimo.suprimir} casos, base de ${contexto.minimo.suprimir} a ${contexto.minimo.insuficiente - 1} casos o una cifra que permitiría deducir otra.`
            : `${lista(fuera)}. Sin casos con este filtro en alguna de las dos preguntas.`}
        </p>
      ) : null}
    </>
  );
}

export function Dispersion({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const lectura = r ? partesDe(bloque, r) : null;
  const que = queSeCompara(bloque);
  const partes = lectura?.estado === "partes" ? lectura.partes : [];
  const nombre = nombreDelIndicador(partes.map((p) => p.resultado), que);
  const conTotal = !!r && comparaConTotal(!!bloque.consulta?.comparar_total, partes[0]?.resultado.corte ?? r.corte);
  const bases = baseDePartes(
    partes.map((p) => p.resultado.base).filter((b): b is number => b !== null),
    formatoCasos,
    formatoEntero,
  );
  const pie = [nombre ? `${nombre}${que?.tipo === "promedio" ? "" : ", en porcentaje"}` : "", bases ? `Un punto por categoría; ${bases.replace(/^Base/, "base")}` : ""]
    .filter(Boolean)
    .join(". ");
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={pie || null} avisos={r ? [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)] : []}>
      {segunCarga(
        carga,
        (res) => {
          // Sin segmento la consulta no se pide (`faltaEnLaConsulta`): el bloque dice lo que falta antes que la carga.
          if (faltaEnLaConsulta(bloque) === "segmento") return <EstadoPorCompletar titulo="Sin segmento" instruccion="La pregunta cuyas categorías son los puntos se elige en el panel." modo={contexto.modo} />;
          if (!res || !lectura) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
          if (lectura.estado === "sin_partes" && (bloque.consulta?.variables.length ?? 0) > 1) {
            return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula varias preguntas en un bloque." />;
          }
          if ((bloque.consulta?.variables.length ?? 0) !== 2 || lectura.estado !== "partes" || lectura.partes.length !== 2) {
            return <EstadoVacio titulo="Faltan preguntas" detalle="La dispersión compara dos preguntas: una por eje." />;
          }
          if (!bloque.consulta?.cruce) return <EstadoPorCompletar titulo="Sin segmento" instruccion="La pregunta cuyas categorías son los puntos se elige en el panel." modo={contexto.modo} />;
          if (!que) return <EstadoPorCompletar titulo="Sin cifra elegida" instruccion="La opción, la agrupación o el promedio que se compara se elige en el panel." modo={contexto.modo} />;
          return <Grafico bloque={bloque} partes={lectura.partes} que={que} contexto={contexto} conTotal={conTotal} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
