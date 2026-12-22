// Akış'ın ilk tasarımı: tam ekran fotoğraf, cam panel, sağda dört düğme, üstte kategoriler. Yalnız çizer; durum ve işlevler akis.js'te.
import { escapeHtml, profileDisplayName } from "./state.js?v=8.40.0";

export function ilkCiz({ a, cards, nightOn, panelOp, cats, meta: CAT_META, activeModeObj, activeFilter, activeCustomTopic, last6hOnly, aiGenBusy, quizHtml, getCardHighlights, decorateWithGlossary }) {
  const savedSet = new Set((a.saved || []).map(x => x.id)), likedSet = new Set(a.likedIds || []);
  const { alpha: panelAlpha, blur: panelBlur, border: panelBorder } = panelCam(panelOp);
  return `
      <!-- İnce Üst Yüzen Bar (Tam Ekran Sinema) -->
      <div style="position:absolute;top:0;left:0;right:0;z-index:25;padding:calc(6px + env(safe-area-inset-top, 0px)) 10px 6px;background:linear-gradient(180deg,rgba(7,9,18,0.84) 0%,rgba(7,9,18,0.34) 72%,transparent 100%);">
        <div class="row" style="gap:5px;margin-bottom:5px;">
          <button type="button" class="btn btn-xs btn-ghost" onclick="goBack()" title="Geri dön" style="border-radius:999px;padding:4px 8px;font-size:13px;font-weight:800;background:rgba(15,23,42,0.62);border-color:rgba(255,255,255,0.14);">‹</button>
          <button class="btn btn-xs btn-purple" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;">⚡ Akış</button>
          <button class="btn btn-xs btn-ghost" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;background:rgba(15,23,42,0.68);border-color:rgba(255,255,255,0.16);" onclick="akisSec('dergi')">📖 Dergi</button>
          <span id="akisIndexPill" class="badge" style="background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.14);font-size:10.5px;padding:2px 7px;">${cards.length ? 1 : 0} / ${cards.length}</span>
          <div style="margin-left:auto;display:flex;gap:4px;">
            <button class="btn btn-xs ${activeCustomTopic ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;${!activeCustomTopic ? "background:rgba(15,23,42,0.68);border-color:rgba(255,255,255,0.16);" : ""}" onclick="toggleAkisTopicBar('topic')" aria-label="Konu iste">🎯</button>
            <button class="btn btn-xs btn-cyan" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;" onclick="generateMoreAkisCards()" ${aiGenBusy ? "disabled" : ""}>${aiGenBusy ? "⏳" : "✨ +5"}</button>
            <button class="btn btn-xs btn-ghost" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;" onclick="toggleAkisSavedView()">🔖 <span id="akisSavedCountBadge">${a.saved.length}</span></button>
          </div>
        </div>
          <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none;">
            ${activeCustomTopic ? `<button class="btn btn-xs btn-amber" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;font-weight:800;" onclick="clearAkisTopic()">🎯 ${escapeHtml(activeCustomTopic)} ✕</button>` : ""}
            ${cats.map(f => {
              const isOzel = f.id === "ozel";
              const label = isOzel ? `${activeModeObj.label} ▾` : f.label;
              const active = !activeCustomTopic && activeFilter === f.id;
              return `<button class="btn btn-xs ${active ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;${!active ? "background:rgba(15,23,42,0.58);border-color:rgba(255,255,255,0.14);" : ""}" onclick="setAkisFilter('${f.id}')">${label}</button>`;
            }).join("")}
            ${activeFilter === "haberler" ? `<button class="btn btn-xs ${last6hOnly ? "btn-rose" : "btn-ghost"}" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;font-weight:800;${!last6hOnly ? "background:rgba(225,29,72,0.2);border-color:rgba(251,113,133,0.45);color:#ffe4e6;" : ""}" onclick="toggleAkisLast6h()">🔴 Son 6s</button>` : ""}
            ${(a.pinnedTopics || []).map(pt => {
              const isAct = activeCustomTopic.toLowerCase() === pt.toLowerCase();
              return `<button class="btn btn-xs ${isAct ? "btn-amber" : "btn-ghost"}" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;${!isAct ? "background:rgba(245,158,11,0.16);border-color:rgba(251,191,36,0.38);color:#fef3c7;" : ""}" onclick="selectPinnedAkisTopic('${escapeHtml(pt).replace(/'/g, "\\'")}')">📌 ${escapeHtml(pt)}</button>`;
            }).join("")}
          </div>
      </div>


        <!-- REELS DİKEY KAYDIRMA AKIŞI -->
        <div id="akisReelsFeed" style="height:100%;overflow-y:auto;scroll-snap-type:y mandatory;scroll-behavior:smooth;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;">
          ${cards.length === 0 ? `
            <article style="height:100%;scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center;">
              <div style="font-size:36px;margin-bottom:10px;">${last6hOnly ? "⏱️" : "⚡"}</div>
              <div style="font-size:17px;font-weight:800;margin-bottom:6px;">${last6hOnly ? "Son 6 saatte yeni haber yok" : "Bu filtrede kart bulunamadı"}</div>
              <div class="muted" style="font-size:12.5px;max-width:270px;margin-bottom:14px;">${last6hOnly ? "Son 6s filtresini kapatıp tüm güncel haberlere bakabilir veya akışı yenileyebilirsin." : "Farklı bir kategori seçebilir ya da bu konuda anında 5 yeni kart üretebilirsin."}</div>
              <div style="display:flex;gap:8px;">
                ${last6hOnly ? `<button class="btn btn-sm btn-purple" onclick="toggleAkisLast6h()">Tüm Haberleri Göster</button>` : `<button class="btn btn-sm btn-purple" onclick="generateMoreAkisCards()">✨ +5 Kart Üret</button>`}
                <button class="btn btn-sm btn-ghost" onclick="loadAkisFeed(true)">🔄 Yenile</button>
              </div>
            </article>
          ` : cards.map((c, idx) => {
            if (c.isQuiz) return quizHtml(c, idx);
            const meta = CAT_META[c.category] || CAT_META.ilginc;
            const isSaved = savedSet.has(c.id);
            const isLiked = likedSet.has(c.id);
            const srcCount = Number(c.sourceCount) || 1;
            const sharedMeta = c._sharedMeta || null;

            return `
              <article data-akis-card-id="${c.id}" data-akis-index="${idx}" onclick="handleAkisCardTap('${c.id}', event)" style="position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;background:${meta.grad};">
                ${c.image ? `<img class="akis-bg-img${nightOn ? " akis-night-img" : ""}" src="${escapeHtml(c.image)}" alt="${escapeHtml(c.title)}" referrerpolicy="no-referrer" loading="${idx < 3 ? "eager" : "lazy"}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none';repairAkisCardImage('${c.id}')" />` : ""}
                <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,9,18,0.48) 0%,rgba(7,9,18,0.02) 24%,rgba(7,9,18,0.04) 56%,rgba(7,9,18,0.34) 84%,rgba(7,9,18,0.6) 100%);"></div>

                <!-- Sağ Dikey Reels Aksiyon Barı (Sade: Sadece 4 Buton) -->
                <div style="position:absolute;right:10px;bottom:calc(20px + env(safe-area-inset-bottom, 0px));z-index:15;display:flex;flex-direction:column;align-items:center;gap:9px;">
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" data-akis-save="${c.id}" onclick="toggleAkisSaveCard('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:${isSaved ? "rgba(245,158,11,0.28)" : "rgba(15,23,42,0.68)"};border:1px solid ${isSaved ? "rgba(251,191,36,0.7)" : "rgba(255,255,255,0.2)"};font-size:18px;cursor:pointer;color:#fff;">🔖</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">${isSaved ? "Kayıtlı" : "Kaydet"}</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="openAkisDetail('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:18px;cursor:pointer;color:#fff;">✨</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Detay</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="openAkisShareSheet('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:18px;cursor:pointer;color:#fff;">📤</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Paylaş</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="dislikeAkisCard('${c.id}')" title="İlgimi çekmedi, benzerlerini azalt" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:16px;cursor:pointer;color:#fff;">👎</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Azalt</span>
                  </div>
                </div>

                <!-- Alt Dinamik Saydam Cam Panel -->
                <div class="akis-glass-panel" style="position:absolute;left:10px;right:58px;bottom:calc(16px + env(safe-area-inset-bottom, 0px));z-index:15;max-height:50%;overflow-y:auto;padding:10px 11px 9px;border-radius:16px;background:rgba(8,12,24,${panelAlpha});backdrop-filter:${panelBlur ? `blur(${panelBlur}px)` : "none"};-webkit-backdrop-filter:${panelBlur ? `blur(${panelBlur}px)` : "none"};border:1px solid rgba(255,255,255,${panelBorder});box-shadow:${panelOp <= 5 ? "none" : "0 8px 24px rgba(0,0,0,0.3)"};scrollbar-width:none;">
                  ${sharedMeta ? `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;border-radius:10px;background:rgba(236,72,153,0.24);border:1px solid rgba(244,114,182,0.5);margin-bottom:6px;font-size:11px;color:#fce7f3;">
                      <span>💌 <b>${escapeHtml(sharedMeta.fromName)} önerdi</b>${sharedMeta.note ? `: “${escapeHtml(sharedMeta.note)}”` : ""}</span>
                      <button type="button" data-akis-no-dbl="1" onclick="event.stopPropagation();dismissSharedAkisCard('${sharedMeta.shareId}')" style="background:rgba(255,255,255,0.14);border:none;border-radius:999px;color:#fff;font-size:10px;padding:2px 6px;cursor:pointer;">✓</button>
                    </div>
                  ` : ""}
                  <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-bottom:5px;">
                    <span style="padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:800;background:${meta.bg};color:#fff;">${meta.label}</span>
                    ${c.timeLabel ? `<span style="padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600;background:rgba(15,23,42,0.46);border:1px solid rgba(255,255,255,0.18);color:#f1f5f9;">${escapeHtml(c.timeLabel)}</span>` : ""}
                    <button type="button" data-akis-liked-badge="${c.id}" onclick="event.stopPropagation();toggleAkisLikeCard('${c.id}', false)" title="Beğeniyi kaldır" style="display:${isLiked ? "inline-flex" : "none"};align-items:center;gap:3px;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;background:rgba(244,63,94,0.28);border:1px solid rgba(251,113,133,0.65);color:#ffe4e6;cursor:pointer;">❤️ Beğenildi</button>
                  </div>
                  <div style="font-size:16px;font-weight:800;line-height:1.22;color:${nightOn ? "#f5ead6" : "#fff"};text-shadow:0 1px 6px rgba(0,0,0,0.85);margin-bottom:7px;">${escapeHtml(c.title)}</div>
                  <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:6px;">
                    ${getCardHighlights(c).map(hl => `
                      <div style="display:flex;align-items:flex-start;gap:6px;font-size:12.2px;line-height:1.36;color:${nightOn ? "#efe5d4" : "#f8fafc"};text-shadow:0 1px 4px rgba(0,0,0,0.85);">
                        <span style="color:#38bdf8;font-weight:900;line-height:1.3;flex-shrink:0;">•</span>
                        <span>${decorateWithGlossary(hl, c.glossary)}</span>
                      </div>
                    `).join("")}
                  </div>
                  ${c.why ? `
                    <div style="padding:5px 8px;border-radius:10px;background:rgba(245,158,11,0.2);border:1px solid rgba(251,191,36,0.4);font-size:11.2px;color:#fef3c7;line-height:1.34;margin-bottom:6px;text-shadow:0 1px 3px rgba(0,0,0,0.65);">
                      <b style="color:#fcd34d;">Neden Önemli?</b> ${escapeHtml(c.why)}
                    </div>
                  ` : ""}
                  <div style="font-size:10.5px;color:#e2e8f0;display:flex;gap:6px;align-items:center;flex-wrap:wrap;text-shadow:0 1px 3px rgba(0,0,0,0.8);">
                    <span>📌 ${escapeHtml(c.source || "ArslanLife Keşif")}${srcCount >= 2 ? ` • ✓ ${srcCount} kaynak` : ""}</span>
                    <span>•</span>
                    <span>Çift tık ❤️</span>
                    <span>•</span>
                    <span data-akis-no-dbl="1" style="color:#93c5fd;font-weight:700;cursor:pointer;" onclick="event.stopPropagation();openAkisDetail('${c.id}')">Tam özet ✨</span>
                  </div>
                </div>
              </article>
            `;
          }).join("")}

          <!-- Akış Sonu: Canlı 5 Kart Üret -->
          <article style="height:100%;scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;background:radial-gradient(circle at 50% 30%,rgba(124,58,237,0.28),#070912 75%);">
            <div style="font-size:38px;margin-bottom:10px;">⚡</div>
            <div style="font-size:18px;font-weight:800;margin-bottom:6px;">Günün paketini bitirdin!</div>
            <div class="muted" style="font-size:12.5px;max-width:280px;margin-bottom:16px;">${escapeHtml(profileDisplayName())} ilgi profiline göre anında 5 yeni kart üretebilir veya haber akışını yenileyebilirsin.</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
              <button class="btn btn-sm btn-purple" onclick="generateMoreAkisCards()" ${aiGenBusy ? "disabled" : ""}>${aiGenBusy ? "⏳ Hazırlanıyor..." : "✨ 5 Yeni Kart Üret"}</button>
              <button class="btn btn-sm btn-ghost" onclick="loadAkisFeed(true)">🔄 Haberleri Yenile</button>
            </div>
          </article>
        </div>
  `;
}

// Cam panelin koyuluğu (Ayarlar'daki kaydırıcı); akis.js açık kartlara canlı uygularken de bunu kullanır.
export function panelCam(op) {
  return { alpha: (op / 100).toFixed(2), blur: op <= 5 ? 0 : Math.round((op / 85) * 12), border: op <= 5 ? "0" : Math.min(0.24, (op / 100) * 0.45).toFixed(2) };
}

export function ilkModCiz(modlar, activeMode) {
  return `
    <div onclick="if(event.target===this){setAkisMode('${activeMode}')}" style="position:absolute;inset:0;z-index:44;background:rgba(2,6,23,0.45);">
      <div style="position:absolute;top:calc(74px + env(safe-area-inset-top, 0px));left:10px;width:248px;background:rgba(15,23,42,0.96);border:1px solid rgba(167,139,250,0.42);border-radius:16px;padding:6px;box-shadow:0 14px 36px rgba(0,0,0,0.6);backdrop-filter:blur(12px);">
        ${modlar.map(m => `
          <button type="button" onclick="setAkisMode('${m.id}')" style="width:100%;text-align:left;padding:8px 10px;border-radius:11px;border:none;cursor:pointer;background:${activeMode === m.id ? "rgba(124,58,237,0.28)" : "transparent"};color:#fff;display:block;margin-bottom:2px;">
            <div style="font-size:12.5px;font-weight:800;">${m.label} ${activeMode === m.id ? "✓" : ""}</div>
            <div style="font-size:10.5px;color:#cbd5e1;">${m.desc}</div>
          </button>
        `).join("")}
      </div>
    </div>`;
}
