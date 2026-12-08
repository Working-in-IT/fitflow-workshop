(() => {
  const form = document.querySelector(".tools-controls");
  const search = document.querySelector("#tools-search");
  const stage = document.querySelector("#tools-stage");
  const aspect = document.querySelector("#tools-aspect");
  const aspectFilter = document.querySelector(".tools-aspect-filter");
  const minStars = document.querySelector("#tools-min-stars");
  const mode = form.elements.namedItem("mode");
  const starSort = document.querySelector("#tools-star-sort");
  const starHeader = starSort.closest("th");
  const mapButtons = [...document.querySelectorAll(".tools-map-stage")];
  const mapAspects = document.querySelector(".tools-map-aspects");
  const count = document.querySelector(".tools-count");
  const reset = document.querySelector("#tools-reset");
  const empty = document.querySelector(".tools-empty");
  const more = document.querySelector(".tools-more");
  const moreButton = document.querySelector("#tools-more");
  const bodies = {
    references: document.querySelector("#tools-references"),
    repositories: document.querySelector("#tools-repositories"),
  };
  const pageSize = 12;
  let limit = pageSize;
  let order = "";
  let mappedStage = "";
  const entries = Object.fromEntries(
    Object.entries(bodies).map(([name, body]) => [name, [...body.children]])
  );
  const normalize = value => value.toLocaleLowerCase("ru").replaceAll("ё", "е");

  function relevance(node, query, terms) {
    const title = normalize(node.dataset.title);
    const kind = normalize(node.dataset.kind);
    const titleMatches = terms.filter(term => title.includes(term)).length;
    const exactName = title === query ? 40 : 0;
    const directSkill = titleMatches > 0 && kind.split(" ").includes("навык") ? 3 : 0;
    return exactName + titleMatches * 4 + directSkill;
  }

  function compareStars(a, b) {
    const left = Number(a.dataset.stars);
    const right = Number(b.dataset.stars);
    if (left < 0 || right < 0) return Number(left < 0) - Number(right < 0);
    return order === "stars-asc" ? left - right : right - left;
  }

  function minimum() {
    return minStars.value === "" ? null : Math.max(0, Math.ceil(minStars.valueAsNumber));
  }

  function syncAspects() {
    aspectFilter.hidden = !stage.value;
    for (const option of aspect.options) {
      const inStage = !option.value || option.dataset.stages.split(" ").includes(stage.value);
      option.hidden = !inStage;
      option.disabled = !inStage;
    }
    if (aspect.selectedOptions[0]?.disabled) aspect.value = "";
    for (const button of mapButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.stage === stage.value));
    }
    if (mappedStage !== stage.value) {
      mappedStage = stage.value;
      const buttons = [...aspect.options].filter(option => !option.disabled && option.value.startsWith("n")).map(option => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.aspect = option.value;
        button.textContent = option.textContent;
        button.addEventListener("click", () => {
          aspect.value = aspect.value === option.value ? "" : option.value;
          resetPage();
        });
        return button;
      });
      mapAspects.replaceChildren(...buttons);
      mapAspects.hidden = !buttons.length;
    }
    for (const button of mapAspects.children) {
      button.setAttribute("aria-pressed", String(button.dataset.aspect === aspect.value));
    }
  }

  function render() {
    syncAspects();
    const query = normalize(search.value).trim();
    const terms = query.split(/\s+/).filter(Boolean);
    const threshold = minimum();
    const matched = entries[mode.value].filter(node =>
      (!stage.value || node.dataset.stages.split(" ").includes(stage.value)) &&
      (!aspect.value || node.dataset.aspects.split(" ").includes(aspect.value)) &&
      (threshold === null || Number(node.dataset.stars) >= threshold) &&
      terms.every(term => normalize(node.dataset.search).includes(term))
    );
    if (order) matched.sort(compareStars);
    else if (terms.length) matched.sort((a, b) => relevance(b, query, terms) - relevance(a, query, terms));
    starHeader.setAttribute("aria-sort", order === "stars-asc" ? "ascending" : order ? "descending" : "none");
    starSort.querySelector("span").textContent = order === "stars-asc" ? "↑" : order ? "↓" : "↕";
    starSort.title = order === "stars" ? "От меньшего к большему" : "От большего к меньшему";

    for (const [name, body] of Object.entries(bodies)) body.hidden = name !== mode.value;
    const visible = matched.slice(0, limit);
    const aspectLabel = aspect.selectedOptions[0]?.textContent;
    for (const node of visible) {
      const cell = node.querySelector(".tool-aspects");
      const selected = cell.querySelector(".tool-active-aspect");
      selected.textContent = aspect.value ? aspectLabel : "";
      selected.hidden = !aspect.value;
      cell.querySelector(".tool-source-aspects").hidden = !!aspect.value;
    }
    bodies[mode.value].replaceChildren(...visible);
    count.textContent = matched.length
      ? `Показано ${visible.length} из ${matched.length}`
      : "0 результатов";
    empty.hidden = matched.length !== 0;
    more.hidden = limit >= matched.length;
    reset.hidden = !query && !stage.value && threshold === null && mode.value === "references" && !order;
    return visible;
  }

  function saveState() {
    const url = new URL(location.href);
    for (const [name, value, initial] of [
      ["q", search.value.trim(), ""], ["stage", stage.value, ""],
      ["aspect", aspect.value, ""], ["min-stars", minimum()?.toString() || ""],
      ["mode", mode.value, "references"], ["order", order, ""],
    ]) {
      if (value === initial) url.searchParams.delete(name);
      else url.searchParams.set(name, value);
    }
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }

  function resetPage() {
    limit = pageSize;
    render();
    saveState();
  }

  const params = new URLSearchParams(location.search);
  search.value = params.get("q") || "";
  for (const field of [stage, aspect]) {
    const candidate = params.get(field.name);
    if ([...field.options].some(option => option.value === candidate)) field.value = candidate;
  }
  const threshold = params.get("min-stars");
  if (threshold !== null && /^\d+$/.test(threshold)) minStars.value = threshold;
  if (params.get("mode") === "repositories") mode.value = "repositories";
  if (["stars", "stars-asc"].includes(params.get("order"))) order = params.get("order");

  form.addEventListener("submit", event => event.preventDefault());
  search.addEventListener("input", resetPage);
  minStars.addEventListener("input", resetPage);
  form.addEventListener("change", resetPage);
  for (const button of mapButtons) {
    button.addEventListener("click", () => {
      stage.value = stage.value === button.dataset.stage ? "" : button.dataset.stage;
      aspect.value = "";
      resetPage();
    });
  }
  starSort.addEventListener("click", () => {
    order = order === "stars" ? "stars-asc" : "stars";
    resetPage();
  });
  reset.addEventListener("click", () => {
    form.reset();
    order = "";
    resetPage();
    search.focus();
  });
  moreButton.addEventListener("click", () => {
    const previousLimit = limit;
    limit += pageSize;
    render()[previousLimit]?.querySelector(".tool-name a")?.focus();
  });
  form.hidden = false;
  count.hidden = false;
  render();
})();
