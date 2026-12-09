// Fórmulas que se aplican al escribir (decisión de Gonzalo, 2026-12-09): la expresión de una restricción y la de un
// cálculo se guardan en la fila mientras se escribe, sin botón "Guardar" ni "Aplicar". Una expresión a medio escribir
// no se aplica: se queda en el campo con la causa a la vista, y la fila conserva la última que sí estaba completa.
// Deshacer del editor revierte lo aplicado, como cualquier otro cambio de la ficha.

import { useCallback, useEffect, useRef, useState } from "react";

/** Espera tras la última tecla antes de aplicar: una entrada de Deshacer por pausa, no una por letra. */
export const ESPERA_AL_ESCRIBIR_MS = 700;

export type RevisionFormula = { ok: true } | { ok: false; causa: string };

const OPERADOR_FINAL = /(?:[+\-*=<>!,(]|\b(?:and|or|div|mod))\s*$/;
const OPERADOR_INICIAL = /^\s*(?:[*=<>,)]|\b(?:and|or|div|mod)\b)/;

/**
 * Revisa lo que se puede saber sin evaluar: comillas y paréntesis cerrados, referencias `${x}` completas y que
 * existan, y que no empiece ni termine en un operador. Es deliberadamente permisiva con lo demás: una expresión que
 * Kobo acepta no debe quedarse sin aplicar porque el lector de la app no la entienda.
 */
export function revisarFormula(texto: string, nombres?: ReadonlySet<string> | null): RevisionFormula {
  const t = texto.trim();
  if (!t) return { ok: true };
  const pila: string[] = [];
  let comilla: string | null = null;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (comilla) {
      if (c === comilla) comilla = null;
      continue;
    }
    if (c === "'" || c === '"') comilla = c;
    else if (c === "(" || c === "[") pila.push(c);
    else if (c === ")" || c === "]") {
      const abre = pila.pop();
      if ((c === ")" && abre !== "(") || (c === "]" && abre !== "[")) {
        return { ok: false, causa: c === ")" ? "Sobra un paréntesis de cierre." : "Sobra un corchete de cierre." };
      }
    }
  }
  if (comilla) return { ok: false, causa: "Falta cerrar unas comillas." };
  if (pila.length) {
    const falta = pila.filter((p) => p === "(").length;
    return {
      ok: false,
      causa: falta
        ? `Falta${falta === 1 ? "" : "n"} ${falta === 1 ? "un paréntesis" : `${falta} paréntesis`} de cierre.`
        : "Falta un corchete de cierre.",
    };
  }
  const sinTextos = t.replace(/'[^']*'|"[^"]*"/g, "''");
  if (/\$\{(?![^}]*\})/.test(sinTextos)) return { ok: false, causa: "Una referencia ${...} no está cerrada." };
  if (OPERADOR_FINAL.test(sinTextos)) return { ok: false, causa: "Termina en un operador: falta lo que va después." };
  if (OPERADOR_INICIAL.test(sinTextos)) return { ok: false, causa: "Empieza con un operador: falta lo que va antes." };
  if (nombres) {
    for (const m of sinTextos.matchAll(/\$\{([^}]*)\}/g)) {
      const nombre = (m[1] ?? "").trim();
      if (!nombre) return { ok: false, causa: "Hay una referencia vacía ${}." };
      if (!nombres.has(nombre)) return { ok: false, causa: `No hay ninguna pregunta con el código ${nombre}.` };
    }
  }
  return { ok: true };
}

/**
 * Borrador de una fórmula que se aplica sola. `texto` es lo que se ve en el campo; `aplicar` se llama con la expresión
 * limpia tras la pausa, al salir del campo o con Ctrl/⌘+Enter, y solo si está completa. Si la fila cambia por fuera
 * (Deshacer, otra pestaña) el campo la toma, salvo que se esté escribiendo en él.
 */
export function useFormulaAlEscribir({ guardada, aplicar, nombres, espera = ESPERA_AL_ESCRIBIR_MS }: {
  guardada: string;
  aplicar: (valor: string) => void;
  nombres?: ReadonlySet<string> | null;
  espera?: number;
}) {
  const [texto, setTexto] = useState(guardada);
  const enFoco = useRef(false);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aplicarRef = useRef(aplicar);
  aplicarRef.current = aplicar;
  const guardadaRef = useRef(guardada);
  guardadaRef.current = guardada;

  useEffect(() => {
    if (!enFoco.current) setTexto(guardada);
  }, [guardada]);
  useEffect(() => () => { if (reloj.current) clearTimeout(reloj.current); }, []);

  const revision = revisarFormula(texto, nombres);

  const aplicarAhora = useCallback((valor: string) => {
    if (reloj.current) { clearTimeout(reloj.current); reloj.current = null; }
    const limpio = valor.trim();
    if (!revisarFormula(limpio, nombres).ok) return;
    if (limpio !== guardadaRef.current.trim()) aplicarRef.current(limpio);
  }, [nombres]);

  const escribir = useCallback((valor: string) => {
    setTexto(valor);
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => aplicarAhora(valor), espera);
  }, [aplicarAhora, espera]);

  return {
    texto,
    revision,
    /** Lo escrito todavía no está en la fila (la pausa no terminó o la expresión está incompleta). */
    pendiente: texto.trim() !== guardada.trim(),
    escribir,
    aplicarAhora: () => aplicarAhora(texto),
    alEnfocar: () => { enFoco.current = true; },
    alSalir: () => { enFoco.current = false; aplicarAhora(texto); },
    /** Vuelve el campo a lo que tiene la fila (Escape). */
    restaurar: () => { if (reloj.current) clearTimeout(reloj.current); setTexto(guardadaRef.current); },
  };
}

/** Códigos de todas las filas del formulario, para avisar de una referencia `${x}` que no existe. */
export function nombresDelFormulario(structure: { byRow: Map<number, { name: string }> } | null | undefined): ReadonlySet<string> | null {
  if (!structure) return null;
  const nombres = new Set<string>();
  for (const n of structure.byRow.values()) if (n.name) nombres.add(n.name);
  return nombres;
}
