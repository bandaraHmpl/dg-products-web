/* ============================================================
   product.js: product.html only
   Reads  product.html?id=dg-001  and shows that product.
   Also fills in the page title / description / social tags / Google
   structured data for the product.
   ============================================================ */

let selectedProduct = null;
let currentDetailQuantity = 1;

let reviewSubmissionInProgress = false;

/* ===== LOCAL PENDING REVIEW PREVIEWS ===== */

const DG_PENDING_REVIEW_KEY = "dg_pending_review_previews_v1";
const DG_PENDING_REVIEW_TTL = 7 * 24 * 60 * 60 * 1000;
let dgPendingMemory = [];

function pendingReviewText(key) {
  const labels = {
    en: {
      heading: "Your submitted reviews",
      pending: "Pending Approval",
      notice: "Submitted successfully. Your review will appear publicly after approval.",
      private: "This preview is stored in this browser only.",
      dismiss: "Hide preview",
      approvedOnly: "No published reviews yet."
    },
    si: {
      heading: "ඔබ යොමු කළ අදහස්",
      pending: "අනුමැතිය අපේක්ෂාවෙන්",
      notice: "සාර්ථකව යොමු කරන ලදී. අනුමැතියෙන් පසු ඔබේ අදහස ප්‍රසිද්ධියේ දිස්වනු ඇත.",
      private: "මෙම පෙරදසුන මෙම බ්‍රවුසරයේ පමණක් දිස්වේ.",
      dismiss: "පෙරදසුන සඟවන්න",
      approvedOnly: "තවමත් ප්‍රසිද්ධ කළ අදහස් නොමැත."
    },
    ta: {
      heading: "நீங்கள் சமர்ப்பித்த மதிப்புரைகள்",
      pending: "ஒப்புதல் நிலுவையில்",
      notice: "வெற்றிகரமாக சமர்ப்பிக்கப்பட்டது. ஒப்புதலுக்குப் பிறகு உங்கள் மதிப்புரை பொதுவில் தோன்றும்.",
      private: "இந்த முன்னோட்டம் இந்த உலாவியில் மட்டுமே தெரியும்.",
      dismiss: "முன்னோட்டத்தை மறை",
      approvedOnly: "இதுவரை வெளியிடப்பட்ட மதிப்புரைகள் இல்லை."
    }
  };

  return (labels[currentLanguage] || labels.en)[key] || key;
}

function readPendingReviewPreviews() {
  let stored = [];

  try {
    const parsed = JSON.parse(
      localStorage.getItem(DG_PENDING_REVIEW_KEY) || "[]"
    );

    if (Array.isArray(parsed)) stored = parsed;
  } catch (_) {}

  const combined = new Map();

  [...stored, ...dgPendingMemory].forEach(r => {
    if (
      r &&
      typeof r.id === "string" &&
      typeof r.productId === "string" &&
      Number.isInteger(r.rating) &&
      r.rating >= 1 &&
      r.rating <= 5 &&
      Number.isFinite(r.savedAt) &&
      Date.now() - r.savedAt < DG_PENDING_REVIEW_TTL
    ) {
      combined.set(r.id, r);
    }
  });

  return [...combined.values()]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, 20);
}

function savePendingReviewPreviews(reviews) {
  dgPendingMemory = reviews.slice(0, 20);

  try {
    localStorage.setItem(
      DG_PENDING_REVIEW_KEY,
      JSON.stringify(dgPendingMemory)
    );
  } catch (_) {}
}

function rememberPendingReview(review) {
  savePendingReviewPreviews([
    review,
    ...readPendingReviewPreviews().filter(r => r.id !== review.id)
  ]);
}

function getPendingReviewPreviews(productId, approvedReviews) {
  const approvedIds = new Set(approvedReviews.map(r => r.id));

  const remaining = readPendingReviewPreviews().filter(
    r => !approvedIds.has(r.id)
  );

  savePendingReviewPreviews(remaining);

  return remaining.filter(r => r.productId === productId);
}

function renderPendingReviewPreviews(reviews) {
  if (!reviews.length) return "";

  return `
    <section class="dg-pending-reviews">
      <h4 class="dg-pending-heading">
        ${pendingReviewText("heading")}
      </h4>

      ${reviews.map(r => `
        <article class="testimonial-card dg-pending-review">
          <div class="dg-pending-top">
            <strong>${escapeReviewHtml(r.reviewerName)}</strong>
            <span class="dg-pending-badge">
              ${pendingReviewText("pending")}
            </span>
          </div>

          ${r.location ? `
            <p class="dg-pending-location">
              ${escapeReviewHtml(r.location)}
            </p>
          ` : ""}

          <div class="stars-row">
            ${renderStarsHtml(r.rating)}
          </div>

          <h4 class="testimonial-title">
            ${escapeReviewHtml(r.title)}
          </h4>

          <p class="testimonial-comment">
            ${escapeReviewHtml(r.comment)}
          </p>

          <div class="dg-pending-notice">
            <strong>${pendingReviewText("notice")}</strong>
            <p>${pendingReviewText("private")}</p>
          </div>

          <button type="button"
                  class="dg-pending-dismiss"
                  data-pending-id="${escapeReviewHtml(r.id)}">
            ${pendingReviewText("dismiss")}
          </button>
        </article>
      `).join("")}
    </section>
  `;
}

window.addEventListener("storage", event => {
  if (event.key === DG_PENDING_REVIEW_KEY || event.key === null) {
    dgPendingMemory = [];
    renderProductPage();
  }
});

document.addEventListener("click", event => {
  const button = event.target.closest?.(".dg-pending-dismiss");
  if (!button) return;

  const id = button.dataset.pendingId;

  savePendingReviewPreviews(
    readPendingReviewPreviews().filter(r => r.id !== id)
  );

  renderProductPage();
});


/* ===== CUSTOMER REVIEW XSS PROTECTION ===== */

function escapeReviewHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}


/* ===== REVIEW LANGUAGE TRANSLATIONS ===== */

function reviewText(key, count = 0) {
  const translations = {
    en: {
      customer: "Customer review",
      basedOn: `Based on ${count} customer ${count === 1 ? "review" : "reviews"}`,
      count: `${count} ${count === 1 ? "review" : "reviews"}`,
      poor: "Poor",
      fair: "Fair",
      average: "Average",
      good: "Very Good",
      excellent: "Excellent",
      name: "e.g. Kasun Fernando",
      location: "e.g. Colombo, Kandy",
      title: "Enter a short review title",
      comment: "Share your experience with this product",
      required: "Please complete all required fields.",
      limit: "Review exceeds the allowed character limit.",
      invalid: "Please select a valid rating.",
      submitting: "Submitting...",
      success: "Review submitted successfully. Awaiting approval.",
      error: "Unable to submit review. Please try again."
    },

    si: {
      customer: "පාරිභෝගික සමාලෝචනය",
      basedOn: `පාරිභෝගික සමාලෝචන ${count}ක් මත පදනම්ව`,
      count: `සමාලෝචන ${count}`,
      poor: "දුර්වලයි",
      fair: "සාමාන්‍යයි",
      average: "මධ්‍යමයි",
      good: "ඉතා හොඳයි",
      excellent: "විශිෂ්ටයි",
      name: "උදා: කසුන් ප්‍රනාන්දු",
      location: "උදා: කොළඹ, මහනුවර",
      title: "කෙටි මාතෘකාවක් ඇතුළත් කරන්න",
      comment: "මෙම නිෂ්පාදනය පිළිබඳ ඔබේ අත්දැකීම ලියන්න",
      required: "කරුණාකර අවශ්‍ය සියලු තොරතුරු පුරවන්න.",
      limit: "අවසර ලත් අක්ෂර සීමාව ඉක්මවා ඇත.",
      invalid: "කරුණාකර වලංගු ශ්‍රේණිගත කිරීමක් තෝරන්න.",
      submitting: "යොමු කරමින්...",
      success: "සමාලෝචනය සාර්ථකව යොමු කරන ලදී. අනුමැතිය බලාපොරොත්තුවෙන් සිටී.",
      error: "සමාලෝචනය යොමු කළ නොහැක. නැවත උත්සාහ කරන්න."
    },

    ta: {
      customer: "வாடிக்கையாளர் மதிப்புரை",
      basedOn: `${count} வாடிக்கையாளர் மதிப்புரைகளின் அடிப்படையில்`,
      count: `${count} மதிப்புரைகள்`,
      poor: "மோசம்",
      fair: "சுமார்",
      average: "சராசரி",
      good: "மிகவும் நல்லது",
      excellent: "சிறப்பு",
      name: "உதா: கசுன் பெர்னாண்டோ",
      location: "உதா: கொழும்பு, கண்டி",
      title: "சுருக்கமான தலைப்பை உள்ளிடவும்",
      comment: "இந்தப் பொருள் பற்றிய உங்கள் அனுபவத்தைப் பகிரவும்",
      required: "தேவையான அனைத்து விவரங்களையும் நிரப்பவும்.",
      limit: "அனுமதிக்கப்பட்ட எழுத்து வரம்பை மீறியுள்ளது.",
      invalid: "சரியான மதிப்பீட்டைத் தேர்ந்தெடுக்கவும்.",
      submitting: "சமர்ப்பிக்கப்படுகிறது...",
      success: "மதிப்புரை வெற்றிகரமாக சமர்ப்பிக்கப்பட்டது. ஒப்புதலுக்காக காத்திருக்கிறது.",
      error: "மதிப்புரையை சமர்ப்பிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்."
    }
  };

  return translations[currentLanguage]?.[key]
    || translations.en[key]
    || key;
}

function renderProductDetail(product) {
  const container = document.getElementById("product-detail-content");
  if (!container) return;

  const localizedName = localizedField(product.name);
  const localizedDesc = escapeHtml(localizedField(product.description));
  const localizedAddInfo = escapeHtml(localizedField(product.additionalInfo));
  const unitPriceFormatted = formatPrice(product.priceLkr);
  const totalAmountFormatted = formatPrice(product.priceLkr * currentDetailQuantity);

  const catName = getCategoryName(product.category);

  const available = isProductAvailable(product); const comingSoon = isProductComingSoon(product);
  const waUrl = generateWhatsAppOrderUrl(product, currentDetailQuantity);

  const galleryImgs = [...new Set([
    product.image,
    ...(Array.isArray(product.gallery) ? product.gallery : [])
  ].filter(url => typeof url === "string" && url.trim()))];

  const galleryEscape = value => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  let thumbsHtml = "";
  galleryImgs.forEach((imgSrc, idx) => {
    thumbsHtml += `
      <div class="detail-thumb ${idx === 0 ? 'active' : ''}" data-img-src="${galleryEscape(cld(imgSrc, 1000))}">
        <img src="${galleryEscape(cld(imgSrc, 200))}" alt="${tf("photoNumber", {n: idx + 1})}" onerror="imgFallback(this)" />
      </div>
    `;
  });

  const ratingStats = getProductRatingStats(product.id);
  const approvedReviews = getApprovedReviewsForProduct(product.id);
  const pendingPreviews = getPendingReviewPreviews(
    product.id,
    approvedReviews
  );

  let testimonialsHtml = "";
  if (approvedReviews.length === 0) {
    testimonialsHtml = `
      <div class="no-reviews-box">
        <p>${pendingPreviews.length ? pendingReviewText("approvedOnly") : getTranslation("noReviewsYet")}</p>
      </div>
    `;
  } else {
    approvedReviews.forEach(r => {
      const initial = (r.reviewerName || "U").charAt(0).toUpperCase();
      const stars = renderStarsHtml(r.rating);
      const locText = r.location ? `· ${r.location}` : "";
      testimonialsHtml += `
        <div class="testimonial-card">
          <div class="testimonial-top-row">
            <div class="reviewer-profile">
              <div class="reviewer-avatar-circle">${escapeReviewHtml(initial)}</div>
              <div>
                <div class="reviewer-name">${escapeReviewHtml(r.reviewerName)}</div>
                <div class="reviewer-meta">
                  <span class="verified-buyer-tag">${reviewText("customer")}</span>
                  ${locText ? `<span>${escapeReviewHtml(locText)}</span>` : ""}
                </div>
              </div>
            </div>
            <span class="testimonial-date tabular">${escapeReviewHtml(localizeReviewDate(r))}</span>
          </div>
          <div class="stars-row" style="margin: 6px 0 4px; font-size:1rem;">
            ${stars}
          </div>
          <h4 class="testimonial-title">${escapeReviewHtml(r.title)}</h4>
          <p class="testimonial-comment">${escapeReviewHtml(r.comment)}</p>
        </div>
      `;
    });
  }

  container.setAttribute("style", paletteStyle(product));
  container.innerHTML = `
    <a href="shop.html" class="detail-nav-back">
      ${icon("arrow-left", 16)} <span>${getTranslation("pdpBack")}</span>
    </a>

    <div class="pdp-tagbar"><span>${comingSoon ? comingSoonText() : escapeHtml(localizedProductTag(product))}</span>${paletteFor(product).map(c => `<i style="background:${c}"></i>`).join("")}</div>
    <div class="detail-grid">
      <div class="detail-gallery">
        <div class="detail-main-image-wrap">
          <img
            id="pdp-main-image"
            src="${galleryEscape(cld(product.image, 1000))}"
            alt="${escapeHtml(localizedName)}"
            class="detail-main-image"
            onerror="imgFallback(this)"
          />
        </div>
        <div class="detail-gallery-thumbs">
          ${thumbsHtml}
        </div>
      </div>

      <div class="detail-info-col">
        <span class="detail-category-kicker">${catName} · ${BRAND_INFO.name}</span>
        <h1 class="detail-title">${escapeHtml(localizedName)}</h1>

        <div class="detail-price-box">
          ${comingSoon ? "" : `<span class="detail-price tabular">${unitPriceFormatted}</span>`}
          ${available ? `<span class="detail-stock-status">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
            ${getTranslation("pdpStock")}
          </span>` : comingSoon ? `<span class="detail-stock-status is-coming-soon">${comingSoonText()}</span>` : `<span class="detail-stock-status is-out">${icon("frown", 14)} ${getTranslation("pdpUnavailable")}</span>`}
        </div>

        ${available ? `
        <div class="detail-option-group" ${comingSoon ? "hidden" : ""}>
          <div class="detail-option-title">${getTranslation("pdpSelectWeight")}</div>
          <div>
            <span class="detail-weight-pill active">${escapeHtml(product.weight || "")}</span>
          </div>
        </div>

        <div class="detail-option-group" ${comingSoon ? "hidden" : ""}>
          <div class="detail-option-title">${getTranslation("pdpQuantity")}</div>
          <div class="detail-purchase-row">
            <div class="quantity-stepper">
              <button id="pdp-qty-minus" class="stepper-btn" aria-label="${getTranslation("decreaseQuantity")}">${icon("minus", 16)}</button>
              <input id="pdp-qty-input" type="text" class="stepper-input tabular" value="${currentDetailQuantity}" readonly />
              <button id="pdp-qty-plus" class="stepper-btn" aria-label="${getTranslation("increaseQuantity")}">${icon("plus", 16)}</button>
            </div>

            <a
              id="pdp-whatsapp-btn"
              href="${waUrl}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn-buy-whatsapp"
            >
              <svg class="whatsapp-icon-svg" viewBox="0 0 24 24">
                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm.01 18.06c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.04 8.04 0 0 1-1.24-4.29c0-4.47 3.64-8.11 8.12-8.11 2.17 0 4.2 1.03 5.73 2.57a8.077 8.077 0 0 1 2.39 5.74c-.01 4.47-3.65 8.1-8.11 8.1zm4.44-6.07c-.24-.12-1.44-.71-1.66-.79-.23-.08-.39-.12-.56.12-.17.24-.64.79-.79.95-.14.16-.29.18-.53.06-.24-.12-1.02-.38-1.95-1.21-.72-.64-1.2-1.43-1.34-1.68-.14-.24-.02-.37.1-.49.11-.11.24-.29.37-.43.12-.15.16-.24.24-.4.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.47c-.16 0-.43.06-.66.31-.23.24-.88.86-.88 2.1s.9 2.43 1.02 2.6c.12.16 1.77 2.7 4.28 3.79.6.26 1.07.41 1.44.53.6.19 1.15.16 1.58.1.49-.07 1.44-.59 1.64-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.46-.28z"/>
              </svg>
              <span>${getTranslation("btnBuyNowWhatsApp")}</span>
            </a>
          </div>
          <button type="button" id="pdp-share-btn" class="btn-secondary" style="margin-top:14px; font-size:0.85rem; padding:8px 16px;">
            ${icon("share-2", 16)} <span>${getTranslation("btnShareProduct")}</span>
          </button>
        </div>
        ` : `
        <div class="detail-option-group" ${comingSoon ? "hidden" : ""}>
          <div class="detail-option-title">${getTranslation("pdpSelectWeight")}</div>
          <div><span class="detail-weight-pill active">${escapeHtml(product.weight || "")}</span></div>
        </div>
        <div class="oops-card" role="status">
          <div class="oops-face">${comingSoon ? "" : icon("frown", 56)}</div>
          <div class="oops-body">
            <h3 class="oops-title">${comingSoon ? comingSoonText() : getTranslation("oopsTitle")}</h3>
            <p class="oops-text">${comingSoon ? comingSoonDescription() : getTranslation("oopsText")}</p>
            <div class="oops-actions">
              <a href="shop.html?filter=available" class="btn-primary"><span>${getTranslation("oopsBtn")}</span> ${icon("arrow-right", 16)}</a>
              <button type="button" id="pdp-share-btn" class="btn-secondary" style="font-size:0.85rem; padding:8px 16px;">${icon("share-2", 16)} <span>${getTranslation("btnShareProduct")}</span></button>
            </div>
          </div>
        </div>`}

        <div class="detail-sections-container">
          <div class="detail-content-card">
            <h3 class="detail-section-heading">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              ${getTranslation("pdpDescTitle")}
            </h3>
            <div class="detail-prose">
              ${localizedDesc ? `<p>${localizedDesc}</p>` : ""}
              ${localizedAddInfo ? `<p>${localizedAddInfo}</p>` : ""}
            </div>
          </div>



          <div class="detail-content-card pdp-reviews-container">
            <div class="reviews-header-row">
              <div>
                <h3 class="detail-section-heading" style="margin-bottom:4px;">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                  ${getTranslation("reviewsTitle")}
                </h3>
                <p style="font-size:0.85rem; color:var(--color-text-muted);">
                  ${reviewText("basedOn", ratingStats.count)}
                </p>
              </div>
              <button id="pdp-toggle-write-review-btn" class="btn-secondary" style="font-size:0.85rem; padding:8px 16px;">
                ${icon("square-pen", 16)} <span>${getTranslation("btnWriteReview")}</span>
              </button>
            </div>

            <div class="reviews-summary-grid">
              <div class="rating-big-score-box">
                <span class="big-rating-number tabular">${ratingStats.average}</span>
                <div class="stars-row">
                  ${renderStarsHtml(Math.round(ratingStats.average))}
                </div>
                <span class="rating-subtext tabular">${reviewText("count", ratingStats.count)}</span>
              </div>

              <div class="rating-bars-breakdown">
                ${[5, 4, 3, 2, 1].map(stars => {
                  const count = ratingStats.breakdown[stars] || 0;
                  const pct = ratingStats.count > 0 ? Math.round((count / ratingStats.count) * 100) : 0;
                  return `
                    <div class="rating-bar-line">
                      <span class="rating-bar-label">${stars} ${icon("star", 12, "star-filled", true)}</span>
                      <div class="rating-bar-track">
                        <div class="rating-bar-fill" style="width: ${pct}%;"></div>
                      </div>
                      <span class="rating-bar-count tabular">${count}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div id="pdp-write-review-card" class="write-review-card">
              <h4 style="font-weight:700; font-size:1.05rem; margin-bottom:16px; color:var(--color-brand-deep);">
                ${getTranslation("reviewModalTitle", "Share Your Experience")}
              </h4>
              <form id="pdp-new-review-form">
                <input type="hidden" id="rev-form-product-id" value="${escapeHtml(product.id)}" />

                <div class="form-group">
                  <label class="form-label">${getTranslation("lblYourRating")}</label>
                  <div class="star-rating-interactive" id="interactive-star-picker">
                    <button type="button" class="star-input-btn selected" data-star="1" aria-label="${tf("starNumber", {n:1})}">${icon("star", 28, "star-filled", true)}</button>
                    <button type="button" class="star-input-btn selected" data-star="2" aria-label="${tf("starNumber", {n:2})}">${icon("star", 28, "star-filled", true)}</button>
                    <button type="button" class="star-input-btn selected" data-star="3" aria-label="${tf("starNumber", {n:3})}">${icon("star", 28, "star-filled", true)}</button>
                    <button type="button" class="star-input-btn selected" data-star="4" aria-label="${tf("starNumber", {n:4})}">${icon("star", 28, "star-filled", true)}</button>
                    <button type="button" class="star-input-btn selected" data-star="5" aria-label="${tf("starNumber", {n:5})}">${icon("star", 28, "star-filled", true)}</button>
                    <span id="star-picker-hint" class="star-rating-hint">5 - ${reviewText("excellent")}</span>
                  </div>
                  <input type="hidden" id="rev-form-rating" value="5" />
                </div>

                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:14px;">
                  <div class="form-group">
                    <label class="form-label" for="rev-form-name">${getTranslation("lblReviewerName")}</label>
                    <input type="text" id="rev-form-name" maxlength="80" class="form-control" required placeholder="${reviewText("name")}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="rev-form-location">${getTranslation("lblReviewerLocation")}</label>
                    <input type="text" id="rev-form-location" maxlength="100" class="form-control" placeholder="${reviewText("location")}" />
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label" for="rev-form-title">${getTranslation("lblReviewTitle")}</label>
                  <input type="text" id="rev-form-title" maxlength="150" class="form-control" required placeholder="${reviewText("title")}" />
                </div>

                <div class="form-group">
                  <label class="form-label" for="rev-form-comment">${getTranslation("lblReviewComment")}</label>
                  <textarea id="rev-form-comment" maxlength="1000" class="form-control" rows="3" required placeholder="${reviewText("comment")}"></textarea>
                </div>

                <p style="font-size:0.85rem;line-height:1.65;margin-top:12px;">${escapeHtml(getTranslation("reviewPrivacy"))} <a href="policies.html" target="_blank" rel="noopener" style="text-decoration:underline;">${escapeHtml(getTranslation("navPolicies"))}</a></p>
                <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:16px;">
                  <button type="button" id="rev-form-cancel-btn" class="btn-secondary" style="font-size:0.85rem; padding:8px 16px;">
                    ${getTranslation("btnCancelReview")}
                  </button>
                  <button type="submit" class="btn-primary" style="font-size:0.85rem; padding:8px 20px;">
                    ${getTranslation("btnSubmitReview")}
                  </button>
                </div>
              </form>
            </div>

            ${renderPendingReviewPreviews(pendingPreviews)}
            <div class="testimonials-list">
              ${testimonialsHtml}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById("pdp-share-btn")?.addEventListener("click", () => shareProduct(product));

  container.querySelectorAll(".detail-thumb").forEach(thumb => {
    thumb.addEventListener("click", () => {
      container.querySelectorAll(".detail-thumb").forEach(t => t.classList.remove("active"));
      thumb.classList.add("active");
      const newSrc = thumb.getAttribute("data-img-src");
      const mainImg = document.getElementById("pdp-main-image");
      if (mainImg) mainImg.src = newSrc;
    });
  });

  const qtyInput = document.getElementById("pdp-qty-input");
  const minusBtn = document.getElementById("pdp-qty-minus");
  const plusBtn = document.getElementById("pdp-qty-plus");
  const waBtn = document.getElementById("pdp-whatsapp-btn");

  minusBtn?.addEventListener("click", () => {
    if (currentDetailQuantity > 1) {
      currentDetailQuantity--;
      qtyInput.value = currentDetailQuantity;
      waBtn.href = generateWhatsAppOrderUrl(product, currentDetailQuantity);
    }
  });

  plusBtn?.addEventListener("click", () => {
    if (currentDetailQuantity < 50) {
      currentDetailQuantity++;
      qtyInput.value = currentDetailQuantity;
      waBtn.href = generateWhatsAppOrderUrl(product, currentDetailQuantity);
    }
  });

  const toggleReviewBtn = document.getElementById("pdp-toggle-write-review-btn");
  const writeReviewCard = document.getElementById("pdp-write-review-card");
  const cancelReviewBtn = document.getElementById("rev-form-cancel-btn");
  const reviewForm = document.getElementById("pdp-new-review-form");

  toggleReviewBtn?.addEventListener("click", () => {
    writeReviewCard?.classList.toggle("open");
    if (writeReviewCard?.classList.contains("open")) {
      document.getElementById("rev-form-name")?.focus();
    }
  });

  const starBtns = container.querySelectorAll(".star-input-btn");
  const starInput = document.getElementById("rev-form-rating");
  const starHint = document.getElementById("star-picker-hint");
  const ratingLabels = {
    1: "1 - " + reviewText("poor"),
    2: "2 - " + reviewText("fair"),
    3: "3 - " + reviewText("average"),
    4: "4 - " + reviewText("good"),
    5: "5 - " + reviewText("excellent")
  };

  const resetStarPicker = () => {
    if (starInput) starInput.value = 5;
    starBtns.forEach(b => {
      b.classList.add("selected");
      b.classList.remove("hovered");
    });
    if (starHint) starHint.textContent = ratingLabels[5];
  };

  cancelReviewBtn?.addEventListener("click", () => {
    writeReviewCard?.classList.remove("open");
    reviewForm?.reset();
    resetStarPicker();
  });

  starBtns.forEach(btn => {
    btn.addEventListener("mouseenter", () => {
      const val = parseInt(btn.getAttribute("data-star"), 10);
      starBtns.forEach(b => {
        const s = parseInt(b.getAttribute("data-star"), 10);
        if (s <= val) b.classList.add("hovered");
        else b.classList.remove("hovered");
      });
      if (starHint) starHint.textContent = ratingLabels[val] || `${tf("starNumber", {n: val})}`;
    });

    btn.addEventListener("mouseleave", () => {
      starBtns.forEach(b => b.classList.remove("hovered"));
      const currentVal = parseInt(starInput?.value || "5", 10);
      if (starHint) starHint.textContent = ratingLabels[currentVal] || `${tf("starNumber", {n: currentVal})}`;
    });

    btn.addEventListener("click", () => {
      const val = parseInt(btn.getAttribute("data-star"), 10);
      if (starInput) starInput.value = val;
      starBtns.forEach(b => {
        const s = parseInt(b.getAttribute("data-star"), 10);
        if (s <= val) b.classList.add("selected");
        else b.classList.remove("selected");
      });
      if (starHint) starHint.textContent = ratingLabels[val] || `${tf("starNumber", {n: val})}`;
    });
  });

  reviewForm?.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (reviewSubmissionInProgress) return;

    const reviewerName =
      document.getElementById("rev-form-name")?.value.trim() || "";

    const location =
      document.getElementById("rev-form-location")?.value.trim() || "";

    const title =
      document.getElementById("rev-form-title")?.value.trim() || "";

    const comment =
      document.getElementById("rev-form-comment")?.value.trim() || "";

    const rating = Number(
      document.getElementById("rev-form-rating")?.value
    );

    if (!reviewerName || !title || !comment) {
      showToast(reviewText("required"));
      return;
    }

    if (
      reviewerName.length > 80 ||
      location.length > 100 ||
      title.length > 150 ||
      comment.length > 1000
    ) {
      showToast(reviewText("limit"));
      return;
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      showToast(reviewText("invalid"));
      return;
    }

    const submitButton =
      reviewForm.querySelector('button[type="submit"]');

    const originalButtonHtml = submitButton?.innerHTML;

    reviewSubmissionInProgress = true;

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = reviewText("submitting");
    }

    try {
      const { submitReview } =
        await import("./firestore-reviews.js");

      const submittedReview = await submitReview({
        productId: product.id,
        reviewerName,
        location,
        title,
        comment,
        rating
      });

      rememberPendingReview({
        id: submittedReview.id,
        productId: product.id,
        reviewerName,
        location,
        title,
        comment,
        rating,
        savedAt: Date.now()
      });


      writeReviewCard?.classList.remove("open");

      reviewForm.reset();
      resetStarPicker();

      showToast(
        reviewText("success")
      );

      console.log(
        "DG PRODUCTS: Review submitted successfully."
      );

    } catch (error) {
      console.error(
        "DG PRODUCTS: Review submission failed:",
        error
      );

      showToast(reviewText("error"));

    } finally {
      reviewSubmissionInProgress = false;

      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = originalButtonHtml;
      }

      renderProductPage();
    }
  });
}

function generateWhatsAppOrderUrl(product, quantity = 1) {
  const localizedName = localizedField(product.name);
  const weight = product.weight || "";
  const unitPriceFormatted = formatPrice(product.priceLkr);
  const totalAmountFormatted = formatPrice(product.priceLkr * quantity);

  const greeting = getTranslation("waOrderHello");
  const lblItem = getTranslation("waItem");
  const lblWeight = getTranslation("waWeight");
  const lblQty = getTranslation("waQty");
  const lblPrice = getTranslation("waPrice");
  const lblTotal = getTranslation("waTotal");
  const prompt = getTranslation("waPrompt");

  const messageText =
`${greeting}

• ${lblItem}: ${localizedName}
• ${lblWeight}: ${weight}
• ${lblQty}: ${quantity}
• ${lblPrice}: ${unitPriceFormatted}
• ${lblTotal}: ${totalAmountFormatted}

${prompt}

(${getTranslation("waBrand")}: ${BRAND_INFO.name})`;

  return `https://wa.me/${WHATSAPP_PHONE_NUMBER}?text=${encodeURIComponent(messageText)}`;
}

/* Link to one product (always the clean  product.html?id=...  form) */
function productUrl(product) {
  return new URL("product.html?id=" + encodeURIComponent(product.id), "https://dg-products.web.app/").href;
}

/* Share button: phone share sheet when available, otherwise WhatsApp */
async function shareProduct(product) {
  const name = localizedField(product.name);
  const url = productUrl(product);
  const text = getTranslation("shareText") + " " + name;
  if (navigator.share) {
    try { await navigator.share({ title: name, text, url }); } catch (e) { /* cancelled */ }
    return;
  }
  window.open("https://wa.me/?text=" + encodeURIComponent(text + "\n" + url), "_blank", "noopener");
}

/* ---------- SEO / social tags ---------- */
function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function updateProductMeta(product) {
  const name = localizedField(product.name);
  const desc = localizedField(product.description).slice(0, 160);
  const url = productUrl(product);
  const image = new URL(cld(product.image || "images/logo.png", 1200), "https://dg-products.web.app/").href;

  document.title = `${name} | ${BRAND_INFO.name}`;
  upsertMeta("name", "description", desc);
  upsertMeta("property", "og:title", `${name} | ${BRAND_INFO.name}`);
  upsertMeta("property", "og:description", desc);
  upsertMeta("property", "og:image", image);
  upsertMeta("property", "og:url", url);
  upsertMeta("property", "og:image:alt", name);
  upsertMeta("name", "twitter:title", `${name} | ${BRAND_INFO.name}`);
  upsertMeta("name", "twitter:description", desc);
  upsertMeta("name", "twitter:image", image);

  let canon = document.head.querySelector('link[rel="canonical"]');
  if (!canon) { canon = document.createElement("link"); canon.rel = "canonical"; document.head.appendChild(canon); }
  canon.href = url;

  // Google "product" rich result data
  const stats = getProductRatingStats(product.id);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    image: [image],
    description: desc,
    brand: { "@type": "Brand", name: BRAND_INFO.name },
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "LKR",
      price: String(product.priceLkr),
      availability: isProductAvailable(product) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
    }
  };
  if (isProductComingSoon(product) || !Number.isFinite(Number(product.priceLkr)) || Number(product.priceLkr) <= 0) delete ld.offers;
  if (stats.count > 0) {
    ld.aggregateRating = { "@type": "AggregateRating", ratingValue: stats.average, reviewCount: stats.count };
  }
  let script = document.getElementById("product-jsonld");
  if (!script) {
    script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "product-jsonld";
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(ld);
}

function renderProductPage() { selectedProduct = productsInventory.find(p => p.id === new URLSearchParams(window.location.search).get("id")) || null;
  if (reviewSubmissionInProgress) return;
  const reviewDraft = {
    open: document.getElementById("pdp-write-review-card")?.classList.contains("open") || false,
    name: document.getElementById("rev-form-name")?.value || "",
    location: document.getElementById("rev-form-location")?.value || "",
    title: document.getElementById("rev-form-title")?.value || "",
    comment: document.getElementById("rev-form-comment")?.value || "",
    rating: Number(document.getElementById("rev-form-rating")?.value || 5),
    productId: document.getElementById("rev-form-product-id")?.value
  };
  const container = document.getElementById("product-detail-content");
  if (!container) return;

  // Wait for the first Firestore answer before saying "not found",
  // so a newly added product does not flash an error while it loads.
  if (!selectedProduct && !firestoreProductsLoaded && !firestoreProductsFailed) {
    container.innerHTML = "<p>" + escapeHtml(getTranslation("loadingProducts")) + "</p>";
    return;
  }

  if (!selectedProduct) {
    document.title = getTranslation(firestoreProductsFailed ? "loadProductsFailed" : "productNotFoundTitle") + " | " + BRAND_INFO.name;
    upsertMeta("name", "robots", "noindex");
    container.removeAttribute("style");
    container.innerHTML = `
      <a href="shop.html" class="detail-nav-back">${icon("arrow-left", 16)} <span>${getTranslation("pdpBack")}</span></a>
      <div class="empty-products-view"><p>${getTranslation(firestoreProductsFailed ? "loadProductsFailed" : "pdpNotFound")}</p></div>`;
    return;
  }
  document.head.querySelector('meta[name="robots"][content="noindex"]')?.remove();
  renderProductDetail(selectedProduct);

  if (reviewDraft.productId === selectedProduct.id) {
    const fields = {
      "rev-form-name": reviewDraft.name,
      "rev-form-location": reviewDraft.location,
      "rev-form-title": reviewDraft.title,
      "rev-form-comment": reviewDraft.comment
    };

    Object.entries(fields).forEach(([id, value]) => {
      const field = document.getElementById(id);
      if (field) field.value = value;
    });

    const card = document.getElementById("pdp-write-review-card");

    if (reviewDraft.open) {
      card?.classList.add("open");
    }

    const rating = Math.min(5, Math.max(1, reviewDraft.rating || 5));

    document.querySelector(
      `.star-input-btn[data-star="${rating}"]`
    )?.click();
  }
  updateProductMeta(selectedProduct);
}

DG.ready(() => {
  const id = new URLSearchParams(window.location.search).get("id");
  selectedProduct = productsInventory.find(p => p.id === id) || null;
  window.addEventListener("dg:rerender", renderProductPage);
});
