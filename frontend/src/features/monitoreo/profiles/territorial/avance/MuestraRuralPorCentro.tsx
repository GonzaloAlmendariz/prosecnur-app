import { Alert } from "../../../../../components/Alert";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import type { AvanceMuestraRural, CentroRuralDeAvance, EstadoDeCentroRural } from "../../../../../api/monitoreoTerritorialMuestraRural";
import { fmt } from "../rotulos";
import { conteo, SIN_VARIABLE } from "./cuotasDeclaradasVista";
import "./porZona.css";
import "./cuotasDeclaradas.css";
import "./muestraRural.css";

export const ROTULO_DE_CENTRO_RURAL: Record<EstadoDeCentroRural, string> = {
  completo: "Completo",
  en_curso: "En curso",
  sin_iniciar: "Sin iniciar",
  sin_variable: SIN_VARIABLE,
};

/** Qué dice la fila del reemplazo: solo cuando el centro elegido tiene uno y alguien trabajó ahí. */
export function lineaDeReemplazo(c: CentroRuralDeAvance): string {
  if (!c.reemplazo || !c.usaReemplazo || c.enReemplazo == null) return "";
  const nombre = c.reemplazoNombres.join(", ") || c.reemplazo;
  return `${conteo(c.enReemplazo, "encuesta", "encuestas")} en su reemplazo, ${nombre}`;
}

/**
 * Avance › Faltante: la muestra rural por centro poblado (ADR 0158 §9). Cada centro elegido con su meta, lo
 * hecho (en el centro, en los centros agrupados con él y en su reemplazo, que lleva las mismas encuestas) y su
 * estado. Base: encuestas que cuentan en el avance territorial; sin la columna del centro poblado no hay cifras.
 */
export function MuestraRuralPorCentro({ modelo }: { modelo: AvanceMuestraRural }) {
  const t = modelo.total;
  const bajada = modelo.disponible && t.cuenta != null
    ? `${fmt(t.cuenta)} de ${fmt(t.meta)} encuestas, ${fmt(t.completos ?? 0)} de ${conteo(t.centros, "centro completo", "centros completos")}`
    : `${conteo(t.meta, "encuesta", "encuestas")} en ${conteo(t.centros, "centro elegido", "centros elegidos")}`;
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-falt-panel mon-cd-topes mon-rural"
      aria-labelledby="mon-rural-titulo"
      data-qa-geometry-member="muestra-rural"
      data-audit-ready="monitoreo-territorial-muestra-rural"
      titulo="Muestra rural por centro poblado"
      tituloId="mon-rural-titulo"
      bajada={bajada}
    >
      {modelo.avisos.length ? (
        <Alert kind="warn">
          <ul className="mon-cd-avisos">
            {modelo.avisos.map((a, i) => <li key={`${a.codigo}-${i}`}>{a.mensaje}</li>)}
          </ul>
        </Alert>
      ) : null}
      <div className="mon-cd-areas" data-qa-geometry-group="territorial-muestra-rural" data-qa-geometry-contract="intrinsic">
        {modelo.distritos.map((d) => (
          <article key={d.ubigeo} className="mon-cd-area" aria-label={d.distrito || d.ubigeo}>
            <header className="mon-pz-linea is-entre">
              <b>{d.distrito || d.ubigeo}</b>
              <span className="mon-cd-cifra">
                {d.cuenta != null ? `${fmt(d.cuenta)} de ${fmt(d.meta)}` : `meta ${fmt(d.meta)}`}
                {d.falta ? `, faltan ${fmt(d.falta)}` : ""}
              </span>
            </header>
            <ul className="mon-cd-centros mon-rural-centros">
              {d.centros.map((c) => {
                const reemplazo = lineaDeReemplazo(c);
                return (
                  <li key={c.upm} className={`is-${c.estado}`}>
                    <span title={c.cierto ? `${c.upm}, entra con certeza` : c.upm}>{c.nombres.join(", ") || c.upm}</span>
                    <span className="mon-pz-barra" aria-hidden="true"><i style={{ width: `${c.meta && c.efectivas != null ? Math.min(100, (100 * c.efectivas) / c.meta) : 0}%` }} /></span>
                    <span className="mon-cd-cifra">{c.efectivas != null ? fmt(c.efectivas) : SIN_VARIABLE} de {fmt(c.meta)}</span>
                    <span className="mon-cd-centro-estado">{ROTULO_DE_CENTRO_RURAL[c.estado]}</span>
                    {reemplazo ? <small className="mon-rural-reemplazo">{reemplazo}</small> : null}
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>
    </BloqueDeMonitoreo>
  );
}
