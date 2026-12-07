/* Feedwise fertilizer calculators.
   N-P-K on a label is percent by weight: nitrogen (N), phosphate (P2O5), potash (K2O).
   Product weight = nutrient weight / (percent / 100).
   The P and K elemental factors below are the rounded ones stated on the pages
   (P2O5 is 43.6% phosphorus, K2O is 83.0% potassium), so the visible formula
   matches the number the page shows. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.FeedwiseCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var FOOT_M = 0.3048;
  var M2_PER_SQFT = FOOT_M * FOOT_M;
  var SQFT_PER_M2 = 1 / M2_PER_SQFT;
  var G_PER_LB = 453.59237;
  var LB_PER_KG = 1000 / G_PER_LB;
  var G_PER_OZ = G_PER_LB / 16;
  var ML_PER_US_GAL = 3785.411784;
  var L_PER_US_GAL = ML_PER_US_GAL / 1000;
  var TSP_PER_US_GAL = 768;
  var TBSP_PER_US_GAL = 256;
  var FL_OZ_PER_US_GAL = 128;
  var LB_PER_US_GAL_WATER = ML_PER_US_GAL / G_PER_LB;
  var P_ELEMENT_PER_P2O5 = 0.436;
  var K_ELEMENT_PER_K2O = 0.830;

  var CONST = {
    SQFT_PER_M2: SQFT_PER_M2,
    M2_PER_SQFT: M2_PER_SQFT,
    G_PER_LB: G_PER_LB,
    LB_PER_KG: LB_PER_KG,
    G_PER_OZ: G_PER_OZ,
    ML_PER_US_GAL: ML_PER_US_GAL,
    L_PER_US_GAL: L_PER_US_GAL,
    TSP_PER_US_GAL: TSP_PER_US_GAL,
    TBSP_PER_US_GAL: TBSP_PER_US_GAL,
    FL_OZ_PER_US_GAL: FL_OZ_PER_US_GAL,
    LB_PER_US_GAL_WATER: LB_PER_US_GAL_WATER,
    P_ELEMENT_PER_P2O5: P_ELEMENT_PER_P2O5,
    K_ELEMENT_PER_K2O: K_ELEMENT_PER_K2O
  };

  function num(value) {
    if (typeof value === "number") return value;
    if (typeof value !== "string") return NaN;
    var t = value.trim().replace(/,/g, "");
    if (t === "") return NaN;
    return Number(t);
  }

  function fail(errors) {
    return { ok: false, errors: errors };
  }

  function readGrade(input) {
    var specs = [
      ["n", "nitrogen"],
      ["p", "phosphate (P2O5)"],
      ["k", "potash (K2O)"]
    ];
    var errors = [];
    var grade = {};
    for (var i = 0; i < specs.length; i++) {
      var key = specs[i][0];
      var label = specs[i][1];
      var value = num(input[key]);
      if (!Number.isFinite(value)) errors.push("Enter the " + label + " percent from the label.");
      else if (value < 0 || value > 100) errors.push("The " + label + " percent has to be from 0 to 100.");
      else grade[key] = value;
    }
    if (errors.length) return fail(errors);
    grade.sum = grade.n + grade.p + grade.k;
    grade.over = grade.sum > 100 + 1e-6;
    return { ok: true, grade: grade };
  }

  function nutrientKey(value) {
    if (value === "n" || value === "p" || value === "k") return value;
    return null;
  }

  function wholeBags(exact) {
    if (!Number.isFinite(exact) || exact <= 1e-9) return 0;
    var nearest = Math.round(exact);
    if (Math.abs(exact - nearest) <= 1e-6 * Math.max(1, Math.abs(exact))) return nearest;
    return Math.ceil(exact);
  }

  function toSqft(area, unit) {
    return unit === "m2" ? area * SQFT_PER_M2 : area;
  }

  function toLb(weight, unit) {
    return unit === "kg" ? weight * LB_PER_KG : weight;
  }

  function toGrams(amount, unit) {
    if (unit === "oz") return amount * G_PER_OZ;
    if (unit === "lb") return amount * G_PER_LB;
    return amount;
  }

  function deliveredFromProduct(product, grade, productIsGrams) {
    var n = product * grade.n / 100;
    var p = product * grade.p / 100;
    var k = product * grade.k / 100;
    return {
      n: n,
      p2o5: p,
      k2o: k,
      elementalP: p * P_ELEMENT_PER_P2O5,
      elementalK: k * K_ELEMENT_PER_K2O,
      unit: productIsGrams ? "g" : "lb"
    };
  }

  function lawnFertilizer(input) {
    var errors = [];
    var area = num(input.area);
    var areaUnit = input.areaUnit === "m2" ? "m2" : input.areaUnit === "sqft" ? "sqft" : null;
    if (!areaUnit) errors.push("Choose square feet or square meters.");
    if (!Number.isFinite(area) || area <= 0) errors.push("Enter a lawn area greater than 0.");

    var parsed = readGrade(input);
    if (!parsed.ok) errors = errors.concat(parsed.errors);

    var rate = num(input.lbNPer1000);
    if (!Number.isFinite(rate) || rate < 0) errors.push("Enter a nitrogen rate of 0 or more, in pounds per 1,000 square feet.");

    var bag = num(input.bagWeight);
    var bagUnit = input.bagUnit === "kg" ? "kg" : input.bagUnit === "lb" ? "lb" : null;
    if (!bagUnit) errors.push("Choose a bag weight in pounds or kilograms.");
    if (!Number.isFinite(bag) || bag <= 0) errors.push("Enter a bag weight greater than 0.");

    if (errors.length) return fail(errors);
    var grade = parsed.grade;
    if (grade.n === 0 && rate > 0) {
      return fail(["This label lists 0% nitrogen, so it cannot supply a nitrogen rate. Check the first number."]);
    }

    var areaSqft = toSqft(area, areaUnit);
    var areaM2 = areaSqft * M2_PER_SQFT;
    var bagLb = toLb(bag, bagUnit);
    var lbN = (areaSqft / 1000) * rate;
    var productLb = rate === 0 ? 0 : lbN / (grade.n / 100);
    var lbPer1000 = productLb / (areaSqft / 1000);
    var bagsExact = productLb / bagLb;
    var bagsToBuy = wholeBags(bagsExact);
    var leftoverLb = bagsToBuy * bagLb - productLb;
    if (!Number.isFinite(leftoverLb) || leftoverLb < 1e-6) leftoverLb = 0;
    var sqftPerBag = lbPer1000 > 0 ? (bagLb / lbPer1000) * 1000 : null;

    return {
      ok: true,
      grade: grade,
      areaSqft: areaSqft,
      areaM2: areaM2,
      lbN: lbN,
      gNPerM2: rate * (G_PER_LB / (1000 * M2_PER_SQFT)),
      productLb: productLb,
      productKg: productLb / LB_PER_KG,
      lbPer1000: lbPer1000,
      gProductPerM2: areaM2 > 0 ? (productLb * G_PER_LB) / areaM2 : 0,
      bagsExact: bagsExact,
      bagsToBuy: bagsToBuy,
      leftoverLb: leftoverLb,
      bagLb: bagLb,
      sqftPerBag: sqftPerBag,
      m2PerBag: sqftPerBag == null ? null : sqftPerBag * M2_PER_SQFT,
      delivered: deliveredFromProduct(productLb, grade, false),
      halfRateLbPer1000: lbPer1000 / 2,
      cautionOverOnePound: rate > 1,
      zeroRate: rate === 0
    };
  }

  function gardenPlant(input) {
    var parsed = readGrade(input);
    if (!parsed.ok) return parsed;
    var key = nutrientKey(input.nutrient);
    var errors = [];
    if (!key) errors.push("Choose nitrogen, phosphate, or potash.");
    var amount = num(input.amount);
    var unit = input.amountUnit;
    if (unit !== "g" && unit !== "oz" && unit !== "lb") errors.push("Choose grams, ounces, or pounds.");
    if (!Number.isFinite(amount) || amount < 0) errors.push("Enter a nutrient amount of 0 or more per plant.");
    var plants = num(input.plants);
    if (!Number.isFinite(plants) || plants <= 0) errors.push("Enter a number of plants greater than 0.");
    if (errors.length) return fail(errors);
    var pct = parsed.grade[key];
    if (pct === 0 && amount > 0) {
      return fail(["The percent for that nutrient is 0, so this product cannot supply it."]);
    }
    var gramsEach = toGrams(amount, unit);
    var productEach = amount === 0 ? 0 : gramsEach / (pct / 100);
    return {
      ok: true,
      grade: parsed.grade,
      nutrient: key,
      plants: plants,
      gramsNutrientPerPlant: gramsEach,
      gramsProductPerPlant: productEach,
      totalProductG: productEach * plants,
      totalNutrientG: gramsEach * plants,
      deliveredPerPlant: deliveredFromProduct(productEach, parsed.grade, true),
      deliveredTotal: deliveredFromProduct(productEach * plants, parsed.grade, true)
    };
  }

  function gardenBed(input) {
    var parsed = readGrade(input);
    if (!parsed.ok) return parsed;
    var key = nutrientKey(input.nutrient);
    var errors = [];
    if (!key) errors.push("Choose nitrogen, phosphate, or potash.");
    var area = num(input.area);
    var areaUnit = input.areaUnit === "m2" ? "m2" : input.areaUnit === "sqft" ? "sqft" : null;
    if (!areaUnit) errors.push("Choose square feet or square meters.");
    if (!Number.isFinite(area) || area <= 0) errors.push("Enter a bed area greater than 0.");
    var rate = num(input.rate);
    var rateUnit = input.rateUnit === "gPerM2" ? "gPerM2" : input.rateUnit === "lbPer1000" ? "lbPer1000" : null;
    if (!rateUnit) errors.push("Choose a rate unit.");
    if (!Number.isFinite(rate) || rate < 0) errors.push("Enter a nutrient rate of 0 or more.");
    if (errors.length) return fail(errors);
    var pct = parsed.grade[key];
    if (pct === 0 && rate > 0) {
      return fail(["The percent for that nutrient is 0, so this product cannot supply it."]);
    }
    var areaSqft = toSqft(area, areaUnit);
    var areaM2 = areaSqft * M2_PER_SQFT;
    var nutrientLb = rateUnit === "gPerM2"
      ? (areaM2 * rate) / G_PER_LB
      : (areaSqft / 1000) * rate;
    var productLb = rate === 0 ? 0 : nutrientLb / (pct / 100);
    var rateLbPer1000 = areaSqft > 0 ? nutrientLb / (areaSqft / 1000) : 0;
    var rateGPerM2 = areaM2 > 0 ? (nutrientLb * G_PER_LB) / areaM2 : 0;
    return {
      ok: true,
      grade: parsed.grade,
      nutrient: key,
      areaSqft: areaSqft,
      areaM2: areaM2,
      nutrientLb: nutrientLb,
      rateLbPer1000: rateLbPer1000,
      rateGPerM2: rateGPerM2,
      productLb: productLb,
      productKg: productLb / LB_PER_KG,
      productG: productLb * G_PER_LB,
      delivered: deliveredFromProduct(productLb, parsed.grade, false)
    };
  }

  function gardenGallon(input) {
    var parsed = readGrade(input);
    if (!parsed.ok) return parsed;
    var key = nutrientKey(input.nutrient);
    var errors = [];
    if (!key) errors.push("Choose nitrogen, phosphate, or potash.");
    var mode = input.concentrationUnit === "gPerGal" ? "gPerGal" : input.concentrationUnit === "ppm" ? "ppm" : null;
    if (!mode) errors.push("Choose ppm or grams per gallon.");
    var amount = num(input.amount);
    if (!Number.isFinite(amount) || amount < 0) errors.push("Enter a concentration of 0 or more.");
    var density = num(input.lbPerGal);
    if (!Number.isFinite(density) || density <= 0) errors.push("Enter the product weight in pounds per US gallon. It is printed on the label.");
    var gallons = num(input.gallons);
    if (!Number.isFinite(gallons) || gallons <= 0) errors.push("Enter how many gallons of solution you are mixing, greater than 0.");
    if (errors.length) return fail(errors);
    var pct = parsed.grade[key];
    if (pct === 0 && amount > 0) {
      return fail(["The percent for that nutrient is 0, so this product cannot supply it."]);
    }
    var gNutrientPerGal = mode === "ppm" ? amount * L_PER_US_GAL / 1000 : amount;
    var gProductPerGal = amount === 0 ? 0 : gNutrientPerGal / (pct / 100);
    var lbProductPerGal = gProductPerGal / G_PER_LB;
    var galProductPerGal = lbProductPerGal / density;
    function ppmOf(gramsNutrientPerGal) {
      return gramsNutrientPerGal * 1000 / L_PER_US_GAL;
    }
    var gN = gProductPerGal * parsed.grade.n / 100;
    var gP = gProductPerGal * parsed.grade.p / 100;
    var gK = gProductPerGal * parsed.grade.k / 100;
    return {
      ok: true,
      grade: parsed.grade,
      nutrient: key,
      gallons: gallons,
      gNutrientPerGal: gNutrientPerGal,
      gProductPerGal: gProductPerGal,
      lbProductPerGal: lbProductPerGal,
      galProductPerGal: galProductPerGal,
      mLPerGal: galProductPerGal * ML_PER_US_GAL,
      tspPerGal: galProductPerGal * TSP_PER_US_GAL,
      tbspPerGal: galProductPerGal * TBSP_PER_US_GAL,
      flOzPerGal: galProductPerGal * FL_OZ_PER_US_GAL,
      ppm: ppmOf(gNutrientPerGal),
      ppmN: ppmOf(gN),
      ppmP2O5: ppmOf(gP),
      ppmK2O: ppmOf(gK),
      totalGProduct: gProductPerGal * gallons,
      totalML: galProductPerGal * gallons * ML_PER_US_GAL,
      totalGalProduct: galProductPerGal * gallons,
      totalFlOz: galProductPerGal * gallons * FL_OZ_PER_US_GAL
    };
  }

  function blankText(value) {
    return value == null || String(value).trim() === "";
  }

  function productIsBlank(input) {
    return ["price", "weight", "volume", "lbPerGal", "n", "p", "k"].every(function (key) {
      return blankText(input[key]);
    });
  }

  function packageWeightLb(input) {
    if (input.packageMode === "volume") {
      var volume = num(input.volume);
      var volumeUnit = input.volumeUnit === "L" ? "L" : input.volumeUnit === "gal" ? "gal" : null;
      var density = num(input.lbPerGal);
      var errors = [];
      if (!volumeUnit) errors.push("Choose gallons or liters.");
      if (!Number.isFinite(volume) || volume <= 0) errors.push("Enter a package volume greater than 0.");
      if (!Number.isFinite(density) || density <= 0) errors.push("Enter pounds per US gallon from the label.");
      if (errors.length) return fail(errors);
      var gallons = volumeUnit === "L" ? volume / L_PER_US_GAL : volume;
      return { ok: true, weightLb: gallons * density };
    }
    var weight = num(input.weight);
    var weightUnit = input.weightUnit === "kg" ? "kg" : input.weightUnit === "lb" ? "lb" : null;
    var errors = [];
    if (!weightUnit) errors.push("Choose pounds or kilograms.");
    if (!Number.isFinite(weight) || weight <= 0) errors.push("Enter a package weight greater than 0.");
    if (errors.length) return fail(errors);
    return { ok: true, weightLb: toLb(weight, weightUnit) };
  }

  function costProduct(input, index) {
    var label = "Product " + (index + 1);
    var price = num(input.price);
    if (!Number.isFinite(price) || price < 0) return fail([label + ": enter a price of 0 or more."]);
    var weighed = packageWeightLb(input);
    if (!weighed.ok) {
      return fail(weighed.errors.map(function (error) { return label + ": " + error; }));
    }
    var parsed = readGrade(input);
    if (!parsed.ok) {
      return fail(parsed.errors.map(function (error) { return label + ": " + error; }));
    }
    var weightLb = weighed.weightLb;
    var grade = parsed.grade;
    var lbN = weightLb * grade.n / 100;
    var lbP = weightLb * grade.p / 100;
    var lbK = weightLb * grade.k / 100;
    var name = input.name == null ? "" : String(input.name).trim();
    return {
      ok: true,
      name: name || label,
      price: price,
      weightLb: weightLb,
      grade: grade,
      lbN: lbN,
      lbP2O5: lbP,
      lbK2O: lbK,
      perLbProduct: price / weightLb,
      perLbN: lbN > 0 ? price / lbN : null,
      perLbP: lbP > 0 ? price / lbP : null,
      perLbK: lbK > 0 ? price / lbK : null,
      perKgN: lbN > 0 ? (price / lbN) * LB_PER_KG : null
    };
  }

  function compareCosts(products, lbNPer1000) {
    var rate = lbNPer1000 == null || lbNPer1000 === "" ? null : num(lbNPer1000);
    if (rate != null && (!Number.isFinite(rate) || rate < 0)) {
      return fail(["Enter an application rate of 0 or more pounds of nitrogen per 1,000 square feet, or leave it blank."]);
    }
    var rows = [];
    var errors = [];
    (products || []).forEach(function (input, index) {
      if (productIsBlank(input)) return;
      var row = costProduct(input, index);
      if (!row.ok) errors = errors.concat(row.errors);
      else rows.push(row);
    });
    if (errors.length) return fail(errors);
    if (!rows.length) return fail(["Enter at least one product: price, package size, and N-P-K."]);
    var withN = rows.filter(function (row) { return row.perLbN != null; });
    var lowest = withN.length ? Math.min.apply(null, withN.map(function (row) { return row.perLbN; })) : null;
    rows.forEach(function (row) {
      row.lowestN = lowest != null && row.perLbN != null && Math.abs(row.perLbN - lowest) <= 1e-9 * Math.max(1, lowest);
      row.per1000 = rate != null && row.perLbN != null ? row.perLbN * rate : null;
    });
    rows.sort(function (a, b) {
      if (a.perLbN == null && b.perLbN == null) return 0;
      if (a.perLbN == null) return 1;
      if (b.perLbN == null) return -1;
      return a.perLbN - b.perLbN;
    });
    return { ok: true, products: rows, lowestPerLbN: lowest, rate: rate };
  }

  function trimFixed(value, decimals) {
    var s = value.toFixed(decimals);
    if (s.indexOf(".") === -1) return s;
    return s.replace(/0+$/, "").replace(/\.$/, "");
  }

  function formatAmount(value, decimals) {
    if (!Number.isFinite(value)) return "\u2014";
    var abs = Math.abs(value);
    if (abs >= 1e12) return value.toExponential(3);
    return trimFixed(value, decimals);
  }

  function withCommas(value, decimals) {
    var trimmed = formatAmount(value, decimals);
    if (trimmed === "\u2014") return trimmed;
    var negative = trimmed.charAt(0) === "-";
    var body = negative ? trimmed.slice(1) : trimmed;
    var parts = body.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (negative ? "-" : "") + parts.join(".");
  }

  function decimalsFor(value) {
    var abs = Math.abs(value);
    if (abs >= 20) return 2;
    if (abs >= 1) return 2;
    if (abs >= 0.01) return 3;
    return 4;
  }

  function formatLb(lb) {
    if (!Number.isFinite(lb)) return "\u2014";
    return formatAmount(lb, decimalsFor(lb)) + " lb";
  }

  function formatG(g) {
    if (!Number.isFinite(g)) return "\u2014";
    var abs = Math.abs(g);
    var d = abs >= 100 ? 1 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3;
    return formatAmount(g, d) + " g";
  }

  function formatFixed(value, decimals) {
    if (!Number.isFinite(value)) return "\u2014";
    if (Math.abs(value) >= 1e12) return value.toExponential(3);
    return value.toFixed(decimals);
  }

  function formatMoney(amount) {
    if (!Number.isFinite(amount)) return "\u2014";
    return amount.toFixed(2);
  }

  return {
    CONST: CONST,
    num: num,
    readGrade: readGrade,
    wholeBags: wholeBags,
    lawnFertilizer: lawnFertilizer,
    gardenPlant: gardenPlant,
    gardenBed: gardenBed,
    gardenGallon: gardenGallon,
    compareCosts: compareCosts,
    productIsBlank: productIsBlank,
    formatAmount: formatAmount,
    withCommas: withCommas,
    formatLb: formatLb,
    formatG: formatG,
    formatFixed: formatFixed,
    formatMoney: formatMoney
  };
});
