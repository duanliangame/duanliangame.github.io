const yanArt = new Map();
let yanDressReady = false, yanDressRequest = null, yanImpact = null, yanBreakEffect = null;
function yanAssetURL(name) {
  const root = window.Capacitor && window.__HOT?.on ? 'https://duanliangame.github.io/' : './';
  return root + YAN_SKIN_DIR + name + '.webp';
}
function yanArtImage(name) {
  if (!yanArt.has(name)) {
    const image = new Image();
    image.decoding = 'async';
    image.src = yanAssetURL(name);
    yanArt.set(name,image);
  }
  return yanArt.get(name);
}
function warmYanPortrait() {
  if (!skinOwned('CH_YAN')) return Promise.reject(Error('portrait unavailable'));
  if (yanDressReady) return Promise.resolve();
  if (!yanDressRequest) {
    yanDressRequest = Promise.all(['motion','technique','palms','between','plate'].map(name => yanArtImage(name).decode()))
      .then(() => { yanDressReady = true; })
      .catch(error => { yanArt.clear(); throw error; })
      .finally(() => { yanDressRequest = null; });
  }
  return yanDressRequest;
}

