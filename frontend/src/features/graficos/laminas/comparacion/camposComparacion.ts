// Ajustes de los gráficos que comparan grupos: mapa de calor, diferencias, barras por público y columnas de la escala
// (api/R/graficos_comparacion_opciones.R, donde cada opción se declara una sola vez). Aquí van su rótulo y cuándo se
// muestra; el valor de fábrica, las opciones y la explicación salen del registro.

import type { Entrada } from "../argsDatosGrafico";
import { cuantosPublicos } from "./publicosDeLaComparacion";

const CALOR = ["p_sintesis_calor"];
const PREMISAS = ["p_sintesis_premisas"];
const COLUMNAS = ["p_sintesis_columnas"];
const DIFERENCIAS = ["p_dumbbell"];
const MEDICIONES = ["p_sintesis_anios"];
const TODOS = [...CALOR, ...PREMISAS, ...COLUMNAS, ...DIFERENCIAS];

/** Con una variable de grupo se comparan grupos y no públicos: el rótulo lo dice. */
const conGrupos = (rotulo: string): Pick<Entrada, "rotulo" | "textosEn"> => {
  const enGrupos = rotulo.replace("los dos públicos", "los dos grupos").replace("los públicos", "los grupos").replace("Públicos", "Grupos").replace("cada público", "cada grupo").replace("Público", "Grupo");
  return { rotulo, textosEn: Object.fromEntries(TODOS.map((g) => [g, (v: Valores) => ({ rotulo: typeof v.cruce === "string" && v.cruce ? enGrupos : rotulo })])) };
};

const pocos = conGrupos("Públicos con pocos casos");
const conPocos = { ...pocos, textosEn: { ...pocos.textosEn, p_sintesis_anios: () => ({ rotulo: "Mediciones con pocos casos" }) } };

type Valores = Readonly<Record<string, unknown>>;
const propia = (v: Valores) => v.paleta_calor === "propia";
const aparta = (v: Valores) => v.pocos_casos === "gris" || v.pocos_casos === "ocultar";
const conDiferencia = (v: Valores) => v.mostrar_brecha !== false || enBarras(v);

/** ¿Las diferencias salen en barras? Solo entre dos públicos; con más, el motor dibuja puntos. */
export const enBarras = (v: Valores): boolean => v.forma_diferencia === "barras" && cuantosPublicos(v) <= 2;

export const CAMPOS_COMPARACION: Readonly<Record<string, Entrada>> = {
  // El dibujo. Con cinco o seis públicos siempre se marcan los extremos: no hay qué elegir.
  forma_diferencia: {
    rotulo: "Dibujo", soloEn: DIFERENCIAS, cuando: (v) => cuantosPublicos(v) <= 4,
    ofrece: (o, v) => o === "auto" || (cuantosPublicos(v) <= 2 ? o === "barras" : o === "extremos"),
  },
  ejes_calor: { rotulo: "Filas del mapa", soloEn: CALOR },
  color_bajo: { rotulo: "Cifra más baja", soloEn: CALOR, cuando: propia },
  color_alto: { rotulo: "Cifra más alta", soloEn: CALOR, cuando: propia },
  cortes_calor: { rotulo: "Límites de los tramos", placeholder: "60, 75, 85", soloEn: CALOR, cuando: (v) => v.color_calor === "tramos" },
  medida_color: { rotulo: "Medida del color", soloEn: CALOR },
  escala_calor: { rotulo: "Escala del color", soloEn: CALOR },
  escala_min: { rotulo: "Límite inferior", placeholder: "Según los datos", soloEn: CALOR, cuando: (v) => v.escala_calor === "propia" },
  escala_max: { rotulo: "Límite superior", placeholder: "Según los datos", soloEn: CALOR, cuando: (v) => v.escala_calor === "propia" },
  leyenda_calor: { rotulo: "Leyenda del color", soloEn: CALOR },
  titulo_leyenda: { rotulo: "Título de la leyenda", placeholder: "Sin título", soloEn: CALOR, siActivo: "leyenda_calor" },
  filas_alternas: { rotulo: "Fondo en filas alternas", soloEn: DIFERENCIAS, cuando: enBarras },
  // Los públicos
  publico_resaltado: { ...conGrupos("Público resaltado"), soloEn: PREMISAS },
  colores_publicos: { ...conGrupos("Color de cada público"), soloEn: [...PREMISAS, ...DIFERENCIAS] },
  nombres_publicos: { ...conGrupos("Nombre de cada público"), control: "textos_publico", soloEn: TODOS },
  familias: { ...conGrupos("Encabezado sobre los públicos"), control: "textos_publico", placeholder: "Sin encabezado", soloEn: CALOR },
  casos_publico: { ...conGrupos("Casos de cada público"), soloEn: TODOS, porGraficador: { p_dumbbell: { cuando: enBarras } } },
  pocos_casos: { ...conPocos, soloEn: [...CALOR, ...PREMISAS, ...DIFERENCIAS, ...MEDICIONES] },
  casos_minimos: { rotulo: "Casos mínimos", placeholder: "Regla del estudio", soloEn: [...CALOR, ...PREMISAS, ...DIFERENCIAS, ...MEDICIONES], cuando: aparta },
  // La diferencia
  columna_diferencia: { rotulo: "Columna de diferencia", soloEn: CALOR },
  titulo_diferencia: {
    rotulo: "Encabezado", placeholder: "Diferencia", soloEn: [...CALOR, ...DIFERENCIAS],
    porGraficador: { p_sintesis_calor: { siActivo: "columna_diferencia" }, p_dumbbell: { cuando: (v) => v.mostrar_brecha !== false && !enBarras(v) } },
  },
  marcar_diferencias: { rotulo: "Marcar diferencias grandes", soloEn: DIFERENCIAS, cuando: conDiferencia },
  umbral_diferencia: {
    rotulo: "Diferencia mínima (puntos)", placeholder: "Regla del estudio", soloEn: DIFERENCIAS, cuando: (v) => (v.marcar_diferencias === true && conDiferencia(v)) || (v.banda_diferencia === true && enBarras(v)),
  },
  color_diferencia: { rotulo: "Color de las barras", soloEn: DIFERENCIAS, cuando: enBarras },
  color_barra_diferencia: { rotulo: "Color único", soloEn: DIFERENCIAS, cuando: (v) => enBarras(v) && v.color_diferencia === "unico" },
  grosor_diferencia: { rotulo: "Grosor de las barras", soloEn: DIFERENCIAS, cuando: enBarras },
  signo_diferencia: { rotulo: "Signo en la diferencia", soloEn: DIFERENCIAS, cuando: enBarras },
  cifras_publicos: { ...conGrupos("Cifras de los dos públicos"), soloEn: DIFERENCIAS, cuando: enBarras },
  banda_diferencia: { rotulo: "Franja de diferencias pequeñas", soloEn: DIFERENCIAS, cuando: enBarras },
  limite_diferencia: { rotulo: "Límite del eje (puntos)", placeholder: "Automático", soloEn: DIFERENCIAS, cuando: enBarras },
  lados_diferencia: { rotulo: "Encabezados de los lados", soloEn: DIFERENCIAS, cuando: enBarras },
  texto_lado_izquierdo: { rotulo: "Lado izquierdo", placeholder: "Automático", soloEn: DIFERENCIAS, siActivo: "lados_diferencia", cuando: enBarras },
  texto_lado_derecho: { rotulo: "Lado derecho", placeholder: "Automático", soloEn: DIFERENCIAS, siActivo: "lados_diferencia", cuando: enBarras },
  // Cifras y textos
  mostrar_cifras: { rotulo: "Cifras en las celdas", soloEn: CALOR },
  mostrar_corte: { rotulo: "Cifra bajo cada panel", soloEn: COLUMNAS },
  neutras_etiquetas: { rotulo: "Texto bajo las columnas", soloEn: COLUMNAS },
  mostrar_extremos: { rotulo: "Significado de los extremos", soloEn: COLUMNAS, cuando: (v) => v.neutras_etiquetas !== "texto" },
  secciones: { rotulo: "Títulos entre las filas", soloEn: [...CALOR, ...PREMISAS, ...DIFERENCIAS] },
  nota_grafico: { rotulo: "Nota del pie", soloEn: TODOS },
  texto_nota: { rotulo: "Texto de la nota", soloEn: TODOS, cuando: (v) => v.nota_grafico === "propia" },
};
