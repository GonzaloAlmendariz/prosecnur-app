import type { ReactNode } from "react";
import { CalendarDays } from "lucide-react";
import { fmt } from "../formato";
import { fechaCorta } from "../avance/graficosDeAvance";
import { diasEntre, posicion, type ModeloDeVentana } from "./ventanaModelo";
import { CabeceraDeTarjeta } from "../navegacion/rotuloDePestana";
import "../avance/avance.css";
import "./modelo.css";
import { VacioDeBloque } from "../piezas/AvisoDeTarjeta";
import { Fecha } from "../../../../../components/Fecha";

function Banda({ desde, hasta, inicio, total }: { desde: string; hasta: string; inicio: string; total: number }) {
  const izquierda = posicion(desde, inicio, total);
  const ancho = Math.max(0.8, posicion(hasta, inicio, total) - izquierda);
  return <span className="acr-mo-banda is-plan" style={{ left: `${izquierda}%`, width: `${ancho}%` }} />;
}

/**
 * Modelo › Ventana de campo: solo lo declarado. El Modelo declara (ADR 0126,
 * decisión de Gonzalo del 10-12): las fechas en que cada fase del plan sale a
 * campo y, debajo, el formulario del plan (`PlanDeCampo`). Lo que pasó en campo
 * (días con efectivas, ventana real de cada público) vive en Avance › Ritmo.
 */
export function VentanaDeCampo({ modelo, editorDelPlan }: { modelo: ModeloDeVentana; editorDelPlan?: ReactNode }) {
  const fases = [...modelo.fases].sort((a, b) => a.desde.localeCompare(b.desde));
  const inicio = fases.length ? fases[0].desde : null;
  const fin = fases.length ? [...fases].map((fase) => fase.hasta).sort().at(-1) ?? null : null;
  const dias = inicio && fin ? diasEntre(inicio, fin) + 1 : 0;
  return (
    <div className="acr-mo-ventana" data-qa-geometry-group="acreditacion-modelo-ventana" data-qa-geometry-contract="intrinsic">
      <section className="acr-av-panel" aria-label="Fases del plan">
        <CabeceraDeTarjeta primera><h3>Fases del plan <span className="acr-av-tenue">Fechas declaradas para salir a campo</span></h3></CabeceraDeTarjeta>
        <div className="acr-cl-cifras acr-mo-cifras" data-qa-geometry-group="acreditacion-ventana-cifras" data-qa-geometry-contract="equal">
          <div className="acr-res-kpi" data-qa-geometry-member><small>Inicio del plan</small><b className="acr-av-num"><Fecha valor={inicio}>{inicio ? fechaCorta(inicio) : "Sin fecha"}</Fecha></b></div>
          <div className="acr-res-kpi" data-qa-geometry-member><small>Fin del plan</small><b className="acr-av-num"><Fecha valor={fin}>{fin ? fechaCorta(fin) : "Sin fecha"}</Fecha></b></div>
          <div className="acr-res-kpi" data-qa-geometry-member><small>Días del plan</small><b className="acr-av-num">{dias ? fmt(dias) : "Sin fechas"}</b></div>
          <div className="acr-res-kpi" data-qa-geometry-member><small>Fases declaradas</small><b className="acr-av-num">{fmt(modelo.fasesDeclaradas)}</b></div>
        </div>
        {inicio && fin ? (
          <div className="acr-mo-linea" role="table" aria-label="Fases del plan">
            {fases.map((fase) => (
              <div key={fase.id} className="acr-mo-fila is-plan" role="row">
                <span role="rowheader">{fase.rotulo}</span>
                <span className="acr-mo-pista" role="cell"><Banda desde={fase.desde} hasta={fase.hasta} inicio={inicio} total={dias} /></span>
                <span className="acr-av-tenue acr-av-num" role="cell">{`${fechaCorta(fase.desde)} a ${fechaCorta(fase.hasta)}`}</span>
              </div>
            ))}
            <div className="acr-mo-fila is-eje" aria-hidden="true">
              <span />
              <span className="acr-mo-pista">
                <span className="acr-mo-eje-texto" style={{ left: 0 }}>{fechaCorta(inicio)}</span>
                <span className="acr-mo-eje-texto is-fin" style={{ right: 0 }}>{fechaCorta(fin)}</span>
              </span>
              <span />
            </div>
          </div>
        ) : <VacioDeBloque icono={<CalendarDays size={15} />} titulo="Sin fases con fechas." descripcion="Las fechas del campo se declaran en el plan de abajo. Los días con efectivas de cada público están en Avance › Ritmo." />}
      </section>
      {editorDelPlan}
    </div>
  );
}
