// Telefónica › Material › Guion de llamada: lo que el operador dice en cada llamada, paso por paso, y cómo responde
// a las objeciones frecuentes. A la izquierda se edita; a la derecha, la vista del operador con un caso de ejemplo
// (los campos con su valor) y el catálogo de estados con el que registra el resultado. "Imprimir" saca el guion en A4
// para la sala de operadores; la ficha por operador se imprime desde Salida a campo › Entrega al equipo.
//
// Guardado explícito con la revisión leída (409 si otra pestaña guardó antes). Sin guion guardado, la campaña lee el
// guion de partida y lo dice.
//
// Contrato de Superficie: la pestaña es el grupo `material-campo/telefonica/material/guion` (intrinsic); el editor y
// la vista del operador son sus miembros. Mientras se lee, CargaDeBloque detiene el QA (C3); el scroll es del panel
// de la sección (C4).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ConfigTelefonica } from "../../../../api/materialTelefonica";
import { apiRevisionTelefonica, type CasoRevisado } from "../../../../api/materialTelefonicaCasos";
import {
  apiGuardarGuionTelefonico,
  apiGuionTelefonico,
  GUION_ESTUDIO_MAX,
  GUION_OBJECION_MAX,
  GUION_OBJECIONES_MAX,
  GUION_PASOS_MAX,
  GUION_TEXTO_MAX,
  GUION_TITULO_MAX,
  type GuionTelefonico,
  type ObjecionDelGuion,
  type PasoDelGuion,
} from "../../../../api/materialTelefonicaGuion";
import { mensajeDeError } from "../../../../components/errorPresentation";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PulsoTextarea } from "../../../../components/PulsoTextarea";
import { SaveStatusIndicator, type SaveState } from "../../../../components/SaveStatusIndicator";
import { fechaConHora } from "../../../../lib/formatoFecha";
import { ArrowDown, ArrowUp, MessageSquare, Plus, Printer, RotateCcw, ScrollText, X } from "../../../../vendor/lucide-react";
import { ImpresionDelGuion } from "../../impreso/ImpresionDelGuion";
import {
  estudioEnLaLlamada,
  idNuevo,
  insertarCampo,
  mismoGuion,
  mover,
  problemasDelGuion,
  rellenosPendientes,
  resumenDeLectura,
  type BorradorDelGuion,
} from "./modeloGuion";
import { VistaDelOperador } from "./VistaDelOperador";
import "./guion.css";

type Props = {
  campaignId: string;
  config: ConfigTelefonica;
  /** Nombre del estudio para {{Estudio}}; vacío si la Ficha no lo declara. */
  estudio: string;
  onListo?: (listo: boolean) => void;
};

function mensaje(e: unknown, porDefecto: string): string {
  return mensajeDeError(e, porDefecto);
}

export function GuionDeLlamada({ campaignId, config, estudio, onListo }: Props) {
  const [guion, setGuion] = useState<GuionTelefonico | null>(null);
  const [borrador, setBorrador] = useState<BorradorDelGuion>({ pasos: [], objeciones: [] });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [recienGuardado, setRecienGuardado] = useState(false);
  const [activo, setActivo] = useState<string | null>(null);
  const [imprimiendo, setImprimiendo] = useState(false);
  // Un caso de la base para la vista del operador; sin casos, la vista usa un nombre de ejemplo.
  const [caso, setCaso] = useState<CasoRevisado | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    apiRevisionTelefonica(campaignId, ctl.signal).then((r) => setCaso(r.ejemplo)).catch(() => undefined);
    return () => ctl.abort();
  }, [campaignId]);
  const textos = useRef(new Map<string, HTMLTextAreaElement>());

  const adoptar = useCallback((g: GuionTelefonico) => {
    setGuion(g);
    setActivo((a) => (a && g.pasos.some((p) => p.id === a) ? a : g.pasos[0]?.id ?? null));
    setBorrador({ pasos: g.pasos, objeciones: g.objeciones, estudio: g.estudio });
  }, []);

  const leer = useCallback(async () => {
    try {
      adoptar(await apiGuionTelefonico(campaignId));
      setError("");
    } catch (e: unknown) {
      setError(mensaje(e, "No se pudo leer el guion."));
    }
  }, [adoptar, campaignId]);

  useEffect(() => { void leer(); }, [leer]);
  useEffect(() => { onListo?.(guion !== null || Boolean(error)); }, [error, guion, onListo]);

  const campos = guion?.campos ?? ["Nombre", "Operador", "Estudio"];
  const problemas = useMemo(() => problemasDelGuion(borrador, campos), [borrador, campos]);
  const sucio = guion ? !mismoGuion(borrador, { pasos: guion.pasos, objeciones: guion.objeciones, estudio: guion.estudio }) : false;
  const estado: SaveState = guardando ? "saving" : error && guion ? "error" : sucio ? "dirty" : recienGuardado ? "saved" : "idle";

  // El borrador vigente al volver la respuesta: lo escrito mientras el guardado viajaba no se pierde.
  const borradorVigente = useRef(borrador);
  borradorVigente.current = borrador;

  const guardar = useCallback(async (restaurar = false) => {
    if (!guion) return;
    const enviado = borrador;
    setGuardando(true);
    setError("");
    try {
      const g = await apiGuardarGuionTelefonico(campaignId, restaurar ? { restaurar: true } : enviado, guion.revision);
      if (!restaurar && !mismoGuion(borradorVigente.current, enviado)) {
        // Se siguió editando durante el guardado: se toma la revisión nueva y se conserva lo escrito después.
        setGuion(g);
        setRecienGuardado(false);
        return;
      }
      adoptar(g);
      setRecienGuardado(true);
    } catch (e: unknown) {
      setError(mensaje(e, "No se pudo guardar el guion."));
    } finally {
      setGuardando(false);
    }
  }, [adoptar, borrador, campaignId, guion]);

  const cambiarPaso = (id: string, cambio: Partial<PasoDelGuion>) => {
    setRecienGuardado(false);
    setBorrador((b) => ({ ...b, pasos: b.pasos.map((p) => (p.id === id ? { ...p, ...cambio } : p)) }));
  };
  const cambiarObjecion = (id: string, cambio: Partial<ObjecionDelGuion>) => {
    setRecienGuardado(false);
    setBorrador((b) => ({ ...b, objeciones: b.objeciones.map((o) => (o.id === id ? { ...o, ...cambio } : o)) }));
  };
  const usados = [...borrador.pasos.map((p) => p.id), ...borrador.objeciones.map((o) => o.id)];
  const agregarPaso = () => {
    const id = idNuevo("paso", usados);
    setRecienGuardado(false);
    setBorrador((b) => ({ ...b, pasos: [...b.pasos, { id, titulo: "", texto: "" }] }));
    setActivo(id);
  };
  const agregarObjecion = () => {
    setRecienGuardado(false);
    setBorrador((b) => ({ ...b, objeciones: [...b.objeciones, { id: idNuevo("objecion", usados), objecion: "", respuesta: "" }] }));
  };
  const insertar = (paso: PasoDelGuion, campo: string) => {
    const el = textos.current.get(paso.id);
    const inicio = el?.selectionStart ?? paso.texto.length;
    const fin = el?.selectionEnd ?? paso.texto.length;
    const r = insertarCampo(paso.texto, campo, inicio, fin);
    cambiarPaso(paso.id, { texto: r.texto });
    window.requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(r.cursor, r.cursor);
    });
  };

  if (!guion) {
    return (
      <Panel data-qa-geometry-member title={<><ScrollText size={16} aria-hidden /> Guion de llamada</>}>
        {error ? <p className="rec-terr-error" role="alert">{error}</p> : <CargaDeBloque label="Leyendo el guion" />}
      </Panel>
    );
  }

  const rellenos = rellenosPendientes(borrador);
  const faltaCompletar = rellenos.length ? `Falta completar ${rellenos.join(", ")} antes de imprimir.` : "";

  return (
    <div className="rec-guion">
      <div className="rec-guion-barra" data-qa-geometry-member>
        <div className="rec-guion-barra-estado">
          <SaveStatusIndicator state={estado} variant="badge" />
          <span className="rec-guion-barra-nota">
            {guion.propio
              ? `Guardado el ${fechaConHora(guion.actualizado_en)}`
              : "Guion de partida: ajústalo al estudio y guárdalo"}
          </span>
        </div>
        <div className="rec-guion-barra-acciones">
          {guion.propio ? (
            <PulsoButton variant="ghost" size="sm" onClick={() => { void guardar(true); }} disabled={guardando}>
              <RotateCcw size={14} aria-hidden /> Volver al de partida
            </PulsoButton>
          ) : null}
          <PulsoButton
            variant="secondary"
            size="sm"
            onClick={() => setImprimiendo(true)}
            disabled={problemas.length > 0 || rellenos.length > 0}
            title={faltaCompletar || undefined}
          >
            <Printer size={14} aria-hidden /> Imprimir guion
          </PulsoButton>
          <PulsoButton variant="primary" size="sm" onClick={() => { void guardar(); }} disabled={!sucio || guardando || problemas.length > 0}>
            Guardar
          </PulsoButton>
        </div>
      </div>
      {error ? <p className="rec-terr-error rec-guion-error" role="alert">{error}</p> : null}
      {faltaCompletar ? (
        <p className="rec-guion-aviso" role="status">
          {faltaCompletar} Son los datos del estudio que el guion de partida deja entre corchetes.
        </p>
      ) : null}
      {/* También sin cambios: un campo deja de existir si su estrato sale de la campaña. */}
      {problemas.length ? (
        <p className="rec-guion-aviso" role="status">{problemas[0]}{problemas.length > 1 ? ` (y ${problemas.length - 1} más)` : ""}</p>
      ) : null}

      <div className="rec-guion-cuerpo">
        <div className="rec-guion-editor">
          <Panel
            data-qa-geometry-member
            title={<><ScrollText size={16} aria-hidden /> Pasos de la llamada</>}
            actions={(
              <PulsoButton variant="secondary" size="sm" onClick={agregarPaso} disabled={borrador.pasos.length >= GUION_PASOS_MAX}>
                <Plus size={14} aria-hidden /> Agregar paso
              </PulsoButton>
            )}
          >
            <p className="rec-guion-resumen">{resumenDeLectura(borrador)}</p>
            <label className="rec-guion-estudio">
              <span className="rec-guion-rotulo">Nombre del estudio en la llamada</span>
              <PulsoInput
                size="sm"
                value={borrador.estudio ?? ""}
                maxLength={GUION_ESTUDIO_MAX}
                placeholder={estudio || "Nombre con que se menciona el estudio"}
                onChange={(e) => { const v = e.target.value; setRecienGuardado(false); setBorrador((b) => ({ ...b, estudio: v })); }}
              />
            </label>
            <ol className="rec-guion-pasos">
              {borrador.pasos.map((p, i) => (
                <li
                  key={p.id}
                  className={`rec-guion-paso${activo === p.id ? " is-activo" : ""}`}
                  onFocusCapture={() => setActivo(p.id)}
                >
                  <span className="rec-guion-num" aria-hidden>{i + 1}</span>
                  <div className="rec-guion-paso-cuerpo">
                    <PulsoInput
                      aria-label={`Título del paso ${i + 1}`}
                      placeholder="Título del paso"
                      value={p.titulo}
                      maxLength={GUION_TITULO_MAX}
                      onChange={(e) => cambiarPaso(p.id, { titulo: e.target.value })}
                      className="rec-guion-titulo"
                    />
                    <PulsoTextarea
                      ref={(el) => { if (el) textos.current.set(p.id, el); else textos.current.delete(p.id); }}
                      aria-label={`Texto del paso ${i + 1}`}
                      placeholder="Lo que dice el operador"
                      value={p.texto}
                      maxLength={GUION_TEXTO_MAX}
                      lineas={2}
                      lineasMaximas={8}
                      onChange={(e) => cambiarPaso(p.id, { texto: e.target.value })}
                    />
                    {activo === p.id ? <div className="rec-guion-campos" role="group" aria-label={`Insertar un campo en el paso ${i + 1}`}>
                      <span className="rec-guion-campos-rotulo">Insertar</span>
                      {campos.map((c) => (
                        <button key={c} type="button" className="rec-guion-campo-boton" onClick={() => insertar(p, c)}>
                          {c}
                        </button>
                      ))}
                      <span className="rec-guion-indicacion">
                        <PulsoSwitch size="sm" label="Indicación, no se lee" checked={Boolean(p.indicacion)} onCheckedChange={(v) => cambiarPaso(p.id, { indicacion: v })} />
                      </span>
                    </div> : null}
                  </div>
                  <div className="rec-guion-paso-acciones">
                    <PulsoButton variant="icon" size="sm" aria-label={`Subir el paso ${i + 1}`} disabled={i === 0}
                      onClick={() => { setRecienGuardado(false); setBorrador((b) => ({ ...b, pasos: mover(b.pasos, i, i - 1) })); }}>
                      <ArrowUp size={14} aria-hidden />
                    </PulsoButton>
                    <PulsoButton variant="icon" size="sm" aria-label={`Bajar el paso ${i + 1}`} disabled={i === borrador.pasos.length - 1}
                      onClick={() => { setRecienGuardado(false); setBorrador((b) => ({ ...b, pasos: mover(b.pasos, i, i + 1) })); }}>
                      <ArrowDown size={14} aria-hidden />
                    </PulsoButton>
                    <PulsoButton variant="icon" size="sm" intent="remove" aria-label={`Quitar el paso ${i + 1}`} disabled={borrador.pasos.length === 1}
                      onClick={() => { setRecienGuardado(false); setBorrador((b) => ({ ...b, pasos: b.pasos.filter((x) => x.id !== p.id) })); }}>
                      <X size={14} aria-hidden />
                    </PulsoButton>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel
            data-qa-geometry-member
            title={<><MessageSquare size={16} aria-hidden /> Objeciones frecuentes</>}
            actions={(
              <PulsoButton variant="secondary" size="sm" onClick={agregarObjecion} disabled={borrador.objeciones.length >= GUION_OBJECIONES_MAX}>
                <Plus size={14} aria-hidden /> Agregar objeción
              </PulsoButton>
            )}
          >
            {borrador.objeciones.length ? (
              <ul className="rec-guion-objeciones">
                {borrador.objeciones.map((o, i) => (
                  <li key={o.id} className="rec-guion-objecion">
                    <label className="rec-guion-objecion-si">
                      <span className="rec-guion-rotulo">Si la persona dice</span>
                      <PulsoInput
                        value={o.objecion}
                        maxLength={GUION_OBJECION_MAX}
                        placeholder="No tengo tiempo"
                        onChange={(e) => cambiarObjecion(o.id, { objecion: e.target.value })}
                      />
                    </label>
                    <label className="rec-guion-objecion-resp">
                      <span className="rec-guion-rotulo">El operador responde</span>
                      <PulsoTextarea
                        value={o.respuesta}
                        maxLength={GUION_TEXTO_MAX}
                        lineas={2}
                        lineasMaximas={6}
                        onChange={(e) => cambiarObjecion(o.id, { respuesta: e.target.value })}
                      />
                    </label>
                    <PulsoButton variant="icon" size="sm" intent="remove" aria-label={`Quitar la objeción ${i + 1}`}
                      onClick={() => { setRecienGuardado(false); setBorrador((b) => ({ ...b, objeciones: b.objeciones.filter((x) => x.id !== o.id) })); }}>
                      <X size={14} aria-hidden />
                    </PulsoButton>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rec-guion-vacio">Sin objeciones preparadas. Agrega las que más se repiten para que todos respondan igual.</p>
            )}
          </Panel>
        </div>

        <VistaDelOperador
          borrador={borrador}
          config={config}
          estudio={estudioEnLaLlamada(borrador, estudio)}
          caso={caso}
          activo={activo}
          onElegirPaso={(id) => {
            setActivo(id);
            textos.current.get(id)?.focus();
          }}
        />
      </div>

      {imprimiendo ? (
        <ImpresionDelGuion
          campana={guion.campana}
          estudio={estudio}
          borrador={borrador}
          config={config}
          alTerminar={() => setImprimiendo(false)}
        />
      ) : null}
    </div>
  );
}
