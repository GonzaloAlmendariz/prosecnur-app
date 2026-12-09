// Carga › Bases: "Actualizar" una fuente (prototipo `carga-actualizar`,
// `-leyendo` y `-error`), en `panel=actualizar-fuente&foco=<base>`. Recorrido de
// tres pasos: elegir el archivo, ver qué cambia y aplicar. Nada se escribe hasta
// "Aplicar actualización"; al aplicar el motor guarda una copia y el panel
// ofrece volver a ella mientras sea legible. La lectura desde la plataforma no
// tiene vista previa en el motor: el panel lo dice y no la simula.

import { useLocation, useNavigate } from "react-router-dom";
import { conNivel } from "../../../lib/navegacion/direccion";
import { ActualizarFuenteContenido } from "./ActualizarFuenteContenido";
import type { BaseDeLaColeccion, ColeccionDeBases } from "../pestanas/bases/basesModel";
import type { EstudioPayload } from "../../../api/estudio";
import { panelAbiertoEn } from "../../../lib/navegacion/paneles";
import { PANEL_ACTUALIZAR_FUENTE } from "../panelesCarga";
import { filaDelEnlace, modoDeActualizacion } from "./actualizarFuenteModel";
import "./actualizarFuente.css";

export function modoDeLaFila(fila: BaseDeLaColeccion) {
  return modoDeActualizacion({
    enEstudio: fila.enEstudio,
    recibeNuevaVersion: fila.recibeNuevaVersion,
    sourceKind: fila.base?.source_kind ?? null,
    integrada: Boolean(fila.base?.multi_integrated) || fila.fuentes.length > 1,
  });
}

export function ActualizarFuente({ coleccion, ocupado, onCambio }: {
  coleccion: ColeccionDeBases;
  ocupado: boolean;
  onCambio: (payload: EstudioPayload) => Promise<void>;
}) {
  const { search, pathname } = useLocation();
  const navigate = useNavigate();
  const abierto = panelAbiertoEn(search, PANEL_ACTUALIZAR_FUENTE);
  const foco = new URLSearchParams(search).get("foco") ?? "";
  const fila = filaDelEnlace(coleccion.bases, foco);
  // La clave reinicia el recorrido cada vez que se abre o cambia de base.
  return (
    <ActualizarFuenteContenido
      key={abierto ? `abierto:${foco}` : "cerrado"}
      fila={fila}
      modo={fila ? modoDeLaFila(fila) : null}
      ocupado={ocupado}
      onCambio={onCambio}
      alternativas={coleccion.bases.filter((b) => modoDeLaFila(b) !== null)}
      onElegirBase={(nombre) => navigate({ pathname, search: conNivel(search, "foco", nombre) })}
      onIrAlDetalle={(nombre) => navigate({ pathname, search: conNivel(conNivel(search, "panel", null), "foco", nombre) })}
    />
  );
}
