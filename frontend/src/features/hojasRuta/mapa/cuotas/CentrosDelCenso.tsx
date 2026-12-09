// Hojas de ruta › Ajustes › sede › área de centros poblados: elegir los centros desde el Censo 2017 en lugar de
// escribir código y nombre a mano (checklist-distritos-rurales-fase1-2026-12-03, ítem 7). Se elige el distrito
// (primero los de la sede; cualquier otro del país, con el buscador), se marcan los centros y se agregan con su
// código del censo. La lista del área sigue siendo editable a mano.
//
// Contrato de Superficie:
// - C1: `hojas-ruta/ajustes/centros-del-censo`, el selector dentro del ámbito.
// - C3: distrito sin centros o búsqueda sin coincidencias tienen su propio vacío.
// - C4: la lista crece hasta un alto fijo y hace scroll propio; el botón queda a la vista debajo.

import { useEffect, useMemo, useState } from "react";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { apiHojasRutaCentrosPoblados, type CentroPoblado, type DistritoPeru } from "../../../../api/hojasRutaCentrosPoblados";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../components/PulsoButton";
import { LoadingBlock } from "../../../../components/States";
import { Check, MapPin, Plus, Search } from "../../../../vendor/lucide-react";
import { nombreDistrito } from "../nombres";
import { buscarDistritosPeru, useIndiceDistritosPeru } from "../territorio/distritosSinCiudad";
import type { Lugar } from "./modeloDimensiones";
import { filtrarCentrosDelCenso, nombreDeCentro } from "./modeloCentrosDelCenso";

type Props = {
  /** Los distritos de la sede: se ofrecen primero. */
  zonasSede: readonly Lugar[];
  /** Códigos que el área ya tiene: salen marcados y no se agregan dos veces. */
  yaEnArea: ReadonlySet<string>;
  onAgregar: (centros: CentroPoblado[]) => void;
  onCerrar: () => void;
};

type Lectura = { ubigeo: string; centros: CentroPoblado[] | null; aviso: string | null };

export function CentrosDelCenso({ zonasSede, yaEnArea, onAgregar, onCerrar }: Props) {
  const [distrito, setDistrito] = useState<Lugar | null>(zonasSede[0] ?? null);
  const [consultaDistrito, setConsultaDistrito] = useState("");
  const [consulta, setConsulta] = useState("");
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set());
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const indice = useIndiceDistritosPeru(consultaDistrito.trim().length >= 2);
  const hallados: DistritoPeru[] = indice ? buscarDistritosPeru(indice, consultaDistrito, 6) : [];

  useEffect(() => {
    if (!distrito) return;
    let vivo = true;
    setLectura(null);
    apiHojasRutaCentrosPoblados(distrito.id).then(
      (r) => vivo && setLectura({ ubigeo: distrito.id, centros: r.centros, aviso: r.ok ? null : r.aviso }),
      (e: unknown) => vivo && setLectura({ ubigeo: distrito.id, centros: null, aviso: e instanceof Error ? e.message : "No se pudieron leer los centros poblados." }),
    );
    return () => {
      vivo = false;
    };
  }, [distrito]);

  const lista = useMemo(() => filtrarCentrosDelCenso(lectura?.centros ?? [], consulta), [lectura, consulta]);
  const elegidos = (lectura?.centros ?? []).filter((c) => marcados.has(c.idccpp) && !yaEnArea.has(c.idccpp));
  const alternar = (id: string) => setMarcados((m) => {
    const n = new Set(m);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  return (
    <div className="hr-dim-censo" role="group" aria-label="Centros poblados del Censo 2017" data-qa-geometry-group="hojas-ruta/ajustes/centros-del-censo" data-qa-geometry-contract="intrinsic">
      <div className="hr-dim-censo-distritos">
        <small>Distrito</small>
        <div className="hr-dim-censo-chips">
          {zonasSede.map((z) => (
            <button key={z.id} type="button" className="hr-mapa-zona" aria-pressed={distrito?.id === z.id} onClick={() => setDistrito(z)}>
              <span>{z.nombre}</span>
            </button>
          ))}
          {distrito && !zonasSede.some((z) => z.id === distrito.id) ? (
            <button type="button" className="hr-mapa-zona" aria-pressed onClick={() => undefined}>
              <span>{distrito.nombre}</span>
            </button>
          ) : null}
        </div>
        <input className="hr-mapa-buscar" type="search" aria-label="Buscar otro distrito del Perú" placeholder="Otro distrito: nombre o ubigeo" value={consultaDistrito} onChange={(e) => setConsultaDistrito(e.target.value)} />
        {hallados.length ? (
          <ul className="hr-dim-censo-hallados">
            {hallados.map((d) => (
              <li key={d.ubigeo}>
                <button type="button" className="hr-dim-censo-hallado" onClick={() => { setDistrito({ id: d.ubigeo, nombre: nombreDistrito(d.distrito) }); setConsultaDistrito(""); setMarcados(new Set()); }}>
                  <b>{nombreDistrito(d.distrito)}</b>
                  <small>{nombreDistrito(d.provincia)}, {nombreDistrito(d.departamento)}, {d.ubigeo}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : consultaDistrito.trim().length >= 2 && indice ? <p className="hr-dim-censo-nota">Ningún distrito coincide con "{consultaDistrito.trim()}".</p> : null}
      </div>
      {!distrito ? (
        <EstadoVacio icono={<MapPin size={16} />} titulo="Elige un distrito" descripcion="Busca el distrito donde están los centros poblados del área." />
      ) : !lectura || lectura.ubigeo !== distrito.id ? (
        <LoadingBlock variant="inline" label={`Cargando los centros poblados de ${distrito.nombre}`} />
      ) : !lectura.centros?.length ? (
        <EstadoVacio icono={<MapPin size={16} />} titulo={`Sin centros poblados en ${distrito.nombre}`} descripcion={lectura.aviso ?? "El Censo 2017 no registra centros poblados en este distrito."} />
      ) : (
        <>
          <input className="hr-mapa-buscar" type="search" aria-label="Buscar centro poblado" placeholder="Nombre o código del centro poblado" value={consulta} onChange={(e) => setConsulta(e.target.value)} />
          {lista.length ? (
            <ul className="hr-dim-censo-lista" aria-label={`Centros poblados de ${distrito.nombre}`}>
              {lista.map((c) => {
                const ya = yaEnArea.has(c.idccpp);
                return (
                  <li key={c.idccpp}>
                    <button type="button" className="hr-dim-censo-centro" aria-pressed={ya || marcados.has(c.idccpp)} data-ya={ya ? "" : undefined} disabled={ya} onClick={() => alternar(c.idccpp)}>
                      <i className="hr-dim-censo-marca" aria-hidden>{ya || marcados.has(c.idccpp) ? <Check size={12} /> : null}</i>
                      <span>
                        <b>{nombreDeCentro(c)}</b>
                        <small>{c.idccpp}, {c.area === "urbana" ? "urbano" : c.area === "rural" ? "rural" : "sin dato"}{c.poblacion !== null ? `, ${formatoConteoDe(c.poblacion, "habitante")}` : ""}{ya ? ", ya está en el área" : ""}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EstadoVacio icono={<Search size={16} />} titulo={`Ningún centro poblado coincide con "${consulta.trim()}"`} />
          )}
        </>
      )}
      <div className="hr-dim-fila">
        <PulsoButton variant="secondary" size="sm" disabled={!elegidos.length} onClick={() => { onAgregar(elegidos); setMarcados(new Set()); }}>
          <Plus size={14} aria-hidden /> {elegidos.length ? `Agregar ${elegidos.length === 1 ? "1 centro poblado" : `${elegidos.length} centros poblados`}` : "Agregar"}
        </PulsoButton>
        <PulsoButton variant="ghost" size="sm" onClick={onCerrar}>Cerrar</PulsoButton>
      </div>
    </div>
  );
}
