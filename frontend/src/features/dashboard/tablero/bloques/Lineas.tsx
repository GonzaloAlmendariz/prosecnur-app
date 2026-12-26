/**
 * Líneas: una línea por pregunta a lo largo de las categorías de un segmento
 * (prototipo aprobado, `series.js`; `22-v18-lec-hab-series-final`).
 *
 * Ningún estudio de referencia tiene olas, así que el eje horizontal no es el
 * tiempo: son las categorías del segmento del bloque, en el orden en que R las
 * escribe (el prototipo pide un filtro con categorías ordenadas, como ciclo o
 * nivel educativo). Cada punto es el indicador de la pregunta en esa
 * categoría (`indicador.ts`). Un punto sin cifra publicable no se dibuja y la
 * línea se corta ahí; una pregunta sin ningún punto queda en la leyenda con su
 * causa. Las marcas del eje vertical encierran las cifras publicadas: son
 * geometría del dibujo, no se publican. No calcula nada.
 *
 * Las líneas son SVG sin texto; los rótulos son HTML. La tabla equivalente
 * lleva las mismas cifras para el lector de pantalla.
 */

import { faltaEnLaConsulta } from "../modelo/consultaIncompleta";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { atenuada, useDetalleDelBloque, type MarcaDelDetalle, type PropsDeMarca } from "./detalleDelBloque";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, ParteDeResultado } from "../modelo/tipos";
import { BloqueMarco, segunCarga } from "./BloqueMarco";
import { causaCortaDeFila } from "./causas";
import { EstadoPorCompletar, EstadoVacio, LeyendaDeEstados } from "./estados";
import { cifraDePartida, pieDeLaCifra } from "./cifraDePartida";
import { celdaDelIndicador, dibujable, escalaDelIndicador, leyendaDeHuecos, nombreAccesibleDelGrafico, nombreDelIndicador, type EscalaDelIndicador, type QueSeCompara } from "./indicador";
import { columnasDelCalor, textoDeCelda } from "./MapaCalor";
import { casosDelGrupo, encabezadoDeGrupo, tituloDeGrupo } from "./baseDeGrupo";
import { TONOS_CATEGORICOS, baseDePartes, nombreDePregunta, partesDe, tonoCategorico } from "./partes";
import { TablaEquivalente } from "./Tabla";
import { colorDeLaCifra } from "./colorDeOpcion";

/** Marcas del eje vertical: pasos de 10 o 20 puntos que encierran los valores (en un promedio, pasos de 0.5 o 1). */
export function marcasDelEje(valores: readonly number[], escala: EscalaDelIndicador): { lo: number; hi: number; marcas: number[] } {
  if (!valores.length) return { lo: escala.min, hi: escala.max, marcas: [escala.min, escala.max] };
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const total = escala.max - escala.min;
  const paso = escala.tipo === "proporcion" ? (max - min > 0.5 ? 0.2 : 0.1) : total > 4 ? 1 : 0.5;
  const margen = escala.tipo === "proporcion" ? 0.02 : 0.1;
  const hi = Math.min(escala.max, Math.ceil((max + margen) / paso) * paso);
  const lo = Math.max(escala.min, Math.floor((min - margen) / paso) * paso);
  const marcas: number[] = [];
  for (let x = lo; x <= hi + 1e-9; x += paso) marcas.push(Math.round(x * 100) / 100);
  return { lo, hi, marcas };
}

/**
 * Lado de la cifra final de cada línea cuando dos terminan casi a la misma
 * altura (menos de `cerca` puntos del alto del dibujo): la de arriba sube y la
 * de abajo baja, para que no se pisen. Geometría del dibujo, no se publica.
 */
export function ladosDeCifrasFinales(finales: readonly { clave: string; y: number }[], cerca = 6): Map<string, "arriba" | "abajo"> {
  const out = new Map<string, "arriba" | "abajo">();
  const orden = [...finales].sort((a, b) => a.y - b.y);
  for (let i = 1; i < orden.length; i++) {
    if (orden[i].y - orden[i - 1].y < cerca) {
      if (!out.has(orden[i - 1].clave)) out.set(orden[i - 1].clave, "arriba");
      out.set(orden[i].clave, "abajo");
    }
  }
  return out;
}

/**
 * Cada cuántas categorías se nombra una en el eje: todas hasta 8; con más, una de cada dos, tres o cinco, para
 * que ningún nombre se parta a media palabra. Las demás quedan en el detalle de cada punto.
 */
/** Un nombre del eje con más caracteres que estos no cabe en la columna de un bloque angosto. */
const NOMBRE_LARGO_DE_EJE = 14;

export function pasoDeNombres(n: number): 1 | 2 | 3 | 5 {
  return n <= 8 ? 1 : n <= 14 ? 2 : n <= 20 ? 3 : 5;
}

/**
 * Las cifras finales que se rotulan sin pisarse. Las líneas que terminan juntas (menos de `cerca` puntos del alto
 * del dibujo entre una y la siguiente) forman un grupo: de un par aislado se rotulan las dos, una arriba y otra
 * abajo (`ladosDeCifrasFinales`); de un grupo mayor, o de un par con otra cifra cerca, la de arriba y, si el grupo
 * es alto, la de abajo. Las demás quedan en el detalle de su punto. Geometría del dibujo, no se publica.
 */
export function cifrasFinalesVisibles(finales: readonly { clave: string; y: number }[], cerca = 12): Set<string> {
  const orden = [...finales].sort((a, b) => a.y - b.y);
  const grupos: { clave: string; y: number }[][] = [];
  for (const f of orden) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && f.y - ultimo[ultimo.length - 1].y < cerca) ultimo.push(f);
    else grupos.push([f]);
  }
  const out = new Set<string>();
  grupos.forEach((g, k) => {
    const primero = g[0];
    const final = g[g.length - 1];
    const antes = k > 0 ? primero.y - grupos[k - 1][grupos[k - 1].length - 1].y : Infinity;
    const despues = k < grupos.length - 1 ? grupos[k + 1][0].y - final.y : Infinity;
    out.add(primero.clave);
    if (g.length === 2 && antes >= 2 * cerca && despues >= 2 * cerca) out.add(final.clave);
    else if (g.length > 2 && final.y - primero.y >= 1.5 * cerca && despues >= 1.5 * cerca) out.add(final.clave);
  });
  return out;
}

/**
 * Lugar de cada cifra final cuando caben todas: las que se pisan se separan `cerca` puntos entre sí, lo menos posible
 * respecto de su punto y sin cambiar su orden. `null` si no caben (alguna se alejaría de su punto más de `tope` puntos o
 * saldría del dibujo): ahí valen `cifrasFinalesVisibles` y `ladosDeCifrasFinales`. Geometría, no se publica.
 */
export function repartoDeCifrasFinales(finales: readonly { clave: string; y: number }[], cerca: number, tope = 1.6 * cerca): Map<string, number> | null {
  const orden = [...finales].sort((a, b) => a.y - b.y);
  // Cada grupo de cifras juntas se reparte alrededor del promedio de sus puntos; si al abrirse toca a otro, se unen.
  const grupos: { suma: number; n: number }[] = [];
  const inicio = (g: { suma: number; n: number }) => g.suma / g.n - ((g.n - 1) * cerca) / 2;
  for (const f of orden) {
    grupos.push({ suma: f.y, n: 1 });
    while (grupos.length > 1) {
      const b = grupos[grupos.length - 1];
      const a = grupos[grupos.length - 2];
      if (inicio(b) - (inicio(a) + (a.n - 1) * cerca) >= cerca) break;
      grupos.splice(-2, 2, { suma: a.suma + b.suma, n: a.n + b.n });
    }
  }
  const lugares = grupos.flatMap((g) => Array.from({ length: g.n }, (_, k) => inicio(g) + k * cerca));
  if (lugares.some((y, i) => Math.abs(y - orden[i].y) > tope || y < -cerca / 2 || y > 100 + cerca / 2)) return null;
  return new Map(orden.map((f, i) => [f.clave, lugares[i]]));
}

const tono = (i: number) => ({ "--tb-tono": TONOS_CATEGORICOS[tonoCategorico(i)] }) as CSSProperties;

function textoCorto(v: number, escala: EscalaDelIndicador) {
  return escala.tipo === "promedio" ? formatoDecimal(v, 2) : formatoDecimal(v * 100, 0);
}

type Cuerpo = {
  bloque: Bloque;
  partes: ParteDeResultado[];
  que: QueSeCompara;
  contexto: ContextoDeBloque;
  resaltado: Resaltado;
  puedeResaltar: boolean;
  marca: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
};

/** Alto en píxeles del dibujo, para separar las cifras finales por lo que mide su letra y no por un porcentaje fijo. */
function useAltoDelDibujo() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [alto, setAlto] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    // Alto de maqueta (`offsetHeight`), no el del rectángulo: en el lienzo de Diseño la página va con `transform: scale`.
    const ro = new ResizeObserver(() => setAlto(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, alto] as const;
}

/** Separación mínima entre dos cifras finales, en puntos del alto del dibujo: 12 o lo que midan 17 px de letra en un
 *  dibujo bajo (a 1024 el dibujo mide 86 px y 12 puntos eran 10 px: "73" y "65" se pisaban). */
export const cercaDeCifras = (altoPx: number): number => (altoPx > 0 ? Math.max(12, (17 / altoPx) * 100) : 12);

/** Alto de una cifra final con su aire: la separación mínima entre dos. */
const ALTO_DE_CIFRA_PX = 15;

function Grafico({ bloque, partes, que, contexto, resaltado, puedeResaltar, marca }: Cuerpo) {
  const [refDibujo, altoDibujo] = useAltoDelDibujo();
  const segmento = bloque.consulta?.cruce ?? null;
  const columnas = columnasDelCalor(partes);
  const escala = escalaDelIndicador(partes.map((p) => p.resultado), que);
  const series = partes.map((p, i) => ({
    clave: p.clave,
    i,
    nombre: nombreDePregunta(bloque, p, contexto.rotulos),
    r: p.resultado,
    celdas: columnas.map((s) => celdaDelIndicador(p.resultado, que, s.codigo)),
  }));
  const valores = series.flatMap((s) => s.celdas.filter(dibujable).map((c) => c.valor));
  const eje = marcasDelEje(valores, escala);
  const n = columnas.length;
  const X = (j: number) => ((j + 0.5) / Math.max(1, n)) * 100;
  const Y = (v: number) => 100 - ((v - eje.lo) / Math.max(1e-6, eje.hi - eje.lo)) * 100;
  const dibujadas = series.filter((s) => s.celdas.some(dibujable));
  // Una sola línea muestra una opción de su pregunta: con colores elegidos para la lista, lleva el de esa opción.
  // Con varias, cada línea es una pregunta y se distinguen con la paleta categórica.
  const deLista = series.length === 1 ? colorDeLaCifra(contexto, series[0].clave, que?.tipo === "codigo" ? que.codigo : null) : null;
  const tonoSerie = (i: number) => (deLista ? ({ "--tb-tono": deLista } as CSSProperties) : tono(i));
  const fuera = series.filter((s) => !s.celdas.some(dibujable));
  const huecos = dibujadas.some((s) => s.celdas.some((c) => !dibujable(c)));
  const finales = dibujadas.flatMap((s) => {
    const j = s.celdas.map((c) => dibujable(c)).lastIndexOf(true);
    const c = s.celdas[j];
    return dibujable(c) && j === n - 1 ? [{ clave: s.clave, y: Y(c.valor) }] : [];
  });
  const cerca = cercaDeCifras(altoDibujo);
  // Con el dibujo medido, todas las cifras finales si caben separadas; si no, las que no se pisan.
  const reparto = altoDibujo > 0 ? repartoDeCifrasFinales(finales, (ALTO_DE_CIFRA_PX / altoDibujo) * 100) : null;
  const conCifraFinal = reparto ? new Set(reparto.keys()) : cifrasFinalesVisibles(finales, cerca);
  const lados = reparto ? new Map<string, "arriba" | "abajo">() : ladosDeCifrasFinales(finales.filter((f) => conCifraFinal.has(f.clave)), cerca);
  /** Cuánto se corre la cifra final respecto de su punto, en px. */
  const corrimiento = (clave: string, y: number) => {
    const lugar = reparto?.get(clave);
    return lugar === undefined || Math.abs(lugar - y) < 0.01 ? undefined : { transform: `translateY(${(((lugar - y) * altoDibujo) / 100).toFixed(1)}px)` };
  };
  const tramos = (celdas: (typeof series)[number]["celdas"]) => {
    const out: string[][] = [];
    let t: string[] = [];
    celdas.forEach((c, j) => {
      if (!dibujable(c)) {
        if (t.length) out.push(t);
        t = [];
      } else t.push(`${X(j).toFixed(2)},${Y(c.valor).toFixed(2)}`);
    });
    if (t.length) out.push(t);
    return out;
  };
  const eq = {
    columnas: ["Pregunta", ...columnas.map(encabezadoDeGrupo)],
    filas: series.map((s) => [
      s.nombre,
      ...s.celdas.map((c, k) =>
        textoDeCelda(
        dibujable(c)
          ? escala.tipo === "promedio"
            ? formatoDecimal(c.valor, 2)
            : formatoPorcentaje(c.valor)
          : c?.estado === "base_insuficiente"
            ? `${formatoCasos(c.n)}, sin porcentaje`
            : c
              ? causaCortaDeFila(c, s.r, contexto.minimo)
              : "Sin cifra",
          columnas[k],
          c,
        ),
      ),
    ]),
  };
  return (
    <>
      <ul className="tb-escala-ley" aria-hidden="true">
        {dibujadas.map((s) => (
          <li key={s.clave} style={tonoSerie(s.i)} title={s.nombre}>
            <i />
            {s.nombre}
          </li>
        ))}
        {fuera.map((s) => (
          <li key={s.clave} className="is-fuera">
            <i />
            {`${s.nombre.replace(/[.:;,]+$/, "")}: sin cifra en ninguna categoría`}
          </li>
        ))}
      </ul>
      <div
        className="tb-lineas"
        role="img"
        aria-label={nombreAccesibleDelGrafico(
          "Gráfico de líneas",
          nombreDelIndicador(partes.map((p) => p.resultado), que),
          eq.filas.map((f) => [f[0], columnas.map((s, j) => `${s.etiqueta} ${f[j + 1]}`).join(", ")] as const),
        )}
      >
        <div ref={refDibujo} className="tb-lineas-plot" data-qa-geometry-group="lineas-puntos" data-qa-geometry-contract="intrinsic">
          {eje.marcas.map((m) => (
            <span key={m} className="tb-lineas-guia" style={{ top: `${Y(m).toFixed(2)}%` }}>
              <small>{textoCorto(m, escala)}</small>
            </span>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
            {dibujadas.flatMap((s) =>
              tramos(s.celdas).map((t, k) => (
                // La clave lleva los puntos: con otro filtro la línea se vuelve a montar y aparece por opacidad mientras los puntos se desplazan.
                <polyline key={`${s.clave}-${k}-${t.join(" ")}`} className="tb-linea tb-aparece" style={tonoSerie(s.i)} points={t.join(" ")} vectorEffect="non-scaling-stroke" />
              )),
            )}
          </svg>
          {dibujadas.flatMap((s) => {
            const ultimo = s.celdas.map((c) => dibujable(c)).lastIndexOf(true);
            const lado = lados.get(s.clave);
            return s.celdas.map((c, j) =>
              dibujable(c) ? (
                <span key={`${s.clave}-${j}`} className="tb-mueve" style={{ ...tonoSerie(s.i), transform: `translate(${X(j).toFixed(2)}%, ${Y(c.valor).toFixed(2)}%)` }}>
                  <span
                    data-qa-geometry-member=""
                    data-qa-geometry-capacity="owned"
                    className={`tb-lineas-punto${atenuada(resaltado, segmento, columnas[j].codigo) ? " is-atenuado" : ""}`}
                    {...marca(
                      {
                        celda: { ...c, etiqueta: `${s.nombre.replace(/[.:;,]+$/, "")}, ${columnas[j].etiqueta}` },
                        resultado: s.r,
                        categoria: puedeResaltar && segmento ? { variable: segmento, codigo: columnas[j].codigo } : null,
                      },
                      false,
                    )}
                  >
                    {j === ultimo && (j !== n - 1 || conCifraFinal.has(s.clave)) ? <b data-lado={lado} style={j === n - 1 ? corrimiento(s.clave, Y(c.valor)) : undefined}>{textoCorto(c.valor, escala)}</b> : null}
                  </span>
                </span>
              ) : null,
            );
          })}
        </div>
        {/* Con nombres largos, un bloque angosto nombra la mitad de las categorías para que cada nombre tenga lugar (bloques.css). */}
        <div className="tb-lineas-x" data-paso={pasoDeNombres(n)} data-largos={columnas.some((s) => s.etiqueta.length > NOMBRE_LARGO_DE_EJE) ? "si" : undefined} style={{ "--tb-n": n } as CSSProperties}>
          {columnas.map((s, i) => {
            // Cada nombre empieza en la columna de su punto. El último que se escribe con paso puede quedarse sin lugar
            // hasta el borde: se marca, y la hoja lo deja sin escribir (`data-corto`, o `data-corto-angosto` cuando un
            // bloque angosto dobla el paso).
            const paso = pasoDeNombres(n);
            const sinLugar = (cada: number) => (i > 0 && i % cada === 0 && n - i < cada ? "si" : undefined);
            return (
              <span key={s.codigo} title={tituloDeGrupo(s)} style={{ gridColumnStart: i + 1 }} data-corto={paso > 1 ? sinLugar(paso) : undefined} data-corto-angosto={sinLugar(paso * 2)}>
                <b>{s.etiqueta}</b>
                {s.base !== null ? (
                  <small className="tb-lineas-base" data-rango={s.baseHasta != null ? "si" : undefined}>
                    {casosDelGrupo(s.base, s.baseHasta)}
                  </small>
                ) : null}
              </span>
            );
          })}
        </div>
      </div>
      <TablaEquivalente titulo={nombreDelIndicador(partes.map((p) => p.resultado), que)} columnas={eq.columnas} filas={eq.filas} />
      <LeyendaDeEstados
        texto={
          huecos
            ? leyendaDeHuecos(
                dibujadas.flatMap((s) => s.celdas.filter((c) => !dibujable(c))),
                `La línea se corta donde la cifra no se publica: menos de ${contexto.minimo.suprimir} casos, base de ${contexto.minimo.suprimir} a ${contexto.minimo.insuficiente - 1} casos o una cifra que permitiría deducir otra.`,
                "La línea se corta en las categorías sin casos con este filtro.",
              )
            : null
        }
      />
    </>
  );
}

export function Lineas({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const lectura = r ? partesDe(bloque, r) : null;
  // Sin cifra elegida parte de la suma favorable en una escala, o de la primera opción (`cifraDePartida.ts`).
  const { que, partes, partida } = cifraDePartida(bloque, lectura?.estado === "partes" ? lectura.partes : [], contexto);
  const nombre = nombreDelIndicador(partes.map((p) => p.resultado), que);
  const bases = baseDePartes(
    partes.map((p) => p.resultado.base).filter((b): b is number => b !== null),
    formatoCasos,
    formatoEntero,
  );
  const pie = [pieDeLaCifra(nombre, que, partida), bases ? `${bases}; cada punto, con la de su categoría` : ""].filter(Boolean).join(". ");
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={pie || null} avisos={r ? [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)] : []} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          // Sin eje la consulta no se pide (`faltaEnLaConsulta`): el bloque dice lo que falta antes que la carga.
          if (faltaEnLaConsulta(bloque) === "segmento") return <EstadoPorCompletar titulo="Sin eje" instruccion="Elige en el panel la pregunta con categorías ordenadas que recorren las líneas." modo={contexto.modo} />;
          if (!res || !lectura) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
          if (!que) return <EstadoPorCompletar titulo="Sin cifra elegida" instruccion="La opción, la agrupación o el promedio que se compara se elige en el panel." modo={contexto.modo} />;
          if (lectura.estado === "sin_partes") return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula varias preguntas en un bloque." />;
          return <Grafico bloque={bloque} partes={partes} que={que} contexto={contexto} resaltado={resaltado} puedeResaltar={!!alResaltar} marca={marca} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
