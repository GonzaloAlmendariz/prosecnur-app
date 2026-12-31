// Íconos de los tipos de gráfico (F6.1b). Sin marco: el esqueleto de lo que el RECETARIO dibuja, no el nombre del
// graficador (barras categóricas = columnas, p68; barras agrupadas = ranking en barras horizontales, p73; indicador
// numérico = columnas de promedios con su valor, p82). La categoría mayor va en el acento.
// Fuente: docs/qa/inventario-iconos-recetario-2026-10-10.md §B y §C.

import { ICONOS_PUBLICO } from "./iconosPublico";
import { TONO } from "./geometriaLamina";
import { Acento, Bloque, Circulo, Trazo } from "./rasgosLamina";

type DibujoGrafico = () => JSX.Element;

/** Preset del recetario sin graficador propio: multi-apiladas con una pregunta de dos categorías (p76). */
export const PRESET_DICOTOMICA = "dicotomica";

const EJE_IZQ = "M3.75 3.75V20.25";
const BASE = "M3 20.25H21";

const pentagono = (cx: number, cy: number, r: number, k: readonly number[] = [1, 1, 1, 1, 1]): string =>
  [0, 1, 2, 3, 4].map((i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const f = k[i] ?? 1;
    return `${Math.round((cx + r * f * Math.cos(a)) * 1000) / 1000},${Math.round((cy + r * f * Math.sin(a)) * 1000) / 1000}`;
  }).join(" ");

const ICONOS: Readonly<Record<string, DibujoGrafico>> = {
  ...ICONOS_PUBLICO,
  // Barras categóricas (p68): columnas, de mayor a menor.
  p_barras_categoricas: () => (
    <>
      <Trazo d={BASE} />
      <Acento><Bloque x={4.5} y={4.5} w={3.75} h={15} tono="pleno" /></Acento>
      <Bloque x={10.125} y={9} w={3.75} h={10.5} />
      <Bloque x={15.75} y={13.5} w={3.75} h={6} />
    </>
  ),
  // Dicotómica (p76): una barra partida en dos, la mayor en acento.
  p_dicotomica: () => (
    <>
      <Acento><Bloque x={3} y={9} w={12} h={6} tono="pleno" /></Acento>
      <Bloque x={15.5} y={9} w={5.5} h={6} />
    </>
  ),
  // Ranking en barras (p73): barras horizontales ordenadas.
  p_barras_agrupadas: () => (
    <>
      <Trazo d={EJE_IZQ} />
      <Acento><Bloque x={6} y={4.5} w={15} h={3.75} tono="pleno" /></Acento>
      <Bloque x={6} y={10.125} w={10.5} h={3.75} />
      <Bloque x={6} y={15.75} w={6} h={3.75} />
    </>
  ),
  // Citas representativas (TXT-4): comillas de apertura y dos líneas de texto.
  p_citas: () => (
    <>
      <Acento><Bloque x={3.75} y={4.5} w={3} h={3.75} tono="pleno" /><Bloque x={8.25} y={4.5} w={3} h={3.75} tono="pleno" /></Acento>
      <Trazo d="M3.75 13.5H20.25M3.75 18H15" />
    </>
  ),
  // Lista ordenada: el rótulo y su barra, de mayor a menor (en barras desde el 2026-12-29).
  p_lollipop: () => (
    <>
      <Trazo d="M3 4.5H6.75M3 9.5H6.75M3 14.5H6.75M3 19.5H6.75" />
      <Acento><Bloque x={9} y={3} w={12} h={3} tono="pleno" /></Acento>
      <Bloque x={9} y={8} w={9} h={3} />
      <Bloque x={9} y={13} w={6} h={3} />
      <Bloque x={9} y={18} w={3.75} h={3} />
    </>
  ),
  // Ranking de una pregunta de ordenamiento: el puesto en un punto y la barra por lugares, del primero (pleno) al último.
  p_ranking: () => (
    <>
      <Acento><Circulo cx={4.5} cy={6.375} r={1.5} /><Bloque x={7.5} y={4.5} w={7} h={3.75} tono="pleno" /></Acento>
      <Circulo cx={4.5} cy={12} r={1.5} tono="apoyo" />
      <Circulo cx={4.5} cy={17.625} r={1.5} tono="apoyo" />
      <Bloque x={14.75} y={4.5} w={3.5} h={3.75} tono="apoyo" />
      <Bloque x={18.5} y={4.5} w={2.5} h={3.75} />
      <Bloque x={7.5} y={10.125} w={4.5} h={3.75} tono="apoyo" />
      <Bloque x={12.25} y={10.125} w={5} h={3.75} tono="apoyo" />
      <Bloque x={17.5} y={10.125} w={3.5} h={3.75} />
      <Bloque x={7.5} y={15.75} w={2.5} h={3.75} tono="apoyo" />
      <Bloque x={10.25} y={15.75} w={4} h={3.75} />
      <Bloque x={14.5} y={15.75} w={6.5} h={3.75} />
    </>
  ),
  // Matriz de cuadrantes (p91): dos ejes que se cruzan y puntos en sus cuadrantes, uno destacado.
  p_matriz_cuadrantes: () => (
    <>
      <Trazo d="M12 3.75V20.25M3.75 12H20.25" />
      <Circulo cx={16.5} cy={7.5} r={1.875} tono="apoyo" />
      <Circulo cx={8.25} cy={16.5} r={1.875} tono="apoyo" />
      <Circulo cx={17.25} cy={15.75} r={1.875} tono="apoyo" />
      <Acento>
        <Circulo cx={7.5} cy={7.5} r={2.25} />
      </Acento>
    </>
  ),
  // Brecha entre dos públicos (p88).
  p_dumbbell: () => (
    <>
      <Trazo d="M4.5 5.25H17.25M9 12H19.5M6.75 18.75H13.5" />
      <Circulo cx={4.5} cy={5.25} r={1.875} tono="apoyo" />
      <Circulo cx={9} cy={12} r={1.875} tono="apoyo" />
      <Circulo cx={6.75} cy={18.75} r={1.875} tono="apoyo" />
      <Acento>
        <Circulo cx={17.25} cy={5.25} r={2.25} />
        <Circulo cx={19.5} cy={12} r={2.25} />
        <Circulo cx={13.5} cy={18.75} r={2.25} />
      </Acento>
    </>
  ),
  // Panorama de públicos (ADR 0134): una fila por público, un punto por pregunta y la mediana como línea vertical.
  p_panorama: () => (
    <>
      <Circulo cx={5.25} cy={6} r={1.5} tono="apoyo" />
      <Circulo cx={9.75} cy={6} r={1.5} tono="apoyo" />
      <Circulo cx={17.25} cy={6} r={1.5} tono="apoyo" />
      <Circulo cx={7.5} cy={12} r={1.5} tono="apoyo" />
      <Circulo cx={15.75} cy={12} r={1.5} tono="apoyo" />
      <Circulo cx={19.5} cy={12} r={1.5} tono="apoyo" />
      <Circulo cx={4.5} cy={18} r={1.5} tono="apoyo" />
      <Circulo cx={9} cy={18} r={1.5} tono="apoyo" />
      <Circulo cx={18} cy={18} r={1.5} tono="apoyo" />
      <Acento><Trazo d="M12.75 3V21" tono="pleno" /></Acento>
    </>
  ),
  // Síntesis: premisas ordenadas, una barra por pregunta de mayor a menor; la mayor en acento.
  p_sintesis_premisas: () => (
    <>
      <Trazo d={EJE_IZQ} />
      <Acento><Bloque x={4.5} y={4.5} w={15} h={2.625} tono="pleno" /></Acento>
      <Bloque x={4.5} y={8.625} w={12.75} h={2.625} />
      <Bloque x={4.5} y={12.75} w={9.75} h={2.625} />
      <Bloque x={4.5} y={16.875} w={6} h={2.625} />
    </>
  ),
  // Síntesis: mapa de calor, preguntas en filas y grupos en columnas; más intensa la celda mayor.
  p_sintesis_calor: () => (
    <>
      <Bloque x={3} y={3} w={5.25} h={5.25} />
      <Bloque x={15.75} y={3} w={5.25} h={5.25} />
      <Bloque x={9.375} y={9.375} w={5.25} h={5.25} />
      <Bloque x={15.75} y={9.375} w={5.25} h={5.25} />
      <Bloque x={3} y={15.75} w={5.25} h={5.25} />
      <Bloque x={9.375} y={15.75} w={5.25} h={5.25} />
      <Acento>
        <Bloque x={9.375} y={3} w={5.25} h={5.25} tono="pleno" />
        <Bloque x={3} y={9.375} w={5.25} h={5.25} tono="pleno" />
        <Bloque x={15.75} y={15.75} w={5.25} h={5.25} tono="pleno" />
      </Acento>
    </>
  ),
  // Columnas por público: un panel por público con una columna por respuesta de la escala.
  p_sintesis_columnas: () => (
    <>
      <Bloque x={3} y={15} w={2.25} h={6} />
      <Bloque x={6} y={11.25} w={2.25} h={9.75} />
      <Bloque x={13.5} y={12.75} w={2.25} h={8.25} />
      <Bloque x={16.5} y={15.75} w={2.25} h={5.25} />
      <Acento>
        <Bloque x={9} y={4.5} w={2.25} h={16.5} tono="pleno" />
        <Bloque x={19.5} y={7.5} w={2.25} h={13.5} tono="pleno" />
      </Acento>
    </>
  ),
  // Síntesis: puntos por grupo, una fila por pregunta con un punto por grupo sobre su línea.
  p_sintesis_puntos: () => (
    <>
      <Trazo d="M3.75 5.25H20.25M3.75 12H20.25M3.75 18.75H20.25" />
      <Circulo cx={7.5} cy={5.25} r={1.5} tono="apoyo" />
      <Circulo cx={11.25} cy={12} r={1.5} tono="apoyo" />
      <Circulo cx={5.25} cy={18.75} r={1.5} tono="apoyo" />
      <Acento>
        <Circulo cx={16.5} cy={5.25} r={1.875} />
        <Circulo cx={18.75} cy={12} r={1.875} />
        <Circulo cx={13.5} cy={18.75} r={1.875} />
      </Acento>
    </>
  ),
  // Síntesis: pendiente entre dos mediciones, una línea por pregunta de la anterior a la actual.
  p_sintesis_pendiente: () => (
    <>
      <Trazo d="M5.25 3.75V20.25M18.75 3.75V20.25" />
      <Trazo d="M5.25 15L18.75 6M5.25 9L18.75 16.5" />
      <Acento><Trazo d="M5.25 18L18.75 10.5" tono="pleno" /></Acento>
    </>
  ),
  // Síntesis: resultado por año, dos paneles con las mediciones anteriores en claro y la actual en acento.
  p_sintesis_anios: () => (
    <>
      <Trazo d="M3 20.25H10.5M13.5 20.25H21" />
      <Bloque x={3} y={9.75} w={2.25} h={10.5} />
      <Bloque x={5.625} y={7.5} w={2.25} h={12.75} />
      <Bloque x={13.5} y={12.75} w={2.25} h={7.5} />
      <Bloque x={16.125} y={11.25} w={2.25} h={9} />
      <Acento>
        <Bloque x={8.25} y={4.5} w={2.25} h={15.75} tono="pleno" />
        <Bloque x={18.75} y={8.25} w={2.25} h={12} tono="pleno" />
      </Acento>
    </>
  ),
  // Fortalezas y alertas (ADR 0135): las más altas a la izquierda, las más bajas a la derecha; la mayor en acento.
  p_fortalezas: () => (
    <>
      <Acento><Bloque x={3} y={5.25} w={7.5} h={3} tono="pleno" /></Acento>
      <Bloque x={3} y={10.5} w={6} h={3} />
      <Bloque x={3} y={15.75} w={5.25} h={3} />
      <Bloque x={13.5} y={5.25} w={3} h={3} />
      <Bloque x={13.5} y={10.5} w={4.5} h={3} />
      <Bloque x={13.5} y={15.75} w={5.25} h={3} />
      <Trazo d="M12 3.75V20.25" />
    </>
  ),
  // Cobertura y participación (ADR 0135): la cifra de casos a la izquierda y, por público, la tasa contra la meta.
  p_cobertura: () => (
    <>
      <Acento><Bloque x={3} y={4.5} w={5.25} h={6} tono="pleno" /></Acento>
      <Bloque x={3} y={13.5} w={5.25} h={6} />
      <Trazo d="M11.25 3.75V20.25" />
      <Bloque x={12} y={5.25} w={9} h={2.25} tono="pleno" />
      <Bloque x={12} y={8.25} w={6} h={2.25} />
      <Bloque x={12} y={14.25} w={8.25} h={2.25} tono="pleno" />
      <Bloque x={12} y={17.25} w={6.75} h={2.25} />
    </>
  ),
  // Escala con Top Two Box (p78): filas de segmentos; el primero de cada fila en acento.
  p_barras_multiapiladas: () => {
    const filas: ReadonlyArray<readonly [number, number, number]> = [[4.5, 8.25, 4.5], [10.125, 5.25, 6.75], [15.75, 9, 3.75]];
    return (
      <>
        <Acento>{filas.map(([y, a]) => <Bloque key={y} x={3} y={y} w={a} h={3.75} tono="pleno" />)}</Acento>
        {filas.map(([y, a, b]) => (
          <g key={y}>
            <Bloque x={4.5 + a} y={y} w={b} h={3.75} />
            <Bloque x={6 + a + b} y={y} w={15 - a - b} h={3.75} tono="apoyo" />
          </g>
        ))}
      </>
    );
  },
  // Dicotómica (p76): una barra partida en dos.
  [PRESET_DICOTOMICA]: () => (
    <>
      <Acento><Bloque x={3} y={7.5} w={11.25} h={9} tono="pleno" /></Acento>
      <Bloque x={15.75} y={7.5} w={5.25} h={9} />
    </>
  ),
  // Barras divergentes (p71).
  p_barras_divergentes: () => (
    <>
      <Bloque x={4.5} y={4.5} w={6.75} h={3.75} />
      <Bloque x={8.25} y={10.125} w={3} h={3.75} />
      <Bloque x={6.75} y={15.75} w={4.5} h={3.75} />
      <Acento>
        <Bloque x={12.75} y={4.5} w={3.75} h={3.75} tono="pleno" />
        <Bloque x={12.75} y={10.125} w={7.5} h={3.75} tono="pleno" />
        <Bloque x={12.75} y={15.75} w={5.25} h={3.75} tono="pleno" />
      </Acento>
      <Trazo d="M12 3V21" tono="pleno" />
    </>
  ),
  // Torta (p69).
  p_pie: () => (
    <>
      <Circulo cx={12} cy={12} r={8.25} tono="lleno" />
      <Acento><path d="M12 12V3.75A8.25 8.25 0 0 1 19.85 14.55Z" fill="currentColor" /></Acento>
      <Trazo d="M12 12L6.17 17.83" />
    </>
  ),
  // Dona (p70).
  p_donut: () => (
    <>
      <circle cx={12} cy={12} r={6.375} fill="none" stroke="currentColor" strokeOpacity={TONO.lleno} strokeWidth={3.75} />
      <Acento>
        <path d="M12 5.625A6.375 6.375 0 0 1 18.06 13.97" fill="none" stroke="currentColor" strokeWidth={3.75} />
      </Acento>
    </>
  ),
  // Histograma (p81): columnas contiguas.
  p_histograma: () => (
    <>
      <Trazo d={BASE} />
      <Bloque x={3} y={15.75} w={3} h={3.75} rx={0} />
      <Bloque x={6} y={11.25} w={3} h={8.25} rx={0} />
      <Bloque x={9} y={6.75} w={3} h={12.75} rx={0} />
      <Acento><Bloque x={12} y={4.5} w={3} h={15} rx={0} tono="pleno" /></Acento>
      <Bloque x={15} y={9.75} w={3} h={9.75} rx={0} />
      <Bloque x={18} y={15} w={3} h={4.5} rx={0} />
    </>
  ),
  // Indicador numérico (p82): columnas de promedios, parejas, con su valor encima.
  p_numerico: () => (
    <>
      <Trazo d={BASE} />
      <Trazo d="M5.25 6H7.5M10.875 4.5H13.125M16.5 7.5H18.75" />
      <Bloque x={4.5} y={9} w={3.75} h={10.5} />
      <Acento><Bloque x={10.125} y={7.5} w={3.75} h={12} tono="pleno" /></Acento>
      <Bloque x={15.75} y={10.5} w={3.75} h={9} />
    </>
  ),
  // Diagrama de caja (p83).
  p_boxplot: () => (
    <>
      <Trazo d="M7.875 3.75V8.25M7.875 15.75V20.25M16.125 6.75V10.5M16.125 15.75V18.75" />
      <rect x={5.25} y={8.25} width={5.25} height={7.5} rx={0.75} fill="currentColor" fillOpacity={TONO.lleno}
        stroke="currentColor" strokeWidth={1.5} />
      <Trazo d="M5.25 12.75H10.5" tono="pleno" />
      <Acento>
        <rect x={13.5} y={10.5} width={5.25} height={5.25} rx={0.75} fill="currentColor" fillOpacity={TONO.lleno}
          stroke="currentColor" strokeWidth={1.5} />
        <Trazo d="M13.5 13.5H18.75" tono="pleno" />
      </Acento>
    </>
  ),
  // Media y rango (p84): rangos con topes y la media.
  p_media_rango: () => (
    <>
      <Trazo d="M6 8.25V18M4.5 8.25H7.5M4.5 18H7.5M12 4.5V15M10.5 4.5H13.5M10.5 15H13.5M18 10.5V19.5M16.5 10.5H19.5M16.5 19.5H19.5" />
      <Circulo cx={6} cy={13.5} r={2.25} tono="apoyo" />
      <Acento><Circulo cx={12} cy={9.75} r={2.25} /></Acento>
      <Circulo cx={18} cy={15} r={2.25} tono="apoyo" />
    </>
  ),
  // Un porcentaje por grupo: una barra por grupo, en su orden, con sus casos al lado.
  p_puntos_comparativos: () => (
    <>
      <Trazo d={EJE_IZQ} />
      <Bloque x={6} y={4.5} w={9} h={3.75} />
      <Acento><Bloque x={6} y={10.125} w={12} h={3.75} tono="pleno" /></Acento>
      <Bloque x={6} y={15.75} w={7.5} h={3.75} />
      <Trazo d="M17.25 6.375H19.5M20.25 12H21.75M15.75 17.625H18" />
    </>
  ),
  // Serie temporal (p89–90).
  // Total y línea por nivel: la franja del total arriba y, abajo, una línea por serie con un punto por nivel.
  p_lineas_nivel: () => (
    <>
      <Acento><Bloque x={3} y={3.75} w={9} h={3} tono="pleno" /></Acento>
      <Bloque x={12.75} y={3.75} w={4.5} h={3} />
      <Bloque x={18} y={3.75} w={3} h={3} tono="apoyo" />
      <Trazo d="M3 20.25H21" />
      <Trazo d="M4.5 13.5L12 11.25L19.5 9.75M4.5 17.25L12 16.5L19.5 15" />
      <Circulo cx={4.5} cy={13.5} r={1.5} tono="apoyo" />
      <Circulo cx={12} cy={11.25} r={1.5} tono="apoyo" />
      <Circulo cx={19.5} cy={9.75} r={1.5} tono="apoyo" />
    </>
  ),
  p_serie_temporal: () => (
    <>
      <Trazo d="M3.75 3.75V20.25H20.25" />
      <Trazo d="M6 16.5L10.5 14.25L15 15L19.5 12.75" />
      <Acento>
        <Trazo d="M6 12.75L10.5 8.25L15 9.75L19.5 5.25" tono="pleno" />
        <Circulo cx={6} cy={12.75} r={1.5} />
        <Circulo cx={19.5} cy={5.25} r={1.5} />
      </Acento>
    </>
  ),
  // Radar con tabla (p92).
  p_radar: () => (
    <>
      <polygon points={pentagono(7.875, 12.6, 5.625)} fill="none" stroke="currentColor" strokeOpacity={TONO.apoyo}
        strokeWidth={1.5} strokeLinejoin="round" />
      <Acento>
        <polygon points={pentagono(7.875, 12.6, 5.625, [0.9, 0.55, 0.8, 0.45, 0.65])} fill="currentColor"
          fillOpacity={TONO.lleno} stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />
      </Acento>
      <rect x={15.75} y={6} width={5.25} height={12.75} rx={0.75} fill="none" stroke="currentColor"
        strokeOpacity={TONO.apoyo} strokeWidth={1.5} />
      <Trazo d="M15.75 10.25H21M15.75 14.5H21" />
    </>
  ),
  // Nube de palabras (p100).
  p_nube_palabras: () => (
    <>
      <Trazo d="M5.25 7.5H10.5" ancho={2.25} />
      <Trazo d="M13.5 7.5H18.75" tono="lleno" />
      <Acento><Trazo d="M7.5 12H16.5" tono="pleno" ancho={3} /></Acento>
      <Trazo d="M3.75 16.5H8.25" tono="lleno" />
      <Trazo d="M11.25 16.5H19.5" ancho={2.25} />
    </>
  ),
  // Mapa territorial (p105–108): el distrito con el marcador de cobertura.
  p_mapa_cobertura_territorial: () => (
    <>
      <path d="M4.5 6.75L9.75 3.75L17.25 5.25L20.25 11.25L17.25 18.75L9 20.25L3.75 14.25Z" fill="currentColor"
        fillOpacity={TONO.lleno} stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />
      <Acento>
        <path fill="currentColor" fillRule="evenodd"
          d="M12 18.75C9 15.55 7.5 13.05 7.5 10.875A4.5 4.5 0 0 1 16.5 10.875C16.5 13.05 15 15.55 12 18.75ZM10.5 10.875A1.5 1.5 0 1 0 13.5 10.875A1.5 1.5 0 1 0 10.5 10.875Z" />
      </Acento>
    </>
  ),
  // Mapa de resultado por distrito (p106).
  p_mapa_resultado_distrital: () => (
    <>
      <path d="M5.25 4.5L12 3.75L11.25 11.25L3.75 9Z" fill="currentColor" fillOpacity={TONO.lleno} />
      <Acento><path d="M12 3.75L19.5 6L20.25 12.75L11.25 11.25Z" fill="currentColor" /></Acento>
      <path d="M3.75 9L11.25 11.25L9.75 20.25L4.5 15.75Z" fill="currentColor" fillOpacity={TONO.apoyo} />
      <path d="M11.25 11.25L20.25 12.75L16.5 19.5L9.75 20.25Z" fill="currentColor" fillOpacity={TONO.lleno} />
      <path d="M5.25 4.5L12 3.75L19.5 6L20.25 12.75L16.5 19.5L9.75 20.25L4.5 15.75L3.75 9Z" fill="none"
        stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />
    </>
  ),
  // Cifra destacada (p17–18, 172–175).
  p_cifra: () => (
    <>
      <Circulo cx={7.125} cy={7.125} r={2.625} hueco />
      <Circulo cx={16.875} cy={16.875} r={2.625} hueco />
      <Acento><Trazo d="M18.75 5.25L5.25 18.75" tono="pleno" ancho={2.25} /></Acento>
    </>
  ),
  // Tabla (p197).
  p_tabla: () => (
    <>
      <rect x={3} y={4.5} width={18} height={15} rx={1.5} fill="none" stroke="currentColor" strokeWidth={1.5} />
      <Acento><Bloque x={4.5} y={6} w={15} h={2.25} tono="pleno" /></Acento>
      <Trazo d="M3 11.25H21M3 15.375H21M9.75 11.25V19.5" />
    </>
  ),
  // Mapa de calor por cruce (L10-6, CCSS Perfil): los grupos del cruce en filas, con su rótulo a la izquierda, y las
  // opciones de la pregunta en columnas; la celda mayor en el acento.
  p_heatmap_cruce: () => (
    <>
      <Trazo d="M3.75 6.75H6.75M3.75 12H6.75M3.75 17.25H6.75" />
      <Acento><Bloque x={8.25} y={4.875} w={3.75} h={3.75} tono="pleno" /></Acento>
      <Bloque x={12.75} y={4.875} w={3.75} h={3.75} tono="lleno" />
      <Bloque x={17.25} y={4.875} w={3.75} h={3.75} tono="apoyo" />
      <Bloque x={8.25} y={10.125} w={3.75} h={3.75} tono="lleno" />
      <Bloque x={12.75} y={10.125} w={3.75} h={3.75} tono="apoyo" />
      <Bloque x={17.25} y={10.125} w={3.75} h={3.75} tono="lleno" />
      <Bloque x={8.25} y={15.375} w={3.75} h={3.75} tono="apoyo" />
      <Bloque x={12.75} y={15.375} w={3.75} h={3.75} tono="lleno" />
      <Bloque x={17.25} y={15.375} w={3.75} h={3.75} tono="apoyo" />
    </>
  ),
};

/** Graficadores que comparten el ícono de otro tipo porque el recetario los dibuja igual. */
export const ALIAS_GRAFICO: Readonly<Record<string, string>> = {
  p_barras_apiladas: "p_barras_multiapiladas",
  p_mapa_distribucion: "p_mapa_resultado_distrital",   // el mismo mapa por zonas; el glifo del selector sí es propio
  p_barras_indicadores: "p_barras_categoricas",        // F3.4: una barra por indicador; el glifo del selector sí es propio
  p_tabla_indicadores: "p_tabla",                      // F3.4: fila por indicador; el glifo del selector sí es propio
  p_cuadrantes_indicadores: "p_matriz_cuadrantes",     // F3.4: un punto por grupo; el glifo del selector sí es propio
};

/**
 * Graficadores del registro sin ícono: no aparecen en el recetario y salieron del selector (`en_selector = FALSE`).
 * Se siguen dibujando en planes viejos; su ícono es el marco con ranura punteada.
 */
// «Pregunta filtro y subpregunta» es la pieza interna de la dependencia entre los dos gráficos de una lámina (Gonzalo,
// 2026-10-14: «la dependencia no es un tipo de gráfico»): no se elige como tipo; se declara en la lámina (DependenciaLamina).
export const GRAFICOS_RETIRADOS: ReadonlySet<string> = new Set(["p_filtro_subpregunta"]);

export const ICONOS_GRAFICO = ICONOS;

export function dibujoGrafico(tipo: string): DibujoGrafico | null {
  return ICONOS[tipo] ?? ICONOS[ALIAS_GRAFICO[tipo] ?? ""] ?? null;
}
