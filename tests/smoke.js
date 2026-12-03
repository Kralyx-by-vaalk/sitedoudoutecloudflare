// Test de fumée Playwright : npm i -D playwright && npx playwright install chromium
// puis, site lancé (npm run dev) : node tests/smoke.js
const { chromium } = require("playwright");
const URL = process.env.TARGET_URL || "http://localhost:3000";

(async () => {
  const browser = await chromium.launch();
  try {
    for (const vp of [{ name: "bureau", width: 1440, height: 900 }, { name: "mobile", width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(URL);
      await page.getByLabel("Prénom de l'enfant").fill("Camille");
      await page.getByRole("button", { name: "Robots" }).click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      console.log(vp.name, overflow ? "DÉBORDEMENT HORIZONTAL" : "ok");
      await page.screenshot({ path: `accueil-${vp.name}.png`, fullPage: true });

      // constructeur de livret en 4 étapes
      await page.goto(`${URL}/atelier`);
      await page.getByLabel("Prénom de l'enfant").fill("Camille");
      await page.getByRole("button", { name: "Continuer" }).click();
      await page.getByRole("button", { name: /Licorne magique/ }).first().click();
      await page.getByRole("button", { name: "Continuer" }).click();
      await page.getByRole("button", { name: "Ajouter" }).first().click();
      await page.getByRole("button", { name: "Continuer" }).click();
      await page.getByRole("button", { name: /Ajouter au panier/ }).click();
      await page.getByRole("dialog", { name: "Votre panier" }).waitFor();
      await page.getByRole("link", { name: "Commander" }).click();
      await page.getByLabel("Nom").fill("Camille D.");
      await page.getByLabel("E-mail").fill("camille@example.com");
      await page.getByLabel("Adresse de livraison").fill("1 rue des Nuages, 17400 Saint-Savinien");
      await page.getByRole("button", { name: /Passer la commande/ }).click();
      await page.waitForURL("**/commande/merci");

      // filtres boutique
      await page.goto(`${URL}/collections/tout`);
      const filtres = page.getByRole("button", { name: /^Filtres/ });
      if (await filtres.isVisible()) await filtres.click(); // mobile : filtres repliés par défaut
      await page.getByRole("button", { name: "3 à 4 ans" }).click();
      await page.getByRole("button", { name: "Couleurs" }).click();

      // fiche produit : feuilleter + barre mobile
      await page.goto(`${URL}/produit/premier-livret`);
      await page.getByRole("button", { name: "Page suivante" }).click();
      await page.getByRole("button", { name: /Ajouter au panier/ }).first().click();
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
