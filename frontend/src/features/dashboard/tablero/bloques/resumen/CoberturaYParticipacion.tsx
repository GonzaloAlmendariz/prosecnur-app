/**
 * Cobertura y participación (diseño de gráficos de resumen, ficha "Cobertura y participación"; motor
 * `dashboard_tablero_cobertura.R`): una fila por público con sus casos sobre su padrón, la barra de la tasa de respuesta
 * y la marca de la meta. Sin padrón no hay tasa: la fila dice por qué en el lugar de la barra.
 *
 * Las cifras son las del motor (`lineasYCobertura.ts`): casos, padrón, tasa y meta llegan calculados con las funciones
 * de Gráficos. El filtro del lector no se aplica: la tasa es del estudio. El dibujo es inerte para el lector de
 * pantalla, que oye la tabla equivalente.
 */

import { useRef } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoEntero } from "../../modelo/formato";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { useMedidaDeLaCaja } from "../comparado/reparto/medida";
import { EstadoVacio } from "../estados";
import { TablaEquivalente } from "../Tabla";
import { armarCobertura, causaSinTasa, textoDeCasos, textoDePorcentaje, type CoberturaParaDibujar } from "./lineasYCobertura";
import "./resumen.css";

/** Ancho desde el que el público va a la izquierda de su barra. */
const ANCHO_ANGOSTO = 520;

export function CoberturaYParticipacion({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const d = r ? armarCobertura(r) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={d?.conTasa ? "Tasa de respuesta: casos sobre el padrón de cada público." : null} avisos={r?.avisos}>
      {segunCarga(
        carga,
        () => {
          if (!d) return <EstadoVacio titulo="Sin cobertura" detalle="Estas cifras no traen la cobertura: vuelve a publicar el tablero." />;
          if (!d.publicos.length) return <EstadoVacio titulo="Sin bases" detalle="El estudio no tiene bases cargadas." />;
          return <DibujoDeCobertura d={d} suprimir={contexto.minimo.suprimir} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

function DibujoDeCobertura({ d, suprimir }: { d: CoberturaParaDibujar; suprimir: number }) {
  const caja = useRef<HTMLDivElement | null>(null);
  const { ancho } = useMedidaDeLaCaja(caja);
  const angosto = ancho > 0 && ancho < ANCHO_ANGOSTO;
  const eq = {
    columnas: ["Público", "Casos", "Padrón", "Tasa de respuesta", ...(d.conMeta ? ["Meta"] : [])],
    filas: d.publicos.map((p) => [
      p.rotulo_base,
      p.casos !== null ? formatoEntero(p.casos) : "Sin cifra",
      p.padron !== null ? formatoEntero(p.padron) : "Sin padrón",
      textoDePorcentaje(p.tasa) ?? causaSinTasa(p, suprimir) ?? "Sin tasa",
      ...(d.conMeta ? [textoDePorcentaje(p.meta) ?? "Sin meta"] : []),
    ]),
  };
  return (
    <>
      <div ref={caja} className={`tb-cobertura${angosto ? " is-angosto" : ""}`} aria-hidden="true">
        {d.conTasa || d.conMeta ? (
          <div className="tb-cobertura-leyenda">
            {d.conTasa ? (
              <span className="tb-cobertura-ley">
                <i className="tb-cobertura-ley-tasa" />
                Tasa de respuesta
              </span>
            ) : null}
            {d.conMeta ? (
              <span className="tb-cobertura-ley">
                <i className="tb-cobertura-ley-meta" />
                Meta
              </span>
            ) : null}
          </div>
        ) : null}
        <div className="tb-cobertura-filas" data-qa-geometry-group="resumen-cobertura" data-qa-geometry-contract="equal">
          {d.publicos.map((p) => {
            const causa = causaSinTasa(p, suprimir);
            return (
              <div key={p.clave} className="tb-cobertura-fila" data-qa-geometry-member="" data-estado={p.estado}>
                <span className="tb-cobertura-rot">
                  <b>{p.rotulo_base}</b>
                  <small>{textoDeCasos(p)}</small>
                </span>
                <span className="tb-cobertura-pista" title={p.padron_origen || p.motivo || undefined}>
                  {p.tasa !== null ? <span className="tb-cobertura-relleno" style={{ width: `${Math.max(0, Math.min(100, p.tasa))}%` }} /> : null}
                  {p.meta !== null ? <span className="tb-cobertura-meta" style={{ left: `${Math.max(0, Math.min(100, p.meta))}%` }} title={`Meta: ${textoDePorcentaje(p.meta) ?? ""}`} /> : null}
                  {causa ? <small className="tb-cobertura-causa">{causa}</small> : null}
                </span>
                <b className="tb-cobertura-cifra">{textoDePorcentaje(p.tasa) ?? ""}</b>
              </div>
            );
          })}
        </div>
      </div>
      <TablaEquivalente titulo="Cobertura y participación" columnas={eq.columnas} filas={eq.filas} />
    </>
  );
}
