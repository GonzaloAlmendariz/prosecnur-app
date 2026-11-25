/**
 * Panorama de públicos (diseño de gráficos de resumen; prototipo `tmp/revamp-resumen/js/dibujos-otros.js`,
 * `R.D.panorama`): una fila por público con un punto por pregunta, la raya de la mediana del público y la línea
 * punteada de la referencia; a la derecha, la mediana y cuántas preguntas quedan bajo la referencia ("3 de 12"). Esta
 * etapa dibuja un público, el de la base del bloque.
 *
 * En una celda angosta, el nombre y el resumen van sobre la franja de puntos. Las cifras son las del motor
 * (`indicadores.ts`): aquí no se calcula ninguna. El dibujo es inerte para el lector de pantalla, que oye la tabla
 * equivalente con el valor de cada pregunta, la mediana y el conteo.
 */

import { useRef, type CSSProperties } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos, formatoEntero } from "../../modelo/formato";
import { BloqueMarco, segunCarga, unirNotas } from "../BloqueMarco";
import { useMedidaDeLaCaja } from "../comparado/reparto/medida";
import { EstadoVacio } from "../estados";
import { baseDePartes } from "../partes";
import { TablaEquivalente } from "../Tabla";
import { armarPanorama, textoDeBajo, textoDeIndicador, textoDeReferencia, type PanoramaParaDibujar } from "./indicadores";
import "./resumen.css";

/** Ancho desde el que el nombre del público va a la izquierda de su franja. */
const ANCHO_ANGOSTO = 520;
const MARCAS = [0, 50, 100];

export function PanoramaDePublicos({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const d = r ? armarPanorama(r, contexto.minimo) : null;
  const pie = d ? unirNotas([baseDePartes(d.bases, formatoCasos, formatoEntero), d.indicador ? `Cada punto es una pregunta: porcentaje de "${d.indicador}"` : null]) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={r?.avisos}>
      {segunCarga(
        carga,
        (crudo) => {
          if (!crudo) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
          if (!d) return <EstadoVacio titulo="Sin panorama" detalle="Estas cifras no traen el panorama: vuelve a publicar el tablero." />;
          if (!d.preguntas) return <EstadoVacio titulo="Sin cifras" detalle="Ninguna pregunta tiene su porcentaje publicado." />;
          return <DibujoDelPanorama d={d} publico={contexto.base?.rotulo ?? null} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

function DibujoDelPanorama({ d, publico }: { d: PanoramaParaDibujar; publico: string | null }) {
  const caja = useRef<HTMLDivElement | null>(null);
  const { ancho } = useMedidaDeLaCaja(caja);
  const angosto = ancho > 0 && ancho < ANCHO_ANGOSTO;
  const ref = textoDeReferencia(d.referencia);
  const mediana = textoDeIndicador(d.mediana);
  const bajo = textoDeBajo(d.bajo, d.preguntas);
  const casos = d.bases.length ? baseDePartes(d.bases, formatoCasos, formatoEntero).replace(/^Base: /, "") : null;
  const pct = (v: number) => `${Math.max(0, Math.min(100, v))}%`;
  const eq = {
    columnas: ["Pregunta", d.indicador ? `Porcentaje de "${d.indicador}"` : "Porcentaje"],
    filas: [
      ...d.puntos.map((p) => [p.etiqueta, textoDeIndicador(p.valor) ?? "Sin cifra"]),
      ["Mediana", mediana ?? "Sin cifra"],
      [`Bajo ${ref}`, bajo ?? "Sin cifra"],
    ],
  };
  return (
    <>
      <div
        ref={caja}
        className={`tb-panorama${angosto ? " is-angosto" : ""}${publico ? "" : " sin-publico"}`}
        data-qa-geometry-group="resumen-panorama"
        data-qa-geometry-contract="intrinsic"
        aria-hidden="true"
      >
        <div className="tb-panorama-leyenda">
          <span className="tb-panorama-ley">
            <i className="tb-panorama-ley-punto" />
            Una pregunta
          </span>
          <span className="tb-panorama-ley">
            <i className="tb-panorama-ley-mediana" />
            Mediana
          </span>
          <span className="tb-panorama-ley">
            <i className="tb-panorama-ley-ref" />
            {`Referencia, ${ref}`}
          </span>
        </div>
        {angosto ? null : (
          <div className="tb-panorama-cab">
            {publico ? <span /> : null}
            <span />
            <span>Mediana</span>
            <span>{`Bajo ${ref}`}</span>
          </div>
        )}
        <div className="tb-panorama-fila">
          {publico || angosto ? (
            <span className="tb-panorama-rot">
              {publico ? <b>{publico}</b> : null}
              {angosto ? (
                <small>{[mediana ? `Mediana ${mediana}` : null, bajo ? `Bajo ${ref}: ${bajo}` : null].filter(Boolean).join(". ")}</small>
              ) : casos ? (
                <small>{casos}</small>
              ) : null}
            </span>
          ) : null}
          <span className="tb-panorama-franja">
            {MARCAS.map((m) => (
              <i key={m} className="tb-panorama-guia" style={{ left: pct(m) }} />
            ))}
            <i className="tb-panorama-ref" style={{ left: pct(d.referencia) }} />
            {d.mediana !== null ? <i className="tb-panorama-mediana" style={{ left: pct(d.mediana) }} title={`Mediana: ${mediana ?? ""}`} /> : null}
            {d.puntos.map((p) =>
              p.valor === null ? null : (
                <i
                  key={p.clave}
                  className={`tb-panorama-punto${p.chica ? " is-chica" : ""}`}
                  style={{ left: pct(p.valor), "--tb-dy": p.dy } as CSSProperties}
                  title={`${p.etiqueta}: ${textoDeIndicador(p.valor) ?? ""}`}
                />
              ),
            )}
          </span>
          {angosto ? null : (
            <>
              <span className="tb-panorama-cifra is-mediana">{mediana ?? "Sin cifra"}</span>
              <span className="tb-panorama-cifra">{bajo ?? "Sin cifra"}</span>
            </>
          )}
        </div>
        <div className="tb-panorama-eje">
          {publico && !angosto ? <span /> : null}
          <span className="tb-panorama-marcas">
            {MARCAS.map((m, i) => (
              <small key={m} className={i === 0 ? "is-inicio" : i === MARCAS.length - 1 ? "is-fin" : undefined} style={{ left: pct(m) }}>
                {textoDeReferencia(m)}
              </small>
            ))}
          </span>
        </div>
      </div>
      <TablaEquivalente titulo="Cifras del panorama" columnas={eq.columnas} filas={eq.filas} />
    </>
  );
}
