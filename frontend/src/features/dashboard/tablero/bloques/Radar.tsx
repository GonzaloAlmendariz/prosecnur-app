/**
 * Radar: compara tres o más preguntas de una misma escala, un eje por
 * pregunta (prototipo aprobado, `bloques.js`, `radar`; `22-v14-lec2-radar`).
 *
 * El valor de cada eje es el indicador de su parte (`indicador.ts`): el
 * promedio o el porcentaje de una opción o agrupación. Un vértice sin cifra
 * publicable (oculta, o base de 5 a 29) no se dibuja: el contorno se corta
 * ahí y la lista de valores dice la causa. Con `comparar_total` y un filtro,
 * el total del estudio va como contorno de referencia, punteado.
 *
 * Los nombres de los ejes son texto HTML sobre el dibujo y no texto de SVG:
 * así siguen la letra por rol de la superficie y no hace falta una excepción
 * del contrato `letraPorRol`. La lista de valores, a la derecha, es también el
 * equivalente accesible del dibujo. No calcula nada.
 */

import { useRef, type CSSProperties } from "react";
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";
import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { cifraDePartida, pieDeLaCifra } from "./cifraDePartida";
import { useDetalleDelBloque, type MarcaDelDetalle, type PropsDeMarca } from "./detalleDelBloque";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, ParteDeResultado } from "../modelo/tipos";
import { BloqueMarco, segunCarga } from "./BloqueMarco";
import { causaCortaDeFila } from "./causas";
import { EstadoPorCompletar, EstadoVacio, LeyendaDeEstados } from "./estados";
import {
  celdaDelIndicador,
  dibujable,
  escalaDelIndicador,
  leyendaDeHuecos,
  nombreAccesibleDelGrafico,
  nombreDelIndicador,
  posicionEnEscala,
  type EscalaDelIndicador,
  type QueSeCompara,
} from "./indicador";
import { comparaConTotal } from "./marcas/MarcaTotal";
import { partesQueDistinguen, rotulosQueDistinguen } from "../modelo/rotulos";
import { baseDePartes, nombreDePregunta, partesDe } from "./partes";
import { colorDeLaCifra } from "./colorDeOpcion";
import { tonoSegmento } from "./Cruce";
import { columnasDelCalor } from "./MapaCalor";
import { escalaDelRadar, rotulosDeLosAnillos } from "./topeDelRadar";

export const MINIMO_DE_EJES = 3;
const RADIO = 44;
/** A cuántos radios del centro va el nombre de cada eje. */
const LUGAR_DEL_NOMBRE = 1.1;
/** Hasta cuántos ejes llevan su nombre en el dibujo; con más, cada eje lleva su número y el nombre va en la lista. */
const EJES_CON_NOMBRE = 8;

/** Ángulo del eje i de n, empezando arriba. */
const angulo = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
const punto = (i: number, n: number, f: number) => ({ x: 50 + Math.cos(angulo(i, n)) * RADIO * f, y: 50 + Math.sin(angulo(i, n)) * RADIO * f });

/**
 * Dónde va el rótulo del anillo `f`, en % del dibujo: en la bisectriz entre el último eje y el primero (arriba a la
 * izquierda, lejos del nombre del eje de arriba), a la distancia del vértice del anillo y no en el medio de su lado.
 * En el medio del lado, con tres ejes, dos anillos quedaban a la mitad de distancia entre sí y sus rótulos se pisaban
 * (barrido del 2026-11-25); en la bisectriz, cada rótulo dista del siguiente lo mismo con cualquier número de ejes.
 */
export function lugarDelRotuloDeAnillo(n: number, f: number, radio = RADIO): { x: number; y: number } {
  const a = angulo(n - 0.5, n);
  return { x: 50 + Math.cos(a) * radio * f, y: 50 + Math.sin(a) * radio * f };
}

/** El valor de cada anillo junto al anillo: así se lee el tope del dibujo sin consultar la lista. */
export function RotulosDeAnillos({ escala, porcentaje, n, radio = RADIO }: { escala: EscalaDelIndicador; porcentaje: boolean; n: number; radio?: number }) {
  return (
    <>
      {rotulosDeLosAnillos(escala, porcentaje).map(({ f, texto }) => {
        const p = lugarDelRotuloDeAnillo(n, f, radio);
        return (
          <span key={f} className="tb-radar-anillo-rot" data-anillo={f < 1 ? "interior" : "exterior"} aria-hidden="true" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            {texto}
          </span>
        );
      })}
    </>
  );
}

/**
 * Tramos del contorno: grupos de vértices seguidos con cifra. Si todos tienen
 * cifra, un polígono cerrado; si falta alguno, líneas que se cortan en él.
 */
export function tramosDelContorno(valores: readonly (number | null)[]): { cerrado: boolean; tramos: number[][] } {
  if (valores.every((v) => v !== null)) return { cerrado: true, tramos: [valores.map((_, i) => i)] };
  const tramos: number[][] = [];
  let actual: number[] = [];
  valores.forEach((v, i) => {
    if (v === null) {
      if (actual.length) tramos.push(actual);
      actual = [];
    } else actual.push(i);
  });
  if (actual.length) {
    // El último tramo continúa en el primero si el primer vértice tiene cifra (el contorno da la vuelta).
    if (tramos.length && valores[0] !== null) tramos[0] = [...actual, ...tramos[0]];
    else tramos.push(actual);
  }
  return { cerrado: false, tramos };
}

function textoDeValor(c: Celda | undefined, escala: EscalaDelIndicador, minimo: ContextoDeBloque["minimo"], r: ParteDeResultado["resultado"]): string {
  if (dibujable(c)) return escala.tipo === "promedio" ? formatoDecimal(c.valor, 2) : formatoPorcentaje(c.valor, 0);
  if (c?.estado === "base_insuficiente") return `${formatoCasos(c.n)}, sin porcentaje`;
  return c ? causaCortaDeFila(c, r, minimo) : "Sin cifra";
}

type Cuerpo = {
  bloque: Bloque;
  partes: ParteDeResultado[];
  que: QueSeCompara;
  contexto: ContextoDeBloque;
  conTotal: boolean;
  marca: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
};

function Dibujo({ bloque, partes, que, contexto, conTotal, marca }: Cuerpo) {
  const n = partes.length;
  // Los valores que no caben junto al dibujo salen enteros, con "y N más" (`BarrasEnLaCelda.ts`): en el lienzo la lista
  // no se desplaza y las preguntas de abajo quedaban bajo el borde del bloque sin aviso (tanda 10, 2026-12-09).
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  const escala = escalaDelIndicador(partes.map((p) => p.resultado), que);
  const celdas = partes.map((p) => celdaDelIndicador(p.resultado, que, null));
  const celdasTotal = conTotal ? partes.map((p) => (p.resultado.total ? celdaDelIndicador(p.resultado.total, que, null) : undefined)) : [];
  // En porcentaje, de 0 al escalón que alcanza a la mayor cifra (con el Total, si se dibuja): `topeDelRadar.ts`.
  const dibujo = escalaDelRadar(escala, [...celdas, ...celdasTotal].filter(dibujable).map((c) => c.valor));
  const valores = celdas.map((c) => (dibujable(c) ? posicionEnEscala(c.valor, dibujo) : null));
  const totales = celdasTotal.map((t) => (dibujable(t) ? posicionEnEscala(t.valor, dibujo) : null));
  const nombres = partes.map((p) => nombreDePregunta(bloque, p, contexto.rotulos));
  // En el dibujo y en la lista, la parte que distingue a cada pregunta (sin el comienzo que comparten); el enunciado
  // entero queda al pasar el puntero y en el nombre accesible del dibujo.
  const entradas = partes.map((p, i) => ({ clave: p.clave, enunciado: nombres[i] }));
  const cortos = rotulosQueDistinguen(entradas);
  // En la lista, la parte distintiva solo si las preguntas comparten el comienzo; si no, el nombre entero, como antes.
  const enLista = partesQueDistinguen(entradas);
  const contorno = (vals: readonly (number | null)[], clase: string) => {
    const { cerrado, tramos } = tramosDelContorno(vals);
    return tramos.map((t, k) => {
      const pts = t.map((i) => punto(i, n, vals[i] ?? 0)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
      // La clave lleva los vértices: con otro filtro el contorno se vuelve a montar y aparece por opacidad.
      return cerrado ? <polygon key={`${k}-${pts}`} className={`${clase} tb-aparece`} points={pts} /> : <polyline key={`${k}-${pts}`} className={`${clase} tb-aparece`} points={pts} />;
    });
  };
  const huecos = valores.some((v) => v === null);
  const nombre = nombreDelIndicador(partes.map((p) => p.resultado), que);
  // Con colores elegidos para la lista, el contorno lleva el color de la opción que se compara.
  const deLista = colorDeLaCifra(contexto, partes[0]?.clave, que?.tipo === "codigo" ? que.codigo : null);
  return (
    <>
      {conTotal ? (
        <ul className="tb-escala-ley" aria-hidden="true">
          <li className="tb-radar-ley-total">
            <i />
            Total del estudio
          </li>
          <li>
            <i />
            Con el filtro
          </li>
        </ul>
      ) : null}
      <div className="tb-radar" data-ejes={n > EJES_CON_NOMBRE ? "numerados" : "nombrados"} style={deLista ? ({ "--tb-barra": deLista } as CSSProperties) : undefined} data-qa-geometry-group="radar" data-qa-geometry-contract="intrinsic">
        {/* El marco cede ancho y alto; el dibujo conserva su proporción dentro (bloques.css). */}
        <div className="tb-radar-marco">
        <div
          className="tb-radar-dibujo"
          data-qa-geometry-group="radar-rotulos"
          data-qa-geometry-contract="intrinsic"
          role="img"
          aria-label={nombreAccesibleDelGrafico("Radar", nombre, partes.map((p, i) => [nombres[i], textoDeValor(celdas[i], escala, contexto.minimo, p.resultado)] as const))}
        >
          <svg viewBox="0 0 100 100" focusable="false">
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <polygon
                key={f}
                className="tb-radar-anillo"
                points={partes.map((_, i) => punto(i, n, f)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ")}
              />
            ))}
            {partes.map((_, i) => {
              const p = punto(i, n, 1);
              return <line key={i} className="tb-radar-eje" x1="50" y1="50" x2={p.x.toFixed(2)} y2={p.y.toFixed(2)} />;
            })}
            {conTotal ? contorno(totales, "tb-radar-serie is-total") : null}
            {contorno(valores, "tb-radar-serie")}
            {valores.map((v, i) => {
              if (v === null) return null;
              const p = punto(i, n, v);
              const c = celdas[i];
              return (
                <circle
                  key={`${i}-${v.toFixed(4)}`}
                  className="tb-radar-punto tb-aparece"
                  cx={p.x.toFixed(2)}
                  cy={p.y.toFixed(2)}
                  r="1.4"
                  {...(c ? marca({ celda: { ...c, etiqueta: nombres[i] }, resultado: partes[i].resultado, categoria: null }, false) : {})}
                />
              );
            })}
          </svg>
          <RotulosDeAnillos escala={dibujo} porcentaje={escala.tipo === "proporcion"} n={n} />
          {nombres.map((completo, i) => {
            const nm = cortos.get(partes[i].clave) || completo;
            const p = punto(i, n, LUGAR_DEL_NOMBRE);
            const c = Math.cos(angulo(i, n));
            const alinear = Math.abs(c) < 0.25 ? "centro" : c > 0 ? "izquierda" : "derecha";
            return (
              // El rótulo lateral llega hasta el borde del dibujo más su holgura y no más: no sale del bloque.
              <span
                key={i}
                className="tb-radar-rot"
                data-qa-geometry-member=""
                data-n={i + 1}
                data-alinear={alinear}
                data-vertical={alinear !== "centro" ? undefined : p.y < 50 ? "arriba" : "abajo"}
                style={{ left: `${p.x}%`, top: `${p.y}%`, maxWidth: alinear === "centro" ? "60%" : `calc(${(alinear === "derecha" ? p.x : 100 - p.x).toFixed(1)}% + var(--tb-radar-holgura))` } as CSSProperties}
                title={completo}
              >
                <span>{nm}</span>
              </span>
            );
          })}
        </div>
        </div>
        <ol ref={lista} className="tb-radar-valores" aria-label={nombre || "Valores"} data-tb-lista="">
          {partes.map((p, i) => {
            const c = celdas[i];
            const t = conTotal && p.resultado.total ? celdaDelIndicador(p.resultado.total, que, null) : undefined;
            return (
              <li
                key={p.clave}
                data-n={i + 1}
                className={dibujable(c) ? undefined : "is-sin-cifra"}
                {...(c ? marca({ celda: { ...c, etiqueta: nombres[i] }, resultado: p.resultado, categoria: null }) : {})}
              >
                <span title={nombres[i]}>{enLista?.get(p.clave) ?? nombres[i]}</span>
                <b>{textoDeValor(c, escala, contexto.minimo, p.resultado)}</b>
                {dibujable(t) ? <small>{`Total ${escala.tipo === "promedio" ? formatoDecimal(t.valor, 2) : formatoPorcentaje(t.valor, 0)}`}</small> : null}
              </li>
            );
          })}
        </ol>
      </div>
      <LeyendaDeEstados
        texto={
          huecos
            ? leyendaDeHuecos(
                celdas.filter((c) => !dibujable(c)),
                `Sin vértice donde la cifra no se publica: menos de ${contexto.minimo.suprimir} casos, base de ${contexto.minimo.suprimir} a ${contexto.minimo.insuficiente - 1} casos o una cifra que permitiría deducir otra.`,
                "Sin vértice en las preguntas sin casos con este filtro.",
              )
            : null
        }
      />
    </>
  );
}

/**
 * Radar con un cruce (`consulta.cruce`): el motor parte cada pregunta por los grupos y no hay cifra sin grupo. Un
 * contorno por grupo, en el color de su grupo, con la leyenda arriba y, en la lista, la cifra de cada grupo por eje.
 */
function DibujoPorGrupo({ bloque, partes, que, contexto }: Omit<Cuerpo, "conTotal" | "marca">) {
  const n = partes.length;
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  const grupos = columnasDelCalor(partes);
  const segmento = bloque.consulta?.cruce ?? null;
  const escala = escalaDelIndicador(partes.map((p) => p.resultado), que);
  const nombres = partes.map((p) => nombreDePregunta(bloque, p, contexto.rotulos));
  const entradas = partes.map((p, i) => ({ clave: p.clave, enunciado: nombres[i] }));
  const cortos = rotulosQueDistinguen(entradas);
  const enLista = partesQueDistinguen(entradas);
  const porGrupo = grupos.map((g) => partes.map((p) => celdaDelIndicador(p.resultado, que, g.codigo)));
  // El mismo tope para todos los grupos: los contornos se comparan sobre una sola escala.
  const dibujo = escalaDelRadar(escala, porGrupo.flat().filter(dibujable).map((c) => c.valor));
  const series = grupos.map((g, j) => {
    const celdas = porGrupo[j];
    return { g, j, celdas, valores: celdas.map((c) => (dibujable(c) ? posicionEnEscala(c.valor, dibujo) : null)) };
  });
  const nombre = nombreDelIndicador(partes.map((p) => p.resultado), que);
  const todas = series.flatMap((s) => s.celdas);
  return (
    <>
      <ul className="tb-escala-ley" aria-hidden="true">
        {grupos.map((g, j) => (
          <li key={g.codigo} style={tonoSegmento(contexto, segmento, g.codigo, j)} title={g.base !== null ? `${g.etiqueta}: ${formatoCasos(g.base)}` : g.etiqueta}>
            <i />
            {g.etiqueta}
          </li>
        ))}
      </ul>
      <div className="tb-radar is-por-grupo" data-ejes={n > EJES_CON_NOMBRE ? "numerados" : "nombrados"} data-qa-geometry-group="radar" data-qa-geometry-contract="intrinsic">
        <div className="tb-radar-marco">
          <div
            className="tb-radar-dibujo"
            data-qa-geometry-group="radar-rotulos"
            data-qa-geometry-contract="intrinsic"
            role="img"
            aria-label={nombreAccesibleDelGrafico(
              "Radar",
              nombre,
              series.flatMap((s) => partes.map((p, i) => [`${nombres[i]}, ${s.g.etiqueta}`, textoDeValor(s.celdas[i], escala, contexto.minimo, p.resultado)] as const)),
            )}
          >
            <svg viewBox="0 0 100 100" focusable="false">
              {[0.25, 0.5, 0.75, 1].map((f) => (
                <polygon key={f} className="tb-radar-anillo" points={partes.map((_, i) => punto(i, n, f)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ")} />
              ))}
              {partes.map((_, i) => {
                const p = punto(i, n, 1);
                return <line key={i} className="tb-radar-eje" x1="50" y1="50" x2={p.x.toFixed(2)} y2={p.y.toFixed(2)} />;
              })}
              {series.map((s) => {
                const { cerrado, tramos } = tramosDelContorno(s.valores);
                return (
                  <g key={s.g.codigo} className="tb-radar-serie is-grupo" data-grupo={s.g.codigo} style={tonoSegmento(contexto, segmento, s.g.codigo, s.j)}>
                    {tramos.map((t, k) => {
                      const pts = t.map((i) => punto(i, n, s.valores[i] ?? 0)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
                      return cerrado ? <polygon key={k} points={pts} /> : <polyline key={k} points={pts} />;
                    })}
                    {s.valores.map((v, i) => {
                      if (v === null) return null;
                      const p = punto(i, n, v);
                      return <circle key={i} className="tb-radar-punto" cx={p.x.toFixed(2)} cy={p.y.toFixed(2)} r="1.2" />;
                    })}
                  </g>
                );
              })}
            </svg>
            <RotulosDeAnillos escala={dibujo} porcentaje={escala.tipo === "proporcion"} n={n} />
            {nombres.map((completo, i) => {
              const nm = cortos.get(partes[i].clave) || completo;
              const p = punto(i, n, LUGAR_DEL_NOMBRE);
              const c = Math.cos(angulo(i, n));
              const alinear = Math.abs(c) < 0.25 ? "centro" : c > 0 ? "izquierda" : "derecha";
              return (
                <span
                  key={i}
                  className="tb-radar-rot"
                  data-qa-geometry-member=""
                  data-n={i + 1}
                  data-alinear={alinear}
                  data-vertical={alinear !== "centro" ? undefined : p.y < 50 ? "arriba" : "abajo"}
                  style={{ left: `${p.x}%`, top: `${p.y}%`, maxWidth: alinear === "centro" ? "60%" : `calc(${(alinear === "derecha" ? p.x : 100 - p.x).toFixed(1)}% + var(--tb-radar-holgura, 84px))` } as CSSProperties}
                  title={completo}
                >
                  <span>{nm}</span>
                </span>
              );
            })}
          </div>
        </div>
        <ol ref={lista} className="tb-radar-valores" aria-label={nombre || "Valores"} data-tb-lista="">
          {partes.map((p, i) => (
            <li key={p.clave} data-n={i + 1}>
              <span title={nombres[i]}>{enLista?.get(p.clave) ?? nombres[i]}</span>
              <div className="tb-radar-grupos">
                {series.map((s) => (
                  <b key={s.g.codigo} style={tonoSegmento(contexto, segmento, s.g.codigo, s.j)} title={s.g.etiqueta} className={dibujable(s.celdas[i]) ? undefined : "is-sin-cifra"}>
                    <i aria-hidden="true" />
                    {textoDeValor(s.celdas[i], escala, contexto.minimo, p.resultado)}
                  </b>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <LeyendaDeEstados
        texto={
          todas.some((c) => !dibujable(c))
            ? leyendaDeHuecos(
                todas.filter((c) => !dibujable(c)),
                `Sin vértice donde la cifra no se publica: menos de ${contexto.minimo.suprimir} casos, base de ${contexto.minimo.suprimir} a ${contexto.minimo.insuficiente - 1} casos o una cifra que permitiría deducir otra.`,
                "Sin vértice en las preguntas sin casos con este filtro.",
              )
            : null
        }
      />
    </>
  );
}

export function Radar({ bloque, carga, contexto, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const lectura = r ? partesDe(bloque, r) : null;
  // Sin cifra elegida parte de la suma favorable en una escala, o de la primera opción (`cifraDePartida.ts`).
  const { que, partes, partida } = cifraDePartida(bloque, lectura?.estado === "partes" ? lectura.partes : [], contexto);
  const nombre = nombreDelIndicador(partes.map((p) => p.resultado), que);
  const conTotal = !!r && comparaConTotal(!!bloque.consulta?.comparar_total, partes[0]?.resultado.corte ?? r.corte);
  const bases = baseDePartes(
    partes.map((p) => p.resultado.base).filter((b): b is number => b !== null),
    formatoCasos,
    formatoEntero,
  );
  const pie = [pieDeLaCifra(nombre, que, partida), bases].filter(Boolean).join(". ");
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={pie || null} avisos={r ? [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)] : []} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res || !lectura) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
          if (lectura.estado === "sin_partes") return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula varias preguntas en un bloque." />;
          if (lectura.partes.length < MINIMO_DE_EJES) {
            return <EstadoVacio titulo="Faltan preguntas" detalle={`El radar compara al menos ${MINIMO_DE_EJES} preguntas de la misma escala.`} />;
          }
          if (!que) return <EstadoPorCompletar titulo="Sin cifra elegida" instruccion="La opción, la agrupación o el promedio que se compara se elige en el panel." modo={contexto.modo} />;
          // Con un cruce, el motor no publica cifra sin grupo: un contorno por grupo.
          if (bloque.consulta?.cruce && columnasDelCalor(partes).length) return <DibujoPorGrupo bloque={bloque} partes={partes} que={que} contexto={contexto} />;
          return <Dibujo bloque={bloque} partes={partes} que={que} contexto={contexto} conTotal={conTotal} marca={marca} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
