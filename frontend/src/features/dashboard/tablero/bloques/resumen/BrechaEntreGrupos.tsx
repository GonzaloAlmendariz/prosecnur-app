/**
 * Brecha entre grupos, forma Aperturas por grupo (diseño de gráficos de resumen; prototipo
 * `tmp/revamp-resumen/js/dibujos-prioritarios.js`, `R.D.brecha`): una fila por pregunta (o por opción, con una sola
 * pregunta), un punto por grupo con su color y su forma unidos por un hilo, la raya del total, y a la derecha la tabla
 * con la cifra de cada grupo, la del total y la columna "Diferencia en puntos" con su sentido. Las filas van en el orden
 * del motor, de mayor a menor diferencia. Una fila con un grupo chico lleva su diferencia con trama.
 *
 * Reparto entre gráfico y tabla (`comparado/reparto/reparto.ts`): Gráfico, Ambos o Tabla. Quien dibuja el bloque puede
 * pedir uno; sin pedido, Ambos si en ese ancho caben los dos y, si no, Gráfico. La columna de la diferencia se ve en los
 * tres. En una celda angosta el rótulo va sobre su eje.
 *
 * En una celda angosta que no alcanza para todas las filas con sus grupos (el cuerpo del bloque tendría que
 * desplazarse), el bloque muestra el total de cada fila y lo dice (diseño, sección 5). Se mide por layout: el cuerpo
 * del bloque (`.tb-bloque-cuerpo`) con más contenido que alto. En el lienzo del editor el cuerpo no se desplaza y no
 * cambia. Si ni el total cabe, la capacidad pide más alto (`altoMinimoDeResumen`).
 *
 * Las cifras se escriben tal como las publica el motor (`brecha.ts`): no calcula, resta ni redondea ninguna. El eje es
 * geometría del dibujo. El dibujo es inerte para el lector de pantalla, que oye la tabla equivalente.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { ESPACIO_PORCENTAJE, formatoCasos, formatoEntero } from "../../modelo/formato";
import { BloqueMarco, rotuloCortoDe, segunCarga, unirNotas } from "../BloqueMarco";
import { casosDelGrupo, encabezadoDeGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, tituloSinCifra } from "../causas";
import { DefinicionDeTrama, MarcaDeGrupo } from "../comparado/piezas";
import { formaDeGrupo, marcasDelRango, posicionEnRango, techoDelEje } from "../comparado/puntos";
import { useMedidaDeLaCaja } from "../comparado/reparto/medida";
import { repartoVisto, type Reparto } from "../comparado/reparto/reparto";
import { resultadoSinCifra } from "../comparado/sinCifra";
import { tonoSegmento } from "../Cruce";
import { EstadoPorCompletar, EstadoSinCifra, EstadoVacio, GuionSinCifra } from "../estados";
import { baseDePartes, conEtiquetaDe, nombreDePregunta } from "../partes";
import { TablaEquivalente } from "../Tabla";
import { armarBrecha, causaDeFila, conTotal, sentidoCorto, textoDePorcentaje, textoDePuntos, tituloDeLaBrecha, type BrechaParaDibujar } from "./brecha";
import "../comparado/comparado.css";
import "../comparado/puntos.css";
import "./resumen.css";

/** Ancho desde el que el rótulo va a la izquierda de su eje; por debajo, encima. */
const ANCHO_ANGOSTO = 520;
/** Ancho que pide Ambos: el eje con su mínimo más una columna por grupo. */
const anchoParaAmbos = (grupos: number): number => 600 + 90 * grupos;

const pct = (x: number): string => `${x * 100}%`;
/** Lo que pide una cifra junto a su punto ("42.8 %" en letra chica, con su separación). */
const ESPACIO_DE_CIFRA = 64;

type Dibujo = Extract<BrechaParaDibujar, { tipo: "dibujo" }>;

/** Las cifras en una tabla para el lector de pantalla: cada grupo, el total y la diferencia. */
function equivalente(d: Dibujo, minimo: BloqueProps["contexto"]["minimo"]): { columnas: string[]; filas: string[][] } {
  const total = conTotal(d.filas);
  return {
    columnas: [d.indicador ? "Pregunta" : "Opción", ...d.grupos.map(encabezadoDeGrupo), ...(total ? ["Total"] : []), `Diferencia en puntos (${d.sentido})`],
    filas: d.filas.map((f) => [
      f.etiqueta,
      ...d.grupos.map((_g, j) => textoDePorcentaje(f.porcentajes[j] ?? null) ?? "Sin cifra"),
      ...(total ? [textoDePorcentaje(f.total) ?? "Sin cifra"] : []),
      textoDePuntos(f.puntos, d.calculo) === null
        ? causaDeFila(f.estado, minimo) || "Sin diferencia"
        : `${textoDePuntos(f.puntos, d.calculo)}${f.estado === "grupo_chico" ? ` (${causaDeFila(f.estado, minimo)})` : ""}`,
    ]),
  };
}

/** Lo que dice el bloque cuando en su tamaño solo cabe el total. */
export const AVISO_SOLO_TOTAL = "Mostrando el total: los grupos piden una tarjeta más ancha.";

/**
 * ¿Hay que pasar al total? En una celda angosta, si el cuerpo del bloque tiene más contenido que alto. Vuelve a los
 * grupos cuando cambian el ancho o las cifras, o cuando el cuerpo crece.
 */
function useSoloTotal(caja: RefObject<HTMLElement | null>, activo: boolean, d: Dibujo): boolean {
  const [solo, setSolo] = useState(false);
  const alto = useRef(0);
  useEffect(() => {
    setSolo(false);
  }, [activo, d]);
  useLayoutEffect(() => {
    const cuerpo = caja.current?.closest<HTMLElement>(".tb-bloque-cuerpo");
    if (!activo || !cuerpo) return undefined;
    const medir = () => {
      if (!solo && cuerpo.scrollHeight > cuerpo.clientHeight + 1) {
        alto.current = cuerpo.clientHeight;
        setSolo(true);
      } else if (solo && cuerpo.clientHeight > alto.current + 40) setSolo(false);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(cuerpo);
    return () => ro.disconnect();
  }, [caja, activo, solo, d]);
  return activo && solo;
}

export type BrechaEntreGruposProps = BloqueProps & { reparto?: Reparto | null };

export function BrechaEntreGrupos({ bloque, carga, contexto, reparto }: BrechaEntreGruposProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const nombre = r ? conEtiquetaDe(r.partes) : null;
  const d = r ? armarBrecha(bloque, r, contexto.minimo, (clave) => nombreDePregunta(bloque, nombre ? nombre(clave) : clave, contexto.rotulos)) : null;
  const pie =
    d?.tipo === "dibujo"
      ? unirNotas([
          baseDePartes(d.bases, formatoCasos, formatoEntero),
          d.sentido ? `Diferencia en puntos: ${d.sentido}` : null,
          d.indicador ? `Porcentaje de "${d.indicador}"` : null,
        ])
      : null;
  // Sin título del analista: "<indicador> por <grupo>" (D5). Con una sola pregunta, el indicador es la pregunta.
  const cruce = bloque.consulta?.cruce ?? null;
  const grupo = cruce ? (rotuloCortoDe(bloque, contexto, cruce) ?? contexto.rotulosDeFiltros?.[cruce] ?? null) : null;
  const unica = bloque.consulta?.variables.length === 1 ? bloque.consulta.variables[0] : null;
  const indicador = d?.tipo === "dibujo" ? (d.indicador ?? (unica ? rotuloCortoDe(bloque, contexto, unica) : null)) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={r?.avisos} tituloDePartida={tituloDeLaBrecha(indicador, grupo)}>
      {segunCarga(
        carga,
        (crudo) => {
          if (!crudo || !d) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          const sinCifra = resultadoSinCifra(crudo);
          if (sinCifra) return <EstadoSinCifra titulo={tituloSinCifra(sinCifra)} causa={causaDelResultado(sinCifra, contexto.minimo)} />;
          if (d.tipo === "sin_brecha")
            return (
              <EstadoVacio titulo="Sin diferencia entre grupos" detalle="Estas cifras no traen la diferencia entre grupos: vuelve a publicar el tablero." />
            );
          if (d.tipo === "no_calculada") return <EstadoVacio titulo={d.causa} />;
          if (d.tipo === "sin_indicador") return <EstadoPorCompletar titulo="Sin indicador" instruccion="El indicador que se compara se elige en el panel." modo={contexto.modo} />;
          if (!d.filas.length) return <EstadoVacio titulo="Sin filas para comparar" />;
          return <DibujoDeLaBrecha d={d} contexto={contexto} segmento={bloque.consulta?.cruce ?? null} reparto={reparto ?? null} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

function DibujoDeLaBrecha({
  d,
  contexto,
  segmento,
  reparto,
}: {
  d: Dibujo;
  contexto: BloqueProps["contexto"];
  segmento: string | null;
  reparto: Reparto | null;
}) {
  const caja = useRef<HTMLDivElement | null>(null);
  const { ancho } = useMedidaDeLaCaja(caja);
  const trama = `tb-trama-${useId().replace(/:/g, "")}`;
  const angosto = ancho > 0 && ancho < ANCHO_ANGOSTO;
  const total = conTotal(d.filas);
  const soloTotal = useSoloTotal(caja, angosto && total, d);
  const n = d.grupos.length;
  const columnasDeTabla = n + (total ? 1 : 0);
  const inicial: Reparto = ancho === 0 || ancho >= anchoParaAmbos(columnasDeTabla) ? "ambos" : "grafico";
  const visto: Reparto = angosto ? "grafico" : repartoVisto(reparto, inicial);
  const conEje = visto !== "tabla";
  const conTabla = visto !== "grafico";
  const valores = d.filas.flatMap((f) => [...f.porcentajes, f.total].flatMap((v) => (v === null ? [] : [v / 100])));
  const rango = techoDelEje(valores);
  const marcas = marcasDelRango(rango, 3);
  const eq = equivalente(d, contexto.minimo);
  const tabla = <TablaEquivalente titulo="Cifras de la brecha entre grupos" columnas={eq.columnas} filas={eq.filas} />;
  const notaChica = d.grupos.some((g) => g.chica) || d.filas.some((f) => f.estado === "grupo_chico");
  const columnas = angosto
    ? "minmax(0, 1fr) max-content"
    : [conEje ? "fit-content(24%) minmax(14em, 1fr)" : "minmax(0, 1fr)", conTabla ? `repeat(${columnasDeTabla}, max-content)` : "", "max-content"]
        .filter(Boolean)
        .join(" ");
  const tono = (codigo: string, j: number) => tonoSegmento(contexto, segmento, codigo, j);
  // Sin tabla y con dos grupos, la cifra de cada punto va junto a él, del lado de afuera, si cabe en el eje.
  const eje = angosto ? ancho - 80 : ancho * 0.74 - 110;
  const junto =
    !conTabla && n === 2 && eje > 0
      ? (posiciones: (number | null)[]) => {
          const [a, b] = posiciones;
          if (a === null || b === null || a === undefined || b === undefined) return [];
          const menor = a <= b ? 0 : 1;
          const cabe = (p: number, antes: boolean) => (antes ? p * eje : (1 - p) * eje) >= ESPACIO_DE_CIFRA;
          return [
            { j: menor, p: posiciones[menor] as number, antes: true },
            { j: 1 - menor, p: posiciones[1 - menor] as number, antes: false },
          ].filter((q) => cabe(q.p, q.antes));
        }
      : null;
  // Una sola caja para las dos formas (los grupos o solo el total): el mismo nodo, para que la medida de su ancho siga.
  return (
    <>
      <DefinicionDeTrama id={trama} />
      {soloTotal ? (
        <div ref={caja} className="tb-brecha-solo" data-qa-geometry-group="resumen-brecha" data-qa-geometry-contract="intrinsic" aria-hidden="true">
          <div className="tb-brecha-leyenda">
            <span className="tb-brecha-ley">
              <i className="tb-brecha-ley-total" />
              <b>Total</b>
            </span>
          </div>
          {d.filas.map((f) => {
            const t = textoDePorcentaje(f.total);
            return (
              <div key={f.clave} className="tb-brecha-solo-fila">
                <span className="tb-brecha-rot" title={f.etiqueta}>
                  {f.etiqueta}
                </span>
                <span className="tb-brecha-cifra">{t ?? <GuionSinCifra />}</span>
                <span className="tb-brecha-solo-pista">
                  {f.total !== null ? (
                    <i
                      style={{
                        width: pct(posicionEnRango(f.total / 100, rango)),
                      }}
                    />
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          ref={caja}
          className={`tb-brecha${angosto ? " is-angosto" : ""}`}
          style={
            {
              gridTemplateColumns: columnas,
              "--tb-filas": d.filas.length,
            } as CSSProperties
          }
          data-reparto={visto}
          data-qa-geometry-group="resumen-brecha"
          data-qa-geometry-contract="intrinsic"
          aria-hidden="true"
        >
          <div className="tb-brecha-leyenda">
            {d.grupos.map((g, j) => (
              <span key={g.codigo} className="tb-brecha-ley" style={tono(g.codigo, j)} title={tituloDeGrupo(g)}>
                <MarcaDeGrupo forma={formaDeGrupo(j)} trama={g.chica ? trama : null} className="tb-brecha-ley-marca" />
                <b>{g.etiqueta}</b>
                {casosDelGrupo(g.base, g.baseHasta) ? (
                  <small className={g.chica ? "tb-comparado-chica-casos" : undefined}>{`, ${casosDelGrupo(g.base, g.baseHasta)}`}</small>
                ) : null}
              </span>
            ))}
            {total && conEje ? (
              <span className="tb-brecha-ley">
                <i className="tb-brecha-ley-total" />
                <b>Total</b>
              </span>
            ) : null}
          </div>
          <div className="tb-brecha-cab">
            {angosto ? <span /> : <span className={conEje ? "tb-brecha-cab-rot" : undefined} />}
            {!angosto && conEje ? <span /> : null}
            {!angosto && conTabla
              ? d.grupos.map((g, j) => (
                  <span key={g.codigo} className="tb-brecha-col" style={tono(g.codigo, j)} title={tituloDeGrupo(g)}>
                    <span className="tb-brecha-col-nombre">{g.etiqueta}</span>
                    {casosDelGrupo(g.base, g.baseHasta) ? (
                      <small className={g.chica ? "tb-comparado-chica-casos" : undefined}>{casosDelGrupo(g.base, g.baseHasta)}</small>
                    ) : null}
                  </span>
                ))
              : null}
            {!angosto && conTabla && total ? (
              <span className="tb-brecha-col is-total">
                <span className="tb-brecha-col-nombre">Total</span>
              </span>
            ) : null}
            <span className="tb-brecha-col is-dif">
              <span className="tb-brecha-col-nombre">Diferencia en puntos</span>
              <small>{sentidoCorto(d.calculo, d.sentido)}</small>
            </span>
          </div>
          {d.filas.map((f) => {
            const posiciones = f.porcentajes.map((v) => (v === null ? null : posicionEnRango(v / 100, rango)));
            const hechas = posiciones.filter((p): p is number => p !== null);
            const hilo = hechas.length >= 2 ? { desde: Math.min(...hechas), hasta: Math.max(...hechas) } : null;
            const dif = textoDePuntos(f.puntos, d.calculo);
            const chica = f.estado === "grupo_chico";
            const causa = dif === null || chica ? causaDeFila(f.estado, contexto.minimo) : null;
            return (
              <div key={f.clave} className="tb-brecha-fila">
                <span className="tb-brecha-rot" title={f.etiqueta}>
                  {f.etiqueta}
                </span>
                {conEje ? (
                  <span className="tb-brecha-eje">
                    {marcas.map((m) => (
                      <i key={m} className="tb-brecha-guia" style={{ left: pct(posicionEnRango(m, rango)) }} />
                    ))}
                    <i className="tb-brecha-pista" />
                    {hilo ? (
                      <i
                        className="tb-brecha-hilo"
                        style={{
                          left: pct(hilo.desde),
                          width: pct(hilo.hasta - hilo.desde),
                        }}
                      />
                    ) : null}
                    {f.total !== null ? (
                      <i
                        className="tb-brecha-total"
                        style={{
                          left: pct(posicionEnRango(f.total / 100, rango)),
                        }}
                        title={`Total: ${textoDePorcentaje(f.total) ?? ""}`}
                      />
                    ) : null}
                    {d.grupos.map((g, j) => {
                      const p = posiciones[j];
                      return p === null || p === undefined ? null : (
                        <span
                          key={g.codigo}
                          className="tb-brecha-punto"
                          style={
                            {
                              ...tono(g.codigo, j),
                              left: pct(p),
                            } as CSSProperties
                          }
                          title={`${g.etiqueta}: ${textoDePorcentaje(f.porcentajes[j] ?? null) ?? ""}`}
                        >
                          <MarcaDeGrupo forma={formaDeGrupo(j)} trama={g.chica ? trama : null} />
                        </span>
                      );
                    })}
                    {junto
                      ? junto(posiciones).map((q) => (
                          <small key={q.j} className={`tb-brecha-junto${q.antes ? " is-antes" : ""}`} style={{ left: pct(q.p) }}>
                            {textoDePorcentaje(f.porcentajes[q.j] ?? null)}
                          </small>
                        ))
                      : null}
                  </span>
                ) : null}
                {!angosto && conTabla
                  ? d.grupos.map((g, j) => {
                      const t = textoDePorcentaje(f.porcentajes[j] ?? null);
                      return (
                        <span key={g.codigo} className={`tb-brecha-cifra${g.chica ? " is-chica" : ""}`}>
                          {t ?? <GuionSinCifra />}
                        </span>
                      );
                    })
                  : null}
                {!angosto && conTabla && total ? <span className="tb-brecha-cifra is-total">{textoDePorcentaje(f.total) ?? <GuionSinCifra />}</span> : null}
                <span className={`tb-brecha-cifra is-dif${chica ? " is-trama" : ""}`} title={causa ?? undefined}>
                  {dif ?? <GuionSinCifra />}
                </span>
              </div>
            );
          })}
          {conEje ? (
            <div className="tb-brecha-pie">
              {angosto ? null : <span />}
              <span className="tb-brecha-marcas">
                {marcas.map((m, i) => (
                  <small
                    key={m}
                    className={i === marcas.length - 1 ? "is-fin" : i === 0 ? "is-inicio" : undefined}
                    style={{ left: pct(posicionEnRango(m, rango)) }}
                  >
                    {`${Math.round(m * 100)}${ESPACIO_PORCENTAJE}%`}
                  </small>
                ))}
              </span>
            </div>
          ) : null}
        </div>
      )}
      {tabla}
      {soloTotal ? (
        <p className="tb-comparado-notas">{AVISO_SOLO_TOTAL}</p>
      ) : notaChica ? (
        <p className="tb-comparado-notas">
          <span className="tb-comparado-nota-chica">
            <i aria-hidden="true" className="is-trama" />
            {`Menos de ${contexto.minimo.insuficiente} casos.`}
          </span>
        </p>
      ) : null}
    </>
  );
}
