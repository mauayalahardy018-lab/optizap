const statusText = document.getElementById("status"),
  list = document.getElementById("items"),
  search = document.getElementById("search");
try {
  const snapshot = JSON.parse(
    localStorage.getItem("optizap-public-products-v1"),
  );
  if (!snapshot)
    statusText.textContent =
      "Esta terminal aún no ha descargado el catálogo desde caja.";
  else {
    statusText.textContent =
      "Última descarga: " +
      new Date(snapshot.at).toLocaleString("es-MX") +
      ". Precios sujetos a verificación.";
    function show() {
      list.replaceChildren();
      const q = search.value.trim().toLowerCase();
      for (const item of snapshot.items
        .filter((p) =>
          (p.sku + " " + (p.barcode ?? "") + " " + p.name)
            .toLowerCase()
            .includes(q),
        )
        .slice(0, 100)) {
        const li = document.createElement("li");
        li.textContent = item.sku + " · " + item.name + " · MXN " + item.price;
        list.append(li);
      }
    }
    search.addEventListener("input", show);
    show();
  }
} catch {
  statusText.textContent = "El catálogo local no está disponible.";
}
