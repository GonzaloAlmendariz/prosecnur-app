import { Termino } from "../../../../../components/Termino";
import { formatoDecimal } from "../../../../../lib/formatoNumero";
import { memo, useMemo, type CSSProperties } from "react";
import { ClipboardList } from "lucide-react";
import { CifraQueCuenta } from "../../../../../components/CifraQueCuenta";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { Skeleton, etiquetaDeCarga } from "../../../../../components/Skeleton";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { fmt, pct } from "../rotulos";
import { construirOcurrencias, escalaDePorDia, motivosDeLaBarra, rotuloCortoDeMotivo, type ModeloOcurrencias } from "./ocurrenciasModel";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import "./ocurrencias.css";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";

/**
 * Control › Ocurrencias (territorial.md §3.9). Arriba la banda con intentos,
 * efectivas declaradas, tasa y no efectivas, y la barra de motivos. Abajo, por
 * distrito (motivos por cada 100 intentos) y por día, y la tasa de efectividad
 * por UMP. Las efectivas de los partes son declaradas: no son las que cuentan.
 */
function OcurrenciasTabImpl({ reports }: { reports: MonitoreoTerritorialDashboard | null }) {
  const modelo = useMemo(() => construirOcurrencias(reports), [reports]);

  if (!modelo.conPartes) {
    return (
      <section className="mon-ocu mon-ocu--vacio" data-audit-ready="vacio:sin-partes" aria-label="Ocurrencias">
        <div className="mon-ocu-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<ClipboardList size={18} />}
            titulo="Sin partes de ocurrencias"
            descripcion={<span title="Los partes llegan del formulario de ocurrencias de campo">"Actualizar" trae los partes nuevos</span>}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className="mon-ocu"
      aria-label="Ocurrencias"
      data-audit-ready="monitoreo-territorial-control-ocurrencias"
      data-qa-geometry-group="territorial-ocurrencias"
      data-qa-geometry-contract="intrinsic"
    >
      <Banda modelo={modelo} />
      <div className="mon-ocu-cuerpo">
        <PorDistrito modelo={modelo} />
        <div className="mon-ocu-derecha" data-qa-geometry-group="territorial-ocurrencias-derecha" data-qa-geometry-contract="intrinsic">
          <PorDia modelo={modelo} />
          <TasaPorUmp modelo={modelo} />
        </div>
      </div>
    </section>
  );
}

function Banda({ modelo }: { modelo: ModeloOcurrencias }) {
  const barra = motivosDeLaBarra(modelo.motivos);
  return (
    <section className="mon-ocu-panel mon-ocu-banda" aria-label="Lo que declaran los partes" data-qa-geometry-member="banda">
      <header className="mon-ocu-cabecera"><RotuloDePestana /></header>
      <dl className="mon-ocu-cifras" data-qa-geometry-group="territorial-ocurrencias-cifras" data-qa-geometry-contract="equal">
        <div><dt>Intentos</dt><dd><CifraQueCuenta valor={modelo.intentos} formato={fmt} /></dd></div>
        <div><dt>Logradas según campo</dt><dd><CifraQueCuenta valor={modelo.efectivas} formato={fmt} /></dd></div>
        <div><dt>Tasa</dt><dd><CifraQueCuenta valor={modelo.tasa} /></dd></div>
        <div><dt><Termino>No efectivas</Termino></dt><dd><CifraQueCuenta valor={modelo.noEfectivas} formato={fmt} /></dd></div>
      </dl>
      <div className="mon-ocu-motivos">
        {/* Un solo gráfico, no una colección: cada tramo lleva su propio color. */}
        <span className="mon-ocu-barra" data-entra="llena" role="img" aria-label={barra.map((motivo) => `${motivo.rotulo}: ${fmt(motivo.total)}`).join(", ")}>
          {barra.map((motivo, indice) => (
            <i key={motivo.clave} className={`is-${indice}`} style={{ flexGrow: motivo.total }} title={`${motivo.rotulo}: ${fmt(motivo.total)}`} />
          ))}
        </span>
        <span className="mon-ocu-leyenda">
          {barra.map((motivo, indice) => (
            <span key={motivo.clave} className={`is-${indice}`} title={`${motivo.rotulo}: ${fmt(motivo.total)}`}>{rotuloCortoDeMotivo(motivo.rotulo)} {fmt(motivo.total)}</span>
          ))}
        </span>
      </div>
      <p className="mon-ocu-base" title="Efectivas que declara el parte, no las de la plataforma">{fmt(modelo.partes)} {modelo.partes === 1 ? "parte" : "partes"} en {fmt(modelo.umpsConParte)} UMP</p>
    </section>
  );
}

function PorDistrito({ modelo }: { modelo: ModeloOcurrencias }) {
  const maximo = Math.max(1, ...modelo.distritos.flatMap((fila) => fila.porCien));
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-ocu-panel mon-ocu-distritos"
      aria-labelledby="mon-ocu-distritos"
      data-qa-geometry-member="distritos"
      titulo="Por distrito"
      tituloId="mon-ocu-distritos"
      bajada="Motivos por cada 100 intentos"
    >
      <div className="mon-ocu-tabla-marco" data-entra="aparece" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Ocurrencias por distrito, con desplazamiento">
        <table className="mon-ocu-tabla">
          <thead>
            <tr>
              <th scope="col">Distrito</th>
              <th scope="col" className="is-num">Intentos</th>
              <th scope="col" className="is-num">UMP con parte</th>
              <th scope="col" className="is-num">Logradas según campo</th>
              {modelo.columnas.map((columna) => {
                const tono = Math.max(0, modelo.motivos.findIndex((motivo) => motivo.clave === columna.clave)) % 6;
                return (
                  <th key={columna.clave} scope="col" className="is-num is-motivo" title={`${columna.rotulo}, por cada 100 intentos`}>
                    <span className={`mon-ocu-motivo is-${tono}`}>{rotuloCortoDeMotivo(columna.rotulo)}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {modelo.distritos.map((fila) => (
              <tr key={fila.distrito}>
                <th scope="row">{fila.distrito}</th>
                <td className="is-num">{fmt(fila.intentos)}</td>
                <td className="is-num">{fmt(fila.partes)}</td>
                <td className="is-num">{fmt(fila.efectivas)}</td>
                {fila.porCien.map((valor, indice) => (
                  <td key={modelo.columnas[indice]?.clave ?? indice} className="is-num is-calor" style={{ background: `color-mix(in srgb, var(--pulso-warn-accent) ${Math.round((valor / maximo) * 45)}%, var(--pulso-surface))` }}>
                    {formatoDecimal(valor, 1)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BloqueDeMonitoreo>
  );
}

function PorDia({ modelo }: { modelo: ModeloOcurrencias }) {
  const { tope: maximo, marcas } = escalaDePorDia(Math.max(0, ...modelo.dias.map((dia) => dia.intentos)));
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-ocu-panel mon-ocu-dias-panel"
      aria-labelledby="mon-ocu-dias"
      data-qa-geometry-member="dias"
      titulo="Por día"
      tituloId="mon-ocu-dias"
    >
      <div className="mon-ocu-grafico">
      <span className="mon-ocu-eje-titulo" aria-hidden="true">Intentos por día</span>
      <span className="mon-ocu-eje" aria-hidden="true">
        {[...marcas].reverse().map((marca) => <b key={marca}>{fmt(marca)}</b>)}
      </span>
      <ol className="mon-ocu-dias" aria-label="Intentos y efectivas declaradas por día">
        {modelo.dias.map((dia, indice) => (
          <li key={dia.rotulo} style={{ "--i": indice } as CSSProperties} title={`${dia.rotulo}: ${fmt(dia.intentos)} intentos, ${fmt(dia.efectivas)} efectivas declaradas`}>
            <span className="mon-ocu-columna" aria-hidden="true">
              <i className="is-intentos" style={{ height: `${(dia.intentos / maximo) * 100}%` }} />
              <i className="is-efectivas" style={{ height: `${(dia.efectivas / maximo) * 100}%` }} />
            </span>
            <small>{dia.conRotulo ? <><b>{dia.dia}</b><span>{dia.mes}</span></> : null}</small>
          </li>
        ))}
      </ol>
      </div>
      <span className="mon-ocu-leyenda">
        <span className="is-intentos">Intentos</span>
        <span className="is-efectivas">Logradas según campo</span>
      </span>
    </BloqueDeMonitoreo>
  );
}

function TasaPorUmp({ modelo }: { modelo: ModeloOcurrencias }) {
  const maximo = Math.max(1, ...modelo.tasas.map((tramo) => tramo.umps));
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-ocu-panel"
      aria-labelledby="mon-ocu-tasa"
      data-qa-geometry-member="tasa"
      titulo="UMP por tasa de efectividad"
      tituloId="mon-ocu-tasa"
      bajada={<>{modelo.medianaDeTasa == null ? "Sin mediana" : `Mediana ${pct(modelo.medianaDeTasa)}`}</>}
    >
      <ol className="mon-ocu-tramos">
        {modelo.tasas.map((tramo, indice) => (
          <li key={tramo.rotulo}>
            <span>{tramo.rotulo}</span>
            <span className="mon-ocu-tramo-barra" aria-hidden="true">
              <i data-entra="llena" style={{ width: `${(tramo.umps / maximo) * 100}%`, "--i": indice } as CSSProperties} />
            </span>
            <b>{fmt(tramo.umps)}</b>
          </li>
        ))}
      </ol>
    </BloqueDeMonitoreo>
  );
}

export const OcurrenciasTab = memo(OcurrenciasTabImpl);

const CIFRAS_DE_LA_BANDA = ["Intentos", "Logradas según campo", "Tasa", "No efectivas"];
const TRAMOS_DE_TASA = construirOcurrencias(null).tasas.map((tramo) => tramo.rotulo);

/**
 * La espera de Control › Ocurrencias (M12): los mismos marcos, títulos y
 * rótulos de la vista, con las cifras, la barra de motivos, las filas y el
 * gráfico como piezas del kit del alto de lo que llega. Al montar la vista
 * nada se mueve: cambian las piezas por sus datos. Sin `data-audit-ready`
 * (la marca es de la vista con datos, `Skeleton.tsx`).
 */
export function EsqueletoDeOcurrencias() {
  return (
    <section className="mon-ocu mon-ocu--esqueleto" aria-label="Ocurrencias" aria-busy="true" data-esqueleto="ocurrencias">
      <span className="pulso-sr-only" role="status">{etiquetaDeCarga("las ocurrencias")}</span>
      <section className="mon-ocu-panel mon-ocu-banda" aria-label="Lo que declaran los partes">
        <header className="mon-ocu-cabecera"><RotuloDePestana /></header>
        <dl className="mon-ocu-cifras">
          {CIFRAS_DE_LA_BANDA.map((rotulo) => (
            <div key={rotulo}><dt>{rotulo}</dt><dd><Skeleton forma="texto" ancho="5ch" alto="1lh" /></dd></div>
          ))}
        </dl>
        <div className="mon-ocu-motivos">
          <Skeleton forma="texto" alto={12} className="pulso-skeleton--pastilla" />
          <span className="mon-ocu-leyenda"><Skeleton forma="texto" ancho="min(100%, 520px)" alto="1lh" /></span>
        </div>
        <p className="mon-ocu-base"><Skeleton forma="texto" ancho="16ch" alto="1lh" /></p>
      </section>
      <div className="mon-ocu-cuerpo">
        <BloqueDeMonitoreo marco="kit" className="mon-ocu-panel mon-ocu-distritos" titulo="Por distrito" bajada="Motivos por cada 100 intentos">
          <div className="mon-ocu-tabla-marco mon-ocu-esqueleto-filas">
            {Array.from({ length: 8 }, (_, indice) => <Skeleton key={indice} forma="fila" />)}
          </div>
        </BloqueDeMonitoreo>
        <div className="mon-ocu-derecha">
          <BloqueDeMonitoreo marco="kit" className="mon-ocu-panel mon-ocu-dias-panel" titulo="Por día">
            <Skeleton forma="grafico" alto={140} />
            <span className="mon-ocu-leyenda"><Skeleton forma="texto" ancho="22ch" alto="1lh" /></span>
          </BloqueDeMonitoreo>
          <BloqueDeMonitoreo marco="kit" className="mon-ocu-panel" titulo="UMP por tasa de efectividad">
            <ol className="mon-ocu-tramos">
              {TRAMOS_DE_TASA.map((rotulo) => (
                <li key={rotulo}>
                  <span>{rotulo}</span>
                  <Skeleton forma="texto" alto={8} />
                  <Skeleton forma="texto" ancho="3ch" alto="1lh" />
                </li>
              ))}
            </ol>
          </BloqueDeMonitoreo>
        </div>
      </div>
    </section>
  );
}
