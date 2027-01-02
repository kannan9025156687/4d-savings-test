/* 4D app v27 (25-12-2026).
   Adds, without changing anything that already exists:
     - member: every unpaid day from the start date is payable, one button per day
     - admin: record a payment the member did not submit, remove a fine, convert a new member's unpaid days into a loan
   Every admin action is previewed before it writes. Loaded after the main script. */
(function(){
  if(typeof S==='undefined'||typeof render!=='function')return;
  var P={pay:null,waive:null,conv:null};
  function E(id){return document.getElementById(id)}
  function host(){var d=E('v27');if(d)return d;d=document.createElement('div');d.id='v27';
    var a=E('act');var par=(a&&a.parentNode)||document.body;par.insertBefore(d,(a&&a.nextSibling)||null);return d}
  function R2(n){return '₹'+Math.round(+n||0).toLocaleString('en-IN')}
  function dmy(s){s=String(s||'');return s.slice(8,10)+'-'+s.slice(5,7)+'-'+s.slice(0,4)}
  function nm2(id){var m=(S.members||[]).filter(function(x){return String(x.id)==String(id)})[0];return m?m.name:String(id)}
  function start(){return String(S.cfg.start).slice(0,10)}
  function unpaid(mid){
    var st=start(),t=S.today,out=[],d=st;
    var loans=(S.loans||[]).filter(function(l){return String(l.member)==String(mid)});
    while(d<=t){
      var ok=(S.pay||[]).some(function(p){
        return String(p.member)==String(mid)&&p.type=='save'&&p.day==d&&p.status!='no';
      });
      if(!ok)out.push({day:d,amount:(typeof dayAmt==='function'?dayAmt(d):0)});
      d=addD(d,1);
    }
    return out;
  }
  function memberHTML(){
    if(role!='m'||!me)return '';
    var u=unpaid(me);
    if(!u.length)return '';
    var w=+((S.waivers||{})[String(me)]||0);
    var h='';
    h+='<div class="card"><b>நிலுவை நாட்கள்</b><p style="font-size:15px">கட்டாத ஒவ்வொரு நாளையும் இங்கே செலுத்தலாம். admin சரிபார்த்த பிறகே கணக்கில் சேரும்.</p>';
    u.forEach(function(x){
      h+='<p>'+dmy(x.day)+' · '+R2(x.amount)+' <button class="w" onclick="V27.pay(\''+x.day+'\')">இந்த நாள் செலுத்தினேன்</button></p>';
    });
    return h+'</div>';
  }
  function when(v){var t=String(v||'');return /^\d{4}-\d{2}-\d{2}/.test(t)?dmy(t.slice(0,10)):t}
  function logLine(r){
    var d=String(r.detail||''),out='';
    var m=d.match(/^(\d+)\s+days\s+(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})\s+total\s+(\d+)\s*->\s*loan\s+(\d+)\s*x\s*(\d+)$/);
    if(m){out=dmy(m[2])+' – '+dmy(m[3])+' · '+m[1]+' நாள் · மொத்தம் '+R2(m[4])+' · கடனாக மாற்றப்பட்டது ('+m[5]+' தவணை × '+R2(m[6])+')'}
    else out=d;
    return out;
  }
  function passiveHTML(){
    if(role!='m'||!me)return '';
    var w=+((S.waivers||{})[String(me)]||0);
    if(!(w>0))return '';
    return '<div class="card"><b>எனது அபராத தள்ளுபடிகள்</b><div id="v27log">'+(P.logHTML||'ஏற்றுகிறது...')+'</div></div>';
  }
  function paintLog(){
    if(role!='m'||!me)return;
    var w=+((S.waivers||{})[String(me)]||0);
    if(!(w>0))return;
    var key=me+':'+w;
    if(P.logFor===key){var e0=E('v27log');if(e0&&P.logHTML)e0.innerHTML=P.logHTML;return}
    P.logFor=key;
    call({action:'admTool',op:'log',member:String(me)}).then(function(j){
      if(!j.ok||!j.log||!j.log.length){P.logHTML='<p style="font-size:15px">பதிவு இல்லை</p>';return}
      P.logHTML=j.log.map(function(r){
        var line=logLine(r);
        return '<p style="border-bottom:1px solid #eee;padding:6px 0"><b>'+R2(r.amount)+'</b> · '+esc(r.reason||'')+'<br><span style="font-size:15px;color:#666">'+when(r.at)+(line?' · '+esc(line):'')+' · '+esc(r.by||'')+'</span></p>';
      }).join('');
      var e=E('v27log');if(e)e.innerHTML=P.logHTML;
    });
  }
  function sel(id){return '<select id="'+id+'">'+S.members.map(function(m){return '<option value="'+m.id+'">'+esc(m.name)+'</option>'}).join('')+'</select>'}
  function adminHTML(){
    if(role!='a')return '';
    var st=start();
    var h='';
    h+='<div class="card"><b>பணம் பதிவு செய் (உறுப்பினர் தட்டவில்லை)</b>'
      +'<p style="font-size:15px">உறுப்பினர் பணம் கொடுத்துவிட்டு போனில் தட்டவில்லை என்றால் இங்கே பதிவு செய்யுங்கள். நேரடியாக உறுதி செய்யப்பட்டதாகச் சேரும்; அவரது வரலாற்றிலும் தெரியும்.</p>'
      +sel('v27m1')+' <input type="date" id="v27d1" min="'+st+'" max="'+S.today+'" value="'+S.today+'">'
      +'<button onclick="V27.payPrev()">பார்</button><div id="v27p1"></div></div>';
    h+='<div class="card"><b>அபராதம் நீக்கு</b>'
      +'<p style="font-size:15px">எவ்வளவு, எத்தனை நாட்கள் என்று பார்த்த பிறகே உறுதி செய்யுங்கள். நீக்கம் பதிவாகும்; அவரது அட்டையில் "தள்ளுபடி" என்று தெரியும்.</p>'
      +sel('v27m2')
      +' <select id="v27r2" onchange="V27.reasonChg()">'
      +'<option value="1">1. தாமதமாகக் குழுவில் சேர்ந்தவர்</option>'
      +'<option value="2">2. குழு முடிவு</option>'
      +'<option value="3">3. உடல்நிலை / மருத்துவம்</option>'
      +'<option value="4">4. குடும்ப நிகழ்வு</option>'
      +'<option value="5">5. ஊருக்கு வெளியே</option>'
      +'<option value="6">6. admin பதிவில் தவறு</option>'
      +'<option value="7">7. வேறு காரணம்</option>'
      +'</select> <input id="v27n2" maxlength="80" placeholder="காரணத்தை எழுதுங்கள்" style="display:none">'
      +'<button onclick="V27.waivePrev()">பார்</button><div id="v27p2"></div></div>';
    h+='<div class="card"><b>புதிய உறுப்பினர் மாற்றம்</b>'
      +'<p style="font-size:15px">தொடக்க நாளிலிருந்து இன்று வரை கட்டாத நாட்களை சேமிப்பில் வரவு வைத்து, அந்தத் தொகையை நிலையான தவணைப்படி கடனாக மாற்றும்; அந்த நாட்களின் அபராதம் நீக்கப்படும்.</p>'
      +sel('v27m3')+'<button onclick="V27.convPrev()">பார்</button><div id="v27p3"></div></div>';
    return h;
  }
  function draw(){
    var d=host();
    if(!S){d.innerHTML='';return}
    var h=memberHTML()+adminHTML();
    if(d.dataset.sig===h)return;
    d.dataset.sig=h;d.innerHTML=h;
    try{d.style.display=(typeof SEG!=='undefined'&&SEG!=='today')?'none':''}catch(e){}
    paintLog();
    if(role=='a'){if(P.pay)paintPay();if(P.waive)paintWaive();if(P.conv)paintConv();}
  }
  function paintPay(){
    var p=P.pay,e=E('v27p1');if(!e||!p)return;
    if(p.dup){e.innerHTML='<p style="color:#b36b00"><b>'+esc(nm2(p.member))+' – '+dmy(p.day)+'</b> ஏற்கனவே பதிவாகியுள்ளது. மீண்டும் பதிவு செய்ய முடியாது.</p>';return}
    e.innerHTML='<p><b>'+esc(nm2(p.member))+'</b> · '+dmy(p.day)+' · '+R2(p.amount)+'</p>'
      +'<p style="font-size:15px">இது உறுதி செய்யப்பட்ட சேமிப்பாக நேரடியாகச் சேரும் (admin பதிவு).</p>'
      +'<button onclick="V27.payGo()">ஆம், பதிவு செய்</button> <button class="w" onclick="V27.clear(1)">வேண்டாம்</button>';
  }
  function paintWaive(){
    var p=P.waive,e=E('v27p2');if(!e||!p)return;
    if(p.left<=0){e.innerHTML='<p><b>'+esc(nm2(p.member))+'</b> நீக்க அபராதம் இல்லை. (தவறிய நாட்கள் '+p.missed.length+' · அபராதம் '+R2(p.owed)+' · ஏற்கனவே தள்ளுபடி '+R2(p.waived)+' · செலுத்தியது '+R2(p.paid)+')</p>';return}
    var dl=p.missed.length?p.missed.map(function(x){return dmy(x)}).join(', '):'—';
    e.innerHTML='<p><b>'+esc(nm2(p.member))+'</b></p>'
      +'<p style="font-size:15px">தவறிய நாட்கள் ('+p.missed.length+'): '+dl+'<br>அபராதம் '+R2(p.owed)+' · ஏற்கனவே தள்ளுபடி '+R2(p.waived)+' · செலுத்தியது '+R2(p.paid)+'</p>'
      +'<p style="font-size:15px">காரணம்: <b>'+esc(p.reason||'—')+'</b></p>'
      +'<p><b>இப்போது நீக்கப்படுவது: '+R2(p.left)+'</b></p>'
      +'<button onclick="V27.waiveGo()">ஆம், நீக்கு</button> <button class="w" onclick="V27.clear(2)">வேண்டாம்</button>';
  }
  function paintConv(){
    var p=P.conv,e=E('v27p3');if(!e||!p)return;
    if(!p.days.length){e.innerHTML='<p><b>'+esc(nm2(p.member))+'</b> கட்டாத நாள் எதுவும் இல்லை. மாற்ற வேண்டியதில்லை.</p>';return}
    var first=p.days[0].day,last=p.days[p.days.length-1].day;
    e.innerHTML='<p><b>'+esc(nm2(p.member))+'</b></p>'
      +'<p style="font-size:15px">கட்டாத நாட்கள் '+p.days.length+' ('+dmy(first)+' – '+dmy(last)+') · மொத்தம் '+R2(p.total)+'<br>'
      +'கடன்: '+p.plan.n+' தவணை · வட்டி '+p.plan.rate+'% · வட்டி '+R2(p.plan.interest)+' · மொத்தம் '+R2(p.plan.total)+' · நாளைக்கு '+R2(p.plan.daily)+(p.plan.last!=p.plan.daily?' (கடைசி '+R2(p.plan.last)+')':'')+'<br>'
      +'அபராதம் நீக்கப்படுவது: '+R2(p.fine)+' (ஏற்கனவே தள்ளுபடி '+R2(p.waived)+')</p>'
      +'<button onclick="V27.convGo()">ஆம், மாற்று</button> <button class="w" onclick="V27.clear(3)">வேண்டாம்</button>';
  }
  function err(j,extra){
    var m={member:'உறுப்பினரைத் தேர்ந்தெடுக்கவும்',bad:'தகவல் தவறு',range:'இந்த நாளைப் பதிவு செய்ய முடியாது',done:'இந்த நாள் ஏற்கனவே பதிவாகியுள்ளது',nopen:'நீக்க அபராதம் இல்லை',none:'கட்டாத நாள் இல்லை',reason:'காரணத்தைத் தேர்ந்தெடுக்கவும்',note:'"வேறு காரணம்" தேர்ந்தெடுத்தால் காரணத்தை எழுத வேண்டும்'};
    msg(m[j.error]||extra||'முடியவில்லை','er');fx(false);
  }
  window.V27={
    pay:function(day){
      if(!confirm(dmy(day)+' · '+R2(dayAmt(day))+' செலுத்தினேன் என்று பதிவு செய்யவா? admin சரிபார்த்த பிறகே கணக்கில் சேரும்.'))return;
      call({action:'iPaid',type:'save',day:day}).then(function(j){apply(j,'பதிவு செய்யப்பட்டது ✔ admin சரிபார்த்த பிறகு கணக்கில் சேரும்')});
    },
    payPrev:function(){
      var m=E('v27m1').value,d=E('v27d1').value;
      call({action:'admTool',op:'pay',preview:true,member:m,day:d}).then(function(j){
        if(!j.ok)return err(j);
        P.pay=j.preview;P.waive=null;P.conv=null;
        E('v27p2').innerHTML='';E('v27p3').innerHTML='';paintPay();
      });
    },
    payGo:function(){
      var p=P.pay;if(!p)return;
      call({action:'admTool',op:'pay',member:p.member,day:p.day}).then(function(j){
        if(!j.ok)return err(j);
        P.pay=null;apply(j,'பதிவு செய்யப்பட்டது ✔');
      });
    },
    reasonChg:function(){var r=E('v27r2').value;E('v27n2').style.display=(r=='7')?'inline-block':'none'},
    waivePrev:function(){
      var m=E('v27m2').value;
      call({action:'admTool',op:'waive',preview:true,member:m,reason:E('v27r2').value,note:E('v27n2').value}).then(function(j){
        if(!j.ok)return err(j);
        P.waive=j.preview;P.pay=null;P.conv=null;
        E('v27p1').innerHTML='';E('v27p3').innerHTML='';paintWaive();
      });
    },
    waiveGo:function(){
      var p=P.waive;if(!p)return;
      call({action:'admTool',op:'waive',member:p.member,reason:E('v27r2').value,note:E('v27n2').value}).then(function(j){
        if(!j.ok)return err(j);
        P.waive=null;apply(j,'அபராதம் நீக்கப்பட்டது ✔');
      });
    },
    convPrev:function(){
      var m=E('v27m3').value;
      call({action:'admTool',op:'convert',preview:true,member:m}).then(function(j){
        if(!j.ok)return err(j);
        P.conv=j.preview;P.pay=null;P.waive=null;
        E('v27p1').innerHTML='';E('v27p2').innerHTML='';paintConv();
      });
    },
    convGo:function(){
      var p=P.conv;if(!p)return;
      call({action:'admTool',op:'convert',member:p.member}).then(function(j){
        if(!j.ok)return err(j);
        P.conv=null;apply(j,'மாற்றப்பட்டது ✔');
      });
    },
    passiveHTML:passiveHTML,
    paintLog:paintLog,
    clear:function(n){if(n==1){P.pay=null;E('v27p1').innerHTML=''}else if(n==2){P.waive=null;E('v27p2').innerHTML=''}else{P.conv=null;E('v27p3').innerHTML=''}}
  };
  var _r=render;
  window.render=function(){var out;try{out=_r.apply(null,arguments)}catch(e){}try{draw()}catch(e){}return out};
  try{draw()}catch(e){}
})();

