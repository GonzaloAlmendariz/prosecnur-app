// En qué otros cuestionarios del estudio está cada pregunta, y el ofrecimiento de llevarles un cambio de texto u opciones.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { UseToastDeck } from "../shell/ToastDeck";
import { loadForm, type ProjectScope } from "../state/persistence";
import type { XlsformEditorWorkbook } from "../types";
import { aplicarEnCopia, copiasSinElCambio, preguntasDe, vinculosDe, type Copia, type Pregunta, type Vinculo } from "./modeloCompartidas";
import { CompartidasDialog } from "./CompartidasDialog";
import { guardarCuestionario, leerCuestionario, type Cuestionario } from "./cuestionarios";
import "./compartidas.css";

type EstadoCompartida = { nombres: string[]; pendientes: Copia[]; vinculo: Vinculo; ahora: Pregunta };
type Compartidas = { de: (codigo: string) => EstadoCompartida | null; comparar: (codigo: string) => void };

const Contexto = createContext<Compartidas>({ de: () => null, comparar: () => undefined });

/** Cómo estaba cada pregunta cuando era igual en otros. Fuera del componente: abrir otro módulo no pierde el aviso. */
let proyecto = "";
const PREVIOS = new Map<string, Map<string, Vinculo>>();
function previosDe(scope: string, formId: string): Map<string, Vinculo> {
  if (scope !== proyecto) { proyecto = scope; PREVIOS.clear(); }
  if (!PREVIOS.has(formId)) PREVIOS.set(formId, new Map());
  return PREVIOS.get(formId)!;
}

const enumerar = (xs: readonly string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : xs[0] ?? "");

export function CompartidasProvider({ scope, formId, workbook, forms, conRespuestas, alGuardar, toasts, children }: {
  scope: ProjectScope;
  formId: string | null;
  workbook: XlsformEditorWorkbook;
  forms: readonly { id: string; name: string }[];
  conRespuestas: (formId: string) => boolean;
  alGuardar: () => void;
  toasts: Pick<UseToastDeck, "push">;
  children: ReactNode;
}) {
  const [hermanos, setHermanos] = useState<Map<string, Cuestionario>>(new Map());
  const [comparada, setComparada] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [descartes, setDescartes] = useState(0);
  const { push } = toasts;
  const clave = JSON.stringify(forms.filter((f) => f.id !== formId).map((f) => f.id));

  useEffect(() => {
    let vigente = true;
    setHermanos(new Map());
    setComparada(null);
    void Promise.all((JSON.parse(clave) as string[]).map(async (id) => {
      // El contenido local basta para comparar. Al aplicar se vuelve a leer el del proyecto.
      const local = loadForm(scope, id);
      const c = local ?? await leerCuestionario(scope, id).catch(() => null);
      return c ? ([[id, c]] as const) : [];
    })).then((leidos) => { if (vigente) setHermanos(new Map(leidos.flat())); });
    return () => { vigente = false; };
  }, [clave, scope]);

  const propias = useMemo(() => preguntasDe(workbook), [workbook]);
  const ajenas = useMemo(() => new Map([...hermanos].map(([id, c]) => [id, preguntasDe(c.workbook)])), [hermanos]);
  const vinculos = useMemo(() => vinculosDe(propias, ajenas), [propias, ajenas]);
  const previos = previosDe(String(scope), formId ?? "");
  useEffect(() => { for (const [codigo, v] of vinculos) previos.set(codigo, v); }, [previos, vinculos]);
  const nombreDe = useCallback((id: string) => forms.find((f) => f.id === id)?.name ?? "", [forms]);

  const de = useCallback((codigo: string): EstadoCompartida | null => {
    const ahora = propias.get(codigo);
    if (!ahora) return null;
    const pendientes = copiasSinElCambio(previos.get(codigo), ahora, ajenas);
    const vinculo = pendientes.length ? previos.get(codigo)! : vinculos.get(codigo);
    const copias = pendientes.length ? pendientes : vinculo?.copias ?? [];
    return vinculo && copias.length ? { nombres: copias.map((c) => nombreDe(c.formId)), pendientes, vinculo, ahora } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `descartes` vuelve a leer los previos, que no son estado.
  }, [ajenas, nombreDe, previos, propias, vinculos, descartes]);

  const valor = useMemo(() => ({ de, comparar: setComparada }), [de]);
  const abierta = comparada ? de(comparada) : null;

  const reponer = async (anteriores: Map<string, Cuestionario>, codigo: string, vinculo: Vinculo) => {
    try {
      for (const [id, c] of anteriores) await guardarCuestionario(scope, id, c);
      previos.set(codigo, vinculo);
      setHermanos((h) => new Map([...h, ...anteriores]));
      push({ kind: "success", title: "Cambio deshecho en los otros formularios" });
    } catch {
      push({ kind: "danger", title: "No se pudo deshacer en todos los formularios", detail: "Revisa la pregunta en cada uno." });
    }
    alGuardar();
  };

  const aplicar = async (codigo: string, { vinculo, ahora, pendientes }: EstadoCompartida, elegidos: ReadonlySet<string>) => {
    setOcupado(true);
    const anteriores = new Map<string, Cuestionario>();
    const nuevos = new Map<string, Cuestionario>();
    const fallidos: string[] = [];
    for (const copia of pendientes.filter((c) => elegidos.has(c.formId))) {
      try {
        const actual = await leerCuestionario(scope, copia.formId);
        const alla = preguntasDe(actual.workbook);
        // Entre la comparación y el botón pudo cambiar: no se reemplaza lo que ya no es lo que se mostró.
        const vigente = copiasSinElCambio({ ...vinculo, copias: [copia] }, ahora, new Map([[copia.formId, alla]])).length > 0;
        const libro = vigente ? aplicarEnCopia(actual.workbook, copia.codigo, workbook, ahora, !conRespuestas(copia.formId)) : null;
        if (!libro) throw new Error("cambió");
        const nuevo = { ...actual, workbook: libro };
        await guardarCuestionario(scope, copia.formId, nuevo);
        anteriores.set(copia.formId, actual);
        nuevos.set(copia.formId, nuevo);
      } catch {
        fallidos.push(nombreDe(copia.formId));
      }
    }
    if (!fallidos.length) previos.delete(codigo);
    setHermanos((h) => new Map([...h, ...nuevos]));
    setOcupado(false);
    setComparada(null);
    if (nuevos.size) {
      push({
        kind: "success",
        title: `Pregunta actualizada en ${enumerar([...nuevos.keys()].map(nombreDe))}`,
        action: { label: "Deshacer", onClick: () => { void reponer(anteriores, codigo, vinculo); } },
      });
      alGuardar();
    }
    if (fallidos.length) push({ kind: "danger", title: `No se cambió en ${enumerar(fallidos)}`, detail: "La pregunta cambió en ese formulario o no se pudo guardar." });
  };

  return (
    <Contexto.Provider value={valor}>
      {children}
      {comparada && abierta?.pendientes.length ? (
        <CompartidasDialog
          antes={abierta.vinculo.pregunta}
          ahora={abierta.ahora}
          copias={abierta.pendientes.map((c) => ({ ...c, nombre: nombreDe(c.formId), conRespuestas: conRespuestas(c.formId), preguntas: ajenas.get(c.formId)! }))}
          ocupado={ocupado}
          onCerrar={() => setComparada(null)}
          onDistintas={() => { previos.delete(comparada); setDescartes((n) => n + 1); setComparada(null); }}
          onAplicar={(ids) => { void aplicar(comparada, abierta, ids); }}
        />
      ) : null}
    </Contexto.Provider>
  );
}

/** Renglón de la ficha: en qué otros cuestionarios está la pregunta y si quedó distinta. */
export function PreguntaCompartida({ codigo }: { codigo: string }) {
  const { de, comparar } = useContext(Contexto);
  const estado = de(codigo);
  if (!estado) return null;
  const distinta = estado.pendientes.length > 0;
  return (
    <div className="xf-comp" role="status">
      <span>{distinta ? "Distinta en" : "También en"} {enumerar(estado.nombres)}</span>
      {distinta ? <button type="button" className="xfh-aviso__arreglar" onClick={() => comparar(codigo)}>Comparar</button> : null}
    </div>
  );
}
