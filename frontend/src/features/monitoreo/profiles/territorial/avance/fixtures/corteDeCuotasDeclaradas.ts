// `dashboard.cuotas` con dimensiones declaradas (ADR 0147), con la forma que serializa Plumber
// (monitoreo_territorial_avance_cuotas_declaradas): escalares en arreglo de uno, NA como "NA" o null.
//
// - LIMA: Comas, cuota en la zona, sexo × condición de estudio; la condición sin variable en la base, así que
//   sus celdas publican efectivas = NA (sin variable) y nunca 0. Una ficha con excedente en una meta y falta en
//   otra: no está completa y el excedente no suma.
// - REGIONES: Cusco, cuota en la sede, sexo × condición × lugar de nacimiento; un ámbito urbano y un área de
//   centros poblados con tope por centro; un centro excede su tope.

const dims = [
  { clave: ["sexo"], etiqueta: ["Sexo"], tipo: ["sexo"], niveles: [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }], columna: ["Core/E2_sex"], estado: ["mapeada"], motivo: [""] },
  { clave: ["condicion"], etiqueta: ["Condición de estudio"], tipo: ["categorica"], niveles: [{ codigo: "cursa", etiqueta: "Cursa" }, { codigo: "no_cursa", etiqueta: "No cursa" }], columna: [""], estado: ["sin_variable"], motivo: ["sin_mapear"] },
];

const celdaNA = (sexo: string, cond: string, rotulo: string) => ({
  celda: { sexo, condicion: cond }, rotulo, meta: 50, efectivas: "NA", en_observacion: "NA", falta: "NA", excedente: "NA", caracter: "meta", estado_cuota: "sin_variable",
});
const celdasLima = () => [celdaNA("hombre", "cursa", "Hombre, cursa"), celdaNA("hombre", "no_cursa", "Hombre, no cursa"), celdaNA("mujer", "cursa", "Mujer, cursa"), celdaNA("mujer", "no_cursa", "Mujer, no cursa")];

export const CORTE_LIMA_SIN_VARIABLE = {
  kind: ["cuotas"],
  schema: ["monitoreo_territorial_cuotas_v2"],
  declarado: [true],
  dimensiones: dims,
  filtro_edad: { min: [18], max: [25] },
  unidades: [{
    tipo: ["zona"], id: ["150110"], id_zona: ["150110"], nombre: ["Comas"], sede: "NA", zonas: ["150110"], dimensiones: ["sexo", "condicion"],
    meta: [200], efectivas: [37], en_observacion: [3],
    celdas: celdasLima(), exigidas: celdasLima(),
    unidades: [4], unidades_completas: [0], falta: "NA", excedente: "NA",
    faltan_por_perfil: [], perfil_mas_atrasado: null, ambitos: [], sin_celda: [0], sin_celda_por_dimension: {},
    personas: [], equipo: { personas: [], sin_codigo: [0] }, diario: { dias: [] }, duracion_mediana_min: "NA",
  }],
  fichas: {
    disponible: [true], columna: ["ficha"], total: [2], completas: [0], en_curso: [1], sin_iniciar: [1], sin_ficha: [0],
    items: [
      {
        id: ["F001"], ump: [1], sede: "NA", zona_o_area: ["150110"], estrato: [], estrato_rotulo: [""], rango_encuestas: { desde: [1], hasta: [8] },
        area_asignada: [], tope_por_punto: "NA", encuestador: ["P844"],
        metas: [
          { celda: { sexo: "hombre", condicion: "cursa" }, rotulo: "Hombre, cursa", meta: [2], efectivas: [4], cuenta: [2], excedente: [2], falta: [0], completa: [true] },
          { celda: { sexo: "mujer", condicion: "cursa" }, rotulo: "Mujer, cursa", meta: [2], efectivas: [1], cuenta: [1], excedente: [0], falta: [1], completa: [false] },
        ],
        meta: [4], avance: [3], excedente: [2], falta: [1], efectivas: [5], fuera_de_celda: [0], completa: [false], estado: ["en_curso"],
      },
      {
        id: ["F002"], ump: [2], sede: "NA", zona_o_area: ["150110"], estrato: [], estrato_rotulo: [""], rango_encuestas: { desde: [9], hasta: [16] },
        area_asignada: [], tope_por_punto: "NA", encuestador: [""],
        metas: [{ celda: { sexo: "hombre", condicion: "cursa" }, rotulo: "Hombre, cursa", meta: [2], efectivas: [0], cuenta: [0], excedente: [0], falta: [2], completa: [false] }],
        meta: [2], avance: [0], excedente: [0], falta: [2], efectivas: [0], fuera_de_celda: [0], completa: [false], estado: ["sin_iniciar"],
      },
    ],
  },
  topes: [],
  total: { meta: [200], efectivas: [37], celdas: [4], celdas_completas: [0], unidades: [4], unidades_completas: [0], falta: "NA", excedente: "NA" },
  sin_zona: [0], sin_celda: [0], sin_celda_por_dimension: {},
  fuera_del_filtro: { n: [3], min: [18], max: [25], message: ["3 encuestas quedan fuera del filtro de edad: no cuentan en ninguna celda ni en su zona."] },
  avisos: [{ level: "warn", code: "W_MONITOREO_CUOTA_DIMENSION_SIN_VARIABLE", message: "\"Condición de estudio\" no tiene columna en la base: sus celdas quedan sin avance hasta atarla en el mapeo de dimensiones.", dimension: "condicion", motivo: "sin_mapear", columna: "" }],
};

const celda = (sexo: string, cond: string, nac: string, rotulo: string, meta: number, ef: number) => ({
  celda: { sexo, condicion: cond, nacimiento: nac }, rotulo, meta, efectivas: ef, en_observacion: 0,
  falta: Math.max(0, meta - ef), excedente: Math.max(0, ef - meta), caracter: "meta", estado_cuota: ef >= meta ? "cumple" : "falta",
});

const celdasCusco = () => [
  celda("hombre", "cursa", "urbano", "Hombre, cursa, urbano", 38, 40),
  celda("mujer", "cursa", "urbano", "Mujer, cursa, urbano", 38, 20),
  celda("hombre", "cursa", "periurbano", "Hombre, cursa, periurbano", 12, 5),
];

const perfil = (sexo: string, nac: string, rotulo: string, meta: number, ef: number) => ({ celda: { sexo, condicion: "cursa", nacimiento: nac }, rotulo, meta, efectivas: ef, falta: meta - ef });

export const CORTE_REGIONES = {
  kind: "cuotas",
  schema: "monitoreo_territorial_cuotas_v2",
  declarado: true,
  dimensiones: [
    { ...dims[0] },
    { ...dims[1], columna: "P5_estudia", estado: "mapeada", motivo: "" },
    { clave: "nacimiento", etiqueta: "Lugar de nacimiento", tipo: "categorica", niveles: [{ codigo: "urbano", etiqueta: "Urbano" }, { codigo: "periurbano", etiqueta: "Periurbano" }], columna: "P6_nacio", estado: "mapeada", motivo: "" },
  ],
  filtro_edad: { min: 18, max: 25 },
  unidades: [{
    tipo: "sede", id: "cusco", id_zona: "cusco", nombre: "Cusco", sede: "cusco", zonas: ["080101", "080108"], dimensiones: ["sexo", "condicion", "nacimiento"],
    meta: 88, efectivas: 65, en_observacion: 0,
    celdas: celdasCusco(), exigidas: celdasCusco(),
    unidades: 3, unidades_completas: 1, falta: 25, excedente: 2,
    faltan_por_perfil: [perfil("mujer", "urbano", "Mujer, cursa, urbano", 38, 20), perfil("hombre", "periurbano", "Hombre, cursa, periurbano", 12, 5)],
    perfil_mas_atrasado: perfil("mujer", "urbano", "Mujer, cursa, urbano", 38, 20),
    ambitos: [
      { id: "urbano", nombre: "Cusco urbano", tipo: "zonas", estrato: { nacimiento: "urbano" }, meta: 76, efectivas: 60, falta: 18,
        faltan_por_perfil: [perfil("mujer", "urbano", "Mujer, cursa, urbano", 38, 20)], perfil_mas_atrasado: perfil("mujer", "urbano", "Mujer, cursa, urbano", 38, 20) },
      { id: "periurbano", nombre: "Centros poblados", tipo: "area", estrato: { nacimiento: "periurbano" }, meta: 12, efectivas: 5, falta: 7,
        faltan_por_perfil: [perfil("hombre", "periurbano", "Hombre, cursa, periurbano", 12, 5)], perfil_mas_atrasado: perfil("hombre", "periurbano", "Hombre, cursa, periurbano", 12, 5) },
    ],
    sin_celda: 4,
    sin_celda_por_dimension: { condicion: { n: 4, con_etiqueta: 0, valores: [{ valor: "3", n: 3 }, { valor: "(vacío)", n: 1 }] } },
    personas: [], equipo: { personas: [], sin_codigo: 0 }, diario: { dias: [] }, duracion_mediana_min: null,
  }],
  fichas: null,
  topes: [{
    sede: "cusco", ambito: "periurbano", nombre: "Centros poblados", tope_por_punto: 10, disponible: true, por_ficha: false,
    centros: [
      { codigo: "CP01", nombre: "Huayllarcocha", tope: 10, efectivas: 12, exceso: 2, disponibles: 0, estado: "excede" },
      { codigo: "CP02", nombre: "Ccorao", tope: 10, efectivas: 4, exceso: 0, disponibles: 6, estado: "disponible" },
    ],
    sin_centro: 1, fuera_de_lista: 0, excedidos: 1,
  }],
  total: { meta: 88, efectivas: 65, celdas: 3, celdas_completas: 1, unidades: 3, unidades_completas: 1, falta: 25, excedente: 2 },
  sin_zona: 0, sin_celda: 4, sin_celda_por_dimension: { condicion: 4 },
  fuera_del_filtro: { n: 0, min: 18, max: 25, message: "" },
  avisos: [{ level: "warn", code: "W_MONITOREO_CUOTA_VALOR_NO_DECLARADO", message: "4 encuestas quedan sin celda por \"Condición de estudio\": el valor no es un nivel declarado (\"3\": 3, \"(vacío)\": 1).", dimension: "condicion", n: 4 }],
};

// El motor publica la misma lista en `zonas` para el tablero heredado (`zonas = unidades`).
Object.assign(CORTE_LIMA_SIN_VARIABLE, { zonas: CORTE_LIMA_SIN_VARIABLE.unidades });
Object.assign(CORTE_REGIONES, { zonas: CORTE_REGIONES.unidades });
