// Editor del filtro elegido, por intención (E5, 2026-10-20). Barra fija «Editando el filtro de <código> <pregunta>»,
// las cuatro formas y la configuración de la elegida. Cambiar de forma avisa que reemplaza el filtro. Escape cierra.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { conExpresion, escribirIntento, expresionCascada, formaDe, intentoCompleto, leerEmpieza, leerNoMarcado, quitarFiltro, type FormaIntento, type Intento } from "./escrituraFiltros";
import { codigosDeRespuestas } from "./cascada";
import { ConfigIntento, TarjetasIntencion, intentoInicial } from "./IntencionFiltro";
import { formasNoDisponibles } from "./candidatasFiltro";
import type { AnalisisFiltro } from "./modeloFiltros";
import type { PreguntaElegible } from "./SelectorPreguntaFiltro";
import { PulsoButton } from "../../../components/PulsoButton";

type Props = {
  analisis: AnalisisFiltro;
  workbook: XlsformEditorWorkbook;
  candidatas: readonly PreguntaElegible[];
  numericas?: readonly PreguntaElegible[];
  onGuardar: (wb: XlsformEditorWorkbook) => void;
  onCancelar: () => void;
};

/** El workbook que resulta de guardar. null si no hay nada que escribir. */
function escribir(wb: XlsformEditorWorkbook, a: AnalisisFiltro, i: Intento): XlsformEditorWorkbook | null {
  if (!intentoCompleto(i)) return null;
  // «Marcadas en otra pregunta» y «comparación numérica» se reescriben enteras; si la expresión no cambia, no hay nada que guardar.
  if (i.forma === "noMarcado" || i.forma === "empieza") {
    const antes = i.forma === "noMarcado" ? leerNoMarcado(a.expresion) : leerEmpieza(a.expresion);
    return antes === i.madre ? null : escribirIntento(wb, a.fila, a.lista, i);
  }
  if (i.forma === "marcado" || i.forma === "comparacion") {
    const nuevo = escribirIntento(wb, a.fila, a.lista, i);
    return formaDe(a) === i.forma && i.forma === "marcado" && a.cascada?.madre === i.madre ? null : nuevo;
  }
  if (i.forma !== a.tipo) return escribirIntento(wb, a.fila, a.lista, i);
  if (i.forma === "cascada" && a.cascada) {
    if (i.madre === a.cascada.madre && i.columna === a.cascada.columna) return null;
    const base = wb.choices.columns.includes(i.columna) ? wb : escribirIntento(wb, a.fila, a.lista, i);
    return conExpresion(base, a.fila, expresionCascada({ ...a.cascada, madre: i.madre, columna: i.columna }));
  }
  if (i.forma === "fijo" && a.fijo?.forma === "columna") {
    if (i.columna === a.fijo.columna && i.valor.trim() === a.fijo.valor) return null;
    return escribirIntento(wb, a.fila, a.lista, i);
  }
  if (i.forma === "expresion") return i.texto.trim() === a.expresion ? null : conExpresion(wb, a.fila, i.texto.trim());
  return null;
}

export function EditorIntencion({ analisis, workbook, candidatas, numericas, onGuardar, onCancelar }: Props) {
  const formaActual = formaDe(analisis);
  const [forma, setForma] = useState<FormaIntento>(formaActual);
  const [intentos, setIntentos] = useState<Partial<Record<FormaIntento, Intento>>>({});
  const raiz = useRef<HTMLDivElement>(null);
  const intento = intentos[forma] ?? intentoInicial(forma, analisis, analisis.pregunta, workbook.choices, analisis.lista);
  const cambia = forma !== formaActual;
  const resultado = escribir(workbook, analisis, intento);
  const mismaPorOpcion = !cambia && forma === "opcion";

  useEffect(() => {
    raiz.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();
  }, []);
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") { e.stopPropagation(); onCancelar(); }
  };

  return (
    <div ref={raiz} className="xcf-editor" role="group" aria-label={`Editando el filtro de ${analisis.pregunta}`} onKeyDown={tecla}>
      <div className="xcf-editor__barra">
        <span>Editando el filtro de</span>
        <code>{analisis.pregunta}</code>
        <strong title={analisis.etiqueta}>{analisis.etiqueta}</strong>
        <span className="xcf-esp" />
        <PulsoButton variant="danger" size="sm" onClick={() => onGuardar(quitarFiltro(workbook, analisis.fila))}>Quitar filtro</PulsoButton>
        <PulsoButton variant="secondary" size="sm" onClick={onCancelar}>Cancelar</PulsoButton>
        <PulsoButton variant="primary" size="sm" disabled={!resultado} onClick={() => resultado && onGuardar(resultado)}>Guardar</PulsoButton>
      </div>
      <div className="xcf-editor__cuerpo">
        <TarjetasIntencion valor={forma} onCambio={setForma}
          noDisponibles={formasNoDisponibles({ candidatas, numericas, lista: analisis.lista }, formaActual)} />
        {cambia ? <p className="xcf-aviso" role="status">Cambiar la forma reemplaza el filtro actual al guardar.</p> : null}
        {mismaPorOpcion
          ? <p className="xcf-nota">La condición de cada opción se edita en "Opciones que se muestran".</p>
          : <ConfigIntento intento={intento} onCambio={(i) => setIntentos((p) => ({ ...p, [i.forma]: i }))} candidatas={candidatas} numericas={numericas} choices={workbook.choices}
            listaHija={analisis.lista} codigosDe={(m) => codigosDeRespuestas(workbook, m)} />}
      </div>
    </div>
  );
}
