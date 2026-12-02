(function () {
  'use strict';
  const filters = [...document.querySelectorAll('[data-portal-filter]')];
  const search = document.querySelector('#portal-search');
  const guides = [...document.querySelectorAll('[data-guide-phase]')];
  const requestedPhase = new URLSearchParams(location.search).get('fase');
  const validPhases = ['gravidez', 'neonatal', 'alta', 'desenvolvimento', 'escola'];
  let phase = validPhases.includes(requestedPhase) ? requestedPhase : 'todos';
  const norm = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-PT');
  function applyFilters() {
    let count = 0;
    guides.forEach(card => {
      const visible = (phase === 'todos' || card.dataset.guidePhase === phase) && norm(card.textContent).includes(norm(search ? search.value.trim() : ''));
      card.hidden = !visible; if (visible) count++;
    });
    const status = document.querySelector('#portal-result');
    if (status) status.textContent = `${count} ${count === 1 ? 'guia para explorar' : 'guias para explorar'}`;
    const empty = document.querySelector('#portal-empty'); if (empty) empty.hidden = count > 0;
  }
  filters.forEach(button => button.addEventListener('click', () => { phase = button.dataset.portalFilter; filters.forEach(b => b.setAttribute('aria-pressed', String(b === button))); applyFilters(); }));
  if (search) search.addEventListener('input', applyFilters);
  const reset = document.querySelector('#portal-reset');
  if (reset) reset.addEventListener('click', () => { phase = 'todos'; search.value = ''; filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.portalFilter === phase))); applyFilters(); search.focus(); });
  function revealHash() {
    const card = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!card || !card.dataset.guidePhase) return;
    phase = card.dataset.guidePhase; if (search) search.value = '';
    filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.portalFilter === phase))); applyFilters();
    const details = card.querySelector('details'); if (details) details.open = true;
  }
  if (guides.length) {
    filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.portalFilter === phase)));
    applyFilters(); revealHash(); window.addEventListener('hashchange', revealHash);
  }
  function download(filename, text) {
    const url = URL.createObjectURL(new Blob(['\ufeff' + text], {type:'text/plain;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const config = window.HELD_CONFIG || {};
  function approvedEndpoint(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    const raw = value.trim();
    try {
      const url = new URL(raw, location.href);
      if (url.username || url.password) return '';
      const relative = !/^[a-z][a-z\d+.-]*:/i.test(raw) && !raw.startsWith('//') && !raw.startsWith('\\');
      if (url.protocol === 'https:') return url.href;
      if (relative && url.origin === location.origin && url.protocol === 'http:') return url.href;
    } catch (_) { /* An invalid destination must never send form data. */ }
    return '';
  }
  const interestEndpoint = approvedEndpoint(config.interestEndpoint);
  const newsletterEndpoint = approvedEndpoint(config.newsletterEndpoint);
  async function sendForm(form, endpoint, payload, confirmation) {
    if (form.getAttribute('aria-busy') === 'true') return;
    const status = form.querySelector('[role=status]');
    const button = form.querySelector('button[type=submit]');
    const buttonText = button ? button.innerHTML : '';
    const controls = [...form.querySelectorAll('input,select,textarea,button')].map(control => ({ control, disabled: control.disabled }));
    controls.forEach(({control}) => { control.disabled = true; });
    form.setAttribute('aria-busy', 'true');
    if (button) button.textContent = 'A enviar…';
    if (status) status.textContent = 'A aguardar confirmação do serviço…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: controller.signal,
        credentials: 'omit', referrerPolicy: 'no-referrer'
      });
      if (!response.ok) throw new Error('The service did not confirm the request.');
      if (status) status.textContent = confirmation;
      form.reset();
    } catch (_) {
      if (status) status.textContent = 'Não foi possível confirmar o envio. Os campos foram mantidos para poder tentar novamente.';
    } finally {
      clearTimeout(timer);
      controls.forEach(({control, disabled}) => { control.disabled = disabled; });
      form.removeAttribute('aria-busy');
      if (button) button.innerHTML = buttonText;
    }
  }
  document.querySelectorAll('[data-interest-form]').forEach(form => {
    if (interestEndpoint) {
      form.querySelector('button[type=submit]').innerHTML = 'Manifestar interesse <span aria-hidden="true">↗</span>';
      const note = form.closest('section').querySelector('.editorial-note');
      if (note) note.textContent = 'Pode enviar a sua manifestação de interesse à HELD. Serão transmitidos apenas os campos deste formulário.';
      const noteBelow = form.querySelector('.form-note');
      if (noteBelow) noteBelow.textContent = 'Não inclua dados pessoais ou clínicos de crianças. Ao enviar, transmite estes campos ao serviço de contacto configurado pela HELD.';
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const d = new FormData(form);
      if (interestEndpoint) {
        const payload = { institution: String(d.get('institution')).trim(), email: String(d.get('email')).trim(), area: String(d.get('area')) };
        const message = String(d.get('message') || '').trim();
        if (message) payload.message = message;
        await sendForm(form, interestEndpoint, payload, 'O serviço confirmou a receção da sua manifestação de interesse. Obrigado por acompanhar a HELD.');
        return;
      }
      const text = `HELD — Rascunho de interesse num piloto ou parceria\n\nInstituição: ${d.get('institution')}\nEmail: ${d.get('email')}\nÁrea: ${d.get('area')}\nMensagem: ${d.get('message') || 'Não preenchida'}\n\nEste documento foi preparado localmente. Não foi enviado à HELD.`;
      download('held-interesse-rascunho.txt', text);
      form.querySelector('[role=status]').textContent = 'Rascunho preparado para descarregar. Não foi enviado à HELD.';
    });
  });
  document.querySelectorAll('[data-newsletter-form]').forEach(form => {
    if (newsletterEndpoint) {
      form.querySelector('button[type=submit]').innerHTML = 'Receber novidades <span aria-hidden="true">↗</span>';
      const note = form.closest('section').querySelector('.editorial-note');
      if (note) note.textContent = 'Receba novidades sobre a evolução da HELD. Para pedir a inscrição, partilhe apenas o seu email e confirme o consentimento.';
      const consent = form.querySelector('.check-label span');
      if (consent) consent.innerHTML = 'Quero receber novidades da HELD por email. Li a informação de <a href="privacidade.html">privacidade</a>.';
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (newsletterEndpoint) {
        await sendForm(form, newsletterEndpoint, { email: form.querySelector('input[type=email]').value.trim(), consent: true }, 'O serviço confirmou a receção do pedido de inscrição na HELD Update.');
        return;
      }
      form.querySelector('[role=status]').textContent = 'A HELD Update ainda não está ligada a um serviço de envio. O seu email não foi enviado nem guardado.';
    });
  });
  if (newsletterEndpoint) document.querySelectorAll('[data-newsletter-privacy]').forEach(p => { p.textContent = 'A HELD Update está ligada a um serviço de envio. Após a sua submissão, são transmitidos o email e a confirmação de consentimento. A interface só confirma a receção quando o serviço responde com sucesso; os campos não são guardados no armazenamento local do site.'; });
  if (interestEndpoint) document.querySelectorAll('[data-interest-privacy]').forEach(p => { p.textContent = 'O formulário institucional está ligado a um serviço de contacto. Após a submissão, são transmitidos instituição, email, área e mensagem opcional. A interface só confirma a receção quando o serviço responde com sucesso; os campos não são guardados no armazenamento local do site.'; });
  document.querySelectorAll('[data-film-fallback]').forEach(button => button.addEventListener('click', () => {
    const info = document.querySelector('#film-status');
    if (info) { info.hidden = false; info.focus(); }
  }));
})();
/* Personal editorial tools. No data leaves this browser. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const notify = (id, text) => { const el=$(id); if(el)el.textContent=text; };
  const download = (name,text) => { const url=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000); };
  const guides=[...document.querySelectorAll('[data-guide-phase]')];
  if(guides.length) {
    const toolbar=document.createElement('div');toolbar.className='saved-guides-tools';
    toolbar.innerHTML='<button type="button" class="portal-filter" id="show-saved-guides" aria-pressed="false">Só os meus guias</button><p id="saved-guides-status" role="status" aria-live="polite">Os guias guardados ficam neste navegador.</p>';
    $('.portal-tools').after(toolbar);
    const ids=guides.map(g=>g.id);let saved=[],onlySaved=false,storageOK=true;
    try {const raw=localStorage.getItem('held.guides.v1');if(raw){const list=JSON.parse(raw);if(!Array.isArray(list)||list.some(id=>typeof id!=='string'))throw Error();saved=list.filter(id=>ids.includes(id));}}catch{storageOK=false;notify('#saved-guides-status','Não foi possível ler os guias guardados. Os dados existentes foram preservados.');}
    const applySaved=()=>{if(!onlySaved)return;guides.forEach(g=>{if(!saved.includes(g.id))g.hidden=true;});const visible=guides.filter(g=>!g.hidden).length;$('#portal-result').textContent=visible+' guias guardados nesta pesquisa';$('#portal-empty').hidden=visible>0;};
    guides.forEach(card=>{const b=document.createElement('button');b.type='button';b.className='guide-save';b.dataset.saveGuide=card.id;b.setAttribute('aria-pressed',String(saved.includes(card.id)));b.textContent=saved.includes(card.id)?'Guia guardado':'Guardar guia';b.disabled=!storageOK;card.append(b);b.addEventListener('click',()=>{const next=saved.includes(card.id)?saved.filter(id=>id!==card.id):[...saved,card.id];try{localStorage.setItem('held.guides.v1',JSON.stringify(next));saved=next;b.setAttribute('aria-pressed',String(saved.includes(card.id)));b.textContent=saved.includes(card.id)?'Guia guardado':'Guardar guia';notify('#saved-guides-status',saved.length+' guias guardados neste navegador.');if(onlySaved){$('#portal-search').dispatchEvent(new Event('input'));applySaved();}}catch{notify('#saved-guides-status','Não foi possível guardar. Verifique o espaço e as definições do navegador.');}});});
    $('#show-saved-guides').addEventListener('click',()=>{onlySaved=!onlySaved;$('#show-saved-guides').setAttribute('aria-pressed',String(onlySaved));$('#portal-search').dispatchEvent(new Event('input'));applySaved();});
    document.querySelectorAll('[data-portal-filter],#portal-reset').forEach(b=>b.addEventListener('click',()=>{if(b.id==='portal-reset'){onlySaved=false;$('#show-saved-guides').setAttribute('aria-pressed','false');}applySaved();}));
    $('#portal-search').addEventListener('input',applySaved);
    window.addEventListener('hashchange',()=>{onlySaved=false;$('#show-saved-guides').setAttribute('aria-pressed','false');});
  }
  const notebook=$('#notebook-form');
  if(notebook) {
    let readable=true;
    try{$('#notebook-text').value=localStorage.getItem('held.notebook.v1')||'';}catch{readable=false;notify('#notebook-status','O armazenamento não está disponível. Pode descarregar as notas que escrever.');}
    notebook.addEventListener('submit',event=>{event.preventDefault();if(!readable)return;try{localStorage.setItem('held.notebook.v1',$('#notebook-text').value);notify('#notebook-status','Caderno guardado neste navegador.');}catch{notify('#notebook-status','Não foi possível guardar. Descarregue as notas para conservar uma cópia.');}});
    $('#notebook-export').addEventListener('click',()=>{if(!$('#notebook-text').value.trim()){notify('#notebook-status','Escreva uma nota antes de descarregar.');return;}download('held-caderno.txt',$('#notebook-text').value);notify('#notebook-status','Notas preparadas para descarregar.');});
    $('#notebook-clear').addEventListener('click',()=>{if(!confirm('Apagar todos os apontamentos deste caderno?'))return;try{localStorage.removeItem('held.notebook.v1');$('#notebook-text').value='';notify('#notebook-status','Caderno apagado.');}catch{notify('#notebook-status','Não foi possível apagar o caderno.');}});
    if(!readable)notebook.querySelector('[type=submit]').disabled=true;
  }
  const interest=$('[data-interest-form]');
  if(interest && !window.HELD_CONFIG?.interestEndpoint) {
    const fields=['institution','email','area','message'];
    const controls=fields.map(name=>interest.elements.namedItem(name));
    try{const raw=localStorage.getItem('held.interest.v1');if(raw){const values=JSON.parse(raw);if(!values||typeof values!=='object'||fields.some(name=>typeof values[name]!=='string'||values[name].length>1000))throw Error();controls.forEach((el,i)=>{el.value=values[fields[i]];});}}catch{interest.querySelector('[role=status]').textContent='Não foi possível ler o rascunho anterior. Os dados existentes foram preservados.';}
    const save=document.createElement('button');save.type='button';save.className='button button-secondary';save.id='interest-save';save.textContent='Guardar rascunho neste navegador';interest.querySelector('button[type=submit]').before(save);
    save.addEventListener('click',()=>{try{localStorage.setItem('held.interest.v1',JSON.stringify(Object.fromEntries(controls.map((el,i)=>[fields[i],el.value]))));interest.querySelector('[role=status]').textContent='Rascunho guardado neste navegador. Não foi enviado à HELD.';}catch{interest.querySelector('[role=status]').textContent='Não foi possível guardar. Pode descarregar um rascunho.';}});
    const clear=document.createElement('button');clear.type='button';clear.className='text-link';clear.id='interest-clear';clear.textContent='Apagar rascunho guardado';interest.append(clear);clear.addEventListener('click',()=>{if(!confirm('Apagar o rascunho institucional deste navegador?'))return;try{localStorage.removeItem('held.interest.v1');interest.reset();interest.querySelector('[role=status]').textContent='Rascunho apagado.';}catch{interest.querySelector('[role=status]').textContent='Não foi possível apagar o rascunho.';}});
    const note=interest.closest('section').querySelector('.editorial-note');if(note)note.textContent='Prepare e guarde o seu rascunho neste navegador ou descarregue-o. O envio à HELD ainda não está ligado.';
  }
})();
