import { useCallback, useEffect, useMemo, useState } from "react";

import { causaDelError } from "../../../../../api/cuotasDimensiones";
import {
  getMonitoreoTerritorialDimensiones,
  postMonitoreoTerritorialDimensiones,
  type MapeoDeDimensiones,
} from "../../../../../api/monitoreoTerritorialCuotas";
import { Alert } from "../../../../../components/Alert";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { fmt } from "../rotulos";
import {
  borradorDe,
  cambiosDe,
  filasDeDimensiones,
  opcionDeColumna,
  pendientesDeMapeo,
  ROTULO_DE_COLUMNA,
  valoresEsperados,
  type Borrador,
  type FilaDeDimension,
} from "./dimensionesModelo";
import "./dimensionesCuota.css";

const SIN_COLUMNA = "__sin_columna";

type Lectura = { tipo: "cargando" } | { tipo: "listo"; mapeo: MapeoDeDimensiones } | { tipo: "error"; mensaje: string };
type Guardado = { tipo: "" } | { tipo: "guardando" } | { tipo: "guardado" } | { tipo: "error"; causa: string };

/**
 * Insumos › Mapeo, bloque "Dimensiones de cuota" (ADR 0147 §8). Hojas de ruta declara las dimensiones y las
 * envía; aquí se elige qué columna de la base trae cada una. Sexo y edad se leen de sus variables del mapeo y no
 * se eligen aquí; el número de ficha y el centro poblado aparecen sólo si el envío trae fichas o áreas.
 *
 * Sólo se dibuja si el envío de la fase declara dimensiones: en un envío heredado no hay nada que atar.
 *
 * Contrato de Superficie: C1 `territorial-insumos-mapeo-dimensiones` (lista `equal` de filas); C3 el vacío de
 * columnas tiene su texto; C4 vive en la columna derecha, que es la dueña de su scroll.
 */
export function DimensionesDeCuota({ version }: { version: string }) {
  const [lectura, setLectura] = useState<Lectura>({ tipo: "cargando" });
  const [borrador, setBorrador] = useState<Borrador>({});
  const [guardado, setGuardado] = useState<Guardado>({ tipo: "" });

  useEffect(() => {
    let vigente = true;
    setLectura({ tipo: "cargando" });
    getMonitoreoTerritorialDimensiones()
      .then((mapeo) => {
        if (!vigente) return;
        setLectura({ tipo: "listo", mapeo });
        setBorrador(borradorDe(filasDeDimensiones(mapeo)));
      })
      .catch((e: unknown) => { if (vigente) setLectura({ tipo: "error", mensaje: causaDelError(e, "No se pudo leer el mapeo de dimensiones.") }); });
    return () => { vigente = false; };
  }, [version]);

  const mapeo = lectura.tipo === "listo" ? lectura.mapeo : null;
  const filas = useMemo(() => filasDeDimensiones(mapeo), [mapeo]);
  const cambios = useMemo(() => cambiosDe(filas, borrador), [filas, borrador]);
  const hayCambios = Object.keys(cambios).length > 0;

  const guardar = useCallback(() => {
    if (!mapeo || !hayCambios) return;
    setGuardado({ tipo: "guardando" });
    postMonitoreoTerritorialDimensiones({ fase: mapeo.fase || undefined, mapeo: cambios })
      .then((nuevo) => {
        setLectura({ tipo: "listo", mapeo: nuevo });
        setBorrador(borradorDe(filasDeDimensiones(nuevo)));
        setGuardado({ tipo: "guardado" });
      })
      .catch((e: unknown) => setGuardado({ tipo: "error", causa: causaDelError(e, "No se pudo guardar el mapeo de dimensiones.") }));
  }, [cambios, hayCambios, mapeo]);

  if (lectura.tipo === "cargando") return null;
  if (lectura.tipo === "error") {
    return (
      <BloqueDeMonitoreo marco="kit" className="mon-ins-panel" aria-labelledby="mon-ins-dimensiones" titulo="Dimensiones de cuota" tituloId="mon-ins-dimensiones">
        <p className="mon-ins-base">{lectura.mensaje}</p>
      </BloqueDeMonitoreo>
    );
  }
  // Sin dimensiones declaradas queda la columna operativa que aplique (el centro poblado de la muestra rural, ADR 0158 §9).
  if (!filas.length || (!lectura.mapeo.declarado && !filas.some((f) => f.tipo === "operativa"))) return null;
  const titulo = lectura.mapeo.declarado ? "Dimensiones de cuota" : "Columna del centro poblado";

  const pendientes = pendientesDeMapeo(filas);
  const opciones = lectura.mapeo.columnas.map(opcionDeColumna);
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-ins-panel mon-ins-dimensiones"
      aria-labelledby="mon-ins-dimensiones"
      data-qa-geometry-group="territorial-insumos-mapeo-dimensiones-bloque"
      data-qa-geometry-contract="intrinsic"
      titulo={titulo}
      tituloId="mon-ins-dimensiones"
      bajada={pendientes ? `${fmt(pendientes)} sin columna` : "Todas con su columna"}
      acciones={(
        <button
          data-estilo-propio
          type="button"
          className="mon-ins-boton is-primario"
          disabled={!hayCambios || guardado.tipo === "guardando"}
          onClick={guardar}
        >
          {guardado.tipo === "guardando" ? "Guardando" : guardado.tipo === "guardado" && !hayCambios ? "Guardado" : "Guardar"}
        </button>
      )}
    >
      {guardado.tipo === "error" ? <Alert kind="error">{guardado.causa}</Alert> : null}
      <ul className="mon-ins-dim-lista" data-qa-geometry-group="territorial-insumos-mapeo-dimensiones" data-qa-geometry-contract="intrinsic">
        {filas.map((f) => (
          <FilaDimension
            key={f.clave}
            fila={f}
            valor={borrador[f.clave] ?? ""}
            opciones={opciones}
            deshabilitado={guardado.tipo === "guardando"}
            onCambiar={(v) => { setBorrador((b) => ({ ...b, [f.clave]: v })); setGuardado({ tipo: "" }); }}
          />
        ))}
      </ul>
      {!opciones.length ? <p className="mon-ins-base">La base de la fase aún no tiene columnas que elegir.</p> : null}
    </BloqueDeMonitoreo>
  );
}

export function FilaDimension({ fila, valor, opciones, deshabilitado, onCambiar }: {
  fila: FilaDeDimension;
  valor: string;
  opciones: ReturnType<typeof opcionDeColumna>[];
  deshabilitado: boolean;
  onCambiar: (columna: string) => void;
}) {
  const valores = valoresEsperados(fila);
  const id = `mon-ins-dim-${fila.clave.replace(/[^a-z0-9_-]/gi, "")}`;
  return (
    <li className={`mon-ins-dim${fila.estado === "mapeada" ? "" : " is-falta"}`} aria-labelledby={`${id}-nombre`}>
      <span className="mon-ins-dim-cabeza">
        <b id={`${id}-nombre`}>{fila.etiqueta}</b>
        <EstadoChip label={ROTULO_DE_COLUMNA[fila.estado]} tone={fila.estado === "mapeada" ? "success" : "warn"} />
      </span>
      {fila.etiquetaPregunta ? <span className="mon-ins-dim-pregunta">"{fila.etiquetaPregunta}"</span> : null}
      {valores ? <span className="mon-ins-dim-nota">Valores esperados: {valores}</span> : null}
      {fila.editable ? (
        <PulsoSelect
          size="sm"
          id={id}
          ariaLabel={`Columna de ${fila.etiqueta}`}
          value={valor || SIN_COLUMNA}
          disabled={deshabilitado}
          options={[
            { value: SIN_COLUMNA, label: "Sin columna" },
            // Una columna guardada que la base ya no trae se sigue viendo, para cambiarla.
            ...(valor && !opciones.some((o) => o.value === valor) ? [{ value: valor, label: `${valor} (no está en la base)`, textValue: valor }] : []),
            ...opciones,
          ]}
          onValueChange={(v) => onCambiar(v === SIN_COLUMNA ? "" : v)}
        />
      ) : (
        <span className="mon-ins-dim-nota">
          {fila.origen}
          {fila.columna ? <>: <span className="mon-ins-clave">{fila.columna}</span></> : ", que aún no tiene columna"}
        </span>
      )}
    </li>
  );
}
