import { beforeEach, describe, expect, it } from "vitest";

import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import { DESTINO_NUEVO, destinoDeLaEscena } from "./accionesDeEscenas";
import { opcionesDeDestino, tituloDeLaGrabacion } from "./EscenaGrabada";
import type { Paso } from "../modelo/tipos";
import { lugarDeLaGrabacion } from "./grabarPaso";
import type { DatosParaProponer } from "./laminasDePartida";
import { modoDeLaDireccion, opcionesDelModo, searchDelModo } from "./ModoDeRecorridos";
import { tableroDePrueba } from "./recorridosDePrueba";
import { cerrarGrabacion, deshacerGrabacion, grabarYMostrar, moverGrabacion, useEscenaGrabada } from "./useEscenaGrabada";

const t0 = tableroDePrueba();
const panorama = t0.paginas[0];
const datos: DatosParaProponer = { categorias: () => [], seccion: () => null };
const otro = { ...t0.recorridos[0], id: "r_otro", nombre: "Para el comité", pasos: [] };
const conDos = { ...t0, recorridos: [...t0.recorridos, otro] };

beforeEach(() => {
  cerrarGrabacion();
  useRecorridosStore.getState().reiniciar();
  useTableroStore.setState({ documento: conDos, guardado: conDos, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
});

const escenasDe = (id: string) => useTableroStore.getState().documento?.recorridos.find((r) => r.id === id)?.pasos.length ?? -1;

describe("Grabar escena con su tarjeta (K4)", () => {
  it("graba en el recorrido abierto por última vez y la tarjeta dice el número y el recorrido", () => {
    useRecorridosStore.getState().recordarLamina("r_otro", "");
    const r = grabarYMostrar(panorama, [], ["b_sexo"], datos);
    expect(r).toMatchObject({ recorrido: "r_otro", numero: 1 });
    const g = useEscenaGrabada.getState().grabacion!;
    expect(tituloDeLaGrabacion(g)).toBe("Escena 1 grabada");
    expect(escenasDe("r_otro")).toBe(1);
  });

  it("Deshacer quita la escena en un solo paso y cierra la tarjeta", () => {
    grabarYMostrar(panorama, [], ["b_sexo"], datos);
    const antes = escenasDe("r_gerencia");
    expect(deshacerGrabacion()).toBe(true);
    expect(escenasDe("r_gerencia")).toBe(antes - 1);
    expect(useEscenaGrabada.getState().grabacion).toBeNull();
  });

  it("cambiar el recorrido de destino mueve la escena: sale de uno y entra en el otro", () => {
    grabarYMostrar(panorama, [], ["b_sexo", "b_confianza"], datos);
    const enGerencia = escenasDe("r_gerencia");
    const r = moverGrabacion("r_otro");
    expect(r?.recorrido).toBe("r_otro");
    expect(escenasDe("r_gerencia")).toBe(enGerencia - 1);
    expect(escenasDe("r_otro")).toBe(1);
    expect(useEscenaGrabada.getState().grabacion?.recorrido).toBe("r_otro");
  });

  it("a un recorrido nuevo", () => {
    grabarYMostrar(panorama, [], ["b_sexo"], datos);
    moverGrabacion(DESTINO_NUEVO);
    const docs = useTableroStore.getState().documento!.recorridos;
    expect(docs).toHaveLength(3);
    expect(docs[2].pasos).toHaveLength(1);
  });

  it("si después se editó otra cosa, Deshacer no deshace esa otra cosa", () => {
    grabarYMostrar(panorama, [], ["b_sexo"], datos);
    const { documento, editar } = useTableroStore.getState();
    editar({ ...documento!, identidad: { ...documento!.identidad, titulo: "Otro título" } });
    expect(deshacerGrabacion()).toBe(false);
    expect(useTableroStore.getState().documento?.identidad.titulo).toBe("Otro título");
  });

  it("el destino: el pedido, el último abierto o el primero; con DESTINO_NUEVO, ninguno", () => {
    expect(destinoDeLaEscena(conDos, "r_otro", null)?.id).toBe("r_otro");
    expect(destinoDeLaEscena(conDos, null, "r_otro")?.id).toBe("r_otro");
    expect(destinoDeLaEscena(conDos, null, null)?.id).toBe("r_gerencia");
    expect(destinoDeLaEscena(conDos, DESTINO_NUEVO, "r_otro")).toBeNull();
    expect(opcionesDeDestino(conDos.recorridos).map((o) => o.label)).toEqual(["Para la gerencia", "Para el comité", "Recorrido nuevo"]);
  });

  it("la escena grabada entra antes del cierre con la ficha técnica, que sigue siendo la última", () => {
    const pasos = () => useTableroStore.getState().documento!.recorridos.find((r) => r.id === "r_gerencia")!.pasos.map((p) => p.id);
    expect(pasos().at(-1)).toBe("e_cierre");
    const r = grabarYMostrar(panorama, [], ["b_sexo"], datos)!;
    const r2 = grabarYMostrar(panorama, [], ["b_confianza"], datos)!;
    const ids = pasos();
    expect(ids.at(-1)).toBe("e_cierre");
    expect(ids.slice(-3, -1)).toEqual([r.escena, r2.escena]);
    expect(r2.numero).toBe(ids.length - 1);
  });

  it("un recorrido que solo tiene su cierre recibe la escena delante", () => {
    const soloCierre = { ...otro, pasos: conDos.recorridos[0].pasos.filter((p) => p.id === "e_cierre") };
    const doc = { ...conDos, recorridos: [conDos.recorridos[0], soloCierre] };
    useTableroStore.setState({ documento: doc, guardado: doc });
    const r = grabarYMostrar(panorama, [], ["b_sexo"], datos, "r_otro")!;
    expect(useTableroStore.getState().documento!.recorridos[1].pasos.map((p) => p.id)).toEqual([r.escena, "e_cierre"]);
    expect(r.numero).toBe(1);
  });

  it("el lugar de la grabación: antes de los cierres del final, no de uno en medio", () => {
    const m = (...x: string[]) => x.map((maqueta) => ({ maqueta }) as Pick<Paso, "maqueta">);
    expect(lugarDeLaGrabacion(m())).toBe(0);
    expect(lugarDeLaGrabacion(m("portada", "grafico"))).toBe(2);
    expect(lugarDeLaGrabacion(m("portada", "grafico", "cierre"))).toBe(2);
    expect(lugarDeLaGrabacion(m("portada", "cierre", "grafico"))).toBe(3);
    expect(lugarDeLaGrabacion(m("cierre"))).toBe(0);
  });

  it("una escala partida en dos dice las dos escenas", () => {
    expect(tituloDeLaGrabacion({ numero: 4, escenas: ["a", "b"] })).toBe("Escenas 4 y 5 grabadas");
  });
});

describe("Armar, Leer, Presentar (K1)", () => {
  it("el modo sale de la dirección; sin escenas solo hay armado", () => {
    expect(modoDeLaDireccion("?seccion=recorridos", false, true)).toBe("armar");
    expect(modoDeLaDireccion("?seccion=recorridos&vista=previa", true, true)).toBe("leer");
    expect(modoDeLaDireccion("?seccion=recorridos&panel=presentar", false, true)).toBe("presentar");
    expect(modoDeLaDireccion("?seccion=recorridos&panel=expositor", false, true)).toBe("presentar");
    expect(modoDeLaDireccion("?seccion=recorridos&vista=previa", true, false)).toBe("armar");
  });

  it("cada modo escribe una sola dirección: Leer es vista=previa y Presentar el panel, sin arrastrar el otro", () => {
    const leer = new URLSearchParams(searchDelModo("?seccion=recorridos&pestana=r1&panel=presentar", "leer"));
    expect([leer.get("vista"), leer.get("panel"), leer.get("pestana")]).toEqual(["previa", null, "r1"]);
    const armar = new URLSearchParams(searchDelModo("?seccion=recorridos&vista=previa", "armar"));
    expect(armar.get("vista")).toBeNull();
    const presentar = new URLSearchParams(searchDelModo("?seccion=recorridos&foco=e1", "presentar"));
    expect([presentar.get("panel"), presentar.get("foco")]).toEqual(["presentar", "e1"]);
  });

  it("al armar no ofrece Presentar, que es el botón principal del armado; en Leer sí", () => {
    expect(opcionesDelModo("armar").map(([o]) => o)).toEqual(["armar", "leer"]);
    expect(opcionesDelModo("leer").map(([o]) => o)).toEqual(["armar", "leer", "presentar"]);
  });
});
