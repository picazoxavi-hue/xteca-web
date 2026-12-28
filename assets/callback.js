(() => {
  const values = new URLSearchParams(location.search).getAll('modo');
  if (values.length !== 1 || values[0] !== 'llamada') return;
  const form = document.querySelector('form.lead-form');
  const mode = form?.querySelector('input[value="contacto"][name="modalidad"]');
  const slot = document.getElementById('call-slot');
  const time = document.getElementById('call-time');
  const title = document.querySelector('h1');
  const note = form?.elements.namedItem('mensaje');
  if (!mode || !slot || !time || !title || !note) return;
  const intro = title.nextElementSibling;
  const original = [title.textContent,intro.textContent];
  mode.checked = true;
  note.maxLength = 3920;
  function refresh() {
    title.textContent = mode.checked ? 'Te llamamos' : original[0];
    intro.textContent = mode.checked ? 'Elige la operación y la provincia. Después déjanos tu teléfono y correo para hablar de tu caso. No necesitas indicar ingresos ni ahorros.' : original[1];
    slot.hidden = !mode.checked;
    slot.style.display = mode.checked ? '' : 'none';
    time.disabled = !mode.checked;
  }
  form.querySelectorAll('input[name="modalidad"]').forEach(radio => radio.addEventListener('change',refresh));
  window.addEventListener('pageshow',refresh);
  refresh();
  form.addEventListener('formdata', event => {
    if (!mode.checked) return;
    const prefix = 'Solicitud de llamada.' + (time.value ? ' Preferencia: ' + time.value + '.' : '');
    event.formData.set('mensaje', [prefix,note.value].filter(Boolean).join('\n'));
  });
})();