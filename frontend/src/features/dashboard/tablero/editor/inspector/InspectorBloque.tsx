/**
 * Inspector de un bloque: cabecera con el tipo, el tamaño y el título, y dos
 * grupos en pestañas reales, Datos y Formato (prototipo aprobado,
 * `22-v14-maq-inspector-bloque-datos`). Desde E5, una tercera pestaña,
 * Interacción, con los grupos Interacción y Animación (carril A).
 */

import { useId } from "react";
import { GlidingTabList } from "../../../../../components/GlidingTabList";
import { Palette, Sparkles, Table } from "../../../../../vendor/lucide-react";
import { tituloDelBloque } from "../../bloques/BloqueMarco";
import { CATALOGO } from "../../modelo/catalogo";
import type { CargaDeBloque, ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { GrupoAspecto } from "./GrupoAspecto";
import { Animacion } from "./Animacion";
import { GrupoDatos } from "./GrupoDatos";
import { Interaccion } from "./Interaccion";
import { usePestanaDelInspector, type PestanaDelInspector } from "./usePestanaDelInspector";

type Grupo = PestanaDelInspector;
const GRUPOS: { clave: Grupo; nombre: string; Icono: typeof Table }[] = [
  { clave: "datos", nombre: "Datos", Icono: Table },
  { clave: "formato", nombre: "Formato", Icono: Palette },
  { clave: "interaccion", nombre: "Interacción", Icono: Sparkles },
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
  const grupo = usePestanaDelInspector((s) => s.pestana);
  const setGrupo = usePestanaDelInspector((s) => s.abrir);
  const id = useId();
  const c = CATALOGO[bloque.tipo];
  const titulo = tituloDelBloque(bloque, tablero.rotulos);
  return (
    <>
      <header className="tablero-insp-cab">
        <span className="tablero-insp-cab-meta">
          {c.nombre}
          <span className="tablero-insp-cab-tam">{`${bloque.posicion.ancho} × ${bloque.posicion.alto}`}</span>
        </span>
        <strong className="tablero-insp-cab-tit" title={titulo}>
          {titulo}
        </strong>
      </header>
      <GlidingTabList className="tablero-insp-pestanas" role="tablist" aria-label="Grupos del inspector" activeKey={grupo} onRovingKeyChange={(k) => setGrupo(k as Grupo)}>
        {GRUPOS.map(({ clave, nombre, Icono }) => (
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
            <Icono size={15} aria-hidden="true" />
            {nombre}
          </button>
        ))}
      </GlidingTabList>
      <div className="tablero-insp-cuerpo" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${grupo}`}>
        {grupo === "datos" ? (
          <GrupoDatos {...props} />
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
