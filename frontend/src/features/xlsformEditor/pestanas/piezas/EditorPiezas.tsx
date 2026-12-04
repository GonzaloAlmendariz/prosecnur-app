// Conexión del armador por piezas con las pestañas Restricciones y Cálculos (2026-12-03). El árbol vive aquí; la fila
// se escribe en cuanto la regla queda completa (sin huecos), y mientras falten huecos conserva la última regla válida.
// Una regla que el lector no puede abrir como piezas se edita como texto, con el editor de siempre.
import { useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import type { BuilderNode, BuilderStructure } from "../../types";
import { borradorCampo } from "../../canvas/ficha/modeloFicha";
import { tieneComillasTipograficas } from "../../parsing/comillas";
import { contextoDesdeFormulario, type CatalogoOpciones } from "./contextoFormulario";
import { modelo } from "./modelo";
import type { Nodo, Restriccion } from "./tipos";
import { ArmadorPiezas } from "./ui/ArmadorPiezas";
import "./editorPiezas.css";

type Comun = {
  node: BuilderNode;
  structure: BuilderStructure | null;
  catalogs: CatalogoOpciones;
  raiz?: string | null;
  /** El editor de texto de siempre, para las reglas que no se abren como piezas y para quien prefiera escribirlas. */
  editorTexto: ReactNode;
};

function Expresion({ texto, completa }: { texto: string; completa: boolean }) {
  return (
    <div className="xfp-codigo-xls editor-piezas__codigo">
      <span className="xfp-codigo-xls__rot">Expresión en XLSForm</span>
      {texto ? <code>{texto}</code> : null}
      {!completa ? <span className="editor-piezas__falta">Mientras falte algo por completar, se conserva la regla anterior.</span> : null}
    </div>
  );
}

/** La regla guardada trae comillas tipográficas: el armador la abre con rectas y así la escribe al primer cambio. */
function AvisoComillas({ que }: { que: "regla" | "fórmula" }) {
  return (
    <p className="xfp-aviso" role="status">
      {que === "regla" ? "La regla guardada" : "La fórmula guardada"} tiene comillas tipográficas: al guardarla de nuevo queda con comillas rectas.
    </p>
  );
}

function ModoTexto({ texto, onVolver, puedeVolver, children }: { texto: string; onVolver: () => void; puedeVolver: boolean; children: ReactNode }) {
  return (
    <div className="editor-piezas editor-piezas--texto">
      {children}
      <div className="editor-piezas__pie">
        {puedeVolver
          ? <button type="button" className="xfp-boton" onClick={onVolver}>Armar con piezas</button>
          : <span className="xfp-nota">{texto}</span>}
      </div>
    </div>
  );
}

export function EditorRestriccionPiezas({ node, structure, catalogs, raiz, editorTexto, onCampo }: Comun & { onCampo: (campo: string, valor: string) => void }) {
  const ctx = useMemo(() => contextoDesdeFormulario(structure, node, catalogs, "restriccion", raiz), [structure, node, catalogs, raiz]);
  const guardada = node.constraint.trim();
  const leida = useMemo(() => (guardada ? modelo.leerRestriccion(guardada, ctx) : { regla: null, cuando: null }), [guardada, ctx]);
  const [valor, setValor] = useState<Restriccion>(leida ?? { regla: null, cuando: null });
  const [texto, setTexto] = useState(leida === null);
  // La fila puede cambiar por fuera del armador (deshacer o rehacer del libro, el editor de texto): si no es lo último
  // que escribió el armador, el lienzo se vuelve a leer de la fila y empieza un historial nuevo (hallazgo del
  // verificador, 2026-12-03: el lienzo mostraba una regla y la fila guardaba otra).
  // Estado, no ref: el render puede correr dos veces (StrictMode) y una ref escrita en el render se comía el cambio.
  const [escrito, setEscrito] = useState(guardada);
  const [vista, setVista] = useState(guardada);
  const [version, setVersion] = useState(0);
  if (vista !== guardada) {
    setVista(guardada);
    if (guardada !== escrito) {
      setEscrito(guardada);
      setValor(leida ?? { regla: null, cuando: null });
      if (!texto && leida === null) setTexto(true);
      setVersion((v) => v + 1);
    }
  }
  const escrita = modelo.escribirRestriccion(valor, ctx);

  if (texto) {
    return (
      <ModoTexto texto="Esta regla no se puede abrir como piezas: se edita como texto." puedeVolver={leida !== null} onVolver={() => { setValor(leida ?? { regla: null, cuando: null }); setTexto(false); }}>
        {editorTexto}
      </ModoTexto>
    );
  }
  return (
    <div className="editor-piezas">
      {leida?.comillasRectificadas ? <AvisoComillas que="regla" /> : null}
      <ArmadorPiezas
        key={version}
        modelo={modelo}
        ctx={ctx}
        modo="restriccion"
        titulo="Armar la regla"
        valor={valor}
        onCambio={(r) => {
          setValor(r);
          const e = modelo.escribirRestriccion(r, ctx);
          if (!r.regla) { if (guardada) { setEscrito(""); onCampo("constraint", ""); } }
          else if (e.completa && e.texto !== guardada) { setEscrito(e.texto); onCampo("constraint", e.texto); }
        }}
      />
      <MensajeRestriccion valor={node.constraint_message ?? ""} onCambio={(v) => onCampo("constraint_message", v)} />
      <Expresion texto={escrita.texto} completa={escrita.completa} />
      <div className="editor-piezas__pie">
        <button type="button" className="xfp-boton" onClick={() => setTexto(true)}>Editar como texto</button>
      </div>
    </div>
  );
}

/**
 * Mensaje para quien no cumple la regla. Sin sugerencias: lo escribe el analista (brújula del armador). Es un área de
 * texto que crece con el mensaje (field-sizing): en un campo de una línea un mensaje real quedaba cortado.
 */
function MensajeRestriccion({ valor, onCambio }: { valor: string; onCambio: (v: string) => void }) {
  const [borrador, enviar] = useReducer(borradorCampo, { texto: valor, enFoco: false });
  useEffect(() => enviar({ tipo: "valor", valor }), [valor]);
  return (
    <label className="editor-piezas__mensaje">
      <span>Mensaje si no se cumple</span>
      <textarea
        rows={1}
        value={borrador.texto}
        onFocus={() => enviar({ tipo: "foco" })}
        onChange={(e) => { enviar({ tipo: "tecleo", texto: e.target.value }); onCambio(e.target.value); }}
        onBlur={() => {
          const limpio = borrador.texto.trim();
          enviar({ tipo: "tecleo", texto: limpio });
          enviar({ tipo: "desenfoque" });
          if (limpio !== valor) onCambio(limpio);
        }}
      />
    </label>
  );
}

export function EditorCalculoPiezas({ node, structure, catalogs, raiz, editorTexto, onCampo, onBorrador, enTexto, onTexto }: Comun & {
  onCampo: (valor: string) => void;
  /** La fórmula que se está armando, para "Probar con respuestas". */
  onBorrador: (formula: string | null) => void;
  enTexto: boolean;
  onTexto: (texto: boolean) => void;
}) {
  const ctx = useMemo(() => contextoDesdeFormulario(structure, node, catalogs, "calculo", raiz), [structure, node, catalogs, raiz]);
  const guardada = node.calculation.trim();
  const leida = useMemo<Nodo | null | undefined>(() => (guardada ? modelo.deXlsform(guardada, ctx) ?? undefined : null), [guardada, ctx]);
  const [valor, setValor] = useState<Nodo | null>(leida ?? null);
  const legible = leida !== undefined;
  // Igual que en Restricciones: una fórmula que cambia por fuera del armador se vuelve a leer de la fila.
  const [escrito, setEscrito] = useState(guardada);
  const [vista, setVista] = useState(guardada);
  const [version, setVersion] = useState(0);
  if (vista !== guardada) {
    setVista(guardada);
    if (guardada !== escrito) {
      setEscrito(guardada);
      setValor(leida ?? null);
      setVersion((v) => v + 1);
    }
  }
  const escrita = modelo.aXlsform(valor, ctx);

  if (enTexto || !legible) {
    return (
      <ModoTexto texto="Esta fórmula no se puede abrir como piezas: se edita como texto." puedeVolver={legible} onVolver={() => { setValor(leida ?? null); onTexto(false); }}>
        {editorTexto}
      </ModoTexto>
    );
  }
  return (
    <div className="editor-piezas">
      {tieneComillasTipograficas(guardada) ? <AvisoComillas que="fórmula" /> : null}
      <ArmadorPiezas
        key={version}
        modelo={modelo}
        ctx={ctx}
        modo="calculo"
        titulo="Armar el cálculo"
        valor={valor}
        onCambio={(n) => {
          setValor(n);
          const e = modelo.aXlsform(n, ctx);
          onBorrador(e.completa && e.texto ? e.texto : null);
          if (!n) { if (guardada) { setEscrito(""); onCampo(""); } }
          else if (e.completa && e.texto !== guardada) { setEscrito(e.texto); onCampo(e.texto); }
        }}
      />
      <Expresion texto={escrita.texto} completa={escrita.completa} />
      <div className="editor-piezas__pie">
        <button type="button" className="xfp-boton" onClick={() => onTexto(true)}>Editar como texto</button>
      </div>
    </div>
  );
}
