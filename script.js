'use strict';
document.getElementById('year').textContent=new Date().getFullYear();
const img=document.getElementById('portrait'),canvas=document.getElementById('wind');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function start(){
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true});
 if(!gl)return;
 try{
 const vs=`
  attribute vec2 p;
  attribute float hair;
  varying vec2 uv;
  uniform float time;
  uniform vec2 wind;

  void main() {
    uv = p;
    vec2 position = p;
    float bend = smoothstep(.04, .75, p.y);
    float wave = sin(time * 2.7 - p.y * 8. + p.x * 5.);
    float flutter = sin(time * 4.1 - p.y * 17.);
    float breeze = sin(time * 1.45 - p.y * 5. + p.x * 1.2);
    float animated = step(0., time);
    float lift = abs(wind.x);

    position.x += animated * hair * bend *
      (wind.x * .085 + breeze * .029 + wave * (.010 + .008 * lift) + flutter * .004);
    position.y += animated * hair * bend *
      (wind.y * .027 - lift * .014 + breeze * .007 + wave * .003);
    gl_Position = vec4((position.x - .5) * 1.75, (.5 - position.y) * 1.75, 0., 1.);
  }`;
 const fs=`
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
  varying vec2 uv;
  uniform sampler2D tex;
  uniform vec2 resolution;

  vec4 portraitAt(vec2 position) {
    vec4 pixel = texture2D(tex, position);
    // Ignore residual matte colour below two percent opacity.
    return pixel * smoothstep(1.0 / 255.0, 5.0 / 255.0, pixel.a);
  }

  float copperWeight(vec4 pixel) {
    vec3 rgb = pixel.rgb / max(pixel.a, .001);
    return smoothstep(1.35, 1.8, rgb.g / (rgb.b + .004)) *
      smoothstep(1.18, 1.45, rgb.r / (rgb.g + .004));
  }

  void main() {
    vec2 fixedUv = vec2(
      (gl_FragCoord.x / resolution.x - .5) / .875 + .5,
      (.5 - gl_FragCoord.y / resolution.y) / .875 + .5
    );
    vec4 original = portraitAt(clamp(fixedUv, 0.0, 1.0));
    vec4 moving = portraitAt(uv);
    moving *= copperWeight(moving);
    vec4 composite = moving + original * (1.0 - moving.a);

    float face = 1.0 - smoothstep(.18, .22, abs(fixedUv.x - .5));
    face *= step(.08, fixedUv.y) * (1.0 - step(.75, fixedUv.y));
    float keep = max(1.0 - copperWeight(original), face) * original.a;
    gl_FragColor = mix(composite, original, keep);
  }`;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('WebGL link');gl.useProgram(prog);
 // Smooth spatial deformation; the fragment pass pins skin and clothing.
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 function hairWeight(x,y){
  const side=smooth(.14,.28,Math.abs(x-.5));
  const roots=smooth(.04,.3,y), tips=1-smooth(.79,.94,y);
  return side*roots*tips;
 }
 const points=[],n=150,weights=[];for(let y=0;y<=n;y++){weights[y]=[];for(let x=0;x<=n;x++)weights[y][x]=hairWeight(x/n,y/n);}
 function vertex(x,y){points.push(x/n,y/n,weights[y][x]);}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){vertex(x,y);vertex(x+1,y);vertex(x,y+1);vertex(x,y+1);vertex(x+1,y);vertex(x+1,y+1);}
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);const attr=gl.getAttribLocation(prog,'p'),ha=gl.getAttribLocation(prog,'hair');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,12,0);gl.enableVertexAttribArray(ha);gl.vertexAttribPointer(ha,1,gl.FLOAT,false,12,8);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 // Upload premultiplied texels so texture filtering cannot pull colour from transparent pixels.
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
 gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
 const tu=gl.getUniformLocation(prog,'time'),wu=gl.getUniformLocation(prog,'wind'),ru=gl.getUniformLocation(prog,'resolution');let time=0,last=0,wx=0,wy=0,tx=0,ty=0,visible=true,frame=0,running=false;
 function draw(now){running=false;if(!visible||document.hidden)return;const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}const dt=Math.min((now-last)/1000,.04);last=now;if(reduced.matches){wx=wy=0;}else{time+=dt;const easing=1-Math.exp(-dt*4);wx+=(tx-wx)*easing;wy+=(ty-wy)*easing;}gl.uniform2f(ru,w,h);gl.uniform1f(tu,reduced.matches ? -1 : time);gl.uniform2f(wu,wx,wy);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,points.length/3);canvas.style.opacity='1';img.style.opacity='0';if(!reduced.matches){running=true;frame=requestAnimationFrame(draw);}}
 function resume(){if(!running){running=true;frame=requestAnimationFrame(draw);}}
 const hero = canvas.closest('.hero');
 const resetWind = () => { tx = 0; ty = 0; };

 hero.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return;
  const portrait = canvas.getBoundingClientRect();
  const x = (event.clientX - portrait.left) / portrait.width;
  const y = (event.clientY - portrait.top) / portrait.height;

  if (x < .06 || x > .94 || y < .06 || y > .93) {
   resetWind();
   return;
  }

  tx = (x - .5) * 2;
  ty = (y - .45) * 2;
 }, { passive: true });

 hero.addEventListener('pointerleave', resetWind);
 reduced.addEventListener('change',resume);window.addEventListener('resize',resume);document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume();});new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)resume();}).observe(canvas);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);canvas.style.opacity='0';img.style.opacity='1';});resume();
 }catch(e){canvas.style.opacity='0';img.style.opacity='1';console.warn('Static portrait fallback',e);}
}
if(img.complete&&img.naturalWidth)start();else img.addEventListener('load',start,{once:true});

// The static site supports Web3Forms and a Telegram draft.
const menuToggle=document.querySelector('.menu-toggle'),menu=document.getElementById('main-nav');
if(menuToggle&&menu){const closeMenu=()=>{menuToggle.setAttribute('aria-expanded','false');menuToggle.setAttribute('aria-label','Відкрити меню');menu.classList.remove('open');};menuToggle.addEventListener('click',()=>{const open=menuToggle.getAttribute('aria-expanded')!=='true';menuToggle.setAttribute('aria-expanded',String(open));menuToggle.setAttribute('aria-label',open?'Закрити меню':'Відкрити меню');menu.classList.toggle('open',open);});menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();menuToggle.focus();}});}

const videoTrigger = document.querySelector('[data-intro-video]');
const videoDialog = document.getElementById('intro-video-dialog');

if (videoTrigger && videoDialog && typeof videoDialog.showModal === 'function') {
  const closeButton = videoDialog.querySelector('.intro-video-close');
  const player = videoDialog.querySelector('.intro-video-player');
  videoTrigger.setAttribute('aria-haspopup', 'dialog');

  videoTrigger.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();

    const iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube-nocookie.com/embed/7io7pN1vTsg?autoplay=1';
    iframe.title = document.getElementById('intro-video-title').textContent;
    iframe.allow = 'autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;

    videoDialog.showModal();
    player.replaceChildren(iframe);
  });

  closeButton.addEventListener('click', () => videoDialog.close());
  videoDialog.addEventListener('click', event => {
    if (event.target === videoDialog) videoDialog.close();
  });
  videoDialog.addEventListener('close', () => {
    player.replaceChildren();
    videoTrigger.focus({ preventScroll: true });
  });
}

const bookingForm = document.getElementById('booking-form');
const bookingResult = document.getElementById('booking-result');

if (bookingForm) {
  let draft = '';
  const web3FormsKey = bookingForm.dataset.web3formsKey.trim();
  const concessionCheck = document.getElementById('concession-check');
  const submitButton = bookingForm.querySelector('button[type="submit"]');
  const errorMessage = document.getElementById('booking-error');
  const emailSuccess = document.getElementById('booking-sent');

  if (web3FormsKey) {
    submitButton.textContent = 'Надіслати заявку';
    document.getElementById('booking-note').textContent =
      'Відповідь надійде за контактом, який ти залишиш.';
  }

  concessionCheck.addEventListener('change', () => {
    document.getElementById('concession-hint').hidden = !concessionCheck.checked;
  });

  bookingForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;
    const data = new FormData(bookingForm);
    const name = String(data.get('name') || '').trim();
    const contact = String(data.get('contact') || '').trim();

    if (!name || !contact) {
      const field = bookingForm.elements[!name ? 'name' : 'contact'];
      field.setCustomValidity('Будь ласка, заповни це поле.');
      field.reportValidity();
      field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
      return;
    }

    const time = data.get('time');
    const comment = String(data.get('request') || '').trim();
    const wantsConcession = data.has('concession');

    if (web3FormsKey) {
      errorMessage.hidden = true;
      submitButton.disabled = true;
      submitButton.textContent = 'Надсилаю…';
      bookingForm.setAttribute('aria-busy', 'true');

      const payload = {
        access_key: web3FormsKey,
        subject: 'Нова заявка на знайомство — Gontarenko',
        from_name: 'Сайт Марії Гонтаренко',
        name,
        'Контакт': contact,
        'Згода на зв’язок': 'Так',
      };
      if (time) payload['Зручний час'] = time;
      if (comment) payload['Коментар щодо запису'] = comment;
      if (wantsConcession) payload['Цікавлять пільгові умови'] = 'Так';
      if (data.has('botcheck')) payload.botcheck = true;

      try {
        const response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok || result.success !== true) throw new Error('Booking not confirmed');
        bookingForm.reset();
        document.getElementById('concession-hint').hidden = true;
        bookingForm.hidden = true;
        emailSuccess.hidden = false;
        emailSuccess.focus();
        window.dispatchEvent(new Event('booking:sent'));
      } catch {
        errorMessage.textContent =
          'Не вдалося підтвердити надсилання. Спробуй ще раз або напиши мені в Telegram.';
        errorMessage.hidden = false;
      } finally {
        bookingForm.removeAttribute('aria-busy');
        submitButton.disabled = false;
        submitButton.textContent = 'Надіслати заявку';
      }
      return;
    }

    draft = [
      'Вітаю! Хочу записатися на безкоштовне 20-хвилинне знайомство.',
      `Ім’я: ${name}`,
      `Контакт: ${contact}`,
      time && `Зручний час: ${time}`,
      comment && `Коментар щодо запису: ${comment}`,
      wantsConcession && 'Цікавлять пільгові умови.',
    ].filter(Boolean).join('\n');

    document.getElementById('message-preview').textContent = draft;
    document.getElementById('send-telegram').href =
      'https://t.me/psy_gontarenko?text=' + encodeURIComponent(draft);
    bookingForm.hidden = true;
    bookingResult.hidden = false;
    bookingResult.focus();
  });

  document.getElementById('edit-message').addEventListener('click', () => {
    bookingResult.hidden = true;
    bookingForm.hidden = false;
    bookingForm.elements.name.focus();
  });

  document.getElementById('copy-message').addEventListener('click', async () => {
    const status = document.getElementById('copy-status');
    try {
      await navigator.clipboard.writeText(draft);
      status.textContent = 'Текст скопійовано. Встав його в чаті Telegram.';
    } catch {
      status.textContent = 'Скопіюй текст із блоку вище вручну.';
    }
  });

  // Show the form only after the submit handler is ready. The direct link is always available.
  bookingForm.closest('.booking-form-wrap').hidden = false;
}
