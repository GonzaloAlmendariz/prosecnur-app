/**
 * "Inventario de valores únicos" (oleada 3b, 5.8): una fila por columna
 * mapeada en Variables, con sus valores distintos, sus vacíos y el valor más
 * frecuente, leídos del archivo con explorar-base. Solo se piden las columnas
 * mapeadas, una petición por hoja (`usePerfilesDeBases`). La tabla no tiene
 * scroll propio: crece con sus filas y la pestaña es el dueño del scroll.
 */
import { useMemo } from "react";
import { Database, ListChecks } from "lucide-react";
import type { CalcMuestraWorkspace } from "../../../../api/client";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { EmptyState } from "../../../../components/States";
import { Panel } from "../../../../components/Panel";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { fmtInt } from "../../sharedCore";
import {
  filasInventarioValores,
  planInventarioValores,
  type FilaInventarioValores,
} from "../marco/inventarioUnicosModel";
import { usePerfilesDeBases } from "./usePerfilesDeBases";

/** Sin tope de alto: la tabla crece con sus filas y el scroll es de la pestaña (C4). */
const SIN_TOPE_DE_ALTO = 1_000_000;

const NOTA_ESTADO: Record<Exclude<FilaInventarioValores["estado"], "leida">, string> = {
  pendiente: "Leyendo",
  "fuera-de-hoja": "No está en la hoja declarada",
  // El motor no perfila identificadores, datos personales ni columnas vacías.
  "sin-perfil": "Columna identificadora o vacía: no se perfila",
  "sin-archivo": "Ninguna base declarada la trae",
};

const COLUMNAS: readonly PulsoTableColumna<FilaInventarioValores>[] = [
  {
    id: "columna",
    encabezado: "Columna",
    ancho: 220,
    celda: (fila) => (
      <span className="cmv2-invv-columna">
        <b>{fila.columna}</b>
        <small>{fila.rotulo}</small>
      </span>
    ),
    valor: (fila) => fila.columna,
  },
  {
    id: "unicos",
    encabezado: "Únicos",
    ancho: 90,
    tipo: "cifra",
    celda: (fila) => (fila.unicos == null ? "" : fmtInt(fila.unicos)),
    valor: (fila) => fila.unicos,
  },
  {
    id: "vacios",
    encabezado: "Vacíos",
    ancho: 90,
    tipo: "cifra",
    celda: (fila) => (fila.vacios == null ? "" : fmtInt(fila.vacios)),
    valor: (fila) => fila.vacios,
  },
  {
    id: "frecuente",
    encabezado: "Más frecuente",
    ancho: 280,
    celda: (fila) => {
      if (fila.estado !== "leida") return <span className="cmv2-invv-nota">{NOTA_ESTADO[fila.estado]}</span>;
      if (fila.tipo === "numerica") return <span className="cmv2-invv-nota">Numérica</span>;
      return fila.masFrecuente ?? "";
    },
    valor: (fila) => fila.masFrecuente,
  },
];

export function InventarioValoresPanel({ workspace }: { workspace: CalcMuestraWorkspace }) {
  const plan = useMemo(() => planInventarioValores(workspace), [workspace]);
  const { perfiles, cargando, error } = usePerfilesDeBases(plan, { top: 1 });

  const filas = filasInventarioValores(plan, perfiles);
  const sinMapeo = filas.length === 0;

  return (
    <Panel
      className="cmv2-invv"
      aria-labelledby="cmv2-invv-titulo"
      title={<span id="cmv2-invv-titulo">Inventario de valores únicos</span>}
      data-surface-group="calc-muestra-datos"
      data-surface-contract="inventario-valores"
      data-qa-geometry-group="calc-muestra/consistencia-inventario"
      data-qa-geometry-contract="intrinsic"
      data-audit-ready={sinMapeo ? "vacio:sin-columnas-mapeadas" : error ? "vacio:base-ilegible" : "true"}
    >
      {sinMapeo ? (
        <EmptyState
          variant="inline"
          icon={<ListChecks size={18} aria-hidden="true" />}
          title="Sin columnas mapeadas"
          hint="Confirma las columnas en Datos → Variables y aquí verás sus valores distintos y sus vacíos."
        />
      ) : error ? (
        <EmptyState
          variant="inline"
          icon={<Database size={18} aria-hidden="true" />}
          title="No se pudo leer la base declarada"
          hint={error}
        />
      ) : cargando ? (
        <CargaDeBloque label="Leyendo las columnas mapeadas" />
      ) : (
        <PulsoTable
          columnas={COLUMNAS}
          filas={filas}
          idDeFila={(fila) => `${fila.rol}:${fila.columna}`}
          ariaLabel="Inventario de valores únicos"
          densidad="compacta"
          altoMaximo={SIN_TOPE_DE_ALTO}
        />
      )}
    </Panel>
  );
}
