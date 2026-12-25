import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { ejeDeFechas } from "../../../core/ejeDeFechas";
import { useAnchoMedido } from "../../../core/useAnchoMedido";
import { fmt } from "../rotulos";
import type { DiaDelRitmo, ModeloResumen } from "./resumenModel";
import { altoEnEscala, geometriaDelRitmo, type GeometriaDelRitmo } from "./ritmoDelCampoModelo";

/** Alto en px de cada panel del gráfico; el SVG se estira a lo ancho sin conservar proporción. */
export const ALTO_DEL_ACUMULADO = 116;
export const ALTO_POR_DIA = 64;
const ANCHO = 640;
const MARGEN = { izquierda: 8, derecha: 8, arriba: 6 };

/**
 * Ritmo del campo (R2): dos paneles con el mismo eje de fechas. Arriba el
 * acumulado contra la meta; abajo las que cuentan por día, con su propio eje y
 * el promedio. Cada barra se lee contra el eje que tiene al lado.
 */
export function RitmoDelCampo({ modelo }: { modelo: ModeloResumen }) {
  const dias = modelo.ritmo;
  const geometria = geometriaDelRitmo(modelo);
  const paso = dias.length ? (ANCHO - MARGEN.izquierda - MARGEN.derecha) / dias.length : 0;
  const x = (indice: number) => MARGEN.izquierda + paso * indice + paso / 2;
  // El eje de fechas de dos líneas (core/ejeDeFechas): cuántos días caben lo
  // decide el paso en px reales del SVG estirado; hasta medirlo, el del viewBox.
  const [pista, anchoDePista] = useAnchoMedido<HTMLSpanElement>();
  const rotulos = ejeDeFechas(dias.map((dia) => dia.fecha), paso * ((anchoDePista || ANCHO) / ANCHO));
  // Con cuotas, la serie diaria trae todas las efectivas y no solo las que cierran una celda.
  const porDia = modelo.cabecera ? "Efectivas por día" : "Cuentan por día";
  const promedio = geometria.promedio == null ? null : Math.round(geometria.promedio);
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-res-panel mon-res-ritmo"
      aria-labelledby="mon-res-ritmo-titulo"
      data-qa-geometry-member="ritmo"
      titulo="Ritmo del campo"
      tituloId="mon-res-ritmo-titulo"
      bajada={bajadaDelRitmo(promedio, geometria.diasAlPromedio)}
    >
      {dias.length ? (
        <div className="mon-res-grafico-marco" role="img" aria-label={descripcionDelRitmo(dias, modelo, promedio)}>
          {/* Con cuotas el acumulado incluye las sin cuota: no es "Cuentan para la meta" (igual que Ritmo diario). */}
          <span className="mon-res-eje-titulo" aria-hidden="true">{modelo.cabecera ? "Efectivas acumuladas" : "Acumulado para la meta"}</span>
          <PanelAcumulado dias={dias} meta={modelo.meta} geometria={geometria} x={x} />
          <span className="mon-res-eje-titulo mon-res-eje-titulo--dia" aria-hidden="true">{porDia}</span>
          <PanelPorDia dias={dias} geometria={geometria} x={x} paso={paso} />
          {/* Las fechas van en HTML, como los ejes: dentro del SVG estirado con
           * preserveAspectRatio="none" el texto se ensanchaba con el panel. */}
          <span className="mon-res-eje-x" aria-hidden="true" ref={pista}
            data-qa-geometry-group="territorial-resumen-eje-x" data-qa-geometry-contract="intrinsic">
            {rotulos.map((rotulo) => (
              <span key={dias[rotulo.indice].fecha} className="mon-eje-fecha-html" style={{ left: `${(x(rotulo.indice) / ANCHO) * 100}%` }}>
                {rotulo.dia}
                {rotulo.mes ? <b>{rotulo.mes}</b> : null}
              </span>
            ))}
          </span>
        </div>
      ) : (
        <p className="mon-res-base" data-qa-geometry-empty="legitimo">Sin días con campo en el corte.</p>
      )}
      {dias.length ? (
        <span className="mon-res-leyenda">
          {modelo.meta > 0 ? <span className="is-meta">Meta ({fmt(modelo.meta)})</span> : null}
          <span className="is-dia">{porDia}</span>
          <span className="is-observacion">De ellas, en observación</span>
          {promedio != null ? <span className="is-promedio">Promedio por día ({fmt(promedio)})</span> : null}
        </span>
      ) : null}
    </BloqueDeMonitoreo>
  );
}

function EjeY({ marcas, alto, y, clase }: { marcas: readonly number[]; alto: number; y: (valor: number) => number; clase: string }) {
  return (
    <span className={`mon-res-eje-y ${clase}`} aria-hidden="true" style={{ height: `${alto}px` }}>
      {marcas.map((marca) => (
        <b key={marca} style={{ top: `${y(marca)}px` }}>{fmt(marca)}</b>
      ))}
    </span>
  );
}

function PanelAcumulado({ dias, meta, geometria, x }: { dias: readonly DiaDelRitmo[]; meta: number; geometria: GeometriaDelRitmo; x: (indice: number) => number }) {
  const alto = ALTO_DEL_ACUMULADO;
  const util = alto - MARGEN.arriba;
  const y = (valor: number) => alto - altoEnEscala(valor, geometria.acumulado, util);
  const linea = dias.map((dia, indice) => `${indice ? "L" : "M"}${x(indice).toFixed(1)},${y(dia.acumulado).toFixed(1)}`).join(" ");
  return (
    <>
      <EjeY marcas={geometria.acumulado.marcas} alto={alto} y={y} clase="is-acumulado" />
      <svg className="mon-res-grafico" viewBox={`0 0 ${ANCHO} ${alto}`} preserveAspectRatio="none" aria-hidden="true" style={{ height: `${alto}px` }}>
        {geometria.acumulado.marcas.map((marca) => (
          <line key={marca} className={`mon-res-guia${marca === 0 ? " is-base" : ""}`} x1={MARGEN.izquierda} x2={ANCHO - MARGEN.derecha} y1={y(marca)} y2={y(marca)} />
        ))}
        {meta > 0 ? <line className="mon-res-meta" x1={MARGEN.izquierda} x2={ANCHO - MARGEN.derecha} y1={y(meta)} y2={y(meta)} /> : null}
        <path className="mon-res-linea" d={linea} />
      </svg>
    </>
  );
}

function PanelPorDia({ dias, geometria, x, paso }: { dias: readonly DiaDelRitmo[]; geometria: GeometriaDelRitmo; x: (indice: number) => number; paso: number }) {
  const alto = ALTO_POR_DIA;
  const util = alto - MARGEN.arriba;
  const y = (valor: number) => alto - altoEnEscala(valor, geometria.porDia, util);
  // Tres marcas (0, la mitad y el tope): en 64 px las cinco se montaban.
  const marcas = geometria.porDia.marcas.filter((_, tramo) => tramo % 2 === 0);
  return (
    <>
      <EjeY marcas={marcas} alto={alto} y={y} clase="is-dia" />
      <svg className="mon-res-grafico" viewBox={`0 0 ${ANCHO} ${alto}`} preserveAspectRatio="none" aria-hidden="true" style={{ height: `${alto}px` }}>
        {marcas.map((marca) => (
          <line key={marca} className={`mon-res-guia${marca === 0 ? " is-base" : ""}`} x1={MARGEN.izquierda} x2={ANCHO - MARGEN.derecha} y1={y(marca)} y2={y(marca)} />
        ))}
        {dias.map((dia, indice) => (
          <g key={dia.fecha}>
            <rect className="mon-res-barra" data-cuentan={dia.cuentan} x={x(indice) - paso * 0.3} width={paso * 0.6} y={y(dia.cuentan)} height={alto - y(dia.cuentan)}>
              <title>{`${dia.rotulo}: ${fmt(dia.cuentan)} ${dia.cuentan === 1 ? "cuenta" : "cuentan"}, ${fmt(dia.observacion)} en observación`}</title>
            </rect>
            <rect className="mon-res-barra is-observacion" x={x(indice) - paso * 0.3} width={paso * 0.6} y={y(dia.observacion)} height={alto - y(dia.observacion)} />
          </g>
        ))}
        {geometria.promedio != null && geometria.promedio > 0 ? (
          <line className="mon-res-promedio" x1={MARGEN.izquierda} x2={ANCHO - MARGEN.derecha} y1={y(geometria.promedio)} y2={y(geometria.promedio)} />
        ) : null}
      </svg>
    </>
  );
}

function bajadaDelRitmo(promedio: number | null, diasAlPromedio: number | null): string | undefined {
  if (promedio == null || promedio <= 0) return undefined;
  if (diasAlPromedio == null) return `${fmt(promedio)} por día en promedio`;
  return `${fmt(promedio)} por día en promedio; a ese ritmo faltan ${fmt(diasAlPromedio)} ${diasAlPromedio === 1 ? "día" : "días"} para la meta`;
}

function descripcionDelRitmo(dias: readonly DiaDelRitmo[], modelo: ModeloResumen, promedio: number | null): string {
  const ultimo = dias.at(-1);
  const porDia = promedio == null ? "" : `, ${fmt(promedio)} por día en promedio`;
  return `Ritmo del campo: ${fmt(dias.length)} días, ${fmt(ultimo?.acumulado ?? 0)} encuestas acumuladas para la meta de ${fmt(modelo.meta)}${porDia}.`;
}
