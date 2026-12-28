(() => {
  const towns = new Map(Object.entries({
  "castelldefels": "Castelldefels",
  "el-vendrell": "El Vendrell",
  "calafell": "Calafell",
  "cunit": "Cunit",
  "cubelles": "Cubelles",
  "vilanova": "Vilanova i la Geltrú",
  "sitges": "Sitges",
  "gava": "Gavà",
  "viladecans": "Viladecans",
  "el-prat": "El Prat de Llobregat",
  "hospitalet": "L’Hospitalet de Llobregat",
  "barcelona": "Barcelona",
  "sant-adria": "Sant Adrià de Besòs",
  "badalona": "Badalona",
  "montgat": "Montgat",
  "el-masnou": "El Masnou",
  "sant-boi": "Sant Boi de Llobregat",
  "cornella": "Cornellà de Llobregat",
  "sant-feliu": "Sant Feliu de Llobregat",
  "molins": "Molins de Rei",
  "sant-cugat": "Sant Cugat del Vallès",
  "rubi": "Rubí",
  "martorell": "Martorell",
  "olesa": "Olesa de Montserrat",
  "montserrat": "Monistrol de Montserrat",
  "terrassa": "Terrassa",
  "sabadell": "Sabadell",
  "vilafranca": "Vilafranca del Penedès"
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
  const region = ['el-vendrell','calafell','cunit'].includes(values[0]) ? 'Tarragona' : 'Barcelona';
  province.value = region;
  operation.value = 'Compra';
  const prefix = 'Municipio de compra: ' + town + '.';
  note.value = prefix;
  heading.textContent = 'Compra en ' + town;
  function clearDefaults() {
    if (province.value !== region || operation.value !== 'Compra') {
      heading.textContent = 'Tu proyecto';
      if (note.value.startsWith(prefix)) note.value = note.value.slice(prefix.length).trimStart();
    }
  }
  province.addEventListener('change', clearDefaults);
  operation.addEventListener('change', clearDefaults);
})();