import { describe, expect, it } from "vitest";
import { RegistroDeLlegadas, progreso, rebote, suaveSalida } from "./animacion";
import { cajaDeJornada, claveDeJornada, debeSeguir } from "./camaraQueAcompana";
import { armarPista, repartirEnCarriles, segundosDeHora } from "./carrilesDeHorario";
import { DURACION_DE_TARJETA_MS, SALIDA_DE_TARJETA_MS, estadoConCierre, estadoDeTarjeta } from "./tarjetaEmergente";
import { conAlfa } from "./colores";

describe("curvas", () => {
  it("empiezan en 0 y terminan en 1; el rebote pasa de 1 antes de asentarse", () => {
    expect(suaveSalida(0)).toBe(0);
    expect(suaveSalida(1)).toBe(1);
    expect(rebote(0)).toBeCloseTo(0);
    expect(rebote(1)).toBe(1);
    expect(Math.max(...[0.6, 0.7, 0.8].map(rebote))).toBeGreaterThan(1);
  });

  it("lo que no llegó en esta reproducción ya está entero", () => {
    expect(progreso(null, 5000, 0, 300)).toBe(1);
    expect(progreso(1000, 1000, 260, 460)).toBe(0);
    expect(progreso(1000, 1490, 260, 460)).toBeCloseTo(0.5);
  });
});

describe("una sola tarjeta y sin rastro", () => {
  it("la tarjeta es la del último que llegó", () => {
    const registro = new RegistroDeLlegadas();
    registro.marcar("a", 100);
    registro.marcar("b", 900);
    registro.marcar("c", 500);
    expect(registro.ultima()).toBe("b");
  });

  it("entra desde alfa 0 y escala 0.94, y termina en alfa 0 ya sin pedir cuadros", () => {
    expect(estadoDeTarjeta(0)).toMatchObject({ alfa: 0, escala: 0.94 });
    expect(estadoDeTarjeta(1200)).toMatchObject({ alfa: 1, escala: 1 });
    const cerca = estadoDeTarjeta(DURACION_DE_TARJETA_MS - 1);
    expect(cerca.alfa).toBeLessThan(0.01);
    expect(estadoDeTarjeta(DURACION_DE_TARJETA_MS)).toMatchObject({ alfa: 0, viva: false });
  });

  it("el lienzo se sigue repintando hasta después de que la tarjeta se va", () => {
    const registro = new RegistroDeLlegadas();
    registro.marcar("a", 0);
    // La tarjeta sale 300 ms después de llegar el formulario y dura 2700 ms.
    expect(registro.animando(300 + DURACION_DE_TARJETA_MS)).toBe(true);
    expect(registro.animando(4000)).toBe(false);
  });

  it("al volver el encuadre la tarjeta se cierra antes de su tiempo y no queda viva", () => {
    const registro = new RegistroDeLlegadas();
    registro.marcar("a", 0);
    expect(registro.tarjetaCerradaEn()).toBeNull();
    registro.cerrarTarjeta(1400);
    expect(registro.tarjetaCerradaEn()).toBe(1400);
    const plena = estadoDeTarjeta(1100);
    expect(estadoConCierre(plena, null)).toEqual(plena);
    expect(estadoConCierre(plena, SALIDA_DE_TARJETA_MS / 2).alfa).toBeCloseTo(plena.alfa / 2);
    expect(estadoConCierre(plena, SALIDA_DE_TARJETA_MS)).toMatchObject({ alfa: 0, viva: false });
    // Otra llegada (una reproducción nueva) devuelve la tarjeta a su curso.
    registro.marcar("b", 2000);
    expect(registro.tarjetaCerradaEn()).toBeNull();
  });

  it("la sombra del Canvas sale del token con alfa", () => {
    expect(conAlfa("#17212f", 0.16)).toBe("rgba(23, 33, 47, 0.16)");
  });
});

describe("pista de horario en carriles", () => {
  it("dos marcas que se pisan van a carriles distintos y ninguna se solapa con otra de su carril", () => {
    const tramos = [{ x0: 0, ancho: 10 }, { x0: 5, ancho: 10 }, { x0: 12, ancho: 4 }, { x0: 30, ancho: 4 }];
    const carriles = repartirEnCarriles(tramos);
    expect(carriles).toEqual([0, 1, 0, 0]);
    for (let i = 0; i < tramos.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        if (carriles[i] !== carriles[j]) continue;
        const [a, b] = [tramos[j], tramos[i]];
        expect(a.x0 + a.ancho <= b.x0 || b.x0 + b.ancho <= a.x0).toBe(true);
      }
    }
  });

  it("la duración tiene tope de 90 min y la hora es el final del formulario", () => {
    const pista = armarPista([
      { id: "1", hora: "10:00", duracionSegundos: 600 },
      { id: "2", hora: "10:02", duracionSegundos: 120 },
      { id: "3", hora: "16:00", duracionSegundos: 4 * 3600 },
    ]);
    expect(pista.marcas.find((m) => m.id === "3")!.inicio).toBe(segundosDeHora("16:00")! - 90 * 60);
    expect(pista.carriles).toBe(2);
    expect(pista.horas.map((h) => h.rotulo)).toContain("12:00");
    expect(pista.pausas).toHaveLength(1);
  });

  it("sin hora no hay marcas", () => {
    expect(armarPista([{ id: "1", hora: "", duracionSegundos: 60 }]).marcas).toEqual([]);
  });
});

describe("cámara que acompaña", () => {
  it("vuela al cambiar de jornada o si el formulario cae cerca del borde", () => {
    const tamano = { w: 800, h: 600 };
    const jornada = claveDeJornada("2026-06-14", "P571");
    expect(debeSeguir({ jornadaPrevia: null, jornada, enPantalla: [400, 300], tamano })).toBe(true);
    expect(debeSeguir({ jornadaPrevia: jornada, jornada, enPantalla: [400, 300], tamano })).toBe(false);
    expect(debeSeguir({ jornadaPrevia: jornada, jornada, enPantalla: [790, 300], tamano })).toBe(true);
  });

  it("la caja de la jornada no acerca de más con un solo formulario", () => {
    expect(cajaDeJornada([[100, 100]], 120)).toEqual([40, 40, 160, 160]);
    expect(cajaDeJornada([])).toBeNull();
  });
});
