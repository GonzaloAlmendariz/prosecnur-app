/**
 * Una cifra por grupo en lista (prototipo `dibujo-barras.js`, `D.lista`), repartida entre la barra y su tabla (los
 * nombres, las bases y la cifra) en cualquier `t`: hacia Gráfico, la base pasa debajo del nombre y la barra gana su
 * columna; hacia Tabla, la barra queda como una tira y crecen nombres y cifras. Solo con hasta 6 grupos de nombres
 * cortos (`listaReparte`); con más, la lista no ofrece reparto y se dibuja como siempre.
 *
 * Barra (o punto en la escala entera, en un promedio) en un solo tono, con la línea del Total. No calcula ninguna cifra.
 */

import { useRef, type CSSProperties } from "react";
import type { ContextoDeBloque } from "../../../modelo/contratoVista";
import { formatoCasos, formatoEntero } from "../../../modelo/formato";
import type { Celda, Resultado } from "../../../modelo/tipos";
import { tituloDeGrupo } from "../../baseDeGrupo";
import { categoriaDe, type Interaccion } from "../../Cruce";
import { atenuada } from "../../detalleDelBloque";
import type { CifrasPorGrupo } from "../cifras";
import type { DatosComparados } from "../comparado";
import { Cifra, MarcaDeGrupo, textoDeCifra } from "../piezas";
import { marcasDelRango, posicionEnRango, rangoDeLista } from "../puntos";
import { Divisor } from "./Divisor";
import { geometriaDeLista, unidadDeLetra } from "./geometriaDelReparto";
import { useFilas, useMedidaDeLaCaja, useMedidor } from "./medida";
import { listaReparte, type Reparto } from "./reparto";
import { useReparto } from "./useReparto";
import "./reparto.css";

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;
const pct = (x: number): string => `${x * 100}%`;
const px = (x: number): string => `${Math.round(x * 100) / 100}px`;

export type ListaProps = {
  r: Resultado;
  datos: DatosComparados;
  cifras: CifrasPorGrupo;
  decimales: number;
  contexto: ContextoDeBloque;
  ia: Interaccion;
  trama: string;
  reparto?: Reparto | null;
  alReparto?: (r: Reparto) => void;
};

export function Lista({ r, datos, cifras, decimales, contexto, ia, trama, reparto, alReparto }: ListaProps) {
  const caja = useRef<HTMLDivElement | null>(null);
  const { ancho, letra, familia } = useMedidaDeLaCaja(caja);
  const medir = useMedidor(familia);
  const filasMedidas = useFilas(caja, ".tb-lista-fila");
  const promedio = cifras.escala.tipo === "promedio";
  const rango = rangoDeLista(cifras.escala);
  const vt = publicable(cifras.total) ? cifras.total.valor : null;
  const xt = vt !== null ? posicionEnRango(vt, rango) : null;
  const total = datos.resultadoTotal && cifras.total ? textoDeCifra(cifras.total, datos.resultadoTotal, decimales, contexto) : null;
  const rotuloTotal = datos.total && total?.texto ? `${datos.total.rotulo} ${total.texto}${datos.total.base !== null ? `, ${formatoCasos(datos.total.base)}` : ""}` : null;
  const marcas = promedio ? marcasDelRango(rango, 5) : [];

  const reparte = listaReparte(cifras.grupos.map((x) => x.grupo.etiqueta));
  const medido = reparte && ancho > 0 && letra > 0;
  const u = unidadDeLetra(letra);
  const leyenda = letra * 0.885;
  const anchoDeNombres = medido ? Math.max(0, ...cifras.grupos.map((x) => medir(x.grupo.etiqueta, 500, letra))) : 0;
  const anchoDeBases = medido ? Math.max(0, ...cifras.grupos.map((x) => (x.grupo.base !== null ? medir(formatoCasos(x.grupo.base), 400, leyenda) : 0))) : 0;
  const rep = useReparto({ pedido: reparte ? reparto : null, alPedir: alReparto, inicial: "ambos", medido, reducido: contexto.movimientoReducido, superficie: caja });
  const g = medido ? geometriaDeLista({ ancho, u, anchoDeNombres, anchoDeBases, t: rep.t }) : null;

  const estilo = {
    "--tb-filas": datos.grupos.length,
    "--tb-total": xt ?? 0,
    ...(g
      ? {
          gridTemplateColumns: `${px(g.nombre)} ${px(g.base)} ${px(g.eje)} ${px(g.cifra)}`,
          "--tb-escala-nombre": g.escalaDeNombre,
          "--tb-escala-cifra": g.escalaDeCifra,
          "--tb-op-base-lado": g.opacidadDeBaseAlLado,
          "--tb-op-base-abajo": g.opacidadDeBaseAbajo,
          "--tb-sube-nombre": px(g.subeElNombre),
          "--tb-corre-base": px(g.corrimientoDeBase),
        }
      : {}),
  } as CSSProperties;

  return (
    <div
      ref={caja}
      className={`tb-lista${promedio ? " is-promedio" : ""}${g ? " is-medido" : ""}${rep.arrastrando ? " is-arrastre" : ""}`}
      style={estilo}
      data-reparto={reparte ? rep.visto : undefined}
      data-reparto-t={reparte ? Math.round(rep.t * 100) / 100 : undefined}
      data-qa-geometry-group="comparado-lista"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="tb-lista-cab">
        <span className="tb-lista-esquina" data-qa-geometry-capacity="owned" />
        <span className="tb-lista-eje-cab">
          {rotuloTotal && xt !== null ? (
            <small className={`tb-lista-total-rot${xt < 0.2 ? " is-inicio" : xt > 0.8 ? " is-fin" : ""}`} style={{ left: pct(xt) }}>
              {rotuloTotal}
            </small>
          ) : null}
        </span>
      </div>
      {cifras.grupos.map(({ grupo: s, celda: c }, j) => {
        const v = publicable(c) ? posicionEnRango(c.valor, rango) : null;
        const t = textoDeCifra(c, r, decimales, contexto);
        const fuera = atenuada(ia.resaltado, ia.segmento, s.codigo);
        const marca = c ? ia.marca({ celda: { ...c, etiqueta: s.etiqueta }, resultado: r, categoria: categoriaDe(ia, c.codigo) }, false) : {};
        const casos = s.base !== null ? formatoCasos(s.base) : "";
        return (
          <div key={s.codigo} className={`tb-lista-fila${s.chica ? " is-chica" : ""}${fuera ? " is-atenuado" : ""}`} data-cmp-g={j}>
            <span className="tb-lista-rot" title={tituloDeGrupo(s)}>
              {s.etiqueta}
            </span>
            <small className={`tb-lista-base${s.chica ? " tb-comparado-chica-casos" : ""}`} aria-hidden={g && g.opacidadDeBaseAlLado < 0.5 ? true : undefined}>
              {casos}
            </small>
            {g && g.opacidadDeBaseAbajo > 0.01 && casos ? (
              <small className={`tb-lista-base-abajo${s.chica ? " tb-comparado-chica-casos" : ""}`} aria-hidden={g.opacidadDeBaseAbajo < 0.5 ? true : undefined}>
                {casos}
              </small>
            ) : null}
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
              <Cifra texto={t.texto} lector={t.lector} />
            </b>
          </div>
        );
      })}
      {promedio ? (
        <div className="tb-lista-pie" aria-hidden="true">
          <span className="tb-lista-eje-marcas">
            {marcas.map((m) => (
              <small key={m} style={{ left: pct(posicionEnRango(m, rango)) }}>
                {formatoEntero(m)}
              </small>
            ))}
          </span>
        </div>
      ) : null}
      {g && filasMedidas ? (
        <Divisor
          x={g.divisor}
          t={rep.t}
          imanes={g.imanes}
          arrastrando={rep.arrastrando}
          alArrastrar={(t) => rep.arrastrar(t)}
          alSoltar={rep.soltar}
          alPoner={rep.poner}
          arriba={filasMedidas.arriba - 6}
          alto={filasMedidas.alto + 12}
        />
      ) : null}
    </div>
  );
}
