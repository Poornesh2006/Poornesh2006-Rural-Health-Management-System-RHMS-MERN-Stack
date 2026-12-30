if (location.protocol.startsWith("http"))
  fetch("https://rhms-village-clinic-api.onrender.com/api/v1/public/clinic")
    .then((response) => response.json())
    .then(({ data }) => document.querySelectorAll("[data-clinic]").forEach((node) => { if (data.clinic[node.dataset.clinic] !== undefined) node.textContent = data.clinic[node.dataset.clinic]; }))
    .catch(() => {}); // offline: keep the address the page was made with
