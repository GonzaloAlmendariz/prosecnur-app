// Piezas del formato (escena 2 del prototipo): diez veces la misma lámina, cada una con su pieza resaltada. "Comparar
// con Pulso" pone al lado la lámina de Pulso; con Pulso vigente no hay con qué comparar y el interruptor se apaga.
// Gonzalo, 2026-12-22 (Formato con menos información): la galería arranca plegada; la tarjeta de arriba ya muestra
// portada, lámina y sección; las diez láminas se abren con BotonPiezasDelFormato, en la cabecera de la tarjeta.

import { useState } from "react";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { ChevronDown } from "../../../vendor/lucide-react";
import { LaminaDeFormato, type PiezaFormato, type TipoLaminaFormato } from "./LaminaDeFormato";
import type { AparienciaFormato, GraficoMaqueta } from "./modeloFormato";
import { useEjemploDelEstudio } from "./useEjemploDelEstudio";
import "./formato.css";

type Pieza = { id: string; nombre: string; tipo?: TipoLaminaFormato; pieza: PiezaFormato; grafico?: GraficoMaqueta };

export const PIEZAS_DEL_FORMATO: readonly Pieza[] = [
  { id: "portada", nombre: "Portada", tipo: "portada", pieza: "portada" },
  { id: "titulo", nombre: "Título", pieza: "titulo" },
  { id: "logos", nombre: "Logos y pie", pieza: "logos" },
  { id: "base", nombre: "Base", pieza: "base" },
  { id: "seccion", nombre: "Sección", tipo: "seccion", pieza: "seccion" },
  { id: "barras", nombre: "Barras", pieza: "grafico", grafico: "barras" },
  { id: "categoricas", nombre: "Categorías", pieza: "grafico", grafico: "categoricas" },
  { id: "torta", nombre: "Pie", pieza: "grafico", grafico: "torta" },
  { id: "escala", nombre: "Escalas", pieza: "grafico", grafico: "escala" },
  { id: "sino", nombre: "Sí y No", pieza: "grafico", grafico: "sino" },
];

const ID_GRILLA = "pulso-formato-piezas-grilla";

export function BotonPiezasDelFormato({ abierta, onCambiar }: { abierta: boolean; onCambiar: (abierta: boolean) => void }) {
  return (
    <PulsoButton variant="secondary" size="sm" aria-expanded={abierta} aria-controls={ID_GRILLA}
      className={abierta ? "pulso-formato-piezas-plegar is-abierta" : "pulso-formato-piezas-plegar"} onClick={() => onCambiar(!abierta)}>
      {abierta ? "Ocultar las piezas" : "Ver cada pieza"}
      <ChevronDown size={14} aria-hidden="true" />
    </PulsoButton>
  );
}

export function PiezasDelFormato({ f, pulso, abierta = true }: { f: AparienciaFormato; pulso: AparienciaFormato; abierta?: boolean }) {
  const [pedido, setPedido] = useState(false);
  const ejemplo = useEjemploDelEstudio();
  const esPulso = f.id === pulso.id;
  const comparar = pedido && !esPulso;
  if (!abierta) return null;
  return (
    <section className="pulso-formato-piezas" aria-labelledby="pulso-formato-piezas-titulo">
      <header className="pulso-formato-piezas-cabecera">
        <h3 id="pulso-formato-piezas-titulo">Piezas del formato</h3>
        <PulsoSwitch size="sm" label="Comparar con Pulso" checked={comparar} disabled={esPulso} onCheckedChange={setPedido}
          title={esPulso ? "El formato vigente ya es Pulso" : undefined} />
      </header>
      <ul id={ID_GRILLA}
        className={`pulso-formato-piezas-grilla${comparar ? " is-comparando" : ""}`}
        data-qa-geometry-group="graficos/formato-piezas"
        data-qa-geometry-contract="equal"
      >
        {PIEZAS_DEL_FORMATO.map((p) => (
          // H12 de la re-QA del formato (2026-12-03): las piezas de gráfico llevan su nombre de título, como el selector de
          // tipo. Con la pregunta del estudio, Barras, Categorías y Torta repetían el mismo enunciado y Escalas, que no tiene
          // una pregunta real que leer, salía con el título vacío.
          <li key={p.id} className="pulso-formato-pieza" data-qa-geometry-member data-pieza-formato={p.id}>
            <figure>
              <span className={`pulso-formato-pieza-par${comparar ? " is-dos" : ""}`}>
                {comparar && <span className="pulso-formato-pieza-ref"><LaminaDeFormato f={pulso} tipo={p.tipo} grafico={p.grafico} titulo={p.grafico ? p.nombre : undefined} textos={ejemplo} pieza={p.pieza} /></span>}
                <LaminaDeFormato f={f} tipo={p.tipo} grafico={p.grafico} titulo={p.grafico ? p.nombre : undefined} textos={ejemplo} pieza={p.pieza} />
              </span>
              <figcaption>{p.nombre}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
