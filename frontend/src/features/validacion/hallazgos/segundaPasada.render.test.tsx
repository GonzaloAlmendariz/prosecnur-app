// @vitest-environment happy-dom
// Segunda pasada de Procesamiento, paquete Hallazgos (V-01 a V-06): el motivo
// en el pie junto a "Guardar", la cifra de cada tratamiento, el avance de la
// cola, el paso por la cola con la mesa angosta, la tabla de casos por páginas
// y la superficie única sin hallazgo que abrir.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import type { CatalogoCompleto } from "../../../api/validacionCatalogo";
import { emptyEditorForm, type EditorForm } from "../limpieza/modeloLimpieza";
import { Cola } from "./Cola";
import { Decision } from "./Decision";
import { AuditoriaEnCurso, EstadoDeLaMesa } from "./EstadosDeHallazgos";
import { NavegadorDeCola } from "./NavegadorDeCola";
import { opcionesDeTratamiento, type ElementoDeCola, type FilaDeCaso } from "./modeloHallazgos";
import { TablaDeCasos } from "./vistas/TablaDeCasos";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const opciones = opcionesDeTratamiento({ vista: "rango", etiquetaPregunta: "Edad", prevista: null, seleccionMultiple: false, fueraDeLista: false, especial: null });

function pintarDecision(form: EditorForm, causaNoGuardar: string | null, onForm: (f: EditorForm) => void = () => undefined) {
  act(() => root.render(
    <Decision
      opciones={opciones}
      elegida={opciones[0].clave}
      onElegir={() => undefined}
      tituloOpciones="Tratamiento"
      alcance={{ titulo: "Sobre qué casos", todos: "Los 3", marcados: "Los marcados", todosElegido: true, bloqueado: true, onCambiar: () => undefined, linea: "" }}
      form={form}
      setForm={(f) => onForm(typeof f === "function" ? f(form) : f)}
      variables={["edad"]}
      etiquetas={{ edad: "Edad" }}
      choiceOptions={[]}
      numerica
      avisos={{ decidida: null, noAplicable: null, casosNuevos: null, yaNoMarca: null }}
      efecto={{ texto: "casos quedan revisados.", cifra: 3 }}
      efectoOcupado={false}
      causaNoGuardar={causaNoGuardar}
      guardando={false}
      onGuardar={() => undefined}
      onOmitir={() => undefined}
      hayOtro
      decisionLista={null}
      onIncluirCasosNuevos={() => undefined}
      onEliminar={() => undefined}
      decisiones={[]}
      decisionAbierta={null}
      onAbrirDecision={() => undefined}
      frecuentes={["Encuesta interrumpida", "Queda como dato perdido"]}
    />,
  ));
}

describe("el motivo de la decisión va en el pie, junto a Guardar (V-03)", () => {
  test("el campo vive en el pie y no en el cuerpo, con su rótulo y la causa que lo pide", () => {
    pintarDecision(emptyEditorForm(), "Escribe el motivo para guardar la decisión.");
    const pie = host.querySelector(".pulso-panel-de-mesa-pie");
    const campo = pie?.querySelector<HTMLTextAreaElement>("textarea.pulso-hz-motivo");
    expect(campo).not.toBeNull();
    expect(host.querySelector(".pulso-panel-de-mesa-cuerpo textarea")).toBeNull();
    expect(pie?.querySelector(`label[for="${campo?.id}"]`)?.textContent).toBe("Motivo");
    const causa = document.getElementById(campo?.getAttribute("aria-describedby") ?? "");
    expect(causa?.textContent).toBe("Escribe el motivo para guardar la decisión.");
    // El campo va antes que los botones: se escribe y se guarda sin desplazarse.
    const guardar = [...(pie?.querySelectorAll("button") ?? [])].find((b) => b.textContent?.startsWith("Guardar"));
    expect(campo && guardar ? campo.compareDocumentPosition(guardar) & Node.DOCUMENT_POSITION_FOLLOWING : 0).toBeTruthy();
  });

  test("un motivo frecuente se escribe en el campo vacío", () => {
    let recibido: EditorForm | null = null;
    pintarDecision(emptyEditorForm(), "Escribe el motivo para guardar la decisión.", (f) => { recibido = f; });
    const boton = [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === "Frecuentes");
    act(() => boton?.click());
    const opcion = [...document.querySelectorAll<HTMLButtonElement>(".pulso-hz-frecuente")].find((b) => b.textContent === "Encuesta interrumpida");
    act(() => opcion?.click());
    expect((recibido as EditorForm | null)?.rationale).toBe("Encuesta interrumpida");
  });

  test("cada tratamiento lleva su cifra de teclado y los atajos se ven desde la cabecera", () => {
    pintarDecision({ ...emptyEditorForm(), rationale: "Revisado" }, null);
    const radios = [...host.querySelectorAll<HTMLButtonElement>(".pulso-hz-opcion")];
    expect(radios.map((r) => r.getAttribute("aria-keyshortcuts"))).toEqual(radios.map((_r, i) => String(i + 1)));
    expect(host.querySelector('button[aria-label="Atajos de la mesa"]')).not.toBeNull();
  });
});

describe("los tratamientos a la vista en la Decisión (H7 de la QA)", () => {
  test("el tratamiento va antes que 'Sobre qué casos'", () => {
    pintarDecision(emptyEditorForm(), "Escribe el motivo para guardar la decisión.");
    const titulos = [...host.querySelectorAll(".pulso-hz-decision h5")].map((h) => h.textContent);
    expect(titulos.slice(0, 2)).toEqual(["Tratamiento", "Sobre qué casos"]);
  });

  test("una opción no elegida lleva su descripción en el título emergente", () => {
    pintarDecision({ ...emptyEditorForm(), rationale: "Revisado" }, null);
    const radios = [...host.querySelectorAll<HTMLButtonElement>(".pulso-hz-opcion")];
    expect(radios.length).toBeGreaterThan(1);
    expect(radios[1].title).toContain(opciones[1].detalle);
  });
});

function elemento(id: string, pendiente: boolean): ElementoDeCola {
  return {
    id, nombre: id, narrativa: {} as ElementoDeCola["narrativa"], n: 10, unidad: "casos", clase: "inconsistencia",
    origen: "Regla propia", pendiente, decision: null, conBorrador: false, nFicha: 0, decididoHoy: !pendiente,
    tratamiento: pendiente ? null : "Se dejó como está", noAplicable: false, nCasosNuevos: 0, coincidentes: [],
  };
}

describe("la cola y su paso (V-01 y V-04)", () => {
  test("la cola dice el avance de la revisión con su barra", () => {
    const elementos = [elemento("a", false), elemento("b", true), elemento("c", true), elemento("d", true)];
    act(() => root.render(
      <Cola elementos={elementos} elegido="b" pestana="por-decidir" onPestana={() => undefined} clase={null}
        onClase={() => undefined} onElegir={() => undefined} sinCasos={null} onVerReglas={() => undefined} ocupada={false} />,
    ));
    expect(host.querySelector(".pulso-hz-avance-texto")?.textContent).toBe("1 de 4 decididos25 %");
    const barra = host.querySelector('[role="progressbar"]');
    expect(barra?.getAttribute("aria-valuenow")).toBe("1");
    expect(barra?.getAttribute("aria-valuemax")).toBe("4");
  });

  test("el paso por la cola abre el cajón y deshabilita la flecha del borde", () => {
    let alternado = 0;
    act(() => root.render(
      <NavegadorDeCola idCola="cola" abierta={false} onAlternar={() => { alternado += 1; }} porDecidir={219} onSiguiente={() => undefined} />,
    ));
    const cola = host.querySelector<HTMLButtonElement>('button[aria-controls="cola"]');
    expect(cola?.getAttribute("aria-expanded")).toBe("false");
    act(() => cola?.click());
    expect(alternado).toBe(1);
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Hallazgo anterior"]')?.disabled).toBe(true);
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Hallazgo siguiente"]')?.getAttribute("aria-keyshortcuts")).toBe("J");
  });
});

describe("la tabla de casos por páginas (V-02)", () => {
  const filas: FilaDeCaso[] = Array.from({ length: 120 }, (_, i) => ({
    id: `principal::idx::${i + 1}`, clave: `k${i + 1}`, valores: { p3: "15" }, contexto: null, esperado: null,
  }));

  test("dibuja 50 filas, dice el tramo y pasa a la página siguiente", () => {
    act(() => root.render(
      <TablaDeCasos columnas={[{ clave: "p3", rotulo: "P3", tipo: "falla", numerica: true }]} filas={filas} marcados={new Set()}
        onMarcar={() => undefined} onMarcarTodos={() => undefined} onAbrirCaso={() => undefined} tono="inconsistencia" marcable />,
    ));
    const filasDibujadas = () => host.querySelectorAll('.pulso-hz-tabla--casos [role="row"]:not(.pulso-hz-tabla-cabecera)');
    expect(filasDibujadas()).toHaveLength(50);
    expect(host.querySelector(".pulso-hz-paginas-tramo")?.textContent).toBe("Casos 1 a 50 de 120");
    const siguientes = [...host.querySelectorAll<HTMLButtonElement>(".pulso-hz-paginas button")].find((b) => b.textContent === "Siguientes");
    act(() => siguientes?.click());
    expect(host.querySelector(".pulso-hz-paginas-tramo")?.textContent).toBe("Casos 51 a 100 de 120");
    expect(filasDibujadas()[0].getAttribute("aria-rowindex")).toBe("52");
    // "Marcar los 120" sigue cubriendo todos los casos, no solo la página.
    expect([...host.querySelectorAll("button")].some((b) => b.textContent === "Marcar los 120")).toBe(true);
  });
});

const catalogo: CatalogoCompleto = {
  plan_construido: true, auditada_en: null, n_total: 3, n_activas: 3, n_sin_evaluar: 2,
  por_origen: { formulario: 3, operativo: 0, propia: 0 },
  familias: [{ origen: "formulario", familia: "obligatoria", nombre: "Obligatoria", n: 3, n_activas: 3, n_sin_evaluar: 0 }],
  reglas: [], avisos: [],
};

describe("la mesa sin hallazgo que abrir es una sola superficie (V-06)", () => {
  test("antes de auditar: una banda con su única acción y las reglas por familia debajo", () => {
    act(() => root.render(
      <EstadoDeLaMesa icono={null} titulo="La base no se ha auditado" descripcion="La cola de hallazgos aparece al auditar."
        accion={<button type="button">Auditar</button>} catalogo={catalogo} auditada={false} onVerReglas={() => undefined} />,
    ));
    expect(host.querySelectorAll(".pulso-panel-de-mesa")).toHaveLength(1);
    expect(host.querySelector(".pulso-hz-banda h3")?.textContent).toBe("La base no se ha auditado");
    expect([...host.querySelectorAll("button")].filter((b) => b.textContent === "Auditar")).toHaveLength(1);
    expect(host.querySelector('[role="table"]')?.getAttribute("aria-label")).toBe("Reglas por auditar");
  });

  test("auditando: el avance queda en la misma banda, con una sola señal y Cancelar", () => {
    act(() => root.render(
      <EstadoDeLaMesa icono={null} titulo="La base no se ha auditado" descripcion="" catalogo={catalogo} auditada={false} onVerReglas={() => undefined}
        auditoria={{ linea: "Revisando 3 reglas sobre los casos de la base.", detalle: "Empezó hace 4 s.", porcentaje: null, onCancelar: () => undefined }} />,
    ));
    const banda = host.querySelector(".pulso-hz-banda");
    expect(banda?.querySelector("h3")?.textContent).toBe("Auditando la base");
    expect(banda?.querySelector("p")?.textContent).toBe("Revisando 3 reglas sobre los casos de la base. Empezó hace 4 s.");
    expect(banda?.querySelectorAll('[role="progressbar"]')).toHaveLength(1);
    expect([...(banda?.querySelectorAll("button") ?? [])].map((b) => b.textContent)).toEqual(["Cancelar"]);
  });

  test("sin hallazgos: las reglas sin aplicar llevan a Reglas con su cuenta", () => {
    let fueron = 0;
    act(() => root.render(
      <EstadoDeLaMesa icono={null} titulo="Ninguna regla encontró casos" descripcion="" catalogo={catalogo} auditada aplicadas={1}
        onVerReglas={() => undefined} onVerSinEvaluar={() => { fueron += 1; }} />,
    ));
    expect(host.querySelector(".pulso-hz-nota--tabla")?.textContent).toContain("La última auditoría aplicó 1 de las 3 reglas del plan.");
    const enlace = [...host.querySelectorAll("button")].find((b) => b.textContent === "Ver las 2 reglas sin evaluar");
    act(() => enlace?.click());
    expect(fueron).toBe(1);
  });

  test("la auditoría sobre un resultado anterior va en la cabecera, con su porcentaje", () => {
    act(() => root.render(
      <AuditoriaEnCurso linea="Revisando 3 reglas sobre 10 casos." detalle={null} porcentaje={34} onCancelar={() => undefined} nota="Abajo sigue el resultado anterior, solo para leer." />,
    ));
    const estado = host.querySelector('[role="status"]');
    expect(estado?.textContent).toContain("Auditando la base");
    expect(estado?.textContent).toContain("34 %");
    expect(estado?.getAttribute("title")).toContain("solo para leer");
  });
});
