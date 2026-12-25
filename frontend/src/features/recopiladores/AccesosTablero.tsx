// Aulas › Accesos con el kit de tablero (pasada de diseño, 2 nov 2026). Era el n.º 1
// del ranking de fealdad: un vacío de 18 px que explicaba tres cosas y otro que partía
// «30 aulas» en una columna. Aquí la sección dice, antes de que el usuario haga nada,
// cuánto falta (cifras), qué se va a comprobar (los tres chequeos con su estado) y a
// quién le toca el enlace (las aulas del plan como fichas que lo esperan).

import { CifrasEnTarjeta } from "../../components/CifrasEnTarjeta";
import { Panel } from "../../components/Panel";
import { CheckCircle2, Link2, Loader2 } from "../../vendor/lucide-react";
import { PulsoButton } from "../../components/PulsoButton";
import { EstadoChip } from "../../components/EstadoChip";
import type { HechosDelCanal } from "./aulas/modeloFormularioDeCaptura";
import "./styles/accesosTablero.css";

const miles = (n: number) => n.toLocaleString("es-PE");

/**
 * Solo cifras (auditoría M4, 09-12): el canal ya se elige en el panel de al lado y el estado de los accesos
 * va como chip en la cabecera de la pestaña. Se pinta una vez, en Canales, la primera pestaña de Accesos.
 */
export function CifrasDeAccesos({ aulas, conAcceso }: { aulas: number; conAcceso: number }) {
  return (
    <CifrasEnTarjeta
      grupo="material-campo/aulas/accesos/cifras"
      cifras={[
        { id: "aulas", rotulo: "Aulas del plan", valor: miles(aulas), nota: "titulares que necesitan enlace" },
        {
          id: "acceso", rotulo: "Con acceso", valor: miles(conAcceso), de: aulas,
          avance: { valor: conAcceso, total: aulas, etiqueta: "Aulas con acceso" },
        },
      ]}
    />
  );
}

const CHEQUEOS = [
  { id: "plataforma", titulo: "La plataforma lo permite", detalle: "El formulario existe, acepta respuestas y admite el enlace por aula." },
  { id: "pulso", titulo: "La app arma los enlaces", detalle: "Esta versión de la app genera el enlace de cada aula para este canal." },
  { id: "version", titulo: "Apto para un operativo real", detalle: "El canal se puede usar con encuestas reales, no solo de prueba." },
] as const;

/** Antes de comprobar: lo que se va a mirar, con lo que ya consta de cada punto y una sola acción. */
export function ChequeosDelOrigen({ ocupado, hechos, onComprobar }: { ocupado: boolean; hechos: HechosDelCanal; onComprobar: () => void }) {
  return (
    <div className="rec-acc-chequeos">
      <ol>
        {CHEQUEOS.map((c, i) => (
          <li key={c.id}>
            <span className="rec-acc-paso" aria-hidden>{i + 1}</span>
            <span className="rec-acc-chequeo-texto">
              <strong>{c.titulo}</strong>
              <small>{c.detalle}</small>
            </span>
            {hechos[c.id]
              ? <EstadoChip label={hechos[c.id]!} tone="neutral" />
              : <span className="rec-acc-estado">Sin comprobar</span>}
          </li>
        ))}
      </ol>
      <div className="rec-acc-chequeos-pie">
        <PulsoButton variant="secondary" size="sm" onClick={onComprobar} disabled={ocupado}>
          {ocupado ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <CheckCircle2 size={14} aria-hidden />} Comprobar ahora
        </PulsoButton>
      </div>
    </div>
  );
}

/** Vinculación sin enlaces: las aulas del plan, cada una esperando el suyo. */
export function AulasSinAcceso({ codigos }: { codigos: readonly string[] }) {
  return (
    <Panel
      variant="subtle"
      title={<><Link2 size={16} aria-hidden /> {miles(codigos.length)} aulas esperan su enlace</>}
      hint="Cada ficha se llena cuando la vista previa trae el enlace de la plataforma."
    >
      <ul className="rec-acc-fichas">
        {codigos.map((c) => <li key={c}>{c}</li>)}
      </ul>
    </Panel>
  );
}
