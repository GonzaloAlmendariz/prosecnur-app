// "Pegar preguntas": un camino aparte para traer un cuestionario escrito en Word. Primero el texto y después la
// revisión, con la misma lectura que el Constructor: las piezas a la izquierda y la elegida a la derecha.

import { useMemo, useRef, useState } from "react";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTextarea } from "../../../components/PulsoTextarea";
import { entradaBanco } from "../banco/modeloBanco";
import { Sello } from "../kit";
import { typeLabel } from "../parsing/parseType";
import type { TipoLeido } from "../state/lecturaEnunciado";
import { conTipoElegido, esSeleccion, faltante, reglasDe, revisar, seAgrega, type PiezaRevisada } from "./modeloPegado";
import "./pegado.css";

const TIPOS: readonly TipoLeido[] = ["text", "integer", "decimal", "range", "date", "time", "select_one", "select_multiple", "note"];
const OPCIONES_TIPO = [...TIPOS.map((t) => ({ value: t as string, label: typeLabel(t) })), { value: "seccion", label: "Sección" }];

const EJEMPLO = `1. ¿Cuántos años tiene?
2. ¿Qué canales usa? (Marque todas las que correspondan)
   Teléfono
   Página web
   Otro`;

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** La revisión empieza por la primera pieza que pide atención. */
const porAtender = (piezas: readonly PiezaRevisada[]) => piezas.find((p) => faltante(p))?.id ?? 0;

function resumenDe(p: PiezaRevisada): string {
  if (p.tipo === null) return "Sin tipo";
  if (p.tipo === "seccion") return "Sección";
  const partes = [typeLabel(p.tipo)];
  if (esSeleccion(p.tipo)) partes.push(p.opciones.length ? plural(p.opciones.length, "opción", "opciones") : p.lectura.banco ? entradaBanco(p.lectura.banco).titulo.toLowerCase() : "sin opciones");
  return partes.join(", ");
}

export function PegarPreguntasDialog({ inicial, destino, onAgregar, onCerrar }: {
  /** Texto ya pegado en el buscador de "Añadir pieza". Vacío: se empieza por el cuadro de texto. */
  inicial: string;
  destino: string;
  onAgregar: (piezas: PiezaRevisada[]) => void;
  onCerrar: () => void;
}) {
  const [texto, setTexto] = useState(inicial);
  const [piezas, setPiezas] = useState<PiezaRevisada[]>(() => (inicial.trim() ? revisar(inicial) : []));
  const [elegida, setElegida] = useState(() => porAtender(piezas));
  const lista = useRef<HTMLDivElement | null>(null);
  const revisando = piezas.length > 0;
  const actual = piezas.find((p) => p.id === elegida) ?? piezas[0] ?? null;
  const cuenta = useMemo(() => ({
    preguntas: piezas.filter((p) => seAgrega(p) && p.tipo !== "seccion").length,
    todas: piezas.filter(seAgrega).length,
    porRevisar: piezas.filter((p) => p.incluida && faltante(p)).length,
  }), [piezas]);

  const cambiar = (id: number, cambio: (p: PiezaRevisada) => PiezaRevisada) => setPiezas((prev) => prev.map((p) => (p.id === id ? cambio(p) : p)));
  const leer = () => {
    const leidas = revisar(texto);
    setPiezas(leidas);
    setElegida(porAtender(leidas));
  };
  const recorrer = (delta: number) => {
    const i = piezas.findIndex((p) => p.id === actual?.id) + delta;
    const destinoFila = piezas[i];
    if (!destinoFila) return;
    setElegida(destinoFila.id);
    lista.current?.querySelector<HTMLElement>(`[data-pieza="${destinoFila.id}"]`)?.focus();
  };

  const estado = revisando && cuenta.porRevisar > 0 ? `${cuenta.porRevisar} por revisar` : undefined;

  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto) onCerrar(); }}
      title="Pegar preguntas"
      subtitle={destino}
      size="lg"
      alto="fijo"
      flush={revisando}
      footerStatus={estado}
      cambiosSinGuardar={{
        cantidad: revisando || texto.trim() ? 1 : 0,
        guardar: () => { if (revisando) onAgregar(piezas); else leer(); },
        etiqueta: revisando ? "Agregar" : "Leer preguntas",
        puedeGuardar: revisando ? cuenta.todas > 0 : texto.trim() !== "",
      }}
      footer={revisando ? (
        <>
          <PulsoButton variant="secondary" onClick={() => setPiezas([])}>Volver al texto</PulsoButton>
          <PulsoButton variant="primary" disabled={cuenta.todas === 0} onClick={() => onAgregar(piezas)}>
            {cuenta.preguntas ? `Agregar ${plural(cuenta.preguntas, "pregunta", "preguntas")}` : "Agregar"}
          </PulsoButton>
        </>
      ) : (
        <>
          <PulsoButton variant="secondary" onClick={onCerrar}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" disabled={!texto.trim()} onClick={leer}>Leer preguntas</PulsoButton>
        </>
      )}
    >
      {!revisando ? (
        <div className="xfg-texto">
          <PulsoField label="Texto del cuestionario">
            <PulsoTextarea value={texto} onChange={(e) => setTexto(e.currentTarget.value)} placeholder={EJEMPLO} spellCheck={false} autoFocus />
          </PulsoField>
        </div>
      ) : (
        <div className="xfg">
          <div
            ref={lista}
            className="xfg__lista"
            role="listbox"
            aria-label="Piezas leídas"
            data-qa-geometry-capacity="owned"
            onKeyDown={(e) => {
              if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
              e.preventDefault();
              recorrer(e.key === "ArrowDown" ? 1 : -1);
            }}
          >
            {piezas.map((p) => {
              const falta = p.incluida ? faltante(p) : null;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  data-pieza={p.id}
                  tabIndex={p.id === actual?.id ? 0 : -1}
                  aria-selected={p.id === actual?.id}
                  className={`xfg__fila${p.id === actual?.id ? " is-on" : ""}${p.incluida ? "" : " is-fuera"}${p.tipo === "seccion" ? " is-seccion" : ""}`}
                  onClick={() => setElegida(p.id)}
                >
                  <Sello baseType={p.tipo === "seccion" ? "begin_group" : p.tipo ?? "note"} size={18} />
                  <span className="xfg__fila-txt">
                    <span className="xfg__fila-titulo">{p.lectura.enunciado || "Sin texto"}</span>
                    <span className={falta ? "xfg__fila-dato is-aviso" : "xfg__fila-dato"}>{p.incluida ? falta ?? resumenDe(p) : "No se agrega"}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {actual ? <DetallePieza key={actual.id} pieza={actual} onCambio={(c) => cambiar(actual.id, c)} /> : null}
        </div>
      )}
    </Dialog>
  );
}

function DetallePieza({ pieza: p, onCambio }: { pieza: PiezaRevisada; onCambio: (cambio: (p: PiezaRevisada) => PiezaRevisada) => void }) {
  const reglas = reglasDe(p);
  const lectura = (parte: Partial<PiezaRevisada["lectura"]>) => onCambio((q) => ({ ...q, lectura: { ...q.lectura, ...parte } }));
  return (
    <div className="xfg__detalle" data-qa-geometry-capacity="owned">
      <PulsoField label={p.tipo === "seccion" ? "Nombre de la sección" : "Pregunta"}>
        <PulsoTextarea lineas={2} value={p.lectura.enunciado} onChange={(e) => lectura({ enunciado: e.currentTarget.value })} />
      </PulsoField>
      <PulsoFieldRow geometryGroup="xlsform/pegar-preguntas">
        <PulsoField label="Tipo">
          <PulsoSelect
            value={p.tipo ?? undefined}
            invalid={p.tipo === null}
            placeholder="Elige el tipo"
            options={OPCIONES_TIPO}
            onValueChange={(v) => onCambio((q) => conTipoElegido(q, v as TipoLeido | "seccion"))}
          />
        </PulsoField>
        <PulsoField label="Código en la base">
          <PulsoInput value={p.lectura.codigo} onChange={(e) => lectura({ codigo: e.currentTarget.value.replace(/[^A-Za-z0-9_.-]/g, "_") })} />
        </PulsoField>
      </PulsoFieldRow>
      {esSeleccion(p.tipo) ? (
        <section className="xfg__bloque">
          <h4>Opciones</h4>
          {p.opciones.length ? (
            <ol className="xfg__opciones">
              {p.opciones.map((o, i) => <li key={`${o.codigo}-${i}`}><code>{o.codigo}</code><span>{o.etiqueta}</span></li>)}
            </ol>
          ) : (
            <p>{p.lectura.banco ? `${entradaBanco(p.lectura.banco).titulo}, del banco de listas` : "Se escriben después, en Listas de opciones"}</p>
          )}
        </section>
      ) : null}
      {p.instruccion ? <section className="xfg__bloque"><h4>Ayuda para quien responde</h4><p>{p.instruccion}</p></section> : null}
      {reglas.length ? (
        <section className="xfg__bloque">
          <h4>Reglas propuestas</h4>
          {reglas.map((r) => (
            <PulsoSwitch
              key={r.id}
              size="sm"
              checked={r.activa}
              label={r.texto}
              onCheckedChange={(si) => onCambio((q) => ({ ...q, apagadas: si ? q.apagadas.filter((x) => x !== r.id) : [...q.apagadas, r.id] }))}
            />
          ))}
        </section>
      ) : null}
      <section className="xfg__bloque">
        <h4>Texto pegado</h4>
        <pre className="xfg__original">{p.original}</pre>
      </section>
      <PulsoSwitch size="sm" checked={p.incluida} label="Agregar al formulario" onCheckedChange={(si) => onCambio((q) => ({ ...q, incluida: si }))} />
    </div>
  );
}
