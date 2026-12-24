import { paraBuscar } from "../../../../../lib/busqueda";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useModalPropio } from "../../../../../components/salidaDeModal";
import { Loader2, Plus, X } from "../../../../../vendor/lucide-react";
import {
  apiSupervisionNuevaRonda,
  apiSupervisionPreviaRonda,
  type MarcadoDeSupervision,
  type PreviaDeRonda,
  type RondaDeSupervisionApi,
  type SupervisadoEnRonda,
} from "../../../../../api/monitoreoTelefonico";
import type { MonitoreoState } from "../../../../../api/client";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { useDialogoDeRonda } from "./useDialogoDeRonda";
import "../insumos/insumosTelefonico.css";
import "./supervision.css";
import { lineaDeMotivos, mensajeDeError, type CasoDeLaBase } from "./rondasModel";
import { formatoConteo } from "../../../../../lib/formatoNumero";

function n(valor: number) {
  return formatoConteo(valor);
}

/**
 * Diálogo «Nueva ronda»: cuántas efectivas nuevas hay desde la última ronda,
 * el porcentaje (30 % por defecto) y la vista previa del motor: cuántos casos
 * entran por sospecha y cuántos al azar, con el reparto del azar por operador.
 * Los casos agregados a mano entran como marcados.
 */
export function DialogoNuevaRonda({
  numero,
  base,
  nuevas,
  porcentajeInicial,
  onCerrar,
  onHecha,
  publico,
}: {
  /** Multiactor: el público del que sale la ronda (su Actor). */
  publico?: string;
  /** Número que tendrá la ronda. */
  numero: number;
  base: readonly CasoDeLaBase[];
  /** Efectivas nuevas desde la última ronda, según el motor. */
  nuevas: number | null;
  porcentajeInicial: number;
  onCerrar: () => void;
  onHecha: (rondas: RondaDeSupervisionApi[], state: MonitoreoState | null, marcados: MarcadoDeSupervision[], supervisados: SupervisadoEnRonda[]) => void;
}) {
  const [porcentaje, setPorcentaje] = useState(porcentajeInicial);
  const [busqueda, setBusqueda] = useState("");
  const [agregados, setAgregados] = useState<string[]>([]);
  const [envio, setEnvio] = useState<{ guardando: boolean; error: string }>({ guardando: false, error: "" });
  const [vista, setVista] = useState<{ cargando: boolean; previa: PreviaDeRonda | null; error: string }>({ cargando: true, previa: null, error: "" });

  const disponibles = useMemo(() => base.filter((caso) => caso.ronda == null), [base]);
  const porcentajeValido = porcentaje >= 1 && porcentaje <= 100;
  const claveAgregados = agregados.join("|");
  // La vista previa la calcula el motor con la misma selección que guardará.
  useEffect(() => {
    if (!porcentajeValido) return undefined;
    const control = new AbortController();
    setVista((actual) => ({ ...actual, cargando: true, error: "" }));
    const espera = setTimeout(() => {
      apiSupervisionPreviaRonda({ porcentaje, agregados: claveAgregados ? claveAgregados.split("|") : [], publico }, { signal: control.signal })
        .then((previa) => setVista({ cargando: false, previa, error: "" }))
        .catch((error: unknown) => {
          if (!control.signal.aborted) setVista({ cargando: false, previa: null, error: mensajeDeError(error) });
        });
    }, 350);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [porcentaje, porcentajeValido, claveAgregados, publico]);
  const previa = vista.previa;
  const encontrados = useMemo(() => {
    const termino = paraBuscar(busqueda);
    if (!termino) return [];
    return base.filter((caso) => [caso.codigo, caso.progres, caso.enumerador].some((valor) => paraBuscar(valor).includes(termino))).slice(0, 12);
  }, [base, busqueda]);

  const generar = async () => {
    setEnvio({ guardando: true, error: "" });
    try {
      const resultado = await apiSupervisionNuevaRonda({ porcentaje, agregados, publico });
      onHecha(resultado.rondas, resultado.state, resultado.marcados, resultado.supervisados);
    } catch (error) {
      setEnvio({ guardando: false, error: mensajeDeError(error) });
    }
  };

  const raiz = useDialogoDeRonda<HTMLElement>(onCerrar);
  // Nace del control que lo abrió y sale con animación, como el diálogo del kit (W13).
  const modal = useModalPropio<HTMLDivElement, HTMLElement>();
  const refPanel = useCallback((nodo: HTMLElement | null) => {
    raiz.current = nodo;
    modal.panel.current = nodo;
  }, [raiz, modal.panel]);

  return createPortal((
    <div ref={modal.raiz} data-modal-propio="fondo" className="mon-sup-dialogo-fondo" onMouseDown={(event) => { if (event.target === event.currentTarget) onCerrar(); }}>
      <section ref={refPanel} data-modal-propio="panel" tabIndex={-1} className="mon-sup-dialogo" role="dialog" aria-modal="true" aria-labelledby="mon-sup-nueva-titulo">
        <header>
          <h2 id="mon-sup-nueva-titulo">Nueva ronda: Ronda {n(numero)}{publico ? `, ${publico}` : ""}</h2>
          <button type="button" className="mon-sup-cerrar" aria-label="Cerrar" onClick={onCerrar}><X size={16} /></button>
        </header>
        <div className="mon-sup-dialogo-cuerpo">
          <p className="mon-sup-dialogo-dato">
            <strong className="is-num">{n(previa?.universo ?? nuevas ?? disponibles.length)}</strong> efectivas nuevas{publico ? ` de ${publico}` : ""} desde la última ronda.
          </p>
          <label className="mon-sup-porcentaje">
            <span>Porcentaje a supervisar</span>
            <input
              type="number"
              min={1}
              max={100}
              value={porcentaje}
              onChange={(event) => setPorcentaje(Number(event.currentTarget.value) || 0)}
            />
            <em>%</em>
          </label>
          <p className="mon-sup-dialogo-dato" aria-live="polite" aria-busy={vista.cargando}>
            {vista.cargando && !previa ? (
              <span className="mon-sup-pendiente"><Loader2 size={13} className="pulso-spin" /> Calculando la ronda</span>
            ) : previa ? (
              <>
                Salen <strong className="is-num">{n(previa.casos)}</strong> {previa.casos === 1 ? "caso" : "casos"}:{" "}
                <span className="mon-sup-motivos-linea">{lineaDeMotivos(previa.porMotivo)}</span>
                {previa.tamano > 0 && previa.casos - previa.porMotivo.aleatorio > previa.tamano
                  ? `; los sospechosos superan los ${n(previa.tamano)} casos del ${n(previa.porcentaje)} % y entran todos`
                  : ""}.
              </>
            ) : null}
          </p>
          {vista.error ? <NotaDelModo tono="error" estado>{vista.error}</NotaDelModo> : null}
          {(previa?.avisos ?? []).map((aviso) => <NotaDelModo key={aviso} tono="aviso">{aviso}</NotaDelModo>)}
          <ul className="mon-sup-dialogo-reparto" aria-label="Al azar por operador">
            {(previa?.reparto ?? []).map((fila) => (
              <li key={fila.enumerador}>
                <span>{fila.enumerador}{fila.minimo ? <em className="mon-sup-minimo">mínimo</em> : null}</span>
                <span className="is-num" title="Efectivas nuevas del operador que no son sospechosas">{n(fila.efectivas)} sin sospecha</span>
                <strong className="is-num">{n(fila.casos)}</strong>
              </li>
            ))}
          </ul>
          <label className="mon-sup-buscar">
            <span>Agregar casos a mano</span>
            <input value={busqueda} onChange={(event) => setBusqueda(event.currentTarget.value)} placeholder="Buscar por código, proGres u operador" />
          </label>
          {encontrados.length ? (
            <ul className="mon-sup-dialogo-encontrados">
              {encontrados.map((caso) => {
                const elegido = agregados.includes(caso.codigo);
                return (
                  <li key={caso.codigo}>
                    <span><b>{caso.codigo}</b>{caso.progres ? `, ${caso.progres}` : ""}, {caso.enumerador}</span>
                    {caso.ronda != null ? (
                      <em>ya salió en la Ronda {n(caso.ronda)}</em>
                    ) : (
                      <button type="button" className="mon-insumos-boton" disabled={elegido} onClick={() => setAgregados((actual) => [...actual, caso.codigo])}>
                        <Plus size={13} /> {elegido ? "Agregado" : "Agregar"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {agregados.length ? (
            <p className="mon-sup-dialogo-dato">
              Agregados: {agregados.join(", ")}{" "}
              <button type="button" className="mon-sup-enlace" onClick={() => setAgregados([])}>quitar</button>
            </p>
          ) : null}
          {envio.error ? <NotaDelModo tono="error" estado>{envio.error}</NotaDelModo> : null}
        </div>
        <footer>
          <button type="button" className="mon-insumos-boton" onClick={onCerrar}>Cancelar</button>
          <button
            type="button"
            className="mon-insumos-boton is-primario"
            disabled={envio.guardando || !porcentajeValido}
            onClick={() => { void generar(); }}
          >
            {envio.guardando ? <Loader2 size={14} className="pulso-spin" /> : null}
            <span>{envio.guardando ? "Generando…" : `Generar la Ronda ${n(numero)}`}</span>
          </button>
        </footer>
      </section>
    </div>
  ), document.body);
}
