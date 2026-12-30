(async function bootstrap(){
  const isDesktop=Boolean(window.__TAURI_INTERNALS__);
  const status=()=>document.querySelector(".lp-status");
  const loadScript=src=>new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src=src;
    script.crossOrigin="anonymous";
    script.referrerPolicy="no-referrer";
    script.onload=resolve;
    script.onerror=()=>reject(new Error("Could not load "+src));
    document.head.appendChild(script);
  });

  // Register first and independently of the CDN, so Start Dhikr is available
  // offline after one visit even if the rest of the app cannot load.
  if("serviceWorker" in navigator&&!isDesktop){
    const hadController=Boolean(navigator.serviceWorker.controller);
    let refreshing=false;
    navigator.serviceWorker.addEventListener("controllerchange",()=>{
      // First install: nothing stale to replace. During practice: never interrupt.
      if(refreshing||!hadController||(window.DhikrPractice&&window.DhikrPractice.isOpen())||(window.DhikrSalah&&window.DhikrSalah.isOpen()))return;
      refreshing=true;
      window.location.reload();
    });
    navigator.serviceWorker.register("/service-worker.js")
      .then(registration=>registration.update())
      .catch(error=>console.warn("Service worker registration failed",error));
  }

  try{
    for(const src of [
      "https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.9/babel.min.js",
    ])await loadScript(src);
    // Accounts are optional: if Supabase cannot load, the app still starts and
    // explains that account features are unavailable.
    await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2").catch(error=>console.warn(error.message));

    for(const src of ["/src/data.jsx","/src/components.jsx","/src/platforms.jsx","/src/landing.jsx","/src/auth.jsx","/src/app.jsx"]){
      const response=await fetch(src);
      if(!response.ok)throw new Error("Could not load "+src);
      const source=await response.text();
      const script=document.createElement("script");
      script.text=Babel.transform(source,{presets:["react"]}).code;
      document.body.appendChild(script);
    }
  }catch(error){
    // Keep the pre-rendered Start Dhikr entry usable; only explain what is missing.
    const note=status();
    if(note)note.textContent="Accounts and Circles couldn’t load right now. Start Dhikr works on this device.";
    else{
      const root=document.getElementById("root");
      root.textContent="The Dhikr Challenge could not start. Please refresh and try again.";
      root.style.cssText="min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center;color:#e9b5b5";
    }
    console.error(error);
  }
})();
