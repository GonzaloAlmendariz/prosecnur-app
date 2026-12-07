// Conexión del armador por piezas con las pestañas Restricciones y Cálculos (2026-12-03). El árbol vive aquí; la fila
// se escribe en cuanto la regla queda completa (sin huecos), y mientras falten huecos conserva la última regla válida.
// Una regla que el lector no puede abrir como piezas se edita como texto, con el editor de siempre.
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import type { BuilderNode, BuilderStructure } from "../../types";
import { borradorCampo } from "../../canvas/ficha/modeloFicha";
import { tieneComillasTipograficas } from "../../parsing/comillas";
import { formularioDe, retomable, useBorradores } from "./borradores";
import { contextoDesdeFormulario, type CatalogoOpciones } from "./contextoFormulario";
import { modelo } from "./modelo";
import type { Nodo, Restriccion } from "./tipos";
import { ArmadorPiezas } from "./ui/ArmadorPiezas";
import { CalculosContexto, type AccesoCalculos } from "./ui/PanelCalculo";
import "./editorPiezas.css";

type Comun = {
  node: BuilderNode;
  structure: BuilderStructure | null;
  catalogs: CatalogoOpciones;
  raiz?: string | null;
  /** El editor de texto de siempre, para las reglas que no se abren como piezas y para quien prefiera escribirlas. */
  editorTexto?: ReactNode;
  /**
   * La pestaña elige la forma de armar con su propio control (guiada, piezas, expresión): el editor no ofrece pasar a
   * texto y, si la regla no se abre como piezas, lo dice en vez de mostrar otro editor.
   */
  formaExterna?: boolean;
  /** Lleva a la pestaña Cálculos con ese cálculo elegido ("Abrir en Cálculos" del panel de una pieza de cálculo). */
  onAbrirCalculo?: (nombre: string) => void;
};

/**
 * La regla que tenía la fila la última vez que se miró, para guardarla con el borrador. Se actualiza en un efecto y al
 * escribir, nunca en el render: dos cambios seguidos antes de volver a pintar guardan la fila que de verdad quedó.
 */
function useFila(guardada: string) {
  const fila = useRef(guardada);
  useEffect(() => { fila.current = guardada; }, [guardada]);
  return fila;
}

/** El panel de una pieza de cálculo necesita el formulario y adónde lleva "Abrir en Cálculos". */
function useAcceso(structure: BuilderStructure | null, catalogs: CatalogoOpciones, raiz: string | null | undefined, abrir: ((nombre: string) => void) | null): AccesoCalculos | null {
  const abrirRef = useRef(abrir);
  useEffect(() => { abrirRef.current = abrir; });
  const hay = !!abrir;
  return useMemo(() => (hay ? { structure, catalogs, raiz, abrir: (n: string) => abrirRef.current?.(n) } : null), [hay, structure, catalogs, raiz]);
}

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

/** La regla o la fórmula usa algo que los bloques no representan: se edita en "Expresión XLSForm". */
function SinPiezas({ que }: { que: "regla" | "fórmula" }) {
  return (
    <p className="xfp-nota" role="status">
      {que === "regla" ? "Esta regla usa" : "Esta fórmula usa"} algo que los bloques no representan: se edita en "Expresión XLSForm".
    </p>
  );
}

function ModoTexto({ texto, onVolver, puedeVolver, children }: { texto: string; onVolver: () => void; puedeVolver: boolean; children: ReactNode }) {
  return (
    <div className="editor-piezas editor-piezas--texto">
      {children}
      <div className="editor-piezas__pie">
        {puedeVolver
          ? <button type="button" className="xfp-boton" onClick={onVolver}>Armar con bloques</button>
          : <span className="xfp-nota">{texto}</span>}
      </div>
    </div>
  );
}

export function EditorRestriccionPiezas({ node, structure, catalogs, raiz, editorTexto, formaExterna, onCampo, onAbrirCalculo }: Comun & { onCampo: (campo: string, valor: string) => void }) {
  const ctx = useMemo(() => contextoDesdeFormulario(structure, node, catalogs, "restriccion", raiz), [structure, node, catalogs, raiz]);
  const guardada = node.constraint.trim();
  const pregunta = node.name;
  const formulario = useMemo(() => formularioDe(structure, raiz), [structure, raiz]);
  const leida = useMemo(() => (guardada ? modelo.leerRestriccion(guardada, ctx) : { regla: null, cuando: null }), [guardada, ctx]);
  // Al volver de otra pestaña se retoma lo que quedó a medias, si la fila sigue con la regla de entonces.
  const [retomado] = useState(() => {
    const b = useBorradores.getState().restricciones[pregunta];
    return retomable(b, guardada, formulario) ? b.valor : null;
  });
  const [valor, setValor] = useState<Restriccion>(retomado ?? leida ?? { regla: null, cuando: null });
  const [texto, setTexto] = useState(!retomado && leida === null);
  const fila = useFila(guardada);
  // Un borrador armado sobre otra regla ya no vale: la fila cambió por fuera (deshacer el libro, el editor de texto).
  useEffect(() => {
    const s = useBorradores.getState();
    if (s.restricciones[pregunta] && !retomable(s.restricciones[pregunta], guardada, formulario)) s.descartar("constraint", pregunta);
  }, [pregunta, guardada, formulario]);
  const acceso = useAcceso(structure, catalogs, raiz, onAbrirCalculo
    ? (calculo) => { useBorradores.getState().fijarOrigen({ pregunta, calculo }); onAbrirCalculo(calculo); }
    : null);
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

  if (texto && formaExterna) return <SinPiezas que="regla" />;
  if (texto) {
    return (
      <ModoTexto texto="Esta regla no se puede abrir con bloques: se edita como texto." puedeVolver={leida !== null} onVolver={() => { useBorradores.getState().descartar("constraint", pregunta); setValor(leida ?? { regla: null, cuando: null }); setTexto(false); }}>
        {editorTexto}
      </ModoTexto>
    );
  }
  return (
    <div className="editor-piezas">
      {leida?.comillasRectificadas ? <AvisoComillas que="regla" /> : null}
      <CalculosContexto.Provider value={acceso}>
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
            const borradores = useBorradores.getState();
            if (!r.regla) {
              if (guardada) { setEscrito(""); fila.current = ""; onCampo("constraint", ""); }
              // Sin regla la fila queda vacía; un "se exige solo cuando" ya puesto se conserva como borrador.
              if (r.cuando) borradores.guardarRestriccion(pregunta, formulario, "", r);
              else borradores.descartar("constraint", pregunta);
            } else if (e.completa) {
              borradores.descartar("constraint", pregunta);
              if (e.texto !== guardada) { setEscrito(e.texto); fila.current = e.texto; onCampo("constraint", e.texto); }
            } else borradores.guardarRestriccion(pregunta, formulario, fila.current, r);
          }}
        />
      </CalculosContexto.Provider>
      <MensajeRestriccion valor={node.constraint_message ?? ""} onCambio={(v) => onCampo("constraint_message", v)} />
      <Expresion texto={escrita.texto} completa={escrita.completa} />
      {formaExterna ? null : (
        <div className="editor-piezas__pie">
          <button type="button" className="xfp-boton" onClick={() => setTexto(true)}>Editar como texto</button>
        </div>
      )}
    </div>
  );
}

/**
 * Mensaje para quien no cumple la regla. Sin sugerencias: lo escribe el analista (brújula del armador). Es un área de
 * texto que crece con el mensaje (field-sizing): en un campo de una línea un mensaje real quedaba cortado.
 */
export function MensajeRestriccion({ valor, onCambio }: { valor: string; onCambio: (v: string) => void }) {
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

export function EditorCalculoPiezas({ node, structure, catalogs, raiz, editorTexto, formaExterna, onCampo, onBorrador, enTexto, onTexto, onAbrirCalculo }: Comun & {
  onCampo: (valor: string) => void;
  /** La fórmula que se está armando, para "Probar con respuestas". */
  onBorrador: (formula: string | null) => void;
  enTexto: boolean;
  onTexto: (texto: boolean) => void;
}) {
  const ctx = useMemo(() => contextoDesdeFormulario(structure, node, catalogs, "calculo", raiz), [structure, node, catalogs, raiz]);
  const guardada = node.calculation.trim();
  const pregunta = node.name;
  const formulario = useMemo(() => formularioDe(structure, raiz), [structure, raiz]);
  const leida = useMemo<Nodo | null | undefined>(() => (guardada ? modelo.deXlsform(guardada, ctx) ?? undefined : null), [guardada, ctx]);
  const [retomado] = useState(() => {
    const b = useBorradores.getState().calculos[pregunta];
    return retomable(b, guardada, formulario) ? b : null;
  });
  const [valor, setValor] = useState<Nodo | null>(retomado ? retomado.valor : leida ?? null);
  const legible = leida !== undefined;
  const fila = useFila(guardada);
  useEffect(() => {
    const s = useBorradores.getState();
    if (s.calculos[pregunta] && !retomable(s.calculos[pregunta], guardada, formulario)) s.descartar("calculation", pregunta);
  }, [pregunta, guardada, formulario]);
  const acceso = useAcceso(structure, catalogs, raiz, onAbrirCalculo ?? null);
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

  if (formaExterna && !legible) return <SinPiezas que="fórmula" />;
  if (enTexto || !legible) {
    return (
      <ModoTexto texto="Esta fórmula no se puede abrir con bloques: se edita como texto." puedeVolver={legible} onVolver={() => { useBorradores.getState().descartar("calculation", pregunta); setValor(leida ?? null); onTexto(false); }}>
        {editorTexto}
      </ModoTexto>
    );
  }
  return (
    <div className="editor-piezas">
      {tieneComillasTipograficas(guardada) ? <AvisoComillas que="fórmula" /> : null}
      <CalculosContexto.Provider value={acceso}>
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
            const borradores = useBorradores.getState();
            if (!n) { borradores.descartar("calculation", pregunta); if (guardada) { setEscrito(""); fila.current = ""; onCampo(""); } }
            else if (e.completa) {
              borradores.descartar("calculation", pregunta);
              if (e.texto !== guardada) { setEscrito(e.texto); fila.current = e.texto; onCampo(e.texto); }
            } else borradores.guardarCalculo(pregunta, formulario, fila.current, n);
          }}
        />
      </CalculosContexto.Provider>
      <Expresion texto={escrita.texto} completa={escrita.completa} />
      {formaExterna ? null : (
        <div className="editor-piezas__pie">
          <button type="button" className="xfp-boton" onClick={() => onTexto(true)}>Editar como texto</button>
        </div>
      )}
    </div>
  );
}
