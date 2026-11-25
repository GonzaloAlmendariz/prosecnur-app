/**
 * Puntos y lista de un gráfico comparado (tanda 3 del diseño de comparar gráficos; prototipo `dibujo-barras.js`,
 * `D.puntos` y `D.lista`, captura `01-hoja-barras.png`):
 *
 * - **Puntos** (barras, múltiple y ranking con 4 o 5 grupos): una fila por respuesta con un eje de 0 al techo, un punto
 *   por grupo con su color y su forma, unidos por un hilo gris, y la raya del Total. A la derecha, una columna de
 *   cifras por grupo con su nombre, su forma y sus casos arriba, y la del Total en tenue.
 * - **Lista** (una cifra con 5 grupos o más): una fila por grupo con su nombre y sus casos, una barra (o un punto en la
 *   escala entera, en un promedio) en un solo tono, la cifra a la derecha y la línea del Total con su rótulo arriba.
 *
 * Siempre a la vista (sección 3.3): los casos de cada grupo, el Total, la base pequeña con trama y sus casos en aviso.
 * Las filas se reparten el alto de la caja hasta un tope, como en el prototipo. No calcula ninguna cifra.
 */

import { useId, type CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { encabezadoDeGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, leyendaDeFilasSinCifra, textoDeBase, tituloSinCifra } from "../causas";
import { resultadoSinCifra } from "./sinCifra";
import { categoriaDe, tonoSegmento, type Interaccion } from "../Cruce";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "../estados";
import { TablaEquivalente } from "../Tabla";
import { celdaDe, type DatosComparados, type GrupoComparado } from "./comparado";
import type { CifrasPorGrupo } from "./cifras";
import { Cifra, DefinicionDeTrama, MarcaDeGrupo, NotasDelComparado, textoDeCifra } from "./piezas";
import { desviosDePuntos, formaDeGrupo, hiloDe, marcasDelRango, posicionEnRango, RADIO_DEL_PUNTO, rangoDeLista, techoDelEje } from "./puntos";
import "./comparado.css";
import "./puntos.css";

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;
const pct = (x: number): string => `${x * 100}%`;
const marcaDelEje = (v: number, promedio: boolean): string => (promedio ? formatoEntero(v) : `${Math.round(v * 100)} %`);
/** La cifra de una fila: el porcentaje o, en una batería o un radar de promedios, el promedio con dos decimales. */
const cifraDeFila = (datos: Pick<DatosComparados, "escala">) => (v: number): string => (datos.escala?.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v));

/** Lo que cada marca necesita para el detalle y el resaltado (como en `CruceComparado.tsx`). */
export function interaccionDelComparado(bloque: BloqueProps["bloque"], resaltado: BloqueProps["resaltado"], alResaltar: BloqueProps["alResaltar"], marca: Interaccion["marca"]): Interaccion {
  return { variable: bloque.consulta?.variables[0] ?? null, segmento: bloque.consulta?.cruce ?? null, resaltado, puedeResaltar: !!alResaltar, marca };
}

/** Cabecera de una columna de grupo: su forma, su nombre y sus casos. */
function CabezaDeGrupo({ s, j, contexto, ia, trama }: { s: GrupoComparado; j: number; contexto: ContextoDeBloque; ia: Interaccion; trama: string }) {
  return (
    <span className={`tb-puntos-col${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`} style={tonoSegmento(contexto, ia.segmento, s.codigo, j)} title={tituloDeGrupo(s)}>
      <MarcaDeGrupo forma={formaDeGrupo(j)} trama={s.chica ? trama : null} className="tb-puntos-col-marca" />
      <span className="tb-puntos-col-nombre">{s.etiqueta}</span>
      {s.base !== null ? <small className={s.chica ? "tb-comparado-chica-casos" : undefined}>{s.chica ? formatoCasos(s.base) : formatoEntero(s.base)}</small> : null}
    </span>
  );
}

function Puntos({ r, datos, contexto, ia, trama }: { r: Resultado; datos: DatosComparados; contexto: ContextoDeBloque; ia: Interaccion; trama: string }) {
  const valores = datos.filas.flatMap((f) => [f.total, ...datos.grupos.map((s) => celdaDe(r, f.codigo, s.codigo, f.etiqueta))].filter(publicable).map((c) => c.valor));
  // En promedios, la escala entera (de 1 a 5); en porcentajes, de 0 al techo que deja aire sobre la mayor.
  const promedio = datos.escala?.tipo === "promedio";
  const rango = promedio && datos.escala ? rangoDeLista(datos.escala) : techoDelEje(valores);
  const marcas = marcasDelRango(rango, 3);
  const fmt = cifraDeFila(datos);
  return (
    <div className="tb-puntos" style={{ "--tb-cols": datos.grupos.length + 1, "--tb-filas": datos.filas.length } as CSSProperties} data-qa-geometry-group="comparado-puntos" data-qa-geometry-contract="intrinsic">
      <div className="tb-puntos-cab">
        <span className="tb-puntos-esquina" data-qa-geometry-capacity="owned" />
        <span className="tb-puntos-col is-total" title={datos.total ? `${datos.total.rotulo}${datos.total.base !== null ? `: ${formatoCasos(datos.total.base)}` : ""}` : undefined}>
          <i className="tb-puntos-col-raya" aria-hidden="true" />
          <span className="tb-puntos-col-nombre">Total</span>
          {datos.total?.base !== null && datos.total?.base !== undefined ? <small>{formatoEntero(datos.total.base)}</small> : null}
        </span>
        {datos.grupos.map((s, j) => (
          <CabezaDeGrupo key={s.codigo} s={s} j={j} contexto={contexto} ia={ia} trama={trama} />
        ))}
      </div>
      {datos.filas.map((f) => {
        const celdas = datos.grupos.map((s) => celdaDe(r, f.codigo, s.codigo, f.etiqueta));
        const posiciones = celdas.map((c) => (publicable(c) ? posicionEnRango(c.valor, rango) : null));
        const desvios = desviosDePuntos(posiciones, RADIO_DEL_PUNTO);
        const hilo = hiloDe(posiciones);
        const total = publicable(f.total) ? posicionEnRango(f.total.valor, rango) : null;
        const fuera = atenuada(ia.resaltado, ia.variable, f.codigo);
        return (
          <div key={`${f.codigo ?? "x"}-${f.etiqueta}`} className={`tb-puntos-fila${fuera ? " is-atenuado" : ""}`} data-ancla={f.codigo ?? undefined}>
            <span className="tb-puntos-rot" title={f.etiqueta || undefined}>
              {f.etiqueta}
            </span>
            <span className="tb-puntos-eje" aria-hidden="true">
              {marcas.map((m) => (
                <i key={m} className="tb-puntos-guia" style={{ left: pct(posicionEnRango(m, rango)) }} />
              ))}
              <i className="tb-puntos-pista" />
              {hilo ? <i className="tb-puntos-hilo" style={{ left: pct(hilo.desde), width: pct(hilo.hasta - hilo.desde) }} /> : null}
              {total !== null ? <i className="tb-puntos-total" style={{ left: pct(total) }} /> : null}
              {datos.grupos.map((s, j) => {
                const c = celdas[j];
                const p = posiciones[j];
                if (p === null || !publicable(c)) return null;
                return (
                  <span
                    key={s.codigo}
                    className={`tb-puntos-punto${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`}
                    data-cmp-g={j}
                    style={{ ...tonoSegmento(contexto, ia.segmento, s.codigo, j), left: pct(p), "--tb-desvio": desvios[j] } as CSSProperties}
                    title={`${f.etiqueta}, ${s.etiqueta}: ${fmt(c.valor)}`}
                    {...ia.marca({ celda: { ...c, etiqueta: `${f.etiqueta}, ${s.etiqueta}` }, resultado: r, categoria: categoriaDe(ia, f.codigo) }, false)}
                  >
                    <MarcaDeGrupo forma={formaDeGrupo(j)} trama={s.chica ? trama : null} />
                  </span>
                );
              })}
            </span>
            <span className="tb-puntos-cifra is-total">{publicable(f.total) ? fmt(f.total.valor) : ""}</span>
            {datos.grupos.map((s, j) => {
              const c = celdas[j];
              const t = publicable(c) ? { texto: fmt(c.valor), causa: null } : textoDeCifra(c, r, 1, contexto);
              return (
                <span key={s.codigo} className={`tb-puntos-cifra${s.chica ? " is-chica" : ""}`} title={t.causa ?? undefined}>
                  <Cifra texto={t.texto} />
                </span>
              );
            })}
          </div>
        );
      })}
      <div className="tb-puntos-pie" aria-hidden="true">
        <span />
        <span className="tb-puntos-eje-marcas">
          {marcas.map((m) => (
            <small key={m} style={{ left: pct(posicionEnRango(m, rango)) }}>
              {marcaDelEje(m, promedio)}
            </small>
          ))}
        </span>
      </div>
    </div>
  );
}

export type ListaProps = {
  r: Resultado;
  datos: DatosComparados;
  cifras: CifrasPorGrupo;
  decimales: number;
  contexto: ContextoDeBloque;
  ia: Interaccion;
  trama: string;
};

/** Una cifra por grupo: barra (o punto en la escala entera, en un promedio) con la línea del Total. */
export function Lista({ r, datos, cifras, decimales, contexto, ia, trama }: ListaProps) {
  const promedio = cifras.escala.tipo === "promedio";
  const rango = rangoDeLista(cifras.escala);
  const vt = publicable(cifras.total) ? cifras.total.valor : null;
  const xt = vt !== null ? posicionEnRango(vt, rango) : null;
  const total = datos.resultadoTotal && cifras.total ? textoDeCifra(cifras.total, datos.resultadoTotal, decimales, contexto) : null;
  const rotuloTotal = datos.total && total?.texto ? `${datos.total.rotulo} ${total.texto}${datos.total.base !== null ? `, ${formatoCasos(datos.total.base)}` : ""}` : null;
  const marcas = promedio ? marcasDelRango(rango, 5) : [];
  return (
    <div className={`tb-lista${promedio ? " is-promedio" : ""}`} style={{ "--tb-filas": datos.grupos.length, "--tb-total": xt ?? 0 } as CSSProperties} data-qa-geometry-group="comparado-lista" data-qa-geometry-contract="intrinsic">
      <div className="tb-lista-cab">
        <span className="tb-lista-esquina" data-qa-geometry-capacity="owned" />
        <span className="tb-lista-eje-cab">{rotuloTotal && xt !== null ? (
            <small className={`tb-lista-total-rot${xt < 0.2 ? " is-inicio" : xt > 0.8 ? " is-fin" : ""}`} style={{ left: pct(xt) }}>
              {rotuloTotal}
            </small>
          ) : null}</span>
      </div>
      {cifras.grupos.map(({ grupo: s, celda: c }) => {
        const v = publicable(c) ? posicionEnRango(c.valor, rango) : null;
        const t = textoDeCifra(c, r, decimales, contexto);
        const fuera = atenuada(ia.resaltado, ia.segmento, s.codigo);
        const marca = c ? ia.marca({ celda: { ...c, etiqueta: s.etiqueta }, resultado: r, categoria: categoriaDe(ia, c.codigo) }, false) : {};
        return (
          <div key={s.codigo} className={`tb-lista-fila${s.chica ? " is-chica" : ""}${fuera ? " is-atenuado" : ""}`} data-cmp-g={cifras.grupos.findIndex((x) => x.grupo.codigo === s.codigo)}>
            <span className="tb-lista-rot" title={tituloDeGrupo(s)}>
              {s.etiqueta}
            </span>
            <small className={`tb-lista-base${s.chica ? " tb-comparado-chica-casos" : ""}`}>{s.base !== null ? formatoCasos(s.base) : ""}</small>
            <span className="tb-lista-eje" aria-hidden="true">
              {marcas.map((m) => (
                <i key={m} className="tb-lista-guia" style={{ left: pct(posicionEnRango(m, rango)) }} />
              ))}
              {promedio ? (
                <>
                  <i className="tb-lista-pista is-linea" />
                  {v !== null ? (
                    <span className="tb-lista-punto" style={{ left: pct(v) }} {...marca}>
                      <MarcaDeGrupo forma="circulo" trama={s.chica ? trama : null} />
                    </span>
                  ) : null}
                </>
              ) : (
                <i className="tb-lista-pista">{v !== null ? <i className="tb-lista-barra" style={{ width: pct(v) }} {...marca} /> : null}</i>
              )}
              {xt !== null ? <i className="tb-lista-total" style={{ left: pct(xt) }} /> : null}
            </span>
            <b className="tb-lista-cifra" title={t.causa ?? undefined}>
              <Cifra texto={t.texto} />
            </b>
          </div>
        );
      })}
      {promedio ? (
        <div className="tb-lista-pie" aria-hidden="true">
          <span className="tb-lista-eje-marcas">
            {marcas.map((m) => (
              <small key={m} style={{ left: pct(posicionEnRango(m, rango)) }}>
                {marcaDelEje(m, true)}
              </small>
            ))}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** Las cifras de los puntos en una tabla para el lector de pantalla: el Total y cada grupo. */
function equivalenteDePuntos(r: Resultado, datos: DatosComparados, contexto: ContextoDeBloque) {
  const fmt = cifraDeFila(datos);
  const texto = (c: Celda | null | undefined) => (publicable(c) ? fmt(c.valor) : (textoDeCifra(c ?? undefined, r, 1, contexto).texto ?? "sin cifra"));
  const filas = datos.filas.map((f) => [f.etiqueta, ...(datos.total ? [texto(f.total)] : []), ...datos.grupos.map((s) => texto(celdaDe(r, f.codigo, s.codigo, f.etiqueta)))]);
  const total = datos.total ? [encabezadoDeGrupo({ etiqueta: datos.total.rotulo, base: datos.total.base })] : [];
  return { columnas: ["Opción", ...total, ...datos.grupos.map(encabezadoDeGrupo)], filas };
}

/** `r`: las celdas que se comparan cuando no son las del resultado (una batería: las de su indicador por pregunta). */
export type PuntosPorGrupoProps = BloqueProps & { datos: DatosComparados; r?: Resultado };

/** El bloque comparado en puntos: el marco del bloque, los puntos, sus notas y la tabla equivalente. */
export function PuntosPorGrupo({ bloque, carga, contexto, resaltado, alResaltar, datos, r: propio }: PuntosPorGrupoProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const trama = `tb-trama-${useId().replace(/:/g, "")}`;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (crudo) => {
          if (!crudo) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          // Con partes, la base y las celdas viajan en cada parte: la situación se decide sobre ellas.
          const sinCifra = resultadoSinCifra(crudo);
          if (sinCifra) return <EstadoSinCifra titulo={tituloSinCifra(sinCifra)} causa={causaDelResultado(sinCifra, contexto.minimo)} />;
          const res = propio ?? crudo;
          const eq = equivalenteDePuntos(res, datos, contexto);
          return (
            <>
              <DefinicionDeTrama id={trama} />
              <Puntos r={res} datos={datos} contexto={contexto} ia={ia} trama={trama} />
              <NotasDelComparado datos={datos} contexto={contexto} trama />
              <TablaEquivalente titulo="Cifras del gráfico comparado" columnas={eq.columnas} filas={eq.filas} />
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(crudo, contexto.minimo)} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

