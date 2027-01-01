
export default function renderTemplate1({ gift, photos, media, escapeHtml }) {
  const photoHtml = photos.map((photo, index) => `
    <figure class="memory-card">
      <img
        src="${escapeHtml(photo.image_url)}"
        alt="Xotira ${index + 1}"
        loading="lazy"
      >
      ${photo.caption ? `<figcaption>${escapeHtml(photo.caption)}</figcaption>` : ""}
    </figure>
  `).join("");

  const videoHtml = media
    .filter(item => item.media_type === "video")
    .map(item => `
      <div class="media-card">
        <video controls playsinline preload="metadata"
          src="${escapeHtml(item.media_url)}"></video>
        ${item.title ? `<p>${escapeHtml(item.title)}</p>` : ""}
      </div>
    `).join("");

  const musicHtml = media
    .filter(item => item.media_type === "music")
    .map(item => `
      <div class="music-card">
        <span class="music-icon">♫</span>
        <div class="music-info">
          <strong>${escapeHtml(item.title || "Bizning musiqamiz")}</strong>
          <audio controls preload="none"
            src="${escapeHtml(item.media_url)}"></audio>
        </div>
      </div>
    `).join("");

  return `<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#fff5f4">
<title>${escapeHtml(gift.greeting_title || "Siz uchun sovg‘a")}</title>

<style>
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&family=Manrope:wght@400;500;600;700&display=swap');

:root {
  --pink: #e9a8ad;
  --dark-pink: #a84e62;
  --wine: #713747;
  --cream: #fff8f1;
  --text: #573e43;
}

* {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  margin: 0;
  color: var(--text);
  font-family: 'Manrope', sans-serif;
  background:
    radial-gradient(circle at 10% 10%, #ffe1e2 0, transparent 28%),
    radial-gradient(circle at 90% 35%, #f8e4d9 0, transparent 30%),
    #fff8f5;
}

button {
  font: inherit;
}

.page {
  width: min(100% - 28px, 760px);
  margin: 35px auto;
}

.hero {
  position: relative;
  overflow: hidden;
  text-align: center;
  padding: 65px 22px 50px;
  border: 1px solid rgba(255,255,255,.8);
  border-radius: 30px;
  background: linear-gradient(145deg, #fff0ef, #fffaf5 65%, #f9e4e3);
  box-shadow: 0 20px 65px rgba(135,65,82,.10);
  animation: appear 1s ease both;
}

.hero::before,
.hero::after {
  content: "✿";
  position: absolute;
  color: #e8aeb2;
  opacity: .45;
  font-size: 65px;
}

.hero::before {
  top: 12px;
  left: 15px;
  transform: rotate(-20deg);
}

.hero::after {
  right: 15px;
  bottom: 12px;
  transform: rotate(20deg);
}

.eyebrow {
  color: #b16b79;
  font-size: 11px;
  letter-spacing: 4px;
  text-transform: uppercase;
}

.hero-art {
  position: relative;
  min-height: 185px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 15px;
  margin: 15px auto;
}

.bear {
  font-size: clamp(95px, 20vw, 145px);
  filter: drop-shadow(0 12px 12px rgba(95,50,55,.12));
  animation: bearFloat 4s ease-in-out infinite;
}

.rose {
  position: absolute;
  right: 12%;
  top: 18px;
  font-size: 42px;
  transform: rotate(15deg);
}

.hero h1 {
  margin: 20px 0 8px;
  color: var(--wine);
  font: 500 clamp(30px, 7vw, 49px)/1.2 'Playfair Display', serif;
}

.recipient {
  margin: 10px 0;
  color: #b16b79;
  font: 500 20px 'Playfair Display', serif;
}

.hero-subtitle {
  margin: 18px auto 0;
  max-width: 390px;
  color: #92777b;
  font-size: 13px;
  line-height: 1.8;
}

.section {
  margin-top: 24px;
  padding: 34px 25px;
  border: 1px solid #f3e5e2;
  border-radius: 25px;
  background: rgba(255,255,255,.85);
  box-shadow: 0 12px 40px rgba(135,65,82,.055);
  animation: appear .8s ease both;
}

.section-heading {
  margin: 0 0 20px;
  text-align: center;
  color: var(--wine);
  font: 500 27px 'Playfair Display', serif;
}

.section-heading span {
  display: block;
  margin-top: 7px;
  color: #c18b91;
  font: 10px 'Manrope', sans-serif;
  letter-spacing: 3px;
  text-transform: uppercase;
}

.letter {
  white-space: pre-wrap;
  text-align: center;
  font: 16px/2 'Playfair Display', serif;
  color: #76575d;
}

.divider {
  width: 70px;
  height: 1px;
  margin: 23px auto;
  background: #e5b6b8;
}

.gallery {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

.memory-card {
  margin: 0;
  overflow: hidden;
  padding: 8px;
  border: 1px solid #f2e4e0;
  border-radius: 16px;
  background: white;
  box-shadow: 0 6px 20px rgba(100,50,60,.06);
}

.memory-card img {
  display: block;
  width: 100%;
  aspect-ratio: 4/5;
  object-fit: cover;
  border-radius: 10px;
}

.memory-card figcaption {
  padding: 10px 4px 4px;
  color: #98747b;
  text-align: center;
  font-size: 12px;
}

.media-card {
  margin: 15px 0;
  text-align: center;
}

.media-card video {
  display: block;
  width: 100%;
  max-height: 420px;
  border-radius: 15px;
  background: #2b2025;
}

.media-card p {
  color: #98747b;
  font-size: 13px;
}

.music-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 17px;
  margin: 12px 0;
  border: 1px solid #f1dadd;
  border-radius: 17px;
  background: #fff7f5;
}

.music-icon {
  display: grid;
  place-items: center;
  flex: 0 0 45px;
  height: 45px;
  border-radius: 50%;
  background: #f3d6d7;
  color: var(--dark-pink);
  font-size: 24px;
}

.music-info {
  min-width: 0;
  flex: 1;
}

.music-info strong {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
}

.music-info audio {
  width: 100%;
  height: 35px;
}

.ring-section {
  text-align: center;
  background: linear-gradient(145deg, #fff9f5, #fce9e9);
}

.ring-intro {
  color: #9b7a7e;
  font-size: 13px;
}

.ring-stage {
  height: 190px;
  display: flex;
  justify-content: center;
  align-items: center;
  perspective: 600px;
}

.ring-box {
  position: relative;
  width: 105px;
  height: 80px;
  margin-top: 65px;
}

.box-base {
  position: absolute;
  bottom: 0;
  width: 105px;
  height: 58px;
  border-radius: 8px 8px 14px 14px;
  background: linear-gradient(135deg, #9b304c, #541b36);
  box-shadow: 0 15px 25px rgba(91,30,52,.25);
}

.box-lid {
  position: absolute;
  z-index: 2;
  top: 0;
  left: 0;
  width: 105px;
  height: 29px;
  border-radius: 8px;
  transform-origin: bottom;
  background: linear-gradient(135deg, #bd5870, #78243f);
  transition: transform 1s cubic-bezier(.2,.8,.2,1);
}

.ring {
  position: absolute;
  z-index: 1;
  bottom: 38px;
  left: 39px;
  width: 28px;
  height: 35px;
  border: 5px solid #e7bd65;
  border-radius: 50%;
  opacity: 0;
  transform: translateY(15px) scale(.5);
  transition: all .8s .4s ease;
}

.ring::before {
  content: "✦";
  position: absolute;
  top: -16px;
  left: 4px;
  color: #fff3b6;
  font-size: 18px;
}

.ring-open .box-lid {
  transform: rotateX(-115deg) translateY(-4px);
}

.ring-open .ring {
  opacity: 1;
  transform: translateY(-12px) scale(1);
}

.ring-glow {
  position: absolute;
  inset: -40px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255,218,155,.35), transparent 65%);
  opacity: 0;
  transition: opacity 1s;
}

.ring-open .ring-glow {
  opacity: 1;
  animation: glow 2s infinite alternate;
}

.ring-button {
  padding: 12px 24px;
  border: 0;
  border-radius: 30px;
  background: #a84e62;
  color: white;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(168,78,98,.2);
}

.ring-button:active {
  transform: scale(.97);
}

.closing {
  padding: 38px 20px;
  text-align: center;
  color: #956c75;
  font: italic 19px/1.8 'Playfair Display', serif;
}

.heart {
  color: #c76c7b;
  font-size: 25px;
}

.footer {
  padding: 15px;
  text-align: center;
  color: #b79a9e;
  font-size: 10px;
  letter-spacing: 2px;
}

.petals {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 5;
}

.petal {
  position: absolute;
  top: -30px;
  color: #e5a9b0;
  opacity: .55;
  animation: fall linear infinite;
}

@keyframes appear {
  from { opacity: 0; transform: translateY(18px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes bearFloat {
  0%,100% { transform: translateY(0) rotate(-2deg); }
  50% { transform: translateY(-9px) rotate(2deg); }
}

@keyframes glow {
  from { transform: scale(.9); }
  to { transform: scale(1.15); }
}

@keyframes fall {
  to { transform: translate3d(40px, 110vh, 0) rotate(360deg); }
}

@media(max-width:480px) {
  .page { width: calc(100% - 20px); margin: 12px auto; }
  .hero { padding: 45px 14px 35px; border-radius: 23px; }
  .hero-art { min-height: 155px; }
  .section { padding: 27px 16px; border-radius: 20px; }
  .gallery { gap: 9px; }
  .letter { font-size: 15px; }
}

@media(prefers-reduced-motion:reduce) {
  *,*::before,*::after {
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
}
</style>
</head>

<body>
<div class="petals" id="petals"></div>

<div class="page">
  <header class="hero">
    <div class="eyebrow">A little gift for you</div>

    <div class="hero-art">
      <span class="bear">🧸</span>
      <span class="rose">🌹</span>
    </div>

    <h1>${escapeHtml(gift.greeting_title || "Senga atalgan sovg‘a")}</h1>
    <div class="recipient">${escapeHtml(gift.recipient_name || "")}</div>
    <p class="hero-subtitle">
      Bu kichik sahifada senga atalgan eng samimiy tilaklarim bor.
    </p>
    <div class="heart">♡</div>
  </header>

  <section class="section">
    <h2 class="section-heading">
      Senga bir maktub
      <span>From my heart</span>
    </h2>
    <div class="divider"></div>
    <div class="letter">${escapeHtml(gift.letter_text || "")}</div>
  </section>

  <section class="section ring-section">
    <h2 class="section-heading">
      Kichik bir syurpriz
      <span>A special moment</span>
    </h2>
    <p class="ring-intro">Qutichani ochib ko‘r...</p>

    <div class="ring-stage">
      <div class="ring-box" id="ringBox">
        <div class="ring-glow"></div>
        <div class="box-base"></div>
        <div class="ring"></div>
        <div class="box-lid"></div>
      </div>
    </div>

    <button class="ring-button" id="ringButton">
      Qutichani ochish ♡
    </button>
  </section>

  ${photos.length ? `
  <section class="section">
    <h2 class="section-heading">
      Bizning xotiralar
      <span>Beautiful memories</span>
    </h2>
    <div class="gallery">${photoHtml}</div>
  </section>
  ` : ""}

  ${videoHtml ? `
  <section class="section">
    <h2 class="section-heading">
      Maxsus video
      <span>A moment to remember</span>
    </h2>
    ${videoHtml}
  </section>
  ` : ""}

  ${musicHtml ? `
  <section class="section">
    <h2 class="section-heading">
      Bizning musiqamiz
      <span>A song for you</span>
    </h2>
    ${musicHtml}
  </section>
  ` : ""}

  <section class="section closing">
    ${escapeHtml(gift.closing_message || "Har doim qalbingda go‘zal tabassum bo‘lsin.")}
    <div class="divider"></div>
    <span class="heart">♡</span>
  </section>

  <footer class="footer">MADE WITH LOVE ♡</footer>
</div>

<script>
const ringBox = document.getElementById("ringBox");
const ringButton = document.getElementById("ringButton");

ringButton.addEventListener("click", () => {
  const opened = ringBox.classList.toggle("ring-open");
  ringButton.textContent = opened
    ? "Qutichani yopish ♡"
    : "Qutichani ochish ♡";
});

const petals = document.getElementById("petals");

for (let i = 0; i < 13; i++) {
  const petal = document.createElement("span");
  petal.className = "petal";
  petal.textContent = "✿";
  petal.style.left = Math.random() * 100 + "%";
  petal.style.animationDuration = (12 + Math.random() * 15) + "s";
  petal.style.animationDelay = (-Math.random() * 20) + "s";
  petal.style.fontSize = (10 + Math.random() * 12) + "px";
  petals.appendChild(petal);
}
</script>
</body>
</html>`;
}
