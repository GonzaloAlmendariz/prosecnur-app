// Batería de 46 casos del prototipo (`tmp/revamp-armador-piezas/pruebas.js`), sobre el modelo de la app.
// Cada caso se arma con los mismos clics del prototipo y comprueba: la expresión exacta, que no quedan huecos, que se
// aceptan y rechazan las respuestas esperadas o el valor del cálculo (con el evaluador de la app) y la ida y vuelta
// del lector (`deXlsform` o `leerRestriccion` devuelven el mismo árbol).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { parseExpressionStrict } from "../../../logic/parse";
import { serializeExpression } from "../../../logic/serialize";
import type { ContextoArmador, Nodo } from "../tipos";
import { aXlsform, escribirRestriccion } from "./escritura";
import { deXlsform, leerRestriccion } from "./lector";
import { probar, probarExpresion } from "./probar";
import { Armado } from "./pruebas/armado";
import { ctxC, ctxR } from "./pruebas/contexto";

type Resp = { resp?: string; marcadas?: string[] } & Record<string, string | string[] | undefined>;
type Caso = {
  id: number;
  nombre: string;
  ctx: ContextoArmador;
  regla: Nodo | null;
  cuando?: Nodo | null;
  esperado: string;
  acepta?: Resp[];
  rechaza?: Resp[];
  calc?: [Record<string, string>, string | number][];
};

const respuestas = (r: Resp): Record<string, string | string[]> => {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(r)) {
    if (v === undefined) continue;
    if (k === "resp" || k === "marcadas") out["."] = v;
    else out[k] = v;
  }
  return out;
};

const R = (nombre: string) => new Armado(ctxR(nombre));
const C = () => new Armado(ctxC());
const fin = (id: number, nombre: string, a: Armado, resto: Omit<Caso, "id" | "nombre" | "ctx" | "regla">): Caso =>
  ({ id, nombre, ctx: a.ctx, regla: a.raiz, ...resto });

const CASOS: Caso[] = [];
const caso = (c: Caso) => CASOS.push(c);

// ── Restricciones ──
caso(fin(1, "Nota de 0 a 10", R("nota").clic("entre").fijar(["lo", "v"], 0), {
  esperado: ". >= 0 and . <= 10", acepta: [{ resp: "0" }, { resp: "10" }, { resp: "5" }], rechaza: [{ resp: "-1" }, { resp: "11" }],
}));
caso(fin(2, "Personas: mayor que 0 y como máximo 20", R("n_miembros").clic("cmp").agregarRequisito().clic("cmp")
  .fijar(["items", 1, "op"], "<=").fijar(["items", 1, "b", "v"], 20), {
  esperado: ". > 0 and . <= 20", acepta: [{ resp: "1" }, { resp: "20" }], rechaza: [{ resp: "0" }, { resp: "21" }],
}));
caso(fin(3, "Pago: no negativo y como máximo 2 decimales", R("pago_agua").clic("cmp").fijar(["op"], ">=").agregarRequisito().clic("decimales"), {
  esperado: ". >= 0 and regex(., '^-?[0-9]+(\\.[0-9]{1,2})?$')", acepta: [{ resp: "12.5" }, { resp: "0" }], rechaza: [{ resp: "12.555" }, { resp: "-1" }],
}));
caso(fin(4, "Pago: es un número entero", R("pago_agua").clic("esEntero"), {
  esperado: "int(.) = .", acepta: [{ resp: "12" }], rechaza: [{ resp: "12.5" }],
}));
caso(fin(5, "Hora: dos dígitos, dos puntos y dos dígitos", R("hora_sale").clic("formato").fijar(["partes", 0, "n"], 2)
  .agregar(["partes"], { n: 1, cl: "dig" }).fijar(["partes", 1, "cl"], "fijo").fijar(["partes", 1, "t"], ":")
  .agregar(["partes"], { n: 1, cl: "dig" }).fijar(["partes", 2, "n"], 2), {
  esperado: "regex(., '^[0-9]{2}:[0-9]{2}$')", acepta: [{ resp: "08:30" }], rechaza: [{ resp: "8:30" }, { resp: "08-30" }],
}));
caso(fin(6, "Nombre: un correo completo", R("nombre_m").clic("formato").fijar(["partes", 0, "cl"], "correo"), {
  esperado: "regex(., '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$')", acepta: [{ resp: "ana@x.pe" }], rechaza: [{ resp: "ana@x" }, { resp: "ana" }],
}));
caso(fin(7, "Nombre: largo de 2 a 40, soltando cuántos caracteres sobre la respuesta", R("nombre_m").clic("entre")
  .fijar(["lo", "v"], 2).fijar(["hi", "v"], 40).elegirHueco(["a"]).clic("largo"), {
  esperado: "string-length(.) >= 2 and string-length(.) <= 40", acepta: [{ resp: "Ana" }], rechaza: [{ resp: "A" }, { resp: "x".repeat(41) }],
}));
caso(fin(8, "Servicios: Ninguno no junto con otras y al menos una", R("servicios").clic("sola").fijar(["ops"], ["ninguno"]).agregarRequisito().clic("min"), {
  esperado: "not(selected(., 'ninguno') and count-selected(.) > 1) and count-selected(.) >= 1",
  acepta: [{ marcadas: ["agua"] }, { marcadas: ["ninguno"] }], rechaza: [{ marcadas: ["ninguno", "agua"] }, { marcadas: [] }],
}));
caso(fin(9, "Servicios: incluye Agua o incluye Luz", R("servicios").clic("o").clic("incluye").fijar(["items", 0, "opcion"], "agua")
  .clic("incluye").fijar(["items", 1, "opcion"], "luz"), {
  esperado: "selected(., 'agua') or selected(., 'luz')", acepta: [{ marcadas: ["agua"] }, { marcadas: ["luz", "internet"] }], rechaza: [{ marcadas: ["internet"] }],
}));
{
  const cuando = R("edad_m").clic("esOpcion").fijar(["p1"], "parentesco").fijar(["ops"], ["3"]);
  caso({ ...fin(10, "Edad de 0 a 110, exigida solo si parentesco es Hijo o hija", R("edad_m").clic("entre").fijar(["lo", "v"], 0).fijar(["hi", "v"], 110), {
    esperado: "if((selected(${parentesco}, '3')), . >= 0 and . <= 110, true())",
    acepta: [{ resp: "30", parentesco: "3" }, { resp: "200", parentesco: "1" }], rechaza: [{ resp: "200", parentesco: "3" }],
  }), cuando: cuando.raiz });
}
caso(fin(11, "Año: como máximo el año actual, soltando el año actual sobre el número", R("anio_viv").clic("cmp").fijar(["op"], "<=").elegirHueco(["b"]).clic("anio"), {
  esperado: ". <= format-date(today(), '%Y')", acepta: [{ resp: "2020" }, { resp: "2026" }], rechaza: [{ resp: "2030" }],
}));
caso(fin(12, "Año: desde 1900, insertado antes", R("anio_viv").clic("cmp").fijar(["op"], "<=").elegirHueco(["b"]).clic("anio")
  .requisitoAntes().clic("cmp").fijar(["items", 0, "op"], ">=").fijar(["items", 0, "b", "v"], 1900), {
  esperado: ". >= 1900 and . <= format-date(today(), '%Y')", acepta: [{ resp: "1950" }], rechaza: [{ resp: "1899" }, { resp: "2030" }],
}));
caso(fin(13, "Minutos: subir el segundo requisito", R("minutos").clic("cmp").agregarRequisito().clic("cmp")
  .fijar(["items", 1, "op"], "<=").fijar(["items", 1, "b", "v"], 300).subir(1), {
  esperado: ". <= 300 and . > 0", acepta: [{ resp: "30" }], rechaza: [{ resp: "0" }, { resp: "301" }],
}));
caso(fin(14, "Minutos: quitar un requisito de dos deja uno solo, sin hueco", R("minutos").clic("cmp").agregarRequisito().clic("cmp")
  .fijar(["items", 1, "op"], "<=").fijar(["items", 1, "b", "v"], 300).quitar(["items", 1]), {
  esperado: ". > 0", acepta: [{ resp: "1" }], rechaza: [{ resp: "0" }],
}));
caso(fin(15, "Deshacer vuelve al punto de partida (estado final)", R("nota").clic("entre"), {
  esperado: ". >= 1 and . <= 10", acepta: [{ resp: "5" }], rechaza: [{ resp: "11" }],
}));
{
  const cuando = R("nota").clic("cmp").elegirHueco(["a"]).clic("preg:n_miembros").fijar(["b", "v"], 1);
  caso({ ...fin(16, "Nota exigida solo si hay más de una persona", R("nota").clic("entre").fijar(["lo", "v"], 0), {
    esperado: "if(${n_miembros} > 1, . >= 0 and . <= 10, true())",
    acepta: [{ resp: "8", n_miembros: "3" }, { resp: "50", n_miembros: "1" }], rechaza: [{ resp: "50", n_miembros: "3" }],
  }), cuando: cuando.raiz });
}
caso(fin(17, "Nota de 0 a 10 o 99", R("nota").clic("o").clic("entre").fijar(["items", 0, "lo", "v"], 0).clic("cmp")
  .fijar(["items", 1, "op"], "=").fijar(["items", 1, "b", "v"], 99), {
  esperado: "(. >= 0 and . <= 10) or . = 99", acepta: [{ resp: "7" }, { resp: "99" }], rechaza: [{ resp: "50" }],
}));
caso(fin(18, "Nota de 0 a 10 solo con teclado", R("nota").clic("entre").fijar(["lo", "v"], 0), {
  esperado: ". >= 0 and . <= 10", acepta: [{ resp: "0" }], rechaza: [{ resp: "11" }],
}));

// ── Cálculos ──
caso(fin(19, "Gasto total", C().clic("arit").clic("preg:pago_agua").clic("preg:ingreso"), {
  esperado: "(${pago_agua} + ${ingreso})", calc: [[{ pago_agua: "10", ingreso: "100" }, 110]],
}));
caso(fin(20, "Índice redondeado a 1 decimal con equivalencias", C().clic("redondear").clic("promedio")
  .fijar(["a", "ps"], ["conf_1", "conf_2", "conf_3"]).fijar(["a", "eq", 0, "ops"], ["5", "4"]).fijar(["a", "eq", 0, "v"], 1).fijar(["n"], 1), {
  esperado: "round(((if(selected(${conf_1}, '5') or selected(${conf_1}, '4'), 1, 0) + if(selected(${conf_2}, '5') or selected(${conf_2}, '4'), 1, 0) + if(selected(${conf_3}, '5') or selected(${conf_3}, '4'), 1, 0)) div (if(selected(${conf_1}, '5') or selected(${conf_1}, '4'), 1, 0) + if(selected(${conf_2}, '5') or selected(${conf_2}, '4'), 1, 0) + if(selected(${conf_3}, '5') or selected(${conf_3}, '4'), 1, 0))), 1)",
}));
caso(fin(21, "Ingreso, o 0 si no tiene respuesta", C().clic("primero").clic("preg:ingreso"), { esperado: "coalesce(${ingreso}, 0)" }));
caso(fin(22, "Nombre, espacio y edad", C().clic("unirTextos").clic("preg:nombre_m").clic("txt").fijar(["items", 1, "v"], " ").agregar(["items"], { k: "preg", id: "edad_m" }), {
  esperado: "concat(${nombre_m}, ' ', ${edad_m})",
}));
caso(fin(23, "Lo que equivale una respuesta", C().clic("equivale").fijar(["p1"], "conf_1").fijar(["eq", 0, "ops"], ["5", "4"]).fijar(["eq", 0, "v"], 1).fijar(["resto"], "cero"), {
  esperado: "if(selected(${conf_1}, '5') or selected(${conf_1}, '4'), 1, 0)", calc: [[{ conf_1: "5" }, 1], [{ conf_1: "2" }, 0]],
}));
caso(fin(24, "Días desde que tiene internet", C().clic("dias").clic("preg:internet_desde"), {
  esperado: "int(decimal-date-time(today()) - decimal-date-time(${internet_desde}))",
}));
caso(fin(25, "Según el caso con categorías", C().clic("si").clic("esOpcion").fijar(["casos", 0, "c", "p1"], "conf_1").fijar(["casos", 0, "c", "ops"], ["5", "4"])
  .clic("txt").fijar(["casos", 0, "v", "v"], "favorable").agregar(["casos"], { c: null, v: null })
  .clic("esOpcion").fijar(["casos", 1, "c", "p1"], "conf_1").fijar(["casos", 1, "c", "ops"], ["1", "2"])
  .clic("txt").fijar(["casos", 1, "v", "v"], "desfavorable").clic("txt").fijar(["sino", "v"], "neutral"), {
  esperado: "if((selected(${conf_1}, '5') or selected(${conf_1}, '4')), 'favorable', if((selected(${conf_1}, '1') or selected(${conf_1}, '2')), 'desfavorable', 'neutral'))",
  calc: [[{ conf_1: "5" }, "favorable"], [{ conf_1: "1" }, "desfavorable"], [{ conf_1: "3" }, "neutral"]],
}));

// ── Clásicas de campo ──
caso(fin(26, "No sabe y No opina no se marcan junto con otras", R("servicios").clic("sola").fijar(["ops"], ["nosabe", "noopina"]), {
  esperado: "not((selected(., 'nosabe') or selected(., 'noopina')) and count-selected(.) > 1)",
  acepta: [{ marcadas: ["nosabe"] }, { marcadas: ["agua", "luz"] }], rechaza: [{ marcadas: ["nosabe", "agua"] }, { marcadas: ["nosabe", "noopina"] }],
}));
caso(fin(27, "Marca exactamente 3", R("servicios").clic("exacto").fijar(["n"], 3), {
  esperado: "count-selected(.) = 3", acepta: [{ marcadas: ["agua", "luz", "internet"] }], rechaza: [{ marcadas: ["agua"] }, { marcadas: ["agua", "luz", "internet", "desague"] }],
}));
caso(fin(28, "Segunda prioridad distinta de la primera", R("prio_2").clic("distinta").fijar(["ps"], ["prio_1"]), {
  esperado: ". != ${prio_1}", acepta: [{ resp: "lim", prio_1: "seg" }], rechaza: [{ resp: "seg", prio_1: "seg" }],
}));
caso(fin(29, "Tercera prioridad distinta de las dos primeras", R("prio_3").clic("distinta").fijar(["ps"], ["prio_1", "prio_2"]), {
  esperado: ". != ${prio_1} and . != ${prio_2}", acepta: [{ resp: "par", prio_1: "seg", prio_2: "lim" }], rechaza: [{ resp: "lim", prio_1: "seg", prio_2: "lim" }],
}));
caso(fin(30, "Personas igual a hombres más mujeres", R("n_miembros").clic("sumaIgual").fijar(["ps"], ["hombres", "mujeres"]), {
  esperado: ". = ${hombres} + ${mujeres}", acepta: [{ resp: "5", hombres: "2", mujeres: "3" }], rechaza: [{ resp: "4", hombres: "2", mujeres: "3" }],
}));

// ── Cálculos clásicos ──
caso(fin(31, "Edad desde la fecha de nacimiento", C().clic("edad").fijar(["pf"], "fecha_nac"), { esperado: "int((today() - date(${fecha_nac})) div 365.25)" }));
caso(fin(32, "Grupo etario", C().clic("si").clic("cmp").clic("preg:edad_jefe").fijar(["casos", 0, "c", "op"], "<").fijar(["casos", 0, "c", "b", "v"], 18)
  .clic("txt").fijar(["casos", 0, "v", "v"], "menor").agregar(["casos"], { c: null, v: null })
  .clic("cmp").clic("preg:edad_jefe").fijar(["casos", 1, "c", "op"], "<").fijar(["casos", 1, "c", "b", "v"], 60)
  .clic("txt").fijar(["casos", 1, "v", "v"], "adulto").clic("txt").fijar(["sino", "v"], "adulto mayor"), {
  esperado: "if(${edad_jefe} < 18, 'menor', if(${edad_jefe} < 60, 'adulto', 'adulto mayor'))",
  calc: [[{ edad_jefe: "10" }, "menor"], [{ edad_jefe: "40" }, "adulto"], [{ edad_jefe: "70" }, "adulto mayor"]],
}));
caso(fin(33, "Índice con un ítem invertido", C().clic("promedioDe").clic("equivale").fijar(["items", 0, "p1"], "conf_1")
  .fijar(["items", 0, "eq", 0, "ops"], ["4", "5"]).fijar(["items", 0, "eq", 0, "v"], 1)
  .agregar(["items", 0, "eq"], { ops: [], v: 0 }).fijar(["items", 0, "eq", 1, "ops"], ["1", "2"]).fijar(["items", 0, "eq", 1, "v"], -1).fijar(["items", 0, "resto"], "cero")
  .clic("equivale").fijar(["items", 1, "p1"], "conf_4").fijar(["items", 1, "eq", 0, "ops"], ["4", "5"]).fijar(["items", 1, "eq", 0, "v"], -1)
  .agregar(["items", 1, "eq"], { ops: [], v: 0 }).fijar(["items", 1, "eq", 1, "ops"], ["1", "2"]).fijar(["items", 1, "eq", 1, "v"], 1).fijar(["items", 1, "resto"], "cero"), {
  esperado: "((if(selected(${conf_1}, '4') or selected(${conf_1}, '5'), 1, if(selected(${conf_1}, '1') or selected(${conf_1}, '2'), -1, 0)) + if(selected(${conf_4}, '4') or selected(${conf_4}, '5'), -1, if(selected(${conf_4}, '1') or selected(${conf_4}, '2'), 1, 0))) div 2)",
  calc: [[{ conf_1: "5", conf_4: "1" }, 1], [{ conf_1: "5", conf_4: "5" }, 0]],
}));
caso(fin(34, "Puntaje de conocimientos", C().clic("sumaDe").clic("equivale").fijar(["items", 0, "p1"], "conoc_1").fijar(["items", 0, "eq", 0, "ops"], ["b"])
  .fijar(["items", 0, "eq", 0, "v"], 1).fijar(["items", 0, "resto"], "cero")
  .clic("equivale").fijar(["items", 1, "p1"], "conoc_2").fijar(["items", 1, "eq", 0, "ops"], ["c"]).fijar(["items", 1, "eq", 0, "v"], 1).fijar(["items", 1, "resto"], "cero"), {
  esperado: "(if(selected(${conoc_1}, 'b'), 1, 0) + if(selected(${conoc_2}, 'c'), 1, 0))",
  calc: [[{ conoc_1: "b", conoc_2: "a" }, 1], [{ conoc_1: "b", conoc_2: "c" }, 2]],
}));
caso(fin(35, "Menores de 18 en el hogar", C().clic("cuentaDonde").fijar(["rep"], "miembros").clic("cmp").clic("preg:edad_m")
  .fijar(["c", "op"], "<").fijar(["c", "b", "v"], 18), { esperado: "count(/data/miembros[edad_m < 18])" }));
caso(fin(36, "Ingreso per cápita, sin dividir entre cero", C().clic("si").clic("cmp").clic("preg:n_miembros")
  .elegirHueco(["casos", 0, "v"]).clic("arit").clic("preg:ingreso").clic("preg:n_miembros").fijar(["casos", 0, "v", "aop"], "div").clic("txt"), {
  esperado: "if(${n_miembros} > 0, (${ingreso} div ${n_miembros}), '')", calc: [[{ n_miembros: "4", ingreso: "1000" }, 250], [{ n_miembros: "0", ingreso: "1000" }, ""]],
}));
caso(fin(37, "Duración de la entrevista", C().clic("minutos").clic("preg:inicio").clic("preg:fin"), {
  esperado: "round((decimal-date-time(${fin}) - decimal-date-time(${inicio})) * 1440, 0)",
}));
caso(fin(38, "IMC redondeado a 1 decimal", C().clic("redondear").clic("arit").clic("preg:peso").fijar(["a", "aop"], "div")
  .clic("arit").fijar(["a", "b", "aop"], "*")
  .clic("arit").clic("preg:talla").clic("num").fijar(["a", "b", "a", "b", "v"], 100).fijar(["a", "b", "a", "aop"], "div")
  .clic("arit").clic("preg:talla").clic("num").fijar(["a", "b", "b", "b", "v"], 100).fijar(["a", "b", "b", "aop"], "div").fijar(["n"], 1), {
  esperado: "round((${peso} div ((${talla} div 100) * (${talla} div 100))), 1)", calc: [[{ peso: "70", talla: "175" }, 22.9]],
}));
caso(fin(39, "Asignación al azar fija", C().clic("si").clic("cmp").clic("unaVez").clic("azar").fijar(["casos", 0, "c", "op"], "<").fijar(["casos", 0, "c", "b", "v"], 0.5)
  .clic("txt").fijar(["casos", 0, "v", "v"], "A").clic("txt").fijar(["sino", "v"], "B"), { esperado: "if(once(random()) < 0.5, 'A', 'B')" }));
caso(fin(40, "Recibe algún programa", C().clic("si").clic("esOpcion").fijar(["casos", 0, "c", "p1"], "programas").fijar(["casos", 0, "c", "ops"], ["ninguno"])
  .clic("num").clic("num").fijar(["sino", "v"], 1), {
  esperado: "if((selected(${programas}, 'ninguno')), 0, 1)", calc: [[{ programas: "ninguno" }, 0], [{ programas: "juntos" }, 1]],
}));
caso(fin(41, "Porcentaje de servicios", C().clic("redondear").clic("arit").fijar(["a", "aop"], "*").clic("arit").fijar(["a", "a", "aop"], "div")
  .clic("contar").fijar(["a", "a", "a", "pm"], "servicios").clic("num").fijar(["a", "a", "b", "v"], 4).clic("num").fijar(["a", "b", "v"], 100), {
  esperado: "round(((count-selected(${servicios}) div 4) * 100), 0)",
}));
caso(fin(42, "Hacinamiento", C().clic("si").clic("cmp").clic("arit").clic("preg:n_miembros").clic("preg:dormitorios").fijar(["casos", 0, "c", "a", "aop"], "div")
  .fijar(["casos", 0, "c", "b", "v"], 3).clic("num").fijar(["casos", 0, "v", "v"], 1).clic("num"), {
  esperado: "if((${n_miembros} div ${dormitorios}) > 3, 1, 0)", calc: [[{ n_miembros: "8", dormitorios: "2" }, 1], [{ n_miembros: "4", dormitorios: "2" }, 0]],
}));

const P4 = ["prob_1", "prob_2", "prob_3", "prob_4"];
const sumaSi = P4.map((p) => `if(selected(\${${p}}, '1'), 1, 0)`).join(" + ");
const alMenos = (ps: string[], ops: string[], n: number) => C().clic("si").clic("cmp").clic("sumaP")
  .fijar(["casos", 0, "c", "a", "ps"], ps).fijar(["casos", 0, "c", "a", "eq", 0, "ops"], ops).fijar(["casos", 0, "c", "a", "eq", 0, "v"], 1)
  .fijar(["casos", 0, "c", "a", "resto"], "cero").fijar(["casos", 0, "c", "op"], ">=").fijar(["casos", 0, "c", "b", "v"], n)
  .clic("num").fijar(["casos", 0, "v", "v"], 1).clic("num");
caso(fin(43, "Al menos un problema de servicio", alMenos(P4, ["1"], 1), {
  esperado: `if((${sumaSi}) >= 1, 1, 0)`,
  calc: [[{ prob_1: "2", prob_2: "2", prob_3: "1", prob_4: "2" }, 1], [{ prob_1: "2", prob_2: "2", prob_3: "2", prob_4: "99" }, 0]],
}));
caso(fin(44, "Al menos 3 problemas de 4", alMenos(P4, ["1"], 3), {
  esperado: `if((${sumaSi}) >= 3, 1, 0)`,
  calc: [[{ prob_1: "1", prob_2: "1", prob_3: "1", prob_4: "2" }, 1], [{ prob_1: "1", prob_2: "1", prob_3: "2", prob_4: "2" }, 0]],
}));
{
  const C4 = ["conf_1", "conf_2", "conf_3", "conf_4"];
  const suma = C4.map((p) => `if(selected(\${${p}}, '4') or selected(\${${p}}, '5'), 1, 0)`).join(" + ");
  caso(fin(45, "Satisfecho en al menos 3 de 4", alMenos(C4, ["4", "5"], 3), {
    esperado: `if((${suma}) >= 3, 1, 0)`,
    calc: [[{ conf_1: "5", conf_2: "4", conf_3: "4", conf_4: "1" }, 1], [{ conf_1: "5", conf_2: "3", conf_3: "4", conf_4: "1" }, 0]],
  }));
}
caso(fin(46, "Una suma con equivalencias dentro de otra operación", C().clic("arit").clic("sumaP").fijar(["a", "ps"], ["conf_1", "conf_2"])
  .fijar(["a", "eq", 0, "ops"], ["5"]).fijar(["a", "eq", 0, "v"], 1).fijar(["a", "resto"], "cero").clic("num").fijar(["b", "v"], 2).fijar(["aop"], "*"), {
  esperado: "((if(selected(${conf_1}, '5'), 1, 0) + if(selected(${conf_2}, '5'), 1, 0)) * 2)",
  calc: [[{ conf_1: "5", conf_2: "5" }, 4], [{ conf_1: "5", conf_2: "1" }, 2]],
}));

const escribir = (c: Caso) => (c.cuando ? escribirRestriccion({ regla: c.regla, cuando: c.cuando }, c.ctx) : aXlsform(c.regla, c.ctx));
const acepta = (c: Caso, r: Resp) => {
  const v = c.cuando ? probarExpresion(escribir(c).texto, respuestas(r)) : probar(c.regla, c.ctx, respuestas(r));
  return v === true;
};
const cuadra = (s: string) => {
  let p = 0;
  for (const ch of s) {
    if (ch === "(") p++;
    if (ch === ")") p--;
    if (p < 0) return false;
  }
  return p === 0 && (s.match(/'/g) ?? []).length % 2 === 0;
};

describe("batería de 46 casos del armador", () => {
  beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
  });
  afterAll(() => vi.useRealTimers());

  it("tiene los 46 casos, sin repetir", () => {
    expect(CASOS.map((c) => c.id)).toEqual(Array.from({ length: 46 }, (_, i) => i + 1));
  });

  for (const c of CASOS) {
    describe(`${c.id}. ${c.nombre}`, () => {
      it("escribe la expresión exacta, completa y bien cerrada", () => {
        const e = escribir(c);
        expect(e.texto).toBe(c.esperado);
        expect(e.completa).toBe(true);
        expect(cuadra(e.texto)).toBe(true);
        expect(() => parseExpressionStrict(e.texto)).not.toThrow();
      });
      if (c.acepta || c.rechaza) {
        it("acepta y rechaza lo esperado con el evaluador de la app", () => {
          for (const r of c.acepta ?? []) expect(acepta(c, r), `debió aceptar ${JSON.stringify(r)}`).toBe(true);
          for (const r of c.rechaza ?? []) expect(acepta(c, r), `debió rechazar ${JSON.stringify(r)}`).toBe(false);
        });
      }
      if (c.calc?.length) {
        it("calcula lo esperado con el evaluador de la app", () => {
          for (const [datos, v] of c.calc ?? []) expect(probar(c.regla, c.ctx, datos), JSON.stringify(datos)).toBe(v);
        });
      }
      it("el lector devuelve el mismo árbol", () => {
        const texto = escribir(c).texto;
        if (c.ctx.modo === "restriccion") {
          expect(leerRestriccion(texto, c.ctx)).toEqual({ regla: c.regla, cuando: c.cuando ?? null });
        } else {
          expect(deXlsform(texto, c.ctx)).toEqual(c.regla);
        }
      });
    });
  }
});

describe("lo que la app reescribe al guardar también se lee", () => {
  // El serializador de la app quita paréntesis que la precedencia no pide y escribe `true()` como `true`.
  for (const c of CASOS) {
    it(`${c.id}. ${c.nombre}`, () => {
      const reescrita = serializeExpression(parseExpressionStrict(escribir(c).texto));
      if (c.ctx.modo === "restriccion") expect(leerRestriccion(reescrita, c.ctx)).toEqual({ regla: c.regla, cuando: c.cuando ?? null });
      else expect(deXlsform(reescrita, c.ctx)).toEqual(c.regla);
    });
  }
});
