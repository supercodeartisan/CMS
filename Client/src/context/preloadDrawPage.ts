const getBase = () => (import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + "/");
const DRAW_PAGE_ASSETS = [
  "Draw_Video.mp4",
  "draw-gift-static.png",
].map((p) => getBase() + p);

let drawPagePreloadDone = false;
export function preloadDrawPageAssets() {
  if (drawPagePreloadDone) return;
  drawPagePreloadDone = true;
  DRAW_PAGE_ASSETS.forEach((src) => {
    if (src.endsWith(".mp4")) {
      const video = document.createElement("video");
      video.src = src;
      video.preload = "auto";
    } else {
      const img = new Image();
      img.src = src;
    }
  });
}
