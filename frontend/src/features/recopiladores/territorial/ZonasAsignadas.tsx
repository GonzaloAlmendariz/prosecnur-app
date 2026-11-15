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

import type { AsignacionTerritorial, FichaDeCuotas, ZonaDeCuotas } from "../../../api/materialTerritorial";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { SIN_CIFRA } from "../../../lib/formatoNumero";
import { ClipboardList, MapPinned } from "../../../vendor/lucide-react";
import { Panel } from "../../../components/Panel";
import { destinoDeFicha, encuestadoresPorUnidad, rangoDeFicha } from "./modeloCuotas";

type Fila = { zona: ZonaDeCuotas; encuestadores: string[] };
type FilaDeFicha = { ficha: FichaDeCuotas; encuestadores: string[] };

const quien = (encuestadores: string[]) => (encuestadores.length ? encuestadores.join(", ") : <span className="rec-terr-sin-asignar">Sin asignar</span>);
const estado = (encuestadores: string[], cubierta: string) => (
  <span className="rec-terr-pieza-estado" data-estado={encuestadores.length ? "listo" : undefined}>{encuestadores.length ? cubierta : "Sin encuestador"}</span>
);

const columnasDeZonas = (conSedes: boolean): PulsoTableColumna<Fila>[] => [
  { id: "zona", encabezado: conSedes ? "Sede o zona" : "Zona", ancho: 240, celda: ({ zona }) => <strong>{zona.nombre}</strong> },
  { id: "codigo", encabezado: "Código", ancho: 110, celda: ({ zona }) => zona.id_zona },
  { id: "n", encabezado: "Entrevistas", ancho: 110, tipo: "cifra", celda: ({ zona }) => zona.n.toLocaleString("es-PE") },
  { id: "quien", encabezado: "Encuestador", ancho: 260, celda: ({ encuestadores }) => quien(encuestadores) },
  { id: "estado", encabezado: "Estado", ancho: 150, celda: ({ encuestadores }) => estado(encuestadores, "Cubierta") },
];

const columnasDeFichas = (conEstrato: boolean): PulsoTableColumna<FilaDeFicha>[] => [
  { id: "ficha", encabezado: "Ficha", ancho: 84, celda: ({ ficha }) => <strong>{ficha.label}</strong> },
  { id: "destino", encabezado: "Zona o área", ancho: 170, celda: ({ ficha }) => destinoDeFicha(ficha) },
  { id: "rango", encabezado: "Encuestas", ancho: 100, tipo: "cifra", celda: ({ ficha }) => rangoDeFicha(ficha) || SIN_CIFRA },
  ...(conEstrato ? [{ id: "estrato", encabezado: "Estrato", ancho: 150, celda: ({ ficha }: FilaDeFicha) => ficha.estrato_rotulo || SIN_CIFRA }] : []),
  { id: "quien", encabezado: "Encuestador", ancho: 240, celda: ({ encuestadores }) => quien(encuestadores) },
  { id: "estado", encabezado: "Estado", ancho: 140, celda: ({ encuestadores }) => estado(encuestadores, "Asignada") },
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

type Props = { zonas: readonly ZonaDeCuotas[]; fichas?: readonly FichaDeCuotas[]; asignacion: AsignacionTerritorial | null };

export function ZonasAsignadas({ zonas, fichas = [], asignacion }: Props) {
  if (fichas.length) {
    const filas = filasDeFichas(fichas, asignacion);
    const sin = filas.filter((f) => !f.encuestadores.length).length;
    return (
      <Panel
        className="rec-terr-zonas-asignadas"
        data-qa-geometry-group="material-campo/territorial/zonas-asignadas"
        data-qa-geometry-contract="intrinsic"
        title={<><ClipboardList size={16} aria-hidden /> Quién lleva cada ficha</>}
        hint={sin ? `${sin.toLocaleString("es-PE")} de ${filas.length.toLocaleString("es-PE")} fichas sin encuestador` : `Las ${filas.length.toLocaleString("es-PE")} fichas tienen encuestador`}
      >
        <PulsoTable
          columnas={columnasDeFichas(fichas.some((f) => f.estrato_rotulo))}
          filas={filas}
          idDeFila={(f) => f.ficha.unit_id}
          ariaLabel="Encuestadores por ficha"
          densidad="compacta"
          altoMaximo={100000}
        />
      </Panel>
    );
  }
  const filas = filasDeZonas(zonas, asignacion);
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
      hint={sinEncuestador ? `${sinEncuestador.toLocaleString("es-PE")} de ${filas.length.toLocaleString("es-PE")} ${unidad} sin encuestador` : `Las ${filas.length.toLocaleString("es-PE")} ${unidad} tienen encuestador`}
    >
      <PulsoTable columnas={columnasDeZonas(conSedes)} filas={filas} idDeFila={(f) => f.zona.id_zona} ariaLabel={`Encuestadores por ${conSedes ? "sede o zona" : "zona"}`} densidad="compacta" altoMaximo={100000} />
    </Panel>
  );
}
