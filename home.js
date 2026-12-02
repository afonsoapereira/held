(() => {
  'use strict';
  const tabs = [...document.querySelectorAll('[data-preview]')];
  const contexts = {
    family: {source:'familia',title:'Em casa, com a família',icon:'⌂'},
    school: {source:'escola',title:'Na escola',icon:'▤'},
    therapy: {source:'terapia',title:'Na terapia',icon:'✳'}
  };
  let selected = tabs[0];
  let state = null;
  const put = (id, value) => {const node=document.getElementById(id);if(node)node.textContent=value;};
  const publicLinkButton = document.querySelector('[data-public-link]');
  const publicLinkStatus = document.getElementById('public-link-status');
  function publicSiteUrl() {
    const configured = window.HELD_CONFIG?.publicUrl || '';
    const candidate = configured || (location.protocol === 'https:' ? location.href : '');
    try {
      const url = new URL(candidate);
      if (url.protocol !== 'https:' || !url.hostname.includes('.') || /^(localhost|127\.|0\.|\[::1\])/.test(url.hostname)) return '';
      url.search = '';
      url.hash = '';
      return url.href;
    } catch { return ''; }
  }
  if (publicLinkButton && publicLinkStatus) {
    const publicUrl = publicSiteUrl();
    publicLinkButton.disabled = !publicUrl;
    publicLinkStatus.textContent = publicUrl ? 'Link público disponível para copiar.' : 'Ainda não está publicado: falta alojar o site para gerar um link que possa enviar.';
    publicLinkButton.addEventListener('click', async () => {
      if (!publicUrl) return;
      try {
        if (navigator.share) {
          await navigator.share({ title: 'HELD — Cada passo, juntos.', url: publicUrl });
          publicLinkStatus.textContent = 'Partilha aberta.';
          return;
        }
        await navigator.clipboard.writeText(publicUrl);
        publicLinkStatus.textContent = 'Link público copiado.';
      } catch {
        try {
          await navigator.clipboard.writeText(publicUrl);
          publicLinkStatus.textContent = 'Link público copiado.';
        } catch {
          publicLinkStatus.textContent = 'Copie este endereço: ' + publicUrl;
        }
      }
    });
  }
  function showContext(tab, focus = false) {
    if (!tab) return;
    selected=tab;
    tabs.forEach(t => {t.setAttribute('aria-selected',String(t===tab));t.tabIndex=t===tab?0:-1;});
    const context=contexts[tab.dataset.preview];
    const record=state?.observations.filter(o=>o.source===context.source).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];
    put('home-observation-title',context.title);
    put('home-observation-copy',record?.text || 'Ainda sem observações neste contexto. Adicione o primeiro registo na plataforma.');
    const icon=document.querySelector('.mini-observation-icon');if(icon)icon.textContent=context.icon;
    document.getElementById('home-observation')?.setAttribute('aria-labelledby',tab.id);
    if(focus)tab.focus();
  }
  function refresh() {
    let problem=false;
    try {state=window.HELDStore.load();}catch {state=null;problem=true;}
    const name=state?.profile.name || '';
    put('home-name',name ? `O percurso de ${name}` : 'O seu percurso começa aqui.');
    put('home-monogram',name ? [...name][0].toLocaleUpperCase('pt-PT') : 'H');
    put('home-goal',state?.goal.title || 'Um passo de cada vez.');
    put('home-goal-description',state?.goal.description || 'Defina o que quer alcançar na plataforma.');
    const progress=state?.goal.title ? Math.round(state.goal.completed/state.goal.steps*100) : 0;
    const bar=document.getElementById('home-progress');if(bar){bar.style.width=`${progress}%`;bar.parentElement.setAttribute('aria-valuenow',String(progress));}
    put('home-progress-label',state?.goal.title ? `${state.goal.completed} de ${state.goal.steps} passos` : 'Ainda sem objetivo');
    const count=state?.observations.length || 0;
    put('home-record-count',`${count} ${count===1?'observação':'observações'}`);
    put('home-next-action',name ? 'Continuar o acompanhamento' : 'Configurar o perfil e começar');
    put('home-storage-note',problem ? 'Não foi possível ler os registos. Abra a plataforma para verificar o armazenamento.' : 'Os seus registos ficam neste navegador.');
    showContext(selected);
  }
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>showContext(tab));
    tab.addEventListener('keydown',event=>{
      let index;
      if(event.key==='ArrowRight')index=(i+1)%tabs.length;
      if(event.key==='ArrowLeft')index=(i-1+tabs.length)%tabs.length;
      if(event.key==='Home')index=0;
      if(event.key==='End')index=tabs.length-1;
      if(index!==undefined){event.preventDefault();showContext(tabs[index],true);}
    });
  });
  window.addEventListener('storage',refresh);
  window.addEventListener('held:changed',refresh);
  window.addEventListener('pageshow',refresh);
  refresh();
})();
