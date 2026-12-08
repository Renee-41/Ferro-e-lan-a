(function(){
  const badge = document.getElementById('game-version');
  const versionUrl = document.currentScript.dataset.versionUrl;
  const currentVersion = badge.textContent.trim().slice(1);
  let dismissedVersion;
  let checking = false;

  function parseVersion(version){
    if(typeof version !== 'string' || !/^\d+\.\d+$/.test(version)) return null;
    return version.split('.').map(Number);
  }

  function isNewer(version){
    const next = parseVersion(version);
    const current = parseVersion(currentVersion);
    return next && current && (next[0] > current[0] ||
      (next[0] === current[0] && next[1] > current[1]));
  }

  function showUpdate(version){
    if(dismissedVersion === version || document.getElementById('game-update-notice')) return;

    const notice = document.createElement('aside');
    notice.id = 'game-update-notice';
    notice.className = 'game-update-notice';
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.textContent = `A versão V${version} está disponível. Recarregue a página para atualizar.`;

    const reload = document.createElement('button');
    reload.type = 'button';
    reload.className = 'ghost-btn';
    reload.textContent = 'Recarregar';
    reload.addEventListener('click', ()=>{
      if(typeof inMatch !== 'undefined' && inMatch &&
        !window.confirm('Você está em uma partida. Recarregar pode interrompê-la. Quer atualizar agora?')) return;
      location.reload();
    });

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'ghost-btn';
    dismiss.textContent = 'Depois';
    dismiss.addEventListener('click', ()=>{
      dismissedVersion = version;
      notice.remove();
    });

    notice.append(message, reload, dismiss);
    document.body.appendChild(notice);
  }

  async function checkForUpdates(){
    if(document.hidden || checking) return;
    checking = true;
    try{
      const response = await fetch(versionUrl, {cache:'no-store'});
      if(!response.ok) return;
      const {version} = await response.json();
      if(isNewer(version)) showUpdate(version);
    }catch(e){
      // Permite jogar enquanto o manifest estiver indisponível.
    }finally{
      checking = false;
    }
  }

  checkForUpdates();
  setInterval(checkForUpdates, 60000);
  document.addEventListener('visibilitychange', checkForUpdates);
})();
