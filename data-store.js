(() => {
  'use strict';
  const key = 'held.workspace.v1';
  const empty = () => ({version:1,profile:{name:'',birthDate:'',expectedBirthDate:'',caregiver:'',notes:'',voice:'',contact:''},goal:{title:'',description:'',steps:5,completed:0},observations:[],team:[],appointments:[],minutes:[],documents:[],preferences:{saude:true,terapia:true,escola:true},updatedAt:''});
  const string = (value,max=2000) => { if(typeof value!=='string'||value.length>max) throw new Error('O ficheiro contém campos inválidos ou demasiado longos.'); return value.trim(); };
  const required = (value,max) => {const text=string(value,max);if(!text)throw new Error('O ficheiro contém um registo sem informação obrigatória.');return text;};
  const recordId = value => required(value,120);
  const dateTime = value => { const text=string(value,40); if(text && !Number.isFinite(Date.parse(text))) throw new Error('O ficheiro contém uma data inválida.'); return text ? new Date(text).toISOString() : ''; };
  const list = (value,map) => {if(!Array.isArray(value)||value.length>2000) throw new Error('O ficheiro contém uma lista inválida ou demasiado extensa.'); const records=value.map(map);if(new Set(records.map(o=>o.id)).size!==records.length)throw new Error('O ficheiro contém registos duplicados.');return records;};
  const roles = ['familia','saude','terapia','escola','outro'];
  function observation(o) { if(!o||!roles.includes(o.source)) throw new Error('O contexto de uma observação é inválido.'); return {id:recordId(o.id),source:o.source,text:required(o.text,3000),author:string(o.author,120),createdAt:dateTime(required(o.createdAt,40))}; }
  function validate(value) {
    if(!value||value.version!==1||!value.profile||!value.goal||!value.preferences) throw new Error('Este ficheiro não é uma cópia de segurança HELD compatível.');
    const next=empty(), p=value.profile, g=value.goal;
    next.profile={name:string(p.name,100),birthDate:string(p.birthDate,10),expectedBirthDate:p.expectedBirthDate===undefined?'':string(p.expectedBirthDate,10),caregiver:string(p.caregiver,100),notes:string(p.notes,3000),voice:string(p.voice,1000),contact:string(p.contact,160)};
    if(next.profile.birthDate && (!/^\d{4}-\d{2}-\d{2}$/.test(next.profile.birthDate)||!Number.isFinite(Date.parse(next.profile.birthDate))||new Date(next.profile.birthDate).toISOString().slice(0,10)!==next.profile.birthDate||next.profile.birthDate>new Date().toISOString().slice(0,10))) throw new Error('A data de nascimento não é válida.');
    if(next.profile.expectedBirthDate && (!/^\d{4}-\d{2}-\d{2}$/.test(next.profile.expectedBirthDate)||!Number.isFinite(Date.parse(next.profile.expectedBirthDate))||new Date(next.profile.expectedBirthDate).toISOString().slice(0,10)!==next.profile.expectedBirthDate)) throw new Error('A data prevista do nascimento não é válida.');
    if(!Number.isInteger(g.steps)||g.steps<1||g.steps>100||!Number.isInteger(g.completed)||g.completed<0||g.completed>g.steps) throw new Error('Os passos do objetivo não são válidos.');
    next.goal={title:string(g.title,180),description:string(g.description,2000),steps:g.steps,completed:g.completed};
    next.observations=list(value.observations,observation);
    next.team=list(value.team,o=>({id:recordId(o.id),name:required(o.name,100),role:required(o.role,120)}));
    next.appointments=list(value.appointments,o=>({id:recordId(o.id),title:required(o.title,180),date:dateTime(required(o.date,40)),notes:string(o.notes,2000)}));
    next.documents=list(value.documents,o=>({id:recordId(o.id),title:required(o.title,180),text:required(o.text,10000),createdAt:dateTime(required(o.createdAt,40))}));
    next.minutes=list(value.minutes,o=>({id:recordId(o.id),title:required(o.title,180),createdAt:dateTime(required(o.createdAt,40)),records:list(o.records,observation),question:string(o.question,1000),agreement:required(o.agreement,3000)}));
    ['saude','terapia','escola'].forEach(r=>{if(typeof value.preferences[r]!=='boolean') throw new Error('As preferências não são válidas.');next.preferences[r]=value.preferences[r];});
    next.updatedAt=dateTime(value.updatedAt);
    return next;
  }
  function load() { const raw=localStorage.getItem(key); return raw ? validate(JSON.parse(raw)) : empty(); }
  function save(state) { const next=validate({...state,updatedAt:new Date().toISOString()}); localStorage.setItem(key,JSON.stringify(next)); return next; }
  window.HELDStore=Object.freeze({key,empty,load,save,validate});
})();
