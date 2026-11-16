import { useMemo, type ReactNode } from "react";
import type { HojasRutaTerritory } from "../../../../api/hojasRuta";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { LoadingBlock } from "../../../../components/States";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Grid3x3 } from "../../../../vendor/lucide-react";
import type { PiezaManzana } from "../lienzo/piezas";
import type { CapaDentro } from "./capaDentro";
import { NOMBRE_NSE } from "./capaDistritos";
import { pct, repartoNse } from "./DistritoAtlasTarjeta";
import { FilaFoco, Pista } from "./FilaFoco";
import {
  filasPorZona,
  manzanasConMasViviendas,
  manzanasPorNse,
  resumenManzanas,
  resumenViviendas,
  rotuloManzana,
  tramosViviendas,
  areaM2,
  mediana,
  nsePredominante,
  rotuloZona,
  tramosTamano,
  type FilaZona,
} from "./resumenDistrito";
import { tonosDeZonas } from "./zonasDistrito";
import "./panelCapa.css";

// Nombres literales: el contrato de tokens no lee nombres armados.
const NSE_TOKEN = ["--pulso-nse-1", "--pulso-nse-2", "--pulso-nse-3", "--pulso-nse-4", "--pulso-nse-5"] as const;
const VIV_TOKEN = ["--pulso-surface", "--pulso-mapa-viv-1", "--pulso-mapa-viv-2", "--pulso-mapa-viv-3", "--pulso-mapa-viv-4", "--pulso-mapa-viv-5", "--pulso-mapa-viv-6"] as const;
const MANZANAS_TOP = 6;
const TONO_TOKEN = ["--pulso-mapa-tono-0", "--pulso-mapa-tono-1", "--pulso-mapa-tono-2", "--pulso-mapa-tono-3", "--pulso-mapa-tono-4", "--pulso-mapa-tono-5", "--pulso-mapa-tono-6", "--pulso-mapa-tono-7"] as const;

/** El código de la zona con la muestra del tono de su borde en el mapa. */
function CodigoZona({ zona, tonos }: { zona: FilaZona; tonos: ReadonlyMap<string, number> }) {
  const t = tonos.get(zona.codigo);
  if (t === undefined) return <b>{zona.rotulo}</b>;
  return (
    <span className="hr-pcapa-zona">
      <i style={{ borderColor: `var(${TONO_TOKEN[t % TONO_TOKEN.length]})` }} aria-hidden="true" />
      <b>{zona.rotulo}</b>
    </span>
  );
}

const conteo = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;
const porciento = (v: number) => `${Math.round(v * 100)} %`;

type Props = {
  capa: Exclude<CapaDentro, "calles">;
  territorio: HojasRutaTerritory;
  /** null mientras cargan las manzanas del distrito. */
  manzanas: readonly PiezaManzana[] | null;
  error: string | null;
};

/**
 * El cuerpo del panel del distrito para las capas Manzanas, Viviendas y NSE (la de Calles es `ViasPrincipales`). Cada
 * bloque nombra su base: las manzanas dibujadas en el mapa no son las del registro del distrito que da la cabecera.
 */
export function PanelDistritoCapa({ capa, territorio, manzanas, error }: Props) {
  const zonas = useMemo(() => (manzanas ? filasPorZona(manzanas) : []), [manzanas]);
  const tonos = useMemo(() => tonosDeZonas(manzanas ?? []), [manzanas]);
  if (!manzanas) {
    return error ? <EstadoVacio icono={<Grid3x3 size={16} />} titulo="Sin manzanas" descripcion={error} /> : <LoadingBlock variant="inline" label="Cargando las manzanas del distrito" />;
  }
  if (!manzanas.length) {
    return <EstadoVacio icono={<Grid3x3 size={16} />} titulo="Sin manzanas en el mapa" descripcion="La cartografía de este distrito no trae manzanas." />;
  }
  // El color de cada zona sólo aparece en la capa Zonas; en las demás la zona es un dato más (ítem 8).
  const neutros = new Map<string, number>();
  if (capa === "zonas") return <PanelZonas manzanas={manzanas} zonas={zonas} tonos={tonos} />;
  if (capa === "manzanas") return <PanelManzanas manzanas={manzanas} />;
  if (capa === "viviendas") return <PanelViviendas manzanas={manzanas} zonas={zonas} tonos={neutros} />;
  return <PanelNse manzanas={manzanas} zonas={zonas} territorio={territorio} tonos={neutros} />;
}

function Cifras({ items }: { items: [ReactNode, string][] }) {
  return (
    <dl className="hr-pcapa-cifras" data-qa-geometry-group="hojas-ruta/cifras-capa" data-qa-geometry-contract="equal">
      {items.map(([valor, rotulo]) => (
        <div key={rotulo}><dd>{valor}</dd><dt>{rotulo}</dt></div>
      ))}
    </dl>
  );
}

function Bloque({ titulo, base, crece = false, children }: { titulo: string; base?: string; crece?: boolean; children: ReactNode }) {
  return (
    <section className="hr-pcapa-bloque" data-crece={crece || undefined}>
      <h3>{titulo}{base ? <span>{base}</span> : null}</h3>
      {children}
    </section>
  );
}

function TituloCapa({ titulo, base }: { titulo: string; base?: string }) {
  return (
    <div className="hr-pcapa-titulo">
      <h2>{titulo}</h2>
      {base ? <span>{base}</span> : null}
    </div>
  );
}

/** Definición de "zona censal" la primera vez que aparece en cada capa (el término no es del lenguaje común). */
const DEFINICION_ZONA = "Zona censal: grupo de manzanas con el que el INEI organiza el censo.";

function PanelZonas({ manzanas, zonas, tonos }: { manzanas: readonly PiezaManzana[]; zonas: FilaZona[]; tonos: ReadonlyMap<string, number> }) {
  const max = Math.max(0, ...zonas.map((z) => z.viviendas));
  const medianaMz = mediana(zonas.map((z) => z.manzanas));
  const medianaViv = mediana(zonas.map((z) => z.viviendas));
  const columnas = "72px minmax(0, 1fr) 44px 56px";
  return (
    <div className="hr-pcapa">
      <TituloCapa titulo="Zonas censales" base="cartografía INEI 2017" />
      <p className="hr-pcapa-nota">{DEFINICION_ZONA}</p>
      <Cifras items={[
        [formatoConteo(zonas.length), zonas.length === 1 ? "zona en el distrito" : "zonas en el distrito"],
        [medianaMz !== null ? formatoConteo(Math.round(medianaMz)) : "Sin dato", "manzanas en la zona mediana"],
        [medianaViv !== null ? formatoConteo(Math.round(medianaViv)) : "Sin dato", "viviendas en la zona mediana"],
      ]} />
      <Bloque titulo="Cada zona" base={`en las ${formatoConteo(manzanas.length)} manzanas del mapa`} crece>
        <div className="hr-pcapa-cabtabla" style={{ gridTemplateColumns: columnas }} aria-hidden="true"><span>Zona</span><span>Viviendas</span><span>Mz.</span><span>NSE</span></div>
        <ul className="hr-pcapa-filas" data-qa-geometry-group="hojas-ruta/zonas" data-qa-geometry-contract="equal">
          {zonas.map((z) => {
            const nse = nsePredominante(z);
            return (
              <FilaFoco key={z.codigo} foco={{ tipo: "zona", codigo: z.codigo }} titulo={`Zona ${z.rotulo}: encuadrar en el mapa`} columnas={columnas}>
                <CodigoZona zona={z} tonos={tonos} />
                <span className="hr-pcapa-con-pista hr-pcapa-con-pista--ancha"><Pista valor={z.viviendas} maximo={max} color="var(--pulso-mapa-viv-3)" /><span className="hr-pcapa-num"><b>{formatoConteo(z.viviendas)}</b></span></span>
                <span className="hr-pcapa-num">{z.manzanas}</span>
                <span className="hr-pcapa-num" title={nse ? `NSE que predomina entre sus viviendas: ${NOMBRE_NSE[nse]}` : "Sin NSE"}>{nse ? <i className="hr-pcapa-muestra hr-pcapa-muestra--fin" style={{ background: `var(${NSE_TOKEN[nse - 1]})` }} /> : "Sin dato"}</span>
              </FilaFoco>
            );
          })}
        </ul>
      </Bloque>
      <p className="hr-pcapa-pie">NSE: el que predomina entre las viviendas de la zona. Pasa el puntero por una zona para verla; el clic la encuadra.</p>
    </div>
  );
}

function PanelManzanas({ manzanas }: { manzanas: readonly PiezaManzana[] }) {
  const r = resumenManzanas(manzanas);
  const tramos = tramosTamano(manzanas);
  const max = Math.max(0, ...tramos.map((t) => t.manzanas));
  const grandes = [...manzanas].map((m) => ({ m, area: areaM2(m.anillos) })).sort((a, b) => b.area - a.area || a.m.id.localeCompare(b.m.id)).slice(0, MANZANAS_TOP);
  const colTramo = "minmax(0, 1.3fr) minmax(0, 1fr) 40px 52px";
  return (
    <div className="hr-pcapa">
      <TituloCapa titulo="Manzanas del mapa" base="cartografía INEI 2017" />
      <Cifras items={[
        [formatoConteo(r.manzanas), "manzanas en el mapa"],
        [`${formatoConteo(r.sinViviendas)} (${porciento(r.sinViviendas / r.manzanas)})`, "sin viviendas"],
        [r.areaMediana !== null ? `${formatoConteo(Math.round(r.areaMediana))} m²` : "Sin dato", "tamaño de la manzana mediana"],
      ]} />
      <Bloque titulo="Por tamaño" base="manzanas, viviendas">
        <ul className="hr-pcapa-filas" data-qa-geometry-group="hojas-ruta/tamano-manzanas" data-qa-geometry-contract="equal">
          {tramos.map((t) => (
            <FilaFoco key={t.tramo} foco={{ tipo: "tamano", tramo: t.tramo }} titulo={`${t.rotulo}: resaltar sus manzanas`} columnas={colTramo}>
              <span className="hr-pcapa-rotulo">{t.rotulo}</span>
              <Pista valor={t.manzanas} maximo={max} color="var(--pulso-module-routes)" />
              <span className="hr-pcapa-num"><b>{formatoConteo(t.manzanas)}</b></span>
              <span className="hr-pcapa-num">{formatoConteo(t.viviendas)}</span>
            </FilaFoco>
          ))}
        </ul>
      </Bloque>
      <Bloque titulo="Manzanas más grandes" base="m²" crece>
        <ul className="hr-pcapa-filas">
          {grandes.map(({ m, area }) => (
            <FilaFoco key={m.id} foco={{ tipo: "manzana", id: m.id }} titulo={`Manzana ${rotuloManzana(m.id, m.zona)}: encuadrar en el mapa`} columnas="minmax(0, 1fr) 64px">
              <span className="hr-pcapa-dos">
                <span>Manzana <b>{rotuloManzana(m.id, m.zona)}</b></span>
                <small>Zona {rotuloZona(m.zona)}, {conteo(m.viviendas, "vivienda", "viviendas")}</small>
              </span>
              <span className="hr-pcapa-num"><b>{formatoConteo(Math.round(area))}</b></span>
            </FilaFoco>
          ))}
        </ul>
      </Bloque>
      <p className="hr-pcapa-pie">Pasa el puntero por un tamaño para ver sus manzanas en el mapa; el clic las encuadra.</p>
    </div>
  );
}

function PanelViviendas({ manzanas, zonas, tonos }: { manzanas: readonly PiezaManzana[]; zonas: FilaZona[]; tonos: ReadonlyMap<string, number> }) {
  const r = resumenViviendas(manzanas);
  const tramos = tramosViviendas(manzanas);
  const top = manzanasConMasViviendas(manzanas, MANZANAS_TOP);
  const maxTramo = Math.max(0, ...tramos.map((t) => t.manzanas));
  const maxZona = Math.max(0, ...zonas.map((z) => z.viviendas));
  const colTramo = "12px 88px minmax(0, 1fr) 40px 56px";
  const colZona = "72px minmax(0, 1fr) 56px";
  return (
    <div className="hr-pcapa">
      <TituloCapa titulo="Viviendas por manzana" base={`en las ${formatoConteo(manzanas.length)} manzanas del mapa`} />
      <Cifras items={[
        [formatoConteo(r.viviendas), "viviendas en el mapa"],
        [r.mediana !== null ? formatoConteo(Math.round(r.mediana)) : "Sin dato", "viviendas en la manzana mediana"],
        [r.mitadPct !== null ? `${formatoConteo(r.mitadEn)} (${porciento(r.mitadPct)})` : "Sin dato", "manzanas juntan la mitad de las viviendas"],
      ]} />
      <Bloque titulo="Manzanas por tramo de la escala" base="manzanas, viviendas">
        <ul className="hr-pcapa-filas" data-qa-geometry-group="hojas-ruta/tramos-viviendas" data-qa-geometry-contract="equal">
          {tramos.map((t) => (
            <FilaFoco key={t.nivel} foco={{ tipo: "tramo", nivel: t.nivel }} titulo={`${t.rotulo}: resaltar sus manzanas`} columnas={colTramo}>
              <i className="hr-pcapa-muestra" style={{ background: `var(${VIV_TOKEN[t.nivel]})` }} aria-hidden="true" />
              <span>{t.rotulo}</span>
              <Pista valor={t.manzanas} maximo={maxTramo} color={`var(${VIV_TOKEN[Math.max(1, t.nivel)]})`} />
              <span className="hr-pcapa-num"><b>{formatoConteo(t.manzanas)}</b></span>
              <span className="hr-pcapa-num">{formatoConteo(t.viviendas)}</span>
            </FilaFoco>
          ))}
        </ul>
      </Bloque>
      <Bloque titulo="Viviendas por zona censal" base={conteo(zonas.length, "zona", "zonas")}>
        <p className="hr-pcapa-nota">{DEFINICION_ZONA}</p>
        <ul className="hr-pcapa-filas" data-qa-geometry-group="hojas-ruta/zonas-viviendas" data-qa-geometry-contract="equal">
          {zonas.map((z) => (
            <FilaFoco key={z.codigo} foco={{ tipo: "zona", codigo: z.codigo }} titulo={`Zona ${z.rotulo}: encuadrar en el mapa`} columnas={colZona}>
              <CodigoZona zona={z} tonos={tonos} />
              <Pista valor={z.viviendas} maximo={maxZona} color="var(--pulso-mapa-viv-4)" />
              <span className="hr-pcapa-num">{formatoConteo(z.viviendas)}</span>
            </FilaFoco>
          ))}
        </ul>
      </Bloque>
      <Bloque titulo="Manzanas con más viviendas" crece>
        <ul className="hr-pcapa-filas">
          {top.map((m) => (
            <FilaFoco key={m.id} foco={{ tipo: "manzana", id: m.id }} titulo={`Manzana ${rotuloManzana(m.id, m.zona)}: encuadrar en el mapa`} columnas="minmax(0, 1fr) 48px">
              <span className="hr-pcapa-dos">
                <span>Manzana <b>{rotuloManzana(m.id, m.zona)}</b></span>
                <small>Zona {zonas.find((z) => z.codigo === m.zona.trim())?.rotulo ?? m.zona}{m.nse >= 1 && m.nse <= 5 ? `, NSE ${NOMBRE_NSE[m.nse].toLowerCase()}` : ""}</small>
              </span>
              <span className="hr-pcapa-num"><b>{formatoConteo(m.viviendas)}</b></span>
            </FilaFoco>
          ))}
        </ul>
      </Bloque>
      <p className="hr-pcapa-pie">Fuente: cartografía y viviendas del Censo 2017 (INEI).</p>
    </div>
  );
}

function PanelNse({ manzanas, zonas, territorio, tonos }: { manzanas: readonly PiezaManzana[]; zonas: FilaZona[]; territorio: HojasRutaTerritory; tonos: ReadonlyMap<string, number> }) {
  const reparto = repartoNse(territorio);
  const porNse = manzanasPorNse(manzanas);
  const conNse = porNse.some((n) => n.manzanas > 0);
  const maxZona = Math.max(0, ...zonas.map((z) => z.viviendasNse.reduce((a, v) => a + v, 0)));
  return (
    <div className="hr-pcapa">
      <TituloCapa titulo="Nivel socioeconómico" />
      <Bloque titulo="Hogares del distrito por NSE" base="registro del distrito">
        {reparto ? (
          <>
            <div className="hr-pcapa-barra" role="img" aria-label={reparto.map((v, i) => `${NOMBRE_NSE[i + 1]} ${pct(v)}`).join(", ")}>
              {reparto.map((v, i) => (v > 0 ? <i key={i} style={{ flexGrow: v, background: `var(${NSE_TOKEN[i]})` }} /> : null))}
            </div>
            <ul className="hr-pcapa-ley">
              {reparto.map((v, i) => (
                <li key={i}><i style={{ background: `var(${NSE_TOKEN[i]})` }} aria-hidden="true" />{NOMBRE_NSE[i + 1]}<b>{pct(v)}</b></li>
              ))}
            </ul>
          </>
        ) : <p className="hr-pcapa-nota">El registro no trae el NSE de los hogares de este distrito.</p>}
      </Bloque>
      <Bloque titulo="Manzanas del mapa por su NSE" base="manzanas, viviendas">
        {conNse ? (
          <ul className="hr-pcapa-ley">
            {porNse.map((n, i) => (
              <li key={n.nse}><i style={{ background: `var(${NSE_TOKEN[i]})` }} aria-hidden="true" />{NOMBRE_NSE[n.nse]}<b>{formatoConteo(n.manzanas)}</b><em>{formatoConteo(n.viviendas)}</em></li>
            ))}
          </ul>
        ) : <p className="hr-pcapa-nota">Las manzanas de este distrito no traen NSE asignado.</p>}
      </Bloque>
      {conNse ? (
        <Bloque titulo="Viviendas por NSE en cada zona censal" base={conteo(zonas.length, "zona", "zonas")} crece>
          <p className="hr-pcapa-nota">{DEFINICION_ZONA}</p>
          <ul className="hr-pcapa-filas" data-qa-geometry-group="hojas-ruta/zonas-nse" data-qa-geometry-contract="equal">
            {zonas.map((z) => {
              const total = z.viviendasNse.reduce((a, v) => a + v, 0);
              return (
                <FilaFoco key={z.codigo} foco={{ tipo: "zona", codigo: z.codigo }} titulo={`Zona ${z.rotulo}: ${z.viviendasNse.map((v, i) => (v ? `${NOMBRE_NSE[i + 1]} ${formatoConteo(v)}` : "")).filter(Boolean).join(", ")}`} columnas="72px minmax(0, 1fr) 56px">
                  <CodigoZona zona={z} tonos={tonos} />
                  <span className="hr-pcapa-apilada" aria-hidden="true" style={{ width: `${maxZona > 0 ? Math.max(8, (total / maxZona) * 100) : 0}%` }}>
                    {z.viviendasNse.map((v, i) => (v > 0 ? <i key={i} style={{ flexGrow: v, background: `var(${NSE_TOKEN[i]})` }} /> : null))}
                  </span>
                  <span className="hr-pcapa-num">{formatoConteo(total)}</span>
                </FilaFoco>
              );
            })}
          </ul>
        </Bloque>
      ) : null}
      <p className="hr-pcapa-pie">Hogares: registro del distrito. Manzanas y zonas: NSE asignado a cada manzana en la cartografía.</p>
    </div>
  );
}
