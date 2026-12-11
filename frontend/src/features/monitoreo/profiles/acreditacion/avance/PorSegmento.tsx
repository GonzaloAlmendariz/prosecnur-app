import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Plus, Rows3, Trash2 } from "lucide-react";
import {
  apiMonitoreoSegmentos,
  apiMonitoreoSegmentosExcel,
  apiMonitoreoSegmentosGuardar,
  type SegmentoCorte,
  type SegmentoEntrada,
  type SegmentoFila,
  type SegmentosEstado,
} from "../../../../../api/monitoreoSegmentos";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { pctConEspacio } from "../../../core/formatoComun";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { useEntrega } from "../../../entregas/useEntrega";
import { fmt } from "../formato";
import { clasePublico, paletaDePublicos } from "../paletaPublicos";
import { CabeceraDeTarjeta } from "../navegacion/rotuloDePestana";
import { GrupoDeLista } from "../piezas/GrupoDeLista";
import { MarcaDeLectura } from "../navegacion/MarcaDeLectura";
import { AvisosDeTarjeta, PestanaSinContenido, VacioDeBloque } from "../piezas/AvisoDeTarjeta";
import {
  avanceDeFila,
  columnasLibres,
  corteElegido,
  cortesPorPublico,
  ordenarFilas,
  segmentoMasBajo,
  type OrdenDeSegmentos,
} from "./porSegmentoModelo";
import { RenombrarCorte } from "./RenombrarCorte";
import "../paletaPublicos.css";
import "./avance.css";
import "../control/casos/porResolver.css";
import "../control/casos/personas.css";
import "../insumos/insumos.css";
import "./porSegmento.css";

function pct(valor: number | null) {
  return valor == null ? "—" : pctConEspacio(valor * 100);
}

/** Lee el estado de los segmentos y vuelve a pedirlo mientras el cruce se prepara. */
function useSegmentos() {
  const [estado, setEstado] = useState<SegmentosEstado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const leer = async () => {
      try {
        const siguiente = await apiMonitoreoSegmentos();
        if (!vivo.current) return;
        setEstado(siguiente);
        setError(null);
        if (siguiente.preparando) espera = setTimeout(() => { void leer(); }, 5000);
      } catch (e) {
        if (vivo.current) setError((e as Error).message);
      }
    };
    void leer();
    return () => { vivo.current = false; if (espera) clearTimeout(espera); };
  }, []);
  const guardar = useCallback(async (cortes: SegmentoEntrada[]) => {
    setGuardando(true);
    try {
      const siguiente = await apiMonitoreoSegmentosGuardar(cortes);
      if (vivo.current) { setEstado(siguiente); setError(null); }
      return siguiente;
    } catch (e) {
      if (vivo.current) setError((e as Error).message);
      return null;
    } finally {
      if (vivo.current) setGuardando(false);
    }
  }, []);
  return { estado, error, guardando, guardar };
}

type PropsDeVista = {
  estado: SegmentosEstado | null;
  foco: string | null;
  error?: string | null;
  guardando?: boolean;
  onElegir: (id: string) => void;
  onAgregar: (actor: string, variable: string) => void;
  onQuitar: (corte: SegmentoCorte) => void;
  onRenombrar?: (corte: SegmentoCorte, rotulo: string) => void;
  onExcel?: () => void;
  excel?: React.ReactNode;
  excelEnCurso?: boolean;
};

type Encabezado = { clave: OrdenDeSegmentos | null; rotulo: string; num: boolean };

const ENCABEZADOS: ReadonlyArray<Encabezado> = [
  { clave: "nombre", rotulo: "", num: false },
  { clave: "marco", rotulo: "Marco", num: true },
  { clave: null, rotulo: "Completas", num: true },
  { clave: null, rotulo: "Parciales", num: true },
  { clave: null, rotulo: "Sin respuesta", num: true },
  { clave: "avance", rotulo: "% de completas", num: false },
];

/** Con cuota del mismo público y columna, las columnas del PDF: Meta, Faltan y % de la meta. */
const ENCABEZADOS_CON_META: ReadonlyArray<Encabezado> = [
  { clave: "nombre", rotulo: "", num: false },
  { clave: "marco", rotulo: "Marco", num: true },
  { clave: null, rotulo: "Completas", num: true },
  { clave: null, rotulo: "Meta", num: true },
  { clave: null, rotulo: "Faltan", num: true },
  { clave: "avance", rotulo: "% de la meta", num: false },
];

type FilaDeTabla = Omit<SegmentoFila, "agrupa" | "segmento"> & { segmento: string; agrupa?: number };

function Fila({ fila, conMeta, total = false }: { fila: FilaDeTabla; conMeta: boolean; total?: boolean }) {
  const Celda = total ? "th" : "td";
  const avance = avanceDeFila(fila, conMeta);
  return (
    <tr className={fila.agrupa && fila.agrupa > 1 ? "is-agrupada" : undefined}>
      <th scope="row">{fila.segmento}</th>
      <Celda className="is-num">{fmt(fila.marco)}</Celda>
      <Celda className="is-num"><b>{fmt(fila.completas)}</b></Celda>
      {conMeta ? (
        <>
          <Celda className="is-num">{fila.meta ? fmt(fila.meta) : "—"}</Celda>
          <Celda className="is-num">{fila.meta ? fmt(fila.faltan) : "—"}</Celda>
        </>
      ) : (
        <>
          <Celda className="is-num">{fmt(fila.parciales)}</Celda>
          <Celda className="is-num">{fmt(fila.sinRespuesta)}</Celda>
        </>
      )}
      <Celda className="acr-sg-col-avance">
        <span className="acr-sg-avance">
          <span className="acr-av-pista" aria-hidden="true"><i style={{ width: `${Math.min(100, (avance ?? 0) * 100)}%` }} /></span>
          <b className="acr-av-num">{pct(avance)}</b>
        </span>
      </Celda>
    </tr>
  );
}

export function PorSegmentoVista({ estado, foco, error, guardando = false, onElegir, onAgregar, onQuitar, onRenombrar, onExcel, excel, excelEnCurso = false }: PropsDeVista) {
  const publicos = estado?.publicos ?? [];
  const cortes = estado?.cortes ?? [];
  const grupos = useMemo(() => cortesPorPublico({ publicos, cortes }), [publicos, cortes]);
  const paleta = useMemo(() => paletaDePublicos(publicos.map((publico) => publico.actor)), [publicos]);
  const corte = corteElegido(cortes, foco);
  const [orden, setOrden] = useState<OrdenDeSegmentos>("motor");
  const [actorNuevo, setActorNuevo] = useState<string>("");
  const [columnaNueva, setColumnaNueva] = useState<string>("");
  const actorParaAgregar = actorNuevo || corte?.actor || publicos[0]?.actor || "";
  const publicoParaAgregar = publicos.find((publico) => publico.actor === actorParaAgregar) ?? null;
  const libres = columnasLibres(publicoParaAgregar, cortes);
  const columnaParaAgregar = libres.some((columna) => columna.variable === columnaNueva) ? columnaNueva : libres[0]?.variable ?? "";
  const conMeta = Boolean(corte?.conMeta);
  const filas = useMemo(() => (corte ? ordenarFilas(corte.filas, orden, corte.conMeta) : []), [corte, orden]);
  const encabezados = conMeta ? ENCABEZADOS_CON_META : ENCABEZADOS;
  const masBajo = corte ? segmentoMasBajo(corte) : null;
  const leyendo = !estado && !error;
  const preparando = Boolean(estado?.preparando);
  const avisos = [
    ...(estado?.avisos ?? []).map((texto) => ({ kind: "info" as const, texto })),
    ...(error ? [{ kind: "error" as const, texto: error }] : []),
  ];
  const sinCorteDelEstudio = estado && !preparando && !publicos.length;

  if (sinCorteDelEstudio && !cortes.length) {
    return (
      <PestanaSinContenido
        titulo="Avance por segmento"
        icono={<Rows3 size={18} />}
        motivo="Monitoreo todavía no tiene el marco de los públicos."
        descripcion="Aparece al sincronizar las fuentes de Insumos."
      />
    );
  }

  return (
    <div className="acr-ps acr-pc acr-sg" data-qa-geometry-group="acreditacion-avance-segmentos" data-qa-geometry-contract="intrinsic">
      <nav className="acr-av-panel acr-pr-filtros" aria-label="Cortes" data-qa-geometry-member>
        <CabeceraDeTarjeta primera><h3>Cortes</h3></CabeceraDeTarjeta>
        <AvisosDeTarjeta avisos={avisos} />
        <div className="acr-pr-filtros-cuerpo" data-qa-geometry-capacity="owned">
          {leyendo ? <VacioDeBloque vacio="cargando" icono={<Rows3 size={15} />} titulo="Leyendo los cortes del estudio." /> : null}
          {grupos.map((grupo) => (
            <GrupoDeLista
              key={grupo.actor}
              rotuloClassName={`acr-sg-publico ${clasePublico(paleta, grupo.actor)}`}
              rotulo={<><i className="mon-publico-punto" aria-hidden="true" />{grupo.actor}</>}
            >
              <ul>
                {grupo.cortes.map((item) => {
                  const activa = corte?.id === item.id;
                  const bajo = segmentoMasBajo(item);
                  return (
                    <li key={item.id}>
                      <button type="button" className={`acr-in-fuente${activa ? " is-activo" : ""}`} aria-pressed={activa} onClick={() => onElegir(item.id)}>
                        <span className="acr-in-fuente-nombre">
                          <span className="acr-pc-variable">{item.rotulo}</span>
                          <small className="acr-av-tenue">
                            {item.aviso ?? `${fmt(item.filas.length)} ${item.filas.length === 1 ? "segmento" : "segmentos"}`}
                          </small>
                        </span>
                        <b className="acr-av-num" title={bajo ? `${item.conMeta ? "Más atrasado" : "Más bajo"}: ${bajo.segmento}` : undefined}>{bajo ? pct(avanceDeFila(bajo, item.conMeta)) : "—"}</b>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </GrupoDeLista>
          ))}
          {!leyendo && !preparando && publicos.length ? (
            <GrupoDeLista className="acr-sg-agregar" ariaLabel="Agregar corte" rotulo="Agregar corte">
              <PulsoSelect
                size="sm"
                ariaLabel="Público"
                value={actorParaAgregar}
                onValueChange={(valor) => { setActorNuevo(valor); setColumnaNueva(""); }}
                options={publicos.map((publico) => ({ value: publico.actor, label: publico.actor }))}
              />
              <PulsoSelect
                size="sm"
                ariaLabel="Columna del marco"
                value={columnaParaAgregar || undefined}
                placeholder="Sin columnas libres"
                disabled={libres.length === 0}
                onValueChange={setColumnaNueva}
                options={libres.map((columna) => ({
                  value: columna.variable,
                  label: columna.categorias == null ? columna.variable : `${columna.variable} (${fmt(columna.categorias)})`,
                  textValue: columna.variable,
                }))}
              />
              <PulsoButton
                variant="secondary"
                size="sm"
                disabled={!columnaParaAgregar || guardando}
                onClick={() => onAgregar(actorParaAgregar, columnaParaAgregar)}
              >
                <Plus size={14} aria-hidden="true" /> Agregar
              </PulsoButton>
            </GrupoDeLista>
          ) : null}
        </div>
      </nav>
      <div className="acr-pc-derecha">
        {corte && corte.total ? (
          <>
            <div className="acr-av-panel acr-pc-franja acr-sg-franja" data-qa-geometry-group="acreditacion-avance-segmentos-franja" data-qa-geometry-contract="equal">
              <div className="acr-res-kpi" data-qa-geometry-member><small>Marco</small><b className="acr-av-num">{fmt(corte.total.marco)}</b><span className="acr-av-tenue">{corte.actor}</span></div>
              <div className="acr-res-kpi" data-qa-geometry-member><small>Completas</small><b className="acr-av-num">{fmt(corte.total.completas)}</b><span className="acr-av-tenue acr-av-num">{`${pct(corte.total.pctCompletas)} del marco`}</span></div>
              {conMeta ? (
                <div className="acr-res-kpi" data-qa-geometry-member><small>Meta</small><b className="acr-av-num">{fmt(corte.total.meta)}</b><span className="acr-av-tenue acr-av-num">{`${pct(corte.total.pctMeta)} de la meta, faltan ${fmt(corte.total.faltan)}`}</span></div>
              ) : (
                <div className="acr-res-kpi" data-qa-geometry-member><small>Parciales</small><b className="acr-av-num">{fmt(corte.total.parciales)}</b><span className="acr-av-tenue">No se suman a las completas</span></div>
              )}
              <div className="acr-res-kpi" data-qa-geometry-member>
                <small>{conMeta ? "Más atrasado" : "Más bajo"}</small>
                <b>{masBajo ? masBajo.segmento : "—"}</b>
                <span className="acr-av-tenue acr-av-num">
                  {!masBajo
                    ? "Sin segmentos publicables"
                    : conMeta
                      ? `${pct(masBajo.pctMeta)} (${fmt(masBajo.completas)} de ${fmt(masBajo.meta)})`
                      : `${pct(masBajo.pctCompletas)} (${fmt(masBajo.completas)} de ${fmt(masBajo.marco)})`}
                </span>
              </div>
            </div>
            <section className="acr-av-panel acr-pc-detalle-cuota acr-sg-tabla" aria-label={`${corte.actor} por ${corte.rotulo}`} data-qa-geometry-capacity="owned">
              <CabeceraDeTarjeta>
                <h3>
                  {corte.rotulo}
                  <span className="acr-av-tenue acr-sg-cuenta">{`${fmt(corte.filas.length)} ${corte.filas.length === 1 ? "segmento" : "segmentos"}`}</span>
                </h3>
                <span className="acr-sg-acciones">
                  {onRenombrar ? <RenombrarCorte key={corte.id} rotulo={corte.rotulo} variable={corte.variable} guardando={guardando} onConfirmar={(rotulo) => onRenombrar(corte, rotulo)} /> : null}
                  {onExcel ? (
                    <PulsoButton variant="secondary" size="sm" disabled={excelEnCurso} onClick={onExcel}>
                      <Download size={14} aria-hidden="true" /> Excel
                    </PulsoButton>
                  ) : null}
                  <PulsoButton variant="ghost" size="sm" disabled={guardando} onClick={() => onQuitar(corte)}>
                    <Trash2 size={14} aria-hidden="true" /> Quitar corte
                  </PulsoButton>
                </span>
              </CabeceraDeTarjeta>
              {excel}
              <div className="acr-pub-tabla-marco">
                <table className="acr-pub-tabla acr-sg-tabla-cuerpo">
                  <thead>
                    <tr>
                      {encabezados.map((encabezado) => {
                        const rotulo = encabezado.rotulo || corte.rotulo;
                        const activo = encabezado.clave === orden;
                        return (
                          <th
                            key={rotulo}
                            scope="col"
                            className={`${encabezado.num ? "is-num" : ""}${encabezado.clave === "avance" ? " acr-sg-col-avance" : ""}`}
                            aria-sort={activo ? (orden === "avance" ? "ascending" : orden === "marco" ? "descending" : "ascending") : undefined}
                          >
                            {encabezado.clave ? (
                              <button type="button" className={`acr-sg-orden${activo ? " is-activo" : ""}`} onClick={() => setOrden(activo ? "motor" : encabezado.clave as OrdenDeSegmentos)}>
                                {rotulo}
                              </button>
                            ) : rotulo}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map((fila) => <Fila key={fila.segmento} fila={fila} conMeta={conMeta} />)}
                  </tbody>
                  <tfoot>
                    <Fila fila={{ ...corte.total, segmento: "Total" }} conMeta={conMeta} total />
                  </tfoot>
                </table>
              </div>
            </section>
          </>
        ) : corte?.aviso ? (
          <div className="acr-av-panel acr-pc-detalle-cuota acr-sg-panel-aviso">
            <VacioDeBloque vacio="error" icono={<Rows3 size={15} />} titulo={corte.aviso} accion={<PulsoButton variant="ghost" size="sm" onClick={() => onQuitar(corte)}>Quitar corte</PulsoButton>} />
          </div>
        ) : (
          <div className="acr-av-panel acr-pc-detalle-cuota acr-sg-panel-aviso">
            {leyendo || preparando ? (
              <VacioDeBloque vacio="cargando" icono={<Rows3 size={15} />} titulo={preparando ? "Monitoreo está armando el cruce del corte." : "Leyendo los cortes del estudio."} />
            ) : (
              <VacioDeBloque icono={<Rows3 size={15} />} titulo="Elige un público y una columna de su marco." descripcion="El corte se guarda en el proyecto y aparece en el PDF y el Excel de avance." />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Avance › Por segmento: el avance de cada público partido por una columna de
 * su marco (departamento, familia de puestos, unidad, cohorte). A la
 * izquierda, los cortes por público y el control para agregar otro; a la
 * derecha, el corte elegido (`foco`) con su tabla. Las categorías con menos de
 * cinco personas llegan agrupadas desde el motor.
 */
export function PorSegmento() {
  const { estado, error, guardando, guardar } = useSegmentos();
  const [foco, escribirFoco] = useFocoMonitoreo();
  const excel = useEntrega("Avance por segmento", { formato: "xlsx", articulo: "el" });
  const entradas = (cortes: readonly SegmentoCorte[]): SegmentoEntrada[] => cortes.map(({ id, actor, variable, rotulo }) => ({ id, actor, variable, rotulo }));
  return (
    <>
      <MarcaDeLectura leyendo={!error && (!estado || estado.preparando)} />
      <PorSegmentoVista
        estado={estado}
        foco={foco}
        error={error}
        guardando={guardando}
        onElegir={(id) => escribirFoco(id)}
        onAgregar={(actor, variable) => {
          void guardar([...entradas(estado?.cortes ?? []), { actor, variable }]).then((siguiente) => {
            const nuevo = siguiente?.cortes.find((item) => item.actor === actor && item.variable === variable);
            if (nuevo) escribirFoco(nuevo.id);
          });
        }}
        onQuitar={(corte) => {
          void guardar(entradas((estado?.cortes ?? []).filter((item) => item.id !== corte.id))).then(() => escribirFoco(null));
        }}
        onRenombrar={(corte, rotulo) => {
          void guardar((estado?.cortes ?? []).map((item) => ({ id: item.id, actor: item.actor, variable: item.variable, rotulo: item.id === corte.id ? rotulo : item.rotulo })));
        }}
        onExcel={() => { void excel.ejecutar(() => apiMonitoreoSegmentosExcel()); }}
        excelEnCurso={excel.enCurso}
        excel={<EntregaEnBloque entrega={excel} inset />}
      />
    </>
  );
}
