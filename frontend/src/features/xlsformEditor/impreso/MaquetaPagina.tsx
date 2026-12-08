// Primera página impresa con las opciones actuales, dibujada al instante (M12, 2026-10-17; rehecha el 2026-12-08 por
// el hallazgo 13 de la guía de ejemplos: "la miniatura no se parece al PDF"). Copia la geometría del motor
// (api/R/reporte_formulario_pdf.R) en milímetros de una hoja A4: logo y título arriba a la izquierda, los recuadros de
// N.º a la derecha, la regla de la cabecera, la portada centrada, las bandas grises de sección, cada pregunta en su
// recuadro con la cabecera gris y "N. enunciado [variable]", las opciones con su código, las escalas en fila y el pie
// con el folio, el título y la marca. El PDF exacto sigue siendo "Previsualizar".

import type { ReactNode } from "react";
import type { PdfDialogState } from "../shell/pdfExportPreference";
import { partirEnLineas, type PreguntaDePagina, type PrimeraPagina } from "./primeraPagina";

// Región de dibujo del motor: 0.25 in por lado; 1 npc = 197.3 mm de ancho y 284.3 mm de alto.
const R0 = 6.35;
const RW = 197.3;
const RH = 284.3;
const X = (npc: number) => R0 + npc * RW;
const Y = (npc: number) => R0 + (1 - npc) * RH;
const H = (npc: number) => npc * RH;

const PT = 0.3528; // mm por punto
const TINTA = "var(--pulso-text)";
const SUAVE = "var(--pulso-text-soft)";
const RAYA = "var(--pulso-border-strong)";
// Los grises del papel (banda de sección, cabecera de pregunta, zebra) salen de la tinta sobre el papel, como en el
// motor: el gris de la interfaz es casi blanco y la miniatura no se parecía al PDF.
const BANDA = "color-mix(in srgb, var(--pulso-text) 15%, var(--pulso-surface))";
const CABEZA = "color-mix(in srgb, var(--pulso-text) 8%, var(--pulso-surface))";
const ZEBRA = "color-mix(in srgb, var(--pulso-text) 5%, var(--pulso-surface))";
const MARCO = "color-mix(in srgb, var(--pulso-text) 70%, var(--pulso-surface))";
const PAPEL = "var(--pulso-surface)";
// El PDF usa una letra angosta (Liberation Sans Narrow). El navegador no la trae siempre: se dibuja una sans común
// comprimida al 82 % del ancho, que da el mismo largo de línea en cualquier equipo.
const FUENTE = '"Helvetica Neue", Arial, "Liberation Sans", sans-serif';
const ANGOSTA = 0.82;

const CONTENIDO_TOP = Y(0.906);
const CONTENIDO_FIN = Y(0.058);
const COL_X = [X(0.058), X(0.525)] as const;
const COL_W = H(0) + 0.405 * RW;
const FULL_X = X(0.058);
const FULL_W = 0.875 * RW;

/** Caracteres que caben en `mm` con un cuerpo de `pt` puntos (letra angosta). */
const caben = (mm: number, pt: number) => Math.max(6, Math.floor(mm / (pt * PT * 0.46)));

function Texto({ x, y, pt, children, peso, anchor, color = TINTA, estilo }: {
  x: number; y: number; pt: number; children: ReactNode; peso?: number; anchor?: "start" | "middle" | "end"; color?: string; estilo?: "italic";
}) {
  return (
    <text transform={`translate(${x} ${y}) scale(${ANGOSTA} 1)`} fontSize={pt * PT} fontWeight={peso} textAnchor={anchor} fill={color} fontStyle={estilo} fontFamily={FUENTE}>
      {children}
    </text>
  );
}

function Cabecera({ estado, titulo }: { estado: PdfDialogState; titulo: string }) {
  const logoAncho = 0.115 * RW;
  const logoAlto = logoAncho * (423 / 1078);
  return (
    <g>
      <image href={`${import.meta.env.BASE_URL ?? "/"}pulso-pucp-logo.png`} x={X(0.052)} y={Y(0.962) - logoAlto / 2} width={logoAncho} height={logoAlto} preserveAspectRatio="xMinYMid meet" />
      {estado.showHeaderTitle && titulo ? (
        <Texto x={X(0.19)} y={Y(0.976) + 8.4 * PT * 0.8} pt={8.4} peso={700}>
          {partirEnLineas(titulo.toUpperCase(), caben(0.48 * RW, 8.4), 1)[0]}
        </Texto>
      ) : null}
      {estado.showQuestionnaireNumber ? (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} data-recuadro-numero="" x={X(0.826 + i * 0.026)} y={Y(0.982)} width={0.026 * RW} height={H(0.031)} fill={PAPEL} stroke={TINTA} strokeWidth={0.25} />
          ))}
          <Texto x={X(0.878)} y={Y(0.938) + 0.8} pt={6.6} anchor="middle" color={SUAVE}>N.º de cuestionario</Texto>
        </g>
      ) : null}
      <path d={`M${X(0.052)} ${Y(0.922)} H${X(0.93)}`} stroke={TINTA} strokeWidth={0.39} />
    </g>
  );
}

function Pie({ titulo }: { titulo: string }) {
  const y = Y(0.034) + 0.9;
  return (
    <g>
      <path d={`M${X(0.052)} ${Y(0.056)} H${X(0.93)}`} stroke={RAYA} strokeWidth={0.25} />
      <Texto x={X(0.052)} y={y} pt={7.2} color={SUAVE}>1 de N</Texto>
      <Texto x={X(0.45)} y={y} pt={6.4} anchor="middle" color={SUAVE}>{partirEnLineas(titulo.toUpperCase(), caben(0.58 * RW, 6.4), 1)[0]}</Texto>
      <Texto x={X(0.93)} y={y} pt={6.6} peso={700} anchor="end">PULSO PUCP</Texto>
    </g>
  );
}

/** Banda gris de sección a todo el ancho. Devuelve el dibujo y su alto. */
function banda(y: number, titulo: string, x = FULL_X, w = FULL_W): [ReactNode, number] {
  const alto = 5.4;
  return [
    <g key={`b${y}-${titulo}`}>
      <rect x={x} y={y} width={w} height={alto} fill={BANDA} stroke={TINTA} strokeWidth={0.2} />
      <Texto x={x + w / 2} y={y + alto / 2 + 1} pt={8.5} peso={700} anchor="middle">{partirEnLineas(titulo.toUpperCase(), caben(w - 6, 8.5), 1)[0]}</Texto>
    </g>,
    alto,
  ];
}

const FILA = H(0.0178);

/** Ancho aproximado de un texto en mm, con la letra comprimida de la miniatura. */
const anchoTexto = (t: string, pt: number) => t.length * pt * PT * 0.52 * ANGOSTA;

/** La columna del código se ensancha con el código más largo (040101 no cabe donde cabe 1). */
const codigoAncho = (p: PreguntaDePagina) => Math.max(6, Math.max(1, ...p.codigos.map((c) => c.length)) * 7.9 * PT * 0.56 * ANGOSTA + 2.6);

/** Si las opciones caben en una fila del recuadro, con su código al lado (misma cuenta que el motor). */
function cabeEnFila(p: PreguntaDePagina, ancho: number): boolean {
  if (p.opciones.length < 2 || p.restantes > 0) return false;
  const total = p.opciones.reduce((a, o) => a + anchoTexto(o, 7.9) + 1.6 + codigoAncho(p), 0);
  return total <= ancho;
}

/** Una pregunta en su recuadro, como `.form_pdf_draw_question`. */
function pregunta(x: number, y: number, w: number, p: PreguntaDePagina, enFila: boolean): [ReactNode, number] {
  const piezas: ReactNode[] = [];
  const bx = x + 0.006 * RW;
  const bw = w - 0.012 * RW;
  const encabezado = `${p.numero ? `${p.numero}. ` : ""}${p.texto}`;
  if (!p.numero && p.opciones.length === 0) {
    // Nota informativa: texto en negrita, sin recuadro.
    const lineas = partirEnLineas(encabezado, caben(bw, 8.4), 3);
    lineas.forEach((l, i) => piezas.push(<Texto key={`n${i}`} x={bx} y={y + 3 + i * 3.6} pt={8.4} peso={700}>{l}</Texto>));
    return [<g key={`q${x}-${y}`}>{piezas}</g>, lineas.length * 3.6 + 3.2];
  }
  const conVariable = Boolean(p.nombre) && p.conVariable;
  const lineas = partirEnLineas(`${encabezado}${conVariable ? `  [${p.nombre}]` : ""}`, caben(bw - 3, 8.4), 3);
  const cabeza = lineas.length * 3.5 + 2.4;
  piezas.push(<rect key="cab" x={bx} y={y} width={bw} height={cabeza} fill={CABEZA} />);
  // La variable va entre corchetes, más chica y sin negrita, como en el PDF.
  const variable = conVariable ? `[${p.nombre}]` : "";
  lineas.forEach((l, i) => {
    const corte = variable ? l.lastIndexOf(variable) : -1;
    piezas.push(
      <Texto key={`l${i}`} x={bx + 1.2} y={y + 3.6 + i * 3.5} pt={8.4} peso={700}>
        {corte >= 0 ? <>{l.slice(0, corte)}<tspan fontSize={6.4 * PT} fontWeight={400}>{variable}</tspan></> : l}
      </Texto>,
    );
  });
  let yy = y + cabeza;
  const opciones = p.opciones;
  if (opciones.length === 0) {
    const alto = p.marca === "linea" && /\?$|nombre|direcci|referencia|observ/i.test(p.texto) ? H(0.034) : H(0.025);
    yy += alto;
  } else if (enFila && p.escala && p.restantes === 0) {
    // Escala en fila: categoría arriba, código debajo, celdas del mismo ancho (reporte_formulario_escala_pdf.R).
    const celda = bw / opciones.length;
    const porLinea = caben(celda - 1.5, 7.4);
    const lineasCelda = opciones.map((o) => partirEnLineas(o, porLinea, 3));
    const nLin = Math.max(1, ...lineasCelda.map((l) => l.length));
    const rotulo = nLin * 3.2 + 2;
    const codigo = 4.7;
    piezas.push(<rect key="esc-fondo" x={bx} y={yy} width={bw} height={rotulo} fill={ZEBRA} />);
    opciones.forEach((_, k) => {
      const cx = bx + (k + 0.5) * celda;
      const top = yy + (rotulo - lineasCelda[k]!.length * 3.2) / 2;
      lineasCelda[k]!.forEach((l, li) => piezas.push(<Texto key={`e${k}-${li}`} x={cx} y={top + 2.4 + li * 3.2} pt={7.4} anchor="middle">{l}</Texto>));
      piezas.push(<Texto key={`c${k}`} x={cx} y={yy + rotulo + codigo / 2 + 1} pt={8.2} peso={700} anchor="middle">{p.codigos[k] ?? ""}</Texto>);
      if (k > 0) piezas.push(<path key={`d${k}`} d={`M${bx + k * celda} ${yy} v${rotulo + codigo}`} stroke={RAYA} strokeWidth={0.18} />);
    });
    piezas.push(<path key="esc-medio" d={`M${bx} ${yy + rotulo} h${bw}`} stroke={RAYA} strokeWidth={0.18} />);
    yy += rotulo + codigo;
  } else if (cabeEnFila(p, bw)) {
    // Pocas opciones cortas: una sola fila "Etiqueta | código", como `.form_pdf_options_horizontal`.
    let xx = bx;
    p.opciones.forEach((o, k) => {
      const ancho = anchoTexto(o, 7.9) + 1.6;
      piezas.push(<Texto key={`hl${k}`} x={xx + 0.8} y={yy + FILA / 2 + 1} pt={7.9}>{o}</Texto>);
      xx += ancho;
      piezas.push(<path key={`hd${k}`} d={`M${xx} ${yy} v${FILA}`} stroke={RAYA} strokeWidth={0.18} />);
      const celda = codigoAncho(p);
      piezas.push(<Texto key={`hc${k}`} x={xx + celda / 2} y={yy + FILA / 2 + 1} pt={7.9} peso={700} anchor="middle">{p.codigos[k] ?? ""}</Texto>);
      xx += celda;
      if (k < p.opciones.length - 1) piezas.push(<path key={`hs${k}`} d={`M${xx} ${yy} v${FILA}`} stroke={RAYA} strokeWidth={0.18} />);
    });
    yy += FILA;
  } else {
    const multiple = p.marca === "cuadro";
    const marca = multiple ? 5 : 0;
    // La columna del código se ensancha con el código más largo (040101 no cabe donde cabe 1).
    const cod = codigoAncho(p);
    const todas = p.restantes > 0 ? [...opciones, `y ${p.restantes} más`] : opciones;
    todas.forEach((o, k) => {
      const extra = p.restantes > 0 && k === todas.length - 1;
      if (k % 2 === 1) piezas.push(<rect key={`z${k}`} x={bx} y={yy + 0.15} width={bw} height={FILA - 0.15} fill={ZEBRA} />);
      if (multiple && !extra) piezas.push(<rect key={`m${k}`} x={bx + 1.2} y={yy + FILA / 2 - 1.5} width={3} height={3} fill={PAPEL} stroke={MARCO} strokeWidth={0.2} />);
      if (!extra) piezas.push(<Texto key={`c${k}`} x={bx + marca + cod / 2} y={yy + FILA / 2 + 1} pt={7.9} peso={700} anchor="middle">{p.codigos[k] ?? ""}</Texto>);
      piezas.push(<Texto key={`o${k}`} x={bx + marca + cod + 1.2} y={yy + FILA / 2 + 1} pt={7.9} color={extra ? SUAVE : TINTA} estilo={extra ? "italic" : undefined}>{partirEnLineas(o, caben(bw - marca - cod - 2, 7.9), 1)[0]}</Texto>);
      yy += FILA;
      if (k < todas.length - 1) piezas.push(<path key={`r${k}`} d={`M${bx} ${yy} h${bw}`} stroke={RAYA} strokeWidth={0.18} />);
    });
    piezas.push(<path key="div" d={`M${bx + marca + cod} ${y + cabeza} V${yy}`} stroke={RAYA} strokeWidth={0.18} />);
  }
  piezas.unshift(<rect key="marco" x={bx} y={y} width={bw} height={yy - y} fill={PAPEL} stroke={MARCO} strokeWidth={0.22} />);
  piezas.push(<path key="bajo-cab" d={`M${bx} ${y + cabeza} h${bw}`} stroke={MARCO} strokeWidth={0.2} />);
  return [<g key={`q${x}-${y}`}>{piezas}</g>, yy - y + H(0.013)];
}

/** Preguntas a una o dos columnas desde `y`, con las bandas de sección a todo el ancho. */
function flujo(y0: number, columnas: 1 | 2, preguntas: readonly PreguntaDePagina[], enFila: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  let y = y0;
  let i = 0;
  while (i < preguntas.length && y < CONTENIDO_FIN - 10) {
    const p = preguntas[i]!;
    if (p.seccion) {
      const [b, alto] = banda(y, p.seccion);
      if (y + alto + 12 > CONTENIDO_FIN) break;
      out.push(b);
      y += alto + H(0.011);
    }
    // El tramo hasta la próxima banda.
    let fin = i + 1;
    while (fin < preguntas.length && !preguntas[fin]!.seccion) fin += 1;
    const tramo = preguntas.slice(i, fin);
    if (columnas === 1) {
      let k = 0;
      for (; k < tramo.length; k++) {
        const [dib, alto] = pregunta(FULL_X, y, FULL_W, tramo[k]!, enFila);
        if (y + alto > CONTENIDO_FIN) break;
        out.push(dib);
        y += alto;
      }
      if (k < tramo.length) return out;
    } else {
      // Dos columnas parejas: la izquierda hasta la mitad del alto del tramo y el resto a la derecha.
      const medidas = tramo.map((p2) => pregunta(0, 0, COL_W, p2, enFila)[1]);
      const total = medidas.reduce((a, b) => a + b, 0);
      let acum = 0;
      let corte = tramo.length;
      for (let k = 0; k < tramo.length; k++) {
        if (acum + medidas[k]! / 2 > total / 2) { corte = Math.max(1, k); break; }
        acum += medidas[k]!;
      }
      const alturas = [0, 0];
      const top = y;
      tramo.forEach((p2, k) => {
        const c = k < corte ? 0 : 1;
        const yy = top + alturas[c]!;
        const [dib, alto] = pregunta(COL_X[c], yy, COL_W, p2, enFila);
        if (yy + alto <= CONTENIDO_FIN) out.push(dib);
        alturas[c] = alturas[c]! + alto;
      });
      const alto = Math.max(alturas[0]!, alturas[1]!);
      if (alturas[1]! > 0) {
        const xd = (COL_X[0] + COL_W + COL_X[1]) / 2;
        out.push(<path key={`div${top}`} d={`M${xd} ${top} V${Math.min(CONTENIDO_FIN, top + alto - H(0.006))}`} stroke={TINTA} strokeWidth={0.2} />);
      }
      y = top + alto;
    }
    i = fin;
  }
  return out;
}

export function MaquetaPagina({ estado, hayMatrices, pagina }: {
  estado: PdfDialogState;
  hayMatrices: boolean;
  /** El contenido real del formulario (L36). Sin él se dibuja una página con preguntas de muestra. */
  pagina?: PrimeraPagina | null;
}) {
  const titulo = estado.documentTitle.trim() || pagina?.titulo || "Título del formulario";
  const preguntas = pagina?.preguntas.length ? pagina.preguntas : MUESTRA;
  const partes: ReactNode[] = [];
  let y = CONTENIDO_TOP + H(0.011);
  // Portada: el título centrado, su regla corta, "institución, periodo" y el bloque de control.
  const lineasTitulo = partirEnLineas(titulo, 46, 2);
  lineasTitulo.forEach((l, i) => partes.push(<Texto key={`t${i}`} x={105} y={y + 5 + i * H(0.023)} pt={15} peso={700} anchor="middle">{l}</Texto>));
  y += lineasTitulo.length * H(0.023) + H(0.005);
  partes.push(<path key="regla" d={`M${105 - 0.055 * RW} ${y} h${0.11 * RW}`} stroke={TINTA} strokeWidth={0.42} />);
  y += H(0.011);
  const subtitulo = [estado.institution.trim(), estado.period.trim()].filter(Boolean).join(", ");
  if (subtitulo) {
    partes.push(<Texto key="sub" x={105} y={y + 3} pt={9} anchor="middle">{partirEnLineas(subtitulo, caben(FULL_W, 9), 1)[0]}</Texto>);
    y += H(0.016);
  }
  if (estado.controlBlock) {
    const hueco = 0.02 * RW;
    const ancho = (FULL_W - hueco * 2) / 3;
    const base = y + H(0.02);
    ["Encuestador:", "Fecha:", "Supervisor:"].forEach((r, k) => {
      const x0 = FULL_X + k * (ancho + hueco);
      partes.push(
        <g key={r}>
          <Texto x={x0} y={base - 0.8} pt={8}>{r}</Texto>
          <path d={`M${x0} ${base} h${ancho}`} stroke={TINTA} strokeWidth={0.21} />
        </g>,
      );
    });
    y += H(0.03);
  }
  if (estado.defaultIntro) {
    const [b, alto] = banda(y, "Instrucciones");
    partes.push(b);
    y += alto + 3.4;
    partes.push(<Texto key="intro" x={FULL_X + 1.5} y={y} pt={7.3}>Use este cuestionario en papel siguiendo los saltos impresos. Registre códigos y marcas de forma legible.</Texto>);
    y += H(0.016);
  }
  // Una matriz a lo ancho marca dónde iría la tabla cuando hay candidatas activas.
  if (hayMatrices && estado.matrixLayout === "full") {
    const alto = 15;
    partes.push(
      <g key="matriz">
        <rect x={FULL_X + 1.2} y={y} width={FULL_W - 2.4} height={alto} fill={PAPEL} stroke={RAYA} strokeWidth={0.2} />
        <rect x={FULL_X + 1.2} y={y} width={FULL_W - 2.4} height={4.6} fill={BANDA} />
        {[0, 1, 2, 3, 4].map((c) => <path key={c} d={`M${FULL_X + 1.2 + (FULL_W - 2.4) * (0.42 + c * 0.116)} ${y} v${alto}`} stroke={RAYA} strokeWidth={0.18} />)}
        {[1, 2].map((r) => <path key={`f${r}`} d={`M${FULL_X + 1.2} ${y + 4.6 + r * 3.5} h${FULL_W - 2.4}`} stroke={RAYA} strokeWidth={0.18} />)}
      </g>,
    );
    y += alto + H(0.013);
  }
  const columnas = estado.columns === 1 ? 1 : 2;
  partes.push(...flujo(y, columnas, preguntas, estado.likertHorizontal));
  return (
    <svg className="pulso-xf-imp-pagina" viewBox="0 0 210 297" role="img"
      aria-label={pagina?.preguntas.length ? "Primera página del cuestionario con estas opciones" : "Esquema de la primera página con estas opciones"}>
      <rect x={0.25} y={0.25} width={209.5} height={296.5} fill={PAPEL} stroke={RAYA} strokeWidth={0.4} />
      <Cabecera estado={estado} titulo={titulo} />
      {partes}
      <Pie titulo={titulo} />
    </svg>
  );
}

/** Preguntas de muestra cuando el formulario todavía no tiene ninguna imprimible. */
const MUESTRA: readonly PreguntaDePagina[] = [
  { numero: "1", texto: "Pregunta de ejemplo con opciones", nombre: "p1", conVariable: false, seccion: "Sección", marca: "circulo", opciones: ["Primera opción", "Segunda opción", "Tercera opción"], codigos: ["1", "2", "3"], restantes: 0, escala: false },
  { numero: "2", texto: "Pregunta de respuesta escrita", nombre: "p2", conVariable: false, marca: "linea", opciones: [], codigos: [], restantes: 0, escala: false },
  { numero: "3", texto: "Escala de acuerdo", nombre: "p3", conVariable: false, marca: "circulo", opciones: ["Muy en desacuerdo", "En desacuerdo", "De acuerdo", "Muy de acuerdo"], codigos: ["1", "2", "3", "4"], restantes: 0, escala: true },
  { numero: "4", texto: "Pregunta numérica", nombre: "p4", conVariable: false, marca: "linea", opciones: [], codigos: [], restantes: 0, escala: false },
];
