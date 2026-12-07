(function (root) {
  function el(tag, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function text(tag, className, value) {
    var node = el(tag, className);
    node.textContent = value;
    return node;
  }

  function stat(value, note) {
    var wrap = el("div", "stat");
    wrap.append(text("b", "", value), text("span", "", note));
    return wrap;
  }

  function showErrors(container, errors) {
    container.replaceChildren();
    var list = el("div", "errors");
    list.setAttribute("role", "alert");
    errors.forEach(function (error) {
      list.append(text("p", "", error));
    });
    container.append(list);
  }

  function prompt(container, message) {
    container.replaceChildren(text("p", "muted", message));
  }

  root.FeedwiseUI = { el: el, text: text, stat: stat, showErrors: showErrors, prompt: prompt };
})(typeof globalThis !== "undefined" ? globalThis : this);
