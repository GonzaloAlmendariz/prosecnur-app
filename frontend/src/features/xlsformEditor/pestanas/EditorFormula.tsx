import { useEffect, useRef, type MutableRefObject } from "react";
import { ESPERA_AL_ESCRIBIR_MS, revisarFormula } from "../kit/formulaAlEscribir";

// Campo de la fórmula de un cálculo (columna `calculation`). El borrador vive en la pestaña: «Probar con respuestas»
// lo evalúa mientras se escribe y el catálogo inserta funciones en el cursor. Se aplica al escribir (decisión de
// Gonzalo, 2026-12-09, igual que Restricciones): tras una pausa, al salir del campo o con Ctrl/⌘+Enter, y solo si la
// expresión está completa. Deshacer la revierte.
export function EditorFormula({ valor, texto, onTexto, onGuardar, campoRef, nombres }: {
  valor: string;
  texto: string;
  onTexto: (texto: string) => void;
  onGuardar: (valor: string) => void;
  campoRef?: MutableRefObject<HTMLTextAreaElement | null>;
  /** Códigos del formulario: una referencia `${x}` que no existe no se aplica. */
  nombres?: ReadonlySet<string> | null;
}) {
  const revision = revisarFormula(texto, nombres);
  const pendiente = texto.trim() !== valor.trim();
  const guardarRef = useRef(onGuardar);
  guardarRef.current = onGuardar;
  const aplicar = (t: string) => {
    const limpio = t.trim();
    if (limpio !== valor.trim() && revisarFormula(limpio, nombres).ok) guardarRef.current(limpio);
  };
  // La pausa tras la última tecla (o tras insertar una función del catálogo) aplica la fórmula.
  useEffect(() => {
    if (!pendiente || !revision.ok) return undefined;
    const reloj = setTimeout(() => {
      const limpio = texto.trim();
      if (limpio !== valor.trim()) guardarRef.current(limpio);
    }, ESPERA_AL_ESCRIBIR_MS);
    return () => clearTimeout(reloj);
  }, [texto, valor, pendiente, revision.ok]);
  return (
    <div className="xfp-formula">
      <label className="xfp-formula__rot" htmlFor="xfp-formula-campo">Expresión en XLSForm</label>
      <textarea
        ref={campoRef}
        id="xfp-formula-campo"
        className="xfp-formula__campo"
        value={texto}
        rows={Math.min(6, Math.max(2, Math.ceil(texto.length / 70)))}
        spellCheck={false}
        placeholder="Por ejemplo: ${p1} + ${p2}"
        aria-invalid={!revision.ok || undefined}
        aria-describedby="xfp-formula-estado"
        onChange={(e) => onTexto(e.target.value)}
        onBlur={() => aplicar(texto)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); aplicar(texto); }
          if (e.key === "Escape" && pendiente) { e.preventDefault(); onTexto(valor); }
        }}
      />
      <p id="xfp-formula-estado" className={`xfp-formula__estado${revision.ok ? "" : " is-error"}`} role={revision.ok ? undefined : "alert"}>
        {!revision.ok
          ? <>{revision.causa} Sigue guardada la fórmula anterior.</>
          : pendiente
            ? "Se guarda al dejar de escribir."
            : "Se guarda al escribir."}
      </p>
    </div>
  );
}
