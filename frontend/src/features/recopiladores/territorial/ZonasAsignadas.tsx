// Territorial por cuotas › Entrega (revamp v5, ADR 0125 A1): quién cubre cada zona, leído
// de la asignación guardada (`id_manzana` = id de la zona). Las zonas sin encuestador van
// primero, como pendientes. Se asigna con el Excel para campo (encuestador ↔ zona, con su
// parte); aquí no se edita.
//
// ADR 0147: si la cuota va en la sede, la unidad es la sede; si el envío trae fichas, lo que
// se asigna es la ficha (encuestador ↔ ficha), con su rango de encuestas y su estrato.
//
// Contrato de Superficie: C1 `material-campo/territorial/zonas-asignadas` (intrinsic); la
// tabla del kit no fija alto, el scroll es del panel de la sección.

import type { AsignacionTerritorial, FichaDeCuotas, IntegranteEquipo, ZonaDeCuotas } from "../../../api/materialTerritorial";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { SIN_CIFRA } from "../../../lib/formatoNumero";
import { ClipboardList, MapPinned } from "../../../vendor/lucide-react";
import { Panel } from "../../../components/Panel";
import { codigoDeZona } from "./modeloAsignacion";
import { destinoDeFicha, encuestadoresPorUnidad, nombreDeUnidad, rangoDeFicha } from "./modeloCuotas";

/** Entrega › Encuestador por zona (etapa 10): el selector de cada zona, que guarda al elegir. */
export type AsignarZona = {
  equipo: readonly IntegranteEquipo[];
  guardando: boolean;
  onAsignar: (idZona: string, codigo: string) => void;
};

const SIN_ENCUESTADOR = "__sin_encuestador";

type Fila = { zona: ZonaDeCuotas; encuestadores: string[] };
type FilaDeFicha = { ficha: FichaDeCuotas; encuestadores: string[] };

// El estado ya lo dice el encuestador: una columna "Asignada" en verde por fila repetía el dato y teñía la tabla
// entera. Sólo lo pendiente lleva color.
// Mientras se lee la asignación no se sabe quién lleva cada unidad: la celda queda vacía, no "Sin encuestador".
const quien = (encuestadores: string[], leyendo = false) => (encuestadores.length
  ? encuestadores.join(", ")
  : leyendo ? null : <span className="rec-terr-sin-asignar" data-pendiente="">Sin encuestador</span>);

/** El selector de la zona; con dos o más personas que la reparten, los nombres: la parte se cambia en el Excel. */
function SelectorDeZona({ zona, encuestadores, asignacion, asignar }: Fila & { asignacion: AsignacionTerritorial | null; asignar: AsignarZona }) {
  const actual = codigoDeZona(asignacion, zona.id_zona);
  if (actual === null) return <span title="La reparten dos o más personas; su parte se cambia en el Excel para campo">{encuestadores.join(", ")}</span>;
  return (
    <PulsoSelect
      size="sm"
      ariaLabel={`Encuestador de ${nombreDeUnidad(zona)}`}
      value={actual || SIN_ENCUESTADOR}
      disabled={asignar.guardando}
      options={[
        { value: SIN_ENCUESTADOR, label: "Sin encuestador" },
        ...asignar.equipo.map((e) => ({ value: e.codigo, label: e.nombre ? `${e.nombre} (${e.codigo})` : e.codigo, textValue: `${e.codigo} ${e.nombre}` })),
      ]}
      onValueChange={(v) => asignar.onAsignar(zona.id_zona, v === SIN_ENCUESTADOR ? "" : v)}
    />
  );
}

const columnasDeZonas = (conSedes: boolean, leyendo: boolean, asignacion: AsignacionTerritorial | null, asignar: AsignarZona | null): PulsoTableColumna<Fila>[] => [
  { id: "zona", encabezado: conSedes ? "Sede o zona" : "Zona", ancho: 240, celda: ({ zona }) => <strong>{nombreDeUnidad(zona)}</strong> },
  { id: "codigo", encabezado: "Código", ancho: 110, celda: ({ zona }) => zona.id_zona },
  { id: "n", encabezado: "Entrevistas", ancho: 110, tipo: "cifra", celda: ({ zona }) => zona.n.toLocaleString("es-PE") },
  {
    id: "quien",
    encabezado: "Encuestador",
    ancho: 280,
    celda: (f) => (asignar && !leyendo ? <SelectorDeZona {...f} asignacion={asignacion} asignar={asignar} /> : quien(f.encuestadores, leyendo)),
  },
];

const columnasDeFichas = (conEstrato: boolean, leyendo: boolean): PulsoTableColumna<FilaDeFicha>[] => [
  { id: "ficha", encabezado: "Ficha", ancho: 84, celda: ({ ficha }) => <strong>{ficha.label}</strong> },
  { id: "destino", encabezado: "Zona o área", ancho: 170, celda: ({ ficha }) => destinoDeFicha(ficha) },
  { id: "rango", encabezado: "Encuestas", ancho: 100, tipo: "cifra", celda: ({ ficha }) => rangoDeFicha(ficha) || SIN_CIFRA },
  ...(conEstrato ? [{ id: "estrato", encabezado: "Estrato", ancho: 150, celda: ({ ficha }: FilaDeFicha) => ficha.estrato_rotulo
    // La muestra puede estratificar solo algunas zonas (en la práctica, Cusco por lugar de nacimiento y Lima sin
    // estrato): la ficha de una zona sin estrato lo dice en vez de quedar con una raya.
    || <span className="rec-terr-sin-asignar" title="La muestra no estratifica esta zona o área">Sin estrato</span> }] : []),
  { id: "quien", encabezado: "Encuestador", ancho: 240, celda: ({ encuestadores }) => quien(encuestadores, leyendo) },
];

const pendientesPrimero = <T extends { encuestadores: string[] }>(filas: T[]): T[] => [
  ...filas.filter((f) => !f.encuestadores.length),
  ...filas.filter((f) => f.encuestadores.length),
];

/** Filas por zona; las que no tienen encuestador, primero. Puro para probarlo. */
export function filasDeZonas(zonas: readonly ZonaDeCuotas[], asignacion: AsignacionTerritorial | null): Fila[] {
  const porZona = encuestadoresPorUnidad(asignacion);
  return pendientesPrimero(zonas.map((zona) => ({ zona, encuestadores: porZona.get(zona.id_zona) ?? [] })));
}

/** Filas por ficha (encuestador ↔ ficha); las que no tienen encuestador, primero. */
export function filasDeFichas(fichas: readonly FichaDeCuotas[], asignacion: AsignacionTerritorial | null): FilaDeFicha[] {
  const porFicha = encuestadoresPorUnidad(asignacion);
  return pendientesPrimero(fichas.map((ficha) => ({ ficha, encuestadores: porFicha.get(ficha.unit_id) ?? [] })));
}

type Props = {
  zonas: readonly ZonaDeCuotas[];
  fichas?: readonly FichaDeCuotas[];
  asignacion: AsignacionTerritorial | null;
  /** La asignación todavía no llegó: no se pinta ninguna unidad como "Sin encuestador". */
  leyendo?: boolean;
  /** La lectura falló: tampoco se sabe quién lleva cada unidad; se dice y la celda queda vacía. */
  sinLectura?: boolean;
  /** Con él, cada zona se asigna con su selector (sin fichas); las filas no se reordenan al elegir. */
  asignar?: AsignarZona | null;
};

export function ZonasAsignadas({ zonas, fichas = [], asignacion, leyendo: cargando = false, sinLectura = false, asignar = null }: Props) {
  // Sin asignación leída (cargando o con error) no se afirma que falte encuestador.
  const leyendo = cargando || sinLectura;
  const pistaSinDatos = sinLectura ? "No se pudo leer la asignación guardada" : "Leyendo la asignación guardada";
  if (fichas.length) {
    const filas = filasDeFichas(fichas, asignacion);
    const sin = filas.filter((f) => !f.encuestadores.length).length;
    return (
      <Panel
        className="rec-terr-zonas-asignadas"
        data-qa-geometry-group="material-campo/territorial/zonas-asignadas"
        data-qa-geometry-contract="intrinsic"
        title={<><ClipboardList size={16} aria-hidden /> Quién lleva cada ficha</>}
        hint={leyendo ? pistaSinDatos : sin ? `${sin.toLocaleString("es-PE")} de ${filas.length.toLocaleString("es-PE")} fichas sin encuestador` : `Las ${filas.length.toLocaleString("es-PE")} fichas tienen encuestador`}
      >
        <PulsoTable
          columnas={columnasDeFichas(fichas.some((f) => f.estrato_rotulo), leyendo)}
          filas={filas}
          idDeFila={(f) => f.ficha.unit_id}
          ariaLabel="Encuestadores por ficha"
          densidad="compacta"
          altoMaximo={100000}
        />
      </Panel>
    );
  }
  // Con selector, la fila no salta de lugar al elegir: van en el orden del envío.
  const porZona = encuestadoresPorUnidad(asignacion);
  const filas = asignar ? zonas.map((zona) => ({ zona, encuestadores: porZona.get(zona.id_zona) ?? [] })) : filasDeZonas(zonas, asignacion);
  const sinEncuestador = filas.filter((f) => !f.encuestadores.length).length;
  const conSedes = zonas.some((z) => z.tipo_unidad === "sede");
  const unidad = conSedes ? (zonas.every((z) => z.tipo_unidad === "sede") ? "sedes" : "unidades") : "zonas";
  return (
    // Vista faro (2 nov 2026): la tabla vive en su tarjeta con cabecera, como el resto de la Entrega.
    <Panel
      className="rec-terr-zonas-asignadas"
      data-qa-geometry-group="material-campo/territorial/zonas-asignadas"
      data-qa-geometry-contract="intrinsic"
      title={<><MapPinned size={16} aria-hidden /> {conSedes ? (unidad === "sedes" ? "Quién cubre cada sede" : "Quién cubre cada sede o zona") : "Quién cubre cada zona"}</>}
      hint={leyendo ? pistaSinDatos : sinEncuestador ? `${sinEncuestador.toLocaleString("es-PE")} de ${filas.length.toLocaleString("es-PE")} ${unidad} sin encuestador` : `Las ${filas.length.toLocaleString("es-PE")} ${unidad} tienen encuestador`}
    >
      <PulsoTable columnas={columnasDeZonas(conSedes, leyendo, asignacion, asignar)} filas={filas} idDeFila={(f) => f.zona.id_zona} ariaLabel={`Encuestadores por ${conSedes ? "sede o zona" : "zona"}`} densidad="compacta" altoMaximo={100000} />
    </Panel>
  );
}
