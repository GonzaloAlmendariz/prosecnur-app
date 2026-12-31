// De dónde salen los resultados de una medición: cifras del informe publicado, otro estudio, un archivo de SPSS u otra
// base de este estudio.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { Database, FileUp, FolderOpen, Pencil } from "../../../../vendor/lucide-react";
import type { RecentProject } from "../../../project/types";

export type OrigenElegido = { tipo: "escrita" } | { tipo: "pulso"; ruta: string } | { tipo: "sav"; archivo: File } | { tipo: "estudio"; base: string };

const carpetaDe = (ruta: string) => ruta.split(/[\\/]/).slice(0, -1).pop() ?? "";

export function OrigenDeMedicion({ bases, conEscrita, onElegir }: { bases: readonly string[]; conEscrita: boolean; onElegir: (o: OrigenElegido) => void }) {
  const id = useId();
  const escritorio = typeof window !== "undefined" ? window.prosecnurApi : undefined;
  const [recientes, setRecientes] = useState<RecentProject[]>([]);
  const [ruta, setRuta] = useState("");
  const archivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    escritorio?.getRecentProjects().then((l) => { if (vivo) setRecientes(l.slice(0, 5)); }).catch(() => undefined);
    return () => { vivo = false; };
  }, [escritorio]);

  const buscar = async () => {
    const path = await escritorio?.openProjectDialog();
    if (path) onElegir({ tipo: "pulso", ruta: path });
  };

  return (
    <div className="pulso-mediciones-origen">
      <ul aria-label="Origen de los resultados">
        {conEscrita && <Opcion icono={<Pencil size={16} />} titulo="Cifras escritas" detalle="Porcentajes de un informe publicado" onClick={() => onElegir({ tipo: "escrita" })} />}
        <Opcion icono={<FileUp size={16} />} titulo="Archivo de SPSS" detalle="Una base .sav con sus etiquetas" onClick={() => archivo.current?.click()} />
        {escritorio && <Opcion icono={<FolderOpen size={16} />} titulo="Otro estudio" detalle="Un proyecto .pulso de este equipo" onClick={() => { void buscar(); }} />}
        {bases.length > 1 && bases.map((b) => (
          <Opcion key={b} icono={<Database size={16} />} titulo={`Base "${b}" de este estudio`} detalle="Deja de contarse como público de la medición actual" onClick={() => onElegir({ tipo: "estudio", base: b })} />
        ))}
      </ul>
      <input ref={archivo} type="file" accept=".sav" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onElegir({ tipo: "sav", archivo: f }); }} />
      {recientes.length > 0 && (
        <section aria-labelledby={`${id}-recientes`}>
          <h3 id={`${id}-recientes`}>Estudios recientes</h3>
          <ul>{recientes.map((r) => <Opcion key={r.path} icono={<FolderOpen size={16} />} titulo={r.name} detalle={carpetaDe(r.path)} onClick={() => onElegir({ tipo: "pulso", ruta: r.path })} />)}</ul>
        </section>
      )}
      {!escritorio && (
        <form onSubmit={(e) => { e.preventDefault(); if (ruta.trim()) onElegir({ tipo: "pulso", ruta: ruta.trim() }); }}>
          <PulsoField label="Ruta de otro estudio"><PulsoInput value={ruta} placeholder="/ruta/al/estudio.pulso" onChange={(e) => setRuta(e.target.value)} /></PulsoField>
          <PulsoButton type="submit" variant="secondary" size="lg" disabled={!ruta.trim()}>Leer el estudio</PulsoButton>
        </form>
      )}
    </div>
  );
}

function Opcion({ icono, titulo, detalle, onClick }: { icono: ReactNode; titulo: string; detalle: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick}>
        <span aria-hidden="true">{icono}</span>
        <span><b>{titulo}</b><small>{detalle}</small></span>
      </button>
    </li>
  );
}
