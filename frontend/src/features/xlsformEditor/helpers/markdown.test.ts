import { describe, expect, test } from "vitest";
import { renderMarkdown, renderMarkdownInline, sanitizeColor, stripMarkdown } from "./markdown";

describe("sanitizeColor", () => {
  test("acepta hex de 3/6/8 dígitos", () => {
    expect(sanitizeColor("#e11d48")).toBe("#e11d48");
    expect(sanitizeColor("#ABC")).toBe("#abc");
    expect(sanitizeColor("#11223344")).toBe("#11223344");
  });
  test("acepta keywords de la whitelist", () => {
    expect(sanitizeColor("Red")).toBe("red");
    expect(sanitizeColor("blue")).toBe("blue");
  });
  test("rechaza valores arbitrarios → inherit (anti-inyección)", () => {
    expect(sanitizeColor("red;} body{display:none")).toBe("inherit");
    expect(sanitizeColor("url(javascript:alert(1))")).toBe("inherit");
    expect(sanitizeColor("expression(x)")).toBe("inherit");
  });
});

describe("renderMarkdownInline — color", () => {
  test("reconstruye <span style=color> con color saneado", () => {
    const html = renderMarkdownInline('Hola <span style="color:#e11d48">rojo</span>');
    expect(html).toContain('<span style="color:#e11d48">rojo</span>');
  });
  test("un color con `;` no reconstruye el span (queda escapado, sin inyección)", () => {
    const html = renderMarkdownInline('<span style="color:red;}evil">x</span>');
    // El patrón no calza → el span queda escapado como texto inerte,
    // nunca como un <span style> vivo que rompa el atributo.
    expect(html).not.toContain('<span style="color:red;}evil"');
    expect(html).toContain("&lt;span");
  });
  test("un keyword de color fuera de whitelist se sanea a inherit", () => {
    const html = renderMarkdownInline('<span style="color:hotpink">x</span>');
    expect(html).toContain('<span style="color:inherit">x</span>');
  });
  test("procesa negrita dentro del color", () => {
    const html = renderMarkdownInline('<span style="color:blue">**fuerte**</span>');
    expect(html).toContain('<span style="color:blue"><strong>fuerte</strong></span>');
  });
  test("HTML no whitelisteado sigue escapado", () => {
    const html = renderMarkdownInline('<script>alert(1)</script>');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("renderMarkdownInline — encabezado", () => {
  test("#### al inicio de línea → span de encabezado", () => {
    const html = renderMarkdownInline("#### Título");
    expect(html).toContain('<span class="pulso-md-h4">Título</span>');
  });
  test("#### en medio de texto NO es encabezado", () => {
    const html = renderMarkdownInline("texto #### no");
    expect(html).not.toContain("pulso-md-h4");
  });
});

describe("stripMarkdown", () => {
  test("quita prefijo de encabezado y spans de color, deja el texto", () => {
    expect(stripMarkdown("#### Título")).toBe("Título");
    expect(stripMarkdown('<span style="color:#e11d48">rojo</span>')).toBe("rojo");
    expect(stripMarkdown('a **b** <span style="color:blue">c</span>')).toBe("a b c");
  });
});

describe("guion bajo dentro de una palabra", () => {
  test("los nombres con _ no se vuelven cursiva (Pag10 (p14_1-p17_6))", () => {
    expect(renderMarkdownInline("Pag10 (p14_1-p17_6)")).toBe("Pag10 (p14_1-p17_6)");
    expect(stripMarkdown("Pag10 (p14_1-p17_6)")).toBe("Pag10 (p14_1-p17_6)");
    expect(stripMarkdown("nota_pag1_1")).toBe("nota_pag1_1");
    expect(renderMarkdownInline("a__b__c")).toBe("a__b__c");
  });
  test("el énfasis con _ entre espacios se mantiene", () => {
    expect(renderMarkdownInline("una _palabra_ suelta")).toBe("una <em>palabra</em> suelta");
    expect(renderMarkdownInline("una __fuerte__ aquí")).toBe("una <strong>fuerte</strong> aquí");
    expect(stripMarkdown("(_nota_)")).toBe("(nota)");
  });
});

describe("stripMarkdown con una tabla", () => {
  test("resume la tabla por sus columnas y conserva el texto de alrededor", () => {
    const nota = "Compare a estas dos personas.\n| | Persona A | Persona B |\n|---|---|---|\n| Edad | 42 | 62 |";
    expect(stripMarkdown(nota)).toBe("Compare a estas dos personas. Tabla: Persona A, Persona B");
    expect(stripMarkdown("Una nota con | barras sueltas | sin separadora.")).toBe("Una nota con | barras sueltas | sin separadora.");
  });
});

describe("negrita escrita como HTML (instrumento importado)", () => {
  // Caso real (Encuesta de medios DCI): la ficha y "Así se ve" mostraban el código en vez de la negrita.
  const nota = 'Por favor, ordene los medios que marcó, <span style="font-weight:bold">del que más busca al que menos</span>:';
  test("se pinta como negrita, nunca como código escapado", () => {
    for (const html of [renderMarkdownInline(nota), renderMarkdown(nota)]) {
      expect(html).toContain("<strong>del que más busca al que menos</strong>");
      expect(html).not.toContain("&lt;span");
    }
    expect(renderMarkdownInline("Elija <b>uno</b> o <em>dos</em>")).toBe("Elija <strong>uno</strong> o <em>dos</em>");
  });
  test("el texto plano sale sin marcas", () => {
    expect(stripMarkdown(nota)).toBe("Por favor, ordene los medios que marcó, del que más busca al que menos:");
  });
  test("el resto del HTML sigue escapado", () => {
    expect(renderMarkdownInline('<span style="font-size:20px">x</span>')).toContain("&lt;span");
  });
});
