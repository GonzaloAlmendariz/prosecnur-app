// Territorial › Seguimiento › Reemplazos puntuales (ADR 0118 §1, ADR 0170): manzanas nuevas para las titulares que
// fallaron en campo, con el mismo motor que Selección en Hojas de ruta. No cambia la selección aleatoria. Cada manzana
// entregada queda registrada con su titular y su motivo: no se repite en otro pedido, entra al Plan de campo, a las
// hojas y a Monitoreo, y se puede quitar si no se usó.
//
// Contrato de Superficie:
// - C1: `material-campo/territorial/reemplazos` (intrinsic): el pedido y el registro, una tarjeta por miembro.
// - C3/C4: cada tarjeta contiene su vacío y su error; las tablas son dueñas de su scroll, con tope.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { apiHojasRutaManualReplacementsPdf, type HojasRutaManualReplacementResult, type HojasRutaReplacementPolicy, type HojasRutaState } from "../../../api/hojasRuta";
import { apiQuitarReemplazoEntregado, apiReemplazosEntregados, type ReemplazoEntregado } from "../../../api/materialPorEncuestador";
import type { UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { avisarConDeshacer } from "../../../components/avisoConDeshacer";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { mensajeDeError } from "../../../components/errorPresentation";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { CasillaDeSeleccion } from "../../../components/seleccion/CasillaDeSeleccion";
import { useSeleccionDeFilas } from "../../../components/seleccion/useSeleccionDeFilas";
import { fechaConHora } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ListChecks, Printer, Shuffle } from "../../../vendor/lucide-react";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";
import { MODULO_MATERIAL, archivoParaElKit, causaConPista } from "../entregas/modeloEntrega";
import { avisoDeReemplazoPropio, filtrarTitulares, titularesParaReemplazo, type TitularParaReemplazo } from "./modeloReemplazos";
import { revisarUnidades } from "./revisionUnidades";
import { AvisoDesactualizada, VacioSinFuente } from "./UnidadesTerritoriales";
import "./paquetes.css";
import "./porEncuestador.css";
import "../styles/entregas.css";

const POLITICAS = [["alternate_zone_same_district", "Otra zona"], ["paired_by_titular_zone", "Misma zona"]] as const;
const MOTIVO_MAX = 160;

type Props = {
  campaignId: string;
  unidades: UnidadesTerritoriales | null;
  hojas: HojasRutaState | null;
  /** Relee las UMP de la campaña: un reemplazo entregado o quitado cambia la muestra que se asigna. */
  onRecargar: () => Promise<void>;
  /** Titular que llega marcada desde la muestra (`?foco=<id_manzana>`). */
  focoInicial?: string | null;
  estadoDeCampo: ReadonlyMap<string, string>;
  hrefPlan: string;
};

export function ReemplazosPuntuales({ campaignId, unidades, hojas, onRecargar, focoInicial = null, estadoDeCampo, hrefPlan }: Props) {
  const gen = useGeneracion({ titulo: "PDF de reemplazos puntuales", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "el", describirError: causaConPista });
  const generando = gen.estado.fase === "en_curso";
  const config = hojas?.integrated_config ?? null;
  const muestra = hojas?.workspace_outputs?.sample ?? null;
  const [busqueda, setBusqueda] = useState("");
  const [porTitular, setPorTitular] = useState(1);
  const [motivo, setMotivo] = useState("");
  const [politica, setPolitica] = useState<HojasRutaReplacementPolicy>(config?.replacement_policy ?? "alternate_zone_same_district");
  const [resultado, setResultado] = useState<HojasRutaManualReplacementResult | null>(null);
  const [entregados, setEntregados] = useState<ReemplazoEntregado[] | null>(null);
  const [quitados, setQuitados] = useState<ReadonlySet<string>>(() => new Set());
  const [error, setError] = useState("");

  const leer = useCallback(() => apiReemplazosEntregados(campaignId)
    .then((r) => { setEntregados(r); setError(""); })
    .catch((e: unknown) => setError(mensajeDeError(e, "No se pudieron leer los reemplazos entregados."))), [campaignId]);
  useEffect(() => { void leer(); }, [leer]);

  const ss = config?.sample_size;
  const revision = useMemo(() => revisarUnidades(unidades?.units ?? [], ss ? { respuesta: ss.response_rate, ocupacion: ss.ocupacion ?? 1 } : undefined), [unidades, ss]);
  const titulares = useMemo(() => titularesParaReemplazo(unidades?.units ?? [], entregados ?? [], estadoDeCampo, (id) => {
    const e = revision.porUnidad.get(id);
    return e && (e.tono === "error" || e.tono === "aviso") ? e.motivo ?? "" : "";
  }, quitados), [entregados, estadoDeCampo, quitados, revision, unidades]);
  const filas = useMemo(() => filtrarTitulares(titulares, busqueda), [busqueda, titulares]);
  // La selección se conserva al buscar otra titular: vale sobre todas, no sobre las que muestra la búsqueda.
  const seleccion = useSeleccionDeFilas(useMemo(() => titulares.map((t) => t.id), [titulares]));
  const { alternar } = seleccion;
  const [focoTomado, setFocoTomado] = useState(false);
  useEffect(() => {
    if (focoTomado || !focoInicial || !titulares.some((t) => t.id === focoInicial)) return;
    setFocoTomado(true);
    alternar(focoInicial);
  }, [alternar, focoInicial, focoTomado, titulares]);

  if (!unidades) {
    return <div className="rec-terr-seccion" data-qa-geometry-capacity="owned"><VacioSinFuente mensaje={null} /></div>;
  }

  const elegidas = titulares.filter((t) => seleccion.esta(t.id));
  const aviso = avisoDeReemplazoPropio(elegidas);
  const conEstado = titulares.some((t) => t.estado);
  const generar = () => {
    if (!config || !muestra) return;
    void gen
      .ejecutar(() => apiHojasRutaManualReplacementsPdf({ ...config, replacement_policy: politica }, muestra, elegidas.map((t) => t.id), porTitular, motivo.trim()))
      .then((r) => {
        if (!r.ok) return;
        setResultado(archivoParaElKit(r.datos) as HojasRutaManualReplacementResult);
        seleccion.limpiar();
        setMotivo("");
        void leer();
        void onRecargar();
      });
  };
  const quitar = (r: ReemplazoEntregado, restaurar = false): Promise<void> => apiQuitarReemplazoEntregado(campaignId, r.id_manzana, restaurar)
    .then((lista) => {
      setQuitados((q) => new Set([...q, r.id_manzana]));
      setEntregados(lista);
      setError("");
      void onRecargar();
      if (!restaurar) avisarConDeshacer(`${r.label || r.id_manzana} salió de los reemplazos entregados`, () => quitar(r, true));
    });

  const columnas: PulsoTableColumna<TitularParaReemplazo>[] = [
    { id: "elegir", encabezado: "Elegir", ancho: 48, cabecera: <span className="pulso-sr-only">Elegir</span>, celda: (t) => <CasillaDeSeleccion seleccion={seleccion} clave={t.id} nombre={`Pedir reemplazo para ${t.label}`} /> },
    { id: "ump", encabezado: "UMP titular", ancho: 120, celda: (t) => <strong>{t.label}</strong>, valor: (t) => t.label },
    { id: "distrito", encabezado: "Distrito", ancho: 190, celda: (t) => t.distrito, valor: (t) => t.distrito },
    { id: "zona", encabezado: "Zona", ancho: 70, celda: (t) => t.zona, valor: (t) => t.zona },
    { id: "manzana", encabezado: "Manzana", ancho: 90, celda: (t) => t.manzana, valor: (t) => t.manzana },
    { id: "muestra", encabezado: "Reemplazo de la muestra", ancho: 200, celda: (t) => t.deLaMuestra.join(", ") || <span className="rec-terr-material-estado">Ninguno</span>, valor: (t) => t.deLaMuestra.join(", ") },
    { id: "puntuales", encabezado: "Puntuales entregados", ancho: 180, celda: (t) => t.puntuales.join(", "), valor: (t) => t.puntuales.join(", ") },
    ...(conEstado ? [{ id: "estado", encabezado: "Estado en campo", ancho: 130, celda: (t: TitularParaReemplazo) => t.estado, valor: (t: TitularParaReemplazo) => t.estado }] : []),
    { id: "observacion", encabezado: "Observación", ancho: 190, celda: (t) => t.observacion, valor: (t) => t.observacion },
  ];
  const columnasEntregados: PulsoTableColumna<ReemplazoEntregado>[] = [
    { id: "reemplazo", encabezado: "Reemplazo", ancho: 130, celda: (r) => <strong>{r.label || r.id_manzana}</strong>, valor: (r) => r.label || r.id_manzana },
    { id: "titular", encabezado: "Titular", ancho: 120, celda: (r) => r.titular_label || <span className="rec-terr-material-estado">Fuera de la muestra vigente</span>, valor: (r) => r.titular_label },
    { id: "ubicacion", encabezado: "Ubicación", ancho: 300, celda: (r) => `${nombreDistrito(r.distrito)}, zona ${rotuloZona(r.zona)}, manzana ${r.manzana}`, valor: (r) => `${nombreDistrito(r.distrito)}, zona ${rotuloZona(r.zona)}, manzana ${r.manzana}` },
    { id: "motivo", encabezado: "Motivo", ancho: 280, celda: (r) => r.motivo || <span className="rec-terr-material-estado">Sin motivo</span>, valor: (r) => r.motivo },
    { id: "en", encabezado: "Entregado", ancho: 150, celda: (r) => fechaConHora(r.en), valor: (r) => r.en },
    {
      id: "quitar", encabezado: "Quitar", ancho: 96,
      cabecera: <span className="pulso-sr-only">Quitar</span>,
      celda: (r) => (
        <PulsoButton variant="ghost" size="sm" aria-label={`Quitar ${r.label || r.id_manzana}`} onClick={() => { quitar(r).catch((e: unknown) => setError(mensajeDeError(e, "No se pudo quitar el reemplazo."))); }}>
          Quitar
        </PulsoButton>
      ),
    },
  ];

  return (
    <div className="rec-terr-seccion">
      {unidades.stale ? <AvisoDesactualizada enviadoAt={unidades.enviado_at} /> : null}
      <div className="rec-terr-paquetes is-una-columna" data-qa-geometry-group="material-campo/territorial/reemplazos" data-qa-geometry-contract="intrinsic">
        <Panel
          data-qa-geometry-member
          aria-label="Titulares de la muestra"
          title={<><Shuffle size={16} aria-hidden /> Titulares de la muestra</>}
          hint={<>Las manzanas nuevas se suman a la muestra para asignarlas en <Link to={hrefPlan}>Plan de campo</Link>. La selección aleatoria no cambia.</>}
        >
          <div className="rec-terr-puntuales-barra">
            <PulsoInput type="search" size="sm" aria-label="Buscar titular" placeholder="Buscar UMP, distrito o zona" value={busqueda} onChange={(ev) => setBusqueda(ev.target.value)} />
            <span className="rec-terr-nota" role="status">
              {busqueda.trim() ? `${formatoConteo(filas.length)} de ${formatoConteo(titulares.length)} titulares` : `${formatoConteo(titulares.length)} ${titulares.length === 1 ? "titular" : "titulares"}`}
              {elegidas.length ? `, ${formatoConteo(elegidas.length)} ${elegidas.length === 1 ? "elegida" : "elegidas"}` : ""}
            </span>
            {elegidas.length ? <PulsoButton variant="ghost" size="sm" onClick={seleccion.limpiar}>Quitar la selección</PulsoButton> : null}
          </div>
          <PulsoTable
            columnas={columnas}
            filas={filas}
            idDeFila={(t) => t.id}
            ariaLabel="Titulares, con su reemplazo y su estado"
            densidad="compacta"
            altoMaximo={332}
            vacio={busqueda.trim() ? `Ninguna titular coincide con "${busqueda.trim()}".` : "La muestra enviada no trae titulares."}
          />
          <div className="rec-terr-puntuales-pedido" data-qa-geometry-group="material-campo/territorial/reemplazos/pedido" data-qa-geometry-contract="intrinsic">
            <label className="rec-terr-campo is-cantidad">
              <span>Por titular</span>
              <PulsoInput type="number" size="sm" min={1} max={10} value={porTitular} disabled={generando} onChange={(ev) => setPorTitular(Math.min(10, Math.max(1, Math.round(Number(ev.target.value) || 1))))} />
            </label>
            <div className="rec-terr-campo">
              <span aria-hidden>Zona del reemplazo</span>
              <GlidingRadioGroup value={politica} options={POLITICAS} getOptionValue={(o) => o[0]} onValueChange={setPolitica} className="rec-terr-opciones" aria-label="Zona del reemplazo" getOptionProps={() => ({ disabled: generando })}>
                {(o) => <span>{o[1]}</span>}
              </GlidingRadioGroup>
            </div>
            <label className="rec-terr-campo is-motivo">
              <span>Motivo (opcional)</span>
              <PulsoInput size="sm" maxLength={MOTIVO_MAX} placeholder="Zona en obras, sin acceso" value={motivo} disabled={generando} onChange={(ev) => setMotivo(ev.target.value)} />
            </label>
            <PulsoButton variant="primary" disabled={!config || !muestra || !elegidas.length || generando || unidades.stale} onClick={generar}>
              <Printer size={14} aria-hidden /> {elegidas.length ? `Generar para ${formatoConteo(elegidas.length)} ${elegidas.length === 1 ? "titular" : "titulares"}` : "Falta elegir una titular"}
            </PulsoButton>
          </div>
          {aviso ? <p className="rec-terr-aviso" role="status">{aviso}</p> : null}
          {!muestra ? <p className="rec-terr-nota">Hojas de ruta no tiene una muestra guardada de donde elegir reemplazos.</p> : null}
          <ContenedorEntregable
            estado={gen.estado}
            forma="bloque"
            onCerrar={gen.cerrar}
            pie={resultado
              ? <span className="rec-entrega-nota">{formatoConteo(resultado.n_replacement_blocks)} {resultado.n_replacement_blocks === 1 ? "reemplazo" : "reemplazos"} para {formatoConteo(resultado.n_titulars)} {resultado.n_titulars === 1 ? "titular" : "titulares"}</span>
              : undefined}
          />
        </Panel>
        {error || entregados?.length ? (
          <Panel data-qa-geometry-member aria-label="Reemplazos entregados" title={<><ListChecks size={16} aria-hidden /> Reemplazos entregados</>}>
            {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
            {entregados?.length ? <PulsoTable columnas={columnasEntregados} filas={entregados} idDeFila={(r) => r.id_manzana} ariaLabel="Reemplazos puntuales entregados" altoMaximo={332} /> : null}
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
