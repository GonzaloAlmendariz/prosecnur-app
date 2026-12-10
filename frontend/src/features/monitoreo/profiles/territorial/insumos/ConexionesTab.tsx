import { memo, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { PlugZap } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { MonitoreoState, MonitoreoTerritorialDashboard, MonitoreoTerritorialPhase } from "../../../../../api/client";
import { construirConexiones } from "./conexionesModel";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";
import { construirTableroDeConexiones } from "./conexionesTablero";
import { MuestraDeCampo, TablaDeConexiones } from "./FuenteDeConexion";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { useMuestraEnviada } from "./useMuestraEnviada";
import { PanelConectarFuente } from "../../../fuentes/PanelConectarFuente";
import "./insumos.css";
import "./conexiones.css";

/**
 * Insumos › Conexiones (territorial.md §3.1): una tabla de fuentes con su
 * estado, lo que trajo y sus lecturas, y al costado la muestra que llega de
 * Hojas de ruta. «Traer nuevas» y «Traer todo de nuevo» son las del modo;
 * releer la ficha, cambiar o conectar un formulario siguen en «Administrar
 * fuentes» (`panel=consola`). Presentación en `conexionesTablero.ts`.
 *
 * Contrato de Superficie: C1 `territorial-insumos-conexiones` (intrínseco: la
 * vista mide lo que trae y desplaza con el área de trabajo).
 */
function ConexionesTabImpl({
  reports,
  avance = null,
  consultas = null,
  state,
  phase,
  ocupado,
  onTraerNuevas,
  onTraerTodo,
  onAdministrar,
  onStateChange,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  avance?: MonitoreoTerritorialDashboard | null;
  consultas?: MonitoreoTerritorialDashboard | null;
  state: MonitoreoState | null;
  phase: MonitoreoTerritorialPhase;
  ocupado: boolean;
  onTraerNuevas?: () => void;
  onTraerTodo?: () => void;
  onAdministrar: () => void;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const porCuotas = useEnvioPorCuotas();
  const modelo = useMemo(() => construirConexiones(state, reports, phase, { avance, consultas }, porCuotas), [avance, consultas, phase, porCuotas, reports, state]);
  const tablero = useMemo(() => construirTableroDeConexiones(modelo), [modelo]);
  const navigate = useNavigate();
  const muestraEnviada = useMuestraEnviada(`${phase}:${reports?.generated_at ?? ""}`);
  // El panel guiado: ofrece los formularios del estudio (encuesta de la fase y el consolidado de control) antes que la
  // dirección pegada. La consola de "Releer ficha o cambiar formulario" queda para lo que el panel no hace.
  const conectar = (secundario: boolean) => (
    <PanelConectarFuente
      sources={state?.sources ?? []}
      familia="territorial"
      actoresSugeridos={[]}
      fase={phase}
      secundario={secundario}
      onStateChange={onStateChange}
    />
  );

  if (!modelo.conFuenteDeCampo) {
    return (
      <section className="mon-ins mon-ins--vacio" data-audit-ready="vacio:sin-fuente" aria-label="Conexiones">
        <div className="mon-ins-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<PlugZap size={18} />}
            titulo="Sin formulario de Kobo para la fase Campo"
            descripcion="Conecta el formulario de Kobo de la fase para leer sus respuestas."
            accion={conectar(false)}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className="mon-cnx"
      aria-label="Conexiones"
      data-audit-ready="monitoreo-territorial-insumos-conexiones"
      data-qa-geometry-group="territorial-insumos-conexiones"
      data-qa-geometry-contract="intrinsic"
    >
      <TablaDeConexiones
        fuentes={tablero.fuentes}
        ocupado={ocupado}
        onTraerNuevas={onTraerNuevas}
        onTraerTodo={onTraerTodo}
        onAdministrar={onAdministrar}
        conectar={conectar(true)}
      />
      <MuestraDeCampo
        cifras={tablero.muestra}
        muestraEnviada={muestraEnviada}
        onReenviar={() => navigate("/hojas-ruta?seccion=seleccion&panel=salidas")}
      />
    </section>
  );
}

export const ConexionesTab = memo(ConexionesTabImpl);
