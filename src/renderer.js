const video = document.getElementById("video");
const gif = document.getElementById("gif");

let currentMedia = null;

window.wallpaperAPI.onLoadMedia((data) => {
  currentMedia = data;
  playMedia(data);
});

function playMedia(data) {
  if (!data) return;
  const { url, isGif, loop, muted, volume } = data;

  if (isGif) {
    video.style.display = "none";
    video.removeAttribute("src");

    gif.src = url;
    gif.style.display = "block";
  } else {
    gif.style.display = "none";
    gif.removeAttribute("src");

    video.loop = !!loop;
    video.muted = !!muted;
    video.volume = typeof volume === "number" ? volume : 0.5;
    video.src = url;
    video.style.display = "block";

    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
    });
  }
}

window.wallpaperAPI.onPauseMedia(() => {
  if (currentMedia) {
    if (currentMedia.isGif) {
      gif.removeAttribute("src");
      gif.style.display = "none";
    } else {
      video.pause();
      video.removeAttribute("src");
      video.load(); // Releases video decoder resources and reduces RAM usage immediately
      video.style.display = "none";
    }
  }
});

window.wallpaperAPI.onResumeMedia(() => {
  if (currentMedia) {
    playMedia(currentMedia);
  }
});
