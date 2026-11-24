import { describe, expect, it } from "vitest";

import { documentoParaR } from "../../../../api/dashboardTablero";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import {
  agregarLogos,
  causaDeArchivo,
  dataUriDeImagen,
  describirLogo,
  MAX_BYTES_DE_IMAGEN,
  moverLogo,
  nombreDeLogo,
  quitarLogo,
  reemplazarLogo,
  tipoDeImagen,
  usosDelLogo,
} from "./logos";
import { normalizarTablero } from "./normalizar";
import { escenaDelPaso } from "./operacionesDeEscenas";
import type { Bloque, ElementoImagen, Tablero } from "./tipos";

const base = tableroDePrueba();
const LOGO = base.identidad.logos[0].id;
const OTRO = "7a2d3b0f-4c8e-4f2b-8d66-3e9f1c8b5f24";
const imagen = (id: string, logo: string, alt: string): Bloque => ({
  id, tipo: "imagen", posicion: { col: 0, fila: 20, ancho: 3, alto: 3 }, consulta: null, aspecto: { imagen: logo, alt, titulo: "Aliados" }, interaccion: {}, animacion: {},
});
/** El tablero de prueba (su logo está en la portada y en una escena de imagen) con dos logos y un bloque Imagen. */
const t0: Tablero = {
  ...agregarLogos(base, [{ id: OTRO, alt: "Cooperante" }]),
  paginas: base.paginas.map((p, i) => (i === 0 ? { ...p, bloques: [...p.bloques, imagen("b_logo", LOGO, "Logo del estudio"), { ...imagen("b_logo2", LOGO, "Texto propio"), posicion: { col: 3, fila: 20, ancho: 3, alto: 3 } }] } : p)),
};
const bloque = (t: Tablero, id: string) => t.paginas.flatMap((p) => p.bloques).find((b) => b.id === id)!;
const escenas = (t: Tablero) => t.recorridos.flatMap((r) => r.pasos.map((p) => escenaDelPaso(t, r, p)));
const imagenes = (t: Tablero) => escenas(t).flatMap((e) => e.elementos.filter((x): x is ElementoImagen => x.tipo === "imagen"));
const guardable = (t: Tablero) => expect(() => normalizarTablero(documentoParaR(t))).not.toThrow();

describe("archivo", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]);

  it("el tipo sale de los bytes, no del nombre", () => {
    expect(tipoDeImagen(png)).toBe("png");
    expect(tipoDeImagen(jpeg)).toBe("jpeg");
    expect(tipoDeImagen(new TextEncoder().encode("GIF89a............"))).toBeNull();
    expect(tipoDeImagen(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(tipoDeImagen(new Uint8Array([]))).toBeNull();
  });

  it("el data URI lleva el tipo de los bytes y los devuelve iguales, también más largos que un trozo", () => {
    const largo = new Uint8Array(0x8000 * 2 + 7).map((_, i) => i % 251);
    const [cabecera, datos] = dataUriDeImagen(largo, "jpeg").split(",");
    expect(cabecera).toBe("data:image/jpeg;base64");
    expect([...atob(datos)].map((c) => c.charCodeAt(0))).toEqual([...largo]);
  });

  it("peso y tipo se rechazan antes de mandar nada; justo en el tope pasa", () => {
    expect(causaDeArchivo(MAX_BYTES_DE_IMAGEN, "png")).toBeNull();
    expect(causaDeArchivo(MAX_BYTES_DE_IMAGEN + 1, "png")).toBe("Pesa más de 1 MB.");
    expect(causaDeArchivo(10, null)).toBe("No es PNG ni JPEG.");
    expect(causaDeArchivo(0, null)).toBe("El archivo está vacío.");
  });
});

describe("logos del documento", () => {
  it("se suman al final sin repetirse y el documento se puede guardar", () => {
    expect(t0.identidad.logos.map((l) => l.id)).toEqual([LOGO, OTRO]);
    expect(agregarLogos(t0, [{ id: OTRO, alt: "Otro texto" }])).toBe(t0);
    guardable(t0);
  });

  it("sin texto alternativo se nombra por su lugar, nunca por su identificador", () => {
    const t = describirLogo(t0, OTRO, "  ");
    expect(nombreDeLogo(t.identidad.logos, OTRO)).toBe("Logo 2");
    expect(nombreDeLogo(t.identidad.logos, LOGO)).toBe("Logo del estudio");
  });

  it("describir sigue a las copias heredadas en bloques y escenas, y respeta las propias", () => {
    const t = describirLogo(t0, LOGO, "Logo  del   cliente");
    expect(t.identidad.logos[0].alt).toBe("Logo del cliente");
    expect(bloque(t, "b_logo").aspecto).toMatchObject({ alt: "Logo del cliente", titulo: "Aliados" });
    expect(bloque(t, "b_logo2").aspecto.alt).toBe("Texto propio");
    const antes = imagenes(t0);
    imagenes(t).forEach((x, i) => expect(x.alt).toBe(antes[i].alt === "Logo del estudio" ? "Logo del cliente" : antes[i].alt));
    expect(describirLogo(t, LOGO, "Logo del cliente")).toBe(t);
    guardable(t);
  });

  it("el orden cambia de uno en uno y en los extremos no hace nada", () => {
    expect(moverLogo(t0, OTRO, -1).identidad.logos.map((l) => l.id)).toEqual([OTRO, LOGO]);
    expect(moverLogo(t0, LOGO, -1)).toBe(t0);
    expect(moverLogo(t0, OTRO, 1)).toBe(t0);
    expect(moverLogo(t0, OTRO, 0)).toBe(t0);
  });
});

describe("dónde se usa", () => {
  it("bloques Imagen, escenas y el patrón de lámina; este último solo del primer logo", () => {
    const usos = usosDelLogo(t0, LOGO);
    expect(usos.filter((u) => u.clase === "bloque").map((u) => u.id)).toEqual(["b_logo", "b_logo2"]);
    expect(usos.filter((u) => u.clase === "escena").map((u) => u.id)).toEqual(["e_portada", "e_imagen"]);
    expect(usos.filter((u) => u.clase === "patron")).toHaveLength(1);
    expect(usosDelLogo(t0, OTRO)).toEqual([]);
    expect(usosDelLogo(moverLogo(t0, OTRO, -1), OTRO)).toEqual([expect.objectContaining({ clase: "patron" })]);
  });

  it("un recorrido sin logo en su patrón no cuenta", () => {
    const t: Tablero = { ...t0, recorridos: t0.recorridos.map((r) => ({ ...r, patron: { ...r.patron, logo: "ninguno" } })) };
    expect(usosDelLogo(t, LOGO).some((u) => u.clase === "patron")).toBe(false);
  });
});

describe("quitar y reemplazar", () => {
  it("quitar lo saca de bloques y escenas; lo demás queda igual y el documento se puede guardar", () => {
    const t = quitarLogo(t0, LOGO);
    expect(t.identidad.logos.map((l) => l.id)).toEqual([OTRO]);
    expect(bloque(t, "b_logo").aspecto).toEqual({ titulo: "Aliados" });
    expect(imagenes(t)).toEqual([]);
    expect(escenas(t).map((e) => e.id)).toEqual(escenas(t0).map((e) => e.id));
    const otras = (x: Tablero) => escenas(x).filter((e) => e.id !== "e_portada" && e.id !== "e_imagen");
    expect(otras(t)).toEqual(otras(t0));
    expect(t.recorridos[0].graficos).toEqual(t0.recorridos[0].graficos);
    expect(usosDelLogo(t, LOGO)).toEqual([]);
    guardable(t);
  });

  it("sin sacarlo de donde se usa, el motor rechazaría el documento (lo que evita quitarLogo)", () => {
    const aMedias: Tablero = { ...t0, identidad: { ...t0.identidad, logos: [{ id: OTRO, alt: "" }] } };
    expect(() => normalizarTablero(documentoParaR(aMedias))).toThrow();
  });

  it("reemplazar cambia la imagen en todas partes y conserva el texto y el lugar", () => {
    const NUEVO = "aa2d3b0f-4c8e-4f2b-8d66-3e9f1c8b5f24";
    const t = reemplazarLogo(t0, LOGO, NUEVO);
    expect(t.identidad.logos).toEqual([{ id: NUEVO, alt: "Logo del estudio" }, { id: OTRO, alt: "Cooperante" }]);
    expect(bloque(t, "b_logo").aspecto.imagen).toBe(NUEVO);
    expect(imagenes(t).map((x) => x.imagen)).toEqual([NUEVO, NUEVO]);
    guardable(t);
  });

  it("reemplazar por otro logo del tablero lo deja una sola vez", () => {
    const t = reemplazarLogo(t0, LOGO, OTRO);
    expect(t.identidad.logos.map((l) => l.id)).toEqual([OTRO]);
    expect(bloque(t, "b_logo").aspecto.imagen).toBe(OTRO);
    guardable(t);
  });
});
