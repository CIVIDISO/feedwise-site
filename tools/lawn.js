(function () {
  var calc = window.FeedwiseCalc;
  var ui = window.FeedwiseUI;
  var form = document.getElementById("lawn-form");
  var out = document.getElementById("results");
  var prompt = "Results appear here after you enter the numbers.";

  function val(id) {
    return document.getElementById(id).value;
  }

  function filled() {
    return [val("area"), val("n"), val("p"), val("k"), val("rate"), val("bag")].some(function (value) {
      return value.trim() !== "";
    });
  }

  function syncArea() {
    var length = calc.num(val("length"));
    var width = calc.num(val("width"));
    if (length > 0 && width > 0) {
      document.getElementById("area").value = calc.formatAmount(length * width, 2);
    }
  }

  function calculate() {
    if (!filled()) {
      ui.prompt(out, prompt);
      return;
    }
    var result = calc.lawnFertilizer({
      area: val("area"),
      areaUnit: val("area-unit"),
      n: val("n"),
      p: val("p"),
      k: val("k"),
      lbNPer1000: val("rate"),
      bagWeight: val("bag"),
      bagUnit: val("bag-unit")
    });
    if (!result.ok) {
      ui.showErrors(out, result.errors);
      return;
    }
    var nodes = [];
    if (result.grade.over) {
      nodes.push(ui.text("p", "warn", "These three percentages add up to more than 100. One of them is likely mistyped. The bag's numbers are percents of the same pound of product."));
    }
    nodes.push(ui.stat(
      calc.formatLb(result.productLb),
      "of this product for the whole lawn (" + calc.formatAmount(result.productKg, 2) + " kg)."
    ));
    var exact = calc.formatAmount(result.bagsExact, 2);
    var bagWord = Math.abs(result.bagsExact - 1) < 1e-9 ? "bag" : "bags";
    var buyWord = result.bagsToBuy === 1 ? "bag" : "bags";
    var bagNote = result.zeroRate
      ? "A rate of 0 needs no product."
      : exact + " " + bagWord + " exactly, at " + calc.formatLb(result.bagLb) + " each." +
        (result.leftoverLb > 0 ? " About " + calc.formatLb(result.leftoverLb) + " left over if you only treat this lawn." : " That uses the bags evenly.");
    nodes.push(ui.stat(result.bagsToBuy + " " + buyWord, bagNote));
    if (!result.zeroRate) {
      nodes.push(ui.stat(
        calc.formatLb(result.lbPer1000),
        "of product per 1,000 sq ft (" + calc.formatAmount(result.gProductPerM2, 1) + " g per square meter). Match this rate on your bag's spreader chart."
      ));
      nodes.push(ui.stat(
        calc.withCommas(result.sqftPerBag, 0) + " sq ft",
        "covered by one bag at this rate (" + calc.withCommas(result.m2PerBag, 0) + " square meters)."
      ));
    }
    nodes.push(ui.text("p", "",
      "Area used: " + calc.withCommas(result.areaSqft, result.areaSqft >= 100 ? 0 : 2) + " sq ft (" +
      calc.withCommas(result.areaM2, 2) + " square meters). Nitrogen applied: " + calc.formatLb(result.lbN) +
      ", which is " + calc.formatAmount(result.gNPerM2, 2) + " g of nitrogen per square meter."
    ));
    var d = result.delivered;
    nodes.push(ui.text("p", "",
      "That product also supplies " + calc.formatLb(d.p2o5) + " of phosphate (P2O5), about " + calc.formatLb(d.elementalP) +
      " of elemental phosphorus, and " + calc.formatLb(d.k2o) + " of potash (K2O), about " + calc.formatLb(d.elementalK) +
      " of elemental potassium."
    ));
    if (!result.zeroRate) {
      nodes.push(ui.text("p", "",
        "For a more even spread, use a half-rate setting of " + calc.formatLb(result.halfRateLbPer1000) +
        " per 1,000 sq ft if the chart lists one, and walk the lawn twice at right angles. Two half-rate passes equal the full rate. Do not make two passes at the full-rate setting."
      ));
      nodes.push(ui.text("p", "muted",
        "Setting numbers belong to one spreader and one walking speed, so this page does not guess one. Sweep granules off pavement and back onto the lawn."
      ));
    }
    if (result.cautionOverOnePound) {
      nodes.push(ui.text("p", "warn",
        "This rate is above 1 pound of nitrogen per 1,000 square feet. Many extension guides keep a single application at or below that, to limit burn and runoff. Follow the label if it allows more, especially for a slow-release product."
      ));
    }
    out.replaceChildren.apply(out, nodes);
  }

  document.getElementById("length").addEventListener("input", syncArea);
  document.getElementById("width").addEventListener("input", syncArea);
  form.addEventListener("input", calculate);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    calculate();
  });
  document.getElementById("example").addEventListener("click", function () {
    document.getElementById("area").value = "5000";
    document.getElementById("area-unit").value = "sqft";
    document.getElementById("length").value = "";
    document.getElementById("width").value = "";
    document.getElementById("n").value = "24";
    document.getElementById("p").value = "0";
    document.getElementById("k").value = "6";
    document.getElementById("rate").value = "1";
    document.getElementById("bag").value = "15";
    document.getElementById("bag-unit").value = "lb";
    calculate();
  });
  ui.prompt(out, prompt);
})();
