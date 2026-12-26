import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { fmt } from "../formato";
import { marcasDeEje, type DiaDeAvance } from "./avanceModelo";
import { ALTO_DEL_EJE_DE_FECHAS, ANCHO_DEL_DIA, ejeDeFechas as ejeDeFechasComun } from "../../../core/ejeDeFechas";
import { altoDeCifras, letraQueCabe, type LetraDeRotulos } from "./letraQueCabe";
import { ejeHastaCierre } from "./cierrePrevisto";

/**
 * Gráficos de Avance dibujados en SVG con los datos del corte. Todos llevan
 * eje Y con marcas y título discretos; el que combina barras diarias y
 * acumulado usa doble eje y dibuja la meta en la escala del acumulado.
 * El tamaño se mide del contenedor: el SVG no se estira, así el texto no se
 * deforma.
 */

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];

/** «11 jun». */
export function fechaCorta(iso: string): string {
  const [, mes, dia] = iso.slice(0, 10).split("-").map(Number);
  if (!mes || !dia) return iso;
  return `${dia} ${MESES[mes - 1]}`;
}

export function useTamano<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 });
  useLayoutEffect(() => {
    const nodo = ref.current;
    if (!nodo) return undefined;
    const medir = () => {
      const caja = nodo.getBoundingClientRect();
      setTamano((previo) => (
        Math.abs(previo.ancho - caja.width) < 1 && Math.abs(previo.alto - caja.height) < 1
          ? previo
          : { ancho: caja.width, alto: caja.height }
      ));
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    // La caja cambia cuando llega algo que va al lado (los casos del público en
    // su inspector). El observador corre antes de pintar, pero un setState común
    // se pinta un cuadro después: ese cuadro dibujaba el SVG con el alto viejo
    // sobre la sección siguiente, y la captura lo tomaba justo al marcarse lista.
    // `flushSync` vuelve a dibujar en el mismo cuadro.
    const observador = new ResizeObserver(() => flushSync(medir));
    observador.observe(nodo);
    return () => observador.disconnect();
  }, []);
  return [ref, tamano] as const;
}

/**
 * Una barra es un día: su ancho no crece porque falten días. Repartir el ancho
 * entre los días que hay hacía que el primer día de campo ocupara el gráfico
 * entero y se leyera como un bloque. Las vistas de «últimos 14 días» reservan
 * sus 14 casillas; las de todo el campo ponen un tope al ancho de cada día.
 */
export const DIAS_DE_LA_VENTANA = 14;
export const PASO_MAXIMO_POR_DIA = 44;

/** Ancho de la casilla de un día: `ranuras` reserva una ventana fija; `tope` limita el ancho cuando la ventana es todo el campo. */
export function anchoPorDia(ancho: number, dias: number, { ranuras = 1, tope = Infinity }: { ranuras?: number; tope?: number } = {}): number {
  return Math.min(tope, ancho / Math.max(1, ranuras, dias));
}

// El eje de fechas de dos líneas vive en core/ejeDeFechas: lo comparten todos los gráficos diarios de Monitoreo.
export { ALTO_DEL_EJE_DE_FECHAS, ANCHO_DEL_DIA, ejeDeFechas, rotulosDeFecha, type RotuloDeDia } from "../../../core/ejeDeFechas";

/**
 * El eje de fechas de Avance. Las barras son diarias; el eje rotula una fecha
 * cada N días (2, 3, 7, según el ancho de cada día, como el eje común) y
 * siempre la última. Nunca se gira: el día con el mes debajo donde empieza.
 * Los días sin rótulo se leen al pasar el cursor por la barra.
 */
export function EjeDeFechas({ fechas, paso, x, alto }: { fechas: readonly string[]; paso: number; x: (indice: number) => number; alto: number }) {
  const rotulos = ejeDeFechasComun(fechas, paso);
  const cada = Math.max(1, Math.ceil(ANCHO_DEL_DIA / Math.max(paso, 0.0001)));
  const letra = letraQueCabe(paso * cada, rotulos.map((rotulo) => rotulo.dia), { maxima: 11, girable: false });
  return (
    <g>
      {rotulos.map((rotulo) => (
        <g key={`${fechas[rotulo.indice]}-${rotulo.indice}`}>
          <text className="acr-av-eje" style={{ fontSize: letra.letra }} x={x(rotulo.indice)} y={alto - 19} textAnchor="middle">{rotulo.dia}</text>
          {rotulo.mes ? <text className="acr-av-eje is-mes" style={{ fontSize: letra.letra }} x={x(rotulo.indice)} y={alto - 5} textAnchor="middle">{rotulo.mes}</text> : null}
        </g>
      ))}
    </g>
  );
}

/** La cifra sobre una barra, a la letra común del gráfico; girada, sube desde la barra. */
export function CifraDeBarra({ x, y, texto, letra, className = "acr-av-eje is-cifra" }: { x: number; y: number; texto: string; letra: LetraDeRotulos; className?: string }) {
  if (letra.girar) {
    return <text className={className} style={{ fontSize: letra.letra }} transform={`translate(${x} ${y}) rotate(-90)`} textAnchor="start" dominantBaseline="central">{texto}</text>;
  }
  return <text className={className} style={{ fontSize: letra.letra }} x={x} y={y} textAnchor="middle">{texto}</text>;
}

/**
 * La línea del cierre previsto, de arriba abajo del área del gráfico. `x` es el FINAL del día del cierre (el borde
 * derecho de su columna): la línea pasa entre barras y no cruza la del último día ni su cifra. La fecha va encima del
 * área, sobre el arranque de la línea, del lado que tenga sitio: al pie se montaba sobre las barras (Gonzalo, 09-12).
 */
export function MarcaDeCierre({ x, arriba, abajo, fecha, alLado }: { x: number; arriba: number; abajo: number; fecha: string; alLado: "izquierda" | "derecha" }) {
  return (
    <g>
      <line className="acr-av-cierre" x1={x} x2={x} y1={arriba - 12} y2={abajo} />
      <text className="acr-av-meta-texto" x={x + (alLado === "izquierda" ? -5 : 5)} y={arriba - 3} textAnchor={alLado === "izquierda" ? "end" : "start"}>{`Cierre previsto ${fechaCorta(fecha)}`}</text>
    </g>
  );
}

/** Días que abarca el eje: el campo, su proyección hasta la meta y nunca menos de dos semanas. */
export const DIAS_MINIMOS_DE_LA_CURVA = 14;
export const DIAS_MAXIMOS_DE_PROYECCION = 60;

/** La fecha `dias` días después de `fecha` (YYYY-MM-DD), en el calendario y sin zona. */
export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.slice(0, 10).split("-").map(Number);
  const instante = new Date(Date.UTC(a, (m || 1) - 1, d || 1) + dias * 86_400_000);
  return instante.toISOString().slice(0, 10);
}

/**
 * Hasta dónde llega la proyección: al ritmo de la última semana, el día en que
 * se cruzaría la meta, o el borde de la ventana si queda más lejos. Puro.
 */
export function tramoProyectado(final: number, meta: number, ritmo: number | null, diasReales: number, diasDados: number | null = null) {
  if (!(meta > final) || !ritmo || !(ritmo > 0)) return null;
  // `diasDados`: los del chip de la cabecera (sobre todas las efectivas, también las sin fecha), para que digan lo mismo.
  const dias = diasDados ?? Math.ceil((meta - final) / ritmo);
  const visibles = Math.min(dias, DIAS_MAXIMOS_DE_PROYECCION);
  return { dias, visibles, alcanzaLaMeta: dias <= DIAS_MAXIMOS_DE_PROYECCION, valor: Math.min(meta, final + ritmo * visibles), span: Math.max(DIAS_MINIMOS_DE_LA_CURVA, diasReales + visibles) };
}

/**
 * Efectivas acumuladas contra la meta, en un solo eje (Gonzalo, 29/10: con dos
 * ejes la línea quedaba pegada al piso y las barras del día dominaban). Las
 * efectivas de cada día van en una franja baja con su cifra, sin eje propio; y
 * al ritmo de la última semana, una línea punteada dice cuándo se llegaría a
 * la meta. La ventana mide al menos dos semanas para que un campo que empieza
 * no se estire a todo el ancho.
 */
export function CurvaAcumulada({
  serie,
  meta,
  diaDeMeta,
  ritmo = null,
  diasALaMeta = null,
}: {
  serie: readonly DiaDeAvance[];
  meta: number;
  diaDeMeta: string | null;
  /** Efectivas diarias de la última semana: con él se dibuja la proyección. */
  ritmo?: number | null;
  /** Días a la meta que ya dice el chip; si llega, la fecha punteada sale de él. */
  diasALaMeta?: number | null;
}) {
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();
  const izquierda = 52;
  const derecha = 24;
  const arriba = 30;
  const abajo = ALTO_DEL_EJE_DE_FECHAS + 4;
  const w = Math.max(0, ancho - izquierda - derecha);
  const n = serie.length;
  const final = serie.at(-1)?.acumulado ?? 0;
  const tramo = tramoProyectado(final, meta, ritmo, n, diasALaMeta);
  const span = tramo?.span ?? Math.max(DIAS_MINIMOS_DE_LA_CURVA, n);
  const marcasAcum = marcasDeEje(Math.max(final, meta) * 1.08);
  const maxAcum = marcasAcum.at(-1) ?? 1;
  const paso = w / Math.max(1, span);
  // Toda barra con su cifra: lo que cede es la letra (`letraQueCabe`).
  const cifrasDia = serie.map((dia) => fmt(dia.efectivas));
  const letraDia = letraQueCabe(paso, cifrasDia);
  // La banda del día va bajo el eje, fuera de la escala del acumulado. Giradas, las cifras van en una fila sobre la
  // barra más alta y la banda crece lo que miden: al pie de cada barra se montaban sobre las vecinas más altas (N62).
  // Si ni girada cabe una cifra por día (paso menor que la letra mínima), las cifras se montan unas sobre otras y no
  // se leen: quedan la del día más alto y la del último, y cada barra conserva su cifra en el `title` (N62).
  const seMontan = letraDia.girar && letraDia.letra > paso - 1;
  const filaGirada = letraDia.girar && !seMontan ? altoDeCifras(letraDia, cifrasDia) : 0;
  const indiceMaximo = serie.reduce((mejor, dia, indice) => (dia.efectivas > (serie[mejor]?.efectivas ?? -1) ? indice : mejor), 0);
  const conCifra = (indice: number) => !seMontan || indice === indiceMaximo || indice === serie.length - 1;
  const banda = 46 + filaGirada;
  const h = Math.max(0, alto - arriba - abajo - banda);
  const x = (indice: number) => izquierda + (indice + 0.5) * paso;
  const yAcum = (valor: number) => arriba + h - (valor / maxAcum) * h;
  const pieDeBanda = arriba + h + banda - 4;
  const franja = banda - 18 - filaGirada;
  const maxDia = Math.max(1, ...serie.map((dia) => dia.efectivas));
  const altoDia = (valor: number) => (valor / maxDia) * franja;
  const anchoBarra = Math.max(2, Math.min(28, paso * 0.62));
  const linea = serie.map((dia, indice) => `${indice ? "L" : "M"}${x(indice).toFixed(1)},${yAcum(dia.acumulado).toFixed(1)}`).join(" ");
  const area = n ? `${linea} L${x(n - 1).toFixed(1)},${yAcum(0)} L${x(0).toFixed(1)},${yAcum(0)} Z` : "";
  const indiceDeMeta = diaDeMeta ? serie.findIndex((dia) => dia.fecha === diaDeMeta) : -1;
  const listo = ancho > 0 && alto > 0 && n > 0;
  const finProyeccion = tramo ? n - 1 + tramo.visibles : null;
  // Con el acumulado pegado a la meta, los tres rótulos (cifra final, meta y
  // proyección) se pisaban: la meta va al extremo derecho bajo su línea, la
  // cifra final bajo su punto y la proyección hacia donde haya lugar.
  const cercaDeLaMeta = meta > 0 && Math.abs(yAcum(final) - yAcum(meta)) < 22;
  const metaAbajoSiVaALaDerecha = cercaDeLaMeta && yAcum(meta) + 18 < arriba + h;
  // Mientras falte para la meta, su cifra va bajo la línea: encima están "Meta" y la fecha de la proyección.
  const finalAbajo = cercaDeLaMeta && final < meta;
  const textoProyeccion = tramo
    ? tramo.alcanzaLaMeta
      ? `≈ ${fechaCorta(sumarDias(serie[n - 1].fecha, tramo.dias))} al ritmo actual`
      : `A este ritmo, ${fmt(Math.round(tramo.valor))} en ${fmt(tramo.visibles)} días`
    : "";
  const xFinProyeccion = tramo ? x(n - 1 + tramo.visibles) : 0;
  // Ancho aproximado del rótulo (letra de leyenda en negrita, ~7 px por carácter).
  const cabeALaIzquierda = xFinProyeccion - 8 - textoProyeccion.length * 7 >= izquierda;
  // El rótulo de la proyección va sobre la línea de meta, cerca de su fin: si
  // ese fin cae en la mitad izquierda, "Meta" se pasa al extremo derecho.
  // Pero si la proyección termina en ese extremo, su línea y su hito cruzaban "Meta": entonces la meta va al inicio,
  // donde la curva todavía está abajo (Gonzalo, 09-12).
  const anchoDeMeta = `Meta ${fmt(meta)}`.length * 7;
  const proyeccionEnElExtremo = tramo != null && xFinProyeccion > izquierda + w - anchoDeMeta - 16;
  // La fecha del hito en que se cruzó la meta se escribe a su izquierda: si cae al inicio, pisaba "Meta"
  // (Egresados de DCI, cruce al segundo día).
  const hitoPisaLaMeta = indiceDeMeta >= 0 && x(indiceDeMeta) - 9 - 44 < izquierda + 6 + anchoDeMeta + 8;
  const metaALaDerecha = !proyeccionEnElExtremo && (cercaDeLaMeta || hitoPisaLaMeta || (tramo != null && xFinProyeccion < izquierda + w / 2));
  const metaAbajo = metaALaDerecha && metaAbajoSiVaALaDerecha;
  return (
    <div ref={ref} className="acr-av-grafico" role="img" aria-label={`Efectivas acumuladas: ${fmt(final)}${meta > 0 ? ` de una meta de ${fmt(meta)}` : ""}${tramo?.alcanzaLaMeta ? `; al ritmo actual la meta llega en ${fmt(tramo.dias)} días` : ""}`}>
      {listo ? (
        <svg width={ancho} height={alto} aria-hidden="true">
          <text className="acr-av-eje-titulo" x={4} y={11}>Acumulado</text>
          <text className="acr-av-eje-titulo" x={4} y={pieDeBanda - 4}>Por día</text>
          <line className="acr-av-reticula" x1={izquierda} x2={izquierda + w} y1={pieDeBanda} y2={pieDeBanda} />
          {marcasAcum.map((valor) => (
            <g key={`a${valor}`}>
              <line className="acr-av-reticula" x1={izquierda} x2={izquierda + w} y1={yAcum(valor)} y2={yAcum(valor)} />
              <text className="acr-av-eje" x={izquierda - 8} y={yAcum(valor) + 4} textAnchor="end">{fmt(valor)}</text>
            </g>
          ))}
          {serie.map((dia, indice) => (
            dia.efectivas > 0 ? (
              <g key={dia.fecha}>
                <rect className="acr-av-barra-dia" x={x(indice) - anchoBarra / 2} y={pieDeBanda - altoDia(dia.efectivas)} width={anchoBarra} height={altoDia(dia.efectivas)} rx={1.5}>
                  <title>{`${fechaCorta(dia.fecha)}: ${fmt(dia.efectivas)} efectivas`}</title>
                </rect>
                {conCifra(indice) ? (
                  <CifraDeBarra
                    className="acr-av-eje is-secundario"
                    x={x(indice)}
                    y={letraDia.girar && !seMontan ? pieDeBanda - franja - 3 : pieDeBanda - altoDia(dia.efectivas) - 3}
                    texto={fmt(dia.efectivas)}
                    letra={seMontan ? { letra: letraDia.letra, girar: false } : letraDia}
                  />
                ) : null}
              </g>
            ) : null
          ))}
          <path className="acr-av-area" d={area} />
          <path className="acr-av-linea" d={linea} />
          {tramo && finProyeccion != null ? (
            <g>
              <line className="acr-av-proyeccion" x1={x(n - 1)} y1={yAcum(final)} x2={x(finProyeccion)} y2={yAcum(tramo.valor)} />
              {tramo.alcanzaLaMeta ? (
                <>
                  <circle className="acr-av-hito is-proyectado" cx={x(finProyeccion)} cy={yAcum(meta)} r={4} />
                  <text className="acr-av-hito-texto" x={cabeALaIzquierda ? x(finProyeccion) - 8 : x(finProyeccion) + 8} y={yAcum(meta) - 8} textAnchor={cabeALaIzquierda ? "end" : "start"}>
                    {textoProyeccion}
                  </text>
                </>
              ) : (
                <text className="acr-av-hito-texto" x={cabeALaIzquierda ? x(finProyeccion) : x(finProyeccion) + 8} y={yAcum(tramo.valor) - 8} textAnchor={cabeALaIzquierda ? "end" : "start"}>
                  {textoProyeccion}
                </text>
              )}
            </g>
          ) : null}
          {meta > 0 ? (
            <g>
              <line className="acr-av-meta" x1={izquierda} x2={izquierda + w} y1={yAcum(meta)} y2={yAcum(meta)} />
              <text className="acr-av-meta-texto" x={metaALaDerecha ? izquierda + w - 4 : izquierda + 6} y={metaAbajo ? yAcum(meta) + 15 : yAcum(meta) - 6} textAnchor={metaALaDerecha ? "end" : "start"}>{`Meta ${fmt(meta)}`}</text>
            </g>
          ) : null}
          {indiceDeMeta >= 0 ? (
            <g>
              <circle className="acr-av-hito" cx={x(indiceDeMeta)} cy={yAcum(serie[indiceDeMeta].acumulado)} r={4.5} />
              <text className="acr-av-hito-texto" x={x(indiceDeMeta) - 9} y={yAcum(serie[indiceDeMeta].acumulado) - 7} textAnchor="end">
                {fechaCorta(serie[indiceDeMeta].fecha)}
              </text>
            </g>
          ) : null}
          <circle className="acr-av-final" cx={x(n - 1)} cy={yAcum(final)} r={4} />
          <text className="acr-av-final-texto" x={x(n - 1)} y={finalAbajo ? yAcum(final) + 20 : yAcum(final) - 10} textAnchor="middle">{fmt(final)}</text>
          <EjeDeFechas fechas={serie.map((dia) => dia.fecha)} paso={paso} x={x} alto={alto} />
        </svg>
      ) : null}
    </div>
  );
}

/** Efectivas por día con eje Y, para «Últimos 14 días». */
export function BarrasPorDia({ dias, etiqueta }: { dias: readonly DiaDeAvance[]; etiqueta: string }) {
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();
  const izquierda = 40;
  const abajo = ALTO_DEL_EJE_DE_FECHAS;
  const w = Math.max(0, ancho - izquierda - 4);
  const paso = anchoPorDia(w, dias.length, { ranuras: DIAS_DE_LA_VENTANA });
  const cifras = dias.map((dia) => fmt(dia.efectivas));
  const letraDia = letraQueCabe(paso, cifras, { girable: false });
  // La cifra de la barra más alta cabe dentro del gráfico, también en la fila alta.
  const arriba = Math.max(24, altoDeCifras(letraDia, cifras) + 12);
  const h = Math.max(0, alto - arriba - abajo);
  const marcas = marcasDeEje(Math.max(1, ...dias.map((dia) => dia.efectivas)));
  const maximo = marcas.at(-1) ?? 1;
  const y = (valor: number) => arriba + h - (valor / maximo) * h;
  return (
    <div ref={ref} className="acr-av-grafico is-compacto" role="img" aria-label={etiqueta}>
      {ancho > 0 && alto > 0 && dias.length ? (
        <svg width={ancho} height={alto} aria-hidden="true">
          <text className="acr-av-eje-titulo" x={0} y={10}>Efectivas</text>
          {[marcas[0], marcas.at(-1) ?? 0].map((valor) => (
            <g key={valor}>
              <line className="acr-av-reticula" x1={izquierda} x2={izquierda + w} y1={y(valor)} y2={y(valor)} />
              <text className="acr-av-eje" x={izquierda - 6} y={y(valor) + 4} textAnchor="end">{fmt(valor)}</text>
            </g>
          ))}
          {dias.map((dia, indice) => (
            <rect
              key={dia.fecha}
              className={`acr-av-barra${dia.efectivas ? "" : " is-cero"}`}
              x={izquierda + indice * paso + paso * 0.12}
              y={dia.efectivas ? y(dia.efectivas) : y(0) - 2}
              width={paso * 0.76}
              height={dia.efectivas ? y(0) - y(dia.efectivas) : 2}
              rx={1.5}
            />
          ))}
          {/* Cada día con su cifra y su fecha (Gonzalo, 2026-11-06); antes sólo el primero y el último. */}
          {dias.map((dia, indice) => (
            dia.efectivas > 0 ? <CifraDeBarra key={`c${dia.fecha}`} x={izquierda + indice * paso + paso / 2} y={y(dia.efectivas) - 4 - (letraDia.escalonar && indice % 2 ? letraDia.letra + 2 : 0)} texto={fmt(dia.efectivas)} letra={letraDia} /> : null
          ))}
          <EjeDeFechas fechas={dias.map((dia) => dia.fecha)} paso={paso} x={(indice) => izquierda + indice * paso + paso / 2} alto={alto} />
        </svg>
      ) : null}
    </div>
  );
}

/** Área del acumulado de un público, con eje Y. `tituloEje` nombra lo que se acumula (por defecto, efectivas). */
export function AreaAcumulada({ serie, meta, etiqueta, tituloEje = "Efectivas" }: { serie: readonly DiaDeAvance[]; meta: number | null; etiqueta: string; tituloEje?: string }) {
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();
  const izquierda = 40;
  const arriba = 24;
  const abajo = 20;
  const w = Math.max(0, ancho - izquierda - 6);
  const h = Math.max(0, alto - arriba - abajo);
  const final = serie.at(-1)?.acumulado ?? 0;
  const marcas = marcasDeEje(Math.max(final, meta ?? 0) * 1.05);
  const maximo = marcas.at(-1) ?? 1;
  const n = serie.length;
  const x = (indice: number) => izquierda + (n <= 1 ? w / 2 : (indice / (n - 1)) * w);
  const y = (valor: number) => arriba + h - (valor / maximo) * h;
  const linea = serie.map((dia, indice) => `${indice ? "L" : "M"}${x(indice).toFixed(1)},${y(dia.acumulado).toFixed(1)}`).join(" ");
  return (
    <div ref={ref} className="acr-av-grafico" role="img" aria-label={etiqueta}>
      {ancho > 0 && alto > 0 && n ? (
        <svg width={ancho} height={alto} aria-hidden="true">
          <text className="acr-av-eje-titulo" x={0} y={10}>{tituloEje}</text>
          {marcas.map((valor) => (
            <g key={valor}>
              <line className="acr-av-reticula" x1={izquierda} x2={izquierda + w} y1={y(valor)} y2={y(valor)} />
              <text className="acr-av-eje" x={izquierda - 6} y={y(valor) + 4} textAnchor="end">{fmt(valor)}</text>
            </g>
          ))}
          <path className="acr-av-area" d={`${linea} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`} />
          <path className="acr-av-linea" d={linea} />
          {meta && meta > 0 ? (
            <g>
              <line className="acr-av-meta" x1={izquierda} x2={izquierda + w} y1={y(meta)} y2={y(meta)} />
              <text className="acr-av-meta-texto" x={izquierda + 4} y={y(meta) - 5}>{`Meta ${fmt(meta)}`}</text>
            </g>
          ) : null}
          <text className="acr-av-eje" x={izquierda} y={alto - 4}>{fechaCorta(serie[0].fecha)}</text>
          <text className="acr-av-eje" x={izquierda + w} y={alto - 4} textAnchor="end">{fechaCorta(serie[n - 1].fecha)}</text>
        </svg>
      ) : null}
    </div>
  );
}

/**
 * Dos series en barras superpuestas por categoría (la clara detrás, la oscura
 * delante), con eje Y y su título; cada barra lleva su cifra arriba si cabe.
 */
export function BarrasSuperpuestas({
  categorias,
  tituloEje,
  etiqueta,
}: {
  categorias: ReadonlyArray<{ clave: string; rotulo: string; fondo: number; frente: number }>;
  tituloEje: string;
  etiqueta: string;
}) {
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();
  const izquierda = 40;
  const arriba = 26;
  const abajo = 22;
  const w = Math.max(0, ancho - izquierda - 6);
  const h = Math.max(0, alto - arriba - abajo);
  const marcas = marcasDeEje(Math.max(1, ...categorias.map((item) => item.fondo)) * 1.08);
  const maximo = marcas.at(-1) ?? 1;
  const paso = w / Math.max(1, categorias.length);
  const y = (valor: number) => arriba + h - (valor / maximo) * h;
  const conRotulo = paso >= 22;
  // Un rótulo de fecha mide unos 46 px: si no cabe en cada barra, se dibuja uno
  // de cada `cada` (siempre el primero y el último) para que no se pisen.
  const cada = Math.max(1, Math.ceil(50 / Math.max(1, paso)));
  const conFecha = (indice: number) => indice === 0 || indice === categorias.length - 1
    ? true
    : indice % cada === 0 && categorias.length - 1 - indice >= cada;
  return (
    <div ref={ref} className="acr-av-grafico" role="img" aria-label={etiqueta}>
      {ancho > 0 && alto > 0 && categorias.length ? (
        <svg width={ancho} height={alto} aria-hidden="true">
          <text className="acr-av-eje-titulo" x={0} y={10}>{tituloEje}</text>
          {marcas.map((valor) => (
            <g key={valor}>
              <line className="acr-av-reticula" x1={izquierda} x2={izquierda + w} y1={y(valor)} y2={y(valor)} />
              <text className="acr-av-eje" x={izquierda - 6} y={y(valor) + 4} textAnchor="end">{fmt(valor)}</text>
            </g>
          ))}
          {categorias.map((item, indice) => {
            const x = izquierda + indice * paso + paso * 0.14;
            const anchoBarra = paso * 0.72;
            return (
              <g key={item.clave}>
                {item.fondo > 0 ? <rect className="acr-av-barra-dia" x={x} y={y(item.fondo)} width={anchoBarra} height={y(0) - y(item.fondo)} rx={1.5} /> : null}
                {item.frente > 0 ? <rect className="acr-av-barra" x={x + anchoBarra * 0.18} y={y(item.frente)} width={anchoBarra * 0.64} height={y(0) - y(item.frente)} rx={1.5} /> : null}
                {conRotulo && item.fondo > 0 ? <text className="acr-av-eje is-cifra" x={x + anchoBarra / 2} y={y(item.fondo) - 4} textAnchor="middle">{fmt(item.fondo)}</text> : null}
                {conFecha(indice) ? <text className="acr-av-eje" x={x + anchoBarra / 2} y={alto - 6} textAnchor="middle">{item.rotulo}</text> : null}
              </g>
            );
          })}
        </svg>
      ) : null}
    </div>
  );
}

/** Miniatura de barras dentro de una celda o una fila: sin ejes, con su lectura en `aria-label`. */
export function Minibarras({ valores, etiqueta, ranuras = DIAS_DE_LA_VENTANA }: { valores: readonly number[]; etiqueta: string; ranuras?: number }) {
  const maximo = Math.max(1, ...valores);
  const ancho = 84;
  const alto = 18;
  const paso = anchoPorDia(ancho, valores.length, { ranuras });
  return (
    <svg className="acr-av-minibarras" width={ancho} height={alto} role="img" aria-label={etiqueta}>
      <line className="acr-av-minibarras-base" x1={0} x2={ancho} y1={alto - 0.5} y2={alto - 0.5} />
      {valores.map((valor, indice) => (valor > 0 ? (
        <rect key={indice} x={indice * paso + paso * 0.15} y={alto - Math.max(2, (valor / maximo) * alto)} width={paso * 0.7} height={Math.max(2, (valor / maximo) * alto)} rx={1} />
      ) : null))}
    </svg>
  );
}

/**
 * Efectivas por día apiladas por público, con eje Y y su título, y encima la
 * franja del plan de campo en el mismo eje de fechas (las fases declaradas, o
 * nada si no hay: el aviso lo dice la vista).
 */
export function BarrasApiladas({
  fechas,
  capas,
  totales,
  fases,
  etiqueta,
  clasesDeCapa,
  cierre = null,
}: {
  fechas: readonly string[];
  /** Cierre previsto (ISO): el eje llega hasta él y lo marca. */
  cierre?: string | null;
  capas: ReadonlyArray<{ publico: string; valores: readonly number[] }>;
  totales: readonly number[];
  fases: ReadonlyArray<{ id: string; rotulo: string; desde: string; hasta: string }>;
  etiqueta: string;
  /** Clase de color de cada capa (la del público en toda la app); sin ella, la escala `is-capa-N`. */
  clasesDeCapa?: readonly string[];
}) {
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();
  const izquierda = 44;
  const franja = fases.length ? 22 : 0;
  const abajo = ALTO_DEL_EJE_DE_FECHAS;
  const w = Math.max(0, ancho - izquierda - 6);
  const marcas = marcasDeEje(Math.max(1, ...totales) * 1.05);
  const maximo = marcas.at(-1) ?? 1;
  const eje = ejeHastaCierre(fechas, cierre);
  const n = eje.fechas.length;
  const paso = anchoPorDia(w, n, { tope: PASO_MAXIMO_POR_DIA });
  // Todos los totales con la misma letra, y todos con cifra: si no cabe ni al
  // piso, se gira (`letraQueCabe`). Antes, bajo 10 px no se escribía ninguno.
  const cifras = totales.map((total) => fmt(total));
  const letraDelTotal = letraQueCabe(paso, cifras);
  // Girada, la cifra del día más alto necesita su largo encima: se reserva.
  const arriba = 22 + franja + (letraDelTotal.girar ? Math.max(0, altoDeCifras(letraDelTotal, cifras) - 12) : 0);
  const h = Math.max(0, alto - arriba - abajo);
  const y = (valor: number) => arriba + h - (valor / maximo) * h;
  const posicion = new Map(eje.fechas.map((fecha, indice) => [fecha, indice]));
  const xDeFecha = (fecha: string, final: boolean) => {
    const indice = posicion.get(fecha) ?? (fecha < (fechas[0] ?? "") ? 0 : n - 1);
    return izquierda + (indice + (final ? 1 : 0)) * paso;
  };
  return (
    <div ref={ref} className="acr-av-grafico" role="img" aria-label={etiqueta}>
      {ancho > 0 && alto > 0 && n ? (
        <svg width={ancho} height={alto} aria-hidden="true">
          {fases.map((fase) => {
            const x1 = xDeFecha(fase.desde, false);
            const x2 = xDeFecha(fase.hasta, true);
            return (
              <g key={fase.id}>
                <rect className="acr-av-fase" x={x1} y={2} width={Math.max(2, x2 - x1)} height={16} rx={4} />
                {x2 - x1 > 60 ? <text className="acr-av-fase-texto" x={x1 + 6} y={14}>{fase.rotulo}</text> : null}
              </g>
            );
          })}
          <text className="acr-av-eje-titulo" x={0} y={franja + 10}>Efectivas por día</text>
          {marcas.map((valor) => (
            <g key={valor}>
              <line className="acr-av-reticula" x1={izquierda} x2={izquierda + w} y1={y(valor)} y2={y(valor)} />
              <text className="acr-av-eje" x={izquierda - 6} y={y(valor) + 4} textAnchor="end">{fmt(valor)}</text>
            </g>
          ))}
          {fechas.map((fecha, indice) => {
            let base = 0;
            return (
              <g key={fecha}>
                {capas.map((capa, capaIndice) => {
                  const valor = capa.valores[indice] ?? 0;
                  if (!valor) return null;
                  const rect = (
                    <rect
                      key={capa.publico}
                      className={`acr-av-capa ${clasesDeCapa?.[capaIndice] ?? `is-capa-${capaIndice + 1}`}`}
                      x={izquierda + indice * paso + paso * 0.12}
                      y={y(base + valor)}
                      width={Math.max(1, paso * 0.76)}
                      height={y(base) - y(base + valor)}
                    />
                  );
                  base += valor;
                  return rect;
                })}
                {/* El total del día sobre la barra: la suma de sus públicos, sin sumar a ojo. */}
                {totales[indice] > 0 ? (
                  <CifraDeBarra x={izquierda + indice * paso + paso / 2} y={y(totales[indice]) - 4} texto={fmt(totales[indice])} letra={letraDelTotal} />
                ) : null}
              </g>
            );
          })}
          {eje.indiceDelCierre !== null && cierre ? (
            <MarcaDeCierre x={izquierda + (eje.indiceDelCierre + 1) * paso} arriba={arriba} abajo={y(0)} fecha={cierre} alLado={eje.indiceDelCierre > n / 2 ? "izquierda" : "derecha"} />
          ) : null}
          <EjeDeFechas fechas={eje.fechas} paso={paso} x={(indice) => izquierda + indice * paso + paso / 2} alto={alto} />
        </svg>
      ) : null}
    </div>
  );
}
