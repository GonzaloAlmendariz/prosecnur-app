import { Send } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { TabHeading } from "../../../components/TabHeading";
import type { TabHeadingEstado } from "../../../components/TabHeading";
import { useProjectModules } from "../../project/ProjectModulesContext";
import { usePlannerModos } from "../../estudio/usePlannerModos";
import { useRutaFichaDelEstudio } from "../../estudio/useRutaFichaDelEstudio";
import { FlujoVertical } from "../universidad/ui";
import {
  estadoDelDisenoDeRutas,
  estadoEntregaTerritorial,
  RECORRIDO_TERRITORIAL,
  type EstadoEntregaTerritorial,
} from "./entregaTerritorial";
import "./general.css";

/**
 * Modo `territorial-handoff`: esta mesa no calcula ni reporta, sólo deriva a
 * Hojas de ruta. Por la regla de Gonzalo (2026-11-02), Cálculo de muestra es
 * "de todo menos de territorial aleatorio": ése vive sólo en Hojas de ruta.
 * Por eso la barra de comandos no ofrece Calcular ni Reporte aquí.
 *
 * El modo lo fija el tipo del estudio: salir de esta mesa es cambiar el tipo en
 * la Ficha del estudio (`?panel=estudio`), abierta sobre esta misma vista.
 */
export function TerritorialHandoff({ onOpen }: { onOpen: () => void }) {
  const { modos, error, recargar } = usePlannerModos();
  const { overview } = useProjectModules();
  return (
    <EntregaTerritorial
      estado={estadoEntregaTerritorial(modos, error)}
      disenoDeRutas={estadoDelDisenoDeRutas(overview?.facts.hojas)}
      onOpen={onOpen}
      onReintentar={() => void recargar(true)}
    />
  );
}

/** La mesa con el tipo ya leído (separada para probarla sin pedir nada al servidor). */
export function EntregaTerritorial({
  estado,
  disenoDeRutas,
  onOpen,
  onReintentar,
}: {
  estado: EstadoEntregaTerritorial;
  /** Estado del diseño en Hojas de ruta; sin dato, la cabecera dice Pendiente. */
  disenoDeRutas?: TabHeadingEstado;
  onOpen: () => void;
  onReintentar: () => void;
}) {
  const navigate = useNavigate();
  const ficha = useRutaFichaDelEstudio();
  const irALaFicha = () => navigate(ficha);
  return (
    <div
      className="cmg-territorial"
      data-estado={estado.clave}
      // "false" sólo mientras se lee el tipo (GET /api/planner/modos); con la
      // respuesta o su error publica "true" o "vacio:sin-tipo".
      data-audit-ready={estado.clave === "leyendo" ? "false" : estado.clave === "sin-tipo" ? "vacio:sin-tipo" : "true"}
    >
      {/* El tipo se nombra una sola vez y con el rótulo de la Ficha (Territorial aleatorio o por cuotas). */}
      {estado.clave === "listo" && (
        <p className="cmg-territorial-linea">Tipo fijado en la Ficha del estudio: {estado.tipo}</p>
      )}
      <div className="cmg-territorial-mesa">
        {/* Única sección del modo: sin contador de pestañas y sin antetítulo que repita el título. */}
        <TabHeading
          eyebrow=""
          titulo="Diseño de rutas"
          icono={Send}
          // El diseño se hace en Hojas de ruta: con el tipo leído, la cabecera
          // dice cómo va allí (lista con la muestra seleccionada). Mientras se
          // lee o si falla, no afirma estado.
          estado={estado.clave === "listo" || estado.clave === "sin-tipo" ? disenoDeRutas ?? "pendiente" : undefined}
          detalle="zonas, manzanas y viviendas"
        />
        <div className="cmg-territorial-cuerpo">
          <section
            className="cmv2-handoff"
            aria-labelledby="cmv2-handoff-titulo"
            aria-busy={estado.clave === "leyendo" ? true : undefined}
            data-qa-geometry-group="calc-muestra/territorial-handoff"
            data-qa-geometry-contract="intrinsic"
          >
            <div className="cmv2-handoff-icon" aria-hidden="true"><Send size={20} /></div>
            <CuerpoEntrega estado={estado} onOpen={onOpen} onReintentar={onReintentar} onFicha={irALaFicha} />
          </section>
        </div>
      </div>
    </div>
  );
}

function CuerpoEntrega({
  estado,
  onOpen,
  onReintentar,
  onFicha,
}: {
  estado: EstadoEntregaTerritorial;
  onOpen: () => void;
  onReintentar: () => void;
  onFicha: () => void;
}) {
  if (estado.clave === "leyendo") {
    return <p id="cmv2-handoff-titulo" className="cmg-territorial-titulo" data-qa-geometry-member>Leyendo el tipo del estudio</p>;
  }
  if (estado.clave === "error") {
    return (
      <>
        <p id="cmv2-handoff-titulo" className="cmg-territorial-titulo" data-qa-geometry-member>No se pudo leer el tipo del estudio</p>
        <p className="cmg-territorial-causa" role="alert" data-qa-geometry-member>{estado.mensaje}</p>
        <div className="cmv2-inline-actions" data-qa-geometry-member>
          <button type="button" className="cmv2-primary" onClick={onReintentar}>Reintentar</button>
        </div>
      </>
    );
  }
  if (estado.clave === "sin-tipo") {
    return (
      <>
        <p id="cmv2-handoff-titulo" className="cmg-territorial-titulo" data-qa-geometry-member>El tipo del estudio no está declarado</p>
        <div className="cmv2-inline-actions" data-qa-geometry-member>
          <button type="button" className="cmv2-primary" onClick={onFicha}>Ir a la Ficha</button>
        </div>
      </>
    );
  }
  return (
    <>
      <p id="cmv2-handoff-titulo" className="cmg-territorial-titulo" data-qa-geometry-member>La muestra se diseña en Hojas de ruta</p>
      <div className="cmg-territorial-recorrido" data-qa-geometry-member>
        <FlujoVertical
          etapas={[...RECORRIDO_TERRITORIAL]}
          orientacion="horizontal"
          variante="tarjetas"
          destacada="campo"
          ariaLabel="Recorrido de la muestra"
          geometryGroup="calc-muestra/territorial-recorrido"
          geometryContract="equal"
        />
      </div>
      <div className="cmv2-inline-actions" data-qa-geometry-member>
        <button type="button" className="cmv2-primary" onClick={onOpen}>Abrir Hojas de ruta</button>
        <button type="button" className="cmv2-ghost" onClick={onFicha}>Cambiar el tipo en la Ficha del estudio</button>
      </div>
    </>
  );
}
