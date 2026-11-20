// Flujo de respuesta > Resultados: por serie, la tasa de completas a 2 y a 24
// horas del envío con su base, la mediana de horas hasta completar y el
// porcentaje con clic; las curvas acumuladas y las completas por hora del día;
// con dos series o más, la comparación descriptiva entre ellas.
//
// Las cifras las calcula el backend sobre el corte; aquí sólo se escriben.
// Contrato de Superficie: `.../flujo/resultados` (intrinsic), con las tarjetas de
// serie en `.../flujo/resultados/series` (equal: mismo rol, mismo marco).

import type { ComparacionDeSeries, ResultadoDeSerie } from "../../../api/mailMedicion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { BarChart3, Loader2, RefreshCw } from "../../../vendor/lucide-react";
import { CurvasAcumuladas } from "./CurvasAcumuladas";
import { HistogramaPorHora } from "./HistogramaPorHora";
import { estiloDeSerie, formatoHoras, formatoOr, kDeN } from "./modeloMedicion";
import { formatoPct, formatoPuntos } from "./modeloSeguimiento";
import { useMedicionStore } from "./storeMedicion";

const plural = (n: number, a: string, b: string) => (n === 1 ? a : b);

export const AVISO_DESCRIPTIVO = "Las mismas personas pueden estar en varias series: esto describe por dónde y cuándo responden, no prueba un efecto.";

export function ResultadosDeFlujo() {
  const r = useMedicionStore((s) => s.resultados);
  const leyendo = useMedicionStore((s) => s.leyendoResultados);
  const error = useMedicionStore((s) => s.errorResultados);
  const series = r?.series ?? [];

  return (
    <section className="rec-seg-tarjeta" aria-labelledby="rec-med-resultados" data-qa-geometry-group="material-campo/correo/seguimiento/flujo/resultados" data-qa-geometry-contract="intrinsic">
      <header className="rec-seg-cabeza">
        <h3 id="rec-med-resultados" className="rec-seg-titulo"><BarChart3 size={16} aria-hidden /> Resultados</h3>
        <span className="rec-seg-acciones">
          {r?.corte_txt ? <span className="rec-seg-nota">Corte: {r.corte_txt}</span> : null}
          <PulsoButton variant="ghost" size="sm" disabled={leyendo} onClick={() => void useMedicionStore.getState().cargarResultados()}>
            {leyendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />} Actualizar resultados
          </PulsoButton>
        </span>
      </header>
      {error ? <p className="rec-seg-error" role="alert">{error}</p> : null}
      {series.length ? (
        <>
          <div className="rec-med-series" data-qa-geometry-group="material-campo/correo/seguimiento/flujo/resultados/series" data-qa-geometry-contract="equal">
            {series.map((s, i) => <TarjetaDeSerie key={s.id} serie={s} indice={i} />)}
          </div>
          <CurvasAcumuladas series={series} />
          <HistogramaPorHora series={series} />
          {series.length > 1 && r?.comparaciones.length ? <ComparacionDeSeriesTabla filas={r.comparaciones} /> : null}
        </>
      ) : (
        <div className="rec-seg-vacio-caja" data-qa-geometry-capacity="owned">
          <EstadoVacio
            icono={<BarChart3 size={18} />}
            titulo={r ? "Sin series que medir" : "Todavía no hay resultados"}
            descripcion={r ? "Los resultados se calculan por serie: arma una en Series." : undefined}
          />
        </div>
      )}
    </section>
  );
}

function TarjetaDeSerie({ serie: s, indice }: { serie: ResultadoDeSerie; indice: number }) {
  const { color } = estiloDeSerie(indice);
  return (
    <article className="rec-med-serie" aria-label={s.nombre} style={{ ["--rec-med-serie" as string]: color }}>
      <header className="rec-med-serie-cabeza">
        <span className="rec-med-serie-marca" aria-hidden />
        <h4 className="rec-seg-subtitulo">{s.nombre}</h4>
      </header>
      <p className="rec-seg-nota">
        {formatoConteo(s.n)} {plural(s.n, "destinatario", "destinatarios")} en {formatoConteo(s.envios)} {plural(s.envios, "envío", "envíos")}
        {s.horas_envio.length ? ` (${s.horas_envio.join(", ")})` : ""}
      </p>
      <dl className="rec-med-serie-cifras">
        <div className="is-principal">
          <dt>A 24 horas</dt>
          <dd>{formatoPct(s.pct24)}</dd>
          <small>{kDeN(s.k24, s.n)}</small>
        </div>
        <div>
          <dt>A 2 horas</dt>
          <dd>{formatoPct(s.pct2)}</dd>
          <small>{kDeN(s.k2, s.n)}</small>
        </div>
        <div>
          <dt>Mediana hasta completar</dt>
          <dd>{formatoHoras(s.mediana_h)}</dd>
          <small>{formatoConteo(s.k)} {plural(s.k, "completa", "completas")}</small>
        </div>
        <div>
          <dt>Con clic</dt>
          <dd>{formatoPct(s.pct_clic)}</dd>
          <small>{kDeN(s.con_clic, s.n)}</small>
        </div>
      </dl>
    </article>
  );
}

function ComparacionDeSeriesTabla({ filas }: { filas: readonly ComparacionDeSeries[] }) {
  const columnas: PulsoTableColumna<ComparacionDeSeries>[] = [
    // Dos líneas por celda para que la tabla quepa en 1024 px (680 px de ancho declarado).
    {
      id: "a", encabezado: "Series comparadas", ancho: 270,
      celda: (c) => <span className="rec-med-celda-doble">{c.a}<small>frente a {c.b}</small></span>,
    },
    { id: "dif", encabezado: "Diferencia a 24 horas", ancho: 120, tipo: "cifra", celda: (c) => formatoPuntos(c.dif_pp), valor: (c) => c.dif_pp },
    {
      id: "or", encabezado: "Razón de odds", ancho: 200,
      celda: (c) => (c.or == null ? formatoOr(null) : (
        <span className="rec-med-celda-doble">{formatoOr(c.or)}{c.or_favor ? <small>a favor de {c.or_favor}</small> : null}</span>
      )),
    },
    { id: "p", encabezado: "Valor p", ancho: 90, celda: (c) => c.p_txt || "" },
  ];
  return (
    <div className="rec-med-comparacion">
      <h4 className="rec-seg-subtitulo">Comparación descriptiva</h4>
      <p className="rec-seg-nota">{AVISO_DESCRIPTIVO}</p>
      <PulsoTable
        ariaLabel="Comparación descriptiva entre series"
        columnas={columnas}
        filas={filas}
        idDeFila={(c) => `${c.a}|${c.b}`}
        vacio="Sin comparaciones."
      />
    </div>
  );
}
