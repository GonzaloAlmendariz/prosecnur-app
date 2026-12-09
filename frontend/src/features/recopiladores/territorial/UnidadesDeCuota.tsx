// Territorial › Unidades con dimensiones de cuota declaradas (ADR 0147). La cuota va en la zona o en la sede,
// con una columna por celda del catálogo ("Mujer, cursa"); si el campo va en fichas, cada ficha con su rango de
// encuestas, sus metas, su estrato y, en un área, sus centros poblados con el tope por centro. La edad sólo
// aparece si es una dimensión; si es filtro, lo dice la línea del catálogo.
//
// Contrato de Superficie:
// - C1: `material-campo/territorial/cuotas` (la tabla de unidades) y `material-campo/territorial/fichas`.
// - C3: la tabla del kit tiene su vacío propio; las fichas sólo se dibujan si el envío las trae.
// - C4: el scroll es del panel de la sección; ninguna tabla fija alto propio.

import type { AsignacionTerritorial, FichaDeCuotas, UnidadesTerritoriales, ZonaDeCuotas } from "../../../api/materialTerritorial";
import { apiMaterialTerritorialPapel } from "../../../api/materialTerritorial";
import { Alert } from "../../../components/Alert";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo, SIN_CIFRA } from "../../../lib/formatoNumero";
import { ClipboardList, MapPinned, Printer } from "../../../vendor/lucide-react";
import { ROTULO_DE_FASE } from "../campanas/modeloRegistro";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { GenerarEnFila } from "../entregas/GenerarEnFila";
import { fechaDelEnvio } from "./modeloUnidades";
import {
  areaDeFicha,
  columnasDeCuota,
  cuotaEnUnidad,
  destinoDeFicha,
  fraseDelCatalogo,
  metasDeFicha,
  nombreDeUnidad,
  rangoDeFicha,
  resumenDelEnvio,
  tituloDeUnidades,
} from "./modeloCuotas";
import { AvisoDesactualizada } from "./UnidadesTerritoriales";
import { CuotaPorUnidad } from "./CuotaPorUnidad";
import { CentrosPobladosDeCuota } from "./CentrosPobladosDeCuota";
import "./cuotasDeclaradas.css";

/** Los avisos del lector canónico del envío, tal como los escribe el motor (con su causa). */
export function AvisosDelEnvio({ avisos }: { avisos: UnidadesTerritoriales["avisos"] }) {
  if (!avisos.length) return null;
  return (
    <Alert kind="warn">
      <ul className="rec-terr-cuota-avisos">
        {avisos.map((a, i) => <li key={`${a.codigo}-${i}`}>{a.mensaje}</li>)}
      </ul>
    </Alert>
  );
}

function TablaDeFichas({ fichas, unidades }: { fichas: readonly FichaDeCuotas[]; unidades: UnidadesTerritoriales }) {
  const conArea = fichas.some((f) => f.area_asignada.length > 0);
  const conEstrato = fichas.some((f) => f.estrato_rotulo);
  const columnas: PulsoTableColumna<FichaDeCuotas>[] = [
    { id: "ficha", encabezado: "Ficha", ancho: 84, celda: (f) => <strong>{f.label}</strong>, valor: (f) => f.ump },
    { id: "destino", encabezado: "Zona o área", ancho: 170, celda: (f) => destinoDeFicha(f), valor: (f) => destinoDeFicha(f) },
    { id: "rango", encabezado: "Encuestas", ancho: 100, tipo: "cifra", celda: (f) => rangoDeFicha(f) || SIN_CIFRA, valor: (f) => f.rango_inicio },
    { id: "metas", encabezado: "Metas por celda", ancho: 300, celda: (f) => metasDeFicha(f, unidades.dimensiones) },
    ...(conEstrato ? [{ id: "estrato", encabezado: "Estrato", ancho: 150, celda: (f: FichaDeCuotas) => f.estrato_rotulo || SIN_CIFRA }] : []),
    ...(conArea ? [{
      id: "area",
      encabezado: "Área asignada",
      ancho: 260,
      celda: (f: FichaDeCuotas) => (f.area_asignada.length ? (
        <span className="rec-terr-cuota-area" title={f.area_asignada.map((c) => c.nombre).join(", ")}>
          <b>{areaDeFicha(f)}</b>
          <small>{f.area_asignada.map((c) => c.nombre).join(", ")}</small>
        </span>
      ) : SIN_CIFRA),
    }] : []),
  ];
  const total = fichas.reduce((s, f) => s + f.n, 0);
  return (
    <Panel
      className="rec-terr-cuota-panel"
      data-qa-geometry-group="material-campo/territorial/fichas"
      data-qa-geometry-contract="intrinsic"
      title={<><ClipboardList size={16} aria-hidden /> Fichas</>}
      hint={`${formatoConteo(fichas.length)} ${fichas.length === 1 ? "ficha" : "fichas"} y ${formatoConteo(total)} ${total === 1 ? "entrevista" : "entrevistas"}`}
    >
      <PulsoTable columnas={columnas} filas={[...fichas]} idDeFila={(f) => f.unit_id} ariaLabel="Fichas del envío" densidad="compacta" altoMaximo={100000} />
    </Panel>
  );
}

type Props = {
  campaignId: string;
  unidades: UnidadesTerritoriales;
  /** La unidad enfocada en la dirección; sin `onFoco`, la vista es la tabla de siempre. */
  foco?: string | null;
  onFoco?: (clave: string) => void;
  asignacion?: AsignacionTerritorial | null;
};

export function UnidadesDeCuota({ campaignId, unidades, foco = null, onFoco, asignacion = null }: Props) {
  const todas = useGeneracion({ titulo: "Hojas de conteo de todas las unidades", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "las" });
  const generandoTodas = todas.estado.fase === "en_curso";
  const filas = unidades.unidades_cuota;
  const celdas = columnasDeCuota(filas, unidades.dimensiones);
  const haySedes = filas.some((u) => u.tipo_unidad === "sede");
  const columnas: PulsoTableColumna<ZonaDeCuotas>[] = [
    {
      id: "unidad",
      encabezado: haySedes ? "Sede o zona" : "Zona",
      ancho: 170,
      celda: (u) => <strong>{nombreDeUnidad(u)}</strong>,
      valor: (u) => nombreDeUnidad(u),
    },
    { id: "codigo", encabezado: "Código", ancho: 84, celda: (u) => (u.tipo_unidad === "sede" ? "Sede" : u.ubigeo || u.id_zona), valor: (u) => u.id_zona },
    { id: "n", encabezado: "Entrevistas", ancho: 96, tipo: "cifra", celda: (u) => <b>{formatoConteo(u.n)}</b>, valor: (u) => u.n },
    ...celdas.map((c) => ({
      id: `c-${c.id}`,
      encabezado: c.rotulo,
      ancho: Math.max(92, Math.min(140, c.rotulo.length * 6 + 18)),
      tipo: "cifra" as const,
      celda: (u: ZonaDeCuotas) => {
        const n = cuotaEnUnidad(u, c.id);
        return n == null ? <span className="rec-terr-cuota-no-rige" title="Esta celda no rige en la unidad">{SIN_CIFRA}</span> : formatoConteo(n);
      },
      valor: (u: ZonaDeCuotas) => cuotaEnUnidad(u, c.id),
    })),
    {
      id: "hoja",
      encabezado: "Hoja de conteo",
      ancho: 136,
      celda: (u) => (
        <GenerarEnFila
          titulo={`Hoja de conteo de ${nombreDeUnidad(u)}`}
          formato="pdf"
          articulo="la"
          ariaLabel={`Hoja de conteo de ${nombreDeUnidad(u)}`}
          disabled={unidades.stale}
          generar={() => apiMaterialTerritorialPapel(campaignId, "conteo", { unidad: u.id_zona })}
        >
          <Printer size={13} aria-hidden /> Generar
        </GenerarEnFila>
      ),
    },
  ];
  const cuando = fechaDelEnvio(unidades.enviado_at);
  const catalogo = fraseDelCatalogo(unidades.dimensiones, unidades.filtro_edad);
  return (
    <div className="rec-terr-seccion" data-qa-geometry-group="material-campo/territorial/cuotas-declaradas" data-qa-geometry-contract="intrinsic">
      {unidades.stale ? <AvisoDesactualizada enviadoAt={unidades.enviado_at} /> : null}
      <header className="rec-terr-cabeza">
        <span>
          <h2>{tituloDeUnidades(filas)}</h2>
          <p>
            {resumenDelEnvio(unidades)}
            {`, ${ROTULO_DE_FASE[unidades.fase].toLocaleLowerCase("es-PE")}`}
            {cuando ? `, enviada el ${cuando}` : ""}
          </p>
        </span>
        <PulsoButton
          variant="secondary"
          size="sm"
          disabled={!filas.length || generandoTodas || unidades.stale}
          onClick={() => { void todas.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "conteo", { alcance: "todas" })); }}
        >
          <Printer size={14} aria-hidden /> Hojas de conteo de todas
        </PulsoButton>
      </header>
      {catalogo ? <p className="rec-terr-cuota-catalogo">{catalogo}</p> : null}
      <AvisosDelEnvio avisos={unidades.avisos} />
      <ContenedorEntregable estado={todas.estado} forma="bloque" onCerrar={todas.cerrar} />
      {onFoco && filas.length ? (
        <CuotaPorUnidad campaignId={campaignId} unidades={unidades} foco={foco} onFoco={onFoco} asignacion={asignacion} />
      ) : (
        <>
          <div data-qa-geometry-group="material-campo/territorial/cuotas" data-qa-geometry-contract="intrinsic" data-qa-geometry-capacity="owned">
            <PulsoTable
              columnas={columnas}
              filas={[...filas]}
              idDeFila={(u) => `${u.tipo_unidad}-${u.id_zona}`}
              ariaLabel={tituloDeUnidades(filas)}
              densidad="compacta"
              altoMaximo={100000}
              vacio={<EstadoVacio icono={<MapPinned size={18} />} titulo="El envío no trae unidades de cuota" descripcion="Vuelve a enviarlo desde Hojas de ruta con los distritos y el N fijados." />}
            />
          </div>
          {unidades.fichas.length ? <TablaDeFichas fichas={unidades.fichas} unidades={unidades} /> : null}
          <CentrosPobladosDeCuota centros={unidades.centros_poblados} quienDe={null} />
        </>
      )}
    </div>
  );
}
