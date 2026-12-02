// El resultado del constructor (prototipo, `resultado`): la cifra que da el
// motor para el borrador, sin guardarlo (vista previa de `/api/indicadores/
// resumen` con el indicador como objeto), con su lectura, su definición, los
// datos de la base (fuera por cobertura y fuera de la base incluidos), la
// distribución del valor por caso, el peso de cada pregunta, la desagregación
// y los avisos. Ninguna cifra sale del navegador.

import { normalizarIndicador, type Indicador, type ResumenDeIndicador } from "../../../api/indicadores";
import { Alert } from "../../../components/Alert";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { Skeleton } from "../../../components/Skeleton";
import { DistribucionDeNiveles, LecturaDeCifra, ValorDeCifra } from "./CifraDelIndicador";
import { DesagregacionDeIndicador } from "./DesagregacionDeIndicador";
import { DistribucionDelValor } from "./DistribucionDelValor";
import { DatosDeLaBase, PesosDeLasPreguntas } from "./FichaDeIndicador";
import { avisosDe, decimalesDe, definicionDe, formatoNumero, unidadDe, type EtiquetasDeBase } from "./modeloDeIndicadores";
import type { VistaPrevia } from "./store";
import type { CorteDisponible } from "./useEtiquetasDeLaBase";

/** Una distancia (a la meta) con su unidad y sin signo: es un tamaño, no una cifra con sentido. */
function distanciaConUnidad(ind: Indicador, valor: number, resumen: ResumenDeIndicador): string {
  const u = unidadDe(ind, resumen);
  const texto = formatoNumero(valor, decimalesDe(ind, resumen));
  return u === "%" ? `${texto} %` : u ? `${texto} ${u}` : texto;
}

/** El indicador que dibuja la vista previa: el borrador como lo leería el documento. */
export function indicadorDeLaVista(objeto: Record<string, unknown>): Indicador | null {
  return normalizarIndicador({ ...objeto, columna: objeto.columna ?? objeto.id });
}

export function ResultadoDelIndicador({
  base,
  vista,
  porId,
  etiquetas,
  cortes,
  corte,
  onCorte,
  distribucion,
  errorEnCampo = false,
}: {
  base: string;
  vista: VistaPrevia;
  porId: ReadonlyMap<string, Indicador>;
  etiquetas: EtiquetasDeBase;
  cortes: readonly CorteDisponible[];
  corte: string | null;
  onCorte: (variable: string) => void;
  /** Si el tipo tiene un valor numérico por caso que dibujar. */
  distribucion: boolean;
  /** El error del motor ya se muestra junto al campo que lo causa. */
  errorEnCampo?: boolean;
}) {
  const lista = vista.fase === "lista" ? vista : null;
  const resumen = lista?.resumen ?? (vista.fase === "calculando" ? vista.anterior : null);
  const ind = lista ? indicadorDeLaVista(lista.indicador) : null;
  const avisos = ind && lista ? avisosDe(ind, lista.resumen, null) : [];
  const meta = lista?.resumen.total.lectura?.tipo === "meta" ? lista.resumen.total.lectura : null;

  let cabeza;
  if (vista.fase === "falta") {
    // C5 categoría 1: un borrador incompleto todavía no tiene cifra; se dice qué falta.
    cabeza = (
      <div className="ind-ficha-valor">
        <span className="ind-valor ind-valor--grande ind-valor--sin">-</span>
        <p className="ind-tenue">{vista.falta}</p>
      </div>
    );
  } else if (vista.fase === "error") {
    // Un error que ya se ve junto a su campo (la fórmula) no se repite aquí.
    cabeza = errorEnCampo ? (
      <div className="ind-ficha-valor">
        <span className="ind-valor ind-valor--grande ind-valor--sin">-</span>
        <p className="ind-tenue">Sin cifra hasta corregir la fórmula.</p>
      </div>
    ) : <Alert kind="warn">No se pudo calcular: {vista.mensaje}</Alert>;
  } else if (!lista || !ind) {
    cabeza = <div aria-busy="true"><Skeleton forma="kpi" /></div>;
  } else if (ind.tipo === "clasificacion") {
    cabeza = (
      <div className="ind-ficha-valor ind-ficha-valor--niveles">
        <DistribucionDeNiveles ind={ind} celda={lista.resumen.total} grande />
        {lista.resumen.total.estado === "ok" && lista.resumen.total.distribucion ? (
          <div className="ind-leyenda">
            {lista.resumen.total.distribucion.map((d, k) => (
              <span key={d.codigo}>
                <i data-tramo={Math.min(k, 4)} aria-hidden="true" />
                {ind.niveles.find((n) => n.codigo === d.codigo)?.etiqueta || d.codigo} {d.valor === null ? "-" : `${formatoNumero(d.valor, 0)} %`}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    );
  } else {
    cabeza = (
      <div className="ind-ficha-valor">
        <ValorDeCifra ind={ind} celda={lista.resumen.total} resumen={lista.resumen} grande />
        <LecturaDeCifra ind={ind} celda={lista.resumen.total} resumen={lista.resumen} />
      </div>
    );
  }

  return (
    <PanelDeMesa
      zona="indicadores-resultado"
      titulo="Resultado"
      etiquetaCuerpo="Resultado del indicador"
      ocupado={vista.fase === "calculando" && resumen !== null}
    >
      {/* C1: secciones independientes del resultado; cada una mide lo suyo. */}
      <div
        className="ind-ficha"
        data-qa-geometry-group="analitica/indicadores-resultado"
        data-qa-geometry-contract="intrinsic"
        data-vista-previa-ms={lista ? lista.ms : undefined}
        aria-busy={vista.fase === "calculando" ? true : undefined}
      >
        {cabeza}

        {ind && meta && lista ? (
          <p className="ind-tenue">
            {meta.alcanzada
              ? "Alcanza la meta."
              : `A ${distanciaConUnidad(ind, Math.abs(meta.meta - (lista.resumen.total.valor ?? meta.meta)), lista.resumen)} de la meta.`}
          </p>
        ) : null}

        {ind && lista ? <p className="ind-definicion">{definicionDe(ind, porId, etiquetas)}</p> : null}
        {ind && lista ? <DatosDeLaBase ind={ind} resumen={lista.resumen} /> : null}
        {ind && lista && distribucion ? (
          <DistribucionDelValor titulo="Distribución del valor por caso" leida={{ fase: "lista", distribucion: lista.resumen.distribucion }} />
        ) : null}
        {ind ? <PesosDeLasPreguntas ind={ind} porId={porId} etiquetas={etiquetas} /> : null}
        {ind && lista ? (
          <DesagregacionDeIndicador
            base={base}
            ind={ind}
            cortes={cortes}
            corte={corte}
            onCorte={onCorte}
            etiquetas={etiquetas}
            vuelta={lista.version}
            borrador={lista.indicador}
          />
        ) : null}

        <section className="ind-ficha-seccion" aria-label="Avisos">
          <h3 className="ind-ficha-rotulo">Avisos</h3>
          {avisos.length ? <Alert kind="warn">{avisos.join(" ")}</Alert> : <p className="ind-tenue">Sin avisos.</p>}
        </section>
      </div>
    </PanelDeMesa>
  );
}
