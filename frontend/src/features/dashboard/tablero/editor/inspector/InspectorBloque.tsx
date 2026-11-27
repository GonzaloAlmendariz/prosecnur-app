/**
 * Inspector de un bloque: cabecera con la maqueta del tipo, su nombre, el tamaño
 * y el título, y cuatro grupos en pestañas reales, en una sola fila que no salta
 * de línea: Datos (qué muestra), Filtros (a quién se limita, en sus tres niveles),
 * Formato (cómo se ve) e Interacción (cómo responde, con la animación).
 * Prototipo aprobado, `22-v14-maq-inspector-bloque-datos` y `lado/05`.
 */

import { useId } from "react";
import { GlidingTabList } from "../../../../../components/GlidingTabList";
import { tituloDelBloque } from "../../bloques/BloqueMarco";
import { nombreDelTipoDeBloque } from "../../modelo/catalogo";
import { esTituloDeSeccion } from "../../modelo/estiloDeBloque";
import type { CargaDeBloque, ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { MaquetaDeTipo } from "../maquetas/MaquetaDeTipo";
import "../controles/controles.css";
import { GrupoAspecto } from "./GrupoAspecto";
import { Animacion } from "./Animacion";
import { GrupoDatos } from "./GrupoDatos";
import { Interaccion } from "./Interaccion";
import { PestanaFiltros } from "./filtros/PestanaFiltros";
import { usePestanaDelInspector, type PestanaDelInspector } from "./usePestanaDelInspector";
import { useCapasVigentes } from "../../estado/baseVigente";
import { useBasesDeLaVista } from "../../estado/useBases";

type Grupo = PestanaDelInspector;
const GRUPOS: { clave: Grupo; nombre: string }[] = [
  { clave: "datos", nombre: "Datos" },
  { clave: "filtros", nombre: "Filtros" },
  { clave: "formato", nombre: "Formato" },
  { clave: "interaccion", nombre: "Interacción" },
];

export type InspectorBloqueProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
};

export function InspectorBloque(props: InspectorBloqueProps) {
  const { bloque, tablero } = props;
  const capas = useCapasVigentes(tablero);
  const grupo = usePestanaDelInspector((s) => s.pestana);
  const setGrupo = usePestanaDelInspector((s) => s.abrir);
  const id = useId();
  const nombreDelTipo = nombreDelTipoDeBloque(bloque);
  const listas = useBasesDeLaVista(tablero).listas?.[capas.base_datos];
  const titulo = tituloDelBloque(bloque, capas.rotulos, listas);
  return (
    <>
      <header className="tablero-insp-cab">
        <span className="tablero-insp-cab-maqueta">
          <MaquetaDeTipo tipo={bloque.tipo} variante={esTituloDeSeccion(bloque) ? "seccion" : undefined} />
        </span>
        <span className="tablero-insp-cab-textos">
          <span className="tablero-insp-cab-meta">
            {nombreDelTipo}
            <span className="tablero-insp-cab-tam">{`${bloque.posicion.ancho} × ${bloque.posicion.alto}`}</span>
          </span>
          <strong className="tablero-insp-cab-tit" title={titulo}>
            {titulo}
          </strong>
        </span>
      </header>
      <GlidingTabList className="tablero-seg tablero-insp-pestanas" role="tablist" aria-label="Grupos del inspector" activeKey={grupo} onRovingKeyChange={(k) => setGrupo(k as Grupo)}>
        {GRUPOS.map(({ clave, nombre }) => (
          <button
            key={clave}
            type="button"
            role="tab"
            id={`${id}-${clave}`}
            data-gliding-key={clave}
            aria-selected={grupo === clave}
            aria-controls={`${id}-panel`}
            tabIndex={grupo === clave ? 0 : -1}
            className={`tablero-insp-pestana${grupo === clave ? " is-activa" : ""}`}
            onClick={() => setGrupo(clave)}
          >
            {nombre}
          </button>
        ))}
      </GlidingTabList>
      <div className="tablero-insp-cuerpo" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${grupo}`}>
        {grupo === "datos" ? (
          <GrupoDatos {...props} />
        ) : grupo === "filtros" ? (
          <PestanaFiltros bloque={bloque} tablero={tablero} fuente={props.fuente} />
        ) : grupo === "formato" ? (
          <GrupoAspecto bloque={bloque} tablero={tablero} />
        ) : (
          <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/interaccion-grupo" data-qa-geometry-contract="intrinsic">
            <Interaccion bloque={bloque} tablero={tablero} fuente={props.fuente} carga={props.carga} />
            <Animacion bloque={bloque} />
          </div>
        )}
      </div>
    </>
  );
}
