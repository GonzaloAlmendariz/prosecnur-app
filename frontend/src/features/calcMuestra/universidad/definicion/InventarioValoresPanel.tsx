/**
 * "Inventario de valores únicos" (oleada 3b, 5.8): una fila por columna
 * mapeada en Variables, con sus valores distintos, sus vacíos y el valor más
 * frecuente, leídos del archivo con explorar-base. Solo se piden las columnas
 * mapeadas, una petición por hoja; cada petición se aborta si cambia el
 * mapeo o la pestaña se desmonta.
 */
import { useEffect, useMemo, useState } from "react";
import { Database, ListChecks } from "lucide-react";
import type { CalcMuestraWorkspace } from "../../../../api/client";
import {
  apiCalcMuestraExplorarBase,
  type ExploradorBasePerfil,
} from "../../../../api/calcMuestraExploradorBase";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { EmptyState } from "../../../../components/States";
import { Panel } from "../../../../components/Panel";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { fmtInt } from "../../sharedCore";
import {
  filasInventarioValores,
  planInventarioValores,
  type FilaInventarioValores,
  type PeticionInventario,
} from "../marco/inventarioUnicosModel";

const NOTA_ESTADO: Record<Exclude<FilaInventarioValores["estado"], "leida">, string> = {
  pendiente: "Leyendo",
  "fuera-de-hoja": "No está en la hoja declarada",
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
  // Las peticiones viajan como texto: el workspace cambia de identidad en cada
  // render y el efecto solo debe relanzarse si cambia lo que se pide.
  const peticionesJson = JSON.stringify(plan.peticiones);
  const [perfiles, setPerfiles] = useState<Record<string, ExploradorBasePerfil>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(() => plan.peticiones.length > 0);

  useEffect(() => {
    const peticiones = JSON.parse(peticionesJson) as PeticionInventario[];
    if (!peticiones.length) {
      setPerfiles({});
      setError(null);
      setCargando(false);
      return;
    }
    const control = new AbortController();
    setCargando(true);
    setError(null);
    Promise.all(
      peticiones.map((peticion) =>
        apiCalcMuestraExplorarBase(
          { file_id: peticion.fileId, sheet: peticion.sheet, top: 1 },
          { signal: control.signal },
        ).then((perfil) => [peticion.clave, perfil] as const),
      ),
    )
      .then((pares) => {
        setPerfiles(Object.fromEntries(pares));
        setCargando(false);
      })
      .catch((e: unknown) => {
        if (control.signal.aborted) return;
        setPerfiles({});
        setCargando(false);
        setError(e instanceof Error ? e.message : "No se pudo leer la base declarada.");
      });
    return () => control.abort();
  }, [peticionesJson]);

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
        />
      )}
    </Panel>
  );
}
