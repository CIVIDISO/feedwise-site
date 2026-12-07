(function () {
  var calc = window.FeedwiseCalc;
  var ui = window.FeedwiseUI;
  var form = document.getElementById("garden-form");
  var out = document.getElementById("results");
  var prompt = "Results appear here after you enter the numbers.";

  function val(id) {
    return document.getElementById(id).value;
  }

  function checked(name) {
    var node = form.querySelector('input[name="' + name + '"]:checked');
    return node ? node.value : "";
  }

  function setMode(mode) {
    ["plant", "bed", "gallon"].forEach(function (name) {
      document.getElementById("panel-" + name).hidden = name !== mode;
    });
  }

  function grade() {
    return { n: val("n"), p: val("p"), k: val("k"), nutrient: checked("nutrient") };
  }

  function activeFilled(mode) {
    var common = [val("n"), val("p"), val("k")].some(function (value) { return value.trim() !== ""; });
    if (mode === "plant") return common || val("amount").trim() !== "" || val("plants").trim() !== "";
    if (mode === "bed") return common || val("bed-area").trim() !== "" || val("bed-rate").trim() !== "";
    return common || val("mix-amount").trim() !== "" || val("density").trim() !== "" || val("gallons").trim() !== "";
  }

  function nutrientPhrase(key) {
    if (key === "p") return "phosphate (P2O5)";
    if (key === "k") return "potash (K2O)";
    return "nitrogen";
  }

  function oxides(delivered, grams) {
    var fmt = grams ? calc.formatG : calc.formatLb;
    return fmt(delivered.n) + " of nitrogen, " + fmt(delivered.p2o5) + " of phosphate (P2O5, about " +
      fmt(delivered.elementalP) + " of elemental phosphorus), and " + fmt(delivered.k2o) +
      " of potash (K2O, about " + fmt(delivered.elementalK) + " of elemental potassium)";
  }

  function overNote(grade) {
    if (!grade.over) return null;
    return ui.text("p", "warn", "These three percentages add up to more than 100. One of them is likely mistyped. The label's numbers are percents of the same weight of product.");
  }

  function calculate() {
    var mode = checked("mode");
    setMode(mode);
    if (!activeFilled(mode)) {
      ui.prompt(out, prompt);
      return;
    }
    var result;
    if (mode === "plant") {
      result = calc.gardenPlant(Object.assign(grade(), {
        amount: val("amount"),
        amountUnit: val("amount-unit"),
        plants: val("plants").trim() === "" ? "1" : val("plants")
      }));
    } else if (mode === "bed") {
      result = calc.gardenBed(Object.assign(grade(), {
        area: val("bed-area"),
        areaUnit: val("bed-unit"),
        rate: val("bed-rate"),
        rateUnit: val("bed-rate-unit")
      }));
    } else {
      result = calc.gardenGallon(Object.assign(grade(), {
        concentrationUnit: val("mix-unit"),
        amount: val("mix-amount"),
        lbPerGal: val("density"),
        gallons: val("gallons").trim() === "" ? "1" : val("gallons")
      }));
    }
    if (!result.ok) {
      ui.showErrors(out, result.errors);
      return;
    }
    var nodes = [];
    var note = overNote(result.grade);
    if (note) nodes.push(note);
    if (mode === "plant") {
      var count = calc.formatAmount(result.plants, 2);
      var plantWord = Math.abs(result.plants - 1) < 1e-9 ? "plant" : "plants";
      nodes.push(ui.stat(calc.formatG(result.gramsProductPerPlant), "of product for each plant (" + calc.formatLb(result.gramsProductPerPlant / calc.CONST.G_PER_LB) + ")."));
      nodes.push(ui.stat(calc.formatG(result.totalProductG), "of product for " + count + " " + plantWord + "."));
      nodes.push(ui.text("p", "", "Each plant gets " + oxides(result.deliveredPerPlant, true) + "."));
      nodes.push(ui.text("p", "muted", "Weigh this. A teaspoon of granules is not a fixed weight, so use the spoon rate on the label if you are not using a scale."));
    } else if (mode === "bed") {
      nodes.push(ui.stat(
        calc.formatLb(result.productLb),
        "of product for the bed (" + calc.formatAmount(result.productKg, 2) + " kg, " +
        calc.withCommas(result.productG, result.productG >= 100 ? 0 : 2) + " g)."
      ));
      nodes.push(ui.text("p", "",
        "Area used: " + calc.withCommas(result.areaSqft, 2) + " sq ft (" + calc.withCommas(result.areaM2, 2) +
        " square meters). Rate used: " + calc.formatAmount(result.rateLbPer1000, 3) + " lb of " + nutrientPhrase(result.nutrient) +
        " per 1,000 sq ft, which is " + calc.formatAmount(result.rateGPerM2, 2) + " g per square meter."
      ));
      nodes.push(ui.text("p", "", "The bed gets " + oxides(result.delivered, false) + "."));
    } else {
      nodes.push(ui.stat(
        calc.formatFixed(result.mLPerGal, 2) + " mL",
        "of product in each US gallon of finished solution (" + calc.formatFixed(result.tspPerGal, 2) + " tsp, " +
        calc.formatFixed(result.tbspPerGal, 2) + " Tbsp, " + calc.formatFixed(result.flOzPerGal, 2) + " US fl oz)."
      ));
      nodes.push(ui.stat(
        calc.formatG(result.gProductPerGal),
        "of product per gallon (" + calc.formatLb(result.lbProductPerGal) + ")."
      ));
      if (Math.abs(result.gallons - 1) > 1e-9) {
        nodes.push(ui.stat(
          calc.formatFixed(result.totalML, 2) + " mL",
          "of product for " + calc.formatAmount(result.gallons, 2) + " gallons of solution (" + calc.formatG(result.totalGProduct) + ")."
        ));
      }
      nodes.push(ui.text("p", "",
        "The finished solution is " + calc.formatAmount(result.ppmN, 1) + " ppm nitrogen, " +
        calc.formatAmount(result.ppmP2O5, 1) + " ppm phosphate (P2O5), and " +
        calc.formatAmount(result.ppmK2O, 1) + " ppm potash (K2O). Parts per million means milligrams of that nutrient per liter."
      ));
      nodes.push(ui.text("p", "muted", "Put the product in first, then add water up to the mark. The amount above is for the finished gallon, not for product poured into a gallon that is already full."));
    }
    out.replaceChildren.apply(out, nodes);
  }

  form.addEventListener("input", calculate);
  form.addEventListener("change", calculate);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    calculate();
  });
  document.getElementById("use-sg").addEventListener("click", function () {
    var sg = calc.num(val("sg"));
    if (!(sg > 0)) {
      ui.showErrors(out, ["Enter a specific gravity greater than 0, then fill the density."]);
      return;
    }
    document.getElementById("density").value = calc.formatAmount(sg * calc.CONST.LB_PER_US_GAL_WATER, 3);
    calculate();
  });
  document.getElementById("example").addEventListener("click", function () {
    document.getElementById("n").value = "10";
    document.getElementById("p").value = "10";
    document.getElementById("k").value = "10";
    form.querySelector('input[name="nutrient"][value="n"]').checked = true;
    form.querySelector('input[name="mode"][value="plant"]').checked = true;
    document.getElementById("amount").value = "2";
    document.getElementById("amount-unit").value = "g";
    document.getElementById("plants").value = "4";
    setMode("plant");
    calculate();
  });
  setMode("plant");
  ui.prompt(out, prompt);
})();
