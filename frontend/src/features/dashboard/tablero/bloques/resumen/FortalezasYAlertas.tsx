/**
 * Fortalezas y alertas (diseño de gráficos de resumen; prototipo `tmp/revamp-resumen/js/dibujos-otros.js`,
 * `R.D.fortalezas`): las preguntas más altas y las más bajas de una batería en dos columnas con la misma escala de 0 a
 * 100 %, cada una con su barra y su cifra. Las columnas y su orden son los del motor (regla `extremos` de Gráficos): al
 * filtrar, una pregunta puede cambiar de columna.
 *
 * En una celda angosta, la columna de las bajas va bajo la de las altas. Las cifras son las del motor
 * (`indicadores.ts`): aquí no se calcula ninguna. El dibujo es inerte para el lector de pantalla, que oye una tabla por
 * columna.
 */

import { useRef } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos, formatoEntero } from "../../modelo/formato";
import { BloqueMarco, segunCarga, unirNotas } from "../BloqueMarco";
import { useMedidaDeLaCaja } from "../comparado/reparto/medida";
import { EstadoVacio } from "../estados";
import { baseDePartes } from "../partes";
import { TablaEquivalente } from "../Tabla";
import { armarFortalezas, notaDeIntermedias, textoDeIndicador, type FortalezasParaDibujar, type PuntoParaDibujar } from "./indicadores";
import "./resumen.css";

/** Ancho desde el que las dos columnas van lado a lado. */
const ANCHO_LADO_A_LADO = 520;

export function FortalezasYAlertas({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const d = r ? armarFortalezas(r, contexto.minimo) : null;
  const pie = d
    ? unirNotas([baseDePartes(d.bases, formatoCasos, formatoEntero), d.indicador ? `Porcentaje de "${d.indicador}"` : null, notaDeIntermedias(d.intermedias)])
    : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={r?.avisos}>
      {segunCarga(
        carga,
        (crudo) => {
          if (!crudo) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
          if (!d) return <EstadoVacio titulo="Sin columnas" detalle="Estas cifras no traen las fortalezas y alertas: vuelve a publicar el tablero." />;
          if (!d.altas.length && !d.bajas.length) return <EstadoVacio titulo="Sin cifras" detalle="Ninguna pregunta tiene su porcentaje publicado." />;
          return <DibujoDeFortalezas d={d} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

function Columna({ titulo, tono, puntos }: { titulo: string; tono: "alto" | "bajo"; puntos: readonly PuntoParaDibujar[] }) {
  return (
    <section className="tb-fortalezas-col" data-tono={tono}>
      <h4 className="tb-fortalezas-titulo">
        <i aria-hidden="true" />
        {titulo}
      </h4>
      {puntos.length ? (
        puntos.map((p) => {
          const t = textoDeIndicador(p.valor) ?? "";
          const v = Math.max(0, Math.min(100, p.valor ?? 0));
          // La cifra va dentro de la barra si cabe; si no, a su derecha (geometría, no una cifra).
          const dentro = v >= 18;
          return (
            <div key={p.clave} className={`tb-fortalezas-item${p.chica ? " is-chica" : ""}`}>
              <span className="tb-fortalezas-rot" title={p.etiqueta}>
                {p.etiqueta}
              </span>
              <span className="tb-fortalezas-pista">
                <span className="tb-fortalezas-relleno" style={{ width: `${v}%` }}>
                  {dentro ? <b>{t}</b> : null}
                </span>
                {dentro ? null : (
                  <b className="tb-fortalezas-fuera" style={{ left: `${v}%` }}>
                    {t}
                  </b>
                )}
              </span>
            </div>
          );
        })
      ) : (
        <p className="tb-fortalezas-vacia">Sin preguntas en esta columna.</p>
      )}
    </section>
  );
}

function DibujoDeFortalezas({ d }: { d: FortalezasParaDibujar }) {
  const caja = useRef<HTMLDivElement | null>(null);
  const { ancho } = useMedidaDeLaCaja(caja);
  const ladoALado = ancho === 0 || ancho >= ANCHO_LADO_A_LADO;
  const filas = (ps: readonly PuntoParaDibujar[]) => ps.map((p) => [p.etiqueta, textoDeIndicador(p.valor) ?? "Sin cifra"]);
  const columnas = ["Pregunta", d.indicador ? `Porcentaje de "${d.indicador}"` : "Porcentaje"];
  return (
    <>
      <div
        ref={caja}
        className={`tb-fortalezas${ladoALado ? " is-lado" : " is-apilado"}`}
        data-qa-geometry-group="resumen-fortalezas"
        data-qa-geometry-contract={ladoALado ? "equal" : "intrinsic"}
        aria-hidden="true"
      >
        <Columna titulo="Más altas" tono="alto" puntos={d.altas} />
        <Columna titulo="Más bajas" tono="bajo" puntos={d.bajas} />
      </div>
      <TablaEquivalente titulo="Más altas" columnas={columnas} filas={filas(d.altas)} />
      <TablaEquivalente titulo="Más bajas" columnas={columnas} filas={filas(d.bajas)} />
    </>
  );
}
