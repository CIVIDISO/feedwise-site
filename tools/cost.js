(function () {
  var calc = window.FeedwiseCalc;
  var ui = window.FeedwiseUI;
  var form = document.getElementById("cost-form");
  var list = document.getElementById("products");
  var out = document.getElementById("results");
  var template = document.getElementById("product-template");
  var prompt = "Results appear here after you enter a price, a package size, and an N-P-K.";

  function currency() {
    var value = document.getElementById("currency").value.trim();
    if (!value) return "$";
    if (/^[A-Za-z]+$/.test(value)) return value + " ";
    return value;
  }

  function money(amount) {
    return currency() + calc.formatMoney(amount);
  }

  function addProduct(values) {
    var node = template.content.firstElementChild.cloneNode(true);
    list.append(node);
    if (values) {
      Object.keys(values).forEach(function (key) {
        var field = node.querySelector("." + key);
        if (field) field.value = values[key];
      });
    }
    syncMode(node);
    return node;
  }

  function syncMode(row) {
    var volume = row.querySelector(".mode").value === "volume";
    row.querySelector(".weight-fields").hidden = volume;
    row.querySelector(".volume-fields").hidden = !volume;
  }

  function readRow(row) {
    function pick(className) {
      return row.querySelector("." + className).value;
    }
    return {
      name: pick("name"),
      price: pick("price"),
      packageMode: pick("mode"),
      weight: pick("weight"),
      weightUnit: pick("weight-unit"),
      volume: pick("volume"),
      volumeUnit: pick("volume-unit"),
      lbPerGal: pick("density"),
      n: pick("n"),
      p: pick("p"),
      k: pick("k")
    };
  }

  function calculate() {
    var rows = Array.prototype.map.call(list.children, readRow);
    var started = rows.some(function (row) { return !calc.productIsBlank(row); }) || document.getElementById("rate").value.trim() !== "";
    if (!started) {
      ui.prompt(out, prompt);
      return;
    }
    var result = calc.compareCosts(rows, document.getElementById("rate").value);
    if (!result.ok) {
      ui.showErrors(out, result.errors);
      return;
    }
    var nodes = [];
    result.products.forEach(function (row) {
      var block = ui.el("div", "product");
      block.append(ui.text("h3", "", row.name));
      if (row.perLbN == null) {
        block.append(ui.stat("No nitrogen", "This package is 0% nitrogen, so it has no cost per pound of nitrogen and is left out of that ranking."));
      } else {
        block.append(ui.stat(money(row.perLbN) + " per lb of N", money(row.perKgN) + " per kg of nitrogen."));
        if (row.lowestN) {
          block.append(ui.text("p", "", "Lowest cost per pound of nitrogen in this list. That is a price rank, not a recommendation."));
        }
      }
      block.append(ui.text("p", "",
        money(row.perLbProduct) + " per lb of product. The package holds " + calc.formatLb(row.lbN) + " of nitrogen, " +
        calc.formatLb(row.lbP2O5) + " of phosphate (P2O5), and " + calc.formatLb(row.lbK2O) + " of potash (K2O)."
      ));
      var extras = [];
      if (row.perLbP != null) extras.push(money(row.perLbP) + " per lb of phosphate (P2O5)");
      if (row.perLbK != null) extras.push(money(row.perLbK) + " per lb of potash (K2O)");
      if (extras.length) block.append(ui.text("p", "", extras.join(", ") + "."));
      if (row.per1000 != null) {
        block.append(ui.text("p", "",
          money(row.per1000) + " per 1,000 sq ft at " + calc.formatAmount(result.rate, 2) + " lb of nitrogen per 1,000 sq ft."
        ));
      }
      nodes.push(block);
    });
    out.replaceChildren.apply(out, nodes);
  }

  list.addEventListener("input", function (event) {
    if (event.target.classList.contains("mode")) syncMode(event.target.closest(".product"));
    calculate();
  });
  list.addEventListener("change", function (event) {
    if (event.target.classList.contains("mode")) syncMode(event.target.closest(".product"));
    calculate();
  });
  list.addEventListener("click", function (event) {
    var button = event.target.closest(".remove");
    if (!button) return;
    var row = button.closest(".product");
    if (list.children.length === 1) {
      row.querySelectorAll("input").forEach(function (input) { input.value = ""; });
      row.querySelector(".mode").value = "weight";
      syncMode(row);
    } else {
      row.remove();
    }
    calculate();
  });
  document.getElementById("add").addEventListener("click", function () {
    addProduct();
    calculate();
  });
  document.getElementById("rate").addEventListener("input", calculate);
  document.getElementById("currency").addEventListener("input", calculate);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    calculate();
  });
  document.getElementById("example").addEventListener("click", function () {
    list.replaceChildren();
    addProduct({ name: "10-10-10", price: "15", mode: "weight", weight: "20", "weight-unit": "lb", n: "10", p: "10", k: "10" });
    addProduct({ name: "Urea", price: "25", mode: "weight", weight: "50", "weight-unit": "lb", n: "46", p: "0", k: "0" });
    document.getElementById("rate").value = "1";
    calculate();
  });
  addProduct();
  addProduct();
  ui.prompt(out, prompt);
})();
