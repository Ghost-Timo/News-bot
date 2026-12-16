(function(){
  var host=document.getElementById('p-board');
  if(!host){return;}
  var KEY='newsbot_boards';
  var NOTE_COLORS=['#ffe27a','#9fe3a0','#a9d4ff','#ffb3b3','#d9c2ff'];
  var INK=['#ffffff','#7cc4ff','#6fd16f','#f0c050','#f07070'];
  var SIZES=[['Dünn',3],['Mittel',7],['Dick',14]];
  var mode='note', tool={c:INK[0],w:7,e:false}, zTop=10, saveTimer=null, drawing=null;

  function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
  function fresh(name){return {id:uid(),name:name,notes:[],strokes:[]};}
  function load(){
    try{
      var d=JSON.parse(localStorage.getItem(KEY));
      if(d&&Array.isArray(d.boards)&&d.boards.length){return d;}
    }catch(e){}
    var b=fresh('Board 1');
    return {cur:b.id,boards:[b]};
  }
  var S=load();
  function cur(){
    for(var i=0;i<S.boards.length;i++){if(S.boards[i].id===S.cur){return S.boards[i];}}
    S.cur=S.boards[0].id;
    return S.boards[0];
  }
  function msg(t){
    var m=document.getElementById('bd-msg');
    m.textContent=t||'';
    if(t){setTimeout(function(){if(m.textContent===t){m.textContent='';}},4000);}
  }
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(S));}
    catch(e){msg('Speicher voll oder gesperrt: Änderungen werden nicht gespeichert.');}
  }
  function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(save,300);}

  var st=document.createElement('style');
  st.textContent=
    '#p-board .bt,#p-board .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}'+
    '#p-board .bt{overflow-x:auto;flex-wrap:nowrap;white-space:nowrap}'+
    '#p-board .tl{display:inline-flex;gap:8px;flex-wrap:wrap;align-items:center}'+
    '#p-board .bb{margin:0;padding:7px 14px;font-size:.95em;flex:0 0 auto}'+
    '#p-board .bb.sel{background:#7cc4ff;color:#111;border-color:#7cc4ff;font-weight:bold}'+
    '#p-board .sw{width:30px;height:30px;padding:0;border-radius:50%;border:3px solid #444;margin:0}'+
    '#p-board .sw.sel{border-color:#7cc4ff}'+
    '#p-board .board{position:relative;width:100%;aspect-ratio:4/3;background:#161616;'+
      'background-image:radial-gradient(#2c2c2c 1px,transparent 1px);background-size:24px 24px;'+
      'border:1px solid #333;border-radius:12px;overflow:hidden}'+
    '#p-board .notes{position:absolute;top:0;left:0;right:0;bottom:0;z-index:1}'+
    '#p-board .cv{position:absolute;top:0;left:0;width:100%;height:100%;z-index:2;touch-action:none}'+
    '#p-board .board[data-mode=note] .cv{pointer-events:none}'+
    '#p-board .board[data-mode=draw] .notes{pointer-events:none}'+
    '#p-board .note{position:absolute;width:clamp(130px,24%,200px);border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.5);color:#222}'+
    '#p-board .nh{display:flex;justify-content:space-between;align-items:center;padding:4px 6px;cursor:grab;touch-action:none;background:rgba(0,0,0,.08);border-radius:8px 8px 0 0}'+
    '#p-board .nd{width:18px;height:18px;border-radius:50%;border:2px solid rgba(0,0,0,.3);background:rgba(255,255,255,.4);padding:0;margin:0}'+
    '#p-board .nx{background:none;border:none;color:#333;font-size:1.3em;padding:0 8px;margin:0;line-height:1}'+
    '#p-board textarea{display:block;width:100%;box-sizing:border-box;height:110px;border:none;background:transparent;color:#222;font:inherit;font-size:.95em;padding:6px 8px;resize:none;outline:none}';
  (document.head||document.documentElement).appendChild(st);

  host.innerHTML=
    '<div class="bt" id="bd-tabs"></div>'+
    '<div class="bar">'+
      '<button class="bb sel" data-m="note">Notizen</button>'+
      '<button class="bb" data-m="draw">Zeichnen</button>'+
      '<button class="bb" id="bd-add">+ Notiz</button>'+
      '<span id="bd-tools" hidden></span>'+
    '</div>'+
    '<p class="err" id="bd-msg"></p>'+
    '<div class="board" id="bd-board" data-mode="note">'+
      '<div class="notes" id="bd-notes"></div>'+
      '<canvas class="cv" id="bd-cv" width="1200" height="900"></canvas>'+
    '</div>'+
    '<div class="bar" style="margin-top:10px">'+
      '<button class="bb" id="bd-ren">Board umbenennen</button>'+
      '<button class="bb" id="bd-del">Board löschen</button>'+
    '</div>'+
    '<p class="foot">Alles wird nur in diesem Browser gespeichert. Auf jedem Gerät ist das Whiteboard getrennt.</p>';

  var board=document.getElementById('bd-board');
  var notesEl=document.getElementById('bd-notes');
  var cv=document.getElementById('bd-cv');
  var ctx=cv.getContext('2d');
  var tools=document.getElementById('bd-tools');
  tools.className='tl';

  INK.forEach(function(c){
    var b=document.createElement('button');
    b.className='sw'; b.style.background=c; b.dataset.c=c;
    b.setAttribute('aria-label','Stiftfarbe');
    b.addEventListener('click',function(){tool.c=c;tool.e=false;toolUI();});
    tools.appendChild(b);
  });
  SIZES.forEach(function(s){
    var b=document.createElement('button');
    b.className='bb'; b.textContent=s[0]; b.dataset.w=s[1];
    b.addEventListener('click',function(){tool.w=s[1];toolUI();});
    tools.appendChild(b);
  });
  var eb=document.createElement('button');
  eb.className='bb'; eb.textContent='Radierer'; eb.dataset.t='e';
  eb.addEventListener('click',function(){tool.e=!tool.e;toolUI();});
  tools.appendChild(eb);
  var ub=document.createElement('button');
  ub.className='bb'; ub.textContent='Rückgängig';
  ub.addEventListener('click',function(){cur().strokes.pop();redraw();save();});
  tools.appendChild(ub);
  var cb=document.createElement('button');
  cb.className='bb'; cb.textContent='Zeichnung löschen';
  cb.addEventListener('click',function(){
    if(confirm('Die Zeichnung dieses Boards löschen?')){cur().strokes=[];redraw();save();}
  });
  tools.appendChild(cb);

  function toolUI(){
    Array.prototype.forEach.call(tools.querySelectorAll('button'),function(b){
      var on=false;
      if(b.dataset.c){on=(b.dataset.c===tool.c&&!tool.e);}
      else if(b.dataset.w){on=(+b.dataset.w===tool.w);}
      else if(b.dataset.t==='e'){on=tool.e;}
      b.classList.toggle('sel',on);
    });
  }

  function setMode(m){
    mode=m;
    board.dataset.mode=m;
    Array.prototype.forEach.call(host.querySelectorAll('[data-m]'),function(b){
      b.classList.toggle('sel',b.dataset.m===m);
    });
    tools.hidden=(m!=='draw');
    document.getElementById('bd-add').hidden=(m!=='note');
  }
  Array.prototype.forEach.call(host.querySelectorAll('[data-m]'),function(b){
    b.addEventListener('click',function(){setMode(b.dataset.m);});
  });

  function seg(s,a,b){
    ctx.save();
    ctx.lineCap='round'; ctx.lineJoin='round';
    ctx.lineWidth=s.e?s.w*3:s.w; ctx.strokeStyle=s.c;
    ctx.globalCompositeOperation=s.e?'destination-out':'source-over';
    ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke();
    ctx.restore();
  }
  function drawStroke(s){
    var p=s.p;
    if(!p.length){return;}
    ctx.save();
    ctx.lineCap='round'; ctx.lineJoin='round';
    ctx.lineWidth=s.e?s.w*3:s.w; ctx.strokeStyle=s.c;
    ctx.globalCompositeOperation=s.e?'destination-out':'source-over';
    ctx.beginPath(); ctx.moveTo(p[0][0],p[0][1]);
    if(p.length===1){ctx.lineTo(p[0][0]+0.01,p[0][1]);}
    for(var i=1;i<p.length-1;i++){
      var mx=(p[i][0]+p[i+1][0])/2, my=(p[i][1]+p[i+1][1])/2;
      ctx.quadraticCurveTo(p[i][0],p[i][1],mx,my);
    }
    if(p.length>1){ctx.lineTo(p[p.length-1][0],p[p.length-1][1]);}
    ctx.stroke();
    ctx.restore();
  }
  function redraw(){
    ctx.clearRect(0,0,cv.width,cv.height);
    cur().strokes.forEach(drawStroke);
  }
  function pos(e){
    var r=cv.getBoundingClientRect();
    return [Math.round((e.clientX-r.left)*cv.width/r.width*10)/10,
            Math.round((e.clientY-r.top)*cv.height/r.height*10)/10];
  }
  cv.addEventListener('pointerdown',function(e){
    if(mode!=='draw'){return;}
    if(e.pointerType==='mouse'&&e.button!==0){return;}
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    drawing={c:tool.c,w:tool.w,e:tool.e,p:[pos(e)]};
  });
  cv.addEventListener('pointermove',function(e){
    if(!drawing){return;}
    var pt=pos(e), last=drawing.p[drawing.p.length-1];
    if(Math.abs(pt[0]-last[0])+Math.abs(pt[1]-last[1])<1.5){return;}
    drawing.p.push(pt);
    seg(drawing,last,pt);
  });
  function endDraw(){
    if(!drawing){return;}
    cur().strokes.push(drawing);
    drawing=null;
    redraw();
    save();
  }
  cv.addEventListener('pointerup',endDraw);
  cv.addEventListener('pointercancel',endDraw);

  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function noteEl(n){
    var d=document.createElement('div');
    d.className='note'; d.style.left=n.x+'%'; d.style.top=n.y+'%'; d.style.background=n.c;
    var h=document.createElement('div'); h.className='nh';
    var dot=document.createElement('button'); dot.className='nd';
    dot.setAttribute('aria-label','Farbe wechseln');
    dot.addEventListener('click',function(){
      var i=NOTE_COLORS.indexOf(n.c);
      n.c=NOTE_COLORS[(i+1)%NOTE_COLORS.length];
      d.style.background=n.c; save();
    });
    var x=document.createElement('button'); x.className='nx'; x.textContent='×';
    x.setAttribute('aria-label','Notiz löschen');
    x.addEventListener('click',function(){
      var b=cur();
      b.notes=b.notes.filter(function(m){return m!==n;});
      save(); renderNotes();
    });
    h.appendChild(dot); h.appendChild(x);
    var ta=document.createElement('textarea');
    ta.value=n.t; ta.placeholder='Notiz…';
    ta.addEventListener('input',function(){n.t=ta.value;saveSoon();});
    ta.addEventListener('focus',function(){zTop++;d.style.zIndex=zTop;});
    d.appendChild(h); d.appendChild(ta);
    h.addEventListener('pointerdown',function(e){
      if(e.target.tagName==='BUTTON'){return;}
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      zTop++; d.style.zIndex=zTop;
      var r=board.getBoundingClientRect(), sx=e.clientX, sy=e.clientY, ox=n.x, oy=n.y;
      function mv(ev){
        n.x=clamp(ox+(ev.clientX-sx)/r.width*100,0,85);
        n.y=clamp(oy+(ev.clientY-sy)/r.height*100,0,85);
        d.style.left=n.x+'%'; d.style.top=n.y+'%';
      }
      function up(){
        h.removeEventListener('pointermove',mv);
        h.removeEventListener('pointerup',up);
        h.removeEventListener('pointercancel',up);
        save();
      }
      h.addEventListener('pointermove',mv);
      h.addEventListener('pointerup',up);
      h.addEventListener('pointercancel',up);
    });
    return d;
  }
  function renderNotes(){
    notesEl.innerHTML='';
    cur().notes.forEach(function(n){notesEl.appendChild(noteEl(n));});
  }

  document.getElementById('bd-add').addEventListener('click',function(){
    var b=cur(), k=b.notes.length;
    var n={id:uid(),x:4+(k*5)%55,y:4+(k*7)%55,t:'',c:NOTE_COLORS[k%NOTE_COLORS.length]};
    b.notes.push(n);
    save(); renderNotes();
    var tas=notesEl.querySelectorAll('textarea');
    if(tas.length){tas[tas.length-1].focus();}
  });

  function renderTabs(){
    var t=document.getElementById('bd-tabs');
    t.innerHTML='';
    S.boards.forEach(function(b){
      var x=document.createElement('button');
      x.className='bb'+(b.id===S.cur?' sel':'');
      x.textContent=b.name;
      x.addEventListener('click',function(){S.cur=b.id;save();renderAll();});
      t.appendChild(x);
    });
    var p=document.createElement('button');
    p.className='bb'; p.textContent='+ Board';
    p.addEventListener('click',function(){
      var def='Board '+(S.boards.length+1);
      var n=prompt('Name des neuen Boards:',def);
      if(n===null){return;}
      var b=fresh(n.trim()||def);
      S.boards.push(b); S.cur=b.id; save(); renderAll();
    });
    t.appendChild(p);
  }

  document.getElementById('bd-ren').addEventListener('click',function(){
    var b=cur();
    var n=prompt('Neuer Name für dieses Board:',b.name);
    if(n===null||!n.trim()){return;}
    b.name=n.trim(); save(); renderTabs();
  });
  document.getElementById('bd-del').addEventListener('click',function(){
    if(S.boards.length<2){msg('Das letzte Board kann nicht gelöscht werden.');return;}
    var b=cur();
    if(!confirm('Board "'+b.name+'" mit allen Notizen und Zeichnungen löschen?')){return;}
    S.boards=S.boards.filter(function(x){return x!==b;});
    S.cur=S.boards[0].id; save(); renderAll();
  });

  function renderAll(){renderTabs();renderNotes();redraw();}
  setMode('note');
  toolUI();
  renderAll();
})();
