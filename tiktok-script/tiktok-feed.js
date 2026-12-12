/**
 * TikTok Feed
 *
 * Uso:
 * <div id="tiktok-feed"></div>
 * <script src="https://cdn.jsdelivr.net/gh/TU_USUARIO/TU_REPO@main/tiktok-feed.js"></script>
 * <script>
 *   TikTokFeed.init({
 *     selector: '#tiktok-feed',
 *     endpoint: 'https://tu-backend.com/api/tiktok/videos'
 *   });
 * </script>
 */
(function () {
  'use strict';

  const styles = `
    .ttf-feed {
      --ttf-gap: 18px;
      --ttf-radius: 16px;
      --ttf-button: #f54d68;
      --ttf-text: #fff;
      display: grid;
      grid-template-columns: repeat(var(--ttf-columns, 3), minmax(0, 1fr));
      gap: var(--ttf-gap);
      width: 100%;
      max-width: 1280px;
      margin: 0 auto;
    }

    .ttf-card {
      position: relative;
      aspect-ratio: 9 / 16;
      min-width: 0;
      overflow: hidden;
      isolation: isolate;
      border-radius: var(--ttf-radius);
      background: #202124;
      box-shadow: 0 8px 26px rgb(0 0 0 / 12%);
    }

    .ttf-card::after {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      content: '';
      background: linear-gradient(180deg, rgb(0 0 0 / 5%) 35%, rgb(0 0 0 / 78%) 100%);
    }

    .ttf-card__media,
    .ttf-card__media iframe {
      display: block;
      width: 100%;
      height: 100%;
      border: 0;
    }

    .ttf-card__media {
      position: absolute;
      inset: 0;
      object-fit: cover;
      background: #343434;
    }

    .ttf-card__media--image {
      transition: transform 280ms ease;
    }

    .ttf-card:hover .ttf-card__media--image {
      transform: scale(1.035);
    }

    .ttf-card__top {
      position: absolute;
      top: 14px;
      right: 14px;
      left: 14px;
      z-index: 2;
      display: flex;
      justify-content: flex-end;
    }

    .ttf-card__play {
      display: grid;
      width: 30px;
      height: 30px;
      place-items: center;
      color: #111;
      font-size: 13px;
      background: rgb(255 255 255 / 90%);
      border-radius: 8px;
    }

    .ttf-card__content {
      position: absolute;
      right: 16px;
      bottom: 16px;
      left: 16px;
      z-index: 2;
      color: var(--ttf-text);
    }

    .ttf-card__description {
      display: -webkit-box;
      margin: 0 0 12px;
      overflow: hidden;
      font-size: clamp(13px, 1.25vw, 16px);
      line-height: 1.35;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
    }

    .ttf-card__author {
      display: flex;
      gap: 9px;
      align-items: center;
      margin-bottom: 12px;
      font-size: 13px;
      font-weight: 700;
    }

    .ttf-card__avatar {
      display: grid;
      width: 30px;
      height: 30px;
      place-items: center;
      overflow: hidden;
      color: #222;
      font-size: 11px;
      background: #fff;
      border-radius: 50%;
    }

    .ttf-card__avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .ttf-card__date {
      display: block;
      margin-top: 2px;
      color: rgb(255 255 255 / 72%);
      font-size: 12px;
      font-weight: 400;
    }

    .ttf-card__action {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      min-height: 40px;
      padding: 0 14px;
      color: #fff;
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      text-decoration: none;
      background: var(--ttf-button);
      border: 0;
      border-radius: 8px;
      cursor: pointer;
      transition: filter 180ms ease, transform 180ms ease;
    }

    .ttf-card__action:hover {
      filter: brightness(.92);
      transform: translateY(-1px);
    }

    .ttf-card__action span:last-child {
      font-size: 22px;
      font-weight: 400;
      line-height: 1;
    }

    .ttf-card__fallback {
      display: grid;
      width: 100%;
      height: 100%;
      padding: 24px;
      place-items: center;
      color: #fff;
      text-align: center;
      background: linear-gradient(135deg, #454545, #161616);
    }

    @media (max-width: 800px) {
      .ttf-feed {
        --ttf-gap: 12px;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .ttf-card__content {
        right: 12px;
        bottom: 12px;
        left: 12px;
      }
    }

    @media (max-width: 520px) {
      .ttf-feed {
        grid-template-columns: 1fr;
        max-width: 360px;
      }
    }
  `;

  function addStyles() {
    if (document.getElementById('tiktok-feed-styles')) return;
    const style = document.createElement('style');
    style.id = 'tiktok-feed-styles';
    style.textContent = styles;
    document.head.appendChild(style);
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    }[character]));
  }

  function getVideoId(url) {
    const match = String(url || '').match(/\/video\/(\d+)/);
    return match ? match[1] : '';
  }

  function mediaMarkup(item) {
    if (item.image) {
      return `
        <img
          class="ttf-card__media ttf-card__media--image"
          src="${escapeHtml(item.image)}"
          alt="${escapeHtml(item.description || 'TikTok video')}"
          loading="lazy"
        />
      `;
    }

    if (item.embedUrl) {
      return `
        <div class="ttf-card__media">
          <iframe
            src="${escapeHtml(item.embedUrl)}"
            title="${escapeHtml(item.description || 'TikTok video')}"
            loading="lazy"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowfullscreen
          ></iframe>
        </div>
      `;
    }

    return `
      <div class="ttf-card__fallback">
        <span>Añade una imagen o un enlace de video TikTok</span>
      </div>
    `;
  }

  function cardMarkup(item) {
    const profileUrl = item.profileUrl || '#';
    const actionUrl = item.actionUrl || item.url || '#';
    const author = item.author || 'TikTok';
    const videoId = getVideoId(item.url);
    const embedUrl = item.embedUrl || (
      videoId
        ? `https://www.tiktok.com/player/v1/${videoId}?description=1&music_info=1`
        : ''
    );

    return `
      <article class="ttf-card">
        ${mediaMarkup({ ...item, embedUrl })}
        <div class="ttf-card__top">
          <span class="ttf-card__play" aria-label="Video TikTok">▶</span>
        </div>
        <div class="ttf-card__content">
          <p class="ttf-card__description">${escapeHtml(item.description || '')}</p>
          <div class="ttf-card__author">
            <span class="ttf-card__avatar">
              ${item.avatar
                ? `<img src="${escapeHtml(item.avatar)}" alt="" />`
                : '♪'}
            </span>
            <span>
              ${escapeHtml(author)}
              <span class="ttf-card__date">${escapeHtml(item.date || '')}</span>
            </span>
          </div>
          <a class="ttf-card__action" href="${escapeHtml(actionUrl)}" target="_blank" rel="noopener noreferrer">
            <span>${escapeHtml(item.cta || 'Ver en TikTok')}</span>
            <span aria-hidden="true">›</span>
          </a>
        </div>
      </article>
    `;
  }

  function mount(selector, items, options = {}) {
    const container = typeof selector === 'string'
      ? document.querySelector(selector)
      : selector;

    if (!container) {
      throw new Error(`TikTok Feed: no se encontró el elemento "${selector}".`);
    }

    if (!Array.isArray(items)) {
      throw new TypeError('TikTok Feed: "items" debe ser un array.');
    }

    addStyles();
    container.className = 'ttf-feed';
    container.style.setProperty('--ttf-columns', Math.min(Math.max(options.columns || 3, 1), 4));
    container.innerHTML = items.map(cardMarkup).join('');
  }

  async function load(options) {
    const response = await fetch(options.endpoint, { headers: { accept: 'application/json' } });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se pudo cargar el feed de TikTok.');
    mount(options.selector, result.videos || [], options);
    return result;
  }

  function init(options = {}) {
    const config = {
      selector: '#tiktok-feed',
      endpoint: '/api/tiktok/videos',
      columns: 3,
      refreshMs: 5 * 60 * 1000,
      ...options
    };

    const update = () => load(config).catch((error) => {
      const container = typeof config.selector === 'string'
        ? document.querySelector(config.selector)
        : config.selector;
      if (container) {
        container.innerHTML = `<p style="color:#666">No se pudo cargar el feed de TikTok: ${escapeHtml(error.message)}</p>`;
      }
      return null;
    });

    update();
    if (config.refreshMs > 0) window.setInterval(update, config.refreshMs);
    return { refresh: update };
  }

  window.TikTokFeed = { init, mount };
})();
