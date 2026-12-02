// Material › Hoja de conteo por zona (etapa 10, prototipo v42 `territorialc.material.conteo`): la hoja de la zona o
// sede elegida en maqueta, con la dimensión de la cuota que va en columnas ("En columnas", las dimensiones reales de
// su cuota), "PDF de prueba" de esa zona y el PDF de todas, con `POST .../territorial/papel` (pieza conteo y
// `dim_columnas`). Sigue el esquema de Ficha por UMP: la hoja a la izquierda y las acciones al lado.
//
// Contrato de Superficie: el escenario es dueño de su alto y de su scroll (C3/C4); el grupo de la pestaña lo
// declara el shell (`material-campo/territorial/material/conteo`).

import { useMemo, useState } from "react";

import { apiMaterialTerritorialPapel, type AsignacionTerritorial, type UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Printer, Table2 } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { MaquetaDeConteo } from "./MaquetaDeConteo";
import { encuestadoresPorUnidad, nombreDeUnidad } from "./modeloCuotas";
import { dimensionesComunes, dimensionesDeConteo } from "./modeloMatrizDeCuota";
import { PastillaDePaso } from "./PastillaDePaso";
import "./ficha.css";

type Props = {
  campaignId: string;
  unidades: UnidadesTerritoriales;
  asignacion: AsignacionTerritorial | null;
};

/** El rótulo del PDF de todas: lo que imprime el backend con `alcance = "todas"` (las fichas si el envío las trae). */
export function rotuloDelPdfDeTodas(unidades: Pick<UnidadesTerritoriales, "fichas" | "unidades_cuota">): string {
  const n = unidades.fichas.length || unidades.unidades_cuota.length;
  const sedes = unidades.unidades_cuota.filter((u) => u.tipo_unidad === "sede").length;
  const zonas = unidades.unidades_cuota.length - sedes;
  const [uno, varios] = unidades.fichas.length ? ["ficha", "fichas"] : sedes && zonas ? ["unidad", "unidades"] : sedes ? ["sede", "sedes"] : ["zona", "zonas"];
  return n === 1 ? `PDF de la ${uno}` : `PDF de las ${formatoConteo(n)} ${varios}`;
}

export function HojaDeConteoPorZona({ campaignId, unidades, asignacion }: Props) {
  const filas = unidades.unidades_cuota;
  const [elegida, setElegida] = useState(filas[0]?.id_zona ?? "");
  const [dimElegida, setDimElegida] = useState<string | null>(null);
  const unidad = filas.find((u) => u.id_zona === elegida) ?? filas[0] ?? null;
  const indice = unidad ? filas.indexOf(unidad) : -1;
  const ir = (paso: -1 | 1) => { const destino = filas[indice + paso]; if (destino) setElegida(destino.id_zona); };
  const dims = unidad ? dimensionesDeConteo(unidad) : [];
  // La elegida si la zona la tiene; si no, la primera declarada (la del PDF sin `dim_columnas`).
  const enColumnas = dims.find((d) => d.clave === dimElegida) ?? dims[0] ?? null;
  const comunes = useMemo(() => dimensionesComunes(filas), [filas]);
  const totalZonas = filas.length;
  const prueba = useGeneracion({ titulo: "Hoja de conteo", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "la" });
  const todas = useGeneracion({ titulo: "Hojas de conteo", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "las" });
  const generando = prueba.estado.fase === "en_curso" || todas.estado.fase === "en_curso";
  const quien = unidad && asignacion && !unidades.fichas.length ? encuestadoresPorUnidad(asignacion).get(unidad.id_zona)?.join(", ") ?? null : undefined;

  if (!unidad) {
    return <p className="rec-terr-nota">El envío no trae zonas ni sedes con cuota.</p>;
  }
  const nombre = nombreDeUnidad(unidad);
  // `dim_columnas` sólo va cuando hay de dónde elegir: con una dimensión el backend la pone en filas.
  const dimDePrueba = dims.length > 1 && enColumnas ? enColumnas.clave : undefined;
  const enTodas = dimDePrueba && comunes.includes(dimDePrueba);
  const generarPrueba = () => {
    void prueba.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "conteo", { unidad: unidad.id_zona, ...(dimDePrueba ? { dim_columnas: dimDePrueba } : {}) }), {
      titulo: `Hoja de conteo de ${nombre}`,
    });
  };
  const generarTodas = () => {
    void todas.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "conteo", { alcance: "todas", ...(enTodas ? { dim_columnas: dimDePrueba } : {}) }));
  };

  return (
    <div className="rec-terr-ficha" data-qa-geometry-member>
      <figure className="rec-terr-ficha-escenario" data-qa-geometry-capacity="owned">
        <div key={`${unidad.id_zona}-${enColumnas?.clave ?? ""}`} className="rec-terr-ficha-lamina">
          <MaquetaDeConteo unidad={unidad} dimColumnas={enColumnas?.clave ?? null} encuestador={quien} />
        </div>
        <figcaption>{`${nombre}, estructura de la hoja`}</figcaption>
      </figure>
      <aside className="rec-terr-ficha-panel" aria-labelledby="rec-terr-conteo-titulo" data-qa-geometry-group="material-campo/territorial/conteo/controles" data-qa-geometry-contract="intrinsic">
        <div>
          <h2 id="rec-terr-conteo-titulo"><Table2 size={18} aria-hidden /> Hoja de conteo por zona</h2>
          <p className="rec-terr-nota">Cada celda es exigible: la zona se cierra solo cuando todas llegan a su cuota.</p>
        </div>
        <div className="rec-terr-campo">
          <span aria-hidden>Zona</span>
          <PulsoSelect
            size="sm"
            ariaLabel="Zona de la hoja de conteo"
            value={unidad.id_zona}
            onValueChange={setElegida}
            options={filas.map((u) => ({ value: u.id_zona, label: `${u.id_zona} ${nombreDeUnidad(u)}` }))}
          />
          <PastillaDePaso indice={indice} total={totalZonas} onIr={ir} cosa="zona" />
        </div>
        {dims.length > 1 && enColumnas ? (
          <div className="rec-terr-campo">
            <span id="rec-terr-conteo-columnas">En columnas</span>
            <GlidingRadioGroup
              value={enColumnas.clave}
              options={dims}
              getOptionValue={(d) => d.clave}
              onValueChange={setDimElegida}
              className="rec-terr-opciones"
              aria-labelledby="rec-terr-conteo-columnas"
              getOptionProps={() => ({ disabled: generando })}
            >
              {(d) => <span>{d.etiqueta}</span>}
            </GlidingRadioGroup>
          </div>
        ) : null}
        <div className="rec-terr-ficha-acciones">
          <PulsoButton variant="secondary" disabled={generando || unidades.stale} onClick={generarPrueba} title={`Hoja de conteo de ${nombre}`}>
            <Printer size={14} aria-hidden /> PDF de prueba
          </PulsoButton>
          <ContenedorEntregable estado={prueba.estado} forma="bloque" onCerrar={prueba.cerrar} />
          <PulsoButton variant="primary" disabled={generando || unidades.stale} onClick={generarTodas}>
            <Printer size={14} aria-hidden /> {rotuloDelPdfDeTodas(unidades)}
          </PulsoButton>
          <ContenedorEntregable estado={todas.estado} forma="bloque" onCerrar={todas.cerrar} />
        </div>
        {dimDePrueba && !enTodas ? (
          <p className="rec-terr-nota">{enColumnas?.etiqueta} no está en la cuota de todas las zonas: el PDF de todas lleva en columnas la primera dimensión de cada una.</p>
        ) : null}
      </aside>
    </div>
  );
}
