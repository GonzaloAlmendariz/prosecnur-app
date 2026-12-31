import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { Panel } from "../../../components/Panel";
import { AvisosDelSistema } from "./AvisosDelSistema";
import { OPCIONES_DE_TAMANO, useTamanoInterfaz } from "./tamanoInterfaz";

/** Ajustes, Pantalla: el tamaño de toda la interfaz, con una muestra que cambia al elegir. */
export function SeccionPantalla() {
  const [tamano, setTamano] = useTamanoInterfaz();
  const escritorio = typeof window !== "undefined" && Boolean(window.prosecnurApi?.tamanoInterfaz);
  return (
    <div className="ajustes-seccion">
      <Panel
        className="ajustes-grupo"
        aria-labelledby="ajustes-tamano"
        title={<span id="ajustes-tamano">Tamaño de la interfaz</span>}
        hint="Textos, botones y tablas de toda la app."
      >
        <GlidingRadioGroup
          value={tamano}
          options={OPCIONES_DE_TAMANO}
          getOptionValue={(opcion) => opcion.valor}
          onValueChange={setTamano}
          className="pulso-segmentado ajustes-tamano-opciones"
          aria-label="Tamaño de la interfaz"
        >
          {(opcion) => (
            <span className="ajustes-tamano-opcion">
              <span className="ajustes-tamano-letra" style={{ fontSize: `${Math.round(14 * opcion.valor)}px` }} aria-hidden="true">Aa</span>
              <span>{opcion.rotulo}</span>
              <small>{opcion.porcentaje}</small>
            </span>
          )}
        </GlidingRadioGroup>
        <p className="ajustes-nota">
          {escritorio
            ? "Rige para todos los proyectos en este equipo. En el menú Ver están también Acercar y Alejar."
            : "Rige solo en este navegador."}
        </p>
      </Panel>
      <AvisosDelSistema />
    </div>
  );
}
