import { paraBuscar } from "../../../../../lib/busqueda";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { RadioDeTarjeta } from "../../../../../components/RadioDeTarjeta";
import { useModalPropio } from "../../../../../components/salidaDeModal";
import { Check, Loader2, Plus, X } from "../../../../../vendor/lucide-react";
import { rangoDeFechas } from "../../../../../lib/formatoFecha";
import { esDelPublico } from "./supervisionPorPublico";
import {
  apiSupervisionCortesDeMaterial,
  apiSupervisionNuevaRonda,
  apiSupervisionPreviaRonda,
  type CorteDeMaterial,
  type CorteElegido,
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
import { lineaDeMotivos, mensajeDeError, notaDeMarcadosConSospecha, type CasoDeLaBase } from "./rondasModel";
import { formatoConteo } from "../../../../../lib/formatoNumero";

function n(valor: number) {
  return formatoConteo(valor);
}

/** La fecha de la encuesta en AAAA-MM-DD, leída como el motor (`.monitoreo_supervision_fechas`: ISO o dd/mm/aaaa). */
export function diaDeLaEncuesta(fecha: string): string | null {
  const texto = fecha.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto;
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  return dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : null;
}

/** ¿La encuesta cae en el corte? Sin fecha legible, el motor la deja fuera del corte, así que aquí también. */
function dentroDelCorte(fecha: string, corte: CorteDeMaterial | null) {
  if (!corte) return true;
  const dia = diaDeLaEncuesta(fecha);
  return dia != null && dia >= corte.desde && dia <= corte.hasta;
}

const claveDelCorte = (corte: CorteElegido | null) => (corte ? `${corte.campana}|${corte.id}` : "");

/** Un paso del diálogo, numerado, con su título y lo que se decide en él. */
function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <section className="mon-sup-paso" aria-label={titulo}>
      <span className="mon-sup-paso-numero" aria-hidden>{numero}</span>
      <div className="mon-sup-paso-cuerpo">
        <h3>{titulo}</h3>
        {children}
      </div>
    </section>
  );
}

/**
 * Diálogo "Nueva ronda", en cuatro pasos a la vista:
 * 1. Encuestas: todas las efectivas nuevas o las de un corte de Material (unos días de encuestas).
 * 2. Entran siempre: los sospechosos (cortas, sin envío) y los marcados.
 * 3. Al azar: el porcentaje de cada operador, con su reparto.
 * 4. Elegidos a mano: cualquier efectiva disponible, que entra como marcada.
 * La vista previa la calcula el motor con la misma selección que guardará.
 */
export function DialogoNuevaRonda({
  numero,
  base,
  nuevas,
  porcentajeInicial,
  onCerrar,
  onHecha,
  publico,
  publicoId,
  corteInicial = null,
}: {
  /** Multiactor: el público del que sale la ronda (su Actor). */
  publico?: string;
  /** Multiactor: el id del público, con el que Material ata cada campaña telefónica. */
  publicoId?: string;
  /** Número que tendrá la ronda. */
  numero: number;
  base: readonly CasoDeLaBase[];
  /** Efectivas nuevas desde la última ronda, según el motor. */
  nuevas: number | null;
  porcentajeInicial: number;
  /** El corte que pidió Material al abrir el diálogo ("Elegir los casos" de un corte). */
  corteInicial?: CorteElegido | null;
  onCerrar: () => void;
  onHecha: (rondas: RondaDeSupervisionApi[], state: MonitoreoState | null, marcados: MarcadoDeSupervision[], supervisados: SupervisadoEnRonda[]) => void;
}) {
  const [porcentaje, setPorcentaje] = useState(porcentajeInicial);
  const [busqueda, setBusqueda] = useState("");
  const [agregados, setAgregados] = useState<string[]>([]);
  const [envio, setEnvio] = useState<{ guardando: boolean; error: string }>({ guardando: false, error: "" });
  const [vista, setVista] = useState<{ cargando: boolean; previa: PreviaDeRonda | null; error: string }>({ cargando: true, previa: null, error: "" });
  // null mientras se leen: con un corte pedido, no se genera nada hasta saber si existe.
  const [cortes, setCortes] = useState<CorteDeMaterial[] | null>(null);
  const [claveCorte, setClaveCorte] = useState(claveDelCorte(corteInicial));
  // El usuario eligió las encuestas a mano: el corte que pidió la dirección ya no manda.
  const [encuestasElegidas, setEncuestasElegidas] = useState(false);
  const elegirEncuestas = (clave: string) => { setEncuestasElegidas(true); setClaveCorte(clave); };

  // Los cortes de Material; sin ellos (o si no se pueden leer) la ronda sale de todas las efectivas nuevas.
  useEffect(() => {
    const control = new AbortController();
    Promise.resolve()
      .then(() => apiSupervisionCortesDeMaterial({ signal: control.signal }))
      .then((lista) => { if (!control.signal.aborted) setCortes(Array.isArray(lista) ? lista : []); })
      .catch(() => { if (!control.signal.aborted) setCortes([]); });
    return () => control.abort();
  }, []);
  const delPublico = useMemo(
    () => (cortes == null ? [] : publico ? cortes.filter((k) => !k.publico || esDelPublico(k.publico, publico) || (publicoId ? esDelPublico(k.publico, publicoId) : false)) : cortes),
    [cortes, publico, publicoId],
  );
  const corte = delPublico.find((k) => claveDelCorte(k) === claveCorte) ?? null;
  const elegido: CorteElegido | null = corte ? { id: corte.id, campana: corte.campana } : null;
  // El corte que pidió Material todavía no se resolvió (o no está): la ronda no sale de todas las efectivas en su lugar.
  const corteEnEspera = Boolean(corteInicial) && !encuestasElegidas && !corte;
  const corteNoEncontrado = corteEnEspera && cortes != null;

  const disponibles = useMemo(() => base.filter((caso) => caso.ronda == null && dentroDelCorte(caso.fechaKobo, corte)), [base, corte]);
  const porcentajeValido = porcentaje >= 1 && porcentaje <= 100;
  const claveAgregados = agregados.join("|");
  useEffect(() => {
    if (!porcentajeValido || corteEnEspera) return undefined;
    const control = new AbortController();
    setVista((actual) => ({ ...actual, cargando: true, error: "" }));
    const espera = setTimeout(() => {
      apiSupervisionPreviaRonda(
        { porcentaje, agregados: claveAgregados ? claveAgregados.split("|") : [], publico, ...(corte ? { corte: { id: corte.id, campana: corte.campana } } : {}) },
        { signal: control.signal },
      )
        .then((previa) => setVista({ cargando: false, previa, error: "" }))
        .catch((error: unknown) => {
          if (!control.signal.aborted) setVista({ cargando: false, previa: null, error: mensajeDeError(error) });
        });
    }, 350);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [porcentaje, porcentajeValido, claveAgregados, publico, corte, corteEnEspera]);
  const previa = vista.previa;
  // Sin búsqueda se ven las primeras disponibles: elegir un caso no exige saber su código.
  const encontrados = useMemo(() => {
    const termino = paraBuscar(busqueda);
    const lista = termino
      ? base.filter((caso) => dentroDelCorte(caso.fechaKobo, corte) && [caso.codigo, caso.progres, caso.enumerador].some((valor) => paraBuscar(valor).includes(termino)))
      : disponibles;
    return lista.slice(0, 8);
  }, [base, busqueda, disponibles, corte]);
  const sospecha = previa ? previa.porMotivo.corta + previa.porMotivo.efectiva_sin_envio + previa.porMotivo.sospecha : 0;

  // Los marcados de la ronda: los que entran solo por la marca y los que ya eran sospechosos.
  const conSospecha = previa?.marcadosConSospecha ?? 0;
  const marcados = previa ? previa.porMotivo.marcado + conSospecha : 0;
  // proGres es el código de una base particular: solo se nombra si el estudio lo trae.
  const conProgres = useMemo(() => base.some((caso) => caso.progres), [base]);

  const generar = async () => {
    setEnvio({ guardando: true, error: "" });
    try {
      const resultado = await apiSupervisionNuevaRonda({ porcentaje, agregados, publico, ...(elegido ? { corte: elegido } : {}) });
      onHecha(resultado.rondas, resultado.state, resultado.marcados, resultado.supervisados);
    } catch (error) {
      setEnvio({ guardando: false, error: mensajeDeError(error) });
    }
  };

  const raiz = useDialogoDeRonda<HTMLElement>(onCerrar, { enElPanel: true });
  // Nace del control que lo abrió y sale con animación, como el diálogo del kit (W13).
  const modal = useModalPropio<HTMLDivElement, HTMLElement>();
  const refPanel = useCallback((nodo: HTMLElement | null) => {
    raiz.current = nodo;
    modal.panel.current = nodo;
  }, [raiz, modal.panel]);

  const universo = previa?.universo ?? (corte ? disponibles.length : nuevas ?? disponibles.length);

  return createPortal((
    <div ref={modal.raiz} data-modal-propio="fondo" className="mon-sup-dialogo-fondo" onMouseDown={(event) => { if (event.target === event.currentTarget) onCerrar(); }}>
      <section ref={refPanel} data-modal-propio="panel" tabIndex={-1} className="mon-sup-dialogo is-por-pasos" role="dialog" aria-modal="true" aria-labelledby="mon-sup-nueva-titulo">
        <header>
          <h2 id="mon-sup-nueva-titulo">Nueva ronda: Ronda {n(numero)}{publico ? `, ${publico}` : ""}</h2>
          <button type="button" className="mon-sup-cerrar" aria-label="Cerrar" onClick={onCerrar}><X size={16} /></button>
        </header>
        <div className="mon-sup-dialogo-cuerpo">
          <Paso numero={1} titulo="Encuestas de la ronda">
            {corteEnEspera ? (
              corteNoEncontrado
                ? <NotaDelModo tono="error" estado>El corte que se pidió desde Material no está entre los cortes de este público. Elige las encuestas de la ronda.</NotaDelModo>
                : <p className="mon-sup-pendiente" role="status"><Loader2 size={13} className="pulso-spin" /> Leyendo los cortes de Material</p>
            ) : null}
            {delPublico.length || corteNoEncontrado ? (
              <div className="mon-sup-cortes" role="radiogroup" aria-label="Encuestas de la ronda">
                <label className="mon-sup-corte-opcion">
                  <RadioDeTarjeta name="mon-sup-corte" checked={!corte && !corteEnEspera} onChange={() => elegirEncuestas("")} />
                  <span><b>Todas las efectivas nuevas</b><em>desde la última ronda</em></span>
                  <Check size={14} className="mon-sup-corte-check" aria-hidden />
                </label>
                {delPublico.map((k) => (
                  <label key={claveDelCorte(k)} className="mon-sup-corte-opcion">
                    <RadioDeTarjeta
                      name="mon-sup-corte"
                      checked={claveDelCorte(k) === claveCorte}
                      disabled={k.ronda != null}
                      onChange={() => elegirEncuestas(claveDelCorte(k))}
                    />
                    <span>
                      <b>Corte del {rangoDeFechas(k.desde, k.hasta)}</b>
                      <em>{k.ronda != null ? `ya tiene la Ronda ${n(k.ronda)}` : k.campanaNombre || k.campana}</em>
                    </span>
                    <Check size={14} className="mon-sup-corte-check" aria-hidden />
                  </label>
                ))}
              </div>
            ) : null}
            <p className="mon-sup-dialogo-dato">
              <strong className="is-num">{n(universo)}</strong> efectivas {corte ? `del ${rangoDeFechas(corte.desde, corte.hasta)}` : "nuevas"}{publico ? ` de ${publico}` : ""}{corte ? " sin ronda" : " desde la última ronda"}.
            </p>
            <p className="mon-sup-paso-ayuda">
              {delPublico.length
                ? "Un corte es un tramo de días de encuestas definido en Material de campo: con un corte, la ronda sale solo de las efectivas de esos días y Material recibe sus casos."
                : "Para supervisar por tramos de días, crea los cortes en Material de campo, en la campaña telefónica, Seguimiento, Cortes."}
            </p>
          </Paso>

          <Paso numero={2} titulo="Entran siempre">
            <p className="mon-sup-dialogo-dato" aria-live="polite" aria-busy={vista.cargando}>
              {vista.cargando && !previa ? (
                <span className="mon-sup-pendiente"><Loader2 size={13} className="pulso-spin" /> Calculando la ronda</span>
              ) : previa ? (
                <>
                  <strong className="is-num">{n(sospecha)}</strong> {sospecha === 1 ? "sospechoso" : "sospechosos"} ({n(previa.porMotivo.corta)} {previa.porMotivo.corta === 1 ? "corta" : "cortas"}, {n(previa.porMotivo.efectiva_sin_envio)} sin envío) y{" "}
                  <strong className="is-num">{n(marcados)}</strong> {marcados === 1 ? "marcado" : "marcados"}.
                </>
              ) : null}
            </p>
            {conSospecha ? <p className="mon-sup-paso-ayuda">{notaDeMarcadosConSospecha(conSospecha, marcados)}</p> : null}
            <p className="mon-sup-paso-ayuda">Un caso se marca con "Marcar" en Respuestas, Calidad o Discrepancias, o se elige en el paso 4.</p>
          </Paso>

          <Paso numero={3} titulo="Al azar por operador">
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
            {previa && previa.tamano > 0 && previa.casos - previa.porMotivo.aleatorio > previa.tamano ? (
              <p className="mon-sup-paso-ayuda">Los sospechosos superan los {n(previa.tamano)} casos del {n(previa.porcentaje)} % y entran todos.</p>
            ) : null}
            <ul className="mon-sup-dialogo-reparto" aria-label="Al azar por operador">
              {(previa?.reparto ?? []).map((fila) => (
                <li key={fila.enumerador}>
                  <span>{fila.enumerador}{fila.minimo ? <em className="mon-sup-minimo">mínimo</em> : null}</span>
                  <span className="is-num" title="Efectivas nuevas del operador que no son sospechosas">{n(fila.efectivas)} sin sospecha</span>
                  <strong className="is-num">{n(fila.casos)}</strong>
                </li>
              ))}
            </ul>
          </Paso>

          <Paso numero={4} titulo="Elegidos a mano">
            <label className="mon-sup-buscar">
              <span className="pulso-sr-only">Buscar un caso</span>
              <input value={busqueda} onChange={(event) => setBusqueda(event.currentTarget.value)} placeholder={conProgres ? "Buscar por código, proGres u operador" : "Buscar por código u operador"} />
            </label>
            {encontrados.length ? (
              <ul className="mon-sup-dialogo-encontrados" aria-label="Casos para elegir">
                {encontrados.map((caso) => {
                  const ya = agregados.includes(caso.codigo);
                  return (
                    <li key={caso.codigo}>
                      <span><b>{caso.codigo}</b>{caso.progres ? `, ${caso.progres}` : ""}, {caso.enumerador || "sin operador"}</span>
                      {caso.ronda != null ? (
                        <em>ya salió en la Ronda {n(caso.ronda)}</em>
                      ) : (
                        <button type="button" className="mon-insumos-boton" disabled={ya} onClick={() => setAgregados((actual) => [...actual, caso.codigo])}>
                          <Plus size={13} /> {ya ? "Elegido" : "Elegir"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mon-sup-paso-ayuda">{busqueda.trim() ? "Ningún caso coincide con la búsqueda." : "No quedan efectivas sin ronda para elegir."}</p>
            )}
            {agregados.length ? (
              <ul className="mon-sup-elegidos" aria-label="Elegidos a mano">
                {agregados.map((codigo) => (
                  <li key={codigo}>
                    <span>{codigo}</span>
                    <button type="button" aria-label={`Quitar ${codigo}`} onClick={() => setAgregados((actual) => actual.filter((c) => c !== codigo))}><X size={12} /></button>
                  </li>
                ))}
              </ul>
            ) : null}
          </Paso>
          {(previa?.avisos ?? []).map((aviso) => <NotaDelModo key={aviso} tono="aviso">{aviso}</NotaDelModo>)}
          {vista.error ? <NotaDelModo tono="error" estado>{vista.error}</NotaDelModo> : null}
          {envio.error ? <NotaDelModo tono="error" estado>{envio.error}</NotaDelModo> : null}
        </div>
        <footer>
          <p className="mon-sup-dialogo-total" aria-live="polite">
            {previa ? (
              <>
                Salen <strong className="is-num">{n(previa.casos)}</strong> {previa.casos === 1 ? "caso" : "casos"}: <span className="mon-sup-motivos-linea">{lineaDeMotivos(previa.porMotivo, "dirigida", conSospecha)}</span>.
              </>
            ) : null}
          </p>
          <button type="button" className="mon-insumos-boton" onClick={onCerrar}>Cancelar</button>
          <button
            type="button"
            className="mon-insumos-boton is-primario"
            disabled={envio.guardando || !porcentajeValido || corteEnEspera}
            onClick={() => { void generar(); }}
          >
            {envio.guardando ? <Loader2 size={14} className="pulso-spin" /> : null}
            <span>{envio.guardando ? "Generando" : `Generar la Ronda ${n(numero)}`}</span>
          </button>
        </footer>
      </section>
    </div>
  ), document.body);
}
