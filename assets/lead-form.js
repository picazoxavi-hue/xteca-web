
    (() => {
      const operation = document.getElementById('tipoOperacion');
      const groups = {
        Compra: document.getElementById('camposCompra'),
        Inversion: document.getElementById('camposInversion'),
        Subrogacion: document.getElementById('camposSubrogacion'),
        Refinanciacion: document.getElementById('camposRefinanciacion')
      };
      const provinceLabel = document.getElementById('labelProvincia');
      const loans = document.getElementById('otrosPrestamos');
      const loanPayment = document.getElementById('cuotaOtros');

      const compact = operation.form.id === 'sim-request';
      function updateOperation() {
        if (compact) return;
        Object.entries(groups).forEach(([key, element]) => {
          const active = operation.value === key;
          element.hidden = !active;
          element.querySelectorAll('input, select, textarea').forEach(field => {
            field.disabled = !active;
            field.required = active && field.dataset.required === 'true';
          });
        });
        provinceLabel.textContent = operation.value === 'Compra' || operation.value === 'Inversion'
          ? 'Provincia de compra' : 'Provincia del inmueble';
      }
      operation.addEventListener('change', updateOperation);
      function updateLoans() {
        if (compact) return;
        loanPayment.disabled = loans.value !== 'Si';
        if (loanPayment.disabled) loanPayment.value = '';
      }
      if (!compact) loans.addEventListener('change', updateLoans);
      updateOperation();
      updateLoans();

      const form = operation.form;
      const submit = form.querySelector('.form-submit');
      const status = form.querySelector('.form-status');
      const steps = window.XTecaLeadSteps?.initialize(form);
      function showStatus(text) {
        status.textContent = text;
        status.hidden = !text;
      }
      let verificationNotice = '';
      function showVerificationNotice(text) {
        verificationNotice = text;
        if (!submit.disabled) showStatus(text);
      }
      // Cloudflare can reject a challenge. Give the visitor actionable feedback
      // without accepting an unverified submission or changing the security mode.
      window.xtecaTurnstileError = () => {
        showVerificationNotice('No se ha podido completar la comprobación de seguridad. Tus datos no se han enviado. Vuelve a intentarlo o contacta con XTeca.');
        return true;
      };
      window.xtecaTurnstileExpired = () => {
        showVerificationNotice('La comprobación de seguridad ha caducado. Completa la verificación de nuevo.');
      };
      window.xtecaTurnstileSuccess = () => {
        if (!submit.disabled && status.textContent === verificationNotice) showStatus('');
        verificationNotice = '';
      };
      function resetVerification() {
        if (window.turnstile) {
          try { window.turnstile.reset('.cf-turnstile'); } catch { /* widget may still be loading */ }
        }
      }
      window.addEventListener('pageshow', event => {
        // Browsers may restore form selection after the initial script executes.
        updateOperation();
        updateLoans();
        steps?.resync();
        if (event.persisted) {
          submit.disabled = false;
          resetVerification();
          showStatus('');
        }
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submit.disabled || (steps && !steps.allowSubmit())) return;
        const values = new URLSearchParams(new FormData(form));
        const source = window.XTecaAttribution?.currentSource() || (new URLSearchParams(window.location.search).get('utm_source')?.toLowerCase() === 'instagram' ? 'instagram' : 'web');
        values.set('utm_source', source);
        const query = new URLSearchParams(window.location.search);
        if (source === 'google' && query.getAll('utm_source').join(',') === 'google' &&
            query.getAll('utm_medium').join(',') === 'cpc' &&
            query.getAll('utm_campaign').join(',') === 'compra_es') {
          values.set('utm_medium', 'cpc');
          values.set('utm_campaign', 'compra_es');
        }
        if (values.get('_honey')) return;
        if (!values.get('cf-turnstile-response')) {
          showVerificationNotice(verificationNotice || 'Completa la verificación de seguridad y vuelve a enviar. Si no aparece, recarga la página.');
          return;
        }
        submit.disabled = true;
        showStatus('Enviando solicitud…');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 18000);
        try {
          const response = await fetch(form.action, {
            method: 'POST', body: values, credentials: 'omit', signal: controller.signal
          });
          if (!response.ok || !(await response.json()).ok) {
            showStatus(response.status === 403
              ? 'La verificación de seguridad ha caducado o no se ha completado. Inténtalo de nuevo.'
              : response.status === 400
              ? 'Revisa los datos, el teléfono y el correo electrónico antes de volver a enviar.'
              : response.status === 429
              ? 'Hay demasiados intentos recientes. Espera unos minutos o contacta con XTeca por teléfono o WhatsApp.'
              : 'No se pudo confirmar la solicitud. Espera unos minutos y vuelve a enviarla.');
            resetVerification();
            submit.disabled = false;
            return;
          }
        } catch {
          showStatus('No se pudo confirmar la solicitud. Comprueba tu conexión y vuelve a intentarlo.');
          resetVerification();
          submit.disabled = false;
          return;
        } finally {
          clearTimeout(timer);
        }
        // Local signal only. Never include contact or financial data.
        window.dispatchEvent(new Event('xteca:lead-confirmed'));
        showStatus('Solicitud recibida. Contactaremos contigo.');
        // The CRM has confirmed receipt. Keep the confirmation on XTeca.
        window.location.replace('/gracias.html');
      });
    })();
  