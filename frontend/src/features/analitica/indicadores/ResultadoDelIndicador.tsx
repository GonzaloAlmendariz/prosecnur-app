// El resultado del constructor (prototipo, `resultado`): la cifra que da el
// motor para lo guardado, con su lectura, su definición, los datos de la base
// (casos fuera por cobertura incluidos), el peso de cada pregunta, la
// desagregación y los avisos. Cada cambio se guarda y se vuelve a pedir la
// cifra a `/api/indicadores/resumen`: el resultado es el del motor, no una
// cuenta del navegador.

import type { Indicador, ResumenDeIndicador } from "../../../api/indicadores";
import { Alert } from "../../../components/Alert";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { Skeleton } from "../../../components/Skeleton";
import { DistribucionDeNiveles, LecturaDeCifra, ValorDeCifra } from "./CifraDelIndicador";
import { DesagregacionDeIndicador } from "./DesagregacionDeIndicador";
import { DatosDeLaBase, PesosDeLasPreguntas } from "./FichaDeIndicador";
import { avisosDe, decimalesDe, definicionDe, formatoNumero, unidadDe, type EtiquetasDeBase } from "./modeloDeIndicadores";
import type { CifraLeida } from "./store";
import type { CorteDisponible } from "./useEtiquetasDeLaBase";

/** Una distancia (a la meta) con su unidad y sin signo: es un tamaño, no una cifra con sentido. */
function distanciaConUnidad(ind: Indicador, valor: number, resumen: ResumenDeIndicador): string {
  const u = unidadDe(ind, resumen);
  const texto = formatoNumero(valor, decimalesDe(ind, resumen));
  return u === "%" ? `${texto} %` : u ? `${texto} ${u}` : texto;
}

export function ResultadoDelIndicador({
  base,
  ind,
  porId,
  leida,
  falta,
  etiquetas,
  cortes,
  corte,
  onCorte,
  vuelta,
}: {
  base: string;
  /** El indicador tal como quedó guardado; `null` si todavía no se guarda. */
  ind: Indicador | null;
  porId: ReadonlyMap<string, Indicador>;
  leida: CifraLeida | undefined;
  /** Lo que le falta al borrador para guardarse, si le falta algo. */
  falta: string | null;
  etiquetas: EtiquetasDeBase;
  cortes: readonly CorteDisponible[];
  corte: string | null;
  onCorte: (variable: string) => void;
  /** La revisión del documento: cambia con cada guardado. */
  vuelta: number;
}) {
  const resumen = leida?.fase === "lista" ? leida.resumen : null;
  const error = leida?.fase === "error" ? leida.mensaje : null;
  const avisos = ind ? avisosDe(ind, resumen, error) : [];
  const meta = resumen?.total.lectura?.tipo === "meta" ? resumen.total.lectura : null;

  return (
    <PanelDeMesa zona="indicadores-resultado" titulo="Resultado" etiquetaCuerpo="Resultado del indicador">
      {/* C1: secciones independientes del resultado; cada una mide lo suyo. */}
      <div className="ind-ficha" data-qa-geometry-group="analitica/indicadores-resultado" data-qa-geometry-contract="intrinsic">
        {!ind ? (
          // C5 categoría 1: un indicador nuevo sin guardar todavía no tiene cifra.
          <div className="ind-ficha-valor">
            <span className="ind-valor ind-valor--grande ind-valor--sin">-</span>
            <p className="ind-tenue">{falta ?? "Sin cifra hasta guardar."}</p>
          </div>
        ) : !resumen ? (
          error ? <Alert kind="error">No se pudo calcular la cifra: {error}</Alert> : (
            <div aria-busy="true"><Skeleton forma="kpi" /></div>
          )
        ) : ind.tipo === "clasificacion" ? (
          <div className="ind-ficha-valor ind-ficha-valor--niveles">
            <DistribucionDeNiveles ind={ind} celda={resumen.total} grande />
            {resumen.total.estado === "ok" && resumen.total.distribucion ? (
              <div className="ind-leyenda">
                {resumen.total.distribucion.map((d, k) => (
                  <span key={d.codigo}>
                    <i data-tramo={Math.min(k, 4)} aria-hidden="true" />
                    {ind.niveles.find((n) => n.codigo === d.codigo)?.etiqueta || d.codigo} {d.valor === null ? "-" : `${formatoNumero(d.valor, 0)} %`}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="ind-ficha-valor">
            <ValorDeCifra ind={ind} celda={resumen.total} resumen={resumen} grande />
            <LecturaDeCifra ind={ind} celda={resumen.total} resumen={resumen} />
          </div>
        )}

        {ind && meta && resumen ? (
          <p className="ind-tenue">
            {meta.alcanzada
              ? "Alcanza la meta."
              : `A ${distanciaConUnidad(ind, Math.abs(meta.meta - (resumen.total.valor ?? meta.meta)), resumen)} de la meta.`}
          </p>
        ) : null}

        {ind && falta ? <Alert kind="info">Sin guardar: {falta.charAt(0).toLocaleLowerCase("es-PE") + falta.slice(1)} La cifra es la de lo último guardado.</Alert> : null}

        {ind ? <p className="ind-definicion">{definicionDe(ind, porId, etiquetas)}</p> : null}
        {ind && resumen ? <DatosDeLaBase ind={ind} resumen={resumen} /> : null}
        {ind ? <PesosDeLasPreguntas ind={ind} porId={porId} etiquetas={etiquetas} /> : null}
        {ind ? <DesagregacionDeIndicador base={base} ind={ind} cortes={cortes} corte={corte} onCorte={onCorte} etiquetas={etiquetas} vuelta={vuelta} /> : null}

        <section className="ind-ficha-seccion" aria-label="Avisos">
          <h3 className="ind-ficha-rotulo">Avisos</h3>
          {avisos.length ? <Alert kind="warn">{avisos.join(" ")}</Alert> : <p className="ind-tenue">Sin avisos.</p>}
        </section>
      </div>
    </PanelDeMesa>
  );
}
