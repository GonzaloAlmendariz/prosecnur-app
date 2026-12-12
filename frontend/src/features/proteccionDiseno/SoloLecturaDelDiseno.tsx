// Solo lectura de un módulo de diseño (ADR 0162).
//
// Envuelve la página de Cálculo de muestra y la de Hojas de ruta. Con el
// diseño protegido apaga los campos, interruptores y casillas de la página
// (se siguen viendo, con su valor) y deja libres la navegación, las vistas y
// las descargas. Lo que no es un campo, como elegir un distrito en el mapa,
// lo frena el motor: si rechaza un cambio, la página se vuelve a montar con lo
// guardado para que no quede a la vista algo que no se aplicó.

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

import { registrarCandadoDelDiseno } from "../../components/ranuraDelCandado";
import { CandadoDelDiseno } from "./CandadoDelDiseno";
import { useProteccionDiseno } from "./store";
import "./candado-del-diseno.css";

// La barra del módulo dibuja este candado (components/ranuraDelCandado.ts).
registrarCandadoDelDiseno(CandadoDelDiseno);

/** Controles que cambian datos. Búsquedas y lo marcado como libre quedan fuera. */
const CONTROLES = [
  'input:not([type="hidden"]):not([type="search"])',
  "select",
  "textarea",
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="slider"]',
  '[role="spinbutton"]',
].join(", ");

const LIBRE = '[data-protegido-libre], [role="search"], [role="searchbox"]';

type Apagable = HTMLElement & { disabled: boolean };

function apagarControles(raiz: HTMLElement) {
  raiz.querySelectorAll<HTMLElement>(CONTROLES).forEach((el) => {
    if (el.closest(LIBRE) || !("disabled" in el)) return;
    const control = el as Apagable;
    if (control.disabled && control.dataset.protegidoApagado !== "true") return;
    if (!control.disabled) control.disabled = true;
    control.dataset.protegidoApagado = "true";
  });
}

function encenderControles(raiz: HTMLElement) {
  raiz.querySelectorAll<HTMLElement>('[data-protegido-apagado="true"]').forEach((el) => {
    delete el.dataset.protegidoApagado;
    if ("disabled" in el) (el as Apagable).disabled = false;
  });
}

export function SoloLecturaDelDiseno({ children }: { children: ReactNode }) {
  const { estado } = useProteccionDiseno();
  const ref = useRef<HTMLDivElement | null>(null);
  const [montaje, setMontaje] = useState(0);
  const bloqueada = estado.bloqueada;

  useEffect(() => {
    const raiz = ref.current;
    if (!raiz || !bloqueada) return undefined;
    let cuadro = 0;
    const programar = () => {
      if (cuadro) return;
      cuadro = window.requestAnimationFrame(() => {
        cuadro = 0;
        apagarControles(raiz);
      });
    };
    apagarControles(raiz);
    const observador = new MutationObserver(programar);
    observador.observe(raiz, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });
    return () => {
      observador.disconnect();
      if (cuadro) window.cancelAnimationFrame(cuadro);
      encenderControles(raiz);
    };
  }, [bloqueada, montaje]);

  useEffect(() => {
    if (!bloqueada) return undefined;
    const volverALoGuardado = () => setMontaje((n) => n + 1);
    window.addEventListener("pulso:diseno-protegido", volverALoGuardado);
    return () => window.removeEventListener("pulso:diseno-protegido", volverALoGuardado);
  }, [bloqueada]);

  return (
    <div ref={ref} className="solo-lectura-diseno" data-diseno-protegido={bloqueada ? "true" : undefined}>
      <Fragment key={montaje}>{children}</Fragment>
    </div>
  );
}
