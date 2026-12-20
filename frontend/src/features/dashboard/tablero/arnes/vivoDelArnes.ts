/**
 * Datos del arnés de "responder en vivo" (solo desarrollo): un estudio sintético parecido al del prototipo aprobado
 * ("Vida en el barrio 2026"), con su tablero, su recorrido de diez escenas, la fuente de preguntas y un resolver que
 * contesta `POST /resolver` desde microdatos sintéticos.
 *
 * El cálculo vive SOLO aquí: hace de motor para que Presentar pida y dibuje sin backend. Responde con la forma real del
 * motor en modo aviso sin `mostrar_casos` (`dashboard_tablero_modo.R`): base de la cifra, celdas sin `n` ni
 * `denominador`, aviso `base_pequena` con menos de 30 casos, y las mismas reglas de corte: un bloque pedido por id solo
 * acepta cortes declarados y una cifra no pasa de dos preguntas entre filtros y segmento (`E_TABLERO_CORTE`). Una
 * pregunta ("Ingreso del hogar") responde siempre con un error, para ver que la escena se queda como estaba.
 *
 * Solo lo importan el arnés (`arnes/vivo.html`) y sus pruebas. No entra en la app ni en el visor.
 */

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { BASE_SIN_ESTUDIO } from "../modelo/bases";
import { pasoDeEscena, indiceDeEscenas } from "../modelo/escenas";
import { tableroVacio } from "../modelo/normalizar";
import type {
  Bloque,
  Celda,
  Consulta,
  ElementoDeEscena,
  EntradaDeEncuadre,
  ErrorDeBloque,
  Escena,
  Filtro,
  FuenteDelTablero,
  Pagina,
  Posicion,
  Recorrido,
  RespuestaResolver,
  Resultado,
  Tablero,
  TipoBloque,
  VariableDeFuente,
} from "../modelo/tipos";
import { piezaDelArnes } from "./datosDelArnes";

// --- Preguntas del estudio ----------------------------------------------------------------------

type Pregunta = { variable: string; rotulo: string; enunciado: string; opciones: string[] };

export const PREGUNTAS: readonly Pregunta[] = [
  { variable: "E_dist", rotulo: "Distrito", enunciado: "Distrito de residencia", opciones: ["Villa Aurora", "El Mirador", "Puerto Viejo", "Los Cedros", "San Andrés", "Santa Lucía"] },
  { variable: "E_sex", rotulo: "Sexo", enunciado: "Sexo de la persona entrevistada", opciones: ["Hombre", "Mujer", "Otro"] },
  { variable: "E_niv", rotulo: "Nivel educativo", enunciado: "Nivel educativo alcanzado", opciones: ["Primaria o menos", "Secundaria", "Superior"] },
  {
    variable: "L_sit",
    rotulo: "Situación laboral",
    enunciado: "¿Cuál describe mejor su situación laboral actual?",
    opciones: ["Empleo formal", "Empleo informal", "Busca trabajo", "No trabaja ni busca", "No sabe", "Prefiere no responder"],
  },
  { variable: "V_viv", rotulo: "Vivienda", enunciado: "¿La vivienda que ocupa es propia, alquilada o cedida?", opciones: ["Propia", "Alquilada", "Cedida u otra"] },
  {
    variable: "S_seg",
    rotulo: "Seguridad",
    enunciado: "Me siento seguro al caminar por mi barrio de noche.",
    opciones: ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"],
  },
  {
    variable: "C_vec",
    rotulo: "Confianza en los vecinos",
    enunciado: "Puedo confiar en la mayoría de mis vecinos.",
    opciones: ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"],
  },
  {
    variable: "M_ser",
    rotulo: "Servicios municipales",
    enunciado: "Los servicios municipales atienden las necesidades de mi barrio.",
    opciones: ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"],
  },
  { variable: "P_pro", rotulo: "Principal problema", enunciado: "¿Cuál es el principal problema de su barrio?", opciones: ["Inseguridad", "Limpieza pública", "Transporte", "Falta de empleo", "Otro"] },
  { variable: "I_ing", rotulo: "Ingreso del hogar", enunciado: "Ingreso mensual del hogar", opciones: ["Hasta 1,000", "De 1,001 a 2,500", "Más de 2,500"] },
];

/** Pregunta que el resolver del arnés no calcula: responde con un error del motor. */
export const PREGUNTA_CON_ERROR = "I_ing";

const PREGUNTA = new Map(PREGUNTAS.map((p) => [p.variable, p]));
const codigos = (p: Pregunta) => p.opciones.map((_, i) => String(i + 1));

// --- Microdatos sintéticos (solo del arnés) ------------------------------------------------------

/** Generador fijo: las mismas cifras en cada corrida. */
function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function elegir(r: () => number, pesos: readonly number[]): number {
  const total = pesos.reduce((s, p) => s + p, 0);
  let x = r() * total;
  for (let i = 0; i < pesos.length; i += 1) {
    x -= pesos[i];
    if (x <= 0) return i + 1;
  }
  return pesos.length;
}

export const CASOS = 1283;

type Fila = Record<string, string>;

function microdatos(): Fila[] {
  const r = azar(2026);
  const filas: Fila[] = [];
  for (let i = 0; i < CASOS; i += 1) {
    const dist = elegir(r, [16, 15, 18, 17, 17, 17]);
    const sex = elegir(r, [49, 50.5, 0.5]);
    const niv = elegir(r, dist === 3 ? [40, 42, 18] : [22, 46, 32]);
    const formal = niv === 3 ? 80 : niv === 2 ? 42 : 12;
    const lab = elegir(r, [formal, niv === 3 ? 10 : 30, 6, niv === 1 ? 34 : 16, 0.6, 5]);
    const viv = elegir(r, lab === 1 ? [62, 28, 10] : [50, 34, 16]);
    const seguro = dist === 1 ? 2.2 : dist === 3 ? 0.8 : 1.4;
    const seg = elegir(r, [14, 27, 20, 28 * seguro, 10 * seguro]);
    const vec = elegir(r, [5, 12, 23, 41, 19]);
    const ser = elegir(r, [12, 26, 30, 25, 7]);
    const pro = elegir(r, [34, 21, 18, 17, 10]);
    const ing = elegir(r, [40, 40, 20]);
    filas.push({ E_dist: String(dist), E_sex: String(sex), E_niv: String(niv), L_sit: String(lab), V_viv: String(viv), S_seg: String(seg), C_vec: String(vec), M_ser: String(ser), P_pro: String(pro), I_ing: String(ing) });
  }
  return filas;
}

const DATOS = microdatos();

// --- Tablero ------------------------------------------------------------------------------------

const consulta = (variable: string, cambios: Partial<Consulta> = {}): Consulta => ({
  medida: "frecuencia",
  variables: [variable],
  cruce: null,
  cortes: true,
  filtro: null,
  items: [],
  comparar_total: false,
  base_datos: null,
  ...cambios,
});

const bloque = (id: string, tipo: TipoBloque, variable: string, posicion: Posicion, cambios: Partial<Consulta> = {}): Bloque => ({
  id,
  tipo,
  posicion,
  consulta: consulta(variable, cambios),
  aspecto: { titulo: PREGUNTA.get(variable)?.enunciado ?? variable },
  interaccion: {},
  animacion: {},
});

const PANORAMA: Pagina = {
  id: "panorama",
  nombre: "Panorama",
  icono: "",
  base_datos: null,
  filtro: null,
  bloques: [
    bloque("b_sexo", "dona", "E_sex", { col: 0, fila: 0, ancho: 3, alto: 4 }),
    bloque("b_niv", "barras", "E_niv", { col: 3, fila: 0, ancho: 3, alto: 4 }),
    bloque("b_lab", "barras", "L_sit", { col: 6, fila: 0, ancho: 6, alto: 4 }),
    bloque("b_viv", "dona", "V_viv", { col: 0, fila: 4, ancho: 3, alto: 4 }),
    bloque("b_vec", "barras", "C_vec", { col: 3, fila: 4, ancho: 3, alto: 4 }),
    bloque("b_seg", "barras", "S_seg", { col: 6, fila: 4, ancho: 3, alto: 4 }),
    bloque("b_ser", "barras", "M_ser", { col: 9, fila: 4, ancho: 3, alto: 4 }),
    bloque("b_pro", "barras", "P_pro", { col: 0, fila: 8, ancho: 12, alto: 3 }),
  ],
};

const TERRITORIO: Pagina = {
  id: "territorio",
  nombre: "Territorio",
  icono: "",
  base_datos: null,
  filtro: null,
  bloques: [
    { ...bloque("b_dseg", "cruce", "S_seg", { col: 0, fila: 0, ancho: 7, alto: 5 }, { medida: "cruce", cruce: "E_dist" }), aspecto: { titulo: "Se siente seguro de noche, por distrito" } },
    bloque("b_dist", "barras", "E_dist", { col: 7, fila: 0, ancho: 5, alto: 5 }),
  ],
};

const entrada = (b: string, extra: Partial<EntradaDeEncuadre> = {}): EntradaDeEncuadre => ({ bloque: b, lado: null, filtro: [], forma: null, item: null, tramo: null, ...extra });

function escena(id: string, titular: string, cambios: Partial<Escena> = {}): Escena {
  return {
    id,
    clase: null,
    encuadre: { pagina: "panorama", bloques: [], principal: null },
    composicion: null,
    division: null,
    antetitulo: "",
    titular,
    subtitulo: "",
    apoyo: "",
    puntos: [],
    alinear: null,
    lectura: "",
    elementos: [],
    estado: { filtro: [], resaltada: null, comparar: null, diferencias: null },
    movimiento: { llegada: null, por_partes: null, segundos: null },
    saltar_sin_cifra: false,
    nota: "",
    ...cambios,
  };
}

const con = (pagina: string, composicion: Escena["composicion"], bloques: string[], principal: string | null = null) => ({
  composicion,
  encuadre: { pagina, bloques: bloques.map((b) => entrada(b)), principal },
});

const cifra = (id: string, b: string, codigo: string): ElementoDeEscena => ({ id, tipo: "cifra", bloque: b, lado: null, codigo, item: null, vista: "numero", texto: "", lugar: "texto" });

export const ESCENAS_VIVAS: readonly Escena[] = [
  escena("s-portada", "Vida en el barrio 2026", { clase: "portada", encuadre: { pagina: null, bloques: [], principal: null }, apoyo: "Encuesta de percepción ciudadana en seis distritos" }),
  escena("s-pagina", "El tablero reúne el perfil de los vecinos y su percepción del barrio", con("panorama", "pagina", ["b_lab", "b_viv"])),
  escena("s-laboral", "Casi la mitad trabaja en un empleo formal", {
    ...con("panorama", "uno-texto", ["b_lab"]),
    apoyo: "Uno de cada cuatro trabaja en el sector informal.",
    elementos: [cifra("x_formal", "b_lab", "1")],
    nota: "Detenerse en el empleo informal: es la cifra que el público pregunta.",
  }),
  escena("s-puerto", "En Puerto Viejo el empleo formal baja a tres de cada diez", {
    ...con("panorama", "uno-texto", ["b_lab"]),
    apoyo: "Es el distrito con más personas sin secundaria completa.",
    elementos: [cifra("x_formal_pv", "b_lab", "1")],
    estado: { filtro: [{ variable: "E_dist", codigo: "3" }], resaltada: null, comparar: null, diferencias: null },
  }),
  escena("s-vivienda", "Más de la mitad tiene vivienda propia y casi la mitad, empleo formal", con("panorama", "dos-lado", ["b_viv", "b_lab"])),
  escena("s-confianza", "Los vecinos confían más entre sí que en la seguridad o en los servicios", {
    ...con("panorama", "tres-principal", ["b_vec", "b_seg", "b_ser"]),
    estado: { filtro: [], resaltada: "4", comparar: null, diferencias: null },
  }),
  escena("s-seguridad", "Cuatro de cada diez no se sienten seguros de noche", {
    ...con("panorama", "uno-texto", ["b_seg"]),
    elementos: [
      cifra("x_seg", "b_seg", "4"),
      { id: "x_llamada", tipo: "anotacion", bloque: "b_seg", lado: null, estilo: "llamada", ancla: "5", ancla_fin: null, texto: "Acuerdo total", dx: 0, dy: 0 },
    ],
  }),
  escena("s-problema", "La inseguridad es el principal problema para uno de cada tres", con("panorama", "uno-ancho", ["b_pro"])),
  escena("s-distritos", "En Villa Aurora se sienten seguros el doble que en Puerto Viejo", con("territorio", "dos-lado", ["b_dseg", "b_dist"])),
  escena("s-ficha", "Ficha técnica", { clase: "cierre", encuadre: { pagina: null, bloques: [], principal: null } }),
];

function tableroDelArnes(): Tablero {
  const t = tableroVacio();
  return {
    ...t,
    revision: 3,
    identidad: { titulo: "Vida en el barrio 2026", subtitulo: "Encuesta de percepción ciudadana", logos: [] },
    cortes: { variables: ["E_dist"], cruzar_dos: false, formas: {} },
    rotulos: { [BASE_SIN_ESTUDIO]: Object.fromEntries(PREGUNTAS.map((p) => [p.variable, p.rotulo])) },
    paginas: [PANORAMA, TERRITORIO],
  };
}

const BASE = tableroDelArnes();
const indice = indiceDeEscenas(BASE.paginas, [{ id: "r_vivo", graficos: [] }]);

export const RECORRIDO_VIVO: Recorrido = {
  id: "r_vivo",
  nombre: "Resultados principales",
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  publicar: true, graficos: [],
  pasos: ESCENAS_VIVAS.map((e) => pasoDeEscena(e, indice)),
};

export const TABLERO_VIVO: Tablero = { ...BASE, recorridos: [RECORRIDO_VIVO] };

// --- Fuente de preguntas (`GET /fuente`) ---------------------------------------------------------

function variableDeFuente(p: Pregunta): VariableDeFuente {
  const cuenta = (codigo: string) => DATOS.filter((f) => f[p.variable] === codigo).length;
  return {
    variable: p.variable,
    etiqueta: p.enunciado,
    tipo: "unica",
    opciones: p.opciones.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta })),
    sirve_como_corte: true,
    categorias: p.opciones.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta, n: cuenta(String(i + 1)), menos_del_minimo: cuenta(String(i + 1)) < 30 })),
    seccion: null,
    seccion_raiz: null,
    lista: null,
    ordinal: null,
    contexto: null,
    bateria: 1,
  };
}

export const FUENTE_VIVA: FuenteDelTablero = {
  base: BASE_SIN_ESTUDIO,
  bases: [BASE_SIN_ESTUDIO],
  casos: { cuentan: CASOS, con_peso: CASOS },
  ponderado: false,
  variables: PREGUNTAS.map(variableDeFuente),
  avisos: [],
  bases_estudio: [],
  por_base: {},
};

export const FICHA_VIVA: CargaDeBloque = { estado: "listo", resultado: piezaDelArnes({ tipo: "ficha_tecnica", categorias: 6, largo: "corto", series: 3 }).resultado };

// --- Resolver sintético --------------------------------------------------------------------------

/** Error con la forma de un error de la API (`code`, `message`). */
function errorDelMotor(code: string, message: string): Error & { code: string } {
  return Object.assign(new Error(message), { code });
}

const UMBRAL_BASE_PEQUENA = 30;

function celda(p: Pregunta, codigo: string, valor: number | null, seg: { codigo: string; etiqueta: string } | null, baseDelGrupo: number | null = null): Celda {
  return {
    codigo,
    etiqueta: p.opciones[Number(codigo) - 1] ?? codigo,
    segmento_codigo: seg?.codigo ?? null,
    segmento_etiqueta: seg?.etiqueta ?? null,
    valor,
    n: null,
    // Con segmento, la base del grupo en casos sin ponderar (`n` sigue nulo): la forma que publica el motor.
    denominador: seg ? baseDelGrupo : null,
    estado: "publicable",
    estado_crudo: null,
    valor_total: null,
    diferencia: null,
  };
}

/** Una consulta calculada sobre los microdatos con un corte: frecuencia o cruce. */
export function calcular(q: Consulta, corte: readonly Filtro[]): Resultado {
  const variable = q.variables[0];
  const p = PREGUNTA.get(variable);
  if (!p) throw errorDelMotor("E_TABLERO_VARIABLE", `La pregunta '${variable}' no está en la base.`);
  if (variable === PREGUNTA_CON_ERROR || q.cruce === PREGUNTA_CON_ERROR || corte.some((f) => f.variable === PREGUNTA_CON_ERROR)) {
    throw errorDelMotor("E_TABLERO_BASE", "La pregunta 'I_ing' no se puede calcular en esta base.");
  }
  const segmento = q.medida === "cruce" || q.medida === "promedio" ? q.cruce : null;
  const fijo = q.filtro ? [q.filtro] : [];
  const todos = [...fijo, ...corte.filter((f) => !fijo.some((x) => x.variable === f.variable))];
  const variables = [...new Set(todos.map((f) => f.variable)), ...(segmento ? [segmento] : [])];
  if (variables.length > 2) throw errorDelMotor("E_TABLERO_CORTE", `La cifra suma ${variables.length} variables entre filtros y segmento del cruce; el tope es 2.`);
  const filas = DATOS.filter((f) => todos.every((x) => f[x.variable] === x.codigo));
  const base = filas.length;
  const avisos: Resultado["avisos"] = [];
  if (base > 0 && base < UMBRAL_BASE_PEQUENA) {
    avisos.push({ codigo: "base_pequena", mensaje: `Base pequeña (${base} ${base === 1 ? "caso" : "casos"}): leer con cuidado.`, etiquetas: [], codigos: [], casos: null, base, umbral: UMBRAL_BASE_PEQUENA });
  }
  let celdas: Celda[];
  if (segmento) {
    const ps = PREGUNTA.get(segmento);
    if (!ps) throw errorDelMotor("E_TABLERO_VARIABLE", `La pregunta '${segmento}' no está en la base.`);
    celdas = codigos(ps).flatMap((sc, j) => {
      const enSeg = filas.filter((f) => f[segmento] === sc);
      const seg = { codigo: sc, etiqueta: ps.opciones[j] };
      return codigos(p).map((c) => celda(p, c, enSeg.length ? enSeg.filter((f) => f[variable] === c).length / enSeg.length : null, seg, enSeg.length));
    });
  } else {
    celdas = codigos(p).map((c) => celda(p, c, base ? filas.filter((f) => f[variable] === c).length / base : null, null));
  }
  // `comparar_total`: la misma consulta sin ningún filtro, y en cada celda su total y la diferencia (`.tablero_comparar_con_total`).
  const total = q.comparar_total ? (todos.length ? calcular({ ...q, filtro: null, comparar_total: false }, []) : null) : null;
  if (q.comparar_total && !segmento) {
    celdas = celdas.map((c) => {
      const t = total ? (total.celdas.find((x) => x.codigo === c.codigo)?.valor ?? null) : c.valor;
      return { ...c, valor_total: t, diferencia: t === null || c.valor === null ? null : c.valor - t };
    });
  }
  return {
    medida: q.medida === "promedio" ? "promedio" : segmento ? "cruce" : "frecuencia",
    variables: [variable],
    cruce: segmento,
    corte: [...todos],
    ponderado: false,
    escala: "proporcion",
    orden_filas: "cuestionario",
    proporciones_suman_uno: true,
    base,
    avisos,
    celdas: base ? celdas : [],
    partes: [],
    grupos: [],
    total,
    codigos: [],
  } as Resultado;
}

/** Registro de los pedidos que recibió el resolver (para el medidor del arnés y sus pruebas). */
export const PEDIDOS: PedidoResolver[] = [];

/**
 * `POST /resolver` del arnés: los bloques por id con el documento guardado (solo cortes declarados, el fijo de su
 * página sumado) y las consultas sueltas con su corte tal cual. Con `errores_por_bloque`, un bloque que falla trae su
 * causa sin romper a los demás; el tope de dos preguntas rompe el pedido entero, como el motor.
 */
export function crearResolverDelArnes(guardado: () => Tablero, demoraMs = 160) {
  return async function resolver(pedido: PedidoResolver): Promise<RespuestaResolver> {
    PEDIDOS.push(pedido);
    await new Promise((r) => setTimeout(r, demoraMs));
    const t = guardado();
    const corte = [...(pedido.corte ?? [])];
    const resultados: Record<string, Resultado | null> = {};
    const consultas: Record<string, Resultado> = {};
    const errores: Record<string, ErrorDeBloque> = {};
    const intentar = (id: string, f: () => Resultado, destino: Record<string, Resultado | null>) => {
      try {
        destino[id] = f();
      } catch (e) {
        const code = (e as { code?: string }).code ?? "E_INTERNAL";
        if (code === "E_TABLERO_CORTE" || !pedido.errores_por_bloque) throw e;
        errores[id] = { codigo: code, mensaje: (e as Error).message, status: 400, details: {} };
        destino[id] = null;
      }
    };
    if (pedido.bloques?.length) {
      const variables = [...new Set(corte.map((f) => f.variable))];
      if (variables.some((v) => !t.cortes.variables.includes(v))) throw errorDelMotor("E_TABLERO_CORTE", `'${variables.find((v) => !t.cortes.variables.includes(v))}' no está entre los cortes que declara el tablero.`);
      if (variables.length === 2 && !t.cortes.cruzar_dos) throw errorDelMotor("E_TABLERO_CORTE", "El tablero no permite cruzar dos cortes.");
      for (const id of pedido.bloques) {
        const pagina = t.paginas.find((p) => p.bloques.some((b) => b.id === id));
        const b = pagina?.bloques.find((x) => x.id === id);
        if (!b?.consulta) continue;
        const fijoPagina = pagina?.filtro ? [pagina.filtro] : [];
        intentar(id, () => calcular(b.consulta as Consulta, [...fijoPagina, ...corte.filter((f) => !fijoPagina.some((x) => x.variable === f.variable))]), resultados);
      }
    }
    for (const [id, q] of Object.entries(pedido.consultas ?? {})) {
      const destino: Record<string, Resultado | null> = {};
      intentar(id, () => calcular(q, corte), destino);
      if (destino[id]) consultas[id] = destino[id] as Resultado;
      else if (errores[id]) resultados[id] = null;
    }
    return { revision: t.revision, resultados, consultas, ...(Object.keys(errores).length ? { errores } : {}), ...(pedido.ficha ? { ficha: FICHA_VIVA.estado === "listo" ? FICHA_VIVA.resultado : null } : {}) };
  };
}
