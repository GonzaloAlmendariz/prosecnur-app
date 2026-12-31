// Código en la base (C23): se edita sobre un borrador y, antes de aplicar, dice cuántas referencias `${x}` se
// reescriben. El renombre y su propagación los hace la página (updateSurveyField con `name`).
// 2026-10-20: Aplicar y Descartar van DENTRO del campo, cuadrados de 28 px, y solo cuando el código cambió; la nota
// es una línea corta en 12 px.

import { useEffect, useId, useMemo, useState } from "react";
import { Check, Undo2 } from "../../../../vendor/lucide-react";
import type { XlsformEditorSheet } from "../../types";
import { useUsos } from "../../usos/UsosEnModulos";
import { CambioDeCodigoDialog } from "../../usos/UsosDialog";
import { contarReferencias, estadoCodigo, notaReferencias } from "./modeloFicha";

export function CampoCodigo({ valor, survey, onCambio }: { valor: string; survey: XlsformEditorSheet | null; onCambio: (v: string) => void }) {
  const id = useId();
  const idNota = `${id}-nota`;
  const [borrador, setBorrador] = useState(valor);
  useEffect(() => setBorrador(valor), [valor]);
  const referencias = useMemo(() => contarReferencias(survey, valor), [survey, valor]);
  const { limpio, cambio, puedeAplicar, problema } = estadoCodigo(borrador, valor);
  const usos = useUsos();
  const [porConfirmar, setPorConfirmar] = useState<string | null>(null);
  const enModulos = useMemo(() => usos.de([valor]), [usos, valor]);
  const aplicar = () => {
    if (!puedeAplicar || porConfirmar) return;
    if (enModulos.length) setPorConfirmar(limpio);
    else onCambio(limpio);
  };
  const descartar = () => setBorrador(valor);
  const nota = problema ?? (puedeAplicar && valor.trim() ? notaReferencias(referencias) : null);
  return (
    <div className="xfh-campo xfh-campo--codigo">
      <label htmlFor={id}>Código en la base</label>
      {/* Salir del campo con un código válido lo aplica (Deshacer lo revierte): con Tab o con un clic en "Crear lista
          nueva" el borrador quedaba sin aplicar y la lista nacía con el código viejo (Sesión 1, ejercicio 2). Pasar a
          sus botones Aplicar y Descartar no cuenta como salir; Tab no se detiene en ellos (con el teclado son Enter y Esc). */}
      <div
        className={`xfh-codigo${cambio ? " is-cambio" : ""}${problema ? " is-invalido" : ""}`}
        onBlur={(e) => {
          if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
          aplicar();
        }}
      >
        <input
          id={id}
          className="xfh-codigo__input"
          value={borrador}
          onChange={(e) => setBorrador(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); aplicar(); }
            else if (e.key === "Escape" && cambio) { e.preventDefault(); e.stopPropagation(); descartar(); }
          }}
          aria-invalid={problema ? true : undefined}
          aria-describedby={nota ? idNota : undefined}
          placeholder="ej. p1_edad"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
        {cambio ? (
          <span className="xfh-codigo__acc">
            <button type="button" className="xfh-codigo__btn is-aplicar" onClick={aplicar} disabled={!puedeAplicar} tabIndex={-1} title="Aplicar el código (Enter)" aria-label="Aplicar el código">
              <Check size={15} strokeWidth={2.4} aria-hidden="true" />
            </button>
            <button type="button" className="xfh-codigo__btn" onClick={descartar} tabIndex={-1} title="Descartar el cambio (Esc)" aria-label="Descartar el cambio de código">
              <Undo2 size={14} aria-hidden="true" />
            </button>
          </span>
        ) : null}
      </div>
      {porConfirmar ? (
        <CambioDeCodigoDialog
          de={valor}
          a={porConfirmar}
          usos={enModulos}
          onConservar={() => { setPorConfirmar(null); descartar(); }}
          onCambiar={(todos) => {
            setPorConfirmar(null);
            if (todos) usos.cambiar(valor, porConfirmar);
            onCambio(porConfirmar);
          }}
        />
      ) : null}
      {nota ? <small id={idNota} className={`xfh-codigo__nota${problema ? " is-invalido" : ""}`}>{nota}</small> : null}
    </div>
  );
}
