/**
 * **El contenedor entero es el botón** (2026-11-15; pedido de Gonzalo: "muchas veces los botones que tú creas no
 * engloban al contenedor... pones solo el texto como botón... uno aprieta intuitivamente en el bloque y no lo lleva
 * a ninguna parte"). Inventario en `docs/qa/checklist-botones-contenedor-2026-11-15.md`. Tercera vez que se corrige
 * a mano, así que va como contrato:
 *
 * - R1, sin anidar: ningún interactivo dentro de otro (`button` en `button`, `a` en `role="button"`). El HTML queda
 *   inválido y el lector de pantalla aplana los dos controles en uno.
 * - R2, clic con teclado: un `onClick` en un elemento no nativo lleva `role` y `tabIndex`; un clic delegado
 *   deliberado (la fila que reenvía al control de dentro) se declara con `data-clic-delegado="<motivo>"`.
 * - R3, sin falsa promesa: una clase cuyo `:hover` eleva o pinta borde o sombra, o que lleva `cursor: pointer`,
 *   solo va en un interactivo, dentro de uno, o en un contenedor con acción estirada (`TarjetaAccionable` o un
 *   `::after { inset: 0 }`).
 *
 * Lo existente queda como línea base por archivo (`tarjetaAccionable.lineaBase.json`) que solo puede bajar. Un
 * archivo nuevo entra en cero. La forma correcta de una tarjeta que navega es `TarjetaAccionable`.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { parseSource, readSources } from "../test/contractSourceScan";

const SRC = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

type Regla = "R1" | "R2" | "R3";
type Hallazgo = { regla: Regla; archivo: string; linea: number; detalle: string };

const CONTROLES_NATIVOS = new Set(["button", "a", "input", "select", "textarea", "summary"]);
const NATIVOS_SIN_R2 = new Set([...CONTROLES_NATIVOS, "label", "option", "details", "form", "dialog"]);
const ROLES_DE_CONTROL = /^(button|link|tab|menuitem|menuitemradio|menuitemcheckbox|option|checkbox|switch|radio|treeitem)$/;
const ROLES_NO_CONTROL = /^(presentation|none|dialog|alertdialog|row|grid|listbox|group|table|menu|toolbar|tablist|region|list)$/;
const COMPONENTE_INTERACTIVO = /^(Link|NavLink|PulsoButton|PulsoButtonEnlace|BotonCerrar|AccionPrincipal)$|(Button|Boton|Enlace|Switch|Checkbox|Select|Input)$/;
const COMPONENTE_CONTENEDOR_INTERACTIVO = /^(Link|NavLink|PulsoButton|PulsoButtonEnlace|AccionPrincipal)$|(Button|Boton|Enlace)$/;

type Atributos = Map<string, ts.JsxAttribute["initializer"] | true>;

function atributos(nodo: ts.JsxOpeningLikeElement): Atributos {
  const m: Atributos = new Map();
  for (const p of nodo.attributes.properties) {
    if (ts.isJsxAttribute(p)) m.set(p.name.getText(), p.initializer ?? true);
  }
  return m;
}

function textoLiteral(valor: ts.JsxAttribute["initializer"] | true | undefined): string | null {
  if (!valor || valor === true) return null;
  if (ts.isStringLiteral(valor)) return valor.text;
  if (ts.isJsxExpression(valor) && valor.expression && ts.isStringLiteralLike(valor.expression)) return valor.expression.text;
  return null;
}

/** Un manejador que solo corta la propagación o que reacciona al fondo (`target === currentTarget`) no es una acción. */
function esClicReal(valor: ts.JsxAttribute["initializer"] | true | undefined): boolean {
  if (!valor || valor === true || !ts.isJsxExpression(valor) || !valor.expression) return false;
  const t = valor.expression.getText().replace(/\s+/g, " ");
  if (/^undefined$/.test(t)) return false;
  if (/^\(?\w*\)? ?=> ?\{? ?\w+\.stopPropagation\(\);? ?\}?$/.test(t)) return false;
  if (/\.target === \w+\.currentTarget|\.currentTarget === \w+\.target/.test(t)) return false;
  return true;
}

function rol(a: Atributos): string | null {
  const v = a.get("role");
  if (!v || v === true) return null;
  const lit = textoLiteral(v);
  if (lit) return lit;
  // `role={cond ? "button" : undefined}`: cuenta como control si alguna rama lo es.
  const m = v.getText().match(/"([a-z]+)"/);
  return m ? m[1] : null;
}

function esInteractivo(etiqueta: string, a: Atributos): boolean {
  if (/^[A-Z]/.test(etiqueta)) return COMPONENTE_INTERACTIVO.test(etiqueta);
  if (etiqueta === "input") return textoLiteral(a.get("type")) !== "hidden";
  if (etiqueta === "a") return a.has("href") || esClicReal(a.get("onClick"));
  if (CONTROLES_NATIVOS.has(etiqueta)) return true;
  // Un clic delegado declarado (`data-clic-delegado`) no es un control propio: reenvía al control de dentro o
  // atiende el fondo. No cuenta como interactivo ni como contenedor interactivo.
  if (a.has("data-clic-delegado")) return false;
  const r = rol(a);
  if (r && ROLES_DE_CONTROL.test(r)) return true;
  if (r && ROLES_NO_CONTROL.test(r)) return false;
  return esClicReal(a.get("onClick"));
}

/** Un interactivo que puede contener a otro: control nativo de contenido, `role` de control o clic real. */
function esContenedorInteractivo(etiqueta: string, a: Atributos): boolean {
  if (/^[A-Z]/.test(etiqueta)) return COMPONENTE_CONTENEDOR_INTERACTIVO.test(etiqueta);
  if (etiqueta === "input" || etiqueta === "select" || etiqueta === "textarea") return false;
  return esInteractivo(etiqueta, a);
}

function linea(sf: ts.SourceFile, nodo: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(nodo.getStart(sf)).line + 1;
}

function apertura(nodo: ts.Node): ts.JsxOpeningLikeElement | null {
  if (ts.isJsxElement(nodo)) return nodo.openingElement;
  if (ts.isJsxSelfClosingElement(nodo)) return nodo;
  return null;
}

/** Clases que un `className` puede poner: literales del atributo y de las variables locales que nombra. */
function clasesDe(a: Atributos, variables: Map<string, string[]>): string[] {
  const v = a.get("className");
  if (!v || v === true) return [];
  const textos: string[] = [];
  const recoger = (n: ts.Node) => {
    if (ts.isStringLiteralLike(n)) textos.push(n.text);
    else if (ts.isTemplateExpression(n)) {
      textos.push(n.head.text);
      n.templateSpans.forEach((s) => textos.push(s.literal.text));
    } else if (ts.isIdentifier(n) && variables.has(n.text)) textos.push(...(variables.get(n.text) ?? []));
    ts.forEachChild(n, recoger);
  };
  if (ts.isStringLiteral(v)) textos.push(v.text);
  else recoger(v);
  return textos.flatMap((t) => t.split(/\s+/)).filter((t) => /^[a-zA-Z][\w-]*$/.test(t));
}

function variablesDeClase(sf: ts.SourceFile): Map<string, string[]> {
  const m = new Map<string, string[]>();
  const visitar = (n: ts.Node) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      const textos: string[] = [];
      const recoger = (x: ts.Node) => {
        if (ts.isStringLiteralLike(x)) textos.push(x.text);
        else if (ts.isTemplateExpression(x)) { textos.push(x.head.text); x.templateSpans.forEach((s) => textos.push(s.literal.text)); }
        ts.forEachChild(x, recoger);
      };
      recoger(n.initializer);
      if (textos.length) m.set(n.name.text, textos);
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return m;
}

/** `prometen`: clave = clases que exige el compuesto (unidas con "."), valor = de dónde sale la promesa. */
export type ClasesCss = { prometen: Map<string, string>; estiradas: Set<string> };

/** Las clases de un compuesto CSS sin las de estado (`is-`, `has-`): todas deben estar en el elemento. */
function clasesDelCompuesto(compuesto: string): string[] {
  return (compuesto.replace(/:(not|is|where|has)\([^)]*\)/g, "").match(/\.([A-Za-z][\w-]*)/g) ?? [])
    .map((x) => x.slice(1))
    .filter((x) => !/^(is|es|has|esta)-/.test(x));
}

/** De las hojas: clases cuyo `:hover` eleva o pinta borde/sombra o que llevan mano, y clases con `::after` estirado. */
export function clasesDeHojas(hojas: { archivo: string; css: string }[]): ClasesCss {
  const prometen = new Map<string, string>();
  const estiradas = new Set<string>();
  const ESTADO = /^(is|es|has|esta)-/;
  for (const { archivo, css } of hojas) {
    const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of limpio.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const cuerpo = m[2];
      for (const parte of m[1].split(",")) {
        const sel = parte.trim();
        if (!sel || sel.startsWith("@")) continue;
        const compuestos = sel.split(/\s*[\s>+~]\s*/);
        const ultimo = compuestos[compuestos.length - 1] ?? "";
        const iHover = compuestos.findIndex((c) => /:hover\b/.test(c));
        // Lo calificado por etiqueta interactiva (`button.x:hover`) ya va en un interactivo.
        const calificado = (c: string) => /^(button|a|summary|label|input|select)\b/.test(c) || /\[role=|:has\(|:not\(:disabled\)/.test(c);
        if (iHover >= 0 && /(?:^|;|\s)(transform|translate|box-shadow|border-color)\s*:/.test(cuerpo) && !/:\s*none\b/.test(cuerpo.match(/(?:transform|box-shadow)\s*:[^;]*/)?.[0] ?? "")) {
          const c = compuestos[iHover];
          const clave = clasesDelCompuesto(c).join(".");
          if (clave && !calificado(c) && !prometen.has(clave)) prometen.set(clave, `${archivo}: ${sel} (hover)`);
        }
        if (iHover < 0 && /(?:^|;|\s)cursor\s*:\s*pointer/.test(cuerpo) && !/::?(after|before)/.test(ultimo)) {
          const clave = clasesDelCompuesto(ultimo).join(".");
          if (clave && !calificado(ultimo) && !prometen.has(clave)) prometen.set(clave, `${archivo}: ${sel} (cursor)`);
        }
        if (/::?after\b/.test(ultimo) && /(?:^|;|\s)inset\s*:\s*0\b/.test(cuerpo) && /position\s*:\s*absolute/.test(cuerpo)) {
          const clase = (ultimo.match(/\.([A-Za-z][\w-]*)/g) ?? []).map((x) => x.slice(1)).find((x) => !ESTADO.test(x));
          if (clase) estiradas.add(clase);
        }
      }
    }
  }
  return { prometen, estiradas };
}

/** Las tres reglas sobre un archivo ya parseado. */
export function hallazgosDe(sf: ts.SourceFile, archivo: string, css: ClasesCss): Hallazgo[] {
  const out: Hallazgo[] = [];
  const variables = variablesDeClase(sf);
  const indice = indicePorClase(css);
  // `delegado`: el elemento declara un clic delegado (`data-clic-delegado`). No es un control (R1 no lo cuenta como
  // contenedor), pero sí tiene acción: lo que lleva dentro no promete en falso (R3).
  type Marco = { etiqueta: string; linea: number; interactivo: boolean; delegado: boolean };
  const visitar = (nodo: ts.Node, pila: Marco[]) => {
    const op = apertura(nodo);
    if (!op) {
      ts.forEachChild(nodo, (h) => visitar(h, pila));
      return;
    }
    const etiqueta = op.tagName.getText();
    const a = atributos(op);
    const l = linea(sf, op);
    const interactivo = esInteractivo(etiqueta, a);
    const ancestro = [...pila].reverse().find((m) => m.interactivo);
    // R1
    if (interactivo && ancestro && !(etiqueta === "option" && ancestro.etiqueta === "select")) {
      out.push({ regla: "R1", archivo, linea: l, detalle: `${etiqueta} dentro de ${ancestro.etiqueta}:${ancestro.linea}` });
    }
    // R2
    const minuscula = /^[a-z]/.test(etiqueta);
    if (minuscula && !NATIVOS_SIN_R2.has(etiqueta) && esClicReal(a.get("onClick")) && !a.has("data-clic-delegado")) {
      const r = rol(a);
      const conRol = Boolean(r) && !/^(presentation|none)$/.test(r ?? "");
      const esFondo = r === "presentation" || r === "none";
      const enListbox = r === "option";
      if (!esFondo && !enListbox && (!conRol || !a.has("tabIndex"))) {
        out.push({ regla: "R2", archivo, linea: l, detalle: `${etiqueta} con onClick${conRol ? "" : " sin role"}${a.has("tabIndex") ? "" : " sin tabIndex"}` });
      }
    }
    // R3
    const delegado = minuscula && a.has("data-clic-delegado");
    const conAccionArriba = pila.some((m) => m.interactivo || m.delegado);
    if (minuscula && !interactivo && !delegado && !conAccionArriba && etiqueta !== "label") {
      const clases = clasesDe(a, variables);
      const presentes = new Set(clases);
      const promesa = clases
        .flatMap((c) => indice.get(c) ?? [])
        .find((clave) => clave.split(".").every((c) => presentes.has(c)));
      const esTarjeta = clases.includes("pulso-tarjeta-accionable");
      if (promesa && !esTarjeta && !contieneEstirada(nodo, variables, css)) {
        out.push({ regla: "R3", archivo, linea: l, detalle: `.${promesa} en ${etiqueta} sin acción (${css.prometen.get(promesa)})` });
      }
    }
    const siguiente = [...pila, { etiqueta, linea: l, interactivo: esContenedorInteractivo(etiqueta, a), delegado }];
    if (ts.isJsxElement(nodo)) nodo.children.forEach((h) => visitar(h, siguiente));
    // Las expresiones de atributos (`icon={<X/>}`, `trigger={<button/>}`) no son hijos del elemento.
    op.attributes.properties.forEach((p) => visitar(p, pila));
  };
  visitar(sf, []);
  return out;
}

const indices = new WeakMap<ClasesCss, Map<string, string[]>>();

/** Las claves de promesa indexadas por cada una de sus clases, para no recorrer todas por elemento. */
function indicePorClase(css: ClasesCss): Map<string, string[]> {
  const hecho = indices.get(css);
  if (hecho) return hecho;
  const indice = new Map<string, string[]>();
  for (const clave of css.prometen.keys()) {
    const primera = clave.split(".")[0];
    indice.set(primera, [...(indice.get(primera) ?? []), clave]);
  }
  indices.set(css, indice);
  return indice;
}

function contieneEstirada(nodo: ts.Node, variables: Map<string, string[]>, css: ClasesCss): boolean {
  let hay = false;
  const buscar = (n: ts.Node) => {
    if (hay) return;
    const op = apertura(n);
    if (op) {
      const etiqueta = op.tagName.getText();
      if (etiqueta === "AccionPrincipal") { hay = true; return; }
      if (clasesDe(atributos(op), variables).some((c) => css.estiradas.has(c))) { hay = true; return; }
    }
    ts.forEachChild(n, buscar);
  };
  if (ts.isJsxElement(nodo)) nodo.children.forEach(buscar);
  return hay;
}

function hojasCss(dir: string): { archivo: string; css: string }[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : hojasCss(ruta);
    return e.name.endsWith(".css") ? [{ archivo: path.relative(SRC, ruta).split(path.sep).join("/"), css: fs.readFileSync(ruta, "utf8") }] : [];
  });
}

function conteoPorArchivo(hallazgos: Hallazgo[]): Record<Regla, Record<string, number>> {
  const c: Record<Regla, Record<string, number>> = { R1: {}, R2: {}, R3: {} };
  for (const h of hallazgos) c[h.regla][h.archivo] = (c[h.regla][h.archivo] ?? 0) + 1;
  return c;
}

const RUTA_LINEA_BASE = path.join(SRC, "components", "tarjetaAccionable.lineaBase.json");
const base = JSON.parse(fs.readFileSync(RUTA_LINEA_BASE, "utf8")) as Record<Regla, Record<string, number>>;

function parsear(codigo: string): ts.SourceFile {
  return ts.createSourceFile("caso.tsx", codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

const CSS_DE_PRUEBA = clasesDeHojas([{
  archivo: "caso.css",
  css: `
    .panel-caso { border: 1px solid; }
    @media (hover: hover) { .panel-caso:hover { box-shadow: 0 8px 22px red; border-color: blue; } }
    .tarjeta-caso:hover { transform: translateY(-1px); }
    .fila-caso { cursor: pointer; }
    button.boton-caso { cursor: pointer; }
    .abrir-caso::after { content: ""; position: absolute; inset: 0; }
  `,
}]);

describe("el contenedor entero es el botón: casos rojos vistos", () => {
  it("R1 ve un button dentro de un button y un a dentro de un role=button", () => {
    const sf = parsear(`export const X = () => (<>
      <button type="button" onClick={abrir}><span>Var</span><button type="button" onClick={limpiar}>x</button></button>
      <article role="button" tabIndex={0} onClick={elegir}><a href="https://x">origen</a></article>
      <label><input type="checkbox" /></label>
      <select><option>a</option></select>
      <PulsoButton variant="ghost" icon={<Icono />}>ok</PulsoButton>
      <svg role="img" data-clic-delegado="fondo que deselecciona" onClick={soltar}><g role="button" tabIndex={0} onClick={elegir} /></svg>
    </>);`);
    const r1 = hallazgosDe(sf, "caso.tsx", CSS_DE_PRUEBA).filter((h) => h.regla === "R1");
    expect(r1.map((h) => h.detalle)).toEqual(["button dentro de button:2", "a dentro de article:3"]);
  });

  it("R2 ve un onClick sin role ni tabIndex y respeta el clic delegado declarado", () => {
    const sf = parsear(`export const X = () => (<>
      <tr onClick={() => ir(s)}><td>a</td></tr>
      <div role="button" onClick={ir}>sin foco</div>
      <div role="button" tabIndex={0} onClick={ir}>bien</div>
      <div data-clic-delegado="la fila reenvía al interruptor" onClick={alternar}>delegado</div>
      <div onClick={(e) => e.stopPropagation()}>corta</div>
      <div role="presentation" onClick={cerrar}>fondo</div>
    </>);`);
    const r2 = hallazgosDe(sf, "caso.tsx", CSS_DE_PRUEBA).filter((h) => h.regla === "R2");
    expect(r2.map((h) => h.linea)).toEqual([2, 3]);
  });

  it("R3 ve el hover que eleva en un panel sin acción y deja pasar la tarjeta con acción estirada", () => {
    const sf = parsear(`const clases = ["panel-caso", extra].join(" ");
    export const X = () => (<>
      <section className={clases}><button type="button">dentro</button></section>
      <div className="tarjeta-caso"><h3><a className="abrir-caso" href="/x">Nombre</a></h3></div>
      <div className="tarjeta-caso"><AccionPrincipal to="/x">Nombre</AccionPrincipal></div>
      <li className="fila-caso">mano sin acción</li>
      <span className="boton-caso">calificada por etiqueta</span>
      <button className="fila-caso" type="button">es un botón</button>
    </>);`);
    const r3 = hallazgosDe(sf, "caso.tsx", CSS_DE_PRUEBA).filter((h) => h.regla === "R3");
    expect(r3.map((h) => h.linea)).toEqual([3, 6]);
  });
});

describe("el contenedor entero es el botón: árbol de src/", () => {
  it("ninguna regla suma hallazgos sobre su línea base, por archivo", { timeout: 180_000 }, () => {
    const fuentes = readSources([".tsx"]);
    // Centinela: si el barrido deja de encontrar archivos, el guard pasaría en verde sin mirar nada.
    expect(fuentes.length).toBeGreaterThan(500);
    const hojas = hojasCss(SRC);
    expect(hojas.length).toBeGreaterThan(200);
    const css = clasesDeHojas(hojas);
    // El barrido de hojas ve las promesas que motivaron el contrato; si deja de verlas, no puede quedar verde.
    expect(css.prometen.size).toBeGreaterThan(300);
    expect(css.estiradas.has("pulso-tarjeta-accionable__principal")).toBe(true);
    const hallazgos = fuentes.flatMap((f) => hallazgosDe(parseSource(f), f.relative.split(path.sep).join("/"), css));
    const actual = conteoPorArchivo(hallazgos);
    const excesos: string[] = [];
    for (const regla of ["R1", "R2", "R3"] as const) {
      for (const [archivo, n] of Object.entries(actual[regla])) {
        const tope = base[regla][archivo] ?? 0;
        if (n > tope) {
          const detalle = hallazgos.filter((h) => h.regla === regla && h.archivo === archivo).map((h) => `  ${h.linea}: ${h.detalle}`).join("\n");
          excesos.push(`${regla} ${archivo}: ${n} (línea base ${tope})\n${detalle}`);
        }
      }
    }
    if (process.env.TARJETA_ACCIONABLE_LINEA_BASE) fs.writeFileSync(process.env.TARJETA_ACCIONABLE_LINEA_BASE, JSON.stringify(actual, null, 2) + "\n");
    expect(excesos, "Usa TarjetaAccionable (components/TarjetaAccionable.tsx): una acción estirada sobre la tarjeta y las secundarias como hermanas.").toEqual([]);
    // Ratchet: la línea base no guarda conteos que ya bajaron (se baja en el mismo cambio que corrige el caso).
    const viejos: string[] = [];
    for (const regla of ["R1", "R2", "R3"] as const) {
      for (const [archivo, tope] of Object.entries(base[regla])) {
        const n = actual[regla][archivo] ?? 0;
        if (n < tope) viejos.push(`${regla} ${archivo}: ${tope} → ${n}`);
      }
    }
    expect(viejos, "Baja tarjetaAccionable.lineaBase.json a lo medido.").toEqual([]);
  });
});
