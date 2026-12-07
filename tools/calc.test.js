const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const calc = require("./calc.js");

function close(actual, expected, eps) {
  const limit = eps == null ? 1e-6 : eps;
  assert.ok(Number.isFinite(actual), "expected a finite number, got " + actual);
  assert.ok(Math.abs(actual - expected) <= limit, actual + " !== " + expected);
}

const C = calc.CONST;

assert.ok(Math.abs(C.SQFT_PER_M2 - 10.7639104167) < 1e-9);
assert.equal(Math.round(C.M2_PER_SQFT * 1e8) / 1e8, 0.09290304);
close(C.G_PER_LB, 453.59237, 0);
close(C.LB_PER_US_GAL_WATER, 8.345404452, 1e-9);
close(1 * C.G_PER_LB / (1000 * C.M2_PER_SQFT), 4.8824276, 1e-6);

const lawn = calc.lawnFertilizer({
  area: "5,000",
  areaUnit: "sqft",
  n: "24",
  p: "0",
  k: "6",
  lbNPer1000: "1",
  bagWeight: "15",
  bagUnit: "lb"
});
assert.equal(lawn.ok, true);
close(lawn.lbN, 5);
close(lawn.productLb, 5 / 0.24);
close(lawn.lbPer1000, 1 / 0.24);
close(lawn.bagsExact, (5 / 0.24) / 15);
assert.equal(lawn.bagsToBuy, 2);
close(lawn.leftoverLb, 30 - 5 / 0.24);
close(lawn.sqftPerBag, 3600, 1e-6);
close(lawn.delivered.k2o, (5 / 0.24) * 0.06);
close(lawn.delivered.elementalK, (5 / 0.24) * 0.06 * 0.83);
assert.equal(lawn.delivered.p2o5, 0);
assert.equal(lawn.cautionOverOnePound, false);
assert.equal(calc.formatLb(lawn.productLb), "20.83 lb");
assert.equal(calc.formatLb(lawn.lbPer1000), "4.17 lb");
assert.equal(calc.withCommas(lawn.sqftPerBag, 0), "3,600");

const metric = calc.lawnFertilizer({
  area: "92.90304",
  areaUnit: "m2",
  n: 10,
  p: 0,
  k: 0,
  lbNPer1000: 1,
  bagWeight: 10,
  bagUnit: "lb"
});
assert.equal(metric.ok, true);
close(metric.areaSqft, 1000, 1e-6);
close(metric.productLb, 10, 1e-6);
assert.equal(metric.bagsToBuy, 1);
close(metric.gNPerM2, 4.8824276, 1e-5);

const heavy = calc.lawnFertilizer({
  area: 1000,
  areaUnit: "sqft",
  n: 20,
  p: 0,
  k: 0,
  lbNPer1000: 1.5,
  bagWeight: 5,
  bagUnit: "kg"
});
assert.equal(heavy.ok, true);
assert.equal(heavy.cautionOverOnePound, true);
close(heavy.bagLb, 5 * C.LB_PER_KG);
close(heavy.productLb, 1.5 / 0.2);

assert.equal(calc.lawnFertilizer({
  area: 1000, areaUnit: "sqft", n: 0, p: 10, k: 10, lbNPer1000: 1, bagWeight: 10, bagUnit: "lb"
}).ok, false);
assert.equal(calc.lawnFertilizer({
  area: 0, areaUnit: "sqft", n: 10, p: 0, k: 0, lbNPer1000: 1, bagWeight: 10, bagUnit: "lb"
}).ok, false);
const none = calc.lawnFertilizer({
  area: 2000, areaUnit: "sqft", n: 10, p: 0, k: 0, lbNPer1000: 0, bagWeight: 10, bagUnit: "lb"
});
assert.equal(none.ok, true);
assert.equal(none.productLb, 0);
assert.equal(none.bagsToBuy, 0);

const summed = calc.lawnFertilizer({
  area: 1000, areaUnit: "sqft", n: 70, p: 40, k: 20, lbNPer1000: 1, bagWeight: 10, bagUnit: "lb"
});
assert.equal(summed.ok, true);
assert.equal(summed.grade.over, true);

assert.equal(calc.wholeBags(2), 2);
assert.equal(calc.wholeBags(1.0000000002), 1);
assert.equal(calc.wholeBags(1.01), 2);
assert.equal(calc.wholeBags(0), 0);

const plant = calc.gardenPlant({
  n: 10, p: 10, k: 10, nutrient: "n", amount: 2, amountUnit: "g", plants: 4
});
assert.equal(plant.ok, true);
close(plant.gramsProductPerPlant, 20);
close(plant.totalProductG, 80);
close(plant.deliveredPerPlant.p2o5, 2);
close(plant.deliveredPerPlant.elementalP, 2 * 0.436);
close(plant.deliveredPerPlant.elementalK, 2 * 0.83);

const bed = calc.gardenBed({
  n: 5, p: 10, k: 5, nutrient: "p", area: 1000, areaUnit: "sqft", rate: 1, rateUnit: "lbPer1000"
});
assert.equal(bed.ok, true);
close(bed.productLb, 10);
close(bed.delivered.n, 0.5);
close(bed.delivered.k2o, 0.5);
close(bed.delivered.elementalP, 0.436);

const bedMetric = calc.gardenBed({
  n: 20, p: 0, k: 0, nutrient: "n", area: 2, areaUnit: "m2", rate: 5, rateUnit: "gPerM2"
});
assert.equal(bedMetric.ok, true);
close(bedMetric.productG, 50);
close(bedMetric.rateLbPer1000, bedMetric.nutrientLb / (bedMetric.areaSqft / 1000));

const gallon = calc.gardenGallon({
  n: 4, p: 0, k: 0, nutrient: "n", concentrationUnit: "ppm", amount: 100,
  lbPerGal: 10, gallons: 1
});
assert.equal(gallon.ok, true);
close(gallon.gNutrientPerGal, 0.3785411784, 1e-9);
close(gallon.gProductPerGal, 0.3785411784 / 0.04, 1e-9);
close(gallon.mLPerGal, 7.897698, 1e-5);
close(gallon.ppm, 100, 1e-6);
close(gallon.tspPerGal, gallon.galProductPerGal * 768);

const byMass = calc.gardenGallon({
  n: 4, p: 2, k: 2, nutrient: "n", concentrationUnit: "gPerGal", amount: gallon.gNutrientPerGal,
  lbPerGal: 10, gallons: 2
});
assert.equal(byMass.ok, true);
close(byMass.mLPerGal, gallon.mLPerGal, 1e-6);
close(byMass.totalML, gallon.mLPerGal * 2, 1e-5);
close(byMass.ppmP2O5, byMass.ppmN * (2 / 4), 1e-6);

assert.equal(calc.gardenGallon({
  n: 4, p: 0, k: 0, nutrient: "n", concentrationUnit: "ppm", amount: 100,
  lbPerGal: "", gallons: 1
}).ok, false);

const costs = calc.compareCosts([
  { name: "10-10-10", price: "15", packageMode: "weight", weight: "20", weightUnit: "lb", n: 10, p: 10, k: 10 },
  { name: "Urea", price: 25, packageMode: "weight", weight: 50, weightUnit: "lb", n: 46, p: 0, k: 0 },
  { name: "blank", price: "", weight: "", volume: "", lbPerGal: "", n: "", p: "", k: "" }
], "");
assert.equal(costs.ok, true);
assert.equal(costs.products.length, 2);
assert.equal(costs.products[0].name, "Urea");
close(costs.products[0].perLbN, 25 / 23);
close(costs.products[0].lbN, 23);
assert.equal(costs.products[0].lowestN, true);
close(costs.products[1].perLbN, 7.5);
close(costs.products[1].perLbProduct, 0.75);
close(costs.products[1].perKgN, 7.5 * C.LB_PER_KG);
assert.equal(costs.products[1].lowestN, false);
assert.equal(calc.formatMoney(costs.products[1].perLbN), "7.50");
assert.equal(calc.formatMoney(costs.products[0].perLbN), "1.09");

const rated = calc.compareCosts([
  { name: "Garden", price: 15, packageMode: "weight", weight: 20, weightUnit: "lb", n: 10, p: 10, k: 10 }
], 1);
assert.equal(rated.ok, true);
close(rated.products[0].per1000, 7.5);

const liquid = calc.compareCosts([
  { name: "Liquid", price: 12, packageMode: "volume", volume: 1, volumeUnit: "gal", lbPerGal: 10, n: 3, p: 0, k: 0 }
], "");
assert.equal(liquid.ok, true);
close(liquid.products[0].weightLb, 10);
close(liquid.products[0].perLbN, 40);
assert.equal(liquid.products[0].perLbP, null);

const liter = calc.compareCosts([
  { name: "Liter", price: 4, packageMode: "volume", volume: 1, volumeUnit: "L", lbPerGal: 10, n: 3, p: 0, k: 0 }
], "");
assert.equal(liter.ok, true);
close(liter.products[0].weightLb, 10 / C.L_PER_US_GAL);

const noN = calc.compareCosts([
  { name: "Phosphate", price: 10, packageMode: "weight", weight: 10, weightUnit: "lb", n: 0, p: 20, k: 0 },
  { name: "N", price: 10, packageMode: "weight", weight: 10, weightUnit: "lb", n: 10, p: 0, k: 0 }
], "");
assert.equal(noN.ok, true);
assert.equal(noN.products[0].name, "N");
assert.equal(noN.products[1].perLbN, null);
assert.equal(noN.products[1].lowestN, false);
close(noN.products[1].perLbP, 5);

const tie = calc.compareCosts([
  { name: "A", price: 10, packageMode: "weight", weight: 10, weightUnit: "lb", n: 10, p: 0, k: 0 },
  { name: "B", price: 20, packageMode: "weight", weight: 20, weightUnit: "lb", n: 10, p: 0, k: 0 }
], "");
assert.equal(tie.products[0].lowestN, true);
assert.equal(tie.products[1].lowestN, true);

assert.equal(calc.compareCosts([
  { name: "Bad", price: 10, packageMode: "weight", weight: "", weightUnit: "lb", n: 10, p: 0, k: 0 }
], "").ok, false);

const root = path.join(__dirname, "..");
const pages = [
  "tools/index.html",
  "tools/lawn-fertilizer-calculator.html",
  "tools/garden-npk-calculator.html",
  "tools/fertilizer-cost-comparison.html"
];
const app = "https://apps.apple.com/app/id6820651667";
for (const rel of pages) {
  const html = fs.readFileSync(path.join(root, rel), "utf8");
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+"/);
  assert.match(html, /<h1>[^<]+<\/h1>/);
  assert.ok(html.includes(app), rel + " missing App Store link");
  assert.match(html, /Free tools/);
  assert.match(html, /application\/ld\+json/);
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(json, rel + " missing JSON-LD");
  const data = JSON.parse(json[1]);
  assert.equal(data["@type"], "FAQPage");
  assert.ok(data.mainEntity.length >= 3);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, "");
  for (const q of data.mainEntity) {
    assert.equal(q["@type"], "Question");
    assert.ok(text.includes(q.name), rel + " FAQ question not visible: " + q.name);
    assert.ok(text.includes(q.acceptedAnswer.text), rel + " FAQ answer not visible: " + q.name);
  }
}

const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
for (const url of [
  "https://cividiso.github.io/feedwise-site/",
  "https://cividiso.github.io/feedwise-site/tools/",
  "https://cividiso.github.io/feedwise-site/tools/lawn-fertilizer-calculator.html",
  "https://cividiso.github.io/feedwise-site/tools/garden-npk-calculator.html",
  "https://cividiso.github.io/feedwise-site/tools/fertilizer-cost-comparison.html"
]) {
  assert.ok(sitemap.includes(url), "sitemap missing " + url);
}
const robots = fs.readFileSync(path.join(root, "robots.txt"), "utf8");
assert.match(robots, /Sitemap: https:\/\/cividiso\.github\.io\/feedwise-site\/sitemap\.xml/);

const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.match(home, /href="tools\/"/);
assert.match(home, /Free tools/);

console.log("calc.test.js: all checks passed");
