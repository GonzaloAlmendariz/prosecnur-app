// Material › Credenciales y carta (09-12, tanda 2 del rediseño de campañas territoriales). Las credenciales del
// equipo (ocho por hoja A4, con marcas de corte) y la carta de presentación al hogar, una por persona, como salen
// impresas. El equipo es el de Monitoreo; el estudio, el cliente y el objetivo, los de la Ficha del estudio. Sin
// equipo salen en blanco para llenar a mano. Sigue el esquema de Ficha por UMP: la hoja a la izquierda y las
// acciones al lado.
//
// Contrato de Superficie: el escenario es dueño de su alto y de su scroll (C3/C4); el vacío del equipo se dice en
// el panel de acciones y la hoja en blanco igual se muestra (C3).

import { useEffect, useMemo, useState } from "react";

import { apiCredencialesTerritoriales, type PiezaDePresentacion } from "../../../api/credencialesTerritoriales";
import { apiContactoTerritorial, SIN_CONTACTO, type ContactoDeConfirmacion as Contacto } from "../../../api/contactoTerritorial";
import type { AsignacionTerritorial } from "../../../api/materialTerritorial";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Printer } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { ContactoDeConfirmacion } from "./ContactoDeConfirmacion";
import { supervisorPropuesto } from "./modeloContacto";
import { PastillaDePaso } from "./PastillaDePaso";
import { VistaImpresa } from "./VistaImpresa";
import "./ficha.css";

const PIEZAS: readonly (readonly [PiezaDePresentacion, string])[] = [["credenciales", "Credenciales"], ["carta", "Carta de presentación"]];

/** Hojas de credenciales que salen para `n` personas: ocho por hoja, y una en blanco sin equipo. */
export function hojasDeCredenciales(n: number): number {
  return Math.max(1, Math.ceil(n / 8));
}

/** Lo que trae el PDF del equipo, en una frase. */
export function rotuloDelPdf(pieza: PiezaDePresentacion, personas: number): string {
  if (!personas) return pieza === "credenciales" ? "PDF en blanco" : "Carta en blanco";
  if (pieza === "credenciales") {
    const hojas = hojasDeCredenciales(personas);
    return `PDF del equipo (${hojas === 1 ? "1 hoja" : `${formatoConteo(hojas)} hojas`})`;
  }
  return personas === 1 ? "PDF de la carta" : `PDF de las ${formatoConteo(personas)} cartas`;
}

type Props = {
  campaignId: string;
  asignacion: AsignacionTerritorial | null;
};

export function CredencialesYCarta({ campaignId, asignacion }: Props) {
  const [pieza, setPieza] = useState<PiezaDePresentacion>("credenciales");
  const equipo = asignacion?.equipo ?? [];
  const [elegido, setElegido] = useState("");
  const [contacto, setContacto] = useState<Contacto | null>(null);
  useEffect(() => {
    let vigente = true;
    setContacto(null);
    apiContactoTerritorial(campaignId)
      .then((c) => { if (vigente) setContacto(c); })
      .catch(() => { if (vigente) setContacto(SIN_CONTACTO); });
    return () => { vigente = false; };
  }, [campaignId]);
  const propuesto = useMemo(() => supervisorPropuesto(asignacion?.ambitos_supervision ?? []), [asignacion]);
  const persona = equipo.find((p) => p.codigo === elegido) ?? equipo[0] ?? null;
  const indice = persona ? equipo.indexOf(persona) : -1;
  const ir = (paso: -1 | 1) => { const destino = equipo[indice + paso]; if (destino) setElegido(destino.codigo); };
  const gen = useGeneracion({ titulo: pieza === "credenciales" ? "Credenciales del equipo" : "Cartas de presentación", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "las" });
  const generando = gen.estado.fase === "en_curso";
  // La carta se ve de a una persona; las credenciales, la hoja entera del equipo.
  const unidad = pieza === "carta" && persona ? persona.codigo : "";
  const version = `${asignacion?.revision ?? "sin-asignacion"}-${equipo.map((p) => `${p.codigo}:${p.nombre}`).join("|")}-${contacto ? Object.values(contacto).join("|") : ""}`;
  const leyendo = asignacion === null;
  const totalEquipo = equipo.length;

  return (
    <>
    <ContactoDeConfirmacion campaignId={campaignId} guardado={contacto} propuesto={propuesto} onGuardado={setContacto} />
    <div className="rec-terr-ficha" data-qa-geometry-member>
      <VistaImpresa
        campaignId={campaignId}
        pieza={pieza}
        unidad={unidad}
        rotulo={pieza === "carta" ? `Carta de ${persona?.nombre || "presentación"}` : "Credenciales del equipo"}
        version={version}
        caras={pieza === "credenciales" ? hojasDeCredenciales(equipo.length) : 1}
      />
      <aside className="rec-terr-ficha-panel" aria-labelledby="rec-terr-cred-titulo" data-qa-geometry-group="material-campo/territorial/credenciales/controles" data-qa-geometry-contract="intrinsic">
        <div>
          <h2 id="rec-terr-cred-titulo">Impresión</h2>
          <p className="rec-terr-nota">
            {pieza === "credenciales"
              ? "Ocho por hoja A4, de 85.6 x 54 mm, con marcas de corte. Lleva foto, firma de la coordinación y el teléfono de confirmación. Nunca lleva el DNI."
              : "Una por persona. El lugar y la fecha quedan en blanco para llenar a mano."}
          </p>
        </div>
        <GlidingRadioGroup
          value={pieza}
          options={PIEZAS}
          getOptionValue={(o) => o[0]}
          onValueChange={setPieza}
          className="rec-terr-opciones"
          aria-label="Pieza"
          getOptionProps={() => ({ disabled: generando })}
        >
          {(o) => <span>{o[1]}</span>}
        </GlidingRadioGroup>
        {pieza === "carta" && equipo.length ? (
          <div className="rec-terr-campo">
            <span aria-hidden>Persona</span>
            <PulsoSelect
              size="sm"
              ariaLabel="Persona de la carta"
              value={persona?.codigo ?? ""}
              onValueChange={setElegido}
              options={equipo.map((p) => ({ value: p.codigo, label: p.nombre ? `${p.nombre} (${p.codigo})` : p.codigo }))}
            />
            <PastillaDePaso indice={indice} total={totalEquipo} onIr={ir} cosa="persona" />
          </div>
        ) : null}
        <p className="rec-terr-nota" role="status">
          {leyendo
            ? "Leyendo el equipo de Monitoreo"
            : equipo.length
              ? `${equipo.length === 1 ? "1 persona" : `${formatoConteo(equipo.length)} personas`} del equipo de Monitoreo.`
              : "Monitoreo no tiene equipo declarado: salen en blanco para llenar a mano."}
        </p>
        <div className="rec-terr-ficha-acciones">
          <PulsoButton variant="primary" disabled={generando || leyendo} onClick={() => { void gen.ejecutar(() => apiCredencialesTerritoriales(campaignId, pieza)); }}>
            <Printer size={14} aria-hidden /> {rotuloDelPdf(pieza, equipo.length)}
          </PulsoButton>
          <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
        </div>
        <p className="rec-terr-nota">El estudio, el cliente y el objetivo salen de la Ficha del estudio.</p>
      </aside>
    </div>
    </>
  );
}
