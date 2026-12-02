(() => {
  'use strict';
  const form = document.getElementById('key-permissions');
  const result = document.getElementById('key-result');
  const status = document.getElementById('key-status');
  const previewButton = document.getElementById('key-preview');
  const downloadButton = document.getElementById('key-download');
  const printButton = document.getElementById('key-print');
  const preferencesKey = 'held.key.selection.v1';
  const fields = {
    name: {title:'Nome', property:'name'},
    helps: {title:'O que me ajuda', property:'notes'},
    reference: {title:'Pessoa de referência', property:'caregiver'},
    contact: {title:'Contacto', property:'contact'}
  };
  let state = null;
  let previewed = false;
  const selected = () => [...form.querySelectorAll('input[type=checkbox]:checked:not(:disabled)')].map(input => input.name);
  const values = () => selected().map(key => ({title:fields[key].title,value:state.profile[fields[key].property]}));
  function waiting() {
    previewed = false;
    result.replaceChildren();
    const box = document.createElement('div'); box.className = 'phone-waiting';
    const heading = document.createElement('h3'); heading.textContent = 'O essencial, por sua escolha.';
    const text = document.createElement('p'); text.textContent = state ? 'Selecione os campos e reveja a ficha antes de guardar ou imprimir.' : 'Preencha o perfil na HELD Platform para preparar a sua ficha.';
    box.append(heading,text); result.append(box);
    downloadButton.disabled = true; printButton.disabled = true;
    previewButton.disabled = !state || selected().length === 0;
  }
  function refresh(message = '') {
    try {
      state = window.HELDStore.load();
      let preferences = null;
      try { preferences = JSON.parse(localStorage.getItem(preferencesKey) || 'null'); } catch (_) { /* Invalid choices are never restored. */ }
      const restored = preferences && preferences.stamp === state.updatedAt && Array.isArray(preferences.fields) ? preferences.fields : [];
      for (const [key,field] of Object.entries(fields)) {
        const input = form.elements.namedItem(key);
        const value = state.profile[field.property].trim();
        input.disabled = !value;
        input.checked = !!value && restored.includes(key);
        document.getElementById('key-value-'+key).textContent = value || 'Por preencher no perfil';
      }
      document.getElementById('key-profile-link').hidden = !!state.profile.name;
      waiting();
      status.textContent = message || (state.profile.name ? 'A ficha fica neste navegador. Escolha apenas a informação que pretende incluir.' : 'Comece por preencher o perfil da criança. Nenhum campo está selecionado.');
    } catch (_) {
      state = null;
      form.querySelectorAll('input[type=checkbox]').forEach(input => { input.checked=false; input.disabled=true; });
      waiting();
      status.textContent = 'Não foi possível ler os dados guardados. Abra a Platform para verificar o armazenamento; os dados existentes não foram alterados.';
    }
  }
  function saveChoices() {
    waiting();
    try {
      localStorage.setItem(preferencesKey, JSON.stringify({stamp:state.updatedAt,fields:selected()}));
      status.textContent = selected().length ? 'Seleção guardada neste navegador. Pré-visualize a ficha para continuar.' : 'Nenhum campo selecionado. A ficha anterior foi removida da pré-visualização.';
    } catch (_) {
      status.textContent = 'A seleção foi alterada nesta página, mas não pôde ser guardada no navegador. Pode pré-visualizar os campos selecionados.';
    }
  }
  form.addEventListener('change', saveChoices);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!state || !selected().length) return;
    result.replaceChildren();
    const box = document.createElement('div'); box.className='key-authorised';
    const label=document.createElement('p'); label.className='key-sheet-label'; label.textContent='HELD · FICHA PESSOAL';
    const heading=document.createElement('h3'); heading.textContent='O que ajuda a cuidar.';
    const list=document.createElement('dl');
    values().forEach(field => { const row=document.createElement('div'), title=document.createElement('dt'), value=document.createElement('dd'); title.textContent=field.title; value.textContent=field.value; row.append(title,value); list.append(row); });
    const note=document.createElement('p'); note.className='key-sheet-note'; note.textContent='Informação selecionada por quem preparou esta ficha. Sem ligação NFC ou acesso à plataforma.';
    box.append(label,heading,list,note); result.append(box);
    previewed=true; downloadButton.disabled=false; printButton.disabled=false;
    status.textContent='Ficha pronta com '+selected().length+' '+(selected().length===1?'campo selecionado':'campos selecionados')+'. Reveja o conteúdo antes de o partilhar.';
  });
  downloadButton.addEventListener('click', () => {
    if(!previewed || !state || !selected().length) return;
    const text='HELD — O essencial, consigo.\n\n'+values().map(field=>field.title+'\n'+field.value).join('\n\n')+'\n\nFicha preparada localmente. Contém apenas os campos selecionados. Não foi enviada à HELD e não é uma leitura NFC.\n';
    const url=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a'); link.href=url; link.download='held-ficha.txt'; document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent='Ficheiro preparado para descarregar. Guarde-o num local adequado e partilhe apenas com as pessoas pretendidas.';
  });
  printButton.addEventListener('click', () => { if(previewed && state && selected().length) window.print(); });
  document.getElementById('key-reset').addEventListener('click', () => {
    form.querySelectorAll('input[type=checkbox]').forEach(input=>input.checked=false);
    saveChoices();
  });
  window.addEventListener('storage', event => { if(event.key===window.HELDStore.key || event.key===preferencesKey || event.key===null) refresh('O percurso foi atualizado. Reveja os campos antes de preparar uma nova ficha.'); });
  window.addEventListener('held:changed', () => refresh('O percurso foi atualizado. Reveja a seleção para preparar a ficha.'));
  window.addEventListener('pageshow', () => refresh());
  refresh();
})();