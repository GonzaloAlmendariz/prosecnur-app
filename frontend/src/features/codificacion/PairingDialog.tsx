import { useEffect, useMemo, useRef, useState } from "react";
import { contarCambios } from "../../lib/contarCambios";
import { sinMarcadores } from "./sugerenciasModulo";
import { apiCodifColumnas, PreguntaAbierta } from "../../api/client";
import { Dialog } from "../../components/Dialog";
import { PulsoButton } from "../../components/PulsoButton";
import { Link2 } from "../../vendor/lucide-react";

export type PairingResult = {
  child_col: string;
  modo_so?: "padre" | "hijo";
  dummy_col?: string;
};

type Props = {
  pregunta: PreguntaAbierta;
  preselectedChild?: string;
  onConfirm: (r: PairingResult) => void;
  onCancel: () => void;
};

export function PairingDialog({ pregunta, preselectedChild, onConfirm, onCancel }: Props) {
  const [childCol, setChildCol] = useState<string>(() => {
    if (preselectedChild) return preselectedChild;
    const pj = pregunta.pareja;
    if (pj && typeof pj === "object" && "child_col" in pj && pj.child_col) return pj.child_col;
    if (pregunta.candidatos_texto && pregunta.candidatos_texto.length > 0) return pregunta.candidatos_texto[0].col;
    return "";
  });
  const [modoSo, setModoSo] = useState<"padre" | "hijo">(() => {
    if (pregunta.modo_so === "padre" || pregunta.modo_so === "hijo") return pregunta.modo_so;
    return "padre";
  });
  const [dummyCol, setDummyCol] = useState<string>(() => {
    const pj = pregunta.pareja;
    if (pj && typeof pj === "object" && "dummy_col" in pj && pj.dummy_col) return pj.dummy_col;
    return "";
  });
  const [inicial] = useState({ childCol, modoSo, dummyCol });
  const [columnas, setColumnas] = useState<string[]>([]);
  const [showAllCols, setShowAllCols] = useState(() => {
    if (!preselectedChild) return false;
    const candsCols = (pregunta.candidatos_texto ?? []).map((c) => c.col);
    return !candsCols.includes(preselectedChild);
  });

  // El foco vuelve a quien abrió el diálogo ("Emparejar con" o "Cambiar texto"); se toma al montar.
  const [retorno] = useState(() => ({
    current: typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement
      : null,
  }));
  // Al abrir, el foco va al primer control con el que se elige, no a la X. En el cuadro siguiente, porque abierto
  // desde el lateral el foco que se pide antes lo retiene el lateral.
  const cuerpo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => {
      cuerpo.current?.querySelector<HTMLInputElement>("input:checked, input")?.focus();
    });
    return () => cancelAnimationFrame(cuadro);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const r = await apiCodifColumnas();
        setColumnas(r.columnas);
      } catch {
        // sin la lista completa se ofrecen solo las columnas sugeridas
      }
    })();
  }, []);

  const candidatosCols = useMemo(
    () => (pregunta.candidatos_texto ?? []).map((c) => c.col),
    [pregunta.candidatos_texto]
  );

  // Dummy candidates para SM: columnas con patrón "<parent>/<N>" o similar
  const dummyCandidates = useMemo(() => {
    if (pregunta.tipo !== "select_multiple") return [];
    const rx = new RegExp(`^${escapeRegex(pregunta.parent)}[/_.]\\d+$`);
    return columnas.filter((c) => rx.test(c));
  }, [columnas, pregunta]);

  const isSO = pregunta.tipo === "select_one";
  const isSM = pregunta.tipo === "select_multiple";

  function onConfirmClick() {
    if (!childCol) return;
    const result: PairingResult = { child_col: childCol };
    if (isSO) result.modo_so = modoSo;
    if (isSM && dummyCol) result.dummy_col = dummyCol;
    onConfirm(result);
  }

  const esActualizar = Boolean(pregunta.pareja && typeof pregunta.pareja === "object" && "child_col" in pregunta.pareja);

  // El Dialog del kit (A10): se apila sobre el lateral de la ventana angosta, con su cabecera, Escape y foco de
  // vuelta, sin capa ni z-index propios.
  return (
    <Dialog
      open
      onOpenChange={(open) => { if (!open) onCancel(); }}
      title="Emparejar pregunta"
      subtitle={(
        <>
          <code style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", color: "var(--pulso-primary)" }}>{pregunta.parent}</code> {sinMarcadores(pregunta.parent_label)}
        </>
      )}
      icon={<Link2 size={18} />}
      size="sm"
      cambiosSinGuardar={{
        cantidad: contarCambios(inicial, { childCol, modoSo, dummyCol }),
        guardar: onConfirmClick,
        etiqueta: esActualizar ? "Actualizar" : "Confirmar",
        puedeGuardar: Boolean(childCol),
      }}
      returnFocusTo={retorno}
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={onCancel}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" disabled={!childCol} onClick={onConfirmClick}>
            {esActualizar ? "Actualizar" : "Confirmar emparejamiento"}
          </PulsoButton>
        </>
      )}
    >
        <div ref={cuerpo}>
        {/* Paso 1: columna hija */}
        <div style={{ marginBottom: 16 }}>
          <div className="pulso-section-eyebrow" style={{ marginBottom: 6 }}>Columna del texto abierto</div>

          {candidatosCols.length > 0 && !showAllCols && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {pregunta.candidatos_texto.slice(0, 5).map((c) => (
                <label key={c.col} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", border: `1px solid ${childCol === c.col ? "var(--pulso-primary)" : "var(--pulso-border)"}`, borderRadius: 6, cursor: "pointer", background: childCol === c.col ? "var(--pulso-primary-soft)" : "var(--pulso-surface)" }}>
                  <input
                    type="radio"
                    checked={childCol === c.col}
                    onChange={() => setChildCol(c.col)}
                  />
                  <code style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", fontSize: "var(--pulso-type-subtitle-size)", fontWeight: 600 }}>{c.col}</code>
                  <div style={{ flex: 1 }} />
                  <ConfLabel conf={c.confianza} />
                </label>
              ))}
              <button
                type="button"
                onClick={() => setShowAllCols(true)}
                style={{ fontSize: "var(--pulso-type-caption-size)", padding: "4px 8px", marginTop: 4, alignSelf: "flex-start" }}
              >
                Buscar en todas las columnas
              </button>
            </div>
          )}

          {(candidatosCols.length === 0 || showAllCols) && (
            <div>
              <input
                list="all-cols"
                value={childCol}
                onChange={(e) => setChildCol(e.target.value)}
                placeholder="Nombre de la columna"
                style={{ width: "100%", fontSize: "var(--pulso-type-body-size)", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", padding: "6px 10px" }}
              />
              <datalist id="all-cols">
                {columnas.map((c) => <option key={c} value={c} />)}
              </datalist>
              {showAllCols && candidatosCols.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllCols(false)}
                  style={{ fontSize: "var(--pulso-type-caption-size)", padding: "4px 8px", marginTop: 6 }}
                >
                  Volver a las columnas sugeridas
                </button>
              )}
            </div>
          )}
        </div>

        {/* Opción única: pregunta a codificar */}
        {isSO && childCol && (
          <div style={{ marginBottom: 16 }}>
            <div className="pulso-section-eyebrow" style={{ marginBottom: 6 }}>Pregunta a codificar</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <ModoOption
                value="padre"
                current={modoSo}
                onChange={setModoSo}
                title="Codificar pregunta original"
                description={`${pregunta.parent} conserva sus opciones originales y suma las categorías creadas desde "${childCol}". Lo que no se puede categorizar queda en "Otros".`}
              />
              <ModoOption
                value="hijo"
                current={modoSo}
                onChange={setModoSo}
                title="Codificar texto aparte"
                description={`Los textos de "${childCol}" se codifican por separado, con sus propias categorías. ${pregunta.parent} no cambia.`}
              />
            </div>
          </div>
        )}

        {/* Opción múltiple: no tiene modo padre/hijo, solo la columna de la opción "Otros" */}
        {isSM && childCol && (
          <div style={{ marginBottom: 16 }}>
            <div className="pulso-section-eyebrow" style={{ marginBottom: 6 }}>Opción "Otros, especifique"</div>
            <div style={{ fontSize: "var(--pulso-type-body-size)", color: "var(--pulso-text-soft)", marginBottom: 10, lineHeight: 1.5 }}>
              Solo se codifican los registros que marcaron esta opción de {pregunta.parent}.
            </div>
            <input
              list="dummy-cols"
              value={dummyCol}
              onChange={(e) => setDummyCol(e.target.value)}
              placeholder={`Por ejemplo, ${pregunta.parent}/99`}
              style={{ width: "100%", fontSize: "var(--pulso-type-body-size)", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", padding: "6px 10px" }}
            />
            <datalist id="dummy-cols">
              {dummyCandidates.map((c) => <option key={c} value={c} />)}
              {columnas.map((c) => <option key={c + "-all"} value={c} />)}
            </datalist>
            {dummyCandidates.length > 0 && (
              <div style={{ fontSize: "var(--pulso-type-micro-size)", color: "var(--pulso-text-soft)", marginTop: 4 }}>
                Sugeridas: {dummyCandidates.slice(0, 4).join(", ")}
              </div>
            )}
          </div>
        )}

        </div>
    </Dialog>
  );
}

function ModoOption({ value, current, onChange, title, description }: { value: "padre" | "hijo"; current: "padre" | "hijo"; onChange: (v: "padre" | "hijo") => void; title: string; description: string }) {
  const active = current === value;
  return (
    <label
      style={{
        display: "flex", gap: 10, padding: 10,
        border: `1px solid ${active ? "var(--pulso-primary)" : "var(--pulso-border)"}`,
        borderRadius: 6,
        background: active ? "var(--pulso-primary-soft)" : "var(--pulso-surface)",
        cursor: "pointer",
        alignItems: "flex-start",
      }}
    >
      <input type="radio" checked={active} onChange={() => onChange(value)} style={{ marginTop: 3 }} />
      <div>
        <div style={{ fontWeight: 600, fontSize: "var(--pulso-type-subtitle-size)", color: active ? "var(--pulso-primary)" : "var(--pulso-text)" }}>{title}</div>
        <div style={{ fontSize: "var(--pulso-type-body-size)", color: "var(--pulso-text-soft)", marginTop: 2, lineHeight: 1.4 }}>{description}</div>
      </div>
    </label>
  );
}

function ConfLabel({ conf }: { conf: number }) {
  if (conf >= 1.0) return <span style={{ fontSize: "var(--pulso-type-micro-size)", fontWeight: 700, color: "var(--pulso-success-fg)" }}>Coincidencia fuerte</span>;
  if (conf >= 0.6) return <span style={{ fontSize: "var(--pulso-type-micro-size)", fontWeight: 700, color: "var(--pulso-warn-fg)" }}>Prefijo</span>;
  return <span style={{ fontSize: "var(--pulso-type-micro-size)", fontWeight: 600, color: "var(--pulso-status-empty)" }}>Misma sección</span>;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
