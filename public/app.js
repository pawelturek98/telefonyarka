
    const $ = id => document.getElementById(id);
    const localDate = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}T${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
    const now = localDate(new Date());
    const currentMonth = now.slice(0,7);
    $('date').value = now;
    $('month').value = currentMonth;
    $('year').value = now.slice(0,4);
    $('from-date').value = currentMonth+'-01';
    $('to-date').value = now.slice(0,10);
    let ownerView=false;
    let calls=[];
    let currentUser=null;
    function breakdown(target, labels, key, selected) {
      $(target).replaceChildren();
      for (const label of labels) {
        const n = selected.filter(call => call[key] === label).length;
        const row = document.createElement('div'); row.className='bar-row';
        const name = document.createElement('span'); name.textContent=label;
        const value = document.createElement('strong'); value.textContent=`${n} · ${selected.length ? Math.round(n/selected.length*100) : 0}%`;
        row.append(name,value);
        const track=document.createElement('div'); track.className='track';
        const bar=document.createElement('div'); bar.className='bar'; bar.style.width=`${selected.length ? n/selected.length*100 : 0}%`;
        track.append(bar); $(target).append(row,track);
      }
    }
    function renderDetailedReport(selected) {
      const incoming=c=>c.direction==='Przychodzące';
      const outgoing=c=>c.direction==='Wychodzące';
      const answered=c=>c.contact==='Odebrano';
      const metrics=[
        ['Wszystkie próby połączeń',()=>true],
        ['Wykonane telefony wychodzące',outgoing],
        ['Wychodzące odebrane przez klienta',c=>outgoing(c)&&answered(c)],
        ['Wychodzące — nie odebrano',c=>outgoing(c)&&c.contact==='Nie odebrano'],
        ['Wszystkie telefony przychodzące',incoming],
        ['Przychodzące odebrane przez pracownika',c=>incoming(c)&&answered(c)],
        ['Przychodzące — nie odebrano',c=>incoming(c)&&c.contact==='Nie odebrano'],
        ...['Odebrano','Nie odebrano','Zajęte','Poczta głosowa','Błędny numer'].map(value=>['Kontakt: '+value,c=>c.contact===value]),
        ['Brak statusu kontaktu',c=>!c.contact],
        ...['Umówiono wizytę','Polecono kogoś innego','Odmowa klienta','Odmowa biura','Do ponownego kontaktu','Załatwiono bez wizyty','Inne'].map(value=>['Wynik: '+value,c=>answered(c)&&c.result===value]),
        ['Odebrane bez wyniku rozmowy',c=>answered(c)&&!c.result],
        ...['Konserwacja','Naprawa','Inne'].map(value=>['Sprawa: '+value,c=>c.category===value]),
        ...['Kocioł gazowy','Pompa ciepła','Klimatyzacja','Terma'].map(value=>['Urządzenie: '+value,c=>c.device===value]),
        ...['Oczekuje','Wykonano','Anulowano'].map(value=>['Oddzwonienie: '+value,c=>c.callbackStatus===value]),
      ];
      const reasons=Array.from($('reason').options).map(option=>option.value).filter(Boolean);
      for(const reason of reasons) metrics.push(['Powód odmowy: '+reason,c=>answered(c)&&['Odmowa klienta','Odmowa biura'].includes(c.result)&&c.reason===reason]);
      $('detailed-report').replaceChildren();
      const groups=new Map();
      for(const [label,predicate] of metrics){
        let group='Połączenia';let displayLabel=label;
        const prefixes={'Kontakt: ':'Status kontaktu','Wynik: ':'Wyniki rozmów','Sprawa: ':'Rodzaje spraw','Urządzenie: ':'Urządzenia','Oddzwonienie: ':'Oddzwonienia','Powód odmowy: ':'Powody odmów'};
        for(const [prefix,title] of Object.entries(prefixes)) if(label.startsWith(prefix)){group=title;displayLabel=label.slice(prefix.length);break;}
        if(label==='Brak statusu kontaktu') group='Status kontaktu';
        if(label==='Odebrane bez wyniku rozmowy') group='Wyniki rozmów';
        if(!groups.has(group)){
          const card=document.createElement('section');card.className='panel report-category';
          const title=document.createElement('h3');title.textContent=group;
          const table=document.createElement('table');const head=document.createElement('thead');const headings=document.createElement('tr');
          for(const text of ['','Anna','Beata','Całe biuro']){const th=document.createElement('th');th.scope='col';th.textContent=text;headings.append(th);}
          head.append(headings);const body=document.createElement('tbody');table.append(head,body);card.append(title,table);$('detailed-report').append(card);groups.set(group,body);
        }
        const row=document.createElement('tr');const heading=document.createElement('th');heading.scope='row';heading.textContent=displayLabel;row.append(heading);
        for(const employee of ['Anna','Beata',null]){
          const cell=document.createElement('td');
          const employeeCalls=employee ? selected.filter(c=>c.employee===employee) : selected;
          const count=employeeCalls.filter(predicate).length;
          if(employee){
            const pill=document.createElement('span');
            pill.className='percent-pill'+(employeeCalls.length ? '' : ' empty-percent');
            pill.style.setProperty('--fill',employeeCalls.length ? `${count/employeeCalls.length*100}%` : '0%');
            pill.textContent=employeeCalls.length ? (count/employeeCalls.length).toLocaleString('pl-PL',{style:'percent',maximumFractionDigits:1}) : '—';
            pill.title=employeeCalls.length ? `${count} z ${employeeCalls.length} połączeń` : 'Brak połączeń w wybranym okresie';
            cell.append(pill);
          } else cell.textContent=String(count);
          row.append(cell);
        }
        groups.get(group).append(row);
      }
    }
    const normalizePhone=value=>value.replace(/\D/g,'');
    function getPeriod(){
      const mode=ownerView ? $('period').value : 'month';
      let start='',end='',label='';
      if(mode==='month'){
        const month=$('month').value;
        if(month){start=month+'-01';end=month+'-31';label='Miesiąc: '+new Date(month+'-01T12:00').toLocaleDateString('pl-PL',{month:'long',year:'numeric'});}
      } else if(mode==='year'){
        const year=$('year').value;
        if(/^\d{4}$/.test(year) && Number(year)>=1900){start=year+'-01-01';end=year+'-12-31';label='Rok: '+year;}
      } else {
        start=$('from-date').value;end=$('to-date').value;
        if(start && end && start<=end) label='Okres: '+new Date(start+'T12:00').toLocaleDateString('pl-PL')+' – '+new Date(end+'T12:00').toLocaleDateString('pl-PL');
      }
      return {start,end,valid:Boolean(label),label:label || 'Uzupełnij poprawny okres. Data „Od” nie może być późniejsza niż „Do”.'};
    }
    function updatePeriodControls(){
      const mode=ownerView ? $('period').value : 'month';
      $('period-control').hidden=!ownerView;
      for(const type of ['month','year','range']) $(type+'-control').hidden=mode!==type;
      render();
    }
    function render() {
      const month=$('month').value;
      const period=getPeriod();
      const selected=calls.filter(call=>period.valid && call.date.slice(0,10)>=period.start && call.date.slice(0,10)<=period.end).sort((a,b)=>b.date.localeCompare(a.date));
      $('period-summary').textContent=period.label;
      $('print').disabled=!period.valid;
      if(currentUser?.role==='owner') renderDetailedReport(selected);
      $('total').textContent=selected.length;
      $('incoming').textContent=selected.filter(call=>call.direction==='Przychodzące').length;
      $('outgoing').textContent=selected.filter(call=>call.direction==='Wychodzące').length;
      $('count').textContent=`Liczba wpisów: ${selected.length}`;
      $('report-month').textContent=period.label;
      breakdown('categories',['Konserwacja','Naprawa','Inne'],'category',selected);
      breakdown('employees',['Anna','Beata'],'employee',selected);
      breakdown('devices',['Kocioł gazowy','Pompa ciepła','Klimatyzacja','Terma'],'device',selected);
      const query=$('phone-search').value.trim();
      const digits=normalizePhone(query);
      const searching=Boolean(query);
      const displayed=searching ? calls.filter(call=>digits && normalizePhone(call.phone).includes(digits)).sort((a,b)=>b.date.localeCompare(a.date)) : selected;
      $('clear-search').hidden=!searching;
      $('search-summary').textContent=searching ? (digits ? `Znaleziono: ${displayed.length}. Wykaz obejmuje wszystkie okresy. Statystyki raportu nadal dotyczą wybranego okresu.` : 'Wpisz co najmniej jedną cyfrę numeru telefonu.') : '';
      $('count').textContent=`Liczba wpisów: ${displayed.length}`;
      $('rows').replaceChildren();
      for (const call of displayed) {
        const tr=document.createElement('tr');
        const date=document.createElement('td'); date.textContent=new Date(call.date).toLocaleDateString('pl-PL');
        const time=document.createElement('small'); time.textContent=call.date.slice(11,16); date.append(time);
        const direction=document.createElement('td');
        const badge=document.createElement('span'); badge.className=call.direction==='Przychodzące'?'incoming':'outgoing'; badge.textContent=(call.direction==='Przychodzące'?'↙ ':'↗ ')+call.direction;
        const employee=document.createElement('small');employee.textContent=call.employee;direction.append(badge,employee);
        const phone=document.createElement('td');phone.textContent=call.phone;phone.style.whiteSpace='nowrap';
        const category=document.createElement('td');const pill=document.createElement('span');pill.className='pill '+(call.category==='Naprawa'?'repair':call.category==='Konserwacja'?'service':'');pill.textContent=call.category;category.append(pill);
        const outcome=document.createElement('td');outcome.textContent=call.contact || '—';
        const result=document.createElement('small');result.textContent=call.result || '';outcome.append(result);
        if(call.reason){const reason=document.createElement('small');reason.textContent=call.reason;outcome.append(reason);}
        const callback=document.createElement('td');callback.textContent=call.callback ? new Date(call.callback).toLocaleString('pl-PL') : '—';
        if(call.callbackStatus){const status=document.createElement('small');status.textContent=call.callbackStatus;callback.append(status);}
        const note=document.createElement('td');note.className='note';note.textContent=[call.purpose,call.note].filter(Boolean).join(' — ') || '—';
        const device=document.createElement('td');device.textContent=call.device;
        tr.append(date,direction,phone,category,device,outcome,callback,note);$('rows').append(tr);
      }
      if (!displayed.length) {const tr=document.createElement('tr');const td=document.createElement('td');td.colSpan=8;td.className='empty';td.textContent=searching ? 'Brak wpisów pasujących do numeru.' : 'Brak rozmów w wybranym okresie.';tr.append(td);$('rows').append(tr);}
    }
    $('direction').addEventListener('change',()=>{$('employee-label').textContent=$('direction').value==='Przychodzące'?'Kto odebrał telefon':$('direction').value==='Wychodzące'?'Kto wykonał telefon':'Kto wykonał / odebrał telefon';});
    $('phone-search').addEventListener('input',render);
    $('clear-search').addEventListener('click',()=>{$('phone-search').value='';render();$('phone-search').focus();});
    $('month').addEventListener('change',render);
    $('period').addEventListener('change',updatePeriodControls);
    for(const id of ['year','from-date','to-date']) $(id).addEventListener('input',render);
    function switchView(owner) {
      if(owner && currentUser?.role!=="owner") return;
      ownerView=owner;
      $('call-form').hidden=owner;
      for (const id of ['owner-intro','owner-statistics','print']) $(id).hidden=!owner;
      $('layout').classList.toggle('owner-view',owner);
      document.body.classList.toggle('owner-mode',owner);
      $('office-view').setAttribute('aria-pressed',String(!owner));
      $('owner-view').setAttribute('aria-pressed',String(owner));
      updatePeriodControls();
    }
    $('office-view').addEventListener('click',()=>switchView(false));
    $('owner-view').addEventListener('click',()=>switchView(true));
    $('print').addEventListener('click',()=>{if(ownerView) window.print();});
    function updateConditionalFields() {
      const refusal=['Odmowa klienta','Odmowa biura'].includes($('result').value);
      const callback=$('result').value==='Do ponownego kontaktu';
      $('refusal-fields').hidden=!refusal;$('callback-fields').hidden=!callback;
      for(const [id,active] of [['reason',refusal],['callback',callback],['callbackStatus',callback]]){
        $(id).required=active;$(id).disabled=!active;if(!active) $(id).value='';
      }
      if(callback && !$('callbackStatus').value) $('callbackStatus').value='Oczekuje';
    }
    $('result').addEventListener('change',updateConditionalFields);
    $('contact').addEventListener('change',()=>{
      if($('contact').value && $('contact').value!=='Odebrano') $('result').value='Brak kontaktu';
      else if($('result').value==='Brak kontaktu') $('result').value='';
      updateConditionalFields();
    });
    updateConditionalFields();
    $('phone').addEventListener('input',()=> $('phone').setCustomValidity(''));
    $('call-form').addEventListener('submit',async event=>{
      event.preventDefault();
      if (!$('phone').value.trim()) {$('phone').setCustomValidity('Wpisz numer telefonu.');$('phone').reportValidity();return;}
      const call=Object.fromEntries(['date','direction','employee','phone','category','device','purpose','contact','result','reason','callback','callbackStatus','note'].map(key=>[key,$(key).value.trim()]));
      if(!['Odmowa klienta','Odmowa biura'].includes(call.result)) call.reason='';
      if(call.result!=='Do ponownego kontaktu'){call.callback='';call.callbackStatus='';}
      const button=event.submitter;button.disabled=true;
      try {
      const saved=await api('/api/calls',{method:'POST',body:call});
      calls.push(saved);$('month').value=call.date.slice(0,7);render();
      $('call-form').reset();updateConditionalFields();$('date').value=localDate(new Date());$('employee-label').textContent='Kto wykonał / odebrał telefon';
      if(currentUser.role==='employee') $('employee').value=currentUser.name;
      $('status').textContent='Rozmowa zapisana na serwerze.';
      } catch(error){$('status').textContent=error.message;}finally{button.disabled=false;}
    });
    let searchBeforePrint=null;
    window.addEventListener('beforeprint',()=>{searchBeforePrint=$('phone-search').value;$('phone-search').value='';render();});
    window.addEventListener('afterprint',()=>{if(searchBeforePrint!==null){$('phone-search').value=searchBeforePrint;searchBeforePrint=null;render();}});
    async function api(path,options={}){
      const response=await fetch(path,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json'},body:options.body?JSON.stringify(options.body):undefined});
      const data=await response.json();
      if(!response.ok){if(response.status===401 && path!=='/api/login') showLogin();throw new Error(data.error||'Błąd połączenia');}
      return data;
    }
    function showLogin(){
      currentUser=null;calls=[];ownerView=false;
      $('application').hidden=true;$('login-panel').hidden=false;$('logout').hidden=true;$('refresh').hidden=true;$('session-name').textContent='';
      $('rows').replaceChildren();$('detailed-report').replaceChildren();
    }
    async function refreshData(){
      try{calls=await api(currentUser.role==='owner'?'/api/report':'/api/calls');render();$('connection-status').textContent='Dane z serwera · odświeżono '+new Date().toLocaleTimeString('pl-PL');}
      catch(error){$('connection-status').textContent='Nie odświeżono danych: '+error.message+' Sprawdź połączenie z Synology.';throw error;}
    }
    async function openSession(){
      currentUser=await api('/api/me');
      $('application').hidden=false;$('login-panel').hidden=true;$('logout').hidden=false;$('refresh').hidden=false;$('session-name').textContent=currentUser.name;
      $('owner-view').hidden=currentUser.role!=='owner';
      $('employee').disabled=currentUser.role==='employee';
      if(currentUser.role==='employee') $('employee').value=currentUser.name;
      switchView(false);await refreshData();
    }
    $('login-form').addEventListener('submit',async event=>{
      event.preventDefault();const button=event.submitter;button.disabled=true;$('login-error').textContent='';
      try{await api('/api/login',{method:'POST',body:{username:$('username').value,password:$('password').value}});$('password').value='';await openSession();}
      catch(error){$('login-error').textContent=error.message;}finally{button.disabled=false;}
    });
    $('logout').addEventListener('click',async()=>{try{await api('/api/logout',{method:'POST',body:{}});showLogin();}catch(error){$('connection-status').textContent='Nie udało się wylogować: '+error.message;}});
    $('refresh').addEventListener('click',()=>refreshData().catch(()=>{}));
    openSession().catch(error=>{if(!currentUser){showLogin();if(error.message!=='Zaloguj się ponownie') $('login-error').textContent='Nie można połączyć z Synology.';}});

  