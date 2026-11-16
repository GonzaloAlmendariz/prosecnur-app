import { useMemo } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Grid3x3, X } from "../../../../vendor/lucide-react";
import { InspectorCabecera } from "../InspectorCabecera";
import type { PiezaManzana, PiezaVia } from "../lienzo/piezas";
import { nombreDistrito } from "../nombres";
import { useLienzoHojasRuta } from "../store";
import { NOMBRE_NSE } from "../territorio/capaDistritos";
import { areaM2, filasPorZona, mediana, nsePredominante, rotuloManzana, rotuloZona } from "../territorio/resumenDistrito";
import { MiniMapaZona } from "./MiniMapaZona";
import { callesCercanas } from "./MapaManzana";
import "../territorio/panelCapa.css";
import "./fichaManzana.css";

/**
 * Ficha de cualquier manzana del marco (paridad §7 del checklist del revamp: la página clásica abría la ficha de
 * cualquier manzana; el lienzo sólo la de las titulares). Un clic en Manzanas, o en Selección fuera de una titular, la
 * abre. Ocupa todo el alto del inspector (checklist-panel-distrito-por-capa-2026-11-15, ítem 12): su lugar en la zona
 * censal en un mapa propio, sus cifras comparadas con la manzana mediana de la zona, su papel en la muestra y la tira
 * de viviendas de la zona, donde cada barra abre la ficha de esa manzana.
 */
type Props = {
  manzana: PiezaManzana;
  /** Nombre del distrito tal como lo da el marco (la pieza sólo trae el ubigeo). */
  distrito: string;
  /** Las manzanas de su distrito en el mapa, para ubicarla dentro de su zona; vacío si no llegaron. */
  vecinas: readonly PiezaManzana[];
  /** Las calles de su distrito, para nombrar las que la rodean; vacío si el distrito no trae calles. */
  vias?: readonly PiezaVia[];
  /** "titular" o "reemplazo" con su UMP, o null si no salió en la muestra. */
  enMuestra: { rol: "titular" | "reemplazo"; ump: string } | null;
  /** Mínimo de viviendas del marco elegible declarado; null si no hay. */
  minimo: number | null;
  onCerrar: () => void;
};

// Nombres literales: el contrato de tokens no lee nombres armados.
const NSE_TOKEN = ["--pulso-nse-0", "--pulso-nse-1", "--pulso-nse-2", "--pulso-nse-3", "--pulso-nse-4", "--pulso-nse-5"] as const;
/** Más manzanas que esto en la zona: la tira se vuelve ilegible y no se dibuja. */
const MAX_BARRAS = 160;

const veces = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

function frenteAMediana(v: number, med: number | null): string | null {
  if (med === null) return null;
  const d = Math.round(v - med);
  if (d === 0) return "igual que la mediana de su zona";
  return `${veces(Math.abs(d), "vivienda", "viviendas")} ${d > 0 ? "más" : "menos"} que la mediana de su zona`;
}

export function FichaManzana({ manzana, distrito, vecinas, vias = [], enMuestra, minimo, onCerrar }: Props) {
  const { setManzanaEnfocada } = useLienzoHojasRuta();
  const nseNombre = manzana.nse >= 1 && manzana.nse <= 5 ? NOMBRE_NSE[manzana.nse] : "Sin dato";
  const fuera = minimo !== null && manzana.viviendas < minimo;
  const area = areaM2(manzana.anillos);
  const zona = manzana.zona.trim();
  const deLaZona = useMemo(() => vecinas.filter((m) => m.zona.trim() === zona), [vecinas, zona]);
  const filaZona = useMemo(() => filasPorZona(deLaZona)[0] ?? null, [deLaZona]);
  const ordenadas = useMemo(() => [...deLaZona].sort((a, b) => b.viviendas - a.viviendas || a.id.localeCompare(b.id)), [deLaZona]);
  const indice = ordenadas.findIndex((m) => m.id === manzana.id);
  const medianaZona = mediana(deLaZona.map((m) => m.viviendas));
  const densidad = area > 0 ? manzana.viviendas / (area / 10000) : null;
  const densidadZona = mediana(deLaZona.map((m) => { const a = areaM2(m.anillos); return a > 0 ? m.viviendas / (a / 10000) : 0; }));
  const nseZona = filaZona ? nsePredominante(filaZona) : null;
  const maxViv = ordenadas[0]?.viviendas ?? 0;
  const nombre = distrito ? nombreDistrito(distrito) : manzana.ubigeo;
  const conZona = Boolean(filaZona) && deLaZona.length > 1;
  // Las calles que la rodean, medidas desde su borde (loop de pulido, L13): en campo la manzana se ubica por sus calles.
  const cercanas = useMemo(() => {
    const [x0, y0, x1, y1] = manzana.caja;
    const cerca = vias.filter((v) => v.caja[2] >= x0 - 300 && v.caja[0] <= x1 + 300 && v.caja[3] >= y0 - 300 && v.caja[1] <= y1 + 300);
    return callesCercanas(manzana.anillos, cerca);
  }, [manzana, vias]);
  // Raíz cuadrada: una manzana enorme (un condominio de 1,500 viviendas) aplastaba a todas las demás contra el eje.
  const pct = (v: number) => (maxViv > 0 ? Math.sqrt(Math.max(0, v) / maxViv) * 100 : 0);
  const estaALaIzquierda = indice >= 0 && indice < ordenadas.length / 2;

  return (
    <>
      <InspectorCabecera
        icono={Grid3x3}
        sobre={`${nombre}, zona ${rotuloZona(zona)}`}
        titulo={`Manzana ${rotuloManzana(manzana.id, zona)}`}
        derecha={<PulsoButton variant="icon" size="sm" aria-label="Cerrar la ficha" onClick={onCerrar}><X size={14} /></PulsoButton>}
      />
      <div className="hr-mapa-ins-cuerpo">
        <div className="hr-pcapa hr-ficha">
          {conZona ? <MiniMapaZona manzana={manzana} deLaZona={deLaZona} vecinas={vecinas} zona={zona} /> : null}
          {cercanas.length ? (
            <div className="hr-mapa-manzana">
              <figcaption>
                <span>Calles cercanas</span>
                <ul>
                  {cercanas.map((c) => (
                    <li key={c.nombre}><i className="hr-via-muestra" data-rango={c.rango} aria-hidden="true" />{c.nombre}<small>{c.metros < 15 ? "en su borde" : `a ${Math.round(c.metros)} m`}</small></li>
                  ))}
                </ul>
              </figcaption>
            </div>
          ) : null}

          <dl className="hr-ficha-cifras" data-qa-geometry-group="hojas-ruta/cifras-manzana" data-qa-geometry-contract="equal">
            <div>
              <dt>Viviendas</dt>
              <dd data-tono={manzana.viviendas === 0 ? "error" : undefined}>{formatoConteo(manzana.viviendas)}</dd>
              {conZona ? <small>{frenteAMediana(manzana.viviendas, medianaZona)}</small> : null}
            </div>
            <div>
              <dt>Densidad</dt>
              <dd>{densidad !== null ? `${formatoConteo(Math.round(densidad))}` : "Sin dato"}<span> viv/ha</span></dd>
              {conZona && densidadZona !== null ? <small>{formatoConteo(Math.round(densidadZona))} en la manzana mediana de su zona</small> : null}
            </div>
            <div>
              <dt>NSE</dt>
              <dd><i className="hr-ficha-nse" style={{ background: `var(${NSE_TOKEN[Math.max(0, Math.min(5, manzana.nse))]})` }} aria-hidden="true" />{nseNombre}</dd>
              {conZona && nseZona ? <small>{nseZona === manzana.nse ? "el que predomina en su zona" : `en su zona predomina ${NOMBRE_NSE[nseZona].toLowerCase()}`}</small> : null}
            </div>
            <div>
              <dt>Área</dt>
              <dd>{formatoConteo(Math.round(area))}<span> m²</span></dd>
            </div>
          </dl>

          <section className="hr-pcapa-bloque">
            <h3>En la muestra</h3>
            <div className="hr-ficha-papel" data-papel={enMuestra?.rol ?? "fuera"}>
              <b>{enMuestra ? (enMuestra.rol === "titular" ? "Titular" : "Reemplazo") : "No salió en la selección"}</b>
              {enMuestra ? <span>{enMuestra.ump}</span> : null}
            </div>
            {minimo !== null ? <p className="hr-pcapa-nota">{fuera ? `Queda fuera del marco elegible: tiene menos de ${formatoConteo(minimo)} viviendas.` : "Entra al marco elegible."}</p> : null}
            {manzana.viviendas === 0 ? <p className="hr-mapa-aviso">El censo no registra viviendas en esta manzana.</p> : null}
          </section>

          {conZona && filaZona ? (
            <section className="hr-pcapa-bloque" data-crece="">
              <h3>Su zona censal<span>{veces(deLaZona.length, "manzana", "manzanas")}, {veces(filaZona.viviendas, "vivienda", "viviendas")}</span></h3>
              {deLaZona.length <= MAX_BARRAS ? (
                <figure className="hr-ficha-tira" aria-label={`Viviendas de las ${deLaZona.length} manzanas de la zona, de mayor a menor; esta manzana es la ${indice + 1}`}>
                  <figcaption>Viviendas por manzana, de mayor a menor. Esta es la {indice + 1} de {deLaZona.length}.</figcaption>
                  <div className="hr-ficha-grafico">
                    <span className="hr-ficha-eje-y" aria-hidden="true"><span>{formatoConteo(maxViv)}</span><span>0</span></span>
                    <div className="hr-ficha-barras">
                      {medianaZona !== null ? (
                        <span className="hr-ficha-mediana" data-lado={estaALaIzquierda ? "derecha" : "izquierda"} style={{ bottom: `${pct(medianaZona)}%` }} aria-hidden="true">
                          <em>Mediana {formatoConteo(Math.round(medianaZona))}</em>
                        </span>
                      ) : null}
                      {ordenadas.map((m, i) => (
                        <button
                          key={m.id}
                          type="button"
                          className="hr-ficha-barra"
                          data-esta={m.id === manzana.id || undefined}
                          style={{ height: `${Math.max(1.5, pct(m.viviendas))}%` }}
                          title={`Manzana ${rotuloManzana(m.id, zona)}: ${veces(m.viviendas, "vivienda", "viviendas")}`}
                          aria-label={`Manzana ${rotuloManzana(m.id, zona)}, ${veces(m.viviendas, "vivienda", "viviendas")}, puesto ${i + 1}`}
                          onClick={() => setManzanaEnfocada(m.id)}
                        />
                      ))}
                      {indice >= 0 ? (
                        <span className="hr-ficha-esta" style={{ left: `${((indice + 0.5) / ordenadas.length) * 100}%`, bottom: `${Math.max(1.5, pct(manzana.viviendas))}%` }} aria-hidden="true">
                          {formatoConteo(manzana.viviendas)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <p className="hr-pcapa-nota">Altura en raíz cuadrada, para que las manzanas chicas no queden planas. NSE que predomina en la zona: {nseZona ? NOMBRE_NSE[nseZona].toLowerCase() : "sin dato"}. Clic en una barra para abrir esa manzana.</p>
                </figure>
              ) : null}
            </section>
          ) : null}

          <p className="hr-pcapa-pie">Código INEI {manzana.id}. Cartografía del Censo 2017.</p>
        </div>
      </div>
    </>
  );
}
