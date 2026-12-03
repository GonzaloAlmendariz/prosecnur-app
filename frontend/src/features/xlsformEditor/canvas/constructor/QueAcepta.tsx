// Punto de entrada de una restricción nueva (Gonzalo, 2026-12-03: "es lo primero que encuentro, esto no me dice
// nada"). Sin regla, el panel hace una sola pregunta, qué debe aceptar, con las opciones que tienen sentido para el
// tipo de pregunta. Cada una abre solo su editor; la expresión XLSForm es la última opción, no lo primero que se ve.

import "../../pestanas/armador/armador.css";

export type ModoRegla = "formato" | "rango" | "hoy" | "cuantas" | "solas" | "condiciones" | "expresion";

const OPCIONES: Record<ModoRegla, { nombre: string; ej: string }> = {
  formato: { nombre: "Un formato", ej: "DNI, celular, código, correo" },
  rango: { nombre: "Un número entre dos valores", ej: "de 18 a 65" },
  // Se aplica al elegirla: es el atajo "Fecha hasta hoy" de validationPresetsFor, que antes solo salía con una regla.
  hoy: { nombre: "Una fecha hasta hoy", ej: "hoy o antes, nunca futura" },
  cuantas: { nombre: "Cuántas puede marcar", ej: "hasta 3, al menos 1" },
  solas: { nombre: "Opciones que van solas", ej: "Ninguno, No sabe" },
  condiciones: { nombre: "Una condición", ej: "comparada con otra respuesta" },
  expresion: { nombre: "Una expresión XLSForm", ej: "escrita a mano" },
};

export function modosPara(base: string): ModoRegla[] {
  if (base === "text") return ["formato", "condiciones", "expresion"];
  if (base === "integer" || base === "decimal") return ["rango", "condiciones", "expresion"];
  if (base === "select_multiple") return ["cuantas", "solas", "condiciones", "expresion"];
  if (base === "date") return ["hoy", "condiciones", "expresion"];
  return ["condiciones", "expresion"];
}

export function QueAcepta({ base, onElegir }: { base: string; onElegir: (m: ModoRegla) => void }) {
  return (
    <section className="xfa-paso" aria-label="Tipo de regla">
      <h3 className="xfa-paso__titulo">¿Qué debe aceptar esta pregunta?</h3>
      <div className="xfa-galeria">
        {modosPara(base).map((m) => (
          <button key={m} type="button" className="xfa-formato" onClick={() => onElegir(m)}>
            <b>{OPCIONES[m].nombre}</b>
            <span>{OPCIONES[m].ej}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Nombre del modo elegido, para el encabezado del editor abierto. */
export const nombreModo = (m: ModoRegla) => OPCIONES[m].nombre;
