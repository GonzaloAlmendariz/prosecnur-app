/**
 * Resultados de Brecha entre grupos y de Pregunta filtro y subpregunta con la forma exacta que escribe el motor
 * (`dashboard_tablero_brecha.R`, `dashboard_tablero_salto.R`), para las pruebas y el arnés. Hacen aquí lo que hace el
 * motor (redondear a un decimal, restar, ordenar) para que los datos sean coherentes; ningún componente lo hace.
 *
 * Preguntas y grupos del prototipo aprobado (`tmp/revamp-resumen/js/datos.js`, estudio ficticio) y, en el salto, los
 * números reales de acnur_acg ("¿Sabe qué es ACNUR?", 2026-11-25) cuando no hay grupos.
 *
 * Solo lo importan los tests y el arnés.
 */

export type GrupoDeEjemplo = [codigo: string, etiqueta: string, base: number];

export const DOS_GRUPOS: GrupoDeEjemplo[] = [["2", "Mujer", 642], ["1", "Hombre", 598]];
export const CUATRO_GRUPOS: GrupoDeEjemplo[] = [["1", "Lima Norte", 412], ["2", "Lima Sur", 356], ["3", "Lima Este", 287], ["4", "Callao", 24]];
export const CINCO_GRUPOS: GrupoDeEjemplo[] = [...CUATRO_GRUPOS, ["5", "Resto del país", 161]];

/** Las doce preguntas de la batería del prototipo, con el porcentaje de "Satisfecho o muy satisfecho" de cada grupo. */
export const PREGUNTAS: [clave: string, etiqueta: string, valores: number[]][] = [
  ["S1", "Atención en la municipalidad", [0.428, 0.262, 0.301, 0.388, 0.35]],
  ["S2", "Espacios deportivos", [0.427, 0.541, 0.488, 0.512, 0.47]],
  ["S3", "Parques y jardines", [0.63, 0.542, 0.571, 0.604, 0.59]],
  ["S4", "Agua y desagüe", [0.522, 0.453, 0.47, 0.511, 0.48]],
  ["S5", "Trámites en línea para licencias y permisos de construcción", [0.243, 0.311, 0.266, 0.29, 0.27]],
  ["S6", "Alumbrado público", [0.473, 0.407, 0.452, 0.429, 0.44]],
  ["S7", "Transporte público", [0.277, 0.341, 0.31, 0.296, 0.3]],
  ["S8", "Limpieza de calles", [0.554, 0.577, 0.56, 0.571, 0.58]],
  ["S9", "Recojo de basura", [0.363, 0.385, 0.371, 0.38, 0.37]],
  ["S10", "Posta médica", [0.383, 0.362, 0.38, 0.366, 0.37]],
  ["S11", "Veredas y pistas", [0.301, 0.309, 0.3, 0.305, 0.3]],
  ["S12", "Serenazgo", [0.24, 0.244, 0.242, 0.241, 0.24]],
];

const comun = { corte: [], ponderado: true, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, total: null, codigos: [] };
const redondear = (x: number): number => Math.round(x * 1000) / 10;
const restar = (v: number[]): number => Math.round((v.length === 2 ? v[0] - v[1] : Math.max(...v) - Math.min(...v)) * 10) / 10;

/** Una batería de escala partida por grupos con `brecha: true`, como la publica el motor. */
export function brechaCruda(grupos: GrupoDeEjemplo[], preguntas = PREGUNTAS) {
  const k = grupos.length;
  const calcula = k >= 2 && k <= 4;
  const sentido = k === 2 ? `${grupos[0][1]} menos ${grupos[1][1]}` : "El grupo mayor menos el menor";
  const partes = preguntas.map(([clave, etiqueta, valores], i) => {
    const porcentajes = grupos.map((_g, j) => redondear(valores[j] ?? valores[0]));
    // "Muy satisfecho" es poco menos de la mitad del indicador; el indicador suma "Satisfecho" y "Muy satisfecho".
    const muy = grupos.map((_g, j) => Math.round((valores[j] ?? valores[0]) * 420) / 1000);
    const celda = (codigo: string, etiqueta: string, valor: (j: number) => number) =>
      grupos.map(([cod, eti, base], j) => ({
        codigo,
        etiqueta,
        segmento_codigo: cod,
        segmento_etiqueta: eti,
        valor: valor(j),
        n: Math.round(valor(j) * base),
        // Las preguntas no tienen todas la misma base.
        denominador: base - (i % 3),
        estado: "publicable",
      }));
    const celdas = celda("5", "Muy satisfecho", (j) => muy[j]);
    const agrupadas = celda("favorable", "Satisfecho o muy satisfecho", (j) => valores[j] ?? valores[0]).map((c) => ({ ...c, codigos: ["4", "5"] }));
    const porcentajesMuy = muy.map((v) => redondear(v));
    // El estado por la base de cada grupo, como el motor: menos de 5, sin diferencia; de 5 a 29, grupo chico.
    const menor = Math.min(...grupos.map((g) => g[2] - (i % 3)));
    const estado = menor < 5 ? "base_pequena_grupo" : menor < 30 ? "grupo_chico" : "publicable";
    const puntos = (v: number[]) => (estado === "base_pequena_grupo" ? null : restar(v));
    // El total: la última columna de valores del prototipo (una cifra cercana a la de todos los casos).
    const total = redondear(valores[valores.length - 1]);
    return {
      clave,
      etiqueta,
      resultado: {
        ...comun,
        medida: "cruce",
        variables: [clave],
        cruce: "SEG",
        base: grupos.reduce((a, g) => a + g[2], 0) - (i % 3),
        celdas,
        grupos: agrupadas,
        avisos: calcula ? [] : [{ codigo: "brecha_no_calculada", mensaje: `La diferencia entre grupos se calcula con 2 a 4 grupos y la pregunta tiene ${k} grupos: no se calcula.` }],
        brecha: {
          grupos: grupos.map(([codigo, etiqueta]) => ({ codigo, etiqueta })),
          calculo: k === 2 ? "primero_menos_segundo" : "mayor_menos_menor",
          sentido,
          filas: calcula
            ? [
                { codigo: "5", etiqueta: "Muy satisfecho", tipo: "opcion", porcentajes: porcentajesMuy, puntos: puntos(porcentajesMuy), total: Math.round(total * 0.42 * 10) / 10, estado },
                { codigo: "favorable", etiqueta: "Satisfecho o muy satisfecho", tipo: "agrupacion", porcentajes, puntos: puntos(porcentajes), total, estado },
              ]
            : [],
        },
      },
    };
  });
  const orden = calcula
    ? [{ tipo: "agrupacion", codigo: "favorable", etiqueta: "Satisfecho o muy satisfecho", claves: [...partes].sort((a, b) => Math.abs(b.resultado.brecha.filas[1].puntos ?? 0) - Math.abs(a.resultado.brecha.filas[1].puntos ?? 0)).map((p) => p.clave) }]
    : [];
  return { ...comun, medida: "cruce", variables: preguntas.map((p) => p[0]), cruce: "SEG", base: null, avisos: [], celdas: [], grupos: [], partes, brecha: { orden } };
}

/** La respuesta de la filtro que habilita, la otra y "No recuerda", por grupo (o del total). */
const FILTRO: [codigo: string, etiqueta: string, valores: number[]][] = [
  ["1", "Sí", [0.402, 0.378, 0.392]],
  ["2", "No", [0.581, 0.615, 0.598]],
  ["3", "No recuerda", [0.017, 0.006, 0.01]],
];
const SUB: [codigo: string, etiqueta: string, valores: number[]][] = [
  ["1", "Consulta general", [0.376, 0.461, 0.413]],
  ["2", "Vacunación", [0.21, 0.146, 0.182]],
  ["3", "Control de niños y niñas", [0.126, 0.172, 0.146]],
  ["4", "Emergencia", [0.123, 0.113, 0.119]],
  ["5", "Recojo de medicinas o análisis indicados en una consulta anterior", [0.128, 0.05, 0.094]],
  ["6", "Otro motivo", [0.037, 0.057, 0.046]],
];

/** Uso de la posta médica y motivo de la visita, con o sin grupos, como lo publica el motor. */
export function saltoCrudo(grupos: GrupoDeEjemplo[] | null, fuera = 4) {
  const conGrupos = !!grupos?.length;
  const columnas: (GrupoDeEjemplo | null)[] = conGrupos ? (grupos ?? []) : [null];
  const baseSub = (j: number, base: number) => Math.round(base * FILTRO[0][2][conGrupos ? j : 2]);
  const celdas = (filas: typeof FILTRO, base: (j: number) => number) =>
    filas.flatMap(([codigo, etiqueta, valores]) =>
      columnas.map((g, j) => ({
        codigo,
        etiqueta,
        segmento_codigo: g ? g[0] : null,
        segmento_etiqueta: g ? g[1] : null,
        valor: valores[g ? j : 2],
        n: Math.round(valores[g ? j : 2] * base(j)),
        denominador: base(j),
        estado: "publicable",
      })),
    );
  const baseFiltro = (j: number) => (grupos?.[j]?.[2] ?? 1240);
  const resF = { ...comun, medida: conGrupos ? "cruce" : "frecuencia", variables: ["P20"], cruce: conGrupos ? "SEXO" : null, base: 1240, avisos: [], grupos: [], partes: [], celdas: celdas(FILTRO, baseFiltro) };
  // Tres de quienes dicen "Sí" en cada grupo no respondieron la subpregunta: su base es menor que el "Sí" de la filtro.
  const baseDeLaSub = (j: number) => baseSub(j, baseFiltro(j)) - 3;
  const resS = { ...comun, medida: conGrupos ? "cruce" : "frecuencia", variables: ["P21"], cruce: conGrupos ? "SEXO" : null, corte: [{ variable: "P20", codigo: "1" }], base: columnas.reduce((a, _g, j) => a + baseDeLaSub(j), 0), avisos: [], grupos: [], partes: [], celdas: celdas(SUB, baseDeLaSub) };
  const habilitan = columnas.map((g, j) => {
    const v = FILTRO[0][2][g ? j : 2];
    const casos = baseSub(j, baseFiltro(j));
    return {
      codigo: "1",
      etiqueta: "Sí",
      segmento_codigo: g ? g[0] : null,
      segmento_etiqueta: g ? g[1] : null,
      valor: v,
      n: casos,
      denominador: baseFiltro(j),
      estado: "publicable",
      texto: `Respondieron "Sí": ${casos} (${(Math.round(v * 1000) / 10).toFixed(1)} % ${g ? "del grupo" : "del total"})`,
      texto_base: `Base de la subpregunta: ${baseDeLaSub(j)} que la respondieron`,
    };
  });
  return {
    ...comun,
    medida: conGrupos ? "cruce" : "frecuencia",
    variables: ["P20", "P21"],
    cruce: conGrupos ? "SEXO" : null,
    base: null,
    avisos: fuera > 0 ? [{ codigo: "fuera_del_salto", mensaje: `${fuera} casos respondieron la subpregunta sin haberla habilitado: no se cuentan.`, casos: fuera }] : [],
    celdas: [],
    grupos: [],
    partes: [
      { clave: "P20", etiqueta: "¿Usó la posta médica en los últimos 12 meses?", resultado: resF },
      { clave: "P21", etiqueta: "¿Cuál fue el motivo de su última visita a la posta?", resultado: resS },
    ],
    salto: { variable: "P20", subpregunta: "P21", codigos: ["1"], etiquetas: ["Sí"], habilitan, fuera_del_salto: fuera },
  };
}

/** Un punto del indicador por pregunta de `PREGUNTAS` (la última columna de valores: la cifra del público). */
const puntosDeEjemplo = (preguntas = PREGUNTAS, base = 1240) =>
  preguntas.map(([clave, etiqueta, valores], i) => ({ clave, etiqueta, valor: redondear(valores[valores.length - 1]), estado: "publicable", base: base - (i % 3) }));

const partesDeEjemplo = (preguntas = PREGUNTAS) =>
  preguntas.map(([clave, etiqueta]) => ({ clave, etiqueta, resultado: { ...comun, medida: "frecuencia", variables: [clave], cruce: null, base: 1240, avisos: [], celdas: [], grupos: [] } }));

/** Panorama de un público, como lo publica el motor: la mediana y el conteo bajo la referencia los escribe el motor. */
export function panoramaCrudo(referencia = 60, preguntas = PREGUNTAS) {
  const puntos = puntosDeEjemplo(preguntas);
  const v = puntos.map((p) => p.valor).sort((a, b) => a - b);
  const k = v.length;
  const mediana = k % 2 ? v[(k - 1) / 2] : Math.round(((v[k / 2 - 1] + v[k / 2]) / 2) * 10) / 10;
  return {
    ...comun, medida: "frecuencia", variables: preguntas.map((p) => p[0]), cruce: null, base: null, avisos: [], celdas: [], grupos: [], partes: partesDeEjemplo(preguntas),
    panorama: { indicador: { codigo: "favorable", etiqueta: "Satisfecho o muy satisfecho", tipo: "agrupacion" }, referencia, mediana, bajo: v.filter((x) => x < referencia).length, preguntas: k, puntos },
  };
}

/** Fortalezas y alertas, como las publica el motor: las `n` más altas y las `n` más bajas del resto. */
export function fortalezasCrudo(n = 5, preguntas = PREGUNTAS) {
  const puntos = puntosDeEjemplo(preguntas);
  const desc = [...puntos].sort((a, b) => b.valor - a.valor);
  const altas = desc.slice(0, Math.min(n, Math.ceil(puntos.length / 2))).map((p) => p.clave);
  const bajas = [...puntos].sort((a, b) => a.valor - b.valor).filter((p) => !altas.includes(p.clave)).slice(0, n).map((p) => p.clave);
  return {
    ...comun, medida: "frecuencia", variables: preguntas.map((p) => p[0]), cruce: null, base: null, avisos: [], celdas: [], grupos: [], partes: partesDeEjemplo(preguntas),
    extremos: { indicador: { codigo: "favorable", etiqueta: "Satisfecho o muy satisfecho", tipo: "agrupacion" }, n, altas, bajas, intermedias: puntos.length - altas.length - bajas.length, puntos },
  };
}

/** Tres públicos del estudio ficticio: el de la batería completa y dos con menos preguntas. */
export const PUBLICOS: [base: string, rotulo: string, preguntas: number, columna: number][] = [
  ["b1", "Vecinos", 12, 4],
  ["b2", "Comerciantes", 8, 1],
  ["b3", "Funcionarios", 6, 3],
];

/** Panorama de varios públicos, como lo publica el motor: cada público con su mediana y su conteo, arriba. */
export function panoramaVariosCrudo(referencia = 60, publicos = PUBLICOS) {
  const filas = publicos.map(([base, rotulo, k, columna]) => {
    const puntos = PREGUNTAS.slice(0, k).map(([clave, etiqueta, valores], i) => ({ clave, etiqueta, valor: redondear(valores[columna] ?? valores[0]), estado: "publicable", base: 300 - i }));
    const v = puntos.map((p) => p.valor).sort((a, b) => a - b);
    const mediana = v.length % 2 ? v[(v.length - 1) / 2] : Math.round(((v[v.length / 2 - 1] + v[v.length / 2]) / 2) * 10) / 10;
    return { base_datos: base, rotulo_base: rotulo, mediana, bajo: v.filter((x) => x < referencia).length, preguntas: v.length, puntos };
  });
  return {
    ...comun, medida: "frecuencia", variables: [], cruce: null, base: null, avisos: [], celdas: [], grupos: [],
    comparar_bases: publicos.map(([base]) => ({ base_datos: base, variable: "S1", variables: PREGUNTAS.slice(0, 2).map((p) => p[0]) })),
    partes: publicos.map(([base, rotulo]) => ({ clave: base, base_datos: base, rotulo_base: rotulo, variable: "S1", resultado: { ...comun, medida: "frecuencia", variables: [], cruce: null, base: null, avisos: [], celdas: [], grupos: [], partes: [] } })),
    panorama: { indicador: { codigo: "favorable", etiqueta: "Satisfecho o muy satisfecho", tipo: "agrupacion" }, referencia, publicos: filas },
  };
}

/** Niveles de la pregunta ordenada (edad) y el porcentaje de cada serie por nivel, con el total de Cruces. */
export const NIVELES: [codigo: string, etiqueta: string, base: number][] = [
  ["1", "18 a 29 años", 312],
  ["2", "30 a 44 años", 401],
  ["3", "45 a 59 años", 288],
  ["4", "60 a más", 19],
];
const SERIES: [codigo: string, etiqueta: string, tipo: "agrupacion" | "opcion", valores: number[], total: number][] = [
  ["favorable", "Satisfecho o muy satisfecho", "agrupacion", [0.412, 0.468, 0.523, 0.579], 0.471],
  ["1", "Muy insatisfecho", "opcion", [0.184, 0.151, 0.122, 0.105], 0.152],
  ["3", "Ni satisfecho ni insatisfecho", "opcion", [0.231, 0.205, 0.198, 0.158], 0.209],
];

/** Total y línea por nivel, como la publica el motor: el último nivel tiene de 5 a 29 casos y va con trama. */
export function lineasNivelCrudo(series = 3, niveles = NIVELES) {
  const estadoDe = (base: number) => (base < 5 ? "base_pequena_grupo" : base < 30 ? "grupo_chico" : "publicable");
  return {
    ...comun, medida: "cruce", variables: ["P30"], cruce: "EDAD", base: niveles.reduce((a, n) => a + n[2], 0), avisos: [], celdas: [], grupos: [], partes: [],
    lineas_nivel: {
      niveles: niveles.map(([codigo, etiqueta, base]) => ({ codigo, etiqueta, base })),
      series: SERIES.slice(0, series).map(([codigo, etiqueta, tipo, valores, total]) => ({
        codigo, etiqueta, tipo, total: redondear(total), estado: "publicable",
        puntos: niveles.map(([nivel, , base], j) => ({ nivel, valor: estadoDe(base) === "base_pequena_grupo" ? null : redondear(valores[j] ?? 0), estado: estadoDe(base) })),
      })),
    },
  };
}

/** Cobertura y participación, como la publica el motor: un público sin padrón y uno con más casos que padrón. */
export function coberturaCruda(conPadron = true) {
  const filas: [rotulo: string, casos: number, padron: number | null, meta: number | null][] = [
    ["Estudiantes", 412, conPadron ? 640 : null, conPadron ? 60 : null],
    ["Docentes", 52, conPadron ? 80 : null, conPadron ? 75 : null],
    ["Egresados", 178, null, null],
    ["Administrativos", 45, conPadron ? 40 : null, null],
  ];
  const publicos = filas.map(([rotulo, casos, padron, meta], i) => {
    const sobre = padron !== null && casos > padron;
    return {
      clave: String(i + 1), rotulo_base: rotulo, casos, padron, padron_origen: padron !== null ? `Cálculo de muestra: marco validado (${rotulo})` : "",
      tasa: padron !== null && !sobre ? Math.round((1000 * casos) / padron) / 10 : null, meta, meta_origen: meta !== null ? `Cálculo de muestra: meta (${rotulo})` : "",
      estado: padron === null ? "sin_padron" : sobre ? "sobre_padron" : "publicable", motivo: padron === null ? "Sin padrón declarado." : "",
    };
  });
  return {
    ...comun, medida: "conteo", variables: [], cruce: null, base: null, celdas: [], grupos: [], partes: [], escala: "conteo",
    avisos: conPadron
      ? [{ codigo: "cobertura_sobre_padron", mensaje: "Administrativos tiene más casos que su padrón (45 de 40): no se calcula su tasa." }, { codigo: "cobertura_sin_padron", mensaje: "1 de 4 bases no tiene padrón declarado en Cálculo de muestra ni en Monitoreo: va sin tasa de respuesta." }]
      : [{ codigo: "cobertura_sin_padron", mensaje: "Ninguna base tiene padrón declarado en Cálculo de muestra ni en Monitoreo: no hay tasa de respuesta." }],
    cobertura: { con_tasa: publicos.some((p) => p.tasa !== null), con_meta: publicos.some((p) => p.meta !== null), publicos },
  };
}
