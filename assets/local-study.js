(() => {
  const towns = new Map(Object.entries({
  "barcelona": "Barcelona",
  "castelldefels": "Castelldefels",
  "gava": "Gavà",
  "viladecans": "Viladecans",
  "sitges": "Sitges",
  "sant-boi": "Sant Boi de Llobregat",
  "el-prat": "El Prat de Llobregat",
  "cornella": "Cornellà de Llobregat",
  "hospitalet": "L’Hospitalet de Llobregat"
}));
  const values = new URLSearchParams(location.search).getAll('municipio');
  if (values.length !== 1 || !towns.has(values[0])) return;
  const town = towns.get(values[0]);
  const form = document.querySelector('form.lead-form');
  if (!form) return;
  const province = form.elements.namedItem('provincia');
  const operation = form.elements.namedItem('tipo_de_operacion');
  const note = form.elements.namedItem('mensaje');
  const heading = document.getElementById('lead-project-title');
  if (!province || !operation || !note || !heading || province.value || operation.value || note.value) return;
  province.value = 'Barcelona';
  operation.value = 'Compra';
  const prefix = 'Municipio de compra: ' + town + '.';
  note.value = prefix;
  heading.textContent = 'Compra en ' + town;
  function clearDefaults() {
    if (province.value !== 'Barcelona' || operation.value !== 'Compra') {
      heading.textContent = 'Tu proyecto';
      if (note.value.startsWith(prefix)) note.value = note.value.slice(prefix.length).trimStart();
    }
  }
  province.addEventListener('change', clearDefaults);
  operation.addEventListener('change', clearDefaults);
})();