/**
 * Los puntos de un gráfico comparado con su tabla al lado, repartidos en cualquier `t` (prototipo `dibujo-barras.js`,
 * `D.puntos`): en Gráfico, la tabla se va y los grupos con su base y el Total pasan a una leyenda en el sitio de la
 * cabecera, con las cifras junto a sus puntos donde no pisan nada; en Tabla, el gráfico queda como una tira con la raya
 * del Total y crecen la letra y las columnas. Cada posición intermedia es una lámina completa.
 *
 * El eje no cambia de números en ningún reparto; con el eje angosto pierde la marca del medio. Los puntos que se pisan
 * se apartan en alto, alternados y en la medida en que se pisan, sin moverse en el eje. La trama de base pequeña y los
 * casos en aviso se ven igual en el gráfico, en la leyenda y en la tabla. No calcula ninguna cifra.
 */

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { ContextoDeBloque } from "../../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../../../modelo/formato";
import type { Celda, Resultado } from "../../../modelo/tipos";
import { tituloDeGrupo } from "../../baseDeGrupo";
import { categoriaDe, tonoSegmento, type Interaccion } from "../../Cruce";
import { atenuada } from "../../detalleDelBloque";
import { GuionSinCifra } from "../../estados";
import { celdaDe, type DatosComparados, type GrupoComparado } from "../comparado";
import { useBarrasEnLaCelda } from "../../BarrasEnLaCelda";
import { MarcaDeGrupo, textoDeCifra } from "../piezas";
import { dejarFueraLosPuntos } from "../puntosEnLaCelda";
import { desviosDePuntos, formaDeGrupo, hiloDe, marcasDelRango, posicionEnRango, RADIO_DEL_PUNTO, rangoDeLista, techoDelEje } from "../puntos";
import { Divisor } from "./Divisor";
import { cifrasJuntoALosPuntos, geometriaDePuntos, radioEnElEje, unidadDeLetra, type CifraJuntoAlPunto } from "./geometriaDelReparto";
import { filaMasCercana, partirEnElDecimal, useFilas, useMedidaDeLaCaja, useMedidor } from "./medida";
import { repartoInicial, suave, type Reparto } from "./reparto";
import { useReparto } from "./useReparto";
import "./reparto.css";

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;
const pct = (x: number): string => `${x * 100}%`;
const px = (x: number): string => `${Math.round(x * 100) / 100}px`;
/** En Gráfico el divisor queda dentro de la caja, a esta distancia del borde derecho (la caja recorta lo que sobra). */
const BORDE_DEL_DIVISOR = 5;
const marcaDelEje = (v: number, promedio: boolean): string => (promedio ? formatoEntero(v) : `${Math.round(v * 100)} %`);
/** La cifra de una fila: el porcentaje o, en una batería o un radar de promedios, el promedio con dos decimales. */
export const cifraDeFila = (datos: Pick<DatosComparados, "escala">) => (v: number): string => (datos.escala?.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v));

/** Una cifra de la tabla, partida en su separador decimal para que la columna quede alineada por el punto. */
export function CifraAlineada({ texto }: { texto: string | null }) {
  if (texto === null)
    return (
      <>
        <span className="tb-num-ent">
          <GuionSinCifra />
        </span>
        <span className="tb-num-dec" />
      </>
    );
  const [antes, despues] = partirEnElDecimal(texto);
  return (
    <>
      <span className="tb-num-ent">{antes}</span>
      <span className="tb-num-dec">{despues}</span>
    </>
  );
}

/** Cabecera de una columna de grupo: su forma, su nombre y sus casos. */
function CabezaDeGrupo({ s, j, trama }: { s: GrupoComparado; j: number; trama: string }) {
  return (
    <>
      <MarcaDeGrupo forma={formaDeGrupo(j)} trama={s.chica ? trama : null} className="tb-puntos-col-marca" />
      <span className="tb-puntos-col-nombre">{s.etiqueta}</span>
      {s.base !== null ? <small className={s.chica ? "tb-comparado-chica-casos" : undefined}>{s.chica ? formatoCasos(s.base) : formatoEntero(s.base)}</small> : null}
    </>
  );
}

function CabezaDelTotal({ datos }: { datos: DatosComparados }) {
  return (
    <>
      <i className="tb-puntos-col-raya" aria-hidden="true" />
      <span className="tb-puntos-col-nombre">Total</span>
      {datos.total?.base !== null && datos.total?.base !== undefined ? <small>{formatoEntero(datos.total.base)}</small> : null}
    </>
  );
}

/**
 * Una cabecera de columna: la celda tiene el ancho de su columna y la cabecera, al menos el de Ambos, así que con la
 * columna apretada (y ya apagada) no se parte en más líneas. El nombre reserva las líneas que pide en Ambos
 * (`--tb-lineas-cabeza`), para que la fila mida lo mismo en los tres repartos.
 */
function Cabeza({ clase, estilo, titulo, children }: { clase: string; estilo?: CSSProperties; titulo?: string; children: ReactNode }) {
  return (
    <span className="tb-puntos-cabeza" style={estilo}>
      <span className={`tb-puntos-col ${clase}`} title={titulo}>
        {children}
      </span>
    </span>
  );
}

export type PuntosRepartidosProps = {
  r: Resultado;
  datos: DatosComparados;
  contexto: ContextoDeBloque;
  ia: Interaccion;
  trama: string;
  reparto?: Reparto | null;
  alReparto?: (r: Reparto) => void;
};

export function PuntosRepartidos({ r, datos, contexto, ia, trama, reparto, alReparto }: PuntosRepartidosProps) {
  const caja = useRef<HTMLDivElement | null>(null);
  const { ancho, letra, familia } = useMedidaDeLaCaja(caja);
  const medir = useMedidor(familia);
  const filasMedidas = useFilas(caja, ".tb-puntos-fila");
  // En la celda de la página, las filas que no caben salen enteras con "y N más" (`puntosEnLaCelda.ts`).
  useBarrasEnLaCelda(caja, contexto.modo !== "lamina", dejarFueraLosPuntos);
  const [puntero, setPuntero] = useState<number | null>(null);

  const valores = datos.filas.flatMap((f) => [f.total, ...datos.grupos.map((s) => celdaDe(r, f.codigo, s.codigo, f.etiqueta))].filter(publicable).map((c) => c.valor));
  // En promedios, la escala entera (de 1 a 5); en porcentajes, de 0 al techo que deja aire sobre la mayor.
  const promedio = datos.escala?.tipo === "promedio";
  const rango = promedio && datos.escala ? rangoDeLista(datos.escala) : techoDelEje(valores);
  const fmt = cifraDeFila(datos);
  const ng = datos.grupos.length + 1;

  // Los textos de la tabla: los mide la geometría (la letra de la cifra cabe en su columna) y los alinea por el punto.
  const filas = datos.filas.map((f) => {
    const celdas = datos.grupos.map((s) => celdaDe(r, f.codigo, s.codigo, f.etiqueta));
    const textos = celdas.map((c) => (publicable(c) ? fmt(c.valor) : textoDeCifra(c, r, 1, contexto).texto));
    return { f, celdas, textos, total: publicable(f.total) ? fmt(f.total.valor) : f.total ? textoDeCifra(f.total, datos.resultadoTotal ?? r, 1, contexto).texto : null };
  });
  const medido = ancho > 0 && letra > 0;
  const u = unidadDeLetra(letra);
  const todas = filas.flatMap((x) => [x.total, ...x.textos]).filter((x): x is string => !!x);
  // La cifra más ancha alineada por el punto: la parte de antes más larga y la de después más larga, juntas.
  const emDeCifra = medido ? (Math.max(0, ...todas.map((x) => medir(partirEnElDecimal(x)[0], 700, 100))) + Math.max(0, ...todas.map((x) => medir(partirEnElDecimal(x)[1], 700, 100)))) / 100 : 0;
  const anchoDelRotulo = medido ? Math.max(0, ...datos.filas.map((f) => medir(f.rotulo ?? f.etiqueta, 400, letra))) : 0;
  const anchoDePalabra = medido ? Math.max(0, ...datos.grupos.flatMap((s) => s.etiqueta.split(/\s+/).map((x) => medir(x, 600, letra)))) : 0;
  const entrada = { ancho, u, columnas: ng, anchoDelRotulo, emDeCifra, anchoDePalabra };
  const inicial = medido ? repartoInicial(geometriaDePuntos({ ...entrada, t: 1 }).graficoEnAmbos, ancho, u) : "ambos";
  const rep = useReparto({ pedido: reparto, alPedir: alReparto, inicial, medido, reducido: contexto.movimientoReducido, superficie: caja });
  const g = medido ? geometriaDePuntos({ ...entrada, t: rep.t }) : null;
  // Cuántas líneas pide el nombre de grupo más largo en Ambos (dos como mucho): la cabecera las reserva en los tres.
  // Líneas de la leyenda de Gráfico en este ancho: la cabecera las reserva en los tres repartos (la leyenda va encima).
  const lineasDeLeyenda = (() => {
    if (!g) return 1;
    const items = [
      ...datos.grupos.map((s) => letra * 0.85 + 6 + medir(s.etiqueta, 600, letra) + (s.base !== null ? medir(`, ${formatoCasos(s.base)}`, s.chica ? 600 : 400, letra) : 0)),
      ...(datos.total ? [2.5 + 6 + medir(datos.total.rotulo, 600, letra) + (datos.total.base !== null ? medir(`, ${formatoCasos(datos.total.base)}`, 400, letra) : 0)] : []),
    ];
    let lineas = 1;
    let x = 0;
    for (const w of items) {
      if (x > 0 && x + 20 + w > ancho) {
        lineas += 1;
        x = w;
      } else x += (x > 0 ? 20 : 0) + w;
    }
    return lineas;
  })();
  const lineasDeCabeza = g ? Math.min(2, Math.max(1, ...datos.grupos.map((s) => Math.ceil(medir(s.etiqueta, 600, letra) / Math.max(1, Math.min(7.5 * letra, g.columnaEnAmbos - 8)))))) : 0;

  const marcas = marcasDelRango(rango, 3).filter((_m, i) => !g || g.marcas === 3 || i !== 1);
  const radio = g ? radioEnElEje(g.radio, g.eje) : RADIO_DEL_PUNTO;
  const paso = filasMedidas?.paso ?? 0;
  const altoDelDesvio = g ? Math.min(g.radio * 0.95, paso * 0.24 || g.radio * 0.95) : 0;
  const letraJunto = 14 * u;
  const conTabla = !g || g.opacidadDeTabla > 0.01;
  const conLeyenda = !!g && g.opacidadDeLeyenda > 0.01;
  // Ancho de la parte que va tras el separador decimal: la misma para toda la tabla.
  const dec = g ? Math.max(0, ...todas.map((x) => medir(partirEnElDecimal(x)[1], 700, g.letraDeCifra))) : 0;

  // Mientras se arrastra, la tabla que entra muestra primero la cifra del grupo más cercano al puntero en el gráfico.
  const guia = (() => {
    if (!g || !rep.arrastrando || puntero === null || !filasMedidas || rep.t <= 0 || rep.t >= 1) return null;
    const i = filaMasCercana(filasMedidas.centros, puntero);
    const fila = filas[i];
    if (!fila) return null;
    let j = -1;
    fila.celdas.forEach((c, k) => {
      if (publicable(c) && (j < 0 || c.valor > (fila.celdas[j]?.valor ?? -Infinity))) j = k;
    });
    const c = fila.celdas[j];
    if (j < 0 || !publicable(c)) return null;
    const texto = fmt(c.valor);
    const alto = g.letraDeCifraEnAmbos;
    const anchoGuia = medir(texto, 700, alto) + alto * 1.1;
    const sitio = ancho - g.inicioDeLaTabla;
    const op = suave(sitio, anchoGuia + 8 * u, anchoGuia + 24 * u) * (1 - g.opacidadDeTabla);
    return op > 0.01 ? { j, texto, y: filasMedidas.centros[i], op, chica: datos.grupos[j]?.chica ?? false } : null;
  })();

  const estilo = {
    "--tb-cols": ng,
    "--tb-filas": datos.filas.length,
    ...(g
      ? {
          gridTemplateColumns: `${px(g.rotulo)} ${px(g.columnaDelEje)} repeat(${ng}, ${px(g.columna)})`,
          "--tb-eje": px(g.eje),
          "--tb-col": px(g.columna),
          "--tb-col-ambos": px(g.columnaEnAmbos),
          "--tb-op-tabla": g.opacidadDeTabla,
          "--tb-op-leyenda": g.opacidadDeLeyenda,
          "--tb-letra-cifra": px(g.letraDeCifra),
          "--tb-letra-guia": px(g.letraDeCifraEnAmbos),
          "--tb-letra": px(letra),
          "--tb-radio": px(g.radio),
          "--tb-alto-desvio": px(altoDelDesvio),
          "--tb-dec": px(dec),
          "--tb-lineas-cabeza": lineasDeCabeza,
          "--tb-alto-leyenda": px(lineasDeLeyenda * 1.3 * letra + 4 * (lineasDeLeyenda - 1) + 8),
        }
      : {}),
  } as CSSProperties;

  const total = datos.total;
  return (
    <div
      ref={caja}
      className={`tb-puntos${g ? " is-medido" : ""}${rep.arrastrando ? " is-arrastre" : ""}`}
      style={estilo}
      data-reparto={rep.visto}
      data-reparto-t={Math.round(rep.t * 100) / 100}
      data-qa-geometry-group="comparado-puntos"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="tb-puntos-cab">
        <span className="tb-puntos-esquina" data-qa-geometry-capacity="owned">
          {conLeyenda ? (
            // En Gráfico, los grupos con su base y el Total van en una leyenda en el sitio de la cabecera.
            <span className="tb-puntos-leyenda" aria-hidden="true">
              {datos.grupos.map((s, j) => (
                <span key={s.codigo} className={`tb-puntos-ley${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`} style={tonoSegmento(contexto, ia.segmento, s.codigo, j)}>
                  <MarcaDeGrupo forma={formaDeGrupo(j)} trama={s.chica ? trama : null} className="tb-puntos-ley-marca" />
                  <b>{s.etiqueta}</b>
                  {s.base !== null ? <small className={s.chica ? "tb-comparado-chica-casos" : undefined}>{`, ${formatoCasos(s.base)}`}</small> : null}
                </span>
              ))}
              {total ? (
                <span className="tb-puntos-ley is-total">
                  <i className="tb-puntos-col-raya" />
                  <b>{total.rotulo}</b>
                  {total.base !== null ? <small>{`, ${formatoCasos(total.base)}`}</small> : null}
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
        <Cabeza clase="is-total" titulo={total ? `${total.rotulo}${total.base !== null ? `: ${formatoCasos(total.base)}` : ""}` : undefined}>
          <CabezaDelTotal datos={datos} />
        </Cabeza>
        {datos.grupos.map((s, j) => (
          <Cabeza key={s.codigo} clase={atenuada(ia.resaltado, ia.segmento, s.codigo) ? "is-atenuado" : ""} estilo={tonoSegmento(contexto, ia.segmento, s.codigo, j)} titulo={tituloDeGrupo(s)}>
            <CabezaDeGrupo s={s} j={j} trama={trama} />
          </Cabeza>
        ))}
      </div>
      {filas.map(({ f, celdas, textos, total: textoTotal }) => {
        const posiciones = celdas.map((c) => (publicable(c) ? posicionEnRango(c.valor, rango) : null));
        const desvios = desviosDePuntos(posiciones, radio);
        const hilo = hiloDe(posiciones);
        const xt = publicable(f.total) ? posicionEnRango(f.total.valor, rango) : null;
        const fuera = atenuada(ia.resaltado, ia.variable, f.codigo);
        const junto: CifraJuntoAlPunto[] =
          g && conLeyenda
            ? cifrasJuntoALosPuntos({
                puntos: posiciones.flatMap((p, j) => (p === null ? [] : [{ j, x: p * g.eje, desvio: desvios[j] * altoDelDesvio }])),
                total: xt !== null ? xt * g.eje : null,
                radio: g.radio,
                paso,
                letra: letraJunto,
                u,
                anchoDe: (j) => {
                  const c = celdas[j];
                  return publicable(c) ? medir(fmt(c.valor), 700, letraJunto) : 0;
                },
                desde: -4 * u,
                // Hasta el divisor, que en Gráfico queda al borde derecho de la caja.
                hasta: ancho - BORDE_DEL_DIVISOR - 12 - g.rotulo,
              })
            : [];
        return (
          <div key={`${f.codigo ?? "x"}-${f.etiqueta}`} className={`tb-puntos-fila${fuera ? " is-atenuado" : ""}`} data-ancla={f.codigo ?? undefined}>
            <span className="tb-puntos-rot" title={f.etiqueta || undefined}>
              {f.rotulo ?? f.etiqueta}
            </span>
            <span className="tb-puntos-eje" aria-hidden="true">
              {marcas.map((m) => (
                <i key={m} className="tb-puntos-guia" style={{ left: pct(posicionEnRango(m, rango)) }} />
              ))}
              <i className="tb-puntos-pista" />
              {hilo ? <i className="tb-puntos-hilo" style={{ left: pct(hilo.desde), width: pct(hilo.hasta - hilo.desde) }} /> : null}
              {xt !== null ? <i className="tb-puntos-total" style={{ left: pct(xt) }} /> : null}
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
              {junto.map((q) => {
                const c = celdas[q.j];
                return publicable(c) ? (
                  <small key={q.j} className="tb-puntos-junto" style={{ left: px(q.x), top: `calc(50% + ${px(q.y)})` }}>
                    {fmt(c.valor)}
                  </small>
                ) : null;
              })}
            </span>
            <span className="tb-puntos-cifra is-total" aria-hidden={conTabla ? undefined : true}>
              {conTabla && f.total ? <CifraAlineada texto={textoTotal} /> : null}
            </span>
            {datos.grupos.map((s, j) => {
              const c = celdas[j];
              const causa = publicable(c) ? null : textoDeCifra(c, r, 1, contexto).causa;
              return (
                <span key={s.codigo} className={`tb-puntos-cifra${s.chica ? " is-chica" : ""}`} title={causa ?? undefined} aria-hidden={conTabla ? undefined : true}>
                  {conTabla ? <CifraAlineada texto={textos[j]} /> : null}
                </span>
              );
            })}
          </div>
        );
      })}
      <div className="tb-puntos-pie" aria-hidden="true">
        <span />
        <span className="tb-puntos-eje-marcas">
          {marcas.map((m) => {
            // La marca que no cabe centrada en su sitio (la del techo, con el eje hasta el borde) termina en él.
            const x = posicionEnRango(m, rango);
            const fin = !!g && g.rotulo + x * g.eje + medir(marcaDelEje(m, promedio), 400, letra * 0.885) / 2 > ancho - 2;
            return (
              <small key={m} className={fin ? "is-fin" : undefined} style={{ left: pct(x) }}>
                {marcaDelEje(m, promedio)}
              </small>
            );
          })}
        </span>
      </div>
      {guia && g ? (
        <span
          className={`tb-puntos-guia-cifra${guia.chica ? " is-chica" : ""}`}
          aria-hidden="true"
          style={{ ...tonoSegmento(contexto, ia.segmento, datos.grupos[guia.j].codigo, guia.j), left: px(g.inicioDeLaTabla + 8 * u), top: px(guia.y), opacity: guia.op } as CSSProperties}
        >
          <MarcaDeGrupo forma={formaDeGrupo(guia.j)} trama={guia.chica ? trama : null} />
          {guia.texto}
        </span>
      ) : null}
      {g && filasMedidas ? (
        <Divisor
          x={Math.min(g.divisor, ancho - BORDE_DEL_DIVISOR)}
          t={rep.t}
          imanes={g.imanes}
          arrastrando={rep.arrastrando}
          alArrastrar={(t, y) => {
            rep.arrastrar(t);
            setPuntero(y);
          }}
          alSoltar={() => {
            setPuntero(null);
            rep.soltar();
          }}
          alPoner={rep.poner}
          arriba={filasMedidas.arriba - 6}
          alto={filasMedidas.alto + 12}
        />
      ) : null}
    </div>
  );
}
