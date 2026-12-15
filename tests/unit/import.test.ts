import { describe, expect, it } from "vitest";
import { parseCsv, toProductRows } from "../../scripts/import/lib";

describe("import des produits", () => {
  it("lit un CSV avec guillemets, virgules et retours à la ligne dans les champs", () => {
    const csv = 'nom_fr;prix_fcfa;description_fr\n"Thé ; détox";12 500;"Ligne 1\nLigne ""2"""\n';
    expect(parseCsv(csv)).toEqual([{ nom_fr: "Thé ; détox", prix_fcfa: "12 500", description_fr: 'Ligne 1\nLigne "2"' }]);
  });

  it("accepte aussi la virgule comme séparateur", () => {
    expect(parseCsv("nom_fr,prix_fcfa\nA,1000\n")).toEqual([{ nom_fr: "A", prix_fcfa: "1000" }]);
  });

  it("transforme les lignes en produits, avec les erreurs par ligne", () => {
    const { products, errors } = toProductRows([
      { nom_fr: "Thé Minceur", prix_fcfa: "12 500", photos: "the-1.jpg | the-2.jpg", visible: "oui" },
      { nom_fr: "", prix_fcfa: "1000" },
      { nom_fr: "Gélules", prix_fcfa: "abc" },
    ]);
    expect(products).toEqual([{
      slug: "the-minceur", name_fr: "Thé Minceur", name_en: "Thé Minceur", desc_fr: "", desc_en: "",
      price_fcfa: 12500, position: 0, active: true, photos: ["the-1.jpg", "the-2.jpg"],
    }]);
    expect(errors).toEqual(["ligne 3 : nom_fr manquant", "ligne 4 : prix_fcfa invalide (abc)"]);
  });
});
