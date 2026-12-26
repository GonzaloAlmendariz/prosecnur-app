// En el detalle de una UMP: por qué avisa, su mapa y las dos salidas. Pedir otra manzana sigue el camino de los
// reemplazos puntuales; conservarla pide una nota, que queda guardada con la campaña, y deja de avisar.

import { useState } from "react";
import { Link } from "react-router-dom";

import {
  apiMaterialTerritorialConservar,
  apiMaterialTerritorialConservarQuitar,
  type UnidadesTerritoriales,
  type UnidadTerritorial,
} from "../../../api/materialTerritorial";
import { mensajeDeError } from "../../../components/errorPresentation";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTextarea } from "../../../components/PulsoTextarea";
import { fechaDia } from "../../../lib/formatoFecha";
import { MapaDeManzana } from "./MapaDeManzana";
import type { EstadoUnidad } from "./revisionUnidades";

type Props = {
  campaignId: string;
  unidad: UnidadTerritorial;
  estado: EstadoUnidad;
  /** "Las demás titulares del distrito tienen de 41 a 275 viviendas."; vacío si no se puede comparar. */
  referencia: string;
  hrefReemplazo: string;
  onUnidades: (unidades: UnidadesTerritoriales) => void;
};

export function RevisionDeManzana({ campaignId, unidad, estado, referencia, hrefReemplazo, onUnidades }: Props) {
  const [escribiendo, setEscribiendo] = useState(false);
  const [nota, setNota] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const conservada = estado.tono === "info" ? unidad.conservada : null;

  const pedir = (pedido: Promise<UnidadesTerritoriales>) => {
    setOcupado(true);
    setError("");
    pedido
      .then((r) => { setEscribiendo(false); setNota(""); onUnidades(r); })
      .catch((e: unknown) => setError(mensajeDeError(e, "No se pudo guardar la nota.")))
      .finally(() => setOcupado(false));
  };

  return (
    <section className="rec-terr-revision" aria-label={`Revisión de ${unidad.label}`}>
      {estado.motivo === "muy grande" && referencia ? <p className="rec-terr-inspector-causa">{referencia}</p> : null}
      <MapaDeManzana ubigeo={unidad.ubigeo} idManzana={unidad.unit_id} rotulo={unidad.label} />
      {conservada ? (
        <div className="rec-terr-revision-nota">
          <small>Conservada el {fechaDia(conservada.en)}</small>
          <p>{conservada.nota}</p>
          <PulsoButton variant="link" size="sm" disabled={ocupado} onClick={() => pedir(apiMaterialTerritorialConservarQuitar(campaignId, unidad.unit_id))}>
            Volver a revisar
          </PulsoButton>
        </div>
      ) : escribiendo ? (
        <form
          className="rec-terr-revision-form"
          onSubmit={(e) => { e.preventDefault(); if (nota.trim()) pedir(apiMaterialTerritorialConservar(campaignId, unidad.unit_id, estado.motivo ?? "", nota.trim())); }}
        >
          <PulsoTextarea
            aria-label={`Motivo para conservar ${unidad.label}`}
            placeholder="Motivo para conservarla"
            lineas={3}
            maxLength={300}
            autoFocus
            value={nota}
            disabled={ocupado}
            onChange={(e) => setNota(e.target.value)}
          />
          <span className="rec-terr-revision-acciones">
            <PulsoButton type="submit" variant="primary" size="sm" disabled={ocupado || !nota.trim()}>{ocupado ? "Guardando" : "Conservar"}</PulsoButton>
            <PulsoButton type="button" variant="secondary" size="sm" disabled={ocupado} onClick={() => setEscribiendo(false)}>Cancelar</PulsoButton>
          </span>
        </form>
      ) : (
        <span className="rec-terr-revision-acciones">
          <Link className="pulso-button pulso-button--primary pulso-button--sm" to={hrefReemplazo}>Pedir otra manzana</Link>
          <PulsoButton variant="secondary" size="sm" onClick={() => setEscribiendo(true)}>Conservar con una nota</PulsoButton>
        </span>
      )}
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </section>
  );
}
