/* Sequential Lab reader — paper-curl renderer powered by MIT-licensed StPageFlip.
   This exact file is also bundled into each standalone HTML export. */
(function(){
  'use strict';

  function numberedPages(project){
    const result=new Map();let number=1;
    for(const page of project.pages){
      if(page.type==='cover'||page.type==='back')continue;
      result.set(page.id,number);
      number+=page.type==='spread'?2:1;
    }
    return result;
  }

  function mediaElement(media,urls){
    if(!media||!urls[media.id])return null;
    const el=document.createElement(media.type==='video'?'video':'img');
    el.src=urls[media.id];el.className='seq-media';
    if(media.type==='video'){
      el.loop=true;el.muted=true;el.playsInline=true;
      el.preload='metadata';el.autoplay=false;el.controls=false;
      el.setAttribute('playsinline','');el.setAttribute('webkit-playsinline','');
    } else el.alt='Ilustración del cómic';
    return el;
  }

  function renderArt(page,project,urls,number,part){
    const art=document.createElement('div');
    art.className='seq-art';art.style.background=page.bg||'#f8f4ea';
    if(page.mode==='panels'){
      for(const panel of (page.panels||[])){
        const el=document.createElement('div');el.className='seq-art-panel';
        Object.assign(el.style,{left:panel.x+'%',top:panel.y+'%',width:panel.w+'%',height:panel.h+'%'});
        const media=project.media?.[panel.mediaId],content=mediaElement(media,urls);
        if(content){content.style.objectFit=panel.fit||'cover';el.appendChild(content);}
        art.appendChild(el);
      }
    } else {
      const el=mediaElement(project.media?.[page.mediaId],urls);
      if(el){el.style.objectFit='contain';art.appendChild(el);}
    }
    if(part==='whole'&&project.numbering!=='none'&&!page.hideNumber&&
       page.type!=='cover'&&page.type!=='back'&&number){
      const label=document.createElement('span');
      label.className='seq-num';label.textContent=String(number);
      art.appendChild(label);
    }
    if(part!=='whole'){
      const clipping=document.createElement('div');
      clipping.className='seq-halfclip '+part;
      clipping.appendChild(art);return clipping;
    }
    return art;
  }

  function createReader(root,project,urls){
    root.textContent='';root.className='seq-reader';
    root.style.setProperty('--page-ratio',String(Number(project.ratio)||.75));
    root.style.setProperty('--book-ratio',String((Number(project.ratio)||.75)*2));
    let disposed=false;
    const head=document.createElement('div');head.className='seq-reader-top';
    const title=document.createElement('div');title.className='seq-reader-title';
    title.textContent=project.title||'Cómic sin título';
    const brand=document.createElement('div');brand.className='seq-reader-brand';
    brand.textContent='SEQUENTIAL LAB';
    head.append(title,brand);
    const main=document.createElement('div');main.className='seq-reader-main';
    const prev=document.createElement('button');prev.className='seq-nav prev';prev.textContent='‹';
    prev.setAttribute('aria-label','Página anterior');
    const next=document.createElement('button');next.className='seq-nav next';next.textContent='›';
    next.setAttribute('aria-label','Página siguiente');
    const book=document.createElement('div');book.className='seq-book seq-curl-book';
    main.append(prev,book,next);
    const footer=document.createElement('div');footer.className='seq-reader-bottom';
    const counter=document.createElement('span'),hint=document.createElement('span');
    hint.textContent='ARRASTRA UNA ESQUINA O USA LAS FLECHAS PARA HOJEAR';
    const fs=document.createElement('button');fs.className='seq-fs';fs.textContent='⛶ Pantalla completa';
    const autoplayControls=document.createElement('div');
    autoplayControls.className='seq-autoplay-controls';
    const autoplayButton=document.createElement('button');
    autoplayButton.type='button';
    autoplayButton.className='seq-autoplay-toggle';
    autoplayButton.textContent='▶ Reproducir en loop';
    autoplayButton.setAttribute('aria-label','Iniciar recorrido automático infinito');
    const autoplayStop=document.createElement('button');
    autoplayStop.type='button';
    autoplayStop.className='seq-autoplay-stop';
    autoplayStop.textContent='■';
    autoplayStop.title='Detener y volver a portada';
    autoplayStop.setAttribute('aria-label','Detener recorrido y volver a portada');
    autoplayStop.hidden=true;
    const autoplayDuration=document.createElement('label');
    autoplayDuration.className='seq-autoplay-duration';
    autoplayDuration.textContent='Segundos por apertura';
    const autoplaySeconds=document.createElement('input');
    autoplaySeconds.type='number';autoplaySeconds.min='2';autoplaySeconds.max='60';
    autoplaySeconds.step='1';autoplaySeconds.value='5';
    autoplaySeconds.setAttribute('aria-label','Segundos por apertura del cómic');
    autoplayDuration.appendChild(autoplaySeconds);
    autoplayControls.append(autoplayButton,autoplayStop,autoplayDuration);
    const videoExportButton=document.createElement('button');
    videoExportButton.type='button';
    videoExportButton.className='seq-export-video-trigger';
    videoExportButton.textContent='⏺ Exportar video';
    footer.append(counter,hint,autoplayControls,videoExportButton,fs);
    root.append(head,main,footer);

    if(!window.St||!window.St.PageFlip){
      const message=document.createElement('p');
      message.className='seq-reader-error';
      message.textContent='No se pudo cargar el lector de páginas. Actualiza la página y vuelve a intentarlo.';
      main.replaceChildren(message);
      return{destroy(){root.replaceChildren();},next(){},prev(){}};
    }

    const originalPages=project.pages||[];
    const hasCover=originalPages[0]?.type==='cover';
    const numbers=numberedPages(project);
    const sheets=[],logical=[];
    function addSheet(page=null,part='whole',logicalIndex=-1){
      const sheet=document.createElement('div');
      sheet.className='seq-flip-sheet';
      sheet.dataset.density=(page&&(page.type==='cover'||page.type==='back'))?'hard':'soft';
      sheet.dataset.logical=String(logicalIndex);
      if(page){
        const num=numbers.get(page.id);
        sheet.appendChild(renderArt(page,project,urls,num,part));
        if(part!=='whole'&&project.numbering!=='none'&&!page.hideNumber&&num){
          const label=document.createElement('span');label.className='seq-num';
          label.textContent=String(num+(part==='right'?1:0));
          sheet.appendChild(label);
        }
      }else sheet.classList.add('seq-empty');
      sheets.push(sheet);logical.push(logicalIndex);
    }

    originalPages.forEach((page,i)=>{
      if(page.type==='spread'){
        // Pages in a physical two-page spread must face each other. Insert
        // a white leaf if previous pages put the spread on the wrong side.
        const desiredLeftParity=hasCover?1:0;
        if(sheets.length%2!==desiredLeftParity)addSheet();
        addSheet(page,'left',i);addSheet(page,'right',i);
      }else if(page.type==='back'&&i===originalPages.length-1&&hasCover){
        if(sheets.length%2===0)addSheet();
        addSheet(page,'whole',i);
      }else{
        addSheet(page,'whole',i);
        // The blank reverse of the cover faces the first story page.
        if(i===0&&hasCover)addSheet();
      }
    });
    if(!sheets.length)addSheet();
    if(sheets.length===1)addSheet();
    const ratio=Number(project.ratio)||.75;
    const minimumPageWidth=450;
    function syncReaderSizing(){
      // Decide between a full-size facing spread or a full-size single page.
      // A two-page book is only useful if BOTH pages have enough room.
      const availableWidth=Math.max(1,root.clientWidth-42);
      const availableHeight=Math.max(1,main.clientHeight-10);
      const facingWidth=Math.min(availableWidth,availableHeight*ratio*2);
      root.classList.toggle('seq-reader-one-page',facingWidth<minimumPageWidth*2);
    }
    syncReaderSizing();
    const pageFlip=new window.St.PageFlip(book,{
      width:Math.round(900*ratio),
      height:900,
      size:'stretch',
      minWidth:minimumPageWidth,
      maxWidth:1000,
      minHeight:230,
      maxHeight:1400,
      usePortrait:true,
      showCover:hasCover,
      drawShadow:true,
      maxShadowOpacity:.52,
      flippingTime:970,
      mobileScrollSupport:true,
      swipeDistance:35,
      showPageCorners:true,
      useMouseEvents:true,
      disableFlipByClick:false,
      autoSize:false
    });
    pageFlip.loadFromHTML(sheets);
    // Live video layer. StPageFlip composites/transforms HTML page surfaces for
    // realistic curl geometry, and some browsers rasterize <video> during that
    // transformation. Render a fresh, separately composited video exactly over
    // each OPEN page. Hide it while the sheet is physically being turned.
    const liveLayer=document.createElement('div');
    liveLayer.className='seq-live-video-layer';
    liveLayer.setAttribute('aria-hidden','true');
    root.appendChild(liveLayer);
    let turning=false,layerGeneration=0,overlayFrame=null;

    function pauseAll(reset){
      root.querySelectorAll('video').forEach(video=>{
        try{video.pause();if(reset&&video.readyState>0)video.currentTime=0;}catch{}
      });
    }
    function visibleIndices(){
      const i=pageFlip.getCurrentPageIndex();
      if(pageFlip.getOrientation()==='portrait'||(hasCover&&i===0)||
         (hasCover&&i===sheets.length-1))return [i];
      return [i,i+1].filter(index=>index<sheets.length);
    }
    function clearVideoLayer(){
      layerGeneration++;
      if(overlayFrame!==null){cancelAnimationFrame(overlayFrame);overlayFrame=null;}
      liveLayer.querySelectorAll('video').forEach(video=>{try{video.pause();}catch{}});
      liveLayer.replaceChildren();
    }
    function animatedPageContent(index){
      // Never clone a transformed StPageFlip <video>: Safari and Chrome can
      // present only its frozen first frame. Instantiate independent video
      // elements directly from the immutable project media and blob URLs.
      const logicalIndex=logical[index];
      const page=originalPages[logicalIndex];
      if(!page)return null;
      const part=sheets[index]?.querySelector('.seq-halfclip')?.classList.contains('right')
        ?'right':sheets[index]?.querySelector('.seq-halfclip')?'left':'whole';
      const art=document.createElement('div');
      art.className='seq-art';
      art.style.background='transparent';
      let count=0;
      const addVideo=(id,container,fit)=>{
        const media=project.media?.[id],src=media&&urls[media.id];
        if(!media||media.type!=='video'||!src)return;
        const video=document.createElement('video');
        video.className='seq-media';
        video.src=src;video.muted=true;video.defaultMuted=true;
        video.loop=true;video.playsInline=true;video.autoplay=true;
        video.preload='auto';video.controls=false;
        video.setAttribute('playsinline','');video.setAttribute('webkit-playsinline','');
        video.style.objectFit=fit||'contain';
        container.appendChild(video);count++;
      };
      if(page.mode==='panels'){
        for(const panel of(page.panels||[])){
          if(project.media?.[panel.mediaId]?.type!=='video')continue;
          const holder=document.createElement('div');
          holder.className='seq-art-panel';
          Object.assign(holder.style,{
            left:panel.x+'%',top:panel.y+'%',width:panel.w+'%',height:panel.h+'%',
            background:'transparent',border:'0'
          });
          addVideo(panel.mediaId,holder,panel.fit||'cover');
          art.appendChild(holder);
        }
      }else addVideo(page.mediaId,art,'contain');
      if(!count)return null;
      if(part==='whole')return art;
      const clip=document.createElement('div');
      clip.className='seq-halfclip '+part;clip.appendChild(art);
      return clip;
    }
    function sheetPosition(index){
      // Geometry is measured from StPageFlip itself, rather than from
      // .stf__item elements (which are frequently display:none or cloned
      // while the engine prepares a turn).
      const bounds=pageFlip.getBoundsRect();
      const layerBox=root.getBoundingClientRect();
      const stageBox=(book.querySelector('.stf__block')||book).getBoundingClientRect();
      if(!bounds||!bounds.pageWidth||!bounds.height)return null;
      const first=pageFlip.getCurrentPageIndex();
      const orientation=pageFlip.getOrientation();
      let right=orientation==='portrait';
      if(orientation!=='portrait'){
        right=hasCover&&first===0
          ?true
          :hasCover&&index===sheets.length-1
            ?false
            :index!==first;
      }
      return{
        left:stageBox.left-layerBox.left+bounds.left+(right?bounds.pageWidth:0),
        top:stageBox.top-layerBox.top+bounds.top,
        width:bounds.pageWidth,height:bounds.height
      };
    }
    function readerVideoIssue(video,container,error){
      if(!container.isConnected||disposed)return;
      let issue=container.querySelector(':scope > .seq-reader-video-issue');
      if(!issue){
        issue=document.createElement('div');
        issue.className='seq-reader-video-issue';
        const label=document.createElement('span');issue.appendChild(label);
        const retry=document.createElement('button');
        retry.type='button';retry.textContent='▶ Reproducir video';
        retry.onclick=()=>{
          retry.disabled=true;
          video.muted=true;
          Promise.resolve(video.play()).then(()=>{
            issue.remove();
          }).catch(err=>{
            retry.disabled=false;
            label.textContent=err?.name==='NotAllowedError'
              ?'Safari bloqueó la reproducción automática.'
              :'Este video no puede reproducirse en el dispositivo. Se recomienda MP4 con códec H.264.';
          });
        };
        issue.appendChild(retry);
        container.appendChild(issue);
      }
      const code=video.error?.code;
      issue.querySelector('span').textContent=code===3||code===4||error?.name==='NotSupportedError'
        ?'MP4 incompatible o error de decodificación en este dispositivo. Exporta con H.264 (AVC).'
        :error?.name==='NotAllowedError'
          ?'Safari bloqueó la reproducción automática. Toca Reproducir.'
          :'Este video no se ha podido reproducir. Toca Reproducir o comprueba su formato.';
    }
    function drawVideoLayer(generation){
      if(disposed||turning||generation!==layerGeneration||!root.isConnected)return;
      const bySource=new Map();
      for(const index of visibleIndices()){
        const content=animatedPageContent(index);
        if(!content)continue;
        const rect=sheetPosition(index);
        if(!rect||rect.width<10||rect.height<10)continue;
        const holder=document.createElement('div');
        holder.className='seq-live-video-page';
        Object.assign(holder.style,{
          left:rect.left+'px',top:rect.top+'px',
          width:rect.width+'px',height:rect.height+'px'
        });
        holder.appendChild(content);
        liveLayer.appendChild(holder);
        for(const video of holder.querySelectorAll('video')){
          let hasPlayed=false;
          video.addEventListener('playing',()=>{
            hasPlayed=true;
            holder.querySelector(':scope > .seq-reader-video-issue')?.remove();
          });
          video.addEventListener('error',()=>{
            if(!disposed&&!turning&&generation===layerGeneration)
              readerVideoIssue(video,holder);
          });
          video.addEventListener('loadeddata',()=>{
            if(!disposed&&!turning&&generation===layerGeneration)
              Promise.resolve(video.play()).catch(error=>readerVideoIssue(video,holder,error));
          },{once:true});
          Promise.resolve(video.play()).catch(error=>{
            if(!disposed&&!turning&&generation===layerGeneration)readerVideoIssue(video,holder,error);
          });
          setTimeout(()=>{
            if(!disposed&&!turning&&generation===layerGeneration&&holder.isConnected&&!hasPlayed)
              readerVideoIssue(video,holder);
          },5000);
          if(!bySource.has(video.src))bySource.set(video.src,[]);
          bySource.get(video.src).push(video);
        }
      }
      // A single video on a double-spread page appears in both halves.
      // Keep those live copies on the same playback clock.
      for(const group of bySource.values()){
        if(group.length<2)continue;
        const master=group[0];
        master.addEventListener('timeupdate',()=>{
          if(turning||generation!==layerGeneration)return;
          for(const follower of group.slice(1)){
            if(Math.abs(follower.currentTime-master.currentTime)>.12){
              try{follower.currentTime=master.currentTime;}catch{}
            }
          }
        });
      }
    }
    function scheduleVideoLayer(){
      clearVideoLayer();
      if(disposed||turning||document.hidden)return;
      const generation=layerGeneration;
      // Let the flip engine settle positions before measuring the sheet boxes.
      overlayFrame=requestAnimationFrame(()=>{
        overlayFrame=requestAnimationFrame(()=>{
          overlayFrame=null;
          drawVideoLayer(generation);
        });
      });
    }
    function refresh(playVideos=true){
      if(disposed)return;
      const visible=visibleIndices();
      const actual=visible.map(i=>logical[i]).filter(i=>i>=0);
      const current=actual.length?Math.max(...actual)+1:
        Math.max(1,Math.min(originalPages.length,logical[visible[0]]+1));
      counter.textContent=current+' / '+originalPages.length;
      const index=pageFlip.getCurrentPageIndex();
      prev.disabled=index<=0;
      next.disabled=index>=sheets.length-(pageFlip.getOrientation()==='portrait'?1:2);
      if(playVideos)scheduleVideoLayer();
    }

    pageFlip.on('flip',()=>refresh(false));
    pageFlip.on('changeOrientation',()=>{if(!turning)refresh(true);});
    pageFlip.on('changeState',event=>{
      if(event.data==='flipping'||event.data==='user_fold'){
        turning=true;
        pauseAll(false);
        clearVideoLayer();
      }
      if(event.data==='read'){
        turning=false;
        refresh(true);
      }
    });
    pageFlip.on('init',()=>refresh(true));
    const onResize=()=>{
      if(turning)return;
      if(!root.classList.contains('seq-recording'))syncReaderSizing();
      pageFlip.update();
      scheduleVideoLayer();
    };
    const onVisibility=()=>{
      if(document.hidden){pauseAll(false);clearVideoLayer();}
      else if(!turning)refresh(true);
    };
    window.addEventListener('resize',onResize);
    document.addEventListener('visibilitychange',onVisibility);

    // An infinite slideshow for classroom exhibitions; it only changes the
    // reader's page position. Exported video files remain finite recordings.
    let autoPlaying=false,autoPaused=false,autoToken=0,autoTask=null,completedLoops=0;
    const autoplayStatus=document.createElement('span');
    autoplayStatus.className='seq-autoplay-status';
    autoplayStatus.setAttribute('aria-live','off');
    autoplayControls.appendChild(autoplayStatus);
    function updateAutoControls(){
      autoplayButton.textContent=autoPlaying?'⏸ Pausar':autoPaused?'▶ Continuar':'▶ Reproducir en loop';
      autoplayButton.setAttribute('aria-label',autoPlaying?'Pausar recorrido automático':autoPaused?'Continuar recorrido automático':'Iniciar recorrido automático infinito');
      autoplayStop.hidden=!autoPlaying&&!autoPaused;
      autoplaySeconds.disabled=autoPlaying;
      autoplayStatus.textContent=autoPlaying||autoPaused
        ?'↻ '+(completedLoops+1)+'.ª vuelta'
        :'';
    }
    function pauseAutoplay(){
      if(!autoPlaying)return;
      autoPlaying=false;autoPaused=true;autoToken++;updateAutoControls();
    }
    function stopAutoplay(reset=true){
      const wasActive=autoPlaying||autoPaused;
      autoPlaying=false;autoPaused=false;autoToken++;
      completedLoops=0;
      root.classList.remove('seq-loop-rewind');
      updateAutoControls();
      if(reset&&wasActive&&!disposed&&!exporting){
        // Wait until a page in motion settles; don't interrupt the curl.
        if(pageFlip.getState()==='read'){
          pageFlip.turnToPage(0);turning=false;refresh(true);
        }else{
          const token=autoToken,deadline=Date.now()+6000;
          const retry=()=>{
            if(disposed||token!==autoToken||exporting)return;
            if(pageFlip.getState()==='read'){
              pageFlip.turnToPage(0);turning=false;refresh(true);
            }else if(Date.now()<deadline)setTimeout(retry,100);
          };
          setTimeout(retry,100);
        }
      }
    }
    async function autoWait(ms,token){
      // Cancellation is checked frequently, so pause and close respond fast.
      for(let remaining=ms;remaining>0;remaining-=100){
        if(disposed||!autoPlaying||token!==autoToken||exporting)return false;
        await new Promise(resolve=>setTimeout(resolve,Math.min(remaining,100)));
      }
      return !disposed&&autoPlaying&&token===autoToken&&!exporting;
    }
    function actualSpreadStarts(collection){
      // Using the library's current orientation is essential: a desktop
      // opening contains two pages, while iPad portrait contains just one.
      const starts=[];
      for(let physicalIndex=0;physicalIndex<sheets.length;physicalIndex++){
        const spread=collection.getSpreadIndexByPage(physicalIndex);
        if(Number.isInteger(spread)&&starts[spread]===undefined)
          starts[spread]=physicalIndex;
      }
      return starts.filter(index=>Number.isInteger(index));
    }
    async function rewindToCover(token){
      root.classList.add('seq-loop-rewind');
      if(!await autoWait(220,token))return false;
      pauseAll(true);
      clearVideoLayer();
      const collection=pageFlip.getPageCollection();
      // The cover reset is immediate and does not perform a backwards flip.
      // This deliberately avoids forcing dozens of reverse turns.
      pageFlip.turnToPage(0);
      if(collection.getCurrentSpreadIndex()!==0)collection.show(0);
      turning=false;
      refresh(true);
      if(!await autoWait(260,token))return false;
      root.classList.remove('seq-loop-rewind');
      completedLoops++;
      updateAutoControls();
      return true;
    }
    async function autoLoop(token){
      const collection=pageFlip.getPageCollection();
      try{
        while(autoPlaying&&token===autoToken&&!disposed&&!exporting){
          // Recompute the spread map every iteration, since rotating an
          // iPad changes landscape double pages into portrait single pages.
          const starts=actualSpreadStarts(collection);
          if(!starts.length)throw Error('No hay páginas que reproducir.');
          const lastSpread=starts.length-1;
          let current=collection.getCurrentSpreadIndex();
          if(!Number.isInteger(current)||current<0||current>lastSpread){
            pageFlip.turnToPage(starts[0]);
            current=collection.getCurrentSpreadIndex();
            turning=false;refresh(true);
          }
          const dwell=Math.max(2,Math.min(60,Number(autoplaySeconds.value)||5))*1000;
          if(!await autoWait(dwell,token))break;
          if(current>=lastSpread){
            if(!await rewindToCover(token))break;
            continue;
          }
          const target=current+1;
          if(pageFlip.getState()!=='read'){
            const idleDeadline=Date.now()+3800;
            while(pageFlip.getState()!=='read'&&Date.now()<idleDeadline){
              if(!await autoWait(80,token))return;
            }
          }
          if(!autoPlaying||token!==autoToken||disposed)return;
          // A slow or interrupted curl must never permanently kill the loop.
          // Reset the engine to the expected opening if it cannot finish.
          if(pageFlip.getState()!=='read'){
            pageFlip.turnToPage(starts[target]);
            turning=false;refresh(true);
            continue;
          }
          pageFlip.flipNext('bottom');
          const deadline=Date.now()+5000;
          let advanced=false;
          while(Date.now()<deadline){
            if(!await autoWait(80,token))return;
            const currentSpread=collection.getCurrentSpreadIndex();
            if(currentSpread===target&&pageFlip.getState()==='read'){
              advanced=true;
              break;
            }
            if(currentSpread>target)break;
          }
          if(!advanced){
            // Fallback: a missed animation becomes a direct page change,
            // not a broken playback session. Every opening still gets
            // its full display time in the next iteration.
            pageFlip.turnToPage(starts[target]);
            if(collection.getCurrentSpreadIndex()!==target)collection.show(starts[target]);
            turning=false;
          }
          refresh(true);
        }
      }catch(error){
        console.error('[Sequential Lab] Loop reader:',error);
        const msg=document.createElement('div');
        msg.className='seq-autoplay-warning';
        msg.textContent='Se interrumpió el recorrido: '+(error?.message||error);
        root.appendChild(msg);
        setTimeout(()=>msg.remove(),5000);
        stopAutoplay(false);
      }finally{
        root.classList.remove('seq-loop-rewind');
      }
    }
    autoplayButton.addEventListener('click',()=>{
      if(exporting)return;
      if(autoPlaying){pauseAutoplay();return;}
      autoPlaying=true;autoPaused=false;autoToken++;
      updateAutoControls();
      autoTask=autoLoop(autoToken);
    });
    autoplayStop.addEventListener('click',()=>stopAutoplay(true));
    updateAutoControls();

    // Automated screen capture of this reader tab. This works in Chromium
    // desktop browsers with getDisplayMedia + MediaRecorder. Neither page
    // content nor videos are uploaded to any server.
    const exportDialog=document.createElement('div');
    exportDialog.className='seq-video-export-dialog';
    exportDialog.hidden=true;
    exportDialog.innerHTML='<section class="seq-video-export-panel" role="dialog" aria-modal="true" aria-label="Exportar recorrido en video">'+
      '<h2>Exportar recorrido en video</h2>'+
      '<p>La aplicación pasará las hojas automáticamente y grabará el cómic. En Chrome, selecciona <strong>Esta pestaña</strong> cuando aparezca el permiso para compartir pantalla.</p>'+
      '<label>Segundos en pantalla <input data-video-seconds type="number" min="2" max="60" value="5" step="1"></label>'+
      '<label>Tipo de lectura <select data-video-reading><option value="single">Página por página (recomendado)</option><option value="spread">Libro abierto (dos páginas por apertura)</option></select></label>'+
      '<label>Duración del paso de hoja <input data-video-turn type="number" min=".5" max="2" step=".1" value="1"></label>'+
      '<label>Animación MP4 <select data-video-animation><option value="loop">Repetir durante el tiempo establecido</option><option value="complete">Reproducir el video completo una vez</option></select></label>'+
      '<label>Archivo de salida <select data-video-format><option value="webm">WebM (recomendado)</option><option value="mp4">MP4 (solo si tu navegador lo admite)</option></select></label>'+
      '<p class="seq-video-export-help">En Página por página se muestra cada hoja una vez. En Libro abierto se muestra una apertura completa: una vuelta de hoja cambia las dos páginas visibles, como en un cómic impreso. La resolución depende de la pestaña capturada. El lector oculta sus controles durante la grabación. Presiona Esc para detenerla.</p>'+
      '<p data-video-export-error role="alert" class="seq-video-export-error" hidden></p>'+
      '<div class="seq-video-export-actions"><button type="button" data-video-cancel>Cancelar</button><button type="button" data-video-start>Comenzar grabación</button></div>'+
      '</section>';
    root.appendChild(exportDialog);
    const exportField=key=>exportDialog.querySelector('[data-video-'+key+']');
    const exportError=exportDialog.querySelector('[data-video-export-error]');
    let exporting=false,captureStopped=false,captureStream=null,mediaRecorder=null;
    let bookWidthBeforeCapture=null,bookHeightBeforeCapture=null,pageBeforeCapture=null;
    let playbackJob=null;
    let videoAbort=false;

    const mimeFor=format=>{
      const choices=format==='mp4'
        ?['video/mp4;codecs=avc1.42E01E','video/mp4']
        :['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
      return choices.find(type=>window.MediaRecorder?.isTypeSupported(type))||null;
    };
    function displayExportError(message){
      exportDialog.hidden=false;exportError.hidden=false;exportError.textContent=message;
    }
    function stopVideoExport(){
      videoAbort=true;
      if(mediaRecorder?.state==='recording')mediaRecorder.stop();
      else if(captureStream)captureStream.getTracks().forEach(track=>track.stop());
    }
    function restoreFromCapture(){
      exporting=false;captureStopped=true;videoAbort=true;
      root.classList.remove('seq-recording');
      captureStream?.getTracks().forEach(track=>track.stop());
      captureStream=null;mediaRecorder=null;playbackJob=null;
      pageFlip.getSettings().flippingTime=970;
      if(!disposed&&bookWidthBeforeCapture!==null){
        book.style.width=bookWidthBeforeCapture;
        book.style.height=bookHeightBeforeCapture;
        syncReaderSizing();
        pageFlip.update();
        if(pageBeforeCapture!==null)pageFlip.turnToPage(pageBeforeCapture);
        turning=false;refresh(true);
      }
      bookWidthBeforeCapture=null;bookHeightBeforeCapture=null;pageBeforeCapture=null;
    }
    function applyRecordingLayout(readingMode){
      bookWidthBeforeCapture=book.style.width;
      bookHeightBeforeCapture=book.style.height;
      pageBeforeCapture=pageFlip.getCurrentPageIndex();
      if(readingMode==='single'){
        // Single-page recordings can now use almost the entire available
        // reading height, rather than being artificially capped at 440px.
        root.classList.add('seq-reader-one-page');
        book.style.width='min(860px, calc(var(--seq-reader-available-height) * var(--page-ratio)), calc(100vw - var(--seq-reader-side-gap)))';
        book.style.height='min(var(--seq-reader-available-height), calc(860px / var(--page-ratio)), calc((100vw - var(--seq-reader-side-gap)) / var(--page-ratio)))';
      }
      pageFlip.update();
      if(readingMode==='single'&&pageFlip.getOrientation()!=='portrait'){
        throw Error('No se pudo activar la lectura individual. Prueba con una ventana más estrecha.');
      }
      pageFlip.turnToPage(0);
      turning=false;
      refresh(true);
    }
    async function waitSeconds(ms){
      let remaining=ms;
      while(remaining>0&&!videoAbort&&!disposed){
        const step=Math.min(150,remaining);
        await new Promise(resolve=>setTimeout(resolve,step));
        remaining-=step;
      }
    }
    async function waitForReadyVideo(){
      const playing=[...liveLayer.querySelectorAll('video')];
      if(!playing.length)return 0;
      await Promise.all(playing.map(video=>new Promise(resolve=>{
        if(video.readyState>=1){resolve();return;}
        const timer=setTimeout(resolve,1800);
        video.addEventListener('loadedmetadata',()=>{clearTimeout(timer);resolve();},{once:true});
      })));
      const durations=playing.map(v=>Number.isFinite(v.duration)?v.duration:0);
      return Math.min(180,Math.max(0,...durations));
    }
    async function playTour(config){
      // Visit each actual StPageFlip spread exactly once. Its index changes
      // by TWO physical page IDs in landscape, but only ONE in portrait.
      // Using currentSpreadIndex avoids confusing those normal page-ID jumps
      // with a skipped sheet, and avoids issuing another flip mid-animation.
      const collection=pageFlip.getPageCollection();
      const spreadStarts=[];
      for(let pageIndex=0;pageIndex<sheets.length;pageIndex++){
        const spread=collection.getSpreadIndexByPage(pageIndex);
        if(spread!==null&&spreadStarts[spread]===undefined)
          spreadStarts[spread]=pageIndex;
      }
      if(!spreadStarts.length)throw Error('Este cómic no tiene páginas para grabar.');
      pageFlip.turnToPage(spreadStarts[0]);
      turning=false;refresh(true);
      await waitSeconds(400);
      for(let opening=0;opening<spreadStarts.length&&!videoAbort&&!disposed;opening++){
        if(collection.getCurrentSpreadIndex()!==opening){
          // Prevent missing a visible opening even if the library/viewport
          // changed during the screen-share permission dialog.
          pageFlip.turnToPage(spreadStarts[opening]);
          turning=false;refresh(true);
          await waitSeconds(280);
        }
        const fullDuration=config.animation==='complete'?await waitForReadyVideo():0;
        await waitSeconds(Math.max(config.seconds,fullDuration)*1000);
        if(videoAbort||disposed||opening===spreadStarts.length-1)break;

        const previous=collection.getCurrentSpreadIndex();
        const expected=opening+1;
        pageFlip.flipNext('bottom');

        // A flip is complete only when the engine confirms BOTH the new
        // opening and the idle ('read') state. Never use a fixed delay to
        // start another turn; browser frame rates and paper curvature vary.
        const deadline=Date.now()+Math.max(5500,config.turnMs*4+900);
        let arrived=false;
        while(!videoAbort&&!disposed&&Date.now()<deadline){
          await waitSeconds(75);
          const actual=collection.getCurrentSpreadIndex();
          if(actual===expected&&pageFlip.getState()==='read'){
            arrived=true;break;
          }
          if(actual>expected){
            // Defensive guard: restore the intended opening and hold it
            // for its entire configured duration on the next iteration.
            pageFlip.turnToPage(spreadStarts[expected]);
            turning=false;refresh(true);
            arrived=true;break;
          }
        }
        if(!arrived&&!videoAbort&&!disposed){
          throw Error('El paso de hoja '+(previous+1)+' → '+(expected+1)+' no terminó. Se detuvo el recorrido para evitar saltarse páginas.');
        }
        await waitSeconds(230);
      }
    }
    function startVideoExport(){
      if(exporting)return;
      exportError.hidden=true;exportError.textContent='';
      if(!navigator.mediaDevices?.getDisplayMedia||!window.MediaRecorder){
        displayExportError('Este navegador no permite grabar la pestaña. Prueba con Chrome en una computadora.');
        return;
      }
      const seconds=Math.min(60,Math.max(2,Number(exportField('seconds').value)||5));
      const turnMs=1000*Math.min(2,Math.max(.5,Number(exportField('turn').value)||1));
      const animation=exportField('animation').value;
      const reading=exportField('reading').value;
      const format=exportField('format').value;
      const mime=mimeFor(format);
      if(!mime){
        displayExportError(format==='mp4'?'Tu navegador no permite grabar MP4 directamente. Elige WebM.':'Tu navegador no admite grabación WebM.');
        return;
      }
      // Call getDisplayMedia synchronously in the button click handler,
      // before any await, to preserve transient user activation.
      const permission=navigator.mediaDevices.getDisplayMedia({
        video:{frameRate:30},audio:false,preferCurrentTab:true
      });
      exportDialog.hidden=true;
      exporting=true;captureStopped=false;videoAbort=false;
      playbackJob=(async()=>{
        try{
          const stream=await permission;
          if(disposed||videoAbort){stream.getTracks().forEach(t=>t.stop());return;}
          captureStream=stream;
          pageFlip.getSettings().flippingTime=turnMs;
          applyRecordingLayout(reading);
          await waitSeconds(450);
          if(videoAbort)return;
          const chunks=[];
          const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8500000});
          mediaRecorder=recorder;
          recorder.addEventListener('dataavailable',event=>{if(event.data.size)chunks.push(event.data);});
          const result=new Promise(resolve=>recorder.addEventListener('stop',resolve,{once:true}));
          stream.getVideoTracks()[0]?.addEventListener('ended',()=>stopVideoExport(),{once:true});
          root.classList.add('seq-recording');
          recorder.start(500);
          await playTour({seconds,turnMs,animation,reading});
          stopVideoExport();
          await result;
          const blob=new Blob(chunks,{type:recorder.mimeType||mime});
          if(blob.size>0){
            const href=URL.createObjectURL(blob);
            const link=document.createElement('a');
            link.href=href;
            link.download=(project.title||'mi-comic').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'-recorrido.'+(mime.startsWith('video/mp4')?'mp4':'webm');
            document.body.appendChild(link);link.click();link.remove();
            setTimeout(()=>URL.revokeObjectURL(href),30000);
          }
        }catch(error){
          if(!disposed)displayExportError(error?.name==='NotAllowedError'
            ?'Se canceló el permiso de grabación. Para exportar selecciona Esta pestaña.'
            :'No se pudo grabar el video: '+(error?.message||error));
        }finally{
          restoreFromCapture();
        }
      })();
    }
    videoExportButton.addEventListener('click',()=>{
      if(exporting)return;
      if(autoPlaying||autoPaused)stopAutoplay(false);
      exportError.hidden=true;exportDialog.hidden=false;
    });
    exportDialog.querySelector('[data-video-cancel]').addEventListener('click',()=>{exportDialog.hidden=true;});
    exportDialog.querySelector('[data-video-start]').addEventListener('click',startVideoExport);
    exportDialog.addEventListener('click',event=>{
      if(event.target===exportDialog&&!exporting)exportDialog.hidden=true;
    });

    function move(delta){
      if(disposed||exporting)return;
      if(autoPlaying)pauseAutoplay();
      if(delta>0)pageFlip.flipNext('bottom');
      else pageFlip.flipPrev('bottom');
    }
    prev.addEventListener('click',()=>move(-1));
    next.addEventListener('click',()=>move(1));
    const onKey=event=>{
      if(!root.isConnected||disposed)return;
      if(event.key==='Escape'&&exporting){event.preventDefault();event.stopPropagation();stopVideoExport();return;}
      if(event.key==='Escape'&&!exportDialog.hidden){event.preventDefault();event.stopPropagation();exportDialog.hidden=true;return;}
      if(exporting&&(event.key==='ArrowRight'||event.key==='ArrowLeft')){event.preventDefault();return;}
      if(event.key==='ArrowRight'){event.preventDefault();move(project.direction==='rtl'?-1:1);}
      if(event.key==='ArrowLeft'){event.preventDefault();move(project.direction==='rtl'?1:-1);}
    };
    document.addEventListener('keydown',onKey);
    fs.addEventListener('click',async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen();}
      catch{fs.textContent='Pantalla completa no disponible';}
    });
    refresh();
    return{
      destroy(){
        if(disposed)return;
        stopAutoplay(false);stopVideoExport();disposed=true;pauseAll(true);clearVideoLayer();
        window.removeEventListener('resize',onResize);
        document.removeEventListener('visibilitychange',onVisibility);
        document.removeEventListener('keydown',onKey);
        pageFlip.destroy();root.replaceChildren();
      },
      next:()=>move(1),prev:()=>move(-1)
    };
  }

  window.SequentialReader={mount:createReader};
  document.addEventListener('DOMContentLoaded',()=>{
    const root=document.getElementById('standalone-reader');
    if(root&&window.SEQUENTIAL_COMIC&&window.SEQUENTIAL_MEDIA_URLS)
      createReader(root,window.SEQUENTIAL_COMIC,window.SEQUENTIAL_MEDIA_URLS);
  });
})();
